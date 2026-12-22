import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { colors, radius, shadow } from '../../theme/tokens';

interface SegmentedControlProps<T extends string> {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** iOS segmented control with a sliding white pill indicator. */
export function SegmentedControl<T extends string>({ options, value, onChange }: SegmentedControlProps<T>) {
  const [layouts, setLayouts] = useState<Partial<Record<T, { x: number; width: number }>>>({});
  const pillX = useSharedValue(2);
  const pillW = useSharedValue(0);
  const didInit = useRef(false);

  useEffect(() => {
    const layout = layouts[value];
    if (!layout) return;
    if (!didInit.current) {
      pillX.value = layout.x;
      pillW.value = layout.width;
      didInit.current = true;
      return;
    }
    pillX.value = withTiming(layout.x, { duration: 180 });
    pillW.value = withTiming(layout.width, { duration: 180 });
  }, [value, layouts, pillX, pillW]);

  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pillX.value }],
    width: pillW.value,
    opacity: pillW.value === 0 ? 0 : 1,
  }));

  const record = (key: T) => (e: LayoutChangeEvent) => {
    const { x, width } = e.nativeEvent.layout;
    setLayouts((prev) => ({ ...prev, [key]: { x, width } }));
  };

  return (
    <View style={styles.track}>
      <Animated.View style={[styles.pill, pillStyle]} />
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onLayout={record(option.value)}
            onPress={() => onChange(option.value)}
            style={styles.option}
          >
            <Text style={[styles.optionText, active && styles.optionTextActive]} numberOfLines={1}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: colors.fill,
    borderRadius: radius.sm,
    padding: 2,
    position: 'relative',
  },
  pill: {
    position: 'absolute',
    top: 2,
    bottom: 2,
    left: 0,
    backgroundColor: colors.surface,
    borderRadius: radius.xs,
    ...shadow.pill,
  },
  option: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 7, zIndex: 1 },
  optionText: { fontSize: 12, fontWeight: '600', color: colors.labelSecondary },
  optionTextActive: { color: colors.label, fontWeight: '700' },
});
