
import json
from google_auth_oauthlib.flow import InstalledAppFlow

SCOPES = [
    "https://www.googleapis.com/auth/gmail.send"
]

flow = InstalledAppFlow.from_client_secrets_file(
    "gmail_credentials.json",
    SCOPES
)

credentials = flow.run_local_server(
    port=0,
    access_type="offline",
    prompt="consent"
)

with open("gmail_token.json", "w") as file:
    file.write(credentials.to_json())

print("\nGmail OAuth token generated successfully!")
print("Saved in gmail_token.json")
