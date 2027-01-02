import {
  Search, Loader2, Ban, RotateCcw, MailCheck, Trash2,
  ChevronLeft, ChevronRight, Users, Mail
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { WcaVerifiedBadge } from '@/components/ui/WcaVerifiedBadge';
import { clsx } from 'clsx';
import { formatDateTime, formatRelativeTime, formatShortDate, type AdminUserRow } from './adminTypes';

export type AdminUserFilter = 'all' | 'wca' | 'no_wca' | 'email_pending' | 'suspended' | 'deleted';

const GoogleMiniMark = () => (
  <svg className="w-2.5 h-2.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
  </svg>
);

function AuthProviderBadge({ googleLinked, hasPassword, wcaVerified }: { googleLinked?: boolean; hasPassword?: boolean; wcaVerified?: boolean }) {
  if (googleLinked) {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9.5px] font-mono font-bold uppercase tracking-wider w-fit border leading-none bg-sky-500/10 border-sky-500/25 text-sky-700 dark:text-sky-300">
        <GoogleMiniMark />
        <span>Google</span>
      </span>
    );
  }
  if (hasPassword === false && wcaVerified) {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9.5px] font-mono font-bold uppercase tracking-wider w-fit border leading-none bg-slate-200/70 dark:bg-white/[0.06] border-slate-300/60 dark:border-white/[0.12] text-slate-600 dark:text-gray-300">
        <span>WCA Only</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9.5px] font-mono font-bold uppercase tracking-wider w-fit border leading-none bg-slate-200/70 dark:bg-white/[0.06] border-slate-300/60 dark:border-white/[0.12] text-slate-600 dark:text-gray-300">
      <Mail className="w-2.5 h-2.5 shrink-0" />
      <span>Email</span>
    </span>
  );
}

interface AdminUsersTabProps {
  users: AdminUserRow[];
  total: number;
  page: number;
  totalPages: number;
  filter: AdminUserFilter;
  searchQuery: string;
  isPending: boolean;
  isFetching: boolean;
  isPlaceholderData: boolean;
  busyId: string | null;
  onFilterChange: (next: AdminUserFilter) => void;
  onSearchChange: (next: string) => void;
  onPageChange: (nextPage: number) => void;
  onSuspend: (user: AdminUserRow) => void;
  onVerifyEmail: (user: AdminUserRow) => void;
  onResetElo: (user: AdminUserRow) => void;
  onDeleteUser: (user: AdminUserRow) => void;
}

const FILTERS: { key: AdminUserFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'wca', label: 'WCA Verified' },
  { key: 'no_wca', label: 'No WCA' },
  { key: 'email_pending', label: 'Email Pending' },
  { key: 'suspended', label: 'Suspended' },
  { key: 'deleted', label: 'Deleted' }
];

export function AdminUsersTab({
  users,
  total,
  page,
  totalPages,
  filter,
  searchQuery,
  isPending,
  isFetching,
  isPlaceholderData,
  busyId,
  onFilterChange,
  onSearchChange,
  onPageChange,
  onSuspend,
  onVerifyEmail,
  onResetElo,
  onDeleteUser
}: AdminUsersTabProps) {
  const isDeletedView = filter === 'deleted';

  return (
    <div className="flex flex-col gap-5">
      {/* Wrapping Filter Chips + Search — Zero Horizontal Scroll */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="grid grid-cols-3 gap-2 w-full sm:flex sm:flex-wrap sm:w-auto">
          {FILTERS.map((f) => {
            const active = filter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => onFilterChange(f.key)}
                className={clsx(
                  'px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap text-center flex items-center justify-center',
                  active
                    ? f.key === 'deleted'
                      ? 'bg-rose-600 text-white border-rose-600 font-semibold'
                      : 'bg-primary text-white border-primary font-semibold'
                    : 'bg-slate-100/80 dark:bg-white/[0.04] border-slate-200/70 dark:border-white/[0.08] text-slate-600 dark:text-gray-300 hover:text-slate-900 dark:hover:text-white'
                )}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72 shrink-0">
          {isFetching && !isPending ? (
            <Loader2 className="w-3.5 h-3.5 text-primary animate-spin absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          ) : (
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          )}
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search username, email, or WCA ID..."
            className="w-full h-9 pl-8 pr-3 rounded-xl text-base sm:text-xs bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] text-slate-900 dark:text-white outline-none focus:border-primary"
          />
        </div>
      </div>

      {isPending ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-primary mb-2" />
          <span className="text-xs font-medium">Loading users...</span>
        </div>
      ) : users.length === 0 ? (
        <Card className={clsx('p-10 text-center hover:translate-y-0 transition-opacity duration-200', (isFetching || isPlaceholderData) && 'opacity-75')}>
          <div className="flex flex-col items-center gap-2">
            <Users className="w-8 h-8 text-slate-400 opacity-60" />
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
              {isDeletedView ? 'No deleted accounts yet' : 'No users found'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-gray-400">
              {isDeletedView
                ? 'Accounts deleted from Settings or the Admin Console will appear here.'
                : 'Try adjusting your filter or search terms.'}
            </p>
          </div>
        </Card>
      ) : (
        <div className={clsx('space-y-4 transition-opacity duration-200', ((isFetching && !isPending) || isPlaceholderData) && 'opacity-75')}>
          {/* Desktop Table (lg+) */}
          <Card className="hidden lg:block p-0 overflow-hidden hover:translate-y-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/70 dark:border-white/[0.07] bg-slate-100/60 dark:bg-white/[0.02] text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400">
                    <th className="py-3.5 px-4">User</th>
                    <th className="py-3.5 px-4">Email</th>
                    <th className="py-3.5 px-4">WCA</th>
                    <th className="py-3.5 px-4">Joined</th>
                    <th className="py-3.5 px-4">Last Login</th>
                    {isDeletedView && <th className="py-3.5 px-4">Deleted</th>}
                    <th className="py-3.5 px-4">Elo (W-L)</th>
                    <th className="py-3.5 px-4">Solves</th>
                    <th className="py-3.5 px-4">Status</th>
                    {!isDeletedView && <th className="py-3.5 px-4 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-white/[0.05]">
                  {users.map((u) => {
                    const isBusy = busyId === u._id;
                    return (
                      <tr
                        key={u._id}
                        className="hover:bg-slate-100/40 dark:hover:bg-white/[0.015] transition-colors"
                      >
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <UserAvatar
                              src={u.avatar}
                              name={u.name}
                              alt={u.name}
                              className="w-8 h-8 rounded-full border border-slate-200 dark:border-white/10 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 dark:text-white truncate max-w-[180px]">
                                {u.name}
                              </div>
                              <div className="text-[11px] font-mono text-slate-500 dark:text-gray-400 truncate max-w-[180px]">
                                @{u.username || 'user'}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex flex-col gap-1 min-w-0">
                            <span className="font-mono text-[11px] text-slate-700 dark:text-gray-200 truncate max-w-[220px]">
                              {u.email}
                            </span>
                            <div className="flex flex-wrap items-center gap-1">
                              {!isDeletedView && (
                                <span
                                  className={clsx(
                                    'px-1.5 py-0.5 rounded-md text-[9.5px] font-mono font-bold uppercase tracking-wider w-fit border leading-none',
                                    u.emailVerified
                                      ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400'
                                      : 'bg-amber-500/10 border-amber-500/25 text-amber-600 dark:text-amber-300'
                                  )}
                                >
                                  {u.emailVerified ? 'Email Verified' : 'Email Pending'}
                                </span>
                              )}
                              <AuthProviderBadge
                                googleLinked={u.googleLinked}
                                hasPassword={u.hasPassword}
                                wcaVerified={u.wcaVerified}
                              />
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          {u.wcaVerified ? (
                            <WcaVerifiedBadge
                              wcaId={u.wcaId}
                              wcaVerified={u.wcaVerified}
                              wcaStats={u.wcaStats}
                              showId
                              compact
                            />
                          ) : (
                            <span className="text-[11px] font-mono text-slate-400 dark:text-gray-500">
                              No WCA
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 font-mono text-[11px] text-slate-600 dark:text-gray-300 whitespace-nowrap">
                          {formatShortDate(u.createdAt)}
                        </td>

                        <td
                          className="py-3.5 px-4 font-mono text-[11px] text-slate-600 dark:text-gray-300 whitespace-nowrap"
                          title={u.lastLoginAt ? formatDateTime(u.lastLoginAt) : undefined}
                        >
                          {u.lastLoginAt ? (
                            formatRelativeTime(u.lastLoginAt)
                          ) : (
                            <span className="text-slate-400 dark:text-gray-500">
                              {isDeletedView ? '—' : 'Never'}
                            </span>
                          )}
                        </td>

                        {isDeletedView && (
                          <td className="py-3.5 px-4 font-mono text-[11px] text-slate-600 dark:text-gray-300 whitespace-nowrap">
                            <div>{formatDateTime(u.deletedAt)}</div>
                            <div className="text-[10px] text-slate-400 dark:text-gray-500 uppercase">
                              By {u.deletedBy === 'admin' ? 'Admin' : 'Self'}
                            </div>
                          </td>
                        )}

                        <td className="py-3.5 px-4 font-mono tabular-nums whitespace-nowrap">
                          <span className="font-bold text-slate-900 dark:text-white">{u.elo}</span>
                          <span className="text-slate-500 dark:text-gray-400 ml-1.5 text-[11px]">
                            ({u.wins}W-{u.losses}L)
                          </span>
                        </td>

                        <td className="py-3.5 px-4 font-mono tabular-nums text-slate-700 dark:text-gray-200">
                          {u.solvesCount.toLocaleString()}
                        </td>

                        <td className="py-3.5 px-4">
                          <span
                            className={clsx(
                              'px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider border whitespace-nowrap',
                              isDeletedView
                                ? 'bg-rose-500/12 border-rose-500/30 text-rose-600 dark:text-rose-300'
                                : u.suspended
                                  ? 'bg-rose-500/12 border-rose-500/30 text-rose-600 dark:text-rose-300'
                                  : 'bg-emerald-500/12 border-emerald-500/30 text-emerald-600 dark:text-emerald-300'
                            )}
                          >
                            {isDeletedView ? 'Deleted' : u.suspended ? 'Suspended' : 'Active'}
                          </span>
                        </td>

                        {!isDeletedView && (
                          <td className="py-3.5 px-4">
                            <div className="flex items-center justify-end gap-1.5">
                              {!u.emailVerified && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => onVerifyEmail(u)}
                                  title="Verify Email"
                                  className="p-1.5 rounded-lg border border-primary/25 bg-primary/10 text-primary hover:bg-primary/20 transition-colors cursor-pointer disabled:opacity-40"
                                >
                                  <MailCheck className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => onResetElo(u)}
                                title="Reset Elo to 1200"
                                className="p-1.5 rounded-lg border border-slate-300/60 dark:border-white/10 bg-slate-100/70 dark:bg-white/[0.04] text-slate-600 dark:text-gray-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer disabled:opacity-40"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => onSuspend(u)}
                                title={u.suspended ? 'Unsuspend Account' : 'Suspend Account'}
                                className={clsx(
                                  'p-1.5 rounded-lg border transition-colors cursor-pointer disabled:opacity-40',
                                  u.suspended
                                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/20'
                                    : 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300 hover:bg-amber-500/20'
                                )}
                              >
                                <Ban className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => onDeleteUser(u)}
                                title="Delete User Permanently"
                                className="p-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300 hover:bg-rose-500/20 transition-colors cursor-pointer disabled:opacity-40"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile / Tablet Stacked Cards (< lg) */}
          <div className="lg:hidden flex flex-col gap-4">
            {users.map((u) => {
              const isBusy = busyId === u._id;
              return (
                <Card key={u._id} className="p-4 rounded-2xl hover:translate-y-0 min-w-0">
                  <div className="flex flex-col gap-3.5 min-w-0">
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <UserAvatar
                          src={u.avatar}
                          name={u.name}
                          alt={u.name}
                          className="w-9 h-9 rounded-full border border-slate-200 dark:border-white/10 shrink-0"
                        />
                        <div className="min-w-0 space-y-0.5">
                          <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                            {u.name}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 dark:text-gray-400 truncate">
                            @{u.username || 'user'} • {u.email}
                          </div>
                        </div>
                      </div>
                      <span
                        className={clsx(
                          'px-2 py-0.5 rounded-full text-[9.5px] font-mono font-bold uppercase tracking-wider border shrink-0',
                          isDeletedView
                            ? 'bg-rose-500/12 border-rose-500/30 text-rose-600 dark:text-rose-300'
                            : u.suspended
                              ? 'bg-rose-500/12 border-rose-500/30 text-rose-600 dark:text-rose-300'
                              : 'bg-emerald-500/12 border-emerald-500/30 text-emerald-600 dark:text-emerald-300'
                        )}
                      >
                        {isDeletedView ? 'Deleted' : u.suspended ? 'Suspended' : 'Active'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!isDeletedView && (
                        <span
                          className={clsx(
                            'px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider border leading-none',
                            u.emailVerified
                              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400'
                              : 'bg-amber-500/10 border-amber-500/25 text-amber-600 dark:text-amber-300'
                          )}
                        >
                          {u.emailVerified ? 'Email Verified' : 'Email Pending'}
                        </span>
                      )}

                      <AuthProviderBadge
                        googleLinked={u.googleLinked}
                        hasPassword={u.hasPassword}
                        wcaVerified={u.wcaVerified}
                      />

                      {u.wcaVerified ? (
                        <WcaVerifiedBadge wcaId={u.wcaId} wcaVerified showId compact />
                      ) : (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold uppercase tracking-wider bg-slate-200/60 dark:bg-white/[0.05] text-slate-500 dark:text-gray-400 border border-slate-300/50 dark:border-white/[0.08] leading-none">
                          No WCA
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-slate-600 dark:text-gray-300">
                      <span>
                        Joined: <strong className="text-slate-900 dark:text-white">{formatShortDate(u.createdAt)}</strong>
                      </span>
                      <span title={u.lastLoginAt ? formatDateTime(u.lastLoginAt) : undefined}>
                        Last login:{' '}
                        <strong className={u.lastLoginAt ? 'text-slate-900 dark:text-white' : 'text-slate-400 dark:text-gray-500'}>
                          {u.lastLoginAt ? formatRelativeTime(u.lastLoginAt) : isDeletedView ? '—' : 'Never'}
                        </strong>
                      </span>
                      {isDeletedView && (
                        <span>
                          Deleted: <strong className="text-rose-600 dark:text-rose-300">{formatDateTime(u.deletedAt)}</strong> ({u.deletedBy === 'admin' ? 'Admin' : 'Self'})
                        </span>
                      )}
                      <span>
                        Elo: <strong className="text-slate-900 dark:text-white">{u.elo}</strong> ({u.wins}W-{u.losses}L)
                      </span>
                      <span>Solves: {u.solvesCount}</span>
                    </div>

                    {!isDeletedView && (
                      <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-200/60 dark:border-white/[0.06]">
                        {!u.emailVerified && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onVerifyEmail(u)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-primary/25 bg-primary/10 text-primary cursor-pointer"
                          >
                            <MailCheck className="w-3 h-3" />
                            Verify
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onResetElo(u)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-slate-300/60 dark:border-white/10 bg-slate-100/70 dark:bg-white/[0.04] text-slate-700 dark:text-gray-200 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Reset Elo
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onSuspend(u)}
                          className={clsx(
                            'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer',
                            u.suspended
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                              : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                          )}
                        >
                          <Ban className="w-3 h-3" />
                          {u.suspended ? 'Restore' : 'Suspend'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onDeleteUser(u)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300 ml-auto cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between gap-3 pt-1 text-xs font-mono text-slate-500 dark:text-gray-400">
              <span>
                Page {page} of {totalPages} • {total} users
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => onPageChange(page - 1)}
                  className="w-8 h-8 rounded-lg border border-slate-200 dark:border-white/10 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-white/[0.06] disabled:opacity-30 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => onPageChange(page + 1)}
                  className="w-8 h-8 rounded-lg border border-slate-200 dark:border-white/10 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-white/[0.06] disabled:opacity-30 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
