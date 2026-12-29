import { useState } from 'react';
import {
  Search, Loader2, MessageSquare, Heart, Trash2,
  ChevronDown, Ban, RotateCcw
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { WcaVerifiedBadge } from '@/components/ui/WcaVerifiedBadge';
import { api } from '@/utils/api';
import { clsx } from 'clsx';
import {
  type AdminCommunityPost,
  type AdminCommunityComment,
  formatDateTime
} from './adminTypes';

interface AdminCommunityTabProps {
  posts: AdminCommunityPost[];
  searchQuery: string;
  isPending: boolean;
  isFetching: boolean;
  isPlaceholderData: boolean;
  busyId: string | null;
  onSearchChange: (next: string) => void;
  onDeletePost: (post: AdminCommunityPost) => void;
  onDeleteComment: (comment: AdminCommunityComment, postId: string) => void;
  onToggleSuspendAuthor: (userId: string, username: string, nextSuspended: boolean) => void;
  commentsCache: Record<string, AdminCommunityComment[]>;
  setCommentsCache: React.Dispatch<React.SetStateAction<Record<string, AdminCommunityComment[]>>>;
}

export function AdminCommunityTab({
  posts,
  searchQuery,
  isPending,
  isFetching,
  isPlaceholderData,
  busyId,
  onSearchChange,
  onDeletePost,
  onDeleteComment,
  onToggleSuspendAuthor,
  commentsCache,
  setCommentsCache
}: AdminCommunityTabProps) {
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [loadingCommentsId, setLoadingCommentsId] = useState<string | null>(null);

  const toggleComments = async (postId: string) => {
    if (expandedPostId === postId) {
      setExpandedPostId(null);
      return;
    }
    setExpandedPostId(postId);
    if (commentsCache[postId]) return;

    setLoadingCommentsId(postId);
    try {
      const res = await api.get(`/admin/community/posts/${postId}/comments`);
      if (res.data?.success && Array.isArray(res.data.data)) {
        setCommentsCache((prev) => ({ ...prev, [postId]: res.data.data }));
      }
    } finally {
      setLoadingCommentsId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-slate-500 dark:text-gray-400">
          Inspect recent posts and comments across the Cubora community feed.
        </p>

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
            placeholder="Search post text or author..."
            className="w-full h-9 pl-8 pr-3 rounded-xl text-base sm:text-xs bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] text-slate-900 dark:text-white outline-none focus:border-primary"
          />
        </div>
      </div>

      {isPending ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-primary mb-2" />
          <span className="text-xs font-medium">Loading community posts...</span>
        </div>
      ) : posts.length === 0 ? (
        <Card className={clsx('p-10 text-center hover:translate-y-0 transition-opacity duration-200', (isFetching || isPlaceholderData) && 'opacity-75')}>
          <div className="flex flex-col items-center gap-2">
            <MessageSquare className="w-8 h-8 text-slate-400 opacity-60" />
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
              No community posts found
            </h3>
            <p className="text-xs text-slate-500 dark:text-gray-400">
              New posts shared in the Community Hub will appear here for moderation.
            </p>
          </div>
        </Card>
      ) : (
        <div className={clsx('flex flex-col gap-4 sm:gap-5 transition-opacity duration-200', ((isFetching && !isPending) || isPlaceholderData) && 'opacity-75')}>
          {posts.map((post) => {
            const isExpanded = expandedPostId === post._id;
            const comments = commentsCache[post._id] || [];
            const isLoadingComments = loadingCommentsId === post._id;
            const isBusy = busyId === post._id;

            return (
              <Card key={post._id} className="p-4 sm:p-5 hover:translate-y-0 min-w-0">
                <div className="flex flex-col gap-3.5 min-w-0">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UserAvatar
                      src={post.author?.avatar}
                      name={post.author?.name || 'User'}
                      alt={post.author?.name || 'User'}
                      className="w-8 h-8 rounded-full border border-slate-200 dark:border-white/10 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                          {post.author?.name || 'Deleted User'}
                        </span>
                        {post.author?.wcaVerified && (
                          <WcaVerifiedBadge
                            wcaId={post.author.wcaId}
                            wcaVerified
                            compact
                          />
                        )}
                        <Badge
                          variant="outline"
                          className="text-[9.5px] font-mono uppercase px-2 py-0.5 border-slate-300/60 dark:border-white/15 text-slate-600 dark:text-gray-300"
                        >
                          {post.isPB ? 'PB Solve' : post.type}
                        </Badge>
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-gray-400 truncate">
                        {post.author?.username ? `@${post.author.username} • ` : ''}
                        {formatDateTime(post.createdAt)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {post.author && !post.author.isAdmin && (
                      <button
                        type="button"
                        onClick={() =>
                          onToggleSuspendAuthor(
                            post.author!._id,
                            post.author!.username || post.author!.name,
                            !post.author!.suspended
                          )
                        }
                        className={clsx(
                          'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer',
                          post.author.suspended
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                        )}
                      >
                        {post.author.suspended ? (
                          <>
                            <RotateCcw className="w-3 h-3" />
                            <span>Restore</span>
                          </>
                        ) : (
                          <>
                            <Ban className="w-3 h-3" />
                            <span>Suspend Author</span>
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onDeletePost(post)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300 hover:bg-rose-500/20 transition-colors cursor-pointer disabled:opacity-40"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Delete Post</span>
                    </button>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-slate-800 dark:text-gray-200 whitespace-pre-wrap break-words leading-relaxed">
                  {post.content}
                </p>

                {post.solveData?.time && (
                  <div className="inline-flex flex-wrap items-center gap-2 px-2.5 py-1 rounded-lg bg-slate-100/70 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] text-[11px] font-mono">
                    <span className="font-bold text-primary">{post.solveData.time}</span>
                    {post.solveData.method && (
                      <span className="text-slate-500 dark:text-gray-400">
                        {post.solveData.method}
                      </span>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200/60 dark:border-white/[0.06] text-[11px] font-mono text-slate-500 dark:text-gray-400">
                  <div className="flex items-center gap-4">
                    <span className="inline-flex items-center gap-1">
                      <Heart className="w-3.5 h-3.5" />
                      {post.likes}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleComments(post._id)}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{post.commentsCount} comments</span>
                      <ChevronDown
                        className={clsx(
                          'w-3.5 h-3.5 transition-transform duration-200',
                          isExpanded && 'rotate-180'
                        )}
                      />
                    </button>
                  </div>
                  <span className="truncate text-[10px]">{post._id}</span>
                </div>

                {isExpanded && (
                  <div className="rounded-xl p-3 bg-slate-100/60 dark:bg-white/[0.025] border border-slate-200/60 dark:border-white/[0.05] space-y-2">
                    {isLoadingComments ? (
                      <div className="flex items-center gap-2 text-xs text-slate-500 py-2">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                        <span>Loading comments...</span>
                      </div>
                    ) : comments.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-gray-400">
                        No comments on this post.
                      </p>
                    ) : (
                      comments.map((c) => (
                        <div
                          key={c._id}
                          className="flex items-start justify-between gap-2 pb-2 last:pb-0 border-b last:border-b-0 border-slate-200/60 dark:border-white/[0.05]"
                        >
                          <div className="min-w-0 space-y-0.5 text-xs">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-slate-900 dark:text-white">
                                @{c.author?.username || 'user'}
                              </span>
                              <span className="text-[10px] font-mono text-slate-400">
                                {formatDateTime(c.createdAt)}
                              </span>
                            </div>
                            <p className="text-slate-700 dark:text-gray-200 break-words">
                              {c.content}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={busyId === c._id}
                            onClick={() => onDeleteComment(c, post._id)}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 shrink-0 cursor-pointer disabled:opacity-40"
                            title="Delete Comment"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
