
import os
from cryptography.fernet import Fernet, InvalidToken
from dotenv import load_dotenv

load_dotenv()


def get_cipher():
    key = os.getenv("DOCUMENT_ENCRYPTION_KEY")

    if not key:
        raise RuntimeError(
            "Document encryption key is not configured"
        )

    return Fernet(key.encode())


def encrypt_document(file_data: bytes) -> bytes:
    if not file_data:
        raise ValueError("Document is empty")

    return get_cipher().encrypt(file_data)


def decrypt_document(encrypted_data: bytes) -> bytes:
    if not encrypted_data:
        raise ValueError("Encrypted document is empty")

    try:
        return get_cipher().decrypt(bytes(encrypted_data))

    except InvalidToken:
        raise ValueError(
            "Document decryption failed"
        ) from None
