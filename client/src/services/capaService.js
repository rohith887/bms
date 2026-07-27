import axiosInstance from '../utils/axiosInstance';

const capaService = {
  getCapas: (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.status) params.append('status', filters.status);
    if (filters.capaType) params.append('capaType', filters.capaType);
    if (filters.severity) params.append('severity', filters.severity);
    if (filters.priority) params.append('priority', filters.priority);
    if (filters.sourceModule) params.append('sourceModule', filters.sourceModule);
    if (filters.search) params.append('search', filters.search);
    if (filters.fromDate) params.append('fromDate', filters.fromDate);
    if (filters.toDate) params.append('toDate', filters.toDate);
    if (filters.page) params.append('page', filters.page);
    if (filters.pageSize) params.append('pageSize', filters.pageSize);
    return axiosInstance.get(`/v1/capa?${params.toString()}`);
  },
  getCapa: (id) => axiosInstance.get(`/v1/capa/${id}`),
  createCapa: (data) => axiosInstance.post('/v1/capa', data),
  updateCapa: (id, data) => axiosInstance.put(`/v1/capa/${id}`, data),
  deleteCapa: (id) => axiosInstance.delete(`/v1/capa/${id}`),

  assign: (id, data) => axiosInstance.post(`/v1/capa/${id}/assign`, data),
  confirmRootCause: (id, data) => axiosInstance.post(`/v1/capa/${id}/confirm-root-cause`, data),
  defineActionPlan: (id, data) => axiosInstance.post(`/v1/capa/${id}/define-action-plan`, data),
  submitForApproval: (id, data) => axiosInstance.post(`/v1/capa/${id}/submit-for-approval`, data),
  startImplementation: (id, data) => axiosInstance.post(`/v1/capa/${id}/start-implementation`, data),
  completeImplementation: (id, data) => axiosInstance.post(`/v1/capa/${id}/complete-implementation`, data),
  completeVerification: (id, data) => axiosInstance.post(`/v1/capa/${id}/complete-verification`, data),
  effectivenessReview: (id, data) => axiosInstance.post(`/v1/capa/${id}/effectiveness-review`, data),
  close: (id, data) => axiosInstance.post(`/v1/capa/${id}/close`, data),
  cancel: (id, data) => axiosInstance.post(`/v1/capa/${id}/cancel`, data),

  getTimeline: (id) => axiosInstance.get(`/v1/capa/${id}/timeline`),
  getTasks: (id) => axiosInstance.get(`/v1/capa/${id}/tasks`),
  createTask: (capaId, data) => axiosInstance.post(`/v1/capa/${capaId}/tasks`, data),
  updateTask: (taskId, data) => axiosInstance.put(`/v1/capa/tasks/${taskId}`, data),
  deleteTask: (taskId) => axiosInstance.delete(`/v1/capa/tasks/${taskId}`),

  getDashboardKpis: () => axiosInstance.get('/v1/capa/dashboard/kpis'),

  addRelatedRecord: (capaId, data) => axiosInstance.post(`/v1/capa/${capaId}/related-records`, data),
  removeRelatedRecord: (relatedRecordId) => axiosInstance.delete(`/v1/capa/related-records/${relatedRecordId}`),
};

export default capaService;
