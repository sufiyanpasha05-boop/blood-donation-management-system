
import re
import math
import traceback

from flask import Blueprint, request, jsonify, g

from utils.auth import token_required, role_required

from services.auth_service import (
    register_user,
    login_user,
    create_token
)


auth_bp = Blueprint(
    "auth",
    __name__,
    url_prefix="/api/auth"
)


# ----------------------------------
# VALIDATION HELPERS
# ----------------------------------

def validate_registration_document(file):

    if file is None or not file.filename:
        return "Registration document is required."

    allowed_extensions = {"pdf", "jpg", "jpeg", "png"}

    extension = file.filename.rsplit(".", 1)[-1].lower()

    if "." not in file.filename or extension not in allowed_extensions:
        return "Only PDF, JPG and PNG documents are allowed."

    # Check actual file size (maximum 5 MB)
    file.stream.seek(0, 2)
    file_size = file.stream.tell()
    file.stream.seek(0)

    if file_size == 0:
        return "Uploaded document cannot be empty."

    if file_size > 5 * 1024 * 1024:
        return "Document size must not exceed 5 MB."

    # Verify actual file signature
    signature = file.stream.read(8)
    file.stream.seek(0)

    valid_signatures = {
        "pdf": signature.startswith(b"%PDF-"),
        "jpg": signature.startswith(b"\xff\xd8\xff"),
        "jpeg": signature.startswith(b"\xff\xd8\xff"),
        "png": signature.startswith(b"\x89PNG\r\n\x1a\n")
    }

    if not valid_signatures.get(extension, False):
        return "Document content does not match its file extension."

    return None


def validate_organization_registration(data, registration_document):

    errors = {}

    role = (data.get("role") or "").strip()
    full_name = (data.get("full_name") or "").strip()
    registration_no = (data.get("registration_no") or "").strip()
    email = (data.get("email") or "").strip()
    phone = (data.get("phone") or "").strip()
    address = (data.get("address") or "").strip()
    password = data.get("password") or ""
    latitude = (data.get("latitude") or "").strip()
    longitude = (data.get("longitude") or "").strip()

    # Organization role
    if role not in ("hospital", "blood_bank"):
        errors["role"] = "Only hospitals and blood banks can register."

    # Organization name
    if not full_name:
        errors["full_name"] = "Organization name is required."
    elif not 2 <= len(full_name) <= 150:
        errors["full_name"] = "Organization name must contain 2 to 150 characters."
    elif not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 &().,'/-]{1,149}", full_name):
        errors["full_name"] = "Please enter a valid organization name."

    # Registration number
    if not registration_no:
        errors["registration_no"] = "Registration number is required."
    elif not 3 <= len(registration_no) <= 50:
        errors["registration_no"] = "Registration number must contain 3 to 50 characters."
    elif not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 /-]{2,49}", registration_no):
        errors["registration_no"] = "Please enter a valid registration number."

    # Email
    if not email:
        errors["email"] = "Email address is required."
    elif len(email) > 254 or not re.fullmatch(
        r"[^@\s]+@[^@\s]+\.[^@\s]+", email
    ):
        errors["email"] = "Please enter a valid email address."

    # Indian mobile number
    if not phone:
        errors["phone"] = "Phone number is required."
    elif not re.fullmatch(r"(?:\+91[\s-]?)?[6-9]\d{9}", phone):
        errors["phone"] = "Enter a valid 10-digit Indian mobile number."

    # Address
    if not address:
        errors["address"] = "Organization address is required."
    elif not 5 <= len(address) <= 300:
        errors["address"] = "Address must contain 5 to 300 characters."

    # Password
    if not password:
        errors["password"] = "Password is required."
    elif len(password) < 12:
        errors["password"] = "Password must contain at least 12 characters."

    # Coordinates
    latitude_value = None
    longitude_value = None

    if not latitude:
        errors["latitude"] = "Latitude is required."
    else:
        try:
            latitude_value = float(latitude)

            if not math.isfinite(latitude_value) or not -90 <= latitude_value <= 90:
                errors["latitude"] = "Latitude must be between -90 and 90."

        except (ValueError, TypeError):
            errors["latitude"] = "Please enter a valid latitude."

    if not longitude:
        errors["longitude"] = "Longitude is required."
    else:
        try:
            longitude_value = float(longitude)

            if not math.isfinite(longitude_value) or not -180 <= longitude_value <= 180:
                errors["longitude"] = "Longitude must be between -180 and 180."

        except (ValueError, TypeError):
            errors["longitude"] = "Please enter a valid longitude."

    # Registration document
    document_error = validate_registration_document(registration_document)

    if document_error:
        errors["registration_document"] = document_error

    return errors, latitude_value, longitude_value


# ----------------------------------
# 1. HOSPITAL / BLOOD BANK REGISTER
# ----------------------------------

@auth_bp.route("/register", methods=["POST"])
def register():

    data = request.form
    registration_document = request.files.get("registration_document")

    errors, latitude, longitude = validate_organization_registration(
        data,
        registration_document
    )

    if errors:
        return jsonify({
            "status": "error",
            "message": next(iter(errors.values())),
            "errors": errors
        }), 400

    try:
        user_id = register_user(
            role=data.get("role").strip(),
            full_name=data.get("full_name").strip(),
            email=data.get("email").strip(),
            phone=data.get("phone").strip(),
            password=data.get("password"),
            registration_no=data.get("registration_no").strip(),
            address=data.get("address").strip(),
            latitude=latitude,
            longitude=longitude,
            registration_document=registration_document
        )

        return jsonify({
            "status": "success",
            "message": "Registration submitted with licensing document. Awaiting admin verification.",
            "user_id": user_id,
            "verification_status": "Pending",
            "document_status": "Pending"
        }), 201

    except ValueError as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 400

    except Exception:
        print("REGISTRATION ERROR:", flush=True)
        traceback.print_exc()

        return jsonify({
            "status": "error",
            "message": "Registration failed due to a server error"
        }), 500


# ----------------------------------
# 2. LOGIN
# ----------------------------------

@auth_bp.route("/login", methods=["POST"])
def login():

    data = request.get_json(silent=True) or {}

    login_value = data.get("login")
    password = data.get("password")

    if not login_value or not password:
        return jsonify({
            "status": "error",
            "message": "Email/phone and password are required"
        }), 400

    try:
        user, error = login_user(
            login_value,
            password
        )

        if error:
            return jsonify({
                "status": "error",
                "message": error
            }), 401

        token = create_token(user)

        return jsonify({
            "status": "success",
            "message": "Login successful",
            "token": token,
            "user": {
                "user_id": user["user_id"],
                "role": user["role"],
                "full_name": user["full_name"],
                "email": user["email"],
                "phone": user["phone"],
                "verification_status": user["verification_status"]
            }
        }), 200

    except Exception:
        print("LOGIN ERROR:", flush=True)
        traceback.print_exc()

        return jsonify({
            "status": "error",
            "message": "An internal server error occurred"
        }), 500


# ----------------------------------
# 3. AUTHENTICATED USER
# ----------------------------------

@auth_bp.route("/me", methods=["GET"])
@token_required
def me():

    return jsonify({
        "status": "success",
        "message": "Authenticated user",
        "user": {
            "user_id": g.current_user["user_id"],
            "role": g.current_user["role"]
        }
    }), 200


# ----------------------------------
# 4. HOSPITAL ACCESS TEST
# ----------------------------------

@auth_bp.route("/hospital-test", methods=["GET"])
@role_required("hospital")
def hospital_test():

    return jsonify({
        "status": "success",
        "message": "Hospital access granted",
        "hospital_id": g.current_user["user_id"]
    }), 200
