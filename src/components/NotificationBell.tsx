import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useNotificationStore } from '../store/useNotificationStore';
import { colors, hitSlop } from '../theme/tokens';
import { PressableScale } from './ui/PressableScale';

/** Header bell with unread-count badge → opens the notification center. */
export function NotificationBell({ color = '#FFFFFF' }: { color?: string }) {
  const unread = useNotificationStore((s) => s.notifications.reduce((n, item) => (item.read ? n : n + 1), 0));

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
      hitSlop={hitSlop}
      onPress={() => router.push('/notifications')}
      style={styles.wrap}
    >
      <Ionicons name="notifications-outline" size={24} color={color} />
      {unread > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text>
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'relative' },
  badge: {
    position: 'absolute',
    top: -5,
    right: -7,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.red,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: 'rgba(0,0,0,0.15)',
  },
  badgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
});
