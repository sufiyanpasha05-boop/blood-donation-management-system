
from io import BytesIO

from flask import (
    Blueprint,
    jsonify,
    request,
    g,
    send_file
)

from utils.auth import role_required
from utils.document_access import can_access_donor

from services.document_service import (
    prepare_document,
    retrieve_document
)

from db import get_db_connection

from utils.document_token import (
    hash_document_token,
    create_resubmission_token
)

from services.donor_email_service import (
    send_donor_rejection_email
)


donor_document_bp = Blueprint(
    "donor_documents",
    __name__,
    url_prefix="/api/donor-documents"
)


# --------------------------------------------------
# DOCUMENT TYPE VALIDATION
# --------------------------------------------------

DOCUMENT_TYPES = {
    "Identity": (
        "Aadhaar",
        "Driving Licence",
        "PAN Card"
    ),
    "Blood Group": (
        "Blood Group Certificate",
    )
}


# --------------------------------------------------
# RECALCULATE DONOR VERIFICATION STATUS
# --------------------------------------------------

def update_donor_verification_status(cursor, donor_id):

    cursor.execute("""
        SELECT
            document_category,
            verification_status
        FROM donor_documents
        WHERE donor_id = %s
          AND is_current = TRUE
        FOR UPDATE
    """, (donor_id,))

    documents = cursor.fetchall()

    statuses = {
        doc["document_category"]: doc["verification_status"]
        for doc in documents
    }

    identity_status = statuses.get("Identity")
    blood_status = statuses.get("Blood Group")

    if (
        identity_status == "Rejected"
        or blood_status == "Rejected"
    ):
        overall_status = "Rejected"

    elif (
        identity_status == "Verified"
        and blood_status == "Verified"
    ):
        overall_status = "Verified"

    else:
        overall_status = "Pending"

    availability = (
        "Available"
        if overall_status == "Verified"
        else "Unavailable"
    )

    cursor.execute("""
        UPDATE donor
        SET verification_status = %s,
            availability_status = %s
        WHERE donor_id = %s
    """, (
        overall_status,
        availability,
        donor_id
    ))

    return overall_status


# --------------------------------------------------
# VALIDATE RESUBMISSION LINK
# --------------------------------------------------

@donor_document_bp.route(
    "/resubmit/<token>",
    methods=["GET"]
)
def validate_resubmission_token(token):

    conn = None
    cursor = None

    try:

        if len(token) != 43:
            return jsonify({
                "status": "error",
                "message": "Invalid resubmission link"
            }), 400

        token_hash = hash_document_token(token)

        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                t.token_id,
                t.expires_at,
                d.document_id,
                d.document_category,
                d.document_type,
                d.rejection_reason

            FROM donor_document_tokens t

            JOIN donor_documents d
                ON t.document_id = d.document_id
                AND t.donor_id = d.donor_id

            WHERE t.token_hash = %s
              AND t.used_at IS NULL
              AND t.revoked_at IS NULL
              AND t.expires_at > UTC_TIMESTAMP()
              AND d.is_current = TRUE
              AND d.verification_status = 'Rejected'

        """, (token_hash,))

        record = cursor.fetchone()

        if not record:

            return jsonify({
                "status": "error",
                "message": (
                    "This resubmission link is invalid, "
                    "expired or already used"
                )
            }), 400

        response = jsonify({
            "status": "success",
            "message": "Resubmission link is valid",
            "document_id": record["document_id"],
            "document_category": record["document_category"],
            "document_type": record["document_type"],
            "rejection_reason": record["rejection_reason"],
            "expires_at": (
                record["expires_at"].isoformat() + "Z"
            )
        })

        response.headers["Cache-Control"] = "no-store"
        response.headers["Referrer-Policy"] = "no-referrer"

        return response, 200

    except Exception:

        return jsonify({
            "status": "error",
            "message": "Unable to validate resubmission link"
        }), 500

    finally:

        if cursor:
            cursor.close()

        if conn:
            conn.close()


# --------------------------------------------------
# RESUBMIT DONOR DOCUMENT
# --------------------------------------------------

@donor_document_bp.route(
    "/resubmit/<token>",
    methods=["POST"]
)
def resubmit_document(token):

    conn = None
    cursor = None

    try:

        if len(token) != 43:
            return jsonify({
                "status": "error",
                "message": "Invalid resubmission link"
            }), 400

        token_hash = hash_document_token(token)

        document = request.files.get("document")
        document_type = request.form.get("document_type")

        if not document:
            return jsonify({
                "status": "error",
                "message": "Please upload a document"
            }), 400

        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        # Find valid token
        cursor.execute("""
            SELECT
                token_id,
                donor_id,
                document_id
            FROM donor_document_tokens
            WHERE token_hash = %s
              AND used_at IS NULL
              AND revoked_at IS NULL
              AND expires_at > UTC_TIMESTAMP()
        """, (token_hash,))

        token_record = cursor.fetchone()

        if not token_record:
            return jsonify({
                "status": "error",
                "message": "Invalid or expired link"
            }), 400

        donor_id = token_record["donor_id"]
        document_id = token_record["document_id"]

        # End the preliminary token lookup transaction
        conn.rollback()

        # Start a fresh transaction for resubmission
        conn.start_transaction()

        # Lock donor
        cursor.execute("""
            SELECT donor_id
            FROM donor
            WHERE donor_id = %s
            FOR UPDATE
        """, (donor_id,))

        donor = cursor.fetchone()

        if not donor:
            return jsonify({
                "status": "error",
                "message": "Donor not found"
            }), 404

        # Lock token again
        cursor.execute("""
            SELECT
                token_id,
                document_id
            FROM donor_document_tokens
            WHERE token_hash = %s
              AND donor_id = %s
              AND used_at IS NULL
              AND revoked_at IS NULL
              AND expires_at > UTC_TIMESTAMP()
            FOR UPDATE
        """, (token_hash, donor_id))

        token_record = cursor.fetchone()

        if not token_record:
            return jsonify({
                "status": "error",
                "message": "Invalid, expired or used link"
            }), 400

        # Lock the exact document
        cursor.execute("""
            SELECT
                document_id,
                document_category,
                document_type,
                version_number,
                verification_status,
                is_current
            FROM donor_documents
            WHERE document_id = %s
              AND donor_id = %s
            FOR UPDATE
        """, (document_id, donor_id))

        old_document = cursor.fetchone()

        if (
            not old_document
            or not old_document["is_current"]
            or old_document["verification_status"] != "Rejected"
        ):
            return jsonify({
                "status": "error",
                "message": "Document cannot be resubmitted"
            }), 409

        category = old_document["document_category"]

        # Check document type against category
        if document_type not in DOCUMENT_TYPES.get(category, ()):
            return jsonify({
                "status": "error",
                "message": "Invalid document type for this category"
            }), 400

        # Validate and encrypt uploaded document
        prepared = prepare_document(document)

        new_version = old_document["version_number"] + 1

        # Preserve old document in history
        cursor.execute("""
            UPDATE donor_documents
            SET is_current = FALSE
            WHERE document_id = %s
              AND donor_id = %s
        """, (document_id, donor_id))

        # Insert replacement document
        cursor.execute("""
            INSERT INTO donor_documents (
                donor_id,
                document_category,
                document_type,
                document_data,
                original_filename,
                mime_type,
                file_size,
                verification_status,
                version_number,
                is_current
            )
            VALUES (
                %s, %s, %s, %s, %s, %s, %s,
                'Pending', %s, TRUE
            )
        """, (
            donor_id,
            category,
            document_type,
            prepared["document_data"],
            prepared["original_filename"],
            prepared["mime_type"],
            prepared["file_size"],
            new_version
        ))

        new_document_id = cursor.lastrowid

        # Recalculate overall donor status
        overall_status = update_donor_verification_status(
            cursor,
            donor_id
        )

        # Consume current token
        cursor.execute("""
            UPDATE donor_document_tokens
            SET used_at = UTC_TIMESTAMP()
            WHERE token_id = %s
              AND used_at IS NULL
              AND revoked_at IS NULL
              AND expires_at > UTC_TIMESTAMP()
        """, (token_record["token_id"],))

        if cursor.rowcount != 1:
            return jsonify({
                "status": "error",
                "message": "Token is no longer valid"
            }), 409

        # Revoke other unused tokens for the old document only
        cursor.execute("""
            UPDATE donor_document_tokens
            SET revoked_at = UTC_TIMESTAMP()
            WHERE donor_id = %s
              AND document_id = %s
              AND used_at IS NULL
              AND revoked_at IS NULL
        """, (donor_id, document_id))

        # Record audit log
        cursor.execute("""
            INSERT INTO document_audit_logs (
                document_category,
                document_id,
                actor_role,
                actor_id,
                action,
                remarks,
                ip_address
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s)
        """, (
            "Donor",
            new_document_id,
            "Donor",
            donor_id,
            "Resubmitted",
            (
                f"{category} document version "
                f"{new_version} submitted"
            ),
            request.remote_addr
        ))

        conn.commit()

        response = jsonify({
            "status": "success",
            "message": "Document resubmitted successfully",
            "document_category": category,
            "verification_status": "Pending",
            "overall_verification_status": overall_status,
            "version_number": new_version
        })

        response.headers["Cache-Control"] = "no-store"

        return response, 200

    except ValueError as e:

        if conn:
            conn.rollback()

        return jsonify({
            "status": "error",
            "message": str(e)
        }), 400

    except Exception:

        if conn:
            conn.rollback()

        return jsonify({
            "status": "error",
            "message": "Unable to resubmit document"
        }), 500

    finally:

        if cursor:
            cursor.close()

        if conn:
            conn.close()


# --------------------------------------------------
# DONOR DOCUMENT HISTORY
# --------------------------------------------------

@donor_document_bp.route(
    "/donor/<int:donor_id>/history",
    methods=["GET"]
)
@role_required("admin")
def donor_document_history(donor_id):

    role = g.current_user["role"]
    user_id = g.current_user["user_id"]

    conn = None
    cursor = None

    try:

        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        if not can_access_donor(
            cursor, donor_id, role, user_id
        ):
            return jsonify({
                "status": "error",
                "message": "Access denied"
            }), 403

        cursor.execute("""
            SELECT
                dd.document_id,
                dd.document_category,
                dd.document_type,
                dd.original_filename,
                dd.mime_type,
                dd.file_size,
                dd.verification_status,
                dd.rejection_reason,
                dd.version_number,
                dd.is_current,
                dd.uploaded_at,
                dd.reviewed_at,
                dd.reviewed_by_role,

                CASE
                    WHEN dd.reviewed_by_role = 'Admin'
                        THEN a.name
                    WHEN dd.reviewed_by_role = 'Hospital'
                        THEN h.name
                    WHEN dd.reviewed_by_role = 'Blood Bank'
                        THEN b.name
                    ELSE NULL
                END AS reviewer_name

            FROM donor_documents dd

            LEFT JOIN admin a
                ON dd.reviewed_by = a.admin_id

            LEFT JOIN hospital h
                ON dd.reviewed_by_hospital = h.hospital_id

            LEFT JOIN blood_bank b
                ON dd.reviewed_by_blood_bank = b.blood_bank_id

            WHERE dd.donor_id = %s

            ORDER BY
                dd.document_category,
                dd.version_number DESC
        """, (donor_id,))

        documents = cursor.fetchall()

        for document in documents:

            if document["uploaded_at"]:
                document["uploaded_at"] = (
                    document["uploaded_at"].isoformat()
                )

            if document["reviewed_at"]:
                document["reviewed_at"] = (
                    document["reviewed_at"].isoformat()
                )

            document["is_current"] = bool(
                document["is_current"]
            )

        response = jsonify({
            "status": "success",
            "donor_id": donor_id,
            "total_versions": len(documents),
            "documents": documents
        })

        response.headers["Cache-Control"] = "no-store"

        return response, 200

    except Exception:

        return jsonify({
            "status": "error",
            "message": "Unable to retrieve document history"
        }), 500

    finally:

        if cursor:
            cursor.close()

        if conn:
            conn.close()


# --------------------------------------------------
# VIEW HISTORICAL DONOR DOCUMENT
# --------------------------------------------------

@donor_document_bp.route(
    "/donor/<int:donor_id>/history/<int:document_id>",
    methods=["GET"]
)
@role_required("admin")
def view_historical_donor_document(donor_id, document_id):

    role = g.current_user["role"]
    user_id = g.current_user["user_id"]

    actor_roles = {
        "admin": "Admin",
        "hospital": "Hospital",
        "blood_bank": "Blood Bank"
    }

    conn = None
    cursor = None

    try:

        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        if not can_access_donor(
            cursor, donor_id, role, user_id
        ):
            return jsonify({
                "status": "error",
                "message": "Access denied"
            }), 403

        cursor.execute("""
            SELECT
                document_id,
                document_data,
                original_filename,
                mime_type
            FROM donor_documents
            WHERE document_id = %s
              AND donor_id = %s
        """, (document_id, donor_id))

        document = cursor.fetchone()

        if not document:
            return jsonify({
                "status": "error",
                "message": "Document not found"
            }), 404

        decrypted_data = retrieve_document(
            document["document_data"]
        )

        cursor.execute("""
            INSERT INTO document_audit_logs (
                document_category,
                document_id,
                actor_role,
                actor_id,
                action,
                remarks,
                ip_address
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s)
        """, (
            "Donor",
            document_id,
            actor_roles[role],
            user_id,
            "Viewed",
            "Historical donor document accessed",
            request.remote_addr
        ))

        conn.commit()

        response = send_file(
            BytesIO(decrypted_data),
            mimetype=document["mime_type"],
            download_name=document["original_filename"],
            as_attachment=False,
            conditional=False,
            etag=False,
            max_age=0
        )

        response.headers["Cache-Control"] = (
            "no-store, no-cache, must-revalidate, private"
        )
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Content-Security-Policy"] = (
            "default-src 'none'; sandbox"
        )
        response.headers["Referrer-Policy"] = "no-referrer"

        return response

    except Exception:

        if conn:
            conn.rollback()

        return jsonify({
            "status": "error",
            "message": "Unable to retrieve historical document"
        }), 500

    finally:

        if cursor:
            cursor.close()

        if conn:
            conn.close()


# --------------------------------------------------
# RESEND DONOR RESUBMISSION LINK
# --------------------------------------------------

@donor_document_bp.route(
    "/donor/<int:donor_id>/resend-link",
    methods=["POST"]
)
@role_required("admin")
def resend_donor_resubmission_link(donor_id):

    conn = None
    cursor = None

    try:

        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        role = g.current_user["role"]
        user_id = g.current_user["user_id"]

        if not can_access_donor(
            cursor, donor_id, role, user_id
        ):
            return jsonify({
                "error": "Access denied"
            }), 403

        data = request.get_json(silent=True) or {}

        document_id = data.get("document_id")

        if not document_id:
            return jsonify({
                "error": "Please provide a document ID"
            }), 400

        cursor.execute("""
            SELECT
                d.donor_id,
                d.name,
                d.email,
                doc.document_id,
                doc.document_category,
                doc.verification_status,
                doc.rejection_reason

            FROM donor d

            JOIN donor_documents doc
                ON doc.donor_id = d.donor_id

            WHERE d.donor_id = %s
              AND doc.document_id = %s
              AND doc.is_current = TRUE
              AND doc.verification_status = 'Rejected'

            FOR UPDATE
        """, (donor_id, document_id))

        donor = cursor.fetchone()

        if not donor:
            return jsonify({
                "error": "Current rejected document not found"
            }), 404

        if not donor["email"]:
            return jsonify({
                "error": "Donor email is unavailable"
            }), 400

        token = create_resubmission_token(
            cursor,
            donor_id,
            donor["document_id"]
        )

        conn.commit()

        email_sent = send_donor_rejection_email(
            donor["email"],
            donor["name"],
            donor["rejection_reason"]
            or "Please upload a valid document.",
            token
        )

        return jsonify({
            "message": "Resubmission link email processed",
            "document_id": donor["document_id"],
            "document_category": donor["document_category"],
            "email_sent": bool(email_sent)
        }), 200

    except Exception as e:

        if conn:
            conn.rollback()

        print("Resend document link error:", str(e))

        return jsonify({
            "error": "Unable to resend the resubmission link"
        }), 500

    finally:

        if cursor:
            cursor.close()

        if conn:
            conn.close()
