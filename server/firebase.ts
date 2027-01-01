import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { ApiError } from './http.js';

export function database(): Firestore {
  if (!getApps().length) {
    if (process.env.FIRESTORE_EMULATOR_HOST)
      initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'demo-moora' });
    else {
      const key = process.env.FIREBASE_SERVICE_ACCOUNT;
      if (!key) throw new ApiError(503, 'Server belum diatur. Hubungi kasir.');
      initializeApp({ credential: cert(JSON.parse(key)) });
    }
  }
  return getFirestore();
}
