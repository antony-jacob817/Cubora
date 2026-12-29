import React from 'react';
import { createPortal } from 'react-dom';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { motion, AnimatePresence } from 'framer-motion';

function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

interface ModalProps {
    isOpen: boolean;
    onClose: () => void;
    children: React.ReactNode;
    className?: string;
}

export const Modal: React.FC<ModalProps> = ({ isOpen, onClose, children, className }) => {
    const content = (
        <AnimatePresence mode="wait">
            {isOpen && (
                <motion.div
                    key="modal-wrapper"
                    className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 mobile-landscape:px-safe mobile-landscape:py-2"
                >
                    {/* Full-viewport fading backdrop blurring the entire page including sidebar */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="fixed inset-0 bg-[#DCDFE2]/75 dark:bg-[#0B0C10]/75 backdrop-blur-md"
                        onClick={onClose}
                    />

                    {/* Spring-simulated elastic modal window */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 16 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 16 }}
                        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                        className={cn(
                            "glass-panel p-5 sm:p-8 w-[calc(100vw-1rem)] sm:w-full max-w-md relative z-10 shadow-2xl overflow-hidden",
                            "max-h-[92dvh] mobile-landscape:h-[94dvh] mobile-landscape:max-h-[94dvh] overflow-y-auto hide-scrollbar",
                            "border-slate-200/50 dark:border-white/10",
                            className
                        )}
                    >
                        {children}
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );

    if (typeof document === 'undefined') return null;
    return createPortal(content, document.body);
};
