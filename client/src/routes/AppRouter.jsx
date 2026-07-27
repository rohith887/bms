import React, { Suspense } from 'react';
import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom';
import PageLoadingSkeleton from '../components/common/PageLoadingSkeleton';
import ProtectedRoute from './ProtectedRoute';
import PortalLayoutRoute from '../components/layout/PortalLayoutRoute';
import MobileLayoutRoute from '../mobile/layouts/MobileLayoutRoute';

// Lazy-loaded pages
const LoginPage = React.lazy(() => import('../pages/auth/LoginPage'));
const ChangePasswordPage = React.lazy(() => import('../pages/auth/ChangePasswordPage'));

// Admin pages — lazy loaded
const AdminDashboard = React.lazy(() => import('../pages/admin/Dashboard'));
const BinMaster = React.lazy(() => import('../pages/admin/BinMaster'));
const BinRegister = React.lazy(() => import('../pages/admin/BinRegister'));
const ViewBin = React.lazy(() => import('../pages/admin/ViewBin'));
const BayMaster = React.lazy(() => import('../pages/admin/BayMaster'));
const TankMaster = React.lazy(() => import('../pages/admin/TankMaster'));
const MaterialMaster = React.lazy(() => import('../pages/admin/MaterialMaster'));
const Reports = React.lazy(() => import('../pages/admin/Reports'));
const BinSummary = React.lazy(() => import('../pages/admin/BinSummary'));
const Alerts = React.lazy(() => import('../pages/admin/Alerts'));
const AuditTrail = React.lazy(() => import('../pages/admin/AuditTrail'));
const SystemLogs = React.lazy(() => import('../pages/admin/SystemLogs'));
const BinHistory = React.lazy(() => import('../pages/admin/BinHistory'));
const WorkflowMonitor = React.lazy(() => import('../pages/admin/WorkflowMonitor'));
const UserManagement = React.lazy(() => import('../pages/admin/UserManagement'));
const SecurityDashboard = React.lazy(() => import('../pages/admin/SecurityDashboard'));
const Sessions = React.lazy(() => import('../pages/admin/Sessions'));
const ApprovalRequests = React.lazy(() => import('../pages/admin/ApprovalRequests'));
const QualificationDashboard = React.lazy(() => import('../pages/admin/QualificationDashboard'));
const QualificationTemplates = React.lazy(() => import('../pages/admin/QualificationTemplates'));
const QualificationDetail = React.lazy(() => import('../pages/admin/QualificationDetail'));
const QualificationList = React.lazy(() => import('../pages/admin/QualificationList'));
const QualificationCreate = React.lazy(() => import('../pages/admin/QualificationCreate'));
const QualificationTemplateDetail = React.lazy(() => import('../pages/admin/QualificationTemplateDetail'));

const CalibrationDashboard = React.lazy(() => import('../pages/admin/CalibrationDashboard'));
const CalibrationSchedule = React.lazy(() => import('../pages/admin/CalibrationSchedule'));
const CalibrationExecution = React.lazy(() => import('../pages/admin/CalibrationExecution'));
const CalibrationDetail = React.lazy(() => import('../pages/admin/CalibrationDetail'));

// PM pages
const PMDashboard = React.lazy(() => import('../pages/admin/PMDashboard'));
const PMSchedule = React.lazy(() => import('../pages/admin/PMSchedule'));
const PMExecution = React.lazy(() => import('../pages/admin/PMExecution'));
const PMDetail = React.lazy(() => import('../pages/admin/PMDetail'));

// Change Control pages
const ChangeControlDashboard = React.lazy(() => import('../pages/admin/ChangeControlDashboard'));
const ChangeControlList = React.lazy(() => import('../pages/admin/ChangeControlList'));
const ChangeControlCreate = React.lazy(() => import('../pages/admin/ChangeControlCreate'));
const ChangeControlDetail = React.lazy(() => import('../pages/admin/ChangeControlDetail'));
const ChangeControlApproval = React.lazy(() => import('../pages/admin/ChangeControlApproval'));

// Deviation pages
const DeviationDashboard = React.lazy(() => import('../pages/admin/DeviationDashboard'));
const DeviationList = React.lazy(() => import('../pages/admin/DeviationList'));
const DeviationCreate = React.lazy(() => import('../pages/admin/DeviationCreate'));
const DeviationDetail = React.lazy(() => import('../pages/admin/DeviationDetail'));
const DeviationWorkspace = React.lazy(() => import('../pages/admin/DeviationWorkspace'));
const DeviationApproval = React.lazy(() => import('../pages/admin/DeviationApproval'));

// CAPA pages
const CapaDashboard = React.lazy(() => import('../pages/admin/CapaDashboard'));
const CapaList = React.lazy(() => import('../pages/admin/CapaList'));
const CapaCreate = React.lazy(() => import('../pages/admin/CapaCreate'));
const CapaDetail = React.lazy(() => import('../pages/admin/CapaDetail'));
const CapaWorkspace = React.lazy(() => import('../pages/admin/CapaWorkspace'));
const CapaApproval = React.lazy(() => import('../pages/admin/CapaApproval'));

// Risk Management pages
const RiskDashboard = React.lazy(() => import('../pages/admin/RiskDashboard'));
const RiskList = React.lazy(() => import('../pages/admin/RiskList'));
const RiskCreate = React.lazy(() => import('../pages/admin/RiskCreate'));
const RiskDetail = React.lazy(() => import('../pages/admin/RiskDetail'));
const RiskWorkspace = React.lazy(() => import('../pages/admin/RiskWorkspace'));
const RiskApproval = React.lazy(() => import('../pages/admin/RiskApproval'));

// DMS pages
const DMSDashboard = React.lazy(() => import('../pages/admin/DMSDashboard'));
const DMSRepository = React.lazy(() => import('../pages/admin/DMSRepository'));
const DMSCategories = React.lazy(() => import('../pages/admin/DMSCategories'));
const DMSDocumentCreate = React.lazy(() => import('../pages/admin/DMSDocumentCreate'));
const DMSDocumentDetail = React.lazy(() => import('../pages/admin/DMSDocumentDetail'));
const DMSReviewQueue = React.lazy(() => import('../pages/admin/DMSReviewQueue'));

// Loader pages
const LoaderDashboard = React.lazy(() => import('../pages/loader/Dashboard'));
const LoaderScanLoad = React.lazy(() => import('../pages/loader/ScanLoad'));

// Unloader pages
const UnloaderDashboard = React.lazy(() => import('../pages/unloader/Dashboard'));
const UnloaderScanUnload = React.lazy(() => import('../pages/unloader/ScanUnload'));

// Cleaner pages
const CleanerDashboard = React.lazy(() => import('../pages/cleaner/Dashboard'));
const CleanerScanClean = React.lazy(() => import('../pages/cleaner/ScanClean'));

// QA pages
const QADashboard = React.lazy(() => import('../pages/qa/Dashboard'));
const QAQueue = React.lazy(() => import('../pages/qa/Queue'));
const QAWorkspace = React.lazy(() => import('../pages/qa/Workspace'));
const QAInspection = React.lazy(() => import('../pages/qa/Inspection'));
const QAScanInspect = React.lazy(() => import('../pages/qa/ScanInspect'));

// Manager pages — lazy loaded (only dashboard + delegation remain page-specific)
const ManagerDashboard = React.lazy(() => import('../pages/manager/Dashboard'));
const ManagerDelegation = React.lazy(() => import('../pages/manager/DelegationManagement'));

// Shared pages — lazy loaded (used by both Admin and Manager)
const LiveOperationsPage = React.lazy(() => import('../features/live-operations/LiveOperationsPage'));

// Mobile pages — lazy loaded (Manager companion)
const MobileScanPage = React.lazy(() => import('../mobile/pages/MobileScanPage'));
const MobileActionPage = React.lazy(() => import('../mobile/pages/MobileActionPage'));
const MobileWorkflowPage = React.lazy(() => import('../mobile/pages/MobileWorkflowPage'));
const MobileDelegationPage = React.lazy(() => import('../mobile/pages/MobileDelegationPage'));
const MobileRecentActivityPage = React.lazy(() => import('../mobile/pages/MobileRecentActivityPage'));

// Placeholder for routes not yet implemented
const PlaceholderPage = ({ title }) => (
  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
    <h2>{title}</h2>
  </div>
);

const SuspenseWrapper = ({ children }) => (
  <Suspense fallback={<PageLoadingSkeleton />}>{children}</Suspense>
);

const portalGroup = (roles, children) => ({
  element: <ProtectedRoute allowedRoles={roles}><PortalLayoutRoute /></ProtectedRoute>,
  children,
});

const router = createBrowserRouter([
  // Public routes
  { path: '/login', element: <SuspenseWrapper><LoginPage /></SuspenseWrapper> },
  { path: '/change-password', element: <SuspenseWrapper><ProtectedRoute><ChangePasswordPage /></ProtectedRoute></SuspenseWrapper> },

  // Root redirect
  { path: '/', element: <Navigate to="/login" replace /> },

  // ── Admin portal ────────────────────────────────────────────────────────
  portalGroup(['Administrator'], [
    { path: '/admin/dashboard', element: <SuspenseWrapper><AdminDashboard /></SuspenseWrapper> },
    { path: '/admin/bins', element: <SuspenseWrapper><BinMaster /></SuspenseWrapper> },
    { path: '/admin/bins/create', element: <SuspenseWrapper><BinRegister /></SuspenseWrapper> },
    { path: '/admin/bins/:id', element: <SuspenseWrapper><ViewBin /></SuspenseWrapper> },
    { path: '/admin/bin-register', element: <SuspenseWrapper><BinRegister /></SuspenseWrapper> },
    { path: '/admin/bays', element: <SuspenseWrapper><BayMaster /></SuspenseWrapper> },
    { path: '/admin/tanks', element: <SuspenseWrapper><TankMaster /></SuspenseWrapper> },
    { path: '/admin/materials', element: <SuspenseWrapper><MaterialMaster /></SuspenseWrapper> },
    { path: '/admin/reports', element: <SuspenseWrapper><Reports /></SuspenseWrapper> },
    { path: '/admin/bin-summary', element: <SuspenseWrapper><BinSummary /></SuspenseWrapper> },
    { path: '/admin/system-logs', element: <SuspenseWrapper><SystemLogs /></SuspenseWrapper> },
    { path: '/admin/alerts', element: <SuspenseWrapper><Alerts /></SuspenseWrapper> },
    { path: '/admin/audit/log', element: <SuspenseWrapper><AuditTrail /></SuspenseWrapper> },
    { path: '/admin/audit/bin-history', element: <SuspenseWrapper><BinHistory /></SuspenseWrapper> },
    { path: '/admin/workflow-monitor', element: <SuspenseWrapper><WorkflowMonitor /></SuspenseWrapper> },
    { path: '/admin/users', element: <SuspenseWrapper><UserManagement /></SuspenseWrapper> },
    { path: '/admin/security', element: <SuspenseWrapper><SecurityDashboard /></SuspenseWrapper> },
    { path: '/admin/sessions', element: <SuspenseWrapper><Sessions /></SuspenseWrapper> },
    { path: '/admin/approval-requests', element: <SuspenseWrapper><ApprovalRequests /></SuspenseWrapper> },
    { path: '/admin/qualification/dashboard', element: <SuspenseWrapper><QualificationDashboard /></SuspenseWrapper> },
    { path: '/admin/qualification/templates', element: <SuspenseWrapper><QualificationTemplates /></SuspenseWrapper> },
    { path: '/admin/qualification/templates/:templateId', element: <SuspenseWrapper><QualificationTemplateDetail /></SuspenseWrapper> },
    { path: '/admin/qualification/list', element: <SuspenseWrapper><QualificationList /></SuspenseWrapper> },
    { path: '/admin/qualification/create', element: <SuspenseWrapper><QualificationCreate /></SuspenseWrapper> },
    { path: '/admin/qualification/:qualificationId', element: <SuspenseWrapper><QualificationDetail /></SuspenseWrapper> },
    { path: '/admin/calibration/dashboard', element: <SuspenseWrapper><CalibrationDashboard /></SuspenseWrapper> },
    { path: '/admin/calibration/schedule', element: <SuspenseWrapper><CalibrationSchedule /></SuspenseWrapper> },
    { path: '/admin/calibration/execution/:calibrationId', element: <SuspenseWrapper><CalibrationExecution /></SuspenseWrapper> },
    { path: '/admin/calibration/:calibrationId', element: <SuspenseWrapper><CalibrationDetail /></SuspenseWrapper> },
    { path: '/admin/pm/dashboard', element: <SuspenseWrapper><PMDashboard /></SuspenseWrapper> },
    { path: '/admin/pm/schedule', element: <SuspenseWrapper><PMSchedule /></SuspenseWrapper> },
    { path: '/admin/pm/execution/:pmId', element: <SuspenseWrapper><PMExecution /></SuspenseWrapper> },
    { path: '/admin/pm/:pmId', element: <SuspenseWrapper><PMDetail /></SuspenseWrapper> },
    { path: '/admin/change-control/dashboard', element: <SuspenseWrapper><ChangeControlDashboard /></SuspenseWrapper> },
    { path: '/admin/change-control/list', element: <SuspenseWrapper><ChangeControlList /></SuspenseWrapper> },
    { path: '/admin/change-control/create', element: <SuspenseWrapper><ChangeControlCreate /></SuspenseWrapper> },
    { path: '/admin/change-control/:changeId', element: <SuspenseWrapper><ChangeControlDetail /></SuspenseWrapper> },
    { path: '/admin/change-control/approval/:changeId', element: <SuspenseWrapper><ChangeControlApproval /></SuspenseWrapper> },
    { path: '/admin/deviation/dashboard', element: <SuspenseWrapper><DeviationDashboard /></SuspenseWrapper> },
    { path: '/admin/deviation/list', element: <SuspenseWrapper><DeviationList /></SuspenseWrapper> },
    { path: '/admin/deviation/create', element: <SuspenseWrapper><DeviationCreate /></SuspenseWrapper> },
    { path: '/admin/deviation/:deviationId', element: <SuspenseWrapper><DeviationDetail /></SuspenseWrapper> },
    { path: '/admin/deviation/workspace/:deviationId', element: <SuspenseWrapper><DeviationWorkspace /></SuspenseWrapper> },
    { path: '/admin/deviation/approval/:deviationId', element: <SuspenseWrapper><DeviationApproval /></SuspenseWrapper> },
    { path: '/admin/capa/dashboard', element: <SuspenseWrapper><CapaDashboard /></SuspenseWrapper> },
    { path: '/admin/capa/list', element: <SuspenseWrapper><CapaList /></SuspenseWrapper> },
    { path: '/admin/capa/create', element: <SuspenseWrapper><CapaCreate /></SuspenseWrapper> },
    { path: '/admin/capa/:capaId', element: <SuspenseWrapper><CapaDetail /></SuspenseWrapper> },
    { path: '/admin/capa/workspace/:capaId', element: <SuspenseWrapper><CapaWorkspace /></SuspenseWrapper> },
    { path: '/admin/capa/approval/:capaId', element: <SuspenseWrapper><CapaApproval /></SuspenseWrapper> },
    { path: '/admin/risk/dashboard', element: <SuspenseWrapper><RiskDashboard /></SuspenseWrapper> },
    { path: '/admin/risk/list', element: <SuspenseWrapper><RiskList /></SuspenseWrapper> },
    { path: '/admin/risk/create', element: <SuspenseWrapper><RiskCreate /></SuspenseWrapper> },
    { path: '/admin/risk/:riskId', element: <SuspenseWrapper><RiskDetail /></SuspenseWrapper> },
    { path: '/admin/risk/workspace/:riskId', element: <SuspenseWrapper><RiskWorkspace /></SuspenseWrapper> },
    { path: '/admin/risk/approval/:riskId', element: <SuspenseWrapper><RiskApproval /></SuspenseWrapper> },
    { path: '/admin/documents/dashboard', element: <SuspenseWrapper><DMSDashboard /></SuspenseWrapper> },
    { path: '/admin/documents/repository', element: <SuspenseWrapper><DMSRepository /></SuspenseWrapper> },
    { path: '/admin/documents/repository/create', element: <SuspenseWrapper><DMSDocumentCreate /></SuspenseWrapper> },
    { path: '/admin/documents/categories', element: <SuspenseWrapper><DMSCategories /></SuspenseWrapper> },
    { path: '/admin/documents/review-queue', element: <SuspenseWrapper><DMSReviewQueue /></SuspenseWrapper> },
    { path: '/admin/documents/:documentId', element: <SuspenseWrapper><DMSDocumentDetail /></SuspenseWrapper> },
  ]),

  // ── Loader portal ───────────────────────────────────────────────────────
  portalGroup(['Loader'], [
    { path: '/loader/dashboard', element: <SuspenseWrapper><LoaderDashboard /></SuspenseWrapper> },
    { path: '/loader/scan-load', element: <SuspenseWrapper><LoaderScanLoad /></SuspenseWrapper> },
  ]),

  // ── Unloader portal ─────────────────────────────────────────────────────
  portalGroup(['Unloader'], [
    { path: '/unloader/dashboard', element: <SuspenseWrapper><UnloaderDashboard /></SuspenseWrapper> },
    { path: '/unloader/scan-unload', element: <SuspenseWrapper><UnloaderScanUnload /></SuspenseWrapper> },
  ]),

  // ── Cleaner portal ──────────────────────────────────────────────────────
  portalGroup(['Cleaner'], [
    { path: '/cleaner/dashboard', element: <SuspenseWrapper><CleanerDashboard /></SuspenseWrapper> },
    { path: '/cleaner/scan-clean', element: <SuspenseWrapper><CleanerScanClean /></SuspenseWrapper> },
  ]),

  // ── QA portal ───────────────────────────────────────────────────────────
  portalGroup(['QA_Inspector'], [
    { path: '/qa/dashboard', element: <SuspenseWrapper><QADashboard /></SuspenseWrapper> },
    { path: '/qa/queue', element: <SuspenseWrapper><QAQueue /></SuspenseWrapper> },
    { path: '/qa/scan-inspect', element: <SuspenseWrapper><QAScanInspect /></SuspenseWrapper> },
    { path: '/qa/workspace/:binId', element: <SuspenseWrapper><QAWorkspace /></SuspenseWrapper> },
    { path: '/qa/inspection/:binId', element: <SuspenseWrapper><QAInspection /></SuspenseWrapper> },
  ]),

  // ── Manager portal ──────────────────────────────────────────────────────
  portalGroup(['Manager'], [
    { path: '/manager/dashboard', element: <SuspenseWrapper><ManagerDashboard /></SuspenseWrapper> },
    { path: '/manager/live-operations', element: <SuspenseWrapper><LiveOperationsPage readOnly /></SuspenseWrapper> },
    { path: '/manager/bin-summary', element: <SuspenseWrapper><BinSummary readOnly /></SuspenseWrapper> },
    { path: '/manager/delegation', element: <SuspenseWrapper><ManagerDelegation /></SuspenseWrapper> },
  ]),

  // ── Manager Mobile Companion ────────────────────────────────────────────
  {
    path: '/mobile',
    element: <ProtectedRoute allowedRoles={['Manager']}><MobileLayoutRoute /></ProtectedRoute>,
    children: [
      { index: true, element: <Navigate to="/mobile/scan" replace /> },
      { path: 'scan', element: <SuspenseWrapper><MobileScanPage /></SuspenseWrapper> },
      { path: 'bin/:id', element: <SuspenseWrapper><MobileActionPage /></SuspenseWrapper> },
      { path: 'workflow', element: <SuspenseWrapper><MobileWorkflowPage /></SuspenseWrapper> },
      { path: 'delegation', element: <SuspenseWrapper><MobileDelegationPage /></SuspenseWrapper> },
      { path: 'recent', element: <SuspenseWrapper><MobileRecentActivityPage /></SuspenseWrapper> },
    ],
  },

  // 404 catch-all
  { path: '*', element: <PlaceholderPage title="Page Not Found" /> },
]);

export default function AppRouter() {
  return <RouterProvider router={router} />;
}
