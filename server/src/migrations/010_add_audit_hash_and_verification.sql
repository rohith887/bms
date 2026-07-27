ALTER TABLE audit_log
  ADD COLUMN Previous_Hash VARCHAR(64) DEFAULT NULL AFTER New_Value,
  ADD COLUMN Current_Hash VARCHAR(64) DEFAULT NULL AFTER Previous_Hash,
  ADD COLUMN Hash_Algorithm VARCHAR(20) DEFAULT NULL AFTER Current_Hash,
  ADD COLUMN Hash_Version TINYINT DEFAULT NULL AFTER Hash_Algorithm;

CREATE TABLE IF NOT EXISTS verification_history (
  Verification_ID   INT           NOT NULL AUTO_INCREMENT,
  Verified_By       INT           NOT NULL,
  Started_At        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  Completed_At      DATETIME      NULL,
  Duration_Sec      INT           NULL,
  Records_Checked   INT           NOT NULL DEFAULT 0,
  Broken_Records    INT           NOT NULL DEFAULT 0,
  Status            ENUM('RUNNING','COMPLETED','FAILED') NOT NULL DEFAULT 'RUNNING',
  Error_Message     VARCHAR(500)  NULL,
  Created_At        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (Verification_ID),
  INDEX idx_vh_verified_by (Verified_By),
  INDEX idx_vh_status (Status),
  INDEX idx_vh_started_at (Started_At),
  CONSTRAINT fk_vh_verified_by FOREIGN KEY (Verified_By) REFERENCES user_master(User_ID)
);

SET @chain_prev = '0';
UPDATE audit_log
SET Previous_Hash = @chain_prev,
    Current_Hash = SHA2(CONCAT(@chain_prev, Audit_ID, Actor_User_ID, Action_Type, Target_Entity, COALESCE(Target_ID, ''), COALESCE(Old_Value, ''), COALESCE(New_Value, ''), Event_Timestamp, COALESCE(IP_Address, ''), COALESCE(User_Agent, '')), 256),
    Hash_Algorithm = 'SHA-256',
    Hash_Version = 1,
    @chain_prev = SHA2(CONCAT(@chain_prev, Audit_ID, Actor_User_ID, Action_Type, Target_Entity, COALESCE(Target_ID, ''), COALESCE(Old_Value, ''), COALESCE(New_Value, ''), Event_Timestamp, COALESCE(IP_Address, ''), COALESCE(User_Agent, '')), 256)
ORDER BY Audit_ID ASC;
