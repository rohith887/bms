-- PBLMS Migration 022: Equipment Qualification & Validation Module
-- Creates: qualification_template, qualification_template_criteria,
--          qualification, qualification_criteria_result,
--          attachment (reusable cross-module), vw_equipment_qual_status
-- ============================================================

-- ============================================================
-- Table: attachment
-- Reusable cross-module file store for Qualification, Calibration,
-- PM, CAPA, Deviation, Change Control, Risk Management.
-- ============================================================
CREATE TABLE IF NOT EXISTS attachment (
  Attachment_ID    INT           NOT NULL AUTO_INCREMENT,
  Module_Type      ENUM('QUALIFICATION','CALIBRATION','PM','CAPA','DEVIATION','CHANGE_CONTROL','RISK_MANAGEMENT') NOT NULL,
  Entity_Type      VARCHAR(100)  NOT NULL COMMENT 'Table name the attachment belongs to, e.g. qualification, qualification_criteria_result',
  Entity_ID        INT           NOT NULL COMMENT 'FK to the entity row',
  File_Name        VARCHAR(255)  NOT NULL,
  File_Path        VARCHAR(500)  NOT NULL,
  MIME_Type        VARCHAR(100)  NULL,
  File_Size_Bytes  BIGINT        NULL,
  SHA256           VARCHAR(64)   NULL COMMENT 'File integrity hash',
  Uploaded_By      INT           NOT NULL,
  Uploaded_At      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (Attachment_ID),
  INDEX idx_att_module (Module_Type),
  INDEX idx_att_entity (Entity_Type, Entity_ID),
  INDEX idx_att_uploaded_by (Uploaded_By),
  CONSTRAINT fk_att_uploaded_by FOREIGN KEY (Uploaded_By) REFERENCES user_master(User_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- Table: qualification_template
-- Reusable protocol templates per module + equipment type + qual type.
-- Versioned: updates create new rows; Is_current flags active version.
-- ============================================================
CREATE TABLE IF NOT EXISTS qualification_template (
  Template_ID              INT           NOT NULL AUTO_INCREMENT,
  Module_Type              ENUM('QUALIFICATION','CALIBRATION','PM') NOT NULL DEFAULT 'QUALIFICATION',
  Template_Name            VARCHAR(200)  NOT NULL,
  Template_Version         VARCHAR(20)   NOT NULL DEFAULT '1.0',
  Is_Current               TINYINT(1)    NOT NULL DEFAULT 1,
  Equipment_Type           VARCHAR(50)   NOT NULL COMMENT 'e.g. bin_master, bay_master, tank_master',
  Activity_Type            VARCHAR(20)  NOT NULL DEFAULT 'IQ' COMMENT 'e.g. IQ, OQ, PQ, CAL, PM',
  Description              TEXT          NULL,
  Protocol_Content         JSON          NULL COMMENT 'Structured sections, test descriptions, references',
  Effective_Period_Days    INT           NULL COMMENT 'Days until expiry after effective date',
  Requires_Signature       TINYINT(1)    NOT NULL DEFAULT 1,
  Requires_Dual_Approval   TINYINT(1)    NOT NULL DEFAULT 0,
  Is_Active                TINYINT(1)    NOT NULL DEFAULT 1,
  Created_By               INT           NOT NULL,
  Created_At               DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  Updated_By               INT           NULL,
  Updated_At               DATETIME      NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (Template_ID),
  INDEX idx_qt_module (Module_Type),
  INDEX idx_qt_equip_type (Equipment_Type),
  INDEX idx_qt_act_type (Activity_Type),
  INDEX idx_qt_current (Is_Current),
  INDEX idx_qt_active (Is_Active),
  CONSTRAINT fk_qt_created_by FOREIGN KEY (Created_By) REFERENCES user_master(User_ID),
  CONSTRAINT fk_qt_updated_by FOREIGN KEY (Updated_By) REFERENCES user_master(User_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- Table: qualification_template_criteria
-- Individual acceptance criteria within a template section.
-- ============================================================
CREATE TABLE IF NOT EXISTS qualification_template_criteria (
  Criterion_ID          INT           NOT NULL AUTO_INCREMENT,
  Template_ID           INT           NOT NULL,
  Section_Name          VARCHAR(100)  NOT NULL COMMENT 'e.g. Installation, Power, Connections',
  Criterion_Order       INT           NOT NULL DEFAULT 0,
  Description           TEXT          NOT NULL COMMENT 'What to verify',
  Expected_Result       VARCHAR(500)  NULL COMMENT 'Expected value or condition',
  Criterion_Type        ENUM('PASS_FAIL','NUMERIC','TEXT','BOOLEAN') NOT NULL DEFAULT 'PASS_FAIL',
  Lower_Limit           DECIMAL(20,6) NULL,
  Upper_Limit           DECIMAL(20,6) NULL,
  Unit_Of_Measure       VARCHAR(50)   NULL,
  Reference_Document    VARCHAR(500)  NULL COMMENT 'SOP or spec document reference',
  Is_Required           TINYINT(1)    NOT NULL DEFAULT 1,
  Created_At            DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (Criterion_ID),
  INDEX idx_qtc_template (Template_ID),
  CONSTRAINT fk_qtc_template FOREIGN KEY (Template_ID)
    REFERENCES qualification_template(Template_ID) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- Table: qualification
-- Equipment-specific qualification instance derived from template.
-- Uses polymorphic Equipment_Type + Equipment_ID for any equipment.
-- ============================================================
CREATE TABLE IF NOT EXISTS qualification (
  Qualification_ID      INT           NOT NULL AUTO_INCREMENT,
  Template_ID           INT           NOT NULL,
  Module_Type           ENUM('QUALIFICATION','CALIBRATION','PM') NOT NULL DEFAULT 'QUALIFICATION',
  Activity_Type         VARCHAR(20)  NOT NULL COMMENT 'e.g. IQ, OQ, PQ, CAL, PM',
  Equipment_Type        VARCHAR(50)   NOT NULL COMMENT 'e.g. bin_master, bay_master, tank_master',
  Equipment_ID          INT           NOT NULL COMMENT 'FK to the specific equipment row',
  Equipment_Criticality ENUM('LOW','MEDIUM','HIGH','GMP_CRITICAL') NOT NULL DEFAULT 'MEDIUM',
  Status                ENUM('DRAFT','SCHEDULED','IN_PROGRESS','PENDING_APPROVAL','COMPLETED','REJECTED','EFFECTIVE','EXPIRED','CANCELLED') NOT NULL DEFAULT 'DRAFT',
  Title                 VARCHAR(300)  NOT NULL,
  Description           TEXT          NULL,
  Reason_For_Change     VARCHAR(500)  NULL,
  Electronic_Signature  JSON          NULL,
  Scheduled_Date        DATE          NULL,
  Started_At            DATETIME      NULL,
  Completed_At          DATETIME      NULL,
  Effective_Date        DATE          NULL COMMENT 'When qualification becomes effective',
  Expiry_Date           DATE          NULL COMMENT 'Calculated from Effective_Date + Effective_Period_Days',
  Last_Reviewed_At      DATETIME      NULL COMMENT 'GMP periodic review',
  Next_Review_At        DATE          NULL COMMENT 'GMP scheduled review date',
  Overall_Result        ENUM('PASS','FAIL','PENDING') NULL,
  Approval_Request_ID   INT           NULL COMMENT 'Link to approval_request for PENDING_APPROVAL',
  Assigned_To           INT           NULL COMMENT 'User responsible for execution',
  Verified_By           INT           NULL COMMENT 'User who verified the results',
  Comments              JSON          NULL COMMENT 'Array of {commentId, commentText, commentType, createdBy, createdAt}',
  Protocol_Data         JSON          NULL COMMENT 'Snapshot of template criteria at creation',
  Created_By            INT           NOT NULL,
  Created_At            DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  Updated_By            INT           NULL,
  Updated_At            DATETIME      NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (Qualification_ID),
  INDEX idx_q_status (Status),
  INDEX idx_q_equip (Equipment_Type, Equipment_ID),
  INDEX idx_q_template (Template_ID),
  INDEX idx_q_act_type (Activity_Type),
  INDEX idx_q_expiry (Expiry_Date),
  INDEX idx_q_effective (Effective_Date),
  INDEX idx_q_review (Next_Review_At),
  INDEX idx_q_assigned (Assigned_To),
  INDEX idx_q_approval (Approval_Request_ID),
  INDEX idx_q_criticality (Equipment_Criticality),
  INDEX idx_q_module (Module_Type),
  CONSTRAINT fk_q_template FOREIGN KEY (Template_ID)
    REFERENCES qualification_template(Template_ID),
  CONSTRAINT fk_q_created_by FOREIGN KEY (Created_By) REFERENCES user_master(User_ID),
  CONSTRAINT fk_q_updated_by FOREIGN KEY (Updated_By) REFERENCES user_master(User_ID),
  CONSTRAINT fk_q_assigned FOREIGN KEY (Assigned_To) REFERENCES user_master(User_ID),
  CONSTRAINT fk_q_verified FOREIGN KEY (Verified_By) REFERENCES user_master(User_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- Table: qualification_criteria_result
-- Per-criterion result for each qualification instance.
-- Evidence references attachment table via Entity_Type + Entity_ID.
-- ============================================================
CREATE TABLE IF NOT EXISTS qualification_criteria_result (
  Result_ID             INT           NOT NULL AUTO_INCREMENT,
  Qualification_ID      INT           NOT NULL,
  Template_Criterion_ID INT           NOT NULL,
  Result_Value          VARCHAR(500)  NULL COMMENT 'Actual measured value',
  Result_Boolean        TINYINT(1)    NULL COMMENT 'For BOOLEAN type',
  Result_Pass_Fail      ENUM('PASS','FAIL','NOT_APPLICABLE') NULL,
  Comments              TEXT          NULL,
  Verified_By           INT           NULL,
  Verified_At           DATETIME      NULL,
  Created_At            DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (Result_ID),
  INDEX idx_qcr_qual (Qualification_ID),
  INDEX idx_qcr_criterion (Template_Criterion_ID),
  CONSTRAINT fk_qcr_qual FOREIGN KEY (Qualification_ID)
    REFERENCES qualification(Qualification_ID) ON DELETE CASCADE,
  CONSTRAINT fk_qcr_criterion FOREIGN KEY (Template_Criterion_ID)
    REFERENCES qualification_template_criteria(Criterion_ID),
  CONSTRAINT fk_qcr_verified FOREIGN KEY (Verified_By) REFERENCES user_master(User_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- View: vw_equipment_qual_status
-- Computes current qualification status per equipment item.
-- Replaces materialized equipment_qualification_status table.
-- ============================================================
CREATE OR REPLACE VIEW vw_equipment_qual_status AS
SELECT
  q.Equipment_Type,
  q.Equipment_ID,
  MAX(CASE WHEN q.Activity_Type = 'IQ' THEN q.Status END) AS IQ_Status,
  MAX(CASE WHEN q.Activity_Type = 'IQ' THEN q.Expiry_Date END) AS IQ_Expiry_Date,
  MAX(CASE WHEN q.Activity_Type = 'OQ' THEN q.Status END) AS OQ_Status,
  MAX(CASE WHEN q.Activity_Type = 'OQ' THEN q.Expiry_Date END) AS OQ_Expiry_Date,
  MAX(CASE WHEN q.Activity_Type = 'PQ' THEN q.Status END) AS PQ_Status,
  MAX(CASE WHEN q.Activity_Type = 'PQ' THEN q.Expiry_Date END) AS PQ_Expiry_Date,
  CASE
    WHEN MAX(CASE WHEN q.Activity_Type IN ('IQ','OQ','PQ')
               AND q.Status IN ('EFFECTIVE','COMPLETED')
               THEN 1 ELSE 0 END) = 1
      AND MAX(CASE WHEN q.Activity_Type IN ('IQ','OQ','PQ')
               AND (q.Status IN ('EXPIRED')
                    OR (q.Expiry_Date IS NOT NULL AND q.Expiry_Date < CURDATE()))
               THEN 1 ELSE 0 END) = 0
    THEN 'QUALIFIED'
    WHEN MAX(CASE WHEN q.Activity_Type IN ('IQ','OQ','PQ')
               AND q.Status IN ('EFFECTIVE','COMPLETED')
               THEN 1 ELSE 0 END) = 1
      AND MAX(CASE WHEN q.Activity_Type IN ('IQ','OQ','PQ')
               AND (q.Status IN ('EXPIRED')
                    OR (q.Expiry_Date IS NOT NULL AND q.Expiry_Date < CURDATE()))
               THEN 1 ELSE 0 END) = 1
    THEN 'EXPIRED'
    WHEN MAX(CASE WHEN q.Activity_Type IN ('IQ','OQ','PQ')
               AND q.Status IN ('DRAFT','SCHEDULED','IN_PROGRESS','PENDING_APPROVAL')
               THEN 1 ELSE 0 END) = 1
    THEN 'PARTIALLY_QUALIFIED'
    ELSE 'NOT_QUALIFIED'
  END AS Overall_Status,
  MAX(q.Updated_At) AS Last_Updated
FROM qualification q
WHERE q.Module_Type = 'QUALIFICATION'
GROUP BY q.Equipment_Type, q.Equipment_ID;
