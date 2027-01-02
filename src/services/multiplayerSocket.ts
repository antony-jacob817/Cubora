import { io, type Socket } from 'socket.io-client';
import { API_BASE_URL } from '@/utils/api';

export type MatchMode = 'ranked' | 'private' | 'ghost';
export type MatchFormat = 'bo1' | 'bo3' | 'bo5';
export type RankTier = 'Unranked' | 'Bronze' | 'Silver' | 'Gold' | 'Platinum' | 'Diamond' | 'Grandmaster';
export type LivePlayerStatus = 'scrambling' | 'inspecting' | 'solving' | 'finished';
export type PenaltyCode = 'NONE' | '+2' | 'DNF';
export type RoomPhase =
  | 'lobby'
  | 'countdown'
  | 'scrambling'
  | 'inspection'
  | 'racing'
  | 'round_complete'
  | 'completed';

export interface RoundResult {
  playerId: string;
  timeMs: number;
  penalty: PenaltyCode;
  effectiveTimeMs: number | null;
  cheatFlags?: string[];
  serverDriftMs?: number;
  focusLosses?: number;
}

export interface RoundRecord {
  roundNumber: number;
  scramble: string;
  results: RoundResult[];
  winnerPlayerId: string | null;
}

export interface RoomPlayer {
  playerId: string;
  userId: string | null;
  username: string;
  avatar: string;
  elo: number;
  tier: RankTier;
  wcaId?: string | null;
  wcaVerified?: boolean;
  wcaStats?: { threeByThreeSingleMs?: number | null; threeByThreeAvgMs?: number | null } | null;
  isBot: boolean;
  isHost: boolean;
  ready: boolean;
  connected: boolean;
  status: LivePlayerStatus;
  scrambleReady?: boolean;
  focusLosses?: number;
  totalFocusLosses?: number;
  roundsWon: number;
  rematchReady: boolean;
  nextRoundReady: boolean;
  lastResult: RoundResult | { submitted: true; penalty: PenaltyCode } | null;
}

export interface MatchSummaryPlayer {
  userId: string | null;
  playerKey: string;
  username: string;
  avatar: string;
  wcaId?: string | null;
  wcaVerified?: boolean;
  wcaStats?: { threeByThreeSingleMs?: number | null; threeByThreeAvgMs?: number | null } | null;
  isBot: boolean;
  eloBefore: number;
  eloAfter: number;
  eloDelta: number;
  eloWithheld?: boolean;
  cheatFlags?: string[];
  focusLosses?: number;
  roundsWon: number;
  bestTimeMs: number | null;
  avgTimeMs: number | null;
}

export interface MatchSummary {
  matchId: string | null;
  roomCode: string;
  mode: MatchMode;
  format: MatchFormat;
  status: 'completed' | 'forfeited' | 'flagged';
  flagged?: boolean;
  flagReason?: string | null;
  flagCodes?: string[];
  winnerId: string | null;
  players: MatchSummaryPlayer[];
  rounds: RoundRecord[];
}

export interface RoomState {
  roomCode: string;
  mode: MatchMode;
  format: MatchFormat;
  targetWins: number;
  phase: RoomPhase;
  currentRound: number;
  scramble: string;
  scrambleDurationMs?: number;
  scrambleEndsAt?: number | null;
  inspectionStartedAt?: number | null;
  inspectionEndsAt?: number | null;
  players: RoomPlayer[];
  roundHistory: RoundRecord[];
  winnerId: string | null;
  matchSummary: MatchSummary | null;
}

export interface RematchOfferPayload {
  roomCode: string;
  fromUserId: string;
  fromUsername: string;
  fromAvatar: string;
  mode: MatchMode;
  format: MatchFormat;
  expiresInSec: number;
}

export interface MultiplayerStats {
  elo: number;
  bestElo: number;
  tier: RankTier;
  wins: number;
  losses: number;
  totalMatches: number;
  winRate: number;
  streak: number;
  onlineCount: number;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  avatar: string;
  elo: number;
  bestElo: number;
  tier: RankTier;
  wins: number;
  losses: number;
  streak: number;
  wcaId?: string | null;
  wcaVerified?: boolean;
  wcaStats?: { threeByThreeSingleMs?: number | null; threeByThreeAvgMs?: number | null } | null;
}

export interface MatchHistoryItem {
  _id: string;
  roomCode: string;
  mode: MatchMode;
  format: MatchFormat;
  status: 'completed' | 'forfeited' | 'flagged';
  flagged?: boolean;
  flagReason?: string | null;
  flagCodes?: string[];
  reports?: { reportedBy: string; reason: string; createdAt: string }[];
  players: MatchSummaryPlayer[];
  rounds: RoundRecord[];
  winnerId: string | null;
  createdAt: string;
}

export function normalizeId(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val);
}

export function getApiBase(): string {
  return API_BASE_URL;
}

function getSocketOrigin(): string {
  const apiBase = getApiBase();
  const stripped = apiBase.replace(/\/api\/?$/i, '');
  if (/^https?:\/\//i.test(stripped)) return stripped;
  return typeof window !== 'undefined' ? window.location.origin : '';
}

let socketInstance: Socket | null = null;
let socketToken: string | null = null;

export function connectMultiplayerSocket(token: string): Socket {
  if (socketInstance && socketToken === token) {
    if (!socketInstance.connected) {
      socketInstance.connect();
    }
    return socketInstance;
  }

  if (socketInstance) {
    socketInstance.removeAllListeners();
    socketInstance.disconnect();
    socketInstance = null;
  }

  socketToken = token;
  socketInstance = io(getSocketOrigin(), {
    auth: { token },
    autoConnect: true,
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 8,
    reconnectionDelay: 1000
  });

  return socketInstance;
}

export function getMultiplayerSocket(): Socket | null {
  return socketInstance;
}

export function disconnectMultiplayerSocket(): void {
  if (socketInstance) {
    socketInstance.removeAllListeners();
    socketInstance.disconnect();
    socketInstance = null;
    socketToken = null;
  }
}

export function getTierBadgeStyle(tier: RankTier): string {
  switch (tier) {
    case 'Unranked':
      return 'bg-slate-200/70 dark:bg-white/[0.06] text-slate-600 dark:text-gray-400 border-slate-300/70 dark:border-white/[0.12]';
    case 'Grandmaster':
      return 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30';
    case 'Diamond':
      return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30';
    case 'Platinum':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    case 'Gold':
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
    case 'Silver':
      return 'theme-tint-bg theme-tint-border text-slate-700 dark:text-gray-200';
    case 'Bronze':
    default:
      return 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30';
  }
}

export function formatFormatLabel(format: MatchFormat): string {
  if (format === 'bo1') return 'Best of 1';
  if (format === 'bo5') return 'Best of 5';
  return 'Best of 3';
}
