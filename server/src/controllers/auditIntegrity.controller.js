const { validationResult } = require('express-validator');
const auditWriter = require('../utils/auditWriter');
const auditService = require('../services/audit.service');
const { success } = require('../utils/responseBuilder');
const AppError = require('../utils/AppError');

const auditIntegrityController = {
  async getStats(req, res, next) {
    try {
      const stats = await auditWriter.getIntegrityStats();
      res.status(200).json(success(stats));
    } catch (err) { next(err); }
  },

  async verifyChain(req, res, next) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        const err = new AppError(400, 'VALIDATION_ERROR', 'Validation failed');
        err.errors = errors.array();
        throw err;
      }
      const { auditId, fromDate, toDate } = req.body;
      const result = await auditWriter.verifyAuditChain({
        auditId,
        fromDate,
        toDate,
        verifiedByUserId: req.user.userId,
      });
      res.status(200).json(success(result));
    } catch (err) { next(err); }
  },

  async getComplianceReport(req, res, next) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        const err = new AppError(400, 'VALIDATION_ERROR', 'Validation failed');
        err.errors = errors.array();
        throw err;
      }
      const { fromDate, toDate } = req.query;
      const report = await auditWriter.generateComplianceReport(fromDate, toDate);
      res.status(200).json(success(report));
    } catch (err) { next(err); }
  },

  async exportWithIntegrity(req, res, next) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        const err = new AppError(400, 'VALIDATION_ERROR', 'Validation failed');
        err.errors = errors.array();
        throw err;
      }
      const { format = 'json', fromDate, toDate, includeIntegrity } = req.query;

      const filters = {};
      if (fromDate) filters.fromDate = fromDate;
      if (toDate) filters.toDate = toDate;
      const logResult = await auditService.getAuditLog(filters);
      const rows = logResult.rows || [];

      let integrityMeta = null;
      if (includeIntegrity !== 'false') {
        integrityMeta = await auditWriter.getIntegrityStats();
      }

      let report = null;
      if (includeIntegrity !== 'false') {
        report = await auditWriter.generateComplianceReport(fromDate, toDate);
      }

      const exportData = {
        exportedAt: new Date().toISOString(),
        exportedBy: req.user.fullName || `User #${req.user.userId}`,
        filters: { fromDate, toDate },
        recordCount: rows.length,
        integrityMetadata: integrityMeta,
        complianceReport: report,
        records: rows,
      };

      if (format === 'json') {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', 'attachment; filename="audit_export.json"');
        return res.status(200).json(success(exportData));
      }

      if (format === 'xlsx') {
        try {
          const XLSX = require('xlsx');
          const wb = XLSX.utils.book_new();
          const flatRows = rows.map(r => ({
            Audit_ID: r.Audit_ID,
            Timestamp: r.Event_Timestamp || r.Timestamp,
            Action: r.Action_Type,
            Actor: r.Actor_Full_Name || `User #${r.Actor_User_ID}`,
            Target: `${r.Target_Entity || ''} #${r.Target_ID || ''}`,
            IP_Address: r.IP_Address || '',
            Current_Hash: r.Current_Hash || '',
            Previous_Hash: r.Previous_Hash || '',
          }));
          const ws = XLSX.utils.json_to_sheet(flatRows);
          XLSX.utils.book_append_sheet(wb, ws, 'Audit Trail');
          if (integrityMeta) {
            const metaSheet = XLSX.utils.json_to_sheet([integrityMeta]);
            XLSX.utils.book_append_sheet(wb, metaSheet, 'Integrity');
          }
          const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
          res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
          res.setHeader('Content-Disposition', 'attachment; filename="audit_export.xlsx"');
          return res.status(200).end(buf);
        } catch (e) {
          throw new AppError(500, 'EXPORT_ERROR', 'Failed to generate Excel export');
        }
      }

      if (format === 'pdf') {
        try {
          const { jsPDF } = require('jspdf');
          require('jspdf-autotable');
          const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
          doc.setFontSize(9);
          doc.text('Audit Trail - PBLMS', 14, 12);
          const head = [['ID', 'Time', 'Action', 'Actor', 'Target', 'IP', 'Status']];
          const body = rows.map(r => [
            r.Audit_ID,
            r.Event_Timestamp || r.Timestamp || '',
            (r.Action_Type || '').replace(/_/g, ' '),
            r.Actor_Full_Name || `User #${r.Actor_User_ID}`,
            `${r.Target_Entity || ''} #${r.Target_ID || ''}`,
            r.IP_Address || '',
            r.Current_Hash ? (r.Previous_Hash ? 'Verified' : 'Genesis') : 'No Hash',
          ]);
          doc.autoTable({ head, body, startY: 16, styles: { fontSize: 7 }, headStyles: { fontSize: 7, fillColor: [15, 76, 129] } });
          if (report) {
            const y = doc.lastAutoTable.finalY + 10;
            doc.setFontSize(8);
            doc.text(`Integrity: ${report.integrityPct || 0}% | Verified: ${report.verified_records || 0} | Broken: ${report.broken_records || 0} | Total: ${report.total_records || 0}`, 14, y);
          }
          const buf = Buffer.from(doc.output('arraybuffer'));
          res.setHeader('Content-Type', 'application/pdf');
          res.setHeader('Content-Disposition', 'attachment; filename="audit_export.pdf"');
          return res.status(200).end(buf);
        } catch (e) {
          throw new AppError(500, 'EXPORT_ERROR', 'Failed to generate PDF export');
        }
      }

      throw new AppError(400, 'VALIDATION_ERROR', 'Unsupported export format');
    } catch (err) { next(err); }
  },
};

module.exports = auditIntegrityController;
