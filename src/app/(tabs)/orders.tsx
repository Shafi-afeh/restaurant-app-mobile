// My Orders tab — the customer's bookings with live courier tracking.
// Each order shows a delivery timeline (booked → confirmed → courier
// assigned → picked up → en route → delivered), the assigned courier's
// card, and a receiver-side KTP verification step required at handover.
// Guests see a sign-in prompt instead of a hard redirect.

import React, { useMemo, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { FoodCard } from '../../components/food/FoodCard';
import { artFor } from '../../components/food/foodMeta';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { TextField } from '../../components/ui/TextField';
import { courierById } from '../../data/couriers';
import { verifyKtpNumber } from '../../services/courierService';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useNotificationStore } from '../../store/useNotificationStore';
import { useOrderStore } from '../../store/useOrderStore';
import { colors, radius, type as typography } from '../../theme/tokens';
import type { FoodOrder, OfflineAction } from '../../types';

const TIMELINE_STEPS = [
  { key: 'booked', icon: 'receipt-outline', label: 'Booked' },
  { key: 'confirmed', icon: 'checkmark-circle-outline', label: 'Confirmed' },
  { key: 'assigned', icon: 'person-add-outline', label: 'Courier assigned' },
  { key: 'picked_up', icon: 'cube-outline', label: 'Picked up' },
  { key: 'en_route', icon: 'bicycle-outline', label: 'On the way' },
  { key: 'delivered', icon: 'flag-outline', label: 'Delivered' },
] as const;

export default function OrdersScreen() {
  const user = useAuthStore((s) => s.user);
  const listings = useAppStore((s) => s.listings);
  const pendingActions = useAppStore((s) => s.pendingOfflineActions);
  const orders = useOrderStore((s) => s.orders);

  const orderListingIds = useMemo(() => new Set(orders.map((o) => o.listingId)), [orders]);
  const otherClaimed = useMemo(
    () => listings.filter((l) => l.status === 'claimed' && !orderListingIds.has(l.id)),
    [listings, orderListingIds],
  );

  if (!user) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.guestWrap}>
          <View style={styles.guestIcon}>
            <Ionicons name="receipt-outline" size={30} color={colors.accent} />
          </View>
          <Text style={styles.guestTitle}>Your orders live here</Text>
          <Text style={styles.guestText}>Sign in to track your bookings and courier deliveries.</Text>
          <Button
            label="Sign in"
            icon="log-in-outline"
            onPress={() => router.push('/login?next=/orders')}
            style={styles.guestButton}
          />
        </View>
      </SafeAreaView>
    );
  }

  const total = orders.length + otherClaimed.length + pendingActions.length;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>My Orders</Text>
        <Text style={styles.subtitle}>
          {total === 0 ? 'No bookings yet' : `${total} ${total === 1 ? 'booking' : 'bookings'}`}
        </Text>

        {pendingActions.length > 0 && (
          <Card style={styles.queueCard}>
            <View style={styles.queueHeader}>
              <Text style={styles.queueTitle}>Waiting to sync</Text>
              <Badge label={`${pendingActions.length} QUEUED`} tone="orange" />
            </View>
            {pendingActions.map((action) => (
              <QueueRow key={action.id} action={action} />
            ))}
          </Card>
        )}

        {orders.length === 0 && otherClaimed.length === 0 && pendingActions.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Ionicons name="fast-food-outline" size={30} color={colors.labelTertiary} />
            </View>
            <Text style={styles.emptyTitle}>Nothing booked yet</Text>
            <Text style={styles.emptyText}>Browse surplus food near you and tap Book now.</Text>
            <Button label="Browse food" variant="tinted" size="md" onPress={() => router.push('/')} style={styles.browseButton} />
          </View>
        ) : (
          <View style={styles.listWrap}>
            {orders.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}

            {otherClaimed.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Other active pickups</Text>
                <View style={styles.listWrap}>
                  {otherClaimed.map((listing) => (
                    <FoodCard key={listing.id} listing={listing} layout="row" />
                  ))}
                </View>
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ==========================================
// Tracked order card
// ==========================================

function OrderCard({ order }: { order: FoodOrder }) {
  const markKtpVerified = useOrderStore((s) => s.markKtpVerified);
  const pushNotification = useNotificationStore((s) => s.push);
  const [ktp, setKtp] = useState('');
  const [ktpError, setKtpError] = useState('');

  const courier = courierById(order.courierId);
  const art = artFor('');
  const done = order.status === 'delivered';
  const reachedIndex = order.stage
    ? TIMELINE_STEPS.findIndex((s) => s.key === order.stage)
    : order.status === 'confirmed'
      ? 1
      : 0;

  const verify = () => {
    const result = verifyKtpNumber(ktp);
    if (!result.ok) {
      setKtpError(result.error);
      return;
    }
    setKtpError('');
    markKtpVerified(order.id, result.last4);
    pushNotification({
      kind: 'order',
      title: 'Identity verified',
      body: `KTP ••••${result.last4} verified — your courier can hand over "${order.title}".`,
    });
  };

  return (
    <Card style={styles.orderCard}>
      {/* Header */}
      <View style={styles.orderHeader}>
        {order.image ? (
          <Image source={{ uri: order.image }} style={styles.thumb} />
        ) : (
          <View style={[styles.thumb, styles.thumbFallback, { backgroundColor: art.soft }]}>
            <Text style={styles.thumbEmoji}>{art.emoji}</Text>
          </View>
        )}
        <View style={styles.orderHeaderBody}>
          <Text style={styles.orderTitle} numberOfLines={1}>{order.title}</Text>
          <Text style={styles.orderMeta} numberOfLines={1}>
            {order.donorName} · {order.servings} servings
          </Text>
          <View style={styles.addressRow}>
            <Ionicons name="location-outline" size={12} color={colors.labelSecondary} />
            <Text style={styles.orderAddress} numberOfLines={1}>{order.pickupAddress}</Text>
          </View>
        </View>
        <Badge
          label={done ? 'DELIVERED' : order.stage === 'en_route' ? 'ON THE WAY' : 'IN PROGRESS'}
          tone={done ? 'green' : 'orange'}
        />
      </View>

      {/* Courier */}
      {courier && (
        <View style={styles.courierCard}>
          <View style={styles.courierAvatar}>
            <Text style={styles.courierAvatarText}>
              {courier.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}
            </Text>
          </View>
          <View style={styles.courierBody}>
            <View style={styles.courierNameRow}>
              <Text style={styles.courierName}>{courier.name}</Text>
              {courier.ktpVerified && (
                <View style={styles.ktpBadge}>
                  <Ionicons name="shield-checkmark" size={10} color={colors.accent} />
                  <Text style={styles.ktpBadgeText}>KTP verified</Text>
                </View>
              )}
            </View>
            <Text style={styles.courierMeta} numberOfLines={1}>
              {courier.vehicle}{courier.plate !== '—' ? ` · ${courier.plate}` : ''}
            </Text>
            <Text style={styles.courierMeta}>
              ★ {courier.rating.toFixed(1)} · {courier.deliveries} deliveries
            </Text>
          </View>
        </View>
      )}
      {!courier && !done && (
        <View style={styles.courierPending}>
          <Ionicons name="bicycle-outline" size={15} color={colors.labelSecondary} />
          <Text style={styles.courierPendingText}>Assigning a KTP-verified courier…</Text>
        </View>
      )}

      {/* Timeline */}
      <View style={styles.timeline}>
        {TIMELINE_STEPS.map((step, i) => {
          const event = order.timeline.find((e) => e.stage === step.key);
          const reached = i <= reachedIndex || !!event;
          const isLast = i === TIMELINE_STEPS.length - 1;
          return (
            <View key={step.key} style={styles.timelineRow}>
              <View style={styles.timelineRail}>
                <View style={[styles.timelineDot, reached && styles.timelineDotDone]}>
                  {reached && <Ionicons name="checkmark" size={10} color="#FFFFFF" />}
                </View>
                {!isLast && <View style={[styles.timelineLine, i < reachedIndex && styles.timelineLineDone]} />}
              </View>
              <View style={styles.timelineBody}>
                <Text style={[styles.timelineLabel, reached && styles.timelineLabelDone]}>{step.label}</Text>
                {event && (
                  <Text style={styles.timelineTime}>
                    {new Date(event.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                )}
              </View>
            </View>
          );
        })}
      </View>

      {/* KTP verification */}
      {!done && (
        order.ktpVerified ? (
          <View style={styles.verifiedBox}>
            <Ionicons name="shield-checkmark" size={16} color={colors.accent} />
            <Text style={styles.verifiedText}>
              Identity verified — KTP ••••{order.ktpLast4}
            </Text>
          </View>
        ) : (
          <View style={styles.ktpBox}>
            <View style={styles.ktpHeader}>
              <Ionicons name="card-outline" size={15} color={colors.orange} />
              <Text style={styles.ktpTitle}>Verify your KTP for handover</Text>
            </View>
            <Text style={styles.ktpHint}>
              The courier checks your identity before releasing the food.
            </Text>
            <TextField
              icon="id-card-outline"
              placeholder="16-digit KTP / NIK number"
              value={ktp}
              onChangeText={(t) => setKtp(t.replace(/[^0-9]/g, '').slice(0, 16))}
              keyboardType="number-pad"
              error={ktpError || undefined}
              containerStyle={styles.ktpField}
            />
            <Button label="Verify identity" icon="shield-checkmark-outline" variant="tinted" size="sm" onPress={verify} />
          </View>
        )
      )}
    </Card>
  );
}

function QueueRow({ action }: { action: OfflineAction }) {
  return (
    <View style={styles.queueRow}>
      <Ionicons name="time-outline" size={15} color={colors.orange} />
      <View style={styles.queueBody}>
        <Text style={styles.queueRowTitle} numberOfLines={1}>
          {typeof action.data?.title === 'string' ? action.data.title : 'Reservation'}
        </Text>
        <Text style={styles.queueRowMeta}>
          Queued {new Date(action.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: 20, paddingTop: 18 },
  title: { ...typography.title1 },
  subtitle: { ...typography.footnote, marginTop: 3, marginBottom: 18 },
  queueCard: { marginBottom: 18 },
  queueHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  queueTitle: { ...typography.title3 },
  queueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
  queueBody: { flex: 1 },
  queueRowTitle: { fontSize: 13, fontWeight: '700', color: colors.label },
  queueRowMeta: { fontSize: 11.5, color: colors.labelSecondary, marginTop: 1 },
  section: { marginTop: 6 },
  sectionTitle: { ...typography.title3, marginBottom: 10 },
  listWrap: { gap: 12 },
  empty: { alignItems: 'center', paddingTop: 70, paddingHorizontal: 30 },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  emptyTitle: { ...typography.title3 },
  emptyText: { ...typography.footnote, textAlign: 'center', marginTop: 6, lineHeight: 17 },
  browseButton: { marginTop: 18 },

  // Order card
  orderCard: { gap: 12 },
  orderHeader: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  thumb: { width: 56, height: 56, borderRadius: radius.md },
  thumbFallback: { alignItems: 'center', justifyContent: 'center' },
  thumbEmoji: { fontSize: 24 },
  orderHeaderBody: { flex: 1, minWidth: 0 },
  orderTitle: { fontSize: 14.5, fontWeight: '800', color: colors.label },
  orderMeta: { fontSize: 12, color: colors.labelSecondary, marginTop: 2 },
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 3 },
  orderAddress: { flex: 1, fontSize: 11.5, color: colors.labelSecondary },

  courierCard: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: 10,
    alignItems: 'center',
  },
  courierAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  courierAvatarText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  courierBody: { flex: 1 },
  courierNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  courierName: { fontSize: 13, fontWeight: '800', color: colors.label },
  ktpBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.full,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  ktpBadgeText: { fontSize: 9.5, fontWeight: '800', color: colors.accent },
  courierMeta: { fontSize: 11.5, color: colors.labelSecondary, marginTop: 1 },
  courierPending: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: 10,
  },
  courierPendingText: { fontSize: 12, color: colors.labelSecondary, fontWeight: '600' },

  // Timeline
  timeline: { gap: 0 },
  timelineRow: { flexDirection: 'row', gap: 10 },
  timelineRail: { alignItems: 'center', width: 18 },
  timelineDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineDotDone: { backgroundColor: colors.accent },
  timelineLine: { flex: 1, width: 2, backgroundColor: colors.fill, minHeight: 14 },
  timelineLineDone: { backgroundColor: colors.accent },
  timelineBody: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingBottom: 12 },
  timelineLabel: { fontSize: 12.5, color: colors.labelTertiary, fontWeight: '600' },
  timelineLabelDone: { color: colors.label },
  timelineTime: { fontSize: 11, color: colors.labelTertiary },

  // KTP
  ktpBox: {
    backgroundColor: colors.orangeSoft,
    borderRadius: radius.md,
    padding: 12,
    gap: 4,
  },
  ktpHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ktpTitle: { fontSize: 13, fontWeight: '800', color: colors.label },
  ktpHint: { fontSize: 11.5, color: colors.labelSecondary, lineHeight: 16 },
  ktpField: { marginTop: 6, marginBottom: 8 },
  verifiedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.md,
    padding: 10,
  },
  verifiedText: { fontSize: 12.5, fontWeight: '700', color: colors.accent },

  guestWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 36 },
  guestIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  guestTitle: { fontSize: 20, fontWeight: '800', letterSpacing: -0.3, color: colors.label },
  guestText: { fontSize: 13.5, color: colors.labelSecondary, textAlign: 'center', marginTop: 8, lineHeight: 19 },
  guestButton: { marginTop: 22, alignSelf: 'stretch' },
});
