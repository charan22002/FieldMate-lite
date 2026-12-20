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

  return (
    <span className={`inline-flex shrink-0 items-center justify-center overflow-hidden ${className}`}>
      <img
        src={meta.src}
        alt={meta.label}
        draggable={false}
        className={imgClassName}
      />
    </span>
  );
}
