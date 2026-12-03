
import os
from dotenv import load_dotenv

load_dotenv()
import json

with open("gmail_token.json", "r", encoding="utf-8") as f:
    os.environ["GMAIL_TOKEN_JSON"] = json.dumps(json.load(f))

from gmail_service import send_gmail

recipient = os.getenv("SMTP_EMAIL")

if not recipient:
    raise RuntimeError("SMTP_EMAIL is missing")

send_gmail(
    recipient,
    "RaktaSahay Gmail API Test",
    "This is a test notification from RaktaSahay."
)

print("Gmail API accepted the test email!")
