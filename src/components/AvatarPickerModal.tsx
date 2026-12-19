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
  };

  const handleRemove = () => {
    setSelected('');
    onSave('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4 dark:bg-black/85"
      role="dialog"
      aria-modal="true"
      aria-labelledby="avatar-picker-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-md flex-col rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl transition-all duration-200 sm:rounded-3xl sm:p-6 dark:border-[#2B3A1B] dark:bg-[#171F0D]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-[#3A4D26]" />

        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="avatar-picker-title"
              className="text-lg font-bold text-slate-900 dark:text-white"
            >
              Choose Your Avatar
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#A5B09A]">
              Optional — pick one of your 9 monster avatars.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close avatar picker"
            className="-mr-1.5 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-[#A5B09A] dark:hover:bg-[#101A08] dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Live Selected Avatar Preview */}
        <div className="mt-4 flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-[#263318] dark:bg-[#101A08]">
          <div
            className={`flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 p-1 transition-all duration-200 ${
              selectedMeta
                ? 'border-[#84CC16] bg-white shadow-md shadow-[#C6FF33]/20 dark:border-[#C6FF33] dark:bg-[#1A2610]'
                : 'border-dashed border-slate-300 bg-white text-slate-400 dark:border-[#3A4D26] dark:bg-[#171F0D] dark:text-[#6E7A63]'
            }`}
          >
            {selectedMeta ? (
              <img
                src={selectedMeta.src}
                alt={selectedMeta.label}
                draggable={false}
                className="h-full w-full object-contain"
              />
            ) : (
              <User className="h-6 w-6" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
              Hello, {displayName}!
            </p>
            <p className="text-xs text-slate-500 dark:text-[#A5B09A]">
              {selectedMeta ? selectedMeta.label : 'No avatar selected (Default)'}
            </p>
          </div>
        </div>

        {/* 3 x 3 Monster Avatar Grid */}
        <div className="mt-4 overflow-y-auto pr-0.5">
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            {MONSTER_AVATARS.map((avatar) => {
              const isSelected = selected === avatar.id;
              return (
                <button
                  key={avatar.id}
                  type="button"
                  onClick={() => setSelected(avatar.id)}
                  aria-label={avatar.label}
                  aria-pressed={isSelected}
                  className={`group relative flex aspect-square items-center justify-center overflow-hidden rounded-2xl border-2 p-2 transition-all duration-200 active:scale-95 ${
                    isSelected
                      ? 'scale-[1.03] border-[#84CC16] bg-[#ECFCCB] shadow-lg shadow-[#C6FF33]/20 ring-2 ring-[#C6FF33]/40 dark:border-[#C6FF33] dark:bg-[#1E2E10]'
                      : 'border-slate-200 bg-slate-50 hover:border-lime-400 hover:bg-lime-50/70 dark:border-[#2B3A1B] dark:bg-[#101A08] dark:hover:border-[#C6FF33]/60 dark:hover:bg-[#1A280D]'
                  }`}
                >
                  <img
                    src={avatar.src}
                    alt={avatar.label}
                    draggable={false}
                    className={`h-full w-full object-contain transition-transform duration-200 ${
                      isSelected ? 'scale-105' : 'group-hover:scale-105'
                    }`}
                  />
                  {isSelected && (
                    <span
                      aria-hidden="true"
                      className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#C6FF33] text-[#0A0F05] shadow-sm"
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        <div className="mt-5 space-y-2 border-t border-slate-200 pt-4 dark:border-[#263318]">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] rounded-2xl border border-slate-300 bg-slate-50 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-[#2F401E] dark:bg-[#101A08] dark:text-white dark:hover:bg-[#1F2C12]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="min-h-[46px] rounded-2xl bg-[#C6FF33] text-sm font-bold text-[#0A0F05] transition-colors hover:bg-[#b8f028]"
            >
              Save Avatar
            </button>
          </div>
          {(currentAvatar || selected) && (
            <button
              type="button"
              onClick={handleRemove}
              className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 dark:border-red-400/30 dark:bg-red-500/10 dark:text-red-300 dark:hover:bg-red-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove Avatar
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
