// Customer tab bar — Home · Nearby · Orders · Profile.

import React from 'react';
import { Platform } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { colors } from '../../theme/tokens';

const tint = (color: unknown) => (typeof color === 'string' ? color : colors.accent);

// On web the bottom tab bar is absolutely positioned, so screens must
// reserve that much space or content scrolls underneath it.
const TAB_BAR_HEIGHT = 64;

export default function CustomerTabs() {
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
          height: TAB_BAR_HEIGHT,
        },
        sceneStyle: { paddingBottom: Platform.OS === 'web' ? TAB_BAR_HEIGHT : 0 },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => <Ionicons name="home" size={size - 2} color={tint(color)} />,
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: 'Nearby',
          tabBarIcon: ({ color, size }) => <Ionicons name="navigate" size={size - 1} color={tint(color)} />,
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: 'Orders',
          tabBarIcon: ({ color, size }) => <Ionicons name="receipt" size={size - 1} color={tint(color)} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }) => <Ionicons name="person" size={size - 1} color={tint(color)} />,
        }}
      />
    </Tabs>
  );
}
