const express = require('express');
const router = express.Router();
const {
  getLearningProgress,
  completeLesson,
  masterAlgorithm,
  updateCurrentPath
} = require('../controllers/learningController');
const { protect } = require('../middleware/auth');
const { writeLimiter } = require('../middleware/rateLimiters');

router.use(protect);

router.get('/progress', getLearningProgress);
router.post('/complete-lesson', writeLimiter, completeLesson);
router.post('/master-algorithm', writeLimiter, masterAlgorithm);
router.post('/path', writeLimiter, updateCurrentPath);

module.exports = router;
