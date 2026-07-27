DROP PROCEDURE IF EXISTS sp_reject_bin;

CREATE PROCEDURE sp_reject_bin(
    IN  p_bin_id INT,
    IN  p_user_id INT,
    IN  p_user_role VARCHAR(50),
    IN  p_reject_reason VARCHAR(200),
    IN  p_remarks TEXT,
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_reject: BEGIN
    DECLARE v_current_status VARCHAR(50);
    DECLARE v_bin_exists TINYINT DEFAULT 0;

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

    SELECT COUNT(*) INTO v_bin_exists FROM bin_master WHERE Bin_ID = p_bin_id;
    IF v_bin_exists = 0 THEN
        SET p_error_code = 'BIN_NOT_FOUND';
        SET p_error_message = CONCAT('Bin not found for Bin_ID=', p_bin_id);
        LEAVE sp_reject;
    END IF;

    SELECT Current_Status INTO v_current_status FROM bin_master WHERE Bin_ID = p_bin_id;

    IF v_current_status NOT IN ('Awaiting_Loading','Awaiting_Unloading','Awaiting_Cleaning','Awaiting_QA','Awaiting_Reinspection') THEN
        SET p_error_code = 'INVALID_STATUS';
        SET p_error_message = CONCAT('Cannot reject bin in status: ', v_current_status);
        LEAVE sp_reject;
    END IF;

    INSERT INTO bin_history (
        Bin_ID, Previous_Status, New_Status, Performed_By_User_ID,
        Operation_Type, Remarks
    ) VALUES (
        p_bin_id, v_current_status, v_current_status,
        p_user_id, 'REJECT_BIN',
        CONCAT('Reason: ', p_reject_reason, IF(p_remarks IS NOT NULL AND CHAR_LENGTH(p_remarks) > 0, CONCAT(' | ', p_remarks), ''))
    );

    INSERT INTO audit_log (
        Actor_User_ID, Action_Type, Target_Entity, Target_ID,
        Old_Value, New_Value
    ) VALUES (
        p_user_id, 'REJECT_BIN', 'bin_master', p_bin_id,
        JSON_OBJECT('status', v_current_status),
        JSON_OBJECT('status', v_current_status, 'reject_reason', p_reject_reason, 'remarks', p_remarks)
    );

    SET p_success = 1;
END
