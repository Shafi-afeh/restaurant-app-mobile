// Notification center — persistent inbox for every operation:
// new surplus broadcasts, claims, reservations, offline sync, connection changes.
// Presented as a modal; unread items carry a dot + tinted background.

import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { PressableScale } from '../components/ui/PressableScale';
import { useNotificationStore, type AppNotification, type NotificationKind } from '../store/useNotificationStore';
import { colors, radius, type as typography, hitSlop } from '../theme/tokens';

const KIND_META: Record<NotificationKind, { icon: keyof typeof Ionicons.glyphMap; tint: string; soft: string }> = {
  listing: { icon: 'leaf', tint: colors.accent, soft: colors.accentSoft },
  claim: { icon: 'pricetag', tint: colors.blue, soft: colors.blueSoft },
  reservation: { icon: 'bookmark', tint: colors.purple, soft: colors.purpleSoft },
  order: { icon: 'bicycle', tint: colors.orange, soft: colors.orangeSoft },
  sync: { icon: 'cloud-upload', tint: colors.teal, soft: colors.tealSoft },
  system: { icon: 'information-circle', tint: colors.labelSecondary, soft: colors.fill },
};

function timeAgo(iso: string): string {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export default function NotificationsScreen() {
  const notifications = useNotificationStore((s) => s.notifications);
  const markRead = useNotificationStore((s) => s.markRead);
  const markAllRead = useNotificationStore((s) => s.markAllRead);
  const clearAll = useNotificationStore((s) => s.clearAll);

  const hasUnread = notifications.some((n) => !n.read);

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      {/* Toolbar */}
      {notifications.length > 0 && (
        <View style={styles.toolbar}>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Mark all notifications as read"
            disabled={!hasUnread}
            onPress={markAllRead}
            hitSlop={hitSlop}
          >
            <Text style={[styles.toolbarAction, !hasUnread && styles.toolbarActionDisabled]}>Mark all read</Text>
          </PressableScale>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Clear all notifications"
            onPress={clearAll}
            hitSlop={hitSlop}
          >
            <Text style={[styles.toolbarAction, styles.toolbarDanger]}>Clear all</Text>
          </PressableScale>
        </View>
      )}

      <FlatList
        data={notifications}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => <NotificationRow item={item} onPress={() => markRead(item.id)} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Ionicons name="notifications-off-outline" size={30} color={colors.labelTertiary} />
            </View>
            <Text style={styles.emptyTitle}>No notifications yet</Text>
            <Text style={styles.emptyText}>
              New surplus alerts, reservations and sync updates will land here.
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

function NotificationRow({ item, onPress }: { item: AppNotification; onPress: () => void }) {
  const meta = KIND_META[item.kind];
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${item.title}. ${item.body}`}
      accessibilityState={{ selected: !item.read }}
      onPress={onPress}
      pressedScale={0.99}
      style={[styles.row, !item.read && styles.rowUnread]}
    >
      <View style={[styles.iconWell, { backgroundColor: meta.soft }]}>
        <Ionicons name={meta.icon} size={17} color={meta.tint} />
      </View>
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle} numberOfLines={1}>{item.title}</Text>
        <Text style={styles.rowDetail} numberOfLines={2}>{item.body}</Text>
      </View>
      <View style={styles.rowRight}>
        <Text style={styles.rowTime}>{timeAgo(item.timestamp)}</Text>
        {!item.read && <View style={styles.unreadDot} />}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
  toolbarAction: { fontSize: 13.5, fontWeight: '700', color: colors.blue },
  toolbarActionDisabled: { color: colors.labelTertiary },
  toolbarDanger: { color: colors.red },
  listContent: { padding: 12, paddingBottom: 32, flexGrow: 1 },
  separator: { height: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 13,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  rowUnread: { borderColor: 'rgba(14,122,61,0.35)', backgroundColor: '#F3FAF6' },
  iconWell: { width: 38, height: 38, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  rowBody: { flex: 1 },
  rowTitle: { fontSize: 14, fontWeight: '700', color: colors.label },
  rowDetail: { fontSize: 12, color: colors.labelSecondary, marginTop: 2, lineHeight: 16 },
  rowRight: { alignItems: 'flex-end', gap: 5 },
  rowTime: { fontSize: 10.5, color: colors.labelTertiary, fontVariant: ['tabular-nums'] },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent },
  empty: { alignItems: 'center', paddingTop: 90, paddingHorizontal: 40 },
  emptyIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.fill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: { ...typography.title3 },
  emptyText: { ...typography.footnote, textAlign: 'center', marginTop: 6, lineHeight: 17 },
});
