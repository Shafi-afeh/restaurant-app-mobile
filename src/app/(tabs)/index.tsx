// Customer home — food-delivery style feed.
// GPS: requests permission on open; once tracking is active, distances fill in
// and a "Nearest to you" section sorts rescue boxes by Haversine distance.

import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { CategoryBar, type CategoryName } from '../../components/food/CategoryBar';
import { FoodCard } from '../../components/food/FoodCard';
import { ListingSkeleton } from '../../components/Skeleton';
import { NetworkStatusBar } from '../../components/NetworkStatusBar';
import { NotificationBell } from '../../components/NotificationBell';
import { MOCK_LISTINGS } from '../../data/listings';
import { useLocationTracking } from '../../hooks/useLocationTracking';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { reverseGeocode } from '../../services/geocoding';
import { realtimeSync } from '../../services/realtimeSync';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import { HorizontalScroll } from '../../components/HorizontalScroll';
import { timeLeftLabel } from '../../components/food/foodMeta';
import { colors, radius, shadow } from '../../theme/tokens';

export default function HomeScreen() {
  const { location, status, start } = useLocationTracking();
  const { horizontalPadding } = useResponsiveLayout();
  const user = useAuthStore((s) => s.user);
  const listings = useAppStore((s) => s.listings);
  const setUserLocation = useAppStore((s) => s.setUserLocation);
  const [isInitializing, setIsInitializing] = useState(true);
  const [category, setCategory] = useState<CategoryName>('All');
  const [areaName, setAreaName] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    realtimeSync.initialize(MOCK_LISTINGS)
      .catch((err) => console.warn('Food inventory initialization failed:', err))
      .finally(() => { if (mounted) setIsInitializing(false); });
    return () => { mounted = false; };
  }, []);

  // Ask for GPS once on open — like every food app.
  useEffect(() => {
    void start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (location) setUserLocation({ latitude: location.coords.latitude, longitude: location.coords.longitude });
  }, [location, setUserLocation]);

  // Reverse-geocode the GPS fix into an area name for the header
  // (external Nominatim API → typed PlaceInfo object).
  useEffect(() => {
    if (!location) return;
    let mounted = true;
    reverseGeocode({ latitude: location.coords.latitude, longitude: location.coords.longitude })
      .then((place) => { if (mounted) setAreaName(place.label); })
      .catch(() => { /* keep the generic 'Near you' label */ });
    return () => { mounted = false; };
  }, [location]);

  const tracking = status === 'tracking';
  const available = useMemo(
    () => listings.filter((l) => l.status === 'available'),
    [listings],
  );

  const nearest = useMemo(
    () => [...available].sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity)).slice(0, 5),
    [available],
  );

  const endingSoon = useMemo(
    () =>
      available
        .filter((l) => timeLeftLabel(l.availableUntil).urgent)
        .sort((a, b) => new Date(a.availableUntil).getTime() - new Date(b.availableUntil).getTime())
        .slice(0, 6),
    [available],
  );

  const filtered = useMemo(
    () => (category === 'All' ? available : available.filter((l) => l.category === category)),
    [available, category],
  );

  const firstName = user?.name.split(' ')[0] ?? 'there';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <NetworkStatusBar />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.scroll, { paddingHorizontal: horizontalPadding }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.greeting}>Hungry, {firstName}?</Text>
            <View style={styles.locRow}>
              <Ionicons name="location" size={12} color={colors.accent} />
              <Text style={styles.locText} numberOfLines={1}>{tracking ? `${areaName ?? 'Near you'} · GPS on` : 'Jakarta · GPS off'}</Text>
            </View>
          </View>
          <NotificationBell color={colors.label} />
        </View>

        {/* Search pill */}
        <Pressable
          accessibilityRole="button"
          style={styles.searchPill}
          onPress={() => router.push('/search')}
        >
          <Ionicons name="search" size={16} color={colors.labelTertiary} />
          <Text style={styles.searchPlaceholder}>Search food, restaurants…</Text>
        </Pressable>

        {/* GPS card */}
        {!tracking && (
          <Animated.View entering={FadeInDown.duration(350)}>
            <View style={styles.gpsCard}>
              <View style={styles.gpsIcon}>
                <Ionicons name="navigate" size={18} color={colors.accent} />
              </View>
              <View style={styles.gpsBody}>
                <Text style={styles.gpsTitle}>
                  {status === 'denied' ? 'Location permission denied' : status === 'services-off' ? 'Location services are off' : 'See the closest food first'}
                </Text>
                <Text style={styles.gpsText}>
                  {status === 'denied' || status === 'services-off'
                    ? 'Enable location in your device settings to sort rescue boxes by distance.'
                    : 'Turn on GPS and we\'ll show the nearest rescue boxes around you.'}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Enable GPS"
                style={styles.gpsButton}
                onPress={() => void start()}
              >
                <Text style={styles.gpsButtonText}>Enable</Text>
              </Pressable>
            </View>
          </Animated.View>
        )}

        {/* Categories */}
        <View style={styles.section}>
          <CategoryBar value={category} onChange={setCategory} />
        </View>

        {isInitializing ? (
          <View style={styles.section}><ListingSkeleton count={2} /></View>
        ) : (
          <>
            {/* Nearest to you — only meaningful once GPS is on */}
            {tracking && nearest.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionTitleRow}>
                    <Ionicons name="navigate" size={15} color={colors.accent} />
                    <Text style={styles.sectionTitle}>Nearest to you</Text>
                  </View>
                </View>
                <HorizontalScroll contentContainerStyle={styles.carousel}>
                  {nearest.map((listing) => (
                    <FoodCard key={listing.id} listing={listing} />
                  ))}
                </HorizontalScroll>
              </View>
            )}

            {/* Ending soon */}
            {endingSoon.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionTitleRow}>
                    <Ionicons name="flame" size={15} color={colors.red} />
                    <Text style={styles.sectionTitle}>Ending soon</Text>
                  </View>
                  <Text style={styles.sectionMeta}>{endingSoon.length} expiring</Text>
                </View>
                <HorizontalScroll contentContainerStyle={styles.carousel}>
                  {endingSoon.map((listing) => (
                    <FoodCard key={listing.id} listing={listing} />
                  ))}
                </HorizontalScroll>
              </View>
            )}

            {/* All surplus */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{category === 'All' ? 'All surplus near you' : category}</Text>
                <Text style={styles.sectionMeta}>{filtered.length} {filtered.length === 1 ? 'box' : 'boxes'}</Text>
              </View>
              {filtered.length === 0 ? (
                <View style={styles.empty}>
                  <Text style={styles.emptyEmoji}>🧺</Text>
                  <Text style={styles.emptyTitle}>Nothing in this category</Text>
                  <Text style={styles.emptyText}>New rescue boxes appear as businesses share surplus.</Text>
                </View>
              ) : (
                <View style={styles.listWrap}>
                  {filtered.map((listing) => (
                    <FoodCard key={listing.id} listing={listing} layout="row" />
                  ))}
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: { paddingTop: 14, paddingBottom: 28 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerLeft: { flex: 1 },
  greeting: { fontSize: 23, fontWeight: '800', letterSpacing: -0.5, color: colors.label },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  locText: { fontSize: 12, fontWeight: '600', color: colors.labelSecondary },
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: radius.full,
    paddingHorizontal: 15,
    paddingVertical: 12,
    marginTop: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    ...shadow.card,
  },
  searchPlaceholder: { fontSize: 13.5, color: colors.labelTertiary },
  gpsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.lg,
    padding: 12,
    marginTop: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(14,122,61,0.25)',
  },
  gpsIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  gpsBody: { flex: 1 },
  gpsTitle: { fontSize: 13.5, fontWeight: '800', color: colors.label },
  gpsText: { fontSize: 11.5, color: colors.labelSecondary, marginTop: 2, lineHeight: 15 },
  gpsButton: { backgroundColor: colors.accent, borderRadius: radius.full, paddingHorizontal: 14, paddingVertical: 8 },
  gpsButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  section: { marginTop: 18 },
  sectionHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 10 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sectionTitle: { fontSize: 17, fontWeight: '800', letterSpacing: -0.3, color: colors.label },
  sectionMeta: { fontSize: 11.5, fontWeight: '600', color: colors.labelTertiary },
  carousel: { gap: 12 },
  listWrap: { gap: 10 },
  empty: { alignItems: 'center', paddingVertical: 40 },
  emptyEmoji: { fontSize: 38 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: colors.label, marginTop: 8 },
  emptyText: { fontSize: 12, color: colors.labelSecondary, marginTop: 4 },
});
