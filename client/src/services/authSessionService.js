import axiosInstance from '../utils/axiosInstance';

const authSessionService = {
  listSessions: (data = {}) =>
    axiosInstance.post('/v1/auth/sessions/list', data),

  getSession: (id) =>
    axiosInstance.get(`/v1/auth/sessions/${id}`),

  revokeSession: (id, data) =>
    axiosInstance.post(`/v1/auth/sessions/${id}/revoke`, data),

  revokeOtherSessions: (data) =>
    axiosInstance.post('/v1/auth/sessions/revoke-others', data),

  getSessionStats: () =>
    axiosInstance.get('/v1/auth/sessions/stats'),
};

export default authSessionService;
