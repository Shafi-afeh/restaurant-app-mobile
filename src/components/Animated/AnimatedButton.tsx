import React from 'react';
import { StyleSheet, Text, type ViewStyle } from 'react-native';

import { PressableScale } from '../ui/PressableScale';

interface AnimatedButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  style?: ViewStyle;
  accessibilityHint?: string;
}

export function AnimatedButton({ label, onPress, disabled = false, style, accessibilityHint }: AnimatedButtonProps) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      pressedScale={0.97}
      style={[styles.button, disabled && styles.disabled, style]}
    >
      <Text style={styles.label}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 48, paddingHorizontal: 18, paddingVertical: 13, borderRadius: 14, backgroundColor: '#1B5E20', alignItems: 'center', justifyContent: 'center' },
  disabled: { backgroundColor: '#AAB8AA' },
  label: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
});
