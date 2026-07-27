-- PBLMS Migration 031: Deviation Management Stored Procedures
-- ============================================================

DROP PROCEDURE IF EXISTS sp_manage_deviation_category;
DROP PROCEDURE IF EXISTS sp_generate_deviation_number;
DROP PROCEDURE IF EXISTS sp_create_deviation;
DROP PROCEDURE IF EXISTS sp_get_deviation;
DROP PROCEDURE IF EXISTS sp_list_deviations;
DROP PROCEDURE IF EXISTS sp_update_deviation;
DROP PROCEDURE IF EXISTS sp_delete_deviation;
DROP PROCEDURE IF EXISTS sp_report_deviation;
DROP PROCEDURE IF EXISTS sp_qa_review_deviation;
DROP PROCEDURE IF EXISTS sp_start_investigation;
DROP PROCEDURE IF EXISTS sp_complete_rca;
DROP PROCEDURE IF EXISTS sp_define_corrective_action;
DROP PROCEDURE IF EXISTS sp_mark_capa_created;
DROP PROCEDURE IF EXISTS sp_submit_for_verification;
DROP PROCEDURE IF EXISTS sp_approve_deviation;
DROP PROCEDURE IF EXISTS sp_reject_deviation;
DROP PROCEDURE IF EXISTS sp_close_deviation;
DROP PROCEDURE IF EXISTS sp_cancel_deviation;
DROP PROCEDURE IF EXISTS sp_get_deviation_timeline;
DROP PROCEDURE IF EXISTS sp_add_deviation_related_record;
DROP PROCEDURE IF EXISTS sp_remove_deviation_related_record;
DROP PROCEDURE IF EXISTS sp_get_deviation_dashboard_kpis;

-- ============================================================
-- Deviation Category Management (used by master-data CRUD)
-- ============================================================
CREATE PROCEDURE sp_manage_deviation_category(
  IN  p_action          VARCHAR(20),
  IN  p_admin_id        INT,
  IN  p_category_id     INT,
  IN  p_category_name   VARCHAR(50),
  IN  p_category_code   VARCHAR(20),
  IN  p_description     VARCHAR(500),
  OUT p_success         TINYINT,
  OUT p_error_code      VARCHAR(100),
  OUT p_error_message   VARCHAR(500)
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  IF p_action = 'CREATE' THEN
    INSERT INTO deviation_category_master (Category_Name, Category_Code, Description)
    VALUES (p_category_name, p_category_code, p_description);
    SET p_success = 1;
  ELSEIF p_action = 'UPDATE' THEN
    UPDATE deviation_category_master
    SET Category_Name = COALESCE(p_category_name, Category_Name),
        Description = COALESCE(p_description, Description)
    WHERE Category_ID = p_category_id;
    SET p_success = 1;
  ELSEIF p_action = 'DEACTIVATE' THEN
    UPDATE deviation_category_master
    SET Is_Active = 0
    WHERE Category_ID = p_category_id;
    SET p_success = 1;
  ELSE
    SET p_success = 0; SET p_error_code = 'INVALID_ACTION'; SET p_error_message = CONCAT('Invalid action: ', p_action);
  END IF;
END;

-- ============================================================
-- Deviation Number Generation
-- ============================================================
CREATE PROCEDURE sp_generate_deviation_number(
  OUT p_dev_number    VARCHAR(15),
  OUT p_success       TINYINT,
  OUT p_error_code    VARCHAR(100),
  OUT p_error_message VARCHAR(500)
)
BEGIN
  DECLARE v_year INT;
  DECLARE v_seq INT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SET v_year = YEAR(CURDATE());

  INSERT INTO deviation_sequence (Year) VALUES (v_year);
  SET v_seq = LAST_INSERT_ID();

  SET p_dev_number = CONCAT('DEV-', v_year, '-', LPAD(v_seq, 4, '0'));
  SET p_success = 1;
END;

-- ============================================================
-- CRUD Operations
-- ============================================================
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
  OUT p_deviation_id        INT,
  OUT p_dev_number          VARCHAR(15),
  OUT p_success             TINYINT,
  OUT p_error_code          VARCHAR(100),
  OUT p_error_message       VARCHAR(500)
)
BEGIN
  DECLARE v_dev_number VARCHAR(15);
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
       Source_Module, Department, Affected_Batch, Affected_Product, Status, Created_By)
    VALUES
      (v_dev_number, p_title, p_description, p_deviation_category,
       COALESCE(p_severity, 'MEDIUM'), COALESCE(p_priority, 'MEDIUM'),
       COALESCE(p_source_module, 'MANUAL'), p_department,
       p_affected_batch, p_affected_product, 'DRAFT', p_created_by);

    SET p_deviation_id = LAST_INSERT_ID();
    SET p_dev_number = v_dev_number;

    INSERT INTO deviation_timeline
      (Deviation_ID, From_Status, To_Status, Action, Performed_By)
    VALUES (p_deviation_id, NULL, 'DRAFT', 'CREATED', p_created_by);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_get_deviation(
  IN  p_deviation_id   INT,
  OUT p_success        TINYINT,
  OUT p_error_code     VARCHAR(100),
  OUT p_error_message  VARCHAR(500)
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT d.*,
    u1.Full_Name AS Reported_By_Name,
    u2.Full_Name AS Assigned_Investigator_Name,
    u3.Full_Name AS Created_By_Name,
    u4.Full_Name AS Updated_By_Name
  FROM deviation d
  LEFT JOIN user_master u1 ON u1.User_ID = d.Reported_By
  LEFT JOIN user_master u2 ON u2.User_ID = d.Assigned_Investigator
  LEFT JOIN user_master u3 ON u3.User_ID = d.Created_By
  LEFT JOIN user_master u4 ON u4.User_ID = d.Updated_By
  WHERE d.Deviation_ID = p_deviation_id;

  IF ROW_COUNT() = 0 THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Deviation not found';
  ELSE
    SELECT rr.* FROM deviation_related_record rr
    WHERE rr.Deviation_ID = p_deviation_id;

    SELECT t.*, u.Full_Name AS Performed_By_Name
    FROM deviation_timeline t
    LEFT JOIN user_master u ON u.User_ID = t.Performed_By
    WHERE t.Deviation_ID = p_deviation_id
    ORDER BY t.Performed_At ASC;

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_list_deviations(
  IN  p_status          VARCHAR(30),
  IN  p_category        VARCHAR(50),
  IN  p_severity        VARCHAR(20),
  IN  p_priority        VARCHAR(20),
  IN  p_source_module   VARCHAR(50),
  IN  p_search          VARCHAR(200),
  IN  p_from_date       DATE,
  IN  p_to_date         DATE,
  IN  p_page            INT,
  IN  p_page_size       INT,
  OUT p_success         TINYINT,
  OUT p_error_code      VARCHAR(100),
  OUT p_error_message   VARCHAR(500)
)
BEGIN
  DECLARE v_offset INT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SET v_offset = (p_page - 1) * p_page_size;

  SELECT SQL_CALC_FOUND_ROWS
    d.Deviation_ID, d.Deviation_Number, d.Title, d.Deviation_Category,
    d.Severity, d.Priority, d.Risk_Level, d.Status, d.Source_Module,
    d.Affected_Batch, d.Affected_Product,
    d.Created_By, d.Created_At, d.Updated_At,
    u.Full_Name AS Created_By_Name
  FROM deviation d
  LEFT JOIN user_master u ON u.User_ID = d.Created_By
  WHERE (p_status IS NULL OR d.Status = p_status)
    AND (p_category IS NULL OR d.Deviation_Category = p_category)
    AND (p_severity IS NULL OR d.Severity = p_severity)
    AND (p_priority IS NULL OR d.Priority = p_priority)
    AND (p_source_module IS NULL OR d.Source_Module = p_source_module)
    AND (p_search IS NULL OR d.Title LIKE CONCAT('%', p_search, '%')
         OR d.Deviation_Number LIKE CONCAT('%', p_search, '%'))
    AND (p_from_date IS NULL OR d.Created_At >= p_from_date)
    AND (p_to_date IS NULL OR d.Created_At <= p_to_date)
  ORDER BY d.Created_At DESC
  LIMIT p_page_size OFFSET v_offset;

  SELECT FOUND_ROWS() AS total;
  SET p_success = 1;
END;

CREATE PROCEDURE sp_update_deviation(
  IN  p_deviation_id      INT,
  IN  p_title             VARCHAR(300),
  IN  p_description       TEXT,
  IN  p_deviation_category VARCHAR(50),
  IN  p_severity          VARCHAR(20),
  IN  p_priority          VARCHAR(20),
  IN  p_source_module     VARCHAR(50),
  IN  p_department        VARCHAR(100),
  IN  p_affected_batch    VARCHAR(100),
  IN  p_affected_product  VARCHAR(200),
  IN  p_updated_by        INT,
  OUT p_success           TINYINT,
  OUT p_error_code        VARCHAR(100),
  OUT p_error_message     VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM deviation WHERE Deviation_ID = p_deviation_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Deviation not found';
  ELSEIF v_status != 'DRAFT' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot update deviation in status: ', v_status);
  ELSE
    UPDATE deviation
    SET Title = COALESCE(p_title, Title),
        Description = COALESCE(p_description, Description),
        Deviation_Category = COALESCE(p_deviation_category, Deviation_Category),
        Severity = COALESCE(p_severity, Severity),
        Priority = COALESCE(p_priority, Priority),
        Source_Module = COALESCE(p_source_module, Source_Module),
        Department = COALESCE(p_department, Department),
        Affected_Batch = COALESCE(p_affected_batch, Affected_Batch),
        Affected_Product = COALESCE(p_affected_product, Affected_Product),
        Updated_By = p_updated_by,
        Updated_At = NOW()
    WHERE Deviation_ID = p_deviation_id;
    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_delete_deviation(
  IN  p_deviation_id   INT,
  IN  p_updated_by     INT,
  OUT p_success        TINYINT,
  OUT p_error_code     VARCHAR(100),
  OUT p_error_message  VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM deviation WHERE Deviation_ID = p_deviation_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Deviation not found';
  ELSEIF v_status != 'DRAFT' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot delete deviation in status: ', v_status);
  ELSE
    DELETE FROM deviation WHERE Deviation_ID = p_deviation_id;
    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- Lifecycle Transitions
-- ============================================================
CREATE PROCEDURE sp_report_deviation(
  IN  p_deviation_id      INT,
  IN  p_user_id           INT,
  IN  p_immediate_action  TEXT,
  IN  p_electronic_signature JSON,
  IN  p_reason            VARCHAR(500),
  IN  p_ip_address        VARCHAR(45),
  IN  p_user_agent        VARCHAR(500),
  OUT p_success           TINYINT,
  OUT p_error_code        VARCHAR(100),
  OUT p_error_message     VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM deviation WHERE Deviation_ID = p_deviation_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Deviation not found';
  ELSEIF v_status != 'DRAFT' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot report deviation in status: ', v_status);
  ELSE
    UPDATE deviation
    SET Status = 'REPORTED',
        Reported_By = p_user_id,
        Reported_At = NOW(),
        Immediate_Action = p_immediate_action,
        Electronic_Signature = p_electronic_signature,
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Deviation_ID = p_deviation_id;

    INSERT INTO deviation_timeline
      (Deviation_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_deviation_id, 'DRAFT', 'REPORTED', 'REPORTED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_qa_review_deviation(
  IN  p_deviation_id      INT,
  IN  p_user_id           INT,
  IN  p_impact_assessment TEXT,
  IN  p_assigned_investigator INT,
  IN  p_reason            VARCHAR(500),
  IN  p_ip_address        VARCHAR(45),
  IN  p_user_agent        VARCHAR(500),
  OUT p_success           TINYINT,
  OUT p_error_code        VARCHAR(100),
  OUT p_error_message     VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM deviation WHERE Deviation_ID = p_deviation_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Deviation not found';
  ELSEIF v_status != 'REPORTED' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot QA review deviation in status: ', v_status);
  ELSE
    UPDATE deviation
    SET Status = 'QA_REVIEW',
        Impact_Assessment = p_impact_assessment,
        Assigned_Investigator = p_assigned_investigator,
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Deviation_ID = p_deviation_id;

    INSERT INTO deviation_timeline
      (Deviation_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_deviation_id, 'REPORTED', 'QA_REVIEW', 'QA_REVIEWED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_start_investigation(
  IN  p_deviation_id      INT,
  IN  p_user_id           INT,
  IN  p_electronic_signature JSON,
  IN  p_reason            VARCHAR(500),
  IN  p_ip_address        VARCHAR(45),
  IN  p_user_agent        VARCHAR(500),
  OUT p_success           TINYINT,
  OUT p_error_code        VARCHAR(100),
  OUT p_error_message     VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM deviation WHERE Deviation_ID = p_deviation_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Deviation not found';
  ELSEIF v_status != 'QA_REVIEW' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot start investigation in status: ', v_status);
  ELSE
    UPDATE deviation
    SET Status = 'INVESTIGATION',
        Electronic_Signature = p_electronic_signature,
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Deviation_ID = p_deviation_id;

    INSERT INTO deviation_timeline
      (Deviation_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_deviation_id, 'QA_REVIEW', 'INVESTIGATION', 'INVESTIGATION_STARTED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_complete_rca(
  IN  p_deviation_id          INT,
  IN  p_user_id               INT,
  IN  p_investigation_notes   TEXT,
  IN  p_root_cause            TEXT,
  IN  p_root_cause_category   VARCHAR(20),
  IN  p_containment_action    TEXT,
  IN  p_reason                VARCHAR(500),
  IN  p_ip_address            VARCHAR(45),
  IN  p_user_agent            VARCHAR(500),
  OUT p_success               TINYINT,
  OUT p_error_code            VARCHAR(100),
  OUT p_error_message         VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM deviation WHERE Deviation_ID = p_deviation_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Deviation not found';
  ELSEIF v_status != 'INVESTIGATION' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot complete RCA in status: ', v_status);
  ELSE
    UPDATE deviation
    SET Status = 'ROOT_CAUSE_ANALYSIS',
        Investigation_Notes = p_investigation_notes,
        Investigation_Completed_At = NOW(),
        Root_Cause = p_root_cause,
        Root_Cause_Category = p_root_cause_category,
        Containment_Action = p_containment_action,
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Deviation_ID = p_deviation_id;

    INSERT INTO deviation_timeline
      (Deviation_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_deviation_id, 'INVESTIGATION', 'ROOT_CAUSE_ANALYSIS', 'RCA_COMPLETED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_define_corrective_action(
  IN  p_deviation_id      INT,
  IN  p_user_id           INT,
  IN  p_corrective_action TEXT,
  IN  p_preventive_action TEXT,
  IN  p_disposition       TEXT,
  IN  p_risk_level        VARCHAR(20),
  IN  p_capa_required     TINYINT,
  IN  p_reason            VARCHAR(500),
  IN  p_ip_address        VARCHAR(45),
  IN  p_user_agent        VARCHAR(500),
  OUT p_success           TINYINT,
  OUT p_error_code        VARCHAR(100),
  OUT p_error_message     VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM deviation WHERE Deviation_ID = p_deviation_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Deviation not found';
  ELSEIF v_status != 'ROOT_CAUSE_ANALYSIS' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot define corrective action in status: ', v_status);
  ELSE
    UPDATE deviation
    SET Status = 'CORRECTIVE_ACTION',
        Corrective_Action = p_corrective_action,
        Preventive_Action = COALESCE(p_preventive_action, Preventive_Action),
        Disposition = COALESCE(p_disposition, Disposition),
        Risk_Level = COALESCE(p_risk_level, Risk_Level),
        CAPA_Required = COALESCE(p_capa_required, CAPA_Required),
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Deviation_ID = p_deviation_id;

    INSERT INTO deviation_timeline
      (Deviation_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_deviation_id, 'ROOT_CAUSE_ANALYSIS', 'CORRECTIVE_ACTION', 'CORRECTIVE_ACTION_DEFINED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_mark_capa_created(
  IN  p_deviation_id   INT,
  IN  p_user_id        INT,
  IN  p_capa_id        INT,
  IN  p_reason         VARCHAR(500),
  IN  p_ip_address     VARCHAR(45),
  IN  p_user_agent     VARCHAR(500),
  OUT p_success        TINYINT,
  OUT p_error_code     VARCHAR(100),
  OUT p_error_message  VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM deviation WHERE Deviation_ID = p_deviation_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Deviation not found';
  ELSEIF v_status != 'CORRECTIVE_ACTION' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot mark CAPA created in status: ', v_status);
  ELSEIF NOT EXISTS (SELECT 1 FROM deviation WHERE Deviation_ID = p_deviation_id AND CAPA_Required = 1) THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATE'; SET p_error_message = 'CAPA not required for this deviation';
  ELSE
    UPDATE deviation
    SET Status = 'CAPA_CREATED',
        CAPA_ID = p_capa_id,
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Deviation_ID = p_deviation_id;

    INSERT INTO deviation_timeline
      (Deviation_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_deviation_id, 'CORRECTIVE_ACTION', 'CAPA_CREATED', 'CAPA_CREATED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_submit_for_verification(
  IN  p_deviation_id   INT,
  IN  p_user_id        INT,
  IN  p_reason         VARCHAR(500),
  IN  p_ip_address     VARCHAR(45),
  IN  p_user_agent     VARCHAR(500),
  OUT p_success        TINYINT,
  OUT p_error_code     VARCHAR(100),
  OUT p_error_message  VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE v_capa_required TINYINT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status, CAPA_Required INTO v_status, v_capa_required
  FROM deviation WHERE Deviation_ID = p_deviation_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Deviation not found';
  ELSEIF v_status NOT IN ('CORRECTIVE_ACTION', 'CAPA_CREATED') THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot submit for verification in status: ', v_status);
  ELSEIF v_capa_required = 1 AND v_status = 'CORRECTIVE_ACTION' THEN
    SET p_success = 0; SET p_error_code = 'CAPA_REQUIRED'; SET p_error_message = 'CAPA must be created before verification';
  ELSE
    UPDATE deviation
    SET Status = 'VERIFICATION',
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Deviation_ID = p_deviation_id;

    INSERT INTO deviation_timeline
      (Deviation_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_deviation_id, v_status, 'VERIFICATION', 'SUBMITTED_FOR_VERIFICATION', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_approve_deviation(
  IN  p_deviation_id         INT,
  IN  p_user_id              INT,
  IN  p_approval_request_id  INT,
  IN  p_ip_address           VARCHAR(45),
  IN  p_user_agent           VARCHAR(500),
  OUT p_success              TINYINT,
  OUT p_error_code           VARCHAR(100),
  OUT p_error_message        VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM deviation WHERE Deviation_ID = p_deviation_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Deviation not found';
  ELSEIF v_status != 'VERIFICATION' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot approve deviation in status: ', v_status);
  ELSE
    UPDATE deviation
    SET Status = 'EFFECTIVENESS_REVIEW',
        Approval_Request_ID = p_approval_request_id,
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Deviation_ID = p_deviation_id;

    INSERT INTO deviation_timeline
      (Deviation_ID, From_Status, To_Status, Action, Performed_By, IP_Address, User_Agent)
    VALUES (p_deviation_id, 'VERIFICATION', 'EFFECTIVENESS_REVIEW', 'APPROVED', p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_reject_deviation(
  IN  p_deviation_id   INT,
  IN  p_user_id        INT,
  IN  p_reason         VARCHAR(500),
  IN  p_ip_address     VARCHAR(45),
  IN  p_user_agent     VARCHAR(500),
  OUT p_success        TINYINT,
  OUT p_error_code     VARCHAR(100),
  OUT p_error_message  VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM deviation WHERE Deviation_ID = p_deviation_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Deviation not found';
  ELSEIF v_status != 'VERIFICATION' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot reject deviation in status: ', v_status);
  ELSE
    UPDATE deviation
    SET Status = 'QA_REVIEW',
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Deviation_ID = p_deviation_id;

    INSERT INTO deviation_timeline
      (Deviation_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_deviation_id, 'VERIFICATION', 'QA_REVIEW', 'REJECTED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_close_deviation(
  IN  p_deviation_id         INT,
  IN  p_user_id              INT,
  IN  p_effectiveness_check  TEXT,
  IN  p_closure_report       TEXT,
  IN  p_electronic_signature JSON,
  IN  p_reason               VARCHAR(500),
  IN  p_ip_address           VARCHAR(45),
  IN  p_user_agent           VARCHAR(500),
  OUT p_success              TINYINT,
  OUT p_error_code           VARCHAR(100),
  OUT p_error_message        VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM deviation WHERE Deviation_ID = p_deviation_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Deviation not found';
  ELSEIF v_status != 'EFFECTIVENESS_REVIEW' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot close deviation in status: ', v_status);
  ELSE
    UPDATE deviation
    SET Status = 'CLOSED',
        Effectiveness_Check = p_effectiveness_check,
        Closure_Report = p_closure_report,
        Electronic_Signature = p_electronic_signature,
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Deviation_ID = p_deviation_id;

    INSERT INTO deviation_timeline
      (Deviation_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_deviation_id, 'EFFECTIVENESS_REVIEW', 'CLOSED', 'CLOSED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_cancel_deviation(
  IN  p_deviation_id   INT,
  IN  p_user_id        INT,
  IN  p_reason         VARCHAR(500),
  IN  p_ip_address     VARCHAR(45),
  IN  p_user_agent     VARCHAR(500),
  OUT p_success        TINYINT,
  OUT p_error_code     VARCHAR(100),
  OUT p_error_message  VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM deviation WHERE Deviation_ID = p_deviation_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Deviation not found';
  ELSEIF v_status IN ('CLOSED', 'CANCELLED') THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot cancel deviation in status: ', v_status);
  ELSE
    UPDATE deviation
    SET Status = 'CANCELLED',
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Deviation_ID = p_deviation_id;

    INSERT INTO deviation_timeline
      (Deviation_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_deviation_id, v_status, 'CANCELLED', 'CANCELLED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- Timeline & Related Records
-- ============================================================
CREATE PROCEDURE sp_get_deviation_timeline(
  IN  p_deviation_id   INT,
  OUT p_success        TINYINT,
  OUT p_error_code     VARCHAR(100),
  OUT p_error_message  VARCHAR(500)
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT t.*, u.Full_Name AS Performed_By_Name
  FROM deviation_timeline t
  LEFT JOIN user_master u ON u.User_ID = t.Performed_By
  WHERE t.Deviation_ID = p_deviation_id
  ORDER BY t.Performed_At ASC;

  SET p_success = 1;
END;

CREATE PROCEDURE sp_add_deviation_related_record(
  IN  p_deviation_id      INT,
  IN  p_related_module    VARCHAR(30),
  IN  p_related_entity_id INT,
  IN  p_relationship_type VARCHAR(50),
  IN  p_notes             TEXT,
  OUT p_related_record_id INT,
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

  SET p_related_record_id = LAST_INSERT_ID();
  SET p_success = 1;
END;

CREATE PROCEDURE sp_remove_deviation_related_record(
  IN  p_related_record_id INT,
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

  DELETE FROM deviation_related_record WHERE Related_Record_ID = p_related_record_id;
  SET p_success = 1;
END;

-- ============================================================
-- Dashboard KPIs
-- ============================================================
CREATE PROCEDURE sp_get_deviation_dashboard_kpis(
  OUT p_success         TINYINT,
  OUT p_error_code      VARCHAR(100),
  OUT p_error_message   VARCHAR(500)
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT
    COUNT(*) AS Total_Deviations,
    SUM(CASE WHEN Status = 'DRAFT' THEN 1 ELSE 0 END) AS Draft,
    SUM(CASE WHEN Status = 'REPORTED' THEN 1 ELSE 0 END) AS Reported,
    SUM(CASE WHEN Status = 'QA_REVIEW' THEN 1 ELSE 0 END) AS QA_Review,
    SUM(CASE WHEN Status = 'INVESTIGATION' THEN 1 ELSE 0 END) AS Investigation,
    SUM(CASE WHEN Status = 'ROOT_CAUSE_ANALYSIS' THEN 1 ELSE 0 END) AS Root_Cause_Analysis,
    SUM(CASE WHEN Status = 'CORRECTIVE_ACTION' THEN 1 ELSE 0 END) AS Corrective_Action,
    SUM(CASE WHEN Status = 'CAPA_CREATED' THEN 1 ELSE 0 END) AS CAPA_Created,
    SUM(CASE WHEN Status = 'VERIFICATION' THEN 1 ELSE 0 END) AS Verification,
    SUM(CASE WHEN Status = 'EFFECTIVENESS_REVIEW' THEN 1 ELSE 0 END) AS Effectiveness_Review,
    SUM(CASE WHEN Status = 'CLOSED' THEN 1 ELSE 0 END) AS Closed,
    SUM(CASE WHEN Status = 'CANCELLED' THEN 1 ELSE 0 END) AS Cancelled,
    SUM(CASE WHEN Status NOT IN ('CLOSED', 'CANCELLED', 'DRAFT') THEN 1 ELSE 0 END) AS Active
  FROM deviation;

  SET p_success = 1;
END;
