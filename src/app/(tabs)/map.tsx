// Nearby tab — auto-requests GPS on open and shows the closest rescue
// boxes sorted by Haversine distance. Cross-platform (no react-native-maps),
// so this single file serves web and native.
// Design: featured "closest pick" hero + ranked grid, food-app style.

import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { MOCK_LISTINGS } from '../../data/listings';
import { FoodCard } from '../../components/food/FoodCard';
import { CategoryBar, type CategoryName } from '../../components/food/CategoryBar';
import { ListingSkeleton } from '../../components/Skeleton';
import { NetworkStatusBar } from '../../components/NetworkStatusBar';
import { NotificationBell } from '../../components/NotificationBell';
import { useLocationTracking } from '../../hooks/useLocationTracking';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { realtimeSync } from '../../services/realtimeSync';
import { useAppStore } from '../../store/useAppStore';
import { formatDistanceKm } from '../../utils/geo';
import { artFor, ratingFor, timeLeftLabel } from '../../components/food/foodMeta';
import { colors, radius, shadow } from '../../theme/tokens';
import { PressableScale } from '../../components/ui/PressableScale';

export default function NearbyScreen() {
  const { location, status, error, start } = useLocationTracking();
  const { width, horizontalPadding } = useResponsiveLayout();
  const [isInitializing, setIsInitializing] = useState(true);
  const [category, setCategory] = useState<CategoryName>('All');
  const listings = useAppStore((s) => s.listings);
  const setUserLocation = useAppStore((s) => s.setUserLocation);
  const [heroFailed, setHeroFailed] = useState(false);

  useEffect(() => {
    let mounted = true;
    realtimeSync.initialize(MOCK_LISTINGS)
      .catch((err) => console.warn('Food inventory initialization failed:', err))
      .finally(() => { if (mounted) setIsInitializing(false); });
    return () => { mounted = false; };
  }, []);

  // Ask for GPS automatically as soon as the tab opens.
  useEffect(() => {
    void start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (location) setUserLocation({ latitude: location.coords.latitude, longitude: location.coords.longitude });
  }, [location, setUserLocation]);

  const tracking = status === 'tracking';
  const requesting = status === 'requesting' || status === 'idle';

  const nearest = useMemo(() => [...listings]
    .filter((listing) => listing.status === 'available')
    .filter((listing) => category === 'All' || listing.category === category)
    .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity)),
    [listings, category]);

  const featured = nearest[0];
  const rest = nearest.slice(1);
  const columns = width >= 720 ? 2 : 1;

  const featuredArt = featured ? artFor(featured.category) : null;
  const featuredLeft = featured ? timeLeftLabel(featured.availableUntil) : null;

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
            <Text style={styles.eyebrow}>FOOD RESCUE</Text>
            <Text style={styles.title}>Nearest to you</Text>
            <View style={styles.locRow}>
              <Ionicons name={tracking ? 'navigate' : 'location-outline'} size={12} color={tracking ? colors.accent : colors.labelTertiary} />
              <Text style={styles.locText}>
                {tracking ? 'GPS on · sorted by distance' : 'Jakarta · GPS off'}
              </Text>
            </View>
          </View>
          <NotificationBell color={colors.label} />
        </View>

        {/* Location status strip */}
        {tracking ? (
          <Animated.View entering={FadeInDown.duration(300)} style={styles.liveStrip}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>Showing the closest rescue boxes first</Text>
          </Animated.View>
        ) : requesting ? (
          <View style={styles.liveStrip}>
            <ActivityIndicator size="small" color={colors.accent} />
            <Text style={styles.liveText}>Requesting location permission…</Text>
          </View>
        ) : (
          <Animated.View entering={FadeInDown.duration(300)}>
            <View style={styles.gpsCard}>
              <View style={styles.gpsIcon}>
                <Ionicons name="navigate" size={18} color={colors.accent} />
              </View>
              <View style={styles.gpsBody}>
                <Text style={styles.gpsTitle}>
                  {status === 'denied' ? 'Location permission denied' : status === 'services-off' ? 'Location services are off' : (error ?? 'Location unavailable')}
                </Text>
                <Text style={styles.gpsText}>
                  Enable location so we can sort rescue boxes by distance from you.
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
          <View style={styles.section}><ListingSkeleton count={3} /></View>
        ) : nearest.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>🧺</Text>
            <Text style={styles.emptyTitle}>Nothing nearby right now</Text>
            <Text style={styles.emptyText}>New rescue boxes appear as businesses share surplus.</Text>
          </View>
        ) : (
          <>
            {/* Featured closest pick */}
            {featured && featuredArt && featuredLeft && (
              <Animated.View entering={FadeInDown.duration(350)} style={styles.section}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionTitleRow}>
                    <Ionicons name="flash" size={15} color={colors.orange} />
                    <Text style={styles.sectionTitle}>Closest pick</Text>
                  </View>
                  <Text style={styles.sectionMeta}>{nearest.length} {nearest.length === 1 ? 'box' : 'boxes'} total</Text>
                </View>
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${featured.title}`}
                  onPress={() => router.push(`/listing/${featured.id}`)}
                  style={styles.heroCard}
                >
                  {featured.image && !heroFailed ? (
                    <Image source={{ uri: featured.image }} style={styles.heroImage} resizeMode="cover" onError={() => setHeroFailed(true)} />
                  ) : (
                    <LinearGradient colors={featuredArt.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.heroImage, styles.heroFallback]}>
                      <Text style={styles.heroEmoji}>{featuredArt.emoji}</Text>
                    </LinearGradient>
                  )}
                  <View style={styles.heroBadges}>
                    <View style={styles.heroFree}><Text style={styles.heroFreeText}>FREE</Text></View>
                    {tracking && featured.distanceKm != null && (
                      <View style={styles.heroDist}>
                        <Ionicons name="navigate" size={10} color="#FFFFFF" />
                        <Text style={styles.heroDistText}>{formatDistanceKm(featured.distanceKm)}</Text>
                      </View>
                    )}
                  </View>
                  <LinearGradient colors={['transparent', 'rgba(0,0,0,0.72)']} style={styles.heroScrim}>
                    <Text style={styles.heroTitle} numberOfLines={1}>{featured.title}</Text>
                    <Text style={styles.heroSub} numberOfLines={1}>
                      {featured.donorName} · ⭐ {ratingFor(featured.id).toFixed(1)} · {featured.servings} servings · {featuredLeft.label}
                    </Text>
                  </LinearGradient>
                </PressableScale>
              </Animated.View>
            )}

            {/* Rest of the list */}
            {rest.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Also near you</Text>
                  <Text style={styles.sectionMeta}>{rest.length} more</Text>
                </View>
                <View style={styles.grid}>
                  {rest.map((listing, index) => (
                    <Animated.View
                      key={listing.id}
                      entering={FadeInDown.delay(Math.min(index, 6) * 40).duration(300)}
                      style={[styles.gridCell, { width: `${100 / columns}%` }]}
                    >
                      <FoodCard listing={listing} style={styles.gridCard} />
                    </Animated.View>
                  ))}
                </View>
              </View>
            )}
          </>
        )}

        <Pressable accessibilityRole="button" style={styles.searchAll} onPress={() => router.push('/search')}>
          <Ionicons name="search" size={14} color={colors.accent} />
          <Text style={styles.searchAllText}>Search all surplus</Text>
        </Pressable>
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
  eyebrow: { fontSize: 10, fontWeight: '900', letterSpacing: 1.4, color: colors.accent },
  title: { fontSize: 23, fontWeight: '800', letterSpacing: -0.5, color: colors.label, marginTop: 2 },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  locText: { fontSize: 12, fontWeight: '600', color: colors.labelSecondary },
  liveStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.full,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 14,
    alignSelf: 'flex-start',
  },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.accent },
  liveText: { fontSize: 12, fontWeight: '700', color: colors.accent },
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
  heroCard: {
    height: 190,
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    ...shadow.raised,
  },
  heroImage: { width: '100%', height: '100%' },
  heroFallback: { alignItems: 'center', justifyContent: 'center' },
  heroEmoji: { fontSize: 52 },
  heroScrim: { position: 'absolute', left: 0, right: 0, bottom: 0, top: '40%', justifyContent: 'flex-end', padding: 14 },
  heroBadges: { position: 'absolute', top: 12, right: 12, flexDirection: 'row', gap: 6, zIndex: 2 },
  heroFree: { backgroundColor: '#1F9E55', borderRadius: radius.full, paddingHorizontal: 9, paddingVertical: 3 },
  heroFreeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900', letterSpacing: 0.6 },
  heroDist: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: radius.full, paddingHorizontal: 9, paddingVertical: 3 },
  heroDistText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800' },
  heroTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '800', letterSpacing: -0.2 },
  heroSub: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '600', marginTop: 3 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 },
  gridCell: { paddingHorizontal: 6, paddingBottom: 12 },
  gridCard: { width: '100%' },
  empty: { alignItems: 'center', paddingVertical: 40 },
  emptyEmoji: { fontSize: 38 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: colors.label, marginTop: 8 },
  emptyText: { fontSize: 12, color: colors.labelSecondary, marginTop: 4 },
  searchAll: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: 22,
    paddingVertical: 12,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.accent,
    alignSelf: 'center',
    paddingHorizontal: 22,
  },
  searchAllText: { color: colors.accent, fontWeight: '800', fontSize: 13 },
});
