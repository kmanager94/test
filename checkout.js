;(function (global) {
  if (typeof global === 'undefined') {
    return;
  }

  const publishableKey =
    'pk_live_51SShLK2Y4ErV7bGqohhJXsKfoBlzNq283dq6awwqsOCTI3VtJGTGapF2Z2JSWHUdEhB8fNDnWq805eACJHZW59Mq00prsYwJef';

  const priceByCountry = {
    US: 'price_1ST23F2Y4ErV7bGqF0KMLPHg', // USD
    CA: 'price_1SSteb2Y4ErV7bGqQwMbv0mu', // CAD
    BR: 'price_1ST23W2Y4ErV7bGqbdPj3N89', // BRL
    GB: 'price_1ST2402Y4ErV7bGqvzMhZDhG', // GBP
    FR: 'price_1ST23n2Y4ErV7bGqweZB9tYh',
    PT: 'price_1ST23n2Y4ErV7bGqweZB9tYh',
    ES: 'price_1ST23n2Y4ErV7bGqweZB9tYh',
    IT: 'price_1ST23n2Y4ErV7bGqweZB9tYh',
    DE: 'price_1ST23n2Y4ErV7bGqweZB9tYh',
    NL: 'price_1ST23n2Y4ErV7bGqweZB9tYh',
    BE: 'price_1ST23n2Y4ErV7bGqweZB9tYh',
    AT: 'price_1ST23n2Y4ErV7bGqweZB9tYh',
    FI: 'price_1ST23n2Y4ErV7bGqweZB9tYh',
    IE: 'price_1ST23n2Y4ErV7bGqweZB9tYh',
  };
  const defaultPrice = 'price_1ST23F2Y4ErV7bGqF0KMLPHg';
  const checkoutFunctionPath = '/.netlify/functions/create-checkout-session';
  const checkoutConfig = (global && global.MSPremiumCheckoutConfig) || {};
  const hostedFunctionsOrigin = checkoutConfig.hostedOrigin || 'https://soccerfootballsim.com';

  const state = {
    stripeInstance: null,
    stripePromise: null,
    countryPromise: null,
  };

  function loadStripeLibrary() {
    if (typeof Stripe === 'function') {
      return Promise.resolve();
    }
    if (state.stripePromise) {
      return state.stripePromise.then(() => {});
    }
    state.stripePromise = new Promise((resolve, reject) => {
      if (typeof document === 'undefined') {
        reject(new Error('Stripe.js is only available in the browser.'));
        return;
      }
      const existing = document.querySelector('script[src="https://js.stripe.com/v3/"]');
      if (existing && existing.dataset.loaded === 'true') {
        resolve();
        return;
      }
      const script = existing || document.createElement('script');
      script.src = 'https://js.stripe.com/v3/';
      script.async = true;
      script.dataset.loaded = 'false';
      script.onload = () => {
        script.dataset.loaded = 'true';
        resolve();
      };
      script.onerror = () => reject(new Error('Unable to load Stripe.js.'));
      if (!existing) {
        document.head.appendChild(script);
      }
    });
    return state.stripePromise.then(() => {});
  }

  function ensureStripeInstance() {
    if (state.stripeInstance) {
      return Promise.resolve(state.stripeInstance);
    }
    return loadStripeLibrary().then(() => {
      if (typeof Stripe !== 'function') {
        throw new Error('Stripe.js failed to initialize.');
      }
      state.stripeInstance = Stripe(publishableKey);
      return state.stripeInstance;
    });
  }

  function fetchUserCountry() {
    if (state.countryPromise) {
      return state.countryPromise;
    }
    state.countryPromise = fetch('https://ipapi.co/json/')
      .then((res) => {
        if (!res.ok) {
          throw new Error('Failed to resolve country');
        }
        return res.json();
      })
      .then((data) => data && data.country_code ? data.country_code : 'US')
      .catch(() => 'US');
    return state.countryPromise;
  }

  function resolvePriceId(countryCode) {
    return priceByCountry[countryCode] || defaultPrice;
  }

  function getCurrentMsUser() {
    if (typeof global === 'undefined' || !global.MS) {
      return null;
    }
    if (typeof global.MS.getCurrentUser === 'function') {
      return global.MS.getCurrentUser();
    }
    return null;
  }

  function normalizeUserForCheckout(msUser) {
    if (!msUser || typeof msUser !== 'object') {
      return null;
    }
    const id = msUser.uid || msUser.id || msUser.userId;
    if (!id) {
      return null;
    }
    return {
      id: String(id),
      email: msUser.email || '',
      username: msUser.username || '',
    };
  }

  async function requestSession(priceId, user) {
    const payload = JSON.stringify({ priceId, user });
    const endpoints = getCheckoutFunctionEndpoints();
    let lastError = null;
    for (let i = 0; i < endpoints.length; i += 1) {
      const endpoint = endpoints[i];
      const isLastAttempt = i === endpoints.length - 1;
      const isRelative = isRelativeEndpoint(endpoint);
      let response;
      try {
        response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
        });
      } catch (networkErr) {
        if (!isLastAttempt && isRelative) {
          console.warn('Local checkout endpoint unreachable, retrying hosted fallback');
          lastError = networkErr;
          continue;
        }
        throw networkErr;
      }

      if (!response.ok && !isLastAttempt && isRelative) {
        const statusInfo = `${response.status || 0}${response.statusText ? ` ${response.statusText}` : ''}`.trim();
        console.warn(`Local checkout endpoint error (${statusInfo || 'unknown'}), retrying hosted fallback`);
        lastError = new Error(`Local checkout endpoint error${statusInfo ? ` (${statusInfo})` : ''}`);
        continue;
      }

      const raw = await response.text();
      let data = {};
      if (raw) {
        try {
          data = JSON.parse(raw);
        } catch (parseErr) {
          console.error('Unexpected checkout response:', raw);
          throw new Error('Invalid response from checkout endpoint');
        }
      }

      if (!response.ok) {
        const statusInfo = `${response.status || 0}${response.statusText ? ` ${response.statusText}` : ''}`.trim();
        const fallbackMessage = statusInfo ? `Checkout endpoint error (${statusInfo})` : 'Checkout endpoint error';
        const message = (data && data.error) || fallbackMessage;
        console.error('Checkout session request failed', {
          endpoint,
          status: response.status,
          statusText: response.statusText,
          body: raw,
        });
        throw new Error(message);
      }

      return data;
    }

    throw lastError || new Error('Checkout endpoint unavailable');
  }

  function getCheckoutFunctionEndpoints() {
    const endpoints = [checkoutFunctionPath];
    if (shouldUseHostedFallback()) {
      endpoints.push(`${hostedFunctionsOrigin}${checkoutFunctionPath}`);
    }
    return endpoints;
  }

  function shouldUseHostedFallback() {
    if (!checkoutConfig.enableHostedFallback && checkoutConfig.enableHostedFallback !== undefined) {
      return false;
    }
    if (typeof global === 'undefined' || !global.location) {
      return false;
    }
    const { protocol, hostname } = global.location;
    if (protocol === 'file:') {
      return true;
    }
    return isLocalHostname(hostname);
  }

  function isRelativeEndpoint(endpoint) {
    return typeof endpoint === 'string' && endpoint.charAt(0) === '/';
  }

  function isLocalHostname(hostname) {
    if (!hostname) {
      return false;
    }
    const normalized = hostname.toLowerCase();
    return (
      normalized === 'localhost' ||
      normalized === '0.0.0.0' ||
      normalized === '::1' ||
      normalized === '[::1]' ||
      normalized.endsWith('.local') ||
      normalized.endsWith('.test') ||
      isPrivateIPv4(normalized)
    );
  }

  function isPrivateIPv4(hostname) {
    if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(hostname)) {
      return false;
    }
    const octets = hostname.split('.').map((part) => parseInt(part, 10));
    if (octets.some((part) => Number.isNaN(part) || part < 0 || part > 255)) {
      return false;
    }
    if (octets[0] === 10) {
      return true;
    }
    if (octets[0] === 127) {
      return true;
    }
    if (octets[0] === 192 && octets[1] === 168) {
      return true;
    }
    if (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) {
      return true;
    }
    if (octets[0] === 169 && octets[1] === 254) {
      return true;
    }
    return false;
  }

  function setButtonBusy(element) {
    if (!element || typeof element.disabled === 'undefined') {
      return () => {};
    }
    const original = {
      text: element.textContent,
      html: element.innerHTML,
    };
    element.disabled = true;
    element.classList.add('is-loading');
    element.textContent = 'Redirecting...';
    return () => {
      element.disabled = false;
      element.classList.remove('is-loading');
      if (original.html !== undefined) {
        element.innerHTML = original.html;
      } else {
        element.textContent = original.text;
      }
    };
  }

  async function startCheckout(options = {}) {
    const button =
      options.button && typeof options.button === 'object' ? options.button : null;
    const resetButton = setButtonBusy(button);
    try {
      let msUser = getCurrentMsUser();

      // Try again if user is not yet loaded
      if (!msUser) {
        msUser = JSON.parse(localStorage.getItem("ms_user") || "null");
      }

      if (!msUser || !msUser.uid) {
        alert("Please log in before upgrading to Premium.");
        return;
      }

      const user = {
        id: msUser.uid,
        email: msUser.email,
        username: msUser.username || ""
      };
      const stripe = await ensureStripeInstance();
      const country = options.country || (await fetchUserCountry());
      const priceId = options.priceId || resolvePriceId(country);
      const data = await requestSession(priceId, user);
      if (data.sessionId) {
        const { error } = await stripe.redirectToCheckout({ sessionId: data.sessionId });
        if (error) {
          throw new Error(error.message);
        }
      } else if (data.url) {
        global.location.href = data.url;
      } else {
        throw new Error('Checkout session missing redirect info');
      }
    } finally {
      resetButton();
    }
  }

  function attachUpgradeTriggers() {
    if (typeof document === 'undefined') {
      return;
    }
    const triggers = document.querySelectorAll('[data-upgrade-trigger]:not([data-upgrade-bound])');
    triggers.forEach((trigger) => {
      trigger.dataset.upgradeBound = 'true';
      trigger.addEventListener('click', (event) => {
        event.preventDefault();
        const btn =
          typeof trigger.disabled === 'boolean' || trigger.tagName === 'BUTTON'
            ? trigger
            : null;
        startCheckout({ button: btn }).catch((err) => {
          console.error('Checkout error:', err);
          alert(err && err.message ? err.message : 'Error creating checkout session');
        });
      });
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', attachUpgradeTriggers);
    } else {
      attachUpgradeTriggers();
    }
  }

  global.MSPremiumCheckout = {
    start: startCheckout,
    attachUpgradeTriggers,
    _debug: {
      fetchUserCountry,
      resolvePriceId,
    },
  };
})(typeof window !== 'undefined' ? window : undefined);
