const pool = require('../config/database');
const spExecute = require('./spExecute');
const logger = require('./logger');

async function writeAudit(actorUserId, actionType, targetEntity, targetId, oldValue, newValue, ipAddress, userAgent) {
  try {
    const result = await spExecute('sp_insert_audit_log_with_hash', [
      actorUserId,
      actionType,
      targetEntity,
      targetId,
      oldValue ? JSON.stringify(oldValue) : null,
      newValue ? JSON.stringify(newValue) : null,
      ipAddress || null,
      userAgent || null,
    ]);
    if (!result.success && result.errorCode !== 'DB_ERROR') {
      logger.warn('auditWriter: hash-aware insert failed, falling back to standard insert', {
        actionType, targetEntity, targetId, errorCode: result.errorCode, errorMessage: result.errorMessage,
      });
      const fallback = await spExecute('sp_insert_audit_log', [
        actorUserId, actionType, targetEntity, targetId,
        oldValue ? JSON.stringify(oldValue) : null,
        newValue ? JSON.stringify(newValue) : null,
        ipAddress || null, userAgent || null,
      ]);
      if (!fallback.success) {
        logger.error('auditWriter: fallback insert also failed', { errorCode: fallback.errorCode, errorMessage: fallback.errorMessage });
      }
    }
  } catch (err) {
    logger.error('auditWriter: failed to write audit log', { actionType, targetEntity, targetId, error: err.message });
  }
}

async function verifyAuditChain({ auditId, fromDate, toDate, verifiedByUserId } = {}) {
  let verificationId = null;
  if (verifiedByUserId) {
    const conn = await pool.getConnection();
    try {
      const [result] = await conn.execute(
        'INSERT INTO verification_history (Verified_By, Status) VALUES (?, ?)',
        [verifiedByUserId, 'RUNNING']
      );
      verificationId = result.insertId;
    } finally { conn.release(); }
  }

  const spResult = await spExecute('sp_verify_audit_chain', [
    auditId || null,
    fromDate || null,
    toDate || null,
    verificationId,
  ]);

  return {
    status: spResult.success ? (spResult.data?.[0]?.[0]?.status || 'PASS') : 'FAILED',
    recordsChecked: spResult.data?.[0]?.[0]?.records_checked || 0,
    brokenRecords: spResult.data?.[0]?.[0]?.broken_records || 0,
    firstBrokenId: spResult.data?.[0]?.[0]?.first_broken_id || null,
    verificationId,
  };
}

async function getIntegrityStats() {
  const spResult = await spExecute('sp_get_audit_integrity_stats');
  if (!spResult.success) {
    return {
      totalRecords: 0, hashedRecords: 0, missingHashRecords: 0,
      lastVerificationId: 0, lastVerificationStatus: null,
      lastVerificationDate: null, lastBrokenCount: 0,
    };
  }
  return spResult.data?.[0]?.[0] || {};
}

async function generateComplianceReport(fromDate, toDate) {
  const spResult = await spExecute('sp_generate_audit_compliance_report', [
    fromDate || null,
    toDate || null,
  ]);
  if (!spResult.success) {
    return { totalRecords: 0, integrityPct: 0, error: spResult.errorMessage };
  }
  return spResult.data?.[0]?.[0] || {};
}

module.exports = { writeAudit, verifyAuditChain, getIntegrityStats, generateComplianceReport };
