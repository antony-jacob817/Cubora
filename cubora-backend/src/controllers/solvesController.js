const mongoose = require('mongoose');
const SolveHistory = require('../models/SolveHistory');
const Achievement = require('../models/Achievement');

const MAX_SOLVE_TIME_MS = 3_600_000;
const VALID_PENALTIES = new Set(['None', '+2', 'DNF']);

function normalizePenalty(raw) {
  if (raw === undefined || raw === null || raw === '' || raw === 'NONE' || raw === 'None') return 'None';
  if (raw === '+2' || raw === 'DNF') return raw;
  return null;
}
const { evaluateAchievements } = require('./achievementsController');
const { getPublicError } = require('../utils/safeError');
const { createNotification } = require('./notificationController');

function formatPbSec(ms) {
  const sec = ms / 1000;
  if (sec >= 60) {
    const mins = Math.floor(sec / 60);
    const rem = (sec % 60).toFixed(2).padStart(5, '0');
    return `${mins}:${rem}`;
  }
  return `${sec.toFixed(2)}s`;
}

function calcRollingAoN(times, n) {
  if (times.length < n) return null;
  const recent = times.slice(-n);
  const sorted = [...recent].sort((a, b) => a - b);
  const trimCount = Math.max(1, Math.ceil(n * 0.05));
  const trimmed = sorted.slice(trimCount, -trimCount);
  if (trimmed.length === 0) return null;
  return trimmed.reduce((a, b) => a + b, 0) / trimmed.length;
}

function calcBestAoN(times, n) {
  if (times.length < n) return null;
  let best = Infinity;
  for (let i = n; i <= times.length; i++) {
    const avg = calcRollingAoN(times.slice(0, i), n);
    if (avg !== null && avg < best) best = avg;
  }
  return best === Infinity ? null : best;
}

async function evaluatePersonalBestNotification(userId, solve) {
  if (!solve || solve.isManual || solve.verificationStatus === 'flagged' || solve.penalty === 'DNF') {
    return null;
  }

  const priorSolves = await SolveHistory.find({
    user: userId,
    method: solve.method,
    sessionId: solve.sessionId,
    isDeleted: false,
    isManual: { $ne: true },
    verificationStatus: { $ne: 'flagged' },
    penalty: { $ne: 'DNF' },
    _id: { $ne: solve._id }
  })
    .sort({ date: 1 })
    .select('timeMs penalty')
    .lean();

  const priorTimes = priorSolves.map((s) => s.timeMs + (s.penalty === '+2' ? 2000 : 0));
  const newEffMs = solve.timeMs + (solve.penalty === '+2' ? 2000 : 0);
  const allTimes = [...priorTimes, newEffMs];

  // Skip starter solves 1–4 so new users aren't spammed with PB alerts
  if (allTimes.length < 5) return null;

  const broken = [];
  const priorBestSingle = Math.min(...priorTimes);
  if (newEffMs < priorBestSingle) {
    broken.push({
      label: 'Single',
      value: newEffMs,
      delta: priorBestSingle - newEffMs
    });
  }

  const priorBestAo5 = calcBestAoN(priorTimes, 5);
  const currentAo5 = calcRollingAoN(allTimes, 5);
  if (priorBestAo5 !== null && currentAo5 !== null && currentAo5 < priorBestAo5) {
    broken.push({
      label: 'Ao5',
      value: currentAo5,
      delta: priorBestAo5 - currentAo5
    });
  }

  const priorBestAo12 = calcBestAoN(priorTimes, 12);
  const currentAo12 = calcRollingAoN(allTimes, 12);
  if (priorBestAo12 !== null && currentAo12 !== null && currentAo12 < priorBestAo12) {
    broken.push({
      label: 'Ao12',
      value: currentAo12,
      delta: priorBestAo12 - currentAo12
    });
  }

  if (broken.length === 0) return null;

  let content = '';
  if (broken.length === 1) {
    const b = broken[0];
    content = `New ${solve.method || '3×3'} ${b.label} PB: ${formatPbSec(b.value)} (-${formatPbSec(b.delta)})`;
  } else if (broken.length === 2) {
    content = `New ${broken[0].label} (${formatPbSec(broken[0].value)}) & ${broken[1].label} (${formatPbSec(broken[1].value)}) PBs`;
  } else {
    content = `New Single (${formatPbSec(broken[0].value)}), Ao5 (${formatPbSec(broken[1].value)}) & Ao12 (${formatPbSec(broken[2].value)}) PBs`;
  }

  return createNotification({
    recipient: userId,
    type: 'pb',
    title: 'New Personal Best',
    content,
    dedupeKey: `pb:${solve._id}`,
    route: '/practice',
    solve: solve._id,
    solveId: solve._id,
    unread: true
  });
}

// @desc    Save a new solve record
// @route   POST /api/solves
// @access  Private
exports.saveSolve = async (req, res) => {
  try {
    const { timeMs, scramble, method, penalty, phaseSplits, sessionId, comments, isManual } = req.body;

    if (
      typeof timeMs !== 'number' ||
      !Number.isFinite(timeMs) ||
      timeMs < 0 ||
      timeMs > MAX_SOLVE_TIME_MS ||
      typeof scramble !== 'string' ||
      !scramble.trim()
    ) {
      return res.status(400).json({ success: false, error: 'Please provide valid finite timeMs and scramble' });
    }
    const cleanPenalty = normalizePenalty(penalty);
    if (!cleanPenalty) {
      return res.status(400).json({ success: false, error: 'Invalid penalty value.' });
    }
    const cleanScramble = scramble.trim().slice(0, 300);
    const cleanComments = typeof comments === 'string' ? comments.slice(0, 500) : '';
    const cleanSessionId = typeof sessionId === 'string' && sessionId.trim() ? sessionId.trim().slice(0, 100) : 'main';
    const cleanTimeMs = Math.round(timeMs);

    const isManualSolve = Boolean(isManual);
    const hasPhaseSplits = Boolean(phaseSplits && typeof phaseSplits === 'object' && Object.keys(phaseSplits).length > 0);

    let verificationStatus = 'unverified';

    if (isManualSolve) {
      verificationStatus = 'unverified';
    } else {
      // Calculate user's historical rolling average (Ao100 or global average) before marking live solve as verified
      const previousSolves = await SolveHistory.find({ 
        user: req.user.id, 
        isDeleted: false, 
        penalty: { $ne: 'DNF' } 
      });

      if (previousSolves.length > 0) {
        const times = previousSolves.map(s => s.timeMs + (s.penalty === '+2' ? 2000 : 0));
        let rollingAvg = null;
        if (times.length >= 100) {
          const recent100 = times.slice(-100);
          const sorted = [...recent100].sort((a, b) => a - b);
          const trimCount = Math.max(1, Math.ceil(100 * 0.05));
          const trimmed = sorted.slice(trimCount, -trimCount);
          if (trimmed.length > 0) {
            rollingAvg = trimmed.reduce((a, b) => a + b, 0) / trimmed.length;
          }
        }
        if (rollingAvg === null) {
          rollingAvg = times.reduce((a, b) => a + b, 0) / times.length;
        }

        // Anti-Cheat Check: If timeMs is less than 35% of historical rolling average, flag it
        if (rollingAvg && cleanTimeMs < 0.35 * rollingAvg) {
          verificationStatus = 'flagged';
        }
      }

      if (verificationStatus !== 'flagged') {
        verificationStatus = hasPhaseSplits ? 'verified_phase' : 'verified_session';
      }
    }

    const solve = await SolveHistory.create({
      user: req.user.id,
      sessionId: cleanSessionId,
      timeMs: cleanTimeMs,
      scramble: cleanScramble,
      method: method || 'CFOP',
      penalty: cleanPenalty,
      comments: cleanComments,
      isManual: isManualSolve,
      phaseSplits: phaseSplits || {},
      verificationStatus
    });

    // Check & trigger PB notification (batched, linked to solveId for clean deletion)
    let newUnlocks = [];
    let newNotifications = [];
    try {
      const pbNotif = await evaluatePersonalBestNotification(req.user.id, solve);
      if (pbNotif) newNotifications.push(pbNotif);
    } catch (pbErr) {
      console.error('Non-blocking PB evaluation error:', pbErr.message);
    }

    // Check & trigger achievements automatically
    try {
      const achRes = await evaluateAchievements(req.user.id, solve);
      if (achRes && achRes.newNotifications) {
        newUnlocks = achRes.newUnlocks || [];
        newNotifications = [...newNotifications, ...(achRes.newNotifications || [])];
      } else if (Array.isArray(achRes)) {
        newUnlocks = achRes;
      }
    } catch (achErr) {
      console.error('Non-blocking achievement evaluation error:', achErr.message);
    }



    // Check & evaluate weekly challenge progress automatically
    try {
      await evaluateChallengeProgress(req.user.id, solve);
    } catch (chErr) {
      console.error('Non-blocking challenge evaluation error:', chErr.message);
    }

    res.status(201).json({
      success: true,
      data: solve,
      newUnlocks,
      newNotifications
    });
  } catch (error) {
    res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// Helper function to evaluate solve progress against active weekly challenge
async function evaluateChallengeProgress(userId, solve) {
  try {
    const Challenge = require('../models/Challenge');
    const now = new Date();
    const startOfYear = new Date(now.getFullYear(), 0, 1);
    const pastDaysOfYear = (now - startOfYear) / 86400000;
    const weekNumber = Math.ceil((pastDaysOfYear + startOfYear.getDay() + 1) / 7);
    const year = now.getFullYear();

    const activeChallenge = await Challenge.findOne({ weekNumber, year });
    if (!activeChallenge) return;

    // Validate anti-cheat and solve criteria
    if (solve.verificationStatus === 'flagged') return;

    // 1. Method check
    if (activeChallenge.methodFilter && activeChallenge.methodFilter !== 'Any') {
      const solveMethod = (solve.method || '').toUpperCase();
      const targetMethod = activeChallenge.methodFilter.toUpperCase();
      if (!solveMethod.includes(targetMethod) && !targetMethod.includes(solveMethod)) {
        return;
      }
    }

    // 2. Max time threshold check
    if (activeChallenge.maxTimeMs && solve.timeMs > activeChallenge.maxTimeMs) {
      return;
    }

    // 3. Penalty check
    if (activeChallenge.penaltyAllowed === false && solve.penalty !== 'None') {
      return;
    }

    // 4. Phase split telemetry check
    if (activeChallenge.phaseSplitRequired === true) {
      const hasSplits = solve.phaseSplits && typeof solve.phaseSplits === 'object' && Object.keys(solve.phaseSplits).length > 0;
      if (!hasSplits) return;
    }

    // Solve qualifies! Update participant progress in MongoDB
    let participant = activeChallenge.participants.find(
      p => p.user && p.user.toString() === userId.toString()
    );

    if (!participant) {
      activeChallenge.participants.push({
        user: userId,
        progressCount: 1,
        completed: 1 >= activeChallenge.targetCount,
        completedAt: 1 >= activeChallenge.targetCount ? new Date() : null
      });
    } else {
      if (!participant.completed) {
        participant.progressCount += 1;
        if (participant.progressCount >= activeChallenge.targetCount) {
          participant.completed = true;
          participant.completedAt = new Date();
        }
      }
    }

    await activeChallenge.save();
  } catch (err) {
    console.error('Non-blocking challenge progress evaluation error:', err.message);
  }
}

// @desc    Update a solve record (Apply +2, DNF, or add comments)
// @route   PUT /api/solves/:id
// @access  Private
exports.updateSolve = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, error: 'Invalid ID' });
    }
    const { penalty, comments, sessionId } = req.body;
    let solve = await SolveHistory.findOne({ _id: req.params.id, user: req.user.id });

    if (!solve) {
      return res.status(404).json({ success: false, error: 'Solve record not found' });
    }

    if (penalty !== undefined) {
      const cleanPenalty = normalizePenalty(penalty);
      if (!cleanPenalty || !VALID_PENALTIES.has(cleanPenalty)) {
        return res.status(400).json({ success: false, error: 'Invalid penalty value.' });
      }
      solve.penalty = cleanPenalty;
    }
    if (comments !== undefined) {
      solve.comments = typeof comments === 'string' ? comments.slice(0, 500) : '';
    }
    if (sessionId !== undefined && typeof sessionId === 'string' && sessionId.trim()) {
      solve.sessionId = sessionId.trim().slice(0, 100);
    }

    await solve.save();
    res.status(200).json({ success: true, data: solve });
  } catch (error) {
    res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Get all user solves (Filtered by session, sorted by newest)
// @route   GET /api/solves
// @access  Private
exports.getSolves = async (req, res) => {
  try {
    const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId.trim().slice(0, 100) : 'main';
    const rawLimit = Number(req.query.limit);
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(2000, Math.floor(rawLimit)) : 1000;
    const query = { user: req.user.id };
    if (sessionId !== 'all') {
      query.sessionId = sessionId;
    }
    
    // We send ALL solves (even soft-deleted ones) to the frontend.
    // The frontend React code will filter out `isDeleted` for charts/tables,
    // but keep them for building the Annual Activity Heatmap.
    const solves = await SolveHistory.find(query).sort({ date: -1 }).limit(limit);
    res.status(200).json({ success: true, count: solves.length, data: solves });
  } catch (error) {
    res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Delete a solve record (Soft delete to preserve streaks)
// @route   DELETE /api/solves/:id
// @access  Private
exports.deleteSolve = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, error: 'Invalid ID' });
    }
    const solve = await SolveHistory.findOne({ _id: req.params.id, user: req.user.id });

    if (!solve) {
      return res.status(404).json({ success: false, error: 'Solve record not found' });
    }

    // Soft delete: Hides it from stats but keeps the footprint for streaks
    solve.isDeleted = true;
    await solve.save();
    
    // Purge corresponding notifications linked to this solve (fixed $and query)
    const Notification = require('../models/Notification');
    const userId = req.user._id || req.user.id;
    await Notification.deleteMany({
      $and: [
        { $or: [{ solve: solve._id }, { solveId: solve._id }] },
        { $or: [{ recipient: userId }, { user: userId }] }
      ]
    });

    // Re-sync and prune any unearned solve-based Achievement documents
    const { pruneUnearnedAchievements } = require('./achievementsController');
    if (typeof pruneUnearnedAchievements === 'function') {
      await pruneUnearnedAchievements(userId);
    }

    res.status(200).json({ success: true, data: {} });
  } catch (error) {
    res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Get solver analytics and trend statistics (Filtered by session)
// @route   GET /api/solves/stats
// @access  Private
exports.getSolveStats = async (req, res) => {
  try {
    const sessionId = req.query.sessionId || 'all';
    const timeframe = req.query.timeframe || '30D';
    
    const query = { user: req.user.id };
    if (sessionId !== 'all') {
      query.sessionId = sessionId;
    }
    
    // Fetch ALL solves (including soft-deleted ones) for streak calculation
    const allHistoricalSolves = await SolveHistory.find(query).sort({ date: 1 });

    if (allHistoricalSolves.length === 0) {
      return res.status(200).json({
        success: true,
        stats: {
          pb: null,
          ao5: null,
          ao12: null,
          ao100: null,
          globalAverage: null,
          streak: 0,
          trends: []
        }
      });
    }

    // Filter out deleted solves specifically for performance math
    const activeSolves = allHistoricalSolves.filter(s => !s.isDeleted);
    const validSolves = activeSolves.filter(s => s.penalty !== 'DNF');
    
    const times = validSolves.map(s => s.timeMs + (s.penalty === '+2' ? 2000 : 0));
    
    const pb = times.length > 0 ? Math.min(...times) : null;
    const globalAverage = times.length > 0 ? times.reduce((a, b) => a + b, 0) / times.length : null;

    const calculateAoN = (solveTimes, n) => {
      if (solveTimes.length < n) return null;
      const recent = solveTimes.slice(-n);
      const sorted = [...recent].sort((a, b) => a - b);
      
      const trimCount = Math.max(1, Math.ceil(n * 0.05)); 
      const trimmed = sorted.slice(trimCount, -trimCount); 
      return trimmed.reduce((a, b) => a + b, 0) / trimmed.length;
    };

    const ao5 = calculateAoN(times, 5);
    const ao12 = calculateAoN(times, 12);
    const ao100 = calculateAoN(times, 100);

    // TIME-SCALE ADAPTIVE TREND GENERATOR
    // Configures chart points safely based on the timeframe request parameters
    let lookbackDays = 7;
    if (timeframe === '30D') lookbackDays = 30;
    if (timeframe === '3M') lookbackDays = 90;
    if (timeframe === 'ALL') lookbackDays = 365;

    const trendMap = {};
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    for (let i = lookbackDays - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      
      const label = lookbackDays <= 7 
        ? dayNames[d.getDay()] 
        : `${d.getMonth() + 1}/${d.getDate()}`;
        
      trendMap[label] = [];
    }

    // Only populate trends with valid, active solves
    validSolves.forEach(solve => {
      const solveDate = new Date(solve.date);
      const label = lookbackDays <= 7 
        ? dayNames[solveDate.getDay()] 
        : `${solveDate.getMonth() + 1}/${solveDate.getDate()}`;
        
      if (trendMap[label] !== undefined) {
        trendMap[label].push((solve.timeMs + (solve.penalty === '+2' ? 2000 : 0)) / 1000); 
      }
    });

    const trends = Object.keys(trendMap).map(key => {
      const dayTimes = trendMap[key];
      const avg = dayTimes.length > 0 ? (dayTimes.reduce((a, b) => a + b, 0) / dayTimes.length) : null;
      return {
        date: key,
        time: avg ? parseFloat(avg.toFixed(2)) : 0
      };
    });

    let streak = 0;
    const uniqueDays = new Set(allHistoricalSolves.map(s => new Date(s.date).toDateString()));
    const today = new Date();
    const hasSolvedToday = uniqueDays.has(today.toDateString());
    
    for (let i = 0; i < 365; i++) {
      const checkDate = new Date();
      checkDate.setDate(today.getDate() - i);
      if (uniqueDays.has(checkDate.toDateString())) {
        streak++;
      } else if (i > 0) {
        break;
      }
    }

    res.status(200).json({
      success: true,
      stats: {
        pb: pb ? parseFloat((pb / 1000).toFixed(3)) : null,
        ao5: ao5 ? parseFloat((ao5 / 1000).toFixed(3)) : null,
        ao12: ao12 ? parseFloat((ao12 / 1000).toFixed(3)) : null,
        ao100: ao100 ? parseFloat((ao100 / 1000).toFixed(3)) : null,
        globalAverage: globalAverage ? parseFloat((globalAverage / 1000).toFixed(3)) : null,
        streak,
        hasSolvedToday,
        trends
      }
    });

  } catch (error) {
    res.status(500).json({ success: false, error: getPublicError(error) });
  }
};
