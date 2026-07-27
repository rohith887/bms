-- PBLMS Migration 051: DMS Version Control Schema Extensions
-- ================================================================
-- Phase 11.3 Document Version Control
-- Adds columns to document_version for full version lifecycle tracking

ALTER TABLE document_version
  ADD COLUMN Superseded_By_Version_ID INT NULL AFTER Approved_At,
  ADD COLUMN Superseded_At DATETIME NULL AFTER Superseded_By_Version_ID,
  ADD COLUMN Superseded_By_User_ID INT NULL AFTER Superseded_At,
  ADD COLUMN Restored_From_Version_ID INT NULL AFTER Superseded_By_User_ID,
  ADD COLUMN Version_Notes TEXT NULL AFTER Restored_From_Version_ID;
