// Order state — the customer's bookings with courier delivery tracking.
// Persisted in AsyncStorage so active deliveries survive restarts.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import type { DeliveryStage, FoodOrder, OrderEvent } from '../types';

const STORAGE_KEY = '@foodrescue:orders_v1';
const MAX_ORDERS = 50;

interface OrderState {
  orders: FoodOrder[];
  hydrated: boolean;
  hydrate: () => Promise<void>;
  addOrder: (order: FoodOrder) => void;
  updateOrder: (id: string, patch: Partial<FoodOrder>) => void;
  pushEvent: (id: string, event: OrderEvent) => void;
  setStage: (id: string, stage: DeliveryStage, label: string) => void;
  markKtpVerified: (id: string, ktpLast4: string) => void;
}

function persist(orders: FoodOrder[]) {
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(orders)).catch((error) =>
    console.warn('[Orders] Failed to persist:', error),
  );
}

export const useOrderStore = create<OrderState>((set, get) => ({
  orders: [],
  hydrated: false,

  hydrate: async () => {
    try {
      const json = await AsyncStorage.getItem(STORAGE_KEY);
      if (json) {
        set({ orders: JSON.parse(json) as FoodOrder[], hydrated: true });
        return;
      }
    } catch (error) {
      console.warn('[Orders] Failed to restore:', error);
    }
    set({ hydrated: true });
  },

  addOrder: (order) => {
    const next = [order, ...get().orders.filter((o) => o.id !== order.id)].slice(0, MAX_ORDERS);
    set({ orders: next });
    persist(next);
  },

  updateOrder: (id, patch) => {
    const next = get().orders.map((o) => (o.id === id ? { ...o, ...patch } : o));
    set({ orders: next });
    persist(next);
  },

  pushEvent: (id, event) => {
    const next = get().orders.map((o) =>
      o.id === id ? { ...o, timeline: [...o.timeline, event] } : o,
    );
    set({ orders: next });
    persist(next);
  },

  setStage: (id, stage, label) => {
    const event: OrderEvent = { stage, label, at: new Date().toISOString() };
    const next = get().orders.map((o) =>
      o.id === id
        ? {
            ...o,
            stage,
            status: (stage === 'delivered' ? 'delivered' : 'delivering') as FoodOrder['status'],
            timeline: [...o.timeline, event],
          }
        : o,
    );
    set({ orders: next });
    persist(next);
  },

  markKtpVerified: (id, ktpLast4) => {
    const event: OrderEvent = {
      stage: 'ktp_verified',
      label: `Receiver identity verified (KTP ••••${ktpLast4})`,
      at: new Date().toISOString(),
    };
    const next = get().orders.map((o) =>
      o.id === id ? { ...o, ktpVerified: true, ktpLast4, timeline: [...o.timeline, event] } : o,
    );
    set({ orders: next });
    persist(next);
  },
}));
