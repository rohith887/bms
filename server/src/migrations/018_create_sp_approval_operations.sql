DROP PROCEDURE IF EXISTS sp_create_approval_request;
DROP PROCEDURE IF EXISTS sp_get_approval_request;
DROP PROCEDURE IF EXISTS sp_list_approval_requests;
DROP PROCEDURE IF EXISTS sp_approve_request;
DROP PROCEDURE IF EXISTS sp_reject_request;
DROP PROCEDURE IF EXISTS sp_cancel_request;
DROP PROCEDURE IF EXISTS sp_expire_stale_approval_requests;

-- sp_create_approval_request
CREATE PROCEDURE sp_create_approval_request(
    IN  p_requested_by_user_id INT,
    IN  p_operation_type       VARCHAR(50),
    IN  p_target_entity        VARCHAR(50),
    IN  p_target_id            VARCHAR(50),
    IN  p_request_payload      JSON,
    IN  p_reason_for_change    VARCHAR(500),
    IN  p_expires_at           DATETIME,
    OUT p_success              TINYINT(1),
    OUT p_error_code           VARCHAR(100),
    OUT p_error_message        VARCHAR(500)
)
sp_create_req: BEGIN
    DECLARE v_new_id INT;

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

    INSERT INTO approval_request (
        Requested_By_User_ID, Operation_Type, Target_Entity, Target_ID,
        Request_Payload, Reason_For_Change, Expires_At
    ) VALUES (
        p_requested_by_user_id, p_operation_type, p_target_entity, p_target_id,
        p_request_payload, p_reason_for_change, p_expires_at
    );

    SET v_new_id = LAST_INSERT_ID();

    SELECT v_new_id AS approval_request_id, 'PENDING' AS status;

    SET p_success = 1;
END;

-- sp_get_approval_request
CREATE PROCEDURE sp_get_approval_request(
    IN  p_approval_request_id INT,
    OUT p_success             TINYINT(1),
    OUT p_error_code          VARCHAR(100),
    OUT p_error_message       VARCHAR(500)
)
sp_get_req: BEGIN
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
        ar.Approval_Request_ID,
        ar.Requested_By_User_ID,
        requester.Full_Name     AS Requested_By_Full_Name,
        requester.Username      AS Requested_By_Username,
        ar.Approved_By_User_ID,
        approver.Full_Name      AS Approved_By_Full_Name,
        approver.Username       AS Approved_By_Username,
        ar.Status,
        ar.Operation_Type,
        ar.Target_Entity,
        ar.Target_ID,
        ar.Request_Payload,
        ar.Reason_For_Change,
        ar.Approval_Reason,
        ar.Electronic_Signature,
        ar.Created_At,
        ar.Updated_At,
        ar.Expires_At
    FROM approval_request ar
    LEFT JOIN user_master requester ON requester.User_ID = ar.Requested_By_User_ID
    LEFT JOIN user_master approver  ON approver.User_ID  = ar.Approved_By_User_ID
    WHERE ar.Approval_Request_ID = p_approval_request_id;

    SET p_success = 1;
END;

-- sp_list_approval_requests
CREATE PROCEDURE sp_list_approval_requests(
    IN  p_status         VARCHAR(20),
    IN  p_operation_type VARCHAR(50),
    IN  p_requested_by   INT,
    IN  p_from_date      DATETIME,
    IN  p_to_date        DATETIME,
    IN  p_search         VARCHAR(100),
    IN  p_page           INT,
    IN  p_page_size      INT,
    OUT p_success        TINYINT(1),
    OUT p_error_code     VARCHAR(100),
    OUT p_error_message  VARCHAR(500)
)
sp_list_req: BEGIN
    DECLARE v_offset INT;
    DECLARE v_page INT DEFAULT 1;
    DECLARE v_page_size INT DEFAULT 25;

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

    SELECT
        ar.Approval_Request_ID,
        ar.Requested_By_User_ID,
        requester.Full_Name     AS Requested_By_Full_Name,
        requester.Username      AS Requested_By_Username,
        ar.Approved_By_User_ID,
        approver.Full_Name      AS Approved_By_Full_Name,
        approver.Username       AS Approved_By_Username,
        ar.Status,
        ar.Operation_Type,
        ar.Target_Entity,
        ar.Target_ID,
        ar.Reason_For_Change,
        ar.Approval_Reason,
        ar.Created_At,
        ar.Updated_At,
        ar.Expires_At
    FROM approval_request ar
    LEFT JOIN user_master requester ON requester.User_ID = ar.Requested_By_User_ID
    LEFT JOIN user_master approver  ON approver.User_ID  = ar.Approved_By_User_ID
    WHERE (p_status IS NULL OR ar.Status = p_status)
      AND (p_operation_type IS NULL OR ar.Operation_Type = p_operation_type)
      AND (p_requested_by IS NULL OR ar.Requested_By_User_ID = p_requested_by)
      AND (p_from_date IS NULL OR ar.Created_At >= p_from_date)
      AND (p_to_date IS NULL OR ar.Created_At <= p_to_date)
      AND (p_search IS NULL OR
           requester.Full_Name LIKE CONCAT('%', p_search, '%') OR
           requester.Username  LIKE CONCAT('%', p_search, '%') OR
           ar.Operation_Type   LIKE CONCAT('%', p_search, '%') OR
           ar.Target_Entity    LIKE CONCAT('%', p_search, '%') OR
           ar.Target_ID        LIKE CONCAT('%', p_search, '%') OR
           ar.Reason_For_Change LIKE CONCAT('%', p_search, '%'))
    ORDER BY ar.Created_At DESC
    LIMIT v_page_size OFFSET v_offset;

    SELECT COUNT(*) AS cnt
    FROM approval_request ar
    LEFT JOIN user_master requester ON requester.User_ID = ar.Requested_By_User_ID
    WHERE (p_status IS NULL OR ar.Status = p_status)
      AND (p_operation_type IS NULL OR ar.Operation_Type = p_operation_type)
      AND (p_requested_by IS NULL OR ar.Requested_By_User_ID = p_requested_by)
      AND (p_from_date IS NULL OR ar.Created_At >= p_from_date)
      AND (p_to_date IS NULL OR ar.Created_At <= p_to_date)
      AND (p_search IS NULL OR
           requester.Full_Name LIKE CONCAT('%', p_search, '%') OR
           requester.Username  LIKE CONCAT('%', p_search, '%') OR
           ar.Operation_Type   LIKE CONCAT('%', p_search, '%') OR
           ar.Target_Entity    LIKE CONCAT('%', p_search, '%') OR
           ar.Target_ID        LIKE CONCAT('%', p_search, '%') OR
           ar.Reason_For_Change LIKE CONCAT('%', p_search, '%'));

    SET p_success = 1;
END;

-- sp_approve_request
CREATE PROCEDURE sp_approve_request(
    IN  p_approval_request_id  INT,
    IN  p_approved_by_user_id  INT,
    IN  p_approval_reason      VARCHAR(500),
    IN  p_electronic_signature JSON,
    OUT p_success              TINYINT(1),
    OUT p_error_code           VARCHAR(100),
    OUT p_error_message        VARCHAR(500)
)
sp_approve: BEGIN
    DECLARE v_current_status VARCHAR(20);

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

    SELECT Status INTO v_current_status
    FROM approval_request
    WHERE Approval_Request_ID = p_approval_request_id;

    IF v_current_status IS NULL THEN
        SET p_error_code = 'NOT_FOUND';
        SET p_error_message = 'Approval request not found';
    ELSEIF v_current_status != 'PENDING' THEN
        SET p_error_code = 'INVALID_STATUS';
        SET p_error_message = CONCAT('Cannot approve request in ', v_current_status, ' status');
    ELSE
        UPDATE approval_request
        SET Status = 'APPROVED',
            Approved_By_User_ID = p_approved_by_user_id,
            Approval_Reason = p_approval_reason,
            Electronic_Signature = p_electronic_signature
        WHERE Approval_Request_ID = p_approval_request_id;

        SET p_success = 1;
    END IF;
END;

-- sp_reject_request
CREATE PROCEDURE sp_reject_request(
    IN  p_approval_request_id INT,
    IN  p_approved_by_user_id INT,
    IN  p_approval_reason     VARCHAR(500),
    OUT p_success             TINYINT(1),
    OUT p_error_code          VARCHAR(100),
    OUT p_error_message       VARCHAR(500)
)
sp_reject: BEGIN
    DECLARE v_current_status VARCHAR(20);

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

    SELECT Status INTO v_current_status
    FROM approval_request
    WHERE Approval_Request_ID = p_approval_request_id;

    IF v_current_status IS NULL THEN
        SET p_error_code = 'NOT_FOUND';
        SET p_error_message = 'Approval request not found';
    ELSEIF v_current_status != 'PENDING' THEN
        SET p_error_code = 'INVALID_STATUS';
        SET p_error_message = CONCAT('Cannot reject request in ', v_current_status, ' status');
    ELSE
        UPDATE approval_request
        SET Status = 'REJECTED',
            Approved_By_User_ID = p_approved_by_user_id,
            Approval_Reason = p_approval_reason
        WHERE Approval_Request_ID = p_approval_request_id;

        SET p_success = 1;
    END IF;
END;

-- sp_cancel_request
CREATE PROCEDURE sp_cancel_request(
    IN  p_approval_request_id INT,
    IN  p_requested_by_user_id INT,
    OUT p_success             TINYINT(1),
    OUT p_error_code          VARCHAR(100),
    OUT p_error_message       VARCHAR(500)
)
sp_cancel: BEGIN
    DECLARE v_current_status VARCHAR(20);
    DECLARE v_requested_by INT;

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

    SELECT Status, Requested_By_User_ID INTO v_current_status, v_requested_by
    FROM approval_request
    WHERE Approval_Request_ID = p_approval_request_id;

    IF v_current_status IS NULL THEN
        SET p_error_code = 'NOT_FOUND';
        SET p_error_message = 'Approval request not found';
    ELSEIF v_current_status != 'PENDING' THEN
        SET p_error_code = 'INVALID_STATUS';
        SET p_error_message = CONCAT('Cannot cancel request in ', v_current_status, ' status');
    ELSEIF v_requested_by != p_requested_by_user_id THEN
        SET p_error_code = 'FORBIDDEN';
        SET p_error_message = 'Only the original requester can cancel this request';
    ELSE
        UPDATE approval_request
        SET Status = 'CANCELLED'
        WHERE Approval_Request_ID = p_approval_request_id;

        SET p_success = 1;
    END IF;
END;

-- sp_expire_stale_approval_requests
CREATE PROCEDURE sp_expire_stale_approval_requests(
    OUT p_success        TINYINT(1),
    OUT p_error_code     VARCHAR(100),
    OUT p_error_message  VARCHAR(500)
)
sp_expire: BEGIN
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

    UPDATE approval_request
    SET Status = 'CANCELLED'
    WHERE Status = 'PENDING'
      AND Expires_At IS NOT NULL
      AND Expires_At <= NOW();

    SET v_count = ROW_COUNT();

    SELECT v_count AS expired_count;

    SET p_success = 1;
END;
