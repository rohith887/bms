import axiosInstance from '../utils/axiosInstance';

const approvalService = {
  createRequest: (data) =>
    axiosInstance.post('/v1/approval/requests', data),

  listRequests: (params = {}) =>
    axiosInstance.get('/v1/approval/requests', { params }),

  getRequest: (id) =>
    axiosInstance.get(`/v1/approval/requests/${id}`),

  approveRequest: (id, data) =>
    axiosInstance.post(`/v1/approval/requests/${id}/approve`, data),

  rejectRequest: (id, data) =>
    axiosInstance.post(`/v1/approval/requests/${id}/reject`, data),

  cancelRequest: (id) =>
    axiosInstance.post(`/v1/approval/requests/${id}/cancel`),
};

export default approvalService;
