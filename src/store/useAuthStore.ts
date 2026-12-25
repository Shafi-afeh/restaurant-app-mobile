// Auth state — Zustand + persisted session (AsyncStorage, works on web too).
// Registered accounts live in Supabase via the sync server (/api/auth/*);
// when the server is down they fall back to an AsyncStorage list.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { create } from 'zustand';

import { findAccount, type AuthUser } from '../data/users';
import { remoteSync } from '../services/remoteSync';

const SESSION_KEY = '@foodrescue:session_v1';
const REGISTERED_KEY = '@foodrescue:registered_v1';
const FAKE_LATENCY_MS = 550;
const AUTH_TIMEOUT_MS = 3000;

export type LoginResult = { ok: true; user: AuthUser } | { ok: false; error: string };

interface LocalAccount extends AuthUser {
  password_hash: string;
}

interface AuthState {
  user: AuthUser | null;
  hydrated: boolean;
  isAuthenticating: boolean;
  hydrate: () => Promise<void>;
  login: (email: string, password: string) => Promise<LoginResult>;
  register: (name: string, email: string, password: string) => Promise<LoginResult>;
  logout: () => Promise<void>;
}

async function hashLocal(password: string, salt: string): Promise<string> {
  return `${salt}:${await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, salt + password)}`;
}

async function readLocalAccounts(): Promise<LocalAccount[]> {
  try {
    const json = await AsyncStorage.getItem(REGISTERED_KEY);
    return json ? (JSON.parse(json) as LocalAccount[]) : [];
  } catch {
    return [];
  }
}

async function serverAuth(path: string, body: object): Promise<{ status: number; data: any }> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), AUTH_TIMEOUT_MS);
  try {
    const res = await fetch(`${remoteSync.serverUrl()}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    return { status: res.status, data: await res.json().catch(() => ({})) };
  } finally {
    clearTimeout(t);
  }
}

// Incremented on every login/logout — lets an in-flight hydrate() tell that
// its AsyncStorage read is stale and must not overwrite the live session.
let sessionEpoch = 0;

export const useAuthStore = create<AuthState>((set, get) => {
  const setSession = (user: AuthUser): LoginResult => {
    sessionEpoch++;
    set({ user });
    AsyncStorage.setItem(SESSION_KEY, JSON.stringify(user)).catch((error) =>
      console.warn('[Auth] Failed to persist session:', error),
    );
    return { ok: true, user };
  };

  return {
    user: null,
    hydrated: false,
    isAuthenticating: false,

    hydrate: async () => {
      const epoch = sessionEpoch;
      try {
        const json = await AsyncStorage.getItem(SESSION_KEY);
        // A login/logout ran while we were reading — do not clobber it.
        if (epoch !== sessionEpoch || get().user) return;
        if (json) {
          set({ user: JSON.parse(json) as AuthUser, hydrated: true });
          return;
        }
      } catch (error) {
        console.warn('[Auth] Failed to restore session:', error);
      }
      if (epoch !== sessionEpoch || get().hydrated) return;
      set({ hydrated: true });
    },

    login: async (email, password) => {
      set({ isAuthenticating: true });
      try {
        await new Promise((resolve) => setTimeout(resolve, FAKE_LATENCY_MS));
        const normalized = email.trim().toLowerCase();

        // 1. Demo accounts (always work, also offline)
        const account = findAccount(normalized);
        if (account) {
          if (account.password !== password) {
            return { ok: false, error: 'Incorrect password. Try again or tap a demo account.' };
          }
          const { password: _password, hint: _hint, ...user } = account;
          return setSession(user);
        }

        // 2. Registered on this device (offline fallback)
        const local = (await readLocalAccounts()).find((a) => a.email === normalized);
        if (local) {
          const [salt] = local.password_hash.split(':');
          if ((await hashLocal(password, salt)) === local.password_hash) {
            const { password_hash: _hash, ...user } = local;
            return setSession(user);
          }
          return { ok: false, error: 'Incorrect password.' };
        }

        // 3. Cloud accounts via the sync server (Supabase users table)
        try {
          const { status, data } = await serverAuth('/api/auth/login', { email: normalized, password });
          if (status === 200 && data?.id) return setSession(data as AuthUser);
          if (status === 401) return { ok: false, error: 'No account found for this email.' };
        } catch {
          // server unreachable → fall through to the generic error
        }
        return { ok: false, error: 'No account found for this email.' };
      } finally {
        set({ isAuthenticating: false });
      }
    },

    register: async (name, email, password) => {
      set({ isAuthenticating: true });
      try {
        const normalized = email.trim().toLowerCase();
        const trimmedName = name.trim();
        if (!trimmedName) return { ok: false, error: 'Enter your name.' };
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
          return { ok: false, error: 'Enter a valid email address.' };
        }
        if (password.length < 4) return { ok: false, error: 'Password must be at least 4 characters.' };
        if (findAccount(normalized)) return { ok: false, error: 'This email is already registered.' };

        // 1. Cloud registration via the sync server → Supabase users table
        try {
          const { status, data } = await serverAuth('/api/auth/register', {
            name: trimmedName,
            email: normalized,
            password,
          });
          if (status === 201 && data?.id) return setSession(data as AuthUser);
          if (status === 409) return { ok: false, error: data.error || 'Email already registered.' };
          if (status === 400) return { ok: false, error: data.error || 'Invalid details.' };
          // 503 → users table missing or DB off → fall back to local
        } catch {
          // server unreachable → local fallback
        }

        // 2. Local registration (AsyncStorage) — works without the server
        const locals = await readLocalAccounts();
        if (locals.some((a) => a.email === normalized)) {
          return { ok: false, error: 'This email is already registered.' };
        }
        const salt = Math.random().toString(36).slice(2, 12);
        const user: LocalAccount = {
          id: `u_local_${Date.now().toString(36)}`,
          name: trimmedName,
          email: normalized,
          role: 'customer',
          title: 'Community Member',
          password_hash: await hashLocal(password, salt),
        };
        await AsyncStorage.setItem(REGISTERED_KEY, JSON.stringify([user, ...locals]));
        const { password_hash: _hash, ...safeUser } = user;
        return setSession(safeUser);
      } finally {
        set({ isAuthenticating: false });
      }
    },

    logout: async () => {
      sessionEpoch++;
      set({ user: null });
      try {
        await AsyncStorage.removeItem(SESSION_KEY);
      } catch (error) {
        console.warn('[Auth] Failed to clear session:', error);
      }
    },
  };
});
