import {
  Users, ShieldCheck, ShieldAlert, Swords, Database,
  Timer, MessageSquare, Ban, Clock, Loader2, Activity,
  CheckCircle2, RotateCcw, Trash2, MailCheck, AlertTriangle
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { clsx } from 'clsx';
import {
  type PulseData,
  type AdminLogEntry,
  ACTION_LABELS,
  formatUptime,
  formatRelativeTime
} from './adminTypes';

interface AdminOverviewTabProps {
  pulse: PulseData | null;
  logs: AdminLogEntry[];
  isPendingPulse: boolean;
  isPulseError: boolean;
  isPendingLogs: boolean;
  isFetchingLogs: boolean;
  isFetchingPulse: boolean;
  onJumpToReports: () => void;
}

function getLogIcon(action: string) {
  switch (action) {
    case 'report_resolved':
      return { Icon: CheckCircle2, cls: 'text-emerald-500 bg-emerald-500/12 border-emerald-500/25' };
    case 'report_reopened':
      return { Icon: RotateCcw, cls: 'text-amber-500 bg-amber-500/12 border-amber-500/25' };
    case 'report_dismissed':
      return { Icon: ShieldCheck, cls: 'text-slate-500 dark:text-gray-300 bg-slate-400/15 border-slate-400/25' };
    case 'elo_voided':
      return { Icon: AlertTriangle, cls: 'text-rose-500 bg-rose-500/12 border-rose-500/25' };
    case 'user_suspended':
      return { Icon: Ban, cls: 'text-rose-500 bg-rose-500/12 border-rose-500/25' };
    case 'user_unsuspended':
      return { Icon: RotateCcw, cls: 'text-emerald-500 bg-emerald-500/12 border-emerald-500/25' };
    case 'user_email_verified':
      return { Icon: MailCheck, cls: 'text-primary bg-primary/12 border-primary/25' };
    case 'user_deleted':
    case 'post_deleted':
    case 'comment_deleted':
      return { Icon: Trash2, cls: 'text-rose-500 bg-rose-500/12 border-rose-500/25' };
    default:
      return { Icon: Activity, cls: 'text-primary bg-primary/12 border-primary/25' };
  }
}

export function AdminOverviewTab({
  pulse,
  logs,
  isPendingPulse,
  isPulseError,
  isPendingLogs,
  isFetchingLogs,
  isFetchingPulse,
  onJumpToReports
}: AdminOverviewTabProps) {
  if (isPendingPulse && !pulse && !isPulseError) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin text-primary mb-2" />
        <span className="text-xs font-medium">Loading platform pulse...</span>
      </div>
    );
  }

  const wcaPct =
    pulse && pulse.totalUsers > 0
      ? Math.round((pulse.wcaVerifiedUsers / pulse.totalUsers) * 100)
      : 0;
  const isPulseUnavailable = !pulse && isPulseError;
  const isDbConnected = pulse?.db === 'connected';
  const isDbDisconnected = pulse?.db === 'disconnected';
  const kpiSubFallback = isPulseUnavailable ? 'Unavailable' : 'Loading...';

  return (
    <div className={clsx('space-y-4 transition-opacity duration-200', isFetchingPulse && pulse && 'opacity-80')}>
      {/* 4-Column Compact KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card className="p-4 hover:translate-y-0 min-w-0">
          <div className="flex flex-col gap-2 min-w-0">
            <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-gray-400">
              <span className="text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap">
                Users
              </span>
              <Users className="w-4 h-4 text-primary shrink-0" />
            </div>
            <div className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white tabular-nums leading-none">
              {pulse ? pulse.totalUsers.toLocaleString() : '—'}
            </div>
            <span className="text-[11px] font-mono text-slate-500 dark:text-gray-400 truncate">
              {pulse ? `+${pulse.newUsersLast7d} this week` : kpiSubFallback}
            </span>
          </div>
        </Card>

        <Card className="p-4 hover:translate-y-0 min-w-0">
          <div className="flex flex-col gap-2 min-w-0">
            <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-gray-400">
              <span className="text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap">
                WCA Verified
              </span>
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
            </div>
            <div className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white tabular-nums leading-none">
              {pulse ? pulse.wcaVerifiedUsers.toLocaleString() : '—'}
            </div>
            <span className="text-[11px] font-mono text-slate-500 dark:text-gray-400 truncate">
              {pulse ? `${wcaPct}% of users` : kpiSubFallback}
            </span>
          </div>
        </Card>

        <button
          type="button"
          onClick={onJumpToReports}
          className="text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded-2xl cursor-pointer group"
        >
          <Card
            className={clsx(
              'p-4 hover:translate-y-0 min-w-0 h-full transition-colors',
              pulse && pulse.openReports > 0
                ? 'border-amber-500/40 bg-amber-500/[0.05] group-hover:border-amber-500/60'
                : 'group-hover:border-slate-300 dark:group-hover:border-white/20'
            )}
          >
            <div className="flex flex-col gap-2 min-w-0">
              <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-gray-400">
                <span className="text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap">
                  Open Reports
                </span>
                <ShieldAlert
                  className={clsx(
                    'w-4 h-4 shrink-0',
                    pulse && pulse.openReports > 0 ? 'text-amber-500' : 'text-slate-400'
                  )}
                />
              </div>
              <div
                className={clsx(
                  'font-display font-bold text-2xl sm:text-3xl tabular-nums leading-none',
                  pulse && pulse.openReports > 0
                    ? 'text-amber-600 dark:text-amber-300'
                    : 'text-slate-900 dark:text-white'
                )}
              >
                {pulse ? pulse.openReports.toLocaleString() : '—'}
              </div>
              <span className="text-[11px] font-mono text-slate-500 dark:text-gray-400 truncate">
                {pulse ? (pulse.openReports > 0 ? 'Click to review queue' : 'Queue is clear') : kpiSubFallback}
              </span>
            </div>
          </Card>
        </button>

        <Card className="p-4 hover:translate-y-0 min-w-0">
          <div className="flex flex-col gap-2 min-w-0">
            <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-gray-400">
              <span className="text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap">
                Matches Logged
              </span>
              <Swords className="w-4 h-4 text-cyan-500 shrink-0" />
            </div>
            <div className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white tabular-nums leading-none">
              {pulse ? pulse.totalMatches.toLocaleString() : '—'}
            </div>
            <span className="text-[11px] font-mono text-slate-500 dark:text-gray-400 truncate">
              {pulse ? `${pulse.matchesToday} today` : kpiSubFallback}
            </span>
          </div>
        </Card>
      </div>

      {/* 2-Column Lower Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        {/* Left (1 col): System Health */}
        <Card className="p-4 sm:p-5 hover:translate-y-0">
          <div className="flex flex-col gap-3.5">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200/70 dark:border-white/[0.06]">
              <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                System Health
              </h3>
              <span
                className={clsx(
                  'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider border whitespace-nowrap',
                  isDbConnected
                    ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-600 dark:text-emerald-300'
                    : isDbDisconnected
                      ? 'bg-rose-500/12 border-rose-500/30 text-rose-600 dark:text-rose-300'
                      : 'bg-amber-500/12 border-amber-500/30 text-amber-700 dark:text-amber-300'
                )}
              >
                <span
                  className={clsx(
                    'w-1.5 h-1.5 rounded-full',
                    isDbConnected
                      ? 'bg-emerald-500'
                      : isDbDisconnected
                        ? 'bg-rose-500'
                        : 'bg-amber-500'
                  )}
                />
                {isDbConnected
                  ? 'Connected'
                  : isDbDisconnected
                    ? 'Disconnected'
                    : 'Status Unavailable'}
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-slate-500 dark:text-gray-400">
                <Database className="w-3.5 h-3.5 shrink-0" />
                Database
              </span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white capitalize">
                {pulse?.db || (isPulseUnavailable ? 'Unavailable' : '—')}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-slate-500 dark:text-gray-400">
                <Timer className="w-3.5 h-3.5 shrink-0" />
                Total Solves
              </span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                {pulse ? pulse.totalSolves.toLocaleString() : '—'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-slate-500 dark:text-gray-400">
                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                Community Posts
              </span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                {pulse ? pulse.communityPostsCount.toLocaleString() : '—'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-slate-500 dark:text-gray-400">
                <Ban className="w-3.5 h-3.5 shrink-0" />
                Suspended Users
              </span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                {pulse ? pulse.suspendedUsers.toLocaleString() : '—'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-slate-500 dark:text-gray-400">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                API Uptime
              </span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                {pulse ? formatUptime(pulse.uptimeSec) : '—'}
              </span>
            </div>
            </div>
          </div>
        </Card>

        {/* Right (2 cols): Recent Moderation Activity */}
        <Card className="p-4 sm:p-5 hover:translate-y-0 lg:col-span-2 min-w-0">
          <div className="flex flex-col gap-3.5 min-w-0">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200/70 dark:border-white/[0.06]">
            <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
              Recent Moderation Activity
            </h3>
            <span className="text-[11px] font-mono text-slate-500 dark:text-gray-400">
              {logs.length} {logs.length === 1 ? 'entry' : 'entries'}
            </span>
          </div>

          {isPendingLogs && logs.length === 0 ? (
            <div className="flex items-center justify-center py-10 text-slate-500 gap-2 text-xs">
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
              <span>Loading audit log...</span>
            </div>
          ) : logs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center text-slate-500 dark:text-gray-400">
              <Activity className="w-7 h-7 mb-2 opacity-40" />
              <p className="text-xs font-medium">No moderation actions recorded yet</p>
            </div>
          ) : (
            <div
              className={clsx(
                'divide-y divide-slate-200/60 dark:divide-white/[0.05] max-h-[168px] overflow-y-auto pr-2 transition-opacity duration-200',
                isFetchingLogs && 'opacity-75'
              )}
            >
              {logs.map((log) => {
                const { Icon, cls } = getLogIcon(log.action);
                return (
                  <div
                    key={log._id}
                    className="py-2.5 min-h-[52px] flex items-start justify-between gap-3 min-w-0"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={clsx(
                          'w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 mt-0.5',
                          cls
                        )}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {ACTION_LABELS[log.action] || log.action}
                          </span>
                          {log.targetLabel && (
                            <span className="font-mono text-[11px] text-slate-500 dark:text-gray-400 truncate">
                              • {log.targetLabel}
                            </span>
                          )}
                        </div>
                        {log.note && (
                          <p className="text-[11px] text-slate-500 dark:text-gray-400 truncate max-w-[460px]">
                            {log.note}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="text-[10.5px] font-mono text-slate-400 dark:text-gray-500 shrink-0 whitespace-nowrap pt-0.5">
                      {formatRelativeTime(log.createdAt)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
          </div>
        </Card>
      </div>
    </div>
  );
}
