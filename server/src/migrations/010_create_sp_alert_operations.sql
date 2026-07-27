DROP PROCEDURE IF EXISTS sp_get_alerts;
DROP PROCEDURE IF EXISTS sp_acknowledge_alert;
DROP PROCEDURE IF EXISTS sp_assign_alert;
DROP PROCEDURE IF EXISTS sp_resolve_alert;
DROP PROCEDURE IF EXISTS sp_create_alert;
DROP PROCEDURE IF EXISTS sp_resolve_active_alert;
DROP PROCEDURE IF EXISTS sp_get_alert_severity_counts;

-- sp_get_alerts
CREATE PROCEDURE sp_get_alerts(
    IN  p_severity VARCHAR(50),
    IN  p_status VARCHAR(20),
    IN  p_alert_type VARCHAR(100),
    IN  p_from_date DATETIME,
    IN  p_to_date DATETIME,
    IN  p_search VARCHAR(200),
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_get_alerts: BEGIN
    DECLARE v_limit INT DEFAULT 200;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0;
        SET p_error_code = 'DB_ERROR';
        SET p_error_message = COALESCE(@err_msg, 'Unknown database error');
    END;

    SET p_success = 0;
    SET p_error_code = NULL;
    SET p_error_message = NULL;

    SELECT a.Alert_ID, a.Alert_Type, a.Bin_ID, a.User_ID, a.Alert_Message,
           a.Severity, a.Created_At, a.Acknowledged_By, a.Acknowledged_At,
           a.Assigned_To, a.Assigned_At, a.Resolved_By, a.Resolved_At,
           b.Bin_Number,
           u.Full_Name AS user_name,
           au.Full_Name AS acknowledged_by_name,
           ar.Full_Name AS assigned_to_name
    FROM alert_log a
    LEFT JOIN bin_master b ON b.Bin_ID = a.Bin_ID
    LEFT JOIN user_master u ON u.User_ID = a.User_ID
    LEFT JOIN user_master au ON au.User_ID = a.Acknowledged_By
    LEFT JOIN user_master ar ON ar.User_ID = a.Assigned_To
    WHERE (p_severity IS NULL OR a.Severity = p_severity)
      AND (p_status IS NULL OR
           (p_status = 'active' AND a.Acknowledged_At IS NULL AND a.Resolved_At IS NULL) OR
           (p_status = 'acknowledged' AND a.Acknowledged_At IS NOT NULL AND a.Resolved_At IS NULL) OR
           (p_status = 'resolved' AND a.Resolved_At IS NOT NULL))
      AND (p_alert_type IS NULL OR a.Alert_Type = p_alert_type)
      AND (p_from_date IS NULL OR a.Created_At >= p_from_date)
      AND (p_to_date IS NULL OR a.Created_At <= p_to_date)
      AND (p_search IS NULL OR (a.Alert_Type LIKE CONCAT('%', p_search, '%') OR a.Alert_Message LIKE CONCAT('%', p_search, '%') OR b.Bin_Number LIKE CONCAT('%', p_search, '%')))
    ORDER BY a.Created_At DESC
    LIMIT v_limit;

    SET p_success = 1;
END;

-- sp_acknowledge_alert
CREATE PROCEDURE sp_acknowledge_alert(
    IN  p_alert_id INT,
    IN  p_admin_user_id INT,
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_acknowledge: BEGIN
    DECLARE v_acknowledged_at DATETIME;
    DECLARE v_count INT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0;
        SET p_error_code = 'DB_ERROR';
        SET p_error_message = COALESCE(@err_msg, 'Unknown database error');
    END;

    SET p_success = 0;
    SET p_error_code = NULL;
    SET p_error_message = NULL;

    SELECT COUNT(*) INTO v_count FROM alert_log WHERE Alert_ID = p_alert_id;

    IF v_count = 0 THEN
        SET p_error_code = 'NOT_FOUND';
        SET p_error_message = 'Alert not found';
        LEAVE sp_acknowledge;
    END IF;

    SELECT Acknowledged_At INTO v_acknowledged_at FROM alert_log WHERE Alert_ID = p_alert_id;

    IF v_acknowledged_at IS NOT NULL THEN
        SET p_error_code = 'ALREADY_ACKNOWLEDGED';
        SET p_error_message = 'Alert already acknowledged';
        LEAVE sp_acknowledge;
    END IF;

    UPDATE alert_log SET Acknowledged_By = p_admin_user_id, Acknowledged_At = NOW() WHERE Alert_ID = p_alert_id;

    SET p_success = 1;
END;

-- sp_assign_alert
CREATE PROCEDURE sp_assign_alert(
    IN  p_alert_id INT,
    IN  p_assignee_id INT,
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_assign: BEGIN
    DECLARE v_exists INT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0;
        SET p_error_code = 'DB_ERROR';
        SET p_error_message = COALESCE(@err_msg, 'Unknown database error');
    END;

    SET p_success = 0;
    SET p_error_code = NULL;
    SET p_error_message = NULL;

    SELECT COUNT(*) INTO v_exists FROM alert_log WHERE Alert_ID = p_alert_id;

    IF v_exists = 0 THEN
        SET p_error_code = 'NOT_FOUND';
        SET p_error_message = 'Alert not found';
        LEAVE sp_assign;
    END IF;

    IF p_assignee_id IS NOT NULL THEN
        UPDATE alert_log SET Assigned_To = p_assignee_id, Assigned_At = NOW() WHERE Alert_ID = p_alert_id;
    ELSE
        UPDATE alert_log SET Assigned_To = NULL, Assigned_At = NULL WHERE Alert_ID = p_alert_id;
    END IF;

    SET p_success = 1;
END;

-- sp_resolve_alert
CREATE PROCEDURE sp_resolve_alert(
    IN  p_alert_id INT,
    IN  p_admin_user_id INT,
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_resolve: BEGIN
    DECLARE v_resolved_at DATETIME;
    DECLARE v_count INT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0;
        SET p_error_code = 'DB_ERROR';
        SET p_error_message = COALESCE(@err_msg, 'Unknown database error');
    END;

    SET p_success = 0;
    SET p_error_code = NULL;
    SET p_error_message = NULL;

    SELECT COUNT(*) INTO v_count FROM alert_log WHERE Alert_ID = p_alert_id;

    IF v_count = 0 THEN
        SET p_error_code = 'NOT_FOUND';
        SET p_error_message = 'Alert not found';
        LEAVE sp_resolve;
    END IF;

    SELECT Resolved_At INTO v_resolved_at FROM alert_log WHERE Alert_ID = p_alert_id;

    IF v_resolved_at IS NOT NULL THEN
        SET p_error_code = 'ALREADY_RESOLVED';
        SET p_error_message = 'Alert already resolved';
        LEAVE sp_resolve;
    END IF;

    UPDATE alert_log SET Resolved_By = p_admin_user_id, Resolved_At = NOW() WHERE Alert_ID = p_alert_id;

    SET p_success = 1;
END;

-- sp_create_alert
CREATE PROCEDURE sp_create_alert(
    IN  p_alert_type VARCHAR(100),
    IN  p_severity VARCHAR(50),
    IN  p_message VARCHAR(500),
    IN  p_bin_id INT,
    IN  p_user_id INT,
    IN  p_workflow_status VARCHAR(50),
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_create_alert: BEGIN
    DECLARE v_existing_id INT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0;
        SET p_error_code = 'DB_ERROR';
        SET p_error_message = COALESCE(@err_msg, 'Unknown database error');
    END;

    SET p_success = 0;
    SET p_error_code = NULL;
    SET p_error_message = NULL;

    IF p_alert_type IS NULL OR p_severity IS NULL OR p_message IS NULL THEN
        SET p_error_code = 'VALIDATION_ERROR';
        SET p_error_message = 'alertType, severity, and message are required';
        LEAVE sp_create_alert;
    END IF;

    SELECT Alert_ID INTO v_existing_id FROM alert_log
    WHERE Alert_Type = p_alert_type AND Bin_ID = p_bin_id
      AND Acknowledged_At IS NULL AND Resolved_At IS NULL
    LIMIT 1;

    IF v_existing_id IS NOT NULL THEN
        SET p_success = 1;
        SELECT v_existing_id AS alert_id;
        LEAVE sp_create_alert;
    END IF;

    INSERT INTO alert_log (Alert_Type, Alert_Message, Severity, Bin_ID, User_ID, Workflow_Status, Created_At)
    VALUES (p_alert_type, p_message, p_severity, p_bin_id, p_user_id, p_workflow_status, NOW());

    SELECT LAST_INSERT_ID() AS alert_id;
    SET p_success = 1;
END;

-- sp_resolve_active_alert
CREATE PROCEDURE sp_resolve_active_alert(
    IN  p_alert_type VARCHAR(100),
    IN  p_bin_id INT,
    IN  p_user_id INT,
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_resolve_active: BEGIN
    DECLARE v_affected_rows INT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0;
        SET p_error_code = 'DB_ERROR';
        SET p_error_message = COALESCE(@err_msg, 'Unknown database error');
    END;

    SET p_success = 0;
    SET p_error_code = NULL;
    SET p_error_message = NULL;

    UPDATE alert_log SET Resolved_By = p_user_id, Resolved_At = NOW()
    WHERE Alert_Type = p_alert_type AND Bin_ID = p_bin_id AND Resolved_At IS NULL;

    SET v_affected_rows = ROW_COUNT();
    SET p_success = 1;
    SELECT v_affected_rows AS affected_rows;
END;

-- sp_get_alert_severity_counts
CREATE PROCEDURE sp_get_alert_severity_counts(
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_severity_counts: BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0;
        SET p_error_code = 'DB_ERROR';
        SET p_error_message = COALESCE(@err_msg, 'Unknown database error');
    END;

    SET p_success = 0;
    SET p_error_code = NULL;
    SET p_error_message = NULL;

    SELECT Severity, COUNT(*) AS cnt
    FROM alert_log
    WHERE Resolved_At IS NULL
    GROUP BY Severity;

    SET p_success = 1;
END;
