const mongoose = require('mongoose');
const Match = require('../models/Match');
const User = require('../models/User');
const SolveHistory = require('../models/SolveHistory');
const Achievement = require('../models/Achievement');
const Notification = require('../models/Notification');
const CubeScan = require('../models/CubeScan');
const LearningProgress = require('../models/LearningProgress');
const UserSettings = require('../models/UserSettings');
const CommunityPost = require('../models/CommunityPost');
const Comment = require('../models/Comment');
const AdminLog = require('../models/AdminLog');
const DeletedAccount = require('../models/DeletedAccount');
const { createNotification } = require('./notificationController');
const { getAdminEmails, isAdminEmail } = require('../utils/adminConfig');
const { getPublicError } = require('../utils/safeError');
const { disconnectUserSockets } = require('../services/multiplayerSocket');

const HAS_REPORT_OR_FLAG = {
  $or: [{ flagged: true }, { 'reports.0': { $exists: true } }]
};

const OPEN_REPORT_FILTER = {
  $and: [HAS_REPORT_OR_FLAG, { reportStatus: { $nin: ['resolved', 'dismissed'] } }]
};

const COMMUNITY_HAS_REPORT_OR_FLAG = {
  $or: [
    { moderationStatus: { $in: ['flagged', 'pending_review', 'removed'] } },
    { 'reports.0': { $exists: true } },
    { reportStatus: { $in: ['open', 'resolved', 'dismissed'] } }
  ]
};

const COMMUNITY_OPEN_REPORT_FILTER = {
  $and: [
    COMMUNITY_HAS_REPORT_OR_FLAG,
    {
      $or: [
        { reportStatus: 'open' },
        {
          moderationStatus: { $in: ['flagged', 'pending_review'] },
          reportStatus: { $nin: ['resolved', 'dismissed'] }
        }
      ]
    }
  ]
};

function nonAdminUserFilter() {
  const admins = getAdminEmails();
  return admins.length > 0 ? { email: { $nin: admins } } : {};
}

function escapeRegex(str) {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function logAdminAction({ req, action, targetType, targetId = '', targetLabel = '', note = '' }) {
  try {
    await AdminLog.create({
      adminEmail: String(req.user?.email || 'admin').toLowerCase(),
      action,
      targetType,
      targetId: String(targetId || ''),
      targetLabel: String(targetLabel || '').slice(0, 120),
      note: String(note || '').trim().slice(0, 500),
      createdAt: new Date()
    });
  } catch (err) {
    console.error('Failed to write AdminLog:', err.message);
  }
}

function normalizeMatchStatus(rawStatus) {
  if (rawStatus === 'resolved') return 'resolved';
  if (rawStatus === 'dismissed') return 'dismissed';
  return 'open';
}

function serializeMatchReport(m) {
  const normalizedStatus = normalizeMatchStatus(m.reportStatus);
  const rawPlayers = Array.isArray(m.players) ? m.players : [];
  const canonicalEloVoided = Boolean(
    m.eloVoided ||
      (m.flagged &&
        rawPlayers.length > 0 &&
        rawPlayers.every((p) => p.eloWithheld || !Number(p.eloDelta || 0)))
  );
  return {
    _id: String(m._id),
    roomCode: m.roomCode,
    mode: m.mode,
    format: m.format,
    status: m.status,
    flagged: Boolean(m.flagged),
    flagReason: m.flagReason || null,
    flagCodes: Array.isArray(m.flagCodes) ? m.flagCodes : [],
    eloVoided: canonicalEloVoided,
    reportStatus: normalizedStatus,
    moderationNote: m.moderationNote || '',
    reviewedAt: m.reviewedAt || null,
    reviewedBy: m.reviewedBy
      ? {
          _id: String(m.reviewedBy._id),
          username: m.reviewedBy.username || m.reviewedBy.name || 'Admin',
          email: m.reviewedBy.email
        }
      : null,
    winnerId: m.winnerId || null,
    createdAt: m.createdAt,
    players: rawPlayers.map((p) => {
      const userObj = p.userId && typeof p.userId === 'object' ? p.userId : null;
      return {
        userId: userObj ? String(userObj._id) : p.userId ? String(p.userId) : null,
        playerKey: p.playerKey || '',
        username: p.username || userObj?.username || 'Player',
        email: userObj?.email || null,
        avatar: p.avatar || userObj?.avatar || '',
        suspended: Boolean(userObj?.suspended),
        wcaId: userObj?.wcaId || null,
        wcaVerified: Boolean(userObj?.wcaVerified),
        wcaStats: userObj?.wcaVerified && userObj?.wcaStats
          ? {
              threeByThreeSingleMs: userObj.wcaStats.threeByThreeSingleMs ?? null,
              threeByThreeAvgMs: userObj.wcaStats.threeByThreeAvgMs ?? null
            }
          : null,
        currentElo: typeof userObj?.elo === 'number' ? userObj.elo : (p.eloAfter ?? 1200),
        isBot: Boolean(p.isBot),
        eloBefore: p.eloBefore ?? 1200,
        eloAfter: p.eloAfter ?? 1200,
        eloDelta: p.eloDelta ?? 0,
        eloWithheld: Boolean(p.eloWithheld || canonicalEloVoided),
        cheatFlags: Array.isArray(p.cheatFlags) ? p.cheatFlags : [],
        roundsWon: p.roundsWon ?? 0,
        bestTimeMs: p.bestTimeMs ?? null,
        avgTimeMs: p.avgTimeMs ?? null
      };
    }),
    reports: (m.reports || []).map((r) => {
      const reporterObj = r.reportedBy && typeof r.reportedBy === 'object' ? r.reportedBy : null;
      return {
        reportedBy: reporterObj
          ? {
              _id: String(reporterObj._id),
              username: reporterObj.username || reporterObj.name || 'User',
              email: reporterObj.email
            }
          : null,
        reason: r.reason || 'Suspicious solve time',
        createdAt: r.createdAt
      };
    }),
    rounds: (m.rounds || []).map((round) => ({
      roundNumber: round.roundNumber,
      scramble: round.scramble || '',
      winnerPlayerId: round.winnerPlayerId || null,
      results: (round.results || []).map((res) => ({
        playerId: res.playerId,
        timeMs: res.timeMs ?? 0,
        penalty: res.penalty || 'NONE',
        effectiveTimeMs: res.effectiveTimeMs ?? null,
        cheatFlags: Array.isArray(res.cheatFlags) ? res.cheatFlags : [],
        serverDriftMs: res.serverDriftMs ?? 0,
        focusLosses: res.focusLosses ?? 0
      }))
    }))
  };
}

// @desc    Platform pulse KPIs + DB/uptime health snapshot (excludes ADMIN_EMAILS from player counts)
// @route   GET /api/admin/pulse
// @access  Private / Admin
exports.getPulse = async (_req, res) => {
  try {
    const playerFilter = nonAdminUserFilter();
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [
      totalUsers,
      newUsersLast7d,
      verifiedUsers,
      wcaVerifiedUsers,
      suspendedUsers,
      totalSolves,
      totalMatches,
      matchesToday,
      communityPostsCount,
      openMatchReports,
      openFlaggedPosts,
      openFlaggedComments
    ] = await Promise.all([
      User.countDocuments(playerFilter),
      User.countDocuments({
        ...playerFilter,
        $or: [{ created_at: { $gte: sevenDaysAgo } }, { createdAt: { $gte: sevenDaysAgo } }]
      }),
      User.countDocuments({ ...playerFilter, emailVerified: true }),
      User.countDocuments({ ...playerFilter, wcaVerified: true }),
      User.countDocuments({ ...playerFilter, suspended: true }),
      SolveHistory.countDocuments({ isDeleted: { $ne: true } }),
      Match.countDocuments({}),
      Match.countDocuments({ createdAt: { $gte: startOfToday } }),
      CommunityPost.countDocuments({ moderationStatus: { $ne: 'removed' } }),
      Match.countDocuments(OPEN_REPORT_FILTER),
      CommunityPost.countDocuments(COMMUNITY_OPEN_REPORT_FILTER),
      Comment.countDocuments(COMMUNITY_OPEN_REPORT_FILTER)
    ]);

    const openCommunityReports = openFlaggedPosts + openFlaggedComments;
    const openReports = openMatchReports + openCommunityReports;

    const dbConnected = mongoose.connection.readyState === 1;

    return res.status(200).json({
      success: true,
      data: {
        totalUsers,
        newUsersLast7d,
        verifiedUsers,
        wcaVerifiedUsers,
        suspendedUsers,
        totalSolves,
        totalMatches,
        matchesToday,
        communityPostsCount,
        openReports,
        openMatchReports,
        openCommunityReports,
        db: dbConnected ? 'connected' : 'disconnected',
        uptimeSec: Math.floor(process.uptime()),
        checkedAt: new Date().toISOString()
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: getPublicError(err) });
  }
};

// @desc    List reported and auto-flagged matches with status filter & round breakdown
// @route   GET /api/admin/reports?status=open|resolved|dismissed|all&q=
// @access  Private / Admin
exports.getReports = async (req, res) => {
  try {
    const rawStatus = String(req.query.status || '').toLowerCase().trim();
    const includeDismissedLegacy = String(req.query.includeDismissed || '').toLowerCase() === 'true';
    const statusFilter = rawStatus || (includeDismissedLegacy ? 'all' : 'open');
    const q = String(req.query.q || '').trim().slice(0, 100);

    let matchQuery;
    if (statusFilter === 'resolved') {
      matchQuery = { $and: [HAS_REPORT_OR_FLAG, { reportStatus: 'resolved' }] };
    } else if (statusFilter === 'dismissed') {
      matchQuery = { $and: [HAS_REPORT_OR_FLAG, { reportStatus: 'dismissed' }] };
    } else if (statusFilter === 'all') {
      matchQuery = HAS_REPORT_OR_FLAG;
    } else {
      matchQuery = OPEN_REPORT_FILTER;
    }

    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      const searchOr = [{ roomCode: rx }, { 'players.username': rx }];
      if (mongoose.Types.ObjectId.isValid(q)) {
        searchOr.push({ _id: new mongoose.Types.ObjectId(q) });
      }
      matchQuery = { $and: [matchQuery, { $or: searchOr }] };
    }

    const [matches, openCount, resolvedCount, dismissedCount, allCount] = await Promise.all([
      Match.find(matchQuery)
        .populate('reports.reportedBy', 'username name email')
        .populate(
          'players.userId',
          'username name email avatar suspended elo multiplayerWins multiplayerLosses wcaId wcaVerified wcaStats'
        )
        .populate('reviewedBy', 'username name email')
        .sort({ createdAt: -1 })
        .limit(100)
        .lean(),
      Match.countDocuments(OPEN_REPORT_FILTER),
      Match.countDocuments({ $and: [HAS_REPORT_OR_FLAG, { reportStatus: 'resolved' }] }),
      Match.countDocuments({ $and: [HAS_REPORT_OR_FLAG, { reportStatus: 'dismissed' }] }),
      Match.countDocuments(HAS_REPORT_OR_FLAG)
    ]);

    return res.status(200).json({
      success: true,
      data: matches.map(serializeMatchReport),
      counts: {
        open: openCount,
        resolved: resolvedCount,
        dismissed: dismissedCount,
        all: allCount
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: getPublicError(err) });
  }
};

// @desc    Update report status (open / resolved / dismissed) with optional moderation note
// @route   PATCH /api/admin/matches/:id/status
// @access  Private / Admin
exports.updateMatchReportStatus = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, error: 'Invalid match ID.' });
    }

    const status = String(req.body?.status || '').toLowerCase().trim();
    if (!['open', 'resolved', 'dismissed'].includes(status)) {
      return res.status(400).json({
        success: false,
        error: 'Status must be open, resolved, or dismissed.'
      });
    }

    const hasNoteField = req.body && Object.prototype.hasOwnProperty.call(req.body, 'note');
    const note = hasNoteField ? String(req.body.note || '').trim().slice(0, 500) : undefined;

    const match = await Match.findById(id);
    if (!match) {
      return res.status(404).json({ success: false, error: 'Match not found.' });
    }

    match.reportStatus = status;
    if (note !== undefined) {
      match.moderationNote = note;
    }
    if (status === 'open') {
      match.reviewedAt = null;
      match.reviewedBy = null;
    } else {
      match.reviewedAt = new Date();
      match.reviewedBy = req.user._id;
    }
    await match.save();

    const actionMap = {
      resolved: 'report_resolved',
      dismissed: 'report_dismissed',
      open: 'report_reopened'
    };

    await logAdminAction({
      req,
      action: actionMap[status],
      targetType: 'match',
      targetId: match._id,
      targetLabel: `Room ${match.roomCode}`,
      note: note ?? match.moderationNote ?? ''
    });

    return res.status(200).json({
      success: true,
      data: {
        matchId: String(match._id),
        reportStatus: match.reportStatus,
        moderationNote: match.moderationNote || '',
        reviewedAt: match.reviewedAt
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: getPublicError(err) });
  }
};

// @desc    Legacy dismiss alias (sets reportStatus to dismissed)
// @route   POST /api/admin/matches/:id/dismiss
// @access  Private / Admin
exports.dismissMatchReport = async (req, res) => {
  req.body = { ...(req.body || {}), status: 'dismissed' };
  return exports.updateMatchReportStatus(req, res);
};

// @desc    Idempotently void Ranked match Elo deltas
// @route   POST /api/admin/matches/:id/void-elo
// @access  Private / Admin
exports.voidMatchElo = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, error: 'Invalid match ID.' });
    }

    const match = await Match.findById(id);
    if (!match) {
      return res.status(404).json({ success: false, error: 'Match not found.' });
    }
    if (match.mode !== 'ranked') {
      return res.status(400).json({ success: false, error: 'Only Ranked matches can have Elo voided.' });
    }

    const alreadyVoided = Boolean(match.eloVoided);
    const reversedPlayers = [];

    if (!alreadyVoided) {
      for (const p of match.players || []) {
        if (p.isBot || !p.userId) continue;

        const appliedDelta = Number(p.eloDelta || 0);
        if (!p.eloWithheld) {
          const userDoc = await User.findById(p.userId);
          if (userDoc) {
            if (appliedDelta !== 0) {
              userDoc.elo = Math.max(100, (userDoc.elo ?? 1200) - appliedDelta);
            }
            if (match.winnerId) {
              const wasWinner = String(p.playerKey) === String(match.winnerId);
              if (wasWinner && (userDoc.multiplayerWins || 0) > 0) {
                userDoc.multiplayerWins = Math.max(0, (userDoc.multiplayerWins || 0) - 1);
              } else if (!wasWinner && (userDoc.multiplayerLosses || 0) > 0) {
                userDoc.multiplayerLosses = Math.max(0, (userDoc.multiplayerLosses || 0) - 1);
              }
            }
            await userDoc.save();
            reversedPlayers.push({
              userId: String(userDoc._id),
              username: userDoc.username || userDoc.name,
              deltaReversed: -appliedDelta,
              newElo: userDoc.elo
            });
          }
          p.eloWithheld = true;
        }
      }
    }

    match.flagged = true;
    match.eloVoided = true;
    if (req.body?.resolve === true) {
      match.reportStatus = 'resolved';
    }
    if (req.body?.note) {
      match.moderationNote = String(req.body.note).trim().slice(0, 500);
    }
    match.reviewedAt = new Date();
    match.reviewedBy = req.user._id;
    await match.save();

    if (!alreadyVoided) {
      for (const p of match.players || []) {
        if (p.isBot || !p.userId) continue;
        await createNotification({
          recipient: p.userId,
          type: 'rank_tier',
          title: 'Ranked Match Reviewed',
          content: 'A moderator reviewed this Ranked match and voided its rating impact.',
          dedupeKey: `admin_void:${String(match._id)}:${String(p.userId)}`,
          route: '/multiplayer',
          unread: true
        });
      }

      await logAdminAction({
        req,
        action: 'elo_voided',
        targetType: 'match',
        targetId: match._id,
        targetLabel: `Room ${match.roomCode}`,
        note: req.body?.note ? String(req.body.note) : `Reversed ${reversedPlayers.length} player rating(s)`
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        matchId: String(match._id),
        alreadyVoided,
        eloVoided: true,
        reportStatus: normalizeMatchStatus(match.reportStatus),
        reversedPlayers
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: getPublicError(err) });
  }
};

// @desc    Search & filter non-admin users with solve counts
// @route   GET /api/admin/users?q=&filter=all|wca|no_wca|email_pending|suspended|deleted&page=1&limit=20
// @access  Private / Admin
exports.getUsers = async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 100);
    const filterKey = String(req.query.filter || 'all').toLowerCase().trim();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.max(1, Math.min(50, Number(req.query.limit) || 20));

    if (filterKey === 'deleted') {
      const delClauses = [];
      if (q) {
        const rx = new RegExp(escapeRegex(q), 'i');
        delClauses.push({
          $or: [{ username: rx }, { name: rx }, { email: rx }, { wcaId: rx }]
        });
      }
      const delQuery = delClauses.length === 0 ? {} : delClauses.length === 1 ? delClauses[0] : { $and: delClauses };

      const [total, deletedRows] = await Promise.all([
        DeletedAccount.countDocuments(delQuery),
        DeletedAccount.find(delQuery)
          .sort({ deletedAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean()
      ]);

      return res.status(200).json({
        success: true,
        data: deletedRows.map((d) => ({
          _id: String(d._id),
          name: d.name || d.username || 'Deleted User',
          username: d.username || '',
          email: d.email || '',
          avatar: d.avatar || '',
          emailVerified: false,
          googleLinked: Boolean(d.googleLinked),
          hasPassword: d.hasPassword !== false,
          wcaId: d.wcaId || null,
          wcaVerified: Boolean(d.wcaVerified),
          wcaStats: null,
          elo: d.elo ?? 1200,
          wins: d.wins || 0,
          losses: d.losses || 0,
          streak: 0,
          suspended: false,
          suspendedReason: null,
          suspendedAt: null,
          solvesCount: d.solvesCount || 0,
          createdAt: d.joinedAt || null,
          lastLoginAt: d.lastLoginAt || null,
          deleted: true,
          deletedAt: d.deletedAt || null,
          deletedBy: d.deletedBy || 'self',
          deletedByEmail: d.deletedByEmail || null
        })),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit))
        }
      });
    }

    const clauses = [nonAdminUserFilter()];

    if (filterKey === 'wca') {
      clauses.push({ wcaVerified: true });
    } else if (filterKey === 'no_wca') {
      clauses.push({ wcaVerified: { $ne: true } });
    } else if (filterKey === 'email_pending' || filterKey === 'unverified') {
      clauses.push({ emailVerified: { $ne: true } });
    } else if (filterKey === 'verified') {
      clauses.push({ emailVerified: true });
    } else if (filterKey === 'suspended') {
      clauses.push({ suspended: true });
    }

    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      clauses.push({
        $or: [{ username: rx }, { name: rx }, { email: rx }, { wcaId: rx }]
      });
    }

    const query = clauses.length === 1 ? clauses[0] : { $and: clauses };

    const [total, users] = await Promise.all([
      User.countDocuments(query),
      User.find(query)
        .select(
          'name username email avatar emailVerified googleId hasPassword wcaId wcaVerified wcaStats elo multiplayerWins multiplayerLosses multiplayerStreak suspended suspendedReason suspendedAt created_at lastLoginAt'
        )
        .sort({ created_at: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean()
    ]);

    const userIds = users.map((u) => u._id);
    const solveAgg =
      userIds.length > 0
        ? await SolveHistory.aggregate([
            { $match: { user: { $in: userIds }, isDeleted: { $ne: true } } },
            { $group: { _id: '$user', count: { $sum: 1 } } }
          ])
        : [];
    const solveCountMap = new Map(solveAgg.map((row) => [String(row._id), row.count]));

    return res.status(200).json({
      success: true,
      data: users.map((u) => ({
        _id: String(u._id),
        name: u.name || u.username || 'User',
        username: u.username || '',
        email: u.email,
        avatar: u.avatar || '',
        emailVerified: Boolean(u.emailVerified),
        googleLinked: Boolean(u.googleId),
        hasPassword: u.hasPassword !== false,
        wcaId: u.wcaId || null,
        wcaVerified: Boolean(u.wcaVerified),
        wcaStats: u.wcaVerified && u.wcaStats
          ? {
              threeByThreeSingleMs: u.wcaStats.threeByThreeSingleMs ?? null,
              threeByThreeAvgMs: u.wcaStats.threeByThreeAvgMs ?? null
            }
          : null,
        elo: u.elo ?? 1200,
        wins: u.multiplayerWins || 0,
        losses: u.multiplayerLosses || 0,
        streak: u.multiplayerStreak || 0,
        suspended: Boolean(u.suspended),
        suspendedReason: u.suspendedReason || null,
        suspendedAt: u.suspendedAt || null,
        solvesCount: solveCountMap.get(String(u._id)) || 0,
        createdAt: u.created_at || null,
        lastLoginAt: u.lastLoginAt || null
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit))
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: getPublicError(err) });
  }
};

// @desc    Suspend or unsuspend a user account
// @route   POST /api/admin/users/:id/suspend
// @access  Private / Admin
exports.suspendUser = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, error: 'Invalid user ID.' });
    }

    if (String(id) === String(req.user._id)) {
      return res.status(400).json({
        success: false,
        error: 'You cannot suspend your own administrator account.'
      });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found.' });
    }
    if (isAdminEmail(user.email)) {
      return res.status(400).json({
        success: false,
        error: 'Administrator accounts cannot be suspended.'
      });
    }

    const shouldSuspend = Boolean(req.body?.suspended);
    const reason = String(req.body?.reason || '').trim().slice(0, 240);

    user.suspended = shouldSuspend;
    user.suspendedReason = shouldSuspend ? reason || 'Suspended by moderator' : null;
    user.suspendedAt = shouldSuspend ? new Date() : null;
    await user.save();

    if (shouldSuspend) {
      disconnectUserSockets(user._id, 'ACCOUNT_SUSPENDED');
    }

    await logAdminAction({
      req,
      action: shouldSuspend ? 'user_suspended' : 'user_unsuspended',
      targetType: 'user',
      targetId: user._id,
      targetLabel: `@${user.username || user.name} (${user.email})`,
      note: shouldSuspend ? user.suspendedReason : 'Account restored'
    });

    return res.status(200).json({
      success: true,
      data: {
        userId: String(user._id),
        username: user.username || user.name,
        suspended: user.suspended,
        suspendedReason: user.suspendedReason,
        suspendedAt: user.suspendedAt
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: getPublicError(err) });
  }
};

// @desc    Manually verify a user's email & clear stale OTP state
// @route   POST /api/admin/users/:id/verify-email
// @access  Private / Admin
exports.verifyUserEmail = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, error: 'Invalid user ID.' });
    }

    const user = await User.findById(id).select(
      '+emailOtpHash +emailOtpExpiresAt +emailOtpAttempts +emailOtpLastSentAt'
    );
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found.' });
    }

    user.emailVerified = true;
    user.emailOtpHash = undefined;
    user.emailOtpExpiresAt = undefined;
    user.emailOtpAttempts = 0;
    user.emailOtpLastSentAt = undefined;
    await user.save();

    await logAdminAction({
      req,
      action: 'user_email_verified',
      targetType: 'user',
      targetId: user._id,
      targetLabel: `@${user.username || user.name} (${user.email})`,
      note: 'Manually verified by admin'
    });

    return res.status(200).json({
      success: true,
      data: { userId: String(user._id), emailVerified: true }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: getPublicError(err) });
  }
};

// @desc    Reset a user's Multiplayer Elo back to 1200 (0W-0L)
// @route   POST /api/admin/users/:id/reset-elo
// @access  Private / Admin
exports.resetUserElo = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, error: 'Invalid user ID.' });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found.' });
    }
    if (isAdminEmail(user.email)) {
      return res.status(400).json({ success: false, error: 'Cannot reset an admin account.' });
    }

    const prevElo = user.elo ?? 1200;
    user.elo = 1200;
    user.bestElo = 1200;
    user.multiplayerWins = 0;
    user.multiplayerLosses = 0;
    user.multiplayerStreak = 0;
    await user.save();

    await logAdminAction({
      req,
      action: 'user_elo_reset',
      targetType: 'user',
      targetId: user._id,
      targetLabel: `@${user.username || user.name}`,
      note: `Reset Elo from ${prevElo} to 1200 (0W-0L)`
    });

    return res.status(200).json({
      success: true,
      data: { userId: String(user._id), elo: 1200, wins: 0, losses: 0, streak: 0 }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: getPublicError(err) });
  }
};

// @desc    Permanently delete a non-admin user and associated records
// @route   DELETE /api/admin/users/:id
// @access  Private / Admin
exports.deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, error: 'Invalid user ID.' });
    }
    if (String(id) === String(req.user._id)) {
      return res.status(400).json({ success: false, error: 'You cannot delete your own admin account.' });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found.' });
    }
    if (isAdminEmail(user.email)) {
      return res.status(400).json({ success: false, error: 'Administrator accounts cannot be deleted.' });
    }

    const uid = user._id;
    const label = `@${user.username || user.name} (${user.email})`;

    const userPosts = await CommunityPost.find({ author: uid }).select('_id').lean();
    const postIds = userPosts.map((p) => p._id);

    try {
      const solvesCount = await SolveHistory.countDocuments({ user: uid, isDeleted: { $ne: true } });
      await DeletedAccount.create({
        originalUserId: String(uid),
        name: user.name || user.username || 'User',
        username: user.username || '',
        email: user.email || '',
        avatar: user.avatar || '',
        googleLinked: Boolean(user.googleId),
        hasPassword: user.hasPassword !== false,
        wcaId: user.wcaId || null,
        wcaVerified: Boolean(user.wcaVerified),
        elo: user.elo ?? 1200,
        wins: user.multiplayerWins || 0,
        losses: user.multiplayerLosses || 0,
        solvesCount,
        joinedAt: user.created_at || user.createdAt || null,
        lastLoginAt: user.lastLoginAt || null,
        deletedAt: new Date(),
        deletedBy: 'admin',
        deletedByEmail: req.user?.email || null
      });
    } catch (archiveErr) {
      console.error('Failed to archive deleted account snapshot:', archiveErr?.message || archiveErr);
    }

    await Promise.all([
      SolveHistory.deleteMany({ user: uid }),
      Achievement.deleteMany({ user: uid }),
      CubeScan.deleteMany({ user: uid }),
      LearningProgress.deleteMany({ user: uid }),
      UserSettings.deleteMany({ user: uid }),
      Notification.deleteMany({ $or: [{ recipient: uid }, { user: uid }, { sender: uid }] }),
      Comment.deleteMany({
        $or: [{ author: uid }, ...(postIds.length > 0 ? [{ post: { $in: postIds } }] : [])]
      }),
      CommunityPost.deleteMany({ author: uid }),
      User.updateMany({ friends: uid }, { $pull: { friends: uid } }),
      CommunityPost.updateMany({ likedBy: uid }, { $pull: { likedBy: uid } }),
      Comment.updateMany({ likedBy: uid }, { $pull: { likedBy: uid } })
    ]);

    await User.deleteOne({ _id: uid });
    disconnectUserSockets(uid, 'ACCOUNT_DELETED');

    await logAdminAction({
      req,
      action: 'user_deleted',
      targetType: 'user',
      targetId: uid,
      targetLabel: label,
      note: 'User and associated content permanently removed'
    });

    return res.status(200).json({
      success: true,
      data: { userId: String(uid), deleted: true }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: getPublicError(err) });
  }
};

// @desc    List recent community posts for moderation
// @route   GET /api/admin/community/posts?q=&limit=30
// @access  Private / Admin
exports.getCommunityPosts = async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 100);
    const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 30));

    let query = {};
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      const matchingUsers = await User.find({
        $or: [{ username: rx }, { name: rx }, { email: rx }]
      })
        .select('_id')
        .lean();
      const authorIds = matchingUsers.map((u) => u._id);
      query = {
        $or: [{ content: rx }, ...(authorIds.length > 0 ? [{ author: { $in: authorIds } }] : [])]
      };
    }

    const posts = await CommunityPost.find(query)
      .populate('author', 'name username email avatar wcaId wcaVerified wcaStats suspended')
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    const postIds = posts.map((p) => p._id);
    const commentAgg =
      postIds.length > 0
        ? await Comment.aggregate([
            { $match: { post: { $in: postIds } } },
            { $group: { _id: '$post', count: { $sum: 1 } } }
          ])
        : [];
    const commentMap = new Map(commentAgg.map((r) => [String(r._id), r.count]));

    return res.status(200).json({
      success: true,
      data: posts.map((p) => {
        const author = p.author && typeof p.author === 'object' ? p.author : null;
        return {
          _id: String(p._id),
          type: p.type || 'discussion',
          content: p.content || '',
          isPB: Boolean(p.isPB),
          likes: p.likes || 0,
          commentsCount: commentMap.get(String(p._id)) || 0,
          solveData: p.solveData || null,
          createdAt: p.createdAt,
          author: author
            ? {
                _id: String(author._id),
                name: author.name || author.username || 'User',
                username: author.username || '',
                email: author.email || '',
                avatar: author.avatar || '',
                wcaId: author.wcaId || null,
                wcaVerified: Boolean(author.wcaVerified),
                suspended: Boolean(author.suspended),
                isAdmin: isAdminEmail(author.email)
              }
            : null
        };
      })
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: getPublicError(err) });
  }
};

// @desc    Hard-delete a community post and its comments/notifications
// @route   DELETE /api/admin/community/posts/:id
// @access  Private / Admin
exports.deleteCommunityPost = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, error: 'Invalid post ID.' });
    }

    const post = await CommunityPost.findById(id).populate('author', 'username email');
    if (!post) {
      return res.status(404).json({ success: false, error: 'Post not found.' });
    }

    const snippet = String(post.content || '').slice(0, 60);
    const authorLabel = post.author?.username ? `@${post.author.username}` : 'unknown';

    await Promise.all([
      Comment.deleteMany({ post: post._id }),
      Notification.deleteMany({ post: post._id }),
      CommunityPost.deleteOne({ _id: post._id })
    ]);

    await logAdminAction({
      req,
      action: 'post_deleted',
      targetType: 'post',
      targetId: post._id,
      targetLabel: `Post by ${authorLabel}`,
      note: snippet
    });

    return res.status(200).json({
      success: true,
      data: { postId: String(post._id), deleted: true }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: getPublicError(err) });
  }
};

// @desc    Get comments on a community post
// @route   GET /api/admin/community/posts/:id/comments
// @access  Private / Admin
exports.getPostComments = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, error: 'Invalid post ID.' });
    }

    const comments = await Comment.find({ post: id })
      .populate('author', 'name username email avatar wcaId wcaVerified suspended')
      .sort({ createdAt: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: comments.map((c) => {
        const author = c.author && typeof c.author === 'object' ? c.author : null;
        return {
          _id: String(c._id),
          postId: String(c.post),
          content: c.content || '',
          likes: c.likes || 0,
          createdAt: c.createdAt,
          author: author
            ? {
                _id: String(author._id),
                name: author.name || author.username || 'User',
                username: author.username || '',
                email: author.email || '',
                avatar: author.avatar || '',
                suspended: Boolean(author.suspended),
                isAdmin: isAdminEmail(author.email)
              }
            : null
        };
      })
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: getPublicError(err) });
  }
};

// @desc    Hard-delete a community comment (and any replies)
// @route   DELETE /api/admin/community/comments/:id
// @access  Private / Admin
exports.deleteCommunityComment = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, error: 'Invalid comment ID.' });
    }

    const comment = await Comment.findById(id).populate('author', 'username');
    if (!comment) {
      return res.status(404).json({ success: false, error: 'Comment not found.' });
    }

    const childComments = await Comment.find({ parentId: comment._id }).select('_id').lean();
    const idsToDelete = [comment._id, ...childComments.map((c) => c._id)];

    await Promise.all([
      Comment.deleteMany({ _id: { $in: idsToDelete } }),
      Notification.deleteMany({ comment: { $in: idsToDelete } })
    ]);

    await logAdminAction({
      req,
      action: 'comment_deleted',
      targetType: 'comment',
      targetId: comment._id,
      targetLabel: `Comment by @${comment.author?.username || 'unknown'}`,
      note: String(comment.content || '').slice(0, 60)
    });

    return res.status(200).json({
      success: true,
      data: { commentId: String(comment._id), deletedCount: idsToDelete.length }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: getPublicError(err) });
  }
};

// @desc    List auto-flagged, pending_review, and user-reported Community posts & comments
// @route   GET /api/admin/reports/community?status=open|resolved|dismissed|all&q=
// @access  Private / Admin
exports.getCommunityReports = async (req, res) => {
  try {
    const rawStatus = String(req.query.status || 'open').trim().toLowerCase();
    const q = String(req.query.q || '').trim().slice(0, 100);

    let statusFilter;
    if (rawStatus === 'resolved') {
      statusFilter = { $and: [COMMUNITY_HAS_REPORT_OR_FLAG, { reportStatus: 'resolved' }] };
    } else if (rawStatus === 'dismissed') {
      statusFilter = { $and: [COMMUNITY_HAS_REPORT_OR_FLAG, { reportStatus: 'dismissed' }] };
    } else if (rawStatus === 'all') {
      statusFilter = COMMUNITY_HAS_REPORT_OR_FLAG;
    } else {
      statusFilter = COMMUNITY_OPEN_REPORT_FILTER;
    }

    const searchClauses = [];
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      const matchingUsers = await User.find({
        $or: [{ username: rx }, { name: rx }, { email: rx }]
      })
        .select('_id')
        .lean();
      const authorIds = matchingUsers.map((u) => u._id);
      searchClauses.push({ content: rx });
      if (authorIds.length > 0) searchClauses.push({ author: { $in: authorIds } });
    }

    const finalFilter =
      searchClauses.length > 0 ? { $and: [statusFilter, { $or: searchClauses }] } : statusFilter;

    const [
      posts,
      comments,
      openPosts, openComments,
      resolvedPosts, resolvedComments,
      dismissedPosts, dismissedComments,
      allPosts, allComments
    ] = await Promise.all([
      CommunityPost.find(finalFilter)
        .select('+flaggedTerms')
        .populate('author', 'name username email avatar suspended wcaId wcaVerified')
        .populate('reports.reporter', 'name username email')
        .populate('reviewedBy', 'name username')
        .sort({ createdAt: -1 })
        .limit(80)
        .lean(),
      Comment.find(finalFilter)
        .select('+flaggedTerms')
        .populate('author', 'name username email avatar suspended wcaId wcaVerified')
        .populate('reports.reporter', 'name username email')
        .populate('reviewedBy', 'name username')
        .sort({ createdAt: -1 })
        .limit(80)
        .lean(),
      CommunityPost.countDocuments(COMMUNITY_OPEN_REPORT_FILTER),
      Comment.countDocuments(COMMUNITY_OPEN_REPORT_FILTER),
      CommunityPost.countDocuments({ $and: [COMMUNITY_HAS_REPORT_OR_FLAG, { reportStatus: 'resolved' }] }),
      Comment.countDocuments({ $and: [COMMUNITY_HAS_REPORT_OR_FLAG, { reportStatus: 'resolved' }] }),
      CommunityPost.countDocuments({ $and: [COMMUNITY_HAS_REPORT_OR_FLAG, { reportStatus: 'dismissed' }] }),
      Comment.countDocuments({ $and: [COMMUNITY_HAS_REPORT_OR_FLAG, { reportStatus: 'dismissed' }] }),
      CommunityPost.countDocuments(COMMUNITY_HAS_REPORT_OR_FLAG),
      Comment.countDocuments(COMMUNITY_HAS_REPORT_OR_FLAG)
    ]);

    const serialize = (doc, targetType) => {
      if (!doc || typeof doc !== 'object') return null;
      const author = doc.author && typeof doc.author === 'object' ? doc.author : null;
      const reviewer = doc.reviewedBy && typeof doc.reviewedBy === 'object' ? doc.reviewedBy : null;
      const rawReports = Array.isArray(doc.reports) ? doc.reports : [];
      return {
        _id: doc._id ? String(doc._id) : '',
        targetType,
        parentPostId: targetType === 'comment' && doc.post ? String(doc.post) : null,
        content: typeof doc.content === 'string' ? doc.content : '',
        moderationStatus: doc.moderationStatus || 'clean',
        autoFlagged: Boolean(doc.autoFlagged),
        flagSeverity: doc.flagSeverity || 'none',
        flagReasons: Array.isArray(doc.flagReasons) ? doc.flagReasons : [],
        flaggedTerms: Array.isArray(doc.flaggedTerms) ? doc.flaggedTerms : [],
        reportStatus: doc.reportStatus || 'open',
        moderationNote: typeof doc.moderationNote === 'string' ? doc.moderationNote : '',
        reviewedAt: doc.reviewedAt || null,
        reviewedBy: reviewer && reviewer._id
          ? { _id: String(reviewer._id), username: reviewer.username || reviewer.name || 'Admin' }
          : null,
        createdAt: doc.createdAt || null,
        author: author && author._id
          ? {
              _id: String(author._id),
              name: author.name || author.username || 'User',
              username: author.username || '',
              email: author.email || '',
              avatar: author.avatar || '',
              suspended: Boolean(author.suspended),
              wcaId: author.wcaId || null,
              wcaVerified: Boolean(author.wcaVerified),
              isAdmin: isAdminEmail(author.email)
            }
          : null,
        reports: rawReports
          .filter((r) => r && typeof r === 'object')
          .map((r) => {
            const rep = r.reporter && typeof r.reporter === 'object' ? r.reporter : null;
            return {
              reporter: rep && rep._id
                ? {
                    _id: String(rep._id),
                    username: rep.username || rep.name || 'User',
                    email: rep.email || ''
                  }
                : null,
              category: r.category || 'vulgar',
              reason: typeof r.reason === 'string' ? r.reason : '',
              createdAt: r.createdAt || null
            };
          })
      };
    };

    const items = [
      ...posts.map((p) => serialize(p, 'post')),
      ...comments.map((c) => serialize(c, 'comment'))
    ]
      .filter(Boolean)
      .sort((a, b) => {
        const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0);
      });

    return res.status(200).json({
      success: true,
      data: items,
      counts: {
        open: openPosts + openComments,
        resolved: resolvedPosts + resolvedComments,
        dismissed: dismissedPosts + dismissedComments,
        all: allPosts + allComments
      }
    });
  } catch (err) {
    console.error('getCommunityReports error:', err?.name || 'Error', err?.message || err);
    return res.status(500).json({ success: false, error: getPublicError(err) });
  }
};

// @desc    Approve, dismiss, or remove a flagged/reported Community post or comment
// @route   PATCH /api/admin/reports/community/:targetType/:targetId
// @access  Private / Admin
exports.moderateCommunityReport = async (req, res) => {
  try {
    const targetType = String(req.params.targetType || '').trim().toLowerCase();
    const { targetId } = req.params;
    const action = String(req.body?.action || '').trim().toLowerCase();
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 500) : '';

    if (targetType !== 'post' && targetType !== 'comment') {
      return res.status(400).json({ success: false, error: 'targetType must be post or comment.' });
    }
    if (!mongoose.Types.ObjectId.isValid(targetId)) {
      return res.status(400).json({ success: false, error: 'Invalid target ID.' });
    }
    if (!['approve', 'dismiss', 'remove'].includes(action)) {
      return res.status(400).json({ success: false, error: 'Action must be approve, dismiss, or remove.' });
    }

    const Model = targetType === 'post' ? CommunityPost : Comment;
    const doc = await Model.findById(targetId).populate('author', 'username name');
    if (!doc) {
      return res.status(404).json({ success: false, error: `${targetType === 'post' ? 'Post' : 'Comment'} not found.` });
    }

    const currentStatus = doc.moderationStatus || 'clean';
    if (currentStatus === 'pending_review' && action === 'dismiss') {
      return res.status(400).json({
        success: false,
        error: 'Held items awaiting review cannot be dismissed. Choose Approve & Publish or Remove.'
      });
    }
    if (currentStatus === 'flagged' && action === 'approve') {
      return res.status(400).json({
        success: false,
        error: 'Flagged items are already visible. Choose Dismiss Report or Remove.'
      });
    }
    if (currentStatus !== 'pending_review' && action === 'approve') {
      return res.status(400).json({
        success: false,
        error: 'Only held items awaiting review can be approved and published.'
      });
    }
    if (currentStatus !== 'flagged' && action === 'dismiss') {
      return res.status(400).json({
        success: false,
        error: 'Only flagged items can be dismissed.'
      });
    }
    if (currentStatus === 'removed' && action === 'remove') {
      return res.status(400).json({
        success: false,
        error: 'This item has already been removed.'
      });
    }

    const wasPending = currentStatus === 'pending_review';
    const labelPrefix = targetType === 'post' ? 'Post' : 'Comment';
    const authorId = doc.author?._id || doc.author;

    if (action === 'approve') {
      doc.moderationStatus = 'clean';
      doc.reportStatus = 'resolved';
    } else if (action === 'dismiss') {
      doc.moderationStatus = 'clean';
      doc.reportStatus = 'dismissed';
    } else {
      doc.moderationStatus = 'removed';
      doc.reportStatus = 'resolved';
    }
    if (note) doc.moderationNote = note;
    doc.reviewedBy = req.user.id;
    doc.reviewedAt = new Date();
    await doc.save();

    if (action === 'approve' && wasPending && authorId) {
      await createNotification({
        recipient: authorId,
        type: 'moderation',
        title: `${labelPrefix} Approved`,
        content: `Your ${targetType} is now visible to the Cubora community.`,
        dedupeKey: `mod:approve:${targetType}:${doc._id}`,
        route: '/community',
        post: targetType === 'post' ? doc._id : doc.post,
        ...(targetType === 'comment' ? { comment: doc._id } : {})
      });
    } else if (action === 'remove' && authorId) {
      await createNotification({
        recipient: authorId,
        type: 'moderation',
        title: `${labelPrefix} Removed`,
        content: `Your ${targetType} was removed after moderator review for violating community guidelines.`,
        dedupeKey: `mod:remove:${targetType}:${doc._id}`,
        route: '/community'
      });
    }

    const actionMap = {
      approve: 'community_approved',
      dismiss: 'community_dismissed',
      remove: 'community_removed'
    };

    await logAdminAction({
      req,
      action: actionMap[action],
      targetType,
      targetId: doc._id,
      targetLabel: `${labelPrefix} by @${doc.author?.username || doc.author?.name || 'unknown'}`,
      note: note || String(doc.content || '').slice(0, 60)
    });

    return res.status(200).json({
      success: true,
      data: {
        _id: String(doc._id),
        targetType,
        moderationStatus: doc.moderationStatus,
        reportStatus: doc.reportStatus,
        moderationNote: doc.moderationNote || '',
        reviewedAt: doc.reviewedAt
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: getPublicError(err) });
  }
};

// @desc    List newest moderation audit log entries
// @route   GET /api/admin/logs?limit=30
// @access  Private / Admin
exports.getAdminLogs = async (req, res) => {
  try {
    const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 30));
    const logs = await AdminLog.find({}).sort({ createdAt: -1 }).limit(limit).lean();
    return res.status(200).json({
      success: true,
      data: logs.map((l) => ({
        _id: String(l._id),
        adminEmail: l.adminEmail,
        action: l.action,
        targetType: l.targetType,
        targetId: l.targetId || '',
        targetLabel: l.targetLabel || '',
        note: l.note || '',
        createdAt: l.createdAt
      }))
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: getPublicError(err) });
  }
};
