import { useState } from 'react';
import { Briefcase } from 'lucide-react';
import { formatPersonName, formatPersonNameTyping } from '../utils/format';

interface ProfileSetupModalProps {
  open: boolean;
  onSaveProfile: (name: string) => void;
}

export function ProfileSetupModal({
  open,
  onSaveProfile,
}: ProfileSetupModalProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = formatPersonName(name);
    if (!clean) {
      setError('Please enter your name to continue.');
      return;
    }
    setName(clean);
    onSaveProfile(clean);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#F5F6F2] p-4 dark:bg-[#000000]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-setup-title"
    >
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-xl dark:border-[#2B3A1B] dark:bg-[#171F0D]">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#C6FF33] text-[#0A0F05]">
            <Briefcase className="h-5 w-5" strokeWidth={2.2} />
          </span>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              FieldMate Lite
            </h1>
            <p className="text-xs font-medium text-slate-500 dark:text-[#A5B09A]">
              Smart Field Sales &amp; EMI Management
            </p>
          </div>
        </div>

        <h2
          id="profile-setup-title"
          className="mt-6 text-lg font-bold text-slate-900 dark:text-white"
        >
          Set up your profile
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-[#A5B09A]">
          Enter your name to personalize this device. No login, password, or OTP required.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-700 dark:border-red-400/40 dark:bg-red-500/15 dark:text-red-300"
            >
              {error}
            </p>
          )}

          <div>
            <label
              htmlFor="setup-user-name"
              className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-[#DDE4D6]"
            >
              User Name
            </label>
            <input
              id="setup-user-name"
              type="text"
              autoFocus
              autoCapitalize="words"
              value={name}
              onChange={(e) => {
                setName(formatPersonNameTyping(e.target.value));
                if (error) setError('');
              }}
              onBlur={(e) => setName(formatPersonName(e.target.value))}
              placeholder="Enter your name"
              className="h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 text-[15px] text-slate-900 placeholder:text-slate-400 focus:border-lime-600 focus:outline-none dark:border-[#2F401E] dark:bg-[#101A08] dark:text-white dark:placeholder:text-[#6E7A63] dark:focus:border-[#C6FF33]"
              required
            />
          </div>

          <button
            type="submit"
            className="min-h-[48px] w-full rounded-2xl bg-[#C6FF33] text-sm font-bold text-[#0A0F05] transition-colors hover:bg-[#b8f028]"
          >
            Save Profile
          </button>
        </form>

        <p className="mt-6 text-center text-xs font-semibold tracking-wider text-lime-700 dark:text-[#C6FF33]">
          Developed by Eeswar_charan
        </p>
      </div>
    </div>
  );
}
