
import os
from services.email_service import send_email


def send_donor_approval_email(email, name):

    subject = "RaktaSahay - Donor Verification Approved"

    message = f"""Dear {name},

Congratulations!

Your identity document has been successfully verified.

Your donor registration is now approved. You may receive blood donation requests based on your eligibility and availability.

Thank you for supporting RaktaSahay and helping save lives.

Regards,
Team RaktaSahay
"""

    return send_email(email, subject, message)


def send_donor_rejection_email(
    email, name, reason, token
):

    frontend_url = os.getenv("FRONTEND_URL")

    if not frontend_url:
        raise RuntimeError("FRONTEND_URL is missing")

    resubmission_url = (
        f"{frontend_url.rstrip('/')}"
        f"/donor/resubmit/{token}"
    )

    subject = "RaktaSahay - Document Verification Rejected"

    message = f"""Dear {name},

Your submitted identity document has been reviewed.

Verification Status: Rejected

Rejection Reason:
{reason}

Please upload a corrected identity document using the secure link below:

{resubmission_url}

Important:
- This link expires in 24 hours.
- This link can only be used once.
- No login or account creation is required.
- Do not share this link with anyone.

Your donor registration will be reviewed again after resubmission.

Regards,
Team RaktaSahay
"""

    return send_email(email, subject, message)
