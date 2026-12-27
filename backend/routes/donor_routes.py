import os
import uuid
import re
import math
from datetime import date
from io import BytesIO

from flask import (
    current_app,
    Blueprint,
    request,
    jsonify,
    g,
    send_from_directory,
    send_file
)

from werkzeug.utils import secure_filename
from mysql.connector import IntegrityError

from db import get_db_connection
from utils.auth import role_required
from services.document_service import prepare_document, retrieve_document
from utils.document_access import can_access_donor
from utils.document_token import create_resubmission_token

from services.donor_email_service import (
    send_donor_approval_email,
    send_donor_rejection_email
)

donor_bp = Blueprint(
    "donors", __name__, url_prefix="/api/donors"
)

UPLOAD_DIR = os.path.join(
    os.path.dirname(os.path.dirname(__file__)),
    "uploads", "donors"
)

ALLOWED_EXTENSIONS = {"pdf", "png", "jpg", "jpeg"}
BLOOD_GROUPS = {
    "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"
}


ALLOWED_DOCUMENT_TYPES = {
    "Aadhaar",
    "Driving Licence",
    "PAN Card"
}

ALLOWED_GENDERS = {
    "Male",
    "Female",
    "Other"
}


def validate_donor_input(data):
    name = data.get("name", "").strip()
    age_value = data.get("age", "").strip()
    gender = data.get("gender", "").strip()
    blood_group = data.get("blood_group", "").strip().upper()
    phone = data.get("phone", "").strip()
    email = data.get("email", "").strip()
    address = data.get("address", "").strip()
    latitude_value = data.get("latitude", "").strip()
    longitude_value = data.get("longitude", "").strip()
    document_type = data.get("document_type", "").strip()
    last_donation = data.get("last_donation_date", "").strip() or None

    if not name or len(name) < 2 or len(name) > 100:
        raise ValueError("Name must contain 2 to 100 characters")

    if not re.fullmatch(r"[A-Za-z][A-Za-z .'-]*", name):
        raise ValueError("Name contains invalid characters")

    try:
        age = int(age_value)
    except (ValueError, TypeError):
        raise ValueError("Please enter a valid age")

    if not 18 <= age <= 65:
        raise ValueError("Age must be between 18 and 65")

    if gender and gender not in ALLOWED_GENDERS:
        raise ValueError("Please select a valid gender")

    if blood_group not in BLOOD_GROUPS:
        raise ValueError("Please select a valid blood group")

    if not re.fullmatch(r"(?:\+91[\s-]?)?[6-9]\d{9}", phone):
        raise ValueError("Enter a valid 10-digit Indian mobile number")

    # Email is mandatory
    if not email:
        raise ValueError("Email address is required")

    if len(email) > 254 or not re.fullmatch(
        r"[^@\s]+@[^@\s]+\.[^@\s]+", email
    ):
        raise ValueError("Enter a valid email address")

    if len(address) < 5 or len(address) > 300:
        raise ValueError("Address must contain 5 to 300 characters")

    try:
        latitude = float(latitude_value)
        longitude = float(longitude_value)
    except (ValueError, TypeError):
        raise ValueError("Enter valid location coordinates")
    
    if not math.isfinite(latitude) or not math.isfinite(longitude):
        raise ValueError("Invalid location coordinates")

    if not -90 <= latitude <= 90:
        raise ValueError("Latitude must be between -90 and 90")

    if not -180 <= longitude <= 180:
        raise ValueError("Longitude must be between -180 and 180")

    if document_type not in ALLOWED_DOCUMENT_TYPES:
        raise ValueError("Please select a valid identity document type")

    if last_donation:
        try:
            donation_date = date.fromisoformat(last_donation)
        except ValueError:
            raise ValueError("Enter a valid last donation date")

        if donation_date > date.today():
            raise ValueError("Last donation date cannot be in the future")

    return {
        "name": name,
        "age": age,
        "gender": gender or None,
        "blood_group": blood_group,
        "phone": phone,
        "email": email,
        "address": address,
        "latitude": latitude,
        "longitude": longitude,
        "document_type": document_type,
        "last_donation_date": last_donation
    }




@donor_bp.route("/register", methods=["POST"])
def register_donor():

    data = request.form

    blood_file = request.files.get("blood_group_document")
    identity_file = request.files.get("identity_document")

    # Validate all form fields and documents
    try:
        validated = validate_donor_input(data)

        if not blood_file or not identity_file:
            raise ValueError(
                "Both blood group and identity documents are required"
            )

        prepared_blood = prepare_document(blood_file)
        prepared_identity = prepare_document(identity_file)

    except ValueError as error:
        return jsonify({
            "status": "error",
            "message": str(error)
        }), 400

    except Exception:
        current_app.logger.exception(
            "Donor registration document processing failed"
        )
        return jsonify({
            "status": "error",
            "message": "Unable to process uploaded documents"
        }), 400

    conn = None
    cursor = None

    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        cursor.execute("START TRANSACTION")

        # Create donor record
        cursor.execute("""
            INSERT INTO donor (
                name,
                age,
                gender,
                blood_group,
                phone,
                email,
                address,
                latitude,
                longitude,
                registration_source,
                supporting_document,
                document_type,
                verification_status,
                availability_status,
                last_donation_date
            )
            VALUES (
                %s, %s, %s, %s, %s,
                %s, %s, %s, %s, %s,
                %s, %s, %s, %s, %s
            )
        """, (
            validated["name"],
            validated["age"],
            validated["gender"],
            validated["blood_group"],
            validated["phone"],
            validated["email"],
            validated["address"],
            validated["latitude"],
            validated["longitude"],
            "Individual",
            None,
            validated["document_type"],
            "Pending",
            "Unavailable",
            validated["last_donation_date"]
        ))

        donor_id = cursor.lastrowid

        # Save both documents independently
        documents = [
            (
                "Blood Group",
                "Blood Group Certificate",
                prepared_blood
            ),
            (
                "Identity",
                validated["document_type"],
                prepared_identity
            )
        ]

        for category, doc_type, prepared in documents:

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
                    %s, %s, %s, %s, %s,
                    %s, %s, 'Pending', 1, TRUE
                )
            """, (
                donor_id,
                category,
                doc_type,
                prepared["document_data"],
                prepared["original_filename"],
                prepared["mime_type"],
                prepared["file_size"]
            ))

            document_id = cursor.lastrowid

            # Audit log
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
                    'Donor', %s, 'Donor', %s,
                    'Uploaded', %s, %s
                )
            """, (
                document_id,
                donor_id,
                f"Initial {category} document submitted",
                request.remote_addr
            ))

        conn.commit()

        return jsonify({
            "status": "success",
            "message": (
                "Registration submitted. Both documents "
                "are awaiting admin verification."
            ),
            "donor_id": donor_id,
            "verification_status": "Pending",
            "documents": {
                "blood_group": "Pending",
                "identity": "Pending"
            }
        }), 201

    except Exception:
        if conn:
            conn.rollback()

        current_app.logger.exception(
            "Donor registration database operation failed"
        )

        return jsonify({
            "status": "error",
            "message": "Unable to complete donor registration"
        }), 500

    finally:
        if cursor:
            cursor.close()

        if conn:
            conn.close()


@donor_bp.route("/pending", methods=["GET"])
@role_required("admin")
def pending_donors():

    role = g.current_user["role"]
    user_id = g.current_user["user_id"]

    conn = None
    cursor = None

    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)


        query = """
            SELECT
                d.donor_id,
                d.name,
                d.age,
                d.blood_group,
                d.phone,
                d.email,
                d.registration_source,
                d.registered_by_id,
                d.verification_status,
                dd.document_id,
                dd.document_category,
                dd.document_type,
                dd.original_filename,
                dd.verification_status AS document_status,
                dd.rejection_reason,
                dd.version_number,
                dd.uploaded_at

            FROM donor d

            LEFT JOIN donor_documents dd
                ON d.donor_id = dd.donor_id
                AND dd.is_current = TRUE

            WHERE EXISTS (
                SELECT 1
                FROM donor_documents pending_doc
                WHERE pending_doc.donor_id = d.donor_id
                AND pending_doc.is_current = TRUE
                AND pending_doc.verification_status = 'Pending'
            )
        """

        params = []

        if role in ("hospital", "blood_bank"):

            if role == "hospital":
                table = "hospital"
                id_column = "hospital_id"
                source = "Hospital"
            else:
                table = "blood_bank"
                id_column = "blood_bank_id"
                source = "Blood Bank"

            cursor.execute(f"""
                SELECT verification_status
                FROM {table}
                WHERE {id_column} = %s
            """, (user_id,))

            organization = cursor.fetchone()

            if (
                not organization
                or organization["verification_status"] != "Verified"
            ):
                return jsonify({
                    "status": "error",
                    "message": "Organization is not verified"
                }), 403

            query += """
                AND d.registration_source = %s
                AND d.registered_by_id = %s
            """

            params.extend([source, user_id])

        query += " ORDER BY d.donor_id DESC"

        cursor.execute(query, tuple(params))
        donors = cursor.fetchall()

        for donor in donors:

            donor["has_document"] = (
                donor["document_id"] is not None
            )

            if donor["uploaded_at"]:
                donor["uploaded_at"] = (
                    donor["uploaded_at"].isoformat()
                )

        return jsonify({
            "status": "success",
            "total": len(donors),
            "donors": donors
        }), 200

    except Exception:
        return jsonify({
            "status": "error",
            "message": "Unable to load pending donors"
        }), 500

    finally:
        if cursor:
            cursor.close()

        if conn:
            conn.close()



@donor_bp.route("/verify/<int:donor_id>", methods=["PUT"])
@role_required("admin")
def verify_donor(donor_id):

    data = request.get_json(silent=True) or {}

    decision = data.get("decision")
    document_category = data.get("document_category")
    rejection_reason = data.get("rejection_reason") or ""

    role = g.current_user["role"]
    user_id = g.current_user["user_id"]

    if decision not in ("Verified", "Rejected"):
        return jsonify({
            "status": "error",
            "message": "Invalid verification decision"
        }), 400

    if document_category not in ("Identity", "Blood Group"):
        return jsonify({
            "status": "error",
            "message": "Select a valid document category"
        }), 400

    if not isinstance(rejection_reason, str):
        return jsonify({
            "status": "error",
            "message": "Invalid rejection reason"
        }), 400

    rejection_reason = rejection_reason.strip()

    if decision == "Rejected" and not rejection_reason:
        return jsonify({
            "status": "error",
            "message": "Rejection reason is required"
        }), 400

    if len(rejection_reason) > 1000:
        return jsonify({
            "status": "error",
            "message": "Rejection reason is too long"
        }), 400

    actor_roles = {
        "admin": "Admin",
        "hospital": "Hospital",
        "blood_bank": "Blood Bank"
    }

    conn = None
    cursor = None
    email_details = None

    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("START TRANSACTION")

        cursor.execute("""
            SELECT donor_id, name, email
            FROM donor
            WHERE donor_id = %s
            FOR UPDATE
        """, (donor_id,))

        donor = cursor.fetchone()

        if not donor or not can_access_donor(
            cursor, donor_id, role, user_id
        ):
            conn.rollback()
            return jsonify({
                "status": "error",
                "message": "Access denied"
            }), 403

        # Get the selected current document
        cursor.execute("""
            SELECT document_id, verification_status
            FROM donor_documents
            WHERE donor_id = %s
              AND document_category = %s
              AND is_current = TRUE
            FOR UPDATE
        """, (donor_id, document_category))

        document = cursor.fetchone()

        if not document:
            conn.rollback()
            return jsonify({
                "status": "error",
                "message": "Document not found"
            }), 404

        if document["verification_status"] != "Pending":
            conn.rollback()
            return jsonify({
                "status": "error",
                "message": "This document has already been reviewed"
            }), 409

        document_id = document["document_id"]

        admin_id = user_id if role == "admin" else None
        hospital_id = user_id if role == "hospital" else None
        blood_bank_id = user_id if role == "blood_bank" else None

        reason = rejection_reason if decision == "Rejected" else None

        # Update only the selected document
        cursor.execute("""
            UPDATE donor_documents
            SET verification_status = %s,
                rejection_reason = %s,
                reviewed_by = %s,
                reviewed_by_hospital = %s,
                reviewed_by_blood_bank = %s,
                reviewed_by_role = %s,
                reviewed_at = NOW()
            WHERE document_id = %s
        """, (
            decision,
            reason,
            admin_id,
            hospital_id,
            blood_bank_id,
            actor_roles[role],
            document_id
        ))

        # Check both current document statuses
        cursor.execute("""
            SELECT document_category, verification_status
            FROM donor_documents
            WHERE donor_id = %s
              AND is_current = TRUE
        """, (donor_id,))

        current_documents = cursor.fetchall()

        statuses = {
            item["document_category"]: item["verification_status"]
            for item in current_documents
        }

        if "Rejected" in statuses.values():
            overall_status = "Rejected"
        elif (
            statuses.get("Identity") == "Verified"
            and statuses.get("Blood Group") == "Verified"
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
                availability_status = %s,
                verified_by_id = %s,
                verified_by_role = %s
            WHERE donor_id = %s
        """, (
            overall_status,
            availability,
            user_id if overall_status == "Verified" else None,
            role if overall_status == "Verified" else None,
            donor_id
        ))

        # Audit log
        action = "Approved" if decision == "Verified" else "Rejected"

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
            action,
            f"{document_category} document: {decision}. {reason or ''}",
            request.remote_addr
        ))

        # Generate a resubmission token for rejected documents
        resubmission_token = None

        if decision == "Rejected":
            resubmission_token = create_resubmission_token(
                cursor,
                donor_id,
                document_id
            )

        email_details = {
            "email": donor["email"],
            "name": donor["name"],
            "decision": decision,
            "reason": rejection_reason,
            "token": resubmission_token
        }

        conn.commit()

    except Exception:
        if conn:
            conn.rollback()

        current_app.logger.exception(
            "Donor document verification failed"
        )

        return jsonify({
            "status": "error",
            "message": "Unable to complete document verification"
        }), 500

    finally:
        if cursor:
            cursor.close()

        if conn:
            conn.close()

    # Send email after successful database commit
    email_sent = False

    if email_details and email_details["email"]:
        try:
            if decision == "Rejected":
                email_sent = send_donor_rejection_email(
                    email_details["email"],
                    email_details["name"],
                    email_details["reason"],
                    email_details["token"]
                )

            elif overall_status == "Verified":
                email_sent = send_donor_approval_email(
                    email_details["email"],
                    email_details["name"]
                )

        except Exception:
            current_app.logger.exception(
                "Donor verification email failed"
            )

    return jsonify({
        "status": "success",
        "message": f"{document_category} document {decision.lower()} successfully",
        "donor_id": donor_id,
        "document_category": document_category,
        "document_status": decision,
        "verification_status": overall_status,
        "availability_status": availability,
        "email_sent": email_sent
    }), 200



@donor_bp.route("/register-organization", methods=["POST"])
@role_required("hospital", "blood_bank")
def register_organization_donor():

    data = request.form

    blood_file = request.files.get("blood_group_document")
    identity_file = request.files.get("identity_document")

    # Validate fields and documents
    try:
        validated = validate_donor_input(data)

        if not blood_file or not identity_file:
            raise ValueError(
                "Both blood group and identity documents are required"
            )

        prepared_blood = prepare_document(blood_file)
        prepared_identity = prepare_document(identity_file)

    except ValueError as error:
        return jsonify({
            "status": "error",
            "message": str(error)
        }), 400

    except Exception:
        current_app.logger.exception(
            "Organization donor document processing failed"
        )
        return jsonify({
            "status": "error",
            "message": "Unable to process uploaded documents"
        }), 400

    role = g.current_user["role"]
    registered_by_id = g.current_user["user_id"]

    source = "Hospital" if role == "hospital" else "Blood Bank"

    conn = None
    cursor = None

    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        cursor.execute("START TRANSACTION")

        # Confirm that the organization is verified
        table = "hospital" if role == "hospital" else "blood_bank"
        id_column = (
            "hospital_id" if role == "hospital"
            else "blood_bank_id"
        )

        cursor.execute(
            f"""
            SELECT verification_status
            FROM {table}
            WHERE {id_column} = %s
            """,
            (registered_by_id,)
        )

        organization = cursor.fetchone()

        if not organization or organization[0] != "Verified":
            conn.rollback()

            return jsonify({
                "status": "error",
                "message": "Organization is not verified"
            }), 403

        # Create donor record
        cursor.execute("""
            INSERT INTO donor (
                name,
                age,
                gender,
                blood_group,
                phone,
                email,
                address,
                latitude,
                longitude,
                registration_source,
                registered_by_id,
                supporting_document,
                document_type,
                verification_status,
                availability_status,
                last_donation_date
            )
            VALUES (
                %s, %s, %s, %s, %s, %s,
                %s, %s, %s, %s, %s, %s,
                %s, %s, %s, %s
            )
        """, (
            validated["name"],
            validated["age"],
            validated["gender"],
            validated["blood_group"],
            validated["phone"],
            validated["email"],
            validated["address"],
            validated["latitude"],
            validated["longitude"],
            source,
            registered_by_id,
            None,
            validated["document_type"],
            "Pending",
            "Unavailable",
            validated["last_donation_date"]
        ))

        donor_id = cursor.lastrowid

        # Save both documents independently
        documents = [
            (
                "Blood Group",
                "Blood Group Certificate",
                prepared_blood
            ),
            (
                "Identity",
                validated["document_type"],
                prepared_identity
            )
        ]

        for category, doc_type, prepared in documents:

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
                    %s, %s, %s, %s, %s,
                    %s, %s, 'Pending', 1, TRUE
                )
            """, (
                donor_id,
                category,
                doc_type,
                prepared["document_data"],
                prepared["original_filename"],
                prepared["mime_type"],
                prepared["file_size"]
            ))

            document_id = cursor.lastrowid

            # Audit log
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
                    'Donor', %s, %s, %s,
                    'Uploaded', %s, %s
                )
            """, (
                document_id,
                "Hospital" if role == "hospital" else "Blood Bank",
                registered_by_id,
                f"Onsite registration: {category} document",
                request.remote_addr
            ))

        conn.commit()

        return jsonify({
            "status": "success",
            "message": (
                "Donor registered. Both documents "
                "are awaiting verification."
            ),
            "donor_id": donor_id,
            "registration_source": source,
            "verification_status": "Pending",
            "documents": {
                "blood_group": "Pending",
                "identity": "Pending"
            }
        }), 201

    except Exception:
        if conn:
            conn.rollback()

        current_app.logger.exception(
            "Organization donor registration failed"
        )

        return jsonify({
            "status": "error",
            "message": "Unable to register donor"
        }), 500

    finally:
        if cursor:
            cursor.close()

        if conn:
            conn.close()


@donor_bp.route("/<int:donor_id>/document", methods=["GET"])
@role_required("admin")
def view_donor_document(donor_id):

    role = g.current_user["role"]
    user_id = g.current_user["user_id"]

    actor_roles = {
        "admin": "Admin",
        "hospital": "Hospital",
        "blood_bank": "Blood Bank"
    }

    # Identify which document the user wants to view.
    document_category = request.args.get("category")

    if document_category not in ["Identity", "Blood Group"]:
        return jsonify({
            "status": "error",
            "message": "Invalid document category. Use Identity or Blood Group."
        }), 400

    conn = None
    cursor = None

    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        # Check ownership and organization verification.
        if not can_access_donor(cursor, donor_id, role, user_id):
            return jsonify({
                "status": "error",
                "message": "Access denied"
            }), 403

        # Retrieve the requested current document.
        cursor.execute("""
            SELECT
                document_id,
                document_category,
                document_data,
                original_filename,
                mime_type
            FROM donor_documents
            WHERE donor_id = %s
              AND document_category = %s
              AND is_current = TRUE
            ORDER BY version_number DESC
            LIMIT 1
        """, (donor_id, document_category))

        document = cursor.fetchone()

        if not document:
            return jsonify({
                "status": "error",
                "message": "Requested document not found"
            }), 404

        # Decrypt the document in memory.
        decrypted_data = retrieve_document(
            document["document_data"]
        )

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
            VALUES (%s, %s, %s, %s, %s, %s, %s)
        """, (
            "Donor",
            document["document_id"],
            actor_roles[role],
            user_id,
            "Viewed",
            f"{document_category} document accessed",
            request.remote_addr
        ))

        conn.commit()

        # Return the decrypted document.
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
        response.headers["Pragma"] = "no-cache"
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
            "message": "Unable to retrieve document"
        }), 500

    finally:
        if cursor:
            cursor.close()

        if conn:
            conn.close()


@donor_bp.route("/manage", methods=["GET"])
@role_required("admin", "blood_bank")
def manage_donors():
    """List donors for authorized organization dashboards (read-only)."""
    role = g.current_user["role"]
    user_id = g.current_user["user_id"]
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        if role in ("hospital", "blood_bank"):
            table = "hospital" if role == "hospital" else "blood_bank"
            id_col = "hospital_id" if role == "hospital" else "blood_bank_id"
            cursor.execute(
                f"SELECT verification_status FROM {table} WHERE {id_col} = %s",
                (user_id,)
            )
            organization = cursor.fetchone()
            if not organization or organization["verification_status"] != "Verified":
                return jsonify({"status": "error", "message": "Organization is not verified"}), 403

        cursor.execute("""
            SELECT donor_id, name, age, blood_group, phone, email,
                   registration_source, verification_status,
                   availability_status, last_donation_date,
                   total_donations, camp_participation_count,
                   CASE WHEN supporting_document IS NULL OR supporting_document = ''
                        THEN 0 ELSE 1 END AS has_document
            FROM donor
            ORDER BY donor_id DESC
        """)
        donors = cursor.fetchall()
        for donor in donors:
            if donor["last_donation_date"] is not None:
                donor["last_donation_date"] = donor["last_donation_date"].isoformat()
            donor["has_document"] = bool(donor["has_document"])
        return jsonify({"status": "success", "donors": donors}), 200
    except Exception:
        return jsonify({"status": "error", "message": "Unable to load donors"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()
