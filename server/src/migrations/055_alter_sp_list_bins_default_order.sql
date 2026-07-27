-- ============================================================
-- Migration 055: Change sp_list_bins default ordering
-- 
-- Reason: Bin Master page should show newest registered bins
-- first by default (Created_At DESC) instead of Bin Code order.
--
-- This migration drops and recreates sp_list_bins with the
-- updated default ORDER BY clause.
-- ============================================================

DROP PROCEDURE IF EXISTS sp_list_bins;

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
