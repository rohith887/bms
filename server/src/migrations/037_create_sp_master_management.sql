DROP PROCEDURE IF EXISTS sp_manage_bay;
DROP PROCEDURE IF EXISTS sp_manage_tank;
DROP PROCEDURE IF EXISTS sp_manage_material;

CREATE PROCEDURE sp_manage_bay(
    IN  p_action             VARCHAR(20),
    IN  p_admin_id           INT,
    IN  p_bay_id             INT,
    IN  p_bay_code           VARCHAR(50),
    IN  p_bay_name           VARCHAR(100),
    IN  p_location_desc      VARCHAR(255),
    OUT p_success            TINYINT(1),
    OUT p_error_code         VARCHAR(100),
    OUT p_error_message      VARCHAR(500)
)
sp_mgmt_bay: BEGIN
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

    IF p_action = 'CREATE' THEN
        INSERT INTO bay_master (Bay_Code, Bay_Name, Location_Description, Created_By)
        VALUES (p_bay_code, p_bay_name, p_location_desc, p_admin_id);

        SELECT LAST_INSERT_ID() AS bay_id, p_bay_code AS bay_code;
        SET p_success = 1;
    ELSEIF p_action = 'UPDATE' THEN
        UPDATE bay_master
        SET Bay_Name = COALESCE(p_bay_name, Bay_Name),
            Location_Description = COALESCE(p_location_desc, Location_Description),
            Updated_At = NOW()
        WHERE Bay_ID = p_bay_id;

        IF ROW_COUNT() = 0 THEN
            SET p_error_code = 'NOT_FOUND';
            SET p_error_message = 'Bay not found';
            LEAVE sp_mgmt_bay;
        END IF;

        SELECT * FROM bay_master WHERE Bay_ID = p_bay_id;
        SET p_success = 1;
    ELSEIF p_action = 'DEACTIVATE' THEN
        UPDATE bay_master
        SET Is_Active = 0, Updated_At = NOW()
        WHERE Bay_ID = p_bay_id;

        IF ROW_COUNT() = 0 THEN
            SET p_error_code = 'NOT_FOUND';
            SET p_error_message = 'Bay not found';
            LEAVE sp_mgmt_bay;
        END IF;

        SET p_success = 1;
    ELSE
        SET p_error_code = 'INVALID_ACTION';
        SET p_error_message = CONCAT('Unknown action: ', p_action);
    END IF;
END;

CREATE PROCEDURE sp_manage_tank(
    IN  p_action             VARCHAR(20),
    IN  p_admin_id           INT,
    IN  p_tank_id            INT,
    IN  p_bay_id             INT,
    IN  p_tank_code          VARCHAR(50),
    IN  p_tank_name          VARCHAR(100),
    IN  p_tank_capacity      DECIMAL(10,2),
    OUT p_success            TINYINT(1),
    OUT p_error_code         VARCHAR(100),
    OUT p_error_message      VARCHAR(500)
)
sp_mgmt_tank: BEGIN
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

    IF p_action = 'CREATE' THEN
        INSERT INTO tank_master (Bay_ID, Tank_Code, Tank_Name, Tank_Capacity, Created_By)
        VALUES (p_bay_id, p_tank_code, p_tank_name, p_tank_capacity, p_admin_id);

        SELECT LAST_INSERT_ID() AS tank_id, p_tank_code AS tank_code;
        SET p_success = 1;
    ELSEIF p_action = 'UPDATE' THEN
        UPDATE tank_master
        SET Bay_ID = COALESCE(p_bay_id, Bay_ID),
            Tank_Name = COALESCE(p_tank_name, Tank_Name),
            Tank_Capacity = COALESCE(p_tank_capacity, Tank_Capacity),
            Updated_At = NOW()
        WHERE Tank_ID = p_tank_id;

        IF ROW_COUNT() = 0 THEN
            SET p_error_code = 'NOT_FOUND';
            SET p_error_message = 'Tank not found';
            LEAVE sp_mgmt_tank;
        END IF;

        SELECT * FROM tank_master WHERE Tank_ID = p_tank_id;
        SET p_success = 1;
    ELSEIF p_action = 'DEACTIVATE' THEN
        UPDATE tank_master
        SET Is_Active = 0, Updated_At = NOW()
        WHERE Tank_ID = p_tank_id;

        IF ROW_COUNT() = 0 THEN
            SET p_error_code = 'NOT_FOUND';
            SET p_error_message = 'Tank not found';
            LEAVE sp_mgmt_tank;
        END IF;

        SET p_success = 1;
    ELSE
        SET p_error_code = 'INVALID_ACTION';
        SET p_error_message = CONCAT('Unknown action: ', p_action);
    END IF;
END;

CREATE PROCEDURE sp_manage_material(
    IN  p_action             VARCHAR(20),
    IN  p_admin_id           INT,
    IN  p_material_id        INT,
    IN  p_material_code      VARCHAR(50),
    IN  p_material_name      VARCHAR(200),
    IN  p_material_category  VARCHAR(100),
    IN  p_hazard_level       VARCHAR(50),
    IN  p_temp_min           DECIMAL(10,2),
    IN  p_temp_max           DECIMAL(10,2),
    IN  p_handling_instr     TEXT,
    OUT p_success            TINYINT(1),
    OUT p_error_code         VARCHAR(100),
    OUT p_error_message      VARCHAR(500)
)
sp_mgmt_material: BEGIN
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

    IF p_action = 'CREATE' THEN
        INSERT INTO material_master (Material_Code, Material_Name, Material_Category, Hazard_Level, Temp_Min, Temp_Max, Handling_Instructions, Created_By)
        VALUES (p_material_code, p_material_name, p_material_category, p_hazard_level, p_temp_min, p_temp_max, p_handling_instr, p_admin_id);

        SELECT LAST_INSERT_ID() AS material_id, p_material_code AS material_code;
        SET p_success = 1;
    ELSEIF p_action = 'UPDATE' THEN
        UPDATE material_master
        SET Material_Name = COALESCE(p_material_name, Material_Name),
            Material_Category = COALESCE(p_material_category, Material_Category),
            Hazard_Level = COALESCE(p_hazard_level, Hazard_Level),
            Temp_Min = COALESCE(p_temp_min, Temp_Min),
            Temp_Max = COALESCE(p_temp_max, Temp_Max),
            Handling_Instructions = COALESCE(p_handling_instr, Handling_Instructions),
            Updated_At = NOW()
        WHERE Material_ID = p_material_id;

        IF ROW_COUNT() = 0 THEN
            SET p_error_code = 'NOT_FOUND';
            SET p_error_message = 'Material not found';
            LEAVE sp_mgmt_material;
        END IF;

        SELECT * FROM material_master WHERE Material_ID = p_material_id;
        SET p_success = 1;
    ELSEIF p_action = 'DEACTIVATE' THEN
        UPDATE material_master
        SET Is_Active = 0, Updated_At = NOW()
        WHERE Material_ID = p_material_id;

        IF ROW_COUNT() = 0 THEN
            SET p_error_code = 'NOT_FOUND';
            SET p_error_message = 'Material not found';
            LEAVE sp_mgmt_material;
        END IF;

        SET p_success = 1;
    ELSE
        SET p_error_code = 'INVALID_ACTION';
        SET p_error_message = CONCAT('Unknown action: ', p_action);
    END IF;
END;
