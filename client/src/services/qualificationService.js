import axiosInstance from '../utils/axiosInstance';

const qualificationService = {
  // --- Templates ---
  getTemplates: (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.moduleType) params.append('moduleType', filters.moduleType);
    if (filters.equipmentType) params.append('equipmentType', filters.equipmentType);
    if (filters.activityType) params.append('activityType', filters.activityType);
    if (filters.isActive !== undefined) params.append('isActive', filters.isActive);
    if (filters.search) params.append('search', filters.search);
    if (filters.page) params.append('page', filters.page);
    if (filters.pageSize) params.append('pageSize', filters.pageSize);
    return axiosInstance.get(`/v1/qualification/templates?${params.toString()}`);
  },
  getTemplate: (templateId) => axiosInstance.get(`/v1/qualification/templates/${templateId}`),
  createTemplate: (data) => axiosInstance.post('/v1/qualification/templates', data),
  updateTemplate: (templateId, data) => axiosInstance.put(`/v1/qualification/templates/${templateId}`, data),
  deactivateTemplate: (templateId, data) => axiosInstance.delete(`/v1/qualification/templates/${templateId}`, { data }),

  // --- Template Criteria ---
  addCriterion: (templateId, data) => axiosInstance.post(`/v1/qualification/templates/${templateId}/criteria`, data),
  updateCriterion: (criterionId, data) => axiosInstance.put(`/v1/qualification/criteria/${criterionId}`, data),
  removeCriterion: (criterionId) => axiosInstance.delete(`/v1/qualification/criteria/${criterionId}`),

  // --- Qualifications ---
  getQualifications: (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.equipmentType) params.append('equipmentType', filters.equipmentType);
    if (filters.equipmentId) params.append('equipmentId', filters.equipmentId);
    if (filters.status) params.append('status', filters.status);
    if (filters.activityType) params.append('activityType', filters.activityType);
    if (filters.assignedTo) params.append('assignedTo', filters.assignedTo);
    if (filters.criticality) params.append('criticality', filters.criticality);
    if (filters.search) params.append('search', filters.search);
    if (filters.fromDate) params.append('fromDate', filters.fromDate);
    if (filters.toDate) params.append('toDate', filters.toDate);
    if (filters.page) params.append('page', filters.page);
    if (filters.pageSize) params.append('pageSize', filters.pageSize);
    return axiosInstance.get(`/v1/qualification?${params.toString()}`);
  },
  getQualification: (id) => axiosInstance.get(`/v1/qualification/${id}`),
  createQualification: (data) => axiosInstance.post('/v1/qualification', data),
  submitQualification: (id, data) => axiosInstance.post(`/v1/qualification/${id}/submit`, data),
  startQualification: (id, data) => axiosInstance.post(`/v1/qualification/${id}/start`, data),
  submitForApproval: (id, data) => axiosInstance.post(`/v1/qualification/${id}/submit-for-approval`, data),
  makeEffective: (id, data) => axiosInstance.post(`/v1/qualification/${id}/make-effective`, data),
  cancelQualification: (id, data) => axiosInstance.post(`/v1/qualification/${id}/cancel`, data),
  reopenQualification: (id, data) => axiosInstance.post(`/v1/qualification/${id}/reopen`, data),
  scheduleRequal: (id, data) => axiosInstance.post(`/v1/qualification/${id}/schedule-requal`, data),

  // --- Criteria Results ---
  updateCriterionResult: (resultId, data) => axiosInstance.put(`/v1/qualification/criteria-results/${resultId}`, data),
  bulkUpdateCriteriaResults: (qualificationId, data) => axiosInstance.post(`/v1/qualification/${qualificationId}/criteria-results/bulk`, data),

  // --- Dashboard ---
  getDashboardKpis: () => axiosInstance.get('/v1/qualification/dashboard/kpis'),
  getQualificationsDueForExpiry: (days) => axiosInstance.get(`/v1/qualification/dashboard/expiring?days=${days || 30}`),
  autoExpireQualifications: () => axiosInstance.post('/v1/qualification/dashboard/auto-expire'),

  // --- Equipment History ---
  getEquipmentQualHistory: (equipType, equipId) => axiosInstance.get(`/v1/qualification/equipment/${equipType}/${equipId}/history`),

  completeQualification: (id, data) => axiosInstance.post(`/v1/qualification/${id}/complete`, data),
  rejectQualification: (id, data) => axiosInstance.post(`/v1/qualification/${id}/reject`, data),

  // --- Attachments ---
  createAttachment: (data) => axiosInstance.post('/v1/qualification/attachments', data),
  getAttachments: (entityType, entityId, moduleType) => {
    const params = moduleType ? `?moduleType=${encodeURIComponent(moduleType)}` : '';
    return axiosInstance.get(`/v1/qualification/attachments/${entityType}/${entityId}${params}`);
  },
  deleteAttachment: (attachmentId) => axiosInstance.delete(`/v1/qualification/attachments/${attachmentId}`),
};

export default qualificationService;
