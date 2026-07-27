DROP PROCEDURE IF EXISTS sp_list_auth_sessions;
DROP PROCEDURE IF EXISTS sp_get_auth_session_detail;
DROP PROCEDURE IF EXISTS sp_revoke_auth_session;
DROP PROCEDURE IF EXISTS sp_revoke_other_auth_sessions;
DROP PROCEDURE IF EXISTS sp_get_auth_session_stats;

-- ============================================================================
-- sp_list_auth_sessions — paginated, filtered session listing
-- ============================================================================
CREATE PROCEDURE sp_list_auth_sessions(
    IN  p_user_id         INT,
    IN  p_scope           VARCHAR(20),
    IN  p_status          VARCHAR(20),
    IN  p_search          VARCHAR(100),
    IN  p_from_date       DATETIME,
    IN  p_to_date         DATETIME,
    IN  p_include_archived TINYINT(1),
    IN  p_retention_days  INT,
    IN  p_page            INT,
    IN  p_page_size       INT,
    OUT p_success         TINYINT(1),
    OUT p_error_code      VARCHAR(100),
    OUT p_error_message   VARCHAR(500)
)
sp_list_auth_sessions: BEGIN
    DECLARE v_offset INT;
    DECLARE v_page INT DEFAULT 1;
    DECLARE v_page_size INT DEFAULT 25;
    DECLARE v_retention_cutoff DATETIME;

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

    IF p_page IS NOT NULL AND p_page >= 1 THEN SET v_page = p_page; END IF;
    IF p_page_size IS NOT NULL AND p_page_size IN (10, 25, 50, 100) THEN SET v_page_size = p_page_size; END IF;
    SET v_offset = (v_page - 1) * v_page_size;

    SET v_retention_cutoff = DATE_SUB(NOW(), INTERVAL COALESCE(p_retention_days, 365) DAY);

    SELECT
        rt.Token_ID,
        rt.User_ID,
        um.Full_Name,
        um.Username,
        um.Role,
        rt.Issued_At,
        rt.Expires_At,
        rt.Last_Activity_At,
        rt.Is_Revoked,
        rt.Revoked_At,
        rt.Revoked_By,
        rt.Revoked_By_User_ID,
        rt.Session_Duration_Sec,
        rt.IP_Address,
        rt.Browser,
        rt.OS,
        rt.Platform,
        rt.Device_Label,
        rt.Device_Info,
        CASE
            WHEN rt.Is_Revoked = 1 THEN 'REVOKED'
            WHEN rt.Expires_At <= NOW() THEN 'EXPIRED'
            ELSE 'ACTIVE'
        END AS Session_Status
    FROM refresh_token rt
    JOIN user_master um ON um.User_ID = rt.User_ID
    WHERE (p_scope = 'self' OR p_user_id IS NULL OR rt.User_ID = p_user_id)
      AND (p_scope != 'self' OR rt.User_ID = p_user_id)
      AND (p_status IS NULL OR
           (p_status = 'active' AND rt.Is_Revoked = 0 AND rt.Expires_At > NOW()) OR
           (p_status = 'expired' AND rt.Is_Revoked = 0 AND rt.Expires_At <= NOW()) OR
           (p_status = 'revoked' AND rt.Is_Revoked = 1))
      AND (p_from_date IS NULL OR rt.Issued_At >= p_from_date)
      AND (p_to_date IS NULL OR rt.Issued_At <= p_to_date)
      AND (p_search IS NULL OR
           um.Full_Name  LIKE CONCAT('%', p_search, '%') OR
           um.Username   LIKE CONCAT('%', p_search, '%') OR
           rt.IP_Address LIKE CONCAT('%', p_search, '%') OR
           rt.Browser    LIKE CONCAT('%', p_search, '%') OR
           rt.OS         LIKE CONCAT('%', p_search, '%') OR
           rt.Device_Label LIKE CONCAT('%', p_search, '%'))
      AND (p_include_archived = 1 OR rt.Issued_At >= v_retention_cutoff)
    ORDER BY rt.Last_Activity_At DESC
    LIMIT v_page_size OFFSET v_offset;

    SELECT COUNT(*) AS cnt
    FROM refresh_token rt
    JOIN user_master um ON um.User_ID = rt.User_ID
    WHERE (p_scope = 'self' OR p_user_id IS NULL OR rt.User_ID = p_user_id)
      AND (p_scope != 'self' OR rt.User_ID = p_user_id)
      AND (p_status IS NULL OR
           (p_status = 'active' AND rt.Is_Revoked = 0 AND rt.Expires_At > NOW()) OR
           (p_status = 'expired' AND rt.Is_Revoked = 0 AND rt.Expires_At <= NOW()) OR
           (p_status = 'revoked' AND rt.Is_Revoked = 1))
      AND (p_from_date IS NULL OR rt.Issued_At >= p_from_date)
      AND (p_to_date IS NULL OR rt.Issued_At <= p_to_date)
      AND (p_search IS NULL OR
           um.Full_Name  LIKE CONCAT('%', p_search, '%') OR
           um.Username   LIKE CONCAT('%', p_search, '%') OR
           rt.IP_Address LIKE CONCAT('%', p_search, '%') OR
           rt.Browser    LIKE CONCAT('%', p_search, '%') OR
           rt.OS         LIKE CONCAT('%', p_search, '%') OR
           rt.Device_Label LIKE CONCAT('%', p_search, '%'))
      AND (p_include_archived = 1 OR rt.Issued_At >= v_retention_cutoff);

    SET p_success = 1;
END;

-- ============================================================================
-- sp_get_auth_session_detail — single session with full metadata
-- ============================================================================
CREATE PROCEDURE sp_get_auth_session_detail(
    IN  p_token_id        INT,
    IN  p_requesting_user INT,
    IN  p_is_admin        TINYINT(1),
    OUT p_success         TINYINT(1),
    OUT p_error_code      VARCHAR(100),
    OUT p_error_message   VARCHAR(500)
)
sp_get_session_detail: BEGIN
    DECLARE v_owner INT;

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

    SELECT User_ID INTO v_owner FROM refresh_token WHERE Token_ID = p_token_id;

    IF v_owner IS NULL THEN
        SET p_error_code = 'NOT_FOUND';
        SET p_error_message = 'Session not found';
        LEAVE sp_get_session_detail;
    END IF;

    IF p_is_admin = 0 AND v_owner != p_requesting_user THEN
        SET p_error_code = 'FORBIDDEN';
        SET p_error_message = 'Access denied';
        LEAVE sp_get_session_detail;
    END IF;

    SELECT
        rt.Token_ID,
        rt.User_ID,
        um.Full_Name,
        um.Username,
        um.Role,
        rt.Issued_At,
        rt.Expires_At,
        rt.Last_Activity_At,
        rt.Is_Revoked,
        rt.Revoked_At,
        rt.Revoked_By,
        rt.Revoked_By_User_ID,
        rt.Session_Duration_Sec,
        rt.IP_Address,
        rt.Browser,
        rt.OS,
        rt.Platform,
        rt.Device_Label,
        rt.Device_Info,
        revoker.Full_Name AS Revoked_By_Full_Name,
        revoker.Username  AS Revoked_By_Username,
        CASE
            WHEN rt.Is_Revoked = 1 THEN 'REVOKED'
            WHEN rt.Expires_At <= NOW() THEN 'EXPIRED'
            ELSE 'ACTIVE'
        END AS Session_Status
    FROM refresh_token rt
    JOIN user_master um ON um.User_ID = rt.User_ID
    LEFT JOIN user_master revoker ON revoker.User_ID = rt.Revoked_By_User_ID
    WHERE rt.Token_ID = p_token_id;

    SET p_success = 1;
END;

-- ============================================================================
-- sp_revoke_auth_session — revoke a single session
-- ============================================================================
CREATE PROCEDURE sp_revoke_auth_session(
    IN  p_token_id          INT,
    IN  p_revoked_by_user   INT,
    IN  p_revoked_by        VARCHAR(50),
    OUT p_success           TINYINT(1),
    OUT p_error_code        VARCHAR(100),
    OUT p_error_message     VARCHAR(500)
)
sp_revoke_session: BEGIN
    DECLARE v_owner INT;
    DECLARE v_is_revoked TINYINT(1);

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

    SELECT User_ID, Is_Revoked INTO v_owner, v_is_revoked
    FROM refresh_token WHERE Token_ID = p_token_id;

    IF v_owner IS NULL THEN
        SET p_error_code = 'NOT_FOUND';
        SET p_error_message = 'Session not found';
    ELSEIF v_is_revoked = 1 THEN
        SET p_error_code = 'ALREADY_REVOKED';
        SET p_error_message = 'Session is already revoked';
    ELSE
        UPDATE refresh_token
        SET Is_Revoked = 1,
            Revoked_At = NOW(),
            Revoked_By = p_revoked_by,
            Revoked_By_User_ID = p_revoked_by_user,
            Session_Duration_Sec = TIMESTAMPDIFF(SECOND, Issued_At, NOW())
        WHERE Token_ID = p_token_id;

        SET p_success = 1;
    END IF;
END;

-- ============================================================================
-- sp_revoke_other_auth_sessions — revoke all sessions except one
-- ============================================================================
CREATE PROCEDURE sp_revoke_other_auth_sessions(
    IN  p_user_id           INT,
    IN  p_exclude_token_id  INT,
    IN  p_revoked_by_user   INT,
    IN  p_revoked_by        VARCHAR(50),
    OUT p_success           TINYINT(1),
    OUT p_error_code        VARCHAR(100),
    OUT p_error_message     VARCHAR(500)
)
sp_revoke_others: BEGIN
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

    UPDATE refresh_token
    SET Is_Revoked = 1,
        Revoked_At = NOW(),
        Revoked_By = p_revoked_by,
        Revoked_By_User_ID = p_revoked_by_user,
        Session_Duration_Sec = TIMESTAMPDIFF(SECOND, Issued_At, NOW())
    WHERE User_ID = p_user_id
      AND Token_ID != p_exclude_token_id
      AND Is_Revoked = 0;

    SET v_count = ROW_COUNT();
    SET p_success = 1;
    SELECT v_count AS revoked_count;
END;

-- ============================================================================
-- sp_get_auth_session_stats — dashboard statistics
-- ============================================================================
CREATE PROCEDURE sp_get_auth_session_stats(
    OUT p_success         TINYINT(1),
    OUT p_error_code      VARCHAR(100),
    OUT p_error_message   VARCHAR(500)
)
sp_session_stats: BEGIN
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
        (SELECT COUNT(*) FROM refresh_token WHERE Is_Revoked = 0 AND Expires_At > NOW()) AS active_count,
        (SELECT COUNT(*) FROM refresh_token WHERE Is_Revoked = 0 AND Expires_At <= NOW()) AS expired_count,
        (SELECT COUNT(*) FROM refresh_token WHERE Is_Revoked = 1) AS revoked_count,
        (SELECT COALESCE(ROUND(AVG(Session_Duration_Sec)), 0) FROM refresh_token WHERE Is_Revoked = 1 AND Session_Duration_Sec IS NOT NULL) AS avg_duration_seconds,
        (SELECT COUNT(DISTINCT User_ID) FROM refresh_token WHERE Is_Revoked = 0 AND Expires_At > NOW()) AS unique_users_active;

    SET p_success = 1;
END;
