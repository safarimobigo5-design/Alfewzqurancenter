import { useState } from 'react';
import { ArrowRight, Eye, EyeOff, KeyRound, Link2, Lock, ShieldCheck } from 'lucide-react';
import { COPY } from '../i18n/translations';
import { api, ApiError } from '../lib/api';
import type { AuthStatus, Lang } from '../types/app';
import { BrandMark } from './BrandMark';

interface OwnerAuthGateProps {
  lang: Lang;
  onToggleLang: (lang: Lang) => void;
  authStatus: AuthStatus | null;
  onOwnerAuthed: (sessionToken: string) => void;
  onEnterStaffToken: (inviteToken: string) => void;
}

export function extractTokenFromInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const url = new URL(trimmed);
      const param = url.searchParams.get('c');
      if (param) return param.trim();
      const match = url.pathname.match(/\/c\/([^/?#]+)/);
      if (match?.[1]) return decodeURIComponent(match[1]).trim();
    }
  } catch {
    // Fall through to raw token handling
  }
  const queryMatch = trimmed.match(/[?&]c=([^&#]+)/);
  if (queryMatch?.[1]) return decodeURIComponent(queryMatch[1]).trim();
  return trimmed;
}

export function OwnerAuthGate({
  lang,
  onToggleLang,
  authStatus,
  onOwnerAuthed,
  onEnterStaffToken,
}: OwnerAuthGateProps) {
  const t = COPY[lang];
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [staffInput, setStaffInput] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isSetupMode = authStatus !== null && !authStatus.ownerPasscodeConfigured;

  async function handleOwnerSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (isSetupMode) {
      if (passcode.trim().length < 4) {
        setError(t.passcodeTooShort);
        return;
      }
      if (passcode.trim() !== confirmPasscode.trim()) {
        setError(t.passcodeMismatch);
        return;
      }
      setSubmitting(true);
      try {
        const res = await api.claimOwnerPasscode(passcode.trim());
        onOwnerAuthed(res.sessionToken);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Setup failed');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!passcode.trim()) return;
    setSubmitting(true);
    try {
      const res = await api.loginOwner(passcode.trim());
      onOwnerAuthed(res.sessionToken);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  }

  function handleStaffSubmit(e: React.FormEvent) {
    e.preventDefault();
    const token = extractTokenFromInput(staffInput);
    if (!token) return;
    onEnterStaffToken(token);
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <BrandMark className="w-8 h-8 shrink-0" />
            <div className="min-w-0">
              <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap truncate block">
                {t.brandName}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
            <button
              type="button"
              onClick={() => onToggleLang('am')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                lang === 'am'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              አማርኛ
            </button>
            <button
              type="button"
              onClick={() => onToggleLang('en')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                lang === 'en'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              English
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <section className="lg:col-span-5 flex flex-col justify-between bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
            <div>
              <p className="text-xs font-medium text-teal-700 mb-2">
                {t.ownerControlTitle}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance">
                {t.brandName}
              </h1>
              <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                {t.ownerSubtitle}
              </p>

              <div className="mt-6 pt-6 border-t border-slate-100 space-y-4">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {t.isolationSummaryDesc}
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <Link2 className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {t.staffRegistryDesc}
                  </p>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleStaffSubmit}
              className="mt-8 pt-6 border-t border-slate-200 space-y-3"
            >
              <label className="block text-xs font-medium text-slate-700">
                {t.controllerTokenBoxTitle}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={staffInput}
                  onChange={(e) => setStaffInput(e.target.value)}
                  placeholder={t.controllerTokenPlaceholder}
                  className="flex-1 min-w-0 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  {t.enterDirectly}
                </button>
              </div>
            </form>
          </section>

          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-center">
            {authStatus === null ? (
              <div className="py-12 text-center text-sm text-slate-500">
                Loading...
              </div>
            ) : (
              <form onSubmit={handleOwnerSubmit} className="space-y-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-teal-50 border border-teal-100 flex items-center justify-center shrink-0">
                    {isSetupMode ? (
                      <KeyRound className="w-5 h-5 text-teal-700" />
                    ) : (
                      <Lock className="w-5 h-5 text-teal-700" />
                    )}
                  </div>
                  <div>
                    <h2 className="font-display text-xl font-bold text-slate-900">
                      {isSetupMode ? t.setupPasscodeTitle : t.ownerLoginTitle}
                    </h2>
                    <p className="text-sm text-slate-500">
                      {isSetupMode ? t.setupPasscodeDesc : t.ownerLoginDesc}
                    </p>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="owner-passcode"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    {t.passcodeLabel}
                  </label>
                  <div className="relative">
                    <input
                      id="owner-passcode"
                      type={showPasscode ? 'text' : 'password'}
                      autoFocus
                      required
                      value={passcode}
                      onChange={(e) => setPasscode(e.target.value)}
                      className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                      placeholder={isSetupMode ? '1234' : '••••••'}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasscode((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                      aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                    >
                      {showPasscode ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {isSetupMode && (
                  <div>
                    <label
                      htmlFor="owner-passcode-confirm"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      {t.confirmPasscodeLabel}
                    </label>
                    <input
                      id="owner-passcode-confirm"
                      type={showPasscode ? 'text' : 'password'}
                      required
                      value={confirmPasscode}
                      onChange={(e) => setConfirmPasscode(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                      placeholder="1234"
                    />
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    className="px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors"
                >
                  <span>{isSetupMode ? t.setupAndEnter : t.loginBtn}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
