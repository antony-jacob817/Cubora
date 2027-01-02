export interface PulseData {
  totalUsers: number;
  newUsersLast7d: number;
  verifiedUsers: number;
  wcaVerifiedUsers: number;
  suspendedUsers: number;
  totalSolves: number;
  totalMatches: number;
  matchesToday: number;
  communityPostsCount: number;
  openReports: number;
  openMatchReports?: number;
  openCommunityReports?: number;
  db: 'connected' | 'disconnected';
  uptimeSec: number;
  checkedAt: string;
}

export interface AdminLogEntry {
  _id: string;
  adminEmail: string;
  action: string;
  targetType: 'match' | 'user' | 'post' | 'comment' | 'system';
  targetId: string;
  targetLabel: string;
  note: string;
  createdAt: string;
}

export interface ReportPlayer {
  userId: string | null;
  playerKey: string;
  username: string;
  email: string | null;
  avatar: string;
  suspended: boolean;
  wcaId: string | null;
  wcaVerified: boolean;
  wcaStats: { threeByThreeSingleMs?: number | null; threeByThreeAvgMs?: number | null } | null;
  currentElo: number;
  isBot: boolean;
  eloBefore: number;
  eloAfter: number;
  eloDelta: number;
  eloWithheld: boolean;
  cheatFlags: string[];
  roundsWon: number;
  bestTimeMs: number | null;
  avgTimeMs: number | null;
}

export interface ReportRoundResult {
  playerId: string;
  timeMs: number;
  penalty: 'NONE' | '+2' | 'DNF';
  effectiveTimeMs: number | null;
  cheatFlags: string[];
  serverDriftMs: number;
  focusLosses: number;
}

export interface ReportRound {
  roundNumber: number;
  scramble: string;
  winnerPlayerId: string | null;
  results: ReportRoundResult[];
}

export interface ReportEntry {
  reportedBy: { _id: string; username: string; email?: string } | null;
  reason: string;
  createdAt: string;
}

export type ReportStatus = 'open' | 'resolved' | 'dismissed';

export interface ReportedMatch {
  _id: string;
  roomCode: string;
  mode: 'ranked' | 'private' | 'ghost';
  format: string;
  status: string;
  flagged: boolean;
  flagReason: string | null;
  flagCodes: string[];
  eloVoided: boolean;
  reportStatus: ReportStatus;
  moderationNote: string;
  reviewedAt: string | null;
  reviewedBy: { _id: string; username: string; email?: string } | null;
  winnerId: string | null;
  createdAt: string;
  players: ReportPlayer[];
  reports: ReportEntry[];
  rounds: ReportRound[];
}

export interface ReportCounts {
  open: number;
  resolved: number;
  dismissed: number;
  all: number;
}

export interface AdminUserRow {
  _id: string;
  name: string;
  username: string;
  email: string;
  avatar: string;
  emailVerified: boolean;
  googleLinked?: boolean;
  hasPassword?: boolean;
  wcaId: string | null;
  wcaVerified: boolean;
  wcaStats: { threeByThreeSingleMs?: number | null; threeByThreeAvgMs?: number | null } | null;
  elo: number;
  wins: number;
  losses: number;
  streak: number;
  suspended: boolean;
  suspendedReason: string | null;
  suspendedAt: string | null;
  solvesCount: number;
  createdAt: string | null;
  lastLoginAt?: string | null;
  deleted?: boolean;
  deletedAt?: string | null;
  deletedBy?: 'self' | 'admin' | null;
  deletedByEmail?: string | null;
}

export interface AdminCommunityPost {
  _id: string;
  type: 'solve' | 'algorithm' | 'discussion';
  content: string;
  isPB: boolean;
  likes: number;
  commentsCount: number;
  solveData?: { time?: string; method?: string; scramble?: string; alg?: string } | null;
  createdAt: string;
  author: {
    _id: string;
    name: string;
    username: string;
    email: string;
    avatar: string;
    wcaId: string | null;
    wcaVerified: boolean;
    suspended: boolean;
    isAdmin: boolean;
  } | null;
}

export interface AdminCommunityComment {
  _id: string;
  postId: string;
  content: string;
  likes: number;
  createdAt: string;
  author: {
    _id: string;
    name: string;
    username: string;
    email: string;
    avatar: string;
    suspended: boolean;
    isAdmin: boolean;
  } | null;
}

export function formatUptime(sec: number): string {
  const days = Math.floor(sec / 86400);
  const hrs = Math.floor((sec % 86400) / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  if (days > 0) return `${days}d ${hrs}h`;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m ${sec % 60}s`;
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function formatShortDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

export function formatRelativeTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function formatSolveTimeMs(ms?: number | null, penalty?: string): string {
  if (penalty === 'DNF') return 'DNF';
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return '—';
  const secs = (ms / 1000).toFixed(3);
  return penalty === '+2' ? `${secs}+` : `${secs}s`;
}

export interface CommunityUserReportEntry {
  reporter: { _id: string; username: string; email?: string } | null;
  category: 'vulgar' | 'harassment' | 'spam' | 'other';
  reason: string;
  createdAt: string;
}

export interface CommunityReportItem {
  _id: string;
  targetType: 'post' | 'comment';
  parentPostId: string | null;
  content: string;
  moderationStatus: 'clean' | 'flagged' | 'pending_review' | 'removed';
  autoFlagged: boolean;
  flagSeverity: 'none' | 'mild' | 'moderate' | 'severe' | 'extreme';
  flagReasons: string[];
  flaggedTerms: string[];
  reportStatus: 'none' | 'open' | 'resolved' | 'dismissed';
  moderationNote: string;
  reviewedAt: string | null;
  reviewedBy: { _id: string; username: string } | null;
  createdAt: string;
  author: {
    _id: string;
    name: string;
    username: string;
    email: string;
    avatar: string;
    suspended: boolean;
    wcaId: string | null;
    wcaVerified: boolean;
    isAdmin: boolean;
  } | null;
  reports: CommunityUserReportEntry[];
}

export const ACTION_LABELS: Record<string, string> = {
  report_resolved: 'Report Resolved',
  report_dismissed: 'Report Dismissed',
  report_reopened: 'Report Reopened',
  elo_voided: 'Elo Voided',
  user_suspended: 'User Suspended',
  user_unsuspended: 'User Restored',
  user_email_verified: 'Email Verified',
  user_elo_reset: 'Elo Reset',
  user_deleted: 'User Deleted',
  post_deleted: 'Post Deleted',
  comment_deleted: 'Comment Deleted',
  community_approved: 'Content Approved',
  community_dismissed: 'Flag Dismissed',
  community_removed: 'Content Removed'
};
