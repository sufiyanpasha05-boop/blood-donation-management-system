
from google_auth_oauthlib.flow import InstalledAppFlow

SCOPES = [
    "https://www.googleapis.com/auth/gmail.send"
]

flow = InstalledAppFlow.from_client_secrets_file(
    "gmail_credentials.json",
    SCOPES
)

credentials = flow.run_local_server(
    host="localhost",
    port=0,
    open_browser=True,
    authorization_prompt_message="Opening Gmail authorization...",
    success_message="Gmail authorization successful! You can close this tab."
)

with open("gmail_token.json", "w") as token_file:
    token_file.write(credentials.to_json())

print("Gmail authorization token generated successfully!")
