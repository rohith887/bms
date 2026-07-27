DROP PROCEDURE IF EXISTS sp_complete_qa;

CREATE DEFINER=`binmanager`@`172.16.%.%` PROCEDURE `sp_complete_qa`(
    IN  p_bin_id INT, IN p_user_id INT, IN p_user_role VARCHAR(50),
    IN  p_visual ENUM('Pass','Fail'), IN p_visual_notes VARCHAR(500),
    IN  p_residue ENUM('Pass','Fail'), IN p_residue_notes VARCHAR(500),
    IN  p_damage ENUM('Pass','Fail'), IN p_damage_notes VARCHAR(500),
    IN  p_odor ENUM('Pass','Fail'), IN p_odor_notes VARCHAR(500),
    IN  p_label ENUM('Pass','Fail'), IN p_label_notes VARCHAR(500),
    IN  p_seal ENUM('Pass','Fail'), IN p_seal_notes VARCHAR(500),
    IN  p_overall_result ENUM('PASS','FAIL'), IN p_failure_reason VARCHAR(1000),
    IN  p_row_version INT,
    OUT p_success TINYINT(1), OUT p_error_code VARCHAR(100), OUT p_error_message VARCHAR(500)
)
sp_complete: BEGIN
    DECLARE v_is_reinspection TINYINT DEFAULT 0;
    DECLARE v_fail_count INT DEFAULT 0; DECLARE v_cleaning_id INT; DECLARE v_qa_id INT;
    DECLARE v_rows_affected INT; DECLARE v_final_status VARCHAR(50);

    SET p_success=0; SET p_error_code=NULL; SET p_error_message=NULL;
    IF p_overall_result='FAIL' AND (p_failure_reason IS NULL OR CHAR_LENGTH(p_failure_reason)<20) THEN
        SET p_error_code='VALIDATION_ERROR'; SET p_error_message='Failure reason is required (minimum 20 characters)'; LEAVE sp_complete;
    END IF;

    SELECT Cleaning_ID INTO v_cleaning_id FROM cleaning_record WHERE Bin_ID=p_bin_id ORDER BY Cleaning_ID DESC LIMIT 1;
    IF v_cleaning_id IS NULL THEN SET p_error_code='NOT_FOUND'; SET p_error_message='No cleaning record found'; LEAVE sp_complete; END IF;

    SELECT EXISTS(SELECT 1 FROM bin_history WHERE Bin_ID=p_bin_id AND Previous_Status='Reinspection_Cleaning') INTO v_is_reinspection;

    IF p_overall_result='PASS' THEN
        SET v_final_status='Awaiting_Loading';
        CALL sp_validate_workflow_transition(p_bin_id,'QA_In_Progress','QA_Passed',p_user_role,p_row_version,
            @_v1,@_ec1,@_em1);
        SELECT @_v1 INTO p_success; SELECT @_ec1 INTO p_error_code; SELECT @_em1 INTO p_error_message;
        IF p_success=0 THEN LEAVE sp_complete; END IF;
    ELSE
        SET v_final_status='Reinspection_Cleaning';
        CALL sp_validate_workflow_transition(p_bin_id,'QA_In_Progress','QA_Failed',p_user_role,p_row_version,
            @_v1,@_ec1,@_em1);
        SELECT @_v1 INTO p_success; SELECT @_ec1 INTO p_error_code; SELECT @_em1 INTO p_error_message;
        IF p_success=0 THEN LEAVE sp_complete; END IF;
    END IF;

    START TRANSACTION;

    IF p_overall_result='FAIL' THEN
        SELECT Consecutive_Fail_Count+1 INTO v_fail_count FROM bin_master WHERE Bin_ID=p_bin_id;
        IF v_fail_count>=3 THEN
            ROLLBACK; SET p_error_code='ADMIN_REVIEW_REQUIRED'; SET p_error_message='Bin requires Administrator review after 3+ consecutive QA failures'; LEAVE sp_complete;
        END IF;
    ELSE
        SET v_fail_count=0;
    END IF;

    INSERT INTO qa_record(Bin_ID,Cleaning_ID,QA_Inspector_User_ID,
        Visual_Inspection,Visual_Notes,Residue_Check,Residue_Notes,
        Damage_Assessment,Damage_Notes,Odor_Check,Odor_Notes,
        Label_Integrity,Label_Notes,Seal_Integrity,Seal_Notes,
        Overall_Result,Failure_Reason,Is_Reinspection,QA_Start_At,
        QA_Completed_At)
    VALUES(p_bin_id,v_cleaning_id,p_user_id,
        p_visual,p_visual_notes,p_residue,p_residue_notes,
        p_damage,p_damage_notes,p_odor,p_odor_notes,
        p_label,p_label_notes,p_seal,p_seal_notes,
        p_overall_result,p_failure_reason,v_is_reinspection,NOW(),
        NOW());
    SET v_qa_id=LAST_INSERT_ID();

    UPDATE bin_master SET Current_Status=v_final_status, Row_Version=Row_Version+1,
        Consecutive_Fail_Count=v_fail_count,
        Last_QA_Date=IF(p_overall_result='PASS',NOW(),Last_QA_Date),
        Requires_QA_Attention=0
    WHERE Bin_ID=p_bin_id AND Row_Version=p_row_version;
    SET v_rows_affected=ROW_COUNT();
    IF v_rows_affected=0 THEN ROLLBACK; SET p_error_code='CONCURRENT_MODIFICATION_CONFLICT'; LEAVE sp_complete; END IF;

    CALL sp_release_lock(p_bin_id,p_user_id,@_lock_ok,@_lock_ec,@_lock_em);
    CALL sp_insert_bin_history(p_bin_id,'QA_In_Progress',v_final_status,p_user_id,'COMPLETE_QA',v_qa_id,'QA_Record',
        IF(p_overall_result='PASS','QA Passed','QA Failed'),NULL,@_hist_ok,@_hist_ec,@_hist_em);
    CALL sp_insert_audit_log(p_user_id,'COMPLETE_QA','bin_master',p_bin_id,
        CONCAT('"QA_In_Progress"'),CONCAT('"',v_final_status,'"'),NULL,NULL,@_aud_ok,@_aud_ec,@_aud_em);

    SET p_success=1;
    SELECT v_qa_id AS qa_id, v_final_status AS final_status;
    COMMIT;

    IF p_overall_result = 'PASS' THEN
        CALL sp_create_cycle_record(v_qa_id, @_cyc_ok, @_cyc_ec, @_cyc_em);
        IF @_cyc_ok = 0 THEN
            CALL sp_insert_audit_log(p_user_id, 'CYCLE_CREATE_FAILED', 'cycle_record', p_bin_id,
                JSON_OBJECT('qa_id', v_qa_id),
                JSON_OBJECT('error_code', @_cyc_ec, 'error_message', @_cyc_em),
                NULL, NULL, @_aud2_ok, @_aud2_ec, @_aud2_em);
        END IF;
    END IF;
END
