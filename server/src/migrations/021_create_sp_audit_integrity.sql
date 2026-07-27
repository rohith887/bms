DROP PROCEDURE IF EXISTS sp_insert_audit_log_with_hash;
DROP PROCEDURE IF EXISTS sp_verify_audit_chain;
DROP PROCEDURE IF EXISTS sp_get_audit_integrity_stats;
DROP PROCEDURE IF EXISTS sp_generate_audit_compliance_report;

DELIMITER $$

CREATE PROCEDURE sp_insert_audit_log_with_hash(
  IN  p_actor_user_id   INT,
  IN  p_action_type     VARCHAR(100),
  IN  p_target_entity   VARCHAR(200),
  IN  p_target_id       INT,
  IN  p_old_value       JSON,
  IN  p_new_value       JSON,
  IN  p_ip_address      VARCHAR(45),
  IN  p_user_agent      TEXT,
  OUT p_audit_id        INT,
  OUT p_success         TINYINT(1),
  OUT p_error_code      VARCHAR(100),
  OUT p_error_message   VARCHAR(500)
)
sp_insert_audit_log_with_hash: BEGIN
  DECLARE v_previous_hash VARCHAR(64) DEFAULT '0';
  DECLARE v_current_hash VARCHAR(64);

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
  SET p_audit_id = NULL;

  SELECT COALESCE(MAX(a.Current_Hash), '0') INTO v_previous_hash
  FROM audit_log a
  WHERE a.Current_Hash IS NOT NULL;

  INSERT INTO audit_log (
    Actor_User_ID, Action_Type, Target_Entity, Target_ID,
    Old_Value, New_Value, IP_Address, User_Agent, Event_Timestamp
  ) VALUES (
    p_actor_user_id, p_action_type, p_target_entity, p_target_id,
    p_old_value, p_new_value, p_ip_address, p_user_agent, NOW()
  );

  SET p_audit_id = LAST_INSERT_ID();

  SET v_current_hash = SHA2(
    CONCAT(
      v_previous_hash,
      p_audit_id,
      p_actor_user_id,
      p_action_type,
      p_target_entity,
      COALESCE(p_target_id, ''),
      COALESCE(p_old_value, ''),
      COALESCE(p_new_value, ''),
      NOW(),
      COALESCE(p_ip_address, ''),
      COALESCE(p_user_agent, '')
    ),
    256
  );

  UPDATE audit_log
  SET Previous_Hash = v_previous_hash,
      Current_Hash = v_current_hash,
      Hash_Algorithm = 'SHA-256',
      Hash_Version = 1
  WHERE Audit_ID = p_audit_id;

  SET p_success = 1;
END$$

CREATE PROCEDURE sp_verify_audit_chain(
  IN  p_audit_id        INT,
  IN  p_from_date       DATETIME,
  IN  p_to_date         DATETIME,
  IN  p_verification_id INT,
  OUT p_success         TINYINT(1),
  OUT p_error_code      VARCHAR(100),
  OUT p_error_message   VARCHAR(500)
)
sp_verify_audit_chain: BEGIN
  DECLARE v_done INT DEFAULT FALSE;
  DECLARE v_audit_id INT;
  DECLARE v_actor_user_id INT;
  DECLARE v_action_type VARCHAR(100);
  DECLARE v_target_entity VARCHAR(200);
  DECLARE v_target_id INT;
  DECLARE v_old_value JSON;
  DECLARE v_new_value JSON;
  DECLARE v_ip_address VARCHAR(45);
  DECLARE v_user_agent TEXT;
  DECLARE v_event_timestamp DATETIME;
  DECLARE v_stored_current_hash VARCHAR(64);
  DECLARE v_stored_previous_hash VARCHAR(64);
  DECLARE v_expected_hash VARCHAR(64);
  DECLARE v_previous_hash VARCHAR(64) DEFAULT '0';
  DECLARE v_records_checked INT DEFAULT 0;
  DECLARE v_broken_records INT DEFAULT 0;
  DECLARE v_started_at DATETIME DEFAULT NOW();
  DECLARE v_first_broken_id INT DEFAULT NULL;

  DECLARE cur CURSOR FOR
    SELECT Audit_ID, Actor_User_ID, Action_Type, Target_Entity, Target_ID,
           Old_Value, New_Value, IP_Address, User_Agent, Event_Timestamp,
           Current_Hash, Previous_Hash
    FROM audit_log
    WHERE (p_audit_id IS NULL OR Audit_ID = p_audit_id)
      AND (p_from_date IS NULL OR Event_Timestamp >= p_from_date)
      AND (p_to_date IS NULL OR Event_Timestamp <= p_to_date)
      AND Current_Hash IS NOT NULL
    ORDER BY Audit_ID ASC;

  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = TRUE;

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
    IF p_verification_id IS NOT NULL THEN
      UPDATE verification_history
      SET Status = 'FAILED', Error_Message = COALESCE(@err_msg, 'Unknown error'),
          Completed_At = NOW(), Duration_Sec = TIMESTAMPDIFF(SECOND, v_started_at, NOW())
      WHERE Verification_ID = p_verification_id;
    END IF;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
    SET p_error_message = COALESCE(@err_msg, 'Unknown database error');
  END;

  SET p_success = 0;
  SET p_error_code = NULL;
  SET p_error_message = NULL;

  OPEN cur;
  read_loop: LOOP
    FETCH cur INTO v_audit_id, v_actor_user_id, v_action_type, v_target_entity, v_target_id,
                    v_old_value, v_new_value, v_ip_address, v_user_agent, v_event_timestamp,
                    v_stored_current_hash, v_stored_previous_hash;
    IF v_done THEN LEAVE read_loop; END IF;

    SET v_records_checked = v_records_checked + 1;

    IF v_stored_previous_hash != v_previous_hash THEN
      SET v_broken_records = v_broken_records + 1;
      IF v_first_broken_id IS NULL THEN SET v_first_broken_id = v_audit_id; END IF;
    ELSE
      SET v_expected_hash = SHA2(
        CONCAT(
          v_previous_hash, v_audit_id, v_actor_user_id, v_action_type,
          v_target_entity, COALESCE(v_target_id, ''),
          COALESCE(v_old_value, ''), COALESCE(v_new_value, ''),
          v_event_timestamp, COALESCE(v_ip_address, ''), COALESCE(v_user_agent, '')
        ),
        256
      );

      IF v_expected_hash != v_stored_current_hash THEN
        SET v_broken_records = v_broken_records + 1;
        IF v_first_broken_id IS NULL THEN SET v_first_broken_id = v_audit_id; END IF;
      END IF;
    END IF;

    SET v_previous_hash = v_stored_current_hash;
  END LOOP;
  CLOSE cur;

  IF p_verification_id IS NOT NULL THEN
    UPDATE verification_history
    SET Status = 'COMPLETED', Completed_At = NOW(),
        Duration_Sec = TIMESTAMPDIFF(SECOND, v_started_at, NOW()),
        Records_Checked = v_records_checked,
        Broken_Records = v_broken_records
    WHERE Verification_ID = p_verification_id;
  END IF;

  SELECT v_records_checked AS records_checked,
         v_broken_records AS broken_records,
         v_first_broken_id AS first_broken_id,
         CASE WHEN v_broken_records = 0 THEN 'PASS' ELSE 'BROKEN' END AS status;

  SET p_success = 1;
END$$

CREATE PROCEDURE sp_get_audit_integrity_stats(
  OUT p_success         TINYINT(1),
  OUT p_error_code      VARCHAR(100),
  OUT p_error_message   VARCHAR(500)
)
sp_get_audit_integrity_stats: BEGIN
  DECLARE v_total_records INT;
  DECLARE v_hash_records INT;
  DECLARE v_missing_hash INT;
  DECLARE v_last_verification_id INT;
  DECLARE v_last_verification_status VARCHAR(20);
  DECLARE v_last_verification_date DATETIME;
  DECLARE v_last_broken_count INT;

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
    SET p_error_message = COALESCE(@err_msg, 'Unknown database error');
  END;

  SET p_success = 0;

  SELECT COUNT(*) INTO v_total_records FROM audit_log;
  SELECT COUNT(*) INTO v_hash_records FROM audit_log WHERE Current_Hash IS NOT NULL;
  SELECT COUNT(*) INTO v_missing_hash FROM audit_log WHERE Current_Hash IS NULL;

  SELECT Verification_ID, Status, Completed_At, Broken_Records
  INTO v_last_verification_id, v_last_verification_status, v_last_verification_date, v_last_broken_count
  FROM verification_history
  ORDER BY Verification_ID DESC
  LIMIT 1;

  SELECT v_total_records AS total_records,
         v_hash_records AS hashed_records,
         v_missing_hash AS missing_hash_records,
         COALESCE(v_last_verification_id, 0) AS last_verification_id,
         v_last_verification_status AS last_verification_status,
         v_last_verification_date AS last_verification_date,
         COALESCE(v_last_broken_count, 0) AS last_broken_count;

  SET p_success = 1;
END$$

CREATE PROCEDURE sp_generate_audit_compliance_report(
  IN  p_from_date       DATETIME,
  IN  p_to_date         DATETIME,
  OUT p_success         TINYINT(1),
  OUT p_error_code      VARCHAR(100),
  OUT p_error_message   VARCHAR(500)
)
sp_generate_audit_compliance_report: BEGIN
  DECLARE v_total INT;
  DECLARE v_hashed INT;
  DECLARE v_broken INT;
  DECLARE v_first_record_date DATETIME;
  DECLARE v_last_record_date DATETIME;
  DECLARE v_last_verification_date DATETIME;

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
    SET p_error_message = COALESCE(@err_msg, 'Unknown database error');
  END;

  SET p_success = 0;

  SELECT COUNT(*) INTO v_total
  FROM audit_log
  WHERE (p_from_date IS NULL OR Event_Timestamp >= p_from_date)
    AND (p_to_date IS NULL OR Event_Timestamp <= p_to_date);

  SELECT COUNT(*) INTO v_hashed
  FROM audit_log
  WHERE Current_Hash IS NOT NULL
    AND (p_from_date IS NULL OR Event_Timestamp >= p_from_date)
    AND (p_to_date IS NULL OR Event_Timestamp <= p_to_date);

  SELECT COALESCE(MAX(Broken_Records), 0) INTO v_broken
  FROM verification_history
  WHERE Status = 'COMPLETED'
    AND (Completed_At >= COALESCE(p_from_date, '1970-01-01') OR p_from_date IS NULL)
    AND (Completed_At <= COALESCE(p_to_date, '2099-12-31') OR p_to_date IS NULL);

  SELECT MIN(Event_Timestamp), MAX(Event_Timestamp)
  INTO v_first_record_date, v_last_record_date
  FROM audit_log
  WHERE (p_from_date IS NULL OR Event_Timestamp >= p_from_date)
    AND (p_to_date IS NULL OR Event_Timestamp <= p_to_date);

  SELECT MAX(Completed_At) INTO v_last_verification_date
  FROM verification_history WHERE Status = 'COMPLETED';

  SELECT v_total AS total_records,
         v_hashed AS hashed_records,
         (v_total - v_hashed) AS missing_hash_records,
         GREATEST(0, v_hashed - v_broken) AS verified_records,
         v_broken AS broken_records,
         CASE WHEN v_hashed > 0 THEN ROUND((GREATEST(0, v_hashed - v_broken) / v_hashed) * 100, 2) ELSE 0 END AS integrity_pct,
         v_first_record_date AS first_record_date,
         v_last_record_date AS last_record_date,
         v_last_verification_date AS last_verification_date,
         'SHA-256' AS hash_algorithm,
         NOW() AS report_generated_at;

  SET p_success = 1;
END$$

DELIMITER ;
