
import os
from dotenv import load_dotenv
import mysql.connector

load_dotenv(".env.cloud")

conn = mysql.connector.connect(
    host=os.getenv("CLOUD_DB_HOST"),
    port=int(os.getenv("CLOUD_DB_PORT", "3306")),
    user=os.getenv("CLOUD_DB_USER"),
    password=os.getenv("CLOUD_DB_PASSWORD"),
    database=os.getenv("CLOUD_DB_NAME"),
    ssl_disabled=False,
    connection_timeout=60,
    read_timeout=60,
    write_timeout=60,
    use_pure=True
)

cursor = conn.cursor(dictionary=True)

try:
    cursor.execute("SELECT DATABASE() AS db_name")
    print("Connected database:", cursor.fetchone()["db_name"])

    cursor.execute("""
        SELECT
            notification_id,
            request_id,
            donor_id,
            response,
            CASE
                WHEN response_token_hash IS NULL
                THEN 'Missing'
                ELSE 'Present'
            END AS token_status,
            token_expires_at,
            token_used_at
        FROM notifications
        WHERE notification_type = 'Emergency SOS'
        ORDER BY notification_id DESC
        LIMIT 5
    """)

    print("\nLatest Emergency Notifications:")

    for row in cursor.fetchall():
        print(row)

finally:
    cursor.close()
    conn.close()
