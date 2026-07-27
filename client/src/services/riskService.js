import axiosInstance from '../utils/axiosInstance';

const riskService = {
  getRisks: (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.status) params.append('status', filters.status);
    if (filters.riskTypeId) params.append('riskTypeId', filters.riskTypeId);
    if (filters.riskLevel) params.append('riskLevel', filters.riskLevel);
    if (filters.sourceModule) params.append('sourceModule', filters.sourceModule);
    if (filters.businessProcess) params.append('businessProcess', filters.businessProcess);
    if (filters.search) params.append('search', filters.search);
    if (filters.fromDate) params.append('fromDate', filters.fromDate);
    if (filters.toDate) params.append('toDate', filters.toDate);
    if (filters.page) params.append('page', filters.page);
    if (filters.pageSize) params.append('pageSize', filters.pageSize);
    return axiosInstance.get(`/v1/risk?${params.toString()}`);
  },
  getRisk: (id) => axiosInstance.get(`/v1/risk/${id}`),
  createRisk: (data) => axiosInstance.post('/v1/risk', data),
  updateRisk: (id, data) => axiosInstance.put(`/v1/risk/${id}`, data),

  submitAssessment: (id, data) => axiosInstance.post(`/v1/risk/${id}/submit-assessment`, data),
  planMitigation: (id, data) => axiosInstance.post(`/v1/risk/${id}/plan-mitigation`, data),
  implementMitigation: (id, data) => axiosInstance.post(`/v1/risk/${id}/implement-mitigation`, data),
  reviewResidualRisk: (id, data) => axiosInstance.post(`/v1/risk/${id}/review-residual`, data),
  acceptRisk: (id, data) => axiosInstance.post(`/v1/risk/${id}/accept`, data),
  rejectRisk: (id, data) => axiosInstance.post(`/v1/risk/${id}/reject`, data),
  startMonitoring: (id, data) => axiosInstance.post(`/v1/risk/${id}/start-monitoring`, data),
  performReview: (id, data) => axiosInstance.post(`/v1/risk/${id}/perform-review`, data),
  closeRisk: (id, data) => axiosInstance.post(`/v1/risk/${id}/close`, data),
  cancelRisk: (id, data) => axiosInstance.post(`/v1/risk/${id}/cancel`, data),
  reopenRisk: (id, data) => axiosInstance.post(`/v1/risk/${id}/reopen`, data),

  getReviewHistory: (id) => axiosInstance.get(`/v1/risk/${id}/review-history`),
  getDashboardKpis: () => axiosInstance.get('/v1/risk/dashboard/kpis'),
  getHeatMap: () => axiosInstance.get('/v1/risk/dashboard/heatmap'),
  getTrends: (months) => axiosInstance.get(`/v1/risk/dashboard/trends?months=${months || ''}`),
  getUpcomingReviews: (daysAhead) => axiosInstance.get(`/v1/risk/dashboard/upcoming-reviews?daysAhead=${daysAhead || ''}`),

  getTasks: (riskId) => axiosInstance.get(`/v1/risk/${riskId}/tasks`),
  createTask: (riskId, data) => axiosInstance.post(`/v1/risk/${riskId}/tasks`, data),
  updateTask: (taskId, data) => axiosInstance.put(`/v1/risk/tasks/${taskId}`, data),
  completeTask: (taskId, data) => axiosInstance.post(`/v1/risk/tasks/${taskId}/complete`, data),
  skipTask: (taskId, data) => axiosInstance.post(`/v1/risk/tasks/${taskId}/skip`, data),

  addRelatedRecord: (riskId, data) => axiosInstance.post(`/v1/risk/${riskId}/related-records`, data),
  removeRelatedRecord: (relatedRecordId) => axiosInstance.delete(`/v1/risk/related-records/${relatedRecordId}`),
};

export default riskService;
