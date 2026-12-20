import { useEffect, useState } from 'react';
import { Check, Trash2, User, X } from 'lucide-react';
import { MONSTER_AVATARS, getAvatarMeta } from '../types';

interface AvatarPickerModalProps {
  open: boolean;
  currentAvatar: string;
  userName?: string;
  onSave: (avatar: string) => void;
  onClose: () => void;
}

export function AvatarPickerModal({
  open,
  currentAvatar,
  userName = '',
  onSave,
  onClose,
}: AvatarPickerModalProps) {
  const [selected, setSelected] = useState(currentAvatar);

  useEffect(() => {
    if (!open) return;
    setSelected(currentAvatar);
  }, [open, currentAvatar]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const selectedMeta = getAvatarMeta(selected);
  const displayName = userName.trim() || 'Your Profile';

  const handleSave = () => {
    onSave(selected);
    onClose();
