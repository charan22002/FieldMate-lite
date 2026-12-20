import { getAvatarMeta } from '../types';

interface AvatarImageProps {
  avatarId?: string;
  className?: string;
  imgClassName?: string;
}

export function AvatarImage({
  avatarId,
  className = '',
  imgClassName = 'h-full w-full object-contain',
}: AvatarImageProps) {
  const meta = getAvatarMeta(avatarId);
  if (!meta) return null;

  const animations = [
    'monster-bounce',
    'monster-float',
    'monster-sway',
    'monster-hop',
    'monster-wiggle',
    'monster-bounce',
    'monster-float',
    'monster-wave',
    'monster-sway',
  ];

  const index = Math.max(0, meta.id ? 0 : 0);

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden ${className}`}
    >
      <img
        src={meta.src}
        alt={meta.label}
        draggable={false}
        className={`${imgClassName} ${animations[index]} `}
      />
    </span>
  );
}
