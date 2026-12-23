
import os
from services.email_service import send_email


def send_organization_rejection_email(
    email, organization_name, document_type, reason, token
):
    frontend_url = os.getenv("FRONTEND_URL")

    if not frontend_url:
        raise RuntimeError("FRONTEND_URL is missing")

    reapplication_url = (
        f"{frontend_url.rstrip('/')}"
        f"/organization/reapply/{token}"
    )

    subject = "RaktaSahay - Organization Document Verification Rejected"

    message = f"""Dear {organization_name},

Your organization registration document has been reviewed.

Verification Status: Rejected

Document: {document_type}

Rejection Reason:
{reason}

Please upload a corrected document using this secure link:

{reapplication_url}

Important:
- This link expires in 48 hours.
- This link can only be used once.
- No login is required.
- Do not share this link with anyone.

Your organization registration will be reviewed again after resubmission.

Regards,
Team RaktaSahay
"""

    return send_email(email, subject, message)
