import { initializeApp, getApps } from "firebase/app";
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
} from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Public Firebase Web App config (protected by Firestore Security Rules & Auth Authorized Domains).
// Environment variables (VITE_FIREBASE_*) always take precedence when provided.
const DEFAULT_FIREBASE_CONFIG = {
  apiKey: "AIzaSyBy4HdWjePNKnU1oT6WuT1qdTkzY8Dn4PE",
  authDomain: "dsa-tracker-apna-college.firebaseapp.com",
  projectId: "dsa-tracker-apna-college",
  storageBucket: "dsa-tracker-apna-college.firebasestorage.app",
  messagingSenderId: "63278002451",
  appId: "1:63278002451:web:d7f6c3c1581a647f606ae6",
};

const firebaseConfig = {
  apiKey:
    import.meta.env.VITE_FIREBASE_API_KEY?.trim() ||
    DEFAULT_FIREBASE_CONFIG.apiKey,
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() ||
    DEFAULT_FIREBASE_CONFIG.authDomain,
  projectId:
    import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
    DEFAULT_FIREBASE_CONFIG.projectId,
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() ||
    DEFAULT_FIREBASE_CONFIG.storageBucket,
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() ||
    DEFAULT_FIREBASE_CONFIG.messagingSenderId,
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID?.trim() ||
    DEFAULT_FIREBASE_CONFIG.appId,
};

let app = null;
let auth = null;
let db = null;
let googleProvider = null;

try {
  if (
    firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
  ) {
    app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
    auth = getAuth(app);
    // Keep sign-in sessions persisted cleanly across reloads
    setPersistence(auth, browserLocalPersistence).catch(() => {});
    db = getFirestore(app);
    googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: "select_account" });
  }
} catch (err) {
  console.error("Firebase initialization failed:", err);
}

export const isFirebaseConfigured = Boolean(app && auth && db);
export { app, auth, db, googleProvider };

export function friendlyAuthError(err) {
  const code = err?.code || "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Incorrect email or password. Please try again.";
    case "auth/email-already-in-use":
      return "An account with this email already exists. Try signing in instead.";
    case "auth/weak-password":
      return "Password must be at least 6 characters long.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/operation-not-allowed":
      return "This sign-in option is currently unavailable. Please try another method or continue as a guest.";
    case "auth/popup-closed-by-user":
      return "Sign-in was cancelled before finishing.";
    case "auth/popup-blocked":
      return "Your browser blocked the sign-in window. Please allow pop-ups or sign in with email.";
    case "auth/cancelled-popup-request":
      return "Sign-in cancelled. Please try again.";
    case "auth/unauthorized-domain":
      return "Google sign-in isn't available on this address right now. Please sign in with email instead.";
    case "auth/network-request-failed":
      return "Network error. Check your internet connection and try again.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a moment and try again.";
    default:
      return err?.message || "Something went wrong. Please try again.";
  }
}
