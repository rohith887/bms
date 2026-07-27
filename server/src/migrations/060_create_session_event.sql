-- Phase 5.5: Create session_event audit table
-- Event_Type is VARCHAR(50) — future-proof, no schema changes needed for new event types.
-- Request_ID + Correlation_ID enable cross-system tracing.

CREATE TABLE IF NOT EXISTS session_event (
    Event_ID          INT           NOT NULL AUTO_INCREMENT,
    Session_ID        VARCHAR(36)   NOT NULL,
    Event_Type        VARCHAR(50)   NOT NULL,
    Event_Time        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,

    -- Frequently queried fields as proper columns (NOT JSON)
    IP_Address        VARCHAR(45)   NULL,
    User_Agent        VARCHAR(500)  NULL,
    Actor_User_ID     INT           NULL,
    Actor_Full_Name   VARCHAR(200)  NULL,
    Token_ID          INT           NULL,

    -- Correlation (for cross-system tracing)
    Request_ID        VARCHAR(100)  NULL,
    Correlation_ID    VARCHAR(100)  NULL,

    -- Event-specific extras as JSON (flexible metadata)
    Details           JSON          NULL,

    PRIMARY KEY (Event_ID),
    INDEX idx_se_session_id (Session_ID),
    INDEX idx_se_event_type (Event_Type),
    INDEX idx_se_event_time (Event_Time),
    INDEX idx_se_session_time (Session_ID, Event_Time),
    INDEX idx_se_correlation (Correlation_ID),
    INDEX idx_se_request (Request_ID),

    CONSTRAINT fk_event_session FOREIGN KEY (Session_ID) REFERENCES user_session(Session_ID)
) ENGINE=InnoDB;

-- Best-effort backfill: Insert LOGIN events for existing sessions
INSERT INTO session_event (Session_ID, Event_Type, Event_Time, IP_Address, Actor_User_ID, Actor_Full_Name, Details)
SELECT
  us.Session_ID,
  'LOGIN' AS Event_Type,
  us.Login_Time AS Event_Time,
  us.Login_IP AS IP_Address,
  us.User_ID AS Actor_User_ID,
  um.Full_Name AS Actor_Full_Name,
  JSON_OBJECT(
    'browser', us.Current_Browser,
    'os', us.Current_OS,
    'platform', us.Current_Platform,
    'deviceLabel', us.Current_Device_Label,
    'deviceType', us.Device_Type,
    'backfilled', TRUE
  ) AS Details
FROM user_session us
JOIN user_master um ON um.User_ID = us.User_ID;
