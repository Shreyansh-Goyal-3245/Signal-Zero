import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  HardDrive,
  Link2,
  LogIn,
  LogOut,
  Trash2,
  User,
  UserPlus,
  Wifi,
  X,
} from 'lucide-react';
import type {
  AccountMode,
  CareerSaveData,
  HUDStateSnapshot,
  PgLink,
} from '../types/game';

interface AccountModalProps {
  snap: HUDStateSnapshot;
  onClose: () => void;
  onSignUp: (u: string, p: string, d?: string, a?: string) => Promise<{ ok: boolean; error?: string } | undefined>;
  onSignIn: (u: string, p: string) => Promise<{ ok: boolean; error?: string; save?: CareerSaveData | null } | undefined>;
  onLinkPlanet: (key: string, pw?: string) => Promise<{ ok: boolean; error?: string; pgLink?: PgLink | null } | undefined>;
  onUnlinkPlanet: () => Promise<{ ok: boolean; error?: string } | undefined>;
  onUpdateProfile: (name: string, avatar: string) => Promise<{ ok: boolean; error?: string } | undefined>;
  onLogout: () => Promise<void | undefined>;
  onDelete: () => Promise<{ ok: boolean; error?: string } | undefined>;
  onUploadLocal: () => Promise<{ ok: boolean } | undefined>;
  onPreviewPlanet: (key: string) => Promise<{ ok: boolean; pg?: { pgUsernameKey: string; pgUsername: string; pgDisplayName: string; pgAvatar: string; role: string }; error?: string } | undefined>;
}

type Tab = 'guest' | 'independent' | 'planet';
type AuthMode = 'signin' | 'signup';

function modeLabel(mode: AccountMode): string {
  switch (mode) {
    case 'planet':
      return 'PLANET GAMES LINKED';
    case 'independent':
      return 'SIGNAL ZERO ACCOUNT';
    default:
      return 'GUEST / LOCAL';
  }
}

function modeColor(mode: AccountMode): string {
  switch (mode) {
    case 'planet':
      return 'text-[#ffb000]';
    case 'independent':
      return 'text-[#00e5ff]';
    default:
      return 'text-[#76a68a]';
  }
}

export function AccountModal({
  snap,
  onClose,
  onSignUp,
  onSignIn,
  onLinkPlanet,
  onUnlinkPlanet,
  onUpdateProfile,
  onLogout,
  onDelete,
  onUploadLocal,
  onPreviewPlanet,
}: AccountModalProps) {
  const [tab, setTab] = useState<Tab>('independent');
  const [authMode, setAuthMode] = useState<AuthMode>('signin');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [avatar, setAvatar] = useState('');
  const [pgKey, setPgKey] = useState('');
  const [pgPassword, setPgPassword] = useState('');
  const [showPgPassword, setShowPgPassword] = useState(false);
  const [preview, setPreview] = useState<{ ok: boolean; pg?: { pgDisplayName: string; pgUsername: string; role: string } } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [editName, setEditName] = useState('');
  const [editAvatar, setEditAvatar] = useState('');

  const signedIn = snap.account !== null;
  const mode: AccountMode = snap.accountMode;
  const pgLink: PgLink | null = snap.pgLink;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const run = useCallback(
    async (fn: () => Promise<{ ok: boolean; error?: string } | undefined>) => {
      setBusy(true);
      setError(null);
      setNotice(null);
      try {
        const res = await fn();
        if (!res) {
          setError('Engine unavailable');
          return { ok: false, error: 'Engine unavailable' };
        }
        if (!res.ok) setError(res.error ?? 'Something went wrong');
        return res;
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        return { ok: false, error: String(e) };
      } finally {
        setBusy(false);
      }
    },
    []
  );

  const handlePreview = useCallback(async () => {
    if (!pgKey.trim()) {
      setPreview(null);
      return;
    }
    const res = await onPreviewPlanet(pgKey.trim());
    setPreview(res && res.ok && res.pg ? { ok: true, pg: { pgDisplayName: res.pg.pgDisplayName, pgUsername: res.pg.pgUsername, role: res.pg.role } } : { ok: false });
  }, [onPreviewPlanet, pgKey]);

  const handleAuth = async () => {
    if (!username.trim()) {
      setError('Enter a username.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (authMode === 'signup') {
      await run(async () => {
        const res = await onSignUp(username.trim(), password, displayName.trim() || undefined, avatar.trim() || undefined);
        if (res && res.ok) {
          setPassword('');
          setNotice(`Account created. Welcome, ${displayName.trim() || username.trim()}.`);
        }
        return res;
      });
    } else {
      await run(async () => {
        const res = await onSignIn(username.trim(), password);
        if (res && res.ok) {
          setPassword('');
          setNotice('Signed in.');
        }
        return res;
      });
    }
  };

  const handleLinkPlanet = async () => {
    if (!pgKey.trim()) {
      setError('Enter your Planet Games username.');
      return;
    }
    await run(async () => {
      const res = await onLinkPlanet(pgKey.trim(), pgPassword || undefined);
      if (res && res.ok) {
        setNotice(res && res.pgLink?.verified ? 'Planet Games account linked & verified.' : 'Planet Games account linked (unverified).');
        setPgKey('');
        setPgPassword('');
        setPreview(null);
      }
      return res;
    });
  };

  const handleUnlink = async () => {
    await run(async () => {
      const res = await onUnlinkPlanet();
      if (res && res.ok) setNotice('Disconnected from Planet Games.');
      return res;
    });
  };

  const handleLogout = async () => {
    await run(async () => {
      await onLogout();
      setPassword('');
      setPgKey('');
      setPgPassword('');
      setPreview(null);
      setNotice('Signed out. You are now a guest.');
      return { ok: true };
    });
  };

  const handleDelete = async () => {
    await run(async () => {
      const res = await onDelete();
      if (res && res.ok) {
        setShowDeleteConfirm(false);
        setNotice('Account deleted. Your local saves were not modified.');
      }
      return res;
    });
  };

  const handleUpload = async () => {
    await run(async () => {
      const res = await onUploadLocal();
      if (res && res.ok) setNotice('Local save uploaded to your account.');
      return res;
    });
  };

  const handleUpdateProfile = async () => {
    await run(async () => {
      const res = await onUpdateProfile(editName, editAvatar);
      if (res && res.ok) setNotice('Profile updated.');
      return res;
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#030806]/92 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Account linking"
      data-testid="account-modal"
    >
      <div className="w-full max-w-2xl crt-panel-box p-5 md:p-6 my-auto max-h-[92vh] flex flex-col gap-4">
        <div className="flex items-start justify-between gap-4 border-b border-[#33ff88]/25 pb-3">
          <div>
            <div className="flex items-center gap-2 text-xs tracking-widest text-[#00e5ff]">
              <User className="w-3.5 h-3.5" />
              <span>STATION ACCESS / ACCOUNT LINKING</span>
            </div>
            <h2 className="mt-0.5 text-xl md:text-2xl tracking-wider text-[#33ff88] crt-glow-text">
              SIGNAL // ZERO ACCOUNT
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close account dialog"
            onClick={onClose}
            className="crt-btn w-9 h-9 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4 text-[#ffb000]" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className={`px-2 py-1 border border-[#33ff88]/30 ${modeColor(mode)}`}>
            {modeLabel(mode)}
          </span>
          {snap.accountConfigured ? (
            <span className="px-2 py-1 border border-[#33ff88]/30 text-[#33ff88] flex items-center gap-1">
              <Cloud className="w-3 h-3" /> CLOUD SYNC ONLINE
            </span>
          ) : (
            <span className="px-2 py-1 border border-[#ffb000]/40 text-[#ffb000] flex items-center gap-1">
              <CloudOff className="w-3 h-3" /> CLOUD SYNC OFFLINE
            </span>
          )}
          {signedIn && (
            <span className="px-2 py-1 border border-[#33ff88]/30 text-[#9ac2aa]">
              {pgLink ? 'LINKED TO PLANET GAMES' : 'LOCAL SAVES SYNCED TO ACCOUNT'}
            </span>
          )}
        </div>

        {!snap.accountConfigured && (
          <div className="border border-[#ffb000]/40 bg-[#0c0a04] p-3 text-xs text-[#ffcb7a] leading-relaxed">
            <div className="font-semibold mb-1 flex items-center gap-1.5">
              <CloudOff className="w-3.5 h-3.5" /> CLOUD ACCOUNTS NOT CONFIGURED
            </div>
            Set <span className="font-mono">VITE_SUPABASE_ANON_KEY</span> (and{' '}
            <span className="font-mono">VITE_SUPABASE_URL</span>) at build time to enable sign-in,
            independent accounts, and Planet Games linking. Guest and local play remain fully
            available, and existing local saves stay accessible.
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 border border-[#ff3b3b]/40 bg-[#0c0404] p-3 text-xs text-[#ff8a8a]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {notice && (
          <div className="flex items-start gap-2 border border-[#33ff88]/40 bg-[#040c08] p-3 text-xs text-[#8ff0b0]">
            <Check className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        {!signedIn && (
          <>
            <div className="flex gap-2">
              {(
                [
                  ['guest', 'Guest / Local'],
                  ['independent', 'Signal Zero Account'],
                  ['planet', 'Planet Games'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setTab(key);
                    setError(null);
                    setNotice(null);
                  }}
                  className={`crt-btn px-3 py-1.5 text-xs tracking-wider whitespace-nowrap ${
                    tab === key
                      ? 'text-[#030806] bg-[#33ff88]'
                      : 'text-[#9ac2aa]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {tab === 'guest' && (
              <div className="border border-[#33ff88]/20 bg-[#040c08] p-4 text-xs space-y-3">
                <div className="flex items-center gap-2 text-[#d7f5e3] font-semibold">
                  <HardDrive className="w-4 h-4 text-[#00e5ff]" /> CONTINUE AS GUEST
                </div>
                <p className="text-[#9ac2aa] leading-relaxed">
                  Play without registration. Progress, settings, unlocked tools, upgrades and
                  custom scenarios are saved locally in this browser and remain accessible.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setNotice('Continuing as guest. Local saves are preserved.');
                    onClose();
                  }}
                  className="crt-btn crt-btn-primary px-4 py-2 text-xs tracking-widest font-semibold"
                >
                  <HardDrive className="w-3.5 h-3.5" /> CONTINUE AS GUEST
                </button>
              </div>
            )}

            {tab === 'independent' && (
              <div className="border border-[#33ff88]/20 bg-[#040c08] p-4">
                <div className="flex items-center gap-2 text-sm text-[#d7f5e3] font-semibold mb-3">
                  {authMode === 'signin' ? <LogIn className="w-4 h-4 text-[#00e5ff]" /> : <UserPlus className="w-4 h-4 text-[#00e5ff]" />}
                  {authMode === 'signin' ? 'SIGN IN TO SIGNAL ZERO' : 'CREATE SIGNAL ZERO ACCOUNT'}
                </div>
                <p className="text-[11px] text-[#76a68a] mb-3 leading-relaxed">
                  An independent Signal Zero account, separate from Planet Games authentication.
                  Keeps your progress synced on this device and can be linked to a Planet Games
                  identity afterward.
                </p>
                <div className="flex gap-2 mb-3">
                  {(
                    [
                      ['signin', 'Sign In'],
                      ['signup', 'Create Account'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setAuthMode(key);
                        setError(null);
                      }}
                      className={`crt-btn px-3 py-1 text-xs tracking-wider ${authMode === key ? 'text-[#030806] bg-[#00e5ff]' : 'text-[#9ac2aa]'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-[#76a68a]">USERNAME</span>
                    <input
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      maxLength={32}
                      autoComplete="username"
                      className="bg-[#030806] border border-[#33ff88]/30 px-2.5 py-1.5 text-[#d7f5e3] tracking-wider"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[#76a68a]">PASSWORD</span>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      maxLength={128}
                      autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                      className="bg-[#030806] border border-[#33ff88]/30 px-2.5 py-1.5 text-[#d7f5e3] tracking-wider"
                    />
                  </label>
                  {authMode === 'signup' && (
                    <>
                      <label className="flex flex-col gap-1">
                        <span className="text-[#76a68a]">DISPLAY NAME (OPTIONAL)</span>
                        <input
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          maxLength={32}
                          className="bg-[#030806] border border-[#33ff88]/30 px-2.5 py-1.5 text-[#d7f5e3] tracking-wider"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-[#76a68a]">AVATAR / EMOJI (OPTIONAL)</span>
                        <input
                          value={avatar}
                          onChange={(e) => setAvatar(e.target.value)}
                          maxLength={32}
                          placeholder="🧭"
                          className="bg-[#030806] border border-[#33ff88]/30 px-2.5 py-1.5 text-[#d7f5e3] tracking-wider"
                        />
                      </label>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleAuth}
                  className="crt-btn crt-btn-primary mt-3 px-4 py-2 text-xs tracking-widest font-semibold flex items-center gap-1.5 disabled:opacity-50"
                >
                  {authMode === 'signin' ? <LogIn className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                  {authMode === 'signin' ? 'SIGN IN' : 'CREATE ACCOUNT'}
                </button>
              </div>
            )}

            {tab === 'planet' && (
              <div className="border border-[#ffb000]/25 bg-[#0c0a04] p-4 text-xs space-y-3">
                <div className="flex items-center gap-2 text-[#ffcb7a] font-semibold">
                  <Wifi className="w-4 h-4" /> PLANET GAMES ACCOUNT
                </div>
                <p className="text-[#9ac2aa] leading-relaxed">
                  Connecting a Planet Games account links your Signal Zero identity to your
                  Planet Games profile (display name and avatar). You must sign in to a Signal
                  Zero account first. Your existing local saves are preserved.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setTab('independent');
                    setAuthMode('signin');
                  }}
                  className="crt-btn px-4 py-2 text-xs tracking-widest text-[#00e5ff]"
                >
                  <LogIn className="w-3.5 h-3.5" /> SIGN IN TO CONNECT PLANET GAMES
                </button>
              </div>
            )}
          </>
        )}

        {signedIn && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3 border border-[#33ff88]/20 bg-[#05100b] p-3">
              <div className="w-10 h-10 rounded-sm border border-[#33ff88]/40 bg-[#030806] flex items-center justify-center text-xl shrink-0">
                {snap.account?.avatar || '🛰'}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold tracking-wider text-[#33ff88]">
                    {snap.account?.displayName || snap.account?.username}
                  </span>
                  <span className="text-xs text-[#76a68a]">@{snap.account?.username}</span>
                </div>
                <div className="text-[11px] text-[#9ac2aa] mt-0.5">
                  {mode === 'planet' && pgLink ? (
                    <>
                      Planet Games: <span className="text-[#ffb000]">{pgLink.pgDisplayName}</span>{' '}
                      ({pgLink.pgUsername}){' '}
                      {pgLink.verified ? (
                        <span className="text-[#33ff88] flex items-center gap-1 inline-flex">
                          <Check className="w-3 h-3" /> VERIFIED
                        </span>
                      ) : (
                        <span className="text-[#ffb000]">UNVERIFIED LINK</span>
                      )}
                    </>
                  ) : (
                    <>Independent Signal Zero account</>
                  )}
                </div>
              </div>
            </div>

            {pgLink ? (
              <div className="border border-[#ffb000]/30 bg-[#0c0a04] p-3 text-xs flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-[#ffcb7a]">
                  <Link2 className="w-4 h-4" />
                  <span>
                    Linked to Planet Games <span className="font-mono">{pgLink.pgUsernameKey}</span>
                  </span>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleUnlink}
                  className="crt-btn px-3 py-1.5 text-xs tracking-wider text-[#ff8a8a] flex items-center gap-1.5 disabled:opacity-50"
                >
                  <LogOut className="w-3.5 h-3.5" /> DISCONNECT PLANET GAMES
                </button>
              </div>
            ) : (
              <div className="border border-[#33ff88]/20 bg-[#040c08] p-3">
                <div className="flex items-center gap-2 text-sm text-[#d7f5e3] font-semibold mb-2">
                  <Link2 className="w-4 h-4 text-[#ffb000]" /> CONNECT PLANET GAMES
                </div>
                <p className="text-[11px] text-[#76a68a] mb-2 leading-relaxed">
                  Enter your Planet Games username (the handle from your Planet Games account).
                  Optionally provide your Planet Games password to verify the link.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 items-end">
                  <label className="flex flex-col gap-1">
                    <span className="text-[#76a68a]">PLANET GAMES USERNAME</span>
                    <input
                      value={pgKey}
                      onChange={(e) => {
                        setPgKey(e.target.value);
                        setPreview(null);
                      }}
                      onBlur={handlePreview}
                      maxLength={32}
                      placeholder="e.g. shreyansh"
                      className="bg-[#030806] border border-[#ffb000]/30 px-2.5 py-1.5 text-[#ffcb7a] tracking-wider"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[#76a68a]">PG PASSWORD (OPTIONAL, TO VERIFY)</span>
                    <div className="flex items-center gap-1">
                      <input
                        type={showPgPassword ? 'text' : 'password'}
                        value={pgPassword}
                        onChange={(e) => setPgPassword(e.target.value)}
                        maxLength={128}
                        autoComplete="current-password"
                        className="bg-[#030806] border border-[#ffb000]/30 px-2.5 py-1.5 text-[#ffcb7a] tracking-wider flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPgPassword((v) => !v)}
                        className="crt-btn w-8 h-8 flex items-center justify-center shrink-0"
                        aria-label="Toggle password visibility"
                      >
                        {showPgPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </label>
                  <button
                    type="button"
                    disabled={busy || !pgKey.trim()}
                    onClick={handleLinkPlanet}
                    className="crt-btn crt-btn-primary px-4 py-2 text-xs tracking-widest font-semibold flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50 h-[34px]"
                  >
                    <Link2 className="w-3.5 h-3.5" /> CONNECT
                  </button>
                </div>
                {preview && (
                  <div className={`mt-2 text-[11px] ${preview.ok ? 'text-[#33ff88]' : 'text-[#ff8a8a]'}`}>
                    {preview.ok && preview.pg ? (
                      <>
                        Found Planet Games account <span className="font-mono">{preview.pg.pgUsername}</span> —{' '}
                        {preview.pg.pgDisplayName} (role: {preview.pg.role})
                      </>
                    ) : (
                      'No Planet Games account found with that username.'
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="border border-[#33ff88]/20 bg-[#040c08] p-3">
                <div className="text-xs text-[#d7f5e3] font-semibold mb-2 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#00e5ff]" /> PROFILE
                </div>
                <div className="flex flex-col gap-2">
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Display name"
                    maxLength={32}
                    className="bg-[#030806] border border-[#33ff88]/30 px-2.5 py-1.5 text-[#d7f5e3] tracking-wider"
                  />
                  <input
                    value={editAvatar}
                    onChange={(e) => setEditAvatar(e.target.value)}
                    placeholder="Avatar emoji"
                    maxLength={32}
                    className="bg-[#030806] border border-[#33ff88]/30 px-2.5 py-1.5 text-[#d7f5e3] tracking-wider"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleUpdateProfile}
                    className="crt-btn px-3 py-1.5 text-xs tracking-wider text-[#00e5ff] disabled:opacity-50"
                  >
                    UPDATE PROFILE
                  </button>
                </div>
              </div>

              <div className="border border-[#33ff88]/20 bg-[#040c08] p-3 flex flex-col gap-2">
                <div className="text-xs text-[#d7f5e3] font-semibold flex items-center gap-1.5">
                  <Cloud className="w-3.5 h-3.5 text-[#33ff88]" /> DATA / SESSION
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleUpload}
                  className="crt-btn px-3 py-1.5 text-xs tracking-wider text-[#33ff88] disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Cloud className="w-3.5 h-3.5" /> UPLOAD LOCAL SAVE TO ACCOUNT
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleLogout}
                  className="crt-btn px-3 py-1.5 text-xs tracking-wider text-[#ffb000] disabled:opacity-50 flex items-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" /> SIGN OUT (KEEP LOCAL SAVE)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setShowDeleteConfirm((v) => !v)}
                  className="crt-btn px-3 py-1.5 text-xs tracking-wider text-[#ff8a8a] disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" /> DELETE ACCOUNT
                </button>
              </div>
            </div>

            {showDeleteConfirm && (
              <div className="border border-[#ff3b3b]/40 bg-[#0c0404] p-3 text-xs text-[#ff8a8a] space-y-2">
                <div className="flex items-center gap-2 font-semibold">
                  <Trash2 className="w-4 h-4" /> DELETE SIGNAL ZERO ACCOUNT?
                </div>
                <p>
                  This removes your cloud account and synced saves from the server. Your
                  browser-local save is not deleted. This cannot be undone.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleDelete}
                    className="crt-btn px-3 py-1.5 text-xs tracking-wider text-[#ff3b3b] border border-[#ff3b3b]/50 disabled:opacity-50"
                  >
                    CONFIRM DELETE
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(false)}
                    className="crt-btn px-3 py-1.5 text-xs tracking-wider text-[#9ac2aa]"
                  >
                    CANCEL
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="border-t border-[#33ff88]/20 pt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#76a68a]">
          <span>
            Guest play never leaves this device. Signing in only syncs progress; it does not replace
            your local save.
          </span>
          <span className="flex items-center gap-1">
            <Wifi className="w-3 h-3" /> Planet Games link is optional and reversible
          </span>
        </div>
      </div>
    </div>
  );
}
