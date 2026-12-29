const express = require('express');
const router = express.Router();
const { getSettings, updateSettings } = require('../controllers/settingsController');
const { protect } = require('../middleware/auth');
const { writeLimiter } = require('../middleware/rateLimiters');

// Protected settings routes
router.use(protect);

router.route('/')
  .get(getSettings)
  .put(writeLimiter, updateSettings);

module.exports = router;
