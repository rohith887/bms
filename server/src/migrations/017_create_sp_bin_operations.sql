DROP PROCEDURE IF EXISTS sp_list_bins;
DROP PROCEDURE IF EXISTS sp_get_bin;
DROP PROCEDURE IF EXISTS sp_scan_bin;
DROP PROCEDURE IF EXISTS sp_get_last_qa_result;
DROP PROCEDURE IF EXISTS sp_get_current_loading;
DROP PROCEDURE IF EXISTS sp_get_bin_by_code;

-- ============================================================
-- sp_list_bins
-- Dynamic filter + sort + optional pagination.
-- Returns:
--   Result set 1: filtered rows (all if p_all=1, else paginated)
--   Result set 2: { total } count (only when p_all=0)
-- ============================================================
CREATE PROCEDURE sp_list_bins(
    IN  p_status VARCHAR(50),
    IN  p_bin_type_id INT,
    IN  p_bin_category_id INT,
    IN  p_is_active TINYINT,
    IN  p_bay_id INT,
    IN  p_search VARCHAR(200),
    IN  p_page INT,
    IN  p_page_size INT,
    IN  p_sort_by VARCHAR(50),
    IN  p_sort_order VARCHAR(4),
    IN  p_all TINYINT,
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_list: BEGIN
    DECLARE v_offset INT;
    DECLARE v_page INT DEFAULT 1;
    DECLARE v_page_size INT DEFAULT 25;
    DECLARE v_where VARCHAR(2000) DEFAULT '1=1';
    DECLARE v_order VARCHAR(200) DEFAULT 'b.Created_At DESC';

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0;
        SET p_error_code = 'DB_ERROR';
        SET p_error_message = CONCAT('sp_list_bins: ', COALESCE(@err_msg, 'Unknown error'));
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
    IF p_bin_type_id IS NOT NULL THEN
        SET v_where = CONCAT(v_where, ' AND b.Bin_Type_ID = ', p_bin_type_id);
    END IF;
    IF p_bin_category_id IS NOT NULL THEN
        SET v_where = CONCAT(v_where, ' AND b.Bin_Category_ID = ', p_bin_category_id);
    END IF;
    IF p_is_active IS NOT NULL THEN
        SET v_where = CONCAT(v_where, ' AND b.Is_Active = ', p_is_active);
    END IF;
    IF p_bay_id IS NOT NULL THEN
        SET v_where = CONCAT(v_where, ' AND b.Current_Bay_ID = ', p_bay_id);
    END IF;
    IF p_search IS NOT NULL AND p_search != '' THEN
        SET v_where = CONCAT(v_where, ' AND (b.Bin_Code LIKE ''%', REPLACE(p_search, '''', ''''''), '%'' OR b.Bin_Number LIKE ''%', REPLACE(p_search, '''', ''''''), '%'')');
    END IF;

    IF p_sort_by IS NOT NULL AND p_sort_by != '' THEN
        SET v_order = CONCAT(p_sort_by, ' ', IF(p_sort_order = 'DESC', 'DESC', 'ASC'));
    END IF;

    IF p_all = 1 THEN
        SET @sql = CONCAT(
            'SELECT b.*, bt.Type_Name AS Bin_Type_Name, bc.Category_Name AS Bin_Category_Name ',
            'FROM bin_master b ',
            'LEFT JOIN bin_type_master bt ON b.Bin_Type_ID = bt.Bin_Type_ID ',
            'LEFT JOIN bin_category_master bc ON b.Bin_Category_ID = bc.Bin_Category_ID ',
            'WHERE ', v_where, ' ORDER BY ', v_order
        );
        PREPARE stmt FROM @sql;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    ELSE
        SET @sql = CONCAT(
            'SELECT b.*, bt.Type_Name AS Bin_Type_Name, bc.Category_Name AS Bin_Category_Name ',
            'FROM bin_master b ',
            'LEFT JOIN bin_type_master bt ON b.Bin_Type_ID = bt.Bin_Type_ID ',
            'LEFT JOIN bin_category_master bc ON b.Bin_Category_ID = bc.Bin_Category_ID ',
            'WHERE ', v_where, ' ORDER BY ', v_order,
            ' LIMIT ', v_page_size, ' OFFSET ', v_offset
        );
        PREPARE stmt FROM @sql;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;

        SET @count_sql = CONCAT(
            'SELECT COUNT(*) AS total FROM bin_master b WHERE ', v_where
        );
        PREPARE count_stmt FROM @count_sql;
        EXECUTE count_stmt;
        DEALLOCATE PREPARE count_stmt;
    END IF;

    SET p_success = 1;
END;

-- ============================================================
-- sp_get_bin
-- Full bin with latest active operation records (non-closed cycles).
-- ============================================================
CREATE PROCEDURE sp_get_bin(
    IN  p_bin_id INT,
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_get_bin: BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0;
        SET p_error_code = 'DB_ERROR';
        SET p_error_message = CONCAT('sp_get_bin: ', COALESCE(@err_msg, 'Unknown error'));
    END;

    SET p_success = 0;
    SET p_error_code = NULL;
    SET p_error_message = NULL;

    SELECT b.*, bt.Type_Name AS Bin_Type_Name, bc.Category_Name AS Bin_Category_Name,
           lr.Loading_ID, lr.Material_ID,
           lr.Quantity_Loaded, lr.Unit_Of_Measure,
           lr.Loader_User_ID, ul.Full_Name AS Loaded_By_Name,
           lr.Loading_Start_At, lr.Loading_Completed_At,
           (SELECT mm2.Material_Name FROM loading_record lr2 LEFT JOIN material_master mm2 ON lr2.Material_ID = mm2.Material_ID WHERE lr2.Bin_ID = b.Bin_ID ORDER BY lr2.Loading_ID DESC LIMIT 1) AS Loading_Material_Name,
           (SELECT lr2.Batch_Number FROM loading_record lr2 WHERE lr2.Bin_ID = b.Bin_ID ORDER BY lr2.Loading_ID DESC LIMIT 1) AS Batch_Number,
           ur.Unloading_ID, ur.Unloader_User_ID, uu.Full_Name AS Unloaded_By_Name,
           ur.Unloading_Start_At, ur.Unloading_Completed_At, ur.Unloading_Condition,
           cr.Cleaning_ID, cr.Cleaner_User_ID, uc.Full_Name AS Cleaned_By_Name,
           cr.Cleaning_Start_At, cr.Cleaning_Completed_At
    FROM bin_master b
    LEFT JOIN bin_type_master bt ON b.Bin_Type_ID = bt.Bin_Type_ID
    LEFT JOIN bin_category_master bc ON b.Bin_Category_ID = bc.Bin_Category_ID
    LEFT JOIN loading_record lr ON lr.Loading_ID = (
        SELECT lr2.Loading_ID FROM loading_record lr2
        WHERE lr2.Bin_ID = b.Bin_ID
          AND NOT EXISTS (
              SELECT 1 FROM cycle_record cycle_cr
              INNER JOIN qa_record cycle_qr ON cycle_cr.QA_ID = cycle_qr.QA_ID
              INNER JOIN cleaning_record cycle_clr ON cycle_qr.Cleaning_ID = cycle_clr.Cleaning_ID
              WHERE cycle_clr.Loading_ID = lr2.Loading_ID
          )
        ORDER BY lr2.Loading_ID DESC LIMIT 1
    )
    LEFT JOIN material_master mm ON lr.Material_ID = mm.Material_ID
    LEFT JOIN user_master ul ON lr.Loader_User_ID = ul.User_ID
    LEFT JOIN unloading_record ur ON ur.Unloading_ID = (
        SELECT ur2.Unloading_ID FROM unloading_record ur2
        WHERE ur2.Bin_ID = b.Bin_ID
          AND NOT EXISTS (
              SELECT 1 FROM cycle_record cycle_cr2
              INNER JOIN qa_record cycle_qr2 ON cycle_cr2.QA_ID = cycle_qr2.QA_ID
              INNER JOIN cleaning_record cycle_clr2 ON cycle_qr2.Cleaning_ID = cycle_clr2.Cleaning_ID
              WHERE cycle_clr2.Loading_ID = ur2.Loading_ID
          )
        ORDER BY ur2.Unloading_ID DESC LIMIT 1
    )
    LEFT JOIN user_master uu ON ur.Unloader_User_ID = uu.User_ID
    LEFT JOIN cleaning_record cr ON cr.Cleaning_ID = (
        SELECT cr2.Cleaning_ID FROM cleaning_record cr2
        WHERE cr2.Bin_ID = b.Bin_ID
          AND NOT EXISTS (
              SELECT 1 FROM cycle_record cycle_cr3
              INNER JOIN qa_record cycle_qr3 ON cycle_cr3.QA_ID = cycle_qr3.QA_ID
              INNER JOIN cleaning_record cycle_clr3 ON cycle_qr3.Cleaning_ID = cycle_clr3.Cleaning_ID
              WHERE cycle_clr3.Loading_ID = cr2.Loading_ID
          )
        ORDER BY cr2.Cleaning_ID DESC LIMIT 1
    )
    LEFT JOIN user_master uc ON cr.Cleaner_User_ID = uc.User_ID
    WHERE b.Bin_ID = p_bin_id;

    SET p_success = 1;
END;

-- ============================================================
-- sp_scan_bin
-- Look up bin by code/value/number, return full detail + active lock.
-- Result set 1: bin row (same shape as sp_get_bin)
-- Result set 2: active lock row (0 or 1 row)
-- ============================================================
CREATE PROCEDURE sp_scan_bin(
    IN  p_qr_code VARCHAR(200),
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_scan_bin: BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0;
        SET p_error_code = 'DB_ERROR';
        SET p_error_message = CONCAT('sp_scan_bin: ', COALESCE(@err_msg, 'Unknown error'));
    END;

    SET p_success = 0;
    SET p_error_code = NULL;
    SET p_error_message = NULL;

    SELECT b.*, bt.Type_Name AS Bin_Type_Name, bc.Category_Name AS Bin_Category_Name,
           lr.Loading_ID, lr.Material_ID,
           lr.Quantity_Loaded, lr.Unit_Of_Measure,
           lr.Loader_User_ID, ul.Full_Name AS Loaded_By_Name,
           lr.Loading_Start_At, lr.Loading_Completed_At,
           (SELECT mm2.Material_Name FROM loading_record lr2 LEFT JOIN material_master mm2 ON lr2.Material_ID = mm2.Material_ID WHERE lr2.Bin_ID = b.Bin_ID ORDER BY lr2.Loading_ID DESC LIMIT 1) AS Loading_Material_Name,
           (SELECT lr2.Batch_Number FROM loading_record lr2 WHERE lr2.Bin_ID = b.Bin_ID ORDER BY lr2.Loading_ID DESC LIMIT 1) AS Batch_Number,
           ur.Unloading_ID, ur.Unloader_User_ID, uu.Full_Name AS Unloaded_By_Name,
           ur.Unloading_Start_At, ur.Unloading_Completed_At, ur.Unloading_Condition,
           cr.Cleaning_ID, cr.Cleaner_User_ID, uc.Full_Name AS Cleaned_By_Name,
           cr.Cleaning_Start_At, cr.Cleaning_Completed_At
    FROM bin_master b
    LEFT JOIN bin_type_master bt ON b.Bin_Type_ID = bt.Bin_Type_ID
    LEFT JOIN bin_category_master bc ON b.Bin_Category_ID = bc.Bin_Category_ID
    LEFT JOIN loading_record lr ON lr.Loading_ID = (
        SELECT lr2.Loading_ID FROM loading_record lr2
        WHERE lr2.Bin_ID = b.Bin_ID
          AND NOT EXISTS (
              SELECT 1 FROM cycle_record cycle_cr
              INNER JOIN qa_record cycle_qr ON cycle_cr.QA_ID = cycle_qr.QA_ID
              INNER JOIN cleaning_record cycle_clr ON cycle_qr.Cleaning_ID = cycle_clr.Cleaning_ID
              WHERE cycle_clr.Loading_ID = lr2.Loading_ID
          )
        ORDER BY lr2.Loading_ID DESC LIMIT 1
    )
    LEFT JOIN material_master mm ON lr.Material_ID = mm.Material_ID
    LEFT JOIN user_master ul ON lr.Loader_User_ID = ul.User_ID
    LEFT JOIN unloading_record ur ON ur.Unloading_ID = (
        SELECT ur2.Unloading_ID FROM unloading_record ur2
        WHERE ur2.Bin_ID = b.Bin_ID
          AND NOT EXISTS (
              SELECT 1 FROM cycle_record cycle_cr2
              INNER JOIN qa_record cycle_qr2 ON cycle_cr2.QA_ID = cycle_qr2.QA_ID
              INNER JOIN cleaning_record cycle_clr2 ON cycle_qr2.Cleaning_ID = cycle_clr2.Cleaning_ID
              WHERE cycle_clr2.Loading_ID = ur2.Loading_ID
          )
        ORDER BY ur2.Unloading_ID DESC LIMIT 1
    )
    LEFT JOIN user_master uu ON ur.Unloader_User_ID = uu.User_ID
    LEFT JOIN cleaning_record cr ON cr.Cleaning_ID = (
        SELECT cr2.Cleaning_ID FROM cleaning_record cr2
        WHERE cr2.Bin_ID = b.Bin_ID
          AND NOT EXISTS (
              SELECT 1 FROM cycle_record cycle_cr3
              INNER JOIN qa_record cycle_qr3 ON cycle_cr3.QA_ID = cycle_qr3.QA_ID
              INNER JOIN cleaning_record cycle_clr3 ON cycle_qr3.Cleaning_ID = cycle_clr3.Cleaning_ID
              WHERE cycle_clr3.Loading_ID = cr2.Loading_ID
          )
        ORDER BY cr2.Cleaning_ID DESC LIMIT 1
    )
    LEFT JOIN user_master uc ON cr.Cleaner_User_ID = uc.User_ID
    WHERE b.Bin_Code = p_qr_code OR b.QR_Code_Value = p_qr_code OR b.Bin_Number = p_qr_code;

    SELECT l.Locked_By_User_ID, u.Full_Name AS locked_by_name, l.Operation_Type
    FROM lock_table l
    JOIN user_master u ON u.User_ID = l.Locked_By_User_ID
    WHERE l.Bin_ID = (SELECT Bin_ID FROM bin_master WHERE Bin_Code = p_qr_code OR QR_Code_Value = p_qr_code OR Bin_Number = p_qr_code)
      AND l.Expires_At > NOW();

    SET p_success = 1;
END;

-- ============================================================
-- sp_get_last_qa_result
-- Returns most recent completed QA that hasn't been superseded
-- by a completed cycle.
-- ============================================================
CREATE PROCEDURE sp_get_last_qa_result(
    IN  p_bin_id INT,
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_last_qa: BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0;
        SET p_error_code = 'DB_ERROR';
        SET p_error_message = CONCAT('sp_get_last_qa_result: ', COALESCE(@err_msg, 'Unknown error'));
    END;

    SET p_success = 0;
    SET p_error_code = NULL;
    SET p_error_message = NULL;

    SELECT qr.QA_ID, qr.Overall_Result AS overallResult,
           qr.Failure_Reason AS failureReason,
           qr.Is_Reinspection AS isReinspection,
           u.Full_Name AS qaInspectorName,
           qr.QA_Completed_At AS qaCompletedAt
    FROM qa_record qr
    LEFT JOIN user_master u ON u.User_ID = qr.QA_Inspector_User_ID
    WHERE qr.Bin_ID = p_bin_id
      AND qr.QA_Completed_At IS NOT NULL
      AND (
          NOT EXISTS (SELECT 1 FROM cycle_record WHERE Bin_ID = p_bin_id)
          OR qr.QA_Completed_At > (SELECT MAX(Cycle_End_At) FROM cycle_record WHERE Bin_ID = p_bin_id)
      )
    ORDER BY qr.QA_Completed_At DESC
    LIMIT 1;

    SET p_success = 1;
END;

-- ============================================================
-- sp_get_current_loading
-- Returns the current (Is_Current=1) loading for a bin.
-- ============================================================
CREATE PROCEDURE sp_get_current_loading(
    IN  p_bin_id INT,
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_cur_load: BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0;
        SET p_error_code = 'DB_ERROR';
        SET p_error_message = CONCAT('sp_get_current_loading: ', COALESCE(@err_msg, 'Unknown error'));
    END;

    SET p_success = 0;
    SET p_error_code = NULL;
    SET p_error_message = NULL;

    SELECT l.Loading_ID, l.Material_ID, m.Material_Name, l.Batch_Number,
           l.Quantity_Loaded, l.Unit_Of_Measure, l.Expected_Unloading_Date,
           l.Loading_Start_At, l.Is_Current
    FROM loading_record l
    LEFT JOIN material_master m ON l.Material_ID = m.Material_ID
    WHERE l.Bin_ID = p_bin_id AND l.Is_Current = 1
    ORDER BY l.Loading_ID DESC LIMIT 1;

    SET p_success = 1;
END;

-- ============================================================
-- sp_get_bin_by_code
-- Look up bin by Bin_Code.
-- ============================================================
CREATE PROCEDURE sp_get_bin_by_code(
    IN  p_bin_code VARCHAR(100),
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_by_code: BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0;
        SET p_error_code = 'DB_ERROR';
        SET p_error_message = CONCAT('sp_get_bin_by_code: ', COALESCE(@err_msg, 'Unknown error'));
    END;

    SET p_success = 0;
    SET p_error_code = NULL;
    SET p_error_message = NULL;

    SELECT b.*, bt.Type_Name AS Bin_Type_Name, bc.Category_Name AS Bin_Category_Name
    FROM bin_master b
    LEFT JOIN bin_type_master bt ON b.Bin_Type_ID = bt.Bin_Type_ID
    LEFT JOIN bin_category_master bc ON b.Bin_Category_ID = bc.Bin_Category_ID
    WHERE b.Bin_Code = p_bin_code;

    SET p_success = 1;
END;
