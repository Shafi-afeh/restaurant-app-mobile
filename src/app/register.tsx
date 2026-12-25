// Sign-up — creates a real account on the sync server (Supabase users table),
// or a device-local account when the server is unreachable.

import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';

import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { TextField } from '../components/ui/TextField';
import { useAuthStore } from '../store/useAuthStore';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import { colors, radius, type as typography } from '../theme/tokens';

export default function RegisterScreen() {
  const { isTablet, horizontalPadding } = useResponsiveLayout();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const isAuthenticating = useAuthStore((s) => s.isAuthenticating);
  const register = useAuthStore((s) => s.register);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleRegister = async () => {
    if (!name.trim()) {
      setError('Enter your name.');
      return;
    }
    if (!email.trim()) {
      setError('Enter your email address.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    const result = await register(name, email, password);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.replace(next ? decodeURIComponent(next) : '/');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.scroll, { paddingHorizontal: horizontalPadding }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.column, isTablet && styles.columnTablet]}>
            {router.canGoBack() && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go back"
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                style={styles.backButton}
                onPress={() => (router.canGoBack() ? router.back() : router.replace('/login'))}
              >
                <Ionicons name="chevron-back" size={20} color={colors.labelSecondary} />
              </Pressable>
            )}

            {/* Brand */}
            <Animated.View entering={FadeInDown.duration(450)} style={styles.brandRow}>
              <View style={styles.brandMark}>
                <Ionicons name="leaf" size={26} color="#FFFFFF" />
              </View>
              <Text style={styles.brandName}>FoodRescue</Text>
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(80).duration(450)}>
              <Text style={styles.title}>Create account</Text>
              <Text style={styles.subtitle}>Join the rescue network — new members start as customers.</Text>
            </Animated.View>

            {/* Form */}
            <Animated.View entering={FadeInUp.delay(140).duration(450)}>
              <Card style={styles.formCard}>
                <TextField
                  label="Name"
                  icon="person-outline"
                  placeholder="Your full name"
                  value={name}
                  onChangeText={(v) => { setName(v); setError(null); }}
                  autoCapitalize="words"
                  autoComplete="name"
                  textContentType="name"
                />
                <TextField
                  label="Email"
                  icon="mail-outline"
                  placeholder="you@example.com"
                  value={email}
                  onChangeText={(v) => { setEmail(v); setError(null); }}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  textContentType="emailAddress"
                  containerStyle={styles.field}
                />
                <TextField
                  label="Password"
                  icon="lock-closed-outline"
                  placeholder="At least 4 characters"
                  value={password}
                  onChangeText={(v) => { setPassword(v); setError(null); }}
                  secureTextEntry
                  autoComplete="new-password"
                  textContentType="newPassword"
                  containerStyle={styles.field}
                />
                <TextField
                  label="Confirm password"
                  icon="lock-closed-outline"
                  placeholder="Repeat your password"
                  value={confirm}
                  onChangeText={(v) => { setConfirm(v); setError(null); }}
                  secureTextEntry
                  autoComplete="new-password"
                  textContentType="newPassword"
                  containerStyle={styles.field}
                />

                {error ? (
                  <View style={styles.errorBanner}>
                    <Ionicons name="alert-circle" size={15} color={colors.red} />
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                ) : null}

                <Button
                  label={isAuthenticating ? 'Creating account…' : 'Create Account'}
                  onPress={handleRegister}
                  loading={isAuthenticating}
                  style={styles.submitButton}
                />
              </Card>
            </Animated.View>

            <Animated.View entering={FadeInUp.delay(240).duration(450)} style={styles.signInRow}>
              <Text style={styles.signInText}>Already have an account?</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go to sign in"
                hitSlop={8}
                onPress={() => (router.canGoBack() ? router.back() : router.replace('/login'))}
              >
                <Text style={styles.signInLink}>Sign in</Text>
              </Pressable>
            </Animated.View>

            <Text style={styles.footer}>Accounts are stored on the sync server (Supabase) or on this device</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingVertical: 40 },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  column: { width: '100%', maxWidth: 460, alignSelf: 'center' },
  columnTablet: { maxWidth: 500 },
  brandRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 34 },
  brandMark: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: { fontSize: 21, fontWeight: '800', letterSpacing: -0.4, color: colors.label },
  title: { ...typography.largeTitle, textAlign: 'center' },
  subtitle: { ...typography.body, color: colors.labelSecondary, textAlign: 'center', marginTop: 8, marginBottom: 26 },
  formCard: { padding: 18 },
  field: { marginTop: 14 },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.redSoft,
    borderRadius: radius.sm,
    paddingHorizontal: 11,
    paddingVertical: 9,
    marginTop: 14,
  },
  errorText: { flex: 1, fontSize: 12.5, fontWeight: '600', color: colors.red },
  submitButton: { marginTop: 16 },
  signInRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 24 },
  signInText: { fontSize: 14, color: colors.labelSecondary },
  signInLink: { fontSize: 14, fontWeight: '700', color: colors.accent },
  footer: { textAlign: 'center', fontSize: 11, color: colors.labelTertiary, marginTop: 26 },
});
