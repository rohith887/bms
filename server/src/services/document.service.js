// const spExecute = require('../utils/spExecute');
// const AppError = require('../utils/AppError');

// const documentService = {
//   async createDocument(data, userId) {
//     const result = await spExecute('sp_create_document', [
//       data.title, data.documentType, data.categoryId || null,
//       data.department || null, data.description || null,
//       data.purpose || null, data.scope || null,
//       data.ownerUserId || null, data.confidentiality || 'INTERNAL',
//       data.reviewPeriodDays || null, data.keywords ? JSON.stringify(data.keywords) : null,
//       data.customMetadata ? JSON.stringify(data.customMetadata) : null,
//       data.relatedModule || null, data.relatedModuleId || null, userId,
//     ]);
//     if (!result.success) throw new AppError(400, result.errorCode, result.errorMessage);
//     return { documentId: result.data?.[0]?.[0]?.documentId, documentNumber: result.data?.[0]?.[0]?.documentNumber };
//   },

//   async getDocument(documentId) {
//     const result = await spExecute('sp_get_document', [documentId]);
//     if (!result.success) throw new AppError(500, result.errorCode, result.errorMessage);
//     const doc = result.data?.[0]?.[0];
//     if (!doc) throw new AppError(404, 'NOT_FOUND', 'Document not found');
//     return { document: doc, versions: result.data?.[1] || [], timeline: result.data?.[2] || [], tags: (result.data?.[3] || []).map(t => t.Tag_Name) };
//   },

//   async listDocuments(filters) {
//     const result = await spExecute('sp_list_documents', [
//       filters.status || null, filters.documentType || null, filters.categoryId || null,
//       filters.department || null, filters.ownerId || null, filters.confidentiality || null,
//       filters.search || null, filters.fromDate || null, filters.toDate || null,
//       filters.page || 1, filters.pageSize || 25,
//     ]);
//     if (!result.success) throw new AppError(500, result.errorCode, result.errorMessage);
//     return { rows: result.data?.[0] || [], totalCount: result.data?.[1]?.[0]?.total || 0 };
//   },

//   async updateDocument(documentId, data, userId) {
//     const result = await spExecute('sp_update_document', [
//       documentId, data.title || null, data.description || null,
//       data.purpose || null, data.scope || null, data.categoryId || null,
//       data.department || null, data.confidentiality || null,
//       data.reviewPeriodDays || null, data.keywords ? JSON.stringify(data.keywords) : null,
//       data.customMetadata ? JSON.stringify(data.customMetadata) : null, userId,
//     ]);
//     if (!result.success) throw new AppError(400, result.errorCode, result.errorMessage);
//   },

//   async deleteDocument(documentId, userId) {
//     const result = await spExecute('sp_delete_document', [documentId, userId]);
//     if (!result.success) throw new AppError(400, result.errorCode, result.errorMessage);
//   },

//   async submitForReview(documentId, data, userId) {
//     const result = await spExecute('sp_submit_for_review', [
//       documentId, userId, data.reason || null, data.ipAddress || null, data.userAgent || null,
//     ]);
//     if (!result.success) throw new AppError(400, result.errorCode, result.errorMessage);
//   },

//   async submitForApproval(documentId, data, userId) {
//     const result = await spExecute('sp_submit_doc_for_approval', [
//       documentId, userId, data.electronicSignature ? JSON.stringify(data.electronicSignature) : null,
//       data.reason || null, data.ipAddress || null, data.userAgent || null,
//     ]);
//     if (!result.success) throw new AppError(400, result.errorCode, result.errorMessage);
//   },

//   async makeEffective(documentId, data, userId) {
//     const result = await spExecute('sp_make_doc_effective', [
//       documentId, userId, data.approvalRequestId || null,
//       data.effectiveDate || null, data.reason || null, data.ipAddress || null, data.userAgent || null,
//     ]);
//     if (!result.success) throw new AppError(400, result.errorCode, result.errorMessage);
//   },

//   async supersedeDocument(documentId, data, userId) {
//     const result = await spExecute('sp_supersede_document', [
//       documentId, data.supersededById, userId, data.reason || null, data.ipAddress || null, data.userAgent || null,
//     ]);
//     if (!result.success) throw new AppError(400, result.errorCode, result.errorMessage);
//   },

//   async archiveDocument(documentId, data, userId) {
//     const result = await spExecute('sp_archive_document', [
//       documentId, userId, data.reason || null, data.ipAddress || null, data.userAgent || null,
//     ]);
//     if (!result.success) throw new AppError(400, result.errorCode, result.errorMessage);
//   },

//   async getDashboardKpis() {
//     const result = await spExecute('sp_get_dms_dashboard_kpis', []);
//     if (!result.success) throw new AppError(500, result.errorCode, result.errorMessage);
//     return result.data?.[0]?.[0] || {};
//   },

//   async listCategories() {
//     const result = await spExecute('sp_list_document_categories', []);
//     if (!result.success) throw new AppError(500, result.errorCode, result.errorMessage);
//     return result.data?.[0] || [];
//   },

//   async manageCategory(action, data, adminId) {
//     const result = await spExecute('sp_manage_document_category', [
//       action, adminId, data.categoryId || null, data.categoryName || null,
//       data.categoryCode || null, data.parentId || null, data.description || null,
//       data.department || null, data.sortOrder || null,
//     ]);
//     if (!result.success) throw new AppError(400, result.errorCode, result.errorMessage);
//     return result.data?.[0]?.[0] || {};
//   },

//   async getTimeline(documentId) {
//     const result = await spExecute('sp_get_document_timeline', [documentId]);
//     if (!result.success) throw new AppError(500, result.errorCode, result.errorMessage);
//     return result.data?.[0] || [];
//   },

//   // --- Version Control ---
//   async createVersion(documentId, data, userId, ipAddress, userAgent) {
//     const result = await spExecute('sp_create_document_version', [
//       documentId, data.isMajor ? 1 : 0, data.changeDescription || null,
//       data.revisionReason || null, userId, ipAddress || null, userAgent || null,
//     ]);
//     if (!result.success) throw new AppError(400, result.errorCode, result.errorMessage);
//     return { versionId: result.data?.[0]?.[0]?.versionId, versionLabel: result.data?.[0]?.[0]?.versionLabel };
//   },

//   async listVersions(documentId, filters) {
//     const result = await spExecute('sp_list_document_versions', [
//       documentId, filters.status || null, filters.page || 1, filters.pageSize || 50,
//     ]);
//     if (!result.success) throw new AppError(500, result.errorCode, result.errorMessage);
//     return { rows: result.data?.[0] || [], totalCount: result.data?.[1]?.[0]?.total || 0 };
//   },

//   async getVersion(versionId) {
//     const result = await spExecute('sp_get_document_version', [versionId]);
//     if (!result.success) throw new AppError(500, result.errorCode, result.errorMessage);
//     const version = result.data?.[0]?.[0];
//     if (!version) throw new AppError(404, 'NOT_FOUND', 'Version not found');
//     return version;
//   },

//   async compareVersions(documentId, data) {
//     const result = await spExecute('sp_compare_document_versions', [
//       data.versionIdA, data.versionIdB,
//     ]);
//     if (!result.success) throw new AppError(500, result.errorCode, result.errorMessage);
//     return {
//       versionA: result.data?.[0]?.[0] || null,
//       versionB: result.data?.[1]?.[0] || null,
//       comparison: result.data?.[2]?.[0] || null,
//     };
//   },

//   async restoreVersion(documentId, data, userId, ipAddress, userAgent) {
//     const result = await spExecute('sp_restore_document_version', [
//       documentId, data.restoreVersionId, userId, data.reason || null,
//       ipAddress || null, userAgent || null,
//     ]);
//     if (!result.success) throw new AppError(400, result.errorCode, result.errorMessage);
//     return { versionId: result.data?.[0]?.[0]?.versionId, versionLabel: result.data?.[0]?.[0]?.versionLabel };
//   },

//   async supersedeVersion(versionId, data, userId, ipAddress, userAgent) {
//     const result = await spExecute('sp_supersede_document_version', [
//       versionId, data.supersededByVersionId || null, userId,
//       data.reason || null, ipAddress || null, userAgent || null,
//     ]);
//     if (!result.success) throw new AppError(400, result.errorCode, result.errorMessage);
//   },

//   async getVersionHistory(documentId) {
//     const result = await spExecute('sp_get_version_history', [documentId]);
//     if (!result.success) throw new AppError(500, result.errorCode, result.errorMessage);
//     return {
//       versions: result.data?.[0] || [],
//       timeline: result.data?.[1] || [],
//       summary: result.data?.[2]?.[0] || {},
//     };
//   },
// };

//   // --- Review Workflow ---
//   async assignReviewer(documentId, data, userId) {
//     const result = await spExecute('sp_assign_document_reviewer', [
//       documentId, data.versionId || null, data.reviewerUserId,
//       data.reviewType || null, data.reviewOrder || null,
//       data.dueDate || null, userId,
//     ]);
//     if (!result.success) throw new AppError(400, result.errorCode, result.errorMessage);
//     return { reviewerId: result.data?.[0]?.[0]?.reviewerId };
//   },

//   async listReviewers(documentId) {
//     const result = await spExecute('sp_list_assigned_reviewers', [documentId]);
//     if (!result.success) throw new AppError(500, result.errorCode, result.errorMessage);
//     return result.data?.[0] || [];
//   },

//   async listPendingReviews(userId, filters) {
//     const result = await spExecute('sp_list_pending_reviews', [
//       userId, filters.status || null, filters.page || 1, filters.pageSize || 25,
//     ]);
//     if (!result.success) throw new AppError(500, result.errorCode, result.errorMessage);
//     return { rows: result.data?.[0] || [], totalCount: result.data?.[1]?.[0]?.total || 0 };
//   },

//   async submitReviewDecision(data, userId, ipAddress, userAgent) {
//     const authService = require('./auth.service');
//     const electronicSignature = await authService.verifyElectronicSignature(
//       userId, data.signaturePassword, 'DocumentReview');
//     const result = await spExecute('sp_submit_review_decision', [
//       data.reviewerId, userId, data.decision, data.comments || null,
//       JSON.stringify(electronicSignature), ipAddress || null, userAgent || null,
//     ]);
//     if (!result.success) throw new AppError(400, result.errorCode, result.errorMessage);
//     return { submitted: true };
//   },

//   async getReviewHistory(documentId) {
//     const result = await spExecute('sp_get_document_review_history', [documentId]);
//     if (!result.success) throw new AppError(500, result.errorCode, result.errorMessage);
//     return result.data?.[0] || [];
//   },

//   async removeReviewer(reviewerId, userId) {
//     const result = await spExecute('sp_remove_document_reviewer', [reviewerId, userId]);
//     if (!result.success) throw new AppError(400, result.errorCode, result.errorMessage);
//   },
// };

// module.exports = documentService;
