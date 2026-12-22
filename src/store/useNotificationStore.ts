// Notification center state — persistent in-app inbox (AsyncStorage).
// Every meaningful operation pushes an entry here; the bell badge reflects
// unread count, and toasts remain a separate transient channel.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import { notifyDevice } from '../services/systemNotify';

const STORAGE_KEY = '@foodrescue:notifications_v1';
const MAX_NOTIFICATIONS = 100;

export type NotificationKind = 'listing' | 'claim' | 'reservation' | 'order' | 'sync' | 'system';

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  timestamp: string;
  read: boolean;
}

interface NotificationState {
  notifications: AppNotification[];
  hydrated: boolean;
  hydrate: () => Promise<void>;
  push: (input: { kind: NotificationKind; title: string; body: string }) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  clearAll: () => void;
}

function persist(notifications: AppNotification[]) {
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(notifications)).catch((error) =>
    console.warn('[Notifications] Failed to persist:', error),
  );
}

export const useNotificationStore = create<NotificationState>((set, get) => ({
  notifications: [],
  hydrated: false,

  hydrate: async () => {
    try {
      const json = await AsyncStorage.getItem(STORAGE_KEY);
      if (json) {
        set({ notifications: JSON.parse(json) as AppNotification[], hydrated: true });
        return;
      }
    } catch (error) {
      console.warn('[Notifications] Failed to restore:', error);
    }
    set({ hydrated: true });
  },

  push: ({ kind, title, body }) => {
    const notification: AppNotification = {
      id: `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      kind,
      title,
      body,
      timestamp: new Date().toISOString(),
      read: false,
    };
    const next = [notification, ...get().notifications].slice(0, MAX_NOTIFICATIONS);
    set({ notifications: next });
    persist(next);
    // Mirror to the device — lock screen on native, browser Notification on web.
    void notifyDevice(title, body);
  },

  markRead: (id) => {
    const next = get().notifications.map((n) => (n.id === id ? { ...n, read: true } : n));
    set({ notifications: next });
    persist(next);
  },

  markAllRead: () => {
    const next = get().notifications.map((n) => ({ ...n, read: true }));
    set({ notifications: next });
    persist(next);
  },

  clearAll: () => {
    set({ notifications: [] });
    persist([]);
  },
}));
