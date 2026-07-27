-- PBLMS Migration 026: Preventive Maintenance Columns, Tables & View
-- ============================================================
-- Adds PM-specific columns to the shared qualification tables,
-- creates pm_part and pm_consumable tables, and creates the
-- equipment PM status view.

-- PM-specific columns on qualification table
ALTER TABLE qualification
  ADD COLUMN Technician_Notes    TEXT          NULL COMMENT 'PM-specific: notes recorded during maintenance execution',
  ADD COLUMN Downtime_Minutes    INT           NULL COMMENT 'PM-specific: equipment downtime in minutes during maintenance',
  ADD COLUMN Maintenance_Type    ENUM('PREVENTIVE','CORRECTIVE','PREDICTIVE') NULL DEFAULT 'PREVENTIVE' COMMENT 'PM-specific: type of maintenance performed',
  ADD COLUMN PM_Interval_Days    INT           NULL COMMENT 'PM-specific: interval in days for recurring PM schedule';

-- PM parts table
CREATE TABLE IF NOT EXISTS pm_part (
  Part_ID        INT           NOT NULL AUTO_INCREMENT,
  PM_ID          INT           NOT NULL COMMENT 'FK to qualification.Qualification_ID',
  Part_Name      VARCHAR(200)  NOT NULL,
  Part_Number    VARCHAR(100)  NULL,
  Serial_Number  VARCHAR(100)  NULL,
  Lot_Number     VARCHAR(100)  NULL,
  Quantity       DECIMAL(10,2) NOT NULL DEFAULT 1,
  Unit           VARCHAR(50)   NULL,
  Supplier       VARCHAR(200)  NULL,
  Replaced       TINYINT(1)    NOT NULL DEFAULT 1 COMMENT '1=replaced new, 0=inspected only',
  Created_At     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (Part_ID),
  INDEX idx_pm_part_pm_id (PM_ID),
  CONSTRAINT fk_pm_part_pm_id FOREIGN KEY (PM_ID) REFERENCES qualification(Qualification_ID) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- PM consumables table
CREATE TABLE IF NOT EXISTS pm_consumable (
  Consumable_ID  INT           NOT NULL AUTO_INCREMENT,
  PM_ID          INT           NOT NULL COMMENT 'FK to qualification.Qualification_ID',
  Material_Name  VARCHAR(200)  NOT NULL,
  Quantity       DECIMAL(10,2) NOT NULL,
  Unit           VARCHAR(50)   NULL,
  Lot_Number     VARCHAR(100)  NULL,
  Created_At     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (Consumable_ID),
  INDEX idx_pm_consumable_pm_id (PM_ID),
  CONSTRAINT fk_pm_consumable_pm_id FOREIGN KEY (PM_ID) REFERENCES qualification(Qualification_ID) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- PM equipment status view
CREATE OR REPLACE VIEW vw_equipment_pm_status AS
SELECT
  q.Equipment_Type,
  q.Equipment_ID,
  q.PM_Interval_Days,
  MAX(CASE WHEN q.Module_Type = 'PM' AND q.Status = 'SCHEDULED' THEN q.Scheduled_Date END)                                      AS Next_PM_Due_Date,
  MAX(CASE WHEN q.Module_Type = 'PM' AND q.Status = 'IN_PROGRESS' THEN 1 ELSE 0 END)                                             AS Has_PM_In_Progress,
  MAX(CASE WHEN q.Module_Type = 'PM' AND q.Status = 'COMPLETED' THEN q.Completed_At END)                                         AS Last_PM_Completed_At,
  MAX(CASE WHEN q.Module_Type = 'PM' AND q.Status = 'COMPLETED' THEN q.Overall_Result END)                                       AS Last_PM_Result,
  MAX(CASE WHEN q.Module_Type = 'PM' AND q.Status = 'COMPLETED' AND q.Maintenance_Type IS NOT NULL THEN q.Maintenance_Type END)  AS Last_Maintenance_Type,
  CASE
    WHEN MAX(CASE WHEN q.Module_Type = 'PM' AND q.Status IN ('DRAFT','SCHEDULED','IN_PROGRESS','PENDING_APPROVAL') THEN 1 ELSE 0 END) = 1
    THEN 'PM_IN_PROGRESS'
    WHEN MAX(CASE WHEN q.Module_Type = 'PM' AND q.Status = 'COMPLETED' THEN 1 ELSE 0 END) = 1
     AND MAX(CASE WHEN q.Module_Type = 'PM' AND q.Status = 'SCHEDULED' AND q.Scheduled_Date IS NOT NULL AND q.Scheduled_Date > CURDATE() THEN 1 ELSE 0 END) = 0
    THEN 'PM_SCHEDULED'
    WHEN MAX(CASE WHEN q.Module_Type = 'PM' AND q.Status = 'SCHEDULED' AND q.Scheduled_Date IS NOT NULL AND q.Scheduled_Date > CURDATE() THEN 1 ELSE 0 END) = 1
    THEN 'PM_UPCOMING'
    WHEN MAX(CASE WHEN q.Module_Type = 'PM' AND q.Status = 'SCHEDULED' AND q.Scheduled_Date IS NOT NULL AND q.Scheduled_Date <= CURDATE() THEN 1 ELSE 0 END) = 1
    THEN 'PM_OVERDUE'
    ELSE 'NO_PM_SCHEDULED'
  END AS PM_Overall_Status
FROM qualification q
WHERE q.Module_Type = 'PM'
GROUP BY q.Equipment_Type, q.Equipment_ID, q.PM_Interval_Days;
