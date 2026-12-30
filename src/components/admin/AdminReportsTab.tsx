import { useState } from 'react';
import {
  Search, Loader2, ShieldCheck, AlertTriangle, ChevronDown,
  Copy, Check, Ban, RotateCcw, CheckCircle2, XCircle, Flag,
  MessageSquare, Swords, EyeOff
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { WcaVerifiedBadge } from '@/components/ui/WcaVerifiedBadge';
import { clsx } from 'clsx';
import {
  type ReportedMatch,
  type CommunityReportItem,
  type ReportCounts,
  type ReportStatus,
  formatDateTime,
  formatSolveTimeMs
} from './adminTypes';

interface AdminReportsTabProps {
  subTab: 'matches' | 'community';
  onSubTabChange: (next: 'matches' | 'community') => void;
  matchOpenCount: number;
  communityOpenCount: number;
  reports: ReportedMatch[];
  counts: ReportCounts;
  communityReports: CommunityReportItem[];
  communityCounts: ReportCounts;
  statusFilter: 'open' | 'resolved' | 'dismissed' | 'all';
  onStatusFilterChange: (next: 'open' | 'resolved' | 'dismissed' | 'all') => void;
  searchQuery: string;
  onSearchQueryChange: (next: string) => void;
  isPending: boolean;
  isFetching: boolean;
  isPlaceholderData: boolean;
  isPendingCommunity: boolean;
  isFetchingCommunity: boolean;
  isPlaceholderCommunity: boolean;
  busyId: string | null;
  onChangeMatchStatus: (match: ReportedMatch, status: ReportStatus) => void;
  onVoidElo: (match: ReportedMatch) => void;
  onModerateCommunity: (item: CommunityReportItem, action: 'approve' | 'dismiss' | 'remove') => void;
  onToggleSuspend: (userId: string, username: string, nextSuspended: boolean) => void;
}

export function AdminReportsTab({
  subTab,
  onSubTabChange,
  matchOpenCount,
  communityOpenCount,
  reports,
  counts,
  communityReports,
  communityCounts,
  statusFilter,
  onStatusFilterChange,
  searchQuery,
  onSearchQueryChange,
  isPending,
  isFetching,
  isPlaceholderData,
  isPendingCommunity,
  isFetchingCommunity,
  isPlaceholderCommunity,
  busyId,
  onChangeMatchStatus,
  onVoidElo,
  onModerateCommunity,
  onToggleSuspend
}: AdminReportsTabProps) {
  const [expandedRounds, setExpandedRounds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const toggleRounds = (matchId: string) => {
    setExpandedRounds((prev) => ({ ...prev, [matchId]: !prev[matchId] }));
  };

  const copyId = async (matchId: string) => {
    try {
      await navigator.clipboard.writeText(matchId);
      setCopiedId(matchId);
      window.setTimeout(() => setCopiedId((c) => (c === matchId ? null : c)), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const activeCounts = subTab === 'matches' ? counts : communityCounts;
  const activeIsPending = subTab === 'matches' ? isPending : isPendingCommunity;
  const activeIsFetching = subTab === 'matches' ? isFetching : isFetchingCommunity;
  const activeIsPlaceholder = subTab === 'matches' ? isPlaceholderData : isPlaceholderCommunity;

  const filterPills: { key: 'open' | 'resolved' | 'dismissed' | 'all'; label: string; count: number }[] = [
    { key: 'open', label: 'Open', count: activeCounts.open },
    { key: 'resolved', label: 'Resolved', count: activeCounts.resolved },
    { key: 'dismissed', label: 'Dismissed', count: activeCounts.dismissed },
    { key: 'all', label: 'All', count: activeCounts.all }
  ];

  const getSeverityStyle = (severity: CommunityReportItem['flagSeverity']) => {
    switch (severity) {
      case 'extreme':
      case 'severe':
        return 'bg-rose-500/15 border-rose-500/30 text-rose-600 dark:text-rose-300';
      case 'moderate':
        return 'bg-amber-500/15 border-amber-500/30 text-amber-700 dark:text-amber-300';
      case 'mild':
        return 'bg-sky-500/15 border-sky-500/30 text-sky-700 dark:text-sky-300';
      default:
        return 'bg-slate-400/15 border-slate-400/25 text-slate-600 dark:text-gray-300';
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Sub-Tab Switcher: Matches | Posts & Comments */}
      <div className="grid grid-cols-2 sm:inline-flex sm:w-auto sm:self-start gap-1.5 p-1 bg-slate-100/80 dark:bg-white/[0.04] rounded-2xl border border-slate-200/70 dark:border-white/[0.08]">
        <button
          type="button"
          onClick={() => onSubTabChange('matches')}
          className={clsx(
            'inline-flex items-center justify-center sm:justify-start gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
            subTab === 'matches'
              ? 'bg-white dark:bg-white/10 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white'
          )}
        >
          <Swords className={clsx('w-3.5 h-3.5 shrink-0', subTab === 'matches' ? 'text-primary' : '')} />
          <span>Matches</span>
          <span
            className={clsx(
              'px-1.5 py-0.5 rounded-full font-mono text-[10px] font-bold leading-none',
              matchOpenCount > 0
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                : 'bg-slate-200/80 dark:bg-white/10 text-slate-600 dark:text-gray-400'
            )}
          >
            {matchOpenCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSubTabChange('community')}
          className={clsx(
            'inline-flex items-center justify-center sm:justify-start gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
            subTab === 'community'
              ? 'bg-white dark:bg-white/10 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white'
          )}
        >
          <MessageSquare className={clsx('w-3.5 h-3.5 shrink-0', subTab === 'community' ? 'text-primary' : '')} />
          <span>Posts &amp; Comments</span>
          <span
            className={clsx(
              'px-1.5 py-0.5 rounded-full font-mono text-[10px] font-bold leading-none',
              communityOpenCount > 0
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                : 'bg-slate-200/80 dark:bg-white/10 text-slate-600 dark:text-gray-400'
            )}
          >
            {communityOpenCount}
          </span>
        </button>
      </div>

      {/* Filter Grid (2x2 on <sm, inline row on sm+) + Search — Zero Horizontal Scroll */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="grid grid-cols-2 gap-2 w-full sm:flex sm:flex-wrap sm:w-auto">
          {filterPills.map((pill) => {
            const active = statusFilter === pill.key;
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() => onStatusFilterChange(pill.key)}
                className={clsx(
                  'inline-flex items-center justify-center sm:justify-start gap-1.5 px-3 py-2 sm:py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap',
                  active
                    ? 'bg-primary text-white border-primary'
                    : 'bg-slate-100/80 dark:bg-white/[0.04] border-slate-200/70 dark:border-white/[0.08] text-slate-600 dark:text-gray-300 hover:text-slate-900 dark:hover:text-white'
                )}
              >
                <span>{pill.label}</span>
                <span
                  className={clsx(
                    'px-1.5 py-0.5 rounded-full font-mono text-[10px] font-bold leading-none',
                    active
                      ? 'bg-white/20 text-white'
                      : pill.key === 'open' && pill.count > 0
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                        : 'bg-slate-200/80 dark:bg-white/10 text-slate-600 dark:text-gray-400'
                  )}
                >
                  {pill.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72 shrink-0">
          {activeIsFetching && !activeIsPending ? (
            <Loader2 className="w-3.5 h-3.5 text-primary animate-spin absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          ) : (
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          )}
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder={subTab === 'matches' ? 'Room code, user, or ID...' : 'Content or author...'}
            className="w-full h-9 pl-8 pr-3 rounded-xl text-base sm:text-xs bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] text-slate-900 dark:text-white outline-none focus:border-primary"
          />
        </div>
      </div>

      {/* Report List with Generous Vertical Separation */}
      {subTab === 'community' ? (
        activeIsPending ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-primary mb-2" />
            <span className="text-xs font-medium">Loading community queue...</span>
          </div>
        ) : communityReports.length === 0 ? (
          <Card className={clsx('p-10 text-center hover:translate-y-0 transition-opacity duration-200', (activeIsFetching || activeIsPlaceholder) && 'opacity-75')}>
            <div className="flex flex-col items-center gap-2">
              <ShieldCheck className="w-9 h-9 text-emerald-500 opacity-80" />
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                {statusFilter === 'open' ? 'Community queue is clear' : 'No matching community reports'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-gray-400">
                {statusFilter === 'open'
                  ? 'All auto-flagged and user-reported posts and comments have been reviewed.'
                  : 'Try changing the status filter or search query.'}
              </p>
            </div>
          </Card>
        ) : (
          <div className={clsx('flex flex-col gap-5 sm:gap-6 transition-opacity duration-200', ((activeIsFetching && !activeIsPending) || activeIsPlaceholder) && 'opacity-75')}>
            {communityReports.map((item) => {
              const isBusy = busyId === item._id;
              const statusLabel =
                item.moderationStatus === 'pending_review'
                  ? 'Pending Review'
                  : item.moderationStatus === 'flagged'
                    ? 'Flagged'
                    : item.moderationStatus === 'removed'
                      ? 'Removed'
                      : 'Clean';
              const statusStyle =
                item.moderationStatus === 'pending_review'
                  ? 'bg-amber-500/15 border-amber-500/30 text-amber-700 dark:text-amber-300'
                  : item.moderationStatus === 'flagged'
                    ? 'bg-orange-500/15 border-orange-500/30 text-orange-700 dark:text-orange-300'
                    : item.moderationStatus === 'removed'
                      ? 'bg-rose-500/15 border-rose-500/30 text-rose-600 dark:text-rose-300'
                      : 'bg-emerald-500/12 border-emerald-500/30 text-emerald-600 dark:text-emerald-300';

              return (
                <Card key={`${item.targetType}-${item._id}`} className="p-4 sm:p-6 hover:translate-y-0 min-w-0">
                  <div className="flex flex-col gap-4 min-w-0">
                    {/* Header Badges */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3.5 border-b border-slate-200/70 dark:border-white/[0.06]">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <Badge
                          variant="outline"
                          className="text-[10px] font-mono uppercase text-slate-600 dark:text-gray-300 border-slate-300/60 dark:border-white/15 px-2.5 py-0.5"
                        >
                          {item.targetType === 'post' ? 'Post' : 'Comment'}
                        </Badge>
                        <span className={clsx('px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider border whitespace-nowrap', statusStyle)}>
                          {statusLabel}
                        </span>
                        {item.autoFlagged && (
                          <span className={clsx('px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider border whitespace-nowrap', getSeverityStyle(item.flagSeverity))}>
                            Auto-Flag • {item.flagSeverity}
                          </span>
                        )}
                        {item.reports.length > 0 && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider border bg-rose-500/10 border-rose-500/25 text-rose-600 dark:text-rose-300 whitespace-nowrap">
                            <Flag className="w-3 h-3 shrink-0" />
                            User Report ({item.reports.length})
                          </span>
                        )}
                        {item.reportStatus !== 'none' && (
                          <span
                            className={clsx(
                              'px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider border whitespace-nowrap',
                              item.reportStatus === 'open'
                                ? 'bg-amber-500/12 border-amber-500/30 text-amber-600 dark:text-amber-300'
                                : item.reportStatus === 'resolved'
                                  ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-600 dark:text-emerald-300'
                                  : 'bg-slate-400/15 border-slate-400/30 text-slate-600 dark:text-gray-300'
                            )}
                          >
                            {item.reportStatus}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-gray-400 shrink-0">
                        {formatDateTime(item.createdAt)}
                      </span>
                    </div>

                    {/* Author Row */}
                    {item.author && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-slate-900 dark:text-white">
                              @{item.author.username || item.author.name}
                            </span>
                            <WcaVerifiedBadge
                              wcaId={item.author.wcaId}
                              wcaVerified={item.author.wcaVerified}
                              compact
                            />
                            {item.author.suspended && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/25">
                                Suspended
                              </span>
                            )}
                          </div>
                          {item.author.email && (
                            <p className="text-[11px] font-mono text-slate-500 dark:text-gray-400 truncate">
                              {item.author.email}
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Content Preview */}
                    <div className="rounded-xl p-3.5 sm:p-4 bg-slate-100/70 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] text-xs sm:text-sm text-slate-800 dark:text-gray-200 whitespace-pre-wrap break-words max-h-48 overflow-y-auto leading-relaxed">
                      {item.content}
                    </div>

                    {/* Admin-Only Matched Terms */}
                    {item.flaggedTerms.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-300 inline-flex items-center gap-1 mr-1">
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                          Matched Terms (Admin Only):
                        </span>
                        {item.flaggedTerms.map((term, idx) => (
                          <span
                            key={`${item._id}-term-${idx}`}
                            className="px-2 py-0.5 rounded-md bg-rose-500/12 border border-rose-500/25 text-rose-700 dark:text-rose-300 font-mono text-[10px] font-bold"
                          >
                            {term}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* User Reports List + Admin Note */}
                    {(item.reports.length > 0 || item.moderationNote) && (
                      <div className="rounded-xl p-3.5 bg-amber-500/[0.06] border border-amber-500/25 space-y-2 text-xs">
                        {item.reports.map((rep, idx) => (
                          <div
                            key={`${item._id}-urep-${idx}`}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-slate-700 dark:text-gray-200"
                          >
                            <span className="inline-flex items-start gap-1.5 min-w-0">
                              <Flag className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                              <span className="break-words">
                                <span className="font-semibold">
                                  @{rep.reporter?.username || 'cuber'}
                                </span>{' '}
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-mono text-[10px] uppercase font-bold mx-0.5">
                                  {rep.category}
                                </span>
                                {rep.reason ? ` — "${rep.reason}"` : ''}
                              </span>
                            </span>
                            <span className="text-[10px] font-mono text-slate-500 dark:text-gray-400 shrink-0 pl-5 sm:pl-0">
                              {formatDateTime(rep.createdAt)}
                            </span>
                          </div>
                        ))}
                        {item.moderationNote && (
                          <div className={clsx('text-xs text-slate-700 dark:text-gray-200', item.reports.length > 0 && 'pt-2 border-t border-amber-500/20')}>
                            <span className="font-semibold uppercase tracking-wider text-[10px] text-emerald-700 dark:text-emerald-300 mr-1.5">
                              Admin Note:
                            </span>
                            {item.moderationNote}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Action Footer */}
                    <div className="pt-4 border-t border-slate-200/70 dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0 text-[11px] font-mono text-slate-500 dark:text-gray-400">
                        <button
                          type="button"
                          onClick={() => copyId(item._id)}
                          className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                          title="Copy ID"
                        >
                          <span className="break-all">{item._id}</span>
                          {copiedId === item._id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 shrink-0" />
                          )}
                        </button>
                        {item.reviewedAt && (
                          <span className="truncate">
                            • Reviewed{item.reviewedBy?.username ? ` by @${item.reviewedBy.username}` : ''} •{' '}
                            {formatDateTime(item.reviewedAt)}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                        {!(item.moderationStatus === 'clean' && item.reportStatus === 'resolved') && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => onModerateCommunity(item, 'approve')}
                            className="!w-auto h-9 px-3.5 text-xs font-semibold rounded-xl bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 gap-1.5"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Approve &amp; Publish</span>
                          </Button>
                        )}
                        {item.reportStatus !== 'dismissed' && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => onModerateCommunity(item, 'dismiss')}
                            className="!w-auto h-9 px-3.5 text-xs font-semibold rounded-xl gap-1.5"
                          >
                            <XCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>Dismiss</span>
                          </Button>
                        )}
                        {item.moderationStatus !== 'removed' && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => onModerateCommunity(item, 'remove')}
                            className="!w-auto h-9 px-3.5 text-xs font-semibold rounded-xl bg-rose-500/12 border-rose-500/30 text-rose-600 dark:text-rose-300 hover:bg-rose-500/20 gap-1.5"
                          >
                            <EyeOff className="w-3.5 h-3.5 shrink-0" />
                            <span>Remove</span>
                          </Button>
                        )}
                        {item.author && !item.author.isAdmin && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={isBusy}
                            onClick={() =>
                              onToggleSuspend(
                                item.author!._id,
                                item.author!.username || item.author!.name,
                                !item.author!.suspended
                              )
                            }
                            className={clsx(
                              '!w-auto h-9 px-3.5 text-xs font-semibold rounded-xl gap-1.5',
                              item.author.suspended
                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20'
                                : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-300 hover:bg-rose-500/20'
                            )}
                          >
                            {item.author.suspended ? (
                              <>
                                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                                <span>Restore Author</span>
                              </>
                            ) : (
                              <>
                                <Ban className="w-3.5 h-3.5 shrink-0" />
                                <span>Suspend Author</span>
                              </>
                            )}
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )
      ) : isPending ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-primary mb-2" />
          <span className="text-xs font-medium">Loading moderation queue...</span>
        </div>
      ) : reports.length === 0 ? (
        <Card className={clsx('p-10 text-center hover:translate-y-0 transition-opacity duration-200', (isFetching || isPlaceholderData) && 'opacity-75')}>
          <div className="flex flex-col items-center gap-2">
            <ShieldCheck className="w-9 h-9 text-emerald-500 opacity-80" />
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
              {statusFilter === 'open' ? 'Open queue is clear' : 'No matching reports'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-gray-400">
              {statusFilter === 'open'
                ? 'All reported and auto-flagged matches have been reviewed.'
                : 'Try changing the status filter or search query.'}
            </p>
          </div>
        </Card>
      ) : (
        <div className={clsx('flex flex-col gap-5 sm:gap-6 transition-opacity duration-200', ((isFetching && !isPending) || isPlaceholderData) && 'opacity-75')}>
          {reports.map((match) => {
            const isBusy = busyId === match._id;
            const isOpen = match.reportStatus === 'open';
            const isResolved = match.reportStatus === 'resolved';
            const isExpanded = Boolean(expandedRounds[match._id]);
            const playerNameByKey = new Map(
              match.players.map((p) => [p.playerKey || p.userId || '', p.username])
            );

            return (
              <Card
                key={match._id}
                className="p-4 sm:p-6 hover:translate-y-0 min-w-0"
              >
                {/* Explicit inner flex-col gap because Card.tsx wraps children inside its own flex-col */}
                <div className="flex flex-col gap-4 sm:gap-5 min-w-0">
                  {/* 1. Header Bar */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3.5 border-b border-slate-200/70 dark:border-white/[0.06]">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="font-mono font-bold text-base text-slate-900 dark:text-white">
                        Room {match.roomCode}
                      </span>
                      <Badge
                        variant="outline"
                        className="text-[10px] font-mono uppercase text-slate-600 dark:text-gray-300 border-slate-300/60 dark:border-white/15 px-2.5 py-0.5"
                      >
                        {match.mode} • {match.format.toUpperCase()}
                      </Badge>
                      {match.mode === 'ranked' && (
                        <span
                          className={clsx(
                            'px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider border whitespace-nowrap',
                            match.eloVoided
                              ? 'bg-rose-500/12 border-rose-500/30 text-rose-600 dark:text-rose-300'
                              : 'bg-slate-400/12 border-slate-400/25 text-slate-600 dark:text-gray-300'
                          )}
                        >
                          {match.eloVoided ? 'Elo Voided' : 'Elo Applied'}
                        </span>
                      )}
                      <span
                        className={clsx(
                          'px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider border whitespace-nowrap',
                          isOpen
                            ? 'bg-amber-500/12 border-amber-500/30 text-amber-600 dark:text-amber-300'
                            : isResolved
                              ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-600 dark:text-emerald-300'
                              : 'bg-slate-400/15 border-slate-400/30 text-slate-600 dark:text-gray-300'
                        )}
                      >
                        {match.reportStatus}
                      </span>
                    </div>

                    <span className="text-[11px] font-mono text-slate-500 dark:text-gray-400 shrink-0">
                      {formatDateTime(match.createdAt)}
                    </span>
                  </div>

                  {/* 2. Flag / User Report Banner */}
                  {(match.flagged || match.reports.length > 0 || match.moderationNote) && (
                    <div className="rounded-xl p-3.5 sm:p-4 bg-amber-500/[0.06] border border-amber-500/25 space-y-2 text-xs">
                      {match.flagged && (
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1.5 font-bold text-amber-700 dark:text-amber-300 uppercase tracking-wider text-[10px]">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                              Anti-Cheat Flag
                            </span>
                            {match.flagCodes.map((code) => (
                              <span
                                key={code}
                                className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 font-mono text-[10px] font-bold"
                              >
                                {code}
                              </span>
                            ))}
                          </div>
                          {match.flagReason && (
                            <p className="text-slate-700 dark:text-gray-200 leading-relaxed">
                              {match.flagReason}
                            </p>
                          )}
                        </div>
                      )}

                      {match.reports.map((rep, idx) => (
                        <div
                          key={`${match._id}-rep-${idx}`}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-slate-700 dark:text-gray-200"
                        >
                          <span className="inline-flex items-start gap-1.5">
                            <Flag className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                            <span>
                              <span className="font-semibold">
                                @{rep.reportedBy?.username || 'player'}
                              </span>{' '}
                              reported: &ldquo;{rep.reason}&rdquo;
                            </span>
                          </span>
                          <span className="text-[10px] font-mono text-slate-500 dark:text-gray-400 shrink-0 pl-5 sm:pl-0">
                            {formatDateTime(rep.createdAt)}
                          </span>
                        </div>
                      ))}

                      {match.moderationNote && (
                        <div className="pt-2 border-t border-amber-500/20 text-xs text-slate-700 dark:text-gray-200">
                          <span className="font-semibold uppercase tracking-wider text-[10px] text-emerald-700 dark:text-emerald-300 mr-1.5">
                            Admin Note:
                          </span>
                          {match.moderationNote}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 3. Side-by-Side Player Comparison Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 md:[&>*:last-child:nth-child(odd)]:col-span-2 gap-3.5 sm:gap-4">
                    {match.players.map((p, idx) => (
                      <div
                        key={`${match._id}-p-${idx}`}
                        className="rounded-xl p-4 bg-slate-100/70 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] space-y-3 min-w-0"
                      >
                        <div className="flex items-start justify-between gap-2 min-w-0">
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                                {p.username}
                              </span>
                              <WcaVerifiedBadge
                                wcaId={p.wcaId}
                                wcaVerified={p.wcaVerified}
                                wcaStats={p.wcaStats}
                                compact
                              />
                              {p.suspended && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/25">
                                  Suspended
                                </span>
                              )}
                            </div>
                            {p.email && (
                              <p className="text-[11px] font-mono text-slate-500 dark:text-gray-400 truncate">
                                {p.email}
                              </p>
                            )}
                          </div>

                          <div className="text-right shrink-0 font-mono tabular-nums space-y-0.5">
                            <div className="text-xs font-bold text-slate-900 dark:text-white">
                              {p.currentElo} Elo
                            </div>
                            <div
                              className={clsx(
                                'text-[10.5px] font-semibold',
                                p.eloWithheld || match.eloVoided
                                  ? 'text-rose-500'
                                  : p.eloDelta >= 0
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-rose-500'
                              )}
                            >
                              {p.eloWithheld || match.eloVoided
                                ? 'Voided'
                                : `${p.eloDelta >= 0 ? '+' : ''}${p.eloDelta}`}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-slate-600 dark:text-gray-300">
                          <span>Rounds: {p.roundsWon}</span>
                          <span>Best: {formatSolveTimeMs(p.bestTimeMs)}</span>
                          <span>Avg: {formatSolveTimeMs(p.avgTimeMs)}</span>
                        </div>

                        {p.cheatFlags.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {p.cheatFlags.map((flag) => (
                              <span
                                key={flag}
                                className="px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-300 border border-rose-500/20 font-mono text-[10px] font-bold"
                              >
                                {flag}
                              </span>
                            ))}
                          </div>
                        )}

                        {!p.isBot && p.userId && (
                          <div className="pt-0.5">
                            <button
                              type="button"
                              onClick={() => onToggleSuspend(p.userId!, p.username, !p.suspended)}
                              className={clsx(
                                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer',
                                p.suspended
                                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20'
                                  : 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300 hover:bg-rose-500/20'
                              )}
                            >
                              {p.suspended ? (
                                <>
                                  <RotateCcw className="w-3 h-3 shrink-0" />
                                  <span>Unsuspend</span>
                                </>
                              ) : (
                                <>
                                  <Ban className="w-3 h-3 shrink-0" />
                                  <span>Suspend</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* 4. Collapsible Inspect Rounds Accordion */}
                  {match.rounds.length > 0 && (
                    <div className="rounded-xl border border-slate-200/70 dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.015] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleRounds(match._id)}
                        className="w-full px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-slate-700 dark:text-gray-200 hover:bg-slate-100/70 dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
                      >
                        <span>Inspect Rounds ({match.rounds.length})</span>
                        <ChevronDown
                          className={clsx(
                            'w-4 h-4 text-slate-400 transition-transform duration-200 shrink-0',
                            isExpanded && 'rotate-180'
                          )}
                        />
                      </button>

                      {isExpanded && (
                        <div className="p-3.5 pt-2 space-y-3 border-t border-slate-200/60 dark:border-white/[0.06]">
                          {match.rounds.map((r) => (
                            <div
                              key={`${match._id}-r-${r.roundNumber}`}
                              className="rounded-xl p-3.5 bg-white/70 dark:bg-black/20 border border-slate-200/70 dark:border-white/[0.06] space-y-2.5"
                            >
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                                <span className="font-mono font-bold text-xs text-slate-900 dark:text-white shrink-0">
                                  Round {r.roundNumber}
                                </span>
                                <span className="text-[11px] font-mono text-slate-500 dark:text-gray-400 break-all sm:break-normal sm:text-right leading-relaxed">
                                  {r.scramble}
                                </span>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 sm:[&>*:last-child:nth-child(odd)]:col-span-2 gap-2.5">
                                {r.results.map((res, ri) => (
                                  <div
                                    key={`${match._id}-r-${r.roundNumber}-res-${ri}`}
                                    className="px-3 py-2 rounded-lg border border-slate-200/70 dark:border-white/[0.06] bg-slate-100/60 dark:bg-white/[0.03] flex items-center justify-between gap-2 text-[11px] font-mono min-w-0"
                                  >
                                    <span className="text-slate-700 dark:text-gray-200 truncate">
                                      {playerNameByKey.get(res.playerId) || 'Player'}
                                    </span>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <span
                                        className={clsx(
                                          'font-bold tabular-nums',
                                          res.penalty === 'DNF'
                                            ? 'text-rose-500'
                                            : 'text-slate-900 dark:text-white'
                                        )}
                                      >
                                        {formatSolveTimeMs(
                                          res.effectiveTimeMs ?? res.timeMs,
                                          res.penalty
                                        )}
                                      </span>
                                      {res.cheatFlags.length > 0 && (
                                        <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-500 text-[9px] font-bold">
                                          FLAG
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 5. Moderation Action Footer */}
                  <div className="pt-4 border-t border-slate-200/70 dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0 text-[11px] font-mono text-slate-500 dark:text-gray-400">
                      <button
                        type="button"
                        onClick={() => copyId(match._id)}
                        className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                        title="Copy match ID"
                      >
                        <span className="break-all">{match._id}</span>
                        {copiedId === match._id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 shrink-0" />
                        )}
                      </button>
                      {!isOpen && match.reviewedAt && (
                        <span className="truncate">
                          • {match.reportStatus === 'resolved' ? 'Resolved' : 'Dismissed'}
                          {match.reviewedBy?.email ? ` by ${match.reviewedBy.email}` : ''} •{' '}
                          {formatDateTime(match.reviewedAt)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
                      {isOpen ? (
                        <>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => onChangeMatchStatus(match, 'resolved')}
                            className="!w-auto h-9 px-3.5 text-xs font-semibold rounded-xl bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 gap-1.5"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Mark Resolved</span>
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => onChangeMatchStatus(match, 'dismissed')}
                            className="!w-auto h-9 px-3.5 text-xs font-semibold rounded-xl gap-1.5"
                          >
                            <XCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>Dismiss</span>
                          </Button>
                          {match.mode === 'ranked' && !match.eloVoided && (
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => onVoidElo(match)}
                              className="!w-auto h-9 px-3.5 text-xs font-semibold rounded-xl bg-rose-500/12 border-rose-500/30 text-rose-600 dark:text-rose-300 hover:bg-rose-500/20"
                            >
                              Void Match Elo
                            </Button>
                          )}
                        </>
                      ) : (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => onChangeMatchStatus(match, 'open')}
                          className="!w-auto h-9 px-3.5 text-xs font-semibold rounded-xl gap-1.5"
                        >
                          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                          <span>Reopen Report</span>
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
