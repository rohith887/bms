-- PBLMS Migration 049: Document Management System (DMS) Tables
-- ================================================================
-- Phase 11.1 Foundation
-- Implements: document_category, document_sequence, document,
--   document_version, document_reviewer, document_timeline,
--   document_training_record, document_distribution, document_tag

-- ============================================================
-- Document Categories (hierarchical)
-- ============================================================
CREATE TABLE IF NOT EXISTS document_category (
  Category_ID       INT           NOT NULL AUTO_INCREMENT,
  Category_Name     VARCHAR(100)  NOT NULL,
  Category_Code     VARCHAR(30)   NOT NULL,
  Parent_ID         INT           NULL COMMENT 'Self-referencing FK for hierarchy',
  Description       VARCHAR(500)  NULL,
  Department        VARCHAR(100)  NULL,
  Is_Active         TINYINT(1)    NOT NULL DEFAULT 1,
  Sort_Order        INT           NOT NULL DEFAULT 0,
  Created_By        INT           NOT NULL,
  Created_At        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  Updated_At        DATETIME      NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (Category_ID),
  UNIQUE KEY uq_doc_cat_code (Category_Code),
  INDEX idx_doc_cat_parent (Parent_ID),
  INDEX idx_doc_cat_active (Is_Active),
  CONSTRAINT fk_doc_cat_parent FOREIGN KEY (Parent_ID) REFERENCES document_category(Category_ID),
  CONSTRAINT fk_doc_cat_created FOREIGN KEY (Created_By) REFERENCES user_master(User_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed default categories
INSERT INTO document_category (Category_Name, Category_Code, Description, Created_By, Sort_Order) VALUES
  ('Standard Operating Procedures', 'SOP', 'SOPs for all departments', 1, 1),
  ('Work Instructions', 'WI', 'Step-by-step operational instructions', 1, 2),
  ('Forms & Templates', 'FORM', 'Blank forms and templates', 1, 3),
  ('Specifications', 'SPEC', 'Product and material specifications', 1, 4),
  ('Validation Documents', 'VAL', 'Validation protocols and reports', 1, 5),
  ('Policies', 'POLICY', 'Corporate and department policies', 1, 6),
  ('Manuals', 'MANUAL', 'Equipment and process manuals', 1, 7),
  ('Certificates', 'CERT', 'Calibration, qualification, and compliance certificates', 1, 8),
  ('Drawings & Diagrams', 'DWG', 'P&ID, layout, and engineering drawings', 1, 9),
  ('External References', 'EXT_REF', 'External standards, pharmacopeia references', 1, 10)
ON DUPLICATE KEY UPDATE Description = VALUES(Description);

-- ============================================================
-- Document Number Sequence
-- ============================================================
CREATE TABLE IF NOT EXISTS document_sequence (
  Sequence_ID   INT           NOT NULL AUTO_INCREMENT,
  Doc_Type      VARCHAR(30)   NOT NULL COMMENT 'Document type code for numbering',
  Year          INT           NOT NULL,
  Created_At    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (Sequence_ID),
  INDEX idx_doc_seq_type_year (Doc_Type, Year)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- Document Master (current effective metadata)
-- ============================================================
CREATE TABLE IF NOT EXISTS document (
  Document_ID           INT           NOT NULL AUTO_INCREMENT,
  Document_Number       VARCHAR(30)   NOT NULL COMMENT 'Format: DOC-{TYPE}-YYYY-NNNN',
  Title                 VARCHAR(500)  NOT NULL,
  Document_Type         ENUM('SOP','WORK_INSTRUCTION','FORM','TEMPLATE','SPECIFICATION',
                             'VALIDATION_PROTOCOL','VALIDATION_REPORT','MANUAL','POLICY',
                             'CERTIFICATE','DRAWING','CONTROLLED_DOCUMENT','EXTERNAL_REFERENCE')
                        NOT NULL,
  Category_ID           INT           NULL COMMENT 'FK to document_category',
  Department            VARCHAR(100)  NULL,
  Description           TEXT          NULL,
  Purpose               TEXT          NULL COMMENT 'GMP: Why this document exists',
  Scope                 TEXT          NULL COMMENT 'GMP: What this document covers',
  Status                ENUM('DRAFT','UNDER_REVIEW','PENDING_APPROVAL','EFFECTIVE',
                             'TRAINING','PERIODIC_REVIEW','REVISION','SUPERSEDED',
                             'ARCHIVED','RETAINED')
                        NOT NULL DEFAULT 'DRAFT',
  Current_Version_ID    INT           NULL COMMENT 'FK to document_version (latest effective)',
  Major_Version         INT           NOT NULL DEFAULT 1,
  Minor_Version         INT           NOT NULL DEFAULT 0,
  Effective_Date        DATE          NULL,
  Expiry_Date           DATE          NULL COMMENT 'Periodic review due date',
  Review_Period_Days    INT           NULL DEFAULT 730 COMMENT 'Default 2 years',
  Next_Review_Date      DATE          NULL,
  Owner_User_ID         INT           NOT NULL COMMENT 'Document owner (responsible person)',
  Author_User_ID        INT           NOT NULL COMMENT 'Original author',
  Confidentiality       ENUM('PUBLIC','INTERNAL','CONFIDENTIAL','RESTRICTED') NOT NULL DEFAULT 'INTERNAL',
  Retention_Period_Days INT           NULL COMMENT 'How long to retain after archive',
  Keywords              JSON          NULL COMMENT 'Array of keyword strings for search',
  Custom_Metadata       JSON          NULL COMMENT 'Extensible metadata per document type',
  Related_Module        VARCHAR(50)   NULL COMMENT 'QUALIFICATION, CALIBRATION, PM, etc.',
  Related_Module_ID     INT           NULL COMMENT 'Link to source record',
  Approval_Request_ID   INT           NULL COMMENT 'Link to approval_request table',
  Electronic_Signature  JSON          NULL,
  Superseded_By_ID      INT           NULL COMMENT 'Document that supersedes this one',
  Created_By            INT           NOT NULL,
  Created_At            DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  Updated_By            INT           NULL,
  Updated_At            DATETIME      NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (Document_ID),
  UNIQUE KEY uq_doc_number (Document_Number),
  INDEX idx_doc_status (Status),
  INDEX idx_doc_type (Document_Type),
  INDEX idx_doc_category (Category_ID),
  INDEX idx_doc_department (Department),
  INDEX idx_doc_owner (Owner_User_ID),
  INDEX idx_doc_effective (Effective_Date),
  INDEX idx_doc_expiry (Expiry_Date),
  INDEX idx_doc_next_review (Next_Review_Date),
  INDEX idx_doc_superseded (Superseded_By_ID),
  CONSTRAINT fk_doc_category FOREIGN KEY (Category_ID) REFERENCES document_category(Category_ID),
  CONSTRAINT fk_doc_owner FOREIGN KEY (Owner_User_ID) REFERENCES user_master(User_ID),
  CONSTRAINT fk_doc_author FOREIGN KEY (Author_User_ID) REFERENCES user_master(User_ID),
  CONSTRAINT fk_doc_created FOREIGN KEY (Created_By) REFERENCES user_master(User_ID),
  CONSTRAINT fk_doc_updated FOREIGN KEY (Updated_By) REFERENCES user_master(User_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- Document Versions (immutable history)
-- ============================================================
CREATE TABLE IF NOT EXISTS document_version (
  Version_ID            INT           NOT NULL AUTO_INCREMENT,
  Document_ID           INT           NOT NULL,
  Major_Version         INT           NOT NULL,
  Minor_Version         INT           NOT NULL,
  Version_Label         VARCHAR(20)   NOT NULL COMMENT 'e.g., 1.0, 2.1',
  Change_Description    TEXT          NULL COMMENT 'What changed in this version',
  Revision_Reason       TEXT          NULL COMMENT 'GMP: Reason for revision',
  File_Name             VARCHAR(500)  NULL,
  File_Path             VARCHAR(1000) NULL,
  File_Size_Bytes       BIGINT        NULL,
  File_Mime_Type        VARCHAR(100)  NULL,
  Content_Hash          VARCHAR(128)  NULL COMMENT 'SHA-256 for integrity',
  Is_Current            TINYINT(1)    NOT NULL DEFAULT 1,
  Status                ENUM('DRAFT','UNDER_REVIEW','APPROVED','EFFECTIVE','SUPERSEDED','ARCHIVED')
                        NOT NULL DEFAULT 'DRAFT',
  Effective_Date        DATE          NULL,
  Approved_By           INT           NULL,
  Approved_At           DATETIME      NULL,
  Created_By            INT           NOT NULL,
  Created_At            DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (Version_ID),
  UNIQUE KEY uq_doc_version (Document_ID, Major_Version, Minor_Version),
  INDEX idx_dv_document (Document_ID),
  INDEX idx_dv_current (Is_Current),
  INDEX idx_dv_status (Status),
  CONSTRAINT fk_dv_document FOREIGN KEY (Document_ID) REFERENCES document(Document_ID) ON DELETE CASCADE,
  CONSTRAINT fk_dv_approved_by FOREIGN KEY (Approved_By) REFERENCES user_master(User_ID),
  CONSTRAINT fk_dv_created_by FOREIGN KEY (Created_By) REFERENCES user_master(User_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- Document Reviewers (assigned review workflow)
-- ============================================================
CREATE TABLE IF NOT EXISTS document_reviewer (
  Reviewer_ID       INT           NOT NULL AUTO_INCREMENT,
  Document_ID       INT           NOT NULL,
  Version_ID        INT           NULL COMMENT 'Optional link to specific version',
  Reviewer_User_ID  INT           NOT NULL,
  Review_Type       ENUM('TECHNICAL','QA','REGULATORY','DEPARTMENT_HEAD','SME') NOT NULL DEFAULT 'TECHNICAL',
  Review_Order      INT           NOT NULL DEFAULT 1 COMMENT 'Sequential or parallel order',
  Status            ENUM('PENDING','IN_PROGRESS','APPROVED','REJECTED','SKIPPED') NOT NULL DEFAULT 'PENDING',
  Comments          TEXT          NULL,
  Reviewed_At       DATETIME      NULL,
  Due_Date          DATE          NULL,
  Electronic_Signature JSON       NULL,
  Created_At        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (Reviewer_ID),
  INDEX idx_dr_document (Document_ID),
  INDEX idx_dr_reviewer (Reviewer_User_ID),
  INDEX idx_dr_status (Status),
  CONSTRAINT fk_dr_document FOREIGN KEY (Document_ID) REFERENCES document(Document_ID) ON DELETE CASCADE,
  CONSTRAINT fk_dr_reviewer FOREIGN KEY (Reviewer_User_ID) REFERENCES user_master(User_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- Document Timeline (lifecycle audit trail)
-- ============================================================
CREATE TABLE IF NOT EXISTS document_timeline (
  Timeline_ID       INT           NOT NULL AUTO_INCREMENT,
  Document_ID       INT           NOT NULL,
  Version_ID        INT           NULL,
  From_Status       VARCHAR(30)   NULL,
  To_Status         VARCHAR(30)   NOT NULL,
  Action            VARCHAR(50)   NOT NULL,
  Old_Values        JSON          NULL,
  New_Values        JSON          NULL,
  Reason            VARCHAR(500)  NULL,
  Performed_By      INT           NOT NULL,
  Performed_At      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  IP_Address        VARCHAR(45)   NULL,
  User_Agent        VARCHAR(500)  NULL,
  PRIMARY KEY (Timeline_ID),
  INDEX idx_dt_document (Document_ID),
  INDEX idx_dt_performed (Performed_At),
  CONSTRAINT fk_dt_document FOREIGN KEY (Document_ID) REFERENCES document(Document_ID) ON DELETE CASCADE,
  CONSTRAINT fk_dt_performed_by FOREIGN KEY (Performed_By) REFERENCES user_master(User_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- Document Training Records
-- ============================================================
CREATE TABLE IF NOT EXISTS document_training_record (
  Training_Record_ID  INT         NOT NULL AUTO_INCREMENT,
  Document_ID         INT         NOT NULL,
  Version_ID          INT         NULL,
  User_ID             INT         NOT NULL COMMENT 'Person who must complete training',
  Assigned_By         INT         NOT NULL,
  Assigned_At         DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  Due_Date            DATE        NULL,
  Completed_At        DATETIME    NULL,
  Status              ENUM('PENDING','IN_PROGRESS','COMPLETED','OVERDUE','WAIVED') NOT NULL DEFAULT 'PENDING',
  Acknowledgement     TEXT        NULL COMMENT 'Read & understand acknowledgement text',
  Electronic_Signature JSON       NULL COMMENT 'E-sig on completion',
  Score               DECIMAL(5,2) NULL COMMENT 'If quiz/test required',
  Retrain_Required    TINYINT(1)  NOT NULL DEFAULT 0,
  Retrain_Reason      VARCHAR(500) NULL,
  PRIMARY KEY (Training_Record_ID),
  INDEX idx_dtr_document (Document_ID),
  INDEX idx_dtr_user (User_ID),
  INDEX idx_dtr_status (Status),
  INDEX idx_dtr_due (Due_Date),
  CONSTRAINT fk_dtr_document FOREIGN KEY (Document_ID) REFERENCES document(Document_ID) ON DELETE CASCADE,
  CONSTRAINT fk_dtr_user FOREIGN KEY (User_ID) REFERENCES user_master(User_ID),
  CONSTRAINT fk_dtr_assigned_by FOREIGN KEY (Assigned_By) REFERENCES user_master(User_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- Document Distribution (controlled copies)
-- ============================================================
CREATE TABLE IF NOT EXISTS document_distribution (
  Distribution_ID     INT         NOT NULL AUTO_INCREMENT,
  Document_ID         INT         NOT NULL,
  Version_ID          INT         NULL,
  Recipient_User_ID   INT         NOT NULL,
  Distribution_Type   ENUM('CONTROLLED_COPY','INFORMATION','READ_ONLY') NOT NULL DEFAULT 'CONTROLLED_COPY',
  Copy_Number         INT         NULL COMMENT 'For controlled copy tracking',
  Distributed_At      DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  Distributed_By      INT         NOT NULL,
  Acknowledged_At     DATETIME    NULL,
  Recalled_At         DATETIME    NULL,
  Recalled_By         INT         NULL,
  Is_Active           TINYINT(1)  NOT NULL DEFAULT 1,
  Notes               TEXT        NULL,
  PRIMARY KEY (Distribution_ID),
  INDEX idx_dd_document (Document_ID),
  INDEX idx_dd_recipient (Recipient_User_ID),
  INDEX idx_dd_active (Is_Active),
  CONSTRAINT fk_dd_document FOREIGN KEY (Document_ID) REFERENCES document(Document_ID) ON DELETE CASCADE,
  CONSTRAINT fk_dd_recipient FOREIGN KEY (Recipient_User_ID) REFERENCES user_master(User_ID),
  CONSTRAINT fk_dd_distributed_by FOREIGN KEY (Distributed_By) REFERENCES user_master(User_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- Document Tags (many-to-many)
-- ============================================================
CREATE TABLE IF NOT EXISTS document_tag (
  Tag_ID          INT           NOT NULL AUTO_INCREMENT,
  Document_ID     INT           NOT NULL,
  Tag_Name        VARCHAR(100)  NOT NULL,
  Created_At      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (Tag_ID),
  UNIQUE KEY uq_doc_tag (Document_ID, Tag_Name),
  INDEX idx_dt_tag_name (Tag_Name),
  CONSTRAINT fk_dtag_document FOREIGN KEY (Document_ID) REFERENCES document(Document_ID) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
