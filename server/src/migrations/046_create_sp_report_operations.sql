DROP PROCEDURE IF EXISTS sp_generate_report;

CREATE PROCEDURE sp_generate_report(
    IN  p_report_type      VARCHAR(50),
    IN  p_from_date        DATE,
    IN  p_to_date          DATE,
    IN  p_bin_number       VARCHAR(100),
    IN  p_operator_id      INT,
    IN  p_bay_id           INT,
    IN  p_material_id      INT,
    IN  p_page             INT,
    IN  p_page_size        INT,
    IN  p_status           VARCHAR(50),
    IN  p_tank_id          INT,
    IN  p_search           VARCHAR(200),
    IN  p_sort_column      VARCHAR(50),
    IN  p_sort_order       VARCHAR(10),
    OUT p_success          TINYINT(1),
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_report: BEGIN
    DECLARE v_offset INT;
    DECLARE v_page INT DEFAULT 1;
    DECLARE v_page_size INT DEFAULT 25;
    DECLARE v_total BIGINT;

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
    IF p_page_size IS NOT NULL THEN SET v_page_size = p_page_size; END IF;
    SET v_offset = (v_page - 1) * v_page_size;

    IF p_report_type = 'loading' THEN
        SELECT SQL_CALC_FOUND_ROWS
            lr.*, b.Bin_Number, mm.Material_Name, u.Full_Name AS Loader_Name,
            bay.Bay_Name, tank.Tank_Name,
            COUNT(*) OVER() AS total_count
        FROM loading_record lr
        JOIN bin_master b ON b.Bin_ID = lr.Bin_ID
        LEFT JOIN material_master mm ON mm.Material_ID = lr.Material_ID
        LEFT JOIN user_master u ON u.User_ID = lr.Loader_User_ID
        LEFT JOIN bay_master bay ON bay.Bay_ID = lr.Bay_ID
        LEFT JOIN tank_master tank ON tank.Tank_ID = lr.Tank_ID
        WHERE (p_from_date IS NULL OR DATE(lr.Loading_Completed_At) >= p_from_date)
          AND (p_to_date IS NULL OR DATE(lr.Loading_Completed_At) <= p_to_date)
          AND (p_bin_number IS NULL OR b.Bin_Number LIKE CONCAT('%', p_bin_number, '%'))
          AND (p_operator_id IS NULL OR lr.Loader_User_ID = p_operator_id)
          AND (p_bay_id IS NULL OR lr.Bay_ID = p_bay_id)
          AND (p_material_id IS NULL OR lr.Material_ID = p_material_id)
          AND (p_tank_id IS NULL OR lr.Tank_ID = p_tank_id)
        ORDER BY lr.Loading_Completed_At DESC
        LIMIT v_page_size OFFSET v_offset;

        SELECT FOUND_ROWS() AS total_count, v_page AS current_page, v_page_size AS page_size;
    ELSEIF p_report_type = 'unloading' THEN
        SELECT SQL_CALC_FOUND_ROWS
            ur.*, b.Bin_Number, u.Full_Name AS Unloader_Name,
            COUNT(*) OVER() AS total_count
        FROM unloading_record ur
        JOIN bin_master b ON b.Bin_ID = ur.Bin_ID
        LEFT JOIN user_master u ON u.User_ID = ur.Unloader_User_ID
        WHERE (p_from_date IS NULL OR DATE(ur.Unloading_Completed_At) >= p_from_date)
          AND (p_to_date IS NULL OR DATE(ur.Unloading_Completed_At) <= p_to_date)
          AND (p_bin_number IS NULL OR b.Bin_Number LIKE CONCAT('%', p_bin_number, '%'))
          AND (p_operator_id IS NULL OR ur.Unloader_User_ID = p_operator_id)
        ORDER BY ur.Unloading_Completed_At DESC
        LIMIT v_page_size OFFSET v_offset;

        SELECT FOUND_ROWS() AS total_count, v_page AS current_page, v_page_size AS page_size;
    ELSEIF p_report_type = 'cleaning' THEN
        SELECT SQL_CALC_FOUND_ROWS
            cr.*, b.Bin_Number, u.Full_Name AS Cleaner_Name,
            COUNT(*) OVER() AS total_count
        FROM cleaning_record cr
        JOIN bin_master b ON b.Bin_ID = cr.Bin_ID
        LEFT JOIN user_master u ON u.User_ID = cr.Cleaner_User_ID
        WHERE (p_from_date IS NULL OR DATE(cr.Cleaning_Completed_At) >= p_from_date)
          AND (p_to_date IS NULL OR DATE(cr.Cleaning_Completed_At) <= p_to_date)
          AND (p_bin_number IS NULL OR b.Bin_Number LIKE CONCAT('%', p_bin_number, '%'))
          AND (p_operator_id IS NULL OR cr.Cleaner_User_ID = p_operator_id)
        ORDER BY cr.Cleaning_Completed_At DESC
        LIMIT v_page_size OFFSET v_offset;

        SELECT FOUND_ROWS() AS total_count, v_page AS current_page, v_page_size AS page_size;
    ELSEIF p_report_type = 'qa' THEN
        SELECT SQL_CALC_FOUND_ROWS
            qr.*, b.Bin_Number, u.Full_Name AS Inspector_Name,
            COUNT(*) OVER() AS total_count
        FROM qa_record qr
        JOIN bin_master b ON b.Bin_ID = qr.Bin_ID
        LEFT JOIN user_master u ON u.User_ID = qr.QA_Inspector_User_ID
        WHERE (p_from_date IS NULL OR DATE(qr.QA_Completed_At) >= p_from_date)
          AND (p_to_date IS NULL OR DATE(qr.QA_Completed_At) <= p_to_date)
          AND (p_bin_number IS NULL OR b.Bin_Number LIKE CONCAT('%', p_bin_number, '%'))
          AND (p_operator_id IS NULL OR qr.QA_Inspector_User_ID = p_operator_id)
          AND (p_status IS NULL OR qr.Overall_Result = p_status)
        ORDER BY qr.QA_Completed_At DESC
        LIMIT v_page_size OFFSET v_offset;

        SELECT FOUND_ROWS() AS total_count, v_page AS current_page, v_page_size AS page_size;
    ELSEIF p_report_type = 'bin-lifecycle' THEN
        SELECT SQL_CALC_FOUND_ROWS
            b.Bin_ID, b.Bin_Number, b.Bin_Code, b.Current_Status, b.Is_Active,
            b.Created_At, b.Updated_At, bt.Type_Name AS Bin_Type,
            bc.Category_Name AS Bin_Category,
            COUNT(*) OVER() AS total_count
        FROM bin_master b
        LEFT JOIN bin_type_master bt ON bt.Bin_Type_ID = b.Bin_Type_ID
        LEFT JOIN bin_category_master bc ON bc.Bin_Category_ID = b.Bin_Category_ID
        WHERE (p_search IS NULL OR b.Bin_Number LIKE CONCAT('%', p_search, '%') OR b.Bin_Code LIKE CONCAT('%', p_search, '%'))
          AND (p_status IS NULL OR b.Current_Status = p_status)
        ORDER BY b.Created_At DESC
        LIMIT v_page_size OFFSET v_offset;

        SELECT FOUND_ROWS() AS total_count, v_page AS current_page, v_page_size AS page_size;
    ELSEIF p_report_type = 'user-activity' THEN
        SELECT SQL_CALC_FOUND_ROWS
            a.*, u.Full_Name AS Actor_Name,
            COUNT(*) OVER() AS total_count
        FROM audit_log a
        LEFT JOIN user_master u ON u.User_ID = a.Actor_User_ID
        WHERE (p_from_date IS NULL OR DATE(a.Event_Timestamp) >= p_from_date)
          AND (p_to_date IS NULL OR DATE(a.Event_Timestamp) <= p_to_date)
          AND (p_operator_id IS NULL OR a.Actor_User_ID = p_operator_id)
          AND (p_search IS NULL OR a.Action_Type LIKE CONCAT('%', p_search, '%'))
        ORDER BY a.Event_Timestamp DESC
        LIMIT v_page_size OFFSET v_offset;

        SELECT FOUND_ROWS() AS total_count, v_page AS current_page, v_page_size AS page_size;
    ELSEIF p_report_type = 'audit-trail' THEN
        SELECT SQL_CALC_FOUND_ROWS
            a.*, u.Full_Name AS Actor_Name,
            COUNT(*) OVER() AS total_count
        FROM audit_log a
        LEFT JOIN user_master u ON u.User_ID = a.Actor_User_ID
        WHERE (p_from_date IS NULL OR DATE(a.Event_Timestamp) >= p_from_date)
          AND (p_to_date IS NULL OR DATE(a.Event_Timestamp) <= p_to_date)
          AND (p_operator_id IS NULL OR a.Actor_User_ID = p_operator_id)
          AND (p_search IS NULL OR a.Action_Type LIKE CONCAT('%', p_search, '%'))
        ORDER BY a.Event_Timestamp DESC
        LIMIT v_page_size OFFSET v_offset;

        SELECT FOUND_ROWS() AS total_count, v_page AS current_page, v_page_size AS page_size;
    ELSE
        SELECT SQL_CALC_FOUND_ROWS
            b.Bin_ID, b.Bin_Number, b.Current_Status,
            mm.Material_Name, lr.Batch_Number, lr.Quantity_Loaded,
            u.Full_Name AS Loaded_By, lr.Loading_Completed_At,
            COUNT(*) OVER() AS total_count
        FROM bin_master b
        LEFT JOIN loading_record lr ON lr.Bin_ID = b.Bin_ID AND lr.Is_Current = 1
        LEFT JOIN material_master mm ON mm.Material_ID = lr.Material_ID
        LEFT JOIN user_master u ON u.User_ID = lr.Loader_User_ID
        WHERE (p_search IS NULL OR b.Bin_Number LIKE CONCAT('%', p_search, '%'))
          AND (p_status IS NULL OR b.Current_Status = p_status)
        ORDER BY b.Updated_At DESC
        LIMIT v_page_size OFFSET v_offset;

        SELECT FOUND_ROWS() AS total_count, v_page AS current_page, v_page_size AS page_size;
    END IF;

    SET p_success = 1;
END;
