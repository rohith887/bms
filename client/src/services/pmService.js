import axiosInstance from '../utils/axiosInstance';

const pmService = {
  getTemplates: (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.moduleType) params.append('moduleType', filters.moduleType);
    if (filters.equipmentType) params.append('equipmentType', filters.equipmentType);
    if (filters.activityType) params.append('activityType', filters.activityType);
    if (filters.isActive !== undefined) params.append('isActive', filters.isActive);
    if (filters.search) params.append('search', filters.search);
    if (filters.page) params.append('page', filters.page);
    if (filters.pageSize) params.append('pageSize', filters.pageSize);
    return axiosInstance.get(`/v1/pm/templates?${params.toString()}`);
  },
  getTemplate: (templateId) => axiosInstance.get(`/v1/pm/templates/${templateId}`),
  createTemplate: (data) => axiosInstance.post('/v1/pm/templates', data),
  updateTemplate: (templateId, data) => axiosInstance.put(`/v1/pm/templates/${templateId}`, data),
  deactivateTemplate: (templateId, data) => axiosInstance.delete(`/v1/pm/templates/${templateId}`, { data }),

  addCriterion: (templateId, data) => axiosInstance.post(`/v1/pm/templates/${templateId}/criteria`, data),
  updateCriterion: (criterionId, data) => axiosInstance.put(`/v1/pm/criteria/${criterionId}`, data),
  removeCriterion: (criterionId) => axiosInstance.delete(`/v1/pm/criteria/${criterionId}`),

  getPms: (filters = {}) => {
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
    return axiosInstance.get(`/v1/pm?${params.toString()}`);
  },
  getPm: (id) => axiosInstance.get(`/v1/pm/${id}`),
  createPm: (data) => axiosInstance.post('/v1/pm', data),
  submitPm: (id, data) => axiosInstance.post(`/v1/pm/${id}/submit`, data),
  startPm: (id, data) => axiosInstance.post(`/v1/pm/${id}/start`, data),
  submitForApproval: (id, data) => axiosInstance.post(`/v1/pm/${id}/submit-for-approval`, data),
  completePm: (id, data) => axiosInstance.post(`/v1/pm/${id}/complete`, data),
  rejectPm: (id, data) => axiosInstance.post(`/v1/pm/${id}/reject`, data),
  cancelPm: (id, data) => axiosInstance.post(`/v1/pm/${id}/cancel`, data),
  reopenPm: (id, data) => axiosInstance.post(`/v1/pm/${id}/reopen`, data),
  scheduleNextPm: (id) => axiosInstance.post(`/v1/pm/${id}/schedule-next`),

  updateCriterionResult: (resultId, data) => axiosInstance.put(`/v1/pm/criteria-results/${resultId}`, data),
  bulkUpdateCriteriaResults: (pmId, data) => axiosInstance.post(`/v1/pm/${pmId}/criteria-results/bulk`, data),

  getDashboardKpis: () => axiosInstance.get('/v1/pm/dashboard/kpis'),
  getPmsDue: (days) => axiosInstance.get(`/v1/pm/dashboard/due?days=${days || 30}`),

  getEquipmentPmHistory: (equipType, equipId) => axiosInstance.get(`/v1/pm/equipment/${equipType}/${equipId}/history`),

  getPmPartsAndConsumables: (pmId) => axiosInstance.get(`/v1/pm/${pmId}/parts`),
  addPart: (pmId, data) => axiosInstance.post(`/v1/pm/${pmId}/parts`, data),
  removePart: (partId) => axiosInstance.delete(`/v1/pm/parts/${partId}`),

  getPmConsumables: (pmId) => axiosInstance.get(`/v1/pm/${pmId}/consumables`),
  addConsumable: (pmId, data) => axiosInstance.post(`/v1/pm/${pmId}/consumables`, data),
  removeConsumable: (consumableId) => axiosInstance.delete(`/v1/pm/consumables/${consumableId}`),

  createAttachment: (data) => axiosInstance.post('/v1/pm/attachments', data),
  getAttachments: (entityType, entityId) => axiosInstance.get(`/v1/pm/attachments/${entityType}/${entityId}`),
  deleteAttachment: (attachmentId) => axiosInstance.delete(`/v1/pm/attachments/${attachmentId}`),
};

export default pmService;
