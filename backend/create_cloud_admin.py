
import os
from getpass import getpass
from dotenv import load_dotenv
from werkzeug.security import generate_password_hash

load_dotenv(".env.cloud", override=True)

os.environ["DB_PROVIDER"] = "cloud"

for key in ["HOST", "PORT", "NAME", "USER", "PASSWORD"]:
    os.environ[f"DB_{key}"] = os.environ[f"CLOUD_DB_{key}"]

from db import get_db_connection

conn = get_db_connection()
cursor = conn.cursor(dictionary=True)

try:
    cursor.execute("SELECT DATABASE() AS db")
    database = cursor.fetchone()["db"]

    if database != "main":
        raise RuntimeError("Not connected to expected cloud database")

    email = input("Admin email: ").strip().lower()
    name = input("Admin name: ").strip()

    if not email or not name:
        raise ValueError("Name and email are required")

    cursor.execute(
        "SELECT admin_id FROM admin WHERE email = %s",
        (email,)
    )

    if cursor.fetchone():
        raise ValueError("Admin email already exists")

    password = getpass("New Admin password: ")
    confirm = getpass("Confirm password: ")

    if len(password) < 12:
        raise ValueError("Password must be at least 12 characters")

    if password != confirm:
        raise ValueError("Passwords do not match")

    password_hash = generate_password_hash(password)

    cursor.execute(
        """
        INSERT INTO admin (name, email, password)
        VALUES (%s, %s, %s)
        """,
        (name, email, password_hash)
    )

    conn.commit()
    print("Cloud Admin account created successfully!")

except Exception as error:
    conn.rollback()
    print("Error:", error)

finally:
    cursor.close()
    conn.close()
