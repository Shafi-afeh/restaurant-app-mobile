// [MILESTONE 3 / Sub-CPMK 9] Real-Time Data Pipeline & Offline Sync Service
// Integrates WebSocket / Event Stream real-time updates with RxJS Observables
// and manages graceful offline fallbacks and reconnection with backoff.

import { BehaviorSubject, Subject } from 'rxjs';

import { useAppStore } from '../store/useAppStore';
import { useNotificationStore } from '../store/useNotificationStore';
import type {
  ConnectionStatus,
  FoodListing,
  RealtimeEvent,
} from '../types';
import {
  cacheListings,
  clearOfflineQueue,
  getCachedListings,
  getOfflineQueue,
} from './offlineCache';

/** Push an entry into the customer's notification inbox. */
function notify(kind: 'listing' | 'claim' | 'reservation' | 'sync' | 'system', title: string, body: string) {
  useNotificationStore.getState().push({ kind, title, body });
}

class RealtimeSyncService {
  private statusSubject = new BehaviorSubject<ConnectionStatus>('connected');
  private eventSubject = new Subject<RealtimeEvent>();

  public readonly status$ = this.statusSubject.asObservable();
  public readonly events$ = this.eventSubject.asObservable();

  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempt = 0;
  private maxReconnectAttempts = 5;
  private isManuallyDisconnected = false;

  private sampleSurplusTemplates: Omit<FoodListing, 'id' | 'distanceKm'>[] = [
    {
      title: 'Fresh Bento Boxes x12',
      image: 'https://images.unsplash.com/photo-1553621042-f6e147245754?q=80&w=800&auto=format&fit=crop',
      donorName: 'Tokyo Dining Senayan',
      donorType: 'restaurant',
      category: 'Cooked meals',
      servings: 12,
      location: { latitude: -6.2215, longitude: 106.8025 },
      address: 'Jl. Asia Afrika No. 19, Senayan',
      availableUntil: new Date(Date.now() + 2 * 3600e3).toISOString(),
      status: 'available',
    },
    {
      title: 'Artisan Sourdough Loaves x8',
      image: 'https://images.unsplash.com/photo-1549931319-a545dcf3bc73?q=80&w=800&auto=format&fit=crop',
      donorName: 'Kemang Artisan Bakery',
      donorType: 'cafe',
      category: 'Bakery',
      servings: 16,
      location: { latitude: -6.2608, longitude: 106.8156 },
      address: 'Jl. Kemang Raya No. 45',
      availableUntil: new Date(Date.now() + 4 * 3600e3).toISOString(),
      status: 'available',
    },
    {
      title: 'Buffet Roast Chicken & Veggies',
      image: 'https://images.unsplash.com/photo-1598103442097-8b74394b95c6?q=80&w=800&auto=format&fit=crop',
      donorName: 'Grand Hyatt Central',
      donorType: 'hotel',
      category: 'Buffet',
      servings: 35,
      location: { latitude: -6.1932, longitude: 106.8236 },
      address: 'Jl. M.H. Thamrin Kav. 28',
      availableUntil: new Date(Date.now() + 3 * 3600e3).toISOString(),
      status: 'available',
    },
    {
      title: 'Fresh Organic Fruit Baskets',
      image: 'https://images.unsplash.com/photo-1610832958506-aa56368176cf?q=80&w=800&auto=format&fit=crop',
      donorName: 'Hero Supermarket',
      donorType: 'grocery',
      category: 'Produce',
      servings: 20,
      location: { latitude: -6.2253, longitude: 106.8285 },
      address: 'Jl. Gatot Subroto No. 11',
      availableUntil: new Date(Date.now() + 6 * 3600e3).toISOString(),
      status: 'available',
    },
  ];

  constructor() {
    // Listen to real-time events and update Zustand store + local cache
    this.events$.subscribe((event) => {
      this.handleRealtimeEvent(event);
    });

    // Sync state with store
    this.status$.subscribe((status) => {
      useAppStore.getState().setConnectionStatus(status);
    });
  }

  /**
   * Handle incoming real-time event and sync with store & cache
   */
  private handleRealtimeEvent(event: RealtimeEvent) {
    const store = useAppStore.getState();

    switch (event.type) {
      case 'LISTING_CREATED': {
        const newListing = event.payload as FoodListing;
        store.addListing(newListing);
        store.setActiveNotification(`⚡ New Surplus Added: "${newListing.title}"`);
        notify('listing', 'New surplus nearby', `"${newListing.title}" from ${newListing.donorName} — ${newListing.servings} servings`);
        cacheListings(useAppStore.getState().listings);
        break;
      }

      case 'LISTING_CLAIMED': {
        const { listingId, title } = event.payload as { listingId: string; title?: string };
        store.updateListingStatus(listingId, 'claimed');
        store.setActiveNotification(`✅ Listing Claimed in Real-Time: "${title ?? listingId}"`);
        notify('claim', 'Listing claimed', `"${title ?? listingId}" was just claimed by another rescuer`);
        cacheListings(useAppStore.getState().listings);
        break;
      }

      case 'LISTING_UPDATED': {
        const { listingId, title, ...patch } = event.payload as { listingId: string; title?: string } & Partial<FoodListing>;
        const { status } = patch;
        if (status) store.updateListingStatus(listingId, status);
        store.setActiveNotification(`🔄 Listing updated remotely: "${title ?? listingId}"`);
        notify('listing', 'Listing updated', `"${title ?? listingId}" changed on the server`);
        cacheListings(useAppStore.getState().listings);
        break;
      }

      case 'LISTING_REMOVED': {
        const { listingId, title } = event.payload as { listingId: string; title?: string };
        store.removeListing(listingId);
        store.setActiveNotification(`🗑️ Listing removed remotely: "${title ?? listingId}"`);
        notify('listing', 'Listing removed', `"${title ?? listingId}" was taken down`);
        cacheListings(useAppStore.getState().listings);
        break;
      }

      case 'OFFLINE_SYNC': {
        store.setActiveNotification('🔄 Offline queue successfully synced to server');
        notify('sync', 'Offline queue synced', event.message ?? 'Queued actions were synchronized to the server');
        break;
      }

      default:
        break;
    }
  }

  // ==========================================
  // Remote server bridge (used by remoteSync)
  // ==========================================

  /** Push an event through the normal pipeline (store + notify + cache). */
  public emit(event: RealtimeEvent) {
    this.eventSubject.next(event);
  }

  /** Apply a remote event to the store WITHOUT notifying the user. */
  public applySilent(event: RealtimeEvent) {
    const store = useAppStore.getState();
    const payload = event.payload as { id?: string; listingId?: string; status?: string } | undefined;
    const id = payload?.id ?? payload?.listingId;
    if (!id) return;
    if (event.type === 'LISTING_CREATED') {
      const listing = payload as FoodListing;
      if (listing.id && listing.title) store.addListing(listing);
    } else if (event.type === 'LISTING_UPDATED') {
      const existing = store.listings.find((l) => l.id === id);
      if (existing && payload) {
        const { listingId: _drop, ...patch } = payload;
        store.addListing({ ...existing, ...patch, id } as FoodListing);
      } else if (payload?.status) {
        store.updateListingStatus(id, payload.status as FoodListing['status']);
      }
    } else if (event.type === 'LISTING_REMOVED') {
      store.removeListing(id);
    }
    void cacheListings(useAppStore.getState().listings);
  }

  /** Replace the inventory with the server's snapshot (server = source of truth). */
  public applySnapshot(listings: FoodListing[]) {
    const store = useAppStore.getState();
    const localById = new Map(store.listings.map((l) => [l.id, l]));
    const merged = listings.map((l) => {
      const local = localById.get(l.id);
      // Keep locally-added fields the server may not know (e.g. computed distanceKm is fine).
      return local ? { ...local, ...l } : l;
    });
    // Preserve listings that exist only locally (created before server connected).
    const extras = store.listings.filter((l) => l.id && !listings.some((s) => s.id === l.id));
    store.setListings([...merged, ...extras]);
    void cacheListings(useAppStore.getState().listings);
  }

  /**
   * Initialize connection and hydrate store with cached or remote listings
   */
  public async initialize(initialListings: FoodListing[]) {
    // Merge: fresh seed is the source of truth for listing data, but keep
    // status changes the user made (claimed/expired) and any listings added
    // at runtime that aren't part of the seed.
    const cached = await getCachedListings();
    const cachedById = new Map((cached ?? []).map((l) => [l.id, l]));
    const merged = initialListings.map((l) => {
      const c = cachedById.get(l.id);
      return c ? { ...l, status: c.status } : l;
    });
    const extras = (cached ?? []).filter((c) => c.id && !initialListings.some((l) => l.id === c.id));
    const all = [...merged, ...extras];
    useAppStore.getState().setListings(all);
    await cacheListings(all);

    // Load pending offline queue into store
    const queue = await getOfflineQueue();
    useAppStore.getState().setPendingOfflineActions(queue);

    this.statusSubject.next('connected');
  }

  /**
   * Simulate a disconnect / connection drop (Graceful Offline fallback test)
   */
  public disconnect(manual = true) {
    this.isManuallyDisconnected = manual;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    this.statusSubject.next('offline');
    useAppStore.getState().setActiveNotification('⚠️ Network disconnected: App switched to Offline Mode (Cached data)');
    notify('system', 'You are offline', 'The app switched to cached data. Reservations will be queued locally.');
  }

  /**
   * Connect or reconnect to real-time pipeline
   */
  public connect() {
    this.isManuallyDisconnected = false;
    this.reconnectAttempt = 0;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    this.statusSubject.next('connecting');

    // Simulate short network handshake
    setTimeout(async () => {
      this.statusSubject.next('connected');
      useAppStore.getState().setActiveNotification('🟢 Real-time pipeline connected & active');
      notify('system', 'Back online', 'Real-time updates resumed.');

      // Process any pending offline actions upon reconnection
      await this.syncOfflineQueue();
    }, 600);
  }

  /**
   * Toggle connection for classroom presentation demo
   */
  public toggleConnection() {
    if (this.statusSubject.value === 'connected') {
      this.disconnect(true);
    } else {
      this.connect();
    }
  }

  /**
   * Trigger automatic reconnection with exponential backoff (e.g. after network drop)
   */
  public triggerAutoReconnect() {
    if (this.isManuallyDisconnected) return;

    this.statusSubject.next('reconnecting');
    this.reconnectAttempt++;

    const delayMs = Math.min(1000 * Math.pow(2, this.reconnectAttempt - 1), 10000);
    useAppStore.getState().setActiveNotification(
      `🟡 Reconnecting in ${delayMs / 1000}s (Attempt ${this.reconnectAttempt}/${this.maxReconnectAttempts})...`,
    );

    this.reconnectTimer = setTimeout(async () => {
      if (this.reconnectAttempt <= this.maxReconnectAttempts) {
        this.statusSubject.next('connected');
        useAppStore.getState().setActiveNotification('🟢 Connection restored! Syncing updates...');
        notify('system', 'Connection restored', 'Real-time updates resumed; syncing queued actions.');
        await this.syncOfflineQueue();
      } else {
        this.statusSubject.next('offline');
        useAppStore.getState().setActiveNotification('🔴 Reconnect failed: Remaining in Offline Mode');
        notify('system', 'Reconnect failed', 'Still offline — reservations remain queued locally.');
      }
    }, delayMs);
  }

  /**
   * Process and flush the offline action queue
   */
  public async syncOfflineQueue(): Promise<number> {
    const queue = await getOfflineQueue();
    if (queue.length === 0) return 0;

    // Simulate pushing offline reservations to backend
    const count = queue.length;
    await clearOfflineQueue();
    useAppStore.getState().setPendingOfflineActions([]);

    this.eventSubject.next({
      id: `evt_sync_${Date.now()}`,
      type: 'OFFLINE_SYNC',
      timestamp: new Date().toISOString(),
      message: `Synchronized ${count} queued offline reservation(s)`,
    });

    return count;
  }

  /**
   * Simulate a new food surplus broadcast in real-time (Deliverable 2)
   */
  public simulateIncomingListing(): FoodListing {
    const template =
      this.sampleSurplusTemplates[
        Math.floor(Math.random() * this.sampleSurplusTemplates.length)
      ];

    const newListing: FoodListing = {
      ...template,
      id: `live_${Date.now()}`,
      availableUntil: new Date(Date.now() + 3.5 * 3600e3).toISOString(),
    };

    this.eventSubject.next({
      id: `evt_create_${Date.now()}`,
      type: 'LISTING_CREATED',
      timestamp: new Date().toISOString(),
      payload: newListing,
      message: `New listing broadcasted: ${newListing.title}`,
    });

    return newListing;
  }

  /**
   * Simulate a listing being claimed by someone else in real-time (Deliverable 2)
   */
  public simulateListingClaimed(): string | null {
    const available = useAppStore
      .getState()
      .listings.filter((l) => l.status === 'available');

    if (available.length === 0) return null;

    const target = available[Math.floor(Math.random() * available.length)];

    this.eventSubject.next({
      id: `evt_claim_${Date.now()}`,
      type: 'LISTING_CLAIMED',
      timestamp: new Date().toISOString(),
      payload: { listingId: target.id, title: target.title },
      message: `Listing claimed: ${target.title}`,
    });

    return target.id;
  }

  /**
   * Get current connection status
   */
  public getStatus(): ConnectionStatus {
    return this.statusSubject.value;
  }
}

export const realtimeSync = new RealtimeSyncService();
