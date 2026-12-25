// Sign-in — Apple-inspired: airy surface, SF-like type, tappable demo accounts
// that autofill the credentials, and role-based routing after sign-in.

import React, { useEffect, useState } from 'react';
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
import { PressableScale } from '../components/ui/PressableScale';
import { Badge } from '../components/ui/Badge';
import { Avatar } from '../components/ui/Avatar';
import { DEMO_ACCOUNTS, type DemoAccount } from '../data/users';
import { useAuthStore } from '../store/useAuthStore';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import { colors, radius, type as typography } from '../theme/tokens';

export default function LoginScreen() {
  const { isTablet, horizontalPadding } = useResponsiveLayout();
  // `next` — where to return after sign-in (e.g. /listing/l3 to finish an order).
  const { next } = useLocalSearchParams<{ next?: string | string[] }>();
  // Safely decode `next` — params can arrive as arrays or malformed input.
  const nextPath = (() => {
    try {
      const raw = Array.isArray(next) ? next[0] : next;
      const decoded = raw ? decodeURIComponent(String(raw)) : null;
      return decoded?.startsWith('/') ? decoded : null;
    } catch {
      return null;
    }
  })();
  const user = useAuthStore((s) => s.user);
  const hydrated = useAuthStore((s) => s.hydrated);
  const isAuthenticating = useAuthStore((s) => s.isAuthenticating);
  const login = useAuthStore((s) => s.login);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [filledAccountId, setFilledAccountId] = useState<string | null>(null);

  // Admin always lands on the dashboard — `next` is only for customers
  // returning to whatever they were doing as a guest.
  const destination = (role: 'admin' | 'customer') =>
    role === 'admin' ? '/admin' : nextPath ?? '/';

  // Already signed in → go straight to the destination. This effect is the
  // single owner of post-login navigation (a second router.replace in
  // handleSignIn raced with this one and intermittently dropped on web).
  useEffect(() => {
    if (!hydrated || !user) return;
    router.replace(destination(user.role));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, user]);

  const fillCredentials = (account: DemoAccount) => {
    setEmail(account.email);
    setPassword(account.password);
    setError(null);
    setFilledAccountId(account.id);
  };

  const handleSignIn = async () => {
    if (!email.trim()) {
      setError('Enter your email address.');
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }
    const result = await login(email, password);
    if (!result.ok) setError(result.error);
    // On success the effect above navigates once the user lands in the store.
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
            {/* Back to where the guest came from */}
            {router.canGoBack() && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go back"
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                style={styles.backButton}
                onPress={() => router.back()}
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
              <Text style={styles.title}>Welcome back</Text>
              <Text style={styles.subtitle}>Sign in to rescue surplus food near you.</Text>
            </Animated.View>

            {/* Form */}
            <Animated.View entering={FadeInUp.delay(140).duration(450)}>
              <Card style={styles.formCard}>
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
                />
                <TextField
                  label="Password"
                  icon="lock-closed-outline"
                  placeholder="Your password"
                  value={password}
                  onChangeText={(v) => { setPassword(v); setError(null); }}
                  secureTextEntry
                  autoComplete="password"
                  textContentType="password"
                  containerStyle={styles.passwordField}
                />

                {error ? (
                  <View style={styles.errorBanner}>
                    <Ionicons name="alert-circle" size={15} color={colors.red} />
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                ) : null}

                <Button
                  label={isAuthenticating ? 'Signing in…' : 'Sign In'}
                  onPress={handleSignIn}
                  loading={isAuthenticating}
                  style={styles.signInButton}
                />
              </Card>
            </Animated.View>

            {/* Create account */}
            <Animated.View entering={FadeInUp.delay(200).duration(450)} style={styles.signUpRow}>
              <Text style={styles.signUpText}>New to RescueBite?</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Create an account"
                hitSlop={8}
                onPress={() => router.push(`/register${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ''}`)}
              >
                <Text style={styles.signUpLink}>Create an account</Text>
              </Pressable>
            </Animated.View>

            {/* Demo accounts — tap to autofill */}
            <Animated.View entering={FadeInUp.delay(240).duration(450)} style={styles.demoSection}>
              <View style={styles.demoHeader}>
                <Text style={styles.demoTitle}>Demo accounts</Text>
                <Text style={styles.demoHint}>Tap to fill credentials</Text>
              </View>

              {DEMO_ACCOUNTS.map((account) => {
                const filled = filledAccountId === account.id;
                const isAdmin = account.role === 'admin';
                return (
                  <PressableScale
                    key={account.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Use ${account.role} demo account`}
                    onPress={() => fillCredentials(account)}
                    style={styles.accountCardWrap}
                  >
                    <Card style={[styles.accountCard, filled && styles.accountCardFilled]}>
                      <Avatar name={account.name} size={42} backgroundColor={isAdmin ? colors.label : colors.accent} />
                      <View style={styles.accountBody}>
                        <View style={styles.accountNameRow}>
                          <Text style={styles.accountName}>{account.name}</Text>
                          <Badge label={isAdmin ? 'ADMIN' : 'CUSTOMER'} tone={isAdmin ? 'purple' : 'green'} />
                        </View>
                        <Text style={styles.accountCred} numberOfLines={1}>
                          {account.email}  ·  {account.password}
                        </Text>
                        <Text style={styles.accountHint}>{account.hint}</Text>
                      </View>
                      <Ionicons
                        name={filled ? 'checkmark-circle' : 'chevron-forward'}
                        size={20}
                        color={filled ? colors.accent : colors.labelTertiary}
                      />
                    </Card>
                  </PressableScale>
                );
              })}
            </Animated.View>

            <Text style={styles.footer}>Demo build · credentials shown for evaluation</Text>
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
  passwordField: { marginTop: 14 },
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
  signInButton: { marginTop: 16 },
  signUpRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 20 },
  signUpText: { fontSize: 14, color: colors.labelSecondary },
  signUpLink: { fontSize: 14, fontWeight: '700', color: colors.accent },
  demoSection: { marginTop: 28 },
  demoHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10, paddingHorizontal: 4 },
  demoTitle: { ...typography.footnote, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, color: colors.labelTertiary },
  demoHint: { fontSize: 11, color: colors.labelTertiary },
  accountCardWrap: { marginBottom: 10 },
  accountCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  accountCardFilled: { borderColor: colors.accent, borderWidth: 1.5 },
  accountBody: { flex: 1 },
  accountNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  accountName: { fontSize: 15, fontWeight: '700', color: colors.label },
  accountCred: { fontSize: 12.5, fontWeight: '600', color: colors.blue, marginTop: 3, fontVariant: ['tabular-nums'] },
  accountHint: { fontSize: 11.5, color: colors.labelTertiary, marginTop: 2 },
  footer: { textAlign: 'center', fontSize: 11, color: colors.labelTertiary, marginTop: 26 },
});
