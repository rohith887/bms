-- PBLMS Migration 027: Preventive Maintenance Stored Procedures
-- ============================================================

DROP PROCEDURE IF EXISTS sp_create_pm_template;
DROP PROCEDURE IF EXISTS sp_update_pm_template;
DROP PROCEDURE IF EXISTS sp_list_pm_templates;
DROP PROCEDURE IF EXISTS sp_get_pm_template;
DROP PROCEDURE IF EXISTS sp_deactivate_pm_template;

DROP PROCEDURE IF EXISTS sp_create_pm;
DROP PROCEDURE IF EXISTS sp_get_pm;
DROP PROCEDURE IF EXISTS sp_list_pms;
DROP PROCEDURE IF EXISTS sp_submit_pm;
DROP PROCEDURE IF EXISTS sp_start_pm;
DROP PROCEDURE IF EXISTS sp_submit_pm_for_approval;
DROP PROCEDURE IF EXISTS sp_complete_pm;
DROP PROCEDURE IF EXISTS sp_reject_pm;
DROP PROCEDURE IF EXISTS sp_cancel_pm;
DROP PROCEDURE IF EXISTS sp_reopen_pm;

DROP PROCEDURE IF EXISTS sp_get_pm_dashboard_kpis;
DROP PROCEDURE IF EXISTS sp_get_pms_due;
DROP PROCEDURE IF EXISTS sp_get_equipment_pm_history;
DROP PROCEDURE IF EXISTS sp_schedule_next_pm;

DROP PROCEDURE IF EXISTS sp_add_pm_part;
DROP PROCEDURE IF EXISTS sp_remove_pm_part;
DROP PROCEDURE IF EXISTS sp_add_pm_consumable;
DROP PROCEDURE IF EXISTS sp_remove_pm_consumable;
DROP PROCEDURE IF EXISTS sp_get_pm_parts_and_consumables;

-- ============================================================
-- Template CRUD
-- ============================================================
CREATE PROCEDURE sp_create_pm_template(
  IN  p_module_type       VARCHAR(20),
  IN  p_template_name     VARCHAR(200),
  IN  p_equipment_type    VARCHAR(50),
  IN  p_activity_type     VARCHAR(20),
  IN  p_description       TEXT,
  IN  p_protocol_content  JSON,
  IN  p_effective_period  INT,
  IN  p_requires_sig      TINYINT,
  IN  p_requires_dual     TINYINT,
  IN  p_created_by        INT,
  OUT p_success           TINYINT,
  OUT p_error_code        VARCHAR(100),
  OUT p_error_message     VARCHAR(500)
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  INSERT INTO qualification_template
    (Module_Type, Template_Name, Template_Version, Is_Current, Equipment_Type, Activity_Type,
     Description, Protocol_Content, Effective_Period_Days, Requires_Signature, Requires_Dual_Approval,
     Is_Active, Created_By)
  VALUES
    ('PM', p_template_name, '1.0', 1, p_equipment_type, p_activity_type,
     p_description, p_protocol_content, p_effective_period, p_requires_sig, p_requires_dual,
     1, p_created_by);

  SELECT LAST_INSERT_ID() AS template_id;
  SET p_success = 1;
END;

CREATE PROCEDURE sp_update_pm_template(
  IN  p_template_id       INT,
  IN  p_module_type       VARCHAR(20),
  IN  p_template_name     VARCHAR(200),
  IN  p_equipment_type    VARCHAR(50),
  IN  p_activity_type     VARCHAR(20),
  IN  p_description       TEXT,
  IN  p_protocol_content  JSON,
  IN  p_effective_period  INT,
  IN  p_requires_sig      TINYINT,
  IN  p_requires_dual     TINYINT,
  IN  p_updated_by        INT,
  OUT p_success           TINYINT,
  OUT p_error_code        VARCHAR(100),
  OUT p_error_message     VARCHAR(500)
)
BEGIN
  DECLARE v_old_version VARCHAR(20);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Template_Version INTO v_old_version
  FROM qualification_template WHERE Template_ID = p_template_id;

  UPDATE qualification_template
  SET Is_Current = 0
  WHERE Template_ID = p_template_id;

  INSERT INTO qualification_template
    (Module_Type, Template_Name, Template_Version, Is_Current, Equipment_Type, Activity_Type,
     Description, Protocol_Content, Effective_Period_Days, Requires_Signature, Requires_Dual_Approval,
     Is_Active, Created_By, Updated_By)
  SELECT
    p_module_type, p_template_name,
    CAST(CAST(REPLACE(v_old_version, '.', '') AS UNSIGNED) + 1 AS CHAR) AS new_version,
    1, p_equipment_type, p_activity_type,
    p_description, p_protocol_content, p_effective_period, p_requires_sig, p_requires_dual,
    1, Created_By, p_updated_by
  FROM qualification_template
  WHERE Template_ID = p_template_id;

  SELECT LAST_INSERT_ID() AS template_id,
         CAST(CAST(REPLACE(v_old_version, '.', '') AS UNSIGNED) + 1 AS CHAR) AS template_version;
  SET p_success = 1;
END;

CREATE PROCEDURE sp_list_pm_templates(
  IN  p_module_type      VARCHAR(20),
  IN  p_equipment_type   VARCHAR(50),
  IN  p_activity_type    VARCHAR(20),
  IN  p_is_active        TINYINT,
  IN  p_search           VARCHAR(200),
  IN  p_page             INT,
  IN  p_page_size        INT,
  OUT p_success          TINYINT,
  OUT p_error_code       VARCHAR(100),
  OUT p_error_message    VARCHAR(500)
)
BEGIN
  DECLARE v_offset INT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SET v_offset = (p_page - 1) * p_page_size;

  SELECT SQL_CALC_FOUND_ROWS
    qt.Template_ID, qt.Module_Type, qt.Template_Name, qt.Template_Version,
    qt.Is_Current, qt.Equipment_Type, qt.Activity_Type, qt.Description,
    qt.Protocol_Content, qt.Effective_Period_Days, qt.Requires_Signature,
    qt.Requires_Dual_Approval, qt.Is_Active, qt.Created_By, qt.Created_At,
    qt.Updated_By, qt.Updated_At, COUNT(qtc.Criterion_ID) AS Criterion_Count
  FROM qualification_template qt
  LEFT JOIN qualification_template_criteria qtc ON qtc.Template_ID = qt.Template_ID
  WHERE qt.Module_Type = 'PM'
    AND (p_module_type IS NULL OR qt.Module_Type = p_module_type)
    AND (p_equipment_type IS NULL OR qt.Equipment_Type = p_equipment_type)
    AND (p_activity_type IS NULL OR qt.Activity_Type = p_activity_type)
    AND (p_is_active IS NULL OR qt.Is_Active = p_is_active)
    AND (p_search IS NULL OR qt.Template_Name LIKE CONCAT('%', p_search, '%'))
  GROUP BY qt.Template_ID
  ORDER BY qt.Created_At DESC
  LIMIT p_page_size OFFSET v_offset;

  SELECT FOUND_ROWS() AS total;
  SET p_success = 1;
END;

CREATE PROCEDURE sp_get_pm_template(
  IN  p_template_id   INT,
  OUT p_success       TINYINT,
  OUT p_error_code    VARCHAR(100),
  OUT p_error_message VARCHAR(500)
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT * FROM qualification_template
  WHERE Template_ID = p_template_id AND Module_Type = 'PM';

  SELECT * FROM qualification_template_criteria
  WHERE Template_ID = p_template_id
  ORDER BY Section_Name, Criterion_Order;

  SET p_success = 1;
END;

CREATE PROCEDURE sp_deactivate_pm_template(
  IN  p_template_id INT,
  IN  p_updated_by  INT,
  OUT p_success       TINYINT,
  OUT p_error_code    VARCHAR(100),
  OUT p_error_message VARCHAR(500)
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  UPDATE qualification_template
  SET Is_Active = 0, Updated_By = p_updated_by, Updated_At = NOW()
  WHERE Template_ID = p_template_id AND Module_Type = 'PM';

  SET p_success = 1;
END;

-- ============================================================
-- PM Entity Lifecycle
-- ============================================================
CREATE PROCEDURE sp_create_pm(
  IN  p_template_id           INT,
  IN  p_equipment_type        VARCHAR(50),
  IN  p_equipment_id          INT,
  IN  p_equipment_criticality VARCHAR(20),
  IN  p_title                 VARCHAR(300),
  IN  p_description           TEXT,
  IN  p_assigned_to           INT,
  IN  p_created_by            INT,
  OUT p_success               TINYINT,
  OUT p_error_code            VARCHAR(100),
  OUT p_error_message         VARCHAR(500)
)
BEGIN
  DECLARE v_activity_type VARCHAR(20);
  DECLARE v_protocol_data JSON;
  DECLARE v_pm_interval INT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Activity_Type INTO v_activity_type
  FROM qualification_template
  WHERE Template_ID = p_template_id AND Module_Type = 'PM';

  SET v_protocol_data = (
    SELECT JSON_ARRAYAGG(
      JSON_OBJECT(
        'section_name', qtc.Section_Name,
        'criterion_order', qtc.Criterion_Order,
        'description', qtc.Description,
        'expected_result', qtc.Expected_Result,
        'criterion_type', qtc.Criterion_Type,
        'lower_limit', qtc.Lower_Limit,
        'upper_limit', qtc.Upper_Limit,
        'unit_of_measure', qtc.Unit_Of_Measure,
        'reference_document', qtc.Reference_Document,
        'is_required', qtc.Is_Required
      )
    )
    FROM qualification_template_criteria qtc
    WHERE qtc.Template_ID = p_template_id
  );

  SELECT Effective_Period_Days INTO v_pm_interval
  FROM qualification_template
  WHERE Template_ID = p_template_id AND Module_Type = 'PM';

  INSERT INTO qualification
    (Template_ID, Module_Type, Activity_Type, Equipment_Type, Equipment_ID,
     Equipment_Criticality, Status, Title, Description, Scheduled_Date,
     Assigned_To, Protocol_Data, Created_By, PM_Interval_Days)
  VALUES
    (p_template_id, 'PM', COALESCE(v_activity_type, 'PM'),
     p_equipment_type, p_equipment_id, p_equipment_criticality, 'DRAFT',
     p_title, p_description, NULL, p_assigned_to, v_protocol_data,
     p_created_by, v_pm_interval);

  SELECT LAST_INSERT_ID() AS pm_id;
  SET p_success = 1;
END;

CREATE PROCEDURE sp_get_pm(
  IN  p_pm_id         INT,
  OUT p_success       TINYINT,
  OUT p_error_code    VARCHAR(100),
  OUT p_error_message VARCHAR(500)
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT q.*, qt.Template_Name, qt.Template_Version, qt.Protocol_Content AS Template_Protocol
  FROM qualification q
  JOIN qualification_template qt ON qt.Template_ID = q.Template_ID
  WHERE q.Qualification_ID = p_pm_id AND q.Module_Type = 'PM';

  SELECT
    qcr.*, qtc.Section_Name, qtc.Criterion_Order, qtc.Description AS Criterion_Description,
    qtc.Expected_Result, qtc.Criterion_Type, qtc.Lower_Limit, qtc.Upper_Limit,
    qtc.Unit_Of_Measure, qtc.Reference_Document, qtc.Is_Required
  FROM qualification_criteria_result qcr
  JOIN qualification_template_criteria qtc ON qtc.Criterion_ID = qcr.Template_Criterion_ID
  WHERE qcr.Qualification_ID = p_pm_id
  ORDER BY qtc.Section_Name, qtc.Criterion_Order;

  SELECT a.* FROM attachment a
  WHERE a.Entity_Type = 'pm' AND a.Entity_ID = p_pm_id;

  SET p_success = 1;
END;

CREATE PROCEDURE sp_list_pms(
  IN  p_equipment_type  VARCHAR(50),
  IN  p_equipment_id    INT,
  IN  p_status          VARCHAR(30),
  IN  p_activity_type   VARCHAR(20),
  IN  p_assigned_to     INT,
  IN  p_criticality     VARCHAR(20),
  IN  p_search          VARCHAR(200),
  IN  p_from_date       DATE,
  IN  p_to_date         DATE,
  IN  p_page            INT,
  IN  p_page_size       INT,
  OUT p_success         TINYINT,
  OUT p_error_code      VARCHAR(100),
  OUT p_error_message   VARCHAR(500)
)
BEGIN
  DECLARE v_offset INT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SET v_offset = (p_page - 1) * p_page_size;

  SELECT SQL_CALC_FOUND_ROWS
    q.Qualification_ID, q.Module_Type, q.Activity_Type, q.Equipment_Type, q.Equipment_ID,
    q.Equipment_Criticality, q.Status, q.Title, q.Scheduled_Date, q.Started_At,
    q.Completed_At, q.Overall_Result, q.Assigned_To, q.Technician_Notes,
    q.Downtime_Minutes, q.Maintenance_Type, q.PM_Interval_Days,
    q.Created_At, q.Updated_At,
    qt.Template_Name
  FROM qualification q
  JOIN qualification_template qt ON qt.Template_ID = q.Template_ID
  WHERE q.Module_Type = 'PM'
    AND (p_equipment_type IS NULL OR q.Equipment_Type = p_equipment_type)
    AND (p_equipment_id IS NULL OR q.Equipment_ID = p_equipment_id)
    AND (p_status IS NULL OR q.Status = p_status)
    AND (p_activity_type IS NULL OR q.Activity_Type = p_activity_type)
    AND (p_assigned_to IS NULL OR q.Assigned_To = p_assigned_to)
    AND (p_criticality IS NULL OR q.Equipment_Criticality = p_criticality)
    AND (p_search IS NULL OR q.Title LIKE CONCAT('%', p_search, '%'))
    AND (p_from_date IS NULL OR q.Created_At >= p_from_date)
    AND (p_to_date IS NULL OR q.Created_At <= p_to_date)
  ORDER BY q.Created_At DESC
  LIMIT p_page_size OFFSET v_offset;

  SELECT FOUND_ROWS() AS total;
  SET p_success = 1;
END;

-- Lifecycle transitions ----------------------------------------------------------------

CREATE PROCEDURE sp_submit_pm(
  IN  p_pm_id           INT,
  IN  p_user_id         INT,
  IN  p_scheduled_date  DATE,
  IN  p_reason          VARCHAR(500),
  IN  p_ip_address      VARCHAR(45),
  IN  p_user_agent      VARCHAR(500),
  OUT p_success         TINYINT,
  OUT p_error_code      VARCHAR(100),
  OUT p_error_message   VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM qualification
  WHERE Qualification_ID = p_pm_id AND Module_Type = 'PM';

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'PM record not found';
  ELSEIF v_status != 'DRAFT' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot submit PM in status: ', v_status);
  ELSE
    UPDATE qualification
    SET Status = 'SCHEDULED', Scheduled_Date = COALESCE(p_scheduled_date, Scheduled_Date),
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Qualification_ID = p_pm_id;
    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_start_pm(
  IN  p_pm_id           INT,
  IN  p_user_id         INT,
  IN  p_reason          VARCHAR(500),
  IN  p_ip_address      VARCHAR(45),
  IN  p_user_agent      VARCHAR(500),
  OUT p_success         TINYINT,
  OUT p_error_code      VARCHAR(100),
  OUT p_error_message   VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM qualification
  WHERE Qualification_ID = p_pm_id AND Module_Type = 'PM';

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'PM record not found';
  ELSEIF v_status != 'SCHEDULED' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot start PM in status: ', v_status);
  ELSE
    UPDATE qualification
    SET Status = 'IN_PROGRESS', Started_At = NOW(), Updated_By = p_user_id, Updated_At = NOW()
    WHERE Qualification_ID = p_pm_id;
    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_submit_pm_for_approval(
  IN  p_pm_id                INT,
  IN  p_user_id              INT,
  IN  p_electronic_signature JSON,
  IN  p_reason               VARCHAR(500),
  IN  p_ip_address           VARCHAR(45),
  IN  p_user_agent           VARCHAR(500),
  OUT p_success              TINYINT,
  OUT p_error_code           VARCHAR(100),
  OUT p_error_message        VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM qualification
  WHERE Qualification_ID = p_pm_id AND Module_Type = 'PM';

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'PM record not found';
  ELSEIF v_status != 'IN_PROGRESS' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot submit PM for approval in status: ', v_status);
  ELSE
    UPDATE qualification
    SET Status = 'PENDING_APPROVAL', Electronic_Signature = p_electronic_signature,
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Qualification_ID = p_pm_id;
    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_complete_pm(
  IN  p_pm_id               INT,
  IN  p_user_id             INT,
  IN  p_approval_request_id INT,
  IN  p_ip_address          VARCHAR(45),
  IN  p_user_agent          VARCHAR(500),
  OUT p_success             TINYINT,
  OUT p_error_code          VARCHAR(100),
  OUT p_error_message       VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM qualification
  WHERE Qualification_ID = p_pm_id AND Module_Type = 'PM';

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'PM record not found';
  ELSEIF v_status != 'PENDING_APPROVAL' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot complete PM in status: ', v_status);
  ELSE
    UPDATE qualification
    SET Status = 'COMPLETED', Completed_At = NOW(), Approval_Request_ID = p_approval_request_id,
        Verified_By = p_user_id, Updated_By = p_user_id, Updated_At = NOW()
    WHERE Qualification_ID = p_pm_id;

    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_reject_pm(
  IN  p_pm_id         INT,
  IN  p_user_id       INT,
  IN  p_reason        VARCHAR(500),
  IN  p_ip_address    VARCHAR(45),
  IN  p_user_agent    VARCHAR(500),
  OUT p_success       TINYINT,
  OUT p_error_code    VARCHAR(100),
  OUT p_error_message VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM qualification
  WHERE Qualification_ID = p_pm_id AND Module_Type = 'PM';

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'PM record not found';
  ELSEIF v_status != 'PENDING_APPROVAL' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot reject PM in status: ', v_status);
  ELSE
    UPDATE qualification
    SET Status = 'REJECTED', Overall_Result = 'FAIL',
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Qualification_ID = p_pm_id;
    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_cancel_pm(
  IN  p_pm_id         INT,
  IN  p_user_id       INT,
  IN  p_reason        VARCHAR(500),
  IN  p_ip_address    VARCHAR(45),
  IN  p_user_agent    VARCHAR(500),
  OUT p_success       TINYINT,
  OUT p_error_code    VARCHAR(100),
  OUT p_error_message VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM qualification
  WHERE Qualification_ID = p_pm_id AND Module_Type = 'PM';

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'PM record not found';
  ELSEIF v_status NOT IN ('DRAFT','SCHEDULED','IN_PROGRESS','PENDING_APPROVAL') THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot cancel PM in status: ', v_status);
  ELSE
    UPDATE qualification
    SET Status = 'CANCELLED', Updated_By = p_user_id, Updated_At = NOW()
    WHERE Qualification_ID = p_pm_id;
    SET p_success = 1;
  END IF;
END;

CREATE PROCEDURE sp_reopen_pm(
  IN  p_pm_id         INT,
  IN  p_user_id       INT,
  IN  p_reason        VARCHAR(500),
  IN  p_ip_address    VARCHAR(45),
  IN  p_user_agent    VARCHAR(500),
  OUT p_success       TINYINT,
  OUT p_error_code    VARCHAR(100),
  OUT p_error_message VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_status FROM qualification
  WHERE Qualification_ID = p_pm_id AND Module_Type = 'PM';

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'PM record not found';
  ELSEIF v_status NOT IN ('CANCELLED','REJECTED') THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot reopen PM in status: ', v_status);
  ELSE
    UPDATE qualification
    SET Status = 'DRAFT', Overall_Result = NULL,
        Updated_By = p_user_id, Updated_At = NOW()
    WHERE Qualification_ID = p_pm_id;
    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- Dashboard & Scheduling
-- ============================================================
CREATE PROCEDURE sp_get_pm_dashboard_kpis(
  OUT p_success         TINYINT,
  OUT p_error_code      VARCHAR(100),
  OUT p_error_message   VARCHAR(500)
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT
    COUNT(*) AS Total_PMs,
    SUM(CASE WHEN Status = 'DRAFT' THEN 1 ELSE 0 END) AS Draft,
    SUM(CASE WHEN Status = 'SCHEDULED' THEN 1 ELSE 0 END) AS Scheduled,
    SUM(CASE WHEN Status = 'IN_PROGRESS' THEN 1 ELSE 0 END) AS In_Progress,
    SUM(CASE WHEN Status = 'PENDING_APPROVAL' THEN 1 ELSE 0 END) AS Pending_Approval,
    SUM(CASE WHEN Status = 'COMPLETED' THEN 1 ELSE 0 END) AS Completed,
    SUM(CASE WHEN Status = 'CANCELLED' THEN 1 ELSE 0 END) AS Cancelled,
    SUM(CASE WHEN Status = 'REJECTED' THEN 1 ELSE 0 END) AS Rejected,
    SUM(CASE WHEN Status = 'SCHEDULED' AND Scheduled_Date IS NOT NULL AND Scheduled_Date < CURDATE() THEN 1 ELSE 0 END) AS Overdue,
    SUM(CASE WHEN Status = 'SCHEDULED' AND Scheduled_Date IS NOT NULL
              AND Scheduled_Date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 30 DAY)
         THEN 1 ELSE 0 END) AS Due_Within_30_Days,
    SUM(CASE WHEN Status IN ('SCHEDULED','IN_PROGRESS') AND Scheduled_Date IS NOT NULL AND Scheduled_Date < CURDATE() THEN 1 ELSE 0 END) AS Missed
  FROM qualification
  WHERE Module_Type = 'PM';

  SET p_success = 1;
END;

CREATE PROCEDURE sp_get_pms_due(
  IN  p_days_ahead  INT,
  OUT p_success     TINYINT,
  OUT p_error_code  VARCHAR(100),
  OUT p_error_message VARCHAR(500)
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT
    q.Qualification_ID, q.Module_Type, q.Activity_Type, q.Equipment_Type, q.Equipment_ID,
    q.Equipment_Criticality, q.Title, q.Status, q.Scheduled_Date, q.Assigned_To,
    q.Maintenance_Type, q.PM_Interval_Days,
    DATEDIFF(q.Scheduled_Date, CURDATE()) AS Days_Until_Due,
    qt.Template_Name,
    u.Full_Name AS Assigned_To_Name
  FROM qualification q
  JOIN qualification_template qt ON qt.Template_ID = q.Template_ID
  LEFT JOIN user_master u ON u.User_ID = q.Assigned_To
  WHERE q.Module_Type = 'PM'
    AND q.Status IN ('SCHEDULED','IN_PROGRESS')
    AND q.Scheduled_Date IS NOT NULL
    AND q.Scheduled_Date <= DATE_ADD(CURDATE(), INTERVAL p_days_ahead DAY)
  ORDER BY q.Scheduled_Date ASC;

  SET p_success = 1;
END;

CREATE PROCEDURE sp_get_equipment_pm_history(
  IN  p_equipment_type VARCHAR(50),
  IN  p_equipment_id   INT,
  OUT p_success        TINYINT,
  OUT p_error_code     VARCHAR(100),
  OUT p_error_message  VARCHAR(500)
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT q.Status, q.Activity_Type, q.Equipment_Type, q.Equipment_ID, q.Title,
         q.Scheduled_Date, q.Started_At, q.Completed_At, q.Overall_Result,
         q.Technician_Notes, q.Downtime_Minutes, q.Maintenance_Type, q.PM_Interval_Days,
         q.Created_At, q.Updated_At,
         qt.Template_Name
  FROM qualification q
  JOIN qualification_template qt ON qt.Template_ID = q.Template_ID
  WHERE q.Module_Type = 'PM'
    AND q.Equipment_Type = p_equipment_type
    AND q.Equipment_ID = p_equipment_id
  ORDER BY q.Created_At DESC;

  SET p_success = 1;
END;

CREATE PROCEDURE sp_schedule_next_pm(
  IN  p_pm_id         INT,
  IN  p_user_id       INT,
  IN  p_ip_address    VARCHAR(45),
  IN  p_user_agent    VARCHAR(500),
  OUT p_success       TINYINT,
  OUT p_error_code    VARCHAR(100),
  OUT p_error_message VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE v_template_id INT;
  DECLARE v_equip_type VARCHAR(50);
  DECLARE v_equip_id INT;
  DECLARE v_criticality VARCHAR(20);
  DECLARE v_activity_type VARCHAR(20);
  DECLARE v_interval INT;
  DECLARE v_next_date DATE;
  DECLARE v_new_id INT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT q.Status, q.Template_ID, q.Equipment_Type, q.Equipment_ID,
         q.Equipment_Criticality, q.Activity_Type, q.PM_Interval_Days
  INTO v_status, v_template_id, v_equip_type, v_equip_id,
       v_criticality, v_activity_type, v_interval
  FROM qualification q
  WHERE q.Qualification_ID = p_pm_id AND q.Module_Type = 'PM';

  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'PM record not found';
  ELSEIF v_status != 'COMPLETED' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot schedule next PM in status: ', v_status);
  ELSE
    IF v_interval IS NOT NULL AND v_interval > 0 THEN
      SET v_next_date = DATE_ADD(CURDATE(), INTERVAL v_interval DAY);
    ELSE
      SET v_next_date = NULL;
    END IF;

    IF v_next_date IS NOT NULL THEN
      INSERT INTO qualification
        (Template_ID, Module_Type, Activity_Type, Equipment_Type, Equipment_ID,
         Equipment_Criticality, Status, Title, Scheduled_Date, Created_By,
         PM_Interval_Days, Maintenance_Type)
      VALUES
        (v_template_id, 'PM', v_activity_type, v_equip_type, v_equip_id,
         v_criticality, 'SCHEDULED',
         CONCAT('Scheduled PM for equipment #', v_equip_id, ' (', v_equip_type, ')'),
         v_next_date, p_user_id, v_interval, 'PREVENTIVE');

      SET v_new_id = LAST_INSERT_ID();
      SELECT v_new_id AS new_pm_id, v_next_date AS scheduled_date;
    ELSE
      SELECT NULL AS new_pm_id, NULL AS scheduled_date;
    END IF;

    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- Parts & Consumables
-- ============================================================
CREATE PROCEDURE sp_add_pm_part(
  IN  p_pm_id         INT,
  IN  p_part_name     VARCHAR(200),
  IN  p_part_number   VARCHAR(100),
  IN  p_serial_number VARCHAR(100),
  IN  p_lot_number    VARCHAR(100),
  IN  p_quantity      DECIMAL(10,2),
  IN  p_unit          VARCHAR(50),
  IN  p_supplier      VARCHAR(200),
  IN  p_replaced      TINYINT,
  OUT p_success       TINYINT,
  OUT p_error_code    VARCHAR(100),
  OUT p_error_message VARCHAR(500)
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  INSERT INTO pm_part
    (PM_ID, Part_Name, Part_Number, Serial_Number, Lot_Number, Quantity, Unit, Supplier, Replaced)
  VALUES
    (p_pm_id, p_part_name, p_part_number, p_serial_number, p_lot_number,
     COALESCE(p_quantity, 1), p_unit, p_supplier, COALESCE(p_replaced, 1));

  SELECT LAST_INSERT_ID() AS part_id;
  SET p_success = 1;
END;

CREATE PROCEDURE sp_remove_pm_part(
  IN  p_part_id       INT,
  OUT p_success       TINYINT,
  OUT p_error_code    VARCHAR(100),
  OUT p_error_message VARCHAR(500)
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  DELETE FROM pm_part WHERE Part_ID = p_part_id;
  SET p_success = 1;
END;

CREATE PROCEDURE sp_add_pm_consumable(
  IN  p_pm_id          INT,
  IN  p_material_name  VARCHAR(200),
  IN  p_quantity       DECIMAL(10,2),
  IN  p_unit           VARCHAR(50),
  IN  p_lot_number     VARCHAR(100),
  OUT p_success        TINYINT,
  OUT p_error_code     VARCHAR(100),
  OUT p_error_message  VARCHAR(500)
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  INSERT INTO pm_consumable
    (PM_ID, Material_Name, Quantity, Unit, Lot_Number)
  VALUES
    (p_pm_id, p_material_name, p_quantity, p_unit, p_lot_number);

  SELECT LAST_INSERT_ID() AS consumable_id;
  SET p_success = 1;
END;

CREATE PROCEDURE sp_remove_pm_consumable(
  IN  p_consumable_id INT,
  OUT p_success       TINYINT,
  OUT p_error_code    VARCHAR(100),
  OUT p_error_message VARCHAR(500)
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  DELETE FROM pm_consumable WHERE Consumable_ID = p_consumable_id;
  SET p_success = 1;
END;

CREATE PROCEDURE sp_get_pm_parts_and_consumables(
  IN  p_pm_id         INT,
  OUT p_success       TINYINT,
  OUT p_error_code    VARCHAR(100),
  OUT p_error_message VARCHAR(500)
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0;
    SET p_error_code = 'DB_ERROR';
  END;

  SELECT Part_ID, PM_ID, Part_Name, Part_Number, Serial_Number, Lot_Number,
         Quantity, Unit, Supplier, Replaced, Created_At
  FROM pm_part
  WHERE PM_ID = p_pm_id;

  SELECT Consumable_ID, PM_ID, Material_Name, Quantity, Unit, Lot_Number, Created_At
  FROM pm_consumable
  WHERE PM_ID = p_pm_id;

  SET p_success = 1;
END;
