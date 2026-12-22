import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { PressableScale } from '../ui/PressableScale';
import { formatDistanceKm } from '../../utils/geo';
import type { FoodListing } from '../../types';

export function AnimatedListingCard({ listing, selected = false }: { listing: FoodListing; selected?: boolean }) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${listing.title}, ${listing.servings} servings, ${listing.status}`}
      onPress={() => router.push(`/listing/${listing.id}`)}
      pressedScale={0.985}
      style={[styles.card, selected && styles.selected]}
    >
      <View style={styles.row}>
        <Text style={styles.title} numberOfLines={1}>{listing.title}</Text>
        <Text style={styles.distance}>{formatDistanceKm(listing.distanceKm)}</Text>
      </View>
      <Text style={styles.meta} numberOfLines={1}>{listing.donorName} · {listing.servings} servings</Text>
      <View style={styles.footer}>
        <Text style={styles.category}>{listing.category}</Text>
        <Text style={[styles.status, listing.status === 'claimed' && styles.claimed]}>{listing.status === 'claimed' ? 'Claimed' : 'Available'}</Text>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, marginHorizontal: 8, marginVertical: 5, borderWidth: 1, borderColor: '#E5ECE5', shadowColor: '#183D1C', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  selected: { borderColor: '#2E7D32', backgroundColor: '#F1F8F1' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flex: 1, color: '#183D1C', fontSize: 15, fontWeight: '800' },
  distance: { color: '#2E7D32', fontSize: 12, fontWeight: '800' },
  meta: { color: '#68766A', fontSize: 12, marginTop: 7 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  category: { color: '#526454', fontSize: 11, fontWeight: '700' },
  status: { color: '#1B5E20', fontSize: 11, fontWeight: '800' },
  claimed: { color: '#777777' },
});
