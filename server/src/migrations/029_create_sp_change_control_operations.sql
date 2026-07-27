-- PBLMS Migration 029: Change Control Stored Procedures
-- =======================================================

DROP PROCEDURE IF EXISTS sp_generate_cc_number;
DROP PROCEDURE IF EXISTS sp_create_change_request;
DROP PROCEDURE IF EXISTS sp_get_change_request;
DROP PROCEDURE IF EXISTS sp_list_change_requests;
DROP PROCEDURE IF EXISTS sp_update_change_request;
DROP PROCEDURE IF EXISTS sp_delete_change_request;
DROP PROCEDURE IF EXISTS sp_submit_change_request;
DROP PROCEDURE IF EXISTS sp_perform_impact_assessment;
DROP PROCEDURE IF EXISTS sp_perform_risk_assessment;
DROP PROCEDURE IF EXISTS sp_submit_change_for_approval;
DROP PROCEDURE IF EXISTS sp_approve_change_request;
DROP PROCEDURE IF EXISTS sp_reject_change_request;
DROP PROCEDURE IF EXISTS sp_start_implementation;
DROP PROCEDURE IF EXISTS sp_complete_implementation;
DROP PROCEDURE IF EXISTS sp_complete_verification;
DROP PROCEDURE IF EXISTS sp_complete_effectiveness_review;
DROP PROCEDURE IF EXISTS sp_cancel_change_request;
DROP PROCEDURE IF EXISTS sp_get_change_timeline;
DROP PROCEDURE IF EXISTS sp_add_related_record;
DROP PROCEDURE IF EXISTS sp_remove_related_record;
DROP PROCEDURE IF EXISTS sp_get_change_dashboard_kpis;

-- ============================================================
-- CC Number Generation
-- ============================================================
CREATE PROCEDURE sp_generate_cc_number(
  OUT p_cc_number      VARCHAR(15),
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

  INSERT INTO cc_sequence (Year) VALUES (v_year);
  SET v_seq = LAST_INSERT_ID();

  SET p_cc_number = CONCAT('CC-', v_year, '-', LPAD(v_seq, 4, '0'));
  SET p_success = 1;
END;

-- ============================================================
-- CRUD Operations
-- ============================================================
CREATE PROCEDURE sp_create_change_request(
  IN  p_title               VARCHAR(300),
  IN  p_description         TEXT,
  IN  p_reason_for_change   TEXT,
  IN  p_category            VARCHAR(20),
  IN  p_priority            VARCHAR(20),
  IN  p_created_by          INT,
  OUT p_change_id           INT,
  OUT p_cc_number           VARCHAR(15),
  OUT p_success             TINYINT,
  OUT p_error_code          VARCHAR(100),
  OUT p_error_message       VARCHAR(500)
)
BEGIN
  DECLARE v_cc_number VARCHAR(15);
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

    SET p_change_id = LAST_INSERT_ID();
    SET p_cc_number = v_cc_number;

    INSERT INTO change_request_timeline
      (Change_ID, From_Status, To_Status, Action, Performed_By)
    VALUES (p_change_id, NULL, 'DRAFT', 'CREATED', p_created_by);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_get_change_request(
  IN  p_change_id      INT,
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

  SELECT cr.*, u.Full_Name AS Created_By_Name, u2.Full_Name AS Updated_By_Name
  FROM change_request cr
  LEFT JOIN user_master u ON u.User_ID = cr.Created_By
  LEFT JOIN user_master u2 ON u2.User_ID = cr.Updated_By
  WHERE cr.Change_ID = p_change_id;

  IF ROW_COUNT() = 0 THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Change request not found';
  ELSE
    SELECT rr.* FROM change_request_related_record rr
    WHERE rr.Change_ID = p_change_id;

    SELECT t.*, u.Full_Name AS Performed_By_Name
    FROM change_request_timeline t
    LEFT JOIN user_master u ON u.User_ID = t.Performed_By
    WHERE t.Change_ID = p_change_id
    ORDER BY t.Performed_At ASC;

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_list_change_requests(
  IN  p_status          VARCHAR(30),
  IN  p_category        VARCHAR(20),
  IN  p_priority        VARCHAR(20),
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
    cr.Change_ID, cr.CC_Number, cr.Title, cr.Category, cr.Priority, cr.Status,
    cr.Created_By, cr.Created_At, cr.Updated_At,
    u.Full_Name AS Created_By_Name
  FROM change_request cr
  LEFT JOIN user_master u ON u.User_ID = cr.Created_By
  WHERE (p_status IS NULL OR cr.Status = p_status)
    AND (p_category IS NULL OR cr.Category = p_category)
    AND (p_priority IS NULL OR cr.Priority = p_priority)
    AND (p_search IS NULL OR cr.Title LIKE CONCAT('%', p_search, '%') OR cr.CC_Number LIKE CONCAT('%', p_search, '%'))
    AND (p_from_date IS NULL OR cr.Created_At >= p_from_date)
    AND (p_to_date IS NULL OR cr.Created_At <= p_to_date)
  ORDER BY cr.Created_At DESC
  LIMIT p_page_size OFFSET v_offset;

  SELECT FOUND_ROWS() AS total;
  SET p_success = 1;
END;

CREATE PROCEDURE sp_update_change_request(
  IN  p_change_id         INT,
  IN  p_title             VARCHAR(300),
  IN  p_description       TEXT,
  IN  p_reason_for_change TEXT,
  IN  p_category          VARCHAR(20),
  IN  p_priority          VARCHAR(20),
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

  SELECT Status INTO v_status FROM change_request WHERE Change_ID = p_change_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Change request not found';
  ELSEIF v_status != 'DRAFT' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot update change request in status: ', v_status);
  ELSE
    UPDATE change_request
    SET Title = COALESCE(p_title, Title),
        Description = COALESCE(p_description, Description),
        Reason_For_Change = COALESCE(p_reason_for_change, Reason_For_Change),
        Category = COALESCE(p_category, Category),
        Priority = COALESCE(p_priority, Priority),
        Updated_By = p_updated_by,
        Updated_At = NOW()
    WHERE Change_ID = p_change_id;
    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_delete_change_request(
  IN  p_change_id      INT,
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

  SELECT Status INTO v_status FROM change_request WHERE Change_ID = p_change_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Change request not found';
  ELSEIF v_status != 'DRAFT' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot delete change request in status: ', v_status);
  ELSE
    DELETE FROM change_request WHERE Change_ID = p_change_id;
    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- Lifecycle Transitions
-- ============================================================
CREATE PROCEDURE sp_submit_change_request(
  IN  p_change_id         INT,
  IN  p_user_id           INT,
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

  SELECT Status INTO v_status FROM change_request WHERE Change_ID = p_change_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Change request not found';
  ELSEIF v_status != 'DRAFT' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot submit change request in status: ', v_status);
  ELSE
    UPDATE change_request
    SET Status = 'SUBMITTED', Updated_By = p_user_id, Updated_At = NOW()
    WHERE Change_ID = p_change_id;

    INSERT INTO change_request_timeline
      (Change_ID, From_Status, To_Status, Action, Reason_For_Change, Performed_By, IP_Address, User_Agent)
    VALUES (p_change_id, 'DRAFT', 'SUBMITTED', 'SUBMITTED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_perform_impact_assessment(
  IN  p_change_id          INT,
  IN  p_impact_assessment  TEXT,
  IN  p_user_id            INT,
  IN  p_reason             VARCHAR(500),
  IN  p_ip_address         VARCHAR(45),
  IN  p_user_agent         VARCHAR(500),
  OUT p_success            TINYINT,
  OUT p_error_code         VARCHAR(100),
  OUT p_error_message      VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM change_request WHERE Change_ID = p_change_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Change request not found';
  ELSEIF v_status != 'SUBMITTED' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot perform impact assessment in status: ', v_status);
  ELSE
    UPDATE change_request
    SET Status = 'IMPACT_ASSESSMENT',
        Impact_Assessment = p_impact_assessment,
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Change_ID = p_change_id;

    INSERT INTO change_request_timeline
      (Change_ID, From_Status, To_Status, Action, Reason_For_Change, Performed_By, IP_Address, User_Agent)
    VALUES (p_change_id, 'SUBMITTED', 'IMPACT_ASSESSMENT', 'IMPACT_ASSESSED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_perform_risk_assessment(
  IN  p_change_id         INT,
  IN  p_risk_assessment   TEXT,
  IN  p_risk_level        VARCHAR(20),
  IN  p_user_id           INT,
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

  SELECT Status INTO v_status FROM change_request WHERE Change_ID = p_change_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Change request not found';
  ELSEIF v_status != 'IMPACT_ASSESSMENT' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot perform risk assessment in status: ', v_status);
  ELSE
    UPDATE change_request
    SET Status = 'RISK_ASSESSMENT',
        Risk_Assessment = p_risk_assessment,
        Risk_Level = p_risk_level,
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Change_ID = p_change_id;

    INSERT INTO change_request_timeline
      (Change_ID, From_Status, To_Status, Action, Reason_For_Change, Performed_By, IP_Address, User_Agent)
    VALUES (p_change_id, 'IMPACT_ASSESSMENT', 'RISK_ASSESSMENT', 'RISK_ASSESSED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_submit_change_for_approval(
  IN  p_change_id             INT,
  IN  p_user_id               INT,
  IN  p_electronic_signature  JSON,
  IN  p_implementation_plan   TEXT,
  IN  p_rollback_plan         TEXT,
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

  SELECT Status INTO v_status FROM change_request WHERE Change_ID = p_change_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Change request not found';
  ELSEIF v_status != 'RISK_ASSESSMENT' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot submit for approval in status: ', v_status);
  ELSE
    UPDATE change_request
    SET Status = 'PENDING_APPROVAL',
        Implementation_Plan = COALESCE(p_implementation_plan, Implementation_Plan),
        Rollback_Plan = COALESCE(p_rollback_plan, Rollback_Plan),
        Electronic_Signature = p_electronic_signature,
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Change_ID = p_change_id;

    INSERT INTO change_request_timeline
      (Change_ID, From_Status, To_Status, Action, Reason_For_Change, Performed_By, IP_Address, User_Agent)
    VALUES (p_change_id, 'RISK_ASSESSMENT', 'PENDING_APPROVAL', 'SUBMITTED_FOR_APPROVAL', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_approve_change_request(
  IN  p_change_id         INT,
  IN  p_user_id           INT,
  IN  p_approval_request_id INT,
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

  SELECT Status INTO v_status FROM change_request WHERE Change_ID = p_change_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Change request not found';
  ELSEIF v_status != 'PENDING_APPROVAL' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot approve change request in status: ', v_status);
  ELSE
    UPDATE change_request
    SET Status = 'APPROVED',
        Approval_Request_ID = p_approval_request_id,
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Change_ID = p_change_id;

    INSERT INTO change_request_timeline
      (Change_ID, From_Status, To_Status, Action, Performed_By, IP_Address, User_Agent)
    VALUES (p_change_id, 'PENDING_APPROVAL', 'APPROVED', 'APPROVED', p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_reject_change_request(
  IN  p_change_id         INT,
  IN  p_user_id           INT,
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

  SELECT Status INTO v_status FROM change_request WHERE Change_ID = p_change_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Change request not found';
  ELSEIF v_status != 'PENDING_APPROVAL' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot reject change request in status: ', v_status);
  ELSE
    UPDATE change_request
    SET Status = 'RISK_ASSESSMENT',
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Change_ID = p_change_id;

    INSERT INTO change_request_timeline
      (Change_ID, From_Status, To_Status, Action, Reason_For_Change, Performed_By, IP_Address, User_Agent)
    VALUES (p_change_id, 'PENDING_APPROVAL', 'RISK_ASSESSMENT', 'REJECTED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_start_implementation(
  IN  p_change_id             INT,
  IN  p_user_id               INT,
  IN  p_electronic_signature  JSON,
  IN  p_verification_plan     TEXT,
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

  SELECT Status INTO v_status FROM change_request WHERE Change_ID = p_change_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Change request not found';
  ELSEIF v_status != 'APPROVED' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot start implementation in status: ', v_status);
  ELSE
    UPDATE change_request
    SET Status = 'IMPLEMENTATION',
        Verification_Plan = COALESCE(p_verification_plan, Verification_Plan),
        Electronic_Signature = p_electronic_signature,
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Change_ID = p_change_id;

    INSERT INTO change_request_timeline
      (Change_ID, From_Status, To_Status, Action, Reason_For_Change, Performed_By, IP_Address, User_Agent)
    VALUES (p_change_id, 'APPROVED', 'IMPLEMENTATION', 'IMPLEMENTATION_STARTED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_complete_implementation(
  IN  p_change_id         INT,
  IN  p_user_id           INT,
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

  SELECT Status INTO v_status FROM change_request WHERE Change_ID = p_change_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Change request not found';
  ELSEIF v_status != 'IMPLEMENTATION' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot complete implementation in status: ', v_status);
  ELSE
    UPDATE change_request
    SET Status = 'VERIFICATION',
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Change_ID = p_change_id;

    INSERT INTO change_request_timeline
      (Change_ID, From_Status, To_Status, Action, Reason_For_Change, Performed_By, IP_Address, User_Agent)
    VALUES (p_change_id, 'IMPLEMENTATION', 'VERIFICATION', 'IMPLEMENTATION_COMPLETED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_complete_verification(
  IN  p_change_id         INT,
  IN  p_user_id           INT,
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

  SELECT Status INTO v_status FROM change_request WHERE Change_ID = p_change_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Change request not found';
  ELSEIF v_status != 'VERIFICATION' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot complete verification in status: ', v_status);
  ELSE
    UPDATE change_request
    SET Status = 'EFFECTIVENESS_REVIEW',
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Change_ID = p_change_id;

    INSERT INTO change_request_timeline
      (Change_ID, From_Status, To_Status, Action, Reason_For_Change, Performed_By, IP_Address, User_Agent)
    VALUES (p_change_id, 'VERIFICATION', 'EFFECTIVENESS_REVIEW', 'VERIFICATION_COMPLETED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_complete_effectiveness_review(
  IN  p_change_id          INT,
  IN  p_effectiveness_check TEXT,
  IN  p_closure_report     TEXT,
  IN  p_user_id            INT,
  IN  p_reason             VARCHAR(500),
  IN  p_ip_address         VARCHAR(45),
  IN  p_user_agent         VARCHAR(500),
  OUT p_success            TINYINT,
  OUT p_error_code         VARCHAR(100),
  OUT p_error_message      VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM change_request WHERE Change_ID = p_change_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Change request not found';
  ELSEIF v_status != 'EFFECTIVENESS_REVIEW' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot complete effectiveness review in status: ', v_status);
  ELSE
    UPDATE change_request
    SET Status = 'CLOSED',
        Effectiveness_Check = p_effectiveness_check,
        Closure_Report = p_closure_report,
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Change_ID = p_change_id;

    INSERT INTO change_request_timeline
      (Change_ID, From_Status, To_Status, Action, Reason_For_Change, Performed_By, IP_Address, User_Agent)
    VALUES (p_change_id, 'EFFECTIVENESS_REVIEW', 'CLOSED', 'EFFECTIVENESS_CONFIRMED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_cancel_change_request(
  IN  p_change_id         INT,
  IN  p_user_id           INT,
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

  SELECT Status INTO v_status FROM change_request WHERE Change_ID = p_change_id;

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Change request not found';
  ELSEIF v_status IN ('CLOSED', 'CANCELLED') THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot cancel change request in status: ', v_status);
  ELSE
    UPDATE change_request
    SET Status = 'CANCELLED',
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Change_ID = p_change_id;

    INSERT INTO change_request_timeline
      (Change_ID, From_Status, To_Status, Action, Reason_For_Change, Performed_By, IP_Address, User_Agent)
    VALUES (p_change_id, v_status, 'CANCELLED', 'CANCELLED', p_reason, p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- Timeline & Related Records
-- ============================================================
CREATE PROCEDURE sp_get_change_timeline(
  IN  p_change_id      INT,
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
  FROM change_request_timeline t
  LEFT JOIN user_master u ON u.User_ID = t.Performed_By
  WHERE t.Change_ID = p_change_id
  ORDER BY t.Performed_At ASC;

  SET p_success = 1;
END;

CREATE PROCEDURE sp_add_related_record(
  IN  p_change_id         INT,
  IN  p_related_module    VARCHAR(20),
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

  INSERT INTO change_request_related_record
    (Change_ID, Related_Module_Type, Related_Entity_ID, Relationship_Type, Notes)
  VALUES
    (p_change_id, p_related_module, p_related_entity_id, p_relationship_type, p_notes);

  SET p_related_record_id = LAST_INSERT_ID();
  SET p_success = 1;
END;

CREATE PROCEDURE sp_remove_related_record(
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

  DELETE FROM change_request_related_record WHERE Related_Record_ID = p_related_record_id;
  SET p_success = 1;
END;

-- ============================================================
-- Dashboard KPIs
-- ============================================================
CREATE PROCEDURE sp_get_change_dashboard_kpis(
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
    COUNT(*) AS Total_Changes,
    SUM(CASE WHEN Status = 'DRAFT' THEN 1 ELSE 0 END) AS Draft,
    SUM(CASE WHEN Status = 'SUBMITTED' THEN 1 ELSE 0 END) AS Submitted,
    SUM(CASE WHEN Status = 'IMPACT_ASSESSMENT' THEN 1 ELSE 0 END) AS Impact_Assessment,
    SUM(CASE WHEN Status = 'RISK_ASSESSMENT' THEN 1 ELSE 0 END) AS Risk_Assessment,
    SUM(CASE WHEN Status = 'PENDING_APPROVAL' THEN 1 ELSE 0 END) AS Pending_Approval,
    SUM(CASE WHEN Status = 'APPROVED' THEN 1 ELSE 0 END) AS Approved,
    SUM(CASE WHEN Status = 'IMPLEMENTATION' THEN 1 ELSE 0 END) AS Implementation,
    SUM(CASE WHEN Status = 'VERIFICATION' THEN 1 ELSE 0 END) AS Verification,
    SUM(CASE WHEN Status = 'EFFECTIVENESS_REVIEW' THEN 1 ELSE 0 END) AS Effectiveness_Review,
    SUM(CASE WHEN Status = 'CLOSED' THEN 1 ELSE 0 END) AS Closed,
    SUM(CASE WHEN Status = 'CANCELLED' THEN 1 ELSE 0 END) AS Cancelled,
    SUM(CASE WHEN Status NOT IN ('CLOSED', 'CANCELLED', 'DRAFT') THEN 1 ELSE 0 END) AS Active
  FROM change_request;

  SET p_success = 1;
END;
