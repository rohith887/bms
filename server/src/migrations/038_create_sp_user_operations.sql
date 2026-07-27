DROP PROCEDURE IF EXISTS sp_manage_user;

CREATE PROCEDURE sp_manage_user(
    IN  p_admin_user_id    INT,
    IN  p_action           VARCHAR(20),
    IN  p_user_id          INT,
    IN  p_username         VARCHAR(100),
    IN  p_password_hash    VARCHAR(255),
    IN  p_full_name        VARCHAR(200),
    IN  p_role             VARCHAR(50),
    IN  p_is_active        TINYINT(1),
    OUT p_success          TINYINT(1),
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_mgmt_user: BEGIN
    DECLARE v_dup_err VARCHAR(100);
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

    IF p_action = 'CREATE' THEN
        IF p_username IS NULL OR p_password_hash IS NULL OR p_full_name IS NULL OR p_role IS NULL THEN
            SET p_error_code = 'VALIDATION_ERROR';
            SET p_error_message = 'Username, password, full name, and role are required';
            LEAVE sp_mgmt_user;
        END IF;

        INSERT INTO user_master (Username, Password_Hash, Full_Name, Role, Created_By)
        VALUES (p_username, p_password_hash, p_full_name, p_role, p_admin_user_id);

        SELECT LAST_INSERT_ID() AS user_id;
        SET p_success = 1;
    ELSEIF p_action = 'UPDATE' THEN
        UPDATE user_master
        SET Full_Name = COALESCE(p_full_name, Full_Name),
            Role = COALESCE(p_role, Role),
            Is_Active = COALESCE(p_is_active, Is_Active),
            Updated_At = NOW(),
            Updated_By = p_admin_user_id
        WHERE User_ID = p_user_id;

        IF ROW_COUNT() = 0 THEN
            SET p_error_code = 'NOT_FOUND';
            SET p_error_message = 'User not found';
            LEAVE sp_mgmt_user;
        END IF;

        SET p_success = 1;
    ELSE
        SET p_error_code = 'INVALID_ACTION';
        SET p_error_message = CONCAT('Unknown action: ', p_action);
    END IF;
END;
