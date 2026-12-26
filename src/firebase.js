import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAnalytics } from "firebase/analytics";

const firebaseConfig = {
  apiKey: "AIzaSyANNBVtqBshc7Ds3O9lVe7xpnTd3MiOBpY",
  authDomain: "cueclub-live.firebaseapp.com",
  projectId: "cueclub-live",
  storageBucket: "cueclub-live.firebasestorage.app",
  messagingSenderId: "426391019831",
  appId: "1:426391019831:web:de39fb108acf2e14f93ab2",
  measurementId: "G-LP2LDZJS3W"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const analytics = typeof window !== "undefined" ? getAnalytics(app) : null;
