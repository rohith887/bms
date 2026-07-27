-- P0.2: Add status column to manager_override_log for proper lifecycle tracking.
-- States: ACTIVE (in progress), COMPLETED (workflow finished), STALLED (needs attention), CANCELLED (manager explicitly ended)
-- ended_at is retained for backward compatibility and timestamp tracking.

ALTER TABLE manager_override_log
  ADD COLUMN status ENUM('ACTIVE','COMPLETED','STALLED','CANCELLED') NOT NULL DEFAULT 'ACTIVE' AFTER reason;

-- Backfill: rows with ended_at already set are COMPLETED
UPDATE manager_override_log SET status = 'COMPLETED' WHERE ended_at IS NOT NULL;

-- Index for efficient active-override lookups
CREATE INDEX idx_override_status_active ON manager_override_log (manager_user_id, status, bin_id, target_role);
