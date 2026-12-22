// Unit tests for utils/geo.ts — Haversine distance, formatting,
// and the adaptive GPS distance interval.

import {
  distanceIntervalForSpeed,
  formatDistanceKm,
  haversineDistanceKm,
} from '../utils/geo';

// Malang city centre → Jakarta city centre (real-world ~660 km)
const MALANG = { latitude: -7.9666, longitude: 112.6326 };
const JAKARTA = { latitude: -6.2088, longitude: 106.8456 };

describe('haversineDistanceKm', () => {
  it('returns 0 for identical coordinates', () => {
    expect(haversineDistanceKm(MALANG, MALANG)).toBe(0);
  });

  it('computes Malang → Jakarta within the known range', () => {
    const d = haversineDistanceKm(MALANG, JAKARTA);
    expect(d).toBeGreaterThan(640);
    expect(d).toBeLessThan(690);
  });

  it('is symmetric', () => {
    expect(haversineDistanceKm(MALANG, JAKARTA)).toBeCloseTo(
      haversineDistanceKm(JAKARTA, MALANG),
      10,
    );
  });

  it('computes a short distance correctly (~1.1 km for 0.01° lat)', () => {
    const near = { latitude: MALANG.latitude + 0.01, longitude: MALANG.longitude };
    const d = haversineDistanceKm(MALANG, near);
    expect(d).toBeGreaterThan(1.0);
    expect(d).toBeLessThan(1.2);
  });
});

describe('formatDistanceKm', () => {
  it('formats undefined as an em-dash', () => {
    expect(formatDistanceKm(undefined)).toBe('—');
  });
  it('formats sub-kilometre distances in metres', () => {
    expect(formatDistanceKm(0.5)).toBe('500 m');
    expect(formatDistanceKm(0.042)).toBe('42 m');
  });
  it('formats kilometres with one decimal', () => {
    expect(formatDistanceKm(2.34)).toBe('2.3 km');
    expect(formatDistanceKm(10)).toBe('10.0 km');
  });
});

describe('distanceIntervalForSpeed', () => {
  it('defaults to 10 m when speed is unknown', () => {
    expect(distanceIntervalForSpeed(null)).toBe(10);
    expect(distanceIntervalForSpeed(undefined)).toBe(10);
    expect(distanceIntervalForSpeed(NaN)).toBe(10);
  });
  it('uses 5 m when walking or stationary', () => {
    expect(distanceIntervalForSpeed(0)).toBe(5);
    expect(distanceIntervalForSpeed(1.9)).toBe(5);
  });
  it('uses 25 m when running/cycling', () => {
    expect(distanceIntervalForSpeed(2)).toBe(25);
    expect(distanceIntervalForSpeed(7.9)).toBe(25);
  });
  it('uses 100 m in a vehicle', () => {
    expect(distanceIntervalForSpeed(8)).toBe(100);
    expect(distanceIntervalForSpeed(30)).toBe(100);
  });
});
