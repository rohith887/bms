DROP PROCEDURE IF EXISTS sp_login;
DROP PROCEDURE IF EXISTS sp_refresh_token;
DROP PROCEDURE IF EXISTS sp_logout;

CREATE PROCEDURE sp_login(
    IN  p_username       VARCHAR(100),
    IN  p_ip_address     VARCHAR(45),
    IN  p_user_agent     VARCHAR(500),
    OUT p_success        TINYINT(1),
    OUT p_error_code     VARCHAR(100),
    OUT p_error_message  VARCHAR(500)
)
sp_login: BEGIN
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

    SELECT
        User_ID, Password_Hash, Role, Full_Name,
        Is_Active, Must_Change_Password, Failed_Login_Count,
        Lockout_Until, Password_Changed_At
    FROM user_master
    WHERE Username = p_username;

    IF ROW_COUNT() = 0 THEN
        SET p_error_code = 'AUTH_USER_NOT_FOUND';
        SET p_error_message = 'Invalid username or password';
        LEAVE sp_login;
    END IF;

    SET p_success = 1;
END;

CREATE PROCEDURE sp_refresh_token(
    IN  p_token_hash     VARCHAR(64),
    OUT p_success        TINYINT(1),
    OUT p_error_code     VARCHAR(100),
    OUT p_error_message  VARCHAR(500)
)
sp_refresh: BEGIN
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

    UPDATE refresh_token
    SET Last_Activity_At = NOW()
    WHERE Token_Hash = p_token_hash
      AND Is_Revoked = 0
      AND Expires_At > NOW();

    IF ROW_COUNT() = 0 THEN
        SET p_error_code = 'TOKEN_INVALID_OR_EXPIRED';
        SET p_error_message = 'Refresh token is invalid or expired';
        LEAVE sp_refresh;
    END IF;

    SELECT rt.User_ID, um.Role, um.Full_Name
    FROM refresh_token rt
    JOIN user_master um ON um.User_ID = rt.User_ID
    WHERE rt.Token_Hash = p_token_hash;

    SET p_success = 1;
END;

CREATE PROCEDURE sp_logout(
    IN  p_user_id        INT,
    IN  p_token_hash     VARCHAR(64),
    OUT p_success        TINYINT(1),
    OUT p_error_code     VARCHAR(100),
    OUT p_error_message  VARCHAR(500)
)
sp_logout: BEGIN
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

    UPDATE refresh_token
    SET Is_Revoked = 1,
        Revoked_At = NOW(),
        Revoked_By = 'USER',
        Session_Duration_Sec = TIMESTAMPDIFF(SECOND, Issued_At, NOW())
    WHERE Token_Hash = p_token_hash AND User_ID = p_user_id;

    SET p_success = 1;
END;
