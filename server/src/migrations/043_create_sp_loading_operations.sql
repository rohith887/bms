DROP PROCEDURE IF EXISTS sp_insert_loading_record;

CREATE PROCEDURE sp_insert_loading_record(
    IN  p_bin_id                INT,
    IN  p_user_id               INT,
    IN  p_bay_id                INT,
    IN  p_tank_id               INT,
    IN  p_material_id           INT,
    IN  p_quantity_loaded       DECIMAL(10,2),
    IN  p_unit_of_measure       VARCHAR(20),
    IN  p_batch_number          VARCHAR(100),
    IN  p_expected_unloading_date DATE,
    IN  p_loading_start_at      DATETIME,
    IN  p_comments              TEXT,
    OUT p_success               TINYINT(1),
    OUT p_error_code            VARCHAR(100),
    OUT p_error_message         VARCHAR(500)
)
sp_ins_loading: BEGIN
    DECLARE v_loading_id INT;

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

    INSERT INTO loading_record (
        Bin_ID, Bay_ID, Tank_ID, Material_ID,
        Loader_User_ID, Quantity_Loaded, Unit_Of_Measure,
        Batch_Number, Expected_Unloading_Date,
        Loading_Start_At, Loading_Completed_At,
        Comments, Is_Current
    ) VALUES (
        p_bin_id, p_bay_id, p_tank_id, p_material_id,
        p_user_id, p_quantity_loaded, p_unit_of_measure,
        p_batch_number, p_expected_unloading_date,
        COALESCE(p_loading_start_at, NOW()), NOW(),
        p_comments, 1
    );

    SET v_loading_id = LAST_INSERT_ID();

    UPDATE loading_record SET Is_Current = 0
    WHERE Bin_ID = p_bin_id AND Loading_ID != v_loading_id;

    SELECT v_loading_id AS loading_id;
    SET p_success = 1;
END;

DROP PROCEDURE IF EXISTS sp_insert_unloading_record;

CREATE PROCEDURE sp_insert_unloading_record(
    IN  p_bin_id                INT,
    IN  p_loading_id            INT,
    IN  p_user_id               INT,
    IN  p_quantity_unloaded     DECIMAL(10,2),
    IN  p_unloading_condition   VARCHAR(50),
    IN  p_unloading_start_at    DATETIME,
    IN  p_comments              TEXT,
    OUT p_success               TINYINT(1),
    OUT p_error_code            VARCHAR(100),
    OUT p_error_message         VARCHAR(500)
)
sp_ins_unloading: BEGIN
    DECLARE v_unloading_id INT;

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

    INSERT INTO unloading_record (
        Bin_ID, Loading_ID, Unloader_User_ID,
        Quantity_Unloaded, Unloading_Condition,
        Unloading_Start_At, Unloading_Completed_At,
        Comments
    ) VALUES (
        p_bin_id, p_loading_id, p_user_id,
        p_quantity_unloaded, p_unloading_condition,
        COALESCE(p_unloading_start_at, NOW()), NOW(),
        p_comments
    );

    SET v_unloading_id = LAST_INSERT_ID();

    SELECT v_unloading_id AS unloading_id;
    SET p_success = 1;
END;
