// Unit tests for the global Zustand store — distance stamping,
// dedupe, status updates, selection cleanup and the offline queue.

import { useAppStore } from '../store/useAppStore';
import type { FoodListing } from '../types';

const MALANG = { latitude: -7.9666, longitude: 112.6326 };
const NEAR = { latitude: -7.97, longitude: 112.64 };

function listing(over: Partial<FoodListing> = {}): FoodListing {
  return {
    id: 'l1',
    title: 'Seblak Box',
    donorName: 'Warung Mobi',
    donorType: 'restaurant',
    category: 'Meals',
    servings: 4,
    location: NEAR,
    address: 'Jl. Example 1',
    availableUntil: new Date(Date.now() + 3600_000).toISOString(),
    status: 'available',
    ...over,
  };
}

beforeEach(() => {
  useAppStore.setState({
    userLocation: null,
    listings: [],
    selectedId: null,
    pendingOfflineActions: [],
    serverConnected: false,
  });
});

describe('useAppStore', () => {
  it('stamps distanceKm when the user location is known', () => {
    useAppStore.getState().setUserLocation(MALANG);
    useAppStore.getState().setListings([listing()]);
    const l = useAppStore.getState().listings[0];
    expect(l.distanceKm).toBeGreaterThan(0);
    expect(l.distanceKm).toBeLessThan(2);
  });

  it('clears distanceKm when there is no user location', () => {
    useAppStore.getState().setListings([listing({ distanceKm: 9 })]);
    expect(useAppStore.getState().listings[0].distanceKm).toBeUndefined();
  });

  it('addListing dedupes by id and ignores id-less items', () => {
    const s = useAppStore.getState();
    s.addListing(listing());
    s.addListing(listing({ title: 'Updated' }));
    expect(useAppStore.getState().listings).toHaveLength(1);
    expect(useAppStore.getState().listings[0].title).toBe('Updated');

    s.addListing({ ...listing(), id: '' });
    expect(useAppStore.getState().listings).toHaveLength(1);
  });

  it('updateListingStatus mutates only the target listing', () => {
    useAppStore.getState().setListings([listing(), listing({ id: 'l2' })]);
    useAppStore.getState().updateListingStatus('l2', 'claimed');
    const [a, b] = useAppStore.getState().listings;
    expect(a.status).toBe('available');
    expect(b.status).toBe('claimed');
  });

  it('removeListing clears a dangling selection', () => {
    useAppStore.getState().setListings([listing()]);
    useAppStore.getState().selectListing('l1');
    useAppStore.getState().removeListing('l1');
    expect(useAppStore.getState().listings).toHaveLength(0);
    expect(useAppStore.getState().selectedId).toBeNull();
  });

  it('queues and clears offline actions', () => {
    const s = useAppStore.getState();
    s.addOfflineAction({
      id: 'a1',
      type: 'RESERVE_LISTING',
      listingId: 'l1',
      data: {},
      timestamp: new Date().toISOString(),
    });
    expect(useAppStore.getState().pendingOfflineActions).toHaveLength(1);
    s.removeOfflineAction('a1');
    expect(useAppStore.getState().pendingOfflineActions).toHaveLength(0);
  });

  it('tracks the sync-server connection flag', () => {
    expect(useAppStore.getState().serverConnected).toBe(false);
    useAppStore.getState().setServerConnected(true);
    expect(useAppStore.getState().serverConnected).toBe(true);
  });
});
