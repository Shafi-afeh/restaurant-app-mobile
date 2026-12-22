// Admin dashboard — KPI tiles, category distribution, impact estimate,
// live ops actions, and the freshest listings. Apple-style grouped layout.

import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { StatTile } from '../../components/ui/StatTile';
import { Button } from '../../components/ui/Button';
import { NotificationBell } from '../../components/NotificationBell';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { realtimeSync } from '../../services/realtimeSync';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import { colors, radius, type as typography, hitSlop } from '../../theme/tokens';
import type { FoodListing, RealtimeEvent } from '../../types';

const CATEGORY_META: Record<string, { icon: keyof typeof Ionicons.glyphMap; tint: string; soft: string }> = {
  'Cooked meals': { icon: 'restaurant', tint: colors.accent, soft: colors.accentSoft },
  Bakery: { icon: 'cafe', tint: '#B25000', soft: colors.orangeSoft },
  Buffet: { icon: 'fast-food', tint: colors.blue, soft: colors.blueSoft },
  Produce: { icon: 'nutrition', tint: colors.purple, soft: colors.purpleSoft },
};

const CO2_KG_PER_SERVING = 2.5;

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function AdminDashboard() {
  const { isTablet, horizontalPadding } = useResponsiveLayout();
  const user = useAuthStore((s) => s.user);
  const listings = useAppStore((s) => s.listings);
  const pendingActions = useAppStore((s) => s.pendingOfflineActions);
  const connectionStatus = useAppStore((s) => s.connectionStatus);
  const lastSyncTime = useAppStore((s) => s.lastSyncTime);
  const [recentEvents, setRecentEvents] = useState<RealtimeEvent[]>([]);

  useEffect(() => {
    const sub = realtimeSync.events$.subscribe((event) => {
      setRecentEvents((prev) => [event, ...prev].slice(0, 5));
    });
    return () => sub.unsubscribe();
  }, []);

  const stats = useMemo(() => {
    const available = listings.filter((l) => l.status === 'available');
    const claimed = listings.filter((l) => l.status === 'claimed');
    const servingsAvailable = available.reduce((sum, l) => sum + l.servings, 0);
    const servingsRescued = claimed.reduce((sum, l) => sum + l.servings, 0);
    return {
      total: listings.length,
      available: available.length,
      claimed: claimed.length,
      servingsAvailable,
      servingsRescued,
      co2Kg: Math.round(servingsRescued * CO2_KG_PER_SERVING * 10) / 10,
    };
  }, [listings]);

  const categoryBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const listing of listings) {
      counts.set(listing.category, (counts.get(listing.category) ?? 0) + 1);
    }
    const max = Math.max(1, ...counts.values());
    return [...counts.entries()].map(([category, count]) => ({
      category,
      count,
      ratio: count / max,
    }));
  }, [listings]);

  const freshest = useMemo(() => listings.slice(0, 4), [listings]);
  const connected = connectionStatus === 'connected';
  const firstName = user?.name.split(' ')[0] ?? 'Admin';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.scroll, { paddingHorizontal: horizontalPadding }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.column, isTablet && styles.columnTablet]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={styles.greeting}>{greeting()}, {firstName}</Text>
              <Text style={styles.headerSub}>
                {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
              </Text>
            </View>
            <View style={styles.headerActions}>
              <View style={styles.bellWrap}>
                <NotificationBell color={colors.label} />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open profile"
                hitSlop={hitSlop}
                onPress={() => router.push('/profile')}
              >
                <Avatar name={user?.name ?? 'Admin'} size={44} backgroundColor={colors.label} />
              </Pressable>
            </View>
          </View>

          {/* Connection strip */}
          <View style={[styles.connStrip, !connected && styles.connStripWarn]}>
            <View style={[styles.connDot, { backgroundColor: connected ? colors.accentBright : colors.orange }]} />
            <Text style={styles.connText}>
              {connected ? 'Real-time pipeline live' : connectionStatus === 'reconnecting' ? 'Reconnecting…' : 'Offline — serving cached data'}
            </Text>
            {pendingActions.length > 0 ? (
              <Text style={styles.connQueue}>{pendingActions.length} queued</Text>
            ) : lastSyncTime ? (
              <Text style={styles.connMeta}>Synced {new Date(lastSyncTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
            ) : null}
          </View>

          {/* KPI grid */}
          <Animated.View entering={FadeInDown.duration(350)} style={styles.grid}>
            <StatTile icon="cube" tint={colors.accent} tintSoft={colors.accentSoft} value={stats.available} label="Available now" />
            <View style={styles.gridGap} />
            <StatTile icon="checkmark-circle" tint={colors.blue} tintSoft={colors.blueSoft} value={stats.claimed} label="Claimed" />
          </Animated.View>
          <Animated.View entering={FadeInDown.delay(60).duration(350)} style={styles.grid}>
            <StatTile icon="people" tint={colors.purple} tintSoft={colors.purpleSoft} value={stats.servingsAvailable} label="Servings open" />
            <View style={styles.gridGap} />
            <StatTile icon="cloud-upload" tint={colors.orange} tintSoft={colors.orangeSoft} value={pendingActions.length} label="Offline queue" />
          </Animated.View>

          {/* Impact */}
          <Animated.View entering={FadeInDown.delay(120).duration(350)}>
            <Card style={styles.impactCard}>
              <View style={styles.impactRow}>
                <View style={styles.impactItem}>
                  <Text style={styles.impactValue}>{stats.servingsRescued}</Text>
                  <Text style={styles.impactLabel}>Meals rescued</Text>
                </View>
                <View style={styles.impactDivider} />
                <View style={styles.impactItem}>
                  <Text style={styles.impactValue}>{stats.co2Kg}<Text style={styles.impactUnit}> kg</Text></Text>
                  <Text style={styles.impactLabel}>CO₂e avoided</Text>
                </View>
                <View style={styles.impactDivider} />
                <View style={styles.impactItem}>
                  <Text style={styles.impactValue}>{stats.total}</Text>
                  <Text style={styles.impactLabel}>Total listings</Text>
                </View>
              </View>
            </Card>
          </Animated.View>

          {/* Category distribution */}
          <Animated.View entering={FadeInDown.delay(180).duration(350)}>
            <Card>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Inventory mix</Text>
                <Text style={styles.cardMeta}>{stats.total} listings</Text>
              </View>
              {categoryBreakdown.length === 0 ? (
                <Text style={styles.emptyText}>No listings yet.</Text>
              ) : (
                categoryBreakdown.map(({ category, count, ratio }) => {
                  const meta = CATEGORY_META[category] ?? { icon: 'pricetag', tint: colors.labelSecondary, soft: colors.fill };
                  return (
                    <View key={category} style={styles.catRow}>
                      <View style={[styles.catIcon, { backgroundColor: meta.soft }]}>
                        <Ionicons name={meta.icon} size={14} color={meta.tint} />
                      </View>
                      <Text style={styles.catName} numberOfLines={1}>{category}</Text>
                      <View style={styles.catTrack}>
                        <View style={[styles.catFill, { flex: ratio, backgroundColor: meta.tint }]} />
                        <View style={{ flex: 1 - ratio }} />
                      </View>
                      <Text style={styles.catCount}>{count}</Text>
                    </View>
                  );
                })
              )}
            </Card>
          </Animated.View>

          {/* Live ops */}
          <Animated.View entering={FadeInDown.delay(240).duration(350)}>
            <Card>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Live operations</Text>
                <Badge label={connected ? 'ONLINE' : 'OFFLINE'} tone={connected ? 'green' : 'orange'} />
              </View>
              <View style={styles.actionsRow}>
                <Button
                  label="Broadcast listing"
                  icon="megaphone-outline"
                  variant="tinted"
                  size="md"
                  onPress={() => realtimeSync.simulateIncomingListing()}
                  style={styles.actionBtn}
                />
                <Button
                  label="Simulate claim"
                  icon="pricetag-outline"
                  variant="secondary"
                  size="md"
                  onPress={() => realtimeSync.simulateListingClaimed()}
                  style={styles.actionBtn}
                />
              </View>
              <Button
                label={connected ? 'Go offline (demo)' : 'Reconnect'}
                icon={connected ? 'cloud-offline-outline' : 'wifi'}
                variant="ghost"
                size="sm"
                onPress={() => realtimeSync.toggleConnection()}
                style={styles.connToggle}
              />
            </Card>
          </Animated.View>

          {/* Live event ticker */}
          {recentEvents.length > 0 && (
            <Animated.View entering={FadeInDown.delay(300).duration(350)}>
              <Card>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>Live events</Text>
                  <Ionicons name="pulse" size={15} color={colors.accentBright} />
                </View>
                {recentEvents.map((event) => (
                  <View key={event.id} style={styles.eventRow}>
                    <View style={styles.eventDot} />
                    <Text style={styles.eventText} numberOfLines={1}>{event.message}</Text>
                    <Text style={styles.eventTime}>
                      {new Date(event.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </Text>
                  </View>
                ))}
              </Card>
            </Animated.View>
          )}

          {/* Freshest listings */}
          <Animated.View entering={FadeInDown.delay(340).duration(350)} style={styles.recentSection}>
            <View style={styles.cardHeader}>
              <Text style={styles.sectionTitle}>Newest surplus</Text>
              <Pressable accessibilityRole="button" hitSlop={hitSlop} onPress={() => router.push('/admin/listings')}>
                <Text style={styles.seeAll}>See all</Text>
              </Pressable>
            </View>
            {freshest.map((listing) => (
              <ListingRow key={listing.id} listing={listing} />
            ))}
          </Animated.View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function ListingRow({ listing }: { listing: FoodListing }) {
  const meta = CATEGORY_META[listing.category] ?? { icon: 'pricetag' as const, tint: colors.labelSecondary, soft: colors.fill };
  return (
    <Card style={styles.listRow} padded={false}>
      <View style={[styles.listIcon, { backgroundColor: meta.soft }]}>
        <Ionicons name={meta.icon} size={17} color={meta.tint} />
      </View>
      <View style={styles.listBody}>
        <Text style={styles.listTitle} numberOfLines={1}>{listing.title}</Text>
        <Text style={styles.listMeta} numberOfLines={1}>
          {listing.donorName} · {listing.servings} servings
        </Text>
      </View>
      <Badge
        label={listing.status.toUpperCase()}
        tone={listing.status === 'available' ? 'green' : listing.status === 'claimed' ? 'blue' : 'gray'}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: { paddingTop: 18, paddingBottom: 36 },
  column: { width: '100%', maxWidth: 620, alignSelf: 'center' },
  columnTablet: { maxWidth: 860 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  headerText: { flex: 1, marginRight: 12 },
  greeting: { ...typography.title1 },
  headerSub: { ...typography.footnote, marginTop: 3 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  bellWrap: { paddingTop: 2 },
  connStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.md,
    paddingHorizontal: 13,
    paddingVertical: 9,
    marginBottom: 14,
  },
  connStripWarn: { backgroundColor: colors.orangeSoft },
  connDot: { width: 8, height: 8, borderRadius: 4 },
  connText: { flex: 1, fontSize: 12.5, fontWeight: '700', color: colors.label },
  connQueue: { fontSize: 11.5, fontWeight: '700', color: '#B25000' },
  connMeta: { fontSize: 11.5, fontWeight: '500', color: colors.labelSecondary },
  grid: { flexDirection: 'row', marginBottom: 12 },
  gridGap: { width: 12 },
  impactCard: { marginBottom: 12 },
  impactRow: { flexDirection: 'row', alignItems: 'center' },
  impactItem: { flex: 1, alignItems: 'center' },
  impactValue: { fontSize: 21, fontWeight: '800', letterSpacing: -0.4, color: colors.label },
  impactUnit: { fontSize: 13, fontWeight: '700', color: colors.labelSecondary },
  impactLabel: { fontSize: 11, fontWeight: '500', color: colors.labelSecondary, marginTop: 3 },
  impactDivider: { width: StyleSheet.hairlineWidth, height: 34, backgroundColor: colors.separator },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  cardTitle: { ...typography.title3 },
  cardMeta: { ...typography.caption },
  emptyText: { ...typography.footnote },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  catIcon: { width: 26, height: 26, borderRadius: radius.xs, alignItems: 'center', justifyContent: 'center' },
  catName: { width: 92, fontSize: 12.5, fontWeight: '600', color: colors.label },
  catTrack: { flex: 1, flexDirection: 'row', height: 7, backgroundColor: colors.fill, borderRadius: 4, overflow: 'hidden' },
  catFill: { borderRadius: 4 },
  catCount: { width: 22, textAlign: 'right', fontSize: 12.5, fontWeight: '700', color: colors.label, fontVariant: ['tabular-nums'] },
  actionsRow: { flexDirection: 'row', gap: 10 },
  actionBtn: { flex: 1 },
  connToggle: { alignSelf: 'center', marginTop: 8 },
  eventRow: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 5 },
  eventDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accentBright },
  eventText: { flex: 1, fontSize: 12.5, color: colors.labelSecondary },
  eventTime: { fontSize: 11, color: colors.labelTertiary, fontVariant: ['tabular-nums'] },
  recentSection: { marginTop: 4 },
  sectionTitle: { ...typography.title3 },
  seeAll: { fontSize: 13, fontWeight: '700', color: colors.blue },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 12, marginBottom: 8 },
  listIcon: { width: 38, height: 38, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  listBody: { flex: 1 },
  listTitle: { fontSize: 13.5, fontWeight: '700', color: colors.label },
  listMeta: { fontSize: 11.5, color: colors.labelSecondary, marginTop: 2 },
});
