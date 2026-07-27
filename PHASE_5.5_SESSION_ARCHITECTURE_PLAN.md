# Phase 5.5 — Session Architecture Stabilization Plan (v3)

## Architecture Decisions (Approved)

| # | Decision | Rationale |
|---|----------|-----------|
| D1 | **Dedicated `user_session` table** — NOT a column on `refresh_token` | `refresh_token` is a token history table. Sessions are a higher-level concept. Normalized model. |
| D2 | **`refresh_token.Session_ID` FK** — every token belongs to one logical session | Clear ownership. Sessions own tokens. |
| D3 | **No Browser+OS backfill** | Old data cannot be reconstructed perfectly. Best-effort migration only. From login onward, sessions are created explicitly. |
| D4 | **IP changes stored within session** | Login IP (never changes), Current IP (updated on refresh), IP history in session_event. Network changes don't create sessions. |
| D5 | **Session Details = Session Audit Report** | Complete audit record: login, token rotations, IP changes, workflow actions, QR scans, overrides, delegations, revoke, logout. Scales for QA/auditor use. |
| D6 | **Security Dashboard consumes same session model** | One source of truth: `Session Service → user_session → refresh_token`. No duplicate queries. |
| D7 | **Current Session badge uses `Session_ID`** | Never compare Token_ID. The authenticated refresh token's `Session_ID` FK determines "current session". |
| D8 | **Chronological Session Timeline with workflow events** | LOGIN → SESSION_CONTINUED → QR_SCAN → LOADING_STARTED → IP_CHANGED → REVOKE → LOGOUT. Investigative tool. |
| D9 | **Simplified main Sessions table** | Columns: User, Device, Browser, Login Time, Last Activity, Status, Current Session. Details in audit drawer. |
| D10 | **All temporary console logs/debug traces removed** | Production code must be clean. |
| D11 | **Device Type stored in `user_session`** | Desktop/Android/iPhone/Tablet. Each login from a different device type = separate session. Never merge. |
| D12 | **Frequently queried fields are proper columns, not JSON** | IP, browser, device, event type, timestamp, actor are columns. JSON only for event-specific extras. |
| D13 | **SESSION_CONTINUED for token rotations** | LOGIN → SESSION_CONTINUED → SESSION_CONTINUED → LOGOUT. Token rotations shown separately in token history. |
| D14 | **Desktop and mobile are separate sessions** | Manager on Desktop = Session A. Manager on Android = Session B. Refreshing Android token stays in Session B. Never merge. |
| D15 | **Never delete working APIs before new ones are verified** | Create new session APIs → Migrate frontend → Verify → Then remove old SPs in a later cleanup phase. |
| D16 | **`Session_Source` column** — separate from `Device_Type` | Device_Type describes the device. Session_Source describes how the session was established: DESKTOP, MOBILE, TABLET, API, SYSTEM. Future flexibility. |
| D17 | **`Request_ID` + `Correlation_ID` on `session_event`** | Trace one request across: Request → Application Log → Audit Log → Session Event → Workflow Event. Incident investigation. |
| D18 | **Event_Type is VARCHAR(50), not enum** | Future-proof: supports any event type without schema changes. |
| D19 | **Session Audit Drawer is read-only** | Audit artifact, not operations screen. Revoke exists as toolbar action outside audit content. |
| D20 | **Don't expose internal IDs in default UI** | Session_ID, Token_ID, Correlation_ID available via copy button / advanced section, not prominent in main interface. |

---

## Current State (What Exists)

### Database
- `refresh_token` table: Token_ID (PK), User_ID, Token_Hash, Issued_At, Expires_At, Device_Info, Is_Revoked, Last_Activity_At, IP_Address, Browser, OS, Platform, Device_Label, Revoked_At, Revoked_By, Revoked_By_User_ID, Session_Duration_Sec
- **NO `user_session` table** — does not exist
- **NO `Session_ID` FK on `refresh_token`** — does not exist
- **NO `session_event` table** — does not exist
- **NO `active_sessions` view** — does not exist

### Backend Stored Procedures (migration 020)
- `sp_list_auth_sessions` — returns raw token rows from `refresh_token`
- `sp_get_auth_session_detail` — returns single token row by Token_ID
- `sp_revoke_auth_session` — revokes single token by Token_ID
- `sp_revoke_other_auth_sessions` — revokes all tokens for user except one Token_ID
- `sp_get_auth_session_stats` — counts from raw refresh_token table (token-level)

### Backend Services
- `auth.service.js` login (line 21-125): Raw INSERT into refresh_token, no session concept
- `auth.service.js` refresh (line 127-189): Raw UPDATE + INSERT, copies device metadata, no session concept
- `auth.service.js` listAuthSessions, getAuthSessionDetail, revokeAuthSession, etc.: All call old SPs
- `securityDashboard.service.js`: 5 raw queries, `recentSessions` returns 20 raw tokens

### Frontend
- `sessionUtils.js`: `groupLogicalSessions()` groups by `User_ID|Browser|OS|Platform|Device_Label` — client-side only
- `Sessions/index.jsx` (544 lines): Client-side grouping, 8 console.trace calls, duplicate helpers
- `SecurityDashboard/index.jsx` (967 lines): Client-side grouping, 12 console.trace calls, duplicate helpers

---

## Database Design

### New Table: `user_session`

```sql
CREATE TABLE user_session (
    Session_ID          VARCHAR(36)   NOT NULL,  -- UUID, primary key
    User_ID             INT           NOT NULL,  -- FK → user_master
    Login_Time          DATETIME      NOT NULL,  -- When session started
    Last_Activity       DATETIME      NOT NULL,  -- Most recent activity across all tokens
    Current_Status      VARCHAR(20)   NOT NULL DEFAULT 'ACTIVE',  -- ACTIVE, EXPIRED, REVOKED

    -- Device type — describes the physical device
    Device_Type         VARCHAR(20)   NOT NULL,  -- 'Desktop', 'Android', 'iPhone', 'Tablet'
    -- Session source — describes how the session was established
    Session_Source      VARCHAR(20)   NOT NULL,  -- 'DESKTOP', 'MOBILE', 'TABLET', 'API', 'SYSTEM'

    -- Device snapshot at login
    Login_Browser       VARCHAR(100)  NULL,
    Login_OS            VARCHAR(100)  NULL,
    Login_Platform      VARCHAR(50)   NULL,
    Login_Device_Label  VARCHAR(200)  NULL,
    Login_User_Agent    VARCHAR(500)  NULL,

    -- Current device (updated on refresh if device changes)
    Current_Browser     VARCHAR(100)  NULL,
    Current_OS          VARCHAR(100)  NULL,
    Current_Platform    VARCHAR(50)   NULL,
    Current_Device_Label VARCHAR(200) NULL,

    -- IP tracking
    Login_IP            VARCHAR(45)   NULL,  -- IP at login time (never changes)
    Current_IP          VARCHAR(45)   NULL,  -- Most recent IP (updated on refresh)

    -- Session lifecycle
    Expires_At          DATETIME      NOT NULL,  -- Absolute session expiry
    Revoked_At          DATETIME      NULL,
    Revoked_By          VARCHAR(50)   NULL,     -- USER, ADMIN, LOGOUT_ALL, CONCURRENT_LIMIT
    Revoked_By_User_ID  INT           NULL,
    Revoked_Reason      TEXT          NULL,

    -- Token counts (denormalized for fast queries)
    Total_Tokens        INT           NOT NULL DEFAULT 0,
    Active_Tokens       INT           NOT NULL DEFAULT 0,

    -- Metadata
    Created_At          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    Updated_At          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (Session_ID),
    INDEX idx_us_user_id (User_ID),
    INDEX idx_us_status (Current_Status),
    INDEX idx_us_device_type (Device_Type),
    INDEX idx_us_last_activity (Last_Activity),
    INDEX idx_us_login_time (Login_Time),
    INDEX idx_us_user_status (User_ID, Current_Status),

    CONSTRAINT fk_session_user FOREIGN KEY (User_ID) REFERENCES user_master(User_ID)
) ENGINE=InnoDB;
```

**Device Type derivation from User-Agent:**
| Device_Type | Condition |
|-------------|-----------|
| `Desktop` | Platform contains 'desktop' or 'Windows' or 'Mac' or 'Linux' (not Android/iOS) |
| `Android` | Platform contains 'android' (phones) |
| `iPhone` | Platform contains 'iOS' and NOT 'iPad' |
| `Tablet` | Platform contains 'iPad' or 'tablet' |

**Session Source derivation:**
| Session_Source | Condition |
|----------------|-----------|
| `DESKTOP` | Device_Type is 'Desktop' |
| `MOBILE` | Device_Type is 'Android' or 'iPhone' |
| `TABLET` | Device_Type is 'Tablet' |
| `API` | Future REST client (no User-Agent or programmatic token) |
| `SYSTEM` | System-generated session (e.g., background job) |

**Session separation rule:** Desktop → Session A. Android → Session B. iPhone → Session C. Each is a completely independent session. Token rotation on Android stays in Session B. Never merge.

### Modified Table: `refresh_token`

```sql
ALTER TABLE refresh_token
  ADD COLUMN Session_ID VARCHAR(36) NULL AFTER User_ID,
  ADD INDEX idx_rt_session_id (Session_ID),
  ADD CONSTRAINT fk_token_session FOREIGN KEY (Session_ID) REFERENCES user_session(Session_ID);
```

### New Table: `session_event` (Audit Timeline)

```sql
CREATE TABLE session_event (
    Event_ID          INT           NOT NULL AUTO_INCREMENT,
    Session_ID        VARCHAR(36)   NOT NULL,
    Event_Type        VARCHAR(50)   NOT NULL,
    Event_Time        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,

    -- Frequently queried fields as proper columns (NOT JSON)
    IP_Address        VARCHAR(45)   NULL,
    User_Agent        VARCHAR(500)  NULL,
    Actor_User_ID     INT           NULL,      -- Who initiated (for admin actions)
    Actor_Full_Name   VARCHAR(200)  NULL,
    Token_ID          INT           NULL,      -- Related token (if applicable)

    -- Correlation (for cross-system tracing)
    Request_ID        VARCHAR(100)  NULL,      -- HTTP request ID
    Correlation_ID    VARCHAR(100)  NULL,      -- Cross-system correlation ID

    -- Event-specific extras as JSON (flexible metadata)
    Details           JSON          NULL,

    PRIMARY KEY (Event_ID),
    INDEX idx_se_session_id (Session_ID),
    INDEX idx_se_event_type (Event_Type),
    INDEX idx_se_event_time (Event_Time),
    INDEX idx_se_session_time (Session_ID, Event_Time),

    CONSTRAINT fk_event_session FOREIGN KEY (Session_ID) REFERENCES user_session(Session_ID)
) ENGINE=InnoDB;
```

**Event Types (future-proof — VARCHAR(50), not enum):**

| Event_Type | Details JSON (extras only) | Description |
|------------|---------------------------|-------------|
| `LOGIN` | `{ browser, os, platform, deviceLabel, deviceType }` | Session created |
| `SESSION_CONTINUED` | `{}` | Token rotated successfully (session continues) |
| `TOKEN_REFRESH` | `{ tokenId }` | Token refreshed (alias for SESSION_CONTINUED in token history) |
| `IP_CHANGED` | `{ previousIp }` | IP changed during session |
| `DEVICE_CHANGED` | `{ previousDevice, newDevice }` | Browser/OS changed (rare) |
| `REVOKE` | `{ reason, tokenCount }` | Session terminated by admin |
| `LOGOUT` | `{}` | User logged out |
| `LOGOUT_ALL` | `{ sessionCount }` | User logged out all sessions |
| `EXPIRED` | `{}` | Session expired (absolute lifetime) |
| `IDLE_TIMEOUT` | `{}` | Session timed out (idle) |
| `CONCURRENT_EVICTION` | `{}` | Evicted by concurrent session limit |
| `PASSWORD_CHANGED` | `{}` | User changed password |
| `ACCOUNT_LOCKED` | `{ attempts, lockoutUntil }` | Account locked due to failed attempts |
| `QR_SCAN` | `{ binId, qrCode, action }` | QR code scanned |
| `WORKFLOW_STARTED` | `{ binId, binCode, workflowStep }` | Workflow step started |
| `WORKFLOW_COMPLETED` | `{ binId, binCode, workflowStep, result }` | Workflow step completed |
| `LOADING_STARTED` | `{ binId, binCode }` | Bin loading started |
| `LOADING_COMPLETED` | `{ binId, binCode }` | Bin loading completed |
| `UNLOADING_STARTED` | `{ binId, binCode }` | Bin unloading started |
| `UNLOADING_COMPLETED` | `{ binId, binCode }` | Bin unloading completed |
| `CLEANING_STARTED` | `{ binId, binCode }` | Bin cleaning started |
| `CLEANING_COMPLETED` | `{ binId, binCode }` | Bin cleaning completed |
| `QA_STARTED` | `{ binId, binCode }` | QA inspection started |
| `QA_COMPLETED` | `{ binId, binCode, result }` | QA inspection completed (result: APPROVED/REJECTED) |
| `MANAGER_OVERRIDE_STARTED` | `{ binId, binCode, overrideType }` | Manager override initiated |
| `MANAGER_OVERRIDE_COMPLETED` | `{ binId, binCode, overrideType, reason }` | Manager override applied |
| `DELEGATION_CREATED` | `{ delegateUserId, delegateName, role, expiresAt }` | Delegation started |
| `DELEGATION_REMOVED` | `{ delegateUserId, delegateName }` | Delegation ended |

### New View: `active_sessions`

```sql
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
  us.Current_Browser,
  us.Current_OS,
  us.Current_Platform,
  us.Current_Device_Label,
  us.Current_IP,
  us.Login_IP,
  us.Session_Source,
  us.Total_Tokens,
  us.Active_Tokens,
  us.Expires_At
FROM user_session us
JOIN user_master um ON um.User_ID = us.User_ID
WHERE us.Current_Status = 'ACTIVE';
```

---

## Implementation Steps

### Phase 1: Database Migrations

#### Step 1: Create `user_session` table
**File:** `server/src/migrations/058_create_user_session.sql`
- CREATE TABLE as specified above (with Device_Type + Session_Source columns)

#### Step 2: Add `Session_ID` FK to `refresh_token`
**File:** `server/src/migrations/059_add_session_id_to_refresh_token.sql`
- ALTER TABLE to add `Session_ID VARCHAR(36) NULL` + FK constraint + index
- **Best-effort backfill:** For existing tokens, create one `user_session` row per distinct `(User_ID, Browser, OS, Platform, Device_Label)` using `MIN(Issued_At)` as Login_Time. Derive Device_Type and Session_Source from Platform. This is explicitly a best-effort heuristic for legacy data — the system does not depend on it going forward.

#### Step 3: Create `session_event` table
**File:** `server/src/migrations/060_create_session_event.sql`
- CREATE TABLE as specified above (with proper columns for IP, actor, Request_ID, Correlation_ID)
- Best-effort backfill: Insert LOGIN events for each existing user_session, SESSION_CONTINUED events for each revoked-by-REFRESH_ROTATION token

#### Step 4: Create `active_sessions` view
**File:** `server/src/migrations/061_create_active_sessions_view.sql`
- CREATE OR REPLACE VIEW as specified above

---

### Phase 2: Backend — Session Management Service

#### Step 5: Create `sessionManagement.service.js`
**File:** `server/src/services/sessionManagement.service.js` (NEW — distinct from existing `session.service.js` which handles operation sessions)

This is the **single source of truth** for all session operations. `auth.service.js` delegates to it. `securityDashboard.service.js` reads from it.

```javascript
const sessionManagementService = {
  // ── Device Type Detection ──────────────────────────────
  _deriveDeviceType(ua) → 'Desktop' | 'Android' | 'iPhone' | 'Tablet'
    // Uses parsed UA from userAgentParser.js

  // ── Lifecycle ──────────────────────────────────────────
  async createSession({ userId, ipAddress, userAgent, ua }) → Session_ID
    // 1. Generate UUID for Session_ID
    // 2. Derive Device_Type from ua
    // 3. INSERT INTO user_session (Session_ID, User_ID, Login_Time, Device_Type, Login_IP, Current_IP, ...)
    // 4. INSERT INTO session_event (Event_Type='LOGIN', Details={browser, os, platform, deviceLabel, deviceType})
    // 5. Return Session_ID

  async rotateToken({ sessionId, ipAddress, oldTokenHash }) → void
    // 1. UPDATE user_session SET Last_Activity=NOW(), Current_IP=ipAddress
    // 2. If IP changed: INSERT session_event (Event_Type='IP_CHANGED', Details={previousIp})
    // 3. INSERT session_event (Event_Type='SESSION_CONTINUED')
    // 4. UPDATE token counts

  async revokeSession({ sessionId, revokedBy, revokedByUserId, reason }) → { revokedTokenCount }
    // 1. UPDATE refresh_token SET Is_Revoked=1 WHERE Session_ID=sessionId AND Is_Revoked=0
    // 2. UPDATE user_session SET Current_Status='REVOKED', Revoked_At=NOW(), Revoked_By, ...
    // 3. INSERT session_event (Event_Type='REVOKE', Details={reason, tokenCount})
    // 4. Return revokedTokenCount

  async logoutSession({ sessionId, userId }) → void
    // Same as revokeSession but Event_Type='LOGOUT'

  async logoutAllSessions({ userId, excludedSessionId }) → { revokedCount }
    // 1. Find all active sessions for user (except excludedSessionId)
    // 2. For each: revoke tokens, update status, insert LOGOUT event
    // 3. Return count

  async expireSession({ sessionId }) → void
    // UPDATE user_session SET Current_Status='EXPIRED' + insert event

  async timeoutSession({ sessionId }) → void
    // UPDATE user_session SET Current_Status='REVOKED' + insert IDLE_TIMEOUT event

  async updateTokenCounts({ sessionId }) → void
    // Recalculate Total_Tokens and Active_Tokens from refresh_token

  // ── Workflow Events (called from workflow service) ────
  async logWorkflowEvent({ sessionId, eventType, binId, binCode, details }) → void
    // INSERT INTO session_event with workflow-specific event type
    // Called by loading.service, unloading.service, cleaning.service, qa.service

  // ── Queries ────────────────────────────────────────────
  async listSessions({ userId, scope, status, search, fromDate, toDate, page, pageSize }) → { rows, totalCount }
    // SELECT from user_session JOIN user_master
    // One row per logical session

  async getSessionDetail({ sessionId, requestingUserId }) → { session, tokenHistory, timeline }
    // 1. Session summary from user_session
    // 2. Token history from refresh_token (ordered by Issued_At DESC)
    // 3. Event timeline from session_event (ordered by Event_Time ASC)

  async getSessionStats() → { activeSessions, uniqueUsers, avgDuration, ... }
    // Aggregate from user_session

  async getCurrentSessionId({ userId }) → Session_ID | null
    // Find the most recent active session for this user

  // ── Concurrent Session Limit ───────────────────────────
  async enforceConcurrentLimit({ userId, limit }) → { evictedCount }
    // If limit > 0, revoke oldest active sessions beyond limit
}
```

#### Step 6: Modify `auth.service.js` Login — Thin Delegation
**File:** `server/src/services/auth.service.js` — `login()` method

**auth.service.js does NOT own session logic.** It:
1. Authenticates user (bcrypt compare)
2. Issues JWT (signAccessToken)
3. Calls `sessionManagementService.createSession()` to get Session_ID
4. INSERTs refresh_token row with Session_ID FK
5. Returns tokens

```javascript
const sessionManagementService = require('./sessionManagement.service');

// In login(), after password verification:
const sessionId = await sessionManagementService.createSession({
  userId: user.user_id, ipAddress, userAgent, ua,
});

const [insertResult] = await conn2.execute(
  'INSERT INTO refresh_token (User_ID, Session_ID, Token_Hash, Issued_At, Expires_At, Device_Info, Last_Activity_At, IP_Address, Browser, OS, Platform, Device_Label) VALUES (?, ?, ?, NOW(), DATE_ADD(NOW(), INTERVAL ? MINUTE), ?, NOW(), ?, ?, ?, ?, ?)',
  [user.user_id, sessionId, tokenHash, absoluteLifetimeMinutes, userAgent || null, ipAddress || null, ua.browser, ua.os, ua.platform, ua.deviceLabel]
);

await sessionManagementService.updateTokenCounts({ sessionId });

// Concurrent limit enforcement
if (securityConfig.concurrentSessionLimit > 0) {
  await sessionManagementService.enforceConcurrentLimit({
    userId: user.user_id, limit: securityConfig.concurrentSessionLimit,
  });
}
```

#### Step 7: Modify `auth.service.js` Refresh — Thin Delegation
**File:** `server/src/services/auth.service.js` — `refresh()` method

**auth.service.js does NOT own session logic.** It:
1. Validates refresh token (sp_refresh_token)
2. Checks user active, absolute lifetime, idle timeout
3. Generates new token, revokes old token
4. Calls `sessionManagementService.rotateToken()` to update session
5. Returns new token

```javascript
// In refresh(), after generating new token:
const sessionId = oldMeta.Session_ID;

// Revoke old token
await conn.execute('UPDATE refresh_token SET Is_Revoked = 1, Revoked_At = NOW(), Revoked_By = \'REFRESH_ROTATION\', Session_Duration_Sec = TIMESTAMPDIFF(SECOND, Issued_At, NOW()) WHERE Token_Hash = ?', [tokenHash]);

// Insert new token (preserving Session_ID)
const [insertResult] = await conn.execute(
  'INSERT INTO refresh_token (User_ID, Session_ID, Token_Hash, Issued_At, Expires_At, Last_Activity_At, IP_Address, Browser, OS, Platform, Device_Label, Device_Info) VALUES (?, ?, ?, NOW(), DATE_ADD(NOW(), INTERVAL ? MINUTE), NOW(), ?, ?, ?, ?, ?, ?)',
  [tokenData.user_id, sessionId, newHash, absoluteLifetimeMinutes, oldMeta.IP_Address || null, ...],
);

// Delegate session update to sessionManagementService
await sessionManagementService.rotateToken({
  sessionId, ipAddress: oldMeta.IP_Address, oldTokenHash: tokenHash,
});
```

#### Step 8: Modify `auth.service.js` Logout/LogoutAll — Thin Delegation
**File:** `server/src/services/auth.service.js`

```javascript
async logout(userId, rawToken) {
  const tokenHash = sha256(rawToken);
  // Look up Session_ID
  const [rows] = await pool.query('SELECT Session_ID FROM refresh_token WHERE Token_Hash = ? AND User_ID = ?', [tokenHash, userId]);
  const sessionId = rows[0]?.Session_ID;

  // Revoke token
  await pool.query(`UPDATE refresh_token SET Is_Revoked = 1, Revoked_At = NOW(), Revoked_By = 'USER', Session_Duration_Sec = TIMESTAMPDIFF(SECOND, Issued_At, NOW()) WHERE Token_Hash = ? AND User_ID = ?`, [tokenHash, userId]);

  // Delegate to session management
  if (sessionId) {
    await sessionManagementService.logoutSession({ sessionId, userId });
  }
}

async logoutAll(userId) {
  // Delegate entirely to sessionManagementService
  const result = await sessionManagementService.logoutAllSessions({ userId });
  return { count: result.revokedCount };
}
```

#### Step 9: Delegate session query methods
**File:** `server/src/services/auth.service.js` — listAuthSessions, getAuthSessionDetail, revokeAuthSession, revokeOtherAuthSessions, getAuthSessionStats

All become thin delegations:
```javascript
async listAuthSessions(params) {
  return sessionManagementService.listSessions(params);
}

async getAuthSessionDetail(sessionId, requestingUserId) {
  return sessionManagementService.getSessionDetail({ sessionId, requestingUserId });
}

async revokeAuthSession(sessionId, adminUserId, { reason, signaturePassword, ipAddress, userAgent }) {
  const electronicSignature = await this.verifyElectronicSignature(adminUserId, signaturePassword, 'SessionRevoke');
  const result = await sessionManagementService.revokeSession({
    sessionId, revokedBy: 'ADMIN', revokedByUserId: adminUserId, reason,
  });
  writeAudit(adminUserId, 'SESSION_REVOKED', 'user_session', sessionId, null, { revokedBy: 'ADMIN', reason, electronicSignature }, ipAddress, userAgent);
  return result;
}

async revokeOtherAuthSessions(userId, currentSessionId, { reason, signaturePassword, ipAddress, userAgent }) {
  const electronicSignature = await this.verifyElectronicSignature(userId, signaturePassword, 'SessionRevoke');
  const result = await sessionManagementService.logoutAllSessions({ userId, excludedSessionId: currentSessionId });
  if (result.revokedCount > 0) {
    writeAudit(userId, 'SESSION_REVOKED', 'user_master', userId, null, { revokedBy: 'USER', reason, count: result.revokedCount, electronicSignature }, ipAddress, userAgent);
  }
  return result;
}

async getAuthSessionStats() {
  return sessionManagementService.getSessionStats();
}
```

#### Step 10: Create New Stored Procedures
**File:** `server/src/migrations/062_create_session_stored_procedures.sql`

New SPs that operate on `user_session`:

1. **`sp_list_user_sessions`** — Paginated, filtered session listing from `user_session`
   - One row per logical session
   - Columns: Session_ID, User_ID, Full_Name, Username, Role, Login_Time, Last_Activity, Current_Status, Device_Type, Current_Browser, Current_OS, Current_Platform, Current_Device_Label, Current_IP, Login_IP, Total_Tokens, Active_Tokens, Expires_At, Is_Current

2. **`sp_get_user_session_detail`** — Single session summary
   - Accepts: Session_ID, requesting_user_id, is_admin
   - Returns: Full session row + revoker info

3. **`sp_get_session_token_history`** — Token rotation history for a session
   - Accepts: Session_ID
   - Returns: All refresh_token rows for this session, ordered by Issued_At DESC
   - Computed columns: Token_Label ('Login Token', 'Refresh #1', 'Current Token')

4. **`sp_get_session_timeline`** — Event timeline for a session
   - Accepts: Session_ID
   - Returns: All session_event rows ordered by Event_Time ASC

5. **`sp_revoke_user_session`** — Revoke entire session
   - Accepts: Session_ID, revoked_by_user, revoked_by
   - Action: Revokes all active tokens + updates user_session status + inserts session_event
   - Returns: revoked_token_count

6. **`sp_revoke_other_user_sessions`** — Revoke all sessions except one
   - Accepts: User_ID, exclude_session_id, revoked_by_user, revoked_by
   - Returns: revoked_count

7. **`sp_get_user_session_stats`** — Dashboard statistics (session-level)
   - Returns: active_session_count, unique_users_active, avg_session_duration_seconds, fully_revoked_count, expired_count

**Old SPs from migration 020: KEPT.** They remain in the database. They are not called by any new code, but are not dropped yet. Dropping happens in a later cleanup phase after the new system has been verified in production.

---

### Phase 3: Backend — Controller & Route Updates

#### Step 11: Update `auth.controller.js`
**File:** `server/src/controllers/auth.controller.js`

**Changes:**
- `listSessions`: No change — body params pass through
- `getSession`: `req.params.id` is now Session_ID (UUID)
- `revokeSession`: `req.params.id` is now Session_ID (UUID)
- `revokeOtherSessions`: Look up current session's Session_ID from the refresh token cookie

**Key change for `revokeOtherSessions`:**
```javascript
async revokeOtherSessions(req, res, next) {
  const tokenHash = req.cookies?.refreshToken;
  // Look up Session_ID from token (thin query, not session logic)
  const [rows] = await pool.query('SELECT Session_ID FROM refresh_token WHERE Token_Hash = ?', [tokenHash]);
  const currentSessionId = rows[0]?.Session_ID;
  const result = await authService.revokeOtherAuthSessions(req.user.userId, currentSessionId, { ... });
}
```

#### Step 12: Update `auth.routes.js`
**File:** `server/src/routes/auth.routes.js`

**Changes:**
- `GET /sessions/:id` — param is Session_ID (UUID)
- `POST /sessions/:id/revoke` — param is Session_ID (UUID)
- Other routes unchanged

#### Step 13: Update `securityDashboard.service.js`
**File:** `server/src/services/securityDashboard.service.js`

**Replace the entire `getDashboard` method** to use `sessionManagementService`:

```javascript
const sessionManagementService = require('./sessionManagement.service');

async getDashboard() {
  // 1. Locked accounts (unchanged — queries user_master)
  // 2. Session stats from sessionManagementService
  const sessionStats = await sessionManagementService.getSessionStats();
  // 3. Recent active sessions from sessionManagementService
  const recentSessions = await sessionManagementService.listSessions({
    scope: 'admin', status: 'active', pageSize: 20,
  });
  // 4. Failed logins (unchanged)
  // 5. Password expiry (unchanged)

  return {
    lockedAccounts: { ... },
    activeSessions: {
      count: sessionStats.activeSessions,
      uniqueUsers: sessionStats.uniqueUsersActive,
      avgDurationSeconds: sessionStats.avgDurationSeconds,
      recent: recentSessions.rows,
    },
    failedLogins: { ... },
    passwordExpiry: { ... },
  };
}
```

#### Step 14: Wire workflow events into session timeline
**Files:** `server/src/services/loading.service.js`, `unloading.service.js`, `cleaning.service.js`, `qa.service.js`

Add calls to `sessionManagementService.logWorkflowEvent()` at key workflow points:
- `LOADING_STARTED`, `LOADING_COMPLETED`
- `UNLOADING_STARTED`, `UNLOADING_COMPLETED`
- `CLEANING_STARTED`, `CLEANING_COMPLETED`
- `QA_STARTED`, `QA_COMPLETED`
- `MANAGER_OVERRIDE`
- `DELEGATION_APPLIED`, `DELEGATION_REMOVED`

Each workflow service needs the `sessionId` — this comes from the authenticated user's refresh token. The workflow controller should pass `req.user.sessionId` (derived from the JWT or refresh token) to the service methods.

---

### Phase 4: Frontend — Shared Components

#### Step 15: Create `sessionHelpers.js`
**File:** `client/src/utils/sessionHelpers.js` (NEW)

```javascript
export const SESSION_STATUS = {
  active: { label: 'Active', color: 'success' },
  expired: { label: 'Expired', color: 'default' },
  revoked: { label: 'Revoked', color: 'error' },
};

export const DEVICE_TYPE_CONFIG = {
  Desktop: { label: 'Desktop', icon: ComputerIcon },
  Android: { label: 'Android', icon: AndroidIcon },
  iPhone: { label: 'iPhone', icon: PhoneIcon },
  Tablet: { label: 'Tablet', icon: TabletIcon },
};

export function formatShortDate(d) { ... }
export function formatFullTimestamp(d) { ... }
export function formatRelative(d) { ... }
export function formatDuration(seconds) { ... }
export function normalizeIP(ip) { ... }
export function getPlatformIcon(platform, size) { ... }
```

#### Step 16: Create shared `DeviceCell` component
**File:** `client/src/components/common/DeviceCell/index.jsx` (NEW)

Single implementation showing Device_Type badge + browser/OS. Used by both pages.

#### Step 17: Create shared `SessionTimeline` component
**File:** `client/src/components/common/SessionTimeline/index.jsx` (NEW)

Chronological event timeline. Each event type renders with:
- Icon (login, refresh, QR, workflow, warning, error)
- Timestamp (relative + full on hover)
- Description
- IP address (if applicable)
- Actor name (for admin actions)
- Bin reference (for workflow events)

**Workflow event rendering:**
```jsx
// QR_SCAN event
<TimelineEvent icon={<QrCodeIcon />} color="info" time={...} title="QR Code Scanned" subtitle={`Bin ${event.Bin_Code} · ${event.IP_Address}`} />

// LOADING_STARTED event
<TimelineEvent icon={<PlayIcon />} color="info" time={...} title="Loading Started" subtitle={`Bin ${event.Bin_Code}`} />

// MANAGER_OVERRIDE event
<TimelineEvent icon={<AdminIcon />} color="warning" time={...} title="Manager Override" subtitle={`${event.Details.overrideType} · ${event.Details.reason}`} actor={event.Actor_Full_Name} />
```

#### Step 18: Create shared `SessionAuditDrawer` component
**File:** `client/src/components/common/SessionAuditDrawer/index.jsx` (NEW)

**The Session Audit Report.** READ-ONLY — this is an audit artifact, not an operations screen. Operational actions (revoke, etc.) exist as toolbar actions outside the audit content.

Sections:

1. **Session Overview** — User, Role, Status, Device Type, Login Time, Last Activity, Duration, Session ID
2. **Device Information** — Login device vs Current device (if changed), with Device_Type badge
3. **IP History** — Login IP, Current IP, all IP changes from session_event (with timestamps)
4. **Token Rotation History** — Collapsible list: Login Token → Refresh #1 → Refresh #2 → Current Token
5. **Session Timeline** — Complete chronological event list including workflow events (QR scans, loading, unloading, cleaning, QA, overrides, delegations)
6. **Manager/Admin Actions** — Revoke session, Copy Session ID

Props: `open`, `sessionId`, `onClose`, `onRevoke`

Fetches its own data: `authSessionService.getSession(sessionId)` → `{ session, tokenHistory, timeline }`

#### Step 19: Update `authSessionService.js`
**File:** `client/src/services/authSessionService.js`

```javascript
const authSessionService = {
  listSessions: (data = {}) => axiosInstance.post('/v1/auth/sessions/list', data),
  getSession: (sessionId) => axiosInstance.get(`/v1/auth/sessions/${sessionId}`),
  revokeSession: (sessionId, data) => axiosInstance.post(`/v1/auth/sessions/${sessionId}/revoke`, data),
  revokeOtherSessions: (data) => axiosInstance.post('/v1/auth/sessions/revoke-others', data),
  getSessionStats: () => axiosInstance.get('/v1/auth/sessions/stats'),
};
```

---

### Phase 5: Frontend — Page Rewrites

#### Step 20: Rewrite `Sessions/index.jsx`
**File:** `client/src/pages/admin/Sessions/index.jsx`

**Key changes:**
- Remove `groupLogicalSessions` call — backend returns session rows
- Remove ALL console.trace/debug logging
- Remove duplicate helpers → import from `sessionHelpers.js`
- Remove duplicate DeviceCell → import shared component
- Replace drawer with `SessionAuditDrawer`
- Simplify columns to 7: Status, User, Device (with Device_Type badge), Login Time, Last Activity, Current Session, Actions

**Columns:**
```javascript
const columns = [
  { key: 'status', render: (r) => <StatusChip status={r.Current_Status} /> },
  { key: 'user', render: (r) => <UserNameCell name={r.Full_Name} role={r.Role} /> },
  { key: 'device', render: (r) => <DeviceCell type={r.Device_Type} browser={r.Current_Browser} os={r.Current_OS} /> },
  { key: 'loginTime', render: (r) => formatRelative(r.Login_Time) },
  { key: 'lastActivity', render: (r) => formatRelative(r.Last_Activity) },
  { key: 'current', render: (r) => r.Is_Current ? <Chip label="Current" color="success" size="small" /> : null },
  { key: 'actions', render: (r) => <RevokeButton sessionId={r.Session_ID} isActive={r.Current_Status === 'ACTIVE'} /> },
];
```

#### Step 21: Rewrite `SecurityDashboard/index.jsx`
**File:** `client/src/pages/admin/SecurityDashboard/index.jsx`

**Key changes:**
- Remove `groupLogicalSessions` call
- Remove ALL console.trace/debug logging
- Remove duplicate helpers and DeviceCell
- Replace drawer with `SessionAuditDrawer`
- KPI "Active Sessions" shows session-level count
- Session table uses same columns as Sessions page

---

### Phase 6: Verify (with old APIs still running)

#### Step 22: Build & Regression (OLD APIs STILL IN PLACE)
- `npm run build` in `client/` — zero errors
- Login → user_session row created, refresh_token has Session_ID FK
- Refresh → Session_ID preserved, session_event SESSION_CONTINUED logged
- Sessions page → shows one row per logical session
- Security Dashboard → shows same session data
- Session Audit Drawer → shows timeline (including workflow events), token history, IP history
- Revoke from Sessions → entire session revoked
- Revoke from Security Dashboard → same behavior
- "Revoke My Other Sessions" → all other sessions revoked
- Current Session badge → correct on both pages
- Operator login → appears correctly with Device_Type
- Mobile companion routes → still work
- **Old SPs still exist** — no code calls them, but they're in the database. Safe to drop later.

---

### Phase 7: Cleanup (LATER — after verification)

#### Step 23: Drop old stored procedures
**File:** `server/src/migrations/063_drop_old_session_sps.sql` (RUN LATER)

```sql
-- Only run after new session system has been verified in production
DROP PROCEDURE IF EXISTS sp_list_auth_sessions;
DROP PROCEDURE IF EXISTS sp_get_auth_session_detail;
DROP PROCEDURE IF EXISTS sp_revoke_auth_session;
DROP PROCEDURE IF EXISTS sp_revoke_other_auth_sessions;
DROP PROCEDURE IF EXISTS sp_get_auth_session_stats;
```

#### Step 24: Delete `sessionUtils.js`
**File:** `client/src/utils/sessionUtils.js`

Delete entirely. All exports moved to `sessionHelpers.js` or no longer needed.

---

## File Change Summary

### New Files (Database)
| File | Purpose |
|------|---------|
| `server/src/migrations/058_create_user_session.sql` | Create user_session table (with Device_Type + Session_Source) |
| `server/src/migrations/059_add_session_id_to_refresh_token.sql` | Add Session_ID FK + best-effort backfill |
| `server/src/migrations/060_create_session_event.sql` | Create session_event audit table (proper columns, Request_ID, Correlation_ID) |
| `server/src/migrations/061_create_active_sessions_view.sql` | active_sessions view |
| `server/src/migrations/062_create_session_stored_procedures.sql` | 7 new SPs for session operations |

### New Files (Backend)
| File | Purpose |
|------|---------|
| `server/src/services/sessionManagement.service.js` | Single source of truth for all session operations |

### New Files (Frontend)
| File | Purpose |
|------|---------|
| `client/src/utils/sessionHelpers.js` | Deduplicated helpers, Device_Type config |
| `client/src/components/common/DeviceCell/index.jsx` | Shared device cell with Device_Type badge |
| `client/src/components/common/SessionTimeline/index.jsx` | Chronological event timeline (auth + workflow events) |
| `client/src/components/common/SessionAuditDrawer/index.jsx` | Session Audit Report drawer |

### Modified Files (Backend)
| File | Changes |
|------|---------|
| `server/src/services/auth.service.js` | Thin delegation only: login → createSession, refresh → rotateToken, logout → logoutSession. No session logic. |
| `server/src/controllers/auth.controller.js` | Pass Session_ID (UUID) params |
| `server/src/routes/auth.routes.js` | Param names (id → session UUID) |
| `server/src/services/securityDashboard.service.js` | Use sessionManagementService |
| `server/src/services/loading.service.js` | Add logWorkflowEvent calls |
| `server/src/services/unloading.service.js` | Add logWorkflowEvent calls |
| `server/src/services/cleaning.service.js` | Add logWorkflowEvent calls |
| `server/src/services/qa.service.js` | Add logWorkflowEvent calls |

### Modified Files (Frontend)
| File | Changes |
|------|---------|
| `client/src/pages/admin/Sessions/index.jsx` | Remove grouping, simplify columns, use shared components, replace drawer |
| `client/src/pages/admin/SecurityDashboard/index.jsx` | Remove grouping, use shared components, replace drawer |
| `client/src/services/authSessionService.js` | Param is Session_ID (UUID) |

### Deleted Files (Phase 7 — LATER)
| File | Reason |
|------|--------|
| `client/src/utils/sessionUtils.js` | Replaced by sessionHelpers.js |
| 5 old SPs from migration 020 | Replaced by new SPs (only after verification) |

---

## Execution Order

| Phase | Steps | Dependency | Old APIs |
|-------|-------|------------|----------|
| **1. Database** | Steps 1-4 | None | Still active |
| **2. Backend Service** | Steps 5-10 | Phase 1 | Still active (new code uses new service) |
| **3. Backend Controller/Routes** | Steps 11-14 | Phase 2 | New routes coexist with old |
| **4. Frontend Shared** | Steps 15-19 | Phase 3 | Frontend switches to new APIs |
| **5. Frontend Pages** | Steps 20-21 | Phase 4 | Frontend fully on new APIs |
| **6. Verify** | Step 22 | Phase 5 | Old SPs exist but uncalled |
| **7. Cleanup** | Steps 23-24 | After production verification | Old SPs dropped |
