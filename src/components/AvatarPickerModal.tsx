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
    onSave('');
    onClose();
  };

  return (
    <>
      <style>{`
        @keyframes monsterFloat {
          0%, 100% { transform: translateY(0) rotate(0deg); }
          50% { transform: translateY(-7px) rotate(2deg); }
        }

        @keyframes monsterWave {
          0%, 85%, 100% { transform: rotate(0deg); }
          90% { transform: rotate(-7deg); }
          95% { transform: rotate(7deg); }
        }

        @keyframes monsterBlink {
          0%, 45%, 48%, 100% { filter: brightness(1); }
          46%, 47% { filter: brightness(0.82); }
        }

        @keyframes hiBubble {
          0%, 65%, 100% {
            opacity: 0;
            transform: translateY(5px) scale(.8);
          }
          72%, 88% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        .monster-card {
          animation: monsterFloat 2.8s ease-in-out infinite,
                     monsterBlink 4.5s ease-in-out infinite;
        }

        .monster-card:nth-child(3n) {
          animation-delay: .5s, 1.2s;
        }

        .monster-card:nth-child(3n + 1) {
          animation-delay: 1s, 2s;
        }

        .monster-wave {
          animation: monsterWave 3.5s ease-in-out infinite;
        }

        .monster-hi {
          animation: hiBubble 5s ease-in-out infinite;
        }

        @media (prefers-reduced-motion: reduce) {
          .monster-card, .monster-wave, .monster-hi {
            animation: none !important;
          }
        }
      `}</style>

      <div
        className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose Your Avatar"
          onClick={(e) => e.stopPropagation()}
          className="relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-[30px] bg-white p-5 pb-7 shadow-2xl dark:bg-[#111827] sm:rounded-[30px]"
        >
          <div className="mx-auto mb-5 h-1.5 w-16 rounded-full bg-slate-300 dark:bg-slate-600" />

          <div className="mb-5 flex items-start justify-between">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                Choose Your Avatar
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Optional — pick one of your 9 monster avatars.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close"
            >
              <X size={23} />
            </button>
          </div>

          <div className="mb-6 flex items-center gap-4 rounded-3xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-[3px] border-[#84CC16] bg-white p-1">
              {selectedMeta ? (
                <img
                  src={selectedMeta.src}
                  alt={selectedMeta.label}
                  className="monster-wave h-full w-full object-contain"
                />
              ) : (
                <User className="m-auto h-full w-full p-4 text-slate-400" />
              )}
            </div>

            <div className="min-w-0">
              <p className="font-bold text-slate-900 dark:text-white">
                Hello, {displayName}!
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {selectedMeta?.label || 'Choose your monster friend'}
              </p>
              <span className="mt-1 inline-block text-xs font-semibold text-lime-600">
                Your friendly companion 👋
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {MONSTER_AVATARS.map((avatar, index) => {
              const isSelected = selected === avatar.id;

              return (
                <button
                  key={avatar.id}
                  type="button"
                  onClick={() => setSelected(avatar.id)}
                  aria-label={`Select ${avatar.label}`}
                  aria-pressed={isSelected}
                  className={`monster-card relative flex aspect-square flex-col items-center justify-center overflow-hidden rounded-3xl border-2 bg-slate-50 p-3 transition-all duration-300 dark:bg-slate-800 ${
                    isSelected
                      ? 'border-[#84CC16] bg-lime-50 shadow-lg shadow-lime-200 dark:bg-lime-900/20'
                      : 'border-slate-200 hover:border-lime-400 dark:border-slate-700'
                  }`}
                  style={{
                    animationDelay: `${index * 0.35}s`,
                  }}
                >
                  <span
                    className="monster-hi pointer-events-none absolute right-1 top-1 rounded-full bg-[#C6FF33] px-2 py-1 text-[10px] font-black text-slate-900 shadow"
                    style={{ animationDelay: `${index * 0.7}s` }}
                  >
                    Hi! 👋
                  </span>

                  <img
                    src={avatar.src}
                    alt={avatar.label}
                    draggable={false}
                    className="monster-wave h-[78%] w-full object-contain"
                    style={{
                      animationDelay: `${index * 0.25}s`,
                    }}
                  />

                  <span className="mt-1 max-w-full truncate text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                    {avatar.label}
                  </span>

                  {isSelected && (
                    <span className="absolute bottom-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#C6FF33] text-slate-900 shadow">
                      <Check size={15} strokeWidth={3} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-200 pt-5 dark:border-slate-700">
            <button
              type="button"
              onClick={onClose}
              className="rounded-2xl border border-slate-300 py-4 font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-600 dark:text-white dark:hover:bg-slate-800"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleSave}
              className="rounded-2xl bg-[#C6FF33] py-4 font-bold text-slate-900 shadow-sm transition hover:brightness-95 active:scale-95"
            >
              Save Avatar
            </button>
          </div>

          <button
            type="button"
            onClick={handleRemove}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-red-200 bg-red-50 py-3 font-semibold text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400"
          >
            <Trash2 size={17} />
            Remove Avatar
          </button>
        </div>
      </div>
    </>
  );
}
