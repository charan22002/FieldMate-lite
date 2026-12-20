import { getAvatarMeta } from '../types';

interface AvatarImageProps {
  avatarId?: string;
  className?: string;
  imgClassName?: string;
}

const avatarAnimations: Record<string, string> = {
  monster_1: 'avatar-bounce',
  monster_2: 'avatar-float',
  monster_3: 'avatar-wave',
  monster_4: 'avatar-sway',
  monster_5: 'avatar-hop',
  monster_6: 'avatar-wiggle',
  monster_7: 'avatar-bounce',
  monster_8: 'avatar-float',
  monster_9: 'avatar-wave',
};

export function AvatarImage({
  avatarId,
  className = '',
  imgClassName = 'h-full w-full object-contain',
}: AvatarImageProps) {
  const meta = getAvatarMeta(avatarId);
  if (!meta) return null;

  return (
    <span className={`inline-flex shrink-0 items-center justify-center overflow-hidden ${className}`}>
      <img
        src={meta.src}
        alt={meta.label}
        draggable={false}
        className={`${imgClassName} ${avatarAnimations[meta.id] || 'avatar-bounce'}`}
      />
    </span>
  );
}
