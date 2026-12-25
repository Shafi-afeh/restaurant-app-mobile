// Profile — account card, personal impact, and sign-out.
// Presented as a modal over both customer and admin flows.

import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';

import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import {
  isDailySurplusAlertEnabled,
  registerForPushNotificationsAsync,
  scheduleTestAlert,
  setDailySurplusAlert,
} from '../../services/systemNotify';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import { colors, type as typography } from '../../theme/tokens';

export default function ProfileScreen() {
  const user = useAuthStore((s) => s.user);
  const hydrated = useAuthStore((s) => s.hydrated);
  const listings = useAppStore((s) => s.listings);
  const pendingActions = useAppStore((s) => s.pendingOfflineActions);
  const logout = useAuthStore((s) => s.logout);

  if (!hydrated) return null;

  // Guests get a friendly sign-in prompt instead of a forced redirect.
  if (!user) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.guestWrap}>
          <View style={styles.guestIcon}>
            <Ionicons name="person-outline" size={30} color={colors.accent} />
          </View>
          <Text style={styles.guestTitle}>Sign in to FoodRescue</Text>
          <Text style={styles.guestText}>Reserve surplus food, track your orders and get alerts.</Text>
          <Button
            label="Sign in"
            icon="log-in-outline"
            onPress={() => router.push('/login?next=/profile')}
            style={styles.guestButton}
          />
        </View>
      </SafeAreaView>
    );
  }

  const claimed = listings.filter((l) => l.status === 'claimed');
  const mealsRescued = claimed.reduce((sum, l) => sum + l.servings, 0);
  const isAdmin = user.role === 'admin';

  const handleSignOut = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Identity */}
        <Card style={styles.identityCard}>
          <Avatar name={user.name} size={64} backgroundColor={isAdmin ? colors.label : colors.accent} />
          <Text style={styles.name}>{user.name}</Text>
          <Text style={styles.email}>{user.email}</Text>
          <View style={styles.roleRow}>
            <Badge label={user.role.toUpperCase()} tone={isAdmin ? 'purple' : 'green'} />
            <Text style={styles.roleTitle}>{user.title}</Text>
          </View>
        </Card>

        {/* Impact */}
        <Card>
          <Text style={styles.sectionTitle}>{isAdmin ? 'Platform impact' : 'Your impact'}</Text>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{claimed.length}</Text>
              <Text style={styles.statLabel}>Rescued</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{mealsRescued}</Text>
              <Text style={styles.statLabel}>Servings</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{pendingActions.length}</Text>
              <Text style={styles.statLabel}>Queued</Text>
            </View>
          </View>
        </Card>

        {/* Notifications */}
        <NotificationsCard />

        {/* Session info */}
        <Card style={styles.infoCard}>
          <InfoRow icon="shield-checkmark-outline" label="Session" value="Demo (local only)" />
          <InfoRow icon="phone-portrait-outline" label="App" value="RescueBite · v1.0.0" />
          <InfoRow icon="leaf-outline" label="Mission" value="SDG 12 — Zero waste" />
        </Card>

        {isAdmin && (
          <Button
            label="Admin Dashboard"
            icon="speedometer-outline"
            variant="secondary"
            onPress={() => router.replace('/admin')}
            style={styles.signOut}
          />
        )}
        <Button
          label="Sign Out"
          icon="log-out-outline"
          variant="danger"
          onPress={() => void handleSignOut()}
          style={styles.signOut}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

// Push token + scheduled alerts (Module 6): retrieves the device's
// ExponentPushToken on standalone builds, fires a 5s test alert, and
// toggles a persisted daily 18:00 surplus reminder.
function NotificationsCard() {
  const [token, setToken] = useState<string | null>(null);
  const [tokenBusy, setTokenBusy] = useState(false);
  const [dailyEnabled, setDailyEnabled] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    void isDailySurplusAlertEnabled().then(setDailyEnabled);
  }, []);

  const getToken = async () => {
    setTokenBusy(true);
    try {
      setToken(await registerForPushNotificationsAsync());
    } finally {
      setTokenBusy(false);
    }
  };

  const copyToken = async () => {
    if (!token) return;
    await Clipboard.setStringAsync(token);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const toggleDaily = async (next: boolean) => {
    const applied = await setDailySurplusAlert(next);
    setDailyEnabled(applied && next);
  };

  return (
    <Card style={styles.infoCard}>
      <Text style={styles.sectionTitle}>Notifications</Text>

      <InfoRow
        icon="key-outline"
        label="Push token"
        value={token ? `${token.slice(0, 24)}…` : 'Not generated'}
      />
      <View style={styles.notifButtons}>
        <Button
          label={tokenBusy ? 'Requesting…' : 'Get push token'}
          icon="cloud-download-outline"
          variant="tinted"
          size="sm"
          onPress={() => void getToken()}
        />
        {token ? (
          <Button
            label={copied ? 'Copied' : 'Copy'}
            icon="copy-outline"
            variant="ghost"
            size="sm"
            onPress={() => void copyToken()}
          />
        ) : null}
      </View>

      <View style={styles.notifRow}>
        <View style={styles.notifRowText}>
          <Text style={styles.infoLabel}>Daily surplus alert</Text>
          <Text style={styles.notifHint}>Local push · every day at 18:00</Text>
        </View>
        <Switch
          value={dailyEnabled}
          onValueChange={(v) => void toggleDaily(v)}
          trackColor={{ true: colors.accent }}
        />
      </View>

      <Button
        label="Send test alert (5s)"
        icon="notifications-outline"
        variant="tinted"
        size="md"
        onPress={() => void scheduleTestAlert()}
        style={styles.testButton}
      />
      <Text style={styles.notifHint}>
        Remote push needs the EAS build — Expo Go only shows local alerts.
      </Text>
    </Card>
  );
}

function InfoRow({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={16} color={colors.labelSecondary} />
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: 20, paddingTop: 12 },
  identityCard: { alignItems: 'center', paddingVertical: 26, marginBottom: 14 },
  name: { fontSize: 21, fontWeight: '800', letterSpacing: -0.4, color: colors.label, marginTop: 14 },
  email: { fontSize: 13.5, color: colors.labelSecondary, marginTop: 3 },
  roleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  roleTitle: { fontSize: 12, fontWeight: '600', color: colors.labelTertiary },
  sectionTitle: { ...typography.title3, marginBottom: 12 },
  statsRow: { flexDirection: 'row' },
  statItem: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 22, fontWeight: '800', letterSpacing: -0.4, color: colors.label },
  statLabel: { fontSize: 11.5, color: colors.labelSecondary, marginTop: 3 },
  infoCard: { marginTop: 14, paddingVertical: 6 },
  notifButtons: { flexDirection: 'row', gap: 8, paddingVertical: 10 },
  notifRow: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator },
  notifRowText: { flex: 1 },
  notifHint: { fontSize: 11.5, color: colors.labelTertiary, marginTop: 3 },
  testButton: { marginTop: 12, alignSelf: 'flex-start' },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
  infoLabel: { flex: 1, fontSize: 13.5, fontWeight: '600', color: colors.label },
  infoValue: { fontSize: 12.5, color: colors.labelSecondary },
  signOut: { marginTop: 18 },
  guestWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 36 },
  guestIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  guestTitle: { fontSize: 20, fontWeight: '800', letterSpacing: -0.3, color: colors.label },
  guestText: { fontSize: 13.5, color: colors.labelSecondary, textAlign: 'center', marginTop: 8, lineHeight: 19 },
  guestButton: { marginTop: 22, alignSelf: 'stretch' },
});
