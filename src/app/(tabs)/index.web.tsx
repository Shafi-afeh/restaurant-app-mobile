// Web home — food-delivery style storefront: top bar, hero banner,
// category chips, "ending soon" carousel and a responsive card grid.

import React, { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { CategoryBar, type CategoryName } from '../../components/food/CategoryBar';
import { FoodCard } from '../../components/food/FoodCard';
import { NotificationBell } from '../../components/NotificationBell';
import { Avatar } from '../../components/ui/Avatar';
import { MOCK_LISTINGS } from '../../data/listings';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { realtimeSync } from '../../services/realtimeSync';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import { HorizontalScroll } from '../../components/HorizontalScroll';
import { timeLeftLabel } from '../../components/food/foodMeta';
import { colors, radius, shadow } from '../../theme/tokens';

export default function WebHomeScreen() {
  const { isTablet, width } = useResponsiveLayout();
  const user = useAuthStore((s) => s.user);
  const listings = useAppStore((state) => state.listings);
  const connectionStatus = useAppStore((s) => s.connectionStatus);
  const [category, setCategory] = useState<CategoryName>('All');

  useEffect(() => {
    realtimeSync.initialize(MOCK_LISTINGS);
  }, []);

  const available = useMemo(
    () => listings.filter((listing) => listing.status === 'available'),
    [listings],
  );

  const filtered = useMemo(
    () => (category === 'All' ? available : available.filter((l) => l.category === category)),
    [available, category],
  );

  const endingSoon = useMemo(
    () =>
      available
        .filter((l) => timeLeftLabel(l.availableUntil).urgent)
        .sort((a, b) => new Date(a.availableUntil).getTime() - new Date(b.availableUntil).getTime())
        .slice(0, 6),
    [available],
  );

  const connected = connectionStatus === 'connected';
  const totalServings = available.reduce((sum, l) => sum + l.servings, 0);
  const columns = width >= 1100 ? 4 : width >= 860 ? 3 : isTablet ? 3 : 2;

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.pageContent} showsVerticalScrollIndicator={false}>
      {/* Top bar */}
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <Image source={require('../../../assets/logo.png')} style={styles.brandLogo} />
          <Text style={styles.brandName}>RescueBite</Text>
        </View>

        <Pressable
          accessibilityRole="button"
          style={styles.searchPill}
          onPress={() => router.push('/search')}
        >
          <Ionicons name="search" size={15} color={colors.labelTertiary} />
          <Text style={styles.searchPlaceholder} numberOfLines={1}>Search food, restaurants, cuisine…</Text>
        </Pressable>

        <View style={styles.topActions}>
          <NotificationBell color={colors.label} />
          <Pressable accessibilityRole="button" accessibilityLabel="Open profile" onPress={() => router.push('/profile')}>
            <Avatar name={user?.name ?? 'Guest'} size={34} backgroundColor={colors.accent} />
          </Pressable>
        </View>
      </View>

      {/* Hero */}
      <Animated.View entering={FadeInDown.duration(400)}>
        <LinearGradient colors={['#0E7A3D', '#0A5C2F']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <View style={styles.heroGlow} />
          <View style={styles.heroGlowSmall} />
          <View style={styles.heroLeft}>
            <View style={[styles.livePill, !connected && styles.livePillWarn]}>
              <View style={[styles.liveDot, { backgroundColor: connected ? '#7DF0A6' : colors.orange }]} />
              <Text style={styles.liveText}>{connected ? 'Live surplus feed' : 'Offline mode'}</Text>
            </View>
            <Text style={styles.heroTitle}>Good food shouldn{'\u2019'}t go to waste.</Text>
            <Text style={styles.heroSub}>
              Rescue surplus meals from restaurants near you — free or near-free pickup, every day.
            </Text>
            <View style={styles.heroChips}>
              <View style={styles.heroChip}>
                <Ionicons name="bicycle" size={12} color="#BDF3D2" />
                <Text style={styles.heroChipText}>Free pickup</Text>
              </View>
              <View style={styles.heroChip}>
                <Ionicons name="leaf" size={12} color="#BDF3D2" />
                <Text style={styles.heroChipText}>Zero waste</Text>
              </View>
              <View style={styles.heroChip}>
                <Ionicons name="flash" size={12} color="#BDF3D2" />
                <Text style={styles.heroChipText}>Live feed</Text>
              </View>
            </View>
            <View style={styles.heroStats}>
              <View style={styles.heroStatBlock}>
                <Text style={styles.heroStatNum}>{available.length}</Text>
                <Text style={styles.heroStatLabel}>rescue boxes live</Text>
              </View>
              <View style={styles.heroStatDivider} />
              <View style={styles.heroStatBlock}>
                <Text style={styles.heroStatNum}>{totalServings}</Text>
                <Text style={styles.heroStatLabel}>servings open</Text>
              </View>
              <View style={styles.heroStatDivider} />
              <View style={styles.heroStatBlock}>
                <Text style={styles.heroStatNum}>{Math.round(totalServings * 2.5)}kg</Text>
                <Text style={styles.heroStatLabel}>CO₂e saved</Text>
              </View>
            </View>
          </View>
          <View style={styles.heroImageWrap}>
            <Image
              source={{ uri: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?q=80&w=600&auto=format&fit=crop' }}
              style={styles.heroImage}
              resizeMode="cover"
            />
            <View style={styles.heroImageBadge}>
              <Ionicons name="heart" size={11} color="#FFFFFF" />
              <Text style={styles.heroImageBadgeText}>Today</Text>
            </View>
          </View>
        </LinearGradient>
      </Animated.View>

      {/* Categories */}
      <View style={styles.section}>
        <CategoryBar value={category} onChange={setCategory} />
      </View>

      {/* Ending soon */}
      {endingSoon.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleRow}>
              <Ionicons name="flame" size={16} color={colors.red} />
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

      {/* All surplus grid */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{category === 'All' ? 'All surplus near you' : category}</Text>
          <Text style={styles.sectionMeta}>{filtered.length} {filtered.length === 1 ? 'box' : 'boxes'}</Text>
        </View>
        {filtered.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>🧺</Text>
            <Text style={styles.emptyTitle}>Nothing in this category right now</Text>
            <Text style={styles.emptyText}>New rescue boxes appear as businesses share surplus.</Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {filtered.map((listing) => (
              <View key={listing.id} style={[styles.gridCell, { width: `${100 / columns}%` }]}>
                <FoodCard listing={listing} style={styles.gridCard} />
              </View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  pageContent: { paddingBottom: 48, width: '100%', maxWidth: 1180, alignSelf: 'center' },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    rowGap: 10,
    gap: 14,
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandLogo: { width: 28, height: 28, borderRadius: 7 },
  brandMark: {
    width: 30,
    height: 30,
    borderRadius: radius.sm,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: { fontSize: 17, fontWeight: '800', letterSpacing: -0.3, color: colors.label },
  searchPill: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 240,
    minWidth: 180,
    maxWidth: 460,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.fillSecondary,
    borderRadius: radius.full,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  searchPlaceholder: { fontSize: 13, color: colors.labelTertiary, flex: 1 },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 14 },

  hero: {
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: radius.xl,
    padding: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    rowGap: 22,
    overflow: 'hidden',
    ...shadow.raised,
  },
  heroGlow: {
    position: 'absolute',
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: 'rgba(255,255,255,0.07)',
    top: -140,
    right: -80,
  },
  heroGlowSmall: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(255,255,255,0.05)',
    bottom: -90,
    left: '30%',
  },
  heroLeft: { flex: 1, minWidth: 250, maxWidth: 560 },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 12,
  },
  livePillWarn: { backgroundColor: 'rgba(0,0,0,0.18)' },
  liveDot: { width: 7, height: 7, borderRadius: 4 },
  liveText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF', letterSpacing: 0.3 },
  heroTitle: { fontSize: 30, fontWeight: '800', letterSpacing: -0.6, color: '#FFFFFF', lineHeight: 36 },
  heroSub: { fontSize: 14, color: 'rgba(255,255,255,0.82)', marginTop: 8, lineHeight: 20, maxWidth: 430 },
  heroChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  heroChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: radius.full,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  heroChipText: { color: '#E7F9EE', fontSize: 11.5, fontWeight: '700' },
  heroStats: { flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: 20 },
  heroStatBlock: {},
  heroStatNum: { fontSize: 20, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.4 },
  heroStatLabel: { fontSize: 11, color: 'rgba(255,255,255,0.75)', marginTop: 1 },
  heroStatDivider: { width: 1, height: 26, backgroundColor: 'rgba(255,255,255,0.3)' },
  heroImageWrap: { position: 'relative', alignSelf: 'center' },
  heroImage: {
    width: 190,
    height: 190,
    borderRadius: radius.xl,
    borderWidth: 4,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  heroImageBadge: {
    position: 'absolute',
    bottom: -8,
    left: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#D6336C',
    borderRadius: radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  heroImageBadgeText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800' },

  section: { marginTop: 24, paddingHorizontal: 20 },
  sectionHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sectionTitle: { fontSize: 18, fontWeight: '800', letterSpacing: -0.3, color: colors.label },
  sectionMeta: { fontSize: 12, fontWeight: '600', color: colors.labelTertiary },
  carousel: { gap: 12, paddingVertical: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 },
  gridCell: { paddingHorizontal: 6, paddingBottom: 12 },
  gridCard: { width: '100%' },

  empty: { alignItems: 'center', paddingVertical: 48 },
  emptyEmoji: { fontSize: 42 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: colors.label, marginTop: 10 },
  emptyText: { fontSize: 12.5, color: colors.labelSecondary, marginTop: 5 },
});
