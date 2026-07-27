const spExecute = require('../utils/spExecute');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');

const qaDashboardService = {
  async getDashboard(userId) {
    if (!userId) throw new AppError(400, 'VALIDATION_ERROR', 'User ID is required');

    logger.debug('QA Dashboard service: fetching dashboard data', { userId });

    const sp = await spExecute('sp_get_qa_dashboard', [userId]);

    const metrics = sp.data?.[0]?.[0] || {};
    const queue = sp.data?.[1] || [];
    const recentActivity = sp.data?.[2] || [];

    return { metrics, queue, recentActivity };
  },
};

module.exports = qaDashboardService;
