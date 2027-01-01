import { sendPushToken } from '@/data/api';

const VAPID_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;

export const pushAvailable = () =>
  !!VAPID_KEY &&
  'Notification' in window &&
  'serviceWorker' in navigator &&
  Notification.permission !== 'denied';
export const pushAllowed = () =>
  pushAvailable() && Notification.permission === 'granted';

/** Mendaftarkan perangkat ini untuk kabar "pesanan siap", khusus untuk satu pesanan. */
export async function followOrder(orderId: string): Promise<boolean> {
  if (
    !pushAvailable() ||
    (await Notification.requestPermission()) !== 'granted'
  )
    return false;
  const [{ getMessaging, getToken, isSupported }, { app, firebaseConfig }] =
    await Promise.all([import('firebase/messaging'), import('@/lib/firebase')]);
  if (!(await isSupported())) return false;
  const registration = await navigator.serviceWorker.register(
    `/firebase-messaging-sw.js?${new URLSearchParams(firebaseConfig as Record<string, string>)}`,
  );
  await navigator.serviceWorker.ready;
  const token = await getToken(getMessaging(app), {
    vapidKey: VAPID_KEY,
    serviceWorkerRegistration: registration,
  });
  if (!token) return false;
  await sendPushToken(orderId, token);
  return true;
}
