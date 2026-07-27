const permissionMap = {
  Administrator: [
    '*',
    'approval:create',
    'approval:list',
    'approval:read',
    'approval:approve',
    'approval:reject',
    'approval:cancel',
    'sessions:*',
    'audit:integrity',
    'qualification:*',
    'qualification:create',
    'qualification:read',
    'qualification:update',
    'qualification:delete',
    'qualification:approve',
    'calibration:*',
    'calibration:create',
    'calibration:read',
    'calibration:update',
    'calibration:delete',
    'calibration:approve',
    'pm:*',
    'pm:create',
    'pm:read',
    'pm:update',
    'pm:delete',
    'pm:approve',
    'change_control:*',
    'change_control:create',
    'change_control:read',
    'change_control:update',
    'change_control:delete',
    'change_control:approve',
    'deviation:*',
    'deviation:create',
    'deviation:read',
    'deviation:update',
    'deviation:delete',
    'deviation:approve',
    'capa:*',
    'capa:create',
    'capa:read',
    'capa:update',
    'capa:delete',
    'capa:approve',
    'risk:*',
    'risk:create',
    'risk:read',
    'risk:update',
    'risk:delete',
    'risk:approve',
    'document:version:create',
    'document:version:read',
    'document:version:restore',
    'document:version:supersede',
    'document:version:compare',
    'document:review:assign',
    'document:review:list',
    'document:review:submit',
    'document:review:history',
    'document:review:remove',
  ],

  Loader: [
    'loading:complete',
    'bins:view',
    'dashboard:view',
    'session:read',
  ],

  Unloader: [
    'unloading:complete',
    'bins:view',
    'dashboard:view',
    'session:read',
  ],

  Cleaner: [
    'cleaning:start',
    'cleaning:complete',
    'bins:view',
    'dashboard:view',
    'session:read',
  ],

  QA_Inspector: [
    'qa:view',
    'qa:start',
    'qa:complete',
    'bins:view',
    'dashboard:view',
    'session:read',
  ],

  Manager: [
    'dashboard:view',
    'dashboard:viewAdmin',
    'dashboard:viewLiveOps',
    'bins:view',
    'bins:viewDetail',
    'reports:view',
    'session:read',
    'audit:view',
    'alerts:view',
    'security:dashboard',
    'override:start',
    'override:end',
    'override:active',
    'loading:complete',
    'unloading:complete',
    'cleaning:start',
    'cleaning:complete',
    'qa:start',
    'qa:complete',
    'delegation:create',
    'delegation:update',
    'delegation:cancel',
    'delegation:view',
  ],
};

function hasPermission(role, permission) {
  const perms = permissionMap[role];
  if (!perms) return false;
  if (perms.includes('*')) return true;
  return perms.includes(permission);
}

function hasAnyPermission(role, permissions) {
  return permissions.some((p) => hasPermission(role, p));
}

module.exports = {
  permissionMap,
  hasPermission,
  hasAnyPermission,
};
