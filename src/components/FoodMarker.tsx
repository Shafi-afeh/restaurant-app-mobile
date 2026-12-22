// Lightweight selected-state animation for map markers.
import React, { useEffect } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

interface FoodMarkerProps { label: string; selected?: boolean; claimed?: boolean }

export function FoodMarker({ label, selected, claimed }: FoodMarkerProps) {
  const scale = useSharedValue(selected ? 1.18 : 1);
  useEffect(() => {
    scale.value = withSpring(selected ? 1.18 : 1, { damping: 12, stiffness: 220 });
  }, [selected, scale]);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={[styles.pin, claimed && styles.pinClaimed, selected && styles.pinSelected, animatedStyle]}>
      <Text style={styles.pinText}>{label}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pin: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#2E7D32', borderWidth: 2, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', shadowColor: '#000000', shadowOpacity: 0.2, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 4 },
  pinSelected: { backgroundColor: '#1565C0' },
  pinClaimed: { backgroundColor: '#929B93' },
  pinText: { color: '#FFFFFF', fontWeight: '900', fontSize: 13 },
});
