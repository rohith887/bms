-- PBLMS Migration 050: DMS Stored Procedures
-- ============================================================
-- Phase 11.1 Foundation

DROP PROCEDURE IF EXISTS sp_generate_document_number;
DROP PROCEDURE IF EXISTS sp_create_document;
DROP PROCEDURE IF EXISTS sp_get_document;
DROP PROCEDURE IF EXISTS sp_list_documents;
DROP PROCEDURE IF EXISTS sp_update_document;
DROP PROCEDURE IF EXISTS sp_delete_document;
DROP PROCEDURE IF EXISTS sp_submit_for_review;
DROP PROCEDURE IF EXISTS sp_submit_doc_for_approval;
DROP PROCEDURE IF EXISTS sp_make_doc_effective;
DROP PROCEDURE IF EXISTS sp_supersede_document;
DROP PROCEDURE IF EXISTS sp_archive_document;
DROP PROCEDURE IF EXISTS sp_get_document_timeline;
DROP PROCEDURE IF EXISTS sp_get_dms_dashboard_kpis;
DROP PROCEDURE IF EXISTS sp_list_document_categories;
DROP PROCEDURE IF EXISTS sp_manage_document_category;

-- ============================================================
-- Document Number Generation
-- ============================================================
CREATE PROCEDURE sp_generate_document_number(
  IN  p_doc_type   VARCHAR(30),
  OUT p_doc_number VARCHAR(30),
  OUT p_success    TINYINT,
  OUT p_error_code VARCHAR(100),
  OUT p_error_message VARCHAR(500)
)
BEGIN
  DECLARE v_year INT;
  DECLARE v_seq INT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0; SET p_error_code = 'DB_ERROR';
  END;
  SET v_year = YEAR(CURDATE());
  INSERT INTO document_sequence (Doc_Type, Year) VALUES (p_doc_type, v_year);
  SET v_seq = LAST_INSERT_ID();
  SET p_doc_number = CONCAT('DOC-', p_doc_type, '-', v_year, '-', LPAD(v_seq, 4, '0'));
  SET p_success = 1;
END;

-- ============================================================
-- Create Document
-- ============================================================
CREATE PROCEDURE sp_create_document(
  IN  p_title            VARCHAR(500),
  IN  p_document_type    VARCHAR(30),
  IN  p_category_id      INT,
  IN  p_department       VARCHAR(100),
  IN  p_description      TEXT,
  IN  p_purpose          TEXT,
  IN  p_scope            TEXT,
  IN  p_owner_user_id    INT,
  IN  p_confidentiality  VARCHAR(20),
  IN  p_review_period    INT,
  IN  p_keywords         JSON,
  IN  p_custom_metadata  JSON,
  IN  p_related_module   VARCHAR(50),
  IN  p_related_module_id INT,
  IN  p_created_by       INT,
  OUT p_success          TINYINT,
  OUT p_error_code       VARCHAR(100),
  OUT p_error_message    VARCHAR(500)
)
BEGIN
  DECLARE v_doc_number VARCHAR(30);
  DECLARE v_doc_id INT;
  DECLARE v_type_code VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0; SET p_error_code = 'DB_ERROR';
  END;

  -- Map document type to code for numbering
  SET v_type_code = CASE p_document_type
    WHEN 'SOP' THEN 'SOP'
    WHEN 'WORK_INSTRUCTION' THEN 'WI'
    WHEN 'FORM' THEN 'FRM'
    WHEN 'TEMPLATE' THEN 'TPL'
    WHEN 'SPECIFICATION' THEN 'SPEC'
    WHEN 'VALIDATION_PROTOCOL' THEN 'VP'
    WHEN 'VALIDATION_REPORT' THEN 'VR'
    WHEN 'MANUAL' THEN 'MAN'
    WHEN 'POLICY' THEN 'POL'
    WHEN 'CERTIFICATE' THEN 'CERT'
    WHEN 'DRAWING' THEN 'DWG'
    WHEN 'CONTROLLED_DOCUMENT' THEN 'CD'
    WHEN 'EXTERNAL_REFERENCE' THEN 'EXT'
    ELSE 'DOC'
  END;

  CALL sp_generate_document_number(v_type_code, v_doc_number, @s, @ec, @em);
  IF @s = 0 THEN
    SET p_success = 0; SET p_error_code = @ec; SET p_error_message = @em;
  ELSE
    INSERT INTO document
      (Document_Number, Title, Document_Type, Category_ID, Department,
       Description, Purpose, Scope, Status, Major_Version, Minor_Version,
       Owner_User_ID, Author_User_ID, Confidentiality, Review_Period_Days,
       Keywords, Custom_Metadata, Related_Module, Related_Module_ID, Created_By)
    VALUES
      (v_doc_number, p_title, p_document_type, p_category_id, p_department,
       p_description, p_purpose, p_scope, 'DRAFT', 1, 0,
       COALESCE(p_owner_user_id, p_created_by), p_created_by,
       COALESCE(p_confidentiality, 'INTERNAL'), COALESCE(p_review_period, 730),
       p_keywords, p_custom_metadata, p_related_module, p_related_module_id, p_created_by);

    SET v_doc_id = LAST_INSERT_ID();

    INSERT INTO document_timeline
      (Document_ID, From_Status, To_Status, Action, Performed_By)
    VALUES (v_doc_id, NULL, 'DRAFT', 'CREATED', p_created_by);

    SELECT v_doc_id AS documentId, v_doc_number AS documentNumber;
    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- Get Document (with version info)
-- ============================================================
CREATE PROCEDURE sp_get_document(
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

  SELECT d.*, u1.Full_Name AS Owner_Name, u2.Full_Name AS Author_Name,
         u3.Full_Name AS Created_By_Name, dc.Category_Name
  FROM document d
  LEFT JOIN user_master u1 ON u1.User_ID = d.Owner_User_ID
  LEFT JOIN user_master u2 ON u2.User_ID = d.Author_User_ID
  LEFT JOIN user_master u3 ON u3.User_ID = d.Created_By
  LEFT JOIN document_category dc ON dc.Category_ID = d.Category_ID
  WHERE d.Document_ID = p_document_id;

  -- Versions
  SELECT dv.*, u.Full_Name AS Created_By_Name
  FROM document_version dv
  LEFT JOIN user_master u ON u.User_ID = dv.Created_By
  WHERE dv.Document_ID = p_document_id
  ORDER BY dv.Major_Version DESC, dv.Minor_Version DESC;

  -- Timeline
  SELECT dt.*, u.Full_Name AS Performed_By_Name
  FROM document_timeline dt
  LEFT JOIN user_master u ON u.User_ID = dt.Performed_By
  WHERE dt.Document_ID = p_document_id
  ORDER BY dt.Performed_At DESC;

  -- Tags
  SELECT Tag_Name FROM document_tag WHERE Document_ID = p_document_id;

  SET p_success = 1;
END;

-- ============================================================
-- List Documents (paginated, filtered)
-- ============================================================
CREATE PROCEDURE sp_list_documents(
  IN  p_status          VARCHAR(30),
  IN  p_document_type   VARCHAR(30),
  IN  p_category_id     INT,
  IN  p_department      VARCHAR(100),
  IN  p_owner_id        INT,
  IN  p_confidentiality VARCHAR(20),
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
    SET p_success = 0; SET p_error_code = 'DB_ERROR';
  END;
  SET v_offset = (COALESCE(p_page, 1) - 1) * COALESCE(p_page_size, 25);

  SET @v_limit = COALESCE(p_page_size, 25);

  SELECT SQL_CALC_FOUND_ROWS
    d.Document_ID, d.Document_Number, d.Title, d.Document_Type, d.Status,
    d.Department, d.Major_Version, d.Minor_Version, d.Effective_Date,
    d.Expiry_Date, d.Confidentiality, d.Created_At, d.Updated_At,
    u.Full_Name AS Owner_Name, dc.Category_Name
  FROM document d
  LEFT JOIN user_master u ON u.User_ID = d.Owner_User_ID
  LEFT JOIN document_category dc ON dc.Category_ID = d.Category_ID
  WHERE (p_status IS NULL OR d.Status = p_status)
    AND (p_document_type IS NULL OR d.Document_Type = p_document_type)
    AND (p_category_id IS NULL OR d.Category_ID = p_category_id)
    AND (p_department IS NULL OR d.Department = p_department)
    AND (p_owner_id IS NULL OR d.Owner_User_ID = p_owner_id)
    AND (p_confidentiality IS NULL OR d.Confidentiality = p_confidentiality)
    AND (p_search IS NULL OR d.Title LIKE CONCAT('%',p_search,'%')
         OR d.Document_Number LIKE CONCAT('%',p_search,'%'))
    AND (p_from_date IS NULL OR d.Created_At >= p_from_date)
    AND (p_to_date IS NULL OR d.Created_At <= p_to_date)
  ORDER BY d.Updated_At DESC, d.Created_At DESC
  LIMIT v_offset, 25;

  SELECT FOUND_ROWS() AS total;
  SET p_success = 1;
END;

-- ============================================================
-- Update Document (DRAFT only)
-- ============================================================
CREATE PROCEDURE sp_update_document(
  IN  p_document_id     INT,
  IN  p_title           VARCHAR(500),
  IN  p_description     TEXT,
  IN  p_purpose         TEXT,
  IN  p_scope           TEXT,
  IN  p_category_id     INT,
  IN  p_department      VARCHAR(100),
  IN  p_confidentiality VARCHAR(20),
  IN  p_review_period   INT,
  IN  p_keywords        JSON,
  IN  p_custom_metadata JSON,
  IN  p_updated_by      INT,
  OUT p_success         TINYINT,
  OUT p_error_code      VARCHAR(100),
  OUT p_error_message   VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0; SET p_error_code = 'DB_ERROR';
  END;
  SELECT Status INTO v_status FROM document WHERE Document_ID = p_document_id;
  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Document not found';
  ELSEIF v_status NOT IN ('DRAFT','REVISION') THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS';
    SET p_error_message = CONCAT('Cannot update document in status: ', v_status);
  ELSE
    UPDATE document SET
      Title = COALESCE(p_title, Title),
      Description = COALESCE(p_description, Description),
      Purpose = COALESCE(p_purpose, Purpose),
      Scope = COALESCE(p_scope, Scope),
      Category_ID = COALESCE(p_category_id, Category_ID),
      Department = COALESCE(p_department, Department),
      Confidentiality = COALESCE(p_confidentiality, Confidentiality),
      Review_Period_Days = COALESCE(p_review_period, Review_Period_Days),
      Keywords = COALESCE(p_keywords, Keywords),
      Custom_Metadata = COALESCE(p_custom_metadata, Custom_Metadata),
      Updated_By = p_updated_by
    WHERE Document_ID = p_document_id;
    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- Delete Document (DRAFT only)
-- ============================================================
CREATE PROCEDURE sp_delete_document(
  IN  p_document_id   INT,
  IN  p_user_id       INT,
  OUT p_success       TINYINT,
  OUT p_error_code    VARCHAR(100),
  OUT p_error_message VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0; SET p_error_code = 'DB_ERROR';
  END;
  SELECT Status INTO v_status FROM document WHERE Document_ID = p_document_id;
  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Document not found';
  ELSEIF v_status != 'DRAFT' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS';
    SET p_error_message = 'Only DRAFT documents can be deleted';
  ELSE
    DELETE FROM document WHERE Document_ID = p_document_id;
    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- Submit for Review
-- ============================================================
CREATE PROCEDURE sp_submit_for_review(
  IN  p_document_id   INT,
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
    SET p_success = 0; SET p_error_code = 'DB_ERROR';
  END;
  SELECT Status INTO v_status FROM document WHERE Document_ID = p_document_id;
  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Document not found';
  ELSEIF v_status NOT IN ('DRAFT','REVISION') THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS';
    SET p_error_message = CONCAT('Cannot submit for review in status: ', v_status);
  ELSE
    UPDATE document SET Status = 'UNDER_REVIEW', Updated_By = p_user_id
    WHERE Document_ID = p_document_id;
    INSERT INTO document_timeline
      (Document_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_document_id, v_status, 'UNDER_REVIEW', 'SUBMITTED_FOR_REVIEW', p_reason, p_user_id, p_ip_address, p_user_agent);
    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- Submit for Approval
-- ============================================================
CREATE PROCEDURE sp_submit_doc_for_approval(
  IN  p_document_id          INT,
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
    SET p_success = 0; SET p_error_code = 'DB_ERROR';
  END;
  SELECT Status INTO v_status FROM document WHERE Document_ID = p_document_id;
  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Document not found';
  ELSEIF v_status != 'UNDER_REVIEW' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS';
    SET p_error_message = CONCAT('Cannot submit for approval in status: ', v_status);
  ELSE
    UPDATE document SET Status = 'PENDING_APPROVAL',
      Electronic_Signature = p_electronic_signature, Updated_By = p_user_id
    WHERE Document_ID = p_document_id;
    INSERT INTO document_timeline
      (Document_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_document_id, 'UNDER_REVIEW', 'PENDING_APPROVAL', 'SUBMITTED_FOR_APPROVAL', p_reason, p_user_id, p_ip_address, p_user_agent);
    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- Make Document Effective
-- ============================================================
CREATE PROCEDURE sp_make_doc_effective(
  IN  p_document_id       INT,
  IN  p_user_id           INT,
  IN  p_approval_req_id   INT,
  IN  p_effective_date    DATE,
  IN  p_reason            VARCHAR(500),
  IN  p_ip_address        VARCHAR(45),
  IN  p_user_agent        VARCHAR(500),
  OUT p_success           TINYINT,
  OUT p_error_code        VARCHAR(100),
  OUT p_error_message     VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE v_review_period INT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0; SET p_error_code = 'DB_ERROR';
  END;
  SELECT Status, Review_Period_Days INTO v_status, v_review_period
  FROM document WHERE Document_ID = p_document_id;
  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Document not found';
  ELSEIF v_status != 'PENDING_APPROVAL' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS';
    SET p_error_message = CONCAT('Cannot make effective in status: ', v_status);
  ELSE
    UPDATE document SET
      Status = 'EFFECTIVE',
      Effective_Date = COALESCE(p_effective_date, CURDATE()),
      Expiry_Date = DATE_ADD(COALESCE(p_effective_date, CURDATE()), INTERVAL COALESCE(v_review_period, 730) DAY),
      Next_Review_Date = DATE_ADD(COALESCE(p_effective_date, CURDATE()), INTERVAL COALESCE(v_review_period, 730) DAY),
      Approval_Request_ID = p_approval_req_id,
      Updated_By = p_user_id
    WHERE Document_ID = p_document_id;
    INSERT INTO document_timeline
      (Document_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_document_id, 'PENDING_APPROVAL', 'EFFECTIVE', 'MADE_EFFECTIVE', p_reason, p_user_id, p_ip_address, p_user_agent);
    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- Supersede Document
-- ============================================================
CREATE PROCEDURE sp_supersede_document(
  IN  p_document_id        INT,
  IN  p_superseded_by_id   INT,
  IN  p_user_id            INT,
  IN  p_reason             VARCHAR(500),
  IN  p_ip_address         VARCHAR(45),
  IN  p_user_agent         VARCHAR(500),
  OUT p_success            TINYINT,
  OUT p_error_code         VARCHAR(100),
  OUT p_error_message      VARCHAR(500)
)
BEGIN
  DECLARE v_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0; SET p_error_code = 'DB_ERROR';
  END;
  SELECT Status INTO v_status FROM document WHERE Document_ID = p_document_id;
  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Document not found';
  ELSEIF v_status != 'EFFECTIVE' THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS';
    SET p_error_message = 'Only EFFECTIVE documents can be superseded';
  ELSE
    UPDATE document SET Status = 'SUPERSEDED', Superseded_By_ID = p_superseded_by_id,
      Updated_By = p_user_id WHERE Document_ID = p_document_id;
    INSERT INTO document_timeline
      (Document_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_document_id, 'EFFECTIVE', 'SUPERSEDED', 'SUPERSEDED', p_reason, p_user_id, p_ip_address, p_user_agent);
    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- Archive Document
-- ============================================================
CREATE PROCEDURE sp_archive_document(
  IN  p_document_id   INT,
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
    SET p_success = 0; SET p_error_code = 'DB_ERROR';
  END;
  SELECT Status INTO v_status FROM document WHERE Document_ID = p_document_id;
  IF v_status IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND'; SET p_error_message = 'Document not found';
  ELSEIF v_status NOT IN ('EFFECTIVE','SUPERSEDED') THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS';
    SET p_error_message = CONCAT('Cannot archive in status: ', v_status);
  ELSE
    UPDATE document SET Status = 'ARCHIVED', Updated_By = p_user_id
    WHERE Document_ID = p_document_id;
    INSERT INTO document_timeline
      (Document_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (p_document_id, v_status, 'ARCHIVED', 'ARCHIVED', p_reason, p_user_id, p_ip_address, p_user_agent);
    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- Dashboard KPIs
-- ============================================================
CREATE PROCEDURE sp_get_dms_dashboard_kpis(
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
  SELECT
    COUNT(*) AS Total_Documents,
    SUM(CASE WHEN Status='DRAFT' THEN 1 ELSE 0 END) AS Draft,
    SUM(CASE WHEN Status='UNDER_REVIEW' THEN 1 ELSE 0 END) AS Under_Review,
    SUM(CASE WHEN Status='PENDING_APPROVAL' THEN 1 ELSE 0 END) AS Pending_Approval,
    SUM(CASE WHEN Status='EFFECTIVE' THEN 1 ELSE 0 END) AS Effective,
    SUM(CASE WHEN Status='SUPERSEDED' THEN 1 ELSE 0 END) AS Superseded,
    SUM(CASE WHEN Status='ARCHIVED' THEN 1 ELSE 0 END) AS Archived,
    SUM(CASE WHEN Status='EFFECTIVE' AND Next_Review_Date IS NOT NULL
              AND Next_Review_Date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY) THEN 1 ELSE 0 END) AS Expiring_Soon,
    SUM(CASE WHEN Status='EFFECTIVE' AND Next_Review_Date IS NOT NULL
              AND Next_Review_Date < CURDATE() THEN 1 ELSE 0 END) AS Overdue_Review
  FROM document;
  SET p_success = 1;
END;

-- ============================================================
-- List Categories
-- ============================================================
CREATE PROCEDURE sp_list_document_categories(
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
  SELECT * FROM document_category WHERE Is_Active = 1 ORDER BY Sort_Order, Category_Name;
  SET p_success = 1;
END;

-- ============================================================
-- Manage Category (CRUD)
-- ============================================================
CREATE PROCEDURE sp_manage_document_category(
  IN  p_action         VARCHAR(20),
  IN  p_admin_id       INT,
  IN  p_category_id    INT,
  IN  p_category_name  VARCHAR(100),
  IN  p_category_code  VARCHAR(30),
  IN  p_parent_id      INT,
  IN  p_description    VARCHAR(500),
  IN  p_department     VARCHAR(100),
  IN  p_sort_order     INT,
  OUT p_success        TINYINT,
  OUT p_error_code     VARCHAR(100),
  OUT p_error_message  VARCHAR(500)
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0; SET p_error_code = 'DB_ERROR';
  END;
  IF p_action = 'CREATE' THEN
    INSERT INTO document_category
      (Category_Name, Category_Code, Parent_ID, Description, Department, Sort_Order, Created_By)
    VALUES (p_category_name, p_category_code, p_parent_id, p_description, p_department, COALESCE(p_sort_order, 0), p_admin_id);
    SELECT LAST_INSERT_ID() AS categoryId;
    SET p_success = 1;
  ELSEIF p_action = 'UPDATE' THEN
    UPDATE document_category SET
      Category_Name = COALESCE(p_category_name, Category_Name),
      Description = COALESCE(p_description, Description),
      Department = COALESCE(p_department, Department),
      Sort_Order = COALESCE(p_sort_order, Sort_Order)
    WHERE Category_ID = p_category_id;
    SET p_success = 1;
  ELSEIF p_action = 'DEACTIVATE' THEN
    UPDATE document_category SET Is_Active = 0 WHERE Category_ID = p_category_id;
    SET p_success = 1;
  ELSE
    SET p_success = 0; SET p_error_code = 'INVALID_ACTION';
    SET p_error_message = CONCAT('Invalid action: ', p_action);
  END IF;
END;

-- ============================================================
-- Get Document Timeline
-- ============================================================
CREATE PROCEDURE sp_get_document_timeline(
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
  SELECT dt.*, u.Full_Name AS Performed_By_Name
  FROM document_timeline dt
  LEFT JOIN user_master u ON u.User_ID = dt.Performed_By
  WHERE dt.Document_ID = p_document_id
  ORDER BY dt.Performed_At ASC;
  SET p_success = 1;
END;
