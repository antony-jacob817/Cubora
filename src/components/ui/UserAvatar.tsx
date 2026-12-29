import { useState, useEffect } from 'react';
import { clsx } from 'clsx';

export const DEFAULT_CUBORA_AVATAR = '/Avatars/Pixel Pal.png';

interface UserAvatarProps {
  src?: string | null;
  name?: string | null;
  alt?: string;
  className?: string;
  imgClassName?: string;
}

function getInitials(name?: string | null): string {
  const cleaned = String(name || 'Cuber').trim();
  if (!cleaned) return 'C';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export function UserAvatar({
  src,
  name,
  alt,
  className,
  imgClassName,
}: UserAvatarProps) {
  const initialSrc = src && src.trim() ? src.trim() : DEFAULT_CUBORA_AVATAR;
  const [stage, setStage] = useState<'primary' | 'preset' | 'initials'>(
    src && src.trim() ? 'primary' : 'preset'
  );

  useEffect(() => {
    setStage(src && src.trim() ? 'primary' : 'preset');
  }, [src]);

  if (stage === 'initials') {
    return (
      <div
        role="img"
        aria-label={alt || name || 'User avatar'}
        className={clsx(
          'flex items-center justify-center font-display font-bold text-primary theme-tint-bg select-none',
          className
        )}
      >
        <span className="text-[0.8em] leading-none">{getInitials(name)}</span>
      </div>
    );
  }

  const resolvedSrc = stage === 'primary' ? initialSrc : DEFAULT_CUBORA_AVATAR;

  return (
    <img
      src={resolvedSrc}
      alt={alt || name || 'User avatar'}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => {
        setStage((prev) => (prev === 'primary' ? 'preset' : 'initials'));
      }}
      className={clsx('object-cover', className, imgClassName)}
    />
  );
}
