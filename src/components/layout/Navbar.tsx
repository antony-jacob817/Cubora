import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  Moon, Sun, LogOut, User as UserIcon, Bell, Flame,
  Heart, Award, MessageSquare, AtSign, Check, Trophy,
  Shield, GraduationCap, ShieldCheck, HelpCircle
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { CuboraBrand } from '@/components/ui/CuboraBrand';
import { getGuideTabForPath, openHowToUseGuide } from '@/data/howToUseGuide';
import { api } from '@/utils/api';
import { getMultiplayerSocket } from '@/services/multiplayerSocket';
import { clsx } from 'clsx';

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  content: string;
  time: string;
  unread: boolean;
  route?: string;
  postId?: string;
  commentId?: string;
}

const getNotificationIcon = (type: string) => {
  switch (type) {
    case 'pb': return Trophy;
    case 'rank_tier': return Shield;
    case 'academy_milestone': return GraduationCap;
    case 'achievement': return Award;
    case 'like': return Heart;
    case 'reply': return MessageSquare;
    case 'mention': return AtSign;
    case 'streak_warning': return Flame;
    case 'security': return ShieldCheck;
    case 'moderation': return Shield;
    default: return Bell;
  }
};

const getNotificationIconColor = (type: string) => {
  switch (type) {
    case 'pb': return 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/25';
    case 'rank_tier': return 'bg-sky-500/12 text-sky-600 dark:text-sky-400 border-sky-500/25';
    case 'academy_milestone': return 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25';
    case 'achievement': return 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25';
    case 'like': return 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border-rose-500/25';
    case 'reply': return 'bg-violet-500/12 text-violet-600 dark:text-violet-400 border-violet-500/25';
    case 'mention': return 'bg-blue-500/12 text-blue-600 dark:text-blue-400 border-blue-500/25';
    case 'streak_warning': return 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/25';
    case 'security': return 'bg-slate-500/12 text-slate-600 dark:text-slate-300 border-slate-400/25';
    case 'moderation': return 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border-rose-500/25';
    default: return 'bg-slate-500/12 text-slate-600 dark:text-gray-300 border-slate-400/25';
  }
};

function getCompactTimeAgo(dateString: string): string {
  if (!dateString || dateString === 'Just now') return 'Just now';
  const seconds = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000);
  if (!Number.isFinite(seconds) || seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  return new Date(dateString).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function mapRawNotification(n: any): NotificationItem {
  return {
    id: String(n._id || n.id),
    type: n.type,
    title: n.title,
    content: n.content,
    time: getCompactTimeAgo(n.createdAt),
    unread: n.unread !== undefined ? Boolean(n.unread) : true,
    route: typeof n.route === 'string' && n.route.trim() ? n.route.trim() : undefined,
    postId: n.post?._id || n.post || n.postId,
    commentId: n.comment?._id || n.commentId
  };
}

export function Navbar() {
  const { user, logout } = useAuth();
  const { setTheme, isDarkMode } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  // True frosted glassmorphism derived strictly from Cubora's existing src/index.css tokens
  // (Light mode mixes --background instead of translucent --surface so text stays legible)
  const popoverGlassStyle = useMemo<React.CSSProperties>(() => {
    const cardBase = isDarkMode ? 'var(--surface)' : 'var(--background)';
    return {
      backgroundColor: `color-mix(in srgb, ${cardBase} 78%, transparent)`,
      borderColor: 'color-mix(in srgb, var(--text-primary) 12%, transparent)',
      backdropFilter: 'blur(14px) saturate(140%)',
      WebkitBackdropFilter: 'blur(14px) saturate(140%)'
    };
  }, [isDarkMode]);

  // Notification States
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const fetchNotifications = useCallback(async () => {
    try {
      const [notifRes, statsRes] = await Promise.all([
        api.get('/notifications'),
        api.get('/solves/stats')
      ]);

      const resData = notifRes.data;
      const statsData = statsRes.data;

      if (resData?.success) {
        const mappedNotifications: NotificationItem[] = (resData.data || []).map(mapRawNotification);

        const todayStr = new Date().toDateString();
        const userId = user?._id || 'default';
        const hasSolvedToday = statsData?.success && statsData?.stats ? Boolean(statsData.stats.hasSolvedToday) : false;
        const currentStreak = statsData?.success && statsData?.stats ? Number(statsData.stats.streak || 0) : 0;

        if (hasSolvedToday) {
          setNotifications(mappedNotifications);
        } else {
          const sessionKey = `cubora_session_${userId}_${todayStr}`;
          let sessionTimestamp = sessionStorage.getItem(sessionKey);
          if (!sessionTimestamp) {
            sessionTimestamp = new Date().toISOString();
            sessionStorage.setItem(sessionKey, sessionTimestamp);
          }

          const readKey = `cubora_streak_read_${userId}`;
          const isReadToday = localStorage.getItem(readKey) === todayStr;

          const ephemeralStreakNotification: NotificationItem = {
            id: 'ephemeral_streak',
            type: 'streak_warning',
            title: currentStreak === 0 ? 'Start Your Streak' : 'Keep Your Streak Alive',
            content:
              currentStreak === 0
                ? 'Complete your first verified solve today to begin your streak.'
                : `Complete one verified solve today to protect your ${currentStreak}-day streak.`,
            time: getCompactTimeAgo(sessionTimestamp),
            unread: !isReadToday,
            route: '/practice'
          };

          setNotifications([ephemeralStreakNotification, ...mappedNotifications]);
        }
      }
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    }
  }, [user?._id]);

  const toggleRead = useCallback(async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, unread: !n.unread } : n)));

    if (id === 'ephemeral_streak') {
      const todayStr = new Date().toDateString();
      const userId = user?._id || 'default';
      const readKey = `cubora_streak_read_${userId}`;
      if (localStorage.getItem(readKey) === todayStr) {
        localStorage.removeItem(readKey);
      } else {
        localStorage.setItem(readKey, todayStr);
      }
      return;
    }

    try {
      await api.put(`/notifications/${id}`);
    } catch (err) {
      console.error('Failed to toggle read state:', err);
    }
  }, [user?._id]);

  const handleNotificationClick = (notification: NotificationItem) => {
    if (notification.unread) {
      toggleRead(notification.id);
    }
    setIsNotificationOpen(false);

    const { type, route, postId, commentId } = notification;

    // 1. Social community deep-links preserve exact post/comment focus state
    if (type === 'mention' && postId) {
      navigate('/community', { state: { openPostId: postId, highlightCommentId: commentId } });
      return;
    }
    if (type === 'reply' && postId) {
      navigate('/community', { state: { openPostId: postId, focusReply: true } });
      return;
    }
    if (type === 'like' && postId) {
      navigate('/community', { state: { openPostId: postId, showLikes: true } });
      return;
    }

    // 2. Respect explicit route stored on notification
    if (route) {
      if (route === '/community?tab=profile') {
        navigate('/profile');
      } else {
        navigate(route);
      }
      return;
    }

    // 3. Safe fallbacks by type
    switch (type) {
      case 'streak_warning':
      case 'pb':
        navigate('/practice');
        break;
      case 'rank_tier':
        navigate('/multiplayer');
        break;
      case 'academy_milestone':
        navigate('/learn');
        break;
      case 'achievement':
        navigate('/profile');
        break;
      case 'security':
        navigate('/settings');
        break;
      case 'like':
      case 'reply':
      case 'mention':
        navigate('/community');
        break;
      default:
        break;
    }
  };

  useEffect(() => {
    if (!user) return;
    fetchNotifications();

    const mergeIncoming = (incomingRaw: any[]) => {
      if (!Array.isArray(incomingRaw) || incomingRaw.length === 0) return;
      const incoming = incomingRaw.map(mapRawNotification);
      setNotifications((prev) => {
        const existingIds = new Set(prev.map((p) => p.id));
        const unique = incoming.filter((n) => !existingIds.has(n.id));
        return unique.length > 0 ? [...unique, ...prev] : prev;
      });
    };

    const handleNotificationUpdate = async (e?: Event) => {
      const customEvt = e as CustomEvent;
      const newNotifs = customEvt?.detail?.newNotifications;
      await fetchNotifications();
      if (Array.isArray(newNotifs) && newNotifs.length > 0) {
        mergeIncoming(newNotifs);
      }
    };

    const handleSocketNotification = (rawNotif: any) => {
      if (rawNotif) {
        mergeIncoming([rawNotif]);
      }
    };

    window.addEventListener('cubora_notification_update', handleNotificationUpdate as EventListener);

    // Subscribe to live Socket.IO notification push when socket is initialized
    const attachSocket = () => {
      const sock = getMultiplayerSocket();
      if (!sock) return null;
      sock.off('notification:new', handleSocketNotification);
      sock.on('notification:new', handleSocketNotification);
      return sock;
    };
    let boundSocket = attachSocket();

    const interval = setInterval(() => {
      fetchNotifications();
      if (!boundSocket || boundSocket !== getMultiplayerSocket()) {
        boundSocket = attachSocket();
      }
    }, 20000);

    return () => {
      window.removeEventListener('cubora_notification_update', handleNotificationUpdate as EventListener);
      if (boundSocket) {
        boundSocket.off('notification:new', handleSocketNotification);
      }
      clearInterval(interval);
    };
  }, [user, fetchNotifications]);

  const unreadCount = useMemo(() => notifications.filter((n) => n.unread).length, [notifications]);

  const markAllAsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));

    const todayStr = new Date().toDateString();
    const userId = user?._id || 'default';
    localStorage.setItem(`cubora_streak_read_${userId}`, todayStr);

    try {
      await api.put('/notifications');
    } catch (err) {
      console.error('Failed to mark all as read:', err);
    }
  };

  const dropdownRef = useRef<HTMLDivElement>(null);
  const notificationRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (dropdownRef.current && !dropdownRef.current.contains(target)) {
        setIsDropdownOpen(false);
      }
      if (notificationRef.current && !notificationRef.current.contains(target)) {
        setIsNotificationOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  const handleLogout = () => {
    setIsDropdownOpen(false);
    logout();
    navigate('/');
  };

  return (
    <header
      ref={headerRef}
      className="relative z-40 lg:z-50 w-full overflow-visible pointer-events-auto"
    >
      <div
        className={clsx(
          'relative flex items-center justify-between transition-colors',
          // Mobile (< lg): Rounded pill — backdrop blur lives on sibling layer so popovers blur independently
          'mx-3 mt-3 mb-2 rounded-full border border-slate-200/80 dark:border-white/[0.08] px-3 py-1.5 shadow-none',
          // Desktop (lg+): Unchanged seamless full-width header inside DashboardLayout
          'lg:mx-0 lg:mt-0 lg:mb-0 lg:h-16 lg:rounded-none lg:border-0 lg:px-10 lg:py-0 lg:shadow-none'
        )}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 rounded-full bg-transparent backdrop-blur-xl [-webkit-backdrop-filter:blur(24px)] pointer-events-none lg:hidden"
        />
        {/* Mobile Brand Lockup (Links to Landing Page /) */}
        <Link
          to="/"
          className="flex items-center lg:hidden relative z-10 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-xl transition-transform duration-150 active:scale-95"
        >
          <CuboraBrand />
        </Link>

        <div className="hidden lg:block flex-1" />

        <div className="flex items-center gap-1 sm:gap-3 lg:relative z-10 shrink-0">
          <button
            type="button"
            onClick={() =>
              openHowToUseGuide({
                tab: getGuideTabForPath(location.pathname),
                mode: 'guide'
              })
            }
            className="text-slate-500 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white transition-[background-color,color] relative w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-white/5 focus:outline-none cursor-pointer shrink-0"
            title="How to Use"
            aria-label="How to Use guide"
          >
            <HelpCircle className="w-4 h-4 relative z-10" />
          </button>

          <div className="lg:relative flex items-center lg:h-10" ref={notificationRef}>
            <button
              onClick={() => {
                setIsNotificationOpen((prev) => {
                  const next = !prev;
                  if (next) setIsDropdownOpen(false);
                  return next;
                });
              }}
              className="text-slate-500 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white transition-[background-color,color] relative w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-white/5 group focus:outline-none cursor-pointer"
              title="Notifications"
            >
              <Bell className="w-4 h-4 relative z-10" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 sm:top-2.5 sm:right-2.5 w-2 h-2 bg-primary rounded-full ring-2 ring-white dark:ring-[#181A1D] z-20" />
              )}
            </button>

            {/* Notifications Dropdown — frosted glass, exact 12px (mt-3) gap */}
            <div
              style={popoverGlassStyle}
              className={clsx(
                'absolute left-0 right-0 top-full mt-3 w-full sm:left-auto sm:right-0 sm:w-[360px] p-3.5 z-50',
                'border shadow-2xl rounded-2xl flex flex-col gap-2.5',
                'origin-top sm:origin-top-right transition-[opacity,transform,visibility] duration-[180ms] ease-out',
                isNotificationOpen
                  ? 'opacity-100 transform-none visible'
                  : 'opacity-0 -translate-y-1 invisible pointer-events-none'
              )}
            >
              <div className="flex justify-between items-center pb-2.5 border-b border-slate-200/60 dark:border-white/[0.07] min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    Notifications
                  </span>
                  {unreadCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold theme-tint-bg theme-tint-border text-slate-800 dark:text-white leading-none">
                      {unreadCount}
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllAsRead}
                    className="text-[11px] font-medium text-primary hover:opacity-80 transition-opacity flex items-center gap-1 cursor-pointer focus:outline-none shrink-0"
                  >
                    <Check className="w-3 h-3" /> Mark all read
                  </button>
                )}
              </div>

              <div className="flex flex-col gap-1 max-h-[70dvh] sm:max-h-[340px] overflow-y-auto pr-0.5 select-none text-left min-w-0 hide-scrollbar">
                {notifications.length === 0 ? (
                  <div className="py-10 flex flex-col items-center justify-center text-center gap-2 text-slate-400 dark:text-gray-500">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-white/[0.05] border border-slate-200/70 dark:border-white/[0.08] flex items-center justify-center">
                      <Bell className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-medium text-slate-500 dark:text-gray-400">
                      You&apos;re all caught up
                    </span>
                  </div>
                ) : (
                  notifications.map((n) => {
                    const Icon = getNotificationIcon(n.type);
                    const iconColor = getNotificationIconColor(n.type);
                    return (
                      <button
                        key={n.id}
                        onClick={() => handleNotificationClick(n)}
                        className={clsx(
                          'w-full text-left p-2.5 rounded-xl border border-transparent transition-[background-color,opacity] duration-150 flex gap-3 items-start focus:outline-none cursor-pointer',
                          'hover:bg-slate-100/70 dark:hover:bg-white/[0.04]',
                          n.unread ? 'opacity-100' : 'opacity-65'
                        )}
                      >
                        <div className={clsx('w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border mt-0.5', iconColor)}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 mb-0.5 min-w-0">
                            <span className="text-xs font-semibold text-slate-900 dark:text-gray-100 truncate min-w-0">
                              {n.title}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-[10px] text-slate-400 dark:text-gray-500 font-mono">
                                {n.time}
                              </span>
                              {n.unread && (
                                <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                              )}
                            </div>
                          </div>
                          <p className="text-[11px] leading-snug text-slate-600 dark:text-gray-400 line-clamp-2 break-words">
                            {n.content}
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <button
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              setTheme(isDarkMode ? 'light' : 'dark', {
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2
              });
            }}
            className="text-slate-500 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white transition-[background-color,color] relative w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-white/5 group cursor-pointer shrink-0"
            title={`Switch to ${isDarkMode ? 'Light' : 'Dark'} Mode`}
          >
            {isDarkMode ? <Sun className="w-4 h-4 relative z-10" /> : <Moon className="w-4 h-4 relative z-10" />}
          </button>

          <div className="w-px h-5 bg-slate-200 dark:bg-white/10 shrink-0" />

          <div className="lg:relative flex items-center lg:h-10 shrink-0" ref={dropdownRef}>
            <button
              onClick={() => {
                setIsDropdownOpen((prev) => {
                  const next = !prev;
                  if (next) setIsNotificationOpen(false);
                  return next;
                });
              }}
              className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 overflow-hidden hover:border-primary transition-[transform,border-color] duration-150 active:scale-95 flex-shrink-0 flex items-center justify-center relative z-40 focus:outline-none min-h-[32px] min-w-[32px] cursor-pointer"
              aria-label="Open account menu"
            >
              <UserAvatar
                src={user?.avatar}
                name={user?.name}
                alt={user?.name || 'User avatar'}
                className="w-full h-full"
              />
            </button>

            {/* Avatar Dropdown — frosted glass, exact 12px (mt-3) gap */}
            <div
              style={popoverGlassStyle}
              className={clsx(
                'absolute right-0 top-full mt-3 w-[240px] max-w-[calc(100vw-1.5rem)] p-2 z-50',
                'border shadow-2xl rounded-2xl flex flex-col gap-1',
                'origin-top-right transition-[opacity,transform,visibility] duration-[180ms] ease-out',
                isDropdownOpen
                  ? 'opacity-100 transform-none visible'
                  : 'opacity-0 -translate-y-1 invisible pointer-events-none'
              )}
            >
              <div className="px-3 py-2 border-b border-slate-100 dark:border-white/5 mb-1 text-left">
                <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{user?.name || 'Cuber'}</p>
                <p className="text-[10px] text-slate-500 dark:text-gray-400 truncate font-mono">{user?.email}</p>
              </div>
              <button
                onClick={() => {
                  setIsDropdownOpen(false);
                  navigate('/profile');
                }}
                className="w-full text-left px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-gray-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors flex items-center gap-2 cursor-pointer"
              >
                <UserIcon className="w-3.5 h-3.5 text-primary" /> My Profile
              </button>
              <button
                onClick={handleLogout}
                className="w-full text-left px-3 py-2 rounded-xl text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors flex items-center gap-2 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
