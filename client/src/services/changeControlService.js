import axiosInstance from '../utils/axiosInstance';

const changeControlService = {
  getChangeRequests: (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.status) params.append('status', filters.status);
    if (filters.category) params.append('category', filters.category);
    if (filters.priority) params.append('priority', filters.priority);
    if (filters.search) params.append('search', filters.search);
    if (filters.fromDate) params.append('fromDate', filters.fromDate);
    if (filters.toDate) params.append('toDate', filters.toDate);
    if (filters.page) params.append('page', filters.page);
    if (filters.pageSize) params.append('pageSize', filters.pageSize);
    return axiosInstance.get(`/v1/change-control?${params.toString()}`);
  },
  getChangeRequest: (id) => axiosInstance.get(`/v1/change-control/${id}`),
  createChangeRequest: (data) => axiosInstance.post('/v1/change-control', data),
  updateChangeRequest: (id, data) => axiosInstance.put(`/v1/change-control/${id}`, data),
  deleteChangeRequest: (id) => axiosInstance.delete(`/v1/change-control/${id}`),

  submit: (id, data) => axiosInstance.post(`/v1/change-control/${id}/submit`, data),
  performImpactAssessment: (id, data) => axiosInstance.post(`/v1/change-control/${id}/impact-assessment`, data),
  performRiskAssessment: (id, data) => axiosInstance.post(`/v1/change-control/${id}/risk-assessment`, data),
  submitForApproval: (id, data) => axiosInstance.post(`/v1/change-control/${id}/submit-for-approval`, data),
  startImplementation: (id, data) => axiosInstance.post(`/v1/change-control/${id}/start-implementation`, data),
  completeImplementation: (id, data) => axiosInstance.post(`/v1/change-control/${id}/complete-implementation`, data),
  completeVerification: (id, data) => axiosInstance.post(`/v1/change-control/${id}/complete-verification`, data),
  completeEffectivenessReview: (id, data) => axiosInstance.post(`/v1/change-control/${id}/effectiveness-review`, data),
  cancel: (id, data) => axiosInstance.post(`/v1/change-control/${id}/cancel`, data),

  getTimeline: (id) => axiosInstance.get(`/v1/change-control/${id}/timeline`),
  getDashboardKpis: () => axiosInstance.get('/v1/change-control/dashboard/kpis'),

  addRelatedRecord: (changeId, data) => axiosInstance.post(`/v1/change-control/${changeId}/related-records`, data),
  removeRelatedRecord: (relatedRecordId) => axiosInstance.delete(`/v1/change-control/related-records/${relatedRecordId}`),
};

export default changeControlService;
