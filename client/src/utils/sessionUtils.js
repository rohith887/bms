const IDLE_TIMEOUT_MS = 30 * 60 * 1000;

function getGroupKey(token) {
  return [
    token.User_ID,
    (token.Browser || '').toLowerCase(),
    (token.OS || '').toLowerCase(),
    (token.Platform || '').toLowerCase(),
    (token.Device_Label || '').toLowerCase(),
  ].join('|');
}

function tokenIsActive(token) {
  return !token.Is_Revoked && new Date(token.Expires_At + 'Z') > new Date();
}

function tokenIsExpired(token) {
  return new Date(token.Expires_At + 'Z') <= new Date();
}

export function getSessionStatus(row) {
  if (row.Is_Revoked) return 'revoked';
  const now = new Date();
  const expires = new Date(row.Expires_At + 'Z');
  if (expires <= now) return 'expired';
  const lastActivity = new Date(row.Last_Activity_At + 'Z');
  const idleMin = (now - lastActivity) / 60000;
  if (idleMin > 30) return 'timed_out';
  if (idleMin > 10) return 'idle';
  return 'active';
}

const OPERATOR_ROLES = ['Loader', 'Unloader', 'Cleaner', 'QA'];
const OPERATOR_NAMES = ['loaderone', 'unloaderone', 'cleanerone', 'qaone'];

function isOperatorSession(session) {
  const name = (session.Full_Name || session.Username || '').toLowerCase();
  const role = (session.Role || '').toLowerCase();
  return OPERATOR_NAMES.some(n => name.includes(n)) || OPERATOR_ROLES.some(r => role.includes(r));
}

export function groupLogicalSessions(tokens) {
  const groups = {};

  tokens.forEach(token => {
    const key = getGroupKey(token);
    if (!groups[key]) {
      groups[key] = { _tokens: [], _groupId: key };
    }
    const group = groups[key];
    group._tokens.push(token);

    if (!group._loginTime || token.Issued_At < group._loginTime) {
      group._loginTime = token.Issued_At;
    }
    if (!group._lastActivity || token.Last_Activity_At > group._lastActivity) {
      group._lastActivity = token.Last_Activity_At;
    }

    const rep = group._representative;
    const tokenActive = tokenIsActive(token);

    if (!rep) {
      group._representative = token;
    } else if (tokenActive && !tokenIsActive(rep)) {
      group._representative = token;
    } else if (tokenActive && tokenIsActive(rep)) {
      if (token.Last_Activity_At > rep.Last_Activity_At) {
        group._representative = token;
      }
    } else if (!tokenActive && !tokenIsActive(rep)) {
      if (token.Issued_At > rep.Issued_At) {
        group._representative = token;
      }
    }
  });

  const inputTokenIds = tokens.map(t => t.Token_ID);
  const inputUsers = [...new Set(tokens.map(t => t.Full_Name || t.Username))];
  const inputOperators = tokens.filter(t => {
    const name = (t.Full_Name || t.Username || '').toLowerCase();
    return OPERATOR_NAMES.some(n => name.includes(n));
  });

  console.groupCollapsed('%c[SESSION_TRACE] groupLogicalSessions INPUT', 'color: #ff9800; font-weight: bold');
  console.log('total tokens:', tokens.length);
  console.log('distinct users:', inputUsers);
  console.log('Token_IDs:', inputTokenIds);
  console.log('operator tokens:', inputOperators.length, inputOperators.map(t => ({ Token_ID: t.Token_ID, User: t.Full_Name || t.Username, Role: t.Role })));
  console.groupEnd();

  return Object.values(groups).map(group => {
    const rep = group._representative;
    const activeTokens = group._tokens.filter(tokenIsActive);
    const revokedTokens = group._tokens.filter(t => t.Is_Revoked);

    let sessionStatus;
    if (activeTokens.length > 0) {
      sessionStatus = getSessionStatus(activeTokens[0]);
    } else if (revokedTokens.length > 0) {
      sessionStatus = 'revoked';
    } else {
      sessionStatus = 'expired';
    }

    return {
      ...rep,
      _tokens: group._tokens,
      _loginTime: group._loginTime,
      _lastActivity: group._lastActivity,
      _tokenCount: group._tokens.length,
      _groupId: group._groupId,
      _sessionStatus: sessionStatus,
    };
  });
}

function traceOutput(label, sessions) {
  const groupIds = sessions.map(s => s._groupId);
  const users = sessions.map(s => s.Full_Name || s.Username);
  const statuses = sessions.map(s => s._sessionStatus);
  const operators = sessions.filter(isOperatorSession);

  console.groupCollapsed(`%c[SESSION_TRACE] ${label}`, 'color: #2196f3; font-weight: bold');
  console.log('total sessions:', sessions.length);
  console.log('distinct users:', [...new Set(users)]);
  console.log('group keys:', groupIds);
  console.log('statuses:', statuses);
  console.log('operator sessions:', operators.length, operators.map(s => ({
    _groupId: s._groupId, User: s.Full_Name || s.Username, Role: s.Role,
    _sessionStatus: s._sessionStatus, Token_ID: s.Token_ID, Is_Revoked: s.Is_Revoked,
    _tokenCount: s._tokenCount,
  })));
  console.groupEnd();
}

export { traceOutput };

export function getTokenHistoryLabel(token, index, total) {
  if (index === 0) {
    return token.Is_Revoked ? 'Initial Login' : 'Login';
  }
  if (!token.Is_Revoked) return 'Current Token';
  switch (token.Revoked_By) {
    case 'REFRESH_ROTATION': return 'Refresh Rotation';
    case 'USER': return 'Logged Out';
    case 'LOGOUT_ALL': return 'Logged Out (All)';
    case 'IDLE_TIMEOUT': return 'Timed Out';
    case 'ADMIN': return 'Revoked by Admin';
    case 'CONCURRENT_LIMIT': return 'Evicted (Limit)';
    default: return token.Revoked_By || 'Token';
  }
}

export function getTokenHistoryColor(token) {
  if (!token.Is_Revoked) return 'success';
  switch (token.Revoked_By) {
    case 'USER':
    case 'LOGOUT_ALL': return 'default';
    case 'REFRESH_ROTATION': return 'info';
    case 'IDLE_TIMEOUT': return 'warning';
    case 'ADMIN':
    case 'CONCURRENT_LIMIT': return 'error';
    default: return 'default';
  }
}
