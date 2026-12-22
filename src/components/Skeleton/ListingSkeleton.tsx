import React from 'react';
import { View, StyleSheet } from 'react-native';
import { SkeletonBox } from './SkeletonBox';

export function ListingSkeleton({ horizontal = false, count = 3 }: { horizontal?: boolean; count?: number }) {
  return (
    <View style={[styles.container, horizontal && styles.horizontal]}>
      {Array.from({ length: count }, (_, index) => (
        <View key={index} style={[styles.card, horizontal && styles.horizontalCard]}>
          <View style={styles.topRow}>
            <SkeletonBox width="58%" height={16} />
            <SkeletonBox width={54} height={16} radius={12} />
          </View>
          <SkeletonBox width="76%" height={12} />
          <SkeletonBox width="48%" height={12} />
          <View style={styles.bottomRow}>
            <SkeletonBox width={82} height={25} radius={14} />
            <SkeletonBox width={64} height={12} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function SearchResultsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <View style={styles.searchSkeleton}>
      {Array.from({ length: count }, (_, index) => (
        <View key={index} style={styles.searchCard}>
          <SkeletonBox width="64%" height={16} />
          <SkeletonBox width="42%" height={12} />
          <SkeletonBox width="82%" height={12} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 8, gap: 8 },
  horizontal: { flexDirection: 'row' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, gap: 10, borderWidth: 1, borderColor: '#E8EEE8' },
  horizontalCard: { width: 260 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bottomRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 },
  searchSkeleton: { padding: 12, gap: 10 },
  searchCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, gap: 10, borderWidth: 1, borderColor: '#E8EEE8' },
});
