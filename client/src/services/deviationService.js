import axiosInstance from '../utils/axiosInstance';

const deviationService = {
  getDeviations: (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.status) params.append('status', filters.status);
    if (filters.category) params.append('category', filters.category);
    if (filters.severity) params.append('severity', filters.severity);
    if (filters.priority) params.append('priority', filters.priority);
    if (filters.sourceModule) params.append('sourceModule', filters.sourceModule);
    if (filters.search) params.append('search', filters.search);
    if (filters.fromDate) params.append('fromDate', filters.fromDate);
    if (filters.toDate) params.append('toDate', filters.toDate);
    if (filters.page) params.append('page', filters.page);
    if (filters.pageSize) params.append('pageSize', filters.pageSize);
    return axiosInstance.get(`/v1/deviation?${params.toString()}`);
  },
  getDeviation: (id) => axiosInstance.get(`/v1/deviation/${id}`),
  createDeviation: (data) => axiosInstance.post('/v1/deviation', data),
  updateDeviation: (id, data) => axiosInstance.put(`/v1/deviation/${id}`, data),
  deleteDeviation: (id) => axiosInstance.delete(`/v1/deviation/${id}`),

  report: (id, data) => axiosInstance.post(`/v1/deviation/${id}/report`, data),
  qaReview: (id, data) => axiosInstance.post(`/v1/deviation/${id}/qa-review`, data),
  startInvestigation: (id, data) => axiosInstance.post(`/v1/deviation/${id}/start-investigation`, data),
  completeRca: (id, data) => axiosInstance.post(`/v1/deviation/${id}/complete-rca`, data),
  defineCorrectiveAction: (id, data) => axiosInstance.post(`/v1/deviation/${id}/define-corrective-action`, data),
  markCapaCreated: (id, data) => axiosInstance.post(`/v1/deviation/${id}/mark-capa-created`, data),
  submitForVerification: (id, data) => axiosInstance.post(`/v1/deviation/${id}/submit-for-verification`, data),
  close: (id, data) => axiosInstance.post(`/v1/deviation/${id}/close`, data),
  cancel: (id, data) => axiosInstance.post(`/v1/deviation/${id}/cancel`, data),

  getTimeline: (id) => axiosInstance.get(`/v1/deviation/${id}/timeline`),
  getDashboardKpis: () => axiosInstance.get('/v1/deviation/dashboard/kpis'),

  addRelatedRecord: (deviationId, data) => axiosInstance.post(`/v1/deviation/${deviationId}/related-records`, data),
  removeRelatedRecord: (relatedRecordId) => axiosInstance.delete(`/v1/deviation/related-records/${relatedRecordId}`),
};

export default deviationService;
