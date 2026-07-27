-- PBLMS Migration 044: Unloading Operations SP
-- ------------------------------------------------
-- sp_insert_unloading_record is defined in 043_create_sp_loading_operations.sql
-- This file exists to satisfy the run_sp.js migration list reference.
-- It is intentionally a no-op; the SP was already created by migration 043.

SELECT 'Migration 044: sp_insert_unloading_record already created by migration 043' AS migration_note;
