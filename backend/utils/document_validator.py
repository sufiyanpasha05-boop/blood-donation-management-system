
import filetype
from pathlib import Path

MAX_FILE_SIZE = 5 * 1024 * 1024

ALLOWED_TYPES = {
    ".pdf": "application/pdf",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png"
}


def validate_document(file):

    if file is None or not file.filename:
        raise ValueError("Document is required")

    extension = Path(file.filename).suffix.lower()

    if extension not in ALLOWED_TYPES:
        raise ValueError(
            "Only PDF, JPEG and PNG files are allowed"
        )

    file_data = file.read(MAX_FILE_SIZE + 1)

    if not file_data:
        raise ValueError("Document is empty")

    if len(file_data) > MAX_FILE_SIZE:
        raise ValueError(
            "Document size must not exceed 5 MB"
        )

    detected_type = filetype.guess(file_data)

    if detected_type is None:
        raise ValueError("Invalid document format")

    if detected_type.mime != ALLOWED_TYPES[extension]:
        raise ValueError(
            "File content does not match its extension"
        )

    return {
        "file_data": file_data,
        "mime_type": detected_type.mime,
        "file_size": len(file_data),
        "original_filename": file.filename
    }
