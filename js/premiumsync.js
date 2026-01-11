import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-auth.js";

// Use shared Firebase instance; do not call getAuth here
const firebase = typeof window !== "undefined" && window.MSFirebase ? window.MSFirebase : {};
const auth = firebase.auth;
const PREMIUM_ENDPOINTS = [
  "/.netlify/functions/get-premium-status",
  "https://soccerfootballsim.com/.netlify/functions/get-premium-status",
];

function applyPremiumFlag(isPremium) {
  const ms = typeof MS !== "undefined" ? MS : null;
  if (!ms || typeof ms.getCurrentUser !== "function") return;

  const u = ms.getCurrentUser();
  if (!u) return;

  const target = isPremium ? "premium" : "free";
  if (u.userType === target) return;

  u.userType = target;
  ms.saveUser(u);
  window.dispatchEvent(new Event("ms:user-updated"));
}

function computePremiumFlag(payload) {
  const data = payload && payload.data ? payload.data : payload || {};
  if (payload && typeof payload.premium === "boolean") {
    return payload.premium;
  }
  return Boolean(
    data.userType === "premium" ||
    data.plan === "premium" ||
    data.premium === true ||
    data.role === "premium" ||
    data.subscription === "premium" ||
    data.isPremium === true
  );
}

// Sync premium via Netlify function (avoids Firestore client permission issues)
if (!auth) {
  console.warn("Premium sync: Firebase app not ready; skipping premium sync.");
} else {
  onAuthStateChanged(auth, async (user) => {
  if (!user) return;

  let idToken = "";
  try {
    idToken = await user.getIdToken();
  } catch (err) {
    console.warn("Premium sync: could not get ID token", err);
    return;
  }

  const requestInit = {
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
  };

  async function requestEndpoint(endpoint) {
    let lastErr;
    const methods = ["POST", "GET"];
    for (let i = 0; i < methods.length; i += 1) {
      const method = methods[i];
      try {
        const res = await fetch(endpoint, {
          ...requestInit,
          method,
          body: method === "POST" ? "{}" : undefined,
        });
        if (!res.ok) {
          const txt = await res.text();
          const err = new Error(txt || res.statusText || "Request failed");
          err.status = res.status;
          throw err;
        }
        return res.json();
      } catch (err) {
        lastErr = err;
        // Try the next method if this one was rejected
        if (err && (err.status === 404 || err.status === 405)) {
          continue;
        }
      }
    }
    throw lastErr;
  }

  try {
    let payload;
    let lastErr;
    for (let i = 0; i < PREMIUM_ENDPOINTS.length; i += 1) {
      const endpoint = PREMIUM_ENDPOINTS[i];
      try {
        payload = await requestEndpoint(endpoint);
        break;
      } catch (err) {
        lastErr = err;
        // Try next endpoint on 404/405/Network errors
        continue;
      }
    }

    if (!payload) {
      throw lastErr || new Error("Premium endpoint unavailable");
    }

    const isPremium = computePremiumFlag(payload);
    applyPremiumFlag(isPremium);
  } catch (err) {
    console.warn("Premium sync error (server):", err);
  }
});
}
