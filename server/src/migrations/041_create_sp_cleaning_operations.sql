DROP PROCEDURE IF EXISTS sp_start_cleaning;
DROP PROCEDURE IF EXISTS sp_complete_cleaning;

CREATE PROCEDURE sp_start_cleaning(
    IN  p_bin_id           INT,
    IN  p_user_id          INT,
    IN  p_user_role        VARCHAR(50),
    IN  p_row_version      INT,
    OUT p_success          TINYINT(1),
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_start_clean: BEGIN
    DECLARE v_cleaning_id INT;
    DECLARE v_loading_id INT;
    DECLARE v_material_id INT;
    DECLARE v_material_name VARCHAR(200);
    DECLARE v_batch_number VARCHAR(100);
    DECLARE v_qty_loaded DECIMAL(10,2);
    DECLARE v_loading_comments TEXT;
    DECLARE v_unloading_condition VARCHAR(50);
    DECLARE v_unloading_comments TEXT;
    DECLARE v_is_reinspection TINYINT DEFAULT 0;
    DECLARE v_rows_affected INT;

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

    SELECT Current_Status INTO @v_status FROM bin_master WHERE Bin_ID = p_bin_id;
    IF @v_status IS NULL THEN
        SET p_error_code = 'BIN_NOT_FOUND'; SET p_error_message = 'Bin not found'; LEAVE sp_start_clean;
    END IF;

    SET v_is_reinspection = IF(@v_status = 'Reinspection_Cleaning', 1, 0);

    INSERT INTO cleaning_record (Bin_ID, Cleaner_User_ID, Cleaning_Start_At)
    VALUES (p_bin_id, p_user_id, NOW());
    SET v_cleaning_id = LAST_INSERT_ID();
    SET v_loading_id = (SELECT Loading_ID FROM loading_record WHERE Bin_ID = p_bin_id ORDER BY Loading_ID DESC LIMIT 1);
    UPDATE cleaning_record SET Loading_ID = v_loading_id WHERE Cleaning_ID = v_cleaning_id;

    UPDATE bin_master
    SET Current_Status = 'Cleaning_In_Progress',
        Row_Version = Row_Version + 1,
        Updated_At = NOW()
    WHERE Bin_ID = p_bin_id AND Row_Version = p_row_version;
    SET v_rows_affected = ROW_COUNT();

    IF v_rows_affected = 0 THEN
        ROLLBACK;
        SET p_error_code = 'CONCURRENT_MODIFICATION_CONFLICT';
        SET p_error_message = 'Bin has been modified by another user';
        LEAVE sp_start_clean;
    END IF;

    SELECT lr.Loading_ID, lr.Material_ID, mm.Material_Name, lr.Batch_Number,
           lr.Quantity_Loaded, lr.Comments, ur.Unloading_Condition, ur.Comments
    INTO v_loading_id, v_material_id, v_material_name, v_batch_number,
         v_qty_loaded, v_loading_comments, v_unloading_condition, v_unloading_comments
    FROM loading_record lr
    LEFT JOIN material_master mm ON mm.Material_ID = lr.Material_ID
    LEFT JOIN unloading_record ur ON ur.Loading_ID = lr.Loading_ID
    WHERE lr.Bin_ID = p_bin_id
    ORDER BY lr.Loading_ID DESC
    LIMIT 1;

    SELECT v_cleaning_id AS cleaning_id, v_loading_id AS loading_id,
           v_material_id AS material_id, v_material_name AS Material_Name,
           v_batch_number AS batch_number, v_qty_loaded AS quantity_loaded,
           v_loading_comments AS loading_comments,
           v_unloading_condition AS unloading_condition,
           v_unloading_comments AS unloading_comments,
           v_is_reinspection AS is_reinspection;

    SET p_success = 1;
END;

CREATE PROCEDURE sp_complete_cleaning(
    IN  p_bin_id           INT,
    IN  p_user_id          INT,
    IN  p_user_role        VARCHAR(50),
    IN  p_method           VARCHAR(100),
    IN  p_agent            VARCHAR(100),
    IN  p_water_temp       DECIMAL(5,1),
    IN  p_rinse_cycles     INT,
    IN  p_comments         TEXT,
    IN  p_row_version      INT,
    OUT p_success          TINYINT(1),
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_complete_clean: BEGIN
    DECLARE v_cleaning_id INT;
    DECLARE v_current_status VARCHAR(50);
    DECLARE v_next_status VARCHAR(50);
    DECLARE v_rows_affected INT;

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

    SELECT Current_Status INTO v_current_status
    FROM bin_master WHERE Bin_ID = p_bin_id;

    IF v_current_status IS NULL THEN
        SET p_error_code = 'BIN_NOT_FOUND'; SET p_error_message = 'Bin not found'; LEAVE sp_complete_clean;
    END IF;

    SET v_next_status = IF(v_current_status = 'Reinspection_Cleaning', 'Awaiting_Reinspection', 'Awaiting_QA');

    UPDATE cleaning_record
    SET Cleaning_Method = p_method,
        Cleaning_Agent = p_agent,
        Water_Temp_Celsius = p_water_temp,
        Rinse_Cycles = p_rinse_cycles,
        Comments = p_comments,
        Cleaning_Completed_At = NOW()
    WHERE Bin_ID = p_bin_id AND Cleaning_Completed_At IS NULL
    ORDER BY Cleaning_ID DESC LIMIT 1;

    SET v_cleaning_id = LAST_INSERT_ID();
    IF v_cleaning_id = 0 THEN
        SELECT Cleaning_ID INTO v_cleaning_id
        FROM cleaning_record
        WHERE Bin_ID = p_bin_id ORDER BY Cleaning_ID DESC LIMIT 1;
    END IF;

    UPDATE bin_master
    SET Current_Status = v_next_status,
        Row_Version = Row_Version + 1,
        Updated_At = NOW()
    WHERE Bin_ID = p_bin_id AND Row_Version = p_row_version;
    SET v_rows_affected = ROW_COUNT();

    IF v_rows_affected = 0 THEN
        SET p_error_code = 'CONCURRENT_MODIFICATION_CONFLICT';
        SET p_error_message = 'Bin has been modified by another user';
        LEAVE sp_complete_clean;
    END IF;

    SELECT v_cleaning_id AS cleaning_id, v_next_status AS next_status;
    SET p_success = 1;
END;
