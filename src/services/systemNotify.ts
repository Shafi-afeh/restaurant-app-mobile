// System-level (OS) notifications — mirrors the in-app inbox to the device
// lock screen / notification tray via expo-notifications local push.
// Permission is requested lazily on the first notification (usually triggered
// by a user action like booking).

import * as Notifications from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

async function ensurePermission(): Promise<boolean> {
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
