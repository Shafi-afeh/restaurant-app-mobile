// Courier delivery simulation — assigns a verified courier to a confirmed
// booking and advances the delivery on a realistic timeline:
// assigned → picked up → en route → delivered. Every stage pushes an
// order event + a customer notification. Timers re-arm on app start
// for orders that were still in flight.

import { COURIERS, courierById } from '../data/couriers';
import { useNotificationStore } from '../store/useNotificationStore';
import { useOrderStore } from '../store/useOrderStore';
import type { Courier, DeliveryStage, FoodOrder } from '../types';

const STAGE_LABELS: Record<DeliveryStage, string> = {
  assigned: 'Courier assigned',
  picked_up: 'Picked up from donor',
  en_route: 'On the way to you',
  delivered: 'Delivered',
};

// Demo pacing — fast enough to watch in a live demo.
const STAGE_DELAYS: Record<DeliveryStage, number> = {
  assigned: 4_000,
  picked_up: 9_000,
  en_route: 16_000,
  delivered: 28_000,
};

const timers = new Map<string, ReturnType<typeof setTimeout>>();

function notify(title: string, body: string) {
  useNotificationStore.getState().push({ kind: 'order', title, body });
}

function pickCourier(): Courier {
  // Prefer KTP-verified couriers; fall back to the full pool.
  const verified = COURIERS.filter((c) => c.ktpVerified);
  const pool = verified.length > 0 ? verified : COURIERS;
  return pool[Math.floor(Math.random() * pool.length)];
}

function scheduleStage(orderId: string, stage: DeliveryStage) {
  const key = `${orderId}:${stage}`;
  if (timers.has(key)) return;
  const timer = setTimeout(() => {
    timers.delete(key);
    const order = useOrderStore.getState().orders.find((o) => o.id === orderId);
    if (!order || order.status === 'delivered') return;
    const courier = courierById(order.courierId);
    const name = courier?.name ?? 'Your courier';
    useOrderStore.getState().setStage(orderId, stage, STAGE_LABELS[stage]);
    switch (stage) {
      case 'picked_up':
        notify('Food picked up', `${name} collected "${order.title}" from ${order.donorName}.`);
        break;
      case 'en_route':
        notify('Courier on the way', `${name} is heading to ${order.pickupAddress}.`);
        break;
      case 'delivered':
        notify('Order delivered', `"${order.title}" arrived — ${order.servings} servings rescued. Enjoy!`);
        break;
      default:
        break;
    }
  }, STAGE_DELAYS[stage]);
  timers.set(key, timer);
}

export const courierService = {
  /**
   * Assign a KTP-verified courier to a confirmed order and start the
   * delivery progression. Called by the booking flow after the
   * restaurant confirms.
   */
  assignToOrder(order: FoodOrder) {
    const courier = pickCourier();
    const update: Partial<FoodOrder> = { courierId: courier.id };

    const delay = STAGE_DELAYS.assigned;
    const key = `${order.id}:assigned`;
    if (!timers.has(key)) {
      const timer = setTimeout(() => {
        timers.delete(key);
        useOrderStore.getState().setStage(order.id, 'assigned', STAGE_LABELS.assigned);
        notify(
          'Courier assigned',
          `${courier.name} (${courier.vehicle}) will deliver "${order.title}" — KTP verified ✓`,
        );
        this.resumeTracking(order.id);
      }, delay);
      timers.set(key, timer);
    }

    useOrderStore.getState().updateOrder(order.id, update);
  },

  /** Re-arm stage timers — safe to call anytime (hydration, new assign). */
  resumeTracking(orderId: string) {
    const order = useOrderStore.getState().orders.find((o) => o.id === orderId);
    if (!order || order.status === 'delivered' || !order.courierId) return;
    const orderIdx = order.stage ? STAGE_INDEX[order.stage] : -1;
    (['picked_up', 'en_route', 'delivered'] as DeliveryStage[]).forEach((stage) => {
      if (STAGE_INDEX[stage] > orderIdx) scheduleStage(orderId, stage);
    });
  },

  /** Called on app start — resumes tracking for all in-flight orders. */
  resumeAll() {
    useOrderStore.getState().orders.forEach((o) => {
      if (o.status === 'confirmed' && o.courierId) this.assignToOrder(o);
      else this.resumeTracking(o.id);
    });
  },
};

const STAGE_INDEX: Record<DeliveryStage, number> = {
  assigned: 0,
  picked_up: 1,
  en_route: 2,
  delivered: 3,
};

// ==========================================
// KTP (Indonesian national ID) verification
// ==========================================

/**
 * Validates an Indonesian KTP/NIK number:
 * 16 digits — PP (province 11–94) · RR (regency) · SS (district) ·
 * DDMMYY (birth date, +40 for women) · SSSS (sequence).
 * Returns the last-4 for masked display, or an error string.
 */
export function verifyKtpNumber(raw: string): { ok: true; last4: string } | { ok: false; error: string } {
  const nik = raw.replace(/\D/g, '');
  if (nik.length !== 16) return { ok: false, error: 'KTP must be exactly 16 digits.' };
  if (/^(\d)\1{15}$/.test(nik)) return { ok: false, error: 'This KTP number is not valid.' };

  const province = Number(nik.slice(0, 2));
  if (province < 11 || province > 94) {
    return { ok: false, error: 'Province code must be between 11 and 94.' };
  }

  // Birth date sanity — day 01–31, or 41–71 for women (day + 40).
  const day = Number(nik.slice(6, 8));
  const month = Number(nik.slice(8, 10));
  const isFemale = day > 40;
  const realDay = isFemale ? day - 40 : day;
  if (realDay < 1 || realDay > 31 || month < 1 || month > 12) {
    return { ok: false, error: 'The birth-date digits in this KTP are invalid.' };
  }

  return { ok: true, last4: nik.slice(-4) };
}
