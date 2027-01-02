const mongoose = require('mongoose');
const User = require('../models/User');
const Match = require('../models/Match');
const { getRankTier } = require('../utils/eloEngine');
const { getPublicError } = require('../utils/safeError');
const { getOnlineCount } = require('../services/multiplayerSocket');

function pickPublicWca(doc) {
  const verified = Boolean(doc && doc.wcaVerified);
  return {
    wcaId: verified && doc.wcaId ? doc.wcaId : null,
    wcaVerified: verified,
    wcaStats:
      verified && doc.wcaStats
        ? {
            threeByThreeSingleMs: doc.wcaStats.threeByThreeSingleMs ?? null,
            threeByThreeAvgMs: doc.wcaStats.threeByThreeAvgMs ?? null
          }
        : null
  };
}

// @desc    Get authenticated player's multiplayer rating stats
// @route   GET /api/multiplayer/stats
// @access  Private
exports.getStats = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select(
      'username name avatar elo bestElo multiplayerWins multiplayerLosses multiplayerStreak'
    );
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    const elo = typeof user.elo === 'number' ? user.elo : 1200;
    const bestElo = Math.max(elo, typeof user.bestElo === 'number' ? user.bestElo : elo);
    const wins = user.multiplayerWins || 0;
    const losses = user.multiplayerLosses || 0;
    const total = wins + losses;
    const winRate = total > 0 ? Math.round((wins / total) * 1000) / 10 : 0;

    return res.status(200).json({
      success: true,
      data: {
        elo,
        bestElo,
        tier: total === 0 ? 'Unranked' : getRankTier(elo),
        wins,
        losses,
        totalMatches: total,
        winRate,
        streak: user.multiplayerStreak || 0,
        onlineCount: getOnlineCount()
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: getPublicError(err) });
  }
};

// @desc    Submit a lightweight dispute report on a Ranked match
// @route   POST /api/multiplayer/matches/:matchId/report
// @access  Private
exports.reportMatch = async (req, res) => {
  try {
    const { matchId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(matchId)) {
      return res.status(400).json({ success: false, error: 'Invalid match ID.' });
    }

    const match = await Match.findById(matchId);
    if (!match) {
      return res.status(404).json({ success: false, error: 'Match not found.' });
    }
    if (match.mode !== 'ranked') {
      return res.status(400).json({ success: false, error: 'Only Ranked matches can be reported.' });
    }

    const userIdStr = String(req.user._id);
    const isParticipant = (match.players || []).some(
      (p) => p.userId && String(p.userId) === userIdStr
    );
    if (!isParticipant) {
      return res.status(403).json({ success: false, error: 'Not authorized to report this match.' });
    }

    const alreadyReported = (match.reports || []).some(
      (r) => r.reportedBy && String(r.reportedBy) === userIdStr
    );
    if (alreadyReported) {
      return res.status(409).json({
        success: false,
        error: 'You have already reported this match.'
      });
    }

    const reason =
      String(req.body?.reason || 'Suspicious solve time').trim().slice(0, 240) ||
      'Suspicious solve time';

    match.reports.push({
      reportedBy: req.user._id,
      reason,
      createdAt: new Date()
    });
    match.reportStatus = 'open';
    await match.save();

    const { sendAdminAlertEmail } = require('../services/emailService');
    const playersLabel = (match.players || []).map((p) => p.username).join(' vs ');
    sendAdminAlertEmail({
      subject: `Match Reported: ${playersLabel || match.roomCode}`,
      summaryLines: [
        `Reporter: ${req.user.username || req.user.name || req.user.email}`,
        `Reason: ${reason}`,
        `Room: ${match.roomCode} (${match.mode.toUpperCase()}, ${match.format.toUpperCase()})`,
        `Total reports on match: ${match.reports.length}`
      ],
      matchId: String(match._id)
    }).catch((err) => console.error('Admin alert email failed (report):', err.message));

    return res.status(201).json({
      success: true,
      data: {
        matchId: String(match._id),
        reportCount: match.reports.length,
        alreadyReported: true
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: getPublicError(err) });
  }
};

// @desc    Get authenticated player's recent completed matches
// @route   GET /api/multiplayer/history
// @access  Private
exports.getHistory = async (req, res) => {
  try {
    const rawLimit = Number(req.query.limit) || 15;
    const limit = Math.max(1, Math.min(50, rawLimit));

    const matches = await Match.find({ 'players.userId': req.user._id })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    const userIds = Array.from(
      new Set(
        matches.flatMap((m) =>
          (m.players || [])
            .filter((p) => p.userId && !p.isBot)
            .map((p) => String(p.userId))
        )
      )
    );

    const wcaUsers =
      userIds.length > 0
        ? await User.find({ _id: { $in: userIds } })
            .select('wcaId wcaVerified wcaStats')
            .lean()
        : [];
    const wcaMap = new Map(wcaUsers.map((u) => [String(u._id), pickPublicWca(u)]));

    const enriched = matches.map((m) => ({
      ...m,
      players: (m.players || []).map((p) => {
        if (p.isBot || !p.userId) return p;
        const wca = wcaMap.get(String(p.userId));
        return wca ? { ...p, ...wca } : p;
      })
    }));

    return res.status(200).json({
      success: true,
      data: enriched
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: getPublicError(err) });
  }
};

// @desc    Get global Elo leaderboard
// @route   GET /api/multiplayer/leaderboard
// @access  Private
exports.getLeaderboard = async (req, res) => {
  try {
    const rawLimit = Number(req.query.limit) || 20;
    const limit = Math.max(1, Math.min(50, rawLimit));

    const { getAdminEmails } = require('../utils/adminConfig');
    const adminEmails = getAdminEmails();
    const userFilter = {
      ...(adminEmails.length > 0 ? { email: { $nin: adminEmails } } : {}),
      $or: [{ multiplayerWins: { $gt: 0 } }, { multiplayerLosses: { $gt: 0 } }]
    };

    const users = await User.find(userFilter)
      .select('username name avatar elo bestElo multiplayerWins multiplayerLosses multiplayerStreak wcaId wcaVerified wcaStats')
      .sort({ elo: -1, multiplayerWins: -1 })
      .limit(limit)
      .lean();

    const leaderboard = users.map((u, idx) => {
      const elo = typeof u.elo === 'number' ? u.elo : 1200;
      const wins = u.multiplayerWins || 0;
      const losses = u.multiplayerLosses || 0;
      return {
        rank: idx + 1,
        userId: String(u._id),
        username: u.username || u.name || 'Cuber',
        avatar: u.avatar || '',
        elo,
        bestElo: Math.max(elo, typeof u.bestElo === 'number' ? u.bestElo : elo),
        tier: wins + losses === 0 ? 'Unranked' : getRankTier(elo),
        wins,
        losses,
        streak: u.multiplayerStreak || 0,
        ...pickPublicWca(u)
      };
    });

    return res.status(200).json({
      success: true,
      data: leaderboard
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: getPublicError(err) });
  }
};
