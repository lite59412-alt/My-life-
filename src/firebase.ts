/**
 * Firebase Configuration & Initialization Scaffold
 * ------------------------------------------------
 * Paste your Firebase project credentials below when you are ready to connect
 * Firebase Authentication and Cloud Firestore.
 *
 * Setup steps when connecting Firebase later:
 *   1. Run: npm install firebase
 *   2. Replace the placeholder values in `firebaseConfig` below with your own
 *      Firebase Console -> Project Settings -> Web App config.
 *   3. Uncomment the Firebase imports and exports at the bottom of this file.
 *   4. Wire the TODO hooks inside `src/services/authService.ts`.
 */

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export const firebaseConfig: FirebaseConfig = {
  apiKey: 'YOUR_FIREBASE_API_KEY',
  authDomain: 'YOUR_PROJECT_ID.firebaseapp.com',
  projectId: 'YOUR_PROJECT_ID',
  storageBucket: 'YOUR_PROJECT_ID.appspot.com',
  messagingSenderId: 'YOUR_MESSAGING_SENDER_ID',
  appId: 'YOUR_FIREBASE_APP_ID',
};

/**
 * Helper to check whether real Firebase credentials have been added.
 * Returns false while placeholder values are still in place.
 */
export function isFirebaseConfigured(): boolean {
  return (
    Boolean(firebaseConfig.apiKey) &&
    !firebaseConfig.apiKey.startsWith('YOUR_') &&
    Boolean(firebaseConfig.projectId) &&
    !firebaseConfig.projectId.startsWith('YOUR_')
  );
}

/* ============================================================================
 * READY-TO-ENABLE FIREBASE INITIALIZATION
 * Uncomment these lines after installing `firebase` and adding your keys above:
 * ============================================================================
 *
 * import { initializeApp, getApps, getApp } from 'firebase/app';
 * import { getAuth } from 'firebase/auth';
 * import { getFirestore } from 'firebase/firestore';
 *
 * export const firebaseApp = getApps().length
 *   ? getApp()
 *   : initializeApp(firebaseConfig);
 *
 * export const firebaseAuth = getAuth(firebaseApp);
 * export const firestoreDb = getFirestore(firebaseApp);
 */
