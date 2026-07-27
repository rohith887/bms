--
-- Fix: sp_get_live_operations now returns ALL operational statuses
-- (not just *\_In_Progress) so the Live Operations table can be
-- filtered by any KPI card click including Awaiting_* and QA_Failed.
--
-- Root cause: the original WHERE clause only included 4 In_Progress
-- statuses, but KPI cards define 10 filterStatus values. Clicking
-- an Awaiting_* or QA_Failed KPI produced "No bins match this filter".
--

DROP PROCEDURE IF EXISTS sp_get_live_operations;

CREATE PROCEDURE sp_get_live_operations(
    OUT p_success          TINYINT(1),
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_live: BEGIN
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

    SELECT b.Bin_ID, b.Bin_Number, b.Current_Status, b.Current_Bay_ID, b.Current_Tank_ID,
           bay.Bay_Name, tank.Tank_Name,
           lr.Material_ID, mm.Material_Name, lr.Batch_Number,
           lm.Full_Name AS Operator, lr.Loading_Start_At AS Started_At,
           CASE
               WHEN lr.Loading_Start_At IS NOT NULL
               THEN TIMESTAMPDIFF(MINUTE, lr.Loading_Start_At, NOW())
               ELSE NULL
           END AS Duration_Minutes,
           CONCAT_WS(' - ', bay.Bay_Name, tank.Tank_Name) AS Location,
           CASE b.Current_Status
               WHEN 'Loading_In_Progress'   THEN 'Loading'
               WHEN 'Unloading_In_Progress' THEN 'Unloading'
               WHEN 'Cleaning_In_Progress'  THEN 'Cleaning'
               WHEN 'QA_In_Progress'        THEN 'QA Inspection'
               WHEN 'Awaiting_Loading'      THEN 'Awaiting Loading'
               WHEN 'Awaiting_Unloading'    THEN 'Awaiting Unloading'
               WHEN 'Awaiting_Cleaning'     THEN 'Awaiting Cleaning'
               WHEN 'Awaiting_QA'           THEN 'Awaiting QA'
               WHEN 'QA_Failed'             THEN 'QA Failed'
               ELSE b.Current_Status
           END AS Current_Operation
    FROM bin_master b
    LEFT JOIN bay_master bay ON bay.Bay_ID = b.Current_Bay_ID
    LEFT JOIN tank_master tank ON tank.Tank_ID = b.Current_Tank_ID
    LEFT JOIN loading_record lr ON lr.Bin_ID = b.Bin_ID AND lr.Is_Current = 1
    LEFT JOIN material_master mm ON mm.Material_ID = lr.Material_ID
    LEFT JOIN user_master lm ON lm.User_ID = lr.Loader_User_ID
    WHERE b.Current_Status IN (
        'Awaiting_Loading','Loading_In_Progress',
        'Awaiting_Unloading','Unloading_In_Progress',
        'Awaiting_Cleaning','Cleaning_In_Progress',
        'Awaiting_QA','QA_In_Progress',
        'QA_Failed'
    )
    ORDER BY FIELD(b.Current_Status,
        'Loading_In_Progress','Unloading_In_Progress',
        'Cleaning_In_Progress','QA_In_Progress',
        'QA_Failed',
        'Awaiting_Loading','Awaiting_Unloading',
        'Awaiting_Cleaning','Awaiting_QA'),
    lr.Loading_Start_At DESC;

    SET p_success = 1;
END;
