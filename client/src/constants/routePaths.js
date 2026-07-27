const routePaths = {
  LOGIN: '/login',
  CHANGE_PASSWORD: '/change-password',
  ADMIN_DASHBOARD: '/admin/dashboard',
  ADMIN_USERS: '/admin/users',
  ADMIN_BINS: '/admin/bins',
  ADMIN_BAYS: '/admin/bays',
  ADMIN_TANKS: '/admin/tanks',
  ADMIN_MATERIALS: '/admin/materials',
  ADMIN_REPORTS: '/admin/reports',
  ADMIN_BIN_SUMMARY: '/admin/bin-summary',
  ADMIN_AUDIT_LOG: '/admin/audit/log',
  ADMIN_BIN_HISTORY: '/admin/audit/bin-history',
  ADMIN_SYSTEM_LOGS: '/admin/system-logs',
  ADMIN_SECURITY_DASHBOARD: '/admin/security',
  ADMIN_SESSIONS: '/admin/sessions',
  ADMIN_APPROVAL_REQUESTS: '/admin/approval-requests',
  ADMIN_ALERTS: '/admin/alerts',
  ADMIN_BIN_REGISTER: '/admin/bin-register',
  ADMIN_QUALIFICATION_DASHBOARD: '/admin/qualification/dashboard',
  ADMIN_QUALIFICATION_TEMPLATES: '/admin/qualification/templates',
  ADMIN_QUALIFICATION_TEMPLATE_DETAIL: '/admin/qualification/templates/:templateId',
  ADMIN_QUALIFICATION_DETAIL: '/admin/qualification',
  ADMIN_QUALIFICATION_LIST: '/admin/qualification/list',
  ADMIN_QUALIFICATION_CREATE: '/admin/qualification/create',
  ADMIN_CALIBRATION_DASHBOARD: '/admin/calibration/dashboard',
  ADMIN_CALIBRATION_SCHEDULE: '/admin/calibration/schedule',
  ADMIN_CALIBRATION_EXECUTION: '/admin/calibration/execution/:calibrationId',
  ADMIN_CALIBRATION_DETAIL: '/admin/calibration',
  ADMIN_PM_DASHBOARD: '/admin/pm/dashboard',
  ADMIN_PM_SCHEDULE: '/admin/pm/schedule',
  ADMIN_PM_EXECUTION: '/admin/pm/execution/:pmId',
  ADMIN_PM_DETAIL: '/admin/pm',
  ADMIN_CHANGE_CONTROL_DASHBOARD: '/admin/change-control/dashboard',
  ADMIN_CHANGE_CONTROL_LIST: '/admin/change-control/list',
  ADMIN_CHANGE_CONTROL_CREATE: '/admin/change-control/create',
  ADMIN_CHANGE_CONTROL_DETAIL: '/admin/change-control',
  ADMIN_CHANGE_CONTROL_APPROVAL: '/admin/change-control/approval',
  ADMIN_DEVIATION_DASHBOARD: '/admin/deviation/dashboard',
  ADMIN_DEVIATION_LIST: '/admin/deviation/list',
  ADMIN_DEVIATION_CREATE: '/admin/deviation/create',
  ADMIN_DEVIATION_DETAIL: '/admin/deviation',
  ADMIN_DEVIATION_WORKSPACE: '/admin/deviation/workspace',
  ADMIN_DEVIATION_APPROVAL: '/admin/deviation/approval',
  ADMIN_CAPA_DASHBOARD: '/admin/capa/dashboard',
  ADMIN_CAPA_LIST: '/admin/capa/list',
  ADMIN_CAPA_CREATE: '/admin/capa/create',
  ADMIN_CAPA_DETAIL: '/admin/capa',
  ADMIN_CAPA_WORKSPACE: '/admin/capa/workspace',
  ADMIN_CAPA_APPROVAL: '/admin/capa/approval',
  ADMIN_RISK_DASHBOARD: '/admin/risk/dashboard',
  ADMIN_RISK_LIST: '/admin/risk/list',
  ADMIN_RISK_CREATE: '/admin/risk/create',
  ADMIN_RISK_DETAIL: '/admin/risk',
  ADMIN_RISK_WORKSPACE: '/admin/risk/workspace',
  ADMIN_RISK_APPROVAL: '/admin/risk/approval',
  ADMIN_DMS_DASHBOARD: '/admin/documents/dashboard',
  ADMIN_DMS_REPOSITORY: '/admin/documents/repository',
  ADMIN_DMS_CATEGORIES: '/admin/documents/categories',
  ADMIN_DMS_REVIEW_QUEUE: '/admin/documents/review-queue',
  ADMIN_DMS_TRAINING: '/admin/documents/training',
  ADMIN_DMS_ARCHIVE: '/admin/documents/archive',
  ADMIN_DMS_REPORTS: '/admin/documents/reports',
  LOADER_DASHBOARD: '/loader/dashboard',
  LOADER_SCAN_LOAD: '/loader/scan-load',
  UNLOADER_DASHBOARD: '/unloader/dashboard',
  UNLOADER_SCAN_UNLOAD: '/unloader/scan-unload',
  CLEANER_DASHBOARD: '/cleaner/dashboard',
  CLEANER_SCAN_CLEAN: '/cleaner/scan-clean',
  QA_DASHBOARD: '/qa/dashboard',
  QA_QUEUE: '/qa/queue',
  QA_SCAN_INSPECT: '/qa/scan-inspect',
  MANAGER_DASHBOARD: '/manager/dashboard',
  MANAGER_LIVE_OPS: '/manager/live-operations',
  MANAGER_BIN_SUMMARY: '/manager/bin-summary',
  MANAGER_OVERRIDE_SCAN: '/manager/override/scan',
  MANAGER_OVERRIDE_BIN: '/manager/override/bin',
  MANAGER_DELEGATION: '/manager/delegation',
  MOBILE_SCAN: '/mobile/scan',
  MOBILE_BIN_DETAIL: '/mobile/bin/:id',
  MOBILE_WORKFLOW: '/mobile/workflow',
  MOBILE_DELEGATION: '/mobile/delegation',
  MOBILE_RECENT: '/mobile/recent',
};

import DashboardIcon from '@mui/icons-material/Dashboard';
import InventoryIcon from '@mui/icons-material/Inventory';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import TableChartIcon from '@mui/icons-material/TableChart';
import VerifiedIcon from '@mui/icons-material/Verified';
import AssignmentIcon from '@mui/icons-material/Assignment';
import BuildIcon from '@mui/icons-material/Build';
import ListIcon from '@mui/icons-material/List';
import HowToRegIcon from '@mui/icons-material/HowToReg';
import DnsIcon from '@mui/icons-material/Dns';
import ScienceIcon from '@mui/icons-material/Science';
import StorageIcon from '@mui/icons-material/Storage';
import PeopleIcon from '@mui/icons-material/People';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import NotificationsIcon from '@mui/icons-material/Notifications';
import DevicesIcon from '@mui/icons-material/Devices';
import AssessmentIcon from '@mui/icons-material/Assessment';
import QrCodeScannerIcon from '@mui/icons-material/QrCodeScanner';

const adminSidebar = [
  {
    id: 'dashboard',
    title: null,
    Icon: DashboardIcon,
    items: [
      { label: 'Dashboard', path: routePaths.ADMIN_DASHBOARD, Icon: DashboardIcon },
    ],
  },
  {
    id: 'binManagement',
    title: 'Bin Management',
    Icon: InventoryIcon,
    items: [
      { label: 'Bins', path: routePaths.ADMIN_BINS, Icon: InventoryIcon },
      { label: 'Bin Summary', path: routePaths.ADMIN_BIN_SUMMARY, Icon: TableChartIcon },
    ],
  },
  {
    id: 'masters',
    title: 'Masters',
    Icon: PeopleIcon,
    items: [
      { label: 'Users', path: routePaths.ADMIN_USERS, Icon: PeopleIcon },
      { label: 'Bays', path: routePaths.ADMIN_BAYS, Icon: LocationOnIcon },
      { label: 'Tanks', path: routePaths.ADMIN_TANKS, Icon: StorageIcon },
      { label: 'Materials', path: routePaths.ADMIN_MATERIALS, Icon: ScienceIcon },
    ],
  },

  // ── Temporarily disabled until module development ────────────────────────
  // TODO: Enable after Qualification module implementation
  // {
  //   id: 'qualification',
  //   title: 'Qualification',
  //   Icon: VerifiedIcon,
  //   items: [
  //     { label: 'Qualification Dashboard', path: routePaths.ADMIN_QUALIFICATION_DASHBOARD, Icon: VerifiedIcon },
  //     { label: 'All Qualifications', path: routePaths.ADMIN_QUALIFICATION_LIST, Icon: ListIcon },
  //     { label: 'New Qualification', path: routePaths.ADMIN_QUALIFICATION_CREATE, Icon: AddCircleOutlineIcon },
  //     { label: 'Templates', path: routePaths.ADMIN_QUALIFICATION_TEMPLATES, Icon: AssignmentIcon },
  //   ],
  // },

  // TODO: Enable after Calibration module implementation
  // {
  //   id: 'calibration',
  //   title: 'Calibration',
  //   Icon: VerifiedIcon,
  //   items: [
  //     { label: 'Calibration Dashboard', path: routePaths.ADMIN_CALIBRATION_DASHBOARD, Icon: VerifiedIcon },
  //     { label: 'Calibration Schedule', path: routePaths.ADMIN_CALIBRATION_SCHEDULE, Icon: AssignmentIcon },
  //   ],
  // },

  // TODO: Enable after Preventive Maintenance module implementation
  // {
  //   id: 'pm',
  //   title: 'Preventive Maintenance',
  //   Icon: BuildIcon,
  //   items: [
  //     { label: 'PM Dashboard', path: routePaths.ADMIN_PM_DASHBOARD, Icon: BuildIcon },
  //     { label: 'PM Schedule', path: routePaths.ADMIN_PM_SCHEDULE, Icon: AssignmentIcon },
  //   ],
  // },

  // TODO: Enable after Change Control module implementation
  // {
  //   id: 'changeControl',
  //   title: 'Change Control',
  //   Icon: AssignmentIcon,
  //   items: [
  //     { label: 'CC Dashboard', path: routePaths.ADMIN_CHANGE_CONTROL_DASHBOARD, Icon: AssignmentIcon },
  //     { label: 'All Changes', path: routePaths.ADMIN_CHANGE_CONTROL_LIST, Icon: TableChartIcon },
  //   ],
  // },

  // TODO: Enable after Deviation module implementation
  // {
  //   id: 'deviation',
  //   title: 'Deviation',
  //   Icon: AssignmentIcon,
  //   items: [
  //     { label: 'Deviation Dashboard', path: routePaths.ADMIN_DEVIATION_DASHBOARD, Icon: AssignmentIcon },
  //     { label: 'All Deviations', path: routePaths.ADMIN_DEVIATION_LIST, Icon: TableChartIcon },
  //   ],
  // },

  // TODO: Enable after CAPA module implementation
  // {
  //   id: 'capa',
  //   title: 'CAPA',
  //   Icon: AssignmentIcon,
  //   items: [
  //     { label: 'CAPA Dashboard', path: routePaths.ADMIN_CAPA_DASHBOARD, Icon: AssignmentIcon },
  //     { label: 'All CAPAs', path: routePaths.ADMIN_CAPA_LIST, Icon: TableChartIcon },
  //   ],
  // },

  // TODO: Enable after Risk Management module implementation
  // {
  //   id: 'risk',
  //   title: 'Risk Management',
  //   Icon: AssignmentIcon,
  //   items: [
  //     { label: 'Risk Dashboard', path: routePaths.ADMIN_RISK_DASHBOARD, Icon: AssignmentIcon },
  //     { label: 'Risk Register', path: routePaths.ADMIN_RISK_LIST, Icon: TableChartIcon },
  //   ],
  // },

  // TODO: Enable after Approval module implementation
  // {
  //   id: 'approval',
  //   title: 'Approval',
  //   Icon: HowToRegIcon,
  //   items: [
  //     { label: 'Approval Requests', path: routePaths.ADMIN_APPROVAL_REQUESTS, Icon: HowToRegIcon },
  //   ],
  // },

  // TODO: Enable after Document Management module implementation
  // {
  //   id: 'documents',
  //   title: 'Documents',
  //   Icon: AssignmentIcon,
  //   items: [
  //     { label: 'DMS Dashboard', path: routePaths.ADMIN_DMS_DASHBOARD, Icon: AssignmentIcon },
  //     { label: 'Repository', path: routePaths.ADMIN_DMS_REPOSITORY, Icon: DnsIcon },
  //     { label: 'Categories', path: routePaths.ADMIN_DMS_CATEGORIES, Icon: AssignmentIcon },
  //     { label: 'Review Queue', path: routePaths.ADMIN_DMS_REVIEW_QUEUE, Icon: HowToRegIcon },
  //   ],
  // },
  // ── End disabled modules ─────────────────────────────────────────────────

  {
    id: 'monitoring',
    title: 'Monitoring',
    Icon: NotificationsIcon,
    items: [
      { label: 'System Logs', path: routePaths.ADMIN_SYSTEM_LOGS, Icon: DnsIcon },
      { label: 'Alerts', path: routePaths.ADMIN_ALERTS, Icon: NotificationsIcon },
      { label: 'Security', path: routePaths.ADMIN_SECURITY_DASHBOARD, Icon: DevicesIcon },
      { label: 'Sessions', path: routePaths.ADMIN_SESSIONS, Icon: DevicesIcon },
      { label: 'Reports', path: routePaths.ADMIN_REPORTS, Icon: AssessmentIcon },
      // { label: 'Audit Log', path: routePaths.ADMIN_AUDIT_LOG, Icon: TableChartIcon },
      // { label: 'Bin History', path: routePaths.ADMIN_BIN_HISTORY, Icon: TableChartIcon },
    ],
  },
];

const operatorConfigs = {
  Loader: [
    {
      id: 'operations',
      title: null,
      Icon: DashboardIcon,
      items: [
        { label: 'Dashboard', path: routePaths.LOADER_DASHBOARD, Icon: DashboardIcon },
        { label: 'Scan & Load', path: routePaths.LOADER_SCAN_LOAD, Icon: QrCodeScannerIcon },
      ],
    },
  ],
  Unloader: [
    {
      id: 'operations',
      title: null,
      Icon: DashboardIcon,
      items: [
        { label: 'Dashboard', path: routePaths.UNLOADER_DASHBOARD, Icon: DashboardIcon },
        { label: 'Scan & Unload', path: routePaths.UNLOADER_SCAN_UNLOAD, Icon: QrCodeScannerIcon },
      ],
    },
  ],
  Cleaner: [
    {
      id: 'operations',
      title: null,
      Icon: DashboardIcon,
      items: [
        { label: 'Dashboard', path: routePaths.CLEANER_DASHBOARD, Icon: DashboardIcon },
        { label: 'Scan & Clean', path: routePaths.CLEANER_SCAN_CLEAN, Icon: QrCodeScannerIcon },
      ],
    },
  ],
  QA_Inspector: [
    {
      id: 'operations',
      title: null,
      Icon: DashboardIcon,
      items: [
        { label: 'Dashboard', path: routePaths.QA_DASHBOARD, Icon: DashboardIcon },
        { label: 'Inspection Queue', path: routePaths.QA_QUEUE, Icon: QrCodeScannerIcon },
        { label: 'Scan & Inspect', path: routePaths.QA_SCAN_INSPECT, Icon: QrCodeScannerIcon },
      ],
    },
  ],
};

const managerSidebar = [
  {
    id: 'dashboard',
    title: null,
    Icon: DashboardIcon,
    items: [
      { label: 'Dashboard', path: routePaths.MANAGER_DASHBOARD, Icon: DashboardIcon },
    ],
  },
  {
    id: 'monitoring',
    title: 'Monitoring',
    Icon: NotificationsIcon,
    items: [
      { label: 'Live Operations', path: routePaths.MANAGER_LIVE_OPS, Icon: DevicesIcon },
      { label: 'Bin Summary', path: routePaths.MANAGER_BIN_SUMMARY, Icon: InventoryIcon },
    ],
  },
  {
    id: 'delegation',
    title: 'Delegation',
    Icon: PeopleIcon,
    items: [
      { label: 'Manage Delegations', path: routePaths.MANAGER_DELEGATION, Icon: PeopleIcon },
    ],
  },
];

export const sidebarConfig = {
  Administrator: { groups: adminSidebar },
  Manager:       { groups: managerSidebar },
  Loader:        { groups: operatorConfigs.Loader },
  Unloader:      { groups: operatorConfigs.Unloader },
  Cleaner:       { groups: operatorConfigs.Cleaner },
  QA_Inspector:  { groups: operatorConfigs.QA_Inspector },
};

export { routePaths };
export default routePaths;