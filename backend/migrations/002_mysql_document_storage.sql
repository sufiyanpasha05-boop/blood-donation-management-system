
-- RaktaSahay Security Upgrade
-- Migration: 002_mysql_document_storage
-- Store documents directly in MySQL
-- Apply only when document tables are empty

ALTER TABLE donor_documents
DROP COLUMN storage_path,
ADD COLUMN document_data LONGBLOB NOT NULL
AFTER document_type;

ALTER TABLE organization_documents
DROP COLUMN storage_path,
ADD COLUMN document_data LONGBLOB NOT NULL
AFTER document_type;

ALTER TABLE emergency_request_documents
DROP COLUMN storage_path,
ADD COLUMN document_data LONGBLOB NOT NULL
AFTER document_type;
