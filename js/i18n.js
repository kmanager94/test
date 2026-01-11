
(function(){
  const root = typeof globalThis !== 'undefined' ? globalThis : window;
  const STORAGE_KEY = 'ms_lang';
  const SUPPORTED = ['en','pt-BR','es'];
  const LABELS = {
    'en': {short: 'EN', full: 'English'},
    'pt-BR': {short: 'PT', full: 'Português (Brasil)'},
    'es': {short: 'ES', full: 'Español'}
  };
  const GEO_CACHE_KEY = 'ms_geo_lang';
  const GEO_CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 7;
  const SPANISH_COUNTRIES = new Set([
    'AR','BO','CL','CO','CR','CU','DO','EC','ES','GQ','GT','HN','MX','NI','PA',
    'PE','PR','PY','SV','UY','VE'
  ]);
  const PORTUGUESE_COUNTRIES = new Set([
    'AO','BR','CV','GW','MO','MZ','PT','ST','TL'
  ]);
  const dictCache = {};
  const langSubscribers = new Set();
  const api = root.MSI18N && typeof root.MSI18N === 'object' ? root.MSI18N : {};
  root.MSI18N = api;
  let selectControl = null;
  let buttonControl = null;
  let currentLang = null;
  let geoLangPromise = null;
  let currentDict = {};
  let applyToken = 0;

  function inferDataPrefix(){
    const explicit = (root.MS && typeof root.MS.dataPathPrefix === 'string')
      ? String(root.MS.dataPathPrefix)
      : '';
    if (explicit) return explicit;
    if (typeof document !== 'undefined'){
      const current = document.currentScript;
      const scripts = current ? [current] : Array.from(document.querySelectorAll('script'));
      const tag = scripts.find(s=>s.src && s.src.includes('i18n.js'));
      const src = (tag && tag.src) || (current && current.src);
      if (src){
        try{
          const url = new URL(src, window.location.href);
          const cleanPath = url.pathname.replace(/[#?].*$/, '');
          const dir = cleanPath.replace(/\/[^/]*$/, '/');
          const trimmed = dir.replace(/\/js\/?$/, '/');
          if (trimmed) return trimmed;
        }catch(err){
          // ignore and fall back
        }
      }
    }
    if (typeof window !== 'undefined' && window.location && window.location.pathname){
      const pageDir = window.location.pathname.replace(/[^/]*$/, '/');
      if (pageDir) return pageDir;
    }
    return './';
  }

  function emitLangEvent(){
    langSubscribers.forEach(function(fn){
      try {
        fn({ lang: currentLang, dict: currentDict });
      } catch(err){
        console.warn('[i18n] subscriber error', err);
      }
    });
    if (typeof document === 'undefined' || typeof document.dispatchEvent !== 'function'){
      return;
    }
    try{
      const detail = { lang: currentLang, dict: currentDict };
      let evt;
      if (typeof CustomEvent === 'function'){
        evt = new CustomEvent('msi18n:change', { detail });
      } else if (document.createEvent){
        evt = document.createEvent('CustomEvent');
        evt.initCustomEvent('msi18n:change', false, false, detail);
      }
      if (evt){
        document.dispatchEvent(evt);
      }
    }catch(err){
      console.warn('[i18n] failed to dispatch change event', err);
    }
  }

  api.getLang = function(){
    return currentLang || detectLang();
  };
  api.translate = function(key, fallback){
    if (!key) return '';
    if (currentDict && Object.prototype.hasOwnProperty.call(currentDict, key)){
      return currentDict[key];
    }
    return fallback !== undefined ? fallback : key;
  };
  api.subscribe = function(handler){
    if (typeof handler !== 'function'){
      return function(){};
    }
    langSubscribers.add(handler);
    if (currentDict && currentLang){
      try{
        handler({ lang: currentLang, dict: currentDict });
      }catch(err){
        console.warn('[i18n] subscriber error at attach', err);
      }
    }
    return function(){
      langSubscribers.delete(handler);
    };
  };

  function normalizeLangChoice(lang){
    if (!lang || typeof lang !== 'string') return null;
    const trimmed = lang.trim();
    if (!trimmed) return null;
    const lower = trimmed.toLowerCase();
    const direct = SUPPORTED.find(function(code){
      return code.toLowerCase() === lower;
    });
    if (direct) return direct;
    if (lower.startsWith('pt')) return 'pt-BR';
    if (lower.startsWith('es')) return 'es';
    if (lower.startsWith('en')) return 'en';
    return null;
  }

  function getLangFromURL(){
    try {
      const url = new URL(window.location.href);
      const q = url.searchParams.get('lang');
      if (q) return q;
      // Also support hash like #lang=pt-BR
      if (url.hash && url.hash.includes('lang=')) {
        const m = url.hash.match(/lang=([A-Za-z-]+)/);
        if (m) return m[1];
      }
    } catch(e){}
    return null;
  }

  function getStoredLang(){
    return normalizeLangChoice(localStorage.getItem(STORAGE_KEY));
  }

  function readGeoLangCache(){
    const raw = localStorage.getItem(GEO_CACHE_KEY);
    if (!raw) return null;
    try{
      const data = JSON.parse(raw);
      if (!data || !data.lang || !data.ts) return null;
      if ((Date.now() - data.ts) > GEO_CACHE_TTL_MS) return null;
      return normalizeLangChoice(data.lang);
    }catch(err){
      return null;
    }
  }

  function writeGeoLangCache(lang, country){
    if (!lang) return;
    try{
      const payload = { lang: lang, country: country || '', ts: Date.now() };
      localStorage.setItem(GEO_CACHE_KEY, JSON.stringify(payload));
    }catch(err){}
  }

  function resolveGeoLangFromCountry(code){
    const country = (code || '').toUpperCase();
    if (!country) return null;
    if (PORTUGUESE_COUNTRIES.has(country)) return 'pt-BR';
    if (SPANISH_COUNTRIES.has(country)) return 'es';
    return 'en';
  }

  function fetchGeoLang(){
    if (geoLangPromise) return geoLangPromise;
    geoLangPromise = fetch('https://ipapi.co/json/')
      .then(function(res){
        if (!res.ok) throw new Error('HTTP '+res.status);
        return res.json();
      })
      .then(function(data){
        const country = data && data.country_code ? String(data.country_code).toUpperCase() : '';
        const lang = resolveGeoLangFromCountry(country);
        if (lang) writeGeoLangCache(lang, country);
        return lang;
      })
      .catch(function(){
        geoLangPromise = null;
        return null;
      });
    return geoLangPromise;
  }

  function detectLang(){
    const forced = getLangFromURL();
    const forcedNormalized = normalizeLangChoice(forced);
    if (forcedNormalized) return forcedNormalized;
    const stored = getStoredLang();
    if (stored) return stored;
    const cachedGeo = readGeoLangCache();
    if (cachedGeo) return cachedGeo;
    // Default from <html lang="...">
    const htmlLang = normalizeLangChoice(document.documentElement.getAttribute('lang'));
    return htmlLang || 'en';
  }

  async function loadDict(lang){
    if (!SUPPORTED.includes(lang)) lang = 'en';
    const base = inferDataPrefix() || './';
    const prefix = base.endsWith('/') ? base : `${base}/`;
    const url = `${prefix}i18n/${lang}.json`;
    try {
      const res = await fetch(url, {cache:'no-store'});
      if (!res.ok) throw new Error('HTTP '+res.status);
      const dict = await res.json();
      return dict;
    } catch(e){
      console.warn('[i18n] Failed to load dict for', lang, e);
      if (lang !== 'en') return loadDict('en');
      return {};
    }
  }

  function loadDictCached(lang){
    if (dictCache[lang]) {
      return Promise.resolve(dictCache[lang]);
    }
    return loadDict(lang).then(function(dict){
      dictCache[lang] = dict;
      return dict;
    });
  }

  function rememberElementKey(el, key){
    if (!el || !key) return null;
    if (el.hasAttribute('data-i18n')) return key;
    const existing = el.getAttribute('data-i18n-key');
    if (existing) return existing;
    el.setAttribute('data-i18n-key', key);
    return key;
  }

  function rememberTextNodeKey(node, key){
    if (!node || !key) return null;
    if (!node.__msi18nKey){
      node.__msi18nKey = key;
    }
    return node.__msi18nKey;
  }

  function rememberAttributeKey(el, attr, value){
    if (!el || !value) return null;
    const dataAttr = `data-i18n-orig-${attr}`;
    const existing = el.getAttribute(dataAttr);
    if (existing) return existing;
    el.setAttribute(dataAttr, value);
    return value;
  }

  function translateAttribute(el, attr, dict){
    if (!el || !el.getAttribute) return;
    const dataAttr = `data-i18n-orig-${attr}`;
    let key = el.getAttribute(dataAttr);
    if (!key){
      const current = el.getAttribute(attr);
      if (!current) return;
      key = rememberAttributeKey(el, attr, current);
    }
    if (!key) return;
    const translated = dict[key];
    if (translated){
      el.setAttribute(attr, translated);
    }
  }

  function translateAttributes(el, dict){
    ['placeholder','title','value','aria-label'].forEach(function(attr){
      translateAttribute(el, attr, dict);
    });
  }

  function replaceText(el, dict){
    if (!el) return;
    translateAttributes(el, dict);
    const simpleElement = el.children.length === 0;
    if (simpleElement){
      const existingAutoKey = el.getAttribute && el.getAttribute('data-i18n-key');
      if (existingAutoKey && dict[existingAutoKey]){
        el.textContent = dict[existingAutoKey];
        return;
      }
      const text = (el.textContent||'').trim();
      if (!text) return;
      const storedKey = rememberElementKey(el, text);
      if (storedKey && dict[storedKey]){
        el.textContent = dict[storedKey];
      }
      return;
    }
    el.childNodes.forEach(function(node){
      if (node.nodeType !== Node.TEXT_NODE) return;
      const raw = (node.textContent||'').trim();
      const key = node.__msi18nKey || raw;
      if (!key) return;
      rememberTextNodeKey(node, key);
      if (dict[key]){
        node.textContent = dict[key];
      }
    });
  }

  function traverseAndReplace(dict){
    // Title tag
    if (document.title && dict[document.title]) {
      document.title = dict[document.title];
    }
    // All elements
    const all = document.querySelectorAll('body, body *');
    all.forEach(function(el){
      // data-i18n explicit key support: if present, use that as lookup key
      const explicitKey = el.getAttribute && el.getAttribute('data-i18n');
      const autoKey = (!explicitKey && el.getAttribute) ? el.getAttribute('data-i18n-key') : null;
      const key = explicitKey || autoKey;
      if (key && dict[key]) {
        // Choose where to apply based on data-i18n-attr
        const targetAttr = el.getAttribute('data-i18n-attr');
        if (targetAttr) {
          el.setAttribute(targetAttr, dict[key]);
        } else {
          // If element has no children or is button/label/a, replace textContent
          if (el.children.length === 0 || /^(A|BUTTON|LABEL|OPTION|H\d|P|SPAN|LI|TH|TD)$/i.test(el.tagName)) {
            el.textContent = dict[key];
          } else {
            // place inside first text node
            let replaced = false;
            el.childNodes.forEach(function(n){
              if (!replaced && n.nodeType === Node.TEXT_NODE){
                n.textContent = dict[key];
                replaced = true;
              }
            });
            if (!replaced) el.appendChild(document.createTextNode(dict[key]));
          }
        }
        return;
      }
      // Otherwise attempt automatic match
      replaceText(el, dict);
    });
  }

  function buildSwitcher(current){
    const wrap = document.createElement('div');
    wrap.id = 'lang-switcher';
    wrap.innerHTML = [
      '<label for="ms-lang-select" class="lang-label">Language</label>',
      '<select id="ms-lang-select" class="lang-select">',
        '<option value="en">English</option>',
        '<option value="pt-BR">Português (Brasil)</option>',
        '<option value="es">Español</option>',
      '</select>'
    ].join('');
    document.body.appendChild(wrap);
    const sel = wrap.querySelector('select');
    sel.value = SUPPORTED.includes(current) ? current : 'en';
    sel.addEventListener('change', function(){
      setLanguage(sel.value);
    });
    return sel;
  }

  function ensureLangButtonLast(nav, btn){
    if (!nav || !btn) return;
    if (btn.parentNode !== nav){
      nav.appendChild(btn);
      return;
    }
    if (nav.lastElementChild !== btn){
      nav.appendChild(btn);
    }
  }

  function buildLangButton(current){
    const nav = document.querySelector('.site-header .nav');
    if (!nav) return null;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'lang-switch-btn';
    btn.className = 'lang-switch-btn';
    const label = LABELS[current] || {short: current.toUpperCase(), full: current};
    btn.textContent = label.short;
    btn.setAttribute('aria-label', 'Switch language (current: '+label.full+')');
    btn.setAttribute('data-tooltip', btn.getAttribute('aria-label'));
    btn.addEventListener('click', function(){
      const active = document.documentElement.getAttribute('lang') || current || 'en';
      const idx = SUPPORTED.indexOf(active);
      const next = SUPPORTED[(idx + 1) % SUPPORTED.length];
      setLanguage(next);
    });
    nav.appendChild(btn);
    ensureLangButtonLast(nav, btn);
    return btn;
  }

  function updateControls(lang){
    if (selectControl && selectControl.value !== lang) {
      selectControl.value = lang;
    }
    if (buttonControl) {
      const label = LABELS[lang] || {short: lang.toUpperCase(), full: lang};
      buttonControl.textContent = label.short;
      buttonControl.setAttribute('aria-label', 'Switch language (current: '+label.full+')');
      buttonControl.setAttribute('data-tooltip', buttonControl.getAttribute('aria-label'));
      ensureLangButtonLast(buttonControl.parentElement, buttonControl);
    }
  }

  function persistLangInURL(lang){
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('lang', lang);
      history.replaceState(null, '', url.toString());
    } catch(e){}
  }

  function setLanguage(requested, options){
    const opts = Object.assign({remember:true, updateURL:true}, options||{});
    let lang = normalizeLangChoice(requested) || 'en';
    if (lang === currentLang && dictCache[lang]) {
      updateControls(lang);
      if (opts.updateURL) persistLangInURL(lang);
      return;
    }
    currentLang = lang;
    if (opts.remember) {
      localStorage.setItem(STORAGE_KEY, lang);
    }
    document.documentElement.setAttribute('lang', lang);
    updateControls(lang);
    if (opts.updateURL) {
      persistLangInURL(lang);
    }
    const token = ++applyToken;
    loadDictCached(lang).then(function(dict){
      if (token !== applyToken) return;
      traverseAndReplace(dict);
      currentDict = dict || {};
      emitLangEvent();
    });
  }

  function shouldApplyGeo(){
    const forcedNormalized = normalizeLangChoice(getLangFromURL());
    if (forcedNormalized) return false;
    const stored = getStoredLang();
    if (stored) return false;
    return true;
  }

  function applyGeoLanguageIfNeeded(){
    if (!shouldApplyGeo()) return;
    const cached = readGeoLangCache();
    if (cached) {
      if (cached !== currentLang) {
        setLanguage(cached, {remember:false, updateURL:false});
      }
      return;
    }
    fetchGeoLang().then(function(lang){
      if (!lang) return;
      if (!shouldApplyGeo()) return;
      setLanguage(lang, {remember:false, updateURL:false});
    });
  }

  document.addEventListener('DOMContentLoaded', function(){
    const lang = detectLang();
    buttonControl = buildLangButton(lang);
    setLanguage(lang, {updateURL:false});
    applyGeoLanguageIfNeeded();
  });
})();
