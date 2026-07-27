-- PBLMS Migration 032: CAPA Management Tables
-- ==============================================
-- Creates capa_type_master, capa_sequence, capa, capa_task,
-- capa_timeline, and capa_related_record for the GMP CAPA module.
-- CAPA lifecycle: DRAFT -> ASSIGNED -> ROOT_CAUSE_CONFIRMED -> ACTION_PLAN
--   -> PENDING_APPROVAL -> APPROVED -> IMPLEMENTATION -> VERIFICATION
--   -> EFFECTIVENESS_REVIEW -> CLOSED. CANCELLED from any non-terminal.
-- Effectiveness outcomes: EFFECTIVE, PARTIALLY_EFFECTIVE, NOT_EFFECTIVE, REOPEN.

-- CAPA type master (master-data table)
CREATE TABLE IF NOT EXISTS capa_type_master (
  Type_ID       INT           NOT NULL AUTO_INCREMENT,
  Type_Name     VARCHAR(50)   NOT NULL,
  Type_Code     VARCHAR(20)   NOT NULL,
  Description   VARCHAR(500)  NULL,
  Is_Active     TINYINT(1)    NOT NULL DEFAULT 1,
  Created_At    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (Type_ID),
  UNIQUE KEY uq_capa_type_name (Type_Name),
  UNIQUE KEY uq_capa_type_code (Type_Code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO capa_type_master (Type_Name, Type_Code, Description) VALUES
  ('CORRECTIVE', 'CORRECTIVE', 'Corrective action to address an existing non-conformance'),
  ('PREVENTIVE', 'PREVENTIVE', 'Preventive action to address a potential non-conformance'),
  ('CORRECTIVE_AND_PREVENTIVE', 'CAPA', 'Combined corrective and preventive action'),
  ('DEVIATION_CAPA', 'DEV_CAPA', 'CAPA triggered by a deviation investigation'),
  ('COMPLAINT_CAPA', 'COMP_CAPA', 'CAPA triggered by a customer complaint'),
  ('REGULATORY', 'REGULATORY', 'CAPA driven by regulatory requirement or observation'),
  ('AUDIT_CAPA', 'AUDIT_CAPA', 'CAPA triggered by an internal or external audit finding'),
  ('RISK_CAPA', 'RISK_CAPA', 'CAPA triggered by a risk assessment')
ON DUPLICATE KEY UPDATE Description = VALUES(Description);

-- CAPA number sequence table
CREATE TABLE IF NOT EXISTS capa_sequence (
  Sequence_ID   INT       NOT NULL AUTO_INCREMENT,
  Year          INT       NOT NULL,
  Created_At    DATETIME  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (Sequence_ID),
  INDEX idx_capa_seq_year (Year)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- CAPA table
CREATE TABLE IF NOT EXISTS capa (
  Capa_ID                   INT           NOT NULL AUTO_INCREMENT,
  Capa_Number               VARCHAR(15)   NOT NULL COMMENT 'Format: CAPA-YYYY-NNNN',
  Title                     VARCHAR(300)  NOT NULL,
  Description               TEXT          NULL,
  Capa_Type                 VARCHAR(50)   NOT NULL COMMENT 'FK-like to capa_type_master.Type_Code',
  Severity                  ENUM('LOW','MEDIUM','HIGH','CRITICAL') NOT NULL DEFAULT 'MEDIUM',
  Priority                  ENUM('LOW','MEDIUM','HIGH','CRITICAL') NOT NULL DEFAULT 'MEDIUM',
  Risk_Level                ENUM('LOW','MEDIUM','HIGH','CRITICAL') NULL,
  Status                    ENUM('DRAFT','ASSIGNED','ROOT_CAUSE_CONFIRMED','ACTION_PLAN','PENDING_APPROVAL','APPROVED','IMPLEMENTATION','VERIFICATION','EFFECTIVENESS_REVIEW','CLOSED','CANCELLED') NOT NULL DEFAULT 'DRAFT',
  Source_Module             VARCHAR(50)   NOT NULL DEFAULT 'MANUAL' COMMENT 'Origin: DEVIATION, CHANGE_CONTROL, QUALIFICATION, CALIBRATION, PM, AUDIT, RISK, MANUAL',
  Source_Record_ID          INT           NULL COMMENT 'FK to the source record in the source module',
  Department                VARCHAR(100)  NULL,
  Owner                     INT           NULL COMMENT 'CAPA owner/assignee',
  Target_Completion_Date    DATE          NULL,
  Actual_Completion_Date    DATE          NULL,
  Root_Cause_Summary        TEXT          NULL,
  Corrective_Action_Plan    TEXT          NULL,
  Preventive_Action_Plan    TEXT          NULL,
  Effectiveness_Outcome     ENUM('EFFECTIVE','PARTIALLY_EFFECTIVE','NOT_EFFECTIVE','REOPEN') NULL,
  Effectiveness_Check       TEXT          NULL,
  Closure_Report            TEXT          NULL,
  Reopened_From_CAPA_ID     INT           NULL COMMENT 'If REOPEN outcome, ID of original CAPA',
  Comments                  JSON          NULL COMMENT 'Flat array of {commentId, text, type, createdBy, createdAt}',
  Approval_Request_ID       INT           NULL COMMENT 'Logical link to approval_request table',
  Electronic_Signature      JSON          NULL,
  Created_By                INT           NOT NULL,
  Created_At                DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  Updated_By                INT           NULL,
  Updated_At                DATETIME      NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (Capa_ID),
  UNIQUE KEY uq_capa_number (Capa_Number),
  INDEX idx_capa_status (Status),
  INDEX idx_capa_type (Capa_Type),
  INDEX idx_capa_severity (Severity),
  INDEX idx_capa_risk_level (Risk_Level),
  INDEX idx_capa_source_module (Source_Module),
  INDEX idx_capa_owner (Owner),
  INDEX idx_capa_approval_request (Approval_Request_ID),
  INDEX idx_capa_reopened_from (Reopened_From_CAPA_ID),
  CONSTRAINT fk_capa_owner FOREIGN KEY (Owner) REFERENCES user_master(User_ID),
  CONSTRAINT fk_capa_created_by FOREIGN KEY (Created_By) REFERENCES user_master(User_ID),
  CONSTRAINT fk_capa_updated_by FOREIGN KEY (Updated_By) REFERENCES user_master(User_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- CAPA tasks (workplan items)
CREATE TABLE IF NOT EXISTS capa_task (
  Task_ID           INT           NOT NULL AUTO_INCREMENT,
  Capa_ID           INT           NOT NULL COMMENT 'FK to capa',
  Task_Number       VARCHAR(10)   NOT NULL COMMENT 'Auto-numbered: T01, T02, ...',
  Description       TEXT          NOT NULL,
  Assigned_To       INT           NULL,
  Due_Date          DATE          NULL,
  Completion_Date   DATE          NULL,
  Status            ENUM('PENDING','IN_PROGRESS','COMPLETED','SKIPPED') NOT NULL DEFAULT 'PENDING',
  Evidence          TEXT          NULL,
  Verification_Notes TEXT         NULL,
  Verified_By       INT           NULL,
  Verified_At       DATETIME      NULL,
  Created_At        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  Updated_At        DATETIME      NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (Task_ID),
  INDEX idx_capa_task_capa_id (Capa_ID),
  INDEX idx_capa_task_status (Status),
  INDEX idx_capa_task_assigned (Assigned_To),
  CONSTRAINT fk_ct_capa_id FOREIGN KEY (Capa_ID) REFERENCES capa(Capa_ID) ON DELETE CASCADE,
  CONSTRAINT fk_ct_assigned_to FOREIGN KEY (Assigned_To) REFERENCES user_master(User_ID),
  CONSTRAINT fk_ct_verified_by FOREIGN KEY (Verified_By) REFERENCES user_master(User_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- CAPA timeline (user-facing status history)
CREATE TABLE IF NOT EXISTS capa_timeline (
  Timeline_ID       INT           NOT NULL AUTO_INCREMENT,
  Capa_ID           INT           NOT NULL COMMENT 'FK to capa',
  From_Status       VARCHAR(30)   NULL,
  To_Status         VARCHAR(30)   NOT NULL,
  Action            VARCHAR(50)   NOT NULL COMMENT 'e.g., ASSIGNED, RCA_CONFIRMED, ACTION_PLAN_DEFINED',
  Old_Values        JSON          NULL,
  New_Values        JSON          NULL,
  Reason            VARCHAR(500)  NULL,
  Performed_By      INT           NOT NULL,
  Performed_At      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  IP_Address        VARCHAR(45)   NULL,
  User_Agent        VARCHAR(500)  NULL,
  PRIMARY KEY (Timeline_ID),
  INDEX idx_capa_timeline_capa_id (Capa_ID),
  CONSTRAINT fk_capa_timeline_capa_id FOREIGN KEY (Capa_ID) REFERENCES capa(Capa_ID) ON DELETE CASCADE,
  CONSTRAINT fk_capa_timeline_performed_by FOREIGN KEY (Performed_By) REFERENCES user_master(User_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- CAPA related records (polymorphic links)
CREATE TABLE IF NOT EXISTS capa_related_record (
  Related_Record_ID   INT           NOT NULL AUTO_INCREMENT,
  Capa_ID             INT           NOT NULL COMMENT 'FK to capa',
  Related_Module_Type VARCHAR(30)   NOT NULL COMMENT 'DEVIATION, CHANGE_CONTROL, QUALIFICATION, CALIBRATION, PM, AUDIT, RISK',
  Related_Entity_ID   INT           NOT NULL,
  Relationship_Type   VARCHAR(50)   NULL COMMENT 'e.g., SOURCE, AFFECTED, REFERENCED_DOCUMENT',
  Notes               TEXT          NULL,
  Created_At          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (Related_Record_ID),
  INDEX idx_crr_capa_id (Capa_ID),
  INDEX idx_crr_related (Related_Module_Type, Related_Entity_ID),
  CONSTRAINT fk_crr_capa_id FOREIGN KEY (Capa_ID) REFERENCES capa(Capa_ID) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
