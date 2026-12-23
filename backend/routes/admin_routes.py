
from flask import Blueprint, request, jsonify, g, send_file
from io import BytesIO
from db import get_db_connection
from utils.auth import role_required
from flask import current_app
from services.document_service import retrieve_document
from services.organization_email_service import (
    send_organization_rejection_email
)

from utils.organization_document_token import (
    create_organization_resubmission_token
)

admin_bp = Blueprint(
    "admin",
    __name__,
    url_prefix="/api/admin"
)



@admin_bp.route("/pending", methods=["GET"])
@role_required("admin")
def pending_registrations():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        # Pending hospitals
        cursor.execute("""
            SELECT
                hospital_id AS id,
                name,
                email,
                phone,
                registration_no,
                address,
                latitude,
                longitude,
                created_at,
                verification_status
            FROM hospital
            WHERE verification_status = 'Pending'
            ORDER BY created_at DESC
        """)

        hospitals = cursor.fetchall()

        # Pending blood banks
        cursor.execute("""
            SELECT
                blood_bank_id AS id,
                name,
                email,
                phone,
                license_no AS registration_no,
                address,
                latitude,
                longitude,
                created_at,
                verification_status
            FROM blood_bank
            WHERE verification_status = 'Pending'
            ORDER BY created_at DESC
        """)

        blood_banks = cursor.fetchall()

        # Convert datetime values to ISO strings
        for organization in hospitals + blood_banks:
            if organization["created_at"]:
                organization["created_at"] = (
                    organization["created_at"].isoformat()
                )

        return jsonify({
            "status": "success",
            "hospitals": hospitals,
            "blood_banks": blood_banks
        }), 200

    finally:
        cursor.close()
        conn.close()



@admin_bp.route("/verify/<role>/<int:user_id>", methods=["PUT"])
@role_required("admin")
def verify_registration(role, user_id):

    if role not in ("hospital", "blood_bank"):
        return jsonify({"message": "Invalid role"}), 400

    data = request.get_json(silent=True) or {}
    decision = data.get("decision")
    rejection_reason = (data.get("rejection_reason") or "").strip()

    if decision not in ("Verified", "Rejected"):
        return jsonify({
            "message": "Decision must be Verified or Rejected"
        }), 400

    if decision == "Rejected" and not rejection_reason:
        return jsonify({
            "message": "Rejection reason is required"
        }), 400

    table = "hospital" if role == "hospital" else "blood_bank"
    id_column = "hospital_id" if role == "hospital" else "blood_bank_id"

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    email_details = None
    token = None
    document_id = None

    try:
        conn.start_transaction()

        # Lock and fetch organization details.
        cursor.execute(f"""
            SELECT {id_column}, name, email
            FROM {table}
            WHERE {id_column} = %s
              AND verification_status = 'Pending'
            FOR UPDATE
        """, (user_id,))

        organization = cursor.fetchone()

        if not organization:
            conn.rollback()
            return jsonify({
                "message": "Pending registration not found"
            }), 404

        # Lock the current registration document.
        cursor.execute(f"""
            SELECT document_id, document_type
            FROM organization_documents
            WHERE {id_column} = %s
              AND is_current = TRUE
            FOR UPDATE
        """, (user_id,))

        document = cursor.fetchone()

        if not document:
            conn.rollback()
            return jsonify({
                "message": "Registration document not found"
            }), 404

        admin_id = g.current_user["user_id"]
        document_id = document["document_id"]

        # Update organization document status.
        cursor.execute("""
            UPDATE organization_documents
            SET verification_status = %s,
                rejection_reason = %s,
                reviewed_by = %s,
                reviewed_at = UTC_TIMESTAMP()
            WHERE document_id = %s
        """, (
            decision,
            rejection_reason if decision == "Rejected" else None,
            admin_id,
            document_id
        ))

        # Update organization status.
        cursor.execute(f"""
            UPDATE {table}
            SET verification_status = %s,
                verified_by = %s
            WHERE {id_column} = %s
        """, (decision, admin_id, user_id))

        # Record audit history.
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
                'Organization', %s, 'Admin', %s, %s, %s, %s
            )
        """, (
            document_id,
            admin_id,
            "Approved" if decision == "Verified" else "Rejected",
            rejection_reason if decision == "Rejected"
            else "Organization document verified",
            request.remote_addr
        ))

        # Generate reapplication token only for rejection.
        if decision == "Rejected":

            token = create_organization_resubmission_token(
                cursor,
                document_id,
                hospital_id=user_id if role == "hospital" else None,
                blood_bank_id=user_id if role == "blood_bank" else None
            )

            email_details = {
                "email": organization["email"],
                "name": organization["name"],
                "document_type": document["document_type"],
                "reason": rejection_reason
            }

        # Commit verification and token together.
        conn.commit()

    except Exception:
        conn.rollback()
        current_app.logger.exception(
            "Organization verification failed"
        )
        return jsonify({
            "status": "error",
            "message": "Unable to update organization verification"
        }), 500

    finally:
        cursor.close()
        conn.close()

    # Send email only after successful database commit.
    email_sent = None

    if decision == "Rejected":
        try:
            email_result = send_organization_rejection_email(
                email_details["email"],
                email_details["name"],
                email_details["document_type"],
                email_details["reason"],
                token
            )

            email_sent = email_result is not False

        except Exception:
            current_app.logger.exception(
                "Organization rejection email failed"
            )
            email_sent = False

    return jsonify({
        "status": "success",
        "message": f"{role} registration {decision.lower()}",
        "document_id": document_id,
        "verification_status": decision,
        "email_sent": email_sent
    }), 200


@admin_bp.route("/organizations", methods=["GET"])
@role_required("admin")
def get_organizations():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT hospital_id AS id, name, email,
                   registration_no, verification_status
            FROM hospital
        """)
        hospitals = cursor.fetchall()

        cursor.execute("""
            SELECT blood_bank_id AS id, name, email,
                license_no AS registration_no,
                verification_status
            FROM blood_bank
        """)
        blood_banks = cursor.fetchall()

        return jsonify({
            "status": "success",
            "hospitals": hospitals,
            "blood_banks": blood_banks
        }), 200

    finally:
        cursor.close()
        conn.close()

@admin_bp.route("/donors", methods=["GET"])
@role_required("admin")
def get_all_donors():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT donor_id AS id,
                   name,
                   email,
                   blood_group,
                   verification_status,
                   availability_status AS availability
            FROM donor
            ORDER BY donor_id DESC
        """)

        donors = cursor.fetchall()

        return jsonify({
            "status": "success",
            "donors": donors,
            "total": len(donors)
        }), 200

    finally:
        cursor.close()
        conn.close()

@admin_bp.route("/emergency-requests", methods=["GET"])
@role_required("admin")
def get_all_emergency_requests():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT
                er.request_id AS id,
                er.hospital_id,
                h.name AS hospital_name,
                er.blood_group,
                er.urgency,
                er.request_status,
                er.created_at
            FROM emergency_requests er
            LEFT JOIN hospital h
                ON er.hospital_id = h.hospital_id
            ORDER BY er.created_at DESC
        """)

        requests = cursor.fetchall()

        for item in requests:
            if item["created_at"]:
                item["created_at"] = item["created_at"].isoformat()

        return jsonify({
            "status": "success",
            "requests": requests,
            "total": len(requests)
        }), 200

    finally:
        cursor.close()
        conn.close()


@admin_bp.route("/emergency-requests/<int:request_id>", methods=["GET"])
@role_required("admin")
def get_emergency_request_details(request_id):

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        # Fetch emergency request and hospital details.
        cursor.execute("""
            SELECT
                er.*,
                h.name AS hospital_name,
                h.email AS hospital_email,
                h.phone AS hospital_phone,
                h.address AS hospital_address,
                h.registration_no AS hospital_registration_no
            FROM emergency_requests er
            JOIN hospital h
                ON er.hospital_id = h.hospital_id
            WHERE er.request_id = %s
        """, (request_id,))

        emergency = cursor.fetchone()

        if not emergency:
            return jsonify({
                "status": "error",
                "message": "Emergency request not found"
            }), 404

        # Fetch only donors who accepted the request.
        cursor.execute("""
            SELECT
                dm.match_id,
                dm.donor_id,
                d.name AS donor_name,
                d.phone AS donor_phone,
                d.email AS donor_email,
                d.blood_group,
                dm.distance_km,
                dm.donor_response,
                dm.response_at,
                dm.donation_status,
                dm.match_status
            FROM donor_matches dm
            JOIN donor d
                ON dm.donor_id = d.donor_id
            WHERE dm.request_id = %s
              AND dm.donor_response = 'Accepted'
            ORDER BY dm.response_at DESC
        """, (request_id,))

        accepted_donors = cursor.fetchall()

        for donor in accepted_donors:
            if donor["response_at"]:
                donor["response_at"] = (
                    donor["response_at"].isoformat()
                )

            if donor["distance_km"] is not None:
                donor["distance_km"] = float(
                    donor["distance_km"]
                )

        # Fetch prescription document information.
        cursor.execute("""
            SELECT
                document_id,
                document_type,
                original_filename,
                mime_type,
                file_size
            FROM emergency_request_documents
            WHERE request_id = %s
              AND document_type = 'Prescription'
            ORDER BY document_id DESC
            LIMIT 1
        """, (request_id,))

        prescription = cursor.fetchone()

        if prescription:
            prescription["view_url"] = (
                f"/api/admin/emergency-requests/"
                f"{request_id}/prescription"
            )

            prescription["download_url"] = (
                f"/api/admin/emergency-requests/"
                f"{request_id}/prescription?download=1"
            )

        # Convert datetime values for JSON.
        for key, value in emergency.items():
            if hasattr(value, "isoformat"):
                emergency[key] = value.isoformat()

        return jsonify({
            "status": "success",
            "request": emergency,
            "accepted_donors": accepted_donors,
            "prescription": prescription
        }), 200

    except Exception:
        current_app.logger.exception(
            "Failed to fetch emergency request details"
        )

        return jsonify({
            "status": "error",
            "message": "Failed to fetch emergency request details"
        }), 500

    finally:
        cursor.close()
        conn.close()


@admin_bp.route(
    "/emergency-requests/<int:request_id>/prescription",
    methods=["GET"]
)
@role_required("admin")
def get_emergency_request_prescription(request_id):

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT
                document_data,
                original_filename,
                mime_type
            FROM emergency_request_documents
            WHERE request_id = %s
              AND document_type = 'Prescription'
            ORDER BY document_id DESC
            LIMIT 1
        """, (request_id,))

        document = cursor.fetchone()

        if not document:
            return jsonify({
                "message": "Prescription not found"
            }), 404

        # Decrypt the stored prescription.
        file_data = retrieve_document(
            document["document_data"]
        )

        download = request.args.get("download") == "1"

        return send_file(
            BytesIO(file_data),
            mimetype=document["mime_type"],
            as_attachment=download,
            download_name=document["original_filename"],
            max_age=0
        )

    except Exception:
        current_app.logger.exception(
            "Failed to retrieve emergency prescription"
        )

        return jsonify({
            "message": "Failed to retrieve prescription"
        }), 500

    finally:
        cursor.close()
        conn.close()

@admin_bp.route("/hospitals/<int:hospital_id>", methods=["GET"])
@role_required("admin")
def get_hospital_details(hospital_id):

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT
                hospital_id,
                name,
                email,
                phone,
                registration_no,
                address,
                latitude,
                longitude,
                verification_status,
                created_at,
                verified_by
            FROM hospital
            WHERE hospital_id = %s
        """, (hospital_id,))

        hospital = cursor.fetchone()

        if not hospital:
            return jsonify({
                "status": "error",
                "message": "Hospital not found"
            }), 404

        if hospital["created_at"]:
            hospital["created_at"] = (
                hospital["created_at"].isoformat()
            )

        # Fetch all registration document versions.
        cursor.execute("""
            SELECT
                document_id,
                document_type,
                original_filename,
                mime_type,
                file_size,
                verification_status,
                rejection_reason,
                version_number,
                is_current,
                uploaded_at,
                reviewed_at
            FROM organization_documents
            WHERE hospital_id = %s
            ORDER BY version_number DESC
        """, (hospital_id,))

        documents = cursor.fetchall()

        for document in documents:
            for key in ("uploaded_at", "reviewed_at"):
                if document[key]:
                    document[key] = document[key].isoformat()

            document["is_current"] = bool(
                document["is_current"]
            )

            document["view_url"] = (
                f"/api/organization-documents/"
                f"{document['document_id']}/view"
            )

            document["download_url"] = (
                f"/api/organization-documents/"
                f"{document['document_id']}/download"
            )

        return jsonify({
            "status": "success",
            "hospital": hospital,
            "documents": documents
        }), 200

    except Exception:
        current_app.logger.exception(
            "Failed to fetch hospital details"
        )
        return jsonify({
            "status": "error",
            "message": "Failed to fetch hospital details"
        }), 500

    finally:
        cursor.close()
        conn.close()


@admin_bp.route("/blood-banks/<int:blood_bank_id>", methods=["GET"])
@role_required("admin")
def get_blood_bank_details(blood_bank_id):

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT
                blood_bank_id,
                name,
                email,
                phone,
                license_no,
                address,
                latitude,
                longitude,
                verification_status,
                created_at,
                verified_by
            FROM blood_bank
            WHERE blood_bank_id = %s
        """, (blood_bank_id,))

        blood_bank = cursor.fetchone()

        if not blood_bank:
            return jsonify({
                "status": "error",
                "message": "Blood bank not found"
            }), 404

        if blood_bank["created_at"]:
            blood_bank["created_at"] = (
                blood_bank["created_at"].isoformat()
            )

        # Fetch all blood bank document versions.
        cursor.execute("""
            SELECT
                document_id,
                document_type,
                original_filename,
                mime_type,
                file_size,
                verification_status,
                rejection_reason,
                version_number,
                is_current,
                uploaded_at,
                reviewed_at
            FROM organization_documents
            WHERE blood_bank_id = %s
            ORDER BY version_number DESC
        """, (blood_bank_id,))

        documents = cursor.fetchall()

        for document in documents:
            for key in ("uploaded_at", "reviewed_at"):
                if document[key]:
                    document[key] = document[key].isoformat()

            document["is_current"] = bool(
                document["is_current"]
            )

            document["view_url"] = (
                f"/api/organization-documents/"
                f"{document['document_id']}/view"
            )

            document["download_url"] = (
                f"/api/organization-documents/"
                f"{document['document_id']}/download"
            )

        return jsonify({
            "status": "success",
            "blood_bank": blood_bank,
            "documents": documents
        }), 200

    except Exception:
        current_app.logger.exception(
            "Failed to fetch blood bank details"
        )
        return jsonify({
            "status": "error",
            "message": "Failed to fetch blood bank details"
        }), 500

    finally:
        cursor.close()
        conn.close()
