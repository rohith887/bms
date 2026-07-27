DROP PROCEDURE IF EXISTS sp_create_cycle_record;

CREATE PROCEDURE sp_create_cycle_record(
    IN  p_qa_id INT,
    OUT p_success TINYINT(1),
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_create_cycle: BEGIN
    DECLARE v_bin_id INT;
    DECLARE v_qa_completed_at DATETIME;
    DECLARE v_qa_started_at DATETIME;
    DECLARE v_cleaning_id INT;
    DECLARE v_loading_id INT;
    DECLARE v_loading_start_at DATETIME;
    DECLARE v_loading_end_at DATETIME;
    DECLARE v_cleaning_start_at DATETIME;
    DECLARE v_cleaning_end_at DATETIME;
    DECLARE v_loading_duration INT DEFAULT 0;
    DECLARE v_unloading_duration INT DEFAULT 0;
    DECLARE v_cleaning_duration INT DEFAULT 0;
    DECLARE v_qa_duration INT DEFAULT 0;
    DECLARE v_total_duration INT DEFAULT 0;
    DECLARE v_reinspections TINYINT DEFAULT 0;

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

    SELECT Bin_ID, QA_Completed_At, QA_Start_At, Cleaning_ID
    INTO v_bin_id, v_qa_completed_at, v_qa_started_at, v_cleaning_id
    FROM qa_record
    WHERE QA_ID = p_qa_id;

    IF v_bin_id IS NULL THEN
        SET p_error_code = 'NOT_FOUND';
        SET p_error_message = CONCAT('QA record not found for QA_ID=', p_qa_id);
        LEAVE sp_create_cycle;
    END IF;

    IF v_qa_completed_at IS NULL THEN
        SET p_error_code = 'DATA_INTEGRITY_ERROR';
        SET p_error_message = CONCAT('QA_Completed_At is NULL for QA_ID=', p_qa_id, '. QA must be completed before creating a cycle record.');
        LEAVE sp_create_cycle;
    END IF;

    IF v_cleaning_id IS NULL THEN
        SET p_error_code = 'NOT_FOUND';
        SET p_error_message = CONCAT('Cleaning record not found for QA_ID=', p_qa_id);
        LEAVE sp_create_cycle;
    END IF;

    SELECT Loading_ID, Cleaning_Start_At, Cleaning_Completed_At
    INTO v_loading_id, v_cleaning_start_at, v_cleaning_end_at
    FROM cleaning_record
    WHERE Cleaning_ID = v_cleaning_id;

    IF v_loading_id IS NULL THEN
        SET p_error_code = 'NOT_FOUND';
        SET p_error_message = CONCAT('Loading record not found for Cleaning_ID=', v_cleaning_id);
        LEAVE sp_create_cycle;
    END IF;

    SELECT Loading_Start_At, Loading_Completed_At
    INTO v_loading_start_at, v_loading_end_at
    FROM loading_record
    WHERE Loading_ID = v_loading_id;

    IF v_loading_start_at IS NULL THEN
        SET p_error_code = 'NOT_FOUND';
        SET p_error_message = CONCAT('Loading record not found for Loading_ID=', v_loading_id);
        LEAVE sp_create_cycle;
    END IF;

    IF EXISTS (SELECT 1 FROM cycle_record WHERE QA_ID = p_qa_id) THEN
        SET p_success = 1;
        LEAVE sp_create_cycle;
    END IF;

    SET v_loading_duration = COALESCE(TIMESTAMPDIFF(MINUTE, v_loading_start_at, v_loading_end_at), 0);
    SET v_cleaning_duration = COALESCE(TIMESTAMPDIFF(MINUTE, v_cleaning_start_at, v_cleaning_end_at), 0);
    SET v_qa_duration = COALESCE(TIMESTAMPDIFF(MINUTE, v_qa_started_at, v_qa_completed_at), 0);

    SELECT COALESCE(SUM(TIMESTAMPDIFF(MINUTE, Unloading_Start_At, Unloading_Completed_At)), 0)
    INTO v_unloading_duration
    FROM unloading_record
    WHERE Loading_ID = v_loading_id;

    SET v_total_duration = COALESCE(TIMESTAMPDIFF(MINUTE, v_loading_start_at, v_qa_completed_at), 0);

    SELECT COUNT(*)
    INTO v_reinspections
    FROM bin_history
    WHERE Bin_ID = v_bin_id
      AND New_Status = 'QA_Failed'
      AND Event_Timestamp >= v_loading_start_at
      AND Event_Timestamp <= v_qa_completed_at;

    INSERT INTO cycle_record (
        Bin_ID, QA_ID,
        Cycle_Start_At, Cycle_End_At,
        Total_Cycle_Duration_Minutes,
        Loading_Duration_Minutes,
        Unloading_Duration_Minutes,
        Cleaning_Duration_Minutes,
        QA_Duration_Minutes,
        Reinspection_Count
    ) VALUES (
        v_bin_id, p_qa_id,
        v_loading_start_at, v_qa_completed_at,
        v_total_duration,
        v_loading_duration,
        v_unloading_duration,
        v_cleaning_duration,
        v_qa_duration,
        v_reinspections
    );

    SET p_success = 1;
END
