
import os
from dotenv import load_dotenv

load_dotenv(".env.cloud", override=True)
os.environ["DB_PROVIDER"] = "cloud"

for key in ["HOST", "PORT", "NAME", "USER", "PASSWORD"]:
    os.environ[f"DB_{key}"] = os.environ[f"CLOUD_DB_{key}"]

from db import get_db_connection

conn = get_db_connection()
cursor = conn.cursor()

try:
    tables = [
        "admin",
        "hospital",
        "blood_bank",
        "donor",
        "emergency_requests",
        "donation_camps"
    ]

    for table in tables:
        cursor.execute(f"SELECT COUNT(*) FROM {table}")
        print(f"{table}: {cursor.fetchone()[0]}")

    print("\nRecent emergency requests:")

    cursor.execute("""
        SELECT
            er.request_id,
            er.blood_group,
            COUNT(dm.match_id) AS matched_donors
        FROM emergency_requests er
        LEFT JOIN donor_matches dm
            ON er.request_id = dm.request_id
        GROUP BY er.request_id, er.blood_group
        ORDER BY er.request_id DESC
        LIMIT 5
    """)

    for row in cursor.fetchall():
        print(
            "Request:", row[0],
            "| Blood:", row[1],
            "| Matches:", row[2]
        )

finally:
    cursor.close()
    conn.close()
