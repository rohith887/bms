DROP PROCEDURE IF EXISTS sp_list_users;
DROP PROCEDURE IF EXISTS sp_get_user_by_id;
DROP PROCEDURE IF EXISTS sp_update_user_profile;
DROP PROCEDURE IF EXISTS sp_reset_password;
DROP PROCEDURE IF EXISTS sp_delete_user;

-- sp_list_users
CREATE PROCEDURE sp_list_users(
    IN  p_search VARCHAR(100),
    IN  p_role VARCHAR(50),
    IN  p_status VARCHAR(20),
    IN  p_sort_by VARCHAR(20),
    IN  p_sort_order VARCHAR(4),
    IN  p_page INT,
    IN  p_page_size INT,
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_list_users: BEGIN
    DECLARE v_offset INT;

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

    SET v_offset = (GREATEST(1, p_page) - 1) * LEAST(100, GREATEST(1, p_page_size));

    SELECT u.*, creator.Full_Name AS Created_By_Name
    FROM user_master u
    LEFT JOIN user_master creator ON creator.User_ID = u.Created_By
    WHERE (p_search IS NULL OR (u.Employee_ID LIKE CONCAT('%', p_search, '%') OR u.Full_Name LIKE CONCAT('%', p_search, '%') OR u.Username LIKE CONCAT('%', p_search, '%') OR u.Email LIKE CONCAT('%', p_search, '%')))
      AND (p_role IS NULL OR u.Role = p_role)
      AND (p_status IS NULL OR
           (p_status = 'Active' AND u.Is_Active = 1 AND (u.Lockout_Until IS NULL OR u.Lockout_Until <= NOW())) OR
           (p_status = 'Inactive' AND u.Is_Active = 0) OR
           (p_status = 'Locked' AND u.Is_Active = 1 AND u.Lockout_Until > NOW()))
    ORDER BY
        CASE WHEN p_sort_by = 'name' AND (p_sort_order IS NULL OR p_sort_order = 'asc') THEN u.Full_Name END ASC,
        CASE WHEN p_sort_by = 'name' AND p_sort_order = 'desc' THEN u.Full_Name END DESC,
        CASE WHEN p_sort_by = 'employee_id' AND (p_sort_order IS NULL OR p_sort_order = 'asc') THEN u.Employee_ID END ASC,
        CASE WHEN p_sort_by = 'employee_id' AND p_sort_order = 'desc' THEN u.Employee_ID END DESC,
        CASE WHEN p_sort_by = 'role' AND (p_sort_order IS NULL OR p_sort_order = 'asc') THEN u.Role END ASC,
        CASE WHEN p_sort_by = 'role' AND p_sort_order = 'desc' THEN u.Role END DESC,
        CASE WHEN p_sort_by = 'status' AND (p_sort_order IS NULL OR p_sort_order = 'asc') THEN u.Is_Active END ASC,
        CASE WHEN p_sort_by = 'status' AND p_sort_order = 'desc' THEN u.Is_Active END DESC,
        CASE WHEN p_sort_by = 'created_date' OR p_sort_by IS NULL THEN u.Created_At END DESC
    LIMIT p_page_size OFFSET v_offset;

    SELECT COUNT(*) AS cnt
    FROM user_master u
    WHERE (p_search IS NULL OR (u.Employee_ID LIKE CONCAT('%', p_search, '%') OR u.Full_Name LIKE CONCAT('%', p_search, '%') OR u.Username LIKE CONCAT('%', p_search, '%') OR u.Email LIKE CONCAT('%', p_search, '%')))
      AND (p_role IS NULL OR u.Role = p_role)
      AND (p_status IS NULL OR
           (p_status = 'Active' AND u.Is_Active = 1 AND (u.Lockout_Until IS NULL OR u.Lockout_Until <= NOW())) OR
           (p_status = 'Inactive' AND u.Is_Active = 0) OR
           (p_status = 'Locked' AND u.Is_Active = 1 AND u.Lockout_Until > NOW()));

    SET p_success = 1;
END;

-- sp_get_user_by_id
CREATE PROCEDURE sp_get_user_by_id(
    IN  p_user_id INT,
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_get_user: BEGIN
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

    SELECT u.*, creator.Full_Name AS Created_By_Name
    FROM user_master u
    LEFT JOIN user_master creator ON creator.User_ID = u.Created_By
    WHERE u.User_ID = p_user_id;

    SET p_success = 1;
END;

-- sp_update_user_profile
CREATE PROCEDURE sp_update_user_profile(
    IN  p_user_id INT,
    IN  p_admin_user_id INT,
    IN  p_employee_id VARCHAR(50),
    IN  p_email VARCHAR(100),
    IN  p_phone VARCHAR(20),
    IN  p_department VARCHAR(100),
    IN  p_designation VARCHAR(100),
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_update_profile: BEGIN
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

    IF p_employee_id IS NOT NULL AND EXISTS(SELECT 1 FROM user_master WHERE Employee_ID = p_employee_id AND User_ID != p_user_id) THEN
        SET p_error_code = 'DUPLICATE_EMPLOYEE_ID';
        SET p_error_message = 'This Employee ID is already in use.';
        LEAVE sp_update_profile;
    END IF;

    IF p_email IS NOT NULL AND EXISTS(SELECT 1 FROM user_master WHERE Email = p_email AND User_ID != p_user_id) THEN
        SET p_error_code = 'DUPLICATE_EMAIL';
        SET p_error_message = 'This email is already registered.';
        LEAVE sp_update_profile;
    END IF;

    UPDATE user_master SET
        Employee_ID = COALESCE(p_employee_id, Employee_ID),
        Email = COALESCE(p_email, Email),
        Phone = COALESCE(p_phone, Phone),
        Department = COALESCE(p_department, Department),
        Designation = COALESCE(p_designation, Designation),
        Updated_At = NOW(),
        Updated_By = p_admin_user_id
    WHERE User_ID = p_user_id;

    SET p_success = 1;
END;

-- sp_reset_password
CREATE PROCEDURE sp_reset_password(
    IN  p_user_id INT,
    IN  p_password_hash VARCHAR(255),
    IN  p_admin_user_id INT,
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_reset_pwd: BEGIN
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

    UPDATE user_master SET
        Password_Hash = p_password_hash,
        Must_Change_Password = 1,
        Updated_At = NOW(),
        Updated_By = p_admin_user_id
    WHERE User_ID = p_user_id;

    SET p_success = 1;
END;

-- sp_delete_user
CREATE PROCEDURE sp_delete_user(
    IN  p_user_id INT,
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_delete_user: BEGIN
    DECLARE v_ref_count INT;
    DECLARE v_audit_count INT;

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

    SELECT COUNT(*) INTO v_ref_count FROM (
        SELECT Bin_ID FROM bin_master WHERE Created_By = p_user_id
        UNION ALL SELECT Bay_ID FROM bay_master WHERE Created_By = p_user_id
        UNION ALL SELECT Tank_ID FROM tank_master WHERE Created_By = p_user_id
        UNION ALL SELECT Material_ID FROM material_master WHERE Created_By = p_user_id
        UNION ALL SELECT Record_ID FROM loading_record WHERE Loader_User_ID = p_user_id
        UNION ALL SELECT Record_ID FROM unloading_record WHERE Unloader_User_ID = p_user_id
        UNION ALL SELECT Record_ID FROM cleaning_record WHERE Cleaner_User_ID = p_user_id
        UNION ALL SELECT Record_ID FROM qa_record WHERE QA_Inspector_User_ID = p_user_id
    ) refs;

    IF v_ref_count > 0 THEN
        SET p_error_code = 'USER_HAS_REFERENCES';
        SET p_error_message = 'Cannot delete user with existing operational references. Deactivate instead.';
        LEAVE sp_delete_user;
    END IF;

    SELECT COUNT(*) INTO v_audit_count FROM audit_log WHERE Actor_User_ID = p_user_id;

    IF v_audit_count > 0 THEN
        SET p_error_code = 'USER_HAS_AUDIT_TRAIL';
        SET p_error_message = 'Cannot delete user with audit trail. Deactivate instead.';
        LEAVE sp_delete_user;
    END IF;

    DELETE FROM user_master WHERE User_ID = p_user_id;

    SET p_success = 1;
END;
