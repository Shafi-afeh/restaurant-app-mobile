// Admin area — protected tabs: Dashboard · Listings · Activity.

import React, { useEffect } from 'react';
import { Redirect, Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { MOCK_LISTINGS } from '../../data/listings';
import { realtimeSync } from '../../services/realtimeSync';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import { colors } from '../../theme/tokens';

export default function AdminLayout() {
  const user = useAuthStore((s) => s.user);
  const hydrated = useAuthStore((s) => s.hydrated);

  // Seed the store if the admin landed here without visiting the map screen.
  useEffect(() => {
    if (useAppStore.getState().listings.length === 0) {
      realtimeSync.initialize(MOCK_LISTINGS).catch((err) =>
        console.warn('Inventory initialization failed:', err),
      );
    }
  }, []);

  if (!hydrated) return null;
  if (!user) return <Redirect href="/login" />;
  if (user.role !== 'admin') return <Redirect href="/" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.labelTertiary,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.separator,
          borderTopWidth: 1,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, size }) => <Ionicons name="grid" size={size - 2} color={typeof color === "string" ? color : colors.accent} />,
        }}
      />
      <Tabs.Screen
        name="listings"
        options={{
          title: 'Listings',
          tabBarIcon: ({ color, size }) => <Ionicons name="fast-food" size={size - 1} color={typeof color === "string" ? color : colors.accent} />,
        }}
      />
      <Tabs.Screen
        name="new-listing"
        options={{ tabBarButton: () => null }}
      />
      <Tabs.Screen
        name="activity"
        options={{
          title: 'Activity',
          tabBarIcon: ({ color, size }) => <Ionicons name="pulse" size={size - 1} color={typeof color === "string" ? color : colors.accent} />,
        }}
      />
    </Tabs>
  );
}
