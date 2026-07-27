DROP PROCEDURE IF EXISTS sp_get_audit_log;
DROP PROCEDURE IF EXISTS sp_get_bin_lifecycle;
DROP PROCEDURE IF EXISTS sp_get_bin_history_by_number;
DROP PROCEDURE IF EXISTS sp_get_distinct_action_types;
DROP PROCEDURE IF EXISTS sp_get_distinct_actors;

-- sp_get_audit_log
CREATE PROCEDURE sp_get_audit_log(
    IN  p_actor_id INT,
    IN  p_action_type VARCHAR(100),
    IN  p_target_entity VARCHAR(200),
    IN  p_target_id INT,
    IN  p_from_date DATETIME,
    IN  p_to_date DATETIME,
    IN  p_page INT,
    IN  p_page_size INT,
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_audit_log: BEGIN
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

    SELECT a.Audit_ID, a.Event_Timestamp AS Timestamp, a.Action_Type, a.Target_Entity, a.Target_ID,
           a.Old_Value, a.New_Value, a.IP_Address, a.User_Agent, a.Actor_User_ID,
           u.Full_Name AS Actor_Full_Name
    FROM audit_log a
    LEFT JOIN user_master u ON u.User_ID = a.Actor_User_ID
    WHERE (p_actor_id IS NULL OR a.Actor_User_ID = p_actor_id)
      AND (p_action_type IS NULL OR a.Action_Type = p_action_type)
      AND (p_target_entity IS NULL OR a.Target_Entity LIKE CONCAT('%', p_target_entity, '%'))
      AND (p_target_id IS NULL OR a.Target_ID = p_target_id)
      AND (p_from_date IS NULL OR a.Event_Timestamp >= p_from_date)
      AND (p_to_date IS NULL OR a.Event_Timestamp <= p_to_date)
    ORDER BY a.Event_Timestamp DESC
    LIMIT v_page_size OFFSET v_offset;

    SELECT COUNT(*) AS cnt
    FROM audit_log a
    WHERE (p_actor_id IS NULL OR a.Actor_User_ID = p_actor_id)
      AND (p_action_type IS NULL OR a.Action_Type = p_action_type)
      AND (p_target_entity IS NULL OR a.Target_Entity LIKE CONCAT('%', p_target_entity, '%'))
      AND (p_target_id IS NULL OR a.Target_ID = p_target_id)
      AND (p_from_date IS NULL OR a.Event_Timestamp >= p_from_date)
      AND (p_to_date IS NULL OR a.Event_Timestamp <= p_to_date);

    SET p_success = 1;
END;

-- sp_get_bin_lifecycle
CREATE PROCEDURE sp_get_bin_lifecycle(
    IN  p_bin_number VARCHAR(100),
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_lifecycle: BEGIN
    DECLARE v_bin_id INT;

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

    SELECT b.Bin_ID, b.Bin_Number, b.QR_Code_Value AS Bin_Code, b.Current_Status, b.Is_Active,
           b.Capacity, b.Capacity_Unit,
           bt.Type_Name AS Bin_Type_Name, bc.Category_Name AS Bin_Category_Name,
           bay.Bay_Name AS Current_Bay, tank.Tank_Name AS Current_Tank,
           b.Created_At, b.Updated_At AS Last_Updated, b.QR_Code_Value AS QR_Image
    FROM bin_master b
    LEFT JOIN bin_type_master bt ON bt.Bin_Type_ID = b.Bin_Type_ID
    LEFT JOIN bin_category_master bc ON bc.Bin_Category_ID = b.Bin_Category_ID
    LEFT JOIN bay_master bay ON bay.Bay_ID = b.Current_Bay_ID
    LEFT JOIN tank_master tank ON tank.Tank_ID = b.Current_Tank_ID
    WHERE b.Bin_Number = p_bin_number;

    SELECT l.Loading_ID, l.Bin_ID, l.Material_ID, m.Material_Name, l.Batch_Number,
           l.Quantity_Loaded, l.Unit_Of_Measure, l.Loading_Start_At, l.Loading_Completed_At,
           l.Loader_User_ID, lu.Full_Name AS Loader_Name,
           bay.Bay_Name AS Bay_Name, tank.Tank_Name AS Tank_Name,
           l.Comments AS Loading_Remarks
    FROM loading_record l
    LEFT JOIN material_master m ON m.Material_ID = l.Material_ID
    LEFT JOIN user_master lu ON lu.User_ID = l.Loader_User_ID
    LEFT JOIN bay_master bay ON bay.Bay_ID = l.Bay_ID
    LEFT JOIN tank_master tank ON tank.Tank_ID = l.Tank_ID
    WHERE l.Bin_ID = (SELECT Bin_ID FROM bin_master WHERE Bin_Number = p_bin_number)
    ORDER BY l.Loading_ID;

    SELECT ur.Unloading_ID, ur.Loading_ID, ur.Unloading_Start_At, ur.Unloading_Completed_At,
           ur.Unloader_User_ID, uu.Full_Name AS Unloader_Name,
           ur.Quantity_Unloaded, ur.Unloading_Condition, ur.Comments AS Unloading_Remarks
    FROM unloading_record ur
    LEFT JOIN user_master uu ON uu.User_ID = ur.Unloader_User_ID
    WHERE ur.Bin_ID = (SELECT Bin_ID FROM bin_master WHERE Bin_Number = p_bin_number)
    ORDER BY ur.Unloading_ID;

    SELECT cr.Cleaning_ID, cr.Loading_ID, cr.Cleaning_Start_At, cr.Cleaning_Completed_At,
           cr.Cleaner_User_ID, cu.Full_Name AS Cleaner_Name,
           cr.Cleaning_Method, cr.Cleaning_Agent,
           cr.Water_Temp_Celsius, cr.Rinse_Cycles, cr.Comments AS Cleaning_Remarks
    FROM cleaning_record cr
    LEFT JOIN user_master cu ON cu.User_ID = cr.Cleaner_User_ID
    WHERE cr.Bin_ID = (SELECT Bin_ID FROM bin_master WHERE Bin_Number = p_bin_number)
    ORDER BY cr.Cleaning_ID;

    SELECT qr.QA_ID, qr.Cleaning_ID, qr.QA_Start_At, qr.QA_Completed_At,
           qr.QA_Inspector_User_ID, qu.Full_Name AS QA_Inspector_Name,
           qr.Overall_Result, qr.Failure_Reason, NULL AS QA_Remarks,
           qr.Visual_Inspection AS Visual_Check, qr.Residue_Check, qr.Damage_Assessment AS Damage_Check,
           qr.Odor_Check, qr.Label_Integrity AS Label_Check, qr.Seal_Integrity AS Seal_Check
    FROM qa_record qr
    LEFT JOIN user_master qu ON qu.User_ID = qr.QA_Inspector_User_ID
    WHERE qr.Bin_ID = (SELECT Bin_ID FROM bin_master WHERE Bin_Number = p_bin_number)
    ORDER BY qr.QA_ID;

    SET p_success = 1;
END;

-- sp_get_bin_history_by_number
CREATE PROCEDURE sp_get_bin_history_by_number(
    IN  p_bin_number VARCHAR(100),
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_bin_hist: BEGIN
    DECLARE v_bin_id INT;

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

    SELECT b.Bin_ID, b.Bin_Number, b.Current_Status, b.Is_Active,
           bt.Type_Name AS Bin_Type_Name
    FROM bin_master b
    LEFT JOIN bin_type_master bt ON bt.Bin_Type_ID = b.Bin_Type_ID
    WHERE b.Bin_Number = p_bin_number;

    SELECT h.History_ID, h.Event_Timestamp, h.Previous_Status, h.New_Status,
           h.Operation_Type, h.Operation_Record_ID, h.Operation_Record_Type,
           h.Remarks, h.Cycle_Number, h.Acting_User_ID,
           u.Full_Name AS Actor_Full_Name
    FROM Bin_History h
    LEFT JOIN user_master u ON u.User_ID = h.Acting_User_ID
    WHERE h.Bin_ID = (SELECT Bin_ID FROM bin_master WHERE Bin_Number = p_bin_number)
    ORDER BY h.Event_Timestamp DESC;

    SET p_success = 1;
END;

-- sp_get_distinct_action_types
CREATE PROCEDURE sp_get_distinct_action_types(
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_action_types: BEGIN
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

    SELECT DISTINCT Action_Type FROM audit_log WHERE Action_Type IS NOT NULL ORDER BY Action_Type;

    SET p_success = 1;
END;

-- sp_get_distinct_actors
CREATE PROCEDURE sp_get_distinct_actors(
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_actors: BEGIN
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

    SELECT DISTINCT u.User_ID, u.Full_Name, u.Username
    FROM user_master u
    INNER JOIN audit_log a ON a.Actor_User_ID = u.User_ID
    WHERE u.Is_Active = 1
    ORDER BY u.Full_Name;

    SET p_success = 1;
END;
