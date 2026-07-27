-- PBLMS Migration 033: CAPA Management Stored Procedures
-- =========================================================

DROP PROCEDURE IF EXISTS sp_manage_capa_type;
DROP PROCEDURE IF EXISTS sp_generate_capa_number;
DROP PROCEDURE IF EXISTS sp_create_capa;
DROP PROCEDURE IF EXISTS sp_get_capa;
DROP PROCEDURE IF EXISTS sp_list_capas;
DROP PROCEDURE IF EXISTS sp_update_capa;
DROP PROCEDURE IF EXISTS sp_delete_capa;
DROP PROCEDURE IF EXISTS sp_assign_capa;
DROP PROCEDURE IF EXISTS sp_confirm_root_cause;
DROP PROCEDURE IF EXISTS sp_define_action_plan;
DROP PROCEDURE IF EXISTS sp_submit_for_approval;
DROP PROCEDURE IF EXISTS sp_approve_capa;
DROP PROCEDURE IF EXISTS sp_reject_capa;
DROP PROCEDURE IF EXISTS sp_start_implementation;
DROP PROCEDURE IF EXISTS sp_complete_implementation;
-- NOTE: sp_submit_for_verification belongs to deviation module (031) -- do NOT drop here
DROP PROCEDURE IF EXISTS sp_complete_verification;
DROP PROCEDURE IF EXISTS sp_effectiveness_review;
DROP PROCEDURE IF EXISTS sp_reopen_capa;
DROP PROCEDURE IF EXISTS sp_close_capa;
DROP PROCEDURE IF EXISTS sp_cancel_capa;
DROP PROCEDURE IF EXISTS sp_get_capa_timeline;
DROP PROCEDURE IF EXISTS sp_get_capa_tasks;
DROP PROCEDURE IF EXISTS sp_create_capa_task;
DROP PROCEDURE IF EXISTS sp_update_capa_task;
DROP PROCEDURE IF EXISTS sp_delete_capa_task;
DROP PROCEDURE IF EXISTS sp_add_capa_related_record;
DROP PROCEDURE IF EXISTS sp_remove_capa_related_record;
DROP PROCEDURE IF EXISTS sp_get_capa_dashboard_kpis;

-- ============================================================
-- CAPA Type Management (used by master-data CRUD)
-- ============================================================
CREATE PROCEDURE sp_manage_capa_type(
  IN  p_action          VARCHAR(20),
  IN  p_admin_id        INT,
  IN  p_type_id         INT,
  IN  p_type_name       VARCHAR(50),
  IN  p_type_code       VARCHAR(20),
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
    INSERT INTO capa_type_master (Type_Name, Type_Code, Description)
    VALUES (p_type_name, p_type_code, p_description);
    SET p_success = 1;
  ELSEIF p_action = 'UPDATE' THEN
    UPDATE capa_type_master
    SET Type_Name = COALESCE(p_type_name, Type_Name),
        Description = COALESCE(p_description, Description)
    WHERE Type_ID = p_type_id;
    SET p_success = 1;
  ELSEIF p_action = 'DEACTIVATE' THEN
    UPDATE capa_type_master
    SET Is_Active = 0
    WHERE Type_ID = p_type_id;
    SET p_success = 1;
  ELSE
    SET p_success = 0; SET p_error_code = 'INVALID_ACTION'; SET p_error_message = CONCAT('Invalid action: ', p_action);
  END IF;
END;

-- ============================================================
-- CAPA Number Generation
-- ============================================================
CREATE PROCEDURE sp_generate_capa_number(
  OUT p_capa_number   VARCHAR(15),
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

  INSERT INTO capa_sequence (Year) VALUES (v_year);
  SET v_seq = LAST_INSERT_ID();

  SET p_capa_number = CONCAT('CAPA-', v_year, '-', LPAD(v_seq, 4, '0'));
  SET p_success = 1;
END;

-- ============================================================
-- CRUD Operations
-- ============================================================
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
  OUT p_capa_id             INT,
  OUT p_capa_number         VARCHAR(15),
  OUT p_success             TINYINT,
  OUT p_error_code          VARCHAR(100),
  OUT p_error_message       VARCHAR(500)
)
BEGIN
  DECLARE v_capa_number VARCHAR(15);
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

    SET p_capa_id = LAST_INSERT_ID();
    SET p_capa_number = v_capa_number;

    INSERT INTO capa_timeline
      (Capa_ID, From_Status, To_Status, Action, Performed_By)
    VALUES (p_capa_id, NULL, 'DRAFT', 'CREATED', p_created_by);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_get_capa(
  IN  p_capa_id        INT,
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

  SELECT c.*,
    u1.Full_Name AS Owner_Name,
    u2.Full_Name AS Created_By_Name,
    u3.Full_Name AS Updated_By_Name
  FROM capa c
  LEFT JOIN user_master u1 ON u1.User_ID = c.Owner
  LEFT JOIN user_master u2 ON u2.User_ID = c.Created_By
  LEFT JOIN user_master u3 ON u3.User_ID = c.Updated_By
  WHERE c.Capa_ID = p_capa_id;

  IF ROW_COUNT() = 0 THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'CAPA not found';
  ELSE
    SELECT t.*, u.Full_Name AS Assigned_To_Name, uv.Full_Name AS Verified_By_Name
    FROM capa_task t
    LEFT JOIN user_master u ON u.User_ID = t.Assigned_To
    LEFT JOIN user_master uv ON uv.User_ID = t.Verified_By
    WHERE t.Capa_ID = p_capa_id
    ORDER BY t.Task_Number ASC;

    SELECT rr.* FROM capa_related_record rr
    WHERE rr.Capa_ID = p_capa_id;

    SELECT tl.*, u.Full_Name AS Performed_By_Name
    FROM capa_timeline tl
    LEFT JOIN user_master u ON u.User_ID = tl.Performed_By
    WHERE tl.Capa_ID = p_capa_id
    ORDER BY tl.Performed_At ASC;

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_list_capas(
  IN  p_status          VARCHAR(30),
  IN  p_capa_type       VARCHAR(50),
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
    c.Capa_ID, c.Capa_Number, c.Title, c.Capa_Type,
    c.Severity, c.Priority, c.Risk_Level, c.Status, c.Source_Module,
    c.Source_Record_ID, c.Department, c.Owner, c.Target_Completion_Date,
    c.Created_By, c.Created_At, c.Updated_At,
    u.Full_Name AS Created_By_Name,
    ow.Full_Name AS Owner_Name
  FROM capa c
  LEFT JOIN user_master u ON u.User_ID = c.Created_By
  LEFT JOIN user_master ow ON ow.User_ID = c.Owner
  WHERE (p_status IS NULL OR c.Status = p_status)
    AND (p_capa_type IS NULL OR c.Capa_Type = p_capa_type)
    AND (p_severity IS NULL OR c.Severity = p_severity)
    AND (p_priority IS NULL OR c.Priority = p_priority)
    AND (p_source_module IS NULL OR c.Source_Module = p_source_module)
    AND (p_search IS NULL OR c.Title LIKE CONCAT('%', p_search, '%')
         OR c.Capa_Number LIKE CONCAT('%', p_search, '%'))
    AND (p_from_date IS NULL OR c.Created_At >= p_from_date)
    AND (p_to_date IS NULL OR c.Created_At <= p_to_date)
  ORDER BY c.Created_At DESC
  LIMIT p_page_size OFFSET v_offset;

  SELECT FOUND_ROWS() AS total;
  SET p_success = 1;
END;

CREATE PROCEDURE sp_update_capa(
  IN  p_capa_id         INT,
  IN  p_title           VARCHAR(300),
  IN  p_description     TEXT,
  IN  p_capa_type       VARCHAR(50),
  IN  p_severity        VARCHAR(20),
  IN  p_priority        VARCHAR(20),
  IN  p_source_module   VARCHAR(50),
  IN  p_source_record_id INT,
  IN  p_department      VARCHAR(100),
  IN  p_owner           INT,
  IN  p_target_completion DATE,
  IN  p_updated_by      INT,
  OUT p_success         TINYINT,
  OUT p_error_code      VARCHAR(100),
  OUT p_error_message   VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM capa WHERE Capa_ID = p_capa_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'CAPA not found';
  ELSEIF v_status != 'DRAFT' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot update CAPA in status: ', v_status);
  ELSE
    UPDATE capa
    SET Title = COALESCE(p_title, Title),
        Description = COALESCE(p_description, Description),
        Capa_Type = COALESCE(p_capa_type, Capa_Type),
        Severity = COALESCE(p_severity, Severity),
        Priority = COALESCE(p_priority, Priority),
        Source_Module = COALESCE(p_source_module, Source_Module),
        Source_Record_ID = COALESCE(p_source_record_id, Source_Record_ID),
        Department = COALESCE(p_department, Department),
        Owner = COALESCE(p_owner, Owner),
        Target_Completion_Date = COALESCE(p_target_completion, Target_Completion_Date),
        Updated_By = p_updated_by,
        Updated_At = NOW()
    WHERE Capa_ID = p_capa_id;
    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_delete_capa(
  IN  p_capa_id        INT,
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

  SELECT Status INTO v_status FROM capa WHERE Capa_ID = p_capa_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'CAPA not found';
  ELSEIF v_status != 'DRAFT' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot delete CAPA in status: ', v_status);
  ELSE
    DELETE FROM capa WHERE Capa_ID = p_capa_id;
    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- Lifecycle Transitions
-- ============================================================
CREATE PROCEDURE sp_assign_capa(
  IN  p_capa_id        INT,
  IN  p_owner          INT,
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

  SELECT Status INTO v_status FROM capa WHERE Capa_ID = p_capa_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'CAPA not found';
  ELSEIF v_status != 'DRAFT' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot assign CAPA in status: ', v_status);
  ELSE
    UPDATE capa
    SET Status = 'ASSIGNED',
        Owner = p_owner,
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Capa_ID = p_capa_id;

    INSERT INTO capa_timeline
      (Capa_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_capa_id, 'DRAFT', 'ASSIGNED', 'ASSIGNED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_confirm_root_cause(
  IN  p_capa_id              INT,
  IN  p_user_id              INT,
  IN  p_root_cause_summary   TEXT,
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

  SELECT Status INTO v_status FROM capa WHERE Capa_ID = p_capa_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'CAPA not found';
  ELSEIF v_status != 'ASSIGNED' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot confirm root cause in status: ', v_status);
  ELSE
    UPDATE capa
    SET Status = 'ROOT_CAUSE_CONFIRMED',
        Root_Cause_Summary = p_root_cause_summary,
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Capa_ID = p_capa_id;

    INSERT INTO capa_timeline
      (Capa_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_capa_id, 'ASSIGNED', 'ROOT_CAUSE_CONFIRMED', 'ROOT_CAUSE_CONFIRMED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_define_action_plan(
  IN  p_capa_id              INT,
  IN  p_user_id              INT,
  IN  p_corrective_action    TEXT,
  IN  p_preventive_action    TEXT,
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

  SELECT Status INTO v_status FROM capa WHERE Capa_ID = p_capa_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'CAPA not found';
  ELSEIF v_status != 'ROOT_CAUSE_CONFIRMED' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot define action plan in status: ', v_status);
  ELSE
    UPDATE capa
    SET Status = 'ACTION_PLAN',
        Corrective_Action_Plan = p_corrective_action,
        Preventive_Action_Plan = COALESCE(p_preventive_action, Preventive_Action_Plan),
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Capa_ID = p_capa_id;

    INSERT INTO capa_timeline
      (Capa_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_capa_id, 'ROOT_CAUSE_CONFIRMED', 'ACTION_PLAN', 'ACTION_PLAN_DEFINED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_submit_for_approval(
  IN  p_capa_id              INT,
  IN  p_user_id              INT,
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

  SELECT Status INTO v_status FROM capa WHERE Capa_ID = p_capa_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'CAPA not found';
  ELSEIF v_status != 'ACTION_PLAN' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot submit for approval in status: ', v_status);
  ELSE
    UPDATE capa
    SET Status = 'PENDING_APPROVAL',
        Electronic_Signature = p_electronic_signature,
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Capa_ID = p_capa_id;

    INSERT INTO capa_timeline
      (Capa_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_capa_id, 'ACTION_PLAN', 'PENDING_APPROVAL', 'SUBMITTED_FOR_APPROVAL', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_approve_capa(
  IN  p_capa_id              INT,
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

  SELECT Status INTO v_status FROM capa WHERE Capa_ID = p_capa_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'CAPA not found';
  ELSEIF v_status != 'PENDING_APPROVAL' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot approve CAPA in status: ', v_status);
  ELSE
    UPDATE capa
    SET Status = 'APPROVED',
        Approval_Request_ID = p_approval_request_id,
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Capa_ID = p_capa_id;

    INSERT INTO capa_timeline
      (Capa_ID, From_Status, To_Status, Action, Performed_By, IP_Address, User_Agent)
    VALUES (p_capa_id, 'PENDING_APPROVAL', 'APPROVED', 'APPROVED', p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_reject_capa(
  IN  p_capa_id        INT,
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

  SELECT Status INTO v_status FROM capa WHERE Capa_ID = p_capa_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'CAPA not found';
  ELSEIF v_status != 'PENDING_APPROVAL' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot reject CAPA in status: ', v_status);
  ELSE
    UPDATE capa
    SET Status = 'ACTION_PLAN',
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Capa_ID = p_capa_id;

    INSERT INTO capa_timeline
      (Capa_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_capa_id, 'PENDING_APPROVAL', 'ACTION_PLAN', 'REJECTED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_start_implementation(
  IN  p_capa_id        INT,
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

  SELECT Status INTO v_status FROM capa WHERE Capa_ID = p_capa_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'CAPA not found';
  ELSEIF v_status != 'APPROVED' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot start implementation in status: ', v_status);
  ELSE
    UPDATE capa
    SET Status = 'IMPLEMENTATION',
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Capa_ID = p_capa_id;

    INSERT INTO capa_timeline
      (Capa_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_capa_id, 'APPROVED', 'IMPLEMENTATION', 'IMPLEMENTATION_STARTED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_complete_implementation(
  IN  p_capa_id        INT,
  IN  p_user_id        INT,
  IN  p_actual_completion DATE,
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

  SELECT Status INTO v_status FROM capa WHERE Capa_ID = p_capa_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'CAPA not found';
  ELSEIF v_status != 'IMPLEMENTATION' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot complete implementation in status: ', v_status);
  ELSE
    UPDATE capa
    SET Status = 'VERIFICATION',
        Actual_Completion_Date = COALESCE(p_actual_completion, CURDATE()),
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Capa_ID = p_capa_id;

    INSERT INTO capa_timeline
      (Capa_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_capa_id, 'IMPLEMENTATION', 'VERIFICATION', 'IMPLEMENTATION_COMPLETED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_complete_verification(
  IN  p_capa_id        INT,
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

  SELECT Status INTO v_status FROM capa WHERE Capa_ID = p_capa_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'CAPA not found';
  ELSEIF v_status != 'VERIFICATION' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot complete verification in status: ', v_status);
  ELSE
    UPDATE capa
    SET Status = 'EFFECTIVENESS_REVIEW',
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Capa_ID = p_capa_id;

    INSERT INTO capa_timeline
      (Capa_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_capa_id, 'VERIFICATION', 'EFFECTIVENESS_REVIEW', 'VERIFICATION_COMPLETED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_effectiveness_review(
  IN  p_capa_id               INT,
  IN  p_user_id               INT,
  IN  p_effectiveness_check   TEXT,
  IN  p_effectiveness_outcome VARCHAR(30),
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

  SELECT Status INTO v_status FROM capa WHERE Capa_ID = p_capa_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'CAPA not found';
  ELSEIF v_status != 'EFFECTIVENESS_REVIEW' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot perform effectiveness review in status: ', v_status);
  ELSE
    UPDATE capa
    SET Effectiveness_Check = p_effectiveness_check,
        Effectiveness_Outcome = p_effectiveness_outcome,
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Capa_ID = p_capa_id;

    INSERT INTO capa_timeline
      (Capa_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_capa_id, 'EFFECTIVENESS_REVIEW', 
      CASE WHEN p_effectiveness_outcome IN ('EFFECTIVE','PARTIALLY_EFFECTIVE') THEN 'EFFECTIVENESS_REVIEW'
           ELSE 'EFFECTIVENESS_REVIEW' END,
      CONCAT('EFFECTIVENESS_REVIEW_', p_effectiveness_outcome), p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_reopen_capa(
  IN  p_capa_id               INT,
  IN  p_user_id               INT,
  IN  p_new_capa_id           INT,
  IN  p_reason                VARCHAR(500),
  IN  p_ip_address            VARCHAR(45),
  IN  p_user_agent            VARCHAR(500),
  OUT p_success               TINYINT,
  OUT p_error_code            VARCHAR(100),
  OUT p_error_message         VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE v_outcome VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status, Effectiveness_Outcome INTO v_status, v_outcome
  FROM capa WHERE Capa_ID = p_capa_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'CAPA not found';
  ELSEIF v_status != 'EFFECTIVENESS_REVIEW' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot reopen CAPA in status: ', v_status);
  ELSEIF v_outcome != 'REOPEN' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATE'; SET p_error_message = 'Effectiveness outcome must be REOPEN to reopen';
  ELSEIF p_new_capa_id IS NULL THEN
    SET p_success = 0; SET p_error_code = 'VALIDATION_ERROR'; SET p_error_message = 'New CAPA ID is required for reopening';
  ELSE
    UPDATE capa
    SET Status = 'CLOSED',
        Closure_Report = CONCAT('Reopened as CAPA #', p_new_capa_id),
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Capa_ID = p_capa_id;

    UPDATE capa
    SET Reopened_From_CAPA_ID = p_capa_id
    WHERE Capa_ID = p_new_capa_id;

    INSERT INTO capa_timeline
      (Capa_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_capa_id, 'EFFECTIVENESS_REVIEW', 'CLOSED', 'REOPENED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_close_capa(
  IN  p_capa_id               INT,
  IN  p_user_id               INT,
  IN  p_closure_report        TEXT,
  IN  p_electronic_signature  JSON,
  IN  p_reason                VARCHAR(500),
  IN  p_ip_address            VARCHAR(45),
  IN  p_user_agent            VARCHAR(500),
  OUT p_success               TINYINT,
  OUT p_error_code            VARCHAR(100),
  OUT p_error_message         VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE v_outcome VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status, Effectiveness_Outcome INTO v_status, v_outcome
  FROM capa WHERE Capa_ID = p_capa_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'CAPA not found';
  ELSEIF v_status != 'EFFECTIVENESS_REVIEW' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot close CAPA in status: ', v_status);
  ELSEIF v_outcome IS NULL OR v_outcome NOT IN ('EFFECTIVE', 'PARTIALLY_EFFECTIVE', 'NOT_EFFECTIVE') THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATE'; SET p_error_message = 'Effectiveness outcome must be set before closing';
  ELSE
    UPDATE capa
    SET Status = 'CLOSED',
        Closure_Report = p_closure_report,
        Electronic_Signature = p_electronic_signature,
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Capa_ID = p_capa_id;

    INSERT INTO capa_timeline
      (Capa_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_capa_id, 'EFFECTIVENESS_REVIEW', 'CLOSED', 'CLOSED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_cancel_capa(
  IN  p_capa_id        INT,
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

  SELECT Status INTO v_status FROM capa WHERE Capa_ID = p_capa_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'CAPA not found';
  ELSEIF v_status IN ('CLOSED', 'CANCELLED') THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot cancel CAPA in status: ', v_status);
  ELSE
    UPDATE capa
    SET Status = 'CANCELLED',
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Capa_ID = p_capa_id;

    INSERT INTO capa_timeline
      (Capa_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_capa_id, v_status, 'CANCELLED', 'CANCELLED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- Tasks
-- ============================================================
CREATE PROCEDURE sp_get_capa_tasks(
  IN  p_capa_id        INT,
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

  SELECT t.*, u.Full_Name AS Assigned_To_Name, uv.Full_Name AS Verified_By_Name
  FROM capa_task t
  LEFT JOIN user_master u ON u.User_ID = t.Assigned_To
  LEFT JOIN user_master uv ON uv.User_ID = t.Verified_By
  WHERE t.Capa_ID = p_capa_id
  ORDER BY t.Task_Number ASC;

  SET p_success = 1;
END;

CREATE PROCEDURE sp_create_capa_task(
  IN  p_capa_id        INT,
  IN  p_description    TEXT,
  IN  p_assigned_to    INT,
  IN  p_due_date       DATE,
  IN  p_user_id        INT,
  OUT p_task_id        INT,
  OUT p_task_number    VARCHAR(10),
  OUT p_success        TINYINT,
  OUT p_error_code     VARCHAR(100),
  OUT p_error_message  VARCHAR(500)
)
BEGIN
  DECLARE v_count INT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT COUNT(*) INTO v_count FROM capa_task WHERE Capa_ID = p_capa_id;

  SET p_task_number = CONCAT('T', LPAD(v_count + 1, 2, '0'));

  INSERT INTO capa_task (Capa_ID, Task_Number, Description, Assigned_To, Due_Date, Status)
  VALUES (p_capa_id, p_task_number, p_description, p_assigned_to, p_due_date, 'PENDING');

  SET p_task_id = LAST_INSERT_ID();
  SET p_success = 1;
END;

CREATE PROCEDURE sp_update_capa_task(
  IN  p_task_id            INT,
  IN  p_description        TEXT,
  IN  p_assigned_to        INT,
  IN  p_due_date           DATE,
  IN  p_completion_date    DATE,
  IN  p_status             VARCHAR(20),
  IN  p_evidence           TEXT,
  IN  p_verification_notes TEXT,
  IN  p_verified_by        INT,
  IN  p_user_id            INT,
  OUT p_success            TINYINT,
  OUT p_error_code         VARCHAR(100),
  OUT p_error_message      VARCHAR(500)
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  UPDATE capa_task
  SET Description = COALESCE(p_description, Description),
      Assigned_To = COALESCE(p_assigned_to, Assigned_To),
      Due_Date = COALESCE(p_due_date, Due_Date),
      Completion_Date = COALESCE(p_completion_date, Completion_Date),
      Status = COALESCE(p_status, Status),
      Evidence = COALESCE(p_evidence, Evidence),
      Verification_Notes = COALESCE(p_verification_notes, Verification_Notes),
      Verified_By = COALESCE(p_verified_by, Verified_By),
      Verified_At = CASE WHEN p_verified_by IS NOT NULL THEN NOW() ELSE Verified_At END
  WHERE Task_ID = p_task_id;

  SET p_success = 1;
END;

CREATE PROCEDURE sp_delete_capa_task(
  IN  p_task_id        INT,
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

  DELETE FROM capa_task WHERE Task_ID = p_task_id;
  SET p_success = 1;
END;

-- ============================================================
-- Timeline & Related Records
-- ============================================================
CREATE PROCEDURE sp_get_capa_timeline(
  IN  p_capa_id        INT,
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

  SELECT tl.*, u.Full_Name AS Performed_By_Name
  FROM capa_timeline tl
  LEFT JOIN user_master u ON u.User_ID = tl.Performed_By
  WHERE tl.Capa_ID = p_capa_id
  ORDER BY tl.Performed_At ASC;

  SET p_success = 1;
END;

CREATE PROCEDURE sp_add_capa_related_record(
  IN  p_capa_id           INT,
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

  INSERT INTO capa_related_record
    (Capa_ID, Related_Module_Type, Related_Entity_ID, Relationship_Type, Notes)
  VALUES
    (p_capa_id, p_related_module, p_related_entity_id, p_relationship_type, p_notes);

  SET p_related_record_id = LAST_INSERT_ID();
  SET p_success = 1;
END;

CREATE PROCEDURE sp_remove_capa_related_record(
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

  DELETE FROM capa_related_record WHERE Related_Record_ID = p_related_record_id;
  SET p_success = 1;
END;

-- ============================================================
-- Dashboard KPIs
-- ============================================================
CREATE PROCEDURE sp_get_capa_dashboard_kpis(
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
    COUNT(*) AS Total_CAPAs,
    SUM(CASE WHEN Status = 'DRAFT' THEN 1 ELSE 0 END) AS Draft,
    SUM(CASE WHEN Status = 'ASSIGNED' THEN 1 ELSE 0 END) AS Assigned,
    SUM(CASE WHEN Status = 'ROOT_CAUSE_CONFIRMED' THEN 1 ELSE 0 END) AS Root_Cause_Confirmed,
    SUM(CASE WHEN Status = 'ACTION_PLAN' THEN 1 ELSE 0 END) AS Action_Plan,
    SUM(CASE WHEN Status = 'PENDING_APPROVAL' THEN 1 ELSE 0 END) AS Pending_Approval,
    SUM(CASE WHEN Status = 'APPROVED' THEN 1 ELSE 0 END) AS Approved,
    SUM(CASE WHEN Status = 'IMPLEMENTATION' THEN 1 ELSE 0 END) AS Implementation,
    SUM(CASE WHEN Status = 'VERIFICATION' THEN 1 ELSE 0 END) AS Verification,
    SUM(CASE WHEN Status = 'EFFECTIVENESS_REVIEW' THEN 1 ELSE 0 END) AS Effectiveness_Review,
    SUM(CASE WHEN Status = 'CLOSED' THEN 1 ELSE 0 END) AS Closed,
    SUM(CASE WHEN Status = 'CANCELLED' THEN 1 ELSE 0 END) AS Cancelled,
    SUM(CASE WHEN Status NOT IN ('CLOSED', 'CANCELLED', 'DRAFT') THEN 1 ELSE 0 END) AS Active
  FROM capa;

  SET p_success = 1;
END;
