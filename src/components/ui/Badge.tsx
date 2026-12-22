import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../../theme/tokens';

type BadgeTone = 'green' | 'gray' | 'orange' | 'red' | 'blue' | 'purple';

const TONES: Record<BadgeTone, { bg: string; fg: string }> = {
  green: { bg: colors.accentSoft, fg: colors.accent },
  gray: { bg: colors.fill, fg: colors.labelSecondary },
  orange: { bg: colors.orangeSoft, fg: '#B25000' },
  red: { bg: colors.redSoft, fg: colors.red },
  blue: { bg: colors.blueSoft, fg: colors.blue },
  purple: { bg: colors.purpleSoft, fg: colors.purple },
};

export function Badge({ label, tone = 'gray' }: { label: string; tone?: BadgeTone }) {
  const t = TONES[tone];
  return (
    <View style={[styles.badge, { backgroundColor: t.bg }]}>
      <Text style={[styles.text, { color: t.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { borderRadius: radius.full, paddingHorizontal: 9, paddingVertical: 3, alignSelf: 'flex-start' },
  text: { fontSize: 11, fontWeight: '700', letterSpacing: 0.1 },
});
