import { doc, setDoc } from "firebase/firestore";
import { db } from "../firebase";

export interface UserProfile {
  name: string;
  email: string;
  loginDate: string;
}

const STORAGE_KEY = "mylife_user";

export const loginUser = async (name: string, email: string): Promise<UserProfile> => {
  const userData: UserProfile = {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    loginDate: new Date().toISOString(),
  };

  // Phone me local save (fast offline open ke liye)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(userData));

  // Firebase Firestore me save
  try {
    await setDoc(doc(db, "users", userData.email), userData, { merge: true });
  } catch (err) {
    console.error("Firebase sync failed:", err);
  }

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
