import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  Trophy, Target, Flame, Timer, Clock, Star, Award,
  Pencil, Plus, X, Loader2, Crown, MessageSquare,
  Heart, ExternalLink, ShieldCheck, ArrowUpRight,
  ArrowRight, Trash2, Edit2
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { UserAvatar, DEFAULT_CUBORA_AVATAR } from '@/components/ui/UserAvatar';
import { WcaVerifiedBadge } from '@/components/ui/WcaVerifiedBadge';
import { PageTransition } from '@/components/animations/PageTransition';
import { AVATAR_PRESETS } from '@/components/layout/AvatarSelectionModal';
import { useAuth } from '@/context/AuthContext';
import { api, type ApiError } from '@/utils/api';
import { formatWcaEventResult, getDisplayWcaEvents } from '@/utils/wcaFormat';
import { clsx } from 'clsx';

interface AchievementData {
  id: string;
  title: string;
  description: string;
  icon: string;
  category: string;
  isAchieved: boolean;
  achievedAt: string | null;
  progress: number;
  progressTarget: number;
}

interface GroupedAchievement {
  groupKey: string;
  title: string;
  category: string;
  icon: string;
  highestAchieved: AchievementData | null;
  nextMilestone: AchievementData | null;
  items: AchievementData[];
}

interface UserPost {
  _id: string;
  content: string;
  type: 'solve' | 'algorithm' | 'discussion';
  isPB?: boolean;
  likes: number;
  commentCount: number;
  timeAgo: string;
  solveData?: { time?: string; method?: string; scramble?: string; alg?: string; algType?: string };
}

const TierColors: Record<string, string> = {
  bronze: 'text-amber-800 dark:text-amber-500 bg-amber-500/10 dark:bg-amber-500/[0.06] border-amber-600/30 dark:border-amber-500/25',
  silver: 'text-slate-600 dark:text-slate-300 bg-slate-400/15 dark:bg-slate-400/[0.06] border-slate-400/35 dark:border-slate-400/25',
  gold: 'text-yellow-600 dark:text-yellow-400 bg-yellow-500/10 dark:bg-yellow-500/[0.06] border-yellow-500/35 dark:border-yellow-500/25',
  emerald: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 dark:bg-emerald-500/[0.06] border-emerald-500/35 dark:border-emerald-500/25',
  diamond: 'text-cyan-600 dark:text-cyan-400 bg-cyan-400/12 dark:bg-cyan-400/[0.06] border-cyan-400/35 dark:border-cyan-400/25',
  ruby: 'text-rose-600 dark:text-rose-400 bg-rose-500/12 dark:bg-rose-500/[0.06] border-rose-500/35 dark:border-rose-500/25',
};

const TierProgressBarColors: Record<string, string> = {
  bronze: 'bg-amber-700',
  silver: 'bg-slate-400 dark:bg-slate-500',
  gold: 'bg-yellow-500',
  emerald: 'bg-emerald-500',
  diamond: 'bg-cyan-400',
  ruby: 'bg-rose-500',
};

const ICON_MAP: Record<string, typeof Trophy> = {
  Target,
  Trophy,
  Flame,
  Timer,
  Clock,
  Star,
  Award,
};

function getJoinedDuration(createdAt?: string | Date): string {
  if (!createdAt) return 'Joined recently';
  const createdDate = new Date(createdAt);
  const now = new Date();
  let years = now.getFullYear() - createdDate.getFullYear();
  let months = now.getMonth() - createdDate.getMonth();
  if (now.getDate() < createdDate.getDate()) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  const totalMonths = years * 12 + months;
  if (totalMonths < 1) return 'Joined recently';
  if (years < 1) return `Joined ${totalMonths} ${totalMonths === 1 ? 'month' : 'months'} ago`;
  const yearText = `${years} ${years === 1 ? 'year' : 'years'}`;
  if (months === 0) return `Joined ${yearText} ago`;
  return `Joined ${yearText} and ${months} ${months === 1 ? 'month' : 'months'} ago`;
}

function groupAchievements(achList: AchievementData[]): GroupedAchievement[] {
  const groupsMap: Record<string, AchievementData[]> = {};
  achList.forEach((ach) => {
    const lastDash = ach.id.lastIndexOf('-');
    const groupKey = lastDash !== -1 ? ach.id.substring(0, lastDash) : ach.id;
    if (!groupsMap[groupKey]) groupsMap[groupKey] = [];
    groupsMap[groupKey].push(ach);
  });

  const tierOrder = ['bronze', 'silver', 'gold', 'emerald', 'diamond', 'ruby'];

  return Object.keys(groupsMap).map((groupKey) => {
    const groupItems = groupsMap[groupKey].slice().sort((a, b) => {
      const tierA = a.id.substring(a.id.lastIndexOf('-') + 1).toLowerCase();
      const tierB = b.id.substring(b.id.lastIndexOf('-') + 1).toLowerCase();
      return tierOrder.indexOf(tierA) - tierOrder.indexOf(tierB);
    });
    const achievedItems = groupItems.filter((a) => a.isAchieved);
    const highestAchieved = achievedItems.length > 0 ? achievedItems[achievedItems.length - 1] : null;
    const nextMilestone = groupItems.find((a) => !a.isAchieved) || null;
    const sample = nextMilestone || highestAchieved || groupItems[0];
    const parenIdx = sample.title.indexOf(' (');
    const cleanTitle = parenIdx !== -1 ? sample.title.substring(0, parenIdx) : sample.title;

    return {
      groupKey,
      title: cleanTitle,
      category: sample.category,
      icon: sample.icon,
      highestAchieved,
      nextMilestone,
      items: groupItems,
    };
  });
}

export default function ProfilePage() {
  const { user, refetchUser } = useAuth();

  const [isLoading, setIsLoading] = useState(true);
  const [profileStats, setProfileStats] = useState<{
    pb: number | null;
    totalSolves: number;
    streak: number;
    globalAverage: number | null;
    pbSession: string;
  } | null>(null);
  const [achievements, setAchievements] = useState<AchievementData[]>([]);
  const [userPosts, setUserPosts] = useState<UserPost[]>([]);

  // Edit profile modal states
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editAbout, setEditAbout] = useState('');
  const [editAvatar, setEditAvatar] = useState(DEFAULT_CUBORA_AVATAR);
  const [editError, setEditError] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Badge equip modal states
  const [isEquipOpen, setIsEquipOpen] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);

  // Inline post delete states
  const [confirmDeletePostId, setConfirmDeletePostId] = useState<string | null>(null);
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);

  const loadProfileData = useCallback(async () => {
    if (!user?._id) return;
    setIsLoading(true);
    try {
      const [statsRes, achievRes, solvesRes, postsRes] = await Promise.all([
        api.get('/solves/stats?sessionId=all'),
        api.get('/achievements'),
        api.get('/solves?sessionId=all'),
        api.get('/community?limit=50'),
      ]);

      const statsData = statsRes.data;
      const solvesData = solvesRes.data;
      if (statsData?.success) {
        let pbSession = 'main';
        if (solvesData?.success && Array.isArray(solvesData.data)) {
          const activeSolves = solvesData.data.filter((s: any) => !s.isDeleted && s.penalty !== 'DNF');
          let minTime = Infinity;
          let bestSolve: any = null;
          activeSolves.forEach((s: any) => {
            const t = s.timeMs + (s.penalty === '+2' ? 2000 : 0);
            if (t < minTime) {
              minTime = t;
              bestSolve = s;
            }
          });
          if (bestSolve?.sessionId) pbSession = bestSolve.sessionId;
        }

        setProfileStats({
          pb: statsData.stats?.pb ?? null,
          totalSolves:
            solvesData?.success && Array.isArray(solvesData.data)
              ? solvesData.data.filter((s: any) => !s.isDeleted && s.verificationStatus !== 'flagged' && !s.isManual).length
              : 0,
          streak: statsData.stats?.streak ?? 0,
          globalAverage: statsData.stats?.globalAverage ?? null,
          pbSession,
        });
      }

      if (achievRes.data?.success && Array.isArray(achievRes.data.data)) {
        setAchievements(
          achievRes.data.data.map((ach: any) => ({
            ...ach,
            isAchieved: Boolean(ach.isUnlocked),
            achievedAt: ach.unlockedAt || null,
          }))
        );
      }

      if (postsRes.data?.success && Array.isArray(postsRes.data.data)) {
        const mine = postsRes.data.data
          .filter((p: any) => String(p.author?._id || '') === String(user._id))
          .map((p: any) => ({
            _id: p._id,
            content: p.content,
            type: p.type,
            isPB: Boolean(p.isPB),
            likes: Number(p.likes || 0),
            commentCount: Number(p.commentCount || 0),
            timeAgo: p.timeAgo || '',
            solveData: p.solveData,
          }));
        setUserPosts(mine);
      }
    } catch (err) {
      console.error('Failed to load profile data:', err);
    } finally {
      setIsLoading(false);
    }
  }, [user?._id]);

  useEffect(() => {
    loadProfileData();
  }, [loadProfileData]);

  const openEditProfile = () => {
    setEditName(user?.name || '');
    setEditUsername((user?.username || user?.email || '').split('@')[0]);
    setEditAbout(user?.about || 'Speedcuber');
    setEditAvatar(user?.avatar || DEFAULT_CUBORA_AVATAR);
    setEditError(null);
    setIsEditOpen(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) {
      setEditError('Display Name is required.');
      return;
    }
    if (!editUsername.trim()) {
      setEditError('Username is required.');
      return;
    }
    if (editAbout.trim().length > 30) {
      setEditError('About bio cannot exceed 30 characters.');
      return;
    }
    setIsSavingProfile(true);
    setEditError(null);
    try {
      const res = await api.put('/auth/profile', {
        name: editName.trim(),
        username: editUsername.trim().toLowerCase(),
        about: editAbout.trim() || 'Speedcuber',
        avatar: editAvatar || DEFAULT_CUBORA_AVATAR,
      });
      if (res.data?.success) {
        await refetchUser();
        setIsEditOpen(false);
      } else {
        setEditError(res.data?.error || 'Failed to update profile.');
      }
    } catch (err) {
      const apiErr = err as ApiError;
      setEditError(apiErr.message || 'A network error occurred. Please try again.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleEquipBadge = async (badgeId: string | null) => {
    if (selectedSlot === null) return;
    try {
      const currentEquipped = [...(user?.equippedBadges || [null, null, null])];
      while (currentEquipped.length < 3) currentEquipped.push(null);
      currentEquipped[selectedSlot] = badgeId;
      const res = await api.put('/auth/profile', { equippedBadges: currentEquipped });
      if (res.data?.success) {
        await refetchUser();
      }
    } catch (err) {
      console.error('Failed to equip badge:', err);
    } finally {
      setIsEquipOpen(false);
      setSelectedSlot(null);
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (deletingPostId) return;
    setDeletingPostId(postId);
    try {
      const res = await api.delete(`/community/${postId}`);
      if (res.data?.success) {
        setUserPosts((prev) => prev.filter((p) => p._id !== postId));
      }
    } catch (err) {
      console.error('Failed to delete post:', err);
    } finally {
      setDeletingPostId(null);
      setConfirmDeletePostId(null);
    }
  };

  const groupedAchievements = groupAchievements(achievements);

  return (
    <PageTransition className="w-full max-w-[1400px] mx-auto flex flex-col gap-5 sm:gap-6 pb-12 px-1 sm:px-0 text-left">
      <div className="min-w-0">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
          My Profile
        </h1>
        <p className="text-slate-500 dark:text-gray-400 text-xs sm:text-sm mt-1">
          Your speedcubing identity, verified WCA stats, trophies, and community posts.
        </p>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-24 text-slate-500 w-full text-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary mb-3" />
          <span className="text-xs font-medium">Loading profile...</span>
        </div>
      ) : (
        <>
          {/* Profile Banner & Stats Card */}
          <Card className="p-0 relative overflow-hidden hover:translate-y-0 w-full">
            {/* Icon-only Edit Profile Pencil pinned cleanly inside top-right corner */}
            <button
              type="button"
              onClick={openEditProfile}
              aria-label="Edit Profile"
              title="Edit Profile"
              className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 z-20 w-9 h-9 rounded-xl flex items-center justify-center border border-slate-300/60 dark:border-white/[0.1] bg-transparent text-slate-700 dark:text-gray-200 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.07] hover:border-slate-400/60 dark:hover:border-white/20 transition-[background-color,border-color,color] duration-150 cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
            </button>

            {/* Subtle top accent strip */}
            <div className="h-14 sm:h-16 w-full bg-gradient-to-r from-primary/15 via-secondary/10 to-transparent" />

            <div className="px-5 sm:px-7 pb-5 sm:pb-6 w-full flex flex-col">
              {/* Row 1: Clean Horizontal Identity Row */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-9 sm:-mt-10">
                <div className="flex flex-col sm:flex-row items-center sm:items-end gap-3.5 sm:gap-5 min-w-0 flex-1">
                  <div className="w-[76px] h-[76px] sm:w-[88px] sm:h-[88px] rounded-full relative z-10 shadow-lg overflow-hidden shrink-0 ring-4 ring-white dark:ring-[#14161A] bg-slate-100 dark:bg-white/5">
                    <UserAvatar
                      src={user?.avatar}
                      name={user?.name}
                      alt={user?.name || 'Profile avatar'}
                      className="w-full h-full"
                    />
                  </div>

                  <div className="flex flex-col items-center sm:items-start text-center sm:text-left gap-1 min-w-0 flex-1 sm:pb-0.5 sm:pr-10">
                    <h2 className="font-display text-lg sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight leading-snug break-words max-w-full">
                      {user?.name || 'Cubora User'}
                    </h2>

                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-gray-400">
                      <span className="font-mono">
                        @{(user?.username || user?.email || '').split('@')[0]}
                      </span>
                      <span aria-hidden="true" className="opacity-50">•</span>
                      <span>{getJoinedDuration(user?.createdAt)}</span>
                      {user?.about && (
                        <>
                          <span aria-hidden="true" className="opacity-50 hidden sm:inline">•</span>
                          <span className="italic text-slate-600 dark:text-gray-300">
                            &ldquo;{user.about}&rdquo;
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: Compact 3-slot Equipped Trophy Badges */}
                <div className="flex items-center justify-center sm:justify-end gap-2 shrink-0 sm:pb-0.5">
                  {[0, 1, 2].map((slotIndex) => {
                    const badgeId = user?.equippedBadges?.[slotIndex] || null;
                    const activeAch = achievements.find((a) => a.id === badgeId);
                    const IconComponent = activeAch ? ICON_MAP[activeAch.icon] || Trophy : null;
                    const tier = badgeId ? badgeId.substring(badgeId.lastIndexOf('-') + 1).toLowerCase() : null;
                    const badgeColorClass = tier ? TierColors[tier] || '' : '';

                    return (
                      <button
                        key={slotIndex}
                        type="button"
                        onClick={() => {
                          setSelectedSlot(slotIndex);
                          setIsEquipOpen(true);
                        }}
                        title={activeAch ? activeAch.title : `Equip badge slot ${slotIndex + 1}`}
                        className={clsx(
                          'w-9 h-9 rounded-xl border flex items-center justify-center transition-[transform,background-color,border-color] duration-150 cursor-pointer',
                          badgeId
                            ? `${badgeColorClass} hover:scale-105`
                            : 'border-dashed border-slate-300/80 dark:border-white/[0.12] bg-transparent hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.05] text-slate-400 dark:text-gray-500'
                        )}
                      >
                        {IconComponent ? (
                          <IconComponent className="w-4 h-4" />
                        ) : (
                          <Plus className="w-3.5 h-3.5 opacity-60" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Row 2: Official WCA Verified Results (All Competed Events, 3×3 highlighted first) */}
              {user?.wcaVerified && user?.wcaId && (() => {
                const wcaEvents = getDisplayWcaEvents(user.wcaStats);
                return (
                  <div className="mt-4 w-full rounded-xl bg-emerald-500/[0.06] border border-emerald-500/20 p-3 sm:p-3.5 font-mono space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-emerald-500/20">
                      <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>Official WCA Personal Bests</span>
                        {user.wcaStats?.competitionsCount ? (
                          <span className="text-slate-500 dark:text-gray-400 font-normal normal-case tracking-normal">
                            ({user.wcaStats.competitionsCount} comps)
                          </span>
                        ) : null}
                      </span>
                      <a
                        href={`https://www.worldcubeassociation.org/persons/${encodeURIComponent(user.wcaId)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:underline shrink-0"
                      >
                        <span>{user.wcaId}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    </div>

                    {wcaEvents.length > 0 ? (
                      <div className="grid gap-2 grid-cols-2 [&>*:last-child:nth-child(odd)]:col-span-2 sm:grid-cols-6 sm:[&>*]:col-span-2 sm:[&>*:last-child:nth-child(3n)]:col-span-2 sm:[&>*:last-child:nth-child(3n+1)]:col-span-6 sm:[&>*:nth-last-child(2):nth-child(3n+1)]:col-span-3 sm:[&>*:last-child:nth-child(3n+2)]:col-span-3">
                        {wcaEvents.map((ev) => {
                          const isThree = ev.eventId === '333';
                          return (
                            <div
                              key={ev.eventId}
                              className={clsx(
                                'rounded-lg px-2.5 py-2 border flex flex-col gap-1 min-w-0',
                                isThree
                                  ? 'bg-emerald-500/[0.1] border-emerald-500/35'
                                  : 'bg-white/60 dark:bg-black/25 border-slate-200/70 dark:border-white/[0.06]'
                              )}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span
                                  className={clsx(
                                    'text-[10px] font-bold uppercase tracking-wider truncate',
                                    isThree
                                      ? 'text-emerald-700 dark:text-emerald-300'
                                      : 'text-slate-500 dark:text-gray-400'
                                  )}
                                >
                                  {ev.label}
                                </span>
                                {isThree && (
                                  <span className="text-[8px] font-bold uppercase px-1 py-0.5 rounded bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 shrink-0">
                                    Main
                                  </span>
                                )}
                              </div>
                              <div className="flex items-baseline justify-between gap-1.5 text-[11px] tabular-nums">
                                <span className="text-[9px] uppercase text-slate-500 dark:text-gray-400 shrink-0">Sgl</span>
                                <span className="font-bold text-slate-900 dark:text-white truncate">
                                  {formatWcaEventResult(ev, 'single')}
                                </span>
                              </div>
                              <div className="flex items-baseline justify-between gap-1.5 text-[11px] tabular-nums">
                                <span className="text-[9px] uppercase text-slate-500 dark:text-gray-400 shrink-0">Avg</span>
                                <span className="font-bold text-slate-800 dark:text-gray-200 truncate">
                                  {formatWcaEventResult(ev, 'avg')}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500 dark:text-gray-400">
                        No official WCA results synced yet. Open Settings to sync your PBs.
                      </p>
                    )}
                  </div>
                );
              })()}

              {/* Row 3: Sleek Unified 4-Stat Strip */}
              <div className="mt-5 pt-5 border-t border-slate-200/70 dark:border-white/[0.07] grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
                <div className="rounded-xl px-3 py-2.5 sm:px-4 sm:py-3 bg-slate-100/60 dark:bg-white/[0.025] border border-slate-200/60 dark:border-white/[0.05] flex flex-col gap-1.5 min-w-0">
                  <div className="flex items-center gap-1.5 sm:gap-2 text-slate-500 dark:text-gray-400 min-w-0">
                    <Trophy className="w-3.5 h-3.5 text-yellow-500 shrink-0" />
                    <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider whitespace-nowrap">
                      PB ({profileStats?.pbSession ? profileStats.pbSession.toUpperCase() : 'ALL'})
                    </span>
                  </div>
                  <span className="font-display font-bold text-lg sm:text-2xl text-slate-900 dark:text-white tabular-nums leading-none">
                    {profileStats?.pb ? `${Number(profileStats.pb).toFixed(3)}s` : '--'}
                  </span>
                </div>

                <div className="rounded-xl px-3 py-2.5 sm:px-4 sm:py-3 bg-slate-100/60 dark:bg-white/[0.025] border border-slate-200/60 dark:border-white/[0.05] flex flex-col gap-1.5 min-w-0">
                  <div className="flex items-center gap-1.5 sm:gap-2 text-slate-500 dark:text-gray-400 min-w-0">
                    <Target className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider whitespace-nowrap">
                      Total Solves
                    </span>
                  </div>
                  <span className="font-display font-bold text-lg sm:text-2xl text-slate-900 dark:text-white tabular-nums leading-none">
                    {profileStats?.totalSolves ?? 0}
                  </span>
                </div>

                <div className="rounded-xl px-3 py-2.5 sm:px-4 sm:py-3 bg-slate-100/60 dark:bg-white/[0.025] border border-slate-200/60 dark:border-white/[0.05] flex flex-col gap-1.5 min-w-0">
                  <div className="flex items-center gap-1.5 sm:gap-2 text-slate-500 dark:text-gray-400 min-w-0">
                    <Flame className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                    <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider whitespace-nowrap">
                      Solve Streak
                    </span>
                  </div>
                  <span className="font-display font-bold text-lg sm:text-2xl text-slate-900 dark:text-white tabular-nums leading-none">
                    {profileStats?.streak ?? 0} {profileStats?.streak === 1 ? 'Day' : 'Days'}
                  </span>
                </div>

                <div className="rounded-xl px-3 py-2.5 sm:px-4 sm:py-3 bg-slate-100/60 dark:bg-white/[0.025] border border-slate-200/60 dark:border-white/[0.05] flex flex-col gap-1.5 min-w-0">
                  <div className="flex items-center gap-1.5 sm:gap-2 text-slate-500 dark:text-gray-400 min-w-0">
                    <Timer className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                    <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider whitespace-nowrap">
                      Global Avg
                    </span>
                  </div>
                  <span className="font-display font-bold text-lg sm:text-2xl text-slate-900 dark:text-white tabular-nums leading-none">
                    {profileStats?.globalAverage ? `${Number(profileStats.globalAverage).toFixed(3)}s` : '--'}
                  </span>
                </div>
              </div>
            </div>
          </Card>

          {/* Trophy Case (4-col desktop, 2-col tablet, 1-col mobile) */}
          <section className="w-full space-y-4">
            <h3 className="font-display font-bold text-lg sm:text-xl text-slate-900 dark:text-white flex items-center gap-2 tracking-tight">
              <Award className="w-5 h-5 text-tertiary shrink-0" /> Trophy Case
            </h3>
            {groupedAchievements.length === 0 ? (
              <Card className="p-8 text-center text-slate-500 hover:translate-y-0">
                <Trophy className="w-7 h-7 mx-auto mb-2 opacity-50" />
                <p className="text-xs">Start solving to earn achievements!</p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 md:[&>*:last-child:nth-child(odd)]:col-span-2 lg:grid-cols-4 lg:[&>*:last-child:nth-child(odd)]:col-span-1 gap-3.5 w-full">
                {groupedAchievements.map((grouped) => {
                  const highestTierName = grouped.highestAchieved
                    ? grouped.highestAchieved.title.match(/\(([^)]+)\)/)?.[1]?.toLowerCase() || 'bronze'
                    : null;
                  const IconComponent = ICON_MAP[grouped.icon] || Trophy;
                  const targetAch = grouped.nextMilestone || grouped.highestAchieved || grouped.items[0];
                  const progressBarColor = highestTierName ? TierProgressBarColors[highestTierName] : 'bg-primary';

                  return (
                    <div
                      key={grouped.groupKey}
                      className={clsx(
                        'min-w-0 w-full p-4 rounded-2xl border flex flex-col justify-between min-h-[160px]',
                        highestTierName
                          ? TierColors[highestTierName]
                          : 'border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02]'
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className={clsx('p-2 rounded-xl shrink-0', highestTierName ? 'bg-white/40 dark:bg-black/20' : 'bg-slate-200 dark:bg-white/5')}>
                          <IconComponent className="w-5 h-5 opacity-90" />
                        </div>
                        <h4 className="font-bold text-slate-900 dark:text-white text-sm leading-tight whitespace-normal break-words min-w-0">
                          {grouped.title}
                        </h4>
                      </div>

                      <p className="text-[11px] opacity-80 my-3 text-slate-700 dark:text-slate-300 leading-relaxed">
                        {targetAch.description}
                      </p>

                      <div className="w-full mt-auto">
                        {grouped.nextMilestone ? (
                          <>
                            <div className="w-full h-1.5 bg-slate-200 dark:bg-white/10 rounded-full overflow-hidden">
                              <div
                                className={clsx('h-full transition-[width] duration-300', progressBarColor)}
                                style={{ width: `${Math.min(100, (grouped.nextMilestone.progress / grouped.nextMilestone.progressTarget) * 100)}%` }}
                              />
                            </div>
                            <div className="flex justify-between items-center gap-2 mt-1.5 leading-none">
                              <span className="text-[10px] font-mono font-bold opacity-70 uppercase shrink-0">
                                {grouped.nextMilestone.title.match(/\(([^)]+)\)/)?.[1] || 'Bronze'}
                              </span>
                              <span className="text-[10px] font-mono font-bold opacity-70 text-right">
                                {grouped.nextMilestone.id.includes('speed-frontier')
                                  ? `Best: ${grouped.nextMilestone.progress > 0 ? ((grouped.nextMilestone.progressTarget * grouped.nextMilestone.progressTarget) / grouped.nextMilestone.progress).toFixed(2) : '--'}s / ${grouped.nextMilestone.progressTarget}s`
                                  : grouped.nextMilestone.id.includes('fingertrick-maestro')
                                    ? `Best TPS: ${grouped.nextMilestone.progress.toFixed(1)} / ${grouped.nextMilestone.progressTarget.toFixed(1)}`
                                    : `${grouped.nextMilestone.progress} / ${grouped.nextMilestone.progressTarget}`}
                              </span>
                            </div>
                          </>
                        ) : (
                          <div className="flex items-center justify-center gap-1.5 bg-yellow-500/10 border border-yellow-500/25 text-yellow-600 dark:text-yellow-400 rounded-xl py-2 px-3 text-[10px] font-bold uppercase tracking-wider">
                            <Crown className="w-3.5 h-3.5 text-yellow-500 shrink-0" />
                            <span>Max Level Reached</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* User's Community Posts */}
          <section className="w-full space-y-4">
            <div className="flex items-center justify-between gap-3 w-full">
              <div className="flex items-center gap-2.5 min-w-0">
                <MessageSquare className="w-5 h-5 text-primary shrink-0" />
                <h3 className="font-display font-bold text-lg sm:text-xl text-slate-900 dark:text-white tracking-tight">
                  My Posts
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold theme-tint-bg theme-tint-border text-slate-800 dark:text-white leading-none">
                  {userPosts.length}
                </span>
              </div>
              <Link
                to="/community"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.04] text-slate-700 dark:text-gray-200 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] transition-colors shrink-0 whitespace-nowrap"
              >
                <span>Open Feed</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {userPosts.length === 0 ? (
              <Card className="w-full py-10 px-6 hover:translate-y-0">
                <div className="w-full flex flex-col items-center justify-center text-center gap-3">
                  <div className="w-11 h-11 rounded-2xl theme-tint-bg border theme-tint-border flex items-center justify-center">
                    <MessageSquare className="w-5 h-5 text-primary" />
                  </div>
                  <div className="space-y-1">
                    <p className="font-display font-bold text-base text-slate-900 dark:text-white">
                      No posts yet
                    </p>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-gray-400">
                      Share a solve, PB, or algorithm with the community.
                    </p>
                  </div>
                  <Link to="/community" className="mt-1">
                    <Button variant="secondary" size="sm" className="!w-auto px-4 h-9 rounded-xl text-xs font-bold gap-1.5">
                      <span>Go to Community</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Button>
                  </Link>
                </div>
              </Card>
            ) : (
              <div
                className={clsx(
                  'w-full grid gap-4',
                  userPosts.length === 1
                    ? 'grid-cols-1'
                    : 'grid-cols-1 md:grid-cols-2 md:[&>*:last-child:nth-child(odd)]:col-span-2'
                )}
              >
                {userPosts.map((post) => {
                  const categoryLabel = post.isPB
                    ? 'PB'
                    : post.type === 'algorithm'
                      ? 'Algorithm'
                      : post.type === 'solve'
                        ? 'Solve'
                        : 'Discussion';
                  const isConfirmingDelete = confirmDeletePostId === post._id;
                  const isDeleting = deletingPostId === post._id;
                  const handle = `@${(user?.username || user?.email || 'cuber').split('@')[0]}`;

                  return (
                    <Card key={post._id} className="p-5 rounded-2xl flex flex-col gap-4 hover:translate-y-0 w-full min-w-0">
                      {/* Top Meta Bar */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <UserAvatar
                            src={user?.avatar}
                            name={user?.name}
                            alt={user?.name || 'Author avatar'}
                            className="w-8 h-8 rounded-full border border-slate-200 dark:border-white/10 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                {user?.name || 'Cubora User'}
                              </span>
                              <WcaVerifiedBadge
                                wcaId={user?.wcaId}
                                wcaVerified={user?.wcaVerified}
                                wcaStats={user?.wcaStats}
                                compact
                              />
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 dark:text-gray-400 truncate">
                              {handle}{post.timeAgo ? ` • ${post.timeAgo}` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={clsx(
                              'px-2.5 py-0.5 rounded-full uppercase font-mono font-bold text-[10px] border tracking-wider',
                              post.isPB
                                ? 'bg-amber-500/15 border-amber-500/30 text-amber-600 dark:text-amber-400'
                                : 'theme-tint-bg theme-tint-border text-slate-800 dark:text-white'
                            )}
                          >
                            {categoryLabel}
                          </span>
                          {isConfirmingDelete ? (
                            <div className="flex items-center gap-1 ml-1">
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => handleDeletePost(post._id)}
                                className="px-2 py-1 rounded-lg text-[10px] font-bold bg-red-500 text-white hover:bg-red-600 disabled:opacity-50 cursor-pointer"
                              >
                                {isDeleting ? '...' : 'Delete'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeletePostId(null)}
                                className="px-1.5 py-1 rounded-lg text-[10px] font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePostId(post._id)}
                              title="Delete post"
                              aria-label="Delete post"
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Post Body */}
                      <div className="space-y-2.5 flex-1">
                        <p className="text-sm sm:text-[15px] text-slate-700 dark:text-gray-200 leading-relaxed whitespace-pre-wrap break-words">
                          {post.content}
                        </p>

                        {post.solveData?.time && (
                          <div className="rounded-xl px-3.5 py-2.5 bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.07] font-mono text-xs flex flex-col gap-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-primary text-sm">{post.solveData.time}</span>
                              <span className="text-[10px] font-bold text-slate-500 dark:text-gray-400 uppercase">
                                {post.solveData.method || 'CFOP'}
                              </span>
                            </div>
                            {post.solveData.scramble && (
                              <span className="text-[11px] text-slate-500 dark:text-gray-400 break-words">
                                {post.solveData.scramble}
                              </span>
                            )}
                          </div>
                        )}

                        {post.solveData?.alg && (
                          <div className="rounded-xl px-3.5 py-2.5 bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.07] font-mono text-xs text-slate-800 dark:text-white break-words">
                            {post.solveData.algType ? (
                              <span className="text-primary font-bold mr-1.5">{post.solveData.algType}:</span>
                            ) : null}
                            {post.solveData.alg}
                          </div>
                        )}
                      </div>

                      {/* Bottom Action Footer */}
                      <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200/70 dark:border-white/[0.07]">
                        <div className="flex items-center gap-4 text-xs font-mono text-slate-500 dark:text-gray-400">
                          <span className="inline-flex items-center gap-1.5">
                            <Heart className="w-3.5 h-3.5" /> {post.likes}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <MessageSquare className="w-3.5 h-3.5" /> {post.commentCount}
                          </span>
                        </div>

                        <Link
                          to="/community"
                          state={{ openPostId: post._id }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-primary hover:bg-primary/10 transition-colors shrink-0"
                        >
                          <span>View Thread</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {/* Edit Profile Modal */}
      {createPortal(
        <Modal
          isOpen={isEditOpen}
          onClose={() => setIsEditOpen(false)}
          className="max-w-md p-5 xs:p-6 sm:p-8 flex flex-col gap-5 relative"
        >
          <button
            type="button"
            onClick={() => setIsEditOpen(false)}
            className="absolute top-4 right-3 w-10 h-10 flex items-center justify-center text-slate-400 hover:text-slate-600 dark:text-gray-500 dark:hover:text-white transition-colors z-10 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3 text-left">
            <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center border border-primary/20 shrink-0">
              <Edit2 className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white leading-tight">
                Edit Profile
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-gray-400 font-mono tracking-wide">
                UPDATE YOUR IDENTITY
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4 text-left">
            <div>
              <label className="text-[10px] font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest mb-1.5 block">
                Display Name
              </label>
              <Input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full text-[16px] sm:text-sm"
                required
              />
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest mb-1.5 block">
                Username
              </label>
              <Input
                type="text"
                value={editUsername}
                onChange={(e) => setEditUsername(e.target.value)}
                className="w-full text-[16px] sm:text-sm"
                required
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-[10px] font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">
                  About Me
                </label>
                <span className="text-[10px] font-mono font-bold text-slate-500">{editAbout.length}/30</span>
              </div>
              <textarea
                value={editAbout}
                onChange={(e) => setEditAbout(e.target.value)}
                maxLength={30}
                className="w-full bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-primary min-h-[72px] resize-none"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest mb-2 block">
                Avatar Preset
              </label>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                {AVATAR_PRESETS.map((preset) => {
                  const isSelected = editAvatar === preset.url;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setEditAvatar(preset.url)}
                      className={clsx(
                        'p-0.5 rounded-lg border transition-transform cursor-pointer',
                        isSelected
                          ? 'bg-primary/20 border-primary scale-105'
                          : 'bg-slate-100 dark:bg-white/5 border-slate-200 dark:border-white/10'
                      )}
                    >
                      <div className="aspect-square w-full rounded-md overflow-hidden bg-slate-200 dark:bg-[#181A1D]">
                        <UserAvatar src={preset.url} name={preset.name} className="w-full h-full" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {editError && (
              <div className="text-xs font-bold text-red-500 dark:text-red-400 bg-red-500/10 px-3.5 py-2.5 rounded-xl border border-red-500/20">
                {editError}
              </div>
            )}

            <div className="flex gap-2.5 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setIsEditOpen(false)}
                className="flex-1 h-11 rounded-xl text-xs font-bold justify-center"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="glow"
                disabled={isSavingProfile}
                className="flex-1 h-11 rounded-xl text-xs font-bold justify-center gap-2"
              >
                {isSavingProfile ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving...
                  </>
                ) : (
                  'Save Profile'
                )}
              </Button>
            </div>
          </form>
        </Modal>,
        document.body
      )}

      {/* Equip Trophy Badge Modal */}
      {isEquipOpen &&
        createPortal(
          <Modal
            isOpen={isEquipOpen}
            onClose={() => {
              setIsEquipOpen(false);
              setSelectedSlot(null);
            }}
            className="w-[92vw] max-w-[340px] p-4 flex flex-col gap-3 relative text-left"
          >
            <button
              type="button"
              onClick={() => {
                setIsEquipOpen(false);
                setSelectedSlot(null);
              }}
              className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>

            <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2 pr-8">
              <Award className="w-4 h-4 text-primary" /> Equip Badge
              <span className="text-[10px] text-slate-500 dark:text-gray-400">
                Slot {selectedSlot !== null ? selectedSlot + 1 : ''}
              </span>
            </h3>

            {(() => {
              const otherSlotsEquipped = (user?.equippedBadges || []).filter((_, idx) => idx !== selectedSlot);
              const achievedGroups = groupedAchievements.filter(
                (g) => g.highestAchieved && !otherSlotsEquipped.includes(g.highestAchieved.id)
              );

              if (achievedGroups.length === 0) {
                return (
                  <div className="py-6 text-center text-slate-500 text-xs">
                    No new achievements available to equip.
                  </div>
                );
              }

              return (
                <div className="grid grid-cols-5 gap-2 w-full">
                  {achievedGroups.map((g) => {
                    const badge = g.highestAchieved!;
                    const tier = badge.id.substring(badge.id.lastIndexOf('-') + 1).toLowerCase();
                    const IconComponent = ICON_MAP[badge.icon] || Trophy;
                    return (
                      <button
                        key={badge.id}
                        type="button"
                        onClick={() => handleEquipBadge(badge.id)}
                        className={clsx(
                          'w-full aspect-square rounded-lg flex flex-col items-center justify-center p-1 border text-center transition-transform hover:scale-105 cursor-pointer gap-0.5',
                          TierColors[tier] || 'border-slate-200 dark:border-white/10'
                        )}
                      >
                        <IconComponent className="w-5 h-5 shrink-0" />
                        <span className="text-[8px] font-bold tracking-tight line-clamp-1 leading-none">
                          {g.title.split(' ')[0]}
                        </span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => handleEquipBadge(null)}
                    className="w-full aspect-square rounded-lg flex flex-col items-center justify-center p-1 border border-dashed border-red-500/30 bg-red-500/5 hover:bg-red-500/10 text-red-500 gap-0.5 cursor-pointer"
                  >
                    <X className="w-4 h-4 shrink-0" />
                    <span className="text-[8px] font-bold leading-none">Clear</span>
                  </button>
                </div>
              );
            })()}
          </Modal>,
          document.body
        )}
    </PageTransition>
  );
}
