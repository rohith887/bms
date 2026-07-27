const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const ctrl = require('../controllers/document.controller');
const {
  docIdParam, versionIdParam, createValidation, updateValidation,
  lifecycleValidation, approvalValidation, categoryValidation,
  createVersionValidation, restoreVersionValidation,
  compareVersionsValidation, supersedeVersionValidation,
  assignReviewerValidation, reviewDecisionValidation,
  removeReviewerValidation,
} = require('../validators/document.validator');

// Dashboard
router.get('/dashboard/kpis', authenticate, ctrl.getDashboardKpis);

// Categories
router.get('/categories', authenticate, ctrl.listCategories);
router.post('/categories', authenticate, authorize('Administrator'), categoryValidation, ctrl.manageCategory);

// CRUD
router.get('/', authenticate, ctrl.list);
router.post('/', authenticate, authorize('Administrator'), createValidation, ctrl.create);
router.get('/:documentId', authenticate, docIdParam, ctrl.get);
router.put('/:documentId', authenticate, authorize('Administrator'), updateValidation, ctrl.update);
router.delete('/:documentId', authenticate, authorize('Administrator'), docIdParam, ctrl.remove);

// Lifecycle
router.post('/:documentId/submit-for-review', authenticate, authorize('Administrator'), lifecycleValidation, ctrl.submitForReview);
router.post('/:documentId/submit-for-approval', authenticate, authorize('Administrator'), approvalValidation, ctrl.submitForApproval);
router.post('/:documentId/make-effective', authenticate, authorize('Administrator'), lifecycleValidation, ctrl.makeEffective);
router.post('/:documentId/supersede', authenticate, authorize('Administrator'), lifecycleValidation, ctrl.supersede);
router.post('/:documentId/archive', authenticate, authorize('Administrator'), lifecycleValidation, ctrl.archive);

// Timeline
router.get('/:documentId/timeline', authenticate, docIdParam, ctrl.getTimeline);

// --- Version Control ---
router.post('/:documentId/versions', authenticate, authorize('Administrator'), createVersionValidation, ctrl.createVersion);
router.get('/:documentId/versions', authenticate, docIdParam, ctrl.listVersions);
router.get('/:documentId/versions/history', authenticate, docIdParam, ctrl.getVersionHistory);
router.post('/:documentId/versions/compare', authenticate, compareVersionsValidation, ctrl.compareVersions);
router.post('/:documentId/versions/restore', authenticate, authorize('Administrator'), restoreVersionValidation, ctrl.restoreVersion);
router.get('/versions/:versionId', authenticate, versionIdParam, ctrl.getVersion);
router.post('/versions/:versionId/supersede', authenticate, authorize('Administrator'), supersedeVersionValidation, ctrl.supersedeVersion);

// --- Review Workflow ---
router.post('/:documentId/reviewers', authenticate, authorize('Administrator'), assignReviewerValidation, ctrl.assignReviewer);
router.get('/:documentId/reviewers', authenticate, docIdParam, ctrl.listReviewers);
router.get('/reviews/pending', authenticate, ctrl.listPendingReviews);
router.post('/reviews/decision', authenticate, reviewDecisionValidation, ctrl.submitReviewDecision);
router.get('/:documentId/review-history', authenticate, docIdParam, ctrl.getReviewHistory);
router.delete('/:documentId/reviewers', authenticate, authorize('Administrator'), removeReviewerValidation, ctrl.removeReviewer);

module.exports = router;
