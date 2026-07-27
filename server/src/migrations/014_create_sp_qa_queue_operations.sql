DROP PROCEDURE IF EXISTS sp_get_qa_queue;

CREATE PROCEDURE sp_get_qa_queue(
    IN  p_material_id INT,
    IN  p_bay_id INT,
    IN  p_priority VARCHAR(10),
    IN  p_from_date DATETIME,
    IN  p_to_date DATETIME,
    IN  p_search VARCHAR(100),
    IN  p_sort_by VARCHAR(20),
    IN  p_sort_order VARCHAR(4),
    IN  p_page INT,
    IN  p_page_size INT,
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_qa_queue: BEGIN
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
    IF p_page_size IS NOT NULL AND p_page_size IN (25, 50, 100) THEN SET v_page_size = p_page_size; END IF;
    SET v_offset = (v_page - 1) * v_page_size;

    SELECT
        b.Bin_ID, b.Bin_Number, b.Current_Status, b.Row_Version,
        bay.Bay_ID, bay.Bay_Code, bay.Bay_Name,
        tank.Tank_ID, tank.Tank_Code, tank.Tank_Name,
        lr.Material_ID, mm.Material_Name, mm.Material_Code, lr.Batch_Number,
        cr.Cleaning_ID, cr.Cleaning_Method, cr.Cleaning_Completed_At,
        cleaner.User_ID AS Cleaner_User_ID, cleaner.Full_Name AS Cleaner_Name,
        lr.Quantity_Loaded, lr.Unit_Of_Measure,
        TIMESTAMPDIFF(MINUTE, cr.Cleaning_Completed_At, NOW()) AS waiting_minutes,
        CASE b.Current_Status WHEN 'Awaiting_Reinspection' THEN 'High' ELSE 'Normal' END AS priority
    FROM bin_master b
    LEFT JOIN bay_master bay ON bay.Bay_ID = b.Current_Bay_ID
    LEFT JOIN tank_master tank ON tank.Tank_ID = b.Current_Tank_ID
    LEFT JOIN loading_record lr ON lr.Bin_ID = b.Bin_ID AND lr.Is_Current = 1
    LEFT JOIN material_master mm ON mm.Material_ID = lr.Material_ID
    LEFT JOIN cleaning_record cr ON cr.Bin_ID = b.Bin_ID AND cr.Cleaning_ID = (
        SELECT MAX(cr2.Cleaning_ID) FROM cleaning_record cr2 WHERE cr2.Bin_ID = b.Bin_ID
    )
    LEFT JOIN user_master cleaner ON cleaner.User_ID = cr.Cleaner_User_ID
    WHERE b.Current_Status IN ('Awaiting_QA', 'Awaiting_Reinspection') AND b.Is_Active = 1
      AND (p_material_id IS NULL OR lr.Material_ID = p_material_id)
      AND (p_bay_id IS NULL OR b.Current_Bay_ID = p_bay_id)
      AND (p_priority IS NULL OR (p_priority = 'High' AND b.Current_Status = 'Awaiting_Reinspection') OR (p_priority = 'Normal' AND b.Current_Status = 'Awaiting_QA'))
      AND (p_from_date IS NULL OR cr.Cleaning_Completed_At >= p_from_date)
      AND (p_to_date IS NULL OR cr.Cleaning_Completed_At <= p_to_date)
      AND (p_search IS NULL OR b.Bin_Number LIKE CONCAT('%', p_search, '%'))
    ORDER BY
        CASE WHEN p_sort_by = 'newest' THEN cr.Cleaning_Completed_At END DESC,
        CASE WHEN p_sort_by = 'priority' OR p_sort_by IS NULL THEN
            CASE b.Current_Status WHEN 'Awaiting_Reinspection' THEN 1 ELSE 2 END
        END ASC,
        CASE WHEN p_sort_by = 'priority' OR p_sort_by IS NULL THEN cr.Cleaning_Completed_At END ASC,
        CASE WHEN p_sort_by = 'bin_number' THEN b.Bin_Number END ASC,
        CASE WHEN p_sort_by = 'oldest' THEN cr.Cleaning_Completed_At END ASC
    LIMIT v_page_size OFFSET v_offset;

    SELECT COUNT(*) AS cnt
    FROM bin_master b
    LEFT JOIN loading_record lr ON lr.Bin_ID = b.Bin_ID AND lr.Is_Current = 1
    LEFT JOIN cleaning_record cr ON cr.Bin_ID = b.Bin_ID AND cr.Cleaning_ID = (
        SELECT MAX(cr2.Cleaning_ID) FROM cleaning_record cr2 WHERE cr2.Bin_ID = b.Bin_ID
    )
    WHERE b.Current_Status IN ('Awaiting_QA', 'Awaiting_Reinspection') AND b.Is_Active = 1
      AND (p_material_id IS NULL OR lr.Material_ID = p_material_id)
      AND (p_bay_id IS NULL OR b.Current_Bay_ID = p_bay_id)
      AND (p_priority IS NULL OR (p_priority = 'High' AND b.Current_Status = 'Awaiting_Reinspection') OR (p_priority = 'Normal' AND b.Current_Status = 'Awaiting_QA'))
      AND (p_from_date IS NULL OR cr.Cleaning_Completed_At >= p_from_date)
      AND (p_to_date IS NULL OR cr.Cleaning_Completed_At <= p_to_date)
      AND (p_search IS NULL OR b.Bin_Number LIKE CONCAT('%', p_search, '%'));

    SET p_success = 1;
END;
