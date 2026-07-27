-- PBLMS Migration 023: Qualification Stored Procedures
-- ============================================================

-- Template Management -------------------------------------------------------------------
DROP PROCEDURE IF EXISTS sp_create_qual_template;
DROP PROCEDURE IF EXISTS sp_update_qual_template;
DROP PROCEDURE IF EXISTS sp_list_qual_templates;
DROP PROCEDURE IF EXISTS sp_get_qual_template;
DROP PROCEDURE IF EXISTS sp_deactivate_qual_template;
DROP PROCEDURE IF EXISTS sp_add_template_criterion;
DROP PROCEDURE IF EXISTS sp_update_template_criterion;
DROP PROCEDURE IF EXISTS sp_remove_template_criterion;

-- Qualification Lifecycle ---------------------------------------------------------------
DROP PROCEDURE IF EXISTS sp_create_qualification;
DROP PROCEDURE IF EXISTS sp_get_qualification;
DROP PROCEDURE IF EXISTS sp_list_qualifications;
DROP PROCEDURE IF EXISTS sp_submit_qualification;
DROP PROCEDURE IF EXISTS sp_start_qualification;
DROP PROCEDURE IF EXISTS sp_submit_qual_for_approval;
DROP PROCEDURE IF EXISTS sp_complete_qualification;
DROP PROCEDURE IF EXISTS sp_reject_qualification;
DROP PROCEDURE IF EXISTS sp_make_qual_effective;
DROP PROCEDURE IF EXISTS sp_cancel_qualification;
DROP PROCEDURE IF EXISTS sp_reopen_qualification;
DROP PROCEDURE IF EXISTS sp_schedule_requal;

-- Criteria Results ----------------------------------------------------------------------
DROP PROCEDURE IF EXISTS sp_update_criterion_result;
DROP PROCEDURE IF EXISTS sp_bulk_update_criteria_results;

-- Dashboard & Scheduling ----------------------------------------------------------------
DROP PROCEDURE IF EXISTS sp_get_qualification_dashboard_kpis;
DROP PROCEDURE IF EXISTS sp_get_qualifications_due_for_expiry;
DROP PROCEDURE IF EXISTS sp_get_equipment_qual_history;
DROP PROCEDURE IF EXISTS sp_auto_expire_qualifications;

-- Attachments ---------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS sp_create_attachment;
DROP PROCEDURE IF EXISTS sp_list_attachments;
DROP PROCEDURE IF EXISTS sp_delete_attachment;

-- ============================================================
-- sp_create_qual_template
-- ============================================================
CREATE PROCEDURE sp_create_qual_template(
    IN  p_module_type        VARCHAR(20),
    IN  p_template_name      VARCHAR(200),
    IN  p_equipment_type     VARCHAR(50),
    IN  p_activity_type VARCHAR(10),
    IN  p_description        TEXT,
    IN  p_protocol_content   JSON,
    IN  p_effective_period   INT,
    IN  p_requires_signature TINYINT,
    IN  p_requires_dual      TINYINT,
    IN  p_created_by         INT,
    OUT p_success            TINYINT,
    OUT p_error_code         VARCHAR(100),
    OUT p_error_message      VARCHAR(500)
)
sp_create_tmpl: BEGIN
    DECLARE v_new_id INT;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    INSERT INTO qualification_template
        (Module_Type, Template_Name, Template_Version, Is_Current, Equipment_Type, Activity_Type,
         Description, Protocol_Content, Effective_Period_Days, Requires_Signature, Requires_Dual_Approval, Created_By)
    VALUES
        (p_module_type, p_template_name, '1.0', 1, p_equipment_type, p_activity_type,
         p_description, p_protocol_content, p_effective_period, p_requires_signature, p_requires_dual, p_created_by);

    SET v_new_id = LAST_INSERT_ID();
    SELECT v_new_id AS template_id;
    SET p_success = 1;
END;

-- ============================================================
-- sp_update_qual_template
-- Creates a new version; marks previous as non-current.
-- ============================================================
CREATE PROCEDURE sp_update_qual_template(
    IN  p_template_id        INT,
    IN  p_module_type        VARCHAR(20),
    IN  p_template_name      VARCHAR(200),
    IN  p_equipment_type     VARCHAR(50),
    IN  p_activity_type VARCHAR(10),
    IN  p_description        TEXT,
    IN  p_protocol_content   JSON,
    IN  p_effective_period   INT,
    IN  p_requires_signature TINYINT,
    IN  p_requires_dual      TINYINT,
    IN  p_updated_by         INT,
    OUT p_success            TINYINT,
    OUT p_error_code         VARCHAR(100),
    OUT p_error_message      VARCHAR(500)
)
sp_update_tmpl: BEGIN
    DECLARE v_old_version VARCHAR(20);
    DECLARE v_new_version VARCHAR(20);
    DECLARE v_new_id INT;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    SELECT Template_Version INTO v_old_version
    FROM qualification_template WHERE Template_ID = p_template_id;

    IF v_old_version IS NULL THEN
        SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Template not found'; LEAVE sp_update_tmpl;
    END IF;

    SET v_new_version = CONCAT(v_old_version + 0.1);

    UPDATE qualification_template SET Is_Current = 0, Updated_By = p_updated_by
    WHERE Template_ID = p_template_id;

    INSERT INTO qualification_template
        (Module_Type, Template_Name, Template_Version, Is_Current, Equipment_Type, Activity_Type,
         Description, Protocol_Content, Effective_Period_Days, Requires_Signature, Requires_Dual_Approval, Created_By)
    VALUES
        (p_module_type, p_template_name, v_new_version, 1, p_equipment_type, p_activity_type,
         p_description, p_protocol_content, p_effective_period, p_requires_signature, p_requires_dual, p_updated_by);

    SET v_new_id = LAST_INSERT_ID();

    INSERT INTO qualification_template_criteria (Template_ID, Section_Name, Criterion_Order, Description,
        Expected_Result, Criterion_Type, Lower_Limit, Upper_Limit, Unit_Of_Measure, Reference_Document, Is_Required)
    SELECT v_new_id, Section_Name, Criterion_Order, Description,
        Expected_Result, Criterion_Type, Lower_Limit, Upper_Limit, Unit_Of_Measure, Reference_Document, Is_Required
    FROM qualification_template_criteria WHERE Template_ID = p_template_id;

    SELECT v_new_id AS template_id, v_new_version AS template_version;
    SET p_success = 1;
END;

-- ============================================================
-- sp_list_qual_templates
-- ============================================================
CREATE PROCEDURE sp_list_qual_templates(
    IN  p_module_type        VARCHAR(20),
    IN  p_equipment_type     VARCHAR(50),
    IN  p_activity_type VARCHAR(10),
    IN  p_is_active          TINYINT,
    IN  p_search             VARCHAR(200),
    IN  p_page               INT,
    IN  p_page_size          INT,
    OUT p_success            TINYINT,
    OUT p_error_code         VARCHAR(100),
    OUT p_error_message      VARCHAR(500)
)
sp_list_tmpl: BEGIN
    DECLARE v_offset INT;
    DECLARE v_page INT DEFAULT 1;
    DECLARE v_page_size INT DEFAULT 25;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    IF p_page IS NOT NULL AND p_page >= 1 THEN SET v_page = p_page; END IF;
    IF p_page_size IS NOT NULL AND p_page_size IN (10,25,50,100) THEN SET v_page_size = p_page_size; END IF;
    SET v_offset = (v_page - 1) * v_page_size;

    SELECT qt.*, u.Full_Name AS Created_By_Name,
           (SELECT COUNT(*) FROM qualification_template_criteria WHERE Template_ID = qt.Template_ID) AS Criteria_Count
    FROM qualification_template qt
    LEFT JOIN user_master u ON u.User_ID = qt.Created_By
    WHERE (p_module_type IS NULL OR qt.Module_Type = p_module_type)
      AND (p_equipment_type IS NULL OR qt.Equipment_Type = p_equipment_type)
      AND (p_activity_type IS NULL OR qt.Activity_Type = p_activity_type)
      AND (p_is_active IS NULL OR qt.Is_Active = p_is_active)
      AND (p_search IS NULL OR qt.Template_Name LIKE CONCAT('%', p_search, '%') OR qt.Description LIKE CONCAT('%', p_search, '%'))
    ORDER BY qt.Created_At DESC
    LIMIT v_page_size OFFSET v_offset;

    SELECT COUNT(*) AS total
    FROM qualification_template qt
    WHERE (p_module_type IS NULL OR qt.Module_Type = p_module_type)
      AND (p_equipment_type IS NULL OR qt.Equipment_Type = p_equipment_type)
      AND (p_activity_type IS NULL OR qt.Activity_Type = p_activity_type)
      AND (p_is_active IS NULL OR qt.Is_Active = p_is_active)
      AND (p_search IS NULL OR qt.Template_Name LIKE CONCAT('%', p_search, '%') OR qt.Description LIKE CONCAT('%', p_search, '%'));

    SET p_success = 1;
END;

-- ============================================================
-- sp_get_qual_template
-- ============================================================
CREATE PROCEDURE sp_get_qual_template(
    IN  p_template_id INT,
    OUT p_success     TINYINT,
    OUT p_error_code  VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_get_tmpl: BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    SELECT qt.*, u.Full_Name AS Created_By_Name,
           up.Full_Name AS Updated_By_Name
    FROM qualification_template qt
    LEFT JOIN user_master u ON u.User_ID = qt.Created_By
    LEFT JOIN user_master up ON up.User_ID = qt.Updated_By
    WHERE qt.Template_ID = p_template_id;

    SELECT * FROM qualification_template_criteria
    WHERE Template_ID = p_template_id
    ORDER BY Section_Name, Criterion_Order;

    SET p_success = 1;
END;

-- ============================================================
-- sp_deactivate_qual_template
-- ============================================================
CREATE PROCEDURE sp_deactivate_qual_template(
    IN  p_template_id INT,
    IN  p_updated_by  INT,
    OUT p_success     TINYINT,
    OUT p_error_code  VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_deact_tmpl: BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    UPDATE qualification_template
    SET Is_Active = 0, Updated_By = p_updated_by
    WHERE Template_ID = p_template_id;

    SET p_success = 1;
END;

-- ============================================================
-- sp_add_template_criterion
-- ============================================================
CREATE PROCEDURE sp_add_template_criterion(
    IN  p_template_id     INT,
    IN  p_section_name    VARCHAR(100),
    IN  p_criterion_order INT,
    IN  p_description     TEXT,
    IN  p_expected_result VARCHAR(500),
    IN  p_criterion_type  VARCHAR(20),
    IN  p_lower_limit     DECIMAL(20,6),
    IN  p_upper_limit     DECIMAL(20,6),
    IN  p_uom             VARCHAR(50),
    IN  p_ref_doc         VARCHAR(500),
    IN  p_is_required     TINYINT,
    OUT p_success         TINYINT,
    OUT p_error_code      VARCHAR(100),
    OUT p_error_message   VARCHAR(500)
)
sp_add_crit: BEGIN
    DECLARE v_new_id INT;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    INSERT INTO qualification_template_criteria
        (Template_ID, Section_Name, Criterion_Order, Description, Expected_Result,
         Criterion_Type, Lower_Limit, Upper_Limit, Unit_Of_Measure, Reference_Document, Is_Required)
    VALUES
        (p_template_id, p_section_name, p_criterion_order, p_description, p_expected_result,
         p_criterion_type, p_lower_limit, p_upper_limit, p_uom, p_ref_doc, p_is_required);

    SET v_new_id = LAST_INSERT_ID();
    SELECT v_new_id AS criterion_id;
    SET p_success = 1;
END;

-- ============================================================
-- sp_update_template_criterion
-- ============================================================
CREATE PROCEDURE sp_update_template_criterion(
    IN  p_criterion_id    INT,
    IN  p_section_name    VARCHAR(100),
    IN  p_criterion_order INT,
    IN  p_description     TEXT,
    IN  p_expected_result VARCHAR(500),
    IN  p_criterion_type  VARCHAR(20),
    IN  p_lower_limit     DECIMAL(20,6),
    IN  p_upper_limit     DECIMAL(20,6),
    IN  p_uom             VARCHAR(50),
    IN  p_ref_doc         VARCHAR(500),
    IN  p_is_required     TINYINT,
    OUT p_success         TINYINT,
    OUT p_error_code      VARCHAR(100),
    OUT p_error_message   VARCHAR(500)
)
sp_upd_crit: BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    UPDATE qualification_template_criteria SET
        Section_Name = p_section_name, Criterion_Order = p_criterion_order,
        Description = p_description, Expected_Result = p_expected_result,
        Criterion_Type = p_criterion_type, Lower_Limit = p_lower_limit,
        Upper_Limit = p_upper_limit, Unit_Of_Measure = p_uom,
        Reference_Document = p_ref_doc, Is_Required = p_is_required
    WHERE Criterion_ID = p_criterion_id;

    SET p_success = 1;
END;

-- ============================================================
-- sp_remove_template_criterion
-- ============================================================
CREATE PROCEDURE sp_remove_template_criterion(
    IN  p_criterion_id INT,
    OUT p_success      TINYINT,
    OUT p_error_code   VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_rem_crit: BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    DELETE FROM qualification_template_criteria WHERE Criterion_ID = p_criterion_id;
    SET p_success = 1;
END;

-- ============================================================
-- sp_create_qualification
-- Creates from template; snapshots protocol data.
-- ============================================================
CREATE PROCEDURE sp_create_qualification(
    IN  p_template_id    INT,
    IN  p_equip_type     VARCHAR(50),
    IN  p_equip_id       INT,
    IN  p_equip_crit     VARCHAR(20),
    IN  p_title          VARCHAR(300),
    IN  p_description    TEXT,
    IN  p_assigned_to    INT,
    IN  p_created_by     INT,
    OUT p_success        TINYINT,
    OUT p_error_code     VARCHAR(100),
    OUT p_error_message  VARCHAR(500)
)
sp_create_qual: BEGIN
    DECLARE v_template_qt VARCHAR(10);
    DECLARE v_module_type VARCHAR(20);
    DECLARE v_effective_period INT;
    DECLARE v_qual_type VARCHAR(10);
    DECLARE v_criteria JSON DEFAULT '[]';
    DECLARE v_new_id INT;
    DECLARE v_equip_type VARCHAR(50);
    DECLARE done INT DEFAULT 0;
    DECLARE v_crit_id INT;
    DECLARE v_section VARCHAR(100);
    DECLARE v_order INT;
    DECLARE v_desc TEXT;
    DECLARE v_expected VARCHAR(500);
    DECLARE v_crit_type VARCHAR(20);
    DECLARE v_lower DECIMAL(20,6);
    DECLARE v_upper DECIMAL(20,6);
    DECLARE v_uom VARCHAR(50);
    DECLARE v_ref VARCHAR(500);
    DECLARE v_req TINYINT;

    DECLARE cur CURSOR FOR
        SELECT Criterion_ID, Section_Name, Criterion_Order, Description, Expected_Result,
               Criterion_Type, Lower_Limit, Upper_Limit, Unit_Of_Measure, Reference_Document, Is_Required
        FROM qualification_template_criteria WHERE Template_ID = p_template_id ORDER BY Section_Name, Criterion_Order;
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = 1;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    SELECT Module_Type, Activity_Type, Effective_Period_Days
    INTO v_module_type, v_qual_type, v_effective_period
    FROM qualification_template WHERE Template_ID = p_template_id AND Is_Active = 1;
    IF v_qual_type IS NULL THEN
        SET p_error_code = 'TEMPLATE_NOT_FOUND'; SET p_error_message = 'Template not found or inactive'; LEAVE sp_create_qual;
    END IF;

    SET v_equip_type = p_equip_type;

    OPEN cur;
    read_loop: LOOP
        FETCH cur INTO v_crit_id, v_section, v_order, v_desc, v_expected,
                       v_crit_type, v_lower, v_upper, v_uom, v_ref, v_req;
        IF done THEN LEAVE read_loop; END IF;
        SET v_criteria = JSON_ARRAY_APPEND(v_criteria, '$', JSON_OBJECT(
            'criterionId', v_crit_id, 'section', v_section, 'order', v_order,
            'description', v_desc, 'expectedResult', v_expected,
            'criterionType', v_crit_type, 'lowerLimit', v_lower,
            'upperLimit', v_upper, 'uom', v_uom, 'referenceDocument', v_ref,
            'isRequired', v_req
        ));
    END LOOP;
    CLOSE cur;

    INSERT INTO qualification (
        Template_ID, Module_Type, Activity_Type,
        Equipment_Type, Equipment_ID, Equipment_Criticality,
        Status, Title, Description, Assigned_To, Created_By, Protocol_Data
    ) VALUES (
        p_template_id, v_module_type, v_qual_type,
        v_equip_type, p_equip_id, p_equip_crit,
        'DRAFT', p_title, p_description, p_assigned_to, p_created_by,
        v_criteria
    );

    SET v_new_id = LAST_INSERT_ID();

    INSERT INTO qualification_criteria_result (Qualification_ID, Template_Criterion_ID)
    SELECT v_new_id, Criterion_ID
    FROM qualification_template_criteria
    WHERE Template_ID = p_template_id;

    SELECT v_new_id AS qualification_id;
    SET p_success = 1;
END;

-- ============================================================
-- sp_get_qualification
-- ============================================================
CREATE PROCEDURE sp_get_qualification(
    IN  p_qualification_id INT,
    OUT p_success          TINYINT,
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_get_qual: BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    SELECT q.*, u.Full_Name AS Created_By_Name,
           up.Full_Name AS Updated_By_Name,
           a.Full_Name AS Assigned_To_Name,
           v.Full_Name AS Verified_By_Name,
           qt.Template_Name, qt.Template_Version
    FROM qualification q
    LEFT JOIN user_master u ON u.User_ID = q.Created_By
    LEFT JOIN user_master up ON up.User_ID = q.Updated_By
    LEFT JOIN user_master a ON a.User_ID = q.Assigned_To
    LEFT JOIN user_master v ON v.User_ID = q.Verified_By
    LEFT JOIN qualification_template qt ON qt.Template_ID = q.Template_ID
    WHERE q.Qualification_ID = p_qualification_id;

    SELECT qcr.*, qtc.Section_Name, qtc.Criterion_Order, qtc.Description,
           qtc.Expected_Result, qtc.Criterion_Type, qtc.Lower_Limit, qtc.Upper_Limit,
           qtc.Unit_Of_Measure, qtc.Reference_Document, qtc.Is_Required,
           (SELECT COUNT(*) FROM attachment a
            WHERE a.Entity_Type = 'qualification_criteria_result'
              AND a.Entity_ID = qcr.Result_ID) AS Attachment_Count
    FROM qualification_criteria_result qcr
    JOIN qualification_template_criteria qtc ON qtc.Criterion_ID = qcr.Template_Criterion_ID
    WHERE qcr.Qualification_ID = p_qualification_id
    ORDER BY qtc.Section_Name, qtc.Criterion_Order;

    SELECT a.*, u.Full_Name AS Uploaded_By_Name
    FROM attachment a
    LEFT JOIN user_master u ON u.User_ID = a.Uploaded_By
    WHERE a.Entity_Type = 'qualification' AND a.Entity_ID = p_qualification_id
    ORDER BY a.Uploaded_At DESC;

    SET p_success = 1;
END;

-- ============================================================
-- sp_list_qualifications
-- ============================================================
CREATE PROCEDURE sp_list_qualifications(
    IN  p_equip_type        VARCHAR(50),
    IN  p_equip_id          INT,
    IN  p_status            VARCHAR(30),
    IN  p_activity_type         VARCHAR(10),
    IN  p_assigned_to       INT,
    IN  p_criticality       VARCHAR(20),
    IN  p_search            VARCHAR(200),
    IN  p_from_date         DATE,
    IN  p_to_date           DATE,
    IN  p_page              INT,
    IN  p_page_size         INT,
    OUT p_success           TINYINT,
    OUT p_error_code        VARCHAR(100),
    OUT p_error_message     VARCHAR(500)
)
sp_list_qual: BEGIN
    DECLARE v_offset INT;
    DECLARE v_page INT DEFAULT 1;
    DECLARE v_page_size INT DEFAULT 25;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    IF p_page IS NOT NULL AND p_page >= 1 THEN SET v_page = p_page; END IF;
    IF p_page_size IS NOT NULL AND p_page_size IN (10,25,50,100) THEN SET v_page_size = p_page_size; END IF;
    SET v_offset = (v_page - 1) * v_page_size;

    SELECT q.*, u.Full_Name AS Created_By_Name,
           a.Full_Name AS Assigned_To_Name,
           qt.Template_Name, qt.Template_Version
    FROM qualification q
    LEFT JOIN user_master u ON u.User_ID = q.Created_By
    LEFT JOIN user_master a ON a.User_ID = q.Assigned_To
    LEFT JOIN qualification_template qt ON qt.Template_ID = q.Template_ID
    WHERE (p_equip_type IS NULL OR q.Equipment_Type = p_equip_type)
      AND (p_equip_id IS NULL OR q.Equipment_ID = p_equip_id)
      AND (p_status IS NULL OR q.Status = p_status)
      AND (p_activity_type IS NULL OR q.Activity_Type = p_activity_type)
      AND (p_assigned_to IS NULL OR q.Assigned_To = p_assigned_to)
      AND (p_criticality IS NULL OR q.Equipment_Criticality = p_criticality)
      AND (p_search IS NULL OR q.Title LIKE CONCAT('%', p_search, '%') OR q.Description LIKE CONCAT('%', p_search, '%'))
      AND (p_from_date IS NULL OR q.Created_At >= p_from_date)
      AND (p_to_date IS NULL OR q.Created_At <= p_to_date)
    ORDER BY q.Created_At DESC
    LIMIT v_page_size OFFSET v_offset;

    SELECT COUNT(*) AS total
    FROM qualification q
    WHERE (p_equip_type IS NULL OR q.Equipment_Type = p_equip_type)
      AND (p_equip_id IS NULL OR q.Equipment_ID = p_equip_id)
      AND (p_status IS NULL OR q.Status = p_status)
      AND (p_activity_type IS NULL OR q.Activity_Type = p_activity_type)
      AND (p_assigned_to IS NULL OR q.Assigned_To = p_assigned_to)
      AND (p_criticality IS NULL OR q.Equipment_Criticality = p_criticality)
      AND (p_search IS NULL OR q.Title LIKE CONCAT('%', p_search, '%') OR q.Description LIKE CONCAT('%', p_search, '%'))
      AND (p_from_date IS NULL OR q.Created_At >= p_from_date)
      AND (p_to_date IS NULL OR q.Created_At <= p_to_date);

    SET p_success = 1;
END;

-- ============================================================
-- sp_submit_qualification  (DRAFT -> SCHEDULED)
-- ============================================================
CREATE PROCEDURE sp_submit_qualification(
    IN  p_qualification_id INT,
    IN  p_user_id          INT,
    IN  p_scheduled_date   DATE,
    IN  p_reason           VARCHAR(500),
    IN  p_ip               VARCHAR(45),
    IN  p_ua               VARCHAR(500),
    OUT p_success          TINYINT,
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_submit: BEGIN
    DECLARE v_status VARCHAR(30);
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    SELECT Status INTO v_status FROM qualification WHERE Qualification_ID = p_qualification_id;
    IF v_status IS NULL THEN SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Qualification not found'; LEAVE sp_submit; END IF;
    IF v_status != 'DRAFT' THEN SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot submit qualification in ', v_status, ' status'); LEAVE sp_submit; END IF;

    UPDATE qualification SET Status = 'SCHEDULED', Scheduled_Date = p_scheduled_date,
           Reason_For_Change = p_reason, Updated_By = p_user_id
    WHERE Qualification_ID = p_qualification_id;

    SET p_success = 1;
END;

-- ============================================================
-- sp_start_qualification  (SCHEDULED -> IN_PROGRESS)
-- ============================================================
CREATE PROCEDURE sp_start_qualification(
    IN  p_qualification_id INT,
    IN  p_user_id          INT,
    IN  p_reason           VARCHAR(500),
    IN  p_ip               VARCHAR(45),
    IN  p_ua               VARCHAR(500),
    OUT p_success          TINYINT,
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_start: BEGIN
    DECLARE v_status VARCHAR(30);
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    SELECT Status INTO v_status FROM qualification WHERE Qualification_ID = p_qualification_id;
    IF v_status IS NULL THEN SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Qualification not found'; LEAVE sp_start; END IF;
    IF v_status != 'SCHEDULED' THEN SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot start qualification in ', v_status, ' status'); LEAVE sp_start; END IF;

    UPDATE qualification SET Status = 'IN_PROGRESS', Started_At = NOW(),
           Reason_For_Change = p_reason, Updated_By = p_user_id
    WHERE Qualification_ID = p_qualification_id;

    SET p_success = 1;
END;

-- ============================================================
-- sp_submit_qual_for_approval  (IN_PROGRESS -> PENDING_APPROVAL)
-- ============================================================
CREATE PROCEDURE sp_submit_qual_for_approval(
    IN  p_qualification_id INT,
    IN  p_user_id          INT,
    IN  p_signature        JSON,
    IN  p_reason           VARCHAR(500),
    IN  p_ip               VARCHAR(45),
    IN  p_ua               VARCHAR(500),
    OUT p_success          TINYINT,
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_submit_approval: BEGIN
    DECLARE v_status VARCHAR(30);
    DECLARE v_qual_type VARCHAR(10);
    DECLARE v_equip_type VARCHAR(50);
    DECLARE v_equip_id INT;
    DECLARE v_title VARCHAR(300);
    DECLARE v_overall VARCHAR(10);
    DECLARE v_req_dual TINYINT;
    DECLARE v_approval_id INT;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    SELECT q.Status, q.Activity_Type, q.Equipment_Type, q.Equipment_ID, q.Title,
           qt.Requires_Dual_Approval
    INTO v_status, v_qual_type, v_equip_type, v_equip_id, v_title, v_req_dual
    FROM qualification q
    JOIN qualification_template qt ON qt.Template_ID = q.Template_ID
    WHERE q.Qualification_ID = p_qualification_id;

    IF v_status IS NULL THEN SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Qualification not found'; LEAVE sp_submit_approval; END IF;
    IF v_status != 'IN_PROGRESS' THEN SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot submit qualification in ', v_status, ' status'); LEAVE sp_submit_approval; END IF;

    -- Calculate overall result: PASS if all required criteria have results, FAIL if any fail
    SELECT CASE
        WHEN SUM(CASE WHEN qcr.Result_Pass_Fail = 'FAIL' THEN 1 ELSE 0 END) > 0 THEN 'FAIL'
        WHEN SUM(CASE WHEN qcr.Result_Pass_Fail IS NULL AND qtc.Is_Required = 1 THEN 1 ELSE 0 END) > 0 THEN 'PENDING'
        ELSE 'PASS'
    END INTO v_overall
    FROM qualification_criteria_result qcr
    JOIN qualification_template_criteria qtc ON qtc.Criterion_ID = qcr.Template_Criterion_ID
    WHERE qcr.Qualification_ID = p_qualification_id;

    IF v_overall = 'PENDING' THEN
        SET p_error_code = 'INCOMPLETE_RESULTS'; SET p_error_message = 'All required criteria must have results before submission'; LEAVE sp_submit_approval;
    END IF;

    UPDATE qualification SET
        Status = 'PENDING_APPROVAL',
        Reason_For_Change = p_reason,
        Electronic_Signature = p_signature,
        Overall_Result = v_overall,
        Updated_By = p_user_id
    WHERE Qualification_ID = p_qualification_id;

    SET p_success = 1;
END;

-- ============================================================
-- sp_complete_qualification  (PENDING_APPROVAL -> COMPLETED)
-- Called by approval.service dispatch after approval.
-- ============================================================
CREATE PROCEDURE sp_complete_qualification(
    IN  p_qualification_id INT,
    IN  p_user_id          INT,
    IN  p_approval_id      INT,
    IN  p_ip               VARCHAR(45),
    IN  p_ua               VARCHAR(500),
    OUT p_success          TINYINT,
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_complete: BEGIN
    DECLARE v_status VARCHAR(30);
    DECLARE v_effective_period INT;
    DECLARE v_expiry DATE;
    DECLARE v_next_review DATE;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    SELECT Status INTO v_status FROM qualification WHERE Qualification_ID = p_qualification_id;
    IF v_status IS NULL THEN SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Qualification not found'; LEAVE sp_complete; END IF;
    IF v_status != 'PENDING_APPROVAL' THEN SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot complete qualification in ', v_status, ' status'); LEAVE sp_complete; END IF;

    SELECT Effective_Period_Days INTO v_effective_period
    FROM qualification_template qt JOIN qualification q ON q.Template_ID = qt.Template_ID
    WHERE q.Qualification_ID = p_qualification_id;

    SET v_expiry = CASE WHEN v_effective_period IS NOT NULL THEN DATE_ADD(CURDATE(), INTERVAL v_effective_period DAY) ELSE NULL END;
    SET v_next_review = CASE WHEN v_effective_period IS NOT NULL THEN DATE_ADD(CURDATE(), INTERVAL (v_effective_period / 2) DAY) ELSE NULL END;

    UPDATE qualification SET
        Status = 'COMPLETED',
        Completed_At = NOW(),
        Approval_Request_ID = p_approval_id,
        Updated_By = p_user_id
    WHERE Qualification_ID = p_qualification_id;

    SELECT v_expiry AS expiry_date, v_next_review AS next_review_date;
    SET p_success = 1;
END;

-- ============================================================
-- sp_reject_qualification  (PENDING_APPROVAL -> REJECTED)
-- ============================================================
CREATE PROCEDURE sp_reject_qualification(
    IN  p_qualification_id INT,
    IN  p_user_id          INT,
    IN  p_reason           VARCHAR(500),
    IN  p_ip               VARCHAR(45),
    IN  p_ua               VARCHAR(500),
    OUT p_success          TINYINT,
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_reject: BEGIN
    DECLARE v_status VARCHAR(30);
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    SELECT Status INTO v_status FROM qualification WHERE Qualification_ID = p_qualification_id;
    IF v_status IS NULL THEN SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Qualification not found'; LEAVE sp_reject; END IF;
    IF v_status != 'PENDING_APPROVAL' THEN SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot reject qualification in ', v_status, ' status'); LEAVE sp_reject; END IF;

    UPDATE qualification SET Status = 'REJECTED',
           Reason_For_Change = p_reason, Updated_By = p_user_id
    WHERE Qualification_ID = p_qualification_id;

    SET p_success = 1;
END;

-- ============================================================
-- sp_make_qual_effective  (COMPLETED -> EFFECTIVE)
-- ============================================================
CREATE PROCEDURE sp_make_qual_effective(
    IN  p_qualification_id INT,
    IN  p_user_id          INT,
    IN  p_reason           VARCHAR(500),
    IN  p_ip               VARCHAR(45),
    IN  p_ua               VARCHAR(500),
    OUT p_success          TINYINT,
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_effective: BEGIN
    DECLARE v_status VARCHAR(30);
    DECLARE v_effective_period INT;
    DECLARE v_expiry DATE;
    DECLARE v_next_review DATE;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    SELECT q.Status INTO v_status FROM qualification q WHERE q.Qualification_ID = p_qualification_id;
    IF v_status IS NULL THEN SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Qualification not found'; LEAVE sp_effective; END IF;
    IF v_status != 'COMPLETED' THEN SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot make effective in ', v_status, ' status'); LEAVE sp_effective; END IF;

    SELECT qt.Effective_Period_Days INTO v_effective_period
    FROM qualification_template qt
    JOIN qualification q ON q.Template_ID = qt.Template_ID
    WHERE q.Qualification_ID = p_qualification_id;

    SET v_expiry = CASE WHEN v_effective_period IS NOT NULL THEN DATE_ADD(CURDATE(), INTERVAL v_effective_period DAY) ELSE NULL END;
    SET v_next_review = CASE WHEN v_effective_period IS NOT NULL THEN DATE_ADD(CURDATE(), INTERVAL (v_effective_period / 2) DAY) ELSE NULL END;

    UPDATE qualification SET
        Status = 'EFFECTIVE',
        Effective_Date = CURDATE(),
        Expiry_Date = v_expiry,
        Next_Review_At = v_next_review,
        Reason_For_Change = p_reason,
        Updated_By = p_user_id
    WHERE Qualification_ID = p_qualification_id;

    SELECT v_expiry AS expiry_date, v_next_review AS next_review_date;
    SET p_success = 1;
END;

-- ============================================================
-- sp_cancel_qualification  (any non-terminal -> CANCELLED)
-- ============================================================
CREATE PROCEDURE sp_cancel_qualification(
    IN  p_qualification_id INT,
    IN  p_user_id          INT,
    IN  p_reason           VARCHAR(500),
    IN  p_ip               VARCHAR(45),
    IN  p_ua               VARCHAR(500),
    OUT p_success          TINYINT,
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_cancel: BEGIN
    DECLARE v_status VARCHAR(30);
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    SELECT Status INTO v_status FROM qualification WHERE Qualification_ID = p_qualification_id;
    IF v_status IS NULL THEN SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Qualification not found'; LEAVE sp_cancel; END IF;
    IF v_status IN ('COMPLETED','EFFECTIVE','EXPIRED','CANCELLED') THEN
        SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot cancel qualification in ', v_status, ' status'); LEAVE sp_cancel;
    END IF;

    UPDATE qualification SET Status = 'CANCELLED',
           Reason_For_Change = p_reason, Updated_By = p_user_id
    WHERE Qualification_ID = p_qualification_id;

    SET p_success = 1;
END;

-- ============================================================
-- sp_reopen_qualification  (REJECTED/EXPIRED -> DRAFT)
-- ============================================================
CREATE PROCEDURE sp_reopen_qualification(
    IN  p_qualification_id INT,
    IN  p_user_id          INT,
    IN  p_reason           VARCHAR(500),
    IN  p_ip               VARCHAR(45),
    IN  p_ua               VARCHAR(500),
    OUT p_success          TINYINT,
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_reopen: BEGIN
    DECLARE v_status VARCHAR(30);
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    SELECT Status INTO v_status FROM qualification WHERE Qualification_ID = p_qualification_id;
    IF v_status IS NULL THEN SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Qualification not found'; LEAVE sp_reopen; END IF;
    IF v_status NOT IN ('REJECTED','EXPIRED') THEN SET p_error_code = 'INVALID_STATUS'; SET p_error_message = CONCAT('Cannot reopen qualification in ', v_status, ' status'); LEAVE sp_reopen; END IF;

    UPDATE qualification SET Status = 'DRAFT',
           Scheduled_Date = NULL, Started_At = NULL, Completed_At = NULL,
           Effective_Date = NULL, Expiry_Date = NULL, Last_Reviewed_At = NULL,
           Next_Review_At = NULL, Overall_Result = 'PENDING',
           Reason_For_Change = p_reason, Updated_By = p_user_id
    WHERE Qualification_ID = p_qualification_id;

    SET p_success = 1;
END;

-- ============================================================
-- sp_schedule_requal  (EFFECTIVE/EXPIRED -> SCHEDULED new instance)
-- ============================================================
CREATE PROCEDURE sp_schedule_requal(
    IN  p_qualification_id INT,
    IN  p_scheduled_date   DATE,
    IN  p_user_id          INT,
    IN  p_reason           VARCHAR(500),
    IN  p_ip               VARCHAR(45),
    IN  p_ua               VARCHAR(500),
    OUT p_success          TINYINT,
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_requal: BEGIN
    DECLARE v_template_id INT;
    DECLARE v_qual_type VARCHAR(10);
    DECLARE v_equip_type VARCHAR(50);
    DECLARE v_equip_id INT;
    DECLARE v_equip_crit VARCHAR(20);
    DECLARE v_title VARCHAR(300);
    DECLARE v_new_id INT;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    SELECT Template_ID, Activity_Type, Equipment_Type, Equipment_ID,
           Equipment_Criticality, Title
    INTO v_template_id, v_qual_type, v_equip_type, v_equip_id,
         v_equip_crit, v_title
    FROM qualification WHERE Qualification_ID = p_qualification_id;

    IF v_template_id IS NULL THEN SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Source qualification not found'; LEAVE sp_requal; END IF;

    -- Create a new qualification instance linked to the same template
    INSERT INTO qualification (
        Template_ID, Module_Type, Activity_Type,
        Equipment_Type, Equipment_ID, Equipment_Criticality,
        Status, Title, Description, Scheduled_Date, Assigned_To, Created_By
    ) VALUES (
        v_template_id, 'QUALIFICATION', v_qual_type,
        v_equip_type, v_equip_id, v_equip_crit,
        'SCHEDULED', CONCAT(v_title, ' (Requalification)'),
        CONCAT('Requalification of Qualification #', p_qualification_id),
        p_scheduled_date, NULL, p_user_id
    );

    SET v_new_id = LAST_INSERT_ID();

    INSERT INTO qualification_criteria_result (Qualification_ID, Template_Criterion_ID)
    SELECT v_new_id, Criterion_ID
    FROM qualification_template_criteria WHERE Template_ID = v_template_id;

    SELECT v_new_id AS new_qualification_id;
    SET p_success = 1;
END;

-- ============================================================
-- sp_update_criterion_result
-- ============================================================
CREATE PROCEDURE sp_update_criterion_result(
    IN  p_result_id       INT,
    IN  p_result_value    VARCHAR(500),
    IN  p_result_boolean  TINYINT,
    IN  p_result_pf       VARCHAR(20),
    IN  p_comments        TEXT,
    IN  p_verified_by     INT,
    OUT p_success         TINYINT,
    OUT p_error_code      VARCHAR(100),
    OUT p_error_message   VARCHAR(500)
)
sp_upd_result: BEGIN
    DECLARE v_qual_status VARCHAR(30);
    DECLARE v_qual_id INT;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    SELECT q.Status, qcr.Qualification_ID INTO v_qual_status, v_qual_id
    FROM qualification_criteria_result qcr
    JOIN qualification q ON q.Qualification_ID = qcr.Qualification_ID
    WHERE qcr.Result_ID = p_result_id;

    IF v_qual_id IS NULL THEN SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Criterion result not found'; LEAVE sp_upd_result; END IF;
    IF v_qual_status != 'IN_PROGRESS' THEN SET p_error_code = 'INVALID_STATUS'; SET p_error_message = 'Can only update results while qualification is IN_PROGRESS'; LEAVE sp_upd_result; END IF;

    UPDATE qualification_criteria_result SET
        Result_Value = p_result_value,
        Result_Boolean = p_result_boolean,
        Result_Pass_Fail = p_result_pf,
        Comments = p_comments,
        Verified_By = p_verified_by,
        Verified_At = CASE WHEN p_verified_by IS NOT NULL THEN NOW() ELSE Verified_At END
    WHERE Result_ID = p_result_id;

    SET p_success = 1;
END;

-- ============================================================
-- sp_bulk_update_criteria_results
-- Accepts JSON array of result updates.
-- ============================================================
CREATE PROCEDURE sp_bulk_update_criteria_results(
    IN  p_qualification_id INT,
    IN  p_results_json     JSON,
    IN  p_user_id          INT,
    OUT p_success          TINYINT,
    OUT p_error_code       VARCHAR(100),
    OUT p_error_message    VARCHAR(500)
)
sp_bulk_results: BEGIN
    DECLARE v_idx INT DEFAULT 0;
    DECLARE v_len INT;
    DECLARE v_result_id INT;
    DECLARE v_value VARCHAR(500);
    DECLARE v_bool TINYINT;
    DECLARE v_pf VARCHAR(20);
    DECLARE v_comments TEXT;
    DECLARE v_qual_status VARCHAR(30);
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    SELECT Status INTO v_qual_status FROM qualification WHERE Qualification_ID = p_qualification_id;
    IF v_qual_status IS NULL THEN SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Qualification not found'; LEAVE sp_bulk_results; END IF;
    IF v_qual_status != 'IN_PROGRESS' THEN SET p_error_code = 'INVALID_STATUS'; SET p_error_message = 'Can only update results while qualification is IN_PROGRESS'; LEAVE sp_bulk_results; END IF;

    SET v_len = JSON_LENGTH(p_results_json);
    WHILE v_idx < v_len DO
        SET v_result_id = JSON_UNQUOTE(JSON_EXTRACT(p_results_json, CONCAT('$[', v_idx, '].resultId')));
        SET v_value = JSON_UNQUOTE(JSON_EXTRACT(p_results_json, CONCAT('$[', v_idx, '].resultValue')));
        SET v_bool = JSON_EXTRACT(p_results_json, CONCAT('$[', v_idx, '].resultBoolean'));
        SET v_pf = JSON_UNQUOTE(JSON_EXTRACT(p_results_json, CONCAT('$[', v_idx, '].resultPassFail')));
        SET v_comments = JSON_UNQUOTE(JSON_EXTRACT(p_results_json, CONCAT('$[', v_idx, '].comments')));

        IF v_value = 'null' THEN SET v_value = NULL; END IF;
        IF v_pf = 'null' THEN SET v_pf = NULL; END IF;
        IF v_comments = 'null' THEN SET v_comments = NULL; END IF;

        UPDATE qualification_criteria_result SET
            Result_Value = v_value,
            Result_Boolean = CASE WHEN v_bool IS NOT NULL AND v_bool != 'null' THEN v_bool ELSE NULL END,
            Result_Pass_Fail = v_pf,
            Comments = v_comments,
            Verified_By = p_user_id,
            Verified_At = NOW()
        WHERE Result_ID = v_result_id AND Qualification_ID = p_qualification_id;

        SET v_idx = v_idx + 1;
    END WHILE;

    SET p_success = 1;
END;

-- ============================================================
-- sp_get_qualification_dashboard_kpis
-- ============================================================
CREATE PROCEDURE sp_get_qualification_dashboard_kpis(
    OUT p_success        TINYINT,
    OUT p_error_code     VARCHAR(100),
    OUT p_error_message  VARCHAR(500)
)
sp_dash_kpis: BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    SELECT
        (SELECT COUNT(*) FROM vw_equipment_qual_status WHERE Overall_Status = 'QUALIFIED') AS qualified_equipment,
        (SELECT COUNT(*) FROM qualification WHERE Status IN ('DRAFT','SCHEDULED','IN_PROGRESS')) AS pending_qualifications,
        (SELECT COUNT(*) FROM qualification WHERE Status = 'EXPIRED') AS expired_qualifications,
        (SELECT COUNT(*) FROM qualification WHERE Status = 'EFFECTIVE' AND Expiry_Date IS NOT NULL AND Expiry_Date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)) AS due_this_month,
        (SELECT COUNT(*) FROM qualification WHERE Status = 'REJECTED') AS failed_qualifications,
        (SELECT COUNT(*) FROM qualification WHERE Status = 'EFFECTIVE' AND Expiry_Date IS NOT NULL AND Expiry_Date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 30 DAY)) AS upcoming_requal,
        (SELECT COUNT(*) FROM qualification WHERE Status = 'EFFECTIVE') AS effective_qualifications,
        (SELECT COUNT(*) FROM qualification_template WHERE Is_Active = 1 AND Is_Current = 1) AS active_templates;

    SET p_success = 1;
END;

-- ============================================================
-- sp_get_qualifications_due_for_expiry
-- ============================================================
CREATE PROCEDURE sp_get_qualifications_due_for_expiry(
    IN  p_days_ahead INT,
    OUT p_success    TINYINT,
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_expiry: BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    IF p_days_ahead IS NULL THEN SET p_days_ahead = 30; END IF;

    SELECT q.*, u.Full_Name AS Created_By_Name, qt.Template_Name
    FROM qualification q
    LEFT JOIN user_master u ON u.User_ID = q.Created_By
    LEFT JOIN qualification_template qt ON qt.Template_ID = q.Template_ID
    WHERE q.Status = 'EFFECTIVE'
      AND q.Expiry_Date IS NOT NULL
      AND q.Expiry_Date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL p_days_ahead DAY)
    ORDER BY q.Expiry_Date;

    SET p_success = 1;
END;

-- ============================================================
-- sp_get_equipment_qual_history
-- ============================================================
CREATE PROCEDURE sp_get_equipment_qual_history(
    IN  p_equip_type VARCHAR(50),
    IN  p_equip_id   INT,
    OUT p_success    TINYINT,
    OUT p_error_code VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_eq_hist: BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    SELECT q.*, u.Full_Name AS Created_By_Name,
           up.Full_Name AS Updated_By_Name,
           a.Full_Name AS Assigned_To_Name,
           qt.Template_Name, qt.Template_Version
    FROM qualification q
    LEFT JOIN user_master u ON u.User_ID = q.Created_By
    LEFT JOIN user_master up ON up.User_ID = q.Updated_By
    LEFT JOIN user_master a ON a.User_ID = q.Assigned_To
    LEFT JOIN qualification_template qt ON qt.Template_ID = q.Template_ID
    WHERE q.Equipment_Type = p_equip_type AND q.Equipment_ID = p_equip_id
    ORDER BY q.Created_At DESC;

    SET p_success = 1;
END;

-- ============================================================
-- sp_auto_expire_qualifications
-- Called by scheduler (cron) to auto-expire overdue qualifications.
-- ============================================================
CREATE PROCEDURE sp_auto_expire_qualifications(
    OUT p_success        TINYINT,
    OUT p_error_code     VARCHAR(100),
    OUT p_error_message  VARCHAR(500)
)
sp_auto_expire: BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    UPDATE qualification SET Status = 'EXPIRED', Updated_At = NOW()
    WHERE Status = 'EFFECTIVE'
      AND Expiry_Date IS NOT NULL
      AND Expiry_Date < CURDATE();

    SELECT ROW_COUNT() AS expired_count;
    SET p_success = 1;
END;

-- ============================================================
-- sp_create_attachment
-- ============================================================
CREATE PROCEDURE sp_create_attachment(
    IN  p_module_type  VARCHAR(30),
    IN  p_entity_type  VARCHAR(100),
    IN  p_entity_id    INT,
    IN  p_file_name    VARCHAR(255),
    IN  p_file_path    VARCHAR(500),
    IN  p_mime_type    VARCHAR(100),
    IN  p_file_size    BIGINT,
    IN  p_sha256       VARCHAR(64),
    IN  p_uploaded_by  INT,
    OUT p_success      TINYINT,
    OUT p_error_code   VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_create_att: BEGIN
    DECLARE v_new_id INT;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    INSERT INTO attachment (Module_Type, Entity_Type, Entity_ID, File_Name, File_Path,
                            MIME_Type, File_Size_Bytes, SHA256, Uploaded_By)
    VALUES (p_module_type, p_entity_type, p_entity_id, p_file_name, p_file_path,
            p_mime_type, p_file_size, p_sha256, p_uploaded_by);

    SET v_new_id = LAST_INSERT_ID();
    SELECT v_new_id AS attachment_id;
    SET p_success = 1;
END;

-- ============================================================
-- sp_list_attachments
-- ============================================================
CREATE PROCEDURE sp_list_attachments(
    IN  p_entity_type VARCHAR(100),
    IN  p_entity_id   INT,
    IN  p_module_type VARCHAR(30),
    OUT p_success     TINYINT,
    OUT p_error_code  VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_list_att: BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    SELECT a.*, u.Full_Name AS Uploaded_By_Name
    FROM attachment a
    LEFT JOIN user_master u ON u.User_ID = a.Uploaded_By
    WHERE a.Entity_Type = p_entity_type AND a.Entity_ID = p_entity_id
      AND (p_module_type IS NULL OR a.Module_Type = p_module_type)
    ORDER BY a.Uploaded_At DESC;

    SET p_success = 1;
END;

-- ============================================================
-- sp_delete_attachment
-- ============================================================
CREATE PROCEDURE sp_delete_attachment(
    IN  p_attachment_id INT,
    OUT p_success       TINYINT,
    OUT p_error_code    VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_del_att: BEGIN
    DECLARE v_file_path VARCHAR(500);
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success = 0; SET p_error_code = 'DB_ERROR'; SET p_error_message = COALESCE(@err_msg, 'Unknown error');
    END;
    SET p_success = 0;

    SELECT File_Path INTO v_file_path FROM attachment WHERE Attachment_ID = p_attachment_id;
    IF v_file_path IS NULL THEN SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Attachment not found'; LEAVE sp_del_att; END IF;

    DELETE FROM attachment WHERE Attachment_ID = p_attachment_id;
    SELECT v_file_path AS deleted_file_path;

    SET p_success = 1;
END;
