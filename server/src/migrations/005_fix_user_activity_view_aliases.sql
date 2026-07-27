-- PBLMS Migration 004: Fix vw_rpt_user_activity column aliases
-- All other report views use PascalCase; this view used snake_case, causing
-- the "Operator Performance" report to show "-" for every metric.
-- 
-- The frontend expects: Loading_Count, Unloading_Count, Cleaning_Count, QA_Count, Last_Activity
-- The view was returning: loading_count, unloading_count, cleaning_count, qa_count, last_activity

CREATE OR REPLACE VIEW vw_rpt_user_activity AS
SELECT
  u.User_ID,
  u.Username,
  u.Full_Name,
  u.Role,
  COALESCE(l.load_count, 0)       AS Loading_Count,
  COALESCE(un.unload_count, 0)    AS Unloading_Count,
  COALESCE(cl.clean_count, 0)     AS Cleaning_Count,
  COALESCE(qa.qa_count, 0)        AS QA_Count,
  COALESCE(
    l.last_loading,
    un.last_unloading,
    cl.last_cleaning,
    qa.last_qa
  )                               AS Last_Activity
FROM user_master u
LEFT JOIN (
  SELECT Loader_User_ID,
         COUNT(*)       AS load_count,
         MAX(Loading_Start_At) AS last_loading
  FROM loading_record
  GROUP BY Loader_User_ID
) l ON l.Loader_User_ID = u.User_ID
LEFT JOIN (
  SELECT Unloader_User_ID,
         COUNT(*)         AS unload_count,
         MAX(Unloading_Start_At) AS last_unloading
  FROM unloading_record
  GROUP BY Unloader_User_ID
) un ON un.Unloader_User_ID = u.User_ID
LEFT JOIN (
  SELECT Cleaner_User_ID,
         COUNT(*)         AS clean_count,
         MAX(Cleaning_Start_At) AS last_cleaning
  FROM cleaning_record
  GROUP BY Cleaner_User_ID
) cl ON cl.Cleaner_User_ID = u.User_ID
LEFT JOIN (
  SELECT QA_Inspector_User_ID,
         COUNT(*)    AS qa_count,
         MAX(QA_Start_At) AS last_qa
  FROM qa_record
  GROUP BY QA_Inspector_User_ID
) qa ON qa.QA_Inspector_User_ID = u.User_ID;
