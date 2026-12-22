// System-level (OS) notifications — mirrors the in-app inbox to the device
// lock screen / notification tray via expo-notifications local push.
// Permission is requested lazily on the first notification (usually triggered
// by a user action like booking).
//
// Also provides the Module 6 push pipeline:
//   registerForPushNotificationsAsync() → ExponentPushToken (device address
//   for remote alerts; requires a dev/production build + EAS project ID),
//   Android notification channels, and scheduled daily surplus alerts.

import { Alert, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

const DAILY_ALERT_ID_KEY = '@foodrescue:daily_alert_id';
const DAILY_ALERT_ENABLED_KEY = '@foodrescue:daily_alert_enabled';

/** Android 8.0+ needs a channel before any notification can display. */
async function ensureChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Promise.all([
    Notifications.setNotificationChannelAsync('default', {
      name: 'General',
      importance: AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      sound: 'default',
    }),
    Notifications.setNotificationChannelAsync('orders', {
      name: 'Order & delivery alerts',
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 100, 200],
      sound: 'default',
    }),
  ]).catch(() => {
    // Channel manager unavailable (older Expo Go) — notifications still work.
  });
}

async function ensurePermission(): Promise<boolean> {
  await ensureChannels();
  const { status } = await Notifications.getPermissionsAsync();
  if (status === 'granted') return true;
  const req = await Notifications.requestPermissionsAsync();
  return req.status === 'granted';
}

/** Fire a device-level notification (lock screen / system tray). */
export async function notifyDevice(title: string, body: string): Promise<void> {
  try {
    if (!(await ensurePermission())) return;
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true },
      trigger: null, // deliver immediately
    });
  } catch (error) {
    console.warn('[SystemNotify] failed:', error);
  }
}

// ==========================================
// Push token registration (Module 6)
// ==========================================

/**
 * Retrieves the device's ExponentPushToken — the address Expo's push
 * service uses to deliver REMOTE notifications to this device.
 * Returns null on web, Expo Go, missing EAS projectId, or denied permission.
 */
export async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (Platform.OS === 'web') {
    Alert.alert('Web mode', 'Push tokens require a physical device build.');
    return null;
  }

  // Remote push was removed from Expo Go in SDK 53+ — a dev build (or the
  // exam APK from `eas build -p android --profile preview`) is required.
  const inExpoGo =
    Constants.appOwnership === 'expo' || Constants.executionEnvironment === 'storeClient';
  if (inExpoGo) {
    Alert.alert(
      'Expo Go limitation',
      'Remote push needs a development or standalone build. Local alerts still work here.',
    );
    return null;
  }

  if (!Device.isDevice) {
    console.warn('[SystemNotify] Emulator — token needs Google Play services.');
  }

  if (!(await ensurePermission())) {
    Alert.alert('Permission denied', 'Enable notifications in device settings.');
    return null;
  }

  const projectId =
    Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
  if (!projectId) {
    Alert.alert(
      'EAS project not linked',
      'Run "eas init" once to link this app, then the push token can be generated.',
    );
    return null;
  }

  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    console.log('[SystemNotify] Device push token:', token);
    return token;
  } catch (error) {
    console.warn('[SystemNotify] getExpoPushTokenAsync failed:', error);
    Alert.alert('Push registration failed', 'Could not obtain a push token on this device.');
    return null;
  }
}

// ==========================================
// Scheduled notifications (daily surplus alert)
// ==========================================

/** One-shot test alert — fires 5s after tapping so the user can background the app. */
export async function scheduleTestAlert(): Promise<boolean> {
  if (Platform.OS === 'web' || !(await ensurePermission())) return false;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Fresh surplus nearby! 🥗',
      body: 'A donor just published a rescue box close to you. Tap to browse.',
      sound: true,
      data: { screen: '/(tabs)' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 5,
      repeats: false,
    },
  });
  return true;
}

async function scheduleDailyAlert(): Promise<string> {
  return Notifications.scheduleNotificationAsync({
    content: {
      title: 'Evening surplus drop 🌇',
      body: 'Businesses are posting closing-time rescue boxes — check what is near you.',
      sound: true,
      ...(Platform.OS === 'android' ? { channelId: 'orders' } : {}),
      data: { screen: '/(tabs)' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: 18,
      minute: 0,
    },
  });
}

/** Enable/disable persisted so the toggle survives restarts; IDs are stored to avoid duplicates. */
export async function setDailySurplusAlert(enabled: boolean): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const existingId = await AsyncStorage.getItem(DAILY_ALERT_ID_KEY);
  if (existingId) {
    await Notifications.cancelScheduledNotificationAsync(existingId).catch(() => {});
    await AsyncStorage.removeItem(DAILY_ALERT_ID_KEY);
  }
  if (enabled) {
    if (!(await ensurePermission())) return false;
    const id = await scheduleDailyAlert();
    await AsyncStorage.setItem(DAILY_ALERT_ID_KEY, id);
  }
  await AsyncStorage.setItem(DAILY_ALERT_ENABLED_KEY, enabled ? 'true' : 'false');
  return true;
}

export async function isDailySurplusAlertEnabled(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  return (await AsyncStorage.getItem(DAILY_ALERT_ENABLED_KEY)) === 'true';
}
