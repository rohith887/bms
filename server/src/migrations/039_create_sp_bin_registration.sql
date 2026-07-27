DROP PROCEDURE IF EXISTS sp_register_bin;

CREATE PROCEDURE sp_register_bin(
    IN  p_admin_id         INT,
    IN  p_bin_number       VARCHAR(100),
    IN  p_bin_code         VARCHAR(100),
    IN  p_bin_type_id      INT,
    IN  p_bin_category_id  INT,
    IN  p_capacity         DECIMAL(10,2),
    IN  p_capacity_unit    VARCHAR(20),
    OUT p_success          TINYINT(1),
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_register: BEGIN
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

    INSERT INTO bin_master (
        Bin_Number, Bin_Code, Bin_Type_ID, Bin_Category_ID,
        Capacity, Capacity_Unit, Current_Status,
        Created_By, Created_At
    ) VALUES (
        p_bin_number, p_bin_code, p_bin_type_id, p_bin_category_id,
        p_capacity, p_capacity_unit, 'Awaiting_Loading',
        p_admin_id, NOW()
    );

    SELECT LAST_INSERT_ID() AS bin_id;
    SET p_success = 1;
END;
