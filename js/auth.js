// Auth form wiring using Firebase Authentication (falls back to demo auth if Firebase is unavailable)
(function(){
  const forms = Array.from(document.querySelectorAll('form[data-auth-mode]'));
  if (!forms.length) return;

  const PROFILE_KEY_PREFIX = 'MS_USER_PROFILE_';
  const USERNAME_MAP_KEY = 'MS_USERNAME_EMAIL_MAP';
  const t = (key, fallback)=>{
    if (window.MSI18N && typeof window.MSI18N.translate === 'function'){
      return window.MSI18N.translate(key, fallback);
    }
    return fallback;
  };

  function attachForm(form){
    const statusEl = form.querySelector('[data-auth-status]');
    const inputs = Array.from(form.querySelectorAll('input, button, select'));
    form.addEventListener('submit', evt=>{
      evt.preventDefault();
      handleSubmit({ form, statusEl, inputs });
    });
    if (form.id === 'signupForm'){
      window.handleSignup = function registerUser(){
        handleSubmit({ form, statusEl, inputs });
      };
    }
  }

  forms.forEach(attachForm);

  function setStatus(statusEl, message, isError){
    if (!statusEl) return;
    statusEl.textContent = message || '';
    statusEl.classList.toggle('error', Boolean(isError));
  }

  function setDisabled(inputs, disabled){
    inputs.forEach(el=>{
      el.disabled = disabled;
    });
  }

  const NETWORK_CHECK_URL = 'https://www.gstatic.com/generate_204';

  function isNetworkError(err){
    const code = err && (err.code || err.errorCode);
    const msg = err && err.message || '';
    return code === 'auth/network-request-failed' ||
      msg.includes('network-request-failed') ||
      (err && err.name === 'AbortError');
  }

  async function checkOnline(){
    if (typeof navigator !== 'undefined' && navigator.onLine === false){
      return { ok: false, reason: 'offline' };
    }
    try{
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(()=>controller.abort(), 3500) : null;
      await fetch(NETWORK_CHECK_URL, {
        method: 'GET',
        mode: 'no-cors',
        cache: 'no-store',
        signal: controller ? controller.signal : undefined
      });
      if (timer) clearTimeout(timer);
      return { ok: true };
    }catch(err){
      // Some networks/ad-blockers block gstatic probe; allow auth to proceed but mark reason.
      return { ok: true, reason: 'probe-blocked', error: err };
    }
  }

  async function withNetworkRetry(fn, retries = 3){
    let attempt = 0;
    let lastErr;
    while (attempt <= retries){
      try{
        return await fn();
      }catch(err){
        lastErr = err;
        if (isNetworkError(err) && attempt < retries){
          await new Promise(res=>setTimeout(res, 1200 + attempt * 500));
          attempt += 1;
          continue;
        }
        throw err;
      }
    }
    throw lastErr;
  }

  function loadUsernameMap(){
    try{
      return JSON.parse(localStorage.getItem(USERNAME_MAP_KEY)) || {};
    }catch(err){
      return {};
    }
  }

  function saveUsernameMap(map){
    try{
      localStorage.setItem(USERNAME_MAP_KEY, JSON.stringify(map));
    }catch(err){
      console.warn('Unable to cache username map', err);
    }
  }

  function rememberUsernameEmail(username, email){
    if (!username || !email) return;
    const map = loadUsernameMap();
    map[username.toLowerCase()] = email;
    saveUsernameMap(map);
  }

  function resolveLoginEmail(identifier){
    if (!identifier) return '';
    if (identifier.includes('@')) return identifier;
    const map = loadUsernameMap();
    return map[identifier.toLowerCase()] || '';
  }

  function profileStorageKey(uid){
    return `${PROFILE_KEY_PREFIX}${uid}`;
  }

  function persistProfile(profile){
    if (!profile || !profile.uid) return;
    try{
      localStorage.setItem(profileStorageKey(profile.uid), JSON.stringify(profile));
    }catch(err){
      console.warn('Unable to cache profile for this browser session.', err);
    }
  }

  function loadProfile(uid){
    if (!uid) return null;
    try{
      const raw = localStorage.getItem(profileStorageKey(uid));
      return raw ? JSON.parse(raw) : null;
    }catch(err){
      console.warn('Unable to read cached profile.', err);
      return null;
    }
  }

  function buildDefaultProfile(details){
    const tier = details.plan === 'premium' ? 'premium' : 'free';
    return {
      uid: details.uid || `local-${Date.now()}`,
      email: details.email || '',
      username: details.username || '',
      userType: tier,
      createdCups: [],
      createdLeagues: [],
      customTeams: [],
      matchHistory: [],
      lastReset: Date.now(),
      cupsUsed: 0,
      leaguesUsed: 0,
      profile: {
        yearOfBirth: details.extras && details.extras.yearOfBirth || '',
        country: details.extras && details.extras.country || ''
      }
    };
  }

  function saveActiveProfile(profile){
    if (!profile) return;
    MS.saveUser(profile);
    persistProfile(profile);
  }

  function handleDemoAuth(payload){
    const profile = buildDefaultProfile({
      uid: `local-${Date.now()}`,
      email: payload.email,
      username: payload.username,
      plan: payload.plan || 'free',
      extras: payload.extras
    });
    saveActiveProfile(profile);
    rememberUsernameEmail(payload.username, payload.email);
    window.location.href = 'dashboard.html';
  }

  async function handleSubmit(ctx){
    const form = ctx.form;
    const statusEl = ctx.statusEl;
    const inputs = ctx.inputs;
    const data = new FormData(form);
    const mode = form.dataset.authMode || 'login';
    const username = (data.get('username') || '').trim();
    const rawEmail = (data.get('email') || '').trim();
    const password = data.get('password') || '';
    const confirmPassword = (data.get('confirmPassword') || '').trim();
    const extras = {}; // no optional extras collected on signup form now

    let email = mode === 'login' ? (rawEmail || username) : rawEmail;
    if (!password){
      setStatus(statusEl, t('Password is required.', 'Password is required.'), true);
      return;
    }

    if (mode === 'login'){
      email = resolveLoginEmail(email);
      if (!email){
        setStatus(statusEl, t('We could not find that username. Try using your email.', 'We could not find that username. Try using your email.'), true);
        return;
      }
    } else {
      if (!username){
        setStatus(statusEl, t('Username is required.', 'Username is required.'), true);
        return;
      }
      if (!email){
        setStatus(statusEl, t('Email is required.', 'Email is required.'), true);
        return;
      }
      if (password !== confirmPassword){
        setStatus(statusEl, t('Passwords do not match.', 'Passwords do not match.'), true);
        return;
      }
    }

    const firebase = window.MSFirebase;
    if (!firebase || !firebase.auth || typeof firebase.createUserWithEmailAndPassword !== 'function'){
      console.warn('Firebase not loaded; using local demo auth.');
      handleDemoAuth({ email, username, extras });
      return;
    }

    const connectivity = await checkOnline();
    if (!connectivity.ok && connectivity.reason === 'offline'){
      const hint = t('You appear to be offline. Please reconnect and try again.', 'You appear to be offline. Please reconnect and try again.');
      setStatus(statusEl, hint, true);
      return;
    }
    if (connectivity.reason === 'probe-blocked'){
      console.warn('Network probe blocked; continuing auth attempt anyway.');
    }

    setDisabled(inputs, true);
    setStatus(statusEl, mode === 'login'
      ? t('Logging in…', 'Logging in…')
      : t('Creating account…', 'Creating account…'), false);

    try{
      let credential;
      const runAuth = ()=>{
        if (mode === 'login'){
          return firebase.signInWithEmailAndPassword(firebase.auth, email, password);
        }
        return firebase.createUserWithEmailAndPassword(firebase.auth, email, password);
      };
      credential = await withNetworkRetry(runAuth, 1);
      if (mode !== 'login'){
        // Send welcome email
        try{
          await fetch('/.netlify/functions/send-email', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              to: email,
              subject: "Welcome to SoccerFootballSim!",
              html: `
      <h1>Welcome to SoccerFootballSim ⚽</h1>
      <p>Hey coach!</p>
      <p>Your free account is ready.</p>
      <p>You can now simulate matches, cups & leagues.</p>
      <p>Whenever you want more features, upgrade to Premium!</p>
    `
            })
          });
        }catch(mailErr){
          console.warn('Welcome email failed to send', mailErr);
        }
      }
      const firebaseUser = credential && credential.user ? credential.user : credential;
      if (!firebaseUser){
        throw new Error('Missing user information from Firebase.');
      }
      // 🔥 Firestore-based premium sync (correct)
      let premiumData = null;
      try {
        const docRef = firebase.doc(firebase.firestore, "users/" + firebaseUser.uid);
        const snap = await firebase.getDoc(docRef);
        if (snap.exists()) {
          premiumData = snap.data();
        }
      } catch (err) {
        console.warn("Could not load premium flags from Firestore.", err);
      }

      const firebaseIsPremium =
        premiumData &&
        (premiumData.premium === true ||
         premiumData.isPremium === true ||
         premiumData.role === 'premium' ||
         premiumData.subscription === 'premium' ||
         premiumData.userType === 'premium');
      let profile = loadProfile(firebaseUser.uid);
      if (!profile || mode === 'register'){
        profile = buildDefaultProfile({
          uid: firebaseUser.uid,
          email: firebaseUser.email || email,
          username,
          plan: firebaseIsPremium ? "premium" : "free",
          extras
        });
        if (mode === 'register'){
          rememberUsernameEmail(username, email);
        }
      } else {
        profile.email = firebaseUser.email || profile.email;
        profile.userType = firebaseIsPremium ? 'premium' : 'free';
        if (username){
          profile.username = username;
          rememberUsernameEmail(username, profile.email);
        }
        if (!profile.profile){
          profile.profile = {};
        }
    // No extra profile fields to merge
      }
      saveActiveProfile(profile);
      setStatus(statusEl, t('Success! Redirecting…', 'Success! Redirecting…'), false);
      window.location.href = 'dashboard.html';
    } catch(error){
      console.error('Authentication error', error);
      if (isNetworkError(error)){
        const offlineMsg = t(
          'We could not reach Firebase. Check your internet connection, VPN, or ad blocker and try again. If you are blocking Google APIs, allow identitytoolkit.googleapis.com and www.googleapis.com.',
          'We could not reach Firebase. Check your internet connection, VPN, or ad blocker and try again. If you are blocking Google APIs, allow identitytoolkit.googleapis.com and www.googleapis.com.'
        );
        setStatus(statusEl, offlineMsg, true);
      } else {
        const fallbackMsg = t('Authentication failed.', 'Authentication failed.');
        const msg = error && error.message ? `${fallbackMsg} (${error.message})` : fallbackMsg;
        setStatus(statusEl, msg, true);
      }
    } finally {
      setDisabled(inputs, false);
    }
  }

  function initForgotPassword(){
    const btn = document.getElementById('forgotPasswordBtn');
    if (!btn) return;
    btn.addEventListener('click', async ()=>{
      const firebase = window.MSFirebase;
      if (!firebase || !firebase.auth || typeof firebase.sendPasswordResetEmail !== 'function'){
        alert(t('Password reset is temporarily unavailable. Please try again later.', 'Password reset is temporarily unavailable. Please try again later.'));
        return;
      }
      const identifierInput =
        document.getElementById('loginEmail') ||
        document.getElementById('loginUsername');
      const identifier = (identifierInput && identifierInput.value || '').trim();
      if (!identifier){
        alert(t('Enter your email or username first.', 'Enter your email or username first.'));
        return;
      }
      const email = identifier.includes('@') ? identifier : resolveLoginEmail(identifier);
      if (!email){
        alert(t('We could not find that account. Try entering your email address.', 'We could not find that account. Try entering your email address.'));
        return;
      }
      const originalText = btn.textContent;
      btn.disabled = true;
      btn.textContent = t('Sending…', 'Sending…');
      try{
        await firebase.sendPasswordResetEmail(firebase.auth, email);
        alert(t('Password reset email sent! Check your inbox for further instructions.', 'Password reset email sent! Check your inbox for further instructions.'));
      }catch(err){
        const msg = err && err.message ? err.message : 'Unknown error';
        const template = t('Could not send reset email: {message}', 'Could not send reset email: {message}');
        alert(template.replace('{message}', msg));
      }finally{
        btn.disabled = false;
        btn.textContent = originalText;
      }
    });
  }

  initForgotPassword();
})();
