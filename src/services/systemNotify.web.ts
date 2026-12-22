// Web variant — mirrors the in-app inbox to the browser Notification API.
// expo-notifications is native-only, so this file is picked up instead on web.
// Permission is requested lazily (browsers require a prior user gesture —
// booking taps and the like usually satisfy that).

async function ensurePermission(): Promise<boolean> {
  if (typeof Notification === 'undefined') return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  const res = await Notification.requestPermission();
  return res === 'granted';
}

/** Fire a device-level notification (browser Notification). */
export async function notifyDevice(title: string, body: string): Promise<void> {
  try {
    if (!(await ensurePermission())) return;
    new Notification(title, { body });
  } catch (error) {
    console.warn('[SystemNotify] failed:', error);
  }
}
