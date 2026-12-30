import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import {
  Activity, ShieldAlert, Users, MessageSquare, RefreshCw,
  Loader2, AlertTriangle, CheckCircle2, X, Ban, RotateCcw,
  Trash2, XCircle
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { PageTransition } from '@/components/animations/PageTransition';
import { AdminOverviewTab } from '@/components/admin/AdminOverviewTab';
import { AdminReportsTab } from '@/components/admin/AdminReportsTab';
import { AdminUsersTab, type AdminUserFilter } from '@/components/admin/AdminUsersTab';
import { AdminCommunityTab } from '@/components/admin/AdminCommunityTab';
import {
  type PulseData,
  type AdminLogEntry,
  type ReportedMatch,
  type CommunityReportItem,
  type ReportCounts,
  type ReportStatus,
  type AdminUserRow,
  type AdminCommunityPost,
  type AdminCommunityComment
} from '@/components/admin/adminTypes';
import { useDebounce } from '@/hooks/useDebounce';
import { api, type ApiError } from '@/utils/api';
import { clsx } from 'clsx';

type TabKey = 'overview' | 'reports' | 'users' | 'community';

type PendingModal =
  | { type: 'status'; match: ReportedMatch; status: ReportStatus }
  | { type: 'void'; match: ReportedMatch }
  | { type: 'moderateCommunity'; item: CommunityReportItem; action: 'approve' | 'dismiss' | 'remove' }
  | { type: 'suspend'; userId: string; username: string; nextSuspended: boolean }
  | { type: 'resetElo'; user: AdminUserRow }
  | { type: 'deleteUser'; user: AdminUserRow }
  | { type: 'deletePost'; post: AdminCommunityPost }
  | { type: 'deleteComment'; comment: AdminCommunityComment; postId: string };

type MutationPayload =
  | { kind: 'status'; match: ReportedMatch; status: ReportStatus; note: string }
  | { kind: 'void'; match: ReportedMatch; note: string }
  | { kind: 'moderateCommunity'; item: CommunityReportItem; action: 'approve' | 'dismiss' | 'remove'; note: string }
  | { kind: 'suspend'; userId: string; username: string; nextSuspended: boolean; reason: string }
  | { kind: 'verifyEmail'; user: AdminUserRow }
  | { kind: 'resetElo'; user: AdminUserRow }
  | { kind: 'deleteUser'; user: AdminUserRow }
  | { kind: 'deletePost'; post: AdminCommunityPost }
  | { kind: 'deleteComment'; comment: AdminCommunityComment; postId: string };

interface ReportsResponse {
  data: ReportedMatch[];
  counts: ReportCounts;
}

interface CommunityReportsResponse {
  data: CommunityReportItem[];
  counts: ReportCounts;
}

interface UsersResponse {
  data: AdminUserRow[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

function formatQueryError(err: unknown): string | null {
  if (!err) return null;
  const apiErr = err as ApiError;
  const msg = apiErr.message || 'Request failed.';
  if (apiErr.status === 429 && typeof apiErr.retryAfterSec === 'number') {
    return `${msg} (retry in ${apiErr.retryAfterSec}s)`;
  }
  return msg;
}

export default function AdminConsole() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<TabKey>('overview');

  // Filter & raw responsive search state
  const [reportsSubTab, setReportsSubTab] = useState<'matches' | 'community'>('matches');
  const [reportStatusFilter, setReportStatusFilter] = useState<'open' | 'resolved' | 'dismissed' | 'all'>('open');
  const [reportSearch, setReportSearch] = useState('');
  const [usersFilter, setUsersFilter] = useState<AdminUserFilter>('all');
  const [usersPage, setUsersPage] = useState(1);
  const [usersSearch, setUsersSearch] = useState('');
  const [communitySearch, setCommunitySearch] = useState('');

  // Debounced search values (300ms) wired into queryKeys
  const debouncedReportsSearch = useDebounce(reportSearch.trim(), 300);
  const debouncedUsersSearch = useDebounce(usersSearch.trim(), 300);
  const debouncedCommunitySearch = useDebounce(communitySearch.trim(), 300);

  // Per-post cached comments inside Community tab
  const [commentsCache, setCommentsCache] = useState<Record<string, AdminCommunityComment[]>>({});

  // Shared UX state
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pendingModal, setPendingModal] = useState<PendingModal | null>(null);
  const [modalNote, setModalNote] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  const showFeedback = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => {
      setFeedback((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  };

  // --- QUERIES (active tab only, AbortSignal cancellation, keepPreviousData for zero flicker) ---

  const pulseQuery = useQuery<PulseData, ApiError>({
    queryKey: ['admin', 'pulse'],
    queryFn: async ({ signal }) => {
      const res = await api.get('/admin/pulse', { signal });
      return res.data.data as PulseData;
    }
  });

  const logsQuery = useQuery<AdminLogEntry[], ApiError>({
    queryKey: ['admin', 'logs'],
    enabled: activeTab === 'overview',
    queryFn: async ({ signal }) => {
      const res = await api.get('/admin/logs?limit=30', { signal });
      return Array.isArray(res.data?.data) ? (res.data.data as AdminLogEntry[]) : [];
    }
  });

  const reportsQueryKey = useMemo(
    () => ['admin', 'reports', { status: reportStatusFilter, q: debouncedReportsSearch }] as const,
    [reportStatusFilter, debouncedReportsSearch]
  );

  const reportsQuery = useQuery<ReportsResponse, ApiError>({
    queryKey: reportsQueryKey,
    enabled: activeTab === 'reports',
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ status: reportStatusFilter });
      if (debouncedReportsSearch) params.set('q', debouncedReportsSearch);
      const res = await api.get(`/admin/reports?${params.toString()}`, { signal });
      return {
        data: Array.isArray(res.data?.data) ? (res.data.data as ReportedMatch[]) : [],
        counts: res.data?.counts || { open: 0, resolved: 0, dismissed: 0, all: 0 }
      };
    }
  });

  const communityReportsQueryKey = useMemo(
    () => ['admin', 'reports', 'community', { status: reportStatusFilter, q: debouncedReportsSearch }] as const,
    [reportStatusFilter, debouncedReportsSearch]
  );

  const communityReportsQuery = useQuery<CommunityReportsResponse, ApiError>({
    queryKey: communityReportsQueryKey,
    enabled: activeTab === 'reports',
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ status: reportStatusFilter });
      if (debouncedReportsSearch) params.set('q', debouncedReportsSearch);
      const res = await api.get(`/admin/reports/community?${params.toString()}`, { signal });
      return {
        data: Array.isArray(res.data?.data) ? (res.data.data as CommunityReportItem[]) : [],
        counts: res.data?.counts || { open: 0, resolved: 0, dismissed: 0, all: 0 }
      };
    }
  });

  const usersQueryKey = useMemo(
    () => ['admin', 'users', { filter: usersFilter, page: usersPage, q: debouncedUsersSearch }] as const,
    [usersFilter, usersPage, debouncedUsersSearch]
  );

  const usersQuery = useQuery<UsersResponse, ApiError>({
    queryKey: usersQueryKey,
    enabled: activeTab === 'users',
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({
        filter: usersFilter,
        page: String(usersPage),
        limit: '20'
      });
      if (debouncedUsersSearch) params.set('q', debouncedUsersSearch);
      const res = await api.get(`/admin/users?${params.toString()}`, { signal });
      return {
        data: Array.isArray(res.data?.data) ? (res.data.data as AdminUserRow[]) : [],
        pagination: res.data?.pagination || { page: usersPage, limit: 20, total: 0, totalPages: 1 }
      };
    }
  });

  const communityQueryKey = useMemo(
    () => ['admin', 'community', { q: debouncedCommunitySearch }] as const,
    [debouncedCommunitySearch]
  );

  const communityQuery = useQuery<AdminCommunityPost[], ApiError>({
    queryKey: communityQueryKey,
    enabled: activeTab === 'community',
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ limit: '30' });
      if (debouncedCommunitySearch) params.set('q', debouncedCommunitySearch);
      const res = await api.get(`/admin/community/posts?${params.toString()}`, { signal });
      return Array.isArray(res.data?.data) ? (res.data.data as AdminCommunityPost[]) : [];
    }
  });

  // --- UNIFIED MUTATION (invalidates ['admin'] on success so KPIs, lists & logs stay synced) ---

  const adminMutation = useMutation<string, ApiError, MutationPayload>({
    mutationFn: async (payload) => {
      switch (payload.kind) {
        case 'status': {
          const { match, status, note } = payload;
          await api.patch(`/admin/matches/${match._id}/status`, { status, note });
          return status === 'resolved'
            ? `Room ${match.roomCode} marked as Resolved.`
            : status === 'dismissed'
              ? `Room ${match.roomCode} dismissed.`
              : `Room ${match.roomCode} reopened.`;
        }
        case 'void': {
          const { match, note } = payload;
          const res = await api.post(`/admin/matches/${match._id}/void-elo`, {
            note: note || undefined,
            resolve: true
          });
          return res.data?.data?.alreadyVoided
            ? 'Match Elo was already voided.'
            : `Ranked Elo voided and Room ${match.roomCode} marked Resolved.`;
        }
        case 'moderateCommunity': {
          const { item, action, note } = payload;
          await api.patch(`/admin/reports/community/${item.targetType}/${item._id}`, {
            action,
            note: note || undefined
          });
          const label = item.targetType === 'post' ? 'Post' : 'Comment';
          return action === 'approve'
            ? `${label} approved and published.`
            : action === 'dismiss'
              ? `${label} report dismissed.`
              : `${label} removed from Community.`;
        }
        case 'suspend': {
          const { userId, username, nextSuspended, reason } = payload;
          await api.post(`/admin/users/${userId}/suspend`, {
            suspended: nextSuspended,
            reason: reason || undefined
          });
          return nextSuspended ? `@${username} suspended.` : `@${username} restored.`;
        }
        case 'verifyEmail': {
          const { user } = payload;
          await api.post(`/admin/users/${user._id}/verify-email`);
          return `Email verified for @${user.username || user.name}.`;
        }
        case 'resetElo': {
          const { user } = payload;
          await api.post(`/admin/users/${user._id}/reset-elo`);
          return `Reset Elo for @${user.username || user.name} to 1200.`;
        }
        case 'deleteUser': {
          const { user } = payload;
          await api.delete(`/admin/users/${user._id}`);
          return `Deleted @${user.username || user.name} permanently.`;
        }
        case 'deletePost': {
          const { post } = payload;
          await api.delete(`/admin/community/posts/${post._id}`);
          return 'Community post deleted.';
        }
        case 'deleteComment': {
          const { comment, postId } = payload;
          await api.delete(`/admin/community/comments/${comment._id}`);
          setCommentsCache((prev) => ({
            ...prev,
            [postId]: (prev[postId] || []).filter((c) => c._id !== comment._id)
          }));
          return 'Comment removed.';
        }
      }
    },
    onMutate: (payload) => {
      if (payload.kind === 'status' || payload.kind === 'void') setBusyId(payload.match._id);
      else if (payload.kind === 'moderateCommunity') setBusyId(payload.item._id);
      else if (payload.kind === 'suspend') setBusyId(payload.userId);
      else if (payload.kind === 'deletePost') setBusyId(payload.post._id);
      else if (payload.kind === 'deleteComment') setBusyId(payload.comment._id);
      else setBusyId(payload.user._id);
    },
    onSuccess: (message) => {
      showFeedback('success', message);
      setPendingModal(null);
      setModalNote('');
      setDeleteConfirmText('');
      queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (err) => {
      showFeedback('error', formatQueryError(err) || 'Action failed.');
    },
    onSettled: () => {
      setBusyId(null);
    }
  });

  const handleRefreshActive = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'pulse'] });
    if (activeTab === 'overview') {
      queryClient.invalidateQueries({ queryKey: ['admin', 'logs'] });
    } else if (activeTab === 'reports') {
      queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] });
    } else if (activeTab === 'users') {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    } else if (activeTab === 'community') {
      queryClient.invalidateQueries({ queryKey: ['admin', 'community'] });
    }
  };

  const handleRetryAll = () => {
    queryClient.invalidateQueries({ queryKey: ['admin'] });
  };

  const openModal = (action: PendingModal) => {
    setModalNote('');
    setDeleteConfirmText('');
    setPendingModal(action);
  };

  const closeModal = () => {
    if (busyId) return;
    setPendingModal(null);
    setModalNote('');
    setDeleteConfirmText('');
  };

  const executeModalAction = () => {
    if (!pendingModal || adminMutation.isPending) return;
    if (pendingModal.type === 'status') {
      adminMutation.mutate({ kind: 'status', match: pendingModal.match, status: pendingModal.status, note: modalNote.trim() });
    } else if (pendingModal.type === 'void') {
      adminMutation.mutate({ kind: 'void', match: pendingModal.match, note: modalNote.trim() });
    } else if (pendingModal.type === 'moderateCommunity') {
      adminMutation.mutate({
        kind: 'moderateCommunity',
        item: pendingModal.item,
        action: pendingModal.action,
        note: modalNote.trim()
      });
    } else if (pendingModal.type === 'suspend') {
      adminMutation.mutate({
        kind: 'suspend',
        userId: pendingModal.userId,
        username: pendingModal.username,
        nextSuspended: pendingModal.nextSuspended,
        reason: modalNote.trim()
      });
    } else if (pendingModal.type === 'resetElo') {
      adminMutation.mutate({ kind: 'resetElo', user: pendingModal.user });
    } else if (pendingModal.type === 'deleteUser') {
      const expected = (pendingModal.user.username || pendingModal.user.email).trim();
      if (deleteConfirmText.trim().toLowerCase() !== expected.toLowerCase()) return;
      adminMutation.mutate({ kind: 'deleteUser', user: pendingModal.user });
    } else if (pendingModal.type === 'deletePost') {
      adminMutation.mutate({ kind: 'deletePost', post: pendingModal.post });
    } else if (pendingModal.type === 'deleteComment') {
      adminMutation.mutate({ kind: 'deleteComment', comment: pendingModal.comment, postId: pendingModal.postId });
    }
  };

  const pulse = pulseQuery.data ?? null;
  const logs = logsQuery.data ?? [];
  const reports = reportsQuery.data?.data ?? [];
  const reportCounts = reportsQuery.data?.counts ?? {
    open: pulse?.openMatchReports ?? pulse?.openReports ?? 0,
    resolved: 0,
    dismissed: 0,
    all: 0
  };
  const communityReports = communityReportsQuery.data?.data ?? [];
  const communityReportCounts = communityReportsQuery.data?.counts ?? {
    open: pulse?.openCommunityReports ?? 0,
    resolved: 0,
    dismissed: 0,
    all: 0
  };
  const matchOpenCount = reportsQuery.data?.counts.open ?? pulse?.openMatchReports ?? 0;
  const communityOpenCount = communityReportsQuery.data?.counts.open ?? pulse?.openCommunityReports ?? 0;
  const users = usersQuery.data?.data ?? [];
  const usersTotal = usersQuery.data?.pagination.total ?? 0;
  const usersTotalPages = usersQuery.data?.pagination.totalPages ?? 1;
  const posts = communityQuery.data ?? [];

  const activeTabFetching =
    activeTab === 'overview'
      ? logsQuery.isFetching
      : activeTab === 'reports'
        ? (reportsSubTab === 'matches' ? reportsQuery.isFetching : communityReportsQuery.isFetching)
        : activeTab === 'users'
          ? usersQuery.isFetching
          : communityQuery.isFetching;

  const isRefreshing = pulseQuery.isFetching || activeTabFetching;

  const activeError =
    (activeTab === 'overview' && logsQuery.error) ||
    (activeTab === 'reports' && (reportsSubTab === 'matches' ? reportsQuery.error : communityReportsQuery.error)) ||
    (activeTab === 'users' && usersQuery.error) ||
    (activeTab === 'community' && communityQuery.error) ||
    pulseQuery.error ||
    null;

  const errorMessage = formatQueryError(activeError);
  const openBadgeCount =
    reportsQuery.data || communityReportsQuery.data
      ? matchOpenCount + communityOpenCount
      : pulse?.openReports ?? 0;

  const tabs: { key: TabKey; label: string; shortLabel: string; icon: typeof Activity; badge?: number; amber?: boolean }[] = [
    { key: 'overview', label: 'Overview', shortLabel: 'Overview', icon: Activity },
    { key: 'reports', label: 'Reports & Flagged', shortLabel: 'Reports', icon: ShieldAlert, badge: openBadgeCount, amber: openBadgeCount > 0 },
    { key: 'users', label: 'Users', shortLabel: 'Users', icon: Users, badge: pulse?.totalUsers },
    { key: 'community', label: 'Community', shortLabel: 'Community', icon: MessageSquare }
  ];

  const deleteExpected =
    pendingModal?.type === 'deleteUser'
      ? (pendingModal.user.username || pendingModal.user.email).trim()
      : '';

  const isPulseUnavailable = !pulse && pulseQuery.isError;
  const isDbDisconnected = pulse?.db === 'disconnected';

  return (
    <PageTransition className="w-full flex flex-col gap-5 text-left min-w-0">
      {/* Compact Executive Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            Admin Console
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-gray-400 mt-0.5">
            Moderate reports, manage players, and monitor platform health.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 w-full sm:w-auto shrink-0">
          <span
            className={clsx(
              'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-mono font-semibold border whitespace-nowrap',
              isDbDisconnected
                ? 'bg-rose-500/10 border-rose-500/25 text-rose-600 dark:text-rose-300'
                : isPulseUnavailable
                  ? 'bg-amber-500/10 border-amber-500/25 text-amber-700 dark:text-amber-300'
                  : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
            )}
          >
            <span
              className={clsx(
                'w-2 h-2 rounded-full',
                isDbDisconnected
                  ? 'bg-rose-500'
                  : isPulseUnavailable
                    ? 'bg-amber-500'
                    : 'bg-emerald-500 animate-pulse'
              )}
            />
            {isDbDisconnected ? 'DB Offline' : isPulseUnavailable ? 'Status Unavailable' : 'API Online'}
          </span>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={isRefreshing}
            onClick={handleRefreshActive}
            className="!w-auto h-9 px-3.5 text-xs font-bold gap-1.5 rounded-xl shrink-0 disabled:opacity-60"
          >
            <RefreshCw className={clsx('w-3.5 h-3.5', isRefreshing && 'animate-spin')} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Transient Feedback Banner */}
      {feedback && (
        <div
          className={clsx(
            'rounded-xl px-4 py-2.5 border text-xs font-medium flex items-center justify-between gap-3',
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/25 text-rose-700 dark:text-rose-300'
          )}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Non-destructive Error Banner with Retry */}
      {errorMessage && (
        <div className="rounded-xl px-4 py-3 border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200 text-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
            <span className="break-words">{errorMessage}</span>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={isRefreshing}
            onClick={handleRetryAll}
            className="!w-auto h-8 px-3 text-[11px] font-bold rounded-lg shrink-0 gap-1.5"
          >
            <RefreshCw className={clsx('w-3 h-3', isRefreshing && 'animate-spin')} />
            <span>Retry</span>
          </Button>
        </div>
      )}

      {/* 2x2 Grid on Mobile (<sm), Inline Segmented Bar on Tablet/Desktop (sm+) */}
      <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-100/80 dark:bg-white/[0.04] rounded-2xl border border-slate-200/70 dark:border-white/[0.08] w-full sm:inline-flex sm:w-auto sm:gap-1 sm:self-start">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={clsx(
                'justify-center sm:justify-start py-2 px-3 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap min-w-0',
                active
                  ? 'bg-white dark:bg-white/10 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white'
              )}
            >
              <Icon
                className={clsx(
                  'w-3.5 h-3.5 shrink-0',
                  tab.amber && !active ? 'text-amber-500' : active ? 'text-primary' : ''
                )}
              />
              <span className="sm:hidden">{tab.shortLabel}</span>
              <span className="hidden sm:inline">{tab.label}</span>
              {typeof tab.badge === 'number' && (
                <span
                  className={clsx(
                    'px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold leading-none shrink-0',
                    tab.amber
                      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                      : 'bg-slate-200/80 dark:bg-white/10 text-slate-600 dark:text-gray-300'
                  )}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Tab View */}
      {activeTab === 'overview' && (
        <AdminOverviewTab
          pulse={pulse}
          logs={logs}
          isPendingPulse={pulseQuery.isPending}
          isPulseError={pulseQuery.isError}
          isPendingLogs={logsQuery.isPending}
          isFetchingLogs={logsQuery.isFetching}
          isFetchingPulse={pulseQuery.isFetching}
          onJumpToReports={() => {
            setReportStatusFilter('open');
            setActiveTab('reports');
          }}
        />
      )}

      {activeTab === 'reports' && (
        <AdminReportsTab
          subTab={reportsSubTab}
          onSubTabChange={setReportsSubTab}
          matchOpenCount={matchOpenCount}
          communityOpenCount={communityOpenCount}
          reports={reports}
          counts={reportCounts}
          communityReports={communityReports}
          communityCounts={communityReportCounts}
          statusFilter={reportStatusFilter}
          onStatusFilterChange={setReportStatusFilter}
          searchQuery={reportSearch}
          onSearchQueryChange={setReportSearch}
          isPending={reportsQuery.isPending}
          isFetching={reportsQuery.isFetching}
          isPlaceholderData={reportsQuery.isPlaceholderData}
          isPendingCommunity={communityReportsQuery.isPending}
          isFetchingCommunity={communityReportsQuery.isFetching}
          isPlaceholderCommunity={communityReportsQuery.isPlaceholderData}
          busyId={busyId}
          onChangeMatchStatus={(match, status) => openModal({ type: 'status', match, status })}
          onVoidElo={(match) => openModal({ type: 'void', match })}
          onModerateCommunity={(item, action) => openModal({ type: 'moderateCommunity', item, action })}
          onToggleSuspend={(userId, username, nextSuspended) =>
            openModal({ type: 'suspend', userId, username, nextSuspended })
          }
        />
      )}

      {activeTab === 'users' && (
        <AdminUsersTab
          users={users}
          total={usersTotal}
          page={usersPage}
          totalPages={usersTotalPages}
          filter={usersFilter}
          searchQuery={usersSearch}
          isPending={usersQuery.isPending}
          isFetching={usersQuery.isFetching}
          isPlaceholderData={usersQuery.isPlaceholderData}
          busyId={busyId}
          onFilterChange={(next) => {
            setUsersFilter(next);
            setUsersPage(1);
          }}
          onSearchChange={(next) => {
            setUsersSearch(next);
            setUsersPage(1);
          }}
          onPageChange={setUsersPage}
          onSuspend={(user) =>
            openModal({
              type: 'suspend',
              userId: user._id,
              username: user.username || user.name,
              nextSuspended: !user.suspended
            })
          }
          onVerifyEmail={(user) => {
            if (!adminMutation.isPending) adminMutation.mutate({ kind: 'verifyEmail', user });
          }}
          onResetElo={(user) => openModal({ type: 'resetElo', user })}
          onDeleteUser={(user) => openModal({ type: 'deleteUser', user })}
        />
      )}

      {activeTab === 'community' && (
        <AdminCommunityTab
          posts={posts}
          searchQuery={communitySearch}
          isPending={communityQuery.isPending}
          isFetching={communityQuery.isFetching}
          isPlaceholderData={communityQuery.isPlaceholderData}
          busyId={busyId}
          onSearchChange={setCommunitySearch}
          onDeletePost={(post) => openModal({ type: 'deletePost', post })}
          onDeleteComment={(comment, postId) => openModal({ type: 'deleteComment', comment, postId })}
          onToggleSuspendAuthor={(userId, username, nextSuspended) =>
            openModal({ type: 'suspend', userId, username, nextSuspended })
          }
          commentsCache={commentsCache}
          setCommentsCache={setCommentsCache}
        />
      )}

      {/* Centralized Confirmation Modal */}
      <Modal isOpen={Boolean(pendingModal)} onClose={closeModal} className="max-w-md">
        {pendingModal?.type === 'status' && (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div
                className={clsx(
                  'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
                  pendingModal.status === 'resolved'
                    ? 'bg-emerald-500/15 text-emerald-500'
                    : pendingModal.status === 'dismissed'
                      ? 'bg-slate-400/20 text-slate-500 dark:text-gray-300'
                      : 'bg-amber-500/15 text-amber-500'
                )}
              >
                {pendingModal.status === 'resolved' ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : pendingModal.status === 'dismissed' ? (
                  <XCircle className="w-5 h-5" />
                ) : (
                  <RotateCcw className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0">
                <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                  {pendingModal.status === 'resolved'
                    ? 'Mark Report Resolved?'
                    : pendingModal.status === 'dismissed'
                      ? 'Dismiss Report?'
                      : 'Reopen Report?'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-gray-400 mt-1">
                  Room{' '}
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">
                    {pendingModal.match.roomCode}
                  </span>{' '}
                  will move to the{' '}
                  <span className="font-semibold capitalize">{pendingModal.status}</span> queue.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-400">
                Moderation Note (optional)
              </label>
              <input
                type="text"
                maxLength={500}
                value={modalNote}
                onChange={(e) => setModalNote(e.target.value)}
                placeholder="Summary of review decision..."
                className="w-full h-10 px-3 rounded-xl text-xs bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white outline-none focus:border-primary"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" size="sm" disabled={Boolean(busyId)} onClick={closeModal} className="!w-auto h-9 px-4 text-xs rounded-xl">
                Cancel
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={Boolean(busyId)}
                onClick={executeModalAction}
                className={clsx(
                  '!w-auto h-9 px-4 text-xs font-bold rounded-xl gap-1.5',
                  pendingModal.status === 'resolved'
                    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                    : pendingModal.status === 'open'
                      ? 'bg-amber-500/15 border-amber-500/35 text-amber-700 dark:text-amber-300'
                      : ''
                )}
              >
                {busyId && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirm</span>
              </Button>
            </div>
          </div>
        )}

        {pendingModal?.type === 'void' && (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                  Void Ranked Match Elo?
                </h3>
                <p className="text-xs text-slate-500 dark:text-gray-400 mt-1 leading-relaxed">
                  Reverses applied Elo deltas and win/loss counts for Room{' '}
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">
                    {pendingModal.match.roomCode}
                  </span>
                  , marks the report Resolved, and notifies both players quietly.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-400">
                Note (optional)
              </label>
              <input
                type="text"
                maxLength={500}
                value={modalNote}
                onChange={(e) => setModalNote(e.target.value)}
                placeholder="Reason for voiding Elo..."
                className="w-full h-10 px-3 rounded-xl text-xs bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white outline-none focus:border-primary"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" size="sm" disabled={Boolean(busyId)} onClick={closeModal} className="!w-auto h-9 px-4 text-xs rounded-xl">
                Cancel
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={Boolean(busyId)}
                onClick={executeModalAction}
                className="!w-auto h-9 px-4 text-xs font-bold rounded-xl bg-rose-500/15 border-rose-500/35 text-rose-600 dark:text-rose-300 gap-1.5"
              >
                {busyId && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirm Void Elo</span>
              </Button>
            </div>
          </div>
        )}

        {pendingModal?.type === 'moderateCommunity' && (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div
                className={clsx(
                  'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
                  pendingModal.action === 'approve'
                    ? 'bg-emerald-500/15 text-emerald-500'
                    : pendingModal.action === 'remove'
                      ? 'bg-rose-500/15 text-rose-500'
                      : 'bg-slate-400/20 text-slate-500 dark:text-gray-300'
                )}
              >
                {pendingModal.action === 'approve' ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : pendingModal.action === 'remove' ? (
                  <Trash2 className="w-5 h-5" />
                ) : (
                  <XCircle className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0">
                <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                  {pendingModal.action === 'approve'
                    ? `Approve & Publish ${pendingModal.item.targetType === 'post' ? 'Post' : 'Comment'}?`
                    : pendingModal.action === 'remove'
                      ? `Remove ${pendingModal.item.targetType === 'post' ? 'Post' : 'Comment'}?`
                      : `Dismiss ${pendingModal.item.targetType === 'post' ? 'Post' : 'Comment'} Report?`}
                </h3>
                <p className="text-xs text-slate-500 dark:text-gray-400 mt-1 leading-relaxed">
                  {pendingModal.action === 'approve'
                    ? 'Marks this item clean and makes it visible to the entire Cubora community. If it was held, the author will be notified.'
                    : pendingModal.action === 'remove'
                      ? 'Hides this content from Community and notifies the author.'
                      : 'Dismisses the report and clears open flags on this item.'}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-400">
                Moderation Note (optional)
              </label>
              <input
                type="text"
                maxLength={500}
                value={modalNote}
                onChange={(e) => setModalNote(e.target.value)}
                placeholder="Reason for moderation decision..."
                className="w-full h-10 px-3 rounded-xl text-xs bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white outline-none focus:border-primary"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" size="sm" disabled={Boolean(busyId)} onClick={closeModal} className="!w-auto h-9 px-4 text-xs rounded-xl">
                Cancel
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={Boolean(busyId)}
                onClick={executeModalAction}
                className={clsx(
                  '!w-auto h-9 px-4 text-xs font-bold rounded-xl gap-1.5',
                  pendingModal.action === 'approve'
                    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                    : pendingModal.action === 'remove'
                      ? 'bg-rose-500/15 border-rose-500/35 text-rose-600 dark:text-rose-300'
                      : ''
                )}
              >
                {busyId && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {pendingModal.action === 'approve'
                    ? 'Approve & Publish'
                    : pendingModal.action === 'remove'
                      ? 'Confirm Remove'
                      : 'Confirm Dismiss'}
                </span>
              </Button>
            </div>
          </div>
        )}

        {pendingModal?.type === 'suspend' && (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div
                className={clsx(
                  'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
                  pendingModal.nextSuspended
                    ? 'bg-rose-500/15 text-rose-500'
                    : 'bg-emerald-500/15 text-emerald-500'
                )}
              >
                {pendingModal.nextSuspended ? <Ban className="w-5 h-5" /> : <RotateCcw className="w-5 h-5" />}
              </div>
              <div className="min-w-0">
                <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                  {pendingModal.nextSuspended ? 'Suspend Account?' : 'Restore Account?'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-gray-400 mt-1">
                  {pendingModal.nextSuspended
                    ? `@${pendingModal.username} will be blocked from signing in, API access, and Multiplayer.`
                    : `Restore full access for @${pendingModal.username}.`}
                </p>
              </div>
            </div>

            {pendingModal.nextSuspended && (
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-400">
                  Reason (optional)
                </label>
                <input
                  type="text"
                  maxLength={240}
                  value={modalNote}
                  onChange={(e) => setModalNote(e.target.value)}
                  placeholder="Repeated anti-cheat violations"
                  className="w-full h-10 px-3 rounded-xl text-xs bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white outline-none focus:border-primary"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" size="sm" disabled={Boolean(busyId)} onClick={closeModal} className="!w-auto h-9 px-4 text-xs rounded-xl">
                Cancel
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={Boolean(busyId)}
                onClick={executeModalAction}
                className={clsx(
                  '!w-auto h-9 px-4 text-xs font-bold rounded-xl gap-1.5',
                  pendingModal.nextSuspended
                    ? 'bg-rose-500/15 border-rose-500/35 text-rose-600 dark:text-rose-300'
                    : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                )}
              >
                {busyId && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{pendingModal.nextSuspended ? 'Confirm Suspend' : 'Confirm Restore'}</span>
              </Button>
            </div>
          </div>
        )}

        {pendingModal?.type === 'resetElo' && (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
                <RotateCcw className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                  Reset Multiplayer Elo?
                </h3>
                <p className="text-xs text-slate-500 dark:text-gray-400 mt-1">
                  Resets <span className="font-mono font-semibold text-slate-900 dark:text-white">@{pendingModal.user.username || pendingModal.user.name}</span> back to 1200 Elo (0W-0L, 0 streak).
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" size="sm" disabled={Boolean(busyId)} onClick={closeModal} className="!w-auto h-9 px-4 text-xs rounded-xl">
                Cancel
              </Button>
              <Button type="button" variant="secondary" size="sm" disabled={Boolean(busyId)} onClick={executeModalAction} className="!w-auto h-9 px-4 text-xs font-bold rounded-xl bg-amber-500/15 border-amber-500/35 text-amber-700 dark:text-amber-300 gap-1.5">
                {busyId && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirm Reset</span>
              </Button>
            </div>
          </div>
        )}

        {pendingModal?.type === 'deleteUser' && (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                  Permanently Delete User?
                </h3>
                <p className="text-xs text-slate-500 dark:text-gray-400 mt-1 leading-relaxed">
                  Deletes the account and all solves, achievements, posts, comments, and notifications for{' '}
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">
                    {deleteExpected}
                  </span>
                  . Type the username/email below to confirm.
                </p>
              </div>
            </div>

            <input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder={`Type "${deleteExpected}" to confirm`}
              className="w-full h-10 px-3 rounded-xl text-xs font-mono bg-slate-100/80 dark:bg-white/[0.04] border border-rose-500/30 text-slate-900 dark:text-white outline-none focus:border-rose-500"
            />

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" size="sm" disabled={Boolean(busyId)} onClick={closeModal} className="!w-auto h-9 px-4 text-xs rounded-xl">
                Cancel
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={
                  Boolean(busyId) ||
                  deleteConfirmText.trim().toLowerCase() !== deleteExpected.toLowerCase()
                }
                onClick={executeModalAction}
                className="!w-auto h-9 px-4 text-xs font-bold rounded-xl bg-rose-500/15 border-rose-500/35 text-rose-600 dark:text-rose-300 disabled:opacity-40 gap-1.5"
              >
                {busyId && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Delete Permanently</span>
              </Button>
            </div>
          </div>
        )}

        {(pendingModal?.type === 'deletePost' || pendingModal?.type === 'deleteComment') && (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                  {pendingModal.type === 'deletePost' ? 'Delete Post?' : 'Delete Comment?'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-gray-400 mt-1">
                  {pendingModal.type === 'deletePost'
                    ? 'Permanently removes this post, all of its comments, and related notifications.'
                    : 'Permanently removes this comment and any direct replies.'}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" size="sm" disabled={Boolean(busyId)} onClick={closeModal} className="!w-auto h-9 px-4 text-xs rounded-xl">
                Cancel
              </Button>
              <Button type="button" variant="secondary" size="sm" disabled={Boolean(busyId)} onClick={executeModalAction} className="!w-auto h-9 px-4 text-xs font-bold rounded-xl bg-rose-500/15 border-rose-500/35 text-rose-600 dark:text-rose-300 gap-1.5">
                {busyId && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirm Delete</span>
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </PageTransition>
  );
}
