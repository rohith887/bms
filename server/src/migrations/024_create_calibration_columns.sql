-- PBLMS Migration 024: Calibration-Specific Columns & View
-- ============================================================
-- Adds calibration-specific columns to the shared qualification tables
-- and creates the calibration equipment status view.

-- Calibration columns on qualification table
ALTER TABLE qualification
  ADD COLUMN Reference_Standard_Info  JSON          NULL COMMENT 'Calibration-specific: reference standard details (ID, cert#, traceability)',
  ADD COLUMN Calibration_Interval_Days INT          NULL COMMENT 'Calibration-specific: scheduled interval in days',
  ADD COLUMN Calibration_Certificate  JSON          NULL COMMENT 'Calibration-specific: certificate metadata';

-- Calibration result columns on qualification_criteria_result
ALTER TABLE qualification_criteria_result
  ADD COLUMN As_Found_Value    VARCHAR(500) NULL COMMENT 'Calibration-specific: reading found before adjustment',
  ADD COLUMN As_Left_Value     VARCHAR(500) NULL COMMENT 'Calibration-specific: reading after adjustment',
  ADD COLUMN Correction_Applied VARCHAR(500) NULL COMMENT 'Calibration-specific: correction factor or offset applied';

-- Calibration equipment status view
CREATE OR REPLACE VIEW vw_equipment_cal_status AS
SELECT
  q.Equipment_Type,
  q.Equipment_ID,
  q.Calibration_Interval_Days,
  MAX(CASE WHEN q.Activity_Type = 'CAL' THEN q.Status END)            AS Cal_Status,
  MAX(CASE WHEN q.Activity_Type = 'CAL' THEN q.Expiry_Date END)       AS Cal_Expiry_Date,
  MAX(q.Reference_Standard_Info)                                       AS Reference_Standard_Info,
  MAX(q.Updated_At)                                                    AS Last_Calibrated_At,
  CASE
    WHEN MAX(CASE WHEN q.Activity_Type = 'CAL' AND q.Status = 'EFFECTIVE' THEN 1 ELSE 0 END) = 1
     AND MAX(CASE WHEN q.Activity_Type = 'CAL'
                   AND (q.Status = 'EXPIRED' OR (q.Expiry_Date IS NOT NULL AND q.Expiry_Date < CURDATE()))
              THEN 1 ELSE 0 END) = 0
    THEN 'IN_CALIBRATION'
    WHEN MAX(CASE WHEN q.Activity_Type = 'CAL' AND q.Status = 'EFFECTIVE' THEN 1 ELSE 0 END) = 1
     AND MAX(CASE WHEN q.Activity_Type = 'CAL'
                   AND (q.Status = 'EXPIRED' OR (q.Expiry_Date IS NOT NULL AND q.Expiry_Date < CURDATE()))
              THEN 1 ELSE 0 END) = 1
    THEN 'CAL_EXPIRED'
    WHEN MAX(CASE WHEN q.Activity_Type = 'CAL'
                   AND q.Status IN ('DRAFT','SCHEDULED','IN_PROGRESS','PENDING_APPROVAL')
              THEN 1 ELSE 0 END) = 1
    THEN 'CAL_PENDING'
    ELSE 'NOT_CALIBRATED'
  END AS Cal_Overall_Status
FROM qualification q
WHERE q.Module_Type = 'CALIBRATION'
GROUP BY q.Equipment_Type, q.Equipment_ID, q.Calibration_Interval_Days;
