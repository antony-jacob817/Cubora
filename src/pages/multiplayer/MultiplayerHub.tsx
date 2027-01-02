import { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Swords, Globe, Shield, Trophy,
  Flame, Clock, Bot, ArrowRight, History, KeyRound,
  AlertCircle, AlertTriangle, X
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { PageTransition } from '@/components/animations/PageTransition';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { WcaVerifiedBadge } from '@/components/ui/WcaVerifiedBadge';
import { formatTime } from '@/utils/cubing';
import { clsx } from 'clsx';
import {
  connectMultiplayerSocket,
  disconnectMultiplayerSocket,
  getApiBase,
  getTierBadgeStyle,
  normalizeId,
  type LeaderboardEntry,
  type LivePlayerStatus,
  type MatchFormat,
  type MatchHistoryItem,
  type MatchSummary,
  type MultiplayerStats,
  type PenaltyCode,
  type RankTier,
  type RematchOfferPayload,
  type RoomState
} from '@/services/multiplayerSocket';
import { PrivateRoomLobby } from '@/components/multiplayer/PrivateRoomLobby';
import { LiveRaceArena } from '@/components/multiplayer/LiveRaceArena';
import { MatchSummaryModal } from '@/components/multiplayer/MatchSummaryModal';

type HubView = 'HUB' | 'SEARCHING' | 'COUNTDOWN' | 'PRIVATE_LOBBY' | 'RACING';

export default function MultiplayerHub() {
  const { user, token, getAuthHeaders, refetchUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [view, setView] = useState<HubView>('HUB');
  const [onlineCount, setOnlineCount] = useState<number>(1);
  const [queueCount, setQueueCount] = useState<number>(0);
  const [stats, setStats] = useState<MultiplayerStats | null>(null);
  const [history, setHistory] = useState<MatchHistoryItem[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [isLoadingHub, setIsLoadingHub] = useState<boolean>(true);
  const [notice, setNotice] = useState<{ kind: 'error' | 'info'; message: string } | null>(null);

  // Matchmaking state
  const [waitSec, setWaitSec] = useState<number>(0);
  const [countdown, setCountdown] = useState<number>(3);

  // Private room form state
  const [privateFormat, setPrivateFormat] = useState<MatchFormat>('bo3');
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');

  // Live match & bidirectional rematch state
  const [room, setRoom] = useState<RoomState | null>(null);
  const [matchSummary, setMatchSummary] = useState<MatchSummary | null>(null);
  const [isSummaryOpen, setIsSummaryOpen] = useState<boolean>(false);
  const [reconnectingSec, setReconnectingSec] = useState<number | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  const [waitingRematchSec, setWaitingRematchSec] = useState<number | null>(null);
  const [incomingRematch, setIncomingRematch] = useState<RematchOfferPayload | null>(null);
  const [incomingRematchSec, setIncomingRematchSec] = useState<number>(20);
  const [opponentLeft, setOpponentLeft] = useState<boolean>(false);
  const [expandedFlagMatchId, setExpandedFlagMatchId] = useState<string | null>(null);

  const socketRef = useRef<ReturnType<typeof connectMultiplayerSocket> | null>(null);
  const autoJoinedRoomRef = useRef<string | null>(null);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const waitTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const rematchWaitTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const incomingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const isSummaryOpenRef = useRef<boolean>(false);
  const matchSummaryRef = useRef<MatchSummary | null>(null);
  const activeSummaryRoomCodeRef = useRef<string | null>(null);
  isSummaryOpenRef.current = isSummaryOpen;
  matchSummaryRef.current = matchSummary;
  activeSummaryRoomCodeRef.current =
    isSummaryOpen && (room?.roomCode || matchSummary?.roomCode)
      ? room?.roomCode || matchSummary?.roomCode || null
      : null;

  const currentUserId = normalizeId(user?._id || (user as unknown as { id?: string })?.id);
  const currentUserIdRef = useRef<string>(currentUserId);
  currentUserIdRef.current = currentUserId;

  const showNotice = useCallback((kind: 'error' | 'info', message: string) => {
    setNotice({ kind, message });
    setTimeout(() => {
      setNotice((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  }, []);

  const clearRematchTimers = useCallback(() => {
    if (rematchWaitTimerRef.current) {
      clearInterval(rematchWaitTimerRef.current);
      rematchWaitTimerRef.current = null;
    }
    if (incomingTimerRef.current) {
      clearInterval(incomingTimerRef.current);
      incomingTimerRef.current = null;
    }
    setWaitingRematchSec(null);
    setIncomingRematch(null);
  }, []);

  const fetchHubData = useCallback(async () => {
    if (!token) {
      setIsLoadingHub(false);
      return;
    }
    try {
      const apiBase = getApiBase();
      const headers = getAuthHeaders();
      const [statsRes, historyRes, lbRes] = await Promise.all([
        fetch(`${apiBase}/multiplayer/stats`, { headers }),
        fetch(`${apiBase}/multiplayer/history?limit=15`, { headers }),
        fetch(`${apiBase}/multiplayer/leaderboard?limit=5`, { headers })
      ]);
      const [statsData, historyData, lbData] = await Promise.all([
        statsRes.json(),
        historyRes.json(),
        lbRes.json()
      ]);

      if (statsData?.success && statsData.data) {
        setStats(statsData.data);
        if (typeof statsData.data.onlineCount === 'number') {
          setOnlineCount(statsData.data.onlineCount);
        }
      }
      if (historyData?.success && Array.isArray(historyData.data)) {
        setHistory(historyData.data);
      }
      if (lbData?.success && Array.isArray(lbData.data)) {
        setLeaderboard(lbData.data.slice(0, 5));
      }
    } catch (err) {
      console.error('Failed to fetch multiplayer hub data:', err);
    } finally {
      setIsLoadingHub(false);
    }
  }, [token, getAuthHeaders]);

  useEffect(() => {
    fetchHubData();
  }, [fetchHubData]);

  const startLocalCountdown = useCallback((seconds = 3) => {
    if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
    setCountdown(seconds);
    let remaining = seconds;
    countdownTimerRef.current = setInterval(() => {
      remaining -= 1;
      setCountdown(Math.max(0, remaining));
      if (remaining <= 0 && countdownTimerRef.current) {
        clearInterval(countdownTimerRef.current);
        countdownTimerRef.current = null;
      }
    }, 1000);
  }, []);

  // Connect Socket.IO singleton + register global rematch listeners
  useEffect(() => {
    if (!token) return;
    const socket = connectMultiplayerSocket(token);
    socketRef.current = socket;

    const onPresence = (data: { onlineCount: number; queueCount: number }) => {
      if (typeof data?.onlineCount === 'number') setOnlineCount(data.onlineCount);
      if (typeof data?.queueCount === 'number') setQueueCount(data.queueCount);
    };

    const onQueueJoined = (data: { queueCount: number }) => {
      if (typeof data?.queueCount === 'number') setQueueCount(data.queueCount);
      setWaitSec(0);
      setView('SEARCHING');
      if (waitTimerRef.current) clearInterval(waitTimerRef.current);
      waitTimerRef.current = setInterval(() => setWaitSec((prev) => prev + 1), 1000);
    };

    const onQueueLeft = () => {
      if (waitTimerRef.current) {
        clearInterval(waitTimerRef.current);
        waitTimerRef.current = null;
      }
      setView('HUB');
    };

    const onMatchFound = (payload: { room: RoomState; countdownSec?: number }) => {
      if (waitTimerRef.current) {
        clearInterval(waitTimerRef.current);
        waitTimerRef.current = null;
      }
      clearRematchTimers();
      setRoom(payload.room);
      setMatchSummary(null);
      setIsSummaryOpen(false);
      setOpponentLeft(false);
      setReconnectingSec(null);
      setView('COUNTDOWN');
      startLocalCountdown(payload.countdownSec || 3);
    };

    const onRoomState = (nextRoom: RoomState) => {
      setRoom(nextRoom);
      if (nextRoom.phase === 'lobby') setView('PRIVATE_LOBBY');
      else if (nextRoom.phase === 'countdown') setView('COUNTDOWN');
      else if (
        nextRoom.phase === 'scrambling' ||
        nextRoom.phase === 'inspection' ||
        nextRoom.phase === 'racing' ||
        nextRoom.phase === 'round_complete'
      ) {
        setView('RACING');
      }
    };

    const onRoundStart = (nextRoom: RoomState) => {
      if (countdownTimerRef.current) {
        clearInterval(countdownTimerRef.current);
        countdownTimerRef.current = null;
      }
      clearRematchTimers();
      setRoom(nextRoom);
      setIsSummaryOpen(false);
      setMatchSummary(null);
      setOpponentLeft(false);
      setReconnectingSec(null);
      setView('RACING');
    };

    const onRoundInspection = (nextRoom: RoomState) => {
      setRoom(nextRoom);
    };

    const onStatusUpdate = (payload: { playerId: string; status: LivePlayerStatus; focusLosses?: number }) => {
      setRoom((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          players: prev.players.map((p) =>
            normalizeId(p.playerId) === normalizeId(payload.playerId)
              ? { ...p, status: payload.status, focusLosses: payload.focusLosses ?? p.focusLosses }
              : p
          )
        };
      });
    };

    const onFocusLossUpdate = (payload: { playerId: string; focusLosses: number }) => {
      setRoom((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          players: prev.players.map((p) =>
            normalizeId(p.playerId) === normalizeId(payload.playerId)
              ? { ...p, focusLosses: payload.focusLosses }
              : p
          )
        };
      });
    };

    const onRoundComplete = (payload: { room: RoomState }) => {
      setRoom(payload.room);
    };

    const onMatchComplete = (summary: MatchSummary) => {
      clearRematchTimers();
      setOpponentLeft(false);
      setMatchSummary(summary);
      setIsSummaryOpen(true);
      setReconnectingSec(null);
      fetchHubData();
      refetchUser().catch(() => {});
    };

    const onRematchOffered = (offer: RematchOfferPayload) => {
      // Strictly ignore rematch offers when not viewing this match's MatchSummaryModal
      if (
        !isSummaryOpenRef.current ||
        !matchSummaryRef.current ||
        matchSummaryRef.current.roomCode !== offer.roomCode
      ) {
        return;
      }

      if (incomingTimerRef.current) clearInterval(incomingTimerRef.current);
      setIncomingRematch(offer);
      const total = offer.expiresInSec || 20;
      setIncomingRematchSec(total);
      let rem = total;
      incomingTimerRef.current = setInterval(() => {
        rem -= 1;
        setIncomingRematchSec(Math.max(0, rem));
        if (rem <= 0 && incomingTimerRef.current) {
          clearInterval(incomingTimerRef.current);
          incomingTimerRef.current = null;
          setIncomingRematch(null);
        }
      }, 1000);
    };

    const onRoomOpponentLeft = (payload: { roomCode: string; leftUserId?: string; leftUsername?: string }) => {
      if (matchSummaryRef.current?.roomCode === payload.roomCode) {
        clearRematchTimers();
        setOpponentLeft(true);
      }
    };

    const onRematchUnavailable = (payload: { roomCode: string; leftUsername?: string }) => {
      if (matchSummaryRef.current?.roomCode === payload.roomCode) {
        clearRematchTimers();
        setOpponentLeft(true);
      }
    };

    const onRematchAccepted = (payload: { room: RoomState; countdownSec?: number }) => {
      clearRematchTimers();
      setOpponentLeft(false);
      setRoom(payload.room);
      setMatchSummary(null);
      setIsSummaryOpen(false);
      setReconnectingSec(null);
      setView('COUNTDOWN');
      startLocalCountdown(payload.countdownSec || 3);
    };

    const onRematchClosed = () => {
      clearRematchTimers();
      setOpponentLeft(false);
      setIsSummaryOpen(false);
      setMatchSummary(null);
      setRoom(null);
      setView('HUB');
      fetchHubData();
    };

    const onRematchDeclined = (payload: {
      reason?: string;
      declinedBy?: string;
      declinedByUserId?: string;
      declinedByUsername?: string;
    }) => {
      clearRematchTimers();
      setOpponentLeft(false);
      setIsSummaryOpen(false);
      setMatchSummary(null);
      setRoom(null);
      setView('HUB');
      fetchHubData();

      const declinerId = normalizeId(payload.declinedByUserId);
      const myUid = currentUserIdRef.current;
      if (declinerId && myUid && declinerId === myUid) {
        // Suppress self-directed toast for the user who declined/cancelled/left
        return;
      }

      const actorName = payload.declinedByUsername || payload.declinedBy || 'Opponent';
      if (payload.reason === 'expired') {
        showNotice('info', 'Rematch offer expired.');
      } else if (payload.reason === 'left') {
        showNotice('info', `${actorName} left the match room.`);
      } else if (payload.reason === 'offline' || payload.reason === 'disconnected') {
        showNotice('info', `${actorName} left the arena.`);
      } else if (payload.reason === 'cancelled') {
        showNotice('info', `${actorName} cancelled the rematch offer.`);
      } else {
        showNotice('info', `${actorName} declined the rematch.`);
      }
    };

    const onOpponentReconnecting = (payload: { seconds?: number }) => {
      setReconnectingSec(payload.seconds || 15);
    };

    const onOpponentReconnected = () => {
      setReconnectingSec(null);
    };

    const onMatchError = (payload: { message?: string }) => {
      showNotice('error', payload?.message || 'Multiplayer error occurred.');
    };

    socket.on('multiplayer:online_count', onPresence);
    socket.on('queue:joined', onQueueJoined);
    socket.on('queue:left', onQueueLeft);
    socket.on('match:found', onMatchFound);
    socket.on('room:state', onRoomState);
    socket.on('round:start', onRoundStart);
    socket.on('round:inspection', onRoundInspection);
    socket.on('player:status_update', onStatusUpdate);
    socket.on('player:focus_loss_update', onFocusLossUpdate);
    socket.on('round:complete', onRoundComplete);
    socket.on('match:complete', onMatchComplete);
    socket.on('rematch:offered', onRematchOffered);
    socket.on('rematch:accepted', onRematchAccepted);
    socket.on('rematch:declined', onRematchDeclined);
    socket.on('rematch:closed', onRematchClosed);
    socket.on('rematch:unavailable', onRematchUnavailable);
    socket.on('room:opponent_left', onRoomOpponentLeft);
    socket.on('opponent:reconnecting', onOpponentReconnecting);
    socket.on('opponent:reconnected', onOpponentReconnected);
    socket.on('match:error', onMatchError);

    const inviteCode = searchParams.get('room')?.trim().toUpperCase();
    if (inviteCode && autoJoinedRoomRef.current !== inviteCode) {
      autoJoinedRoomRef.current = inviteCode;
      const emitJoin = () => socket.emit('room:join', { roomCode: inviteCode });
      if (socket.connected) emitJoin();
      else socket.once('connect', emitJoin);
      setSearchParams({}, { replace: true });
    }

    return () => {
      socket.off('multiplayer:online_count', onPresence);
      socket.off('queue:joined', onQueueJoined);
      socket.off('queue:left', onQueueLeft);
      socket.off('match:found', onMatchFound);
      socket.off('room:state', onRoomState);
      socket.off('round:start', onRoundStart);
      socket.off('round:inspection', onRoundInspection);
      socket.off('player:status_update', onStatusUpdate);
      socket.off('player:focus_loss_update', onFocusLossUpdate);
      socket.off('round:complete', onRoundComplete);
      socket.off('match:complete', onMatchComplete);
      socket.off('rematch:offered', onRematchOffered);
      socket.off('rematch:accepted', onRematchAccepted);
      socket.off('rematch:declined', onRematchDeclined);
      socket.off('rematch:closed', onRematchClosed);
      socket.off('rematch:unavailable', onRematchUnavailable);
      socket.off('room:opponent_left', onRoomOpponentLeft);
      socket.off('opponent:reconnecting', onOpponentReconnecting);
      socket.off('opponent:reconnected', onOpponentReconnected);
      socket.off('match:error', onMatchError);
      if (waitTimerRef.current) clearInterval(waitTimerRef.current);
      if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
      clearRematchTimers();
    };
  }, [token, searchParams, setSearchParams, startLocalCountdown, fetchHubData, refetchUser, showNotice, clearRematchTimers]);

  useEffect(() => {
    return () => {
      if (activeSummaryRoomCodeRef.current) {
        socketRef.current?.emit('room:leave', { roomCode: activeSummaryRoomCodeRef.current });
      }
      disconnectMultiplayerSocket();
    };
  }, []);

  // ---- ACTION HANDLERS ----
  const handleFindMatch = () => {
    setNotice(null);
    socketRef.current?.emit('queue:join');
  };

  const handleCancelQueue = () => socketRef.current?.emit('queue:leave');

  const handleStartGhost = () => {
    setNotice(null);
    socketRef.current?.emit('queue:start_ghost');
  };

  const handleCreateRoom = () => {
    setNotice(null);
    socketRef.current?.emit('room:create', { format: privateFormat });
  };

  const handleJoinRoom = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const code = joinCodeInput.trim().toUpperCase();
    if (code.length < 4) {
      showNotice('error', 'Enter a valid 6-character room code.');
      return;
    }
    setNotice(null);
    socketRef.current?.emit('room:join', { roomCode: code });
  };

  const handleToggleReady = () => {
    if (!room) return;
    socketRef.current?.emit('room:ready', { roomCode: room.roomCode });
  };

  const handleLeaveRoom = () => {
    if (room) socketRef.current?.emit('room:leave', { roomCode: room.roomCode });
    setRoom(null);
    setMatchSummary(null);
    setIsSummaryOpen(false);
    setView('HUB');
  };

  const handleScrambleReady = useCallback(
    (roundNumber: number) => {
      if (!room) return;
      socketRef.current?.emit('scramble:ready', { roomCode: room.roomCode, roundNumber });
    },
    [room]
  );

  const handleEmitStatus = useCallback(
    (status: LivePlayerStatus) => {
      if (!room) return;
      socketRef.current?.emit('player:status', { roomCode: room.roomCode, status });
    },
    [room]
  );

  const handleFocusLoss = useCallback(() => {
    if (!room) return;
    socketRef.current?.emit('player:focus_loss', { roomCode: room.roomCode });
  }, [room]);

  const handleSubmitRound = useCallback(
    (roundNumber: number, timeMs: number, penalty: PenaltyCode) => {
      if (!room) return;
      socketRef.current?.emit('round:submit', {
        roomCode: room.roomCode,
        roundNumber,
        timeMs,
        penalty
      });
    },
    [room]
  );

  const handleNextRoundReady = useCallback(
    (roundNumber: number) => {
      if (!room) return;
      socketRef.current?.emit('round:next_ready', { roomCode: room.roomCode, roundNumber });
    },
    [room]
  );

  const handleForfeit = useCallback(() => {
    if (!room) return;
    socketRef.current?.emit('match:forfeit', { roomCode: room.roomCode });
  }, [room]);

  const handleOfferRematch = () => {
    if (!room || !matchSummary) return;
    socketRef.current?.emit('rematch:offer', { roomCode: room.roomCode });
    if (matchSummary.mode !== 'ghost') {
      if (rematchWaitTimerRef.current) clearInterval(rematchWaitTimerRef.current);
      setWaitingRematchSec(20);
      let rem = 20;
      rematchWaitTimerRef.current = setInterval(() => {
        rem -= 1;
        setWaitingRematchSec(Math.max(0, rem));
        if (rem <= 0 && rematchWaitTimerRef.current) {
          clearInterval(rematchWaitTimerRef.current);
          rematchWaitTimerRef.current = null;
        }
      }, 1000);
    }
  };

  const handleCancelRematch = () => {
    if (room) socketRef.current?.emit('rematch:cancel', { roomCode: room.roomCode });
    clearRematchTimers();
  };

  const handleAcceptIncomingRematch = () => {
    if (!incomingRematch) return;
    socketRef.current?.emit('rematch:accept', { roomCode: incomingRematch.roomCode });
    clearRematchTimers();
  };

  const handleDeclineIncomingRematch = () => {
    if (!incomingRematch) return;
    socketRef.current?.emit('rematch:decline', { roomCode: incomingRematch.roomCode });
    clearRematchTimers();
  };

  const handleReturnToHub = () => {
    const exitRoomCode = room?.roomCode || matchSummary?.roomCode;
    if (exitRoomCode) {
      socketRef.current?.emit('room:leave', { roomCode: exitRoomCode });
    }
    clearRematchTimers();
    setOpponentLeft(false);
    setRoom(null);
    setMatchSummary(null);
    setIsSummaryOpen(false);
    setView('HUB');
    fetchHubData();
  };

  const handleReportMatch = useCallback(
    async (matchId: string, reason: string): Promise<{ ok: boolean; error?: string }> => {
      if (!token) return { ok: false, error: 'Authentication required.' };
      try {
        const res = await fetch(`${getApiBase()}/multiplayer/matches/${matchId}/report`, {
          method: 'POST',
          headers: {
            ...getAuthHeaders(),
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ reason })
        });
        const data = await res.json();
        if (res.ok && data?.success) {
          showNotice('info', 'Match reported for review.');
          return { ok: true };
        }
        return { ok: false, error: data?.error || 'Could not submit report.' };
      } catch {
        return { ok: false, error: 'Network error while reporting match.' };
      }
    },
    [token, getAuthHeaders, showNotice]
  );

  const displayElo = stats?.elo ?? user?.elo ?? 1200;
  const displayWins = stats?.wins ?? user?.multiplayerWins ?? 0;
  const displayLosses = stats?.losses ?? user?.multiplayerLosses ?? 0;
  const isUnranked = displayWins + displayLosses === 0;
  const displayTier: RankTier = isUnranked ? 'Unranked' : (stats?.tier ?? 'Silver');
  const displayStreak = stats?.streak ?? 0;

  const meInRoom = room?.players.find((p) => normalizeId(p.userId) === currentUserId) || null;
  const oppInRoom = room?.players.find((p) => normalizeId(p.playerId) !== normalizeId(meInRoom?.playerId)) || null;

  return (
    <PageTransition className="w-full max-w-[1400px] mx-auto px-1 sm:px-0 pt-2 sm:pt-4 pb-10 sm:pb-16 flex flex-col gap-5 text-left mobile-landscape:px-safe">
      {/* Notice / Error Toast */}
      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className={clsx(
              'rounded-2xl px-4 py-3 text-xs sm:text-sm font-medium flex items-center justify-between gap-3 border',
              notice.kind === 'error'
                ? 'bg-red-500/12 border-red-500/30 text-red-600 dark:text-red-300'
                : 'theme-tint-bg theme-tint-border text-slate-800 dark:text-white'
            )}
          >
            <span className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{notice.message}</span>
            </span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {/* ================= HUB VIEW ================= */}
        {view === 'HUB' && (
          <motion.div
            key="hub"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="flex flex-col gap-5 sm:gap-6 w-full"
          >
            {/* Header Banner */}
            <Card className="rounded-3xl p-5 sm:p-7 hover:translate-y-0 theme-tint-border">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
                <div className="space-y-2 min-w-0">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-[10px] font-mono font-bold uppercase tracking-wider text-slate-700 dark:text-gray-200">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <Globe className="w-3.5 h-3.5 text-primary" />
                    <span>{onlineCount} Online</span>
                  </div>
                  <h1 className="font-display text-2xl sm:text-4xl font-bold text-slate-900 dark:text-white tracking-tight">
                    Competitive Hub
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-gray-400 leading-relaxed max-w-xl">
                    Real-time 1v1 racing with synchronized WCA scrambles, mandatory 15s inspection, private invite rooms, and Elo matchmaking.
                  </p>
                </div>

                {/* Rating & Tier Card */}
                <div className="rounded-2xl p-4 bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.08] flex items-center gap-4 w-full md:w-auto min-w-0 sm:min-w-[275px] shrink-0">
                  <div className="w-12 h-12 rounded-2xl theme-tint-bg border theme-tint-border flex items-center justify-center shrink-0">
                    <Shield className="w-6 h-6 text-primary" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400">
                        Current Rating
                      </span>
                      <span className={clsx('px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase tracking-wider border shrink-0', getTierBadgeStyle(displayTier))}>
                        {displayTier}
                      </span>
                    </div>
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="font-display font-black text-2xl sm:text-3xl font-mono text-slate-900 dark:text-white tabular-nums leading-none">
                        {displayElo}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-gray-400">
                        {displayWins}W • {displayLosses}L
                      </span>
                    </div>
                    {isUnranked ? (
                      <p className="text-[10px] font-mono text-slate-500 dark:text-gray-400">
                        Play 1 ranked match to place
                      </p>
                    ) : displayStreak > 0 ? (
                      <div className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-amber-600 dark:text-amber-400">
                        <Flame className="w-3 h-3" />
                        <span>{displayStreak} win streak</span>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            </Card>

            {/* Balanced 2-Column Mode Grid (Strictly Ranked 1v1 + Private Room) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
              {/* Ranked 1v1 */}
              <Card className="rounded-2xl p-5 sm:p-6 flex flex-col gap-4 hover:translate-y-0 theme-tint-border">
                <div className="flex items-start justify-between gap-2">
                  <div className="w-10 h-10 rounded-xl theme-tint-bg border theme-tint-border flex items-center justify-center shrink-0">
                    <Swords className="w-5 h-5 text-primary" />
                  </div>
                  <Badge
                    variant="outline"
                    className="px-2.5 py-0.5 text-[10px] font-mono font-bold uppercase theme-tint-bg theme-tint-border text-slate-800 dark:text-white"
                  >
                    Bo3 • Elo Rated
                  </Badge>
                </div>

                <div className="space-y-1.5">
                  <h2 className="font-display font-bold text-lg sm:text-xl text-slate-900 dark:text-white">
                    Ranked 1v1
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-gray-400 leading-relaxed">
                    Match against similarly rated cubers in a Best of 3 duel with forced 15s WCA inspection and Elo-matched Ghost fallback.
                  </p>
                </div>

                <div className="mt-auto pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-600 dark:text-gray-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    {queueCount} in queue
                  </span>
                  <Button
                    variant="glow"
                    size="sm"
                    onClick={handleFindMatch}
                    className="!w-full sm:!w-auto h-10 px-6 text-xs font-bold uppercase tracking-wider rounded-xl justify-center whitespace-nowrap"
                  >
                    Find Match
                  </Button>
                </div>
              </Card>

              {/* Private Room */}
              <Card className="rounded-2xl p-5 sm:p-6 flex flex-col gap-4 hover:translate-y-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-white/10 border border-slate-200 dark:border-white/15 flex items-center justify-center shrink-0">
                    <KeyRound className="w-5 h-5 text-primary" />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <h2 className="font-display font-bold text-lg sm:text-xl text-slate-900 dark:text-white">
                    Private Room
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-gray-400 leading-relaxed">
                    Create a 6-character room code or share an invite link for unranked custom Best of 1, 3, or 5 duels.
                  </p>
                </div>

                <div className="mt-auto space-y-2.5 pt-1">
                  <div className="flex items-center gap-2">
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 shrink-0">
                      {(['bo1', 'bo3', 'bo5'] as MatchFormat[]).map((fmt) => (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => setPrivateFormat(fmt)}
                          className={clsx(
                            'px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold uppercase cursor-pointer transition-colors',
                            privateFormat === fmt
                              ? 'theme-tint-bg text-slate-900 dark:text-white border theme-tint-border'
                              : 'text-slate-500 dark:text-gray-400 border border-transparent hover:text-slate-900 dark:hover:text-white'
                          )}
                        >
                          {fmt.toUpperCase()}
                        </button>
                      ))}
                    </div>
                    <Button
                      variant="glow"
                      size="sm"
                      onClick={handleCreateRoom}
                      className="flex-1 h-9 px-3 text-xs font-bold rounded-xl justify-center whitespace-nowrap"
                    >
                      Create Room
                    </Button>
                  </div>

                  <form onSubmit={handleJoinRoom} className="flex items-center gap-2">
                    <Input
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase().slice(0, 6))}
                      placeholder="Enter code"
                      className="h-9 rounded-xl font-mono uppercase tracking-widest text-base sm:text-sm py-1.5"
                    />
                    <Button
                      type="submit"
                      variant="secondary"
                      size="sm"
                      className="!w-auto shrink-0 h-9 px-4 text-xs font-bold rounded-xl"
                    >
                      Join
                    </Button>
                  </form>
                </div>
              </Card>
            </div>

            {/* Bottom 2-Column Split: Match History + Global Elo Leaderboard */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Left (7 cols): Recent Match History */}
              <Card className="lg:col-span-7 rounded-2xl p-4 sm:p-5 hover:translate-y-0 flex flex-col">
                <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-200/70 dark:border-white/[0.07] shrink-0">
                  <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white flex items-center gap-2">
                    <History className="w-4 h-4 text-primary" />
                    Recent Match History
                  </h3>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-gray-400">
                    {history.length} recent
                  </span>
                </div>

                {isLoadingHub ? (
                  <div className="h-[318px] flex items-center justify-center text-center text-xs font-mono text-slate-500 dark:text-gray-400">
                    Loading match history...
                  </div>
                ) : history.length === 0 ? (
                  <div className="h-[318px] flex flex-col items-center justify-center text-center gap-2 px-4">
                    <Swords className="w-8 h-8 text-slate-300 dark:text-gray-600" />
                    <p className="text-sm font-bold text-slate-700 dark:text-gray-300">
                      No matches played yet
                    </p>
                    <p className="text-xs text-slate-500 dark:text-gray-400 max-w-xs">
                      Queue for Ranked 1v1, race an Elo-matched Ghost, or share a Private Room code to log your first duel.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200/60 dark:divide-white/[0.06] h-[318px] overflow-y-auto pr-1">
                    {history.map((match) => {
                      const me = match.players.find((p) => normalizeId(p.userId) === currentUserId) || null;
                      const opp = match.players.find((p) => normalizeId(p.playerKey) !== normalizeId(me?.playerKey)) || null;
                      const won = Boolean(me && normalizeId(match.winnerId) === normalizeId(me.playerKey));
                      const delta = me?.eloDelta ?? 0;
                      const isFlagged = Boolean(match.flagged || match.status === 'flagged');
                      const flagTooltip = `Elo voided: ${match.flagReason || 'Anti-cheat check triggered.'}`;
                      const isExpanded = expandedFlagMatchId === match._id;

                      return (
                        <div key={match._id} className="py-3 flex flex-col gap-2">
                          <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <UserAvatar
                                src={opp?.avatar || `https://api.dicebear.com/7.x/bottts-neutral/svg?seed=${encodeURIComponent(opp?.username || 'opp')}`}
                                name={opp?.username || 'Opponent'}
                                alt={opp?.username || 'Opponent'}
                                className="w-9 h-9 rounded-xl border border-slate-200 dark:border-white/15 shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                    {opp?.username || 'Opponent'}
                                  </span>
                                  {opp?.isBot && <Bot className="w-3.5 h-3.5 text-primary shrink-0" />}
                                  <WcaVerifiedBadge
                                    wcaId={opp?.wcaId}
                                    wcaVerified={opp?.wcaVerified}
                                    wcaStats={opp?.wcaStats}
                                    compact
                                  />
                                </div>
                                <div className="flex items-center gap-2 mt-0.5 text-[10px] font-mono">
                                  <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 uppercase text-slate-600 dark:text-gray-300">
                                    {match.mode}
                                  </span>
                                  <span
                                    className={clsx(
                                      'font-bold',
                                      isFlagged
                                        ? 'text-amber-600 dark:text-amber-400'
                                        : won
                                          ? 'text-emerald-600 dark:text-emerald-400'
                                          : 'text-red-500 dark:text-red-400'
                                    )}
                                  >
                                    {me?.roundsWon ?? 0} - {opp?.roundsWon ?? 0}
                                  </span>
                                  {me?.bestTimeMs ? (
                                    <span className="text-slate-500 dark:text-gray-400">
                                      Best {formatTime(me.bestTimeMs)}
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              {match.mode === 'private' ? (
                                <span className="text-xs font-mono text-slate-500 dark:text-gray-400">
                                  Unranked
                                </span>
                              ) : isFlagged ? (
                                <button
                                  type="button"
                                  title={flagTooltip}
                                  onClick={() => setExpandedFlagMatchId(isExpanded ? null : match._id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-mono font-bold border bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 cursor-pointer"
                                >
                                  <AlertTriangle className="w-3 h-3" />
                                  <span>Flagged</span>
                                </button>
                              ) : (
                                <span
                                  className={clsx(
                                    'px-2.5 py-1 rounded-full text-xs font-mono font-bold border',
                                    delta > 0
                                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                      : delta < 0
                                        ? 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30'
                                        : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-gray-300 border-slate-200 dark:border-white/10'
                                  )}
                                >
                                  {delta > 0 ? `+${delta}` : delta}
                                </span>
                              )}
                            </div>
                          </div>

                          {isFlagged && isExpanded && (
                            <div className="rounded-xl px-3 py-2 bg-amber-500/10 border border-amber-500/25 text-[11px] font-mono text-amber-700 dark:text-amber-300">
                              {flagTooltip}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>

              {/* Right (5 cols): Global Elo Leaderboard */}
              <Card className="lg:col-span-5 rounded-2xl p-4 sm:p-5 hover:translate-y-0 flex flex-col">
                <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-200/70 dark:border-white/[0.07] shrink-0">
                  <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-primary" />
                    Global Elo Leaderboard
                  </h3>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-gray-400">
                    Top {Math.min(5, leaderboard.length)}
                  </span>
                </div>

                {isLoadingHub ? (
                  <div className="h-[318px] flex items-center justify-center text-center text-xs font-mono text-slate-500 dark:text-gray-400">
                    Loading rankings...
                  </div>
                ) : leaderboard.length === 0 ? (
                  <div className="h-[318px] flex flex-col items-center justify-center text-center gap-2 px-4">
                    <Trophy className="w-8 h-8 text-slate-300 dark:text-gray-600" />
                    <p className="text-sm font-bold text-slate-700 dark:text-gray-300">
                      No ranked players yet
                    </p>
                    <p className="text-xs text-slate-500 dark:text-gray-400 max-w-xs">
                      Complete a Ranked 1v1 match to claim #1.
                    </p>
                  </div>
                ) : (
                  <div className="h-[318px] overflow-y-auto space-y-1.5 pr-1">
                    {leaderboard.slice(0, 5).map((entry) => {
                      const isMe = normalizeId(entry.userId) === currentUserId;
                      return (
                        <div
                          key={entry.userId}
                          className={clsx(
                            'rounded-xl px-3 py-2.5 border flex items-center justify-between gap-2.5',
                            isMe
                              ? 'theme-tint-bg theme-tint-border'
                              : 'bg-slate-50/70 dark:bg-white/[0.03] border-slate-200/60 dark:border-white/[0.06]'
                          )}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="font-mono font-bold text-xs text-slate-500 dark:text-gray-400 w-6 shrink-0">
                              #{entry.rank}
                            </span>
                            <UserAvatar
                              src={entry.avatar}
                              name={entry.username}
                              alt={entry.username}
                              className="w-8 h-8 rounded-lg border border-slate-200 dark:border-white/15 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5 min-w-0">
                                <span className="truncate">{entry.username}</span>
                                <WcaVerifiedBadge
                                  wcaId={entry.wcaId}
                                  wcaVerified={entry.wcaVerified}
                                  wcaStats={entry.wcaStats}
                                  compact
                                />
                              </div>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className={clsx('px-1.5 py-0.5 rounded-full text-[8px] font-mono font-bold uppercase border', getTierBadgeStyle(entry.tier))}>
                                  {entry.tier}
                                </span>
                                <span className="text-[10px] font-mono text-slate-500 dark:text-gray-400">
                                  {entry.wins}W • {entry.losses}L
                                </span>
                              </div>
                            </div>
                          </div>

                          <span className="font-mono font-black text-sm text-slate-900 dark:text-white tabular-nums shrink-0">
                            {entry.elo}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            </div>
          </motion.div>
        )}

        {/* ================= MATCHMAKING OVERLAY ================= */}
        {view === 'SEARCHING' && (
          <motion.div
            key="searching"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 min-h-[60vh] flex flex-col items-center justify-center text-center gap-5 px-4"
          >
            <div className="relative w-32 h-32 sm:w-40 sm:h-40 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-2 border-primary/25 animate-ping" />
              <div className="w-20 h-20 rounded-3xl theme-tint-bg border theme-tint-border flex items-center justify-center">
                <Globe className="w-10 h-10 text-primary animate-spin" style={{ animationDuration: '9s' }} />
              </div>
            </div>

            <div className="space-y-1.5 max-w-sm">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                Searching Ranked 1v1
              </h2>
              <p className="text-xs sm:text-sm font-mono text-slate-500 dark:text-gray-400">
                <Clock className="w-3.5 h-3.5 inline mr-1 -mt-0.5" />
                Elapsed: {waitSec}s • {queueCount} in queue • ±{150 + Math.floor(waitSec / 3) * 75} Elo range
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full sm:w-auto pt-2">
              {waitSec >= 8 && (
                <Button
                  variant="glow"
                  onClick={handleStartGhost}
                  className="!w-full sm:!w-auto h-10 px-5 text-xs font-bold uppercase tracking-wider gap-2 rounded-xl justify-center"
                >
                  <Bot className="w-4 h-4" />
                  <span>Race Elo-Matched Ghost</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              )}
              <Button
                variant="secondary"
                onClick={handleCancelQueue}
                className="!w-full sm:!w-auto h-10 px-5 text-xs font-bold rounded-xl justify-center"
              >
                Cancel Matchmaking
              </Button>
            </div>
            {waitSec < 8 && (
              <p className="text-[11px] font-mono text-slate-500 dark:text-gray-400">
                Elo-matched Ghost fallback unlocks in {8 - waitSec}s if queue stays empty.
              </p>
            )}
          </motion.div>
        )}

        {/* ================= VS COUNTDOWN INTRO ================= */}
        {view === 'COUNTDOWN' && room && (
          <motion.div
            key="countdown"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 min-h-[60vh] flex flex-col items-center justify-center text-center gap-6 px-4"
          >
            <Badge
              variant="outline"
              className="px-3 py-1 text-[10px] font-mono font-bold uppercase tracking-wider theme-tint-bg theme-tint-border text-slate-800 dark:text-white"
            >
              {room.mode === 'ghost' ? 'Elo-Matched Ghost' : room.mode === 'private' ? 'Private Match' : 'Ranked 1v1'} • {room.format.toUpperCase()}
            </Badge>
            <h2 className="font-display text-3xl sm:text-4xl font-black text-slate-900 dark:text-white">
              Match Found
            </h2>

            <div className="flex items-center justify-center gap-5 sm:gap-10 w-full max-w-md">
              <div className="flex flex-col items-center gap-2 min-w-0">
                <UserAvatar
                  src={meInRoom?.avatar || user?.avatar}
                  name={meInRoom?.username || user?.name}
                  alt="You"
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border-2 border-primary"
                />
                <span className="font-bold text-sm text-slate-900 dark:text-white truncate max-w-[110px]">
                  {meInRoom?.username || 'You'}
                </span>
                <span className="text-[11px] font-mono text-primary font-bold">
                  {meInRoom?.elo ?? displayElo} Elo
                </span>
              </div>

              <span className="font-display font-black text-2xl sm:text-3xl text-slate-400 italic select-none">
                VS
              </span>

              <div className="flex flex-col items-center gap-2 min-w-0">
                <UserAvatar
                  src={oppInRoom?.avatar}
                  name={oppInRoom?.username || 'Opponent'}
                  alt={oppInRoom?.username || 'Opponent'}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border-2 border-red-500"
                />
                <span className="font-bold text-sm text-slate-900 dark:text-white truncate max-w-[110px]">
                  {oppInRoom?.username || 'Opponent'}
                </span>
                <span className="text-[11px] font-mono text-red-500 font-bold">
                  {oppInRoom?.elo ?? 1200} Elo
                </span>
              </div>
            </div>

            <div className="font-display font-black text-6xl sm:text-7xl text-slate-900 dark:text-white tabular-nums leading-none">
              {countdown > 0 ? countdown : 'GO!'}
            </div>
          </motion.div>
        )}

        {/* ================= PRIVATE ROOM LOBBY ================= */}
        {view === 'PRIVATE_LOBBY' && room && (
          <motion.div
            key="private-lobby"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <PrivateRoomLobby
              room={room}
              currentUserId={currentUserId}
              onToggleReady={handleToggleReady}
              onLeaveRoom={handleLeaveRoom}
            />
          </motion.div>
        )}

        {/* ================= LIVE RACE ARENA ================= */}
        {view === 'RACING' && room && (
          <motion.div
            key="racing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="w-full"
          >
            <LiveRaceArena
              room={room}
              currentUserId={currentUserId}
              soundEnabled={soundEnabled}
              onToggleSound={() => setSoundEnabled((v) => !v)}
              reconnectingSec={reconnectingSec}
              onScrambleReady={handleScrambleReady}
              onEmitStatus={handleEmitStatus}
              onFocusLoss={handleFocusLoss}
              onSubmitRound={handleSubmitRound}
              onNextRoundReady={handleNextRoundReady}
              onForfeit={handleForfeit}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Post-Match Summary Modal */}
      <MatchSummaryModal
        isOpen={isSummaryOpen}
        summary={matchSummary}
        currentUserId={currentUserId}
        soundEnabled={soundEnabled}
        opponentLeft={opponentLeft}
        waitingRematchSec={waitingRematchSec}
        incomingRematch={incomingRematch}
        incomingRematchSec={incomingRematchSec}
        onOfferRematch={handleOfferRematch}
        onCancelRematch={handleCancelRematch}
        onAcceptRematch={handleAcceptIncomingRematch}
        onDeclineRematch={handleDeclineIncomingRematch}
        onReturnToHub={handleReturnToHub}
        onReportMatch={handleReportMatch}
      />
    </PageTransition>
  );
}
