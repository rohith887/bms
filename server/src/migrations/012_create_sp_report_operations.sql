DROP PROCEDURE IF EXISTS sp_get_exceptions;

-- sp_get_exceptions
CREATE PROCEDURE sp_get_exceptions(
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_exceptions: BEGIN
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

    SELECT * FROM (
        (SELECT
            'QA Failure' AS Exception_Type,
            b.Bin_Number,
            COALESCE(qr.Failure_Reason, 'No reason provided') AS Details,
            qr.QA_Completed_At AS Timestamp,
            'Open' AS Status,
            COALESCE(u.Full_Name, 'Unassigned') AS Assigned_To
        FROM qa_record qr
        JOIN bin_master b ON b.Bin_ID = qr.Bin_ID
        LEFT JOIN user_master u ON u.User_ID = qr.QA_Inspector_User_ID
        WHERE qr.Overall_Result = 'FAIL'
        ORDER BY qr.QA_Completed_At DESC
        LIMIT 100)

        UNION ALL

        (SELECT
            'Reinspection' AS Exception_Type,
            b.Bin_Number,
            'Cleaning in progress' AS Details,
            cr.Cleaning_Start_At AS Timestamp,
            'In Progress' AS Status,
            COALESCE(u.Full_Name, 'Unassigned') AS Assigned_To
        FROM cleaning_record cr
        JOIN bin_master b ON b.Bin_ID = cr.Bin_ID
        LEFT JOIN user_master u ON u.User_ID = cr.Cleaner_User_ID
        WHERE cr.Cleaning_Completed_At IS NULL
        ORDER BY cr.Cleaning_Start_At DESC
        LIMIT 50)

        UNION ALL

        (SELECT
            'Overdue Operation' AS Exception_Type,
            b.Bin_Number,
            'Loading exceeded 24 hours' AS Details,
            lr.Loading_Start_At AS Timestamp,
            'Overdue' AS Status,
            COALESCE(u.Full_Name, 'Unassigned') AS Assigned_To
        FROM loading_record lr
        JOIN bin_master b ON b.Bin_ID = lr.Bin_ID
        LEFT JOIN user_master u ON u.User_ID = lr.Loader_User_ID
        WHERE lr.Loading_Completed_At IS NULL AND lr.Loading_Start_At < DATE_SUB(NOW(), INTERVAL 24 HOUR)
        ORDER BY lr.Loading_Start_At ASC
        LIMIT 50)

        UNION ALL

        (SELECT
            'Overdue Operation' AS Exception_Type,
            b.Bin_Number,
            'Unloading exceeded 24 hours' AS Details,
            ur.Unloading_Start_At AS Timestamp,
            'Overdue' AS Status,
            COALESCE(u.Full_Name, 'Unassigned') AS Assigned_To
        FROM unloading_record ur
        JOIN bin_master b ON b.Bin_ID = ur.Bin_ID
        LEFT JOIN user_master u ON u.User_ID = ur.Unloader_User_ID
        WHERE ur.Unloading_Completed_At IS NULL AND ur.Unloading_Start_At < DATE_SUB(NOW(), INTERVAL 24 HOUR)
        ORDER BY ur.Unloading_Start_At ASC
        LIMIT 50)

        UNION ALL

        (SELECT
            'Lock Conflict' AS Exception_Type,
            b.Bin_Number,
            CONCAT('Locked by ', COALESCE(u.Full_Name, 'Unknown'), ' (', COALESCE(l.Operation_Type, 'N/A'), ')') AS Details,
            l.Lock_Timestamp AS Timestamp,
            'Active' AS Status,
            COALESCE(u.Full_Name, 'Unknown') AS Assigned_To
        FROM lock_table l
        JOIN bin_master b ON b.Bin_ID = l.Bin_ID
        LEFT JOIN user_master u ON u.User_ID = l.Locked_By_User_ID
        ORDER BY l.Lock_Timestamp DESC
        LIMIT 50)
    ) exceptions
    ORDER BY Timestamp DESC;

    SET p_success = 1;
END;
