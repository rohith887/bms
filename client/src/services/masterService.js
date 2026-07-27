import axiosInstance from '../utils/axiosInstance';

const masterService = {
  // Bays
  getBays: (params) => axiosInstance.get('/v1/masters/bays', { params }),
  getAllBays: () => axiosInstance.get('/v1/masters/bays?all=true'),
  createBay: (data) => axiosInstance.post('/v1/masters/bays', data),
  updateBay: (bayId, data) => axiosInstance.put(`/v1/masters/bays/${bayId}`, data),
  deleteBay: (bayId) => axiosInstance.delete(`/v1/masters/bays/${bayId}`),

  // Tanks
  getTanks: (params) => {
    if (typeof params === 'number' || typeof params === 'string') {
      // Legacy: getTanks(bayId)
      const url = params ? `/v1/masters/tanks?bayId=${params}` : '/v1/masters/tanks';
      return axiosInstance.get(url);
    }
    return axiosInstance.get('/v1/masters/tanks', { params });
  },
  createTank: (data) => axiosInstance.post('/v1/masters/tanks', data),
  updateTank: (tankId, data) => axiosInstance.put(`/v1/masters/tanks/${tankId}`, data),
  deleteTank: (tankId) => axiosInstance.delete(`/v1/masters/tanks/${tankId}`),

  // Materials
  getMaterials: (params) => axiosInstance.get('/v1/masters/materials', { params }),
  getAllMaterials: () => axiosInstance.get('/v1/masters/materials?all=true'),
  createMaterial: (data) => axiosInstance.post('/v1/masters/materials', data),
  updateMaterial: (id, data) => axiosInstance.put(`/v1/masters/materials/${id}`, data),
  deleteMaterial: (id) => axiosInstance.delete(`/v1/masters/materials/${id}`),

  // Generic master list items (risk-types, risk-thresholds, etc.)
  listItems: (type) => axiosInstance.get('/v1/masters/' + type),

  // Lookups
  getBinTypes: () => axiosInstance.get('/v1/masters/bin-types'),
  getBinCategories: () => axiosInstance.get('/v1/masters/bin-categories'),
};

export default masterService;