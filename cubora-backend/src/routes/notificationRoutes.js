const express = require('express');
const router = express.Router();
const { 
  getNotifications, 
  markRead, 
  markAllRead 
} = require('../controllers/notificationController');
const { protect } = require('../middleware/auth');
const { writeLimiter } = require('../middleware/rateLimiters');

router.use(protect);

router.route('/')
  .get(getNotifications)
  .put(writeLimiter, markAllRead);

router.route('/:id')
  .put(writeLimiter, markRead);

module.exports = router;
