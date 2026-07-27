ALTER TABLE refresh_token
  ADD COLUMN IP_Address            VARCHAR(45)   NULL AFTER Device_Info,
  ADD COLUMN Browser               VARCHAR(100)  NULL AFTER IP_Address,
  ADD COLUMN OS                    VARCHAR(100)  NULL AFTER Browser,
  ADD COLUMN Platform              VARCHAR(50)   NULL AFTER OS,
  ADD COLUMN Device_Label          VARCHAR(200)  NULL AFTER Platform,
  ADD COLUMN Revoked_At            DATETIME      NULL AFTER Last_Activity_At,
  ADD COLUMN Revoked_By            VARCHAR(50)   NULL AFTER Revoked_At,
  ADD COLUMN Revoked_By_User_ID    INT           NULL AFTER Revoked_By,
  ADD COLUMN Session_Duration_Sec  INT           NULL AFTER Revoked_By_User_ID,
  ADD INDEX idx_rt_revoked_at      (Revoked_At),
  ADD INDEX idx_rt_revoked_by      (Revoked_By_User_ID),
  ADD INDEX idx_rt_browser         (Browser),
  ADD INDEX idx_rt_platform        (Platform);
