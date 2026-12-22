// Reverse geocoding — turns the GPS fix into a human-readable area name
// ("Sukun, Malang") via the OpenStreetMap Nominatim public endpoint.
// This is the app's real external API call (Module 3): the JSON response
// is mapped onto the PlaceInfo interface, and the request is wrapped in a
// custom Promise with resolve/reject + a .then() processing chain.

import type { LatLng } from '../types';

/** The object shape the UI consumes. */
export interface PlaceInfo {
  /** Full address string from the API. */
  displayName: string;
  suburb?: string;
  city?: string;
  /** Short label, e.g. "Sukun, Malang". */
  label: string;
}

interface NominatimAddress {
  suburb?: string;
  neighbourhood?: string;
  quarter?: string;
  village?: string;
  city?: string;
  town?: string;
  county?: string;
}

interface NominatimResponse {
  display_name?: string;
  address?: NominatimAddress;
}

const ENDPOINT = 'https://nominatim.openstreetmap.org/reverse';
const cache = new Map<string, PlaceInfo>();

/**
 * Look up the area name for a coordinate. Results are cached by ~100 m
 * grid cell so GPS jitter doesn't spam the endpoint.
 * Resolves with PlaceInfo, rejects with an Error on HTTP/network failure.
 */
export function reverseGeocode(loc: LatLng): Promise<PlaceInfo> {
  const key = `${loc.latitude.toFixed(3)},${loc.longitude.toFixed(3)}`;

  return new Promise<PlaceInfo>((resolve, reject) => {
    const hit = cache.get(key);
    if (hit) {
      resolve(hit);
      return;
    }

    const url = `${ENDPOINT}?format=jsonv2&lat=${loc.latitude}&lon=${loc.longitude}`;

    fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'FoodRescueApp/1.0 (student project)',
      },
    })
      .then((res) => {
        if (!res.ok) {
          reject(new Error(`Nominatim HTTP ${res.status}`));
          return null;
        }
        return res.json() as Promise<NominatimResponse>;
      })
      .then((json) => {
        if (!json) return; // already rejected above
        const a = json.address ?? {};
        const suburb = a.suburb ?? a.neighbourhood ?? a.quarter ?? a.village;
        const city = a.city ?? a.town ?? a.county;
        const fallback = json.display_name?.split(',').slice(0, 2).join(',').trim();
        const info: PlaceInfo = {
          displayName: json.display_name ?? '',
          suburb,
          city,
          label: [suburb, city].filter(Boolean).join(', ') || fallback || 'Unknown area',
        };
        cache.set(key, info);
        resolve(info);
      })
      .catch((err: unknown) => {
        reject(err instanceof Error ? err : new Error('Reverse geocoding failed'));
      });
  });
}
