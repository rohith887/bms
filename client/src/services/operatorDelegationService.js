import axiosInstance from '../utils/axiosInstance';

const API_BASE = '/v1/delegation';

const operatorDelegationService = {
  /**
   * Create a new delegation.
   */
  async createDelegation({ operatorId, actualRole, delegatedRole, source, reason, startsAt, expiresAt }) {
    return axiosInstance.post(API_BASE, {
      operatorId, actualRole, delegatedRole, source, reason, startsAt, expiresAt,
    });
  },

  /**
   * Update an existing delegation.
   */
  async updateDelegation(delegationId, { delegatedRole, reason, expiresAt }) {
    return axiosInstance.put(`${API_BASE}/${delegationId}`, { delegatedRole, reason, expiresAt });
  },

  /**
   * Cancel an active delegation.
   */
  async cancelDelegation(delegationId) {
    return axiosInstance.delete(`${API_BASE}/${delegationId}`);
  },

  /**
   * List delegations with optional filters.
   */
  async listDelegations({ status, operatorId, managerId } = {}) {
    const params = {};
    if (status) params.status = status;
    if (operatorId) params.operatorId = operatorId;
    if (managerId) params.managerId = managerId;
    return axiosInstance.get(API_BASE, { params });
  },

  /**
   * Get active delegations (live manpower board).
   */
  async getActiveDelegations() {
    return axiosInstance.get(`${API_BASE}/active`);
  },

  /**
   * Get delegation summary stats.
   */
  async getDelegationSummary() {
    return axiosInstance.get(`${API_BASE}/summary`);
  },

  /**
   * Get operators by role.
   */
  async getOperatorsByRole(role) {
    return axiosInstance.get(`${API_BASE}/operators`, { params: { role } });
  },
};

export default operatorDelegationService;
