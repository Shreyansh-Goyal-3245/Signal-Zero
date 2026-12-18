import { getSupabaseConfig } from './supabaseConfig';
import { supabaseRpc, SupabaseNotConfiguredError } from './supabaseRpc';
import type { AccountMode, AccountProfile, CareerSaveData, PgLink } from '../types/game';

const TOKEN_KEY = 'signal_zero_account_token';

export interface AccountStatus {
  configured: boolean;
  mode: AccountMode;
  account: AccountProfile | null;
  pgLink: PgLink | null;
  busy: boolean;
  lastError: string | null;
}

type RpcResult = Record<string, any>;

function asProfile(v: any): AccountProfile | null {
  if (!v || typeof v !== 'object') return null;
  if (typeof v.id !== 'string') return null;
  return {
    id: v.id,
    username: String(v.username ?? ''),
    displayName: String(v.display_name ?? v.displayName ?? v.username ?? ''),
    avatar: String(v.avatar ?? ''),
  };
}

function asPgLink(v: any): PgLink | null {
  if (!v || typeof v !== 'object') return null;
  if (typeof v.pg_username_key !== 'string') return null;
  return {
    pgUsernameKey: v.pg_username_key,
    pgUsername: String(v.pg_username ?? ''),
    pgDisplayName: String(v.pg_display_name ?? v.pg_username ?? ''),
    pgAvatar: String(v.pg_avatar ?? ''),
    verified: Boolean(v.verified),
  };
}

function mergeBestiary(
  a: Record<string, any> | null | undefined,
  b: Record<string, any> | null | undefined
): Record<string, any> {
  const out: Record<string, any> = { ...(a ?? {}) };
  for (const [key, entry] of Object.entries(b ?? {})) {
    const existing = out[key];
    if (!existing || typeof existing !== 'object') {
      out[key] = entry;
      continue;
    }
    const merged: Record<string, any> = { ...existing };
    for (const [k, v] of Object.entries(entry)) {
      if (typeof v === 'number' && typeof merged[k] === 'number') {
        merged[k] = Math.max(merged[k], v);
      } else if (merged[k] === undefined) {
        merged[k] = v;
      }
    }
    out[key] = merged;
  }
  return out;
}

export function mergeCareerSaves(
  local: CareerSaveData | null | undefined,
  remote: CareerSaveData | null | undefined
): CareerSaveData | null {
  const l = local as any;
  const r = remote as any;
  if (!l && !r) return null;
  if (!l) return (remote as CareerSaveData) ?? null;
  if (!r) return (local as CareerSaveData) ?? null;

  const lProg = Number(l.highestShiftReached ?? l.currentShiftIndex ?? 0);
  const rProg = Number(r.highestShiftReached ?? r.currentShiftIndex ?? 0);
  const leader = rProg >= lProg ? r : l;
  const follower = rProg >= lProg ? l : r;

  const merged: any = { ...leader };
  merged.upgrades = { ...(leader.upgrades ?? {}) };
  for (const [k, v] of Object.entries(follower.upgrades ?? {})) {
    const lv = Number(v);
    if (Number.isFinite(lv) && Number.isFinite(Number(merged[k]))) {
      merged[k] = Math.max(Number(merged[k]), lv);
    } else if (merged[k] === undefined) {
      merged[k] = v;
    }
  }
  merged.unlockedTools = Array.from(
    new Set<string>([...(leader.unlockedTools ?? []), ...(follower.unlockedTools ?? [])])
  ) as any;
  merged.unlockedSpecials = Array.from(
    new Set<string>([...(leader.unlockedSpecials ?? []), ...(follower.unlockedSpecials ?? [])])
  ) as any;
  merged.bestiary = mergeBestiary(leader.bestiary, follower.bestiary);
  merged.pgUserId = leader.pgUserId ?? follower.pgUserId;
  merged.pgDisplayName = leader.pgDisplayName ?? follower.pgDisplayName;
  merged.pgAvatarUrl = leader.pgAvatarUrl ?? follower.pgAvatarUrl;
  return merged as CareerSaveData;
}

export class AccountService {
  private token: string | null = null;
  private account: AccountProfile | null = null;
  private pgLink: PgLink | null = null;
  private configured: boolean;
  private lastError: string | null = null;
  private busy = false;
  private listeners = new Set<(s: AccountStatus) => void>();

  constructor() {
    this.configured = getSupabaseConfig().configured;
  }

  subscribe(cb: (s: AccountStatus) => void): () => void {
    this.listeners.add(cb);
    cb(this.getStatus());
    return () => this.listeners.delete(cb);
  }

  getStatus(): AccountStatus {
    return {
      configured: this.configured,
      mode: !this.account ? 'local' : this.pgLink ? 'planet' : 'independent',
      account: this.account,
      pgLink: this.pgLink,
      busy: this.busy,
      lastError: this.lastError,
    };
  }

  private setToken(token: string | null): void {
    this.token = token;
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore storage failures */
    }
  }

  private setAccount(account: AccountProfile | null, pgLink: PgLink | null): void {
    this.account = account;
    this.pgLink = pgLink;
    this.lastError = null;
    this.notify();
  }

  private notify(): void {
    for (const cb of this.listeners) cb(this.getStatus());
  }

  private async requireConfigured(): Promise<void> {
    if (!this.configured) throw new SupabaseNotConfiguredError();
  }

  async init(): Promise<void> {
    this.token = (() => {
      try {
        return localStorage.getItem(TOKEN_KEY);
      } catch {
        return null;
      }
    })();
    if (!this.token) {
      this.notify();
      return;
    }
    try {
      const res = (await supabaseRpc<RpcResult>('signal_zero_me', {
        p_token: this.token,
      })) as RpcResult;
      this.setAccount(asProfile(res.account), asPgLink(res.pg_link));
    } catch {
      this.setToken(null);
      this.setAccount(null, null);
    }
    this.notify();
  }

  async signUp(
    username: string,
    password: string,
    displayName?: string,
    avatar?: string
  ): Promise<{ ok: boolean; error?: string }> {
    this.busy = true;
    this.lastError = null;
    try {
      await this.requireConfigured();
      const res = (await supabaseRpc<RpcResult>('signal_zero_signup', {
        p_username: username,
        p_password: password,
        p_display_name: displayName || null,
        p_avatar: avatar || '',
      })) as RpcResult;
      this.setToken(res.token);
      this.setAccount(asProfile(res.account), asPgLink(res.pg_link));
      return { ok: true };
    } catch (e) {
      this.lastError = e instanceof Error ? e.message : String(e);
      return { ok: false, error: this.lastError };
    } finally {
      this.busy = false;
      this.notify();
    }
  }

  async signIn(
    username: string,
    password: string
  ): Promise<{ ok: boolean; error?: string; save?: CareerSaveData | null }> {
    this.busy = true;
    this.lastError = null;
    try {
      await this.requireConfigured();
      const res = (await supabaseRpc<RpcResult>('signal_zero_login', {
        p_username: username,
        p_password: password,
      })) as RpcResult;
      this.setToken(res.token);
      this.setAccount(asProfile(res.account), asPgLink(res.pg_link));
      return { ok: true, save: (res.save as CareerSaveData) ?? null };
    } catch (e) {
      this.lastError = e instanceof Error ? e.message : String(e);
      return { ok: false, error: this.lastError };
    } finally {
      this.busy = false;
      this.notify();
    }
  }

  async linkPlanet(
    pgUsernameKey: string,
    pgPassword?: string
  ): Promise<{ ok: boolean; error?: string; pgLink?: PgLink | null }> {
    this.busy = true;
    this.lastError = null;
    try {
      await this.requireConfigured();
      if (!this.token) throw new Error('Not signed in');
      const res = (await supabaseRpc<RpcResult>('signal_zero_link_pg', {
        p_token: this.token,
        p_pg_username_key: pgUsernameKey,
        p_pg_password: pgPassword || null,
      })) as RpcResult;
      const link = asPgLink(res.pg_link);
      this.pgLink = link;
      this.notify();
      return { ok: true, pgLink: link };
    } catch (e) {
      this.lastError = e instanceof Error ? e.message : String(e);
      return { ok: false, error: this.lastError };
    } finally {
      this.busy = false;
      this.notify();
    }
  }

  async unlinkPlanet(): Promise<{ ok: boolean; error?: string }> {
    this.busy = true;
    this.lastError = null;
    try {
      await this.requireConfigured();
      if (!this.token) throw new Error('Not signed in');
      await supabaseRpc('signal_zero_unlink_pg', { p_token: this.token });
      this.pgLink = null;
      this.notify();
      return { ok: true };
    } catch (e) {
      this.lastError = e instanceof Error ? e.message : String(e);
      return { ok: false, error: this.lastError };
    } finally {
      this.busy = false;
      this.notify();
    }
  }

  async logout(): Promise<void> {
    try {
      if (this.token) {
        await supabaseRpc('signal_zero_logout', { p_token: this.token });
      }
    } catch {
      /* best effort */
    }
    this.setToken(null);
    this.setAccount(null, null);
  }

  async deleteAccount(): Promise<{ ok: boolean; error?: string }> {
    this.busy = true;
    this.lastError = null;
    try {
      await this.requireConfigured();
      if (!this.token) throw new Error('Not signed in');
      await supabaseRpc('signal_zero_delete_account', { p_token: this.token });
      this.setToken(null);
      this.setAccount(null, null);
      return { ok: true };
    } catch (e) {
      this.lastError = e instanceof Error ? e.message : String(e);
      return { ok: false, error: this.lastError };
    } finally {
      this.busy = false;
      this.notify();
    }
  }

  async updateProfile(displayName: string, avatar: string): Promise<{ ok: boolean; error?: string }> {
    this.busy = true;
    this.lastError = null;
    try {
      await this.requireConfigured();
      if (!this.token) throw new Error('Not signed in');
      await supabaseRpc('signal_zero_update_profile', {
        p_token: this.token,
        p_display_name: displayName,
        p_avatar: avatar,
      });
      if (this.account) {
        this.account = {
          ...this.account,
          displayName: displayName || this.account.username,
          avatar,
        };
      }
      this.notify();
      return { ok: true };
    } catch (e) {
      this.lastError = e instanceof Error ? e.message : String(e);
      return { ok: false, error: this.lastError };
    } finally {
      this.busy = false;
      this.notify();
    }
  }

  async loadRemoteSave(): Promise<CareerSaveData | null> {
    try {
      if (!this.token) return null;
      const res = (await supabaseRpc<RpcResult>('signal_zero_load_game', {
        p_token: this.token,
      })) as RpcResult;
      return (res.save as CareerSaveData) ?? null;
    } catch {
      return null;
    }
  }

  async saveRemoteSave(save: CareerSaveData): Promise<boolean> {
    try {
      if (!this.token) return false;
      await supabaseRpc('signal_zero_save_game', {
        p_token: this.token,
        p_save: save,
      });
      return true;
    } catch {
      return false;
    }
  }
}

export const accountService = new AccountService();
