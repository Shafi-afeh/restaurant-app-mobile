// Admin listings manager — segmented status filter, live search,
// inline status transitions, and removal. Changes flow through the
// global store so the customer map updates immediately.

import React, { useMemo, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { PressableScale } from '../../components/ui/PressableScale';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { TextField } from '../../components/ui/TextField';
import { cacheListings } from '../../services/offlineCache';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { useAppStore } from '../../store/useAppStore';
import { useNotificationStore } from '../../store/useNotificationStore';
import { colors, radius, type as typography } from '../../theme/tokens';
import { formatDistanceKm } from '../../utils/geo';
import type { FoodListing, ListingStatus } from '../../types';

type Filter = 'all' | 'available' | 'claimed' | 'expired';

const FILTER_OPTIONS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'available', label: 'Available' },
  { value: 'claimed', label: 'Claimed' },
  { value: 'expired', label: 'Expired' },
];

const NEXT_STATUS: Record<ListingStatus, { label: string; to: ListingStatus; icon: keyof typeof Ionicons.glyphMap }> = {
  available: { label: 'Mark claimed', to: 'claimed', icon: 'checkmark' },
  claimed: { label: 'Reopen', to: 'available', icon: 'refresh' },
  expired: { label: 'Reopen', to: 'available', icon: 'refresh' },
};

export default function AdminListingsScreen() {
  const { isTablet, horizontalPadding } = useResponsiveLayout();
  const listings = useAppStore((s) => s.listings);
  const updateListingStatus = useAppStore((s) => s.updateListingStatus);
  const removeListing = useAppStore((s) => s.removeListing);
  const pushNotification = useNotificationStore((s) => s.push);

  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return listings.filter((listing) => {
      const matchesFilter = filter === 'all' || listing.status === filter;
      const matchesQuery =
        !q ||
        listing.title.toLowerCase().includes(q) ||
        listing.donorName.toLowerCase().includes(q) ||
        listing.category.toLowerCase().includes(q);
      return matchesFilter && matchesQuery;
    });
  }, [listings, filter, query]);

  const counts = useMemo(
    () => ({
      all: listings.length,
      available: listings.filter((l) => l.status === 'available').length,
      claimed: listings.filter((l) => l.status === 'claimed').length,
      expired: listings.filter((l) => l.status === 'expired').length,
    }),
    [listings],
  );

  const persist = () => cacheListings(useAppStore.getState().listings);

  const transition = (listing: FoodListing) => {
    const to = NEXT_STATUS[listing.status].to;
    updateListingStatus(listing.id, to);
    pushNotification({
      kind: to === 'claimed' ? 'claim' : 'listing',
      title: to === 'claimed' ? 'Listing claimed' : 'Listing back online',
      body: `"${listing.title}" is now ${to}`,
    });
    void persist();
  };

  const expire = (listing: FoodListing) => {
    updateListingStatus(listing.id, 'expired');
    pushNotification({
      kind: 'listing',
      title: 'Listing expired',
      body: `"${listing.title}" is no longer available`,
    });
    void persist();
  };

  const confirmRemove = (listing: FoodListing) => {
    const doRemove = () => {
      removeListing(listing.id);
      pushNotification({
        kind: 'system',
        title: 'Listing removed',
        body: `"${listing.title}" was taken down by the admin`,
      });
      void persist();
    };
    if (typeof window !== 'undefined' && window.confirm) {
      if (window.confirm(`Remove "${listing.title}"?`)) doRemove();
      return;
    }
    Alert.alert('Remove listing', `Remove "${listing.title}"? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: doRemove },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={[styles.column, { paddingHorizontal: horizontalPadding }, isTablet && styles.columnTablet]}>
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text style={styles.title}>Listings</Text>
            <Text style={styles.subtitle}>{counts.available} available · {counts.claimed} claimed · {counts.expired} expired</Text>
          </View>
          <Button label="Add food" icon="add" size="sm" onPress={() => router.push('/admin/new-listing')} />
        </View>

        <TextField
          icon="search"
          placeholder="Search title, donor, category…"
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          containerStyle={styles.searchField}
        />

        <SegmentedControl options={FILTER_OPTIONS} value={filter} onChange={setFilter} />

        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <ManageableRow
              listing={item}
              onTransition={() => transition(item)}
              onExpire={() => expire(item)}
              onRemove={() => confirmRemove(item)}
            />
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="file-tray-outline" size={34} color={colors.labelTertiary} />
              <Text style={styles.emptyTitle}>Nothing here</Text>
              <Text style={styles.emptyText}>No listings match this filter.</Text>
            </View>
          }
        />
      </View>
    </SafeAreaView>
  );
}

function ManageableRow({
  listing,
  onTransition,
  onExpire,
  onRemove,
}: {
  listing: FoodListing;
  onTransition: () => void;
  onExpire: () => void;
  onRemove: () => void;
}) {
  const next = NEXT_STATUS[listing.status];
  const tone = listing.status === 'available' ? 'green' : listing.status === 'claimed' ? 'blue' : 'gray';

  return (
    <Card style={styles.row}>
      <View style={styles.rowTop}>
        <View style={styles.rowBody}>
          <Text style={styles.rowTitle} numberOfLines={1}>{listing.title}</Text>
          <Text style={styles.rowMeta} numberOfLines={1}>
            {listing.donorName} · {listing.servings} servings · {formatDistanceKm(listing.distanceKm)}
          </Text>
        </View>
        <Badge label={listing.status.toUpperCase()} tone={tone} />
      </View>

      <View style={styles.rowActions}>
        <ActionChip icon={next.icon} label={next.label} onPress={onTransition} />
        {listing.status !== 'expired' && (
          <ActionChip icon="time-outline" label="Expire" onPress={onExpire} />
        )}
        <ActionChip icon="trash-outline" label="Remove" danger onPress={onRemove} />
      </View>
    </Card>
  );
}

function ActionChip({ icon, label, onPress, danger = false }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; danger?: boolean }) {
  return (
    <PressableScale
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.actionChip, danger && styles.actionChipDanger]}
    >
      <Ionicons name={icon} size={13} color={danger ? colors.red : colors.accent} />
      <Text style={[styles.actionChipText, danger && styles.actionChipTextDanger]}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  column: { flex: 1, width: '100%', maxWidth: 620, alignSelf: 'center', paddingTop: 18 },
  columnTablet: { maxWidth: 860 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  headerText: { flex: 1 },
  title: { ...typography.title1 },
  subtitle: { ...typography.footnote, marginTop: 3 },
  searchField: { marginTop: 16, marginBottom: 12 },
  list: { flex: 1, marginTop: 12 },
  listContent: { paddingBottom: 28 },
  row: { marginBottom: 10 },
  rowTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  rowBody: { flex: 1 },
  rowTitle: { fontSize: 14, fontWeight: '700', color: colors.label },
  rowMeta: { fontSize: 12, color: colors.labelSecondary, marginTop: 3 },
  rowActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  actionChipDanger: { backgroundColor: colors.redSoft },
  actionChipText: { fontSize: 12, fontWeight: '700', color: colors.accent },
  actionChipTextDanger: { color: colors.red },
  empty: { alignItems: 'center', paddingTop: 60, gap: 6 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: colors.label },
  emptyText: { fontSize: 12.5, color: colors.labelSecondary },
});
