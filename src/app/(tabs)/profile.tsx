// Profile — account card, personal impact, and sign-out.
// Presented as a modal over both customer and admin flows.

import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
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

        {/* Session info */}
        <Card style={styles.infoCard}>
          <InfoRow icon="shield-checkmark-outline" label="Session" value="Demo (local only)" />
          <InfoRow icon="phone-portrait-outline" label="App" value="FoodRescue · v1.0.0" />
          <InfoRow icon="leaf-outline" label="Mission" value="SDG 12 — Zero waste" />
        </Card>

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
