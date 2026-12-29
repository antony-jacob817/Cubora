const Achievement = require('../models/Achievement');
const SolveHistory = require('../models/SolveHistory');
const CubeScan = require('../models/CubeScan');
const User = require('../models/User');
const mongoose = require('mongoose');
const { getPublicError } = require('../utils/safeError');

// BADGE METADATA GROUPS & TIERS
const BADGE_GROUPS = [
  {
    group: 'solves-marathon',
    title: 'Solves Marathon',
    category: 'Volume',
    description: 'Total verified speedcubing solves registered on your account.',
    icon: 'Target',
    tiers: [
      { name: 'Bronze', target: 10 },
      { name: 'Silver', target: 50 },
      { name: 'Gold', target: 100 },
      { name: 'Emerald', target: 500 },
      { name: 'Diamond', target: 1000 },
      { name: 'Ruby', target: 5000 }
    ]
  },
  {
    group: 'speed-frontier',
    title: 'Speed Frontier',
    category: 'Speed',
    description: 'Break through overall single-solve time benchmarks.',
    icon: 'Trophy',
    tiers: [
      { name: 'Bronze', target: 45, label: 'Sub-45s' },
      { name: 'Silver', target: 30, label: 'Sub-30s' },
      { name: 'Gold', target: 20, label: 'Sub-20s' },
      { name: 'Emerald', target: 15, label: 'Sub-15s' },
      { name: 'Diamond', target: 10, label: 'Sub-10s' },
      { name: 'Ruby', target: 5, label: 'Sub-5s' }
    ]
  },
  {
    group: 'consistency-grind',
    title: 'Consistency Grind',
    category: 'Milestone',
    description: 'Maintain a consecutive daily practice streak.',
    icon: 'Flame',
    tiers: [
      { name: 'Bronze', target: 3, label: '3 Days' },
      { name: 'Silver', target: 7, label: '7 Days' },
      { name: 'Gold', target: 14, label: '14 Days' },
      { name: 'Emerald', target: 30, label: '30 Days' },
      { name: 'Diamond', target: 100, label: '100 Days' },
      { name: 'Ruby', target: 365, label: '365 Days' }
    ]
  },
  {
    group: 'fingertrick-maestro',
    title: 'Fingertrick Maestro',
    category: 'Speed',
    description: 'Reach maximum turning speed, measured in Turns Per Second (TPS).',
    icon: 'Timer',
    tiers: [
      { name: 'Bronze', target: 2.0, label: '2.0 TPS' },
      { name: 'Silver', target: 3.5, label: '3.5 TPS' },
      { name: 'Gold', target: 5.0, label: '5.0 TPS' },
      { name: 'Emerald', target: 6.5, label: '6.5 TPS' },
      { name: 'Diamond', target: 8.0, label: '8.0 TPS' },
      { name: 'Ruby', target: 10.0, label: '10.0 TPS' }
    ]
  },
  {
    group: 'session-marathoner',
    title: 'Session Marathoner',
    category: 'Volume',
    description: 'Complete a high number of solves within a single continuous practice session.',
    icon: 'Clock',
    tiers: [
      { name: 'Bronze', target: 10, label: '10 Solves' },
      { name: 'Silver', target: 25, label: '25 Solves' },
      { name: 'Gold', target: 50, label: '50 Solves' },
      { name: 'Emerald', target: 100, label: '100 Solves' },
      { name: 'Diamond', target: 250, label: '250 Solves' },
      { name: 'Ruby', target: 500, label: '500 Solves' }
    ]
  },
  {
    group: 'flawless-execution',
    title: 'Flawless Execution',
    category: 'Consistency',
    description: 'Land consecutive runs with zero penalties (No +2 or DNF).',
    icon: 'Star',
    tiers: [
      { name: 'Bronze', target: 5, label: '5 Clean Solves' },
      { name: 'Silver', target: 10, label: '10 Clean Solves' },
      { name: 'Gold', target: 25, label: '25 Clean Solves' },
      { name: 'Emerald', target: 50, label: '50 Clean Solves' },
      { name: 'Diamond', target: 100, label: '100 Clean Solves' },
      { name: 'Ruby', target: 200, label: '200 Clean Solves' }
    ]
  },
  {
    group: 'visionary-scanner',
    title: 'Visionary Scanner',
    category: 'Telemetry',
    description: 'Use the camera AI to scan physical cube states into the app.',
    icon: 'Award',
    tiers: [
      { name: 'Bronze', target: 1, label: '1 Scan' },
      { name: 'Silver', target: 5, label: '5 Scans' },
      { name: 'Gold', target: 10, label: '10 Scans' },
      { name: 'Emerald', target: 25, label: '25 Scans' },
      { name: 'Diamond', target: 50, label: '50 Scans' },
      { name: 'Ruby', target: 100, label: '100 Scans' }
    ]
  },
  {
    group: 'gladiator-arena',
    title: 'Gladiator Arena',
    category: 'Multiplayer',
    description: 'Accumulate live matchmaking arena wins against other users.',
    icon: 'Medal',
    tiers: [
      { name: 'Bronze', target: 5, label: '5 Wins' },
      { name: 'Silver', target: 15, label: '15 Wins' },
      { name: 'Gold', target: 30, label: '30 Wins' },
      { name: 'Emerald', target: 50, label: '50 Wins' },
      { name: 'Diamond', target: 100, label: '100 Wins' },
      { name: 'Ruby', target: 250, label: '250 Wins' }
    ]
  }
];

const TIER_RANK = { Bronze: 1, Silver: 2, Gold: 3, Emerald: 4, Diamond: 5, Ruby: 6 };

const ALL_BADGES = [];
BADGE_GROUPS.forEach((g) => {
  g.tiers.forEach((tier) => {
    ALL_BADGES.push({
      id: `${g.group}-${tier.name.toLowerCase()}`,
      title: `${g.title} (${tier.name})`,
      trackName: g.title,
      description: `${g.description} Requires: ${tier.label || tier.target + ' Solves'}.`,
      icon: g.icon,
      category: g.category,
      group: g.group,
      tier: tier.name,
      target: tier.target
    });
  });
});

function badgeQualifies(badge, metrics) {
  switch (badge.group) {
    case 'solves-marathon': return metrics.totalSolves >= badge.target;
    case 'speed-frontier': return metrics.bestTimeSec !== null && metrics.bestTimeSec <= badge.target;
    case 'consistency-grind': return metrics.currentStreak >= badge.target;
    case 'fingertrick-maestro': return metrics.bestTps >= badge.target;
    case 'session-marathoner': return metrics.maxSessionSolves >= badge.target;
    case 'flawless-execution': return metrics.maxCleanStreak >= badge.target;
    case 'visionary-scanner': return metrics.totalScans >= badge.target;
    case 'gladiator-arena': return metrics.totalWins >= badge.target;
    default: return false;
  }
}

async function computeUserBadgeMetrics(userId, solve = null, outlierRatio = 0.20) {
  const user = await User.findById(userId);
  if (!user) return null;

  const solves = await SolveHistory.find({
    user: userId,
    isDeleted: false,
    verificationStatus: { $ne: 'flagged' },
    isManual: { $ne: true }
  }).sort({ date: 1 });

  const nonCheatSolves = solves.filter((s) => s.penalty !== 'DNF');

  let rollingAvg = 0;
  if (nonCheatSolves.length > 0) {
    const previousSolves = solve
      ? nonCheatSolves.filter((s) => s._id.toString() !== solve._id.toString())
      : nonCheatSolves;
    const recentSolves = (previousSolves.length > 0 ? previousSolves : nonCheatSolves).slice(-20);
    const sum = recentSolves.reduce((acc, s) => acc + s.timeMs + (s.penalty === '+2' ? 2000 : 0), 0);
    rollingAvg = sum / recentSolves.length;
  }

  // Strict Anti-Cheat Gate when evaluating a newly submitted solve
  const isAnomalousSolve = Boolean(
    solve &&
      (solve.verificationStatus === 'flagged' ||
        solve.isManual === true ||
        (rollingAvg > 0 && solve.timeMs < 0.20 * rollingAvg))
  );

  const validSpeedSolves = nonCheatSolves.filter(
    (s) => !(rollingAvg > 0 && s.timeMs < outlierRatio * rollingAvg)
  );
  const validTimes = validSpeedSolves.map((s) => s.timeMs + (s.penalty === '+2' ? 2000 : 0));

  const bestTimeMs = validTimes.length > 0 ? Math.min(...validTimes) : null;
  const bestTimeSec = bestTimeMs ? parseFloat((bestTimeMs / 1000).toFixed(3)) : null;
  const bestTps = bestTimeMs ? parseFloat((50 / (bestTimeMs / 1000)).toFixed(2)) : 0;

  const sessionCounts = await SolveHistory.aggregate([
    {
      $match: {
        user: new mongoose.Types.ObjectId(String(userId)),
        isDeleted: false,
        verificationStatus: { $ne: 'flagged' },
        isManual: { $ne: true }
      }
    },
    { $group: { _id: '$sessionId', count: { $sum: 1 } } }
  ]);
  const maxSessionSolves = sessionCounts.length > 0 ? Math.max(...sessionCounts.map((s) => s.count)) : 0;

  let maxCleanStreak = 0;
  let currentCleanStreak = 0;
  for (const s of solves) {
    if (s.penalty === 'None') {
      currentCleanStreak++;
      if (currentCleanStreak > maxCleanStreak) maxCleanStreak = currentCleanStreak;
    } else {
      currentCleanStreak = 0;
    }
  }

  let currentStreak = 0;
  const uniqueDays = new Set(solves.map((s) => new Date(s.date).toDateString()));
  const today = new Date();
  for (let i = 0; i < 365; i++) {
    const checkDate = new Date();
    checkDate.setDate(today.getDate() - i);
    if (uniqueDays.has(checkDate.toDateString())) {
      currentStreak++;
    } else if (i > 0) {
      break;
    }
  }

  const totalScans = await CubeScan.countDocuments({ user: userId });
  const totalWins = user.multiplayerWins || 0;

  return {
    user,
    isAnomalousSolve,
    metrics: {
      totalSolves: solves.length,
      bestTimeSec,
      bestTps,
      maxSessionSolves,
      maxCleanStreak,
      currentStreak,
      totalScans,
      totalWins
    }
  };
}

// Reusable helper for migration script & evaluators
async function computeEarnedBadges(userId, solve = null, outlierRatio = 0.20) {
  const data = await computeUserBadgeMetrics(userId, solve, outlierRatio);
  if (!data) return { user: null, isAnomalousSolve: false, qualifyingBadges: [], metrics: null };
  const qualifyingBadges = ALL_BADGES.filter((b) => badgeQualifies(b, data.metrics));
  return {
    user: data.user,
    isAnomalousSolve: data.isAnomalousSolve,
    qualifyingBadges,
    metrics: data.metrics
  };
}

// Atomic upsert helper — returns true ONLY when a brand-new Achievement document was inserted
async function upsertAchievementIfNew(userId, badge) {
  try {
    const res = await Achievement.updateOne(
      { user: userId, badgeId: badge.id },
      {
        $setOnInsert: {
          user: userId,
          badgeId: badge.id,
          tier: badge.tier,
          title: badge.title,
          category: badge.category || 'General',
          progress: badge.target || 1,
          unlockedAt: new Date()
        }
      },
      { upsert: true }
    );
    return Boolean(res && res.upsertedCount > 0);
  } catch (err) {
    if (err && err.code === 11000) {
      return false;
    }
    throw err;
  }
}

// Keep highest tier per track when multiple tiers unlock in a single evaluation
function collapseHighestPerTrack(items) {
  const map = new Map();
  for (const item of items) {
    const existing = map.get(item.trackName);
    if (!existing || (TIER_RANK[item.tier] || 0) > (TIER_RANK[existing.tier] || 0)) {
      map.set(item.trackName, item);
    }
  }
  return Array.from(map.values());
}

// @desc    Get all user achievements (locked & unlocked status)
// @route   GET /api/achievements
// @access  Private
exports.getAchievements = async (req, res) => {
  try {
    const userId = req.user.id;
    const data = await computeUserBadgeMetrics(userId, null, 0.50);
    if (!data) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    const { metrics } = data;
    const unlockedDocs = await Achievement.find({ user: userId }).lean();
    const unlockedMap = new Map(unlockedDocs.map((a) => [a.badgeId, a]));

    // Silently backfill any genuinely earned missing badge documents
    for (const badge of ALL_BADGES) {
      if (badgeQualifies(badge, metrics) && !unlockedMap.has(badge.id)) {
        const inserted = await upsertAchievementIfNew(userId, badge);
        if (inserted) {
          unlockedMap.set(badge.id, { badgeId: badge.id, unlockedAt: new Date() });
        }
      }
    }

    const achievementsList = ALL_BADGES.map((badge) => {
      let userValue = 0;
      switch (badge.group) {
        case 'solves-marathon': userValue = metrics.totalSolves; break;
        case 'speed-frontier': userValue = metrics.bestTimeSec || 0; break;
        case 'consistency-grind': userValue = metrics.currentStreak; break;
        case 'fingertrick-maestro': userValue = metrics.bestTps; break;
        case 'session-marathoner': userValue = metrics.maxSessionSolves; break;
        case 'flawless-execution': userValue = metrics.maxCleanStreak; break;
        case 'visionary-scanner': userValue = metrics.totalScans; break;
        case 'gladiator-arena': userValue = metrics.totalWins; break;
      }

      const unlockedRecord = unlockedMap.get(badge.id);
      const isUnlocked = Boolean(unlockedRecord);

      let progress = 0;
      if (badge.group === 'speed-frontier') {
        if (isUnlocked) progress = badge.target;
        else if (userValue > 0) progress = parseFloat(((badge.target / userValue) * badge.target).toFixed(2));
      } else {
        progress = Math.min(userValue, badge.target);
      }

      return {
        id: badge.id,
        title: badge.title,
        description: badge.description,
        icon: badge.icon,
        category: badge.category,
        isUnlocked,
        unlockedAt: unlockedRecord ? unlockedRecord.unlockedAt : null,
        progress,
        progressTarget: badge.target
      };
    });

    res.status(200).json({ success: true, data: achievementsList });
  } catch (error) {
    res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// REAL-TIME ACHIEVEMENT EVALUATOR — strictly notifies ONLY for badges newly inserted into MongoDB
exports.evaluateAchievements = async (userId, solve = null) => {
  try {
    const { user, isAnomalousSolve, qualifyingBadges } = await computeEarnedBadges(userId, solve, 0.20);
    if (!user || isAnomalousSolve || qualifyingBadges.length === 0) {
      return { newUnlocks: [], newNotifications: [] };
    }

    const newlyInserted = [];
    for (const badge of qualifyingBadges) {
      const inserted = await upsertAchievementIfNew(userId, badge);
      if (inserted) {
        newlyInserted.push({
          id: badge.id,
          title: badge.title,
          tier: badge.tier,
          trackName: badge.trackName
        });
      }
    }

    if (newlyInserted.length === 0) {
      return { newUnlocks: [], newNotifications: [] };
    }

    const unlockedTiers = collapseHighestPerTrack(newlyInserted);
    const createdNotifications = [];
    const { createNotification } = require('./notificationController');

    if (unlockedTiers.length === 1) {
      const item = unlockedTiers[0];
      const notifDoc = await createNotification({
        recipient: userId,
        type: 'achievement',
        title: 'Trophy Unlocked',
        content: `Reached ${item.tier} in ${item.trackName}.`,
        dedupeKey: `ach:${item.id}`,
        route: '/profile',
        solve: solve ? solve._id : undefined,
        unread: true
      });
      if (notifDoc) createdNotifications.push(notifDoc);
    } else if (unlockedTiers.length > 1) {
      const sortedIds = unlockedTiers.map((t) => t.id).sort();
      const n = unlockedTiers.length;
      const content =
        n === 2
          ? `${unlockedTiers[0].trackName} and ${unlockedTiers[1].trackName} unlocked — view in Trophy Case.`
          : `${unlockedTiers[0].trackName}, ${unlockedTiers[1].trackName} + ${n - 2} more unlocked — view in Trophy Case.`;

      const notifDoc = await createNotification({
        recipient: userId,
        type: 'achievement',
        title: `${n} Trophies Unlocked`,
        content,
        dedupeKey: `ach_batch:${sortedIds.join(',')}`,
        route: '/profile',
        solve: solve ? solve._id : undefined,
        unread: true
      });
      if (notifDoc) createdNotifications.push(notifDoc);
    }

    return { newUnlocks: newlyInserted, newNotifications: createdNotifications };
  } catch (error) {
    console.error('Error evaluating achievements:', error);
    return { newUnlocks: [], newNotifications: [] };
  }
};

// Solve-driven achievement groups that should be pruned when a solve is deleted
const SOLVE_BASED_GROUPS = new Set([
  'solves-marathon',
  'speed-frontier',
  'consistency-grind',
  'fingertrick-maestro',
  'session-marathoner',
  'flawless-execution'
]);

// PRUNE UNEARNED SOLVE-BASED ACHIEVEMENTS ON SOLVE DELETION (preserves non-solve tracks)
const pruneUnearnedAchievements = async (userId) => {
  try {
    const { user, qualifyingBadges } = await computeEarnedBadges(userId, null, 0.50);
    if (!user) return 0;

    const qualifyingIds = new Set(qualifyingBadges.map((b) => b.id));
    const existingAchievements = await Achievement.find({ user: userId }).lean();
    let prunedCount = 0;

    for (const ach of existingAchievements) {
      const badge = ALL_BADGES.find((b) => b.id === ach.badgeId);
      if (!badge || !SOLVE_BASED_GROUPS.has(badge.group)) continue;

      if (!qualifyingIds.has(badge.id)) {
        const res = await Achievement.deleteMany({ user: userId, badgeId: badge.id });
        prunedCount += res.deletedCount || 0;
      }
    }

    return prunedCount;
  } catch (err) {
    console.error('Error pruning unearned achievements:', err);
    return 0;
  }
};

exports.pruneUnearnedAchievements = pruneUnearnedAchievements;
exports.recalculateUserAchievements = pruneUnearnedAchievements;
exports.ALL_BADGES = ALL_BADGES;
exports.TIER_RANK = TIER_RANK;
exports.computeEarnedBadges = computeEarnedBadges;
exports.collapseHighestPerTrack = collapseHighestPerTrack;
