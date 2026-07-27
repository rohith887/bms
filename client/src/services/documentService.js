import axiosInstance from '../utils/axiosInstance';

const documentService = {
  // Dashboard
  getDashboardKpis: () => axiosInstance.get('/v1/documents/dashboard/kpis'),

  // Categories
  getCategories: () => axiosInstance.get('/v1/documents/categories'),
  manageCategory: (data) => axiosInstance.post('/v1/documents/categories', data),

  // CRUD
  getDocuments: (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.status) params.append('status', filters.status);
    if (filters.documentType) params.append('documentType', filters.documentType);
    if (filters.categoryId) params.append('categoryId', filters.categoryId);
    if (filters.department) params.append('department', filters.department);
    if (filters.ownerId) params.append('ownerId', filters.ownerId);
    if (filters.confidentiality) params.append('confidentiality', filters.confidentiality);
    if (filters.search) params.append('search', filters.search);
    if (filters.fromDate) params.append('fromDate', filters.fromDate);
    if (filters.toDate) params.append('toDate', filters.toDate);
    if (filters.page) params.append('page', filters.page);
    if (filters.pageSize) params.append('pageSize', filters.pageSize);
    return axiosInstance.get(`/v1/documents?${params.toString()}`);
  },
  getDocument: (id) => axiosInstance.get(`/v1/documents/${id}`),
  createDocument: (data) => axiosInstance.post('/v1/documents', data),
  updateDocument: (id, data) => axiosInstance.put(`/v1/documents/${id}`, data),
  deleteDocument: (id) => axiosInstance.delete(`/v1/documents/${id}`),

  // Lifecycle
  submitForReview: (id, data) => axiosInstance.post(`/v1/documents/${id}/submit-for-review`, data),
  submitForApproval: (id, data) => axiosInstance.post(`/v1/documents/${id}/submit-for-approval`, data),
  makeEffective: (id, data) => axiosInstance.post(`/v1/documents/${id}/make-effective`, data),
  supersede: (id, data) => axiosInstance.post(`/v1/documents/${id}/supersede`, data),
  archive: (id, data) => axiosInstance.post(`/v1/documents/${id}/archive`, data),

  // Timeline
  getTimeline: (id) => axiosInstance.get(`/v1/documents/${id}/timeline`),

  // --- Version Control ---
  createVersion: (id, data) => axiosInstance.post(`/v1/documents/${id}/versions`, data),
  listVersions: (id, filters = {}) => {
    const params = new URLSearchParams();
    if (filters.status) params.append('status', filters.status);
    if (filters.page) params.append('page', filters.page);
    if (filters.pageSize) params.append('pageSize', filters.pageSize);
    return axiosInstance.get(`/v1/documents/${id}/versions?${params.toString()}`);
  },
  getVersion: (versionId) => axiosInstance.get(`/v1/documents/versions/${versionId}`),
  compareVersions: (id, data) => axiosInstance.post(`/v1/documents/${id}/versions/compare`, data),
  restoreVersion: (id, data) => axiosInstance.post(`/v1/documents/${id}/versions/restore`, data),
  supersedeVersion: (versionId, data) => axiosInstance.post(`/v1/documents/versions/${versionId}/supersede`, data),
  getVersionHistory: (id) => axiosInstance.get(`/v1/documents/${id}/versions/history`),

  // Review Workflow
  assignReviewer: (id, data) => axiosInstance.post(`/v1/documents/${id}/reviewers`, data),
  listReviewers: (id) => axiosInstance.get(`/v1/documents/${id}/reviewers`),
  listPendingReviews: (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.status) params.append('status', filters.status);
    if (filters.page) params.append('page', filters.page);
    if (filters.pageSize) params.append('pageSize', filters.pageSize);
    return axiosInstance.get(`/v1/documents/reviews/pending?${params.toString()}`);
  },
  submitReviewDecision: (data) => axiosInstance.post('/v1/documents/reviews/decision', data),
  getReviewHistory: (id) => axiosInstance.get(`/v1/documents/${id}/review-history`),
  removeReviewer: (id, data) => axiosInstance.delete(`/v1/documents/${id}/reviewers`, { data }),
};

export default documentService;
