
import os
from decimal import Decimal
from dotenv import load_dotenv
from werkzeug.security import generate_password_hash
from getpass import getpass

load_dotenv(".env.cloud", override=True)
os.environ["DB_PROVIDER"] = "cloud"

for key in ["HOST", "PORT", "NAME", "USER", "PASSWORD"]:
    os.environ[f"DB_{key}"] = os.environ[f"CLOUD_DB_{key}"]

from db import get_db_connection

# Fictional demonstration data only
hospitals = [
    ("Demo City Hospital", "DEMO-H001", "9000000101",
     "hospital1@example.com", "MG Road, Bengaluru",
     12.9750, 77.6050),
    ("Demo Care Hospital", "DEMO-H002", "9000000102",
     "hospital2@example.com", "Indiranagar, Bengaluru",
     12.9784, 77.6408),
    ("Demo General Hospital", "DEMO-H003", "9000000103",
     "hospital3@example.com", "Shivajinagar, Bengaluru",
     12.9850, 77.6050)
]

blood_banks = [
    ("Demo Life Blood Bank", "DEMO-B001", "9000000201",
     "bloodbank1@example.com", "MG Road, Bengaluru",
     12.9755, 77.6060),
    ("Demo Hope Blood Bank", "DEMO-B002", "9000000202",
     "bloodbank2@example.com", "Indiranagar, Bengaluru",
     12.9780, 77.6400)
]

donors = [
    ("Demo Donor 01", 24, "Male", "O+", "9000000301",
     "donor01@example.com", 12.9760, 77.6060),
    ("Demo Donor 02", 25, "Female", "A+", "9000000302",
     "donor02@example.com", 12.9770, 77.6070),
    ("Demo Donor 03", 27, "Male", "B+", "9000000303",
     "donor03@example.com", 12.9780, 77.6080),
    ("Demo Donor 04", 23, "Female", "AB+", "9000000304",
     "donor04@example.com", 12.9790, 77.6090),
    ("Demo Donor 05", 29, "Male", "O-", "9000000305",
     "donor05@example.com", 12.9800, 77.6100),
    ("Demo Donor 06", 26, "Female", "A-", "9000000306",
     "donor06@example.com", 12.9770, 77.6400),
    ("Demo Donor 07", 28, "Male", "B-", "9000000307",
     "donor07@example.com", 12.9780, 77.6410),
    ("Demo Donor 08", 24, "Female", "AB-", "9000000308",
     "donor08@example.com", 12.9790, 77.6420),
    ("Demo Donor 09", 30, "Male", "O+", "9000000309",
     "donor09@example.com", 12.9800, 77.6430),
    ("Demo Donor 10", 25, "Female", "B+", "9000000310",
     "donor10@example.com", 12.9810, 77.6440)
]

conn = get_db_connection()
cursor = conn.cursor()

try:
    cursor.execute("SELECT DATABASE()")
    if cursor.fetchone()[0] != "main":
        raise RuntimeError("Not connected to cloud database main")

    password = getpass("Demo account password (12+ characters): ")

    if len(password) < 12:
        raise ValueError("Password must be at least 12 characters")

    password_hash = generate_password_hash(password)

    for name, reg, phone, email, address, lat, lon in hospitals:
        cursor.execute("""
            INSERT INTO hospital
            (name, registration_no, phone, email, address,
             latitude, longitude, password, verification_status)
            VALUES (%s,%s,%s,%s,%s,%s,%s,%s,'Pending')
        """, (name, reg, phone, email, address, lat, lon,
              password_hash))

    for name, license_no, phone, email, address, lat, lon in blood_banks:
        cursor.execute("""
            INSERT INTO blood_bank
            (name, license_no, phone, email, address,
             latitude, longitude, password, verification_status)
            VALUES (%s,%s,%s,%s,%s,%s,%s,%s,'Pending')
        """, (name, license_no, phone, email, address, lat, lon,
              password_hash))

    for name, age, gender, group, phone, email, lat, lon in donors:
        cursor.execute("""
            INSERT INTO donor
            (name, age, gender, blood_group, phone, email,
             address, latitude, longitude,
             registration_source, verification_status,
             availability_status)
            VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,
                    'Individual','Pending','Available')
        """, (name, age, gender, group, phone, email,
              "Bengaluru, Karnataka", lat, lon))

    conn.commit()
    print("Demo data inserted successfully!")
    print("Hospitals: 3")
    print("Blood banks: 2")
    print("Donors: 10")

except Exception as error:
    conn.rollback()
    print("Error:", error)

finally:
    cursor.close()
    conn.close()
