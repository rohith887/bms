-- PBLMS Migration 052: DMS Version Control Stored Procedures
-- ================================================================
-- Phase 11.3 Document Version Control

DROP PROCEDURE IF EXISTS sp_create_document_version;
DROP PROCEDURE IF EXISTS sp_list_document_versions;
DROP PROCEDURE IF EXISTS sp_get_document_version;
DROP PROCEDURE IF EXISTS sp_compare_document_versions;
DROP PROCEDURE IF EXISTS sp_restore_document_version;
DROP PROCEDURE IF EXISTS sp_supersede_document_version;
DROP PROCEDURE IF EXISTS sp_get_version_history;

-- ============================================================
-- Create Document Version
-- ============================================================
CREATE PROCEDURE sp_create_document_version(
  IN  p_document_id        INT,
  IN  p_is_major           TINYINT,
  IN  p_change_description TEXT,
  IN  p_revision_reason    TEXT,
  IN  p_created_by         INT,
  IN  p_ip_address         VARCHAR(45),
  IN  p_user_agent         VARCHAR(500),
  OUT p_success            TINYINT,
  OUT p_error_code         VARCHAR(100),
  OUT p_error_message      VARCHAR(500)
)
BEGIN
  DECLARE v_doc_status VARCHAR(30);
  DECLARE v_major INT;
  DECLARE v_minor INT;
  DECLARE v_label VARCHAR(20);
  DECLARE v_version_id INT;
  DECLARE v_prev_version_id INT;
  DECLARE v_old_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0; SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status, Major_Version, Minor_Version, Current_Version_ID
    INTO v_doc_status, v_major, v_minor, v_prev_version_id
  FROM document WHERE Document_ID = p_document_id;

  IF v_doc_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND';
    SET p_error_message = 'Document not found';
  ELSEIF v_doc_status NOT IN ('DRAFT','REVISION','EFFECTIVE','UNDER_REVIEW') THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS';
    SET p_error_message = CONCAT('Cannot create version in status: ', v_doc_status);
  ELSE
    -- Calculate next version number
    IF p_is_major = 1 THEN
      SET v_major = v_major + 1;
      SET v_minor = 0;
    ELSE
      SET v_minor = v_minor + 1;
    END IF;

    SET v_label = CONCAT(v_major, '.', v_minor);
    SET v_old_status = v_doc_status;

    -- Create new version
    INSERT INTO document_version
      (Document_ID, Major_Version, Minor_Version, Version_Label,
       Change_Description, Revision_Reason, Status, Created_By,
       Restored_From_Version_ID)
    VALUES
      (p_document_id, v_major, v_minor, v_label,
       p_change_description, p_revision_reason, 'DRAFT', p_created_by,
       NULL);

    SET v_version_id = LAST_INSERT_ID();

    -- Demote previous current version
    UPDATE document_version SET Is_Current = 0
    WHERE Document_ID = p_document_id AND Is_Current = 1;

    -- Set new version as current
    UPDATE document_version SET Is_Current = 1
    WHERE Version_ID = v_version_id;

    -- Update document master
    UPDATE document SET
      Major_Version = v_major,
      Minor_Version = v_minor,
      Current_Version_ID = v_version_id,
      Status = 'DRAFT',
      Updated_By = p_created_by
    WHERE Document_ID = p_document_id;

    -- Timeline
    INSERT INTO document_timeline
      (Document_ID, Version_ID, From_Status, To_Status, Action,
       Reason, Performed_By, IP_Address, User_Agent)
    VALUES
      (p_document_id, v_version_id, v_old_status, 'DRAFT',
       CONCAT('VERSION_', IF(p_is_major, 'MAJOR', 'MINOR'), '_CREATED'),
       p_change_description, p_created_by, p_ip_address, p_user_agent);

    SELECT v_version_id AS versionId, v_label AS versionLabel;
    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- List Document Versions (paginated)
-- ============================================================
CREATE PROCEDURE sp_list_document_versions(
  IN  p_document_id   INT,
  IN  p_status        VARCHAR(30),
  IN  p_page          INT,
  IN  p_page_size     INT,
  OUT p_success       TINYINT,
  OUT p_error_code    VARCHAR(100),
  OUT p_error_message VARCHAR(500)
)
BEGIN
  DECLARE v_offset INT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0; SET p_error_code = 'DB_ERROR';
  END;
  SET v_offset = (COALESCE(p_page, 1) - 1) * COALESCE(p_page_size, 50);

  SELECT SQL_CALC_FOUND_ROWS
    dv.*, u.Full_Name AS Created_By_Name,
    u2.Full_Name AS Superseded_By_Name,
    dv_restore.Version_Label AS Restored_From_Label,
    dv_super.Version_Label AS Superseded_By_Label
  FROM document_version dv
  LEFT JOIN user_master u ON u.User_ID = dv.Created_By
  LEFT JOIN user_master u2 ON u2.User_ID = dv.Superseded_By_User_ID
  LEFT JOIN document_version dv_restore ON dv_restore.Version_ID = dv.Restored_From_Version_ID
  LEFT JOIN document_version dv_super ON dv_super.Version_ID = dv.Superseded_By_Version_ID
  WHERE dv.Document_ID = p_document_id
    AND (p_status IS NULL OR dv.Status = p_status)
  ORDER BY dv.Major_Version DESC, dv.Minor_Version DESC
  LIMIT v_offset, COALESCE(p_page_size, 50);

  SELECT FOUND_ROWS() AS total;
  SET p_success = 1;
END;

-- ============================================================
-- Get Document Version Detail
-- ============================================================
CREATE PROCEDURE sp_get_document_version(
  IN  p_version_id    INT,
  OUT p_success       TINYINT,
  OUT p_error_code    VARCHAR(100),
  OUT p_error_message VARCHAR(500)
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0; SET p_error_code = 'DB_ERROR';
  END;

  SELECT dv.*, u.Full_Name AS Created_By_Name,
         u2.Full_Name AS Approved_By_Name,
         u3.Full_Name AS Superseded_By_Name,
         d.Document_Number, d.Title AS Document_Title,
         dv_restore.Version_Label AS Restored_From_Label,
         dv_super.Version_Label AS Superseded_By_Label
  FROM document_version dv
  JOIN document d ON d.Document_ID = dv.Document_ID
  LEFT JOIN user_master u ON u.User_ID = dv.Created_By
  LEFT JOIN user_master u2 ON u2.User_ID = dv.Approved_By
  LEFT JOIN user_master u3 ON u3.User_ID = dv.Superseded_By_User_ID
  LEFT JOIN document_version dv_restore ON dv_restore.Version_ID = dv.Restored_From_Version_ID
  LEFT JOIN document_version dv_super ON dv_super.Version_ID = dv.Superseded_By_Version_ID
  WHERE dv.Version_ID = p_version_id;

  SET p_success = 1;
END;

-- ============================================================
-- Compare Document Versions
-- ============================================================
CREATE PROCEDURE sp_compare_document_versions(
  IN  p_version_id_a  INT,
  IN  p_version_id_b  INT,
  OUT p_success       TINYINT,
  OUT p_error_code    VARCHAR(100),
  OUT p_error_message VARCHAR(500)
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0; SET p_error_code = 'DB_ERROR';
  END;

  -- Version A
  SELECT dv_a.*, u_a.Full_Name AS Created_By_Name
  FROM document_version dv_a
  LEFT JOIN user_master u_a ON u_a.User_ID = dv_a.Created_By
  WHERE dv_a.Version_ID = p_version_id_a;

  -- Version B
  SELECT dv_b.*, u_b.Full_Name AS Created_By_Name
  FROM document_version dv_b
  LEFT JOIN user_master u_b ON u_b.User_ID = dv_b.Created_By
  WHERE dv_b.Version_ID = p_version_id_b;

  -- Comparison summary
  SELECT
    dv_a.Version_Label AS Version_A,
    dv_b.Version_Label AS Version_B,
    dv_a.Change_Description AS Change_A,
    dv_b.Change_Description AS Change_B,
    dv_a.Revision_Reason AS Reason_A,
    dv_b.Revision_Reason AS Reason_B,
    dv_a.Status AS Status_A,
    dv_b.Status AS Status_B,
    dv_a.Created_At AS Created_A,
    dv_b.Created_At AS Created_B,
    CASE WHEN dv_a.Major_Version != dv_b.Major_Version THEN 'MAJOR'
         WHEN dv_a.Minor_Version != dv_b.Minor_Version THEN 'MINOR'
         ELSE 'SAME' END AS Difference_Type;

  SET p_success = 1;
END;

-- ============================================================
-- Restore Document Version
-- ============================================================
CREATE PROCEDURE sp_restore_document_version(
  IN  p_document_id        INT,
  IN  p_restore_version_id INT,
  IN  p_created_by         INT,
  IN  p_reason             TEXT,
  IN  p_ip_address         VARCHAR(45),
  IN  p_user_agent         VARCHAR(500),
  OUT p_success            TINYINT,
  OUT p_error_code         VARCHAR(100),
  OUT p_error_message      VARCHAR(500)
)
BEGIN
  DECLARE v_doc_status VARCHAR(30);
  DECLARE v_restore_version_status VARCHAR(30);
  DECLARE v_major INT;
  DECLARE v_minor INT;
  DECLARE v_label VARCHAR(20);
  DECLARE v_new_version_id INT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0; SET p_error_code = 'DB_ERROR';
  END;

  SELECT Status INTO v_doc_status FROM document WHERE Document_ID = p_document_id;
  SELECT Status INTO v_restore_version_status FROM document_version WHERE Version_ID = p_restore_version_id;

  IF v_doc_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND';
    SET p_error_message = 'Document not found';
  ELSEIF v_restore_version_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'VERSION_NOT_FOUND';
    SET p_error_message = 'Version to restore not found';
  ELSEIF v_doc_status NOT IN ('DRAFT','REVISION','EFFECTIVE') THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS';
    SET p_error_message = CONCAT('Cannot restore version in document status: ', v_doc_status);
  ELSE
    -- Get current version numbers and increment minor
    SELECT Major_Version, Minor_Version INTO v_major, v_minor
    FROM document WHERE Document_ID = p_document_id;
    SET v_minor = v_minor + 1;
    SET v_label = CONCAT(v_major, '.', v_minor);

    -- Create new version as a copy of the restored version
    INSERT INTO document_version
      (Document_ID, Major_Version, Minor_Version, Version_Label,
       Change_Description, Revision_Reason, Status, Created_By,
       Restored_From_Version_ID)
    VALUES
      (p_document_id, v_major, v_minor, v_label,
       CONCAT('Restored from version ', (SELECT Version_Label FROM document_version WHERE Version_ID = p_restore_version_id)),
       p_reason, 'DRAFT', p_created_by,
       p_restore_version_id);

    SET v_new_version_id = LAST_INSERT_ID();

    -- Demote previous current version
    UPDATE document_version SET Is_Current = 0
    WHERE Document_ID = p_document_id AND Is_Current = 1;

    -- Set new version as current
    UPDATE document_version SET Is_Current = 1
    WHERE Version_ID = v_new_version_id;

    -- Update document master
    UPDATE document SET
      Minor_Version = v_minor,
      Current_Version_ID = v_new_version_id,
      Status = 'DRAFT',
      Updated_By = p_created_by
    WHERE Document_ID = p_document_id;

    -- Timeline
    INSERT INTO document_timeline
      (Document_ID, Version_ID, From_Status, To_Status, Action,
       Reason, Performed_By, IP_Address, User_Agent)
    VALUES
      (p_document_id, v_new_version_id, v_doc_status, 'DRAFT',
       'VERSION_RESTORED',
       CONCAT('Restored from version ', (SELECT Version_Label FROM document_version WHERE Version_ID = p_restore_version_id), IFNULL(CONCAT(': ', p_reason), '')),
       p_created_by, p_ip_address, p_user_agent);

    SELECT v_new_version_id AS versionId, v_label AS versionLabel;
    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- Supersede Document Version
-- ============================================================
CREATE PROCEDURE sp_supersede_document_version(
  IN  p_version_id          INT,
  IN  p_superseded_by_id    INT,
  IN  p_user_id             INT,
  IN  p_reason              TEXT,
  IN  p_ip_address          VARCHAR(45),
  IN  p_user_agent          VARCHAR(500),
  OUT p_success             TINYINT,
  OUT p_error_code          VARCHAR(100),
  OUT p_error_message       VARCHAR(500)
)
BEGIN
  DECLARE v_ver_status VARCHAR(30);
  DECLARE v_doc_id INT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0; SET p_error_code = 'DB_ERROR';
  END;

  SELECT dv.Status, dv.Document_ID INTO v_ver_status, v_doc_id
  FROM document_version dv WHERE dv.Version_ID = p_version_id;

  IF v_ver_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND';
    SET p_error_message = 'Version not found';
  ELSEIF v_ver_status NOT IN ('EFFECTIVE','APPROVED') THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS';
    SET p_error_message = CONCAT('Cannot supersede version in status: ', v_ver_status);
  ELSE
    UPDATE document_version SET
      Status = 'SUPERSEDED',
      Superseded_By_Version_ID = p_superseded_by_id,
      Superseded_At = NOW(),
      Superseded_By_User_ID = p_user_id,
      Is_Current = 0
    WHERE Version_ID = p_version_id;

    -- Timeline
    INSERT INTO document_timeline
      (Document_ID, Version_ID, From_Status, To_Status, Action,
       Reason, Performed_By, IP_Address, User_Agent)
    VALUES
      (v_doc_id, p_version_id, v_ver_status, 'SUPERSEDED',
       'VERSION_SUPERSEDED',
       CONCAT('Superseded by version ', (SELECT Version_Label FROM document_version WHERE Version_ID = p_superseded_by_id), IFNULL(CONCAT(': ', p_reason), '')),
       p_user_id, p_ip_address, p_user_agent);

    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- Get Version History (comprehensive)
-- ============================================================
CREATE PROCEDURE sp_get_version_history(
  IN  p_document_id   INT,
  OUT p_success       TINYINT,
  OUT p_error_code    VARCHAR(100),
  OUT p_error_message VARCHAR(500)
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0; SET p_error_code = 'DB_ERROR';
  END;

  -- Version summary
  SELECT
    dv.Version_ID,
    dv.Major_Version,
    dv.Minor_Version,
    dv.Version_Label,
    dv.Change_Description,
    dv.Revision_Reason,
    dv.Status,
    dv.Is_Current,
    dv.Effective_Date,
    dv.Created_At,
    dv_restore.Version_Label AS Restored_From_Label,
    dv_super.Version_Label AS Superseded_By_Label,
    u1.Full_Name AS Created_By_Name,
    u2.Full_Name As Approved_By_Name,
    u3.Full_Name AS Superseded_By_Name,
    d.Version_Notes
  FROM document_version dv
  JOIN document d ON d.Document_ID = dv.Document_ID
  LEFT JOIN document_version dv_restore ON dv_restore.Version_ID = dv.Restored_From_Version_ID
  LEFT JOIN document_version dv_super ON dv_super.Version_ID = dv.Superseded_By_Version_ID
  LEFT JOIN user_master u1 ON u1.User_ID = dv.Created_By
  LEFT JOIN user_master u2 ON u2.User_ID = dv.Approved_By
  LEFT JOIN user_master u3 ON u3.User_ID = dv.Superseded_By_User_ID
  WHERE dv.Document_ID = p_document_id
  ORDER BY dv.Major_Version DESC, dv.Minor_Version DESC;

  -- Timeline entries for version events
  SELECT dt.*, u.Full_Name AS Performed_By_Name
  FROM document_timeline dt
  LEFT JOIN user_master u ON u.User_ID = dt.Performed_By
  WHERE dt.Document_ID = p_document_id
    AND dt.Action IN ('VERSION_MAJOR_CREATED','VERSION_MINOR_CREATED',
                      'VERSION_RESTORED','VERSION_SUPERSEDED',
                      'CREATED','MADE_EFFECTIVE','SUBMITTED_FOR_REVIEW',
                      'SUBMITTED_FOR_APPROVAL','SUPERSEDED','ARCHIVED')
  ORDER BY dt.Performed_At DESC;

  -- Summary counts
  SELECT
    COUNT(*) AS Total_Versions,
    SUM(CASE WHEN dv.Status = 'DRAFT' THEN 1 ELSE 0 END) AS Draft_Count,
    SUM(CASE WHEN dv.Status = 'EFFECTIVE' THEN 1 ELSE 0 END) AS Effective_Count,
    SUM(CASE WHEN dv.Status = 'SUPERSEDED' THEN 1 ELSE 0 END) AS Superseded_Count,
    SUM(CASE WHEN dv.Is_Current = 1 THEN 1 ELSE 0 END) AS Current_Count
  FROM document_version dv
  WHERE dv.Document_ID = p_document_id;

  SET p_success = 1;
END;
