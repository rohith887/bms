-- PBLMS Migration 034: Risk Management Tables (ICH Q9)
-- =====================================================
-- Creates risk_threshold_config, risk_type_master, risk_sequence,
-- risk_assessment, risk_review_history, risk_mitigation_task,
-- risk_timeline, and risk_related_record for the GMP Risk Management module.
-- Risk lifecycle: DRAFT -> ASSESSMENT -> MITIGATION_PLANNED -> MITIGATION_IMPLEMENTED
--   -> RESIDUAL_RISK_REVIEW -> APPROVED -> MONITORING -> CLOSED. CANCELLED from any non-terminal.
--
-- Refinements incorporated:
--   1. Configurable LOW/MEDIUM/HIGH thresholds via risk_threshold_config
--   2. Clear ICH Q9 separation: Hazard, Risk, Consequence, Current Controls, Mitigation, Residual Risk
--   3. Risk Review History preserves all historical assessments
--   4. Business_Process classification (optional, independent of Source_Module)

-- Configurable RPN risk level thresholds (Refinement 1)
CREATE TABLE IF NOT EXISTS risk_threshold_config (
  Config_ID              INT           NOT NULL AUTO_INCREMENT,
  Risk_Level             VARCHAR(20)   NOT NULL COMMENT 'LOW, MEDIUM, or HIGH',
  Min_RPN                INT           NOT NULL,
  Max_RPN                INT           NOT NULL,
  Color                  VARCHAR(20)   NULL,
  Requires_Mitigation    TINYINT(1)    NOT NULL DEFAULT 0,
  Requires_Approval      TINYINT(1)    NOT NULL DEFAULT 0,
  Default_Review_Days    INT           NULL,
  Is_Active              TINYINT(1)    NOT NULL DEFAULT 1,
  Description            VARCHAR(500)  NULL,
  Created_At             DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  Updated_At             DATETIME      NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (Config_ID),
  UNIQUE KEY uq_risk_threshold_level (Risk_Level),
  INDEX idx_risk_threshold_active (Is_Active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO risk_threshold_config (Risk_Level, Min_RPN, Max_RPN, Color, Requires_Mitigation, Requires_Approval, Default_Review_Days, Description) VALUES
  ('LOW',    1,   24,  '#4CAF50', 0, 0, 365, 'Acceptable — document and monitor'),
  ('MEDIUM', 25,  49,  '#FF9800', 1, 0, 180, 'Moderate — define mitigation within defined timeline'),
  ('HIGH',   50,  125, '#F44336', 1, 1, 90,  'Unacceptable — mandatory mitigation and approval required')
ON DUPLICATE KEY UPDATE Description = VALUES(Description);

-- Risk type master (17 types)
CREATE TABLE IF NOT EXISTS risk_type_master (
  Risk_Type_ID    INT           NOT NULL AUTO_INCREMENT,
  Risk_Type_Name  VARCHAR(100)  NOT NULL,
  Risk_Type_Code  VARCHAR(30)   NOT NULL,
  Description     VARCHAR(500)  NULL,
  Is_Active       TINYINT(1)    NOT NULL DEFAULT 1,
  Display_Order   INT           NOT NULL DEFAULT 0,
  Created_At      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (Risk_Type_ID),
  UNIQUE KEY uq_risk_type_name (Risk_Type_Name),
  UNIQUE KEY uq_risk_type_code (Risk_Type_Code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO risk_type_master (Risk_Type_Name, Risk_Type_Code, Description, Display_Order) VALUES
  ('Equipment',        'EQUIPMENT',        'Risks related to equipment integrity, functionality, or availability', 1),
  ('Facility',         'FACILITY',         'Risks related to facility infrastructure and environment', 2),
  ('Manufacturing',    'MANUFACTURING',    'Risks related to manufacturing processes and operations', 3),
  ('Calibration',      'CALIBRATION',      'Risks related to equipment calibration status and accuracy', 4),
  ('Qualification',    'QUALIFICATION',    'Risks related to equipment or system qualification status', 5),
  ('PM',               'PM',               'Risks related to preventive maintenance compliance or deferral', 6),
  ('Deviation',        'DEVIATION',        'Risks identified during deviation investigations', 7),
  ('CAPA',             'CAPA',             'Risks related to CAPA effectiveness or closure', 8),
  ('Change Control',   'CHANGE_CONTROL',   'Risks related to changes to processes, equipment, or systems', 9),
  ('Software',         'SOFTWARE',         'Risks related to software applications and computerized systems', 10),
  ('Cybersecurity',    'CYBERSECURITY',    'Risks related to information security and data integrity', 11),
  ('Supplier',         'SUPPLIER',         'Risks related to suppliers and raw material vendors', 12),
  ('Material',         'MATERIAL',         'Risks related to material quality, storage, and handling', 13),
  ('Warehouse',        'WAREHOUSE',        'Risks related to warehouse operations and material storage', 14),
  ('Documentation',    'DOCUMENTATION',    'Risks related to documentation practices and record keeping', 15),
  ('Training',         'TRAINING',         'Risks related to personnel training and competency', 16),
  ('General',          'GENERAL',          'General or uncategorized quality risk', 17)
ON DUPLICATE KEY UPDATE Description = VALUES(Description);

-- Risk number sequence table
CREATE TABLE IF NOT EXISTS risk_sequence (
  Seq_ID    INT       NOT NULL AUTO_INCREMENT,
  Year      INT       NOT NULL,
  Created_At DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (Seq_ID),
  INDEX idx_risk_seq_year (Year)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Risk assessment main entity (ICH Q9 structure)
CREATE TABLE IF NOT EXISTS risk_assessment (
  Risk_ID                   INT           NOT NULL AUTO_INCREMENT,
  Risk_Number               VARCHAR(50)   NOT NULL COMMENT 'Format: RISK-YYYY-NNNN',
  Title                     VARCHAR(300)  NOT NULL,
  Risk_Type_ID              INT           NOT NULL COMMENT 'FK to risk_type_master',
  Description               TEXT          NULL,

  -- Business Process classification (Refinement 4 — optional, independent of Source_Module)
  Business_Process          VARCHAR(100)  NULL COMMENT 'Optional: Warehouse, Manufacturing, Packaging, Laboratory, Engineering, QA, IT',

  -- Source module linkage (VARCHAR pattern, same as Deviation/CAPA)
  Source_Module             VARCHAR(50)   NOT NULL DEFAULT 'MANUAL' COMMENT 'MANUAL, EQUIPMENT, QUALIFICATION, CALIBRATION, PM, CHANGE_CONTROL, DEVIATION, CAPA',
  Source_Module_ID          INT           NULL COMMENT 'FK to the source record in the source module',

  -- ICH Q9: HAZARD (what could go wrong)
  Hazard_Description        TEXT          NULL COMMENT 'Description of the hazard — potential source of harm',
  Hazard_Location           VARCHAR(255)  NULL COMMENT 'Where the hazard exists or originates',

  -- ICH Q9: POTENTIAL CONSEQUENCE
  Potential_Consequence     TEXT          NULL COMMENT 'What could happen if the hazard materializes',

  -- ICH Q9: RISK ASSESSMENT — Initial scoring (before mitigation)
  Initial_Severity          TINYINT       NOT NULL COMMENT '1-5: Consequence severity of occurrence',
  Initial_Occurrence        TINYINT       NOT NULL COMMENT '1-5: Probability of occurrence',
  Initial_Detectability     TINYINT       NOT NULL COMMENT '1-5: Ability to detect before impact',
  Initial_RPN              INT           NOT NULL COMMENT 'S x O x D — computed by application logic against configurable thresholds',

  -- ICH Q9: CURRENT CONTROLS
  Current_Controls          TEXT          NULL COMMENT 'Existing measures that prevent, detect, or mitigate the risk',

  -- ICH Q9: MITIGATION (additional measures planned)
  Mitigation_Strategy       TEXT          NULL COMMENT 'Strategy for reducing risk to acceptable level',
  Mitigation_Plan           TEXT          NULL COMMENT 'Detailed mitigation action plan',

  -- ICH Q9: RESIDUAL RISK — current/latest scores (updated on each review)
  Residual_Severity         TINYINT       NULL COMMENT '1-5: Residual severity after mitigation',
  Residual_Occurrence       TINYINT       NULL COMMENT '1-5: Residual occurrence after mitigation',
  Residual_Detectability    TINYINT       NULL COMMENT '1-5: Residual detectability after mitigation',
  Residual_RPN             INT           NULL COMMENT 'Residual S x O x D',
  Residual_Risk_Level       VARCHAR(20)   NULL COMMENT 'Risk level based on current residual RPN',

  -- Acceptance
  Acceptance_Justification  TEXT          NULL COMMENT 'Justification for accepting residual risk',
  Is_Risk_Accepted          TINYINT(1)    NOT NULL DEFAULT 0,

  -- Review schedule
  Review_Frequency_Days     INT           NOT NULL DEFAULT 365,
  Next_Review_Date          DATE          NULL COMMENT 'Date when next review is due',
  Last_Review_Date          DATE          NULL COMMENT 'Date of most recent review',
  Last_Review_By            INT           NULL COMMENT 'User who performed most recent review',

  -- Lifecycle status (11 states)
  Status                    ENUM('DRAFT','ASSESSMENT','MITIGATION_PLANNED','MITIGATION_IMPLEMENTED','RESIDUAL_RISK_REVIEW','APPROVED','MONITORING','CLOSED','CANCELLED') NOT NULL DEFAULT 'DRAFT',

  -- Ownership
  Risk_Owner                INT           NOT NULL COMMENT 'Person accountable for this risk',
  Assigned_Reviewer         INT           NULL COMMENT 'Person assigned to perform review',
  Department                VARCHAR(100)  NULL,

  -- E-signature (for accept/close operations)
  Electronic_Signature      JSON          NULL,
  Approval_Request_ID       INT           NULL COMMENT 'Logical link to approval_request table',

  -- Metadata
  Created_By                INT           NOT NULL,
  Created_At                DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  Updated_By                INT           NULL,
  Updated_At                DATETIME      NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (Risk_ID),
  UNIQUE KEY uq_risk_number (Risk_Number),
  INDEX idx_risk_status (Status),
  INDEX idx_risk_type (Risk_Type_ID),
  INDEX idx_risk_level (Residual_Risk_Level),
  INDEX idx_risk_source_module (Source_Module),
  INDEX idx_risk_business_process (Business_Process),
  INDEX idx_risk_owner (Risk_Owner),
  INDEX idx_risk_next_review (Next_Review_Date),
  INDEX idx_risk_approval_id (Approval_Request_ID),
  CONSTRAINT fk_risk_type FOREIGN KEY (Risk_Type_ID) REFERENCES risk_type_master(Risk_Type_ID),
  CONSTRAINT fk_risk_owner FOREIGN KEY (Risk_Owner) REFERENCES user_master(User_ID),
  CONSTRAINT fk_risk_reviewer FOREIGN KEY (Assigned_Reviewer) REFERENCES user_master(User_ID),
  CONSTRAINT fk_risk_created_by FOREIGN KEY (Created_By) REFERENCES user_master(User_ID),
  CONSTRAINT fk_risk_updated_by FOREIGN KEY (Updated_By) REFERENCES user_master(User_ID),
  CONSTRAINT fk_risk_last_review_by FOREIGN KEY (Last_Review_By) REFERENCES user_master(User_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Risk review history (Refinement 3 — preserves all historical review records)
CREATE TABLE IF NOT EXISTS risk_review_history (
  Review_ID              INT           NOT NULL AUTO_INCREMENT,
  Risk_ID                INT           NOT NULL COMMENT 'FK to risk_assessment',
  Review_Date            DATE          NOT NULL COMMENT 'Date this review was performed',
  Reviewed_By            INT           NOT NULL COMMENT 'User who performed the review',

  -- Residual risk scores at the time of this review
  Residual_Severity      TINYINT       NOT NULL COMMENT '1-5: Residual severity at review time',
  Residual_Occurrence    TINYINT       NOT NULL COMMENT '1-5: Residual occurrence at review time',
  Residual_Detectability TINYINT       NOT NULL COMMENT '1-5: Residual detectability at review time',
  Residual_RPN           INT           NOT NULL COMMENT 'Residual S x O x D at review time',
  Risk_Level             VARCHAR(20)   NULL COMMENT 'Risk level at review time',

  -- Review outcome
  Review_Notes           TEXT          NULL,
  Is_Risk_Accepted       TINYINT(1)    NOT NULL DEFAULT 0,
  Acceptance_Justification TEXT        NULL,

  -- Next review plan
  Review_Frequency_Days  INT           NOT NULL DEFAULT 365,
  Next_Review_Date       DATE          NULL,

  -- Hazard / consequence / controls snapshots at time of review
  Hazard_Snapshot        TEXT          NULL,
  Current_Controls_Snapshot TEXT      NULL,
  Mitigation_Snapshot    TEXT          NULL,

  Created_At             DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (Review_ID),
  INDEX idx_rrh_risk_id (Risk_ID),
  INDEX idx_rrh_review_date (Review_Date),
  INDEX idx_rrh_reviewed_by (Reviewed_By),
  CONSTRAINT fk_rrh_risk_id FOREIGN KEY (Risk_ID) REFERENCES risk_assessment(Risk_ID) ON DELETE CASCADE,
  CONSTRAINT fk_rrh_reviewed_by FOREIGN KEY (Reviewed_By) REFERENCES user_master(User_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Risk mitigation tasks (workplan items)
CREATE TABLE IF NOT EXISTS risk_mitigation_task (
  Mitigation_Task_ID    INT           NOT NULL AUTO_INCREMENT,
  Risk_ID               INT           NOT NULL COMMENT 'FK to risk_assessment',
  Task_Title            VARCHAR(255)  NOT NULL,
  Description           TEXT          NULL,
  Assigned_To           INT           NOT NULL,
  Due_Date              DATE          NULL,
  Completion_Date       DATE          NULL,
  Status                ENUM('PENDING','IN_PROGRESS','COMPLETED','SKIPPED') NOT NULL DEFAULT 'PENDING',
  Completion_Notes      TEXT          NULL,
  Completed_By          INT           NULL,
  Created_By            INT           NOT NULL,
  Created_At            DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  Updated_At            DATETIME      NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (Mitigation_Task_ID),
  INDEX idx_rmt_risk_id (Risk_ID),
  INDEX idx_rmt_status (Status),
  INDEX idx_rmt_assigned (Assigned_To),
  CONSTRAINT fk_rmt_risk_id FOREIGN KEY (Risk_ID) REFERENCES risk_assessment(Risk_ID) ON DELETE CASCADE,
  CONSTRAINT fk_rmt_assigned_to FOREIGN KEY (Assigned_To) REFERENCES user_master(User_ID),
  CONSTRAINT fk_rmt_completed_by FOREIGN KEY (Completed_By) REFERENCES user_master(User_ID),
  CONSTRAINT fk_rmt_created_by FOREIGN KEY (Created_By) REFERENCES user_master(User_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Risk timeline (user-facing status history)
CREATE TABLE IF NOT EXISTS risk_timeline (
  Timeline_ID       INT           NOT NULL AUTO_INCREMENT,
  Risk_ID           INT           NOT NULL COMMENT 'FK to risk_assessment',
  From_Status       VARCHAR(30)   NULL,
  To_Status         VARCHAR(30)   NOT NULL,
  Action            VARCHAR(50)   NOT NULL COMMENT 'e.g., ASSESSMENT_SUBMITTED, MITIGATION_PLANNED, MITIGATION_IMPLEMENTED',
  Old_Values        JSON          NULL,
  New_Values        JSON          NULL,
  Reason            VARCHAR(500)  NULL,
  Performed_By      INT           NOT NULL,
  Performed_At      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  IP_Address        VARCHAR(45)   NULL,
  User_Agent        VARCHAR(500)  NULL,
  PRIMARY KEY (Timeline_ID),
  INDEX idx_risk_timeline_risk_id (Risk_ID),
  CONSTRAINT fk_risk_timeline_risk_id FOREIGN KEY (Risk_ID) REFERENCES risk_assessment(Risk_ID) ON DELETE CASCADE,
  CONSTRAINT fk_risk_timeline_performed_by FOREIGN KEY (Performed_By) REFERENCES user_master(User_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Risk related records (polymorphic links to other GMP modules)
CREATE TABLE IF NOT EXISTS risk_related_record (
  Related_Record_ID   INT           NOT NULL AUTO_INCREMENT,
  Risk_ID             INT           NOT NULL COMMENT 'FK to risk_assessment',
  Related_Module_Type VARCHAR(30)   NOT NULL COMMENT 'QUALIFICATION, CALIBRATION, PM, CHANGE_CONTROL, DEVIATION, CAPA, EQUIPMENT, etc.',
  Related_Entity_ID   INT           NOT NULL,
  Relationship_Type   VARCHAR(50)   NULL COMMENT 'e.g., SOURCE, AFFECTED, REFERENCED_DOCUMENT, TRIGGERED_BY',
  Notes               TEXT          NULL,
  Created_By          INT           NOT NULL,
  Created_At          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (Related_Record_ID),
  INDEX idx_rrr_risk_id (Risk_ID),
  INDEX idx_rrr_related (Related_Module_Type, Related_Entity_ID),
  UNIQUE KEY uq_risk_related (Risk_ID, Related_Module_Type, Related_Entity_ID),
  CONSTRAINT fk_rrr_risk_id FOREIGN KEY (Risk_ID) REFERENCES risk_assessment(Risk_ID) ON DELETE CASCADE,
  CONSTRAINT fk_rrr_created_by FOREIGN KEY (Created_By) REFERENCES user_master(User_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
