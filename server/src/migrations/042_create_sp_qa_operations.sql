DROP PROCEDURE IF EXISTS sp_start_qa;

CREATE PROCEDURE sp_start_qa(
    IN  p_bin_id           INT,
    IN  p_user_id          INT,
    IN  p_user_role        VARCHAR(50),
    IN  p_row_version      INT,
    OUT p_success          TINYINT(1),
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_start_qa: BEGIN
    DECLARE v_qa_id INT;
    DECLARE v_cleaning_id INT;
    DECLARE v_cleaning_method VARCHAR(100);
    DECLARE v_cleaning_agent VARCHAR(100);
    DECLARE v_water_temp DECIMAL(5,1);
    DECLARE v_rinse_cycles INT;
    DECLARE v_cleaning_comments TEXT;
    DECLARE v_material_id INT;
    DECLARE v_material_name VARCHAR(200);
    DECLARE v_batch_number VARCHAR(100);
    DECLARE v_qty_loaded DECIMAL(10,2);
    DECLARE v_requires_attention TINYINT DEFAULT 0;
    DECLARE v_is_reinspection TINYINT DEFAULT 0;
    DECLARE v_current_status VARCHAR(50);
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

    SELECT Current_Status, Requires_QA_Attention
    INTO v_current_status, v_requires_attention
    FROM bin_master WHERE Bin_ID = p_bin_id;

    IF v_current_status IS NULL THEN
        SET p_error_code = 'BIN_NOT_FOUND'; SET p_error_message = 'Bin not found'; LEAVE sp_start_qa;
    END IF;

    SET v_is_reinspection = IF(v_current_status = 'Awaiting_Reinspection', 1, 0);

    SELECT cr.Cleaning_ID, cr.Cleaning_Method, cr.Cleaning_Agent,
           cr.Water_Temp_Celsius, cr.Rinse_Cycles, cr.Comments
    INTO v_cleaning_id, v_cleaning_method, v_cleaning_agent,
         v_water_temp, v_rinse_cycles, v_cleaning_comments
    FROM cleaning_record cr
    WHERE cr.Bin_ID = p_bin_id
    ORDER BY cr.Cleaning_ID DESC LIMIT 1;

    INSERT INTO qa_record (Bin_ID, Cleaning_ID, QA_Inspector_User_ID, QA_Start_At)
    VALUES (p_bin_id, v_cleaning_id, p_user_id, NOW());
    SET v_qa_id = LAST_INSERT_ID();

    UPDATE bin_master
    SET Current_Status = 'QA_In_Progress',
        Row_Version = Row_Version + 1,
        Updated_At = NOW()
    WHERE Bin_ID = p_bin_id AND Row_Version = p_row_version;
    SET v_rows_affected = ROW_COUNT();

    IF v_rows_affected = 0 THEN
        SET p_error_code = 'CONCURRENT_MODIFICATION_CONFLICT';
        SET p_error_message = 'Bin has been modified by another user';
        LEAVE sp_start_qa;
    END IF;

    SELECT lr.Material_ID, mm.Material_Name, lr.Batch_Number, lr.Quantity_Loaded
    INTO v_material_id, v_material_name, v_batch_number, v_qty_loaded
    FROM loading_record lr
    LEFT JOIN material_master mm ON mm.Material_ID = lr.Material_ID
    WHERE lr.Bin_ID = p_bin_id
    ORDER BY lr.Loading_ID DESC LIMIT 1;

    SELECT v_qa_id AS qa_id, v_cleaning_id AS Cleaning_ID,
           v_cleaning_method AS Cleaning_Method, v_cleaning_agent AS Cleaning_Agent,
           v_water_temp AS Water_Temp_Celsius, v_rinse_cycles AS Rinse_Cycles,
           v_cleaning_comments AS cleaning_comments,
           v_material_id AS Material_ID, v_material_name AS Material_Name,
           v_batch_number AS Batch_Number, v_qty_loaded AS Quantity_Loaded,
           v_requires_attention AS requires_qa_attention,
           v_is_reinspection AS is_reinspection;

    SET p_success = 1;
END;
