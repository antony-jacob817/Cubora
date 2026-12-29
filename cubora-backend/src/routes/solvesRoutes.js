const express = require('express');
const router = express.Router();
// Added updateSolve to the import list here
const { saveSolve, getSolves, deleteSolve, getSolveStats, updateSolve } = require('../controllers/solvesController');
const { protect } = require('../middleware/auth');
const { writeLimiter } = require('../middleware/rateLimiters');

// Protected solves routes
router.use(protect);

router.route('/')
  .post(writeLimiter, saveSolve)
  .get(getSolves);

router.get('/stats', getSolveStats);

router.route('/:id')
  .delete(writeLimiter, deleteSolve)
  .put(writeLimiter, updateSolve);



module.exports = router;