-- PBLMS Migration 028: Change Control Tables
-- ============================================
-- Creates the change_request, change_request_related_record, and
-- change_request_timeline tables for the GMP Change Control module.
-- Also creates a cc_sequence table for CC number generation.

-- CC number sequence table
CREATE TABLE IF NOT EXISTS cc_sequence (
  Sequence_ID   INT       NOT NULL AUTO_INCREMENT,
  Year          INT       NOT NULL,
  Created_At    DATETIME  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (Sequence_ID),
  INDEX idx_cc_seq_year (Year)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Change request table
CREATE TABLE IF NOT EXISTS change_request (
  Change_ID            INT           NOT NULL AUTO_INCREMENT,
  CC_Number            VARCHAR(15)   NOT NULL COMMENT 'Format: CC-YYYY-NNNN',
  Title                VARCHAR(300)  NOT NULL,
  Description          TEXT          NULL,
  Reason_For_Change    TEXT          NULL,
  Category             ENUM('EQUIPMENT','PROCESS','SOFTWARE','PROCEDURE','DOCUMENT','MATERIAL','FACILITY','VALIDATION','CALIBRATION','MAINTENANCE','SECURITY','CONFIGURATION','GENERAL') NOT NULL,
  Priority             ENUM('LOW','MEDIUM','HIGH','CRITICAL') NOT NULL DEFAULT 'MEDIUM',
  Status               ENUM('DRAFT','SUBMITTED','IMPACT_ASSESSMENT','RISK_ASSESSMENT','PENDING_APPROVAL','APPROVED','IMPLEMENTATION','VERIFICATION','EFFECTIVENESS_REVIEW','CLOSED','CANCELLED') NOT NULL DEFAULT 'DRAFT',
  Impact_Assessment    TEXT          NULL COMMENT 'Filled during IMPACT_ASSESSMENT stage',
  Risk_Assessment      TEXT          NULL COMMENT 'Filled during RISK_ASSESSMENT stage',
  Risk_Level           ENUM('LOW','MEDIUM','HIGH','CRITICAL') NULL COMMENT 'Derived from risk assessment',
  Implementation_Plan  TEXT          NULL COMMENT 'Filled before IMPLEMENTATION stage',
  Rollback_Plan        TEXT          NULL COMMENT 'Filled before IMPLEMENTATION stage',
  Verification_Plan    TEXT          NULL COMMENT 'Filled before VERIFICATION stage',
  Effectiveness_Check  TEXT          NULL COMMENT 'Filled during EFFECTIVENESS_REVIEW stage',
  Closure_Report       TEXT          NULL COMMENT 'Filled when CLOSED',
  Comments             JSON          NULL COMMENT 'Flat array of {commentId, text, type, createdBy, createdAt}',
  Approval_Request_ID  INT           NULL COMMENT 'Logical link to approval_request table (no FK constraint)',
  Electronic_Signature JSON          NULL,
  Created_By           INT           NOT NULL,
  Created_At           DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  Updated_By           INT           NULL,
  Updated_At           DATETIME      NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (Change_ID),
  UNIQUE KEY uq_cc_number (CC_Number),
  INDEX idx_cc_status (Status),
  INDEX idx_cc_category (Category),
  INDEX idx_cc_created_by (Created_By),
  INDEX idx_cc_approval_request (Approval_Request_ID),
  CONSTRAINT fk_cc_created_by FOREIGN KEY (Created_By) REFERENCES user_master(User_ID),
  CONSTRAINT fk_cc_updated_by FOREIGN KEY (Updated_By) REFERENCES user_master(User_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Change request related records (polymorphic links to qualification table)
CREATE TABLE IF NOT EXISTS change_request_related_record (
  Related_Record_ID   INT           NOT NULL AUTO_INCREMENT,
  Change_ID           INT           NOT NULL COMMENT 'FK to change_request',
  Related_Module_Type ENUM('QUALIFICATION','CALIBRATION','PM') NOT NULL COMMENT 'Module type of related entity',
  Related_Entity_ID   INT           NOT NULL COMMENT 'FK to qualification.Qualification_ID',
  Relationship_Type   VARCHAR(50)   NULL COMMENT 'e.g., AFFECTED_EQUIPMENT, REFERENCED_DOCUMENT',
  Notes               TEXT          NULL,
  Created_At          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (Related_Record_ID),
  INDEX idx_crr_change_id (Change_ID),
  INDEX idx_crr_related (Related_Module_Type, Related_Entity_ID),
  CONSTRAINT fk_crr_change_id FOREIGN KEY (Change_ID) REFERENCES change_request(Change_ID) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Change request timeline (user-facing status history)
CREATE TABLE IF NOT EXISTS change_request_timeline (
  Timeline_ID       INT           NOT NULL AUTO_INCREMENT,
  Change_ID         INT           NOT NULL COMMENT 'FK to change_request',
  From_Status       VARCHAR(30)   NULL,
  To_Status         VARCHAR(30)   NOT NULL,
  Action            VARCHAR(50)   NOT NULL COMMENT 'e.g., SUBMITTED, IMPACT_ASSESSED, APPROVED',
  Old_Values        JSON          NULL,
  New_Values        JSON          NULL,
  Reason_For_Change VARCHAR(500)  NULL,
  Performed_By      INT           NOT NULL,
  Performed_At      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  IP_Address        VARCHAR(45)   NULL,
  User_Agent        VARCHAR(500)  NULL,
  PRIMARY KEY (Timeline_ID),
  INDEX idx_cc_timeline_change_id (Change_ID),
  CONSTRAINT fk_cc_timeline_change_id FOREIGN KEY (Change_ID) REFERENCES change_request(Change_ID) ON DELETE CASCADE,
  CONSTRAINT fk_cc_timeline_performed_by FOREIGN KEY (Performed_By) REFERENCES user_master(User_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
