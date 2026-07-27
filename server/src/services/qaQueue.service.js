const spExecute = require('../utils/spExecute');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');

const qaQueueService = {
  async getQueue({
    materialId, bayId, priority, fromDate, toDate, search,
    sortBy = 'oldest', sortOrder = 'ASC', page = 1, pageSize = 25,
  }) {
    if (pageSize && ![25, 50, 100].includes(pageSize)) pageSize = 25;
    if (!page || page < 1) page = 1;

    logger.debug('QA Queue service: fetching queue', {
      materialId, bayId, priority, fromDate, toDate, search, sortBy, sortOrder, page, pageSize,
    });

    const sp = await spExecute('sp_get_qa_queue', [
      materialId || null,
      bayId || null,
      priority || null,
      fromDate || null,
      toDate || null,
      search || null,
      sortBy || null,
      sortOrder || null,
      page,
      pageSize,
    ]);

    const rows = sp.data?.[0] || [];
    const totalCount = sp.data?.[1]?.[0]?.cnt || 0;

    return { rows, totalCount, page, pageSize };
  },
};

module.exports = qaQueueService;
