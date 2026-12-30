const express = require('express');
const { protect } = require('../middleware/auth');
const { requireAdmin } = require('../middleware/requireAdmin');
const { adminReadLimiter, adminWriteLimiter } = require('../middleware/rateLimiters');
const {
  getPulse,
  getReports,
  updateMatchReportStatus,
  dismissMatchReport,
  voidMatchElo,
  getUsers,
  suspendUser,
  verifyUserEmail,
  resetUserElo,
  deleteUser,
  getCommunityPosts,
  deleteCommunityPost,
  getPostComments,
  deleteCommunityComment,
  getCommunityReports,
  moderateCommunityReport,
  getAdminLogs
} = require('../controllers/adminController');

const router = express.Router();

router.use(protect, requireAdmin, adminReadLimiter, adminWriteLimiter);

// Overview & Audit Log
router.get('/pulse', getPulse);
router.get('/logs', getAdminLogs);

// Reports & Flagged Matches + Community Reports
router.get('/reports', getReports);
router.get('/reports/community', getCommunityReports);
router.patch('/reports/community/:targetType/:targetId', moderateCommunityReport);
router.patch('/matches/:id/status', updateMatchReportStatus);
router.post('/matches/:id/dismiss', dismissMatchReport);
router.post('/matches/:id/void-elo', voidMatchElo);

// Users Moderation
router.get('/users', getUsers);
router.post('/users/:id/suspend', suspendUser);
router.post('/users/:id/verify-email', verifyUserEmail);
router.post('/users/:id/reset-elo', resetUserElo);
router.delete('/users/:id', deleteUser);

// Community Moderation
router.get('/community/posts', getCommunityPosts);
router.delete('/community/posts/:id', deleteCommunityPost);
router.get('/community/posts/:id/comments', getPostComments);
router.delete('/community/comments/:id', deleteCommunityComment);

module.exports = router;
