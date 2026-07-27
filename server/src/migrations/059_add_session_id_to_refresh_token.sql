-- Phase 5.5: Add Session_ID FK to refresh_token + best-effort backfill
-- Every token belongs to one logical session.

-- Step 1: Add Session_ID column
ALTER TABLE refresh_token
  ADD COLUMN Session_ID VARCHAR(36) NULL AFTER User_ID,
  ADD INDEX idx_rt_session_id (Session_ID);

-- Step 2: Best-effort backfill for existing tokens
-- Creates one user_session row per distinct (User_ID, Browser, OS, Platform, Device_Label)
-- using MIN(Issued_At) as Login_Time. This is a heuristic for legacy data.
-- The system does not depend on this going forward.

-- 2a: Create sessions for existing tokens that don't have a Session_ID yet
INSERT IGNORE INTO user_session (
  Session_ID, User_ID, Login_Time, Login_IP, Device_Type, Session_Source,
  Current_IP, Current_Browser, Current_OS, Current_Platform, Current_Device_Label,
  Current_Status, Last_Activity, Total_Tokens, Active_Tokens, Expires_At
)
SELECT
  UUID() AS Session_ID,
  rt.User_ID,
  MIN(rt.Issued_At) AS Login_Time,
  MIN(rt.IP_Address) AS Login_IP,
  CASE
    WHEN rt.Platform LIKE '%iPad%' OR rt.Platform LIKE '%tablet%' THEN 'Tablet'
    WHEN rt.Platform LIKE '%android%' THEN 'Android'
    WHEN rt.Platform LIKE '%iOS%' AND rt.Platform NOT LIKE '%iPad%' THEN 'iPhone'
    ELSE 'Desktop'
  END AS Device_Type,
  CASE
    WHEN rt.Platform LIKE '%iPad%' OR rt.Platform LIKE '%tablet%' THEN 'TABLET'
    WHEN rt.Platform LIKE '%android%' THEN 'MOBILE'
    WHEN rt.Platform LIKE '%iOS%' AND rt.Platform NOT LIKE '%iPad%' THEN 'MOBILE'
    ELSE 'DESKTOP'
  END AS Session_Source,
  MAX(rt.IP_Address) AS Current_IP,
  -- Use the latest browser/os/platform from the most recent token
  SUBSTRING_INDEX(GROUP_CONCAT(rt.Browser ORDER BY rt.Issued_At DESC), ',', 1) AS Current_Browser,
  SUBSTRING_INDEX(GROUP_CONCAT(rt.OS ORDER BY rt.Issued_At DESC), ',', 1) AS Current_OS,
  SUBSTRING_INDEX(GROUP_CONCAT(rt.Platform ORDER BY rt.Issued_At DESC), ',', 1) AS Current_Platform,
  SUBSTRING_INDEX(GROUP_CONCAT(rt.Device_Label ORDER BY rt.Issued_At DESC), ',', 1) AS Current_Device_Label,
  CASE
    WHEN SUM(CASE WHEN rt.Is_Revoked = 0 THEN 1 ELSE 0 END) > 0 THEN 'ACTIVE'
    ELSE 'REVOKED'
  END AS Current_Status,
  MAX(rt.Last_Activity_At) AS Last_Activity,
  COUNT(*) AS Total_Tokens,
  SUM(CASE WHEN rt.Is_Revoked = 0 THEN 1 ELSE 0 END) AS Active_Tokens,
  MAX(rt.Expires_At) AS Expires_At
FROM refresh_token rt
WHERE rt.Session_ID IS NULL
  AND rt.User_ID IS NOT NULL
GROUP BY rt.User_ID, rt.Browser, rt.OS, rt.Platform, rt.Device_Label;

-- 2b: Assign Session_ID to existing tokens based on matching session attributes
UPDATE refresh_token rt
INNER JOIN user_session us ON (
  us.User_ID = rt.User_ID
  AND us.Current_Browser <=> rt.Browser
  AND us.Current_OS <=> rt.OS
  AND us.Current_Platform <=> rt.Platform
  AND us.Current_Device_Label <=> rt.Device_Label
)
SET rt.Session_ID = us.Session_ID
WHERE rt.Session_ID IS NULL;

-- Step 3: Add FK constraint (after backfill so existing rows are valid)
ALTER TABLE refresh_token
  ADD CONSTRAINT fk_token_session FOREIGN KEY (Session_ID) REFERENCES user_session(Session_ID);
