DROP PROCEDURE IF EXISTS sp_validate_workflow_transition;
DROP PROCEDURE IF EXISTS sp_acquire_lock;
DROP PROCEDURE IF EXISTS sp_release_lock;
DROP PROCEDURE IF EXISTS sp_insert_bin_history;

CREATE PROCEDURE sp_validate_workflow_transition(
    IN  p_bin_id           INT,
    IN  p_from_status      VARCHAR(50),
    IN  p_to_status        VARCHAR(50),
    IN  p_user_role        VARCHAR(50),
    IN  p_row_version      INT,
    OUT p_success          TINYINT(1),
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_validate: BEGIN
    DECLARE v_current_status VARCHAR(50);
    DECLARE v_current_version INT;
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

    SELECT Current_Status, Row_Version INTO v_current_status, v_current_version
    FROM bin_master WHERE Bin_ID = p_bin_id;

    IF v_current_status IS NULL THEN
        SET p_error_code = 'BIN_NOT_FOUND';
        SET p_error_message = CONCAT('Bin not found for Bin_ID=', p_bin_id);
        LEAVE sp_validate;
    END IF;

    IF v_current_version != p_row_version THEN
        SET p_error_code = 'CONCURRENT_MODIFICATION_CONFLICT';
        SET p_error_message = 'Bin has been modified by another user. Please re-scan.';
        LEAVE sp_validate;
    END IF;

    IF v_current_status != p_from_status THEN
        SET p_error_code = 'INVALID_STATUS';
        SET p_error_message = CONCAT('Expected status ', p_from_status, ' but current status is ', v_current_status);
        LEAVE sp_validate;
    END IF;

    SELECT EXISTS(
        SELECT 1 FROM (
            SELECT 'Awaiting_Loading' AS from_s, 'Loading_In_Progress' AS to_s, 'Loader' AS role UNION
            SELECT 'Loading_In_Progress', 'Awaiting_Unloading', 'Loader' UNION
            SELECT 'Awaiting_Unloading', 'Unloading_In_Progress', 'Unloader' UNION
            SELECT 'Unloading_In_Progress', 'Awaiting_Cleaning', 'Unloader' UNION
            SELECT 'Awaiting_Cleaning', 'Cleaning_In_Progress', 'Cleaner' UNION
            SELECT 'Cleaning_In_Progress', 'Awaiting_QA', 'Cleaner' UNION
            SELECT 'Cleaning_In_Progress', 'Awaiting_Reinspection', 'Cleaner' UNION
            SELECT 'Awaiting_QA', 'QA_In_Progress', 'QA_Inspector' UNION
            SELECT 'Awaiting_Reinspection', 'QA_In_Progress', 'QA_Inspector' UNION
            SELECT 'QA_In_Progress', 'QA_Passed', 'QA_Inspector' UNION
            SELECT 'QA_In_Progress', 'QA_Failed', 'QA_Inspector'
        ) transitions
        WHERE from_s = p_from_status AND to_s = p_to_status AND role = p_user_role
    ) INTO v_exists;

    IF v_exists = 0 THEN
        SELECT EXISTS(
            SELECT 1 FROM (
                SELECT 'Awaiting_Loading' AS from_s, 'Loading_In_Progress' AS to_s UNION
                SELECT 'Loading_In_Progress', 'Awaiting_Unloading' UNION
                SELECT 'Awaiting_Unloading', 'Unloading_In_Progress' UNION
                SELECT 'Unloading_In_Progress', 'Awaiting_Cleaning' UNION
                SELECT 'Awaiting_Cleaning', 'Cleaning_In_Progress' UNION
                SELECT 'Cleaning_In_Progress', 'Awaiting_QA' UNION
                SELECT 'Cleaning_In_Progress', 'Awaiting_Reinspection' UNION
                SELECT 'Awaiting_QA', 'QA_In_Progress' UNION
                SELECT 'Awaiting_Reinspection', 'QA_In_Progress' UNION
                SELECT 'QA_In_Progress', 'QA_Passed' UNION
                SELECT 'QA_In_Progress', 'QA_Failed'
            ) valid_transitions
            WHERE from_s = p_from_status AND to_s = p_to_status
        ) INTO v_exists;

        IF v_exists = 1 THEN
            SET p_error_code = 'RBAC_FORBIDDEN';
            SET p_error_message = CONCAT('Role ', p_user_role, ' is not authorized for this transition');
        ELSE
            SET p_error_code = 'INVALID_TRANSITION';
            SET p_error_message = CONCAT('Transition from ', p_from_status, ' to ', p_to_status, ' is not valid');
        END IF;
        LEAVE sp_validate;
    END IF;

    SET p_success = 1;
END;

CREATE PROCEDURE sp_acquire_lock(
    IN  p_bin_id               INT,
    IN  p_user_id              INT,
    IN  p_operation_type       VARCHAR(50),
    IN  p_lock_duration_minutes INT,
    OUT p_success              TINYINT(1),
    OUT p_error_code           VARCHAR(100),
    OUT p_error_message        VARCHAR(500)
)
sp_acquire: BEGIN
    DECLARE v_lock_id INT;
    DECLARE v_locked_by INT;
    DECLARE v_expires_at DATETIME;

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

    SELECT Lock_ID, Locked_By_User_ID, Expires_At
    INTO v_lock_id, v_locked_by, v_expires_at
    FROM lock_table
    WHERE Bin_ID = p_bin_id AND Expires_At > NOW()
    LIMIT 1;

    IF v_lock_id IS NOT NULL THEN
        IF v_locked_by = p_user_id THEN
            UPDATE lock_table
            SET Expires_At = DATE_ADD(NOW(), INTERVAL p_lock_duration_minutes MINUTE),
                Operation_Type = p_operation_type
            WHERE Lock_ID = v_lock_id;

            SELECT v_lock_id AS lock_id, 1 AS acquired;
            SET p_success = 1;
        ELSE
            SET p_error_code = 'LOCK_CONFLICT';
            SET p_error_message = 'Bin is currently locked by another user';
        END IF;
    ELSE
        DELETE FROM lock_table WHERE Bin_ID = p_bin_id;

        INSERT INTO lock_table (Bin_ID, Locked_By_User_ID, Operation_Type, Lock_Timestamp, Expires_At)
        VALUES (p_bin_id, p_user_id, p_operation_type, NOW(), DATE_ADD(NOW(), INTERVAL p_lock_duration_minutes MINUTE));

        SET v_lock_id = LAST_INSERT_ID();
        SELECT v_lock_id AS lock_id, 1 AS acquired;
        SET p_success = 1;
    END IF;
END;

CREATE PROCEDURE sp_release_lock(
    IN  p_bin_id           INT,
    IN  p_user_id          INT,
    OUT p_success          TINYINT(1),
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_release: BEGIN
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

    DELETE FROM lock_table
    WHERE Bin_ID = p_bin_id AND Locked_By_User_ID = p_user_id;

    SET p_success = 1;
END;

CREATE PROCEDURE sp_insert_bin_history(
    IN  p_bin_id              INT,
    IN  p_previous_status     VARCHAR(50),
    IN  p_new_status          VARCHAR(50),
    IN  p_acting_user_id      INT,
    IN  p_operation_type      VARCHAR(50),
    IN  p_operation_record_id INT,
    IN  p_operation_record_type VARCHAR(50),
    IN  p_remarks             TEXT,
    IN  p_cycle_number        INT,
    OUT p_success             TINYINT(1),
    OUT p_error_code          VARCHAR(100),
    OUT p_error_message       VARCHAR(500)
)
sp_hist: BEGIN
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

    INSERT INTO bin_history (
        Bin_ID, Previous_Status, New_Status, Acting_User_ID,
        Operation_Type, Operation_Record_ID, Operation_Record_Type,
        Remarks, Cycle_Number, Event_Timestamp
    ) VALUES (
        p_bin_id, p_previous_status, p_new_status, p_acting_user_id,
        p_operation_type, p_operation_record_id, p_operation_record_type,
        p_remarks, p_cycle_number, NOW()
    );

    SET p_success = 1;
END;
