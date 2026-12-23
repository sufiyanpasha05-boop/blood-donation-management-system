
import secrets
import hashlib

TOKEN_EXPIRY_HOURS = 24


def hash_document_token(token):
    return hashlib.sha256(
        token.encode("utf-8")
    ).hexdigest()


def generate_document_token():
    return secrets.token_urlsafe(32)


def create_resubmission_token(cursor, donor_id, document_id):
    token = generate_document_token()
    token_hash = hash_document_token(token)

    # Revoke previous unused tokens for this document only
    cursor.execute("""
        UPDATE donor_document_tokens
        SET revoked_at = UTC_TIMESTAMP()
        WHERE donor_id = %s
          AND document_id = %s
          AND used_at IS NULL
          AND revoked_at IS NULL
    """, (donor_id, document_id))

    # Store only the hashed token
    cursor.execute("""
        INSERT INTO donor_document_tokens (
            donor_id,
            document_id,
            token_hash,
            expires_at
        )
        VALUES (
            %s, %s, %s,
            DATE_ADD(UTC_TIMESTAMP(), INTERVAL 24 HOUR)
        )
    """, (donor_id, document_id, token_hash))

    return token