import { doc, setDoc } from "firebase/firestore";
import { db } from "../firebase";

export interface UserProfile {
  name: string;
  email: string;
  loginDate: string;
}

export type AuthUser = UserProfile;

const STORAGE_KEY = "mylife_user";

export const validateLoginInput = (name: string, email: string): string | null => {
  const trimmedName = name.trim();
  const trimmedEmail = email.trim().toLowerCase();

  if (!trimmedName) {
    return "Please enter your full name.";
  }
  if (trimmedName.length < 2) {
    return "Name must be at least 2 characters long.";
  }
  if (!trimmedEmail) {
    return "Please enter your Gmail address.";
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(trimmedEmail)) {
    return "Please enter a valid email address.";
  }
  return null;
};

export const loginUser = (name: string, email: string): UserProfile => {
  const userData: UserProfile = {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    loginDate: new Date().toISOString(),
  };

  // LocalStorage me turant save (offline fast login ke liye)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(userData));

  // Background me Firebase Firestore me save
  setDoc(doc(db, "users", userData.email), userData, { merge: true }).catch((err) => {
    console.error("Firebase sync failed:", err);
  });

  return userData;
};

export const getCurrentUser = (): UserProfile | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const logoutUser = (): void => {
  localStorage.removeItem(STORAGE_KEY);
};
