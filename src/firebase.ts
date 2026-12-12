import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCV_OTQWaE6MClqo0DtACErMgQtj_dmUfo",
  authDomain: "life-management-9c9ee.firebaseapp.com",
  projectId: "life-management-9c9ee",
  storageBucket: "life-management-9c9ee.firebasestorage.app",
  messagingSenderId: "587368488313",
  appId: "1:587368488313:web:01bd10f1f14935a621a3a8",
  measurementId: "G-XHBLCP4GFV"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
