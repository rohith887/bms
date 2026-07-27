-- Phase 5.5: Create user_session table
-- Each row = one logical session (desktop, mobile, tablet, API, system)
-- Application generates Session_ID as UUID v4

CREATE TABLE IF NOT EXISTS user_session (
    Session_ID          VARCHAR(36)   NOT NULL,
    User_ID             INT           NOT NULL,

    -- Device info (set at login, immutable for session lifetime)
    Login_Time          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    Login_IP            VARCHAR(45)   NULL,
    Device_Type         VARCHAR(20)   NOT NULL,  -- 'Desktop', 'Android', 'iPhone', 'Tablet'
    Session_Source      VARCHAR(20)   NOT NULL,  -- 'DESKTOP', 'MOBILE', 'TABLET', 'API', 'SYSTEM'

    -- Current state (updated on each refresh)
    Current_IP          VARCHAR(45)   NULL,
    Current_Browser     VARCHAR(100)  NULL,
    Current_OS          VARCHAR(100)  NULL,
    Current_Platform    VARCHAR(50)   NULL,
    Current_Device_Label VARCHAR(200) NULL,
    Current_Status      VARCHAR(20)   NOT NULL DEFAULT 'ACTIVE',  -- ACTIVE, REVOKED, EXPIRED
    Last_Activity       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,

    -- Revocation info
    Revoked_At          DATETIME      NULL,
    Revoked_By          VARCHAR(50)   NULL,
    Revoked_By_User_ID  INT           NULL,
    Revoke_Reason       VARCHAR(500)  NULL,

    -- Token counts (denormalized for fast queries)
    Total_Tokens        INT           NOT NULL DEFAULT 0,
    Active_Tokens       INT           NOT NULL DEFAULT 0,

    -- Metadata
    Expires_At          DATETIME      NULL,
    Created_At          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    Updated_At          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (Session_ID),
    INDEX idx_us_user_id (User_ID),
    INDEX idx_us_status (Current_Status),
    INDEX idx_us_device_type (Device_Type),
    INDEX idx_us_session_source (Session_Source),
    INDEX idx_us_last_activity (Last_Activity),
    INDEX idx_us_login_time (Login_Time),
    INDEX idx_us_user_status (User_ID, Current_Status),

    CONSTRAINT fk_session_user FOREIGN KEY (User_ID) REFERENCES user_master(User_ID)
) ENGINE=InnoDB;
