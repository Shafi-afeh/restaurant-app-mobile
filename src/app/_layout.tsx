import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useAuthStore } from '../store/useAuthStore';
import { useNotificationStore } from '../store/useNotificationStore';
import { useOrderStore } from '../store/useOrderStore';
import { courierService } from '../services/courierService';
import { remoteSync } from '../services/remoteSync';
import { HeaderBack } from '../components/HeaderBack';
import { colors } from '../theme/tokens';

export default function RootLayout() {
  const hydrate = useAuthStore((s) => s.hydrate);
  const hydrateNotifications = useNotificationStore((s) => s.hydrate);
  const hydrateOrders = useOrderStore((s) => s.hydrate);

  // Restore persisted session + inbox once, before screens decide to redirect.
  useEffect(() => {
    void hydrate();
    void hydrateNotifications();
    void hydrateOrders().then(() => courierService.resumeAll());
    void remoteSync.init(); // connect to the Node sync server when it's running
  }, [hydrate, hydrateNotifications, hydrateOrders]);

  return (
    <SafeAreaProvider>
      <Stack
        screenOptions={{
          headerShown: true,
          headerStyle: { backgroundColor: colors.accent },
          headerTintColor: '#fff',
          headerTitleStyle: { fontWeight: '700' },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="admin" options={{ headerShown: false }} />
        <Stack.Screen
          name="notifications"
          options={{ title: 'Notifications', presentation: 'modal', headerLeft: () => <HeaderBack /> }}
        />
        <Stack.Screen
          name="search"
          options={{ title: 'Search Surplus', headerLeft: () => <HeaderBack /> }}
        />
        <Stack.Screen
          name="listing/[id]"
          options={{ title: 'Listing Detail', headerLeft: () => <HeaderBack /> }}
        />
      </Stack>
    </SafeAreaProvider>
  );
}
