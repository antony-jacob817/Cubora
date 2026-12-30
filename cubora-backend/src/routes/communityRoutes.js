const express = require('express');
const router = express.Router();
const { 
  getPosts, 
  createPost, 
  editPost,
  deletePost,
  toggleLike,
  getPostLikers,
  getComments,
  createComment,
  editComment,
  deleteComment,
  toggleCommentLike,
  searchUsers,
  getPBsLeaderboard,
  getActiveChallenge,
  getWcaRecords,
  reportPost,
  reportComment
} = require('../controllers/communityController');
const { protect } = require('../middleware/auth');
const { communityWriteLimiter } = require('../middleware/rateLimiters');

// All community routes require authentication
router.use(protect);

router.route('/wca-records')
  .get(getWcaRecords);

router.route('/challenge/active')
  .get(getActiveChallenge);

router.route('/leaderboard/pbs')
  .get(getPBsLeaderboard);

router.route('/users/search')
  .get(searchUsers);

router.route('/')
  .get(getPosts)
  .post(communityWriteLimiter, createPost);

router.route('/:id')
  .put(communityWriteLimiter, editPost)
  .delete(communityWriteLimiter, deletePost);

router.route('/:id/like')
  .put(communityWriteLimiter, toggleLike);

router.route('/:postId/likers')
  .get(getPostLikers);

router.route('/posts/:postId/report')
  .post(communityWriteLimiter, reportPost);

// Comment routes
router.route('/:postId/comments')
  .get(getComments)
  .post(communityWriteLimiter, createComment);

router.route('/comments/:commentId/report')
  .post(communityWriteLimiter, reportComment);

router.route('/comments/:id')
  .put(communityWriteLimiter, editComment)
  .delete(communityWriteLimiter, deleteComment);

router.route('/comments/:id/like')
  .put(communityWriteLimiter, toggleCommentLike);

module.exports = router;
