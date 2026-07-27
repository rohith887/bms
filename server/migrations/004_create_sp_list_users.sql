DROP PROCEDURE IF EXISTS sp_list_users;

DELIMITER //

CREATE PROCEDURE sp_list_users(
    IN  p_search VARCHAR(100),
    IN  p_role VARCHAR(50),
    IN  p_status VARCHAR(25),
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
           (p_status = 'Active' AND u.Is_Active = 1 AND (u.Lockout_Until IS NULL OR u.Lockout_Until <= NOW()) AND (u.Must_Change_Password = 0 OR u.Must_Change_Password IS NULL)) OR
           (p_status = 'Inactive' AND u.Is_Active = 0) OR
           (p_status = 'Locked' AND u.Is_Active = 1 AND u.Lockout_Until > NOW()) OR
           (p_status = 'Password Change Required' AND u.Is_Active = 1 AND u.Must_Change_Password = 1))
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
           (p_status = 'Active' AND u.Is_Active = 1 AND (u.Lockout_Until IS NULL OR u.Lockout_Until <= NOW()) AND (u.Must_Change_Password = 0 OR u.Must_Change_Password IS NULL)) OR
           (p_status = 'Inactive' AND u.Is_Active = 0) OR
           (p_status = 'Locked' AND u.Is_Active = 1 AND u.Lockout_Until > NOW()) OR
           (p_status = 'Password Change Required' AND u.Is_Active = 1 AND u.Must_Change_Password = 1));

    SET p_success = 1;
END //

DELIMITER ;
