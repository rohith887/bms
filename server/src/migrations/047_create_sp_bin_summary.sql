DROP PROCEDURE IF EXISTS sp_get_bin_summary;

CREATE PROCEDURE sp_get_bin_summary(
    IN  p_search           VARCHAR(200),
    IN  p_status           VARCHAR(50),
    IN  p_bay_id           INT,
    IN  p_tank_id          INT,
    IN  p_material_id      INT,
    IN  p_from_date        DATE,
    IN  p_to_date          DATE,
    IN  p_page             INT,
    IN  p_page_size        INT,
    IN  p_sort_column      VARCHAR(50),
    IN  p_sort_order       VARCHAR(10),
    OUT p_success          TINYINT(1),
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_summary: BEGIN
    DECLARE v_offset INT;
    DECLARE v_page INT DEFAULT 1;
    DECLARE v_page_size INT DEFAULT 25;
    DECLARE v_where VARCHAR(2000) DEFAULT 'WHERE b.Is_Active = 1';
    DECLARE v_order VARCHAR(200) DEFAULT 'b.Updated_At DESC';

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

    IF p_status IS NOT NULL THEN
        SET v_where = CONCAT(v_where, ' AND b.Current_Status = ''', REPLACE(p_status, '''', ''''''), '''');
    END IF;
    IF p_bay_id IS NOT NULL THEN
        SET v_where = CONCAT(v_where, ' AND b.Current_Bay_ID = ', p_bay_id);
    END IF;
    IF p_tank_id IS NOT NULL THEN
        SET v_where = CONCAT(v_where, ' AND b.Current_Tank_ID = ', p_tank_id);
    END IF;
    IF p_search IS NOT NULL AND p_search != '' THEN
        SET v_where = CONCAT(v_where, ' AND (b.Bin_Number LIKE ''%', REPLACE(p_search, '''', ''''''), '%'' OR b.Bin_Code LIKE ''%', REPLACE(p_search, '''', ''''''), '%'')');
    END IF;

    IF p_sort_column IS NOT NULL AND p_sort_column != '' THEN
        SET v_order = CONCAT(p_sort_column, ' ', IF(p_sort_order = 'desc' OR p_sort_order = 'DESC', 'DESC', 'ASC'));
    END IF;

    SELECT
        COUNT(*) AS total_bins,
        SUM(CASE WHEN b.Current_Status = 'Awaiting_Loading' THEN 1 ELSE 0 END) AS available,
        SUM(CASE WHEN b.Current_Status IN ('Loading_In_Progress','Unloading_In_Progress','Cleaning_In_Progress','QA_In_Progress') THEN 1 ELSE 0 END) AS in_progress,
        SUM(CASE WHEN b.Current_Status = 'Awaiting_Unloading' THEN 1 ELSE 0 END) AS awaiting_unloading,
        SUM(CASE WHEN b.Current_Status = 'Awaiting_Cleaning' THEN 1 ELSE 0 END) AS awaiting_cleaning,
        SUM(CASE WHEN b.Current_Status = 'Awaiting_QA' THEN 1 ELSE 0 END) AS awaiting_qa,
        SUM(CASE WHEN b.Current_Status = 'QA_Failed' THEN 1 ELSE 0 END) AS qa_failed,
        (SELECT COUNT(*) FROM loading_record WHERE DATE(Loading_Completed_At) = CURDATE()) AS completed_today,
        (SELECT COUNT(*) FROM bin_history WHERE DATE(Event_Timestamp) = CURDATE() AND Operation_Type = 'REJECT_BIN') AS rejected_today
    FROM bin_master b;

    SET @sql = CONCAT(
        'SELECT SQL_CALC_FOUND_ROWS b.Bin_ID, b.Bin_Number, b.Bin_Code, b.Current_Status, b.Row_Version, ',
        'b.Current_Bay_ID, b.Current_Tank_ID, b.Capacity, b.Capacity_Unit, b.Is_Active, ',
        'b.Created_At, b.Updated_At, ',
        'bt.Type_Name AS Bin_Type, bc.Category_Name AS Bin_Category, ',
        'bay.Bay_Name AS Current_Bay, tank.Tank_Name AS Current_Tank, ',
        'mm.Material_Name, lr.Batch_Number, lr.Quantity_Loaded, ',
        'lu.Full_Name AS Loaded_By, uu.Full_Name AS Unloaded_By, ',
        'cu.Full_Name AS Cleaned_By, qu.Full_Name AS QA_Inspector, ',
        'qr.Overall_Result AS QA_Result, ',
        'lr.Loading_Start_At, lr.Loading_Completed_At, ',
        'ur.Unloading_Start_At, ur.Unloading_Completed_At, ',
        'cr.Cleaning_Start_At, cr.Cleaning_Completed_At, ',
        'qr.QA_Start_At, qr.QA_Completed_At, ',
        '(SELECT COUNT(*) FROM cycle_record WHERE Bin_ID = b.Bin_ID) AS Cycle_Count ',
        'FROM bin_master b ',
        'LEFT JOIN bin_type_master bt ON bt.Bin_Type_ID = b.Bin_Type_ID ',
        'LEFT JOIN bin_category_master bc ON bc.Bin_Category_ID = b.Bin_Category_ID ',
        'LEFT JOIN bay_master bay ON bay.Bay_ID = b.Current_Bay_ID ',
        'LEFT JOIN tank_master tank ON tank.Tank_ID = b.Current_Tank_ID ',
        'LEFT JOIN loading_record lr ON lr.Bin_ID = b.Bin_ID AND lr.Is_Current = 1 ',
        'LEFT JOIN material_master mm ON mm.Material_ID = lr.Material_ID ',
        'LEFT JOIN user_master lu ON lu.User_ID = lr.Loader_User_ID ',
        'LEFT JOIN unloading_record ur ON ur.Bin_ID = b.Bin_ID AND ur.Unloading_ID = (SELECT MAX(ur2.Unloading_ID) FROM unloading_record ur2 WHERE ur2.Bin_ID = b.Bin_ID) ',
        'LEFT JOIN user_master uu ON uu.User_ID = ur.Unloader_User_ID ',
        'LEFT JOIN cleaning_record cr ON cr.Bin_ID = b.Bin_ID AND cr.Cleaning_ID = (SELECT MAX(cr2.Cleaning_ID) FROM cleaning_record cr2 WHERE cr2.Bin_ID = b.Bin_ID) ',
        'LEFT JOIN user_master cu ON cu.User_ID = cr.Cleaner_User_ID ',
        'LEFT JOIN qa_record qr ON qr.Bin_ID = b.Bin_ID AND qr.QA_ID = (SELECT MAX(qr2.QA_ID) FROM qa_record qr2 WHERE qr2.Bin_ID = b.Bin_ID) ',
        'LEFT JOIN user_master qu ON qu.User_ID = qr.QA_Inspector_User_ID ',
        v_where,
        ' ORDER BY ', v_order,
        ' LIMIT ', v_page_size, ' OFFSET ', v_offset
    );
    PREPARE stmt FROM @sql;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;

    SELECT FOUND_ROWS() AS total_count, v_page AS current_page, v_page_size AS page_size;

    SET p_success = 1;
END;
