// Shared domain types for the Zero-Waste Food Redistribution app (SDG 12).

export interface LatLng {
  latitude: number;
  longitude: number;
}

export type ListingStatus = 'available' | 'claimed' | 'expired';

export interface FoodListing {
  id: string;
  title: string;
  donorName: string;
  donorType: 'restaurant' | 'hotel' | 'grocery' | 'cafe';
  category: string;
  servings: number;
  location: LatLng;
  address: string;
  availableUntil: string; // ISO timestamp
  status: ListingStatus;
  /** Photo URL of the food — falls back to category art when missing. */
  image?: string;
  /** Filled at runtime — straight-line distance from the user (Haversine). */
  distanceKm?: number;
}

export interface RescueStats {
  listingsRescued: number;
  mealsSaved: number;
  co2eKgSaved: number;
}

// ==========================================
// Courier delivery & KTP verification
// ==========================================

export interface Courier {
  id: string;
  name: string;
  phone: string;
  /** e.g. "Motorcycle · Honda Beat" */
  vehicle: string;
  plate: string;
  rating: number;
  deliveries: number;
  /** Masked national ID (KTP) — only last 4 digits stored/displayed. */
  ktpLast4: string;
  ktpVerified: boolean;
}

export type DeliveryStage = 'assigned' | 'picked_up' | 'en_route' | 'delivered';

export const DELIVERY_STAGES: DeliveryStage[] = ['assigned', 'picked_up', 'en_route', 'delivered'];

export type OrderStatus = 'pending' | 'confirmed' | 'delivering' | 'delivered';

export interface OrderEvent {
  stage: string;
  label: string;
  at: string; // ISO timestamp
}

/** A customer booking that flows into courier delivery. */
export interface FoodOrder {
  id: string;
  listingId: string;
  title: string;
  donorName: string;
  pickupAddress: string; // address the customer typed at booking
  servings: number;
  image?: string;
  status: OrderStatus;
  courierId?: string;
  stage?: DeliveryStage;
  /** Receiver-side KTP check — courier only hands over when verified. */
  ktpVerified: boolean;
  ktpLast4?: string;
  createdAt: string;
  timeline: OrderEvent[];
}

// ==========================================
// Milestone 3: Real-Time & Reactive Pipeline
// ==========================================

export type ConnectionStatus = 'connected' | 'connecting' | 'reconnecting' | 'offline';

export type RealtimeEventType =
  | 'LISTING_CREATED'
  | 'LISTING_CLAIMED'
  | 'LISTING_UPDATED'
  | 'LISTING_REMOVED'
  | 'SNAPSHOT'
  | 'OFFLINE_SYNC'
  | 'HEARTBEAT';

export interface RealtimeEvent {
  id: string;
  type: RealtimeEventType;
  timestamp: string;
  payload?: any;
  message: string;
}

export interface OfflineAction {
  id: string;
  type: 'RESERVE_LISTING';
  listingId: string;
  timestamp: string;
  data: Record<string, any>;
}

export interface SearchFilterCriteria {
  query: string;
  category: string; // 'All' | 'Cooked meals' | 'Bakery' | 'Buffet' | 'Produce'
  status: 'all' | 'available' | 'claimed';
  sortBy: 'distance' | 'servings' | 'expiry';
}

