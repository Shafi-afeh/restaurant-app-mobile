// Remote sync client — connects the app to the Node sync server
// (`npm run server`, port 8082). When the server is reachable:
//   • the app pulls a full listing snapshot (server = source of truth)
//   • every mutation (add / status / remove) is POSTed and broadcast
//     to ALL connected devices over WebSocket — web, emulator, phones
//   • remote events flow through realtimeSync's normal handler
// When unreachable, everything silently stays on the local simulation.

import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { useAppStore } from '../store/useAppStore';
import { realtimeSync } from './realtimeSync';
import type { FoodListing, RealtimeEvent } from '../types';

const PORT = 8082;
const PROBE_TIMEOUT_MS = 2500;

/** Resolve the machine running the dev server from the Expo host URI. */
function serverHost(): string {
  if (Platform.OS === 'web' && typeof location !== 'undefined' && location.hostname) {
    return location.hostname;
  }
  const hostUri = Constants.expoConfig?.hostUri; // e.g. "192.168.1.5:8081"
  const host = hostUri?.split(':')[0];
  return host || 'localhost';
}

function baseUrls() {
  const host = serverHost();
  return { http: `http://${host}:${PORT}`, ws: `ws://${host}:${PORT}/ws` };
}

class RemoteSyncService {
  private ws: WebSocket | null = null;
  private started = false;
  /** Ids we just pushed — their echo events shouldn't double-notify. */
  private ownWrites = new Set<string>();
  private applyingRemote = false;
  private unsubscribeStore: (() => void) | null = null;

  public isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  public serverUrl(): string {
    return baseUrls().http;
  }

  /**
   * Probe the server; on success subscribe to its stream and mirror
   * local mutations outbound. Safe to call once at app start.
   */
  public async init() {
    if (this.started) return;
    this.started = true;

    const reachable = await this.probe();
    if (!reachable) {
      console.log('[remoteSync] No server on :8082 — staying on local simulation');
      return;
    }
    console.log(`[remoteSync] Server found at ${this.serverUrl()} — live sync enabled`);

    this.connectWs();
    this.watchLocalMutations();
  }

  private async probe(): Promise<boolean> {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), PROBE_TIMEOUT_MS);
      const res = await fetch(`${this.serverUrl()}/api/health`, { signal: ctrl.signal });
      clearTimeout(t);
      return res.ok;
    } catch {
      return false;
    }
  }

  private connectWs() {
    try {
      this.ws = new WebSocket(baseUrls().ws);
    } catch {
      return;
    }
    this.ws.onmessage = (msg) => {
      try {
        const event = JSON.parse(String(msg.data)) as RealtimeEvent;
        this.handleServerEvent(event);
      } catch (err) {
        console.warn('[remoteSync] Bad event:', err);
      }
    };
    this.ws.onclose = () => {
      this.ws = null;
      // Retry the probe — server may come back.
      setTimeout(() => void this.retry(), 10_000);
    };
    this.ws.onerror = () => {
      this.ws?.close();
    };
    useAppStore.getState().setServerConnected?.(this.isConnected());
    this.ws.onopen = () => useAppStore.getState().setServerConnected?.(true);
  }

  private async retry() {
    if (this.isConnected()) return;
    if (await this.probe()) this.connectWs();
    else setTimeout(() => void this.retry(), 15_000);
  }

  private handleServerEvent(event: RealtimeEvent) {
    if (event.type === 'SNAPSHOT') {
      this.applyRemote(() => realtimeSync.applySnapshot(event.payload as FoodListing[]));
      useAppStore.getState().setServerConnected?.(true);
      return;
    }

    const own = this.eventIsOwnEcho(event);
    this.applyRemote(() => {
      if (own) {
        realtimeSync.applySilent(event);
      } else {
        realtimeSync.emit(event);
      }
    });
  }

  private eventIsOwnEcho(event: RealtimeEvent): boolean {
    const payload = event.payload as { id?: string; listingId?: string } | undefined;
    const id = payload?.id ?? payload?.listingId;
    if (id && this.ownWrites.has(id)) {
      this.ownWrites.delete(id);
      return true;
    }
    return false;
  }

  /** Run a store mutation without re-broadcasting it to the server. */
  private applyRemote(fn: () => void) {
    this.applyingRemote = true;
    try {
      fn();
    } finally {
      this.applyingRemote = false;
    }
  }

  /**
   * Mirror local store mutations to the server so every other device
   * receives them. Skips changes that arrived FROM the server.
   */
  private watchLocalMutations() {
    let prev = new Map(useAppStore.getState().listings.map((l) => [l.id, l]));
    this.unsubscribeStore = useAppStore.subscribe((state) => {
      if (this.applyingRemote || !this.isConnected()) {
        prev = new Map(state.listings.map((l) => [l.id, l]));
        return;
      }
      const next = new Map(state.listings.map((l) => [l.id, l]));

      for (const [id, listing] of next) {
        const before = prev.get(id);
        if (!before) {
          this.postListing(listing);
        } else if (before.status !== listing.status) {
          this.patchListing(id, { status: listing.status });
        }
      }
      for (const id of prev.keys()) {
        if (!next.has(id)) this.deleteListing(id);
      }
      prev = next;
    });
  }

  private postListing(listing: FoodListing) {
    this.ownWrites.add(listing.id);
    fetch(`${this.serverUrl()}/api/listings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(listing),
    }).catch(() => {});
    this.expireOwn(listing.id);
  }

  private patchListing(id: string, patch: Partial<FoodListing>) {
    this.ownWrites.add(id);
    fetch(`${this.serverUrl()}/api/listings/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    }).catch(() => {});
    this.expireOwn(id);
  }

  private deleteListing(id: string) {
    this.ownWrites.add(id);
    fetch(`${this.serverUrl()}/api/listings/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }).catch(() => {});
    this.expireOwn(id);
  }

  private expireOwn(id: string) {
    setTimeout(() => this.ownWrites.delete(id), 8000);
  }
}

export const remoteSync = new RemoteSyncService();
