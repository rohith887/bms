import axiosInstance from '../utils/axiosInstance';

const calibrationService = {
  getTemplates: (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.moduleType) params.append('moduleType', filters.moduleType);
    if (filters.equipmentType) params.append('equipmentType', filters.equipmentType);
    if (filters.activityType) params.append('activityType', filters.activityType);
    if (filters.isActive !== undefined) params.append('isActive', filters.isActive);
    if (filters.search) params.append('search', filters.search);
    if (filters.page) params.append('page', filters.page);
    if (filters.pageSize) params.append('pageSize', filters.pageSize);
    return axiosInstance.get(`/v1/calibration/templates?${params.toString()}`);
  },
  getTemplate: (templateId) => axiosInstance.get(`/v1/calibration/templates/${templateId}`),
  createTemplate: (data) => axiosInstance.post('/v1/calibration/templates', data),
  updateTemplate: (templateId, data) => axiosInstance.put(`/v1/calibration/templates/${templateId}`, data),
  deactivateTemplate: (templateId, data) => axiosInstance.delete(`/v1/calibration/templates/${templateId}`, { data }),

  addCriterion: (templateId, data) => axiosInstance.post(`/v1/calibration/templates/${templateId}/criteria`, data),
  updateCriterion: (criterionId, data) => axiosInstance.put(`/v1/calibration/criteria/${criterionId}`, data),
  removeCriterion: (criterionId) => axiosInstance.delete(`/v1/calibration/criteria/${criterionId}`),

  getCalibrations: (filters = {}) => {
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
    return axiosInstance.get(`/v1/calibration?${params.toString()}`);
  },
  getCalibration: (id) => axiosInstance.get(`/v1/calibration/${id}`),
  createCalibration: (data) => axiosInstance.post('/v1/calibration', data),
  submitCalibration: (id, data) => axiosInstance.post(`/v1/calibration/${id}/submit`, data),
  startCalibration: (id, data) => axiosInstance.post(`/v1/calibration/${id}/start`, data),
  submitForApproval: (id, data) => axiosInstance.post(`/v1/calibration/${id}/submit-for-approval`, data),
  completeCalibration: (id, data) => axiosInstance.post(`/v1/calibration/${id}/complete`, data),
  rejectCalibration: (id, data) => axiosInstance.post(`/v1/calibration/${id}/reject`, data),
  makeEffective: (id, data) => axiosInstance.post(`/v1/calibration/${id}/make-effective`, data),
  cancelCalibration: (id, data) => axiosInstance.post(`/v1/calibration/${id}/cancel`, data),
  reopenCalibration: (id, data) => axiosInstance.post(`/v1/calibration/${id}/reopen`, data),
  scheduleRecal: (id, data) => axiosInstance.post(`/v1/calibration/${id}/schedule-recal`, data),
  scheduleNextCalibration: (id) => axiosInstance.post(`/v1/calibration/${id}/schedule-next`),

  updateCriterionResult: (resultId, data) => axiosInstance.put(`/v1/calibration/criteria-results/${resultId}`, data),
  bulkUpdateCriteriaResults: (calibrationId, data) => axiosInstance.post(`/v1/calibration/${calibrationId}/criteria-results/bulk`, data),

  getDashboardKpis: () => axiosInstance.get('/v1/calibration/dashboard/kpis'),
  getCalibrationsDue: (days) => axiosInstance.get(`/v1/calibration/dashboard/due?days=${days || 30}`),
  getCalibrationsDueForExpiry: (days) => axiosInstance.get(`/v1/calibration/dashboard/expiring?days=${days || 30}`),
  autoExpireCalibrations: () => axiosInstance.post('/v1/calibration/dashboard/auto-expire'),

  getEquipmentCalHistory: (equipType, equipId) => axiosInstance.get(`/v1/calibration/equipment/${equipType}/${equipId}/history`),

  createAttachment: (data) => axiosInstance.post('/v1/calibration/attachments', data),
  getAttachments: (entityType, entityId) => axiosInstance.get(`/v1/calibration/attachments/${entityType}/${entityId}`),
  deleteAttachment: (attachmentId) => axiosInstance.delete(`/v1/calibration/attachments/${attachmentId}`),
};

export default calibrationService;
