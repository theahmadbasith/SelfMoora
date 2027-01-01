import { getApps, initializeApp } from 'firebase/app';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};
export const app = getApps()[0] ?? initializeApp(firebaseConfig);
export const db = getFirestore(app);

if (import.meta.env.DEV && import.meta.env.VITE_FIRESTORE_EMULATOR) {
  const [host, port] = String(import.meta.env.VITE_FIRESTORE_EMULATOR).split(
    ':',
  );
  connectFirestoreEmulator(db, host, Number(port));
}
