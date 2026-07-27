-- Migration 048: Fix SP OUT parameter compatibility
-- ====================================================
-- spExecute() only handles 3 standard OUT params: p_success, p_error_code, p_error_message
-- SPs with extra OUT params (p_change_id, p_cc_number, etc.) cause ER_SP_WRONG_NO_OF_ARGS
-- Fix: redefine these SPs to return IDs via SELECT (already done internally) and remove extra OUTs.

-- ============================================================
-- sp_create_change_request — remove p_change_id, p_cc_number OUT params
-- ============================================================
DROP PROCEDURE IF EXISTS sp_create_change_request;

CREATE PROCEDURE sp_create_change_request(
  IN  p_title               VARCHAR(300),
  IN  p_description         TEXT,
  IN  p_reason_for_change   TEXT,
  IN  p_category            VARCHAR(20),
  IN  p_priority            VARCHAR(20),
  IN  p_created_by          INT,
  OUT p_success             TINYINT,
  OUT p_error_code          VARCHAR(100),
  OUT p_error_message       VARCHAR(500)
)
BEGIN
  DECLARE v_cc_number VARCHAR(15);
  DECLARE v_change_id INT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  CALL sp_generate_cc_number(v_cc_number, @s, @ec, @em);
  IF @s = 0 THEN
    SET p_success = 0; SET p_error_code = @ec; SET p_error_message = @em;
  ELSE
    INSERT INTO change_request
      (CC_Number, Title, Description, Reason_For_Change, Category, Priority, Status, Created_By)
    VALUES
      (v_cc_number, p_title, p_description, p_reason_for_change, p_category,
       COALESCE(p_priority, 'MEDIUM'), 'DRAFT', p_created_by);

    SET v_change_id = LAST_INSERT_ID();

    INSERT INTO change_request_timeline
      (Change_ID, From_Status, To_Status, Action, Performed_By)
    VALUES (v_change_id, NULL, 'DRAFT', 'CREATED', p_created_by);

    SELECT v_change_id AS changeId, v_cc_number AS ccNumber;
    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- sp_create_deviation — remove p_deviation_id, p_dev_number OUT params
-- ============================================================
DROP PROCEDURE IF EXISTS sp_create_deviation;

CREATE PROCEDURE sp_create_deviation(
  IN  p_title               VARCHAR(300),
  IN  p_description         TEXT,
  IN  p_deviation_category  VARCHAR(50),
  IN  p_severity            VARCHAR(20),
  IN  p_priority            VARCHAR(20),
  IN  p_source_module       VARCHAR(50),
  IN  p_department          VARCHAR(100),
  IN  p_affected_batch      VARCHAR(100),
  IN  p_affected_product    VARCHAR(200),
  IN  p_created_by          INT,
  OUT p_success             TINYINT,
  OUT p_error_code          VARCHAR(100),
  OUT p_error_message       VARCHAR(500)
)
BEGIN
  DECLARE v_dev_number VARCHAR(15);
  DECLARE v_deviation_id INT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  CALL sp_generate_deviation_number(v_dev_number, @s, @ec, @em);
  IF @s = 0 THEN
    SET p_success = 0; SET p_error_code = @ec; SET p_error_message = @em;
  ELSE
    INSERT INTO deviation
      (Deviation_Number, Title, Description, Deviation_Category, Severity, Priority,
       Source_Module, Department, Affected_Batch, Affected_Product, Reported_By, Status, Created_By)
    VALUES
      (v_dev_number, p_title, p_description, p_deviation_category,
       COALESCE(p_severity, 'MEDIUM'), COALESCE(p_priority, 'MEDIUM'),
       COALESCE(p_source_module, 'MANUAL'), p_department,
       p_affected_batch, p_affected_product, p_created_by, 'DRAFT', p_created_by);

    SET v_deviation_id = LAST_INSERT_ID();

    INSERT INTO deviation_timeline
      (Deviation_ID, From_Status, To_Status, Action, Performed_By)
    VALUES (v_deviation_id, NULL, 'DRAFT', 'CREATED', p_created_by);

    SELECT v_deviation_id AS deviationId, v_dev_number AS devNumber;
    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- sp_create_capa — remove p_capa_id, p_capa_number OUT params
-- ============================================================
DROP PROCEDURE IF EXISTS sp_create_capa;

CREATE PROCEDURE sp_create_capa(
  IN  p_title               VARCHAR(300),
  IN  p_description         TEXT,
  IN  p_capa_type           VARCHAR(50),
  IN  p_severity            VARCHAR(20),
  IN  p_priority            VARCHAR(20),
  IN  p_source_module       VARCHAR(50),
  IN  p_source_record_id    INT,
  IN  p_department          VARCHAR(100),
  IN  p_owner               INT,
  IN  p_target_completion   DATE,
  IN  p_created_by          INT,
  OUT p_success             TINYINT,
  OUT p_error_code          VARCHAR(100),
  OUT p_error_message       VARCHAR(500)
)
BEGIN
  DECLARE v_capa_number VARCHAR(15);
  DECLARE v_capa_id INT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  CALL sp_generate_capa_number(v_capa_number, @s, @ec, @em);
  IF @s = 0 THEN
    SET p_success = 0; SET p_error_code = @ec; SET p_error_message = @em;
  ELSE
    INSERT INTO capa
      (Capa_Number, Title, Description, Capa_Type, Severity, Priority,
       Source_Module, Source_Record_ID, Department, Owner, Target_Completion_Date, Status, Created_By)
    VALUES
      (v_capa_number, p_title, p_description, p_capa_type,
       COALESCE(p_severity, 'MEDIUM'), COALESCE(p_priority, 'MEDIUM'),
       COALESCE(p_source_module, 'MANUAL'), p_source_record_id,
       p_department, p_owner, p_target_completion, 'DRAFT', p_created_by);

    SET v_capa_id = LAST_INSERT_ID();

    INSERT INTO capa_timeline
      (Capa_ID, From_Status, To_Status, Action, Performed_By)
    VALUES (v_capa_id, NULL, 'DRAFT', 'CREATED', p_created_by);

    SELECT v_capa_id AS capaId, v_capa_number AS capaNumber;
    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- sp_create_risk — remove p_risk_id, p_risk_number OUT params
-- ============================================================
DROP PROCEDURE IF EXISTS sp_create_risk;

CREATE PROCEDURE sp_create_risk(
  IN  p_title                VARCHAR(300),
  IN  p_risk_type_id         INT,
  IN  p_description          TEXT,
  IN  p_business_process     VARCHAR(100),
  IN  p_source_module        VARCHAR(50),
  IN  p_source_module_id     INT,
  IN  p_hazard_description   TEXT,
  IN  p_hazard_location      VARCHAR(255),
  IN  p_potential_consequence TEXT,
  IN  p_initial_severity     TINYINT,
  IN  p_initial_occurrence   TINYINT,
  IN  p_initial_detectability TINYINT,
  IN  p_current_controls     TEXT,
  IN  p_risk_owner           INT,
  IN  p_assigned_reviewer    INT,
  IN  p_department           VARCHAR(100),
  IN  p_created_by           INT,
  OUT p_success              TINYINT,
  OUT p_error_code           VARCHAR(100),
  OUT p_error_message        VARCHAR(500)
)
BEGIN
  DECLARE v_risk_number VARCHAR(50);
  DECLARE v_risk_id INT;
  DECLARE v_initial_rpn INT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SET v_initial_rpn = p_initial_severity * p_initial_occurrence * p_initial_detectability;

  CALL sp_generate_risk_number(v_risk_number, @s, @ec, @em);
  IF @s = 0 THEN
    SET p_success = 0; SET p_error_code = @ec; SET p_error_message = @em;
  ELSE
    INSERT INTO risk_assessment
      (Risk_Number, Title, Risk_Type_ID, Description, Business_Process,
       Source_Module, Source_Module_ID, Hazard_Description, Hazard_Location,
       Potential_Consequence, Initial_Severity, Initial_Occurrence,
       Initial_Detectability, Initial_RPN, Current_Controls,
       Risk_Owner, Assigned_Reviewer, Department, Status, Created_By)
    VALUES
      (v_risk_number, p_title, p_risk_type_id, p_description, p_business_process,
       COALESCE(p_source_module, 'MANUAL'), p_source_module_id, p_hazard_description,
       p_hazard_location, p_potential_consequence, p_initial_severity,
       p_initial_occurrence, p_initial_detectability, v_initial_rpn,
       p_current_controls, p_risk_owner, p_assigned_reviewer, p_department,
       'DRAFT', p_created_by);

    SET v_risk_id = LAST_INSERT_ID();

    INSERT INTO risk_timeline
      (Risk_ID, From_Status, To_Status, Action, Performed_By)
    VALUES (v_risk_id, NULL, 'DRAFT', 'CREATED', p_created_by);

    SELECT v_risk_id AS riskId, v_risk_number AS riskNumber;
    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- sp_add_related_record (Change Control) — remove p_related_record_id OUT
-- ============================================================
DROP PROCEDURE IF EXISTS sp_add_related_record;

CREATE PROCEDURE sp_add_related_record(
  IN  p_change_id         INT,
  IN  p_related_module    VARCHAR(20),
  IN  p_related_entity_id INT,
  IN  p_relationship_type VARCHAR(50),
  IN  p_notes             TEXT,
  OUT p_success           TINYINT,
  OUT p_error_code        VARCHAR(100),
  OUT p_error_message     VARCHAR(500)
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  INSERT INTO change_request_related_record
    (Change_ID, Related_Module_Type, Related_Entity_ID, Relationship_Type, Notes)
  VALUES
    (p_change_id, p_related_module, p_related_entity_id, p_relationship_type, p_notes);

  SELECT LAST_INSERT_ID() AS relatedRecordId;
  SET p_success = 1;
END;

-- ============================================================
-- sp_add_deviation_related_record — remove p_related_record_id OUT
-- ============================================================
DROP PROCEDURE IF EXISTS sp_add_deviation_related_record;

CREATE PROCEDURE sp_add_deviation_related_record(
  IN  p_deviation_id      INT,
  IN  p_related_module    VARCHAR(30),
  IN  p_related_entity_id INT,
  IN  p_relationship_type VARCHAR(50),
  IN  p_notes             TEXT,
  OUT p_success           TINYINT,
  OUT p_error_code        VARCHAR(100),
  OUT p_error_message     VARCHAR(500)
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  INSERT INTO deviation_related_record
    (Deviation_ID, Related_Module_Type, Related_Entity_ID, Relationship_Type, Notes)
  VALUES
    (p_deviation_id, p_related_module, p_related_entity_id, p_relationship_type, p_notes);

  SELECT LAST_INSERT_ID() AS relatedRecordId;
  SET p_success = 1;
END;

-- ============================================================
-- sp_add_capa_related_record — remove p_related_record_id OUT (not in original)
-- The original migration might not have this extra OUT, but adding for safety
-- ============================================================

-- sp_add_risk_related_record — remove p_related_record_id OUT
DROP PROCEDURE IF EXISTS sp_add_risk_related_record;

CREATE PROCEDURE sp_add_risk_related_record(
  IN  p_risk_id             INT,
  IN  p_related_module_type VARCHAR(30),
  IN  p_related_entity_id   INT,
  IN  p_relationship_type   VARCHAR(50),
  IN  p_notes               TEXT,
  IN  p_created_by          INT,
  OUT p_success             TINYINT,
  OUT p_error_code          VARCHAR(100),
  OUT p_error_message       VARCHAR(500)
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  INSERT INTO risk_related_record
    (Risk_ID, Related_Module_Type, Related_Entity_ID, Relationship_Type, Notes, Created_By)
  VALUES
    (p_risk_id, p_related_module_type, p_related_entity_id, p_relationship_type, p_notes, p_created_by);

  SELECT LAST_INSERT_ID() AS relatedRecordId;
  SET p_success = 1;
END;
