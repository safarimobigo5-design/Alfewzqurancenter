import { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { AlfewzPortal } from './components/AlfewzPortal';
import { BrandMark } from './components/BrandMark';
import { OwnerAuthGate } from './components/OwnerAuthGate';
import { COPY } from './i18n/translations';
import { api, ApiError } from './lib/api';
import type { AuthStatus, Lang, StaffMember } from './types/app';

function getInitialInviteToken(): string | null {
  const params = new URLSearchParams(window.location.search);
  const queryToken = params.get('c')?.trim();
  if (queryToken) return queryToken;

  const pathMatch = window.location.pathname.match(/^\/c\/([^/?#]+)/);
  if (pathMatch?.[1]) return decodeURIComponent(pathMatch[1]).trim();

  return null;
}

export default function App() {
  const [lang, setLang] = useState<Lang>('am');
  const [inviteToken, setInviteToken] = useState<string | null>(() =>
    getInitialInviteToken(),
  );
  const [staffSessionToken, setStaffSessionToken] = useState<string | null>(null);
  const [staffProfile, setStaffProfile] = useState<StaffMember | null>(null);
  const [staffError, setStaffError] = useState<string>('');
  const [loadingStaffEntry, setLoadingStaffEntry] = useState<boolean>(() =>
    Boolean(getInitialInviteToken()),
  );

  const [ownerSessionToken, setOwnerSessionToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);

  useEffect(() => {
    api
      .getAuthStatus()
      .then(setAuthStatus)
      .catch(() => {
        setAuthStatus({ ownerPasscodeConfigured: false });
      });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setInviteToken(getInitialInviteToken());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!inviteToken) {
      setStaffSessionToken(null);
      setStaffProfile(null);
      setStaffError('');
      setLoadingStaffEntry(false);
      return;
    }

    let cancelled = false;
    setLoadingStaffEntry(true);
    setStaffError('');
    api
      .enterStaff(inviteToken)
      .then((res) => {
        if (cancelled) return;
        setStaffSessionToken(res.sessionToken);
        setStaffProfile(res.staff);
      })
      .catch((err) => {
        if (cancelled) return;
        setStaffSessionToken(null);
        setStaffProfile(null);
        setStaffError(
          err instanceof ApiError ? err.message : COPY[lang].invalidLinkDesc,
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingStaffEntry(false);
      });

    return () => {
      cancelled = true;
    };
  }, [inviteToken, lang]);

  function navigateToStaffToken(token: string) {
    const nextUrl = `/?c=${encodeURIComponent(token)}`;
    window.history.pushState({}, '', nextUrl);
    setInviteToken(token);
  }

  async function exitStaffPortal() {
    if (staffSessionToken) {
      await api.logout(staffSessionToken).catch(() => {});
    }
    window.history.pushState({}, '', '/');
    setInviteToken(null);
    setStaffSessionToken(null);
    setStaffProfile(null);
    api
      .getAuthStatus()
      .then(setAuthStatus)
      .catch(() => {});
  }

  async function handleOwnerLogout() {
    if (ownerSessionToken) {
      await api.logout(ownerSessionToken).catch(() => {});
    }
    setOwnerSessionToken(null);
    api
      .getAuthStatus()
      .then(setAuthStatus)
      .catch(() => {});
  }

  const t = COPY[lang];

  if (inviteToken) {
    if (loadingStaffEntry) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="text-sm text-slate-500">Loading Alfewz Quran Center workspace...</div>
        </div>
      );
    }

    if (staffError || !staffSessionToken || !staffProfile) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 sm:p-8 text-center space-y-4">
            <div className="flex justify-center">
              <BrandMark className="w-10 h-10" />
            </div>
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-rose-50 text-rose-700">
              <AlertCircle className="w-5 h-5" />
            </div>
            <h1 className="font-display text-lg font-bold text-slate-900">
              {t.invalidLinkTitle}
            </h1>
            <p className="text-sm text-slate-600">{staffError || t.invalidLinkDesc}</p>
            <button
              type="button"
              onClick={exitStaffPortal}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t.backToHome}</span>
            </button>
          </div>
        </div>
      );
    }

    return (
      <AlfewzPortal
        sessionToken={staffSessionToken}
        actorRole={staffProfile.role}
        staffProfile={staffProfile}
        lang={lang}
        onToggleLang={setLang}
        onLogout={exitStaffPortal}
        onPreviewStaffLink={navigateToStaffToken}
      />
    );
  }

  if (ownerSessionToken) {
    return (
      <AlfewzPortal
        sessionToken={ownerSessionToken}
        actorRole="owner"
        staffProfile={null}
        lang={lang}
        onToggleLang={setLang}
        onLogout={handleOwnerLogout}
        onPreviewStaffLink={navigateToStaffToken}
      />
    );
  }

  return (
    <OwnerAuthGate
      lang={lang}
      onToggleLang={setLang}
      authStatus={authStatus}
      onOwnerAuthed={(tok) => setOwnerSessionToken(tok)}
      onEnterStaffToken={navigateToStaffToken}
    />
  );
}
