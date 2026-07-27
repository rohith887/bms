-- PBLMS Migration 035: Risk Management Stored Procedures (ICH Q9)
-- ================================================================

DROP PROCEDURE IF EXISTS sp_get_risk_level_from_rpn;
DROP PROCEDURE IF EXISTS sp_manage_risk_threshold;
DROP PROCEDURE IF EXISTS sp_manage_risk_type;
DROP PROCEDURE IF EXISTS sp_generate_risk_number;
DROP PROCEDURE IF EXISTS sp_create_risk;
DROP PROCEDURE IF EXISTS sp_get_risk;
DROP PROCEDURE IF EXISTS sp_list_risks;
DROP PROCEDURE IF EXISTS sp_update_risk;
DROP PROCEDURE IF EXISTS sp_submit_assessment;
DROP PROCEDURE IF EXISTS sp_plan_mitigation;
DROP PROCEDURE IF EXISTS sp_implement_mitigation;
DROP PROCEDURE IF EXISTS sp_review_residual_risk;
DROP PROCEDURE IF EXISTS sp_accept_risk;
DROP PROCEDURE IF EXISTS sp_reject_risk;
DROP PROCEDURE IF EXISTS sp_start_monitoring;
DROP PROCEDURE IF EXISTS sp_perform_risk_review;
DROP PROCEDURE IF EXISTS sp_close_risk;
DROP PROCEDURE IF EXISTS sp_cancel_risk;
DROP PROCEDURE IF EXISTS sp_reopen_risk;
DROP PROCEDURE IF EXISTS sp_create_risk_task;
DROP PROCEDURE IF EXISTS sp_update_risk_task;
DROP PROCEDURE IF EXISTS sp_complete_risk_task;
DROP PROCEDURE IF EXISTS sp_skip_risk_task;
DROP PROCEDURE IF EXISTS sp_add_risk_related_record;
DROP PROCEDURE IF EXISTS sp_remove_risk_related_record;
DROP PROCEDURE IF EXISTS sp_get_risk_dashboard_kpis;
DROP PROCEDURE IF EXISTS sp_get_risk_heat_map;
DROP PROCEDURE IF EXISTS sp_get_risk_trend_report;
DROP PROCEDURE IF EXISTS sp_get_risk_upcoming_reviews;
DROP PROCEDURE IF EXISTS sp_get_risk_review_history;

-- ============================================================
-- Helper: Get risk level from configurable thresholds
-- ============================================================
CREATE PROCEDURE sp_get_risk_level_from_rpn(
  IN  p_rpn            INT,
  OUT p_risk_level     VARCHAR(20),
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

  SELECT Risk_Level INTO p_risk_level
  FROM risk_threshold_config
  WHERE p_rpn BETWEEN Min_RPN AND Max_RPN AND Is_Active = 1
  LIMIT 1;

  IF p_risk_level IS NULL THEN
    SET p_risk_level = 'LOW';
  END IF;

  SET p_success = 1;
END;

-- ============================================================
-- Threshold Config Management (master-data CRUD)
-- ============================================================
CREATE PROCEDURE sp_manage_risk_threshold(
  IN  p_action          VARCHAR(20),
  IN  p_admin_id        INT,
  IN  p_config_id       INT,
  IN  p_risk_level      VARCHAR(20),
  IN  p_min_rpn         INT,
  IN  p_max_rpn         INT,
  IN  p_color           VARCHAR(20),
  IN  p_requires_mit    TINYINT,
  IN  p_requires_appr   TINYINT,
  IN  p_default_review  INT,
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
    INSERT INTO risk_threshold_config (Risk_Level, Min_RPN, Max_RPN, Color, Requires_Mitigation, Requires_Approval, Default_Review_Days, Description)
    VALUES (p_risk_level, p_min_rpn, p_max_rpn, p_color, COALESCE(p_requires_mit, 0), COALESCE(p_requires_appr, 0), p_default_review, p_description);
    SET p_success = 1;
  ELSEIF p_action = 'UPDATE' THEN
    UPDATE risk_threshold_config
    SET Risk_Level = COALESCE(p_risk_level, Risk_Level),
        Min_RPN = COALESCE(p_min_rpn, Min_RPN),
        Max_RPN = COALESCE(p_max_rpn, Max_RPN),
        Color = COALESCE(p_color, Color),
        Requires_Mitigation = COALESCE(p_requires_mit, Requires_Mitigation),
        Requires_Approval = COALESCE(p_requires_appr, Requires_Approval),
        Default_Review_Days = COALESCE(p_default_review, Default_Review_Days),
        Description = COALESCE(p_description, Description)
    WHERE Config_ID = p_config_id;
    SET p_success = 1;
  ELSEIF p_action = 'DEACTIVATE' THEN
    UPDATE risk_threshold_config SET Is_Active = 0 WHERE Config_ID = p_config_id;
    SET p_success = 1;
  ELSE
    SET p_success = 0; SET p_error_code = 'INVALID_ACTION'; SET p_error_message = CONCAT('Invalid action: ', p_action);
  END IF;
END;

-- ============================================================
-- Risk Type Management (master-data CRUD)
-- ============================================================
CREATE PROCEDURE sp_manage_risk_type(
  IN  p_action          VARCHAR(20),
  IN  p_admin_id        INT,
  IN  p_type_id         INT,
  IN  p_type_name       VARCHAR(100),
  IN  p_type_code       VARCHAR(30),
  IN  p_description     VARCHAR(500),
  IN  p_display_order   INT,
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
    INSERT INTO risk_type_master (Risk_Type_Name, Risk_Type_Code, Description, Display_Order)
    VALUES (p_type_name, p_type_code, p_description, COALESCE(p_display_order, 0));
    SET p_success = 1;
  ELSEIF p_action = 'UPDATE' THEN
    UPDATE risk_type_master
    SET Risk_Type_Name = COALESCE(p_type_name, Risk_Type_Name),
        Risk_Type_Code = COALESCE(p_type_code, Risk_Type_Code),
        Description = COALESCE(p_description, Description),
        Display_Order = COALESCE(p_display_order, Display_Order)
    WHERE Risk_Type_ID = p_type_id;
    SET p_success = 1;
  ELSEIF p_action = 'DEACTIVATE' THEN
    UPDATE risk_type_master SET Is_Active = 0 WHERE Risk_Type_ID = p_type_id;
    SET p_success = 1;
  ELSE
    SET p_success = 0; SET p_error_code = 'INVALID_ACTION'; SET p_error_message = CONCAT('Invalid action: ', p_action);
  END IF;
END;

-- ============================================================
-- Risk Number Generation
-- ============================================================
CREATE PROCEDURE sp_generate_risk_number(
  OUT p_risk_number    VARCHAR(50),
  OUT p_success        TINYINT,
  OUT p_error_code     VARCHAR(100),
  OUT p_error_message  VARCHAR(500)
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

  INSERT INTO risk_sequence (Year) VALUES (v_year);
  SET v_seq = LAST_INSERT_ID();

  SET p_risk_number = CONCAT('RISK-', v_year, '-', LPAD(v_seq, 4, '0'));
  SET p_success = 1;
END;

-- ============================================================
-- CRUD Operations
-- ============================================================
CREATE PROCEDURE sp_create_risk(
  IN  p_title               VARCHAR(300),
  IN  p_risk_type_id        INT,
  IN  p_description         TEXT,
  IN  p_business_process    VARCHAR(100),
  IN  p_source_module       VARCHAR(50),
  IN  p_source_module_id    INT,
  IN  p_hazard_desc         TEXT,
  IN  p_hazard_location     VARCHAR(255),
  IN  p_potential_consequence TEXT,
  IN  p_initial_severity    TINYINT,
  IN  p_initial_occurrence  TINYINT,
  IN  p_initial_detect      TINYINT,
  IN  p_current_controls    TEXT,
  IN  p_risk_owner          INT,
  IN  p_assigned_reviewer   INT,
  IN  p_department          VARCHAR(100),
  IN  p_created_by          INT,
  OUT p_risk_id             INT,
  OUT p_risk_number         VARCHAR(50),
  OUT p_success             TINYINT,
  OUT p_error_code          VARCHAR(100),
  OUT p_error_message       VARCHAR(500)
)
BEGIN
  DECLARE v_risk_number VARCHAR(50);
  DECLARE v_rpn INT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  CALL sp_generate_risk_number(v_risk_number, @s, @ec, @em);
  IF @s = 0 THEN
    SET p_success = 0; SET p_error_code = @ec; SET p_error_message = @em;
  ELSE
    SET v_rpn = p_initial_severity * p_initial_occurrence * p_initial_detect;

    INSERT INTO risk_assessment
      (Risk_Number, Title, Risk_Type_ID, Description, Business_Process,
       Source_Module, Source_Module_ID,
       Hazard_Description, Hazard_Location, Potential_Consequence,
       Initial_Severity, Initial_Occurrence, Initial_Detectability, Initial_RPN,
       Current_Controls,
       Risk_Owner, Assigned_Reviewer, Department, Status, Created_By)
    VALUES
      (v_risk_number, p_title, p_risk_type_id, p_description, p_business_process,
       COALESCE(p_source_module, 'MANUAL'), p_source_module_id,
       p_hazard_desc, p_hazard_location, p_potential_consequence,
       p_initial_severity, p_initial_occurrence, p_initial_detect, v_rpn,
       p_current_controls,
       p_risk_owner, p_assigned_reviewer, p_department, 'DRAFT', p_created_by);

    SET p_risk_id = LAST_INSERT_ID();
    SET p_risk_number = v_risk_number;

    INSERT INTO risk_timeline
      (Risk_ID, From_Status, To_Status, Action, Performed_By)
    VALUES (p_risk_id, NULL, 'DRAFT', 'CREATED', p_created_by);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_get_risk(
  IN  p_risk_id        INT,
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

  SELECT r.*,
    rt.Risk_Type_Name, rt.Risk_Type_Code,
    u1.Full_Name AS Risk_Owner_Name,
    u2.Full_Name AS Created_By_Name,
    u3.Full_Name AS Updated_By_Name,
    u4.Full_Name AS Assigned_Reviewer_Name,
    u5.Full_Name AS Last_Review_By_Name
  FROM risk_assessment r
  LEFT JOIN risk_type_master rt ON rt.Risk_Type_ID = r.Risk_Type_ID
  LEFT JOIN user_master u1 ON u1.User_ID = r.Risk_Owner
  LEFT JOIN user_master u2 ON u2.User_ID = r.Created_By
  LEFT JOIN user_master u3 ON u3.User_ID = r.Updated_By
  LEFT JOIN user_master u4 ON u4.User_ID = r.Assigned_Reviewer
  LEFT JOIN user_master u5 ON u5.User_ID = r.Last_Review_By
  WHERE r.Risk_ID = p_risk_id;

  IF ROW_COUNT() = 0 THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Risk assessment not found';
  ELSE
    SELECT t.*, u.Full_Name AS Assigned_To_Name, uc.Full_Name AS Completed_By_Name
    FROM risk_mitigation_task t
    LEFT JOIN user_master u ON u.User_ID = t.Assigned_To
    LEFT JOIN user_master uc ON uc.User_ID = t.Completed_By
    WHERE t.Risk_ID = p_risk_id
    ORDER BY t.Created_At ASC;

    SELECT rr.* FROM risk_related_record rr
    WHERE rr.Risk_ID = p_risk_id;

    SELECT tl.*, u.Full_Name AS Performed_By_Name
    FROM risk_timeline tl
    LEFT JOIN user_master u ON u.User_ID = tl.Performed_By
    WHERE tl.Risk_ID = p_risk_id
    ORDER BY tl.Performed_At ASC;

    SELECT rh.*, u.Full_Name AS Reviewed_By_Name
    FROM risk_review_history rh
    LEFT JOIN user_master u ON u.User_ID = rh.Reviewed_By
    WHERE rh.Risk_ID = p_risk_id
    ORDER BY rh.Review_Date DESC;

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_list_risks(
  IN  p_status          VARCHAR(30),
  IN  p_risk_type_id    INT,
  IN  p_risk_level      VARCHAR(20),
  IN  p_source_module   VARCHAR(50),
  IN  p_business_process VARCHAR(100),
  IN  p_risk_owner      INT,
  IN  p_search          VARCHAR(200),
  IN  p_from_date       DATE,
  IN  p_to_date         DATE,
  IN  p_overdue_review  TINYINT,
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
    r.Risk_ID, r.Risk_Number, r.Title, r.Initial_RPN, r.Residual_RPN, r.Residual_Risk_Level,
    r.Business_Process, r.Source_Module, r.Status, r.Department,
    r.Review_Frequency_Days, r.Next_Review_Date, r.Last_Review_Date,
    r.Created_By, r.Created_At, r.Updated_At,
    rt.Risk_Type_Name, rt.Risk_Type_Code,
    u.Full_Name AS Created_By_Name,
    ow.Full_Name AS Risk_Owner_Name,
    tc.Color AS Risk_Level_Color,
    tc.Requires_Mitigation, tc.Requires_Approval
  FROM risk_assessment r
  LEFT JOIN risk_type_master rt ON rt.Risk_Type_ID = r.Risk_Type_ID
  LEFT JOIN user_master u ON u.User_ID = r.Created_By
  LEFT JOIN user_master ow ON ow.User_ID = r.Risk_Owner
  LEFT JOIN risk_threshold_config tc ON tc.Risk_Level = COALESCE(r.Residual_Risk_Level, 
    CASE WHEN r.Initial_RPN >= (SELECT Min_RPN FROM risk_threshold_config WHERE Risk_Level = 'HIGH' AND Is_Active = 1 LIMIT 1) THEN 'HIGH'
         WHEN r.Initial_RPN >= (SELECT Min_RPN FROM risk_threshold_config WHERE Risk_Level = 'MEDIUM' AND Is_Active = 1 LIMIT 1) THEN 'MEDIUM'
         ELSE 'LOW' END) AND tc.Is_Active = 1
  WHERE (p_status IS NULL OR r.Status = p_status)
    AND (p_risk_type_id IS NULL OR r.Risk_Type_ID = p_risk_type_id)
    AND (p_risk_level IS NULL OR COALESCE(r.Residual_Risk_Level,
         CASE WHEN r.Initial_RPN >= (SELECT Min_RPN FROM risk_threshold_config WHERE Risk_Level = 'HIGH' AND Is_Active = 1 LIMIT 1) THEN 'HIGH'
              WHEN r.Initial_RPN >= (SELECT Min_RPN FROM risk_threshold_config WHERE Risk_Level = 'MEDIUM' AND Is_Active = 1 LIMIT 1) THEN 'MEDIUM'
              ELSE 'LOW' END) = p_risk_level)
    AND (p_source_module IS NULL OR r.Source_Module = p_source_module)
    AND (p_business_process IS NULL OR r.Business_Process = p_business_process)
    AND (p_risk_owner IS NULL OR r.Risk_Owner = p_risk_owner)
    AND (p_search IS NULL OR r.Title LIKE CONCAT('%', p_search, '%')
         OR r.Risk_Number LIKE CONCAT('%', p_search, '%'))
    AND (p_from_date IS NULL OR r.Created_At >= p_from_date)
    AND (p_to_date IS NULL OR r.Created_At <= p_to_date)
    AND (p_overdue_review IS NULL OR (p_overdue_review = 1 AND r.Next_Review_Date IS NOT NULL AND r.Next_Review_Date <= CURDATE()))
  ORDER BY r.Created_At DESC
  LIMIT p_page_size OFFSET v_offset;

  SELECT FOUND_ROWS() AS total;
  SET p_success = 1;
END;

CREATE PROCEDURE sp_update_risk(
  IN  p_risk_id             INT,
  IN  p_title               VARCHAR(300),
  IN  p_risk_type_id        INT,
  IN  p_description         TEXT,
  IN  p_business_process    VARCHAR(100),
  IN  p_source_module       VARCHAR(50),
  IN  p_source_module_id    INT,
  IN  p_hazard_desc         TEXT,
  IN  p_hazard_location     VARCHAR(255),
  IN  p_potential_consequence TEXT,
  IN  p_initial_severity    TINYINT,
  IN  p_initial_occurrence  TINYINT,
  IN  p_initial_detect      TINYINT,
  IN  p_current_controls    TEXT,
  IN  p_risk_owner          INT,
  IN  p_assigned_reviewer   INT,
  IN  p_department          VARCHAR(100),
  IN  p_updated_by          INT,
  OUT p_success             TINYINT,
  OUT p_error_code          VARCHAR(100),
  OUT p_error_message       VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE v_rpn INT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM risk_assessment WHERE Risk_ID = p_risk_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Risk not found';
  ELSEIF v_status NOT IN ('DRAFT') THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot update risk in status: ', v_status);
  ELSE
    SET v_rpn = COALESCE(p_initial_severity, (SELECT Initial_Severity FROM risk_assessment WHERE Risk_ID = p_risk_id))
              * COALESCE(p_initial_occurrence, (SELECT Initial_Occurrence FROM risk_assessment WHERE Risk_ID = p_risk_id))
              * COALESCE(p_initial_detect, (SELECT Initial_Detectability FROM risk_assessment WHERE Risk_ID = p_risk_id));

    UPDATE risk_assessment
    SET Title = COALESCE(p_title, Title),
        Risk_Type_ID = COALESCE(p_risk_type_id, Risk_Type_ID),
        Description = COALESCE(p_description, Description),
        Business_Process = COALESCE(p_business_process, Business_Process),
        Source_Module = COALESCE(p_source_module, Source_Module),
        Source_Module_ID = COALESCE(p_source_module_id, Source_Module_ID),
        Hazard_Description = COALESCE(p_hazard_desc, Hazard_Description),
        Hazard_Location = COALESCE(p_hazard_location, Hazard_Location),
        Potential_Consequence = COALESCE(p_potential_consequence, Potential_Consequence),
        Initial_Severity = COALESCE(p_initial_severity, Initial_Severity),
        Initial_Occurrence = COALESCE(p_initial_occurrence, Initial_Occurrence),
        Initial_Detectability = COALESCE(p_initial_detect, Initial_Detectability),
        Initial_RPN = v_rpn,
        Current_Controls = COALESCE(p_current_controls, Current_Controls),
        Risk_Owner = COALESCE(p_risk_owner, Risk_Owner),
        Assigned_Reviewer = COALESCE(p_assigned_reviewer, Assigned_Reviewer),
        Department = COALESCE(p_department, Department),
        Updated_By = p_updated_by,
        Updated_At = NOW()
    WHERE Risk_ID = p_risk_id;
    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- Lifecycle Transitions
-- ============================================================
CREATE PROCEDURE sp_submit_assessment(
  IN  p_risk_id        INT,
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

  SELECT Status INTO v_status FROM risk_assessment WHERE Risk_ID = p_risk_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Risk not found';
  ELSEIF v_status != 'DRAFT' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot submit assessment in status: ', v_status);
  ELSE
    UPDATE risk_assessment
    SET Status = 'ASSESSMENT',
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Risk_ID = p_risk_id;

    INSERT INTO risk_timeline
      (Risk_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_risk_id, 'DRAFT', 'ASSESSMENT', 'ASSESSMENT_SUBMITTED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_plan_mitigation(
  IN  p_risk_id              INT,
  IN  p_user_id              INT,
  IN  p_mitigation_strategy  TEXT,
  IN  p_mitigation_plan      TEXT,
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

  SELECT Status INTO v_status FROM risk_assessment WHERE Risk_ID = p_risk_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Risk not found';
  ELSEIF v_status != 'ASSESSMENT' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot plan mitigation in status: ', v_status);
  ELSE
    UPDATE risk_assessment
    SET Status = 'MITIGATION_PLANNED',
        Mitigation_Strategy = p_mitigation_strategy,
        Mitigation_Plan = COALESCE(p_mitigation_plan, Mitigation_Plan),
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Risk_ID = p_risk_id;

    INSERT INTO risk_timeline
      (Risk_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_risk_id, 'ASSESSMENT', 'MITIGATION_PLANNED', 'MITIGATION_PLANNED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_implement_mitigation(
  IN  p_risk_id        INT,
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

  SELECT Status INTO v_status FROM risk_assessment WHERE Risk_ID = p_risk_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Risk not found';
  ELSEIF v_status != 'MITIGATION_PLANNED' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot implement mitigation in status: ', v_status);
  ELSE
    UPDATE risk_assessment
    SET Status = 'MITIGATION_IMPLEMENTED',
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Risk_ID = p_risk_id;

    INSERT INTO risk_timeline
      (Risk_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_risk_id, 'MITIGATION_PLANNED', 'MITIGATION_IMPLEMENTED', 'MITIGATION_IMPLEMENTED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_review_residual_risk(
  IN  p_risk_id              INT,
  IN  p_user_id              INT,
  IN  p_residual_severity    TINYINT,
  IN  p_residual_occurrence  TINYINT,
  IN  p_residual_detect      TINYINT,
  IN  p_acceptance_just      TEXT,
  IN  p_reason               VARCHAR(500),
  IN  p_ip_address           VARCHAR(45),
  IN  p_user_agent           VARCHAR(500),
  OUT p_success              TINYINT,
  OUT p_error_code           VARCHAR(100),
  OUT p_error_message        VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE v_rpn INT;
  DECLARE v_level VARCHAR(20);
  DECLARE v_hazard TEXT;
  DECLARE v_controls TEXT;
  DECLARE v_mitigation TEXT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM risk_assessment WHERE Risk_ID = p_risk_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Risk not found';
  ELSEIF v_status != 'MITIGATION_IMPLEMENTED' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot review residual risk in status: ', v_status);
  ELSE
    SET v_rpn = p_residual_severity * p_residual_occurrence * p_residual_detect;

    CALL sp_get_risk_level_from_rpn(v_rpn, v_level, @s, @ec, @em);

    -- Snapshot current hazard/controls/mitigation for history record
    SELECT Hazard_Description, Current_Controls, Mitigation_Plan
    INTO v_hazard, v_controls, v_mitigation
    FROM risk_assessment WHERE Risk_ID = p_risk_id;

    -- Update current residual values on the risk
    UPDATE risk_assessment
    SET Status = 'RESIDUAL_RISK_REVIEW',
        Residual_Severity = p_residual_severity,
        Residual_Occurrence = p_residual_occurrence,
        Residual_Detectability = p_residual_detect,
        Residual_RPN = v_rpn,
        Residual_Risk_Level = v_level,
        Acceptance_Justification = p_acceptance_just,
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Risk_ID = p_risk_id;

    -- INSERT review history record (Refinement 3 — preserves this review permanently)
    INSERT INTO risk_review_history
      (Risk_ID, Review_Date, Reviewed_By,
       Residual_Severity, Residual_Occurrence, Residual_Detectability, Residual_RPN, Risk_Level,
       Review_Notes, Acceptance_Justification,
       Hazard_Snapshot, Current_Controls_Snapshot, Mitigation_Snapshot)
    VALUES
      (p_risk_id, CURDATE(), p_user_id,
       p_residual_severity, p_residual_occurrence, p_residual_detect, v_rpn, v_level,
       p_reason, p_acceptance_just,
       v_hazard, v_controls, v_mitigation);

    INSERT INTO risk_timeline
      (Risk_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_risk_id, 'MITIGATION_IMPLEMENTED', 'RESIDUAL_RISK_REVIEW', 'RESIDUAL_RISK_REVIEWED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_accept_risk(
  IN  p_risk_id              INT,
  IN  p_user_id              INT,
  IN  p_electronic_signature JSON,
  IN  p_acceptance_just      TEXT,
  IN  p_review_frequency     INT,
  IN  p_ip_address           VARCHAR(45),
  IN  p_user_agent           VARCHAR(500),
  OUT p_success              TINYINT,
  OUT p_error_code           VARCHAR(100),
  OUT p_error_message        VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE v_next_review DATE;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM risk_assessment WHERE Risk_ID = p_risk_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Risk not found';
  ELSEIF v_status != 'RESIDUAL_RISK_REVIEW' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot accept risk in status: ', v_status);
  ELSE
    SET v_next_review = DATE_ADD(CURDATE(), INTERVAL COALESCE(p_review_frequency, 
      (SELECT Default_Review_Days FROM risk_threshold_config WHERE Risk_Level = (SELECT Residual_Risk_Level FROM risk_assessment WHERE Risk_ID = p_risk_id) AND Is_Active = 1 LIMIT 1), 365) DAY);

    UPDATE risk_assessment
    SET Status = 'APPROVED',
        Is_Risk_Accepted = 1,
        Acceptance_Justification = COALESCE(p_acceptance_just, Acceptance_Justification),
        Review_Frequency_Days = COALESCE(p_review_frequency, Review_Frequency_Days),
        Next_Review_Date = v_next_review,
        Last_Review_Date = CURDATE(),
        Last_Review_By = p_user_id,
        Electronic_Signature = p_electronic_signature,
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Risk_ID = p_risk_id;

    INSERT INTO risk_timeline
      (Risk_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_risk_id, 'RESIDUAL_RISK_REVIEW', 'APPROVED', 'RISK_ACCEPTED', p_acceptance_just, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_reject_risk(
  IN  p_risk_id        INT,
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

  SELECT Status INTO v_status FROM risk_assessment WHERE Risk_ID = p_risk_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Risk not found';
  ELSEIF v_status != 'RESIDUAL_RISK_REVIEW' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot reject risk in status: ', v_status);
  ELSE
    UPDATE risk_assessment
    SET Status = 'MITIGATION_PLANNED',
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Risk_ID = p_risk_id;

    INSERT INTO risk_timeline
      (Risk_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_risk_id, 'RESIDUAL_RISK_REVIEW', 'MITIGATION_PLANNED', 'RISK_REJECTED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_start_monitoring(
  IN  p_risk_id              INT,
  IN  p_user_id              INT,
  IN  p_review_frequency     INT,
  IN  p_reason               VARCHAR(500),
  IN  p_ip_address           VARCHAR(45),
  IN  p_user_agent           VARCHAR(500),
  OUT p_success              TINYINT,
  OUT p_error_code           VARCHAR(100),
  OUT p_error_message        VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE v_next_review DATE;
  DECLARE v_default_days INT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM risk_assessment WHERE Risk_ID = p_risk_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Risk not found';
  ELSEIF v_status != 'APPROVED' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot start monitoring in status: ', v_status);
  ELSE
    SELECT Default_Review_Days INTO v_default_days FROM risk_threshold_config
    WHERE Risk_Level = (SELECT Residual_Risk_Level FROM risk_assessment WHERE Risk_ID = p_risk_id) AND Is_Active = 1 LIMIT 1;

    SET v_next_review = DATE_ADD(CURDATE(), INTERVAL COALESCE(p_review_frequency, v_default_days, 365) DAY);

    UPDATE risk_assessment
    SET Status = 'MONITORING',
        Review_Frequency_Days = COALESCE(p_review_frequency, Review_Frequency_Days),
        Next_Review_Date = v_next_review,
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Risk_ID = p_risk_id;

    INSERT INTO risk_timeline
      (Risk_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_risk_id, 'APPROVED', 'MONITORING', 'MONITORING_STARTED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_perform_risk_review(
  IN  p_risk_id              INT,
  IN  p_user_id              INT,
  IN  p_residual_severity    TINYINT,
  IN  p_residual_occurrence  TINYINT,
  IN  p_residual_detect      TINYINT,
  IN  p_review_notes         TEXT,
  IN  p_is_accepted          TINYINT,
  IN  p_acceptance_just      TEXT,
  IN  p_review_frequency     INT,
  IN  p_ip_address           VARCHAR(45),
  IN  p_user_agent           VARCHAR(500),
  OUT p_success              TINYINT,
  OUT p_error_code           VARCHAR(100),
  OUT p_error_message        VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE v_rpn INT;
  DECLARE v_level VARCHAR(20);
  DECLARE v_next_review DATE;
  DECLARE v_hazard TEXT;
  DECLARE v_controls TEXT;
  DECLARE v_mitigation TEXT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM risk_assessment WHERE Risk_ID = p_risk_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Risk not found';
  ELSEIF v_status NOT IN ('MONITORING') THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot perform review in status: ', v_status);
  ELSE
    SET v_rpn = p_residual_severity * p_residual_occurrence * p_residual_detect;

    CALL sp_get_risk_level_from_rpn(v_rpn, v_level, @s, @ec, @em);

    SELECT Hazard_Description, Current_Controls, Mitigation_Plan
    INTO v_hazard, v_controls, v_mitigation
    FROM risk_assessment WHERE Risk_ID = p_risk_id;

    SET v_next_review = DATE_ADD(CURDATE(), INTERVAL COALESCE(p_review_frequency,
      (SELECT Default_Review_Days FROM risk_threshold_config WHERE Risk_Level = v_level AND Is_Active = 1 LIMIT 1), 365) DAY);

    -- Update residual scores on the risk (current state)
    UPDATE risk_assessment
    SET Residual_Severity = p_residual_severity,
        Residual_Occurrence = p_residual_occurrence,
        Residual_Detectability = p_residual_detect,
        Residual_RPN = v_rpn,
        Residual_Risk_Level = v_level,
        Is_Risk_Accepted = COALESCE(p_is_accepted, Is_Risk_Accepted),
        Acceptance_Justification = COALESCE(p_acceptance_just, Acceptance_Justification),
        Review_Frequency_Days = COALESCE(p_review_frequency, Review_Frequency_Days),
        Next_Review_Date = v_next_review,
        Last_Review_Date = CURDATE(),
        Last_Review_By = p_user_id,
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Risk_ID = p_risk_id;

    -- INSERT review history (Refinement 3 — preserves this review)
    INSERT INTO risk_review_history
      (Risk_ID, Review_Date, Reviewed_By,
       Residual_Severity, Residual_Occurrence, Residual_Detectability, Residual_RPN, Risk_Level,
       Review_Notes, Is_Risk_Accepted, Acceptance_Justification,
       Review_Frequency_Days, Next_Review_Date,
       Hazard_Snapshot, Current_Controls_Snapshot, Mitigation_Snapshot)
    VALUES
      (p_risk_id, CURDATE(), p_user_id,
       p_residual_severity, p_residual_occurrence, p_residual_detect, v_rpn, v_level,
       p_review_notes, COALESCE(p_is_accepted, 1), p_acceptance_just,
       COALESCE(p_review_frequency, (SELECT Default_Review_Days FROM risk_threshold_config WHERE Risk_Level = v_level AND Is_Active = 1 LIMIT 1), 365),
       v_next_review,
       v_hazard, v_controls, v_mitigation);

    INSERT INTO risk_timeline
      (Risk_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_risk_id, 'MONITORING', 'MONITORING', 'REVIEW_PERFORMED', p_review_notes, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_close_risk(
  IN  p_risk_id              INT,
  IN  p_user_id              INT,
  IN  p_electronic_signature JSON,
  IN  p_closing_notes        TEXT,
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

  SELECT Status INTO v_status FROM risk_assessment WHERE Risk_ID = p_risk_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Risk not found';
  ELSEIF v_status != 'MONITORING' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot close risk in status: ', v_status);
  ELSE
    UPDATE risk_assessment
    SET Status = 'CLOSED',
        Electronic_Signature = p_electronic_signature,
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Risk_ID = p_risk_id;

    INSERT INTO risk_timeline
      (Risk_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_risk_id, 'MONITORING', 'CLOSED', 'CLOSED', p_closing_notes, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_cancel_risk(
  IN  p_risk_id        INT,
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
  DECLARE v_terminal VARCHAR(20);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM risk_assessment WHERE Risk_ID = p_risk_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Risk not found';
  ELSEIF v_status IN ('CLOSED', 'CANCELLED') THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot cancel risk in terminal status: ', v_status);
  ELSE
    UPDATE risk_assessment
    SET Status = 'CANCELLED',
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Risk_ID = p_risk_id;

    INSERT INTO risk_timeline
      (Risk_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_risk_id, v_status, 'CANCELLED', 'CANCELLED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_reopen_risk(
  IN  p_risk_id        INT,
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

  SELECT Status INTO v_status FROM risk_assessment WHERE Risk_ID = p_risk_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Risk not found';
  ELSEIF v_status NOT IN ('CLOSED', 'CANCELLED') THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Can only reopen CLOSED or CANCELLED risk, current status: ', v_status);
  ELSE
    UPDATE risk_assessment
    SET Status = 'DRAFT',
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Risk_ID = p_risk_id;

    INSERT INTO risk_timeline
      (Risk_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_risk_id, v_status, 'DRAFT', 'REOPENED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- Risk Mitigation Task Operations
-- ============================================================
CREATE PROCEDURE sp_create_risk_task(
  IN  p_risk_id        INT,
  IN  p_task_title     VARCHAR(255),
  IN  p_description    TEXT,
  IN  p_assigned_to    INT,
  IN  p_due_date       DATE,
  IN  p_created_by     INT,
  OUT p_task_id        INT,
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

  INSERT INTO risk_mitigation_task
    (Risk_ID, Task_Title, Description, Assigned_To, Due_Date, Created_By)
  VALUES
    (p_risk_id, p_task_title, p_description, p_assigned_to, p_due_date, p_created_by);

  SET p_task_id = LAST_INSERT_ID();
  SET p_success = 1;
END;

CREATE PROCEDURE sp_update_risk_task(
  IN  p_task_id        INT,
  IN  p_task_title     VARCHAR(255),
  IN  p_description    TEXT,
  IN  p_assigned_to    INT,
  IN  p_due_date       DATE,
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

  SELECT Status INTO v_status FROM risk_mitigation_task WHERE Mitigation_Task_ID = p_task_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Task not found';
  ELSEIF v_status NOT IN ('PENDING') THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot update task in status: ', v_status);
  ELSE
    UPDATE risk_mitigation_task
    SET Task_Title = COALESCE(p_task_title, Task_Title),
        Description = COALESCE(p_description, Description),
        Assigned_To = COALESCE(p_assigned_to, Assigned_To),
        Due_Date = COALESCE(p_due_date, Due_Date)
    WHERE Mitigation_Task_ID = p_task_id;
    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_complete_risk_task(
  IN  p_task_id        INT,
  IN  p_user_id        INT,
  IN  p_completion_notes TEXT,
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

  SELECT Status INTO v_status FROM risk_mitigation_task WHERE Mitigation_Task_ID = p_task_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Task not found';
  ELSEIF v_status = 'COMPLETED' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = 'Task is already completed';
  ELSE
    UPDATE risk_mitigation_task
    SET Status = 'COMPLETED',
        Completion_Notes = p_completion_notes,
        Completed_By = p_user_id,
        Completion_Date = CURDATE()
    WHERE Mitigation_Task_ID = p_task_id;
    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_skip_risk_task(
  IN  p_task_id        INT,
  IN  p_user_id        INT,
  IN  p_reason         VARCHAR(500),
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

  SELECT Status INTO v_status FROM risk_mitigation_task WHERE Mitigation_Task_ID = p_task_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Task not found';
  ELSEIF v_status IN ('COMPLETED', 'SKIPPED') THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot skip task in status: ', v_status);
  ELSE
    UPDATE risk_mitigation_task
    SET Status = 'SKIPPED',
        Completion_Notes = p_reason,
        Completed_By = p_user_id,
        Completion_Date = CURDATE()
    WHERE Mitigation_Task_ID = p_task_id;
    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- Related Records
-- ============================================================
CREATE PROCEDURE sp_add_risk_related_record(
  IN  p_risk_id             INT,
  IN  p_related_module      VARCHAR(30),
  IN  p_related_entity_id   INT,
  IN  p_relationship_type   VARCHAR(50),
  IN  p_notes               TEXT,
  IN  p_created_by          INT,
  OUT p_related_record_id   INT,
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
    (p_risk_id, p_related_module, p_related_entity_id, p_relationship_type, p_notes, p_created_by);

  SET p_related_record_id = LAST_INSERT_ID();
  SET p_success = 1;
END;

CREATE PROCEDURE sp_remove_risk_related_record(
  IN  p_related_record_id INT,
  IN  p_user_id           INT,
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

  DELETE FROM risk_related_record WHERE Related_Record_ID = p_related_record_id;

  IF ROW_COUNT() = 0 THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Related record not found';
  ELSE
    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- Dashboard & Reports
-- ============================================================
CREATE PROCEDURE sp_get_risk_dashboard_kpis(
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

  SELECT
    (SELECT COUNT(*) FROM risk_assessment) AS Total_Risks,
    (SELECT COUNT(*) FROM risk_assessment WHERE Status = 'DRAFT') AS Draft,
    (SELECT COUNT(*) FROM risk_assessment WHERE Status = 'ASSESSMENT') AS Assessment,
    (SELECT COUNT(*) FROM risk_assessment WHERE Status = 'MITIGATION_PLANNED') AS Mitigation_Planned,
    (SELECT COUNT(*) FROM risk_assessment WHERE Status = 'MITIGATION_IMPLEMENTED') AS Mitigation_Implemented,
    (SELECT COUNT(*) FROM risk_assessment WHERE Status = 'RESIDUAL_RISK_REVIEW') AS Residual_Review,
    (SELECT COUNT(*) FROM risk_assessment WHERE Status = 'APPROVED') AS Approved,
    (SELECT COUNT(*) FROM risk_assessment WHERE Status = 'MONITORING') AS Monitoring,
    (SELECT COUNT(*) FROM risk_assessment WHERE Status = 'CLOSED') AS Closed,
    (SELECT COUNT(*) FROM risk_assessment WHERE Status = 'CANCELLED') AS Cancelled,

    (SELECT COUNT(*) FROM risk_assessment WHERE Initial_RPN >= (SELECT Min_RPN FROM risk_threshold_config WHERE Risk_Level = 'HIGH' AND Is_Active = 1 LIMIT 1)) AS High_Initial_Risk,
    (SELECT COUNT(*) FROM risk_assessment WHERE Initial_RPN BETWEEN (SELECT Min_RPN FROM risk_threshold_config WHERE Risk_Level = 'MEDIUM' AND Is_Active = 1 LIMIT 1) AND (SELECT Max_RPN FROM risk_threshold_config WHERE Risk_Level = 'MEDIUM' AND Is_Active = 1 LIMIT 1)) AS Medium_Initial_Risk,
    (SELECT COUNT(*) FROM risk_assessment WHERE Initial_RPN <= (SELECT Max_RPN FROM risk_threshold_config WHERE Risk_Level = 'LOW' AND Is_Active = 1 LIMIT 1)) AS Low_Initial_Risk,

    (SELECT COUNT(*) FROM risk_assessment WHERE Residual_Risk_Level IS NOT NULL AND Residual_Risk_Level = 'HIGH') AS High_Residual_Risk,
    (SELECT COUNT(*) FROM risk_assessment WHERE Residual_Risk_Level IS NOT NULL AND Residual_Risk_Level = 'MEDIUM') AS Medium_Residual_Risk,
    (SELECT COUNT(*) FROM risk_assessment WHERE Residual_Risk_Level IS NOT NULL AND Residual_Risk_Level = 'LOW') AS Low_Residual_Risk,

    (SELECT COUNT(*) FROM risk_assessment WHERE Next_Review_Date IS NOT NULL AND Next_Review_Date <= CURDATE()) AS Overdue_Reviews,
    (SELECT COUNT(*) FROM risk_assessment WHERE Next_Review_Date IS NOT NULL AND Next_Review_Date > CURDATE() AND Next_Review_Date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)) AS Upcoming_Reviews;

  SET p_success = 1;
END;

CREATE PROCEDURE sp_get_risk_heat_map(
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

  SELECT
    Initial_Severity AS Severity,
    Initial_Occurrence AS Occurrence,
    COUNT(*) AS Risk_Count,
    COALESCE(Residual_Risk_Level,
      CASE WHEN Initial_RPN >= (SELECT Min_RPN FROM risk_threshold_config WHERE Risk_Level = 'HIGH' AND Is_Active = 1 LIMIT 1) THEN 'HIGH'
           WHEN Initial_RPN >= (SELECT Min_RPN FROM risk_threshold_config WHERE Risk_Level = 'MEDIUM' AND Is_Active = 1 LIMIT 1) THEN 'MEDIUM'
           ELSE 'LOW' END) AS Risk_Level
  FROM risk_assessment
  WHERE Status NOT IN ('CANCELLED')
  GROUP BY Initial_Severity, Initial_Occurrence, Risk_Level
  ORDER BY Severity DESC, Occurrence DESC;

  SET p_success = 1;
END;

CREATE PROCEDURE sp_get_risk_trend_report(
  IN  p_months         INT,
  OUT p_success        TINYINT,
  OUT p_error_code     VARCHAR(100),
  OUT p_error_message  VARCHAR(500)
)
BEGIN
  DECLARE v_start_date DATE;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SET v_start_date = DATE_SUB(CURDATE(), INTERVAL COALESCE(p_months, 12) MONTH);

  SELECT
    DATE_FORMAT(Created_At, '%Y-%m') AS Month,
    COUNT(*) AS Created_Count,
    SUM(CASE WHEN Status = 'CLOSED' THEN 1 ELSE 0 END) AS Closed_Count,
    SUM(CASE WHEN Status NOT IN ('CLOSED', 'CANCELLED') THEN 1 ELSE 0 END) AS Open_Count,
    SUM(CASE WHEN Initial_RPN >= (SELECT Min_RPN FROM risk_threshold_config WHERE Risk_Level = 'HIGH' AND Is_Active = 1 LIMIT 1) THEN 1 ELSE 0 END) AS High_Risk_Created
  FROM risk_assessment
  WHERE Created_At >= v_start_date
  GROUP BY DATE_FORMAT(Created_At, '%Y-%m')
  ORDER BY Month ASC;

  SET p_success = 1;
END;

CREATE PROCEDURE sp_get_risk_upcoming_reviews(
  IN  p_days_ahead     INT,
  OUT p_success        TINYINT,
  OUT p_error_code     VARCHAR(100),
  OUT p_error_message  VARCHAR(500)
)
BEGIN
  DECLARE v_end_date DATE;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SET v_end_date = DATE_ADD(CURDATE(), INTERVAL COALESCE(p_days_ahead, 90) DAY);

  SELECT
    r.Risk_ID, r.Risk_Number, r.Title, r.Residual_Risk_Level, r.Residual_RPN,
    r.Last_Review_Date, r.Next_Review_Date, r.Review_Frequency_Days,
    rt.Risk_Type_Name,
    ow.Full_Name AS Risk_Owner_Name,
    CASE WHEN r.Next_Review_Date <= CURDATE() THEN 'OVERDUE' ELSE 'UPCOMING' END AS Review_Status
  FROM risk_assessment r
  LEFT JOIN risk_type_master rt ON rt.Risk_Type_ID = r.Risk_Type_ID
  LEFT JOIN user_master ow ON ow.User_ID = r.Risk_Owner
  WHERE r.Status IN ('MONITORING', 'APPROVED')
    AND r.Next_Review_Date IS NOT NULL
    AND r.Next_Review_Date <= v_end_date
  ORDER BY r.Next_Review_Date ASC;

  SET p_success = 1;
END;

CREATE PROCEDURE sp_get_risk_review_history(
  IN  p_risk_id        INT,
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

  SELECT rh.*, u.Full_Name AS Reviewed_By_Name
  FROM risk_review_history rh
  LEFT JOIN user_master u ON u.User_ID = rh.Reviewed_By
  WHERE rh.Risk_ID = p_risk_id
  ORDER BY rh.Review_Date DESC;

  SET p_success = 1;
END;
