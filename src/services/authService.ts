import { doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';

export interface AuthUser {
  name: string;
  email: string;
  loginDate: string;
  loggedInAt: string;
}

export type UserProfile = AuthUser;

const STORAGE_KEY = 'mylife_user';

export function validateLoginInput(
  name: string,
  email: string
): { valid: boolean; error?: string } {
  const trimmedName = name.trim();
  const trimmedEmail = email.trim().toLowerCase();

  if (!trimmedName || trimmedName.length < 2) {
    return {
      valid: false,
      error: 'Please enter your full name (at least 2 characters).',
    };
  }

  if (!trimmedEmail) {
    return {
      valid: false,
      error: 'Please enter your Gmail address.',
    };
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(trimmedEmail)) {
    return {
      valid: false,
      error: 'Please enter a valid Gmail address.',
    };
  }

  return { valid: true };
}

export function loginUser(name: string, email: string): AuthUser {
  const now = new Date().toISOString();
  const userData: AuthUser = {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    loginDate: now,
    loggedInAt: now,
  };

  // Device me save (turant login ke liye)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(userData));

  // Firebase Firestore me sync
  setDoc(doc(db, 'users', userData.email), userData, { merge: true }).catch(
    (err) => {
      console.error('Firebase sync failed:', err);
    }
  );

  return userData;
}

export function getCurrentUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function logoutUser(): void {
  localStorage.removeItem(STORAGE_KEY);
}
