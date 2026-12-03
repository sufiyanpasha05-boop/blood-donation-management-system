
import os
from dotenv import load_dotenv

load_dotenv(".env.cloud", override=True)

# Map existing cloud settings to Flask database settings
os.environ["DB_PROVIDER"] = "cloud"

for key in ["HOST", "PORT", "NAME", "USER", "PASSWORD"]:
    os.environ[f"DB_{key}"] = os.environ[f"CLOUD_DB_{key}"]

from db import get_db_connection

conn = get_db_connection()

cursor = conn.cursor(dictionary=True)

try:
    cursor.execute("SELECT DATABASE() AS db_name")
    print("Database:", cursor.fetchone()["db_name"])

    cursor.execute("SHOW COLUMNS FROM admin")
    print("Admin columns:", [
        row["Field"] for row in cursor.fetchall()
    ])

    cursor.execute("SELECT COUNT(*) AS total FROM admin")
    print("Admin account count:", cursor.fetchone()["total"])

    cursor.execute("SELECT admin_id, email FROM admin")
    for row in cursor.fetchall():
        print("Admin ID:", row["admin_id"])
        print("Email:", row["email"])

finally:
    cursor.close()
    conn.close()
