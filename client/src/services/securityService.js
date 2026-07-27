import axiosInstance from '../utils/axiosInstance';

const securityService = {
  getDashboard: () => {
    return axiosInstance.get('/v1/security');
  },
};

export default securityService;
