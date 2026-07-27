const spExecute = require('../utils/spExecute');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');

const VALID_TYPES = ['loading','unloading','cleaning','qa','rejected-bin','bin-lifecycle','user-activity','audit-trail','bin-summary'];

const reportService = {
  async generateReport({
    reportType, fromDate, toDate, binNumber, operatorId, bayId, materialId,
    page = 1, pageSize = 25, status, tankId, search, sortColumn, sortOrder,
  }) {
    if (!reportType || !VALID_TYPES.includes(reportType)) {
      throw new AppError(400, 'VALIDATION_ERROR', `Invalid report type. Must be one of: ${VALID_TYPES.join(', ')}`);
    }
    if (pageSize && ![25,50,100,500].includes(pageSize)) pageSize = 25;
    if (!page || page < 1) page = 1;

    const spResult = await spExecute('sp_generate_report', [
      reportType, fromDate || null, toDate || null,
      binNumber || null, operatorId || null, bayId || null, materialId || null,
      page, pageSize,
      status || null, tankId || null, search || null, sortColumn || null, sortOrder || null,
    ]);

    if (!spResult.success) throw new AppError(400, spResult.errorCode, spResult.errorMessage);

    const dataRows = spResult.data?.[0] || [];
    const totalCount = dataRows.length > 0 ? (dataRows[0].total_count || dataRows.length) : 0;

    return { rows: dataRows, totalCount, page, pageSize };
  },

  async getExceptions() {
    const sp = await spExecute('sp_get_exceptions');
    const rows = sp.data?.[0] || [];
    return { rows, totalCount: rows.length };
  },
};

module.exports = reportService;