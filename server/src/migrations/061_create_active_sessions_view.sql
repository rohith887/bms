-- Phase 5.5: Create active_sessions view
-- Single source of truth for active session queries

CREATE OR REPLACE VIEW active_sessions AS
SELECT
  us.Session_ID,
  us.User_ID,
  um.Full_Name,
  um.Username,
  um.Role,
  us.Login_Time,
  us.Last_Activity,
  us.Current_Status,
  us.Device_Type,
  us.Session_Source,
  us.Current_Browser,
  us.Current_OS,
  us.Current_Platform,
  us.Current_Device_Label,
  us.Current_IP,
  us.Login_IP,
  us.Total_Tokens,
  us.Active_Tokens,
  us.Expires_At
FROM user_session us
JOIN user_master um ON um.User_ID = us.User_ID
WHERE us.Current_Status = 'ACTIVE';
