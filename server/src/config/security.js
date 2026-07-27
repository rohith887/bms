const logger = require('../utils/logger');

const config = {
  password: {
    minLength: parseInt(process.env.PWD_MIN_LENGTH, 10) || 8,
    maxLength: parseInt(process.env.PWD_MAX_LENGTH, 10) || 128,
    requireUpper: process.env.PWD_REQUIRE_UPPER !== 'false',
    requireLower: process.env.PWD_REQUIRE_LOWER !== 'false',
    requireDigit: process.env.PWD_REQUIRE_DIGIT !== 'false',
    requireSpecial: process.env.PWD_REQUIRE_SPECIAL !== 'false',
    specialChars: process.env.PWD_SPECIAL_CHARS || '!@#$%^&*()_+\\-=\\[\\]{};\':"\\\\|,.<>\\/?',
  },

  expiryDays: parseInt(process.env.PWD_EXPIRY_DAYS, 10) || 90,

  lockout: {
    maxAttempts: parseInt(process.env.LOCKOUT_MAX_ATTEMPTS, 10) || 5,
    durationMinutes: parseInt(process.env.LOCKOUT_DURATION_MINUTES, 10) || 30,
  },

  session: {
    absoluteLifetimeMinutes: parseInt(process.env.SESSION_ABSOLUTE_LIFETIME_MINUTES, 10) || 480,
    idleTimeoutMinutes: parseInt(process.env.SESSION_IDLE_TIMEOUT_MINUTES, 10) || 30,
    enableIdleTimeout: process.env.SESSION_ENABLE_IDLE_TIMEOUT !== 'false',
  },

  concurrentSessionLimit: parseInt(process.env.CONCURRENT_SESSION_LIMIT, 10) || 0,

  approval: {
    ttlHours: parseInt(process.env.APPROVAL_TTL_HOURS, 10) || 72,
  },

  sessionRetentionDays: parseInt(process.env.SESSION_RETENTION_DAYS, 10) || 365,
};

function buildPasswordPattern(pwdCfg) {
  let pattern = '^';
  if (pwdCfg.requireUpper) pattern += '(?=.*[A-Z])';
  if (pwdCfg.requireLower) pattern += '(?=.*[a-z])';
  if (pwdCfg.requireDigit) pattern += '(?=.*\\d)';
  if (pwdCfg.requireSpecial) pattern += `(?=.*[${pwdCfg.specialChars}])`;
  pattern += `.{${pwdCfg.minLength},}$`;
  return pattern;
}

const passwordRegex = new RegExp(buildPasswordPattern(config.password));

function validatePassword(password) {
  const pwd = config.password;
  if (password.length < pwd.minLength || password.length > pwd.maxLength) {
    return { valid: false, message: `Password must be ${pwd.minLength}-${pwd.maxLength} characters` };
  }
  if (pwd.requireUpper && !/[A-Z]/.test(password)) {
    return { valid: false, message: 'Password must contain an uppercase letter' };
  }
  if (pwd.requireLower && !/[a-z]/.test(password)) {
    return { valid: false, message: 'Password must contain a lowercase letter' };
  }
  if (pwd.requireDigit && !/\d/.test(password)) {
    return { valid: false, message: 'Password must contain a number' };
  }
  if (pwd.requireSpecial && !new RegExp(`[${pwd.specialChars}]`).test(password)) {
    return { valid: false, message: 'Password must contain a special character' };
  }
  return { valid: true };
}

module.exports = {
  config,
  passwordRegex,
  validatePassword,
};
