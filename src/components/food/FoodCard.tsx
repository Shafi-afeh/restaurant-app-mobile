// Food-delivery style listing card — real food photo (Unsplash CDN) over a
// category gradient; emoji art shows if the image is missing or fails.
// FREE badge + urgency pill + rating · servings · distance meta.
// Two layouts: 'card' (image on top, for grids/carousels) and 'row' (image left).

import React, { memo, useState } from 'react';
import { Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import { colors, radius, shadow } from '../../theme/tokens';
import { PressableScale } from '../ui/PressableScale';
import { formatDistanceKm } from '../../utils/geo';
import { artFor, ratingFor, timeLeftLabel } from './foodMeta';
import type { FoodListing } from '../../types';

interface FoodCardProps {
  listing: FoodListing;
  layout?: 'card' | 'row';
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const FoodCard = memo(function FoodCard({ listing, layout = 'card', selected = false, style }: FoodCardProps) {
  const art = artFor(listing.category);
  const left = timeLeftLabel(listing.availableUntil);
  const claimed = listing.status !== 'available';
  const [imageFailed, setImageFailed] = useState(false);
  const imageUri = listing.image ?? art.image;
  const showImage = !!imageUri && !imageFailed;

  const artTile = (sizeStyle: StyleProp<ViewStyle>, emojiSize: number) => (
    <LinearGradient colors={art.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={sizeStyle}>
      {showImage ? (
        <Image
          source={{ uri: imageUri }}
          style={styles.image}
          resizeMode="cover"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <Text style={{ fontSize: emojiSize }}>{art.emoji}</Text>
      )}
    </LinearGradient>
  );

  const urgencyPill = !claimed && !left.expired && (
    <View style={[styles.timePill, left.urgent && styles.timePillUrgent]}>
      <Ionicons name="time-outline" size={10} color={left.urgent ? '#FFFFFF' : colors.labelSecondary} />
      <Text style={[styles.timePillText, left.urgent && styles.timePillTextUrgent]}>{left.label}</Text>
    </View>
  );

  const freeBadge = !claimed && (
    <View style={styles.freeBadge}>
      <Text style={styles.freeBadgeText}>FREE</Text>
    </View>
  );

  const claimedOverlay = claimed && (
    <View style={styles.claimedOverlay}>
      <Text style={styles.claimedText}>{listing.status === 'expired' ? 'Expired' : 'Claimed'}</Text>
    </View>
  );

  const meta = (
    <View style={styles.metaRow}>
      <Ionicons name="star" size={11} color="#FFB01E" />
      <Text style={styles.metaText}>{ratingFor(listing.id).toFixed(1)}</Text>
      <Text style={styles.metaDot}>·</Text>
      <Text style={styles.metaText}>{listing.servings} servings</Text>
      <Text style={styles.metaDot}>·</Text>
      <Ionicons name="location-outline" size={11} color={colors.labelTertiary} />
      <Text style={styles.metaText}>{formatDistanceKm(listing.distanceKm)}</Text>
    </View>
  );

  if (layout === 'row') {
    return (
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`${listing.title}, ${listing.servings} servings, ${listing.status}`}
        onPress={() => router.push(`/listing/${listing.id}`)}
        pressedScale={0.985}
        style={[styles.rowCard, selected && styles.selected, claimed && styles.dimmed, style]}
      >
        <View>
          {artTile(styles.rowArt, 32)}
          {claimedOverlay}
        </View>
        <View style={styles.rowBody}>
          <Text style={styles.rowTitle} numberOfLines={1}>{listing.title}</Text>
          <Text style={styles.rowDonor} numberOfLines={1}>{listing.donorName}</Text>
          {meta}
        </View>
        <View style={styles.rowRight}>
          {freeBadge}
          {urgencyPill}
        </View>
      </PressableScale>
    );
  }

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${listing.title}, ${listing.servings} servings, ${listing.status}`}
      onPress={() => router.push(`/listing/${listing.id}`)}
      pressedScale={0.97}
      style={[styles.card, selected && styles.selected, claimed && styles.dimmed, style]}
    >
      <View>
        {artTile(styles.art, 44)}
        <View style={styles.badgesRow}>
          {freeBadge}
          {urgencyPill}
        </View>
        {claimedOverlay}
      </View>
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={1}>{listing.title}</Text>
        <Text style={styles.donor} numberOfLines={1}>{listing.donorName}</Text>
        {meta}
      </View>
    </PressableScale>
  );
});

const ART_HEIGHT = 120;

const styles = StyleSheet.create({
  card: {
    width: 190,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    ...shadow.card,
  },
  art: { height: ART_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  image: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%' },
  badgesRow: { position: 'absolute', top: 8, left: 8, right: 8, flexDirection: 'row', justifyContent: 'space-between' },
  freeBadge: {
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: radius.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  freeBadgeText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.5, color: colors.accent },
  timePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: radius.full,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  timePillUrgent: { backgroundColor: colors.red },
  timePillText: { fontSize: 10, fontWeight: '800', color: colors.labelSecondary },
  timePillTextUrgent: { color: '#FFFFFF' },
  claimedOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(29,29,31,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
  },
  claimedText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    backgroundColor: 'rgba(0,0,0,0.35)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  body: { padding: 11 },
  title: { fontSize: 13.5, fontWeight: '800', color: colors.label },
  donor: { fontSize: 11.5, color: colors.labelSecondary, marginTop: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 7 },
  metaText: { fontSize: 11, fontWeight: '600', color: colors.labelSecondary },
  metaDot: { fontSize: 11, color: colors.labelTertiary },
  selected: { borderColor: colors.accent, borderWidth: 1.5 },
  dimmed: { opacity: 0.92 },

  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    ...shadow.card,
  },
  rowArt: { width: 76, height: 76, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  rowBody: { flex: 1 },
  rowTitle: { fontSize: 14, fontWeight: '800', color: colors.label },
  rowDonor: { fontSize: 11.5, color: colors.labelSecondary, marginTop: 2 },
  rowRight: { alignItems: 'flex-end', gap: 5 },
});
