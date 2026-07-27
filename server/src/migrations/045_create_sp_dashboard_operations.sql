DROP PROCEDURE IF EXISTS sp_generate_dashboard_metrics;
DROP PROCEDURE IF EXISTS sp_get_operator_performance_today;
DROP PROCEDURE IF EXISTS sp_get_admin_kpis;
DROP PROCEDURE IF EXISTS sp_get_admin_chart_data;
DROP PROCEDURE IF EXISTS sp_get_admin_recent_activity;
DROP PROCEDURE IF EXISTS sp_get_active_alerts_summary;
DROP PROCEDURE IF EXISTS sp_get_live_operations;
DROP PROCEDURE IF EXISTS sp_get_operator_dashboard;

CREATE PROCEDURE sp_generate_dashboard_metrics(
    IN  p_user_role        VARCHAR(50),
    OUT p_success          TINYINT(1),
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_dash_metrics: BEGIN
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
        (SELECT COUNT(*) FROM bin_master WHERE Is_Active = 1) AS total_bins,
        (SELECT COUNT(*) FROM bin_master WHERE Current_Status = 'Awaiting_Loading' AND Is_Active = 1) AS awaiting_loading,
        (SELECT COUNT(*) FROM bin_master WHERE Current_Status = 'Loading_In_Progress' AND Is_Active = 1) AS loading_in_progress,
        (SELECT COUNT(*) FROM bin_master WHERE Current_Status = 'Awaiting_Unloading' AND Is_Active = 1) AS awaiting_unloading,
        (SELECT COUNT(*) FROM bin_master WHERE Current_Status = 'Unloading_In_Progress' AND Is_Active = 1) AS unloading_in_progress,
        (SELECT COUNT(*) FROM bin_master WHERE Current_Status = 'Awaiting_Cleaning' AND Is_Active = 1) AS awaiting_cleaning,
        (SELECT COUNT(*) FROM bin_master WHERE Current_Status = 'Cleaning_In_Progress' AND Is_Active = 1) AS cleaning_in_progress,
        (SELECT COUNT(*) FROM bin_master WHERE Current_Status = 'Awaiting_QA' AND Is_Active = 1) AS awaiting_qa,
        (SELECT COUNT(*) FROM bin_master WHERE Current_Status = 'QA_In_Progress' AND Is_Active = 1) AS qa_in_progress,
        (SELECT COUNT(*) FROM bin_master WHERE Current_Status = 'QA_Failed' AND Is_Active = 1) AS qa_failed;

    SET p_success = 1;
END;

CREATE PROCEDURE sp_get_operator_performance_today(
    OUT p_success          TINYINT(1),
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_op_perf: BEGIN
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
        u.User_ID, u.Full_Name, u.Role,
        COALESCE(loads.cnt, 0) AS loading_count,
        COALESCE(unloads.cnt, 0) AS unloading_count,
        COALESCE(cleans.cnt, 0) AS cleaning_count,
        COALESCE(qas.cnt, 0) AS qa_count,
        COALESCE(loads.cnt, 0) + COALESCE(unloads.cnt, 0) +
        COALESCE(cleans.cnt, 0) + COALESCE(qas.cnt, 0) AS total_ops,
        COALESCE(loads.total_minutes, 0) + COALESCE(unloads.total_minutes, 0) +
        COALESCE(cleans.total_minutes, 0) + COALESCE(qas.total_minutes, 0) AS total_minutes
    FROM user_master u
    LEFT JOIN (SELECT Loader_User_ID, COUNT(*) AS cnt, COALESCE(SUM(TIMESTAMPDIFF(MINUTE, Loading_Start_At, Loading_Completed_At)), 0) AS total_minutes FROM loading_record WHERE DATE(Loading_Completed_At) = CURDATE() GROUP BY Loader_User_ID) loads ON loads.Loader_User_ID = u.User_ID
    LEFT JOIN (SELECT Unloader_User_ID, COUNT(*) AS cnt, COALESCE(SUM(TIMESTAMPDIFF(MINUTE, Unloading_Start_At, Unloading_Completed_At)), 0) AS total_minutes FROM unloading_record WHERE DATE(Unloading_Completed_At) = CURDATE() GROUP BY Unloader_User_ID) unloads ON unloads.Unloader_User_ID = u.User_ID
    LEFT JOIN (SELECT Cleaner_User_ID, COUNT(*) AS cnt, COALESCE(SUM(TIMESTAMPDIFF(MINUTE, Cleaning_Start_At, Cleaning_Completed_At)), 0) AS total_minutes FROM cleaning_record WHERE DATE(Cleaning_Completed_At) = CURDATE() GROUP BY Cleaner_User_ID) cleans ON cleans.Cleaner_User_ID = u.User_ID
    LEFT JOIN (SELECT QA_Inspector_User_ID, COUNT(*) AS cnt, COALESCE(SUM(TIMESTAMPDIFF(MINUTE, QA_Start_At, QA_Completed_At)), 0) AS total_minutes FROM qa_record WHERE DATE(QA_Completed_At) = CURDATE() GROUP BY QA_Inspector_User_ID) qas ON qas.QA_Inspector_User_ID = u.User_ID
    WHERE u.Is_Active = 1
    HAVING total_ops > 0
    ORDER BY total_ops DESC;

    SET p_success = 1;
END;

CREATE PROCEDURE sp_get_admin_kpis(
    OUT p_success          TINYINT(1),
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_admin_kpis: BEGIN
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
        (SELECT COUNT(*) FROM bin_master WHERE Is_Active = 1) AS total_bins,
        (SELECT COUNT(*) FROM bin_master WHERE Current_Status IN ('Loading_In_Progress','Unloading_In_Progress','Cleaning_In_Progress','QA_In_Progress') AND Is_Active = 1) AS active_operations,
        (SELECT COUNT(*) FROM loading_record WHERE DATE(Loading_Completed_At) = CURDATE()) AS loads_today,
        (SELECT COUNT(*) FROM unloading_record WHERE DATE(Unloading_Completed_At) = CURDATE()) AS unloads_today,
        (SELECT COUNT(*) FROM cleaning_record WHERE DATE(Cleaning_Completed_At) = CURDATE()) AS cleans_today,
        (SELECT COUNT(*) FROM qa_record WHERE DATE(QA_Completed_At) = CURDATE()) AS qa_today,
        (SELECT COUNT(*) FROM alert_log WHERE Resolved_At IS NULL) AS active_alerts;

    SET p_success = 1;
END;

CREATE PROCEDURE sp_get_admin_chart_data(
    OUT p_success          TINYINT(1),
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_chart_data: BEGIN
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
        DATE(Loading_Completed_At) AS op_date,
        COUNT(*) AS loading_count,
        0 AS unloading_count, 0 AS cleaning_count, 0 AS qa_count
    FROM loading_record
    WHERE Loading_Completed_At >= DATE_SUB(CURDATE(), INTERVAL 14 DAY)
    GROUP BY DATE(Loading_Completed_At)
    UNION ALL
    SELECT
        DATE(Unloading_Completed_At) AS op_date,
        0, COUNT(*), 0, 0
    FROM unloading_record
    WHERE Unloading_Completed_At >= DATE_SUB(CURDATE(), INTERVAL 14 DAY)
    GROUP BY DATE(Unloading_Completed_At)
    UNION ALL
    SELECT
        DATE(Cleaning_Completed_At) AS op_date,
        0, 0, COUNT(*), 0
    FROM cleaning_record
    WHERE Cleaning_Completed_At >= DATE_SUB(CURDATE(), INTERVAL 14 DAY)
    GROUP BY DATE(Cleaning_Completed_At)
    UNION ALL
    SELECT
        DATE(QA_Completed_At) AS op_date,
        0, 0, 0, COUNT(*)
    FROM qa_record
    WHERE QA_Completed_At >= DATE_SUB(CURDATE(), INTERVAL 14 DAY)
    GROUP BY DATE(QA_Completed_At);

    SELECT
        DATE(QA_Completed_At) AS qa_date,
        SUM(CASE WHEN Overall_Result = 'PASS' THEN 1 ELSE 0 END) AS pass_count,
        SUM(CASE WHEN Overall_Result = 'FAIL' THEN 1 ELSE 0 END) AS fail_count,
        COUNT(*) AS total_count,
        ROUND(SUM(CASE WHEN Overall_Result = 'PASS' THEN 1 ELSE 0 END) / COUNT(*) * 100, 1) AS pass_rate
    FROM qa_record
    WHERE QA_Completed_At >= DATE_SUB(CURDATE(), INTERVAL 14 DAY)
    GROUP BY DATE(QA_Completed_At)
    ORDER BY qa_date;

    SET p_success = 1;
END;

CREATE PROCEDURE sp_get_admin_recent_activity(
    OUT p_success          TINYINT(1),
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_recent: BEGIN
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

    SELECT a.Event_Timestamp, a.Action_Type, a.Target_Entity, a.Target_ID,
           a.Actor_User_ID, u.Full_Name AS Actor_Name,
           CASE 
               WHEN a.Target_Entity = 'bin_master' THEN (SELECT Bin_Number FROM bin_master WHERE Bin_ID = a.Target_ID)
               ELSE NULL
           END AS Bin_Number,
           a.Audit_ID
    FROM audit_log a
    LEFT JOIN user_master u ON u.User_ID = a.Actor_User_ID
    WHERE a.Target_Entity = 'bin_master'  -- Only show bin-related activities
    ORDER BY a.Event_Timestamp DESC
    LIMIT 25;

    SET p_success = 1;
END;

CREATE PROCEDURE sp_get_active_alerts_summary(
    OUT p_success          TINYINT(1),
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_alerts: BEGIN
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

    SELECT Alert_Type, Severity, COUNT(*) AS count
    FROM alert_log
    WHERE Resolved_At IS NULL
    GROUP BY Alert_Type, Severity
    ORDER BY FIELD(Severity, 'Critical', 'High', 'Warning', 'Info'), count DESC;

    SET p_success = 1;
END;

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
           TIMESTAMPDIFF(MINUTE, lr.Loading_Start_At, NOW()) AS Duration_Minutes,
           CONCAT_WS(' - ', bay.Bay_Name, tank.Tank_Name) AS Location,
           CASE b.Current_Status
               WHEN 'Loading_In_Progress' THEN 'Loading'
               WHEN 'Unloading_In_Progress' THEN 'Unloading'
               WHEN 'Cleaning_In_Progress' THEN 'Cleaning'
               WHEN 'QA_In_Progress' THEN 'QA'
               ELSE b.Current_Status
           END AS Current_Operation
    FROM bin_master b
    LEFT JOIN bay_master bay ON bay.Bay_ID = b.Current_Bay_ID
    LEFT JOIN tank_master tank ON tank.Tank_ID = b.Current_Tank_ID
    LEFT JOIN loading_record lr ON lr.Bin_ID = b.Bin_ID AND lr.Is_Current = 1
    LEFT JOIN material_master mm ON mm.Material_ID = lr.Material_ID
    LEFT JOIN user_master lm ON lm.User_ID = lr.Loader_User_ID
    WHERE b.Current_Status IN ('Loading_In_Progress','Unloading_In_Progress','Cleaning_In_Progress','QA_In_Progress')
    ORDER BY lr.Loading_Start_At DESC;

    SET p_success = 1;
END;

CREATE PROCEDURE sp_get_operator_dashboard(
    IN  p_user_id          INT,
    IN  p_user_role        VARCHAR(50),
    OUT p_success          TINYINT(1),
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_op_dash: BEGIN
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
        (SELECT COUNT(*) FROM bin_master WHERE Current_Status = 'Awaiting_Loading' AND Is_Active = 1) AS awaiting_loading,
        (SELECT COUNT(*) FROM bin_master WHERE Current_Status = 'Awaiting_Unloading' AND Is_Active = 1) AS awaiting_unloading,
        (SELECT COUNT(*) FROM bin_master WHERE Current_Status = 'Awaiting_Cleaning' AND Is_Active = 1) AS awaiting_cleaning,
        (SELECT COUNT(*) FROM bin_master WHERE Current_Status = 'Awaiting_QA' AND Is_Active = 1) AS awaiting_qa,
        (SELECT COUNT(*) FROM bin_master WHERE Current_Status = 'Awaiting_Reinspection' AND Is_Active = 1) AS awaiting_reinspection;

    SELECT b.Bin_ID, b.Bin_Number, b.Current_Status, b.Row_Version,
           bay.Bay_Name, tank.Tank_Name,
           lr.Material_ID, mm.Material_Name, lr.Batch_Number,
           lr.Quantity_Loaded, lr.Unit_Of_Measure
    FROM bin_master b
    LEFT JOIN bay_master bay ON bay.Bay_ID = b.Current_Bay_ID
    LEFT JOIN tank_master tank ON tank.Tank_ID = b.Current_Tank_ID
    LEFT JOIN loading_record lr ON lr.Bin_ID = b.Bin_ID AND lr.Is_Current = 1
    LEFT JOIN material_master mm ON mm.Material_ID = lr.Material_ID
    WHERE b.Current_Status IN ('Awaiting_Loading','Awaiting_Unloading','Awaiting_Cleaning','Awaiting_QA','Awaiting_Reinspection')
      AND b.Is_Active = 1
    ORDER BY FIELD(b.Current_Status, 'Awaiting_Reinspection','Awaiting_QA','Awaiting_Cleaning','Awaiting_Unloading','Awaiting_Loading'), b.Updated_At ASC;

    SELECT Event_Timestamp AS op_date, Action_Type, Target_Entity, Target_ID
    FROM audit_log WHERE Actor_User_ID = p_user_id
    ORDER BY Event_Timestamp DESC LIMIT 20;

    SELECT
        DATE(Loading_Completed_At) AS op_date, COUNT(*) AS op_count,
        COALESCE(SUM(TIMESTAMPDIFF(MINUTE, Loading_Start_At, Loading_Completed_At)), 0) AS total_duration_minutes
    FROM loading_record WHERE Loader_User_ID = p_user_id AND Loading_Completed_At >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
    GROUP BY DATE(Loading_Completed_At)
    UNION ALL
    SELECT DATE(Unloading_Completed_At), COUNT(*), COALESCE(SUM(TIMESTAMPDIFF(MINUTE, Unloading_Start_At, Unloading_Completed_At)), 0)
    FROM unloading_record WHERE Unloader_User_ID = p_user_id AND Unloading_Completed_At >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
    GROUP BY DATE(Unloading_Completed_At)
    UNION ALL
    SELECT DATE(Cleaning_Completed_At), COUNT(*), COALESCE(SUM(TIMESTAMPDIFF(MINUTE, Cleaning_Start_At, Cleaning_Completed_At)), 0)
    FROM cleaning_record WHERE Cleaner_User_ID = p_user_id AND Cleaning_Completed_At >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
    GROUP BY DATE(Cleaning_Completed_At)
    UNION ALL
    SELECT DATE(QA_Completed_At), COUNT(*), COALESCE(SUM(TIMESTAMPDIFF(MINUTE, QA_Start_At, QA_Completed_At)), 0)
    FROM qa_record WHERE QA_Inspector_User_ID = p_user_id AND QA_Completed_At >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
    GROUP BY DATE(QA_Completed_At);

    SELECT DAYNAME(Event_Timestamp) AS day_name,
           DATE(Event_Timestamp) AS day_date,
           COUNT(*) AS activity_count
    FROM audit_log WHERE Actor_User_ID = p_user_id AND Event_Timestamp >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
    GROUP BY DAYNAME(Event_Timestamp), DATE(Event_Timestamp)
    ORDER BY day_date;

    SELECT COUNT(*) AS current_month_count
    FROM audit_log WHERE Actor_User_ID = p_user_id AND MONTH(Event_Timestamp) = MONTH(CURDATE()) AND YEAR(Event_Timestamp) = YEAR(CURDATE())
    UNION ALL
    SELECT COUNT(*) FROM audit_log WHERE Actor_User_ID = p_user_id AND MONTH(Event_Timestamp) = MONTH(DATE_SUB(CURDATE(), INTERVAL 1 MONTH)) AND YEAR(Event_Timestamp) = YEAR(DATE_SUB(CURDATE(), INTERVAL 1 MONTH));

    SELECT Event_Timestamp, Action_Type, Target_Entity
    FROM audit_log WHERE Actor_User_ID = p_user_id
    ORDER BY Event_Timestamp DESC LIMIT 15;

    SELECT
        COALESCE(MIN(duration), 0) AS fastest_op_minutes,
        COALESCE(MAX(duration), 0) AS slowest_op_minutes,
        COALESCE(ROUND(AVG(duration)), 0) AS avg_duration_minutes,
        COALESCE(SUM(duration), 0) AS total_working_minutes
    FROM (
        SELECT TIMESTAMPDIFF(MINUTE, Loading_Start_At, Loading_Completed_At) AS duration FROM loading_record WHERE Loader_User_ID = p_user_id AND DATE(Loading_Completed_At) = CURDATE()
        UNION ALL
        SELECT TIMESTAMPDIFF(MINUTE, Unloading_Start_At, Unloading_Completed_At) FROM unloading_record WHERE Unloader_User_ID = p_user_id AND DATE(Unloading_Completed_At) = CURDATE()
        UNION ALL
        SELECT TIMESTAMPDIFF(MINUTE, Cleaning_Start_At, Cleaning_Completed_At) FROM cleaning_record WHERE Cleaner_User_ID = p_user_id AND DATE(Cleaning_Completed_At) = CURDATE()
        UNION ALL
        SELECT TIMESTAMPDIFF(MINUTE, QA_Start_At, QA_Completed_At) FROM qa_record WHERE QA_Inspector_User_ID = p_user_id AND DATE(QA_Completed_At) = CURDATE()
    ) durations;

    SELECT Alert_ID, Alert_Type, Alert_Message, Severity, Bin_ID, Created_At
    FROM alert_log WHERE (Bin_ID IN (SELECT Bin_ID FROM bin_master WHERE Current_Status IN ('Awaiting_Loading','Awaiting_Unloading','Awaiting_Cleaning','Awaiting_QA','Awaiting_Reinspection')) OR Alert_Type = 'WORKFLOW_EXCEPTION')
    AND Resolved_At IS NULL
    ORDER BY FIELD(Severity, 'Critical','High','Warning','Info'), Created_At DESC
    LIMIT 20;

    SELECT
        COUNT(*) AS today_count,
        (SELECT COUNT(*) FROM audit_log WHERE Actor_User_ID = p_user_id AND DATE(Event_Timestamp) = DATE_SUB(CURDATE(), INTERVAL 1 DAY)) AS yesterday_count,
        CASE WHEN (SELECT COUNT(*) FROM audit_log WHERE Actor_User_ID = p_user_id AND DATE(Event_Timestamp) = DATE_SUB(CURDATE(), INTERVAL 1 DAY)) > 0
             THEN ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM audit_log WHERE Actor_User_ID = p_user_id AND DATE(Event_Timestamp) = DATE_SUB(CURDATE(), INTERVAL 1 DAY)), 1)
             ELSE 100.0 END AS completion_rate
    FROM audit_log WHERE Actor_User_ID = p_user_id AND DATE(Event_Timestamp) = CURDATE();

    SET p_success = 1;
END;
