const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Match = require('../models/Match');
const SolveHistory = require('../models/SolveHistory');
const { evaluateAchievements } = require('../controllers/achievementsController');
const { getCached3x3SingleWrMs } = require('../controllers/communityController');
const {
  getRankTier,
  calculateEloDelta,
  generateWcaScramble,
  generateRoomCode,
  targetWinsForFormat
} = require('../utils/eloEngine');

let ioInstance = null;

const SCRAMBLE_DURATION_MS = 15000;
const INSPECTION_DURATION_MS = 15000;
const REMATCH_TIMEOUT_MS = 20000;
const MAX_ROOMS = 2000;
const STALE_LOBBY_TTL_MS = 15 * 60 * 1000;
const MAX_SOLVE_MS = 3_600_000;

// Dynamic WCA-anchored sanity floor (re-evaluated live from the 6-hour WCA cache)
function getMinValid3x3Ms() {
  const wrSingleMs = getCached3x3SingleWrMs();
  if (process.env.ALLOW_FAST_DEV_SOLVES === 'true') {
    return { minMs: 500, wrSingleMs, source: 'dev_override' };
  }
  const rawOverride = process.env.MIN_VALID_3X3_MS;
  if (rawOverride !== undefined && rawOverride !== '') {
    const parsed = Number(rawOverride);
    if (Number.isFinite(parsed) && parsed > 0) {
      return { minMs: Math.round(parsed), wrSingleMs, source: 'env_override' };
    }
  }
  const dynamicFloor = Math.max(1500, Math.round(wrSingleMs * 0.85));
  return { minMs: dynamicFloor, wrSingleMs, source: 'wca_dynamic' };
}

// Real unique connected users: String(userId) -> Set<socketId>
const onlineUsers = new Map();
// Active & recently completed rooms: roomCode -> roomState
const rooms = new Map();
// Matchmaking queue
const rankedQueue = [];
// Scheduled timers per room: roomCode -> Timeout[]
const roomTimers = new Map();
// Disconnect grace timers: `${roomCode}:${userId}` -> Timeout
const disconnectTimers = new Map();
// Pending bidirectional rematches: roomCode -> { fromUserId, toUserId, timer }
const pendingRematches = new Map();
// Cleanup timers for completed rooms so Return-to-Hub doesn't instantly kill rematch ability
const completedRoomCleanupTimers = new Map();

let queueInterval = null;
let lobbySweepInterval = null;

const GHOST_PROFILES = [
  { name: 'Ghost_Zephyr', seed: 'Zephyr' },
  { name: 'Ghost_Kinetix', seed: 'Kinetix' },
  { name: 'Ghost_Vortex', seed: 'Vortex' },
  { name: 'Ghost_Solstice', seed: 'Solstice' },
  { name: 'Ghost_Helios', seed: 'Helios' },
  { name: 'Ghost_Apex', seed: 'Apex' }
];

const sid = (val) => (val === null || val === undefined ? '' : String(val));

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

function getOnlineCount() {
  return onlineUsers.size;
}

function getQueueCount() {
  return rankedQueue.length;
}

function broadcastPresence() {
  if (!ioInstance) return;
  ioInstance.emit('multiplayer:online_count', {
    onlineCount: getOnlineCount(),
    queueCount: getQueueCount()
  });
}

function clearRoomTimers(roomCode) {
  const timers = roomTimers.get(roomCode);
  if (timers) {
    timers.forEach((t) => clearTimeout(t));
    roomTimers.delete(roomCode);
  }
}

function addRoomTimer(roomCode, timer) {
  const list = roomTimers.get(roomCode) || [];
  list.push(timer);
  roomTimers.set(roomCode, list);
}

function clearDisconnectTimer(roomCode, userId) {
  const key = `${roomCode}:${sid(userId)}`;
  const timer = disconnectTimers.get(key);
  if (timer) {
    clearTimeout(timer);
    disconnectTimers.delete(key);
  }
}

function clearPendingRematch(roomCode) {
  const pending = pendingRematches.get(roomCode);
  if (pending) {
    if (pending.timer) clearTimeout(pending.timer);
    pendingRematches.delete(roomCode);
  }
}

function clearCompletedCleanup(roomCode) {
  const timer = completedRoomCleanupTimers.get(roomCode);
  if (timer) {
    clearTimeout(timer);
    completedRoomCleanupTimers.delete(roomCode);
  }
}

function scheduleCompletedRoomCleanup(roomCode) {
  clearCompletedCleanup(roomCode);
  const timer = setTimeout(() => {
    clearPendingRematch(roomCode);
    clearRoomTimers(roomCode);
    rooms.delete(roomCode);
    completedRoomCleanupTimers.delete(roomCode);
  }, 90000); // keep room metadata alive for 90s for rematch offers
  completedRoomCleanupTimers.set(roomCode, timer);
}

function emitToUser(userId, event, payload) {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${sid(userId)}`).emit(event, payload);
}

function disconnectUserSockets(userId, reason = 'ACCOUNT_SUSPENDED') {
  const uid = sid(userId);
  if (!uid) return 0;

  removeFromQueue(uid);

  const socketIds = onlineUsers.get(uid);
  let disconnected = 0;
  if (ioInstance && socketIds) {
    for (const sId of Array.from(socketIds)) {
      const sock = ioInstance.sockets.sockets.get(sId);
      if (sock) {
        sock.emit('account:suspended', { reason });
        sock.disconnect(true);
        disconnected++;
      }
    }
  }
  onlineUsers.delete(uid);

  for (const [rc, r] of rooms.entries()) {
    if (r.phase === 'completed' && r.summaryParticipants && r.summaryParticipants.has(uid)) {
      handleSummaryParticipantExit(rc, uid, 'Player');
    }
  }

  broadcastPresence();
  return disconnected;
}

function pruneStaleLobbies() {
  const now = Date.now();
  for (const [rc, r] of rooms.entries()) {
    if (r.phase === 'lobby' && now - (r.createdAt || now) > STALE_LOBBY_TTL_MS) {
      clearRoomTimers(rc);
      clearPendingRematch(rc);
      rooms.delete(rc);
    }
  }
}

function sanitizePlayerForClient(p, room, revealActiveSolve = false) {
  const activeResult = room.currentRoundResults
    ? room.currentRoundResults.find((r) => sid(r.playerId) === sid(p.playerId)) || null
    : null;

  return {
    playerId: sid(p.playerId),
    userId: p.isBot ? null : sid(p.userId),
    username: p.username,
    avatar: p.avatar,
    elo: p.elo,
    tier: getRankTier(p.elo),
    wcaId: p.wcaVerified ? p.wcaId || null : null,
    wcaVerified: Boolean(p.wcaVerified),
    wcaStats: p.wcaVerified && p.wcaStats ? p.wcaStats : null,
    isBot: Boolean(p.isBot),
    isHost: Boolean(p.isHost),
    ready: Boolean(p.ready),
    connected: Boolean(p.connected),
    status: p.status || 'scrambling',
    scrambleReady: Boolean(room.scrambleReadySet && room.scrambleReadySet.has(sid(p.playerId))),
    focusLosses: p.roundFocusLosses || 0,
    totalFocusLosses: p.totalFocusLosses || 0,
    roundsWon: p.roundsWon || 0,
    rematchReady: Boolean(p.rematchReady),
    nextRoundReady: Boolean(room.nextReadySet && room.nextReadySet.has(sid(p.playerId))),
    lastResult: revealActiveSolve
      ? activeResult
      : activeResult
        ? { submitted: true, penalty: activeResult.penalty }
        : null
  };
}

function serializeRoom(room, revealResults = false) {
  const currentRoundObj = room.rounds[room.currentRound - 1] || null;
  return {
    roomCode: room.roomCode,
    mode: room.mode,
    format: room.format,
    targetWins: targetWinsForFormat(room.format),
    phase: room.phase, // 'lobby' | 'countdown' | 'scrambling' | 'inspection' | 'racing' | 'round_complete' | 'completed'
    currentRound: room.currentRound,
    scramble: currentRoundObj ? currentRoundObj.scramble : '',
    scrambleDurationMs: SCRAMBLE_DURATION_MS,
    scrambleEndsAt: room.scrambleEndsAt || null,
    inspectionStartedAt: room.inspectionStartedAt || null,
    inspectionEndsAt: room.inspectionEndsAt || null,
    players: room.players.map((p) => sanitizePlayerForClient(p, room, revealResults)),
    roundHistory: room.rounds
      .filter((r) => r.completed)
      .map((r) => ({
        roundNumber: r.roundNumber,
        scramble: r.scramble,
        results: r.results.map((x) => ({ ...x, playerId: sid(x.playerId) })),
        winnerPlayerId: r.winnerPlayerId ? sid(r.winnerPlayerId) : null
      })),
    winnerId: room.winnerId ? sid(room.winnerId) : null,
    matchSummary: room.matchSummary || null
  };
}

function removeFromQueue(userId) {
  const uid = sid(userId);
  const idx = rankedQueue.findIndex((entry) => sid(entry.userId) === uid);
  if (idx !== -1) {
    rankedQueue.splice(idx, 1);
    return true;
  }
  return false;
}

function findUserActiveRoom(userId) {
  const uid = sid(userId);
  for (const room of rooms.values()) {
    if (room.phase !== 'completed' && room.players.some((p) => !p.isBot && sid(p.userId) === uid)) {
      return room;
    }
  }
  return null;
}

function getEffectiveTimeMs(timeMs, penalty) {
  if (penalty === 'DNF') return null;
  if (penalty === '+2') return timeMs + 2000;
  return timeMs;
}

function estimateGhostSolveMs(ghostElo) {
  const { minMs } = getMinValid3x3Ms();
  const baseSec = Math.max(7.5, Math.min(42, 22 * Math.pow(0.76, (ghostElo - 1200) / 250)));
  const variance = 0.88 + Math.random() * 0.24;
  const rawMs = Math.round(baseSec * variance * 1000);
  const penalty = Math.random() < 0.05 ? '+2' : 'NONE';
  return { timeMs: Math.max(minMs + 1000, rawMs), penalty };
}

function beginInspectionPhase(room) {
  if (!room || room.phase !== 'scrambling') return;
  clearRoomTimers(room.roomCode);

  const now = Date.now();
  room.phase = 'inspection';
  room.inspectionStartedAt = now;
  room.inspectionEndsAt = now + INSPECTION_DURATION_MS;
  room.scrambleEndsAt = null;

  room.players.forEach((p) => {
    p.status = 'inspecting';
    p.solveStartedAt = null;
    p.solveEndedAt = null;
  });

  ioInstance.to(room.roomCode).emit('round:inspection', serializeRoom(room, false));

  // If ghost match, schedule realistic ghost start + finish relative to inspection
  if (room.mode === 'ghost') {
    const ghost = room.players.find((p) => p.isBot);
    if (ghost) {
      const roundNum = room.currentRound;
      const startDelayMs = 2500 + Math.floor(Math.random() * 4500);
      const solvePlan = estimateGhostSolveMs(ghost.elo);

      const tStart = setTimeout(() => {
        const active = rooms.get(room.roomCode);
        if (!active || active.currentRound !== roundNum) return;
        if (active.phase !== 'inspection' && active.phase !== 'racing') return;
        active.phase = 'racing';
        ghost.status = 'solving';
        ghost.solveStartedAt = Date.now();
        ioInstance.to(room.roomCode).emit('player:status_update', {
          playerId: sid(ghost.playerId),
          status: 'solving',
          focusLosses: 0
        });
      }, startDelayMs);

      const tFinish = setTimeout(() => {
        const active = rooms.get(room.roomCode);
        if (!active || active.currentRound !== roundNum) return;
        if (active.phase !== 'inspection' && active.phase !== 'racing') return;
        submitRoundResult(active, ghost.playerId, roundNum, solvePlan.timeMs, solvePlan.penalty);
      }, startDelayMs + solvePlan.timeMs);

      addRoomTimer(room.roomCode, tStart);
      addRoomTimer(room.roomCode, tFinish);
    }
  }

  // Enforce WCA 17s auto-DNF for any player who never started solving during inspection
  const roundNumForDnf = room.currentRound;
  const dnfTimer = setTimeout(() => {
    const active = rooms.get(room.roomCode);
    if (!active || active.currentRound !== roundNumForDnf) return;
    if (active.phase !== 'inspection' && active.phase !== 'racing') return;
    active.players.forEach((p) => {
      const alreadySubmitted = active.currentRoundResults.some((r) => sid(r.playerId) === sid(p.playerId));
      if (!alreadySubmitted && p.status === 'inspecting' && !p.isBot) {
        submitRoundResult(active, p.playerId, roundNumForDnf, 0, 'DNF');
      }
    });
  }, INSPECTION_DURATION_MS + 2200);
  addRoomTimer(room.roomCode, dnfTimer);
}

function startRound(room) {
  clearRoomTimers(room.roomCode);
  const roundNumber = room.currentRound;
  const scramble = generateWcaScramble(20);
  const now = Date.now();

  // Always allocate brand-new fresh arrays/sets for every round (eliminates Bug A)
  room.currentRoundResults = [];
  room.nextReadySet = new Set();
  room.scrambleReadySet = new Set();
  room.scrambleEndsAt = now + SCRAMBLE_DURATION_MS;
  room.inspectionStartedAt = null;
  room.inspectionEndsAt = null;
  room.phase = 'scrambling';

  room.rounds[roundNumber - 1] = {
    roundNumber,
    scramble,
    results: [],
    winnerPlayerId: null,
    completed: false
  };

  room.players.forEach((p) => {
    p.status = 'scrambling';
    p.solveStartedAt = null;
    p.solveEndedAt = null;
    p.roundFocusLosses = 0;
  });

  // Bot is immediately ready to move past scramble once human clicks Scramble Ready
  const bot = room.players.find((p) => p.isBot);
  if (bot) {
    room.scrambleReadySet.add(sid(bot.playerId));
  }

  ioInstance.to(room.roomCode).emit('round:start', serializeRoom(room, false));

  // Auto-advance to forced WCA inspection when common scramble countdown hits 0
  const scrambleTimer = setTimeout(() => {
    const active = rooms.get(room.roomCode);
    if (!active || active.currentRound !== roundNumber || active.phase !== 'scrambling') return;
    beginInspectionPhase(active);
  }, SCRAMBLE_DURATION_MS);
  addRoomTimer(room.roomCode, scrambleTimer);
}

function startMatchSequence(room, emitAccepted = false) {
  clearRoomTimers(room.roomCode);
  clearPendingRematch(room.roomCode);
  clearCompletedCleanup(room.roomCode);

  room.phase = 'countdown';
  room.currentRound = 1;
  room.rounds = [];
  room.currentRoundResults = [];
  room.nextReadySet = new Set();
  room.scrambleReadySet = new Set();
  room.winnerId = null;
  room.matchSummary = null;
  room.scrambleEndsAt = null;
  room.inspectionStartedAt = null;
  room.inspectionEndsAt = null;
  room.summaryParticipants = null;

  room.players.forEach((p) => {
    p.roundsWon = 0;
    p.status = 'scrambling';
    p.solveStartedAt = null;
    p.solveEndedAt = null;
    p.roundFocusLosses = 0;
    p.totalFocusLosses = 0;
    p.rematchReady = false;
  });

  const payload = {
    room: serializeRoom(room, false),
    countdownSec: 3
  };

  if (emitAccepted) {
    ioInstance.to(room.roomCode).emit('rematch:accepted', payload);
  } else {
    ioInstance.to(room.roomCode).emit('match:found', payload);
  }

  const t = setTimeout(() => {
    const active = rooms.get(room.roomCode);
    if (!active || active.phase !== 'countdown') return;
    startRound(active);
  }, 3000);
  addRoomTimer(room.roomCode, t);
}

async function computePlayerBaselineMs(userId) {
  try {
    const [recentPractice, recentCleanMatches] = await Promise.all([
      SolveHistory.find({
        user: userId,
        isDeleted: false,
        penalty: { $ne: 'DNF' },
        isManual: { $ne: true },
        verificationStatus: { $ne: 'flagged' }
      })
        .sort({ date: -1 })
        .limit(30)
        .select('timeMs penalty')
        .lean(),
      Match.find({
        'players.userId': userId,
        mode: { $in: ['ranked', 'ghost'] },
        flagged: { $ne: true },
        status: { $ne: 'flagged' }
      })
        .sort({ createdAt: -1 })
        .limit(15)
        .select('players rounds')
        .lean()
    ]);

    const times = [];
    for (const s of recentPractice) {
      const eff = s.timeMs + (s.penalty === '+2' ? 2000 : 0);
      if (Number.isFinite(eff) && eff > 0) times.push(eff);
    }

    const uidStr = sid(userId);
    for (const m of recentCleanMatches) {
      const pEntry = (m.players || []).find((pl) => pl.userId && sid(pl.userId) === uidStr);
      const pKey = pEntry ? sid(pEntry.playerKey) : uidStr;
      for (const r of m.rounds || []) {
        const res = (r.results || []).find((x) => sid(x.playerId) === pKey);
        if (res && res.penalty !== 'DNF' && Number.isFinite(res.effectiveTimeMs) && res.effectiveTimeMs > 0) {
          times.push(res.effectiveTimeMs);
        }
      }
    }

    // Skip cleanly for new accounts with fewer than 5 established solves
    if (times.length < 5) return null;

    times.sort((a, b) => a - b);
    if (times.length >= 10) {
      const trim = Math.floor(times.length * 0.1);
      const sliced = times.slice(trim, times.length - trim);
      const sum = sliced.reduce((acc, v) => acc + v, 0);
      return sum / sliced.length;
    }

    // Median for 5–9 solves so a single fluke solve doesn't skew baseline
    const mid = Math.floor(times.length / 2);
    return times.length % 2 === 0 ? (times[mid - 1] + times[mid]) / 2 : times[mid];
  } catch {
    return null;
  }
}

async function finalizeMatch(room, winnerPlayerId, status = 'completed') {
  if (room.phase === 'completed') return;
  room.phase = 'completed';
  const normalizedWinnerId = winnerPlayerId ? sid(winnerPlayerId) : null;
  room.winnerId = normalizedWinnerId;
  clearRoomTimers(room.roomCode);

  room.players.forEach((p) => {
    clearDisconnectTimer(room.roomCode, p.userId);
  });

  const isRanked = room.mode === 'ranked';
  const isGhost = room.mode === 'ghost';
  const isRated = isRanked || isGhost;
  const isFastDevMode = process.env.ALLOW_FAST_DEV_SOLVES === 'true';
  const { minMs: floorMs, wrSingleMs } = getMinValid3x3Ms();

  // Pass 1: Collect player stats, run personal baseline outlier checks, and detect ANY hard anti-cheat flag across the match
  const preparedPlayers = [];
  const matchFlagCodes = new Set();
  const matchFlagReasons = [];
  const addFlagReason = (code, reason) => {
    matchFlagCodes.add(code);
    if (!matchFlagReasons.includes(reason)) {
      matchFlagReasons.push(reason);
    }
  };

  for (const p of room.players) {
    const pid = sid(p.playerId);
    const playerValidTimes = [];
    const playerFlags = new Set();
    let userDoc = null;
    let eloBefore = p.elo;

    if (!p.isBot && p.userId) {
      try {
        userDoc = await User.findById(p.userId);
        if (userDoc) {
          eloBefore = typeof userDoc.elo === 'number' ? userDoc.elo : 1200;
        }
      } catch (err) {
        console.error('Error loading user for Elo finalize:', err);
      }
    }

    const roundEntries = [];
    for (const r of room.rounds) {
      const entry = r.results.find((res) => sid(res.playerId) === pid);
      if (entry) {
        roundEntries.push(entry);
        if (entry.effectiveTimeMs !== null) {
          playerValidTimes.push(entry.effectiveTimeMs);
        }
        if (Array.isArray(entry.cheatFlags)) {
          entry.cheatFlags.forEach((f) => playerFlags.add(f));
        }

        // Check hard match-voiding flags on Rated non-DNF solves
        if (isRated && !p.isBot && entry.penalty !== 'DNF' && entry.effectiveTimeMs !== null) {
          if (
            !isFastDevMode &&
            Array.isArray(entry.cheatFlags) &&
            entry.cheatFlags.includes('IMPOSSIBLE_TIME')
          ) {
            addFlagReason(
              'IMPOSSIBLE_TIME',
              `Time below WCA sanity floor (~${(floorMs / 1000).toFixed(2)}s)`
            );
          }
          if (
            Array.isArray(entry.cheatFlags) &&
            entry.cheatFlags.includes('TIME_DRIFT') &&
            (Number(entry.serverDriftMs) || 0) > 1500
          ) {
            addFlagReason('TIME_DRIFT', 'Server timestamp drift detected');
          }
        }
      }
    }

    // Layer C: WCA-Aware Personal Baseline Outlier Detection (skipped when ALLOW_FAST_DEV_SOLVES=true for dev QA)
    if (isRated && !isFastDevMode && !p.isBot && userDoc && playerValidTimes.length > 0) {
      const practiceBaselineMs = await computePlayerBaselineMs(userDoc._id);
      const hasWca =
        Boolean(userDoc.wcaVerified) &&
        typeof userDoc.wcaStats?.threeByThreeAvgMs === 'number' &&
        userDoc.wcaStats.threeByThreeAvgMs > 0;
      const wcaAvgMs = hasWca ? Number(userDoc.wcaStats.threeByThreeAvgMs) : null;
      const wcaSingleMs =
        userDoc.wcaVerified &&
        typeof userDoc.wcaStats?.threeByThreeSingleMs === 'number' &&
        userDoc.wcaStats.threeByThreeSingleMs > 0
          ? Number(userDoc.wcaStats.threeByThreeSingleMs)
          : null;

      const trustedAvgMs =
        wcaAvgMs !== null
          ? practiceBaselineMs !== null
            ? Math.min(practiceBaselineMs, wcaAvgMs)
            : wcaAvgMs
          : practiceBaselineMs;

      if (trustedAvgMs !== null) {
        const isOutlier = playerValidTimes.some((effectiveTimeMs) => {
          // Verified WCA cubers matching within 15% of their official 3x3 single are never flagged
          if (wcaSingleMs !== null && effectiveTimeMs >= wcaSingleMs * 0.85) {
            return false;
          }
          if (trustedAvgMs >= 12000) {
            return effectiveTimeMs < trustedAvgMs * 0.45 && effectiveTimeMs < 10000;
          }
          return effectiveTimeMs < trustedAvgMs * 0.55;
        });
        if (isOutlier) {
          playerFlags.add('OUTLIER_PACE');
          addFlagReason('OUTLIER_PACE', 'Solve pace far outside personal baseline');
        }
      }
    }

    const bestTimeMs = playerValidTimes.length > 0 ? Math.min(...playerValidTimes) : null;
    const avgTimeMs =
      playerValidTimes.length > 0
        ? Math.round(playerValidTimes.reduce((a, b) => a + b, 0) / playerValidTimes.length)
        : null;

    preparedPlayers.push({
      p,
      pid,
      userDoc,
      eloBefore,
      bestTimeMs,
      avgTimeMs,
      playerFlags
    });
  }

  const matchFlagged = isRated && matchFlagCodes.size > 0;
  const finalStatus = matchFlagged ? 'flagged' : status;
  const flagReason = matchFlagged ? matchFlagReasons.join(' • ') : null;
  const flagCodes = matchFlagged ? Array.from(matchFlagCodes) : [];

  // Pass 2: Symmetric Elo application — if flagged, BOTH players get 0 delta and NO win/loss/streak changes
  const matchPlayers = [];
  const dbUpdates = [];

  for (const item of preparedPlayers) {
    const { p, pid, userDoc, eloBefore, bestTimeMs, avgTimeMs, playerFlags } = item;
    const oppItem = preparedPlayers.find((o) => o.pid !== pid);
    const won = normalizedWinnerId !== null && normalizedWinnerId === pid;
    const isDraw = normalizedWinnerId === null;

    let eloAfter = eloBefore;
    let eloDelta = 0;
    let eloWithheld = false;

    if (!p.isBot && userDoc && isRated) {
      if (matchFlagged) {
        // Symmetric voiding: honest opponent NEVER loses Elo, flagged winner gains nothing, no W/L/streak update
        eloWithheld = true;
        eloAfter = eloBefore;
        eloDelta = 0;
      } else if (!isDraw) {
        const totalMatches = (userDoc.multiplayerWins || 0) + (userDoc.multiplayerLosses || 0);
        const calc = calculateEloDelta({
          playerElo: eloBefore,
          opponentElo: oppItem ? oppItem.eloBefore : 1200,
          score: won ? 1 : 0,
          totalMatches,
          cap: isGhost ? 12 : null
        });
        eloAfter = calc.eloAfter;
        eloDelta = calc.eloDelta;

        const nextBestElo = Math.max(
          typeof userDoc.bestElo === 'number' ? userDoc.bestElo : eloBefore,
          eloAfter
        );
        const nextStreak = won ? (userDoc.multiplayerStreak || 0) + 1 : 0;

        dbUpdates.push(
          User.findByIdAndUpdate(
            userDoc._id,
            {
              $set: {
                elo: eloAfter,
                bestElo: nextBestElo,
                multiplayerStreak: nextStreak
              },
              $inc: won ? { multiplayerWins: 1 } : { multiplayerLosses: 1 }
            },
            { returnDocument: 'after' }
          ).then(() => evaluateAchievements(userDoc._id).catch(() => {}))
        );
      }

      p.elo = eloAfter;
    }

    matchPlayers.push({
      userId: p.isBot ? null : p.userId,
      playerKey: pid,
      username: p.username,
      avatar: p.avatar,
      wcaId: p.wcaVerified ? p.wcaId || null : null,
      wcaVerified: Boolean(p.wcaVerified),
      wcaStats: p.wcaVerified && p.wcaStats ? p.wcaStats : null,
      isBot: Boolean(p.isBot),
      eloBefore,
      eloAfter,
      eloDelta,
      eloWithheld,
      cheatFlags: Array.from(playerFlags),
      focusLosses: p.totalFocusLosses || 0,
      roundsWon: p.roundsWon || 0,
      bestTimeMs,
      avgTimeMs
    });
  }

  await Promise.allSettled(dbUpdates);

  const roundRecords = room.rounds
    .filter((r) => r.completed)
    .map((r) => ({
      roundNumber: r.roundNumber,
      scramble: r.scramble,
      results: r.results.map((res) => ({ ...res, playerId: sid(res.playerId) })),
      winnerPlayerId: r.winnerPlayerId ? sid(r.winnerPlayerId) : null
    }));

  let savedMatchId = null;
  try {
    const matchDoc = await Match.create({
      roomCode: room.roomCode,
      mode: room.mode,
      format: room.format,
      status: finalStatus,
      flagged: matchFlagged,
      flagReason,
      flagCodes,
      eloVoided: Boolean(isRanked && matchFlagged),
      reportStatus: 'open',
      moderationNote: '',
      reports: [],
      players: matchPlayers,
      rounds: roundRecords,
      winnerId: normalizedWinnerId,
      createdAt: new Date()
    });
    savedMatchId = String(matchDoc._id);

    if (isRanked && matchFlagged) {
      const { sendAdminAlertEmail } = require('./emailService');
      const playersLabel = matchPlayers.map((p) => p.username).join(' vs ');
      sendAdminAlertEmail({
        subject: `Auto-Flagged Ranked Match: ${playersLabel || room.roomCode}`,
        summaryLines: [
          `Flags: ${flagCodes.join(', ') || 'ANTI_CHEAT'}`,
          `Reason: ${flagReason || 'Anti-cheat check triggered'}`,
          `Room: ${room.roomCode} (${room.format.toUpperCase()})`,
          `Elo delta withheld automatically.`
        ],
        matchId: savedMatchId
      }).catch((err) => console.error('Admin alert email failed (auto-flag):', err.message));
    }
  } catch (err) {
    console.error('Failed to persist Match document:', err);
  }

  room.matchSummary = {
    matchId: savedMatchId,
    roomCode: room.roomCode,
    mode: room.mode,
    format: room.format,
    status: finalStatus,
    flagged: matchFlagged,
    flagReason,
    flagCodes,
    winnerId: normalizedWinnerId,
    players: matchPlayers,
    rounds: roundRecords
  };

  // Emit rank_tier notifications ONLY on tier changes or flagged Ranked matches (never routine wins/losses)
  if (isRanked && savedMatchId) {
    const { createNotification } = require('../controllers/notificationController');
    const TIER_ORDER = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Grandmaster'];

    for (const mp of matchPlayers) {
      if (mp.isBot || !mp.userId) continue;
      if (matchFlagged) {
        await createNotification({
          recipient: mp.userId,
          type: 'rank_tier',
          title: 'Ranked Match Voided',
          content: `Elo unchanged — ${flagReason || 'anti-cheat check triggered'}.`,
          dedupeKey: `rank_flag:${savedMatchId}:${sid(mp.userId)}`,
          route: '/multiplayer',
          unread: true
        });
      } else {
        const oldTier = getRankTier(mp.eloBefore);
        const newTier = getRankTier(mp.eloAfter);
        if (oldTier !== newTier) {
          const promoted = TIER_ORDER.indexOf(newTier) > TIER_ORDER.indexOf(oldTier);
          await createNotification({
            recipient: mp.userId,
            type: 'rank_tier',
            title: promoted ? `Promoted to ${newTier}` : `Moved to ${newTier}`,
            content: `Your Ranked Elo moved from ${mp.eloBefore} to ${mp.eloAfter}.`,
            dedupeKey: `rank_tier:${savedMatchId}:${sid(mp.userId)}`,
            route: '/multiplayer',
            unread: true
          });
        }
      }
    }
  }

  // Track players still viewing MatchSummaryModal so rematch offers never hit the Hub
  room.summaryParticipants = new Set(
    room.players.filter((p) => !p.isBot && p.userId).map((p) => sid(p.userId))
  );

  // Emit to the room (both connected players receive identical symmetric payload)
  ioInstance.to(room.roomCode).emit('match:complete', room.matchSummary);
  scheduleCompletedRoomCleanup(room.roomCode);
}

async function submitRoundResult(room, rawPlayerId, submittedRoundNumber, rawTimeMs, rawPenalty = 'NONE') {
  if (!room) return { error: 'Room not found.' };
  if (room.phase !== 'racing' && room.phase !== 'inspection') {
    return { error: 'Round is not currently active.' };
  }

  // Bug A guard: strictly enforce matching roundNumber
  if (Number(submittedRoundNumber) !== Number(room.currentRound)) {
    return { ignored: true };
  }

  const pid = sid(rawPlayerId);
  const player = room.players.find((p) => sid(p.playerId) === pid);
  if (!player) return { error: 'Player not found in match.' };

  const roundObj = room.rounds[room.currentRound - 1];
  if (!roundObj || roundObj.completed) return { ignored: true };

  // Bug A guard: reject duplicate submission for the same round
  if (room.currentRoundResults.some((r) => sid(r.playerId) === pid)) {
    return { ignored: true };
  }

  const now = Date.now();
  player.solveEndedAt = now;

  let penalty = rawPenalty === '+2' || rawPenalty === 'DNF' ? rawPenalty : 'NONE';
  if (penalty !== 'DNF') {
    if (
      typeof rawTimeMs !== 'number' ||
      !Number.isFinite(rawTimeMs) ||
      rawTimeMs < 0 ||
      rawTimeMs > MAX_SOLVE_MS
    ) {
      return { error: 'Invalid solve time value.' };
    }
  }
  let timeMs = penalty === 'DNF' ? 0 : Math.round(rawTimeMs);
  let serverDriftMs = 0;
  const cheatFlags = [];
  const isFastDevMode = process.env.ALLOW_FAST_DEV_SOLVES === 'true';
  const { minMs: floorMs } = getMinValid3x3Ms();

  // Dynamic multi-layer anti-cheat checks (non-bot, non-DNF)
  if (!player.isBot && penalty !== 'DNF') {
    if (player.solveStartedAt) {
      const serverElapsedMs = Math.max(0, now - player.solveStartedAt);
      serverDriftMs = Math.abs(timeMs - serverElapsedMs);
      if (serverDriftMs > 500) {
        cheatFlags.push('TIME_DRIFT');
        timeMs = serverElapsedMs;
      }
    } else if (room.mode === 'ranked' || room.mode === 'ghost') {
      // Missing server-stamped start event on a rated solve
      serverDriftMs = 9999;
      cheatFlags.push('TIME_DRIFT');
    }

    if (!isFastDevMode && timeMs < floorMs) {
      cheatFlags.push('IMPOSSIBLE_TIME');
    }
  }

  // WCA inspection overage guard
  if (!player.isBot && room.inspectionStartedAt && player.solveStartedAt) {
    const inspectionElapsed = player.solveStartedAt - room.inspectionStartedAt;
    if (inspectionElapsed >= 17000) {
      penalty = 'DNF';
    } else if (inspectionElapsed >= 15000 && penalty === 'NONE') {
      penalty = '+2';
    }
  }

  const effectiveTimeMs = getEffectiveTimeMs(timeMs, penalty);
  player.status = 'finished';

  const resultRecord = {
    playerId: pid,
    timeMs,
    penalty,
    effectiveTimeMs,
    cheatFlags,
    serverDriftMs,
    focusLosses: player.roundFocusLosses || 0
  };

  room.currentRoundResults = [...room.currentRoundResults, resultRecord];
  roundObj.results = room.currentRoundResults.map((r) => ({ ...r }));

  ioInstance.to(room.roomCode).emit('player:status_update', {
    playerId: pid,
    status: 'finished',
    submitted: true,
    penalty,
    focusLosses: player.roundFocusLosses || 0
  });

  // Complete round strictly once BOTH players have submitted fresh results for this round
  if (room.currentRoundResults.length >= 2) {
    clearRoomTimers(room.roomCode);
    const [rA, rB] = room.currentRoundResults;
    const scoreA = rA.effectiveTimeMs === null ? Infinity : rA.effectiveTimeMs;
    const scoreB = rB.effectiveTimeMs === null ? Infinity : rB.effectiveTimeMs;

    let roundWinnerId = null;
    if (scoreA < scoreB) roundWinnerId = sid(rA.playerId);
    else if (scoreB < scoreA) roundWinnerId = sid(rB.playerId);

    roundObj.winnerPlayerId = roundWinnerId;
    roundObj.completed = true;

    if (roundWinnerId) {
      const winner = room.players.find((p) => sid(p.playerId) === roundWinnerId);
      if (winner) winner.roundsWon = (winner.roundsWon || 0) + 1;
    }

    const targetWins = targetWinsForFormat(room.format);
    const matchWinner = room.players.find((p) => (p.roundsWon || 0) >= targetWins) || null;

    room.phase = 'round_complete';

    ioInstance.to(room.roomCode).emit('round:complete', {
      roundNumber: roundObj.roundNumber,
      scramble: roundObj.scramble,
      results: roundObj.results,
      winnerPlayerId: roundWinnerId,
      room: serializeRoom(room, true),
      isMatchOver: Boolean(matchWinner)
    });

    if (matchWinner) {
      await finalizeMatch(room, matchWinner.playerId, 'completed');
    } else if (room.mode === 'ghost') {
      const ghost = room.players.find((p) => p.isBot);
      if (ghost) {
        room.nextReadySet.add(sid(ghost.playerId));
      }
    }
  }

  return { ok: true };
}

function tryPairRankedQueue() {
  if (rankedQueue.length < 2) return;
  const now = Date.now();
  const matchedIndices = new Set();

  for (let i = 0; i < rankedQueue.length; i++) {
    if (matchedIndices.has(i)) continue;
    const p1 = rankedQueue[i];
    const waitSteps1 = Math.floor((now - p1.joinedAt) / 3000);
    const range1 = 150 + waitSteps1 * 75;

    for (let j = i + 1; j < rankedQueue.length; j++) {
      if (matchedIndices.has(j)) continue;
      const p2 = rankedQueue[j];
      if (sid(p1.userId) === sid(p2.userId)) continue;

      const waitSteps2 = Math.floor((now - p2.joinedAt) / 3000);
      const range2 = 150 + waitSteps2 * 75;
      if (Math.abs(p1.elo - p2.elo) <= Math.max(range1, range2)) {
        matchedIndices.add(i);
        matchedIndices.add(j);

        const roomCode = generateRoomCode(rooms);
        const room = {
          roomCode,
          mode: 'ranked',
          format: 'bo3',
          phase: 'countdown',
          currentRound: 1,
          rounds: [],
          currentRoundResults: [],
          nextReadySet: new Set(),
          scrambleReadySet: new Set(),
          winnerId: null,
          matchSummary: null,
          players: [
            {
              playerId: sid(p1.userId),
              userId: sid(p1.userId),
              socketId: p1.socketId,
              username: p1.username,
              avatar: p1.avatar,
              elo: p1.elo,
              wcaId: p1.wcaId || null,
              wcaVerified: Boolean(p1.wcaVerified),
              wcaStats: p1.wcaStats || null,
              isBot: false,
              isHost: true,
              ready: true,
              connected: true,
              status: 'scrambling',
              solveStartedAt: null,
              solveEndedAt: null,
              roundFocusLosses: 0,
              totalFocusLosses: 0,
              roundsWon: 0,
              rematchReady: false
            },
            {
              playerId: sid(p2.userId),
              userId: sid(p2.userId),
              socketId: p2.socketId,
              username: p2.username,
              avatar: p2.avatar,
              elo: p2.elo,
              wcaId: p2.wcaId || null,
              wcaVerified: Boolean(p2.wcaVerified),
              wcaStats: p2.wcaStats || null,
              isBot: false,
              isHost: false,
              ready: true,
              connected: true,
              status: 'scrambling',
              solveStartedAt: null,
              solveEndedAt: null,
              roundFocusLosses: 0,
              totalFocusLosses: 0,
              roundsWon: 0,
              rematchReady: false
            }
          ]
        };
        rooms.set(roomCode, room);

        const s1 = ioInstance.sockets.sockets.get(p1.socketId);
        const s2 = ioInstance.sockets.sockets.get(p2.socketId);
        if (s1) s1.join(roomCode);
        if (s2) s2.join(roomCode);

        startMatchSequence(room, false);
        break;
      }
    }
  }

  if (matchedIndices.size > 0) {
    const remaining = rankedQueue.filter((_, idx) => !matchedIndices.has(idx));
    rankedQueue.length = 0;
    rankedQueue.push(...remaining);
    broadcastPresence();
  }
}

function handleSummaryParticipantExit(roomCode, exitingUserId, exitingUsername) {
  const room = rooms.get(roomCode);
  if (!room || room.phase !== 'completed') return;

  const uid = sid(exitingUserId);
  const actorName = exitingUsername || 'Opponent';

  if (room.summaryParticipants) {
    room.summaryParticipants.delete(uid);
  }

  const pending = pendingRematches.get(roomCode);
  if (pending && (sid(pending.fromUserId) === uid || sid(pending.toUserId) === uid)) {
    const remainingId = sid(pending.fromUserId) === uid ? sid(pending.toUserId) : sid(pending.fromUserId);
    clearPendingRematch(roomCode);

    if (remainingId && room.summaryParticipants && room.summaryParticipants.has(remainingId)) {
      emitToUser(remainingId, 'rematch:declined', {
        roomCode,
        reason: 'left',
        declinedBy: actorName,
        declinedByUsername: actorName,
        declinedByUserId: uid
      });
    }
    emitToUser(uid, 'rematch:closed', { roomCode, reason: 'left' });
  } else if (room.summaryParticipants && room.summaryParticipants.size > 0) {
    for (const remainingId of room.summaryParticipants) {
      emitToUser(remainingId, 'room:opponent_left', {
        roomCode,
        leftUserId: uid,
        leftUsername: actorName
      });
    }
  }

  if (!room.summaryParticipants || room.summaryParticipants.size === 0) {
    clearCompletedCleanup(roomCode);
    clearPendingRematch(roomCode);
    clearRoomTimers(roomCode);
    rooms.delete(roomCode);
  } else {
    scheduleCompletedRoomCleanup(roomCode);
  }
}

function declineRematchForRoom(roomCode, reason, declinedByUsername, declinedByUserId = '') {
  const actorId = sid(declinedByUserId);
  const actorName = declinedByUsername || 'Opponent';
  const payload = {
    roomCode,
    reason,
    declinedBy: actorName,
    declinedByUsername: actorName,
    declinedByUserId: actorId
  };

  const pending = pendingRematches.get(roomCode);
  if (pending) {
    if (reason === 'declined') {
      // Only send declined notification to the requester; close decliner's modal silently
      emitToUser(pending.fromUserId, 'rematch:declined', payload);
      emitToUser(pending.toUserId, 'rematch:closed', { roomCode, reason });
    } else if (reason === 'cancelled') {
      emitToUser(pending.toUserId, 'rematch:declined', payload);
      emitToUser(pending.fromUserId, 'rematch:closed', { roomCode, reason });
    } else {
      emitToUser(pending.fromUserId, 'rematch:declined', payload);
      if (sid(pending.toUserId) !== actorId) {
        emitToUser(pending.toUserId, 'rematch:declined', payload);
      }
    }
    clearPendingRematch(roomCode);
  } else {
    const room = rooms.get(roomCode);
    if (room) {
      ioInstance.to(roomCode).emit('rematch:declined', payload);
    }
  }
}

function initMultiplayerSocket(io) {
  ioInstance = io;
  if (queueInterval) clearInterval(queueInterval);
  queueInterval = setInterval(tryPairRankedQueue, 1000);
  if (typeof queueInterval.unref === 'function') queueInterval.unref();
  if (lobbySweepInterval) clearInterval(lobbySweepInterval);
  lobbySweepInterval = setInterval(pruneStaleLobbies, 60 * 1000);
  if (typeof lobbySweepInterval.unref === 'function') lobbySweepInterval.unref();

  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '');
      if (!token) return next(new Error('Authentication token required'));
      const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
      const userDoc = await User.findById(decoded.id).select(
        'username name email emailVerified avatar elo bestElo multiplayerWins multiplayerLosses multiplayerStreak wcaId wcaVerified wcaStats suspended'
      );
      if (!userDoc) return next(new Error('User account not found'));
      if (userDoc.suspended) return next(new Error('This account has been suspended.'));
      const { isAdminEmail } = require('../utils/adminConfig');

      socket.user = {
        id: sid(userDoc._id),
        username: userDoc.username || userDoc.name || 'Cuber',
        avatar: userDoc.avatar || '',
        elo: typeof userDoc.elo === 'number' ? userDoc.elo : 1200,
        isAdmin: Boolean(userDoc.emailVerified && isAdminEmail(userDoc.email)),
        ...pickPublicWca(userDoc)
      };
      return next();
    } catch {
      return next(new Error('Invalid authentication token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = sid(socket.user.id);
    const { username, avatar, elo } = socket.user;

    // Per-socket throttle: max 25 mutating actions / 10 seconds (headroom for fast Bo3 rounds)
    const actionTimestamps = [];
    const allowSocketAction = () => {
      const now = Date.now();
      while (actionTimestamps.length > 0 && now - actionTimestamps[0] > 10000) {
        actionTimestamps.shift();
      }
      if (actionTimestamps.length >= 25) {
        socket.emit('match:error', { message: 'Too many requests. Please slow down.' });
        return false;
      }
      actionTimestamps.push(now);
      return true;
    };

    // Personal user channel so rematch offers always deliver even if user returned to Hub
    socket.join(`user:${userId}`);

    const existingSet = onlineUsers.get(userId) || new Set();
    existingSet.add(socket.id);
    onlineUsers.set(userId, existingSet);
    broadcastPresence();

    // Auto-resume active match within 15s grace window
    const activeRoom = findUserActiveRoom(userId);
    if (activeRoom) {
      const player = activeRoom.players.find((p) => !p.isBot && sid(p.userId) === userId);
      if (player) {
        player.socketId = socket.id;
        player.connected = true;
        clearDisconnectTimer(activeRoom.roomCode, userId);
        socket.join(activeRoom.roomCode);
        socket.emit('room:state', serializeRoom(activeRoom, activeRoom.phase === 'round_complete' || activeRoom.phase === 'completed'));
        socket.to(activeRoom.roomCode).emit('opponent:reconnected', { playerId: sid(player.playerId) });
      }
    }

    // ---- RANKED QUEUE ----
    socket.on('queue:join', async () => {
      if (!allowSocketAction()) return;
      if (socket.user.isAdmin) {
        return socket.emit('match:error', { message: 'Admin accounts cannot join matchmaking.' });
      }
      try {
        removeFromQueue(userId);
        const fresh = await User.findById(userId).select('elo username name avatar wcaId wcaVerified wcaStats');
        const liveElo = fresh && typeof fresh.elo === 'number' ? fresh.elo : elo;
        const wcaInfo = pickPublicWca(fresh || socket.user);
        socket.user.elo = liveElo;

        rankedQueue.push({
          userId,
          socketId: socket.id,
          username: fresh?.username || fresh?.name || username,
          avatar: fresh?.avatar || avatar,
          elo: liveElo,
          ...wcaInfo,
          joinedAt: Date.now()
        });
        socket.emit('queue:joined', { queueCount: getQueueCount(), elo: liveElo });
        broadcastPresence();
        tryPairRankedQueue();
      } catch {
        socket.emit('match:error', { message: 'Failed to join ranked queue.' });
      }
    });

    socket.on('queue:leave', () => {
      removeFromQueue(userId);
      socket.emit('queue:left');
      broadcastPresence();
    });

    // ---- ELO-MATCHED GHOST ----
    socket.on('queue:start_ghost', async () => {
      if (!allowSocketAction()) return;
      if (socket.user.isAdmin) {
        return socket.emit('match:error', { message: 'Admin accounts cannot join matchmaking.' });
      }
      try {
        if (rooms.size >= MAX_ROOMS) {
          return socket.emit('match:error', { message: 'Server match capacity reached. Try again shortly.' });
        }
        const existingRoom = findUserActiveRoom(userId);
        if (existingRoom) {
          return socket.emit('match:error', { message: 'You are already in an active match.' });
        }
        removeFromQueue(userId);
        broadcastPresence();

        const fresh = await User.findById(userId).select('elo username name avatar wcaId wcaVerified wcaStats');
        const liveElo = fresh && typeof fresh.elo === 'number' ? fresh.elo : elo;
        const wcaInfo = pickPublicWca(fresh || socket.user);
        const pick = GHOST_PROFILES[Math.floor(Math.random() * GHOST_PROFILES.length)];
        const ghostElo = Math.max(100, liveElo + Math.round((Math.random() - 0.5) * 90));
        const roomCode = generateRoomCode(rooms);

        const room = {
          roomCode,
          mode: 'ghost',
          format: 'bo3',
          phase: 'countdown',
          createdAt: Date.now(),
          currentRound: 1,
          rounds: [],
          currentRoundResults: [],
          nextReadySet: new Set(),
          scrambleReadySet: new Set(),
          winnerId: null,
          matchSummary: null,
          players: [
            {
              playerId: userId,
              userId,
              socketId: socket.id,
              username: fresh?.username || fresh?.name || username,
              avatar: fresh?.avatar || avatar,
              elo: liveElo,
              ...wcaInfo,
              isBot: false,
              isHost: true,
              ready: true,
              connected: true,
              status: 'scrambling',
              solveStartedAt: null,
              solveEndedAt: null,
              roundFocusLosses: 0,
              totalFocusLosses: 0,
              roundsWon: 0,
              rematchReady: false
            },
            {
              playerId: `ghost-${roomCode}`,
              userId: null,
              socketId: null,
              username: pick.name,
              avatar: `https://api.dicebear.com/7.x/bottts-neutral/svg?seed=${pick.seed}-${roomCode}`,
              elo: ghostElo,
              isBot: true,
              isHost: false,
              ready: true,
              connected: true,
              status: 'scrambling',
              solveStartedAt: null,
              solveEndedAt: null,
              roundFocusLosses: 0,
              totalFocusLosses: 0,
              roundsWon: 0,
              rematchReady: true
            }
          ]
        };

        rooms.set(roomCode, room);
        socket.join(roomCode);
        startMatchSequence(room, false);
      } catch {
        socket.emit('match:error', { message: 'Failed to launch Ghost opponent.' });
      }
    });

    // ---- PRIVATE ROOMS ----
    socket.on('room:create', async (payload = {}) => {
      if (!allowSocketAction()) return;
      if (socket.user.isAdmin) {
        return socket.emit('match:error', { message: 'Admin accounts cannot create matches.' });
      }
      try {
        if (rooms.size >= MAX_ROOMS) {
          return socket.emit('match:error', { message: 'Server room capacity reached. Try again shortly.' });
        }
        const existingRoom = findUserActiveRoom(userId);
        if (existingRoom) {
          return socket.emit('match:error', { message: 'Leave your current room before creating a new one.' });
        }
        removeFromQueue(userId);
        broadcastPresence();
        const format = ['bo1', 'bo3', 'bo5'].includes(payload.format) ? payload.format : 'bo3';
        const fresh = await User.findById(userId).select('elo username name avatar wcaId wcaVerified wcaStats');
        const wcaInfo = pickPublicWca(fresh || socket.user);
        const roomCode = generateRoomCode(rooms);

        const room = {
          roomCode,
          mode: 'private',
          format,
          phase: 'lobby',
          createdAt: Date.now(),
          currentRound: 1,
          rounds: [],
          currentRoundResults: [],
          nextReadySet: new Set(),
          scrambleReadySet: new Set(),
          winnerId: null,
          matchSummary: null,
          players: [
            {
              playerId: userId,
              userId,
              socketId: socket.id,
              username: fresh?.username || fresh?.name || username,
              avatar: fresh?.avatar || avatar,
              elo: fresh && typeof fresh.elo === 'number' ? fresh.elo : elo,
              ...wcaInfo,
              isBot: false,
              isHost: true,
              ready: false,
              connected: true,
              status: 'scrambling',
              solveStartedAt: null,
              solveEndedAt: null,
              roundFocusLosses: 0,
              totalFocusLosses: 0,
              roundsWon: 0,
              rematchReady: false
            }
          ]
        };

        rooms.set(roomCode, room);
        socket.join(roomCode);
        socket.emit('room:state', serializeRoom(room, false));
      } catch {
        socket.emit('match:error', { message: 'Failed to create private room.' });
      }
    });

    socket.on('room:join', async (payload = {}) => {
      if (!allowSocketAction()) return;
      if (socket.user.isAdmin) {
        return socket.emit('match:error', { message: 'Admin accounts cannot join matches.' });
      }
      try {
        const roomCode = String(payload.roomCode || '').trim().toUpperCase();
        const room = rooms.get(roomCode);
        if (!room || room.mode !== 'private') {
          return socket.emit('match:error', { message: 'Room not found or has expired.' });
        }
        if (room.phase !== 'lobby') {
          return socket.emit('match:error', { message: 'Match has already started in this room.' });
        }
        const existing = room.players.find((p) => !p.isBot && sid(p.userId) === userId);
        if (!existing) {
          if (room.players.length >= 2) {
            return socket.emit('match:error', { message: 'Room is already full (2/2 players).' });
          }
          const fresh = await User.findById(userId).select('elo username name avatar wcaId wcaVerified wcaStats');
          const wcaInfo = pickPublicWca(fresh || socket.user);
          room.players.push({
            playerId: userId,
            userId,
            socketId: socket.id,
            username: fresh?.username || fresh?.name || username,
            avatar: fresh?.avatar || avatar,
            elo: fresh && typeof fresh.elo === 'number' ? fresh.elo : elo,
            ...wcaInfo,
            isBot: false,
            isHost: false,
            ready: false,
            connected: true,
            status: 'scrambling',
            solveStartedAt: null,
            solveEndedAt: null,
            roundFocusLosses: 0,
            totalFocusLosses: 0,
            roundsWon: 0,
            rematchReady: false
          });
        } else {
          existing.socketId = socket.id;
          existing.connected = true;
        }
        socket.join(roomCode);
        io.to(roomCode).emit('room:state', serializeRoom(room, false));
      } catch {
        socket.emit('match:error', { message: 'Could not join room.' });
      }
    });

    socket.on('room:ready', (payload = {}) => {
      const roomCode = String(payload.roomCode || '').trim().toUpperCase();
      const room = rooms.get(roomCode);
      if (!room || room.phase !== 'lobby') return;
      const player = room.players.find((p) => !p.isBot && sid(p.userId) === userId);
      if (!player) return;

      player.ready = typeof payload.ready === 'boolean' ? payload.ready : !player.ready;
      io.to(roomCode).emit('room:state', serializeRoom(room, false));

      if (room.players.length === 2 && room.players.every((p) => p.ready)) {
        startMatchSequence(room, false);
      }
    });

    socket.on('room:leave', (payload = {}) => {
      const roomCode = String(payload.roomCode || '').trim().toUpperCase();
      const room = rooms.get(roomCode);
      if (!room) return;
      socket.leave(roomCode);
      clearDisconnectTimer(roomCode, userId);

      if (room.phase === 'lobby') {
        room.players = room.players.filter((p) => sid(p.userId) !== userId);
        if (room.players.length === 0) rooms.delete(roomCode);
        else {
          room.players[0].isHost = true;
          io.to(roomCode).emit('room:state', serializeRoom(room, false));
        }
      } else if (room.phase === 'completed') {
        handleSummaryParticipantExit(roomCode, userId, username);
      }
    });

    // ---- BIDIRECTIONAL REMATCH HANDSHAKE (Strictly inside MatchSummaryModal) ----
    socket.on('rematch:offer', (payload = {}) => {
      if (!allowSocketAction()) return;
      const roomCode = String(payload.roomCode || '').trim().toUpperCase();
      const room = rooms.get(roomCode);
      if (!room || room.phase !== 'completed') {
        return socket.emit('rematch:unavailable', {
          roomCode,
          reason: 'opponent_left',
          leftUsername: 'Opponent'
        });
      }
      const me = room.players.find((p) => !p.isBot && sid(p.userId) === userId);
      const opp = room.players.find((p) => sid(p.playerId) !== sid(me?.playerId));
      if (!me || !opp) return;

      // Auto-accept for Ghost matches
      if (opp.isBot) {
        me.socketId = socket.id;
        socket.join(roomCode);
        const t = setTimeout(() => {
          const active = rooms.get(roomCode);
          if (active && active.phase === 'completed') startMatchSequence(active, true);
        }, 650);
        addRoomTimer(roomCode, t);
        return;
      }

      const oppId = sid(opp.userId);
      const oppInSummary = Boolean(room.summaryParticipants && room.summaryParticipants.has(oppId));
      if (!oppInSummary || !onlineUsers.has(oppId)) {
        return socket.emit('rematch:unavailable', {
          roomCode,
          reason: 'opponent_left',
          leftUserId: oppId,
          leftUsername: opp.username
        });
      }

      clearCompletedCleanup(roomCode);
      clearPendingRematch(roomCode);
      me.rematchReady = true;

      const timer = setTimeout(() => {
        declineRematchForRoom(roomCode, 'expired', opp.username, '');
        scheduleCompletedRoomCleanup(roomCode);
      }, REMATCH_TIMEOUT_MS);

      pendingRematches.set(roomCode, {
        fromUserId: userId,
        toUserId: oppId,
        timer
      });

      emitToUser(oppId, 'rematch:offered', {
        roomCode,
        fromUserId: userId,
        fromUsername: me.username,
        fromAvatar: me.avatar,
        mode: room.mode,
        format: room.format,
        expiresInSec: Math.round(REMATCH_TIMEOUT_MS / 1000)
      });
    });

    socket.on('rematch:accept', (payload = {}) => {
      if (!allowSocketAction()) return;
      const roomCode = String(payload.roomCode || '').trim().toUpperCase();
      const room = rooms.get(roomCode);
      const pending = pendingRematches.get(roomCode);
      if (!room || room.phase !== 'completed' || !pending) {
        return socket.emit('match:error', { message: 'Rematch offer expired.' });
      }
      if (sid(pending.toUserId) !== userId) return;

      const fromId = sid(pending.fromUserId);
      if (!room.summaryParticipants || !room.summaryParticipants.has(fromId) || !onlineUsers.has(fromId)) {
        clearPendingRematch(roomCode);
        return socket.emit('rematch:unavailable', {
          roomCode,
          reason: 'opponent_left',
          leftUserId: fromId,
          leftUsername: room.players.find((p) => sid(p.userId) === fromId)?.username || 'Opponent'
        });
      }

      // Ensure both players are in the socket room
      const me = room.players.find((p) => !p.isBot && sid(p.userId) === userId);
      const fromPlayer = room.players.find((p) => !p.isBot && sid(p.userId) === fromId);
      if (me) me.socketId = socket.id;
      socket.join(roomCode);

      if (fromPlayer) {
        const fromSet = onlineUsers.get(fromId);
        if (fromSet) {
          fromSet.forEach((sId) => {
            const s = ioInstance.sockets.sockets.get(sId);
            if (s) s.join(roomCode);
          });
        }
      }

      startMatchSequence(room, true);
    });

    socket.on('rematch:decline', (payload = {}) => {
      if (!allowSocketAction()) return;
      const roomCode = String(payload.roomCode || '').trim().toUpperCase();
      const pending = pendingRematches.get(roomCode);
      if (!pending || sid(pending.toUserId) !== userId) return;
      declineRematchForRoom(roomCode, 'declined', username, userId);
      scheduleCompletedRoomCleanup(roomCode);
    });

    socket.on('rematch:cancel', (payload = {}) => {
      if (!allowSocketAction()) return;
      const roomCode = String(payload.roomCode || '').trim().toUpperCase();
      const pending = pendingRematches.get(roomCode);
      if (!pending || sid(pending.fromUserId) !== userId) return;
      declineRematchForRoom(roomCode, 'cancelled', username, userId);
      scheduleCompletedRoomCleanup(roomCode);
    });

    // ---- SYNCHRONIZED SCRAMBLE / INSPECTION / STATUS / FOCUS LOSS ----
    socket.on('scramble:ready', (payload = {}) => {
      if (!allowSocketAction()) return;
      const roomCode = String(payload.roomCode || '').trim().toUpperCase();
      const room = rooms.get(roomCode);
      if (!room || room.phase !== 'scrambling') return;
      if (Number(payload.roundNumber) !== Number(room.currentRound)) return;

      const player = room.players.find((p) => !p.isBot && sid(p.userId) === userId);
      if (!player) return;

      room.scrambleReadySet.add(sid(player.playerId));
      io.to(roomCode).emit('room:state', serializeRoom(room, false));

      if (room.players.every((p) => room.scrambleReadySet.has(sid(p.playerId)))) {
        beginInspectionPhase(room);
      }
    });

    socket.on('player:status', (payload = {}) => {
      if (!allowSocketAction()) return;
      const roomCode = String(payload.roomCode || '').trim().toUpperCase();
      const room = rooms.get(roomCode);
      if (!room || (room.phase !== 'scrambling' && room.phase !== 'inspection' && room.phase !== 'racing')) return;
      const player = room.players.find((p) => !p.isBot && sid(p.userId) === userId);
      if (!player) return;

      const allowed = ['scrambling', 'inspecting', 'solving', 'finished'];
      if (!allowed.includes(payload.status)) return;

      if (payload.status === 'solving' && !player.solveStartedAt) {
        player.solveStartedAt = Date.now();
        room.phase = 'racing';
      }
      player.status = payload.status;

      socket.to(roomCode).emit('player:status_update', {
        playerId: sid(player.playerId),
        status: player.status,
        focusLosses: player.roundFocusLosses || 0
      });
    });

    socket.on('player:focus_loss', (payload = {}) => {
      if (!allowSocketAction()) return;
      const roomCode = String(payload.roomCode || '').trim().toUpperCase();
      const room = rooms.get(roomCode);
      if (!room || (room.phase !== 'scrambling' && room.phase !== 'inspection' && room.phase !== 'racing')) return;
      const player = room.players.find((p) => !p.isBot && sid(p.userId) === userId);
      if (!player) return;

      player.roundFocusLosses = (player.roundFocusLosses || 0) + 1;
      player.totalFocusLosses = (player.totalFocusLosses || 0) + 1;
      io.to(roomCode).emit('player:focus_loss_update', {
        playerId: sid(player.playerId),
        focusLosses: player.roundFocusLosses
      });
    });

    socket.on('round:submit', async (payload = {}) => {
      if (!allowSocketAction()) return;
      const roomCode = String(payload.roomCode || '').trim().toUpperCase();
      const room = rooms.get(roomCode);
      if (!room) return;
      const res = await submitRoundResult(
        room,
        userId,
        payload.roundNumber,
        payload.timeMs,
        payload.penalty
      );
      if (res.error) {
        socket.emit('match:error', { message: res.error });
      }
    });

    socket.on('round:next_ready', (payload = {}) => {
      if (!allowSocketAction()) return;
      const roomCode = String(payload.roomCode || '').trim().toUpperCase();
      const room = rooms.get(roomCode);
      if (!room || room.phase !== 'round_complete') return;
      if (Number(payload.roundNumber) !== Number(room.currentRound)) return;

      const player = room.players.find((p) => !p.isBot && sid(p.userId) === userId);
      if (!player) return;

      room.nextReadySet.add(sid(player.playerId));
      io.to(roomCode).emit('room:state', serializeRoom(room, true));

      if (room.players.every((p) => p.isBot || room.nextReadySet.has(sid(p.playerId)))) {
        room.currentRound += 1;
        startRound(room);
      }
    });

    socket.on('match:forfeit', async (payload = {}) => {
      if (!allowSocketAction()) return;
      const roomCode = String(payload.roomCode || '').trim().toUpperCase();
      const room = rooms.get(roomCode);
      if (!room || room.phase === 'completed') return;
      const me = room.players.find((p) => !p.isBot && sid(p.userId) === userId);
      if (!me) return;
      const opp = room.players.find((p) => sid(p.playerId) !== sid(me.playerId));
      await finalizeMatch(room, opp ? opp.playerId : null, 'forfeited');
    });

    socket.on('disconnect', () => {
      const set = onlineUsers.get(userId);
      if (set) {
        set.delete(socket.id);
        if (set.size === 0) {
          onlineUsers.delete(userId);
          removeFromQueue(userId);

          // Exit any completed post-match summary rooms cleanly so opponents never wait 20s
          const summaryRoomsToExit = [];
          for (const [rc, r] of rooms.entries()) {
            if (r.phase === 'completed' && r.summaryParticipants && r.summaryParticipants.has(userId)) {
              summaryRoomsToExit.push(rc);
            }
          }
          for (const rc of summaryRoomsToExit) {
            handleSummaryParticipantExit(rc, userId, username);
          }

          // Cancel/decline any other pending rematch offers involving this offline user
          for (const [rc, p] of pendingRematches.entries()) {
            if (sid(p.fromUserId) === userId || sid(p.toUserId) === userId) {
              declineRematchForRoom(rc, 'disconnected', username, userId);
            }
          }
        }
      }
      broadcastPresence();

      const room = findUserActiveRoom(userId);
      if (!room) return;
      const player = room.players.find((p) => !p.isBot && sid(p.userId) === userId);
      if (!player || player.socketId !== socket.id) return;

      player.connected = false;
      if (room.phase === 'lobby') {
        room.players = room.players.filter((p) => sid(p.userId) !== userId);
        if (room.players.length === 0) rooms.delete(room.roomCode);
        else {
          room.players[0].isHost = true;
          io.to(room.roomCode).emit('room:state', serializeRoom(room, false));
        }
        return;
      }

      if (room.mode === 'ghost') {
        clearRoomTimers(room.roomCode);
        rooms.delete(room.roomCode);
        return;
      }

      io.to(room.roomCode).emit('opponent:reconnecting', { playerId: sid(player.playerId), seconds: 15 });
      clearDisconnectTimer(room.roomCode, userId);
      const timer = setTimeout(async () => {
        const active = rooms.get(room.roomCode);
        if (!active || active.phase === 'completed') return;
        const p = active.players.find((x) => !x.isBot && sid(x.userId) === userId);
        if (p && !p.connected) {
          const opp = active.players.find((x) => sid(x.playerId) !== sid(p.playerId));
          await finalizeMatch(active, opp ? opp.playerId : null, 'forfeited');
        }
      }, 15000);
      disconnectTimers.set(`${room.roomCode}:${userId}`, timer);
    });
  });
}

module.exports = {
  initMultiplayerSocket,
  emitToUser,
  disconnectUserSockets,
  getOnlineCount,
  getQueueCount
};
