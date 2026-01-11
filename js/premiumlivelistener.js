import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-auth.js";
import { getFirestore, doc, onSnapshot } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore.js";

let started = false;
let authUnsub = null;
let docUnsub = null;

function computePremiumFlag(data) {
  if (!data || typeof data !== "object") return false;
  return Boolean(
    data.premium === true ||
    data.isPremium === true ||
    data.userType === "premium" ||
    data.role === "premium" ||
    data.subscription === "active" ||
    data.plan === "premium"
  );
}

function setPremiumUI(isPremium, options = {}) {
  const hasAuthUser = options.hasAuthUser === true;
  document.body.classList.toggle("is-premium", isPremium && hasAuthUser);
  const ms = typeof window !== "undefined" ? window.MS : null;
  if (ms && typeof ms.getCurrentUser === "function" && typeof ms.saveUser === "function") {
    const current = ms.getCurrentUser();
    if (!current) return;
    const targetType = hasAuthUser ? (isPremium ? "premium" : "free") : "guest";
    if (current.userType !== targetType) {
      const updated = { ...current, userType: targetType };
      ms.saveUser(updated);
      window.dispatchEvent(new Event("ms:user-updated"));
    }
  }
}

export function startPremiumListener() {
  if (started) return;
  started = true;

  const app = window.MSFirebase && window.MSFirebase.app;
  if (!app) {
    console.warn("Premium listener: Firebase app not available.");
    return;
  }

  const auth = getAuth(app);
  const db = window.MSFirebase && window.MSFirebase.firestore ? window.MSFirebase.firestore : getFirestore(app);

  if (typeof onAuthStateChanged !== "function" || typeof onSnapshot !== "function") {
    console.warn("Premium listener: Firestore listeners unavailable.");
    return;
  }

  authUnsub = onAuthStateChanged(auth, (user) => {
    if (docUnsub) {
      docUnsub();
      docUnsub = null;
    }
    if (!user) {
      setPremiumUI(false, { hasAuthUser: false });
      return;
    }
    const userRef = doc(db, "users", user.uid);
    docUnsub = onSnapshot(userRef, (snap) => {
      const data = snap.data() || {};
      const isPremium = computePremiumFlag(data);
      setPremiumUI(isPremium, { hasAuthUser: true });
    }, () => {
      // On listener error, default to free UI.
      setPremiumUI(false, { hasAuthUser: true });
    });
  });
}

// Auto-start on module load
if (typeof window !== "undefined") {
  try {
    startPremiumListener();
  } catch (err) {
    console.warn("Premium listener failed to start:", err);
  }
}

// Expose for manual start if needed
if (typeof window !== "undefined") {
  window.MSPremiumLiveListener = { start: startPremiumListener };
}
