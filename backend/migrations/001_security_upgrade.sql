
-- ==================================================
-- RaktaSahay Security Upgrade
-- Migration: 001_security_upgrade
-- ==================================================

-- 1. Extend emergency requests table

ALTER TABLE emergency_requests
ADD COLUMN patient_name VARCHAR(150) NULL,
ADD COLUMN patient_age INT NULL,
ADD COLUMN patient_gender VARCHAR(20) NULL,
ADD COLUMN department VARCHAR(150) NULL,
ADD COLUMN doctor_name VARCHAR(150) NULL,
ADD COLUMN requester_name VARCHAR(150) NULL,
ADD COLUMN requester_designation VARCHAR(100) NULL,
ADD COLUMN requester_phone VARCHAR(20) NULL,
ADD COLUMN units_required INT NULL,
ADD COLUMN emergency_reason TEXT NULL;


-- 2. Donor identity documents

CREATE TABLE donor_documents (
    document_id INT AUTO_INCREMENT PRIMARY KEY,
    donor_id INT NOT NULL,
    document_type ENUM(
        'Aadhaar',
        'Driving Licence',
        'PAN Card'
    ) NOT NULL,
    storage_path VARCHAR(500) NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    file_size INT UNSIGNED NOT NULL,
    verification_status ENUM(
        'Pending', 'Verified', 'Rejected'
    ) NOT NULL DEFAULT 'Pending',
    rejection_reason TEXT NULL,
    reviewed_by INT NULL,
    reviewed_at DATETIME NULL,
    version_number INT NOT NULL DEFAULT 1,
    is_current BOOLEAN NOT NULL DEFAULT TRUE,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    UNIQUE KEY unique_donor_version (
        donor_id, version_number
    ),

    FOREIGN KEY (donor_id)
        REFERENCES donor(donor_id)
        ON DELETE RESTRICT,

    FOREIGN KEY (reviewed_by)
        REFERENCES admin(admin_id)
        ON DELETE RESTRICT
);


-- 3. Hospital and blood bank documents

CREATE TABLE organization_documents (
    document_id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NULL,
    blood_bank_id INT NULL,
    document_type VARCHAR(100) NOT NULL,
    storage_path VARCHAR(500) NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    file_size INT UNSIGNED NOT NULL,
    verification_status ENUM(
        'Pending', 'Verified', 'Rejected'
    ) NOT NULL DEFAULT 'Pending',
    rejection_reason TEXT NULL,
    reviewed_by INT NULL,
    reviewed_at DATETIME NULL,
    version_number INT NOT NULL DEFAULT 1,
    is_current BOOLEAN NOT NULL DEFAULT TRUE,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (hospital_id)
        REFERENCES hospital(hospital_id)
        ON DELETE RESTRICT,

    FOREIGN KEY (blood_bank_id)
        REFERENCES blood_bank(blood_bank_id)
        ON DELETE RESTRICT,

    FOREIGN KEY (reviewed_by)
        REFERENCES admin(admin_id)
        ON DELETE RESTRICT,

    CHECK (
        (hospital_id IS NOT NULL
         AND blood_bank_id IS NULL)
        OR
        (hospital_id IS NULL
         AND blood_bank_id IS NOT NULL)
    ),

    UNIQUE KEY unique_hospital_document (
        hospital_id, document_type, version_number
    ),

    UNIQUE KEY unique_blood_bank_document (
        blood_bank_id, document_type, version_number
    )
);


-- 4. Emergency request supporting documents

CREATE TABLE emergency_request_documents (
    document_id INT AUTO_INCREMENT PRIMARY KEY,
    request_id INT NOT NULL,
    document_type ENUM(
        'Prescription',
        'Medical Certificate',
        'Other'
    ) NOT NULL,
    storage_path VARCHAR(500) NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    file_size INT UNSIGNED NOT NULL,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (request_id)
        REFERENCES emergency_requests(request_id)
        ON DELETE RESTRICT
);


-- 5. Document security audit logs

CREATE TABLE document_audit_logs (
    log_id INT AUTO_INCREMENT PRIMARY KEY,
    document_category ENUM(
        'Donor', 'Organization', 'Emergency'
    ) NOT NULL,
    document_id INT NOT NULL,
    actor_role ENUM(
        'Admin',
        'Hospital',
        'Blood Bank',
        'Donor',
        'System'
    ) NOT NULL,
    actor_id INT NULL,
    action ENUM(
        'Uploaded',
        'Viewed',
        'Downloaded',
        'Approved',
        'Rejected',
        'Resubmitted',
        'Access Denied'
    ) NOT NULL,
    remarks TEXT NULL,
    ip_address VARCHAR(45) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_document (document_category, document_id),
    INDEX idx_actor (actor_role, actor_id),
    INDEX idx_created_at (created_at)
);


-- 6. Secure donor document resubmission tokens

CREATE TABLE donor_document_tokens (
    token_id INT AUTO_INCREMENT PRIMARY KEY,
    donor_id INT NOT NULL,
    document_id INT NOT NULL,
    token_hash CHAR(64) NOT NULL UNIQUE,
    expires_at DATETIME NOT NULL,
    used_at DATETIME NULL,
    revoked_at DATETIME NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (donor_id)
        REFERENCES donor(donor_id)
        ON DELETE RESTRICT,

    FOREIGN KEY (document_id)
        REFERENCES donor_documents(document_id)
        ON DELETE RESTRICT,

    INDEX idx_donor (donor_id),
    INDEX idx_expiry (expires_at)
);

-- End of migration
