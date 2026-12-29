import { NavLink } from 'react-router-dom';
import {
    LayoutDashboard, Scan, GraduationCap,
    Timer, BarChart2, Users, MessageSquare, Bolt, BrainCircuit
} from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { memo } from 'react';
import { motion } from 'framer-motion';
import { PageTransition } from '../animations/PageTransition';
import { CuboraBrand } from '@/components/ui/CuboraBrand';


const navItems = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { name: 'Scanner', path: '/scanner', icon: Scan },
    { name: 'Learn', path: '/learn', icon: GraduationCap },
    { name: 'Practice', path: '/practice', icon: Timer },
    { name: 'AI Coach', path: '/coach', icon: BrainCircuit },
    { name: 'Multiplayer', path: '/multiplayer', icon: Users },
    { name: 'Analytics', path: '/analytics', icon: BarChart2 },
    { name: 'Community', path: '/community', icon: MessageSquare },
];

interface SidebarProps {
    forceExpanded?: boolean;
    onItemClick?: () => void;
    className?: string;
}

export const Sidebar = memo(function Sidebar({ forceExpanded = false, onItemClick, className }: SidebarProps) {
    return (
        <PageTransition
            className={twMerge(
                forceExpanded
                    ? "flex flex-col h-full min-h-0 z-20 shrink-0"
                    : "hidden lg:flex flex-col h-[100dvh] z-20 shrink-0",
                className
            )}
        >
            <motion.aside
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                className={twMerge(
                    clsx(
                        "flex-col glass-panel z-20 transition-[width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] overflow-hidden [contain:layout_style]",
                        forceExpanded
                            ? "flex w-full h-full min-h-0 my-0 ml-0 rounded-none border-none"
                            : "hidden lg:flex h-[calc(100dvh-2rem)] my-4 ml-4 rounded-3xl w-[82px] [@media(hover:hover)]:hover:w-64 group/sidebar"
                    ),
                    className
                )}
            >
                <NavLink
                    to="/"
                    onClick={onItemClick}
                    className={clsx(
                        "block shrink-0",
                        forceExpanded ? "py-3.5 px-3 mobile-landscape:py-2" : "py-6 px-4"
                    )}
                >
                    <div className={clsx(
                        "flex items-center w-full rounded-2xl overflow-hidden transition-[padding,background-color,border-color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
                        forceExpanded ? "h-10 mobile-landscape:h-9 pr-3" : "h-12 [@media(hover:hover)]:group-hover/sidebar:pr-4"
                    )}>
                        <CuboraBrand
                            className={clsx(forceExpanded ? "pl-1" : "pl-2")}
                            tileClassName="w-8 h-8 sm:w-8 sm:h-8"
                            wordmarkClassName={clsx(
                                "transition-opacity duration-200 overflow-hidden",
                                forceExpanded
                                    ? "opacity-100"
                                    : "opacity-0 [@media(hover:hover)]:group-hover/sidebar:opacity-100"
                            )}
                        />
                    </div>
                </NavLink>

                <nav className={clsx(
                    "flex-1 min-h-0 overflow-hidden",
                    forceExpanded
                        ? "px-3 py-1 flex flex-col gap-1 mobile-landscape:grid mobile-landscape:grid-cols-2 mobile-landscape:gap-1 mobile-landscape:content-start"
                        : "px-4 space-y-2 overflow-y-auto hide-scrollbar"
                )}>
                    {navItems.map((item) => (
                        <NavLink
                            key={item.name}
                            to={item.path}
                            onClick={onItemClick}
                            className={({ isActive }) => twMerge(
                                clsx(
                                    "flex items-center w-full rounded-2xl overflow-hidden transition-[padding,background-color,border-color,color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] font-medium text-sm group relative",
                                    forceExpanded
                                        ? "h-10 mobile-landscape:h-9 pr-3"
                                        : "h-11 [@media(hover:hover)]:group-hover/sidebar:pr-4",
                                    isActive
                                        ? "bg-primary/10 text-primary border border-primary/20 shadow-[0_2px_12px_-2px_var(--accent-glow-intense)]"
                                        : "text-slate-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5"
                                )
                            )}
                        >
                            {({ isActive }) => (
                                <>
                                    {isActive && (
                                        <span className="absolute left-0 top-1/3 bottom-1/3 w-1 rounded-r-md bg-gradient-to-b from-primary to-secondary shadow-[0_0_12px_var(--primary)]" />
                                    )}
                                    <div className={clsx(
                                        "shrink-0 flex items-center justify-center",
                                        forceExpanded ? "w-10" : "w-12"
                                    )}>
                                        <item.icon className={clsx(
                                            "shrink-0 transition-transform group-hover:scale-110 group-active:scale-95",
                                            forceExpanded ? "w-[18px] h-[18px]" : "w-5 h-5"
                                        )} />
                                    </div>
                                    <span className={clsx(
                                        "whitespace-nowrap transition-opacity duration-200 overflow-hidden",
                                        forceExpanded
                                            ? "opacity-100"
                                            : "opacity-0 [@media(hover:hover)]:group-hover/sidebar:opacity-100"
                                    )}>
                                        {item.name}
                                    </span>
                                </>
                            )}
                        </NavLink>
                    ))}
                </nav>

                <div className={clsx(
                    "mt-auto shrink-0",
                    forceExpanded ? "py-3 pb-safe px-3 mobile-landscape:py-2" : "py-4 px-4"
                )}>
                    <NavLink
                        to="/settings"
                        onClick={onItemClick}
                        className={({ isActive }) => twMerge(
                            clsx(
                                "flex items-center w-full rounded-2xl overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] font-medium text-sm group relative",
                                forceExpanded
                                    ? "h-10 mobile-landscape:h-9 pr-3"
                                    : "h-11 [@media(hover:hover)]:group-hover/sidebar:pr-4",
                                isActive
                                    ? "bg-black/5 dark:bg-white/10 text-slate-900 dark:text-white border border-black/10 dark:border-white/10"
                                    : "text-slate-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5"
                            )
                        )}
                    >
                        {({ isActive }) => (
                            <>
                                {isActive && (
                                    <span className="absolute left-0 top-1/3 bottom-1/3 w-1 rounded-r-md bg-gradient-to-b from-primary to-secondary shadow-[0_0_12px_var(--primary)]" />
                                )}
                                <div className={clsx(
                                    "shrink-0 flex items-center justify-center",
                                    forceExpanded ? "w-10" : "w-12"
                                )}>
                                    <Bolt className={clsx(
                                        "shrink-0 transition-transform group-hover:rotate-90",
                                        forceExpanded ? "w-[18px] h-[18px]" : "w-5 h-5"
                                    )} />
                                </div>
                                <span className={clsx(
                                    "whitespace-nowrap transition-opacity duration-200 overflow-hidden",
                                    forceExpanded
                                        ? "opacity-100"
                                        : "opacity-0 [@media(hover:hover)]:group-hover/sidebar:opacity-100"
                                )}>
                                    Settings
                                </span>
                            </>
                        )}
                    </NavLink>
                </div>
            </motion.aside>
        </PageTransition>
    );
});
