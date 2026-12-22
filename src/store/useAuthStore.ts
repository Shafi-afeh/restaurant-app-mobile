// Auth state — Zustand + persisted session (AsyncStorage, works on web too).

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import { findAccount, type AuthUser } from '../data/users';

const SESSION_KEY = '@foodrescue:session_v1';
const FAKE_LATENCY_MS = 550;

export type LoginResult = { ok: true; user: AuthUser } | { ok: false; error: string };

interface AuthState {
  user: AuthUser | null;
  hydrated: boolean;
  isAuthenticating: boolean;
  hydrate: () => Promise<void>;
  login: (email: string, password: string) => Promise<LoginResult>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  hydrated: false,
  isAuthenticating: false,

  hydrate: async () => {
    try {
      const json = await AsyncStorage.getItem(SESSION_KEY);
      if (json) {
        const user = JSON.parse(json) as AuthUser;
        set({ user, hydrated: true });
        return;
      }
    } catch (error) {
      console.warn('[Auth] Failed to restore session:', error);
    }
    set({ hydrated: true });
  },

  login: async (email, password) => {
    set({ isAuthenticating: true });
    try {
      await new Promise((resolve) => setTimeout(resolve, FAKE_LATENCY_MS));

      const account = findAccount(email);
      if (!account) {
        return { ok: false, error: 'No account found for this email.' };
      }
      if (account.password !== password) {
        return { ok: false, error: 'Incorrect password. Try again or tap a demo account.' };
      }

      const { password: _password, hint: _hint, ...user } = account;
      set({ user });
      AsyncStorage.setItem(SESSION_KEY, JSON.stringify(user)).catch((error) =>
        console.warn('[Auth] Failed to persist session:', error),
      );
      return { ok: true, user };
    } finally {
      set({ isAuthenticating: false });
    }
  },

  logout: async () => {
    set({ user: null });
    try {
      await AsyncStorage.removeItem(SESSION_KEY);
    } catch (error) {
      console.warn('[Auth] Failed to clear session:', error);
    }
  },
}));
