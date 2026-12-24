
from utils.document_validator import validate_document
from utils.document_crypto import encrypt_document, decrypt_document


def prepare_document(file):
    validated = validate_document(file)

    return {
        "document_data": encrypt_document(validated["file_data"]),
        "original_filename": validated["original_filename"],
        "mime_type": validated["mime_type"],
        "file_size": validated["file_size"]
    }


def retrieve_document(encrypted_data):
    return decrypt_document(encrypted_data)
