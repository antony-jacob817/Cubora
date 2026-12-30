const mongoose = require('mongoose');
const CommunityPost = require('../models/CommunityPost');
const Comment = require('../models/Comment');
const Notification = require('../models/Notification');
const Challenge = require('../models/Challenge');
const SolveHistory = require('../models/SolveHistory');
const { WEEKLY_CHALLENGE_POOL } = require('../utils/challengePool');
const { getPublicError } = require('../utils/safeError');
const { createNotification } = require('./notificationController');
const {
  analyzeText,
  isHoldCooldownActive,
  recordHoldEvent,
  getRecentHoldCount
} = require('../services/moderationService');
const { sendAdminAlertEmail } = require('../services/emailService');

const MODERATION_NOTICE =
  'Your submission was held for moderator review and is only visible to you for now.';
const ALLOWED_REPORT_CATEGORIES = new Set(['vulgar', 'harassment', 'spam', 'other']);

function publicVisibilityFilter(userId) {
  const userObjId =
    userId && mongoose.Types.ObjectId.isValid(userId)
      ? new mongoose.Types.ObjectId(String(userId))
      : userId;
  return {
    $or: [
      { moderationStatus: { $nin: ['pending_review', 'removed'] } },
      { author: userObjId, moderationStatus: 'pending_review' }
    ]
  };
}

function fireCommunityAdminAlert({ subject, authorHandle, targetType, severity, content, alertKey, extraLine }) {
  const snippet = String(content || '').trim().slice(0, 160);
  const summaryLines = [
    `Author: @${String(authorHandle || 'cuber').replace(/^@/, '')}`,
    `Type: ${targetType}`,
    severity ? `Severity: ${severity.toUpperCase()}` : null,
    extraLine || null,
    snippet ? `Snippet: "${snippet}"` : null
  ].filter(Boolean);

  sendAdminAlertEmail({
    subject,
    summaryLines,
    alertKey
  }).catch(() => {});
}

function isVisibleToUser(doc, userId) {
  if (!doc) return false;
  if (doc.moderationStatus === 'removed') return false;
  if (doc.moderationStatus === 'pending_review') {
    const authorId = doc.author && doc.author._id ? doc.author._id : doc.author;
    return String(authorId) === String(userId);
  }
  return true;
}

function stripInternalModerationFields(obj) {
  delete obj.flaggedTerms;
  delete obj.reports;
  delete obj.moderationNote;
  delete obj.reviewedBy;
  delete obj.reviewedAt;
  delete obj.autoFlagged;
  delete obj.flagSeverity;
  delete obj.flagReasons;
  delete obj.reportStatus;
}

function applyModerationResult(doc, modResult, { preservePendingReview = false } = {}) {
  const existingReasons = Array.isArray(doc.flagReasons) ? doc.flagReasons : [];
  const hasManualReport =
    (Array.isArray(doc.reports) && doc.reports.length > 0) ||
    existingReasons.includes('user_report');

  if (modResult.action === 'hold') {
    const reasons = new Set(existingReasons);
    reasons.add('profanity_auto');
    doc.moderationStatus = 'pending_review';
    doc.autoFlagged = true;
    doc.flagSeverity = modResult.severity;
    doc.flagReasons = Array.from(reasons);
    doc.flaggedTerms = modResult.matchedTerms;
    doc.reportStatus = 'open';
    return;
  }

  // Never let a user auto-unhide a held pending_review item by editing it to clean text
  if (preservePendingReview && doc.moderationStatus === 'pending_review') {
    doc.moderationStatus = 'pending_review';
    doc.reportStatus = 'open';
    if (modResult.action === 'flag') {
      const reasons = new Set(existingReasons);
      reasons.add('profanity_auto');
      doc.autoFlagged = true;
      doc.flagSeverity = modResult.severity;
      doc.flagReasons = Array.from(reasons);
      doc.flaggedTerms = modResult.matchedTerms;
    }
    return;
  }

  if (modResult.action === 'flag') {
    const reasons = new Set(existingReasons);
    reasons.add('profanity_auto');
    doc.moderationStatus = 'flagged';
    doc.autoFlagged = true;
    doc.flagSeverity = modResult.severity;
    doc.flagReasons = Array.from(reasons);
    doc.flaggedTerms = modResult.matchedTerms;
    doc.reportStatus = 'open';
    return;
  }

  // Clean text — preserve open manual user reports if editing an already-reported item
  if (hasManualReport && doc.reportStatus === 'open') {
    doc.moderationStatus = 'flagged';
    doc.autoFlagged = false;
    doc.flagSeverity = 'none';
    doc.flagReasons = ['user_report'];
    doc.flaggedTerms = [];
  } else {
    doc.moderationStatus = 'clean';
    doc.autoFlagged = false;
    doc.flagSeverity = 'none';
    doc.flagReasons = hasManualReport ? ['user_report'] : [];
    doc.flaggedTerms = [];
    if (!hasManualReport) doc.reportStatus = 'none';
  }
}

// Helper to determine post category for dynamic notification formatting
function getPostCategory(post) {
  if (post.isPB) return 'PB';
  if (post.type === 'solve') return 'solve';
  if (post.type === 'algorithm') return 'algorithm';
  if (post.type === 'discussion') return 'discussion';
  return 'post';
}

// Helper to get relative time
function getTimeAgo(date) {
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(date).toLocaleDateString();
}

function pickPublicWca(author) {
  const verified = Boolean(author && author.wcaVerified);
  return {
    wcaId: verified && author.wcaId ? author.wcaId : null,
    wcaVerified: verified,
    wcaStats:
      verified && author.wcaStats
        ? {
            threeByThreeSingleMs: author.wcaStats.threeByThreeSingleMs ?? null,
            threeByThreeAvgMs: author.wcaStats.threeByThreeAvgMs ?? null
          }
        : null
  };
}

// Transform post helper
function transformPost(post, userId) {
  const p = post.toObject();
  stripInternalModerationFields(p);
  const authorName = p.author?.name || 'Anonymous';
  const authorUsername = p.author?.username || 'cuber';
  const authorAvatar = p.author?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(authorName)}`;
  
  return {
    ...p,
    moderationStatus: p.moderationStatus || 'clean',
    author: {
      _id: p.author?._id,
      name: authorName,
      handle: `@${authorUsername.toLowerCase().replace(/\s+/g, '_')}`,
      avatar: authorAvatar,
      equippedBadges: p.author?.equippedBadges || [null, null, null],
      ...pickPublicWca(p.author),
    },
    isLikedByMe: p.likedBy?.some(id => id.toString() === userId) || false,
    timeAgo: getTimeAgo(p.createdAt),
  };
}

// Transform comment helper
function transformComment(comment, userId) {
  const c = comment.toObject();
  stripInternalModerationFields(c);
  const authorName = c.author?.name || 'Anonymous';
  const authorUsername = c.author?.username || 'cuber';
  const authorAvatar = c.author?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(authorName)}`;
  
  return {
    ...c,
    moderationStatus: c.moderationStatus || 'clean',
    author: {
      _id: c.author?._id,
      name: authorName,
      handle: `@${authorUsername.toLowerCase().replace(/\s+/g, '_')}`,
      avatar: authorAvatar,
      equippedBadges: c.author?.equippedBadges || [null, null, null],
      ...pickPublicWca(c.author),
    },
    isLikedByMe: c.likedBy?.some(id => id.toString() === userId) || false,
    timeAgo: getTimeAgo(c.createdAt),
  };
}

// @desc    Get all community posts (feed), populated with author info, paginated & filtered
// @route   GET /api/community
// @access  Private
exports.getPosts = async (req, res) => {
  try {
    const rawLimit = Number(req.query.limit);
    const limitNum = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(50, Math.floor(rawLimit)) : 10;
    const filter = typeof req.query.filter === 'string' ? req.query.filter.trim() : 'all';
    const cursor = typeof req.query.cursor === 'string' ? req.query.cursor.trim() : '';

    // Build filter query
    let query = {};
    if (filter === 'pb') {
      query.isPB = true;
    } else if (['cfop', 'roux', 'zz', 'beginner', 'simplified cfop', 'other'].includes(filter.toLowerCase())) {
      query['solveData.method'] = new RegExp(`^${filter}$`, 'i');
    } else if (filter !== 'all' && ['solve', 'algorithm', 'discussion'].includes(filter)) {
      query.type = filter;
    }

    if (cursor) {
      if (!mongoose.Types.ObjectId.isValid(cursor)) {
        return res.status(400).json({ success: false, error: 'Invalid cursor ID.' });
      }
      const cursorPost = await CommunityPost.findById(cursor);
      if (cursorPost) {
        query.createdAt = { $lt: cursorPost.createdAt };
      }
    }

    const visFilter = publicVisibilityFilter(req.user.id);
    const finalQuery = Object.keys(query).length > 0 ? { $and: [query, visFilter] } : visFilter;

    const posts = await CommunityPost.find(finalQuery)
      .populate('author', 'name username avatar equippedBadges wcaId wcaVerified wcaStats')
      .sort({ createdAt: -1 })
      .limit(limitNum + 1);

    const hasMore = posts.length > limitNum;
    const resultPosts = hasMore ? posts.slice(0, limitNum) : posts;
    const nextCursor = resultPosts.length > 0 ? resultPosts[resultPosts.length - 1]._id : null;

    // Batch comment counts in a single aggregation (no N+1 loop, visibility-scoped)
    const postIds = resultPosts.map((p) => p._id);
    const commentCounts =
      postIds.length > 0
        ? await Comment.aggregate([
            { $match: { post: { $in: postIds }, ...visFilter } },
            { $group: { _id: '$post', count: { $sum: 1 } } }
          ])
        : [];
    const commentCountMap = new Map(commentCounts.map((c) => [String(c._id), c.count]));

    const transformed = resultPosts.map((post) => ({
      ...transformPost(post, req.user.id),
      commentCount: commentCountMap.get(String(post._id)) || 0,
    }));

    res.status(200).json({ 
      success: true, 
      data: transformed,
      pagination: {
        nextCursor,
        hasMore
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Create a new community post
// @route   POST /api/community
// @access  Private
exports.createPost = async (req, res) => {
  try {
    const { content, type, solveData } = req.body;

    if (!content || typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({ success: false, error: 'Post content is required.' });
    }
    const cleanContent = content.trim().slice(0, 2000);
    const allowedTypes = ['solve', 'algorithm', 'discussion'];
    const postType = allowedTypes.includes(type) ? type : 'discussion';

    // Strict allowlist — never trust client-supplied verificationStatus or isPB
    let processedSolveData = {};
    let serverIsPB = false;

    if (solveData && typeof solveData === 'object' && !Array.isArray(solveData)) {
      if (typeof solveData.alg === 'string') processedSolveData.alg = solveData.alg.trim().slice(0, 300);
      if (typeof solveData.algType === 'string') processedSolveData.algType = solveData.algType.trim().slice(0, 60);
      if (typeof solveData.method === 'string') processedSolveData.method = solveData.method.trim().slice(0, 40);
      if (typeof solveData.scramble === 'string') processedSolveData.scramble = solveData.scramble.trim().slice(0, 300);
      if (typeof solveData.time === 'string' || typeof solveData.time === 'number') {
        processedSolveData.time = String(solveData.time).trim().slice(0, 20);
      }

      const candidateSolveId = solveData.solveId;
      if (candidateSolveId && mongoose.Types.ObjectId.isValid(candidateSolveId)) {
        const ownedSolve = await SolveHistory.findOne({
          _id: candidateSolveId,
          user: req.user.id,
          isDeleted: false
        }).lean();

        if (ownedSolve && ownedSolve.penalty !== 'DNF' && ownedSolve.verificationStatus !== 'flagged') {
          const effMs = ownedSolve.timeMs + (ownedSolve.penalty === '+2' ? 2000 : 0);
          processedSolveData.time = (effMs / 1000).toFixed(3);
          processedSolveData.scramble = ownedSolve.scramble;
          processedSolveData.method = ownedSolve.method || processedSolveData.method || 'CFOP';
          processedSolveData.isManual = Boolean(ownedSolve.isManual);
          if (ownedSolve.phaseSplits && typeof ownedSolve.phaseSplits === 'object') {
            processedSolveData.phaseSplits = ownedSolve.phaseSplits;
          }
          processedSolveData.verificationStatus = ownedSolve.isManual
            ? 'unverified'
            : ownedSolve.phaseSplits && Object.keys(ownedSolve.phaseSplits).length > 0
              ? 'verified_phase'
              : 'verified_session';

          // Compute isPB server-side against user's fastest valid non-manual solve
          if (!ownedSolve.isManual) {
            const validSolves = await SolveHistory.find({
              user: req.user.id,
              isDeleted: false,
              penalty: { $ne: 'DNF' },
              isManual: { $ne: true },
              verificationStatus: { $ne: 'flagged' }
            })
              .select('timeMs penalty')
              .lean();
            const bestMs = validSolves.reduce(
              (min, s) => Math.min(min, s.timeMs + (s.penalty === '+2' ? 2000 : 0)),
              Infinity
            );
            serverIsPB = validSolves.length > 0 && effMs <= bestMs;
          }
        } else {
          processedSolveData.verificationStatus = 'unverified';
          processedSolveData.isManual = true;
        }
      } else {
        processedSolveData.verificationStatus = 'unverified';
        processedSolveData.isManual = true;
      }
    }

    const modResult = analyzeText(cleanContent);
    if (modResult.action === 'hold' && isHoldCooldownActive(req.user.id)) {
      fireCommunityAdminAlert({
        subject: 'Repeat Community Profanity Cooldown',
        authorHandle: req.user.username || req.user.name,
        targetType: 'post',
        severity: modResult.severity,
        content: cleanContent,
        alertKey: `community-escalated:${req.user.id}`,
        extraLine: `Recent held items (10m): ${getRecentHoldCount(req.user.id)} (cooldown active)`
      });
      return res.status(429).json({
        success: false,
        code: 'MODERATION_COOLDOWN',
        error: 'Multiple items are awaiting review. Please try again later.'
      });
    }
    if (modResult.action === 'hold') {
      recordHoldEvent(req.user.id);
    }

    const post = new CommunityPost({
      author: req.user.id,
      content: cleanContent,
      type: postType,
      solveData: processedSolveData,
      isPB: serverIsPB,
    });
    applyModerationResult(post, modResult);
    await post.save();

    await post.populate('author', 'name username avatar equippedBadges wcaId wcaVerified wcaStats');

    if (modResult.action === 'hold' || modResult.action === 'flag') {
      fireCommunityAdminAlert({
        subject: modResult.action === 'hold' ? 'Post Held for Review' : 'Post Auto-Flagged',
        authorHandle: req.user.username || req.user.name,
        targetType: 'post',
        severity: modResult.severity,
        content: cleanContent,
        alertKey: `community:${req.user.id}`
      });
    }

    const response = {
      ...transformPost(post, req.user.id),
      commentCount: 0,
    };

    res.status(201).json({
      success: true,
      data: response,
      ...(modResult.action === 'hold' ? { moderationNotice: MODERATION_NOTICE } : {})
    });
  } catch (error) {
    res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Update a community post
// @route   PUT /api/community/:id
// @access  Private
exports.editPost = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, error: 'Invalid ID' });
    }
    const { content } = req.body;
    if (!content || typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({ success: false, error: 'Content is required.' });
    }

    const post = await CommunityPost.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ success: false, error: 'Post not found.' });
    }
    if (post.author.toString() !== req.user.id) {
      if (!isVisibleToUser(post, req.user.id)) {
        return res.status(404).json({ success: false, error: 'Post not found.' });
      }
      return res.status(401).json({ success: false, error: 'Not authorized to edit this post.' });
    }
    if (post.moderationStatus === 'removed') {
      return res.status(403).json({
        success: false,
        error: 'This post was removed by a moderator and cannot be edited.'
      });
    }

    const cleanContent = content.trim().slice(0, 2000);
    const modResult = analyzeText(cleanContent);
    if (modResult.action === 'hold' && isHoldCooldownActive(req.user.id)) {
      fireCommunityAdminAlert({
        subject: 'Repeat Community Profanity Cooldown',
        authorHandle: req.user.username || req.user.name,
        targetType: 'post (edit)',
        severity: modResult.severity,
        content: cleanContent,
        alertKey: `community-escalated:${req.user.id}`,
        extraLine: `Recent held items (10m): ${getRecentHoldCount(req.user.id)} (cooldown active)`
      });
      return res.status(429).json({
        success: false,
        code: 'MODERATION_COOLDOWN',
        error: 'Multiple items are awaiting review. Please try again later.'
      });
    }
    if (modResult.action === 'hold') {
      recordHoldEvent(req.user.id);
    }

    post.content = cleanContent;
    applyModerationResult(post, modResult, { preservePendingReview: true });
    await post.save();
    await post.populate('author', 'name username avatar equippedBadges wcaId wcaVerified wcaStats');

    if (modResult.action === 'hold' || modResult.action === 'flag') {
      fireCommunityAdminAlert({
        subject: modResult.action === 'hold' ? 'Edited Post Held for Review' : 'Edited Post Auto-Flagged',
        authorHandle: req.user.username || req.user.name,
        targetType: 'post (edit)',
        severity: modResult.severity,
        content: cleanContent,
        alertKey: `community:${req.user.id}`
      });
    }

    const commentCount = await Comment.countDocuments({
      post: post._id,
      ...publicVisibilityFilter(req.user.id)
    });
    const response = {
      ...transformPost(post, req.user.id),
      commentCount,
    };

    res.status(200).json({
      success: true,
      data: response,
      ...(post.moderationStatus === 'pending_review' ? { moderationNotice: MODERATION_NOTICE } : {})
    });
  } catch (error) {
    res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Delete a community post
// @route   DELETE /api/community/:id
// @access  Private
exports.deletePost = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, error: 'Invalid ID' });
    }
    const post = await CommunityPost.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ success: false, error: 'Post not found.' });
    }
    if (post.author.toString() !== req.user.id) {
      if (!isVisibleToUser(post, req.user.id)) {
        return res.status(404).json({ success: false, error: 'Post not found.' });
      }
      return res.status(401).json({ success: false, error: 'Not authorized to delete this post.' });
    }

    // Delete associated comments and notifications
    await Comment.deleteMany({ post: post._id });
    await Notification.deleteMany({ post: post._id });
    await post.deleteOne();

    res.status(200).json({ success: true, message: 'Post, comments, and associated notifications deleted.' });
  } catch (error) {
    res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Toggle like on a community post
// @route   PUT /api/community/:id/like
// @access  Private
exports.toggleLike = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, error: 'Invalid ID' });
    }
    const post = await CommunityPost.findById(req.params.id);

    if (!post || !isVisibleToUser(post, req.user.id)) {
      return res.status(404).json({ success: false, error: 'Post not found.' });
    }

    const userId = req.user.id;
    const alreadyLiked = post.likedBy.some(id => id.toString() === userId);
    const category = getPostCategory(post);

    if (alreadyLiked) {
      // ON UNLIKE
      post.likedBy = post.likedBy.filter(id => id.toString() !== userId);
      post.likes = Math.max(0, post.likes - 1);
      await post.save();

      // Find existing like notification
      const existingNotif = await Notification.findOne({
        recipient: post.author,
        type: 'like',
        post: post._id
      });

      if (existingNotif) {
        if (post.likedBy.length === 0) {
          // If likes drop to 0, completely delete notification from DB so no ghost alert remains
          await Notification.findByIdAndDelete(existingNotif._id);
        } else {
          // Adjust count and update string with previous liker's name
          const User = require('../models/User');
          const remainingLikers = await User.find({ _id: { $in: post.likedBy } });
          if (remainingLikers.length > 0) {
            const lastLiker = remainingLikers[remainingLikers.length - 1];
            const othersCount = remainingLikers.length - 1;
            const newContent = othersCount > 0
              ? `${lastLiker.name} and ${othersCount} other${othersCount > 1 ? 's' : ''} liked your ${category} post!`
              : `${lastLiker.name} liked your ${category} post!`;

            existingNotif.content = newContent;
            existingNotif.sender = lastLiker._id;
            await existingNotif.save();
          } else {
            await Notification.findByIdAndDelete(existingNotif._id);
          }
        }
      }
    } else {
      // ON LIKE
      post.likedBy.push(userId);
      post.likes += 1;
      await post.save();

      // Trigger Instagram-style like aggregation (if liker is not post author)
      if (post.author.toString() !== userId) {
        const User = require('../models/User');
        const likers = await User.find({ _id: { $in: post.likedBy } });
        const latestLiker = likers.find(u => u._id.toString() === userId) || { name: req.user.name };
        const othersCount = post.likedBy.length - 1;

        const content = othersCount > 0
          ? `${latestLiker.name} and ${othersCount} other${othersCount > 1 ? 's' : ''} liked your ${category} post!`
          : `${latestLiker.name} liked your ${category} post!`;

        const existingNotif = await Notification.findOne({
          recipient: post.author,
          type: 'like',
          post: post._id
        });

        if (existingNotif) {
          existingNotif.content = content;
          existingNotif.sender = userId;
          existingNotif.unread = true;
          existingNotif.createdAt = Date.now();
          await existingNotif.save();
        } else {
          await Notification.create({
            recipient: post.author,
            user: post.author,
            sender: userId,
            type: 'like',
            title: 'New Likes',
            content,
            dedupeKey: `like:${post._id}`,
            route: '/community',
            post: post._id
          });
        }
      }
    }

    res.status(200).json({
      success: true,
      data: {
        likes: post.likes,
        isLikedByMe: !alreadyLiked,
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Get comments for a post
// @route   GET /api/community/:postId/comments
// @access  Private
exports.getComments = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.postId)) {
      return res.status(400).json({ success: false, error: 'Invalid ID' });
    }
    const parentPost = await CommunityPost.findById(req.params.postId).select('author moderationStatus');
    if (!parentPost || !isVisibleToUser(parentPost, req.user.id)) {
      return res.status(404).json({ success: false, error: 'Post not found.' });
    }
    const comments = await Comment.find({
      post: req.params.postId,
      ...publicVisibilityFilter(req.user.id)
    })
      .populate('author', 'name username avatar equippedBadges wcaId wcaVerified wcaStats')
      .sort({ createdAt: 1 });

    const transformed = comments.map(c => transformComment(c, req.user.id));
    res.status(200).json({ success: true, data: transformed });
  } catch (error) {
    res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Create a comment
// @route   POST /api/community/:postId/comments
// @access  Private
exports.createComment = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.postId)) {
      return res.status(400).json({ success: false, error: 'Invalid ID' });
    }
    const { content, parentId } = req.body;
    if (!content || typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({ success: false, error: 'Comment content cannot be empty.' });
    }
    const cleanContent = content.trim().slice(0, 1000);

    const post = await CommunityPost.findById(req.params.postId);
    if (!post || !isVisibleToUser(post, req.user.id)) {
      return res.status(404).json({ success: false, error: 'Post not found.' });
    }

    let parentComment = null;
    if (parentId) {
      if (!mongoose.Types.ObjectId.isValid(parentId)) {
        return res.status(400).json({ success: false, error: 'Invalid parent comment ID.' });
      }
      parentComment = await Comment.findById(parentId);
      if (!parentComment || !isVisibleToUser(parentComment, req.user.id)) {
        return res.status(404).json({ success: false, error: 'Parent comment not found.' });
      }
      if (parentComment.post.toString() !== post._id.toString()) {
        return res.status(400).json({ success: false, error: 'Parent comment does not belong to this post.' });
      }
    }

    const modResult = analyzeText(cleanContent);
    if (modResult.action === 'hold' && isHoldCooldownActive(req.user.id)) {
      fireCommunityAdminAlert({
        subject: 'Repeat Community Profanity Cooldown',
        authorHandle: req.user.username || req.user.name,
        targetType: 'comment',
        severity: modResult.severity,
        content: cleanContent,
        alertKey: `community-escalated:${req.user.id}`,
        extraLine: `Recent held items (10m): ${getRecentHoldCount(req.user.id)} (cooldown active)`
      });
      return res.status(429).json({
        success: false,
        code: 'MODERATION_COOLDOWN',
        error: 'Multiple items are awaiting review. Please try again later.'
      });
    }
    if (modResult.action === 'hold') {
      recordHoldEvent(req.user.id);
    }

    const comment = new Comment({
      post: req.params.postId,
      author: req.user.id,
      content: cleanContent,
      parentId: parentComment ? parentComment._id : null,
    });
    applyModerationResult(comment, modResult);
    await comment.save();

    if (modResult.action === 'hold' || modResult.action === 'flag') {
      fireCommunityAdminAlert({
        subject: modResult.action === 'hold' ? 'Comment Held for Review' : 'Comment Auto-Flagged',
        authorHandle: req.user.username || req.user.name,
        targetType: 'comment',
        severity: modResult.severity,
        content: cleanContent,
        alertKey: `community:${req.user.id}`
      });
    }

    // Never broadcast @mention or reply notifications while held in pending_review
    if (modResult.action !== 'hold') {
      const category = getPostCategory(post);

      // Parse mentions: look for @username patterns in content
      const mentionRegex = /@([a-zA-Z0-9_.-]+)/g;
      let match;
      const mentionedUsernames = [];
      while ((match = mentionRegex.exec(cleanContent)) !== null) {
        mentionedUsernames.push(match[1].toLowerCase());
      }

      const notifiedUserIds = new Set();

      const trimmedSnippet = cleanContent.length > 80
        ? `${cleanContent.slice(0, 77)}...`
        : cleanContent;

      // Notify mentioned users
      if (mentionedUsernames.length > 0) {
        const User = require('../models/User');
        const mentionedUsers = await User.find({ username: { $in: mentionedUsernames } });
        
        for (const u of mentionedUsers) {
          if (u._id.toString() !== req.user.id.toString()) {
            await createNotification({
              recipient: u._id,
              sender: req.user.id,
              type: 'mention',
              title: 'Mentioned in Comment',
              content: `@${req.user.username || req.user.name} mentioned you in a comment: '${trimmedSnippet}'`,
              dedupeKey: `mention:${comment._id}`,
              route: '/community',
              post: post._id,
              comment: comment._id
            });
            notifiedUserIds.add(u._id.toString());
          }
        }
      }

      // Trigger reply notifications only if the recipient wasn't already notified via mention
      if (!parentId) {
        if (post.author.toString() !== req.user.id.toString() && !notifiedUserIds.has(post.author.toString())) {
          await createNotification({
            recipient: post.author,
            sender: req.user.id,
            type: 'reply',
            title: 'Reply on Post',
            content: `${req.user.name} replied to your ${category} post: '${trimmedSnippet}'`,
            dedupeKey: `reply:${comment._id}`,
            route: '/community',
            post: post._id,
            comment: comment._id
          });
        }
      } else {
        // Direct reply to comment (already validated as belonging to this post)
        if (parentComment && parentComment.author.toString() !== req.user.id.toString() && !notifiedUserIds.has(parentComment.author.toString())) {
          await createNotification({
            recipient: parentComment.author,
            sender: req.user.id,
            type: 'reply',
            title: 'Reply to Comment',
            content: `${req.user.name} replied to your comment: '${trimmedSnippet}'`,
            dedupeKey: `reply:${comment._id}`,
            route: '/community',
            post: post._id,
            comment: comment._id
          });
        }
      }
    }

    await comment.populate('author', 'name username avatar equippedBadges wcaId wcaVerified wcaStats');

    res.status(201).json({
      success: true,
      data: transformComment(comment, req.user.id),
      ...(modResult.action === 'hold' ? { moderationNotice: MODERATION_NOTICE } : {})
    });
  } catch (error) {
    res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Toggle like on a comment
// @route   PUT /api/community/comments/:id/like
// @access  Private
exports.toggleCommentLike = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, error: 'Invalid ID' });
    }
    const comment = await Comment.findById(req.params.id);
    if (!comment || !isVisibleToUser(comment, req.user.id)) {
      return res.status(404).json({ success: false, error: 'Comment not found.' });
    }
    const parentPost = await CommunityPost.findById(comment.post).select('author moderationStatus');
    if (!parentPost || !isVisibleToUser(parentPost, req.user.id)) {
      return res.status(404).json({ success: false, error: 'Comment not found.' });
    }

    const userId = req.user.id;
    const alreadyLiked = comment.likedBy.some(id => id.toString() === userId);

    if (alreadyLiked) {
      comment.likedBy = comment.likedBy.filter(id => id.toString() !== userId);
      comment.likes = Math.max(0, comment.likes - 1);
    } else {
      comment.likedBy.push(userId);
      comment.likes += 1;
    }

    await comment.save();

    res.status(200).json({
      success: true,
      data: {
        likes: comment.likes,
        isLikedByMe: !alreadyLiked
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Edit a comment
// @route   PUT /api/community/comments/:id
// @access  Private
exports.editComment = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, error: 'Invalid ID' });
    }
    const { content } = req.body;
    if (!content || typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({ success: false, error: 'Content is required.' });
    }

    const comment = await Comment.findById(req.params.id);
    if (!comment) {
      return res.status(404).json({ success: false, error: 'Comment not found.' });
    }
    if (comment.author.toString() !== req.user.id) {
      if (!isVisibleToUser(comment, req.user.id)) {
        return res.status(404).json({ success: false, error: 'Comment not found.' });
      }
      return res.status(401).json({ success: false, error: 'Not authorized to edit this comment.' });
    }
    if (comment.moderationStatus === 'removed') {
      return res.status(403).json({
        success: false,
        error: 'This comment was removed by a moderator and cannot be edited.'
      });
    }

    const cleanContent = content.trim().slice(0, 1000);
    const modResult = analyzeText(cleanContent);
    if (modResult.action === 'hold' && isHoldCooldownActive(req.user.id)) {
      fireCommunityAdminAlert({
        subject: 'Repeat Community Profanity Cooldown',
        authorHandle: req.user.username || req.user.name,
        targetType: 'comment (edit)',
        severity: modResult.severity,
        content: cleanContent,
        alertKey: `community-escalated:${req.user.id}`,
        extraLine: `Recent held items (10m): ${getRecentHoldCount(req.user.id)} (cooldown active)`
      });
      return res.status(429).json({
        success: false,
        code: 'MODERATION_COOLDOWN',
        error: 'Multiple items are awaiting review. Please try again later.'
      });
    }
    if (modResult.action === 'hold') {
      recordHoldEvent(req.user.id);
    }

    comment.content = cleanContent;
    applyModerationResult(comment, modResult, { preservePendingReview: true });
    await comment.save();
    await comment.populate('author', 'name username avatar equippedBadges wcaId wcaVerified wcaStats');

    if (modResult.action === 'hold' || modResult.action === 'flag') {
      fireCommunityAdminAlert({
        subject: modResult.action === 'hold' ? 'Edited Comment Held for Review' : 'Edited Comment Auto-Flagged',
        authorHandle: req.user.username || req.user.name,
        targetType: 'comment (edit)',
        severity: modResult.severity,
        content: cleanContent,
        alertKey: `community:${req.user.id}`
      });
    }

    res.status(200).json({
      success: true,
      data: transformComment(comment, req.user.id),
      ...(comment.moderationStatus === 'pending_review' ? { moderationNotice: MODERATION_NOTICE } : {})
    });
  } catch (error) {
    res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// Recursively delete a comment and all of its descendants
async function deleteCommentAndDescendants(commentId, deletedIds = []) {
  deletedIds.push(commentId);
  const children = await Comment.find({ parentId: commentId });
  for (const child of children) {
    await deleteCommentAndDescendants(child._id, deletedIds);
  }
  await Comment.findByIdAndDelete(commentId);
  return deletedIds;
}

// @desc    Delete a comment and its children (recursively)
// @route   DELETE /api/community/comments/:id
// @access  Private
exports.deleteComment = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, error: 'Invalid ID' });
    }
    const comment = await Comment.findById(req.params.id);
    if (!comment) {
      return res.status(404).json({ success: false, error: 'Comment not found.' });
    }
    if (comment.author.toString() !== req.user.id) {
      if (!isVisibleToUser(comment, req.user.id)) {
        return res.status(404).json({ success: false, error: 'Comment not found.' });
      }
      return res.status(401).json({ success: false, error: 'Not authorized to delete this comment.' });
    }

    // Recursively delete the comment and all its descendants
    const deletedIds = [];
    await deleteCommentAndDescendants(comment._id, deletedIds);

    // Self-cleaning: Immediately delete corresponding 'reply' and 'mention' notifications linked to deleted comments
    await Notification.deleteMany({ comment: { $in: deletedIds } });

    res.status(200).json({ success: true, message: 'Comment, associated replies, and notifications deleted.' });
  } catch (error) {
    res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Search users for @mentions
// @route   GET /api/community/users/search
// @access  Private
exports.searchUsers = async (req, res) => {
  try {
    const rawQuery = typeof req.query.query === 'string' ? req.query.query.trim().slice(0, 100) : '';
    const User = require('../models/User');

    let filterQuery = {};
    if (rawQuery) {
      const q = rawQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filterQuery = {
        $or: [
          { username: { $regex: `^${q}`, $options: 'i' } },
          { name: { $regex: `^${q}`, $options: 'i' } }
        ]
      };
    }

    const users = await User.find(filterQuery)
      .limit(8)
      .select('name username avatar');

    const formatted = users.map(u => {
      const handle = u.username || 'cuber';
      return {
        _id: u._id,
        name: u.name,
        handle: handle.toLowerCase().replace(/\s+/g, '_'),
        avatar: u.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(u.name)}`
      };
    });

    res.status(200).json({ success: true, data: formatted });
  } catch (error) {
    res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Get users who liked a post
// @route   GET /api/community/:postId/likers
// @access  Private
exports.getPostLikers = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.postId)) {
      return res.status(400).json({ success: false, error: 'Invalid ID' });
    }
    const post = await CommunityPost.findById(req.params.postId)
      .populate('likedBy', 'name username avatar');

    if (!post || !isVisibleToUser(post, req.user.id)) {
      return res.status(404).json({ success: false, error: 'Post not found.' });
    }

    const likers = (post.likedBy || []).map(u => {
      const authorName = u.name || 'Cubora User';
      const handle = `@${(u.username || 'cuber').toLowerCase().replace(/\s+/g, '_')}`;
      return {
        _id: u._id,
        name: authorName,
        handle,
        avatar: u.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(authorName)}`
      };
    });

    res.status(200).json({ success: true, data: likers });
  } catch (error) {
    res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Get Cubora PBs leaderboard across all community posts
// @route   GET /api/community/leaderboard/pbs
// @access  Private
exports.getPBsLeaderboard = async (req, res) => {
  try {
    const { getAdminEmails } = require('../utils/adminConfig');
    const adminEmails = getAdminEmails();
    const User = require('../models/User');
    const adminUserIds =
      adminEmails.length > 0
        ? new Set(
            (await User.find({ email: { $in: adminEmails } }).select('_id').lean()).map((u) =>
              String(u._id)
            )
          )
        : new Set();

    const posts = await CommunityPost.find({ 
      isPB: true, 
      'solveData.isManual': { $ne: true },
      moderationStatus: { $nin: ['pending_review', 'removed'] }
    }).populate('author', 'name username avatar equippedBadges wcaId wcaVerified wcaStats');

    const communityMap = new Map();

    posts.forEach(p => {
      if (!p.solveData || !p.solveData.time) return;
      if (p.author && typeof p.author === 'object' && adminUserIds.has(String(p.author._id))) return;

      // Extract raw solve time in seconds
      const rawSecs = typeof p.solveData.time === 'number' 
        ? p.solveData.time 
        : parseFloat(p.solveData.time);

      if (isNaN(rawSecs) || rawSecs <= 0) return;

      // Normalize Author info (object vs string ID)
      let authorId, authorName, authorHandle, authorAvatar;

      if (p.author && typeof p.author === 'object') {
        authorId = p.author._id ? p.author._id.toString() : p.author.id || 'unknown';
        authorName = p.author.name || p.author.username || 'Cubora Solver';
        const rawHandle = p.author.username || 'cuber';
        authorHandle = `@${rawHandle.toLowerCase().replace(/\s+/g, '_')}`;
        authorAvatar = p.author.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(authorName)}`;
      } else {
        authorId = p.author ? p.author.toString() : 'unknown';
        authorName = 'Cubora Solver';
        authorHandle = '@cubora_solver';
        authorAvatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(authorId)}`;
      }

      // Determine verification status (strictly require server-stamped verified status)
      const status = p.solveData.verificationStatus;
      if (status !== 'verified_phase' && status !== 'verified_session') {
        return;
      }

      const existing = communityMap.get(authorId);
      if (!existing || rawSecs < existing.rawTime) {
        const wcaInfo = p.author && typeof p.author === 'object' ? pickPublicWca(p.author) : { wcaId: null, wcaVerified: false, wcaStats: null };
        communityMap.set(authorId, {
          id: authorId,
          name: authorName,
          avatar: authorAvatar,
          handle: authorHandle,
          time: `${rawSecs.toFixed(2)}s`,
          rawTime: rawSecs,
          method: p.solveData.method || 'CFOP',
          verificationStatus: status,
          ...wcaInfo
        });
      }
    });

    const leaderboard = Array.from(communityMap.values())
      .sort((a, b) => a.rawTime - b.rawTime)
      .map((item, index) => ({ ...item, rank: index + 1 }));

    res.status(200).json({ success: true, data: leaderboard });
  } catch (error) {
    res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Get active 53-week community challenge with deterministic ISO week selection
// @route   GET /api/community/challenge/active
// @access  Private
exports.getActiveChallenge = async (req, res) => {
  try {
    const now = new Date();
    const startOfYear = new Date(now.getFullYear(), 0, 1);
    const pastDaysOfYear = (now - startOfYear) / 86400000;
    const weekNumber = Math.ceil((pastDaysOfYear + startOfYear.getDay() + 1) / 7);
    const year = now.getFullYear();
    const poolIndex = (weekNumber - 1) % 53;

    let challenge = await Challenge.findOne({ weekNumber, year })
      .populate('participants.user', 'name username avatar');

    if (!challenge) {
      const template = WEEKLY_CHALLENGE_POOL[poolIndex] || WEEKLY_CHALLENGE_POOL[0];
      try {
        challenge = await Challenge.create({
          weekNumber,
          year,
          title: template.title,
          description: template.description,
          methodFilter: template.methodFilter,
          targetCount: template.targetCount,
          maxTimeMs: template.maxTimeMs,
          penaltyAllowed: template.penaltyAllowed,
          phaseSplitRequired: template.phaseSplitRequired
        });
        challenge = await Challenge.findById(challenge._id)
          .populate('participants.user', 'name username avatar');
      } catch (cErr) {
        if (cErr.code === 11000) {
          challenge = await Challenge.findOne({ weekNumber, year })
            .populate('participants.user', 'name username avatar');
        } else {
          throw cErr;
        }
      }
    }

    // Populate list of participants who completed the challenge
    const completers = (challenge.participants || [])
      .filter(p => p.completed && p.user)
      .map(p => {
        const u = p.user;
        const authorName = u.name || u.username || 'Cubora Solver';
        const handle = `@${(u.username || 'cuber').toLowerCase().replace(/\s+/g, '_')}`;
        const avatar = u.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(authorName)}`;
        return {
          _id: u._id,
          name: authorName,
          handle,
          avatar,
          completedAt: p.completedAt
        };
      });

    // Calculate current authenticated user's progress count
    let userProgress = 0;
    if (req.user && req.user.id) {
      const participant = (challenge.participants || []).find(
        p => p.user && (p.user._id ? p.user._id.toString() : p.user.toString()) === req.user.id.toString()
      );
      if (participant) {
        userProgress = participant.progressCount;
      }
    }

    res.status(200).json({
      success: true,
      data: {
        _id: challenge._id,
        weekNumber: challenge.weekNumber,
        year: challenge.year,
        title: challenge.title,
        description: challenge.description,
        methodFilter: challenge.methodFilter,
        targetCount: challenge.targetCount,
        maxTimeMs: challenge.maxTimeMs,
        penaltyAllowed: challenge.penaltyAllowed,
        phaseSplitRequired: challenge.phaseSplitRequired,
        userProgress,
        completers
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// --- WCA WORLD RECORDS CACHED PROXY ---
const WCA_EVENT_LABELS = {
  '333': '3×3×3 Cube',
  '222': '2×2×2 Cube',
  '444': '4×4×4 Cube',
  '555': '5×5×5 Cube',
  '666': '6×6×6 Cube',
  '777': '7×7×7 Cube',
  '333oh': '3×3×3 One-Handed',
  '333bf': '3×3×3 Blindfolded',
  pyram: 'Pyraminx',
  minx: 'Megaminx',
  skewb: 'Skewb',
  sq1: 'Square-1',
  clock: 'Clock'
};

const WCA_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const WCA_PARTIAL_CACHE_TTL_MS = 60 * 1000; // 1 minute retry window if ranking mirror fails
const WCA_PERSON_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const WCA_FETCH_TIMEOUT_MS = 10000;
const WCA_TOP_LIMIT = 5;
const WCA_REST_API_BASE = 'https://raw.githubusercontent.com/robiningelbrecht/wca-rest-api/refs/heads/v1';

const MAX_WCA_PERSON_CACHE = 1000;
const wcaEventCache = new Map();
const wcaPersonCache = new Map();
let wcaGlobalRecordsCache = { data: null, expiresAt: 0 };

const wcaCacheSweep = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of wcaPersonCache.entries()) {
    if (!entry || entry.expiresAt <= now) wcaPersonCache.delete(key);
  }
}, 60 * 60 * 1000);
if (typeof wcaCacheSweep.unref === 'function') wcaCacheSweep.unref();

function setWcaPersonCache(key, value) {
  while (wcaPersonCache.size >= MAX_WCA_PERSON_CACHE) {
    const oldest = wcaPersonCache.keys().next().value;
    if (oldest === undefined) break;
    wcaPersonCache.delete(oldest);
  }
  wcaPersonCache.set(key, value);
}

// Minimal verified fallback snapshot if upstream APIs are completely unreachable on cold start
const FALLBACK_WCA_SNAPSHOT = {
  '333': {
    singleRecords: [
      { rank: 1, personId: '2023ZAJD01', name: 'Teodor Zajder', country: 'PL', best: 305, time: '3.05s', category: 'Single WR', competition: 'Official WCA World Record', isWorldRecord: true },
      { rank: 2, personId: '2012PARK03', name: 'Max Park', country: 'US', best: 313, time: '3.13s', category: 'Single', competition: 'Pride in Long Beach 2023', isWorldRecord: false },
      { rank: 3, personId: '2019WANG01', name: 'Yiheng Wang (王艺衡)', country: 'CN', best: 347, time: '3.47s', category: 'Single', competition: 'WCA Official Ranking', isWorldRecord: false }
    ],
    averageRecords: [
      { rank: 1, personId: '2019WANG01', name: 'Yiheng Wang (王艺衡)', country: 'CN', best: 390, time: '3.90s', category: 'Ao5 WR', competition: 'Official WCA World Record', isWorldRecord: true },
      { rank: 2, personId: '2023GENG02', name: 'Xuanyi Geng (耿萱一)', country: 'CN', best: 432, time: '4.32s', category: 'Ao5', competition: 'WCA Official Ranking', isWorldRecord: false }
    ]
  }
};

function formatWcaCentiseconds(cs) {
  if (!Number.isFinite(cs) || cs <= 0) return '--';
  const totalCs = Math.round(cs);
  const mins = Math.floor(totalCs / 6000);
  const remCs = totalCs % 6000;
  const secs = Math.floor(remCs / 100);
  const hundredths = String(remCs % 100).padStart(2, '0');
  if (mins > 0) {
    return `${mins}:${String(secs).padStart(2, '0')}.${hundredths}`;
  }
  return `${secs}.${hundredths}s`;
}

async function fetchJsonWithTimeout(url, timeoutMs = WCA_FETCH_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'Cubora-App/1.0' }
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} for ${url}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchOfficialGlobalRecords() {
  const now = Date.now();
  if (wcaGlobalRecordsCache.data && wcaGlobalRecordsCache.expiresAt > now) {
    return wcaGlobalRecordsCache.data;
  }
  try {
    const data = await fetchJsonWithTimeout('https://www.worldcubeassociation.org/api/v0/records');
    if (data && data.world_records) {
      wcaGlobalRecordsCache = { data: data.world_records, expiresAt: now + WCA_CACHE_TTL_MS };
      return data.world_records;
    }
  } catch (err) {
    console.warn('WCA official records fetch failed:', err.message);
  }
  return wcaGlobalRecordsCache.data || null;
}

async function resolveWcaPerson(personId) {
  if (!personId || typeof personId !== 'string') {
    return { name: 'Unknown Cuber', country: '' };
  }
  const now = Date.now();
  const cached = wcaPersonCache.get(personId);
  if (cached && cached.expiresAt > now) {
    return cached;
  }

  // Primary: fast GitHub raw CDN mirror (v1 branch)
  try {
    const data = await fetchJsonWithTimeout(
      `${WCA_REST_API_BASE}/persons/${encodeURIComponent(personId)}.json`,
      6000
    );
    if (data && data.name) {
      const profile = {
        name: data.name,
        country: data.country || data.countryIso2 || '',
        expiresAt: now + WCA_PERSON_TTL_MS
      };
      setWcaPersonCache(personId, profile);
      return profile;
    }
  } catch (_) {
    // Fall through to official WCA API
  }

  // Secondary: official WCA API v0
  try {
    const data = await fetchJsonWithTimeout(
      `https://www.worldcubeassociation.org/api/v0/persons/${encodeURIComponent(personId)}`,
      5500
    );
    const person = data && data.person;
    if (person && person.name) {
      const profile = {
        name: person.name,
        country: person.country_iso2 || '',
        expiresAt: now + WCA_PERSON_TTL_MS
      };
      setWcaPersonCache(personId, profile);
      return profile;
    }
  } catch (_) {
    // Leave fallback below
  }

  return cached || { name: personId, country: '' };
}

function normalizeRankItems(rawData) {
  const arr = Array.isArray(rawData)
    ? rawData
    : Array.isArray(rawData?.items)
      ? rawData.items
      : [];
  return arr
    .filter(item => item && item.personId && Number.isFinite(Number(item.best ?? item.value)) && Number(item.best ?? item.value) > 0)
    .slice(0, WCA_TOP_LIMIT);
}

async function buildEventRecordList(eventId, kind, officialWrCs) {
  const categoryLabel = kind === 'single' ? 'Single' : 'Average';
  const wrLabel = kind === 'single' ? 'Single WR' : 'Average WR';
  const url = `${WCA_REST_API_BASE}/rank/world/${kind}/${encodeURIComponent(eventId)}.json`;

  let rawItems = [];
  let fetchedRankList = false;
  try {
    const raw = await fetchJsonWithTimeout(url);
    rawItems = normalizeRankItems(raw);
    fetchedRankList = rawItems.length > 0;
  } catch (err) {
    console.warn(`WCA ${kind} ranking fetch failed for ${eventId}:`, err.message);
  }

  // Resolve top cubers' profiles in parallel with cache reuse
  const uniqueIds = Array.from(new Set(rawItems.map(i => i.personId)));
  const resolvedMap = new Map();
  if (uniqueIds.length > 0) {
    const settled = await Promise.allSettled(uniqueIds.map(id => resolveWcaPerson(id)));
    settled.forEach((result, idx) => {
      const id = uniqueIds[idx];
      resolvedMap.set(
        id,
        result.status === 'fulfilled' ? result.value : { name: id, country: '' }
      );
    });
  }

  const list = rawItems.map((item, idx) => {
    const best = Number(item.best ?? item.value);
    const person = resolvedMap.get(item.personId) || { name: item.personId, country: '' };
    const isWr = Number.isFinite(officialWrCs) && officialWrCs > 0 ? best <= officialWrCs : idx === 0;
    const rankNum = Number(item.rank?.world) > 0 ? Number(item.rank.world) : idx + 1;
    return {
      rank: rankNum,
      personId: item.personId,
      name: person.name,
      country: person.country || '',
      best,
      time: formatWcaCentiseconds(best),
      category: isWr ? wrLabel : categoryLabel,
      competition: isWr ? 'Official WCA World Record' : `World #${rankNum} Ranking`,
      isWorldRecord: isWr
    };
  });

  // Guarantee #1 WR accuracy from official WCA /api/v0/records endpoint
  if (Number.isFinite(officialWrCs) && officialWrCs > 0) {
    if (list.length === 0 || officialWrCs < list[0].best) {
      list.unshift({
        rank: 1,
        personId: 'WCA-WR',
        name: 'Current WCA World Record',
        country: '',
        best: officialWrCs,
        time: formatWcaCentiseconds(officialWrCs),
        category: wrLabel,
        competition: 'Official WCA Records API',
        isWorldRecord: true
      });
    } else if (list[0].best === officialWrCs && !list[0].isWorldRecord) {
      list[0].isWorldRecord = true;
      list[0].category = wrLabel;
      list[0].competition = 'Official WCA World Record';
    }
  }

  const finalList = list.slice(0, WCA_TOP_LIMIT).map((entry, idx) => ({
    ...entry,
    rank: idx === 0 && entry.isWorldRecord ? 1 : entry.rank || idx + 1
  }));

  return { records: finalList, fetchedRankList };
}

function shapeWcaResponse(payload, type) {
  return {
    success: true,
    event: payload.event,
    eventLabel: payload.eventLabel,
    singleRecords: type === 'average' ? [] : payload.singleRecords,
    averageRecords: type === 'single' ? [] : payload.averageRecords,
    updatedAt: payload.updatedAt,
    source: payload.source
  };
}

// @desc    Get cached live WCA World Records (Single & Average Top 15) for a WCA event
// @route   GET /api/community/wca-records?event=333&type=all|single|average
// @access  Private
exports.getWcaRecords = async (req, res) => {
  try {
    const rawEvent = String(req.query.event || '333').trim().toLowerCase();
    const rawType = String(req.query.type || 'all').trim().toLowerCase();

    if (!Object.prototype.hasOwnProperty.call(WCA_EVENT_LABELS, rawEvent)) {
      return res.status(400).json({
        success: false,
        error: `Unsupported WCA event "${rawEvent}". Supported: ${Object.keys(WCA_EVENT_LABELS).join(', ')}`
      });
    }

    const type = rawType === 'single' || rawType === 'average' ? rawType : 'all';
    const now = Date.now();
    const cached = wcaEventCache.get(rawEvent);

    if (cached && cached.expiresAt > now) {
      return res.status(200).json(shapeWcaResponse({ ...cached.data, source: 'cache' }, type));
    }

    const worldRecords = await fetchOfficialGlobalRecords();
    const eventWr = worldRecords ? worldRecords[rawEvent] : null;
    const singleWrCs = eventWr?.single ? Number(eventWr.single) : null;
    const averageWrCs = eventWr?.average ? Number(eventWr.average) : null;

    const [singleRes, averageRes] = await Promise.all([
      buildEventRecordList(rawEvent, 'single', singleWrCs),
      buildEventRecordList(rawEvent, 'average', averageWrCs)
    ]);

    const hasLiveData = singleRes.records.length > 0 || averageRes.records.length > 0;

    if (hasLiveData) {
      const hasFullRankList = singleRes.fetchedRankList || averageRes.fetchedRankList;
      const payload = {
        event: rawEvent,
        eventLabel: WCA_EVENT_LABELS[rawEvent],
        singleRecords: singleRes.records,
        averageRecords: averageRes.records,
        updatedAt: new Date().toISOString(),
        source: hasFullRankList ? 'live' : 'wca-records-only'
      };
      wcaEventCache.set(rawEvent, {
        data: payload,
        expiresAt: now + (hasFullRankList ? WCA_CACHE_TTL_MS : WCA_PARTIAL_CACHE_TTL_MS)
      });
      return res.status(200).json(shapeWcaResponse(payload, type));
    }

    // Fallback 1: stale cache
    if (cached && cached.data) {
      return res.status(200).json(shapeWcaResponse({ ...cached.data, source: 'stale-cache' }, type));
    }

    // Fallback 2: minimal verified snapshot
    const fallback = FALLBACK_WCA_SNAPSHOT[rawEvent];
    if (fallback) {
      return res.status(200).json(shapeWcaResponse({
        event: rawEvent,
        eventLabel: WCA_EVENT_LABELS[rawEvent],
        singleRecords: fallback.singleRecords,
        averageRecords: fallback.averageRecords,
        updatedAt: new Date().toISOString(),
        source: 'fallback'
      }, type));
    }

    return res.status(502).json({
      success: false,
      error: `Unable to fetch live WCA records for ${WCA_EVENT_LABELS[rawEvent]} right now.`
    });
  } catch (error) {
    console.error('getWcaRecords error:', error);
    return res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Report a community post for moderator review
// @route   POST /api/community/posts/:postId/report
// @access  Private
exports.reportPost = async (req, res) => {
  try {
    const { postId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(postId)) {
      return res.status(400).json({ success: false, error: 'Invalid post ID.' });
    }

    const post = await CommunityPost.findById(postId).populate('author', 'username name');
    if (!post || !isVisibleToUser(post, req.user.id)) {
      return res.status(404).json({ success: false, error: 'Post not found.' });
    }
    if (String(post.author?._id || post.author) === String(req.user.id)) {
      return res.status(400).json({ success: false, error: 'You cannot report your own post.' });
    }
    if ((post.reports || []).some((r) => String(r.reporter) === String(req.user.id))) {
      return res.status(409).json({ success: false, error: 'You have already reported this post.' });
    }

    const rawCategory = String(req.body?.category ?? 'vulgar').trim().toLowerCase();
    if (!ALLOWED_REPORT_CATEGORIES.has(rawCategory)) {
      return res.status(400).json({ success: false, error: 'Invalid report category.' });
    }
    const category = rawCategory;
    const reason = String(req.body?.reason || '').trim().slice(0, 500);

    post.reports.push({
      reporter: req.user.id,
      category,
      reason,
      createdAt: new Date()
    });
    const reasons = new Set(Array.isArray(post.flagReasons) ? post.flagReasons : []);
    reasons.add('user_report');
    post.flagReasons = Array.from(reasons);
    if (!post.moderationStatus || post.moderationStatus === 'clean') {
      post.moderationStatus = 'flagged';
    }
    post.reportStatus = 'open';
    await post.save();

    fireCommunityAdminAlert({
      subject: 'Community Post Reported',
      authorHandle: post.author?.username || post.author?.name || 'cuber',
      targetType: 'post',
      severity: post.flagSeverity && post.flagSeverity !== 'none' ? post.flagSeverity : undefined,
      content: post.content,
      alertKey: `report:post:${post._id}`,
      extraLine: `Reported by: @${req.user.username || req.user.name} (${category})${reason ? ` — ${reason}` : ''}`
    });

    return res.status(200).json({ success: true, message: 'Report submitted for moderator review.' });
  } catch (error) {
    return res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Report a community comment for moderator review
// @route   POST /api/community/comments/:commentId/report
// @access  Private
exports.reportComment = async (req, res) => {
  try {
    const { commentId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(commentId)) {
      return res.status(400).json({ success: false, error: 'Invalid comment ID.' });
    }

    const comment = await Comment.findById(commentId).populate('author', 'username name');
    if (!comment || !isVisibleToUser(comment, req.user.id)) {
      return res.status(404).json({ success: false, error: 'Comment not found.' });
    }
    const parentPost = await CommunityPost.findById(comment.post).select('author moderationStatus');
    if (!parentPost || !isVisibleToUser(parentPost, req.user.id)) {
      return res.status(404).json({ success: false, error: 'Comment not found.' });
    }
    if (String(comment.author?._id || comment.author) === String(req.user.id)) {
      return res.status(400).json({ success: false, error: 'You cannot report your own comment.' });
    }
    if ((comment.reports || []).some((r) => String(r.reporter) === String(req.user.id))) {
      return res.status(409).json({ success: false, error: 'You have already reported this comment.' });
    }

    const rawCategory = String(req.body?.category ?? 'vulgar').trim().toLowerCase();
    if (!ALLOWED_REPORT_CATEGORIES.has(rawCategory)) {
      return res.status(400).json({ success: false, error: 'Invalid report category.' });
    }
    const category = rawCategory;
    const reason = String(req.body?.reason || '').trim().slice(0, 500);

    comment.reports.push({
      reporter: req.user.id,
      category,
      reason,
      createdAt: new Date()
    });
    const reasons = new Set(Array.isArray(comment.flagReasons) ? comment.flagReasons : []);
    reasons.add('user_report');
    comment.flagReasons = Array.from(reasons);
    if (!comment.moderationStatus || comment.moderationStatus === 'clean') {
      comment.moderationStatus = 'flagged';
    }
    comment.reportStatus = 'open';
    await comment.save();

    fireCommunityAdminAlert({
      subject: 'Community Comment Reported',
      authorHandle: comment.author?.username || comment.author?.name || 'cuber',
      targetType: 'comment',
      severity: comment.flagSeverity && comment.flagSeverity !== 'none' ? comment.flagSeverity : undefined,
      content: comment.content,
      alertKey: `report:comment:${comment._id}`,
      extraLine: `Reported by: @${req.user.username || req.user.name} (${category})${reason ? ` — ${reason}` : ''}`
    });

    return res.status(200).json({ success: true, message: 'Report submitted for moderator review.' });
  } catch (error) {
    return res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// Lightweight read helper so multiplayer anti-cheat reuses the existing 6-hour WCA cache
exports.getCached3x3SingleWrMs = function getCached3x3SingleWrMs() {
  const fromGlobal = Number(wcaGlobalRecordsCache.data?.['333']?.single);
  if (Number.isFinite(fromGlobal) && fromGlobal > 0) {
    return Math.round(fromGlobal * 10);
  }
  const fromEvent = Number(wcaEventCache.get('333')?.data?.singleRecords?.[0]?.best);
  if (Number.isFinite(fromEvent) && fromEvent > 0) {
    return Math.round(fromEvent * 10);
  }
  return 2510;
};



