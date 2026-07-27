DROP PROCEDURE IF EXISTS sp_get_qa_dashboard;

CREATE PROCEDURE sp_get_qa_dashboard(
    IN  p_user_id INT,
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_qa_dash: BEGIN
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
        (SELECT COUNT(*) FROM bin_master WHERE Current_Status='Awaiting_QA' AND Is_Active=1) AS awaiting_qa,
        (SELECT COUNT(*) FROM bin_master WHERE Current_Status='QA_In_Progress' AND Is_Active=1) AS qa_in_progress,
        (SELECT COUNT(*) FROM qa_record WHERE DATE(QA_Completed_At)=CURDATE()) AS completed_today,
        (SELECT COUNT(*) FROM qa_record WHERE DATE(QA_Completed_At)=CURDATE() AND Overall_Result='FAIL') AS today_failures,
        (SELECT COUNT(*) FROM bin_master WHERE Current_Status='Awaiting_Reinspection' AND Is_Active=1) AS awaiting_reinspection;

    SELECT
        b.Bin_ID, b.Bin_Number, b.Current_Status,
        bay.Bay_ID, bay.Bay_Code,
        lr.Material_ID, mm.Material_Name, lr.Batch_Number,
        cr.Cleaning_ID, cr.Cleaning_Completed_At,
        lr.Quantity_Loaded, lr.Unit_Of_Measure
    FROM bin_master b
    LEFT JOIN bay_master bay ON bay.Bay_ID = b.Current_Bay_ID
    LEFT JOIN loading_record lr ON lr.Bin_ID = b.Bin_ID AND lr.Is_Current = 1
    LEFT JOIN material_master mm ON mm.Material_ID = lr.Material_ID
    LEFT JOIN cleaning_record cr ON cr.Bin_ID = b.Bin_ID AND cr.Cleaning_ID = (
        SELECT MAX(cr2.Cleaning_ID) FROM cleaning_record cr2 WHERE cr2.Bin_ID = b.Bin_ID
    )
    WHERE b.Current_Status IN ('Awaiting_QA', 'Awaiting_Reinspection') AND b.Is_Active = 1
    ORDER BY
        CASE b.Current_Status
            WHEN 'Awaiting_Reinspection' THEN 1
            WHEN 'Awaiting_QA' THEN 2
        END,
        cr.Cleaning_Completed_At ASC;

    SELECT
        qa.QA_ID, qa.Overall_Result, qa.Is_Reinspection,
        qa.QA_Start_At, qa.QA_Completed_At,
        b.Bin_Number,
        TIMESTAMPDIFF(MINUTE, qa.QA_Start_At, qa.QA_Completed_At) AS duration_minutes
    FROM qa_record qa
    JOIN bin_master b ON b.Bin_ID = qa.Bin_ID
    WHERE qa.QA_Inspector_User_ID = p_user_id AND qa.QA_Completed_At IS NOT NULL
    ORDER BY qa.QA_Completed_At DESC
    LIMIT 10;

    SET p_success = 1;
END;
