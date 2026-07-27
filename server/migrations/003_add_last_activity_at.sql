ALTER TABLE refresh_token
  ADD COLUMN Last_Activity_At datetime DEFAULT NULL AFTER Device_Info;
