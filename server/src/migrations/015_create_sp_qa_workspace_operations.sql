DROP PROCEDURE IF EXISTS sp_get_qa_workspace;

CREATE PROCEDURE sp_get_qa_workspace(
    IN  p_bin_id INT,
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_qa_ws: BEGIN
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

    SELECT
        b.Bin_ID, b.Bin_Number, b.Current_Status, b.Consecutive_Fail_Count,
        b.Requires_QA_Attention, b.Row_Version, b.Overdue_Unloading,
        bay.Bay_ID, bay.Bay_Code, bay.Bay_Name,
        tank.Tank_ID, tank.Tank_Code, tank.Tank_Name,
        lr.Material_ID, mm.Material_Name, mm.Material_Code,
        mm.Material_Category, mm.Hazard_Level,
        lr.Batch_Number, lr.Quantity_Loaded, lr.Unit_Of_Measure,
        cr.Cleaning_ID, cr.Cleaning_Method, cr.Cleaning_Agent,
        cr.Cleaning_Start_At, cr.Cleaning_Completed_At,
        cr.Water_Temp_Celsius, cr.Rinse_Cycles,
        cleaner.User_ID AS Cleaner_User_ID,
        cleaner.Full_Name AS Cleaner_Name
    FROM bin_master b
    LEFT JOIN bay_master bay ON bay.Bay_ID = b.Current_Bay_ID
    LEFT JOIN tank_master tank ON tank.Tank_ID = b.Current_Tank_ID
    LEFT JOIN loading_record lr ON lr.Bin_ID = b.Bin_ID AND lr.Is_Current = 1
    LEFT JOIN material_master mm ON mm.Material_ID = lr.Material_ID
    LEFT JOIN cleaning_record cr ON cr.Bin_ID = b.Bin_ID AND cr.Cleaning_ID = (
        SELECT MAX(cr2.Cleaning_ID) FROM cleaning_record cr2 WHERE cr2.Bin_ID = b.Bin_ID
    )
    LEFT JOIN user_master cleaner ON cleaner.User_ID = cr.Cleaner_User_ID
    WHERE b.Bin_ID = p_bin_id;

    SELECT QA_ID, QA_Inspector_User_ID, QA_Start_At, QA_Completed_At,
        Overall_Result, Is_Reinspection, Failure_Reason
    FROM qa_record
    WHERE Bin_ID = p_bin_id AND QA_Completed_At IS NOT NULL
    ORDER BY QA_Completed_At DESC
    LIMIT 5;

    SET p_success = 1;
END;
