// Category → visual identity for food cards (emoji art + gradient + tint + photo).

export interface FoodArt {
  emoji: string;
  gradient: [string, string];
  tint: string;
  soft: string;
  /** Fallback photo for listings that don't carry their own image. */
  image: string;
}

const img = (id: string) => `https://images.unsplash.com/${id}?q=80&w=800&auto=format&fit=crop`;

export const FOOD_ART: Record<string, FoodArt> = {
  'Cooked meals': {
    emoji: '🍛',
    gradient: ['#FF9A62', '#F0541E'],
    tint: '#D64A16',
    soft: '#FFE9DE',
    image: img('photo-1512058564366-18510be2db19'),
  },
  Bakery: {
    emoji: '🥐',
    gradient: ['#F9CB6E', '#DE8B2E'],
    tint: '#A8630E',
    soft: '#FCF0DA',
    image: img('photo-1555507036-ab1f4038808a'),
  },
  Buffet: {
    emoji: '🍱',
    gradient: ['#8B80F8', '#5C4FE0'],
    tint: '#5143D6',
    soft: '#EAE8FD',
    image: img('photo-1504754524776-8f4f37790ca0'),
  },
  Produce: {
    emoji: '🥗',
    gradient: ['#63D28C', '#1F9E55'],
    tint: '#177A42',
    soft: '#E1F5E8',
    image: img('photo-1540420773420-3366772f4999'),
  },
  Desserts: {
    emoji: '🍩',
    gradient: ['#F78FB3', '#D6336C'],
    tint: '#B02358',
    soft: '#FDE4EE',
    image: img('photo-1551024601-bec78aea704b'),
  },
  Drinks: {
    emoji: '🧋',
    gradient: ['#6EC6D8', '#2088A0'],
    tint: '#166E83',
    soft: '#DDF2F7',
    image: img('photo-1505252585461-04db1eb84625'),
  },
};

export const DEFAULT_ART: FoodArt = {
  emoji: '🍽️',
  gradient: ['#9FB0A4', '#6E7F73'],
  tint: '#52655A',
  soft: '#EBF0EC',
  image: img('photo-1493770348161-369560ae357d'),
};

export function artFor(category: string): FoodArt {
  return FOOD_ART[category] ?? DEFAULT_ART;
}

/** "2h left" / "45m left" urgency label from an ISO expiry. */
export function timeLeftLabel(iso: string): { label: string; urgent: boolean; expired: boolean } {
  const ms = new Date(iso).getTime() - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return { label: 'Expired', urgent: false, expired: true };
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 60) return { label: `${Math.max(1, minutes)}m left`, urgent: true, expired: false };
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return { label: `${hours}h left`, urgent: hours <= 2, expired: false };
  return { label: `${Math.floor(hours / 24)}d left`, urgent: false, expired: false };
}

/** Deterministic pseudo-rating (4.3–4.9) so every listing looks rated. */
export function ratingFor(id: string): number {
  let hash = 0;
  const key = id ?? '';
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return Math.round((4.3 + (hash % 6) / 10) * 10) / 10;
}
