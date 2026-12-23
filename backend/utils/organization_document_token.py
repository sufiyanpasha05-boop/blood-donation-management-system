
import secrets
import hashlib


TOKEN_EXPIRY_HOURS = 48


def hash_organization_token(token):
    return hashlib.sha256(
        token.encode("utf-8")
    ).hexdigest()


def generate_organization_token():
    return secrets.token_urlsafe(32)


def create_organization_resubmission_token(
    cursor, document_id, hospital_id=None, blood_bank_id=None
):
    if (hospital_id is None) == (blood_bank_id is None):
        raise ValueError("Exactly one organization ID is required")

    token = generate_organization_token()
    token_hash = hash_organization_token(token)

    # Revoke previous unused tokens for this document
    cursor.execute("""
        UPDATE organization_document_tokens
        SET revoked_at = UTC_TIMESTAMP()
        WHERE document_id = %s
          AND used_at IS NULL
          AND revoked_at IS NULL
    """, (document_id,))

    cursor.execute("""
        INSERT INTO organization_document_tokens (
            document_id,
            hospital_id,
            blood_bank_id,
            token_hash,
            expires_at
        )
        VALUES (
            %s, %s, %s, %s,
            DATE_ADD(
                UTC_TIMESTAMP(),
                INTERVAL 48 HOUR
            )
        )
    """, (
        document_id,
        hospital_id,
        blood_bank_id,
        token_hash
    ))

    return token
