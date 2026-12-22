// Listing detail — shows Haversine distance, donor info, and a reserve action
// that supports both real-time reservation and Graceful Offline Queue fallback.

import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import { NetworkStatusBar } from '../../components/NetworkStatusBar';
import { AnimatedButton } from '../../components/Animated/AnimatedButton';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { artFor, ratingFor, timeLeftLabel } from '../../components/food/foodMeta';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { saveReportJson } from '../../services/fileStorage';
import { cacheListings, enqueueOfflineAction } from '../../services/offlineCache';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useNotificationStore } from '../../store/useNotificationStore';
import { useOrderStore } from '../../store/useOrderStore';
import { courierService } from '../../services/courierService';
import { MOCK_LISTINGS } from '../../data/listings';
import { realtimeSync } from '../../services/realtimeSync';
import { formatDistanceKm } from '../../utils/geo';
import { colors, radius } from '../../theme/tokens';
import type { FoodOrder } from '../../types';

type BookingPhase = 'idle' | 'form' | 'pending' | 'confirmed';

export default function ListingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [phase, setPhase] = useState<BookingPhase>('idle');
  const [address, setAddress] = useState('');
  const [addressError, setAddressError] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);
  const confirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(true);
  const { isTablet, horizontalPadding } = useResponsiveLayout();

  const user = useAuthStore((s) => s.user);
  const listings = useAppStore((s) => s.listings);
  const listing = listings.find((l) => l.id === id);
  const connectionStatus = useAppStore((s) => s.connectionStatus);
  const updateListingStatus = useAppStore((s) => s.updateListingStatus);
  const addOfflineAction = useAppStore((s) => s.addOfflineAction);
  const setActiveNotification = useAppStore((s) => s.setActiveNotification);
  const pushNotification = useNotificationStore((s) => s.push);

  // Deep links (e.g. returning from /login?next=/listing/l3) can land here
  // before Home/Nearby seeded the store — initialize on demand.
  useEffect(() => {
    if (listings.length === 0) {
      realtimeSync.initialize(MOCK_LISTINGS)
        .catch((err) => console.warn('Food inventory initialization failed:', err));
    }
  }, [listings.length]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (confirmTimer.current) clearTimeout(confirmTimer.current);
    };
  }, []);

  if (listings.length === 0) {
    return (
      <SafeAreaView style={styles.center} edges={['bottom']}>
        <ActivityIndicator size="large" color={colors.accent} />
      </SafeAreaView>
    );
  }

  if (!listing) {
    return (
      <SafeAreaView style={styles.center} edges={['bottom']}>
        <Text style={styles.missing}>Listing not found.</Text>
      </SafeAreaView>
    );
  }

  const isConnected = connectionStatus === 'connected';
  const returnTo = `/listing/${listing.id}`;

  // Order requires an account. Guests go straight to login with a `next`
  // param so they land back on this exact listing to finish the order.
  const goToLogin = () => {
    router.push(`/login?next=${encodeURIComponent(returnTo)}`);
  };

  // Booking flow: Book → enter pickup address → restaurant confirms (~5s).
  const startBooking = () => {
    if (!user) {
      goToLogin();
      return;
    }
    setPhase('form');
    pushNotification({
      kind: 'reservation',
      title: 'Booking started',
      body: `Enter a pickup address for "${listing.title}".`,
    });
  };

  const submitBooking = async () => {
    const trimmed = address.trim();
    if (trimmed.length < 5) {
      setAddressError('Please enter your pickup address.');
      return;
    }
    setAddressError(null);
    setPhase('pending');

    try {
      const reservationData = {
        listingId: listing.id,
        title: listing.title,
        donor: listing.donorName,
        reservedAt: new Date().toISOString(),
        pickupAddress: trimmed,
        isOfflineMode: !isConnected,
      };

      // 1. Scoped local document storage (Deliverable M2)
      await saveReportJson(`rescue-${listing.id}.json`, reservationData);

      pushNotification({
        kind: 'reservation',
        title: 'Booking sent to restaurant',
        body: `"${listing.title}" — waiting for ${listing.donorName} to confirm.`,
      });
      setActiveNotification(`⏳ Waiting for ${listing.donorName} to confirm your booking…`);

      if (!isConnected) {
        // Graceful Offline Fallback: Queue action into AsyncStorage (Deliverable M3)
        const queuedAction = await enqueueOfflineAction({
          type: 'RESERVE_LISTING',
          listingId: listing.id,
          data: reservationData,
        });
        addOfflineAction(queuedAction);
        pushNotification({
          kind: 'reservation',
          title: 'Booking queued (offline)',
          body: `"${listing.title}" will sync automatically when you reconnect`,
        });
      }

      // Simulated restaurant confirmation — 5s while the donor "reviews".
      confirmTimer.current = setTimeout(async () => {
        updateListingStatus(listing.id, 'claimed');
        pushNotification({
          kind: 'reservation',
          title: 'Booking confirmed',
          body: `${listing.donorName} confirmed "${listing.title}" — pick up at ${listing.address}.`,
        });
        setActiveNotification(`✅ ${listing.donorName} confirmed your booking for "${listing.title}"`);

        // Create a tracked order — a KTP-verified courier gets assigned shortly.
        const order: FoodOrder = {
          id: `ord_${Date.now()}`,
          listingId: listing.id,
          title: listing.title,
          donorName: listing.donorName,
          pickupAddress: trimmed,
          servings: listing.servings,
          image: listing.image,
          status: 'confirmed',
          ktpVerified: false,
          createdAt: new Date().toISOString(),
          timeline: [
            { stage: 'booked', label: 'Booking placed', at: new Date().toISOString() },
            { stage: 'confirmed', label: `${listing.donorName} confirmed`, at: new Date().toISOString() },
          ],
        };
        useOrderStore.getState().addOrder(order);
        courierService.assignToOrder(order);

        await cacheListings(useAppStore.getState().listings);
        if (mounted.current) setPhase('confirmed');
      }, 5000);
    } catch (err) {
      console.warn('Booking error:', err);
      setActiveNotification('Failed to process booking. Please try again.');
      if (mounted.current) setPhase('form');
    }
  };

  const cancelBooking = () => {
    if (confirmTimer.current) {
      clearTimeout(confirmTimer.current);
      confirmTimer.current = null;
    }
    setPhase('idle');
    setAddress('');
    setAddressError(null);
  };

  return (
    <SafeAreaView style={styles.wrapper} edges={['bottom']}>
      <NetworkStatusBar />

      <ScrollView style={styles.container} contentContainerStyle={[styles.content, { paddingHorizontal: horizontalPadding, maxWidth: isTablet ? 900 : 720, alignSelf: 'center', width: '100%' }]} keyboardShouldPersistTaps="handled">
        <Animated.View entering={FadeInDown.duration(320)}>
          <LinearGradient
            colors={artFor(listing.category).gradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.hero}
          >
            {(listing.image ?? artFor(listing.category).image) && !imageFailed ? (
              <Image
                source={{ uri: listing.image ?? artFor(listing.category).image }}
                style={styles.heroImage}
                resizeMode="cover"
                onError={() => setImageFailed(true)}
              />
            ) : (
              <Text style={styles.heroEmoji}>{artFor(listing.category).emoji}</Text>
            )}
            <View style={styles.heroBadge}>
              <Text style={styles.heroBadgeText}>FREE PICKUP</Text>
            </View>
          </LinearGradient>
          <Text style={styles.title}>{listing.title}</Text>
        <View style={styles.metaStrip}>
          <Text style={styles.distance}>
            {formatDistanceKm(listing.distanceKm)} away
          </Text>
          <Text style={styles.metaDot}>·</Text>
          <Text style={styles.metaStar}>★ {ratingFor(listing.id).toFixed(1)}</Text>
          <Text style={styles.metaDot}>·</Text>
          <Text style={styles.metaTime}>{timeLeftLabel(listing.availableUntil).label}</Text>
        </View>

        <View style={styles.card}>
          <Row label="Donor" value={`${listing.donorName} (${listing.donorType})`} />
          <Row label="Address" value={listing.address} />
          <Row label="Servings" value={String(listing.servings)} />
          <Row label="Category" value={listing.category} />
          <Row
            label="Available until"
            value={new Date(listing.availableUntil).toLocaleString()}
          />
          <Row label="Status" value={listing.status.toUpperCase()} />
        </View>

        {!user && listing.status === 'available' && (
          <View style={styles.signInCard}>
            <View style={styles.signInIconWrap}>
              <Ionicons name="lock-closed" size={17} color={colors.accent} />
            </View>
            <View style={styles.signInBody}>
              <Text style={styles.signInTitle}>Sign in to order</Text>
              <Text style={styles.signInText}>You&apos;ll be brought right back here to finish your order.</Text>
            </View>
            <Button
              label="Sign In"
              size="md"
              icon="arrow-forward"
              onPress={goToLogin}
              accessibilityHint="Opens the sign in screen, then returns to this listing"
            />
          </View>
        )}

        {!isConnected && listing.status === 'available' && phase === 'idle' && (
          <View style={styles.offlineWarningBox}>
            <Text style={styles.offlineWarningText}>
              ⚡ Offline Mode active: Your booking will be stored in the local offline queue and synced automatically upon reconnection.
            </Text>
          </View>
        )}

        {phase === 'form' && (
          <Animated.View entering={FadeInDown.duration(280)} style={styles.bookingCard}>
            <View style={styles.bookingHeader}>
              <Ionicons name="create-outline" size={16} color={colors.accent} />
              <Text style={styles.bookingTitle}>Pickup address</Text>
            </View>
            <Text style={styles.bookingSub}>Where should {listing.donorName} expect you?</Text>
            <TextField
              icon="location-outline"
              placeholder="e.g. Jl. Merdeka No. 10, Menteng"
              value={address}
              onChangeText={(t) => { setAddress(t); if (addressError) setAddressError(null); }}
              error={addressError}
              autoFocus
              containerStyle={styles.bookingField}
            />
            <View style={styles.bookingActions}>
              <Button label="Cancel" variant="ghost" size="md" onPress={cancelBooking} />
              <Button label="Send booking" size="md" icon="paper-plane" onPress={() => void submitBooking()} style={styles.bookingSubmit} />
            </View>
          </Animated.View>
        )}

        {phase === 'pending' && (
          <Animated.View entering={FadeInDown.duration(280)} style={styles.pendingCard}>
            <ActivityIndicator size="small" color={colors.orange} />
            <View style={styles.pendingBody}>
              <Text style={styles.pendingTitle}>Waiting for confirmation</Text>
              <Text style={styles.pendingText}>{listing.donorName} is reviewing your booking…</Text>
            </View>
          </Animated.View>
        )}

        {phase === 'confirmed' && (
          <Animated.View entering={FadeInDown.duration(280)} style={styles.confirmedCard}>
            <View style={styles.confirmedIcon}>
              <Ionicons name="checkmark" size={18} color="#FFFFFF" />
            </View>
            <View style={styles.pendingBody}>
              <Text style={styles.confirmedTitle}>Booking confirmed</Text>
              <Text style={styles.pendingText}>A KTP-verified courier is being assigned — track it in Orders.</Text>
            </View>
            <Button
              label="Track"
              icon="bicycle-outline"
              variant="tinted"
              size="sm"
              onPress={() => router.push('/orders')}
            />
          </Animated.View>
        )}

        {listing.status === 'available' && phase === 'idle' && (
          <AnimatedButton
            label={!user ? 'Sign in to order' : isConnected ? 'Book now' : 'Book now · Offline queue'}
            onPress={startBooking}
            style={styles.button}
            accessibilityHint="Books this surplus food listing"
          />
        )}
        {listing.status !== 'available' && phase !== 'confirmed' && (
          <AnimatedButton
            label="No longer available"
            onPress={() => {}}
            disabled
            style={styles.button}
            accessibilityHint="This listing is no longer available"
          />
        )}
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: '#F4F7F3' },
  container: { flex: 1 },
  content: { paddingTop: 18, paddingBottom: 28 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  missing: { color: '#757575' },
  hero: {
    height: 190,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    overflow: 'hidden',
  },
  heroImage: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%' },
  heroEmoji: { fontSize: 56 },
  heroBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  heroBadgeText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.6, color: '#0E7A3D' },
  title: { fontSize: 25, fontWeight: '900', color: '#183D1C' },
  metaStrip: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 5 },
  metaDot: { color: '#9AA79C', fontSize: 13 },
  metaStar: { fontSize: 13, color: '#B8860B', fontWeight: '700' },
  metaTime: { fontSize: 13, color: '#B25000', fontWeight: '700' },
  distance: { fontSize: 14, color: '#2E7D32', fontWeight: '600', marginTop: 4 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 18,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#E3EBE2',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#EEEEEE',
  },
  rowLabel: { color: '#757575', fontSize: 13 },
  rowValue: { color: '#212121', fontSize: 13, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  signInCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 12,
    marginTop: 14,
    borderWidth: 1,
    borderColor: 'rgba(14,122,61,0.22)',
  },
  signInIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signInBody: { flex: 1 },
  signInTitle: { fontSize: 13.5, fontWeight: '800', color: colors.label },
  signInText: { fontSize: 11.5, color: colors.labelSecondary, fontWeight: '500', lineHeight: 15, marginTop: 2 },
  bookingCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 14,
    marginTop: 14,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  bookingHeader: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  bookingTitle: { fontSize: 14, fontWeight: '800', color: colors.label },
  bookingSub: { fontSize: 12, color: colors.labelSecondary, marginTop: 3 },
  bookingField: { marginTop: 12 },
  bookingActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6, marginTop: 12 },
  bookingSubmit: { minWidth: 150 },
  pendingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFF7EC',
    borderRadius: radius.lg,
    padding: 14,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#F3D9B5',
  },
  pendingBody: { flex: 1 },
  pendingTitle: { fontSize: 13.5, fontWeight: '800', color: '#8A5A00' },
  pendingText: { fontSize: 11.5, color: '#A07314', marginTop: 2, lineHeight: 15 },
  confirmedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.lg,
    padding: 14,
    marginTop: 14,
    borderWidth: 1,
    borderColor: 'rgba(14,122,61,0.25)',
  },
  confirmedIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  confirmedTitle: { fontSize: 13.5, fontWeight: '800', color: colors.accent },
  offlineWarningBox: {
    backgroundColor: '#FFF3E0',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFE082',
    padding: 10,
    marginTop: 14,
  },
  offlineWarningText: {
    fontSize: 12,
    color: '#E65100',
    lineHeight: 16,
    fontWeight: '500',
  },
  button: { marginTop: 18 },
});
