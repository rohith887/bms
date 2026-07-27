export const STATUS_COLORS = {
  DRAFT: 'default', SUBMITTED: 'info', IN_PROGRESS: 'secondary',
  PENDING_APPROVAL: 'warning', COMPLETED: 'success', CANCELLED: 'error',
};

export const DEVIATION_STATUS_COLORS = {
  DRAFT: 'default', REPORTED: 'info', QA_REVIEW: 'secondary', INVESTIGATION: 'warning',
  ROOT_CAUSE_ANALYSIS: 'warning', CORRECTIVE_ACTION: 'primary', CAPA_CREATED: 'info',
  VERIFICATION: 'secondary', EFFECTIVENESS_REVIEW: 'secondary', CLOSED: 'success', CANCELLED: 'error',
};

export const CHANGE_CONTROL_STATUS_COLORS = {
  DRAFT: 'default', SUBMITTED: 'info', IMPACT_ASSESSMENT: 'secondary',
  RISK_ASSESSMENT: 'warning', PENDING_APPROVAL: 'warning', APPROVED: 'success',
  IMPLEMENTATION: 'primary', VERIFICATION: 'info', EFFECTIVENESS_REVIEW: 'secondary',
  CLOSED: 'success', CANCELLED: 'error',
};

export default STATUS_COLORS;
