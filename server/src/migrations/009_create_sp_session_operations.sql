DROP PROCEDURE IF EXISTS sp_create_session;
DROP PROCEDURE IF EXISTS sp_update_session_status;
DROP PROCEDURE IF EXISTS sp_heartbeat_session;
DROP PROCEDURE IF EXISTS sp_release_expired_locks;
DROP PROCEDURE IF EXISTS sp_get_session_by_id;
DROP PROCEDURE IF EXISTS sp_get_session;
DROP PROCEDURE IF EXISTS sp_get_active_session_by_bin;
DROP PROCEDURE IF EXISTS sp_expire_stale_sessions;
DROP PROCEDURE IF EXISTS sp_complete_active_session;

-- sp_create_session
CREATE PROCEDURE sp_create_session(
    IN  p_bin_id INT,
    IN  p_user_id INT,
    IN  p_operation_type VARCHAR(50),
    IN  p_qr_code_value VARCHAR(255),
    IN  p_timeout_minutes INT,
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_create_session: BEGIN
    DECLARE v_session_id INT;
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

    INSERT INTO operation_session (Bin_ID, User_ID, Operation_Type, Session_Status, QR_Code_Value, Expires_At)
    VALUES (p_bin_id, p_user_id, p_operation_type, 'CREATED', p_qr_code_value, DATE_ADD(NOW(), INTERVAL p_timeout_minutes MINUTE));

    SET v_session_id = LAST_INSERT_ID();
    SET p_success = 1;
    SELECT v_session_id AS session_id;
END;

-- sp_update_session_status
CREATE PROCEDURE sp_update_session_status(
    IN  p_session_id INT,
    IN  p_status VARCHAR(50),
    IN  p_metadata JSON,
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_update_status: BEGIN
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

    IF p_metadata IS NOT NULL THEN
        UPDATE operation_session SET Session_Status = p_status, Metadata = p_metadata WHERE Session_ID = p_session_id;
    ELSE
        UPDATE operation_session SET Session_Status = p_status WHERE Session_ID = p_session_id;
    END IF;

    SET p_success = 1;
END;

-- sp_heartbeat_session
CREATE PROCEDURE sp_heartbeat_session(
    IN  p_session_id INT,
    IN  p_timeout_minutes INT,
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_heartbeat: BEGIN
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

    UPDATE operation_session
    SET Expires_At = DATE_ADD(NOW(), INTERVAL p_timeout_minutes MINUTE),
        Updated_At = NOW()
    WHERE Session_ID = p_session_id AND Session_Status IN ('CREATED', 'SCANNED', 'IN_PROGRESS');

    SET p_success = 1;
END;

-- sp_release_expired_locks
CREATE PROCEDURE sp_release_expired_locks(
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_release_locks: BEGIN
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

    DELETE FROM lock_table WHERE Expires_At IS NOT NULL AND Expires_At < NOW();
    SET v_affected_rows = ROW_COUNT();
    SET p_success = 1;
    SELECT v_affected_rows AS affected_rows;
END;

-- sp_get_session_by_id
CREATE PROCEDURE sp_get_session_by_id(
    IN  p_session_id INT,
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_get_by_id: BEGIN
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

    SELECT s.*, u.Full_Name AS Operator_Name, b.Bin_Number
    FROM operation_session s
    LEFT JOIN user_master u ON u.User_ID = s.User_ID
    LEFT JOIN bin_master b ON b.Bin_ID = s.Bin_ID
    WHERE s.Session_ID = p_session_id;

    SET p_success = 1;
END;

-- sp_get_session
CREATE PROCEDURE sp_get_session(
    IN  p_bin_id INT,
    IN  p_user_id INT,
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_get_session: BEGIN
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

    SELECT * FROM operation_session
    WHERE Bin_ID = p_bin_id AND User_ID = p_user_id
    ORDER BY Created_At DESC
    LIMIT 1;

    SET p_success = 1;
END;

-- sp_get_active_session_by_bin
CREATE PROCEDURE sp_get_active_session_by_bin(
    IN  p_bin_id INT,
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_get_active: BEGIN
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

    SELECT s.*, u.Full_Name AS Operator_Name
    FROM operation_session s
    LEFT JOIN user_master u ON u.User_ID = s.User_ID
    WHERE s.Bin_ID = p_bin_id AND s.Session_Status IN ('CREATED', 'SCANNED', 'IN_PROGRESS')
    ORDER BY s.Created_At DESC
    LIMIT 1;

    SET p_success = 1;
END;

-- sp_expire_stale_sessions
CREATE PROCEDURE sp_expire_stale_sessions(
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_expire: BEGIN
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

    UPDATE operation_session
    SET Session_Status = 'EXPIRED'
    WHERE Session_Status IN ('CREATED', 'SCANNED', 'IN_PROGRESS')
      AND Expires_At IS NOT NULL
      AND Expires_At < NOW();

    SET v_affected_rows = ROW_COUNT();
    SET p_success = 1;
    SELECT v_affected_rows AS affected_rows;
END;

-- sp_complete_active_session
CREATE PROCEDURE sp_complete_active_session(
    IN  p_bin_id INT,
    IN  p_user_id INT,
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_complete_active: BEGIN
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

    UPDATE operation_session
    SET Session_Status = 'COMPLETED', Updated_At = NOW()
    WHERE Bin_ID = p_bin_id AND User_ID = p_user_id
      AND Session_Status IN ('CREATED', 'SCANNED', 'IN_PROGRESS');

    SET v_affected_rows = ROW_COUNT();
    SET p_success = 1;
    SELECT v_affected_rows AS affected_rows;
END;
