import axiosInstance from '../utils/axiosInstance';

const managerOverrideService = {
  startOverride: (data) =>
    axiosInstance.post('/v1/manager-override/start', data),

  endOverride: (data) =>
    axiosInstance.post('/v1/manager-override/end', data),

  getActiveOverrides: () =>
    axiosInstance.get('/v1/manager-override/active'),
};

export default managerOverrideService;
