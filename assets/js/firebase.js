import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getAnalytics, isSupported } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-analytics.js";
import { 
  getAuth, 
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/9.23.0/firebase-auth.js";

import {
  getFirestore,
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBvwr5DuB6B-UwN_UVgfEpyvm0o3dfkVzc",
  authDomain: "soccerfootballsim-5e6ea.firebaseapp.com",
  databaseURL: "https://soccerfootballsim-5e6ea-default-rtdb.firebaseio.com",
  projectId: "soccerfootballsim-5e6ea",
  storageBucket: "soccerfootballsim-5e6ea.firebasestorage.app",
  messagingSenderId: "309027084833",
  appId: "1:309027084833:web:26596d702b1aa699aea160",
  measurementId: "G-TV8ET71TPR"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const firestore = getFirestore(app);
let analytics = null;

window.MSFirebase = {
  app,
  analytics,
  auth,
  firestore,
  // Firestore helpers as expected by auth.js
  doc,
  getDoc,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut
};

(async () => {
  try {
    if (await isSupported()) {
      analytics = getAnalytics(app);
      window.MSFirebase.analytics = analytics;
    }
  } catch (e) {
    // ignore analytics init failures
  }
})();
