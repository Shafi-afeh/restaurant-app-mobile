import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../../theme/tokens';
import { Card } from './Card';

interface StatTileProps {
  icon: keyof typeof Ionicons.glyphMap;
  tint: string;
  tintSoft: string;
  value: string | number;
  label: string;
  delta?: string;
}

/** Compact KPI tile for dashboards — tinted icon well, large value, small label. */
export function StatTile({ icon, tint, tintSoft, value, label, delta }: StatTileProps) {
  return (
    <Card style={styles.tile}>
      <View style={styles.topRow}>
        <View style={[styles.iconWell, { backgroundColor: tintSoft }]}>
          <Ionicons name={icon} size={17} color={tint} />
        </View>
        {delta ? <Text style={styles.delta}>{delta}</Text> : null}
      </View>
      <Text style={styles.value}>{value}</Text>
      <Text style={styles.label} numberOfLines={1}>{label}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, minWidth: 140 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconWell: { width: 34, height: 34, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  delta: { fontSize: 11, fontWeight: '700', color: colors.accentBright },
  value: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5, color: colors.label, marginTop: 10 },
  label: { fontSize: 12, fontWeight: '500', color: colors.labelSecondary, marginTop: 2 },
});
