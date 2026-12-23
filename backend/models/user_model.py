
from db import get_db_connection
from mysql.connector import IntegrityError


def create_user(
    role, full_name, email, phone, password_hash,
    registration_no, address, latitude, longitude,
    prepared_document
):
    if role not in ("hospital", "blood_bank"):
        raise ValueError("Invalid registration role")

    if not prepared_document:
        raise ValueError("Licensing document is required")

    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        for table in ("hospital", "blood_bank"):
            cursor.execute(
                f"SELECT 1 FROM {table} WHERE email = %s OR phone = %s LIMIT 1",
                (email, phone)
            )
            if cursor.fetchone():
                raise ValueError("Email or phone is already registered")

        cursor.execute(
            "SELECT 1 FROM admin WHERE email = %s LIMIT 1",
            (email,)
        )
        if cursor.fetchone():
            raise ValueError("Email is already registered")

        if role == "hospital":
            query = """
                INSERT INTO hospital (
                    name, registration_no, phone, email,
                    address, latitude, longitude,
                    password, verification_status
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            """
            document_type = "Hospital Registration Certificate"
        else:
            query = """
                INSERT INTO blood_bank (
                    name, license_no, phone, email,
                    address, latitude, longitude,
                    password, verification_status
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            """
            document_type = "Blood Bank License"

        values = (
            full_name,
            registration_no,
            phone,
            email,
            address,
            latitude,
            longitude,
            password_hash,
            "Pending"
        )

        cursor.execute(query, values)
        user_id = cursor.lastrowid

        # Save encrypted organization document.
        if role == "hospital":
            cursor.execute("""
                INSERT INTO organization_documents (
                    hospital_id,
                    document_type,
                    document_data,
                    original_filename,
                    mime_type,
                    file_size,
                    verification_status,
                    version_number,
                    is_current
                )
                VALUES (%s, %s, %s, %s, %s, %s, 'Pending', 1, 1)
            """, (
                user_id,
                document_type,
                prepared_document["document_data"],
                prepared_document["original_filename"],
                prepared_document["mime_type"],
                prepared_document["file_size"]
            ))
        else:
            cursor.execute("""
                INSERT INTO organization_documents (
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
                VALUES (%s, %s, %s, %s, %s, %s, 'Pending', 1, 1)
            """, (
                user_id,
                document_type,
                prepared_document["document_data"],
                prepared_document["original_filename"],
                prepared_document["mime_type"],
                prepared_document["file_size"]
            ))

        document_id = cursor.lastrowid

        # Record document upload in audit log.
        cursor.execute("""
            INSERT INTO document_audit_logs (
                document_category,
                document_id,
                actor_role,
                actor_id,
                action,
                remarks
            )
            VALUES ('Organization', %s, %s, %s, 'Uploaded', %s)
        """, (
            document_id,
            "Hospital" if role == "hospital" else "Blood Bank",
            user_id,
            document_type
        ))

        conn.commit()
        return user_id

    except IntegrityError:
        conn.rollback()
        raise ValueError(
            "Registration conflicts with an existing account"
        )

    except Exception:
        conn.rollback()
        raise

    finally:
        cursor.close()
        conn.close()


def get_user_by_email_or_phone(login):
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT
                hospital_id AS user_id,
                'hospital' AS role,
                name AS full_name,
                email,
                phone,
                password AS password_hash,
                verification_status
            FROM hospital
            WHERE email = %s OR phone = %s
            LIMIT 1
        """, (login, login))

        user = cursor.fetchone()
        if user:
            return user

        cursor.execute("""
            SELECT
                blood_bank_id AS user_id,
                'blood_bank' AS role,
                name AS full_name,
                email,
                phone,
                password AS password_hash,
                verification_status
            FROM blood_bank
            WHERE email = %s OR phone = %s
            LIMIT 1
        """, (login, login))

        user = cursor.fetchone()
        if user:
            return user

        cursor.execute("""
            SELECT
                admin_id AS user_id,
                'admin' AS role,
                name AS full_name,
                email,
                NULL AS phone,
                password AS password_hash,
                'Verified' AS verification_status
            FROM admin
            WHERE email = %s
            LIMIT 1
        """, (login,))

        return cursor.fetchone()

    finally:
        cursor.close()
        conn.close()