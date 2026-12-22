import React from 'react';
import { ActivityIndicator, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, hitSlop } from '../../theme/tokens';
import { PressableScale } from './PressableScale';

type ButtonVariant = 'primary' | 'secondary' | 'tinted' | 'danger' | 'ghost';
type ButtonSize = 'lg' | 'md' | 'sm';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
}

const VARIANT_STYLES: Record<ButtonVariant, { bg: string; fg: string }> = {
  primary: { bg: colors.accent, fg: '#FFFFFF' },
  secondary: { bg: colors.fill, fg: colors.label },
  tinted: { bg: colors.accentSoft, fg: colors.accent },
  danger: { bg: colors.redSoft, fg: colors.red },
  ghost: { bg: 'transparent', fg: colors.blue },
};

export function Button({ label, onPress, variant = 'primary', size = 'lg', icon, loading = false, disabled = false, style, accessibilityHint }: ButtonProps) {
  const v = VARIANT_STYLES[variant];
  const isDisabled = disabled || loading;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      hitSlop={hitSlop}
      style={[styles.base, styles[`size_${size}`], { backgroundColor: v.bg }, isDisabled && styles.disabled, style]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={v.fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={size === 'sm' ? 14 : 17} color={v.fg} style={styles.icon} />}
          <Text style={[styles[`label_${size}`], { color: v.fg }]}>{label}</Text>
        </>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  size_lg: { minHeight: 52, paddingHorizontal: 20 },
  size_md: { minHeight: 42, paddingHorizontal: 16 },
  size_sm: { minHeight: 32, paddingHorizontal: 12, borderRadius: radius.sm },
  label_lg: { fontSize: 15, fontWeight: '700' },
  label_md: { fontSize: 14, fontWeight: '700' },
  label_sm: { fontSize: 12, fontWeight: '700' },
  icon: { marginRight: 6 },
  disabled: { opacity: 0.45 },
});
