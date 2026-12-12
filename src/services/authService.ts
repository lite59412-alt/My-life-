import { isFirebaseConfigured } from '../firebase';

export interface AuthUser {
  name: string;
  email: string;
  loginDate: string;
}

export const AUTH_STORAGE_KEY = 'mylife_manager_auth_user_v1';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateLoginInput(
  name: string,
  email: string
): { valid: boolean; error?: string } {
  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();

  if (cleanName.length < 2) {
    return { valid: false, error: 'Please enter your full name.' };
  }

  if (!cleanEmail) {
    return { valid: false, error: 'Please enter your Gmail address.' };
  }

  if (!EMAIL_PATTERN.test(cleanEmail)) {
    return {
      valid: false,
      error: 'Please enter a valid email address (e.g., name@gmail.com).',
    };
  }

  return { valid: true };
}

/**
 * Logs in the user and persists their profile locally.
 * Structured so Firebase Auth & Firestore sync can be plugged in without UI changes.
 */
export function loginUser(name: string, email: string): AuthUser {
  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();

  const user: AuthUser = {
    name: cleanName,
    email: cleanEmail,
    loginDate: new Date().toISOString(),
  };

  try {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
  } catch {
    // Safe localStorage fallback
  }

  // TODO: Connect Firebase Firestore/Auth here
  // When Firebase is enabled in `src/firebase.ts`, sync the user profile to Firestore:
  // if (isFirebaseConfigured()) {
  //   import('firebase/firestore').then(({ doc, setDoc, serverTimestamp }) => {
  //     setDoc(
  //       doc(firestoreDb, 'users', cleanEmail),
  //       { name: cleanName, email: cleanEmail, lastLoginAt: serverTimestamp() },
  //       { merge: true }
  //     ).catch(() => {});
  //   });
  // }
  void isFirebaseConfigured;

  return user;
}

/**
 * Returns the currently logged-in user from localStorage, or null if not logged in.
 */
export function getCurrentUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthUser>;
    if (
      typeof parsed?.name === 'string' &&
      parsed.name.trim().length > 0 &&
      typeof parsed?.email === 'string' &&
      EMAIL_PATTERN.test(parsed.email.trim())
    ) {
      return {
        name: parsed.name.trim(),
        email: parsed.email.trim().toLowerCase(),
        loginDate:
          typeof parsed.loginDate === 'string'
            ? parsed.loginDate
            : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }

  // TODO: Connect Firebase Firestore/Auth here
  // Subscribe to `onAuthStateChanged(firebaseAuth, ...)` and hydrate profile from `users/{uid}` in Firestore.
}

/**
 * Logs out the current user and clears the local session.
 * Keeps all routines, notes, and money records safely intact on the device.
 */
export function logoutUser(): void {
  try {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // Safe localStorage fallback
  }

  // TODO: Connect Firebase Firestore/Auth here
  // When Firebase Auth is enabled, also call:
  // if (isFirebaseConfigured()) {
  //   signOut(firebaseAuth).catch(() => {});
  // }
}
