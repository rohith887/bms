-- PBLMS Migration 053: DMS Review Workflow
-- ============================================================
-- Phase 11.4: Document Review Workflow & Controlled Approval
-- Implements: ALTER ENUM + sp_assign_document_reviewer,
--   sp_list_assigned_reviewers, sp_list_pending_reviews,
--   sp_submit_review_decision, sp_get_document_review_history,
--   sp_remove_document_reviewer

-- ============================================================
-- 1. Add RETURNED_FOR_REVISION to document_reviewer.Status ENUM
-- ============================================================
ALTER TABLE document_reviewer
  MODIFY COLUMN Status
  ENUM('PENDING','IN_PROGRESS','APPROVED','REJECTED','SKIPPED','RETURNED_FOR_REVISION')
  NOT NULL DEFAULT 'PENDING';

-- ============================================================
-- 2. Stored Procedures
-- ============================================================

DROP PROCEDURE IF EXISTS sp_assign_document_reviewer;
DROP PROCEDURE IF EXISTS sp_list_assigned_reviewers;
DROP PROCEDURE IF EXISTS sp_list_pending_reviews;
DROP PROCEDURE IF EXISTS sp_submit_review_decision;
DROP PROCEDURE IF EXISTS sp_get_document_review_history;
DROP PROCEDURE IF EXISTS sp_remove_document_reviewer;

-- ============================================================
-- Assign/Add a reviewer to a document
-- ============================================================
CREATE PROCEDURE sp_assign_document_reviewer(
  IN  p_document_id      INT,
  IN  p_version_id       INT,
  IN  p_reviewer_user_id INT,
  IN  p_review_type      VARCHAR(30),
  IN  p_review_order     INT,
  IN  p_due_date         DATE,
  IN  p_assigned_by      INT,
  OUT p_success          TINYINT,
  OUT p_error_code       VARCHAR(100),
  OUT p_error_message    VARCHAR(500)
)
BEGIN
  DECLARE v_doc_exists INT;
  DECLARE v_already_assigned INT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0; SET p_error_code = 'DB_ERROR';
  END;

  SELECT COUNT(*) INTO v_doc_exists FROM document WHERE Document_ID = p_document_id;
  IF v_doc_exists = 0 THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND';
    SET p_error_message = 'Document not found';
  ELSE
    SELECT COUNT(*) INTO v_already_assigned
    FROM document_reviewer
    WHERE Document_ID = p_document_id AND Reviewer_User_ID = p_reviewer_user_id
      AND Status NOT IN ('SKIPPED');

    IF v_already_assigned > 0 THEN
      SET p_success = 0; SET p_error_code = 'ALREADY_ASSIGNED';
      SET p_error_message = 'User is already assigned as a reviewer for this document';
    ELSE
      INSERT INTO document_reviewer
        (Document_ID, Version_ID, Reviewer_User_ID, Review_Type, Review_Order, Due_Date)
      VALUES
        (p_document_id, p_version_id, p_reviewer_user_id,
         COALESCE(p_review_type, 'TECHNICAL'), COALESCE(p_review_order, 1), p_due_date);

      INSERT INTO document_timeline
        (Document_ID, Action, Reason, Performed_By)
      VALUES (p_document_id, 'REVIEWER_ASSIGNED',
              CONCAT('Reviewer ', p_reviewer_user_id, ' assigned (', COALESCE(p_review_type, 'TECHNICAL'), ')'),
              p_assigned_by);

      SELECT LAST_INSERT_ID() AS reviewerId;
      SET p_success = 1;
    END IF;
  END IF;
END;

-- ============================================================
-- List reviewers assigned to a document
-- ============================================================
CREATE PROCEDURE sp_list_assigned_reviewers(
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

  SELECT dr.*, u.Full_Name AS Reviewer_Name, u.Role AS Reviewer_Role
  FROM document_reviewer dr
  LEFT JOIN user_master u ON u.User_ID = dr.Reviewer_User_ID
  WHERE dr.Document_ID = p_document_id
  ORDER BY dr.Review_Order ASC, dr.Reviewer_ID ASC;

  SET p_success = 1;
END;

-- ============================================================
-- List pending reviews for a specific user
-- ============================================================
CREATE PROCEDURE sp_list_pending_reviews(
  IN  p_user_id       INT,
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

  SET v_offset = (COALESCE(p_page, 1) - 1) * COALESCE(p_page_size, 25);
  SET @v_limit = COALESCE(p_page_size, 25);

  SELECT SQL_CALC_FOUND_ROWS
    dr.*, d.Document_Number, d.Title, d.Document_Type, d.Status AS Doc_Status,
    d.Major_Version, d.Minor_Version,
    u.Full_Name As Reviewer_Name,
    au.Full_Name As Assigned_By_Name
  FROM document_reviewer dr
  JOIN document d ON d.Document_ID = dr.Document_ID
  LEFT JOIN user_master u ON u.User_ID = dr.Reviewer_User_ID
  LEFT JOIN user_master au ON au.User_ID = d.Created_By
  WHERE dr.Reviewer_User_ID = p_user_id
    AND (p_status IS NULL OR dr.Status = p_status)
  ORDER BY dr.Created_At DESC
  LIMIT v_offset, @v_limit;

  SELECT FOUND_ROWS() AS total;
  SET p_success = 1;
END;

-- ============================================================
-- Submit a review decision (approve/reject/return) with e-signature
-- ============================================================
CREATE PROCEDURE sp_submit_review_decision(
  IN  p_reviewer_id           INT,
  IN  p_user_id               INT,
  IN  p_decision              VARCHAR(30),
  IN  p_comments              TEXT,
  IN  p_electronic_signature  JSON,
  IN  p_ip_address            VARCHAR(45),
  IN  p_user_agent            VARCHAR(500),
  OUT p_success               TINYINT,
  OUT p_error_code            VARCHAR(100),
  OUT p_error_message         VARCHAR(500)
)
BEGIN
  DECLARE v_document_id INT;
  DECLARE v_reviewer_user_id INT;
  DECLARE v_current_status VARCHAR(30);
  DECLARE v_doc_status VARCHAR(30);

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0; SET p_error_code = 'DB_ERROR';
  END;

  -- Validate the reviewer record
  SELECT Document_ID, Reviewer_User_ID, Status
    INTO v_document_id, v_reviewer_user_id, v_current_status
  FROM document_reviewer
  WHERE Reviewer_ID = p_reviewer_id;

  IF v_document_id IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND';
    SET p_error_message = 'Reviewer record not found';
  ELSEIF v_reviewer_user_id != p_user_id THEN
    SET p_success = 0; SET p_error_code = 'FORBIDDEN';
    SET p_error_message = 'This review is not assigned to you';
  ELSEIF v_current_status NOT IN ('PENDING','IN_PROGRESS') THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS';
    SET p_error_message = CONCAT('Review already completed with status: ', v_current_status);
  ELSEIF p_decision NOT IN ('APPROVED','REJECTED','RETURNED_FOR_REVISION','SKIPPED') THEN
    SET p_success = 0; SET p_error_code = 'INVALID_DECISION';
    SET p_error_message = CONCAT('Invalid decision: ', p_decision);
  ELSE
    -- Update reviewer record
    UPDATE document_reviewer SET
      Status = p_decision,
      Comments = COALESCE(p_comments, Comments),
      Reviewed_At = NOW(),
      Electronic_Signature = p_electronic_signature
    WHERE Reviewer_ID = p_reviewer_id;

    -- Get current document status
    SELECT Status INTO v_doc_status FROM document WHERE Document_ID = v_document_id;

    -- Log timeline entry
    INSERT INTO document_timeline
      (Document_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
    VALUES (v_document_id, v_current_status, p_decision,
            CONCAT('REVIEW_', p_decision),
            p_comments, p_user_id, p_ip_address, p_user_agent);

    -- If RETURNED_FOR_REVISION, move document back to DRAFT/REVISION
    IF p_decision = 'RETURNED_FOR_REVISION' AND v_doc_status = 'UNDER_REVIEW' THEN
      UPDATE document SET Status = 'REVISION', Updated_By = p_user_id
      WHERE Document_ID = v_document_id;

      INSERT INTO document_timeline
        (Document_ID, From_Status, To_Status, Action, Reason, Performed_By, IP_Address, User_Agent)
      VALUES (v_document_id, 'UNDER_REVIEW', 'REVISION', 'RETURNED_FOR_REVISION',
              CONCAT('Document returned for revision: ', p_comments),
              p_user_id, p_ip_address, p_user_agent);
    END IF;

    SET p_success = 1;
  END IF;
END;

-- ============================================================
-- Get review history for a document
-- ============================================================
CREATE PROCEDURE sp_get_document_review_history(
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

  SELECT dr.*, u.Full_Name AS Reviewer_Name, u.Role AS Reviewer_Role,
         d.Document_Number, d.Title, d.Status AS Doc_Status
  FROM document_reviewer dr
  LEFT JOIN user_master u ON u.User_ID = dr.Reviewer_User_ID
  LEFT JOIN document d ON d.Document_ID = dr.Document_ID
  WHERE dr.Document_ID = p_document_id
  ORDER BY dr.Review_Order ASC, dr.Reviewed_At ASC;

  SET p_success = 1;
END;

-- ============================================================
-- Remove a reviewer from a document
-- ============================================================
CREATE PROCEDURE sp_remove_document_reviewer(
  IN  p_reviewer_id   INT,
  IN  p_user_id       INT,
  OUT p_success       TINYINT,
  OUT p_error_code    VARCHAR(100),
  OUT p_error_message VARCHAR(500)
)
BEGIN
  DECLARE v_document_id INT;
  DECLARE v_review_status VARCHAR(30);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    GET DIAGNOSTICS CONDITION 1 p_error_message = MESSAGE_TEXT;
    SET p_success = 0; SET p_error_code = 'DB_ERROR';
  END;

  SELECT Document_ID, Status INTO v_document_id, v_review_status
  FROM document_reviewer WHERE Reviewer_ID = p_reviewer_id;

  IF v_document_id IS NULL THEN
    SET p_success = 0; SET p_error_code = 'NOT_FOUND';
    SET p_error_message = 'Reviewer record not found';
  ELSEIF v_review_status IN ('APPROVED','REJECTED') THEN
    SET p_success = 0; SET p_error_code = 'INVALID_STATUS';
    SET p_error_message = 'Cannot remove reviewer who has already submitted a decision';
  ELSE
    DELETE FROM document_reviewer WHERE Reviewer_ID = p_reviewer_id;

    INSERT INTO document_timeline
      (Document_ID, Action, Reason, Performed_By)
    VALUES (v_document_id, 'REVIEWER_REMOVED',
            CONCAT('Reviewer ', p_reviewer_id, ' removed'), p_user_id);

    SET p_success = 1;
  END IF;
END;
