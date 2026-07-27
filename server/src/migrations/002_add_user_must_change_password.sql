-- PBLMS Migration 002: Add Must_Change_Password column to user_master
-- Run: node src/migrations/run.js

ALTER TABLE user_master
  ADD COLUMN Must_Change_Password TINYINT(1) NOT NULL DEFAULT 0 AFTER Lockout_Until,
  ADD INDEX idx_user_must_change_password (Must_Change_Password);
