-- PBLMS Migration 030: Deviation Management Tables
-- ===================================================
-- Creates deviation_category_master, deviation_sequence, deviation,
-- deviation_timeline, and deviation_related_record tables for the
-- GMP Deviation Management module.
-- Incorporates all 7 approved refinements:
--   1. Risk_Level field (separate from Severity/Priority)
--   2. Affected_Batch and Affected_Product fields
--   3. Root_Cause_Category as controlled ENUM
--   4. deviation_category_master table (master-data strategy)
--   5. Source_Module field (QA, Qualification, Calibration, PM, etc.)

-- Deviation category master (refinement 4: master-data table)
CREATE TABLE IF NOT EXISTS deviation_category_master (
  Category_ID       INT           NOT NULL AUTO_INCREMENT,
  Category_Name     VARCHAR(50)   NOT NULL,
  Category_Code     VARCHAR(20)   NOT NULL,
  Description       VARCHAR(500)  NULL,
  Is_Active         TINYINT(1)    NOT NULL DEFAULT 1,
  Created_At        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (Category_ID),
  UNIQUE KEY uq_dev_cat_name (Category_Name),
  UNIQUE KEY uq_dev_cat_code (Category_Code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO deviation_category_master (Category_Name, Category_Code, Description) VALUES
  ('EQUIPMENT', 'EQUIPMENT', 'Equipment-related deviations'),
  ('CALIBRATION', 'CALIBRATION', 'Calibration-related deviations'),
  ('QUALIFICATION', 'QUALIFICATION', 'Qualification-related deviations'),
  ('PREVENTIVE_MAINTENANCE', 'PM', 'Preventive maintenance deviations'),
  ('WAREHOUSE', 'WAREHOUSE', 'Warehouse storage and handling deviations'),
  ('BIN_MANAGEMENT', 'BIN_MGMT', 'Bin management deviations'),
  ('MATERIAL', 'MATERIAL', 'Raw material or consumable deviations'),
  ('CLEANING', 'CLEANING', 'Cleaning process deviations'),
  ('QA_INSPECTION', 'QA_INSPECTION', 'QA inspection result deviations'),
  ('MANUFACTURING', 'MFG', 'Manufacturing process deviations'),
  ('SOFTWARE', 'SOFTWARE', 'Software or system deviations'),
  ('DOCUMENTATION', 'DOC', 'Documentation or record-keeping deviations'),
  ('TRAINING', 'TRAINING', 'Personnel training deviations'),
  ('SECURITY', 'SECURITY', 'Security or access control deviations'),
  ('GENERAL', 'GENERAL', 'General/miscellaneous deviations'),
  ('OTHER', 'OTHER', 'Other (not fitting any standard category)')
ON DUPLICATE KEY UPDATE Description = VALUES(Description);

-- Deviation number sequence table
CREATE TABLE IF NOT EXISTS deviation_sequence (
  Sequence_ID   INT       NOT NULL AUTO_INCREMENT,
  Year          INT       NOT NULL,
  Created_At    DATETIME  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (Sequence_ID),
  INDEX idx_dev_seq_year (Year)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Deviation table (refinements 1, 2, 3, 5 incorporated)
CREATE TABLE IF NOT EXISTS deviation (
  Deviation_ID              INT           NOT NULL AUTO_INCREMENT,
  Deviation_Number          VARCHAR(15)   NOT NULL COMMENT 'Format: DEV-YYYY-NNNN',
  Title                     VARCHAR(300)  NOT NULL,
  Description               TEXT          NULL,
  Deviation_Category        VARCHAR(50)   NOT NULL COMMENT 'FK-like to deviation_category_master.Category_Code',
  Severity                  ENUM('LOW','MEDIUM','HIGH','CRITICAL') NOT NULL DEFAULT 'MEDIUM' COMMENT 'Impact severity of the deviation',
  Priority                  ENUM('LOW','MEDIUM','HIGH','CRITICAL') NOT NULL DEFAULT 'MEDIUM' COMMENT 'Urgency for resolution',
  Risk_Level                ENUM('LOW','MEDIUM','HIGH','CRITICAL') NULL COMMENT 'Assessed risk level after investigation', -- Refinement 1
  Status                    ENUM('DRAFT','REPORTED','QA_REVIEW','INVESTIGATION','ROOT_CAUSE_ANALYSIS','CORRECTIVE_ACTION','CAPA_CREATED','VERIFICATION','EFFECTIVENESS_REVIEW','CLOSED','CANCELLED') NOT NULL DEFAULT 'DRAFT',
  Source_Module             VARCHAR(50)   NOT NULL DEFAULT 'MANUAL' COMMENT 'Origin: QA, QUALIFICATION, CALIBRATION, PM, WAREHOUSE, MANUAL, SYSTEM', -- Refinement 5
  Department                VARCHAR(100)  NULL,
  Reported_By               INT           NOT NULL,
  Reported_At               DATETIME      NULL,
  Immediate_Action          TEXT          NULL COMMENT 'Immediate containment action taken',
  Impact_Assessment         TEXT          NULL,
  Assigned_Investigator     INT           NULL,
  Investigation_Notes       TEXT          NULL,
  Investigation_Completed_At DATETIME     NULL,
  Root_Cause                TEXT          NULL,
  Root_Cause_Category       ENUM('HUMAN','MACHINE','MATERIAL','METHOD','MEASUREMENT','ENVIRONMENT','SOFTWARE','SUPPLIER','TRAINING','UNKNOWN') NULL COMMENT 'Controlled category list (refinement 3)',
  Containment_Action        TEXT          NULL,
  Corrective_Action         TEXT          NULL,
  Preventive_Action         TEXT          NULL,
  Disposition               TEXT          NULL,
  Affected_Batch            VARCHAR(100)  NULL COMMENT 'Optional affected batch/lot number (refinement 2)',
  Affected_Product          VARCHAR(200)  NULL COMMENT 'Optional affected product name/code (refinement 2)',
  CAPA_Required             TINYINT(1)    NOT NULL DEFAULT 0,
  CAPA_ID                   INT           NULL COMMENT 'Logical link to future CAPA module',
  Related_CC_ID             INT           NULL COMMENT 'Logical link to change_request.Change_ID',
  Effectiveness_Check       TEXT          NULL,
  Closure_Report            TEXT          NULL,
  Comments                  JSON          NULL COMMENT 'Flat array of {commentId, text, type, createdBy, createdAt}',
  Approval_Request_ID       INT           NULL COMMENT 'Logical link to approval_request table',
  Electronic_Signature      JSON          NULL,
  Created_By                INT           NOT NULL,
  Created_At                DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  Updated_By                INT           NULL,
  Updated_At                DATETIME      NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (Deviation_ID),
  UNIQUE KEY uq_dev_number (Deviation_Number),
  INDEX idx_dev_status (Status),
  INDEX idx_dev_category (Deviation_Category),
  INDEX idx_dev_severity (Severity),
  INDEX idx_dev_risk_level (Risk_Level),
  INDEX idx_dev_source_module (Source_Module),
  INDEX idx_dev_reported_by (Reported_By),
  INDEX idx_dev_investigator (Assigned_Investigator),
  INDEX idx_dev_approval_request (Approval_Request_ID),
  CONSTRAINT fk_dev_reported_by FOREIGN KEY (Reported_By) REFERENCES user_master(User_ID),
  CONSTRAINT fk_dev_investigator FOREIGN KEY (Assigned_Investigator) REFERENCES user_master(User_ID),
  CONSTRAINT fk_dev_created_by FOREIGN KEY (Created_By) REFERENCES user_master(User_ID),
  CONSTRAINT fk_dev_updated_by FOREIGN KEY (Updated_By) REFERENCES user_master(User_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Deviation timeline (user-facing status history)
CREATE TABLE IF NOT EXISTS deviation_timeline (
  Timeline_ID       INT           NOT NULL AUTO_INCREMENT,
  Deviation_ID      INT           NOT NULL COMMENT 'FK to deviation',
  From_Status       VARCHAR(30)   NULL,
  To_Status         VARCHAR(30)   NOT NULL,
  Action            VARCHAR(50)   NOT NULL COMMENT 'e.g., REPORTED, INVESTIGATED, RCA_COMPLETED',
  Old_Values        JSON          NULL,
  New_Values        JSON          NULL,
  Reason            VARCHAR(500)  NULL,
  Performed_By      INT           NOT NULL,
  Performed_At      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  IP_Address        VARCHAR(45)   NULL,
  User_Agent        VARCHAR(500)  NULL,
  PRIMARY KEY (Timeline_ID),
  INDEX idx_dev_timeline_dev_id (Deviation_ID),
  CONSTRAINT fk_dev_timeline_dev_id FOREIGN KEY (Deviation_ID) REFERENCES deviation(Deviation_ID) ON DELETE CASCADE,
  CONSTRAINT fk_dev_timeline_performed_by FOREIGN KEY (Performed_By) REFERENCES user_master(User_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Deviation related records (polymorphic links)
CREATE TABLE IF NOT EXISTS deviation_related_record (
  Related_Record_ID   INT           NOT NULL AUTO_INCREMENT,
  Deviation_ID        INT           NOT NULL COMMENT 'FK to deviation',
  Related_Module_Type VARCHAR(30)   NOT NULL COMMENT 'QUALIFICATION, CALIBRATION, PM, CHANGE_CONTROL',
  Related_Entity_ID   INT           NOT NULL,
  Relationship_Type   VARCHAR(50)   NULL COMMENT 'e.g., AFFECTED_EQUIPMENT, REFERENCED_DOCUMENT',
  Notes               TEXT          NULL,
  Created_At          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (Related_Record_ID),
  INDEX idx_drr_deviation_id (Deviation_ID),
  INDEX idx_drr_related (Related_Module_Type, Related_Entity_ID),
  CONSTRAINT fk_drr_deviation_id FOREIGN KEY (Deviation_ID) REFERENCES deviation(Deviation_ID) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
