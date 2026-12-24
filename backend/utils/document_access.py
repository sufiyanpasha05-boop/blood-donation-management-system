
def can_access_donor(cursor, donor_id, role, user_id):
    """Check whether a user can review a donor."""

    if role not in ("admin", "hospital", "blood_bank"):
        return False

    cursor.execute("""
        SELECT registration_source, registered_by_id
        FROM donor
        WHERE donor_id = %s
    """, (donor_id,))

    donor = cursor.fetchone()

    if not donor:
        return False

    if role == "admin":
        return True

    if isinstance(donor, dict):
        source = donor["registration_source"]
        registered_by = donor["registered_by_id"]
    else:
        source, registered_by = donor

    if role == "hospital":
        table = "hospital"
        id_column = "hospital_id"
        expected_source = "Hospital"
    else:
        table = "blood_bank"
        id_column = "blood_bank_id"
        expected_source = "Blood Bank"

    if source != expected_source:
        return False

    if registered_by != user_id:
        return False

    cursor.execute(f"""
        SELECT verification_status
        FROM {table}
        WHERE {id_column} = %s
    """, (user_id,))

    organization = cursor.fetchone()

    if not organization:
        return False

    if isinstance(organization, dict):
        status = organization["verification_status"]
    else:
        status = organization[0]

    return status == "Verified"
