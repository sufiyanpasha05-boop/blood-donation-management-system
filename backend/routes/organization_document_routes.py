from flask import Blueprint
from flask import jsonify, g
from utils.auth import role_required
from db import get_db_connection
from io import BytesIO
from flask import send_file, request
from services.document_service import retrieve_document
from services.document_service import prepare_document
import hashlib
from datetime import datetime, timezone


organization_document_bp = Blueprint(
    "organization_documents",
    __name__,
    url_prefix="/api/organization-documents"
)

@organization_document_bp.route("/", methods=["GET"])
@role_required("admin")
def list_organization_documents():

    conn = None
    cursor = None

    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                od.document_id,
                od.hospital_id,
                od.blood_bank_id,
                od.document_type,
                od.original_filename,
                od.mime_type,
                od.file_size,
                od.verification_status AS document_status,
                od.rejection_reason,
                od.reviewed_by,
                od.reviewed_at,
                od.version_number,
                od.is_current,
                od.uploaded_at,

                CASE
                    WHEN od.hospital_id IS NOT NULL
                        THEN 'Hospital'
                    ELSE 'Blood Bank'
                END AS organization_type,

                COALESCE(h.name, b.name)
                    AS organization_name,

                COALESCE(h.email, b.email)
                    AS organization_email,

                COALESCE(h.phone, b.phone)
                    AS organization_phone,

                COALESCE(h.address, b.address)
                    AS organization_address,

                COALESCE(h.registration_no, b.license_no)
                    AS registration_number,

                COALESCE(
                    h.verification_status,
                    b.verification_status
                ) AS organization_status

            FROM organization_documents od

            LEFT JOIN hospital h
                ON od.hospital_id = h.hospital_id

            LEFT JOIN blood_bank b
                ON od.blood_bank_id = b.blood_bank_id

            ORDER BY
                od.uploaded_at DESC,
                od.document_id DESC
        """)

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
            "total_documents": len(documents),
            "documents": documents
        })

        response.headers["Cache-Control"] = "no-store"

        return response, 200

    except Exception:
        return jsonify({
            "status": "error",
            "message": "Unable to retrieve organization documents"
        }), 500

    finally:
        if cursor:
            cursor.close()

        if conn:
            conn.close()

@organization_document_bp.route(
    "/<int:document_id>/view",
    methods=["GET"]
)
@organization_document_bp.route(
    "/<int:document_id>/download",
    methods=["GET"]
)
@role_required("admin")
def access_organization_document(document_id):

    conn = None
    cursor = None

    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        # Find the requested document.
        # No verification-status or is_current filter:
        # Admin can access every stored version.
        cursor.execute("""
            SELECT
                document_id,
                document_data,
                original_filename,
                mime_type
            FROM organization_documents
            WHERE document_id = %s
        """, (document_id,))

        document = cursor.fetchone()

        if not document:
            return jsonify({
                "status": "error",
                "message": "Organization document not found"
            }), 404

        # Decrypt the stored document.
        decrypted_data = retrieve_document(
            document["document_data"]
        )

        is_download = request.path.endswith("/download")

        # Record document access.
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
            VALUES (
                'Organization',
                %s,
                'Admin',
                %s,
                %s,
                %s,
                %s
            )
        """, (
            document_id,
            g.current_user["user_id"],
            "Downloaded" if is_download else "Viewed",
            "Admin accessed organization registration document",
            request.remote_addr
        ))

        conn.commit()

        response = send_file(
            BytesIO(decrypted_data),
            mimetype=document["mime_type"],
            download_name=document["original_filename"],
            as_attachment=is_download,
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
            "message": "Unable to access organization document"
        }), 500

    finally:
        if cursor:
            cursor.close()

        if conn:
            conn.close()

@organization_document_bp.route(
    "/resubmit",
    methods=["POST"]
)
@role_required("hospital", "blood_bank")
def resubmit_organization_document():

    conn = None
    cursor = None

    role = g.current_user["role"]
    user_id = g.current_user["user_id"]

    organization_config = {
        "hospital": {
            "table": "hospital",
            "id_column": "hospital_id",
            "actor_role": "Hospital"
        },
        "blood_bank": {
            "table": "blood_bank",
            "id_column": "blood_bank_id",
            "actor_role": "Blood Bank"
        }
    }

    config = organization_config[role]

    document = request.files.get("registration_document")

    if document is None:
        return jsonify({
            "status": "error",
            "message": "Replacement registration document is required"
        }), 400

    try:
        prepared = prepare_document(document)

        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("START TRANSACTION")

        # Lock the organization record.
        cursor.execute(f"""
            SELECT {config['id_column']},
                   verification_status
            FROM {config['table']}
            WHERE {config['id_column']} = %s
            FOR UPDATE
        """, (user_id,))

        organization = cursor.fetchone()

        if not organization:
            conn.rollback()
            return jsonify({
                "status": "error",
                "message": "Organization not found"
            }), 404

        # Find the current rejected document.
        cursor.execute("""
            SELECT
                document_id,
                document_type,
                version_number
            FROM organization_documents
            WHERE hospital_id = %s
              AND blood_bank_id IS NULL
              AND is_current = TRUE
              AND verification_status = 'Rejected'
        """ if role == "hospital" else """
            SELECT
                document_id,
                document_type,
                version_number
            FROM organization_documents
            WHERE blood_bank_id = %s
              AND hospital_id IS NULL
              AND is_current = TRUE
              AND verification_status = 'Rejected'
        """, (user_id,))

        old_document = cursor.fetchone()

        if not old_document:
            conn.rollback()
            return jsonify({
                "status": "error",
                "message": "No rejected registration document is available for resubmission"
            }), 409

        new_version = old_document["version_number"] + 1

        # Preserve the previous version.
        cursor.execute("""
            UPDATE organization_documents
            SET is_current = FALSE
            WHERE document_id = %s
        """, (old_document["document_id"],))

        # Insert the replacement document.
        cursor.execute("""
            INSERT INTO organization_documents (
                hospital_id,
                blood_bank_id,
                document_type,
                document_data,
                original_filename,
                mime_type,
                file_size,
                verification_status,
                version_number,
                is_current
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s,
                    'Pending', %s, TRUE)
        """, (
            user_id if role == "hospital" else None,
            user_id if role == "blood_bank" else None,
            old_document["document_type"],
            prepared["document_data"],
            prepared["original_filename"],
            prepared["mime_type"],
            prepared["file_size"],
            new_version
        ))

        new_document_id = cursor.lastrowid

        # Return the organization to Pending verification.
        cursor.execute(f"""
            UPDATE {config['table']}
            SET verification_status = 'Pending',
                verified_by = NULL
            WHERE {config['id_column']} = %s
        """, (user_id,))

        # Record the resubmission.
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
            VALUES (
                'Organization', %s, %s, %s,
                'Resubmitted', %s, %s
            )
        """, (
            new_document_id,
            config["actor_role"],
            user_id,
            f"Registration document version {new_version} submitted",
            request.remote_addr
        ))

        conn.commit()

        return jsonify({
            "status": "success",
            "message": "Replacement document submitted successfully",
            "document_id": new_document_id,
            "verification_status": "Pending",
            "version_number": new_version
        }), 200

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
            "message": "Unable to resubmit registration document"
        }), 500

    finally:
        if cursor:
            cursor.close()

        if conn:
            conn.close()


@organization_document_bp.route(
    "/reapply/<token>",
    methods=["GET"]
)
def validate_organization_reapplication_token(token):

    conn = None
    cursor = None

    try:
        token_hash = hashlib.sha256(
            token.encode("utf-8")
        ).hexdigest()

        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                od.document_type
            FROM organization_document_tokens t

            JOIN organization_documents od
                ON t.document_id = od.document_id

            WHERE t.token_hash = %s
              AND t.used_at IS NULL
              AND t.revoked_at IS NULL
              AND t.expires_at > UTC_TIMESTAMP()
              AND od.is_current = TRUE
              AND od.verification_status = 'Rejected'
        """, (token_hash,))

        record = cursor.fetchone()

        if not record:
            return jsonify({
                "status": "error",
                "message": "This reapplication link is invalid or expired."
            }), 400

        response = jsonify({
            "status": "success",
            "valid": True,
            "document_type": record["document_type"]
        })

        response.headers["Cache-Control"] = "no-store"
        response.headers["Referrer-Policy"] = "no-referrer"

        return response, 200

    except Exception:
        return jsonify({
            "status": "error",
            "message": "Unable to validate reapplication link."
        }), 500

    finally:
        if cursor:
            cursor.close()

        if conn:
            conn.close()


@organization_document_bp.route(
    "/reapply/<token>",
    methods=["POST"]
)
def submit_organization_reapplication(token):

    conn = None
    cursor = None

    document = request.files.get("registration_document")

    if document is None:
        return jsonify({
            "status": "error",
            "message": "Replacement document is required."
        }), 400

    try:
        prepared = prepare_document(document)

        token_hash = hashlib.sha256(
            token.encode("utf-8")
        ).hexdigest()

        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("START TRANSACTION")

        # Lock the token and its associated document.
        cursor.execute("""
            SELECT
                t.token_id,
                t.document_id,
                t.hospital_id,
                t.blood_bank_id,
                od.document_type,
                od.version_number,
                od.is_current,
                od.verification_status
            FROM organization_document_tokens t

            JOIN organization_documents od
                ON t.document_id = od.document_id

            WHERE t.token_hash = %s
              AND t.used_at IS NULL
              AND t.revoked_at IS NULL
              AND t.expires_at > UTC_TIMESTAMP()
            FOR UPDATE
        """, (token_hash,))

        record = cursor.fetchone()

        if not record:
            conn.rollback()
            return jsonify({
                "status": "error",
                "message": "This reapplication link is invalid or expired."
            }), 400

        if (
            not record["is_current"]
            or record["verification_status"] != "Rejected"
        ):
            conn.rollback()
            return jsonify({
                "status": "error",
                "message": "This document is no longer eligible for resubmission."
            }), 409

        hospital_id = record["hospital_id"]
        blood_bank_id = record["blood_bank_id"]

        new_version = record["version_number"] + 1

        # Preserve the rejected document.
        cursor.execute("""
            UPDATE organization_documents
            SET is_current = FALSE
            WHERE document_id = %s
        """, (record["document_id"],))

        # Save the replacement document.
        cursor.execute("""
            INSERT INTO organization_documents (
                hospital_id,
                blood_bank_id,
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
            hospital_id,
            blood_bank_id,
            record["document_type"],
            prepared["document_data"],
            prepared["original_filename"],
            prepared["mime_type"],
            prepared["file_size"],
            new_version
        ))

        new_document_id = cursor.lastrowid

        # Reset organization verification status.
        if hospital_id is not None:
            cursor.execute("""
                UPDATE hospital
                SET verification_status = 'Pending',
                    verified_by = NULL
                WHERE hospital_id = %s
            """, (hospital_id,))

            actor_role = "Hospital"
            actor_id = hospital_id

        else:
            cursor.execute("""
                UPDATE blood_bank
                SET verification_status = 'Pending',
                    verified_by = NULL
                WHERE blood_bank_id = %s
            """, (blood_bank_id,))

            actor_role = "Blood Bank"
            actor_id = blood_bank_id

        if cursor.rowcount != 1:
            raise ValueError("Organization record could not be updated.")

        # Mark this token as used.
        cursor.execute("""
            UPDATE organization_document_tokens
            SET used_at = UTC_TIMESTAMP()
            WHERE token_id = %s
              AND used_at IS NULL
              AND revoked_at IS NULL
        """, (record["token_id"],))

        if cursor.rowcount != 1:
            raise ValueError("Reapplication token has already been used.")

        # Revoke any other outstanding tokens for this organization.
        cursor.execute("""
            UPDATE organization_document_tokens
            SET revoked_at = UTC_TIMESTAMP()
            WHERE document_id = %s
              AND token_id != %s
              AND used_at IS NULL
              AND revoked_at IS NULL
        """, (record["document_id"], record["token_id"]))

        # Record the resubmission.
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
            VALUES (
                'Organization',
                %s,
                %s,
                %s,
                'Resubmitted',
                %s,
                %s
            )
        """, (
            new_document_id,
            actor_role,
            actor_id,
            f"Public reapplication submitted, version {new_version}",
            request.remote_addr
        ))

        conn.commit()

        response = jsonify({
            "status": "success",
            "message": "Replacement document submitted successfully. Your organization is pending verification.",
            "verification_status": "Pending",
            "version_number": new_version
        })

        response.headers["Cache-Control"] = "no-store"
        response.headers["Referrer-Policy"] = "no-referrer"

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
            "message": "Unable to submit replacement document."
        }), 500

    finally:
        if cursor:
            cursor.close()

        if conn:
            conn.close()
