// Use shared Firebase instance (set in assets/js/firebase.js)
const firebase = typeof window !== "undefined" && window.MSFirebase ? window.MSFirebase : {};
const auth = firebase.auth;

function requireAuth(context) {
  if (!auth) {
    console.error("Firebase not initialized in subscribe.js", context || "");
    alert("Please refresh and sign in again.");
    return null;
  }
  return auth;
}

// Public price ID fallback (US) so checkout works even if checkout.js is not loaded
const DEFAULT_PRICE_ID = "price_1ST23F2Y4ErV7bGqF0KMLPHg";
const PRICE_ID_CA = "price_1SSteb2Y4ErV7bGqQwMbv0mu";
const PRICE_ID_BR = "price_1ST23W2Y4ErV7bGqbdPj3N89";
const PRICE_ID_GB = "price_1ST2402Y4ErV7bGqvzMhZDhG";
const PRICE_ID_EUR = "price_1ST23n2Y4ErV7bGqweZB9tYh";

const EURO_COUNTRIES = [
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR",
  "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK",
  "SI", "ES", "SE"
];
const SUBSCRIBE_LOCK_CLASS = "subscribe-locked";

const PRICE_BY_COUNTRY = {
  US: DEFAULT_PRICE_ID,
  CA: PRICE_ID_CA,
  BR: PRICE_ID_BR,
  GB: PRICE_ID_GB,
  UK: PRICE_ID_GB, // common alias
};

function resolvePriceForCountry(code) {
  const country = (code || "").toUpperCase();
  if (!country) return DEFAULT_PRICE_ID;
  if (PRICE_BY_COUNTRY[country]) return PRICE_BY_COUNTRY[country];
  if (EURO_COUNTRIES.includes(country)) return PRICE_ID_EUR;
  return DEFAULT_PRICE_ID;
}

async function resolveCountryCode() {
  // Reuse checkout.js helpers when available to avoid duplicating logic.
  const api = typeof window !== "undefined" ? window.MSPremiumCheckout : null;
  const fetchCountry =
    api && api._debug && typeof api._debug.fetchUserCountry === "function"
      ? api._debug.fetchUserCountry
      : null;

  if (fetchCountry) {
    try {
      const country = await fetchCountry();
      if (country) return String(country).toUpperCase();
    } catch (err) {
      console.warn("Country resolution via checkout.js failed", err);
    }
  }

  try {
    const res = await fetch("https://ipapi.co/json/");
    if (res.ok) {
      const data = await res.json();
      if (data && data.country_code) {
        return String(data.country_code).toUpperCase();
      }
    }
  } catch (err) {
    console.warn("Country resolution via ipapi failed", err);
  }

  return "US";
}

async function resolvePriceId() {
  const api = typeof window !== "undefined" ? window.MSPremiumCheckout : null;
  const resolver = api && api._debug && typeof api._debug.resolvePriceId === "function"
    ? api._debug.resolvePriceId
    : null;
  if (resolver) {
    try {
      const country = await resolveCountryCode();
      const priceId = resolver(country);
      if (priceId) return priceId;
    } catch (err) {
      console.warn("Price resolution via checkout.js failed", err);
    }
  }

  const country = await resolveCountryCode();
  return resolvePriceForCountry(country);
}

function normalizeUser(user) {
  return {
    id: user.uid,
    email: user.email || "",
    username: user.displayName || "",
  };
}

const CHECKOUT_FUNCTIONS = [
  {
    url: "/.netlify/functions/createCheckoutSession",
    buildPayload: (user, priceId) => ({
      uid: user.uid,
      email: user.email || "",
      priceId,
    })
  },
  {
    url: "https://soccerfootballsim.com/.netlify/functions/createCheckoutSession",
    buildPayload: (user, priceId) => ({
      uid: user.uid,
      email: user.email || "",
      priceId,
    })
  },
  {
    // Legacy checkout handler that expects priceId + user
    url: "/.netlify/functions/create-checkout-session",
    buildPayload: (user, priceId) => {
      return {
        priceId,
        user: normalizeUser(user)
      };
    }
  },
  {
    url: "https://soccerfootballsim.com/.netlify/functions/create-checkout-session",
    buildPayload: (user, priceId) => {
      return {
        priceId,
        user: normalizeUser(user)
      };
    }
  },
];

async function subscribeUser() {
  const authInstance = requireAuth("subscribeUser");
  if (!authInstance) return;

  const user = authInstance.currentUser;
  if (!user) {
    alert("Please login first");
    return;
  }

  let lastErr;
  const priceId = await resolvePriceId();
  for (let i = 0; i < CHECKOUT_FUNCTIONS.length; i += 1) {
    const endpoint = CHECKOUT_FUNCTIONS[i];
    try {
      const payload = endpoint.buildPayload(user, priceId) || {};

      const tryRequest = async (method) => {
        const res = await fetch(endpoint.url, {
          method,
          headers: { "Content-Type": "application/json" },
          body: method === "POST" ? JSON.stringify(payload) : undefined,
        });
        if (!res.ok) {
          const text = await res.text();
          const err = new Error(text || res.statusText || "Unable to start checkout");
          err.status = res.status;
          throw err;
        }
        return res.json();
      };

      let data;
      try {
        data = await tryRequest("POST");
      } catch (postErr) {
        if (postErr && (postErr.status === 404 || postErr.status === 405)) {
          data = await tryRequest("GET");
        } else {
          throw postErr;
        }
      }

      if (data && data.url) {
        window.location.href = data.url;
        return;
      }

      throw new Error("Missing checkout URL");
    } catch (err) {
      lastErr = err;
      console.warn("Checkout endpoint failed", endpoint.url, err);
    }
  }

  console.error("Subscribe error:", lastErr);
  alert(
    (lastErr && lastErr.message) ||
    "Could not start checkout. Please try again."
  );
}

function safeStoredUserType(){
  const sources=[localStorage,sessionStorage];
  for(let i=0;i<sources.length;i++){
    try{
      const val=sources[i]&&sources[i].getItem("ms_userType");
      if(val)return val;
    }catch(err){}
  }
  return "";
}
function resolveUserType(){
  const ms=typeof window!=="undefined"?window.MS:null;
  if(ms&&typeof ms.getCurrentUser==="function"){
    const u=ms.getCurrentUser();
    if(u&&u.userType)return u.userType;
  }
  const stored=safeStoredUserType();
  return stored||"guest";
}
function findSubscribeButtons(){
  const selectors=[
    "button[onclick*=\"subscribeUser\"]",
    "[data-i18n=\"Subscribe Premium ($4.99/mo)\"]",
    ".subscribe-btn",
    "#subscribeBtn",
    "#uclHeroPremiumBtn",
    "[data-subscribe-btn]"
  ];
  const set=new Set();
  selectors.forEach(sel=>{
    try{
      document.querySelectorAll(sel).forEach(el=>set.add(el));
    }catch(err){}
  });
  return Array.from(set);
}
function lockSubscribeButtons(isPremium){
  const btns=findSubscribeButtons();
  if(!btns.length)return;
  btns.forEach(btn=>{
    if(isPremium){
      btn.classList.add(SUBSCRIBE_LOCK_CLASS);
      btn.setAttribute("aria-disabled","true");
      if(btn.tagName==="A"){
        if(!btn.dataset.originalHref&&btn.hasAttribute("href")){
          btn.dataset.originalHref=btn.getAttribute("href");
        }
        btn.removeAttribute("href");
        btn.tabIndex=-1;
        btn.style.pointerEvents="none";
      }else{
        btn.disabled=true;
        btn.style.pointerEvents="none";
      }
      btn.title=btn.title||"Premium active";
    }else{
      btn.classList.remove(SUBSCRIBE_LOCK_CLASS);
      btn.removeAttribute("aria-disabled");
      if(btn.tagName==="A"){
        if(btn.dataset.originalHref){
          btn.setAttribute("href",btn.dataset.originalHref);
        }
        btn.tabIndex=0;
        btn.style.pointerEvents="";
      }else{
        btn.disabled=false;
        btn.style.pointerEvents="";
      }
    }
  });
}
function refreshSubscribeLock(){
  const type=resolveUserType();
  const isPremium=type==="premium"||(typeof document!=="undefined"&&document.body&&document.body.classList.contains("is-premium"));
  lockSubscribeButtons(isPremium);
}

if(typeof window!=="undefined"){
  window.addEventListener("DOMContentLoaded",refreshSubscribeLock,{once:true});
  window.addEventListener("ms:user-updated",refreshSubscribeLock);
  window.MSRefreshSubscribeButtons=refreshSubscribeLock;
}

async function openBillingPortal() {
  const authInstance = requireAuth("openBillingPortal");
  if (!authInstance) return;

  const user = authInstance.currentUser;
  if (!user) {
    alert("Log in first");
    return;
  }

  const payload = {
    uid: user.uid,
    email: user.email || "",
  };

  let lastErr;
  const endpoints = [
    "/.netlify/functions/stripe-portal",
    "https://soccerfootballsim.com/.netlify/functions/stripe-portal",
  ];

  for (let i = 0; i < endpoints.length; i += 1) {
    const endpoint = endpoints[i];
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const txt = await res.text();
        const err = new Error(txt || res.statusText || "Could not open billing portal.");
        err.status = res.status;
        throw err;
      }
      const data = await res.json();
      if (data && data.url) {
        window.location.href = data.url;
        return;
      }
      throw new Error("Missing portal URL");
    } catch (err) {
      lastErr = err;
      console.warn("Portal endpoint failed", endpoint, err);
    }
  }

  console.error("Portal error:", lastErr);
  alert("Could not open billing portal.");
}

if (typeof window !== "undefined") {
  window.subscribeUser = subscribeUser;
  window.openBillingPortal = openBillingPortal;
}
