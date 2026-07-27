-- Migration: Add missing columns to alert_log table
-- Required by: Phase 1 alerts infrastructure (Assigned_At, Resolved_By)
-- Also expands Severity ENUM to include High, Medium, Low

ALTER TABLE alert_log
  ADD COLUMN Assigned_At DATETIME NULL AFTER Assigned_To,
  ADD COLUMN Resolved_By INT NULL AFTER Assigned_At;

ALTER TABLE alert_log
  MODIFY COLUMN Severity ENUM('Info','Low','Medium','High','Warning','Critical') NOT NULL DEFAULT 'Info';

-- Add foreign key for Resolved_By → user_master
ALTER TABLE alert_log
  ADD CONSTRAINT fk_alert_resolved_by FOREIGN KEY (Resolved_By) REFERENCES user_master(User_ID);
