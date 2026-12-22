import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, hitSlop } from '../../theme/tokens';

interface TextFieldProps extends TextInputProps {
  label?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  error?: string | null;
  containerStyle?: StyleProp<ViewStyle>;
}

/** iOS-style grouped text field: floating icon, hairline, secure-entry toggle. */
export function TextField({ label, icon, error, containerStyle, secureTextEntry, style, ...rest }: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(!!secureTextEntry);
  const isSecure = !!secureTextEntry;

  return (
    <View style={containerStyle}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.field, focused && styles.fieldFocused, !!error && styles.fieldError]}>
        {icon ? <Ionicons name={icon} size={17} color={focused ? colors.accent : colors.labelTertiary} style={styles.leadingIcon} /> : null}
        <TextInput
          {...rest}
          style={[styles.input, style]}
          placeholderTextColor={colors.labelTertiary}
          secureTextEntry={isSecure && hidden}
          onFocus={(e) => { setFocused(true); rest.onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); rest.onBlur?.(e); }}
        />
        {isSecure ? (
          <Pressable accessibilityRole="button" accessibilityLabel={hidden ? 'Show password' : 'Hide password'} hitSlop={hitSlop} onPress={() => setHidden((v) => !v)}>
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={18} color={colors.labelTertiary} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '600', color: colors.labelSecondary, marginBottom: 7, marginLeft: 2 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    paddingHorizontal: 14,
    minHeight: 50,
  },
  fieldFocused: { borderColor: colors.accent, borderWidth: 1.5 },
  fieldError: { borderColor: colors.red },
  leadingIcon: { marginRight: 9 },
  input: { flex: 1, paddingVertical: 12, fontSize: 15, color: colors.label },
  error: { fontSize: 12, color: colors.red, marginTop: 6, marginLeft: 2, fontWeight: '500' },
});
