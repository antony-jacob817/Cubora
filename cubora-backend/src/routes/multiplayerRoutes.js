const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { communityWriteLimiter } = require('../middleware/rateLimiters');
const { getStats, getHistory, getLeaderboard, reportMatch } = require('../controllers/multiplayerController');

router.get('/stats', protect, getStats);
router.get('/history', protect, getHistory);
router.get('/leaderboard', protect, getLeaderboard);
router.post('/matches/:matchId/report', protect, communityWriteLimiter, reportMatch);

module.exports = router;
