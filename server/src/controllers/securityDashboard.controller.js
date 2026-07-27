const securityDashboardService = require('../services/securityDashboard.service');
const { success } = require('../utils/responseBuilder');

const securityDashboardController = {
  async getDashboard(req, res, next) {
    try {
      const data = await securityDashboardService.getDashboard();
      res.status(200).json(success(data));
    } catch (err) {
      next(err);
    }
  },
};

module.exports = securityDashboardController;
