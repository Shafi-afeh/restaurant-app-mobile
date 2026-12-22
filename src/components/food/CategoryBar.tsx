// Horizontal category chips with emoji art — food-app style filter bar.

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../../theme/tokens';
import { PressableScale } from '../ui/PressableScale';
import { HorizontalScroll } from '../HorizontalScroll';
import { FOOD_ART } from './foodMeta';

export const CATEGORIES = ['All', 'Cooked meals', 'Bakery', 'Desserts', 'Drinks', 'Buffet', 'Produce'] as const;
export type CategoryName = (typeof CATEGORIES)[number];

const CATEGORY_EMOJI: Record<string, string> = {
  All: '🧺',
  'Cooked meals': FOOD_ART['Cooked meals'].emoji,
  Bakery: FOOD_ART.Bakery.emoji,
  Desserts: FOOD_ART.Desserts.emoji,
  Drinks: FOOD_ART.Drinks.emoji,
  Buffet: FOOD_ART.Buffet.emoji,
  Produce: FOOD_ART.Produce.emoji,
};

interface CategoryBarProps {
  value: CategoryName;
  onChange: (category: CategoryName) => void;
}

export function CategoryBar({ value, onChange }: CategoryBarProps) {
  return (
    <HorizontalScroll contentContainerStyle={styles.scroll}>
      {CATEGORIES.map((category) => {
        const active = value === category;
        return (
          <PressableScale
            key={category}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(category)}
            style={[styles.chip, active && styles.chipActive]}
          >
            <View style={[styles.chipIcon, active && styles.chipIconActive]}>
              <Text style={styles.chipEmoji}>{CATEGORY_EMOJI[category]}</Text>
            </View>
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{category}</Text>
          </PressableScale>
        );
      })}
    </HorizontalScroll>
  );
}

const styles = StyleSheet.create({
  scroll: { gap: 10, paddingVertical: 2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.surface,
    borderRadius: radius.full,
    paddingLeft: 5,
    paddingRight: 13,
    paddingVertical: 5,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  chipActive: { backgroundColor: colors.label, borderColor: colors.label },
  chipIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.fillSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipIconActive: { backgroundColor: 'rgba(255,255,255,0.16)' },
  chipEmoji: { fontSize: 16 },
  chipText: { fontSize: 12.5, fontWeight: '700', color: colors.label },
  chipTextActive: { color: '#FFFFFF' },
});
