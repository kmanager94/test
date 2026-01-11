// Basic user/session + limits using localStorage (VS Code friendly)
window.MS = window.MS || {};

(function(MS){
  const ACCENT_REGEX = /[\u0300-\u036f]/g;
  const KEY_USER = "ms_user";         // stores {email, userType, ...}
  const KEY_USER_TYPE = "ms_userType"; // 'guest' | 'free' | 'premium'
  const KEY_RECENT_MATCHES = "ms_recent_matches";
  const KEY_PENDING_REMATCH = "ms_pending_rematch";
  const KEY_FAVORITE_TEAMS = "ms_favorite_teams";
  const DATA_PREFIX = typeof MS.dataPathPrefix === 'string'
    ? (MS.dataPathPrefix.endsWith('/') ? MS.dataPathPrefix : `${MS.dataPathPrefix}/`)
    : '';
  const SPECIAL_CHAR_MAP = {
    'æ': 'ae',
    'Æ': 'AE',
    'œ': 'oe',
    'Œ': 'OE',
    'ø': 'o',
    'Ø': 'O',
    'ð': 'd',
    'Ð': 'D',
    'þ': 'th',
    'Þ': 'Th',
    'ł': 'l',
    'Ł': 'L',
    'đ': 'd',
    'Đ': 'D',
    'ß': 'ss'
  };
  function normalizeSpecialChars(value){
    if (!value && value !== 0) return '';
    let str = String(value);
    Object.entries(SPECIAL_CHAR_MAP).forEach(([char, replacement])=>{
      const re = new RegExp(char, 'g');
      str = str.replace(re, replacement);
    });
    return str;
  }
  function inferDataPrefix(){
    if (DATA_PREFIX) return DATA_PREFIX;
    if (typeof document !== 'undefined'){
      const current = document.currentScript;
      const scripts = current ? [current] : Array.from(document.querySelectorAll('script'));
      const tag = scripts.find(s=>s.src && s.src.includes('usertype.js'));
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

  function normalizedPrefix(){
    const raw = inferDataPrefix();
    return raw.endsWith('/') ? raw : `${raw}/`;
  }

  const BASE_DATA_PREFIX = normalizedPrefix();

  function dataPath(path){
    if (!path) return '';
    if (/^https?:\/\//i.test(path) || path.startsWith('/')) return path;
    const clean = path.charAt(0) === '/' ? path.slice(1) : path;
    return BASE_DATA_PREFIX + clean;
  }
  const GENERIC_LOGO_BASE = 'assets/logos/generic';
  const DEFAULT_LOGO = `${GENERIC_LOGO_BASE}/default.svg`;
  const DEFAULT_KIT = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGMAAQAABQABDQottAAAAABJRU5ErkJggg==';
  const GENERIC_PREFIXES = new Set(['fc','sc','ac','afc','cf','cd','sd','nk','fk','ks','kfc','bsc','rc','rsc','as','us','usg','ca','cb','k','kl','deportivo','club','clube','atl','atletico','athletic','sport','sp']);
  const GENERIC_SUFFIXES = new Set(['fc','sc','ac','afc','cf','cd','sd','nk','fk','ks','kfc','bsc','rc','rsc']);
  const LOGO_ALIASES = {
    'junior barranquilla': 'junior-barranquilla',
    'junior fc': 'junior-barranquilla',
    'junior de barranquilla': 'junior-barranquilla',
    'junior': 'junior-barranquilla',
    'athletic bilbao': 'athletic-bilbao',
    'atletico madrid': 'atletico-madrid',
    'atletico de madrid': 'atletico-madrid',
    'club brugge': 'club-brugge',
    'club brugge kv': 'club-brugge',
    'sint truiden': 'st-truidense',
    'sint-truiden': 'st-truidense',
    'sint truidense': 'st-truidense',
    'sint-truidense': 'st-truidense',
    'st truidense': 'st-truidense',
    'st-truidense': 'st-truidense',
    'hamburger sv': 'hsv',
    'hamburg sv': 'hsv',
    'hsv': 'hsv',
    'seattle sounders fc': 'seattle-sounders',
    'seattle sounders': 'seattle-sounders',
    'seattle sounder fc': 'seattle-sounders',
    'atl nacional': 'atl-nacional',
    'atl. nacional': 'atl-nacional',
    'atletico nacional': 'atletico-nacional',
    'vfb stuttgart': 'stuttgart',
    'belgium': 'belgium',
    'cd nacional': 'cd-nacional',
    'tsc backa topola': 'tsc',
    'tsc backa': 'tsc',
    'radnik surdulica': 'radnik',
    'estrela da amadora': 'estrela-amadora',
    'fc lausanne sport': 'lausanne',
    'lausanne sport': 'lausanne',
    'hertha bsc': 'hertha-berlin',
    'nacional': 'nacional-uy',
    'club nacional': 'nacional-uy',
    'nacional de football': 'nacional-uy',
    '1. fc kaiserslautern': 'kaiserslautern',
    'metz': 'fc-metz',
    'atromitos fc': 'atromitos',
    'atromitos athens': 'atromitos',
    'asteras tripolis': 'asteras',
    'lokomotiva zagreb': 'lokomotiva',
    'nk lokomotiva': 'lokomotiva',
    'independiente': 'independiente',
    'ca independiente': 'independiente',
    'independiente avellaneda': 'independiente',
    'wolves': 'wolverhampton',
    'wolverhampton wanderers': 'wolverhampton',
    'argentinos juniors': 'argentinos-jrs',
    'aa argentinos juniors': 'argentinos-jrs',
    'spartak subotica': 'spartak-subotica'
  };
  function slugifyFilename(value){
    if (!value) return '';
    return normalizeSpecialChars(value)
      .normalize('NFD')
      .replace(ACCENT_REGEX, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }
  function nameVariantsForAssets(name){
    const variants = [];
    const normalized = normalizeSpecialChars(String(name || '')).normalize('NFD').replace(ACCENT_REGEX, '').toLowerCase().trim();
    if (!normalized) return variants;
    const tokens = normalized.split(/[^a-z0-9]+/).filter(Boolean);
    if (!tokens.length) return variants;
    const base = tokens.join(' ');
    const first = tokens[0];
    const last = tokens[tokens.length - 1];
    const dropPrefix = tokens.length > 1 && GENERIC_PREFIXES.has(first);
    const dropSuffix = tokens.length > 1 && GENERIC_SUFFIXES.has(last);
    if (dropPrefix) variants.push(tokens.slice(1).join(' '));
    variants.push(base);
    if (dropSuffix) variants.push(tokens.slice(0, -1).join(' '));
    if (dropPrefix && dropSuffix && tokens.length > 2){
      variants.push(tokens.slice(1, -1).join(' '));
    }
    return Array.from(new Set(variants)).filter(Boolean);
  }
  function slugCandidates(name){
    const variants = nameVariantsForAssets(name);
    const ids = [];
    const primary = normalizeTeamKey(name);
    if (primary && LOGO_ALIASES[primary]){
      ids.unshift(LOGO_ALIASES[primary]);
    }
    variants.forEach(v=>{
      const hyphen = slugifyTeamId(v);
      const compact = normalizeTeamId(v);
      if (hyphen) ids.push(hyphen);
      if (compact) ids.push(compact);
    });
    return Array.from(new Set(ids)).filter(Boolean);
  }
  function keyVariants(name){
    const variants = nameVariantsForAssets(name);
    const keys = variants.map(normalizeTeamKey).filter(Boolean);
    const primary = normalizeTeamKey(name);
    if (primary && LOGO_ALIASES[primary]){
      const aliasKey = normalizeTeamKey(LOGO_ALIASES[primary].replace(/-/g, ' '));
      if (aliasKey) keys.unshift(aliasKey);
    }
    return Array.from(new Set(keys)).filter(Boolean);
  }
  function genericLogoPath(name){
    const primary = normalizeTeamKey(name);
    const aliasSlug = primary && LOGO_ALIASES[primary];
    if (aliasSlug){
      return `${GENERIC_LOGO_BASE}/${aliasSlug}.svg`;
    }
    const slugs = slugCandidates(name);
    if (!slugs.length) return DEFAULT_LOGO;
    const prefixPattern = new RegExp(`^(${Array.from(GENERIC_PREFIXES).join('|')})-`);
    const cleanHyphen = slugs.find(s=>s.includes('-') && !prefixPattern.test(s));
    const clean = slugs.find(s=>!prefixPattern.test(s));
    const anyHyphen = slugs.find(s=>s.includes('-'));
    const slug = cleanHyphen || clean || anyHyphen || slugs[0] || '';
    if (!slug) return DEFAULT_LOGO;
    return `${GENERIC_LOGO_BASE}/${slug}.svg`;
  }
  const logoExistenceCache = new Map();
  function normalizeTeamId(name){
    const base = normalizeSpecialChars((name || '')).toString().toLowerCase();
    const ascii = typeof base.normalize === 'function'
      ? base.normalize('NFD').replace(ACCENT_REGEX, '')
      : base;
    return ascii
      .replace(/logo/g, '')
      .replace(/\(.*?\)/g, '')
      .replace(/[^a-z0-9]/g, '')
      .trim();
  }
  function slugifyTeamId(name){
    const base = normalizeSpecialChars((name || '')).toString().toLowerCase();
    const ascii = typeof base.normalize === 'function'
      ? base.normalize('NFD').replace(ACCENT_REGEX, '')
      : base;
    return ascii
      .replace(/logo/g, '')
      .replace(/\(.*?\)/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }
  function imageExists(url){
    if (!url || typeof Image === 'undefined'){
      return Promise.resolve(false);
    }
    if (logoExistenceCache.has(url)){
      return Promise.resolve(logoExistenceCache.get(url));
    }
    return new Promise(resolve=>{
      const img = new Image();
      img.onload = ()=>{
        logoExistenceCache.set(url, true);
        resolve(true);
      };
      img.onerror = ()=>{
        logoExistenceCache.set(url, false);
        resolve(false);
      };
      img.src = url;
    });
  }
  function isGenericLogoSrcCandidate(src){
    if (!src) return true;
    const lower = String(src).toLowerCase();
    const defaultLower = DEFAULT_LOGO ? String(DEFAULT_LOGO).toLowerCase() : '';
    if (defaultLower && lower === defaultLower) return true;
    if (lower === 'default.svg' || lower === 'default.png') return true;
    if (lower.endsWith('/default.svg') || lower.endsWith('/default.png')) return true;
    if (lower.includes('/assets/logos/generic/')) return true;
    if (lower.includes('generic/default')) return true;
    return false;
  }
  async function loadTeamLogo(teamName, imgEl){
    if (!imgEl || !teamName) return null;
    const assets = (MS && typeof MS.getClubAssets === 'function') ? MS.getClubAssets(teamName) : null;
    const assetLogo = assets && assets.logo ? assets.logo : '';
    if (assetLogo && !isGenericLogoSrcCandidate(assetLogo)){
      imgEl.src = assetLogo;
      imgEl.style.display = 'block';
      imgEl.style.visibility = 'visible';
      imgEl.style.opacity = '1';
      return assetLogo;
    }
    const ids = slugCandidates(teamName);
    const candidates = [];
    ids.forEach(id=>{
      candidates.push(
        `/assets/logos/clubs/${id}.png`,
        `assets/logos/clubs/${id}.png`,
        `/assets/logos/clubs/${id}.svg`,
        `assets/logos/clubs/${id}.svg`
      );
    });
    ids.forEach(id=>{
      candidates.push(
        `/assets/logos/generic/${id}.svg`,
        `assets/logos/generic/${id}.svg`,
        `/assets/logos/generic/${id}.png`,
        `assets/logos/generic/${id}.png`
      );
    });
    const genericPath = genericLogoPath(teamName);
    if (genericPath && !candidates.includes(genericPath)){
      candidates.push(genericPath);
    }
    for (const src of candidates){
      if (await imageExists(src)){
        imgEl.src = src;
        imgEl.style.display = 'block';
        imgEl.style.visibility = 'visible';
        imgEl.style.opacity = '1';
        return src;
      }
    }
    imgEl.removeAttribute('src');
    imgEl.style.display = 'none';
    return null;
  }
  function updateQuickLogo(teamName, imgEl){
    return loadTeamLogo(teamName, imgEl);
  }
  const TEAM_ASSET_SOURCES = [
    dataPath('data/team_assets.local.json'),
    dataPath('data/team_assets.json')
  ];
  const NATIONAL_FLAG_CODES = {
    'afghanistan': 'af',
    'albania': 'al',
    'algeria': 'dz',
    'american samoa': 'as',
    'andorra': 'ad',
    'angola': 'ao',
    'anguilla': 'ai',
    'antigua and barbuda': 'ag',
    'argentina': 'ar',
    'armenia': 'am',
    'australia': 'au',
    'austria': 'at',
    'azerbaijan': 'az',
    'bahamas': 'bs',
    'bangladesh': 'bd',
    'barbados': 'bb',
    'belgium': 'be',
    'belize': 'bz',
    'benin': 'bj',
    'bermuda': 'bm',
    'bolivia': 'bo',
    'bosnia and herzegovina': 'ba',
    'botswana': 'bw',
    'brazil': 'br',
    'british virgin islands': 'vg',
    'cambodia': 'kh',
    'cameroon': 'cm',
    'canada': 'ca',
    'cape verde': 'cv',
    'chile': 'cl',
    'china': 'cn',
    'colombia': 'co',
    'cook islands': 'ck',
    'costa rica': 'cr',
    'croatia': 'hr',
    'curacao': 'cw',
    'curaçao': 'cw',
    'cyprus': 'cy',
    'czech republic': 'cz',
    'czechia': 'cz',
    'denmark': 'dk',
    'dominican republic': 'do',
    'dr congo': 'cd',
    'ecuador': 'ec',
    'egypt': 'eg',
    'el salvador': 'sv',
    'england': 'gb-eng',
    'estonia': 'ee',
    'faroe islands': 'fo',
    'fiji': 'fj',
    'finland': 'fi',
    'france': 'fr',
    'germany': 'de',
    'ghana': 'gh',
    'greece': 'gr',
    'grenada': 'gd',
    'guatemala': 'gt',
    'haiti': 'ht',
    'honduras': 'hn',
    'hungary': 'hu',
    'iceland': 'is',
    'india': 'in',
    'indonesia': 'id',
    'iran': 'ir',
    'iraq': 'iq',
    'ireland': 'ie',
    'israel': 'il',
    'italy': 'it',
    'ivory coast': 'ci',
    'cote d ivoire': 'ci',
    'jamaica': 'jm',
    'japan': 'jp',
    'jordan': 'jo',
    'kazakhstan': 'kz',
    'kenya': 'ke',
    'kiribati': 'ki',
    'kosovo': 'xk',
    'kyrgyzstan': 'kg',
    'laos': 'la',
    'latvia': 'lv',
    'lithuania': 'lt',
    'luxembourg': 'lu',
    'malaysia': 'my',
    'mali': 'ml',
    'malta': 'mt',
    'mexico': 'mx',
    'micronesia': 'fm',
    'mongolia': 'mn',
    'morocco': 'ma',
    'mozambique': 'mz',
    'myanmar': 'mm',
    'nauru': 'nr',
    'nepal': 'np',
    'netherlands': 'nl',
    'new caledonia': 'nc',
    'new zealand': 'nz',
    'nicaragua': 'ni',
    'nigeria': 'ng',
    'north macedonia': 'mk',
    'northern ireland': 'gb-nir',
    'norway': 'no',
    'oman': 'om',
    'palau': 'pw',
    'panama': 'pa',
    'papua new guinea': 'pg',
    'paraguay': 'py',
    'peru': 'pe',
    'philippines': 'ph',
    'poland': 'pl',
    'portugal': 'pt',
    'qatar': 'qa',
    'romania': 'ro',
    'russia': 'ru',
    'saint kitts and nevis': 'kn',
    'samoa': 'ws',
    'saudi arabia': 'sa',
    'scotland': 'gb-sct',
    'senegal': 'sn',
    'serbia': 'rs',
    'singapore': 'sg',
    'slovakia': 'sk',
    'slovenia': 'si',
    'solomon islands': 'sb',
    'south africa': 'za',
    'south korea': 'kr',
    'spain': 'es',
    'sri lanka': 'lk',
    'suriname': 'sr',
    'sweden': 'se',
    'switzerland': 'ch',
    'tajikistan': 'tj',
    'thailand': 'th',
    'tonga': 'to',
    'trinidad and tobago': 'tt',
    'tunisia': 'tn',
    'turkey': 'tr',
    'turks and caicos islands': 'tc',
    'tuvalu': 'tv',
    'uae': 'ae',
    'ukraine': 'ua',
    'united arab emirates': 'ae',
    'united states': 'us',
    'usa': 'us',
    'uruguay': 'uy',
    'uzbekistan': 'uz',
    'vanuatu': 'vu',
    'venezuela': 've',
    'vietnam': 'vn',
    'wales': 'gb-wls',
    'zambia': 'zm',
    'zimbabwe': 'zw'
  };
  const COLOR_ASSET_SOURCE = dataPath('match-of-the-day/assets/club_colors.json');
  MS.DEFAULT_LOGO = DEFAULT_LOGO;
  MS.GENERIC_LOGO_BASE = GENERIC_LOGO_BASE;
  MS.genericLogoPath = genericLogoPath;
  MS.updateQuickLogo = updateQuickLogo;
  MS.loadTeamLogo = loadTeamLogo;
  MS.normalizeTeamId = normalizeTeamId;
  MS.imageExists = imageExists;
  MS.DEFAULT_KIT = DEFAULT_KIT;
  MS.flagUrlForTeam = flagUrlForTeam;
  const DEFAULT_SIM_SETTINGS = {
    randomness: 0.35,
    homeAdvantage: 60
  };
  const SIGNUP_REDIRECT = 'auth.html#plans';
  const AUTH_PROMPT = 'Create a free account to unlock cups, leagues, and custom teams. Premium adds unlimited tools, God Mode, kit/logo uploads, and the gold crown badge.';
  const TIER_LIMITS = {
    guest: { cups: 0, leagues: 0 },
    free: { cups: 5, leagues: 5 },
    premium: { cups: Infinity, leagues: Infinity }
  };
  const PLAN_CAPABILITIES = {
    guest: { maxCupTeams: 0, maxLeagueTeams: 0, allowRoundSim: false },
    free: { maxCupTeams: 32, maxLeagueTeams: 20, allowRoundSim: false },
    premium: { maxCupTeams: Infinity, maxLeagueTeams: Infinity, allowRoundSim: true }
  };
  const PREMIUM_BENEFITS_COPY = 'Premium unlocks unlimited cups + leagues, God Mode placements, custom kit/logo uploads, and the exclusive gold crown badge.';
  let checkoutModulePromise = null;
  let pendingAuthRedirect = false;
  function isDataUri(value){
    return typeof value === 'string' && value.trim().startsWith('data:');
  }
  const IDB_DB_NAME = 'MSAppData';
  const IDB_DB_VERSION = 1;
  const IDB_STORE_USER = 'ms_user';
  let idbPromise = null;
  let suppressIndexedDBSave = false;
  let idbUserCache = null;
  let idbUserReady = false;
  let staticAssetMap = {};
  let staticAssetPromise = null;
  const memoryStorage = new Map();

  // Guard storage APIs against quota/availability and provide an in-memory fallback.
  function makeSafeStorage(storage, fallback){
    if (!storage || storage.__msSafePatched) return;
    const setOrig = storage.setItem ? storage.setItem.bind(storage) : ()=>{ throw new Error('setItem missing'); };
    const getOrig = storage.getItem ? storage.getItem.bind(storage) : ()=>null;
    const removeOrig = storage.removeItem ? storage.removeItem.bind(storage) : ()=>{};
    storage.setItem = (key, value)=>{
      try{ setOrig(key, value); return true; }catch(err){}
      if (fallback && typeof fallback.setItemOriginal === 'function'){
        try{ fallback.setItemOriginal(key, value); return true; }catch(_err){}
      }
      memoryStorage.set(key, String(value));
      return false;
    };
    storage.getItem = (key)=>{
      try{
        const v = getOrig(key);
        if (v !== null && v !== undefined) return v;
      }catch(err){}
      if (fallback && typeof fallback.getItemOriginal === 'function'){
        try{
          const v = fallback.getItemOriginal(key);
          if (v !== null && v !== undefined) return v;
        }catch(_err){}
      }
      return memoryStorage.has(key) ? memoryStorage.get(key) : null;
    };
    storage.removeItem = (key)=>{
      try{ removeOrig(key); }catch(err){}
      if (fallback && typeof fallback.removeItemOriginal === 'function'){
        try{ fallback.removeItemOriginal(key); }catch(_err){}
      }
      memoryStorage.delete(key);
    };
    storage.setItemOriginal = setOrig;
    storage.getItemOriginal = getOrig;
    storage.removeItemOriginal = removeOrig;
    storage.__msSafePatched = true;
  }

  // Apply storage guard early (localStorage primary, sessionStorage as fallback).
  (function(){
    try{
      makeSafeStorage(localStorage, null);
    }catch(err){}
    try{
      makeSafeStorage(sessionStorage, {
        setItemOriginal: sessionStorage && sessionStorage.setItem ? sessionStorage.setItem.bind(sessionStorage) : null,
        getItemOriginal: sessionStorage && sessionStorage.getItem ? sessionStorage.getItem.bind(sessionStorage) : null,
        removeItemOriginal: sessionStorage && sessionStorage.removeItem ? sessionStorage.removeItem.bind(sessionStorage) : null
      });
    }catch(err){}
    try{
      if (localStorage && sessionStorage){
        makeSafeStorage(localStorage, {
          setItemOriginal: sessionStorage.setItemOriginal || (sessionStorage.setItem ? sessionStorage.setItem.bind(sessionStorage) : null),
          getItemOriginal: sessionStorage.getItemOriginal || (sessionStorage.getItem ? sessionStorage.getItem.bind(sessionStorage) : null),
          removeItemOriginal: sessionStorage.removeItemOriginal || (sessionStorage.removeItem ? sessionStorage.removeItem.bind(sessionStorage) : null)
        });
      }
    }catch(err){}
  })();

  function nowTs(){ return Date.now(); }
  function days(n){ return n*24*60*60*1000; }
  const WEEK_MS = days(7);

  // Generic season storage (IndexedDB with in-memory fallback) for static leagues.
  //
  // Background:
  // - Legacy builds created *one object store per league* inside the same "MSSeasons" DB
  //   but always opened the DB at version 1. In IndexedDB, object stores can only be
  //   created in an upgrade transaction, so only the first league visited ever got its
  //   store created. All other leagues silently fell back to in-memory storage, which
  //   is lost on navigation → "missing results" when returning to a league.
  //
  // Fix:
  // - Use a single, stable object store in a new DB (version 1) and key by league id.
  // - Transparently read/migrate any legacy data from the old per-league stores.
  function createSeasonStore(opts = {}){
    const primaryDbName = opts.dbName || 'MSSeasonsV2';
    const primaryStoreName = opts.idbCollection || 'seasons';
    const recordKey = opts.idbKey || opts.idbStore || opts.fallbackKey || 'season';
    const fallbackKey = opts.fallbackKey || recordKey;
    const hintKey = opts.hintKey || `${fallbackKey}_hint`;

    // Legacy layout (best-effort migration).
    const legacyDbName = opts.legacyDbName || 'MSSeasons';
    const legacyStoreName = opts.idbStore || null; // old store name == league id
    const legacyRecordKey = 'current';

    let primaryDbPromise = null;
    let scheduled = false;

    function openDb(name, version, onUpgrade){
      return new Promise((resolve, reject)=>{
        const req = typeof version === 'number' ? indexedDB.open(name, version) : indexedDB.open(name);
        req.onupgradeneeded = (e)=>{
          try{ onUpgrade && onUpgrade(e.target.result); }catch(err){}
        };
        req.onsuccess = ()=>resolve(req.result);
        req.onerror = ()=>reject(req.error || new Error('IndexedDB open failed'));
        req.onblocked = ()=>{
          // Another tab may be holding a connection open. We don't want to hang the UI.
          reject(new Error('IndexedDB upgrade blocked'));
        };
      });
    }

    function getPrimaryDb(){
      if (typeof indexedDB === 'undefined'){
        return Promise.reject(new Error('IndexedDB not supported'));
      }
      if (primaryDbPromise) return primaryDbPromise;
      primaryDbPromise = openDb(primaryDbName, 1, (db)=>{
        if (!db.objectStoreNames.contains(primaryStoreName)){
          db.createObjectStore(primaryStoreName);
        }
      });
      return primaryDbPromise;
    }

    function setHint(message){
      if (!hintKey) return;
      if (message === undefined || message === null){
        memoryStorage.delete(hintKey);
        return;
      }
      memoryStorage.set(hintKey, String(message || ''));
    }

    async function save(payload, reason){
      const data = payload || {};
      try{
        const db = await getPrimaryDb();
        await new Promise((resolve, reject)=>{
          const tx = db.transaction(primaryStoreName, 'readwrite');
          tx.oncomplete = ()=>resolve(true);
          tx.onerror = ()=>reject(tx.error || new Error('IDB write failed'));
          tx.objectStore(primaryStoreName).put(data, recordKey);
        });
        setHint(reason ? `Saved (${reason}).` : '');
        return true;
      }catch(err){
        // Last-resort fallback: in-memory for this tab.
        try{ memoryStorage.set(fallbackKey, JSON.stringify(data)); }catch(_err){}
        setHint('Storage unavailable — season data kept in memory for this tab.');
        return false;
      }
    }

    async function load(){
      // 1) Primary store.
      try{
        const db = await getPrimaryDb();
        const data = await new Promise((resolve, reject)=>{
          const tx = db.transaction(primaryStoreName, 'readonly');
          const req = tx.objectStore(primaryStoreName).get(recordKey);
          req.onsuccess = ()=>resolve(req.result || null);
          req.onerror = ()=>reject(req.error || new Error('IDB read failed'));
        });
        if (data) return data;
      }catch(err){}

      // 2) Legacy per-league store migration.
      if (legacyStoreName){
        try{
          const legacyDb = await openDb(legacyDbName);
          if (legacyDb && legacyDb.objectStoreNames && legacyDb.objectStoreNames.contains(legacyStoreName)){
            const legacy = await new Promise((resolve, reject)=>{
              const tx = legacyDb.transaction(legacyStoreName, 'readonly');
              const req = tx.objectStore(legacyStoreName).get(legacyRecordKey);
              req.onsuccess = ()=>resolve(req.result || null);
              req.onerror = ()=>reject(req.error || new Error('Legacy IDB read failed'));
            });
            try{ legacyDb.close(); }catch(_err){}
            if (legacy){
              // Best-effort migrate to primary storage.
              try{ await save(legacy, 'migrated'); }catch(_err){}
              return legacy;
            }
          } else {
            try{ legacyDb && legacyDb.close && legacyDb.close(); }catch(_err){}
          }
        }catch(err){}
      }

      // 3) In-memory fallback (this tab only).
      try{
        const raw = memoryStorage.get(fallbackKey) || null;
        if (raw) return JSON.parse(raw);
      }catch(err){}
      return null;
    }

    function requestSave(payload, reason){
      if (scheduled) return;
      scheduled = true;
      setTimeout(()=>{
        scheduled = false;
        save(payload, reason);
      }, 50);
    }

    return { save, load, requestSave };
  }

  function readStore(storage, key){
    try{
      return storage ? storage.getItem(key) : null;
    }catch(err){
      return null;
    }
  }

  function writeStore(storage, key, value){
    try{
      if (!storage) return false;
      // Patched storages may return boolean (false indicates fallback-to-memory)
      // while native Web Storage returns undefined.
      const result = storage.setItem(key, value);
      return result !== false;
    }catch(err){
      return false;
    }
  }

  function readJson(key){
    if (typeof localStorage === 'undefined') return null;
    try{
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    }catch(err){
      return null;
    }
  }

  function writeJson(key, value){
    if (typeof localStorage === 'undefined') return false;
    try{
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    }catch(err){
      return false;
    }
  }

  function normalizeTeamKeyLocal(name){
    return normalizeTeamKey(name);
  }

  function ensureCheckoutModule(){
    if (globalAvailability()) {
      return Promise.resolve(globalAvailability());
    }
    if (checkoutModulePromise){
      return checkoutModulePromise;
    }
    if (typeof document === 'undefined'){
      checkoutModulePromise = Promise.reject(new Error('Checkout unavailable outside the browser.'));
      return checkoutModulePromise;
    }
    checkoutModulePromise = new Promise((resolve, reject)=>{
      const script = document.createElement('script');
      script.src = 'checkout.js';
      script.async = true;
      script.onload = ()=>{
        const api = globalAvailability();
        if (api){
          resolve(api);
        } else {
          reject(new Error('Checkout module failed to initialize.'));
        }
      };
      script.onerror = ()=>reject(new Error('Unable to load checkout module.'));
      document.head.appendChild(script);
    });
    return checkoutModulePromise;
  }

  function globalAvailability(){
    if (typeof window === 'undefined'){
      return null;
    }
    const api = window.MSPremiumCheckout;
    if (api && typeof api.start === 'function'){
      return api;
    }
    return null;
  }

  function cloneUserSafe(u){
    try{
      return u ? JSON.parse(JSON.stringify(u)) : null;
    }catch(err){
      return u || null;
    }
  }

  function setIdbUserCache(user){
    idbUserCache = cloneUserSafe(user);
    idbUserReady = true;
  }

  function resolveUserType(user){
    const storedType = readStore(localStorage, KEY_USER_TYPE)
      || readStore(sessionStorage, KEY_USER_TYPE)
      || 'guest';
    const type = user && user.userType ? user.userType : storedType;
    return PLAN_CAPABILITIES[type] ? type : 'guest';
  }

  function resolveTierLimits(user){
    const type = resolveUserType(user);
    return TIER_LIMITS[type] || TIER_LIMITS.guest;
  }

  function getPlanCapabilities(user){
    const type = resolveUserType(user);
    return PLAN_CAPABILITIES[type] || PLAN_CAPABILITIES.guest;
  }

  function redirectToSignup(message){
    if (typeof window === 'undefined') return;
    if (pendingAuthRedirect){
      return;
    }
    pendingAuthRedirect = true;
    if (message){
      try{
        alert(message);
      }catch(err){}
    }
    window.location.href = SIGNUP_REDIRECT;
  }

  function getIndexedDB(){
    if (typeof indexedDB === 'undefined'){
      return Promise.reject(new Error('IndexedDB not supported'));
    }
    if (idbPromise){
      return idbPromise;
    }
    idbPromise = new Promise((resolve, reject)=>{
      const request = indexedDB.open(IDB_DB_NAME, IDB_DB_VERSION);
      request.onupgradeneeded = event=>{
        const db = event.target.result;
        if (!db.objectStoreNames.contains(IDB_STORE_USER)){
          db.createObjectStore(IDB_STORE_USER);
        }
      };
      request.onsuccess = ()=>resolve(request.result);
      request.onerror = ()=>reject(request.error || new Error('IndexedDB open failed'));
    });
    return idbPromise;
  }

  function saveUserToIndexedDB(user){
    if (!user || typeof indexedDB === 'undefined') return;
    const payload = cloneUserSafe(user);
    setIdbUserCache(payload);
    getIndexedDB().then(db=>{
      const tx = db.transaction(IDB_STORE_USER, 'readwrite');
      tx.objectStore(IDB_STORE_USER).put(payload, 'current');
    }).catch(err=>{
      console.warn('IndexedDB save failed', err);
    });
  }

  function clearIndexedDBUser(){
    if (typeof indexedDB === 'undefined'){
      return;
    }
    setIdbUserCache(null);
    getIndexedDB().then(db=>{
      const tx = db.transaction(IDB_STORE_USER, 'readwrite');
      tx.objectStore(IDB_STORE_USER).delete('current');
    }).catch(err=>{
      console.warn('IndexedDB clear failed', err);
    });
  }

  function loadUserFromIndexedDB(){
    if (typeof indexedDB === 'undefined'){
      return Promise.resolve(null);
    }
    return getIndexedDB().then(db=>{
      return new Promise((resolve, reject)=>{
        const tx = db.transaction(IDB_STORE_USER, 'readonly');
        const store = tx.objectStore(IDB_STORE_USER);
        const req = store.get('current');
        req.onsuccess = ()=>resolve(req.result || null);
        req.onerror = ()=>reject(req.error || new Error('IndexedDB read failed'));
      });
    }).catch(err=>{
      console.warn('IndexedDB load failed', err);
      return null;
    });
  }

  function getCurrentUser(){
    if (idbUserCache) return idbUserCache;
    const sources = [sessionStorage, localStorage];
    for (let i = 0; i < sources.length; i++){
      const raw = readStore(sources[i], KEY_USER);
      if (raw){
        try{ return JSON.parse(raw); }catch(err){ return null; }
      }
    }
    return null;
  }

  function isQuotaError(err){
    return err && (err.name === 'QuotaExceededError' || err.code === 22 || err.code === 1014);
  }

  function pruneUser(u){
    if (!u) return;
    if (Array.isArray(u.matchHistory) && u.matchHistory.length > 60){
      u.matchHistory = u.matchHistory.slice(-60);
    }
    if (Array.isArray(u.createdCups)){
      u.createdCups.forEach(cup=>{
        if (cup){
          delete cup.groupTables;
        }
      });
    }
  }

  
  // Reduce web-storage pressure by keeping large/derived data in IndexedDB.
  // When local/session storage is constrained, we fall back to storing a compact "snapshot"
  // and rely on IndexedDB as the source of truth.
  function buildUserCacheSnapshot(u){
    if (!u || typeof u !== "object") return u;
    const snap = {
      uid: u.uid,
      email: u.email,
      username: u.username,
      userType: u.userType || "guest",
      __updatedAt: u.__updatedAt || Date.now(),
      __cacheStub: true
    };
    if (u.plan) snap.plan = u.plan;
    if (u.settings) snap.settings = u.settings;

    // Keep lightweight metadata for saved competitions (fixtures/standings stay in IndexedDB profile).
    if (Array.isArray(u.createdLeagues)){
      snap.createdLeagues = u.createdLeagues.map(l=>{
        if (!l || typeof l !== "object") return null;
        return {
          id: l.id,
          name: l.name,
          createdAt: l.createdAt,
          season: l.season,
          matchday: l.matchday,
          numTeams: Array.isArray(l.teams) ? l.teams.length : undefined,
          teams: Array.isArray(l.teams) ? l.teams.map(t=>{
            if (!t) return null;
            if (typeof t === "string") return t;
            return { name: t.name, short: t.short, rating: t.rating, nation: t.nation };
          }).filter(Boolean) : undefined
        };
      }).filter(Boolean);
    }
    if (Array.isArray(u.createdCups)){
      snap.createdCups = u.createdCups.map(c=>{
        if (!c || typeof c !== "object") return null;
        return {
          id: c.id,
          name: c.name,
          createdAt: c.createdAt,
          format: c.format,
          stage: c.stage,
          numTeams: Array.isArray(c.teams) ? c.teams.length : undefined,
          teams: Array.isArray(c.teams) ? c.teams.map(t=>{
            if (!t) return null;
            if (typeof t === "string") return t;
            return { name: t.name, short: t.short, rating: t.rating, nation: t.nation };
          }).filter(Boolean) : undefined
        };
      }).filter(Boolean);
    }

    // Keep a tiny rolling window of recent results for UI; full match history stays in IndexedDB.
    if (Array.isArray(u.matchHistory)){
      snap.matchHistory = u.matchHistory.slice(-10).map(m=>{
        if (!m || typeof m !== "object") return null;
        return {
          id: m.id,
          type: m.type,
          competition: m.competition,
          round: m.round,
          ts: m.ts,
          homeTeam: m.homeTeam,
          awayTeam: m.awayTeam,
          homeScore: m.homeScore,
          awayScore: m.awayScore,
          winner: m.winner
        };
      }).filter(Boolean);
    }

    // Keep custom teams metadata only.
    if (Array.isArray(u.customTeams)){
      snap.customTeams = u.customTeams.map(t=>{
        if (!t || typeof t !== "object") return null;
        return {
          name: t.name,
          short: t.short,
          rating: t.rating,
          nation: t.nation,
          playersCount: Array.isArray(t.players) ? t.players.length : undefined
        };
      }).filter(Boolean);
    }

    return snap;
  }

  function pruneGenericPayloadForCache(p){
    if (!p || typeof p !== "object") return p;
    const out = {};
    const keep = [
      "mode",
      "competitionName",
      "round",
      "homeTeam",
      "awayTeam",
      "homeAdvantage",
      "homeAdvantageLevel",
      "neutralVenue",
      "stage",
      "group",
      "matchday",
      "leagueId",
      "cupId"
    ];
    keep.forEach(k=>{
      if (p[k] !== undefined) out[k] = p[k];
    });
    return out;
  }

  function pruneGenericDetailsForCache(details){
    if (!details || typeof details !== "object") return details;
    const tl = Array.isArray(details.timeline) ? details.timeline : null;
    return tl ? { timeline: tl } : null;
  }

  function compactGenericResultsCache(){
    const key = "MS_GENERIC_RESULTS";
    const maxKeep = 400;

    const compact = (raw)=>{
      let list = [];
      try{
        list = JSON.parse(raw || "[]");
      }catch(_err){
        return null;
      }
      if (!Array.isArray(list)) return null;
      const out = [];
      for (const entry of list){
        if (!entry || typeof entry !== "object") continue;
        const e = Object.assign({}, entry);
        if (e.payload) e.payload = pruneGenericPayloadForCache(e.payload);
        if (e.details) e.details = pruneGenericDetailsForCache(e.details);
        out.push(e);
      }
      return JSON.stringify(out.slice(-maxKeep));
    };

    try{
      const raw = localStorage.getItem(key);
      if (raw){
        const compacted = compact(raw);
        if (compacted != null) localStorage.setItem(key, compacted);
      }
    }catch(_err){}
    try{
      const rawS = sessionStorage.getItem(key);
      if (rawS){
        const compacted = compact(rawS);
        if (compacted != null) sessionStorage.setItem(key, compacted);
      }
    }catch(_err){}
  }

  function cleanupLegacyCaches(){
    // The per-team match cache was a major source of quota failures; it's now deprecated.
    try{ localStorage.removeItem("MS_TEAM_MATCH_CACHE_V1"); }catch(_err){}
    try{ sessionStorage.removeItem("MS_TEAM_MATCH_CACHE_V1"); }catch(_err){}

    // Compact generic results, removing heavy payload fields (lineups/logos) from older versions.
    compactGenericResultsCache();
  }

function persistUser(u){
  if(!u) return false;

  let fullPayload = null;
  try{
    fullPayload = JSON.stringify(u);
  }catch(_err){
    fullPayload = null;
  }

  // Build a compact snapshot we can fall back to if quota is tight.
  let stubPayload = null;
  try{
    stubPayload = JSON.stringify(buildUserCacheSnapshot(u));
  }catch(_err){
    stubPayload = null;
  }

  const writeWithFallback = (store, key, value, fallbackValue)=>{
    // Primary write
    if(value && writeStore(store, key, value)) return true;
    // Fallback write
    if(fallbackValue && writeStore(store, key, fallbackValue)) return true;
    return false;
  };

  const sessionOk =
    writeWithFallback(sessionStorage, KEY_USER, fullPayload, stubPayload) &&
    writeWithFallback(sessionStorage, KEY_USER_TYPE, u.userType, u.userType);

  const localOk =
    writeWithFallback(localStorage, KEY_USER, fullPayload, stubPayload) &&
    writeWithFallback(localStorage, KEY_USER_TYPE, u.userType, u.userType);

  if(!localOk && sessionOk){
    console.warn("Storage quota reached. Full profile stored in IndexedDB; localStorage cache may be incomplete.");
  }

  if(!localOk && !sessionOk){
    console.warn("Storage quota reached. Full profile stored in IndexedDB; web-storage cache may be incomplete.");
  }

  // Web-storage is a cache; IndexedDB is the source of truth. Do not hard-fail the app.
  return true;
}

  // Broadcast a "user updated" signal to the current page (and, best-effort, other tabs).
  //
  // Why this exists:
  // - Many pages render from MS.getCurrentUser() synchronously.
  // - The canonical profile is hydrated asynchronously from IndexedDB.
  // - When localStorage is quota-limited, the web-storage cache may be a compact snapshot.
  //
  // Pages should subscribe to the 'ms:user-updated' event to refresh their UI.
  // We also bump a tiny localStorage key (MS_USER_VERSION) to notify *other tabs* via the
  // browser 'storage' event (best-effort; quota may prevent the write).
  let __msUserUpdateBC = null;
  try{
    if (typeof BroadcastChannel !== 'undefined'){
      __msUserUpdateBC = new BroadcastChannel('MS_USER_UPDATE');
      __msUserUpdateBC.onmessage = ()=>{
        try{ window.dispatchEvent(new Event('ms:user-updated')); }catch(_err){}
      };
    }
  }catch(_err){ __msUserUpdateBC = null; }

  function broadcastUserUpdate(){
    // Same-tab refresh.
    try{
      if (typeof window !== 'undefined'){
        window.dispatchEvent(new Event('ms:user-updated'));
      }
    }catch(_err){}

    // Cross-tab refresh via BroadcastChannel (preferred, does not consume quota).
    try{
      if (__msUserUpdateBC){
        __msUserUpdateBC.postMessage({ ts: Date.now() });
      }
    }catch(_err){}

    // Cross-tab refresh via storage event (best-effort, may fail if quota is full).
    try{ localStorage.setItem('MS_USER_VERSION', String(Date.now())); }catch(_err){}
    try{ sessionStorage.setItem('MS_USER_VERSION', String(Date.now())); }catch(_err){}
  }

function syncFromIndexedDB(record){
    if (!record) return;
    // Capture the pre-hydration snapshot from web-storage (may be a compact cache stub).
    const existing = getCurrentUser();
    const existingStamp = existing && existing.__updatedAt ? existing.__updatedAt : 0;
    const existingWasStub = !!(existing && existing.__cacheStub);

    const incomingStamp = record.__updatedAt ? record.__updatedAt : 0;

    // Hydrate the canonical in-memory profile for this tab.
    setIdbUserCache(record);

    // Refresh the web-storage snapshot (best-effort; may fall back to a compact snapshot on quota pressure).
    suppressIndexedDBSave = true;
    persistUser(record);
    suppressIndexedDBSave = false;

    // Notify pages that rendered from a cache-stub (or an older snapshot) to re-render.
    if (!existing || existingWasStub || incomingStamp > existingStamp){
      broadcastUserUpdate();
    }
  }

  if (typeof window !== 'undefined'){
    window.addEventListener('storage', evt=>{
      if (evt && evt.key === 'MS_USER_VERSION'){
        try{
          window.dispatchEvent(new Event('ms:user-updated'));
        }catch(err){}
      }
    });
  }

  try{ cleanupLegacyCaches(); }catch(_err){}

loadUserFromIndexedDB().then(record=>{
    setIdbUserCache(record);
    // Ensure pages that render immediately (before IndexedDB hydrate completes)
    // can refresh once the user cache is available.
    try{
      if (typeof window !== 'undefined'){
        window.dispatchEvent(new Event('ms:user-updated'));
      }
    }catch(err){}
    syncFromIndexedDB(record);
  }).catch(()=>{ idbUserReady = true; });

  function saveUser(u){
  if(!u) return false;

  pruneUser(u);
  u.__updatedAt = Date.now();

  // In-memory cache for the current tab.
  setIdbUserCache(u);

  // IndexedDB is the primary persistence layer.
  if(!u.__suppressIndexedDBSave){
    saveUserToIndexedDB(u);
  }

  // Best-effort web-storage cache (falls back to a compact snapshot if quota is tight).
  persistUser(u);

  // Notify pages to re-render from the freshest in-memory/IndexedDB state.
  broadcastUserUpdate();

  return true;
}

function setGuest(){
    localStorage.removeItem(KEY_USER);
    localStorage.setItem(KEY_USER_TYPE, "guest");
    sessionStorage.removeItem(KEY_USER);
    sessionStorage.setItem(KEY_USER_TYPE, "guest");
    setIdbUserCache(null);
    clearIndexedDBUser();
  }

  function signOut(){
    localStorage.removeItem(KEY_USER);
    localStorage.setItem(KEY_USER_TYPE, "guest");
    sessionStorage.removeItem(KEY_USER);
    sessionStorage.setItem(KEY_USER_TYPE, "guest");
    setIdbUserCache(null);
    clearIndexedDBUser();
    try{
      const fb = (typeof window !== 'undefined') ? window.MSFirebase : null;
      if (fb && typeof fb.signOut === 'function' && fb.auth){
        fb.signOut(fb.auth).catch(()=>{});
      } else if (fb && fb.auth && typeof fb.auth.signOut === 'function'){
        fb.auth.signOut().catch(()=>{});
      }
    }catch(err){
      console.warn('Firebase sign-out failed', err);
    }
  }

  function isGuest(){
    const t = readStore(localStorage, KEY_USER_TYPE) || readStore(sessionStorage, KEY_USER_TYPE);
    return !t || t === "guest";
  }

  function requireAuth(){
    if (isGuest()){
      redirectToSignup(AUTH_PROMPT);
      return null;
    }
    const u = getCurrentUser();
    if (!u){
      redirectToSignup(AUTH_PROMPT);
      return null;
    }
    return initWeeklyIfNeeded(u);
  }

  function stripAccents(value){
    if (value === null || value === undefined) return '';
    let str = String(value);
    if (typeof str.normalize === 'function'){
      str = str.normalize('NFD').replace(ACCENT_REGEX, '');
    }
    return str;
  }

  function normalizeTeamKey(name){
    if (!name) return '';
    const trimmed = normalizeSpecialChars(String(name).trim());
    const base = typeof trimmed.normalize === 'function'
      ? trimmed.normalize('NFD').replace(ACCENT_REGEX, '')
      : trimmed;
    return base.toLowerCase()
      .replace(/\butd\b/g, 'united')
      .replace(/\bfc\b/g, '')
      .replace(/\bafc\b/g, '')
      .replace(/\bathletic club\b/g, 'athletic bilbao')
      .replace(/\bunion sg\b/g, 'union saint gilloise')
      .replace(/\busg\b/g, 'union saint gilloise')
      .replace(/saint-gilloise/g, 'saint gilloise')
      .replace(/\bst[.\\s-]/g, 'saint ')
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function flagUrlForTeam(name){
    const key = normalizeTeamKey(name);
    if (!key) return '';
    const code = NATIONAL_FLAG_CODES[key];
    if (!code) return '';
    return `https://flagcdn.com/w80/${code.toLowerCase()}.png`;
  }

  function buildFlagAssetMap(){
    const map = {};
    Object.entries(NATIONAL_FLAG_CODES).forEach(([name, code])=>{
      const logo = `https://flagcdn.com/w80/${code.toLowerCase()}.png`;
      keyVariants(name).forEach(key=>{
        if (!key) return;
        map[key] = map[key] || {};
        if (!map[key].logo){
          map[key].logo = logo;
        }
      });
    });
    return map;
  }

  function normalizeAssetOverrides(raw){
    const map = {};
    if (!raw || typeof raw !== 'object') return map;
    Object.entries(raw).forEach(([name, assets])=>{
      if (!assets || typeof assets !== 'object') return;
      if ((name || '').toString().startsWith('__')) return;
      const keys = keyVariants(name);
      if (!keys.length) return;
      const logo = genericLogoPath(name);
      const kit = typeof assets.kit === 'string'
        ? assets.kit.trim()
        : (typeof assets.kitImage === 'string' ? assets.kitImage.trim() : '');
      keys.forEach(key=>{
        if (!key) return;
        map[key] = map[key] || {};
        if (logo) map[key].logo = map[key].logo || logo;
        if (kit && !map[key].kit){
          map[key].kit = kit;
        }
      });
    });
    return map;
  }

  function normalizeColorAssets(raw){
    const map = {};
    if (!raw || typeof raw !== 'object') return map;
    Object.keys(raw).forEach(name=>{
      const keys = keyVariants(name);
      if (!keys.length) return;
      const logo = genericLogoPath(name);
      if (!logo) return;
      keys.forEach(key=>{
        if (!key) return;
        map[key] = map[key] || {};
        if (!map[key].logo){
          map[key].logo = logo;
        }
      });
    });
    return map;
  }

  async function loadColorAssetMap(){
    if (!COLOR_ASSET_SOURCE) return {};
    try{
      const res = await fetch(COLOR_ASSET_SOURCE, { cache: 'no-store' });
      if (!res.ok) return {};
      const data = await res.json();
      return normalizeColorAssets(data);
    }catch(err){
      console.warn('Failed to load color badge assets', err);
      return {};
    }
  }

  const LOCAL_STATIC_ASSETS_KEY = 'ms_static_assets';

  function mergeStaticAssetMap(extra, options){
    const overwrite = options && options.overwrite === true;
    if (!extra || typeof extra !== 'object') return;
    Object.entries(extra).forEach(([key, val])=>{
      if (!val || typeof val !== 'object') return;
      if (!staticAssetMap[key]) staticAssetMap[key] = {};
      if (val.logo && (overwrite || !staticAssetMap[key].logo)){
        staticAssetMap[key].logo = val.logo;
      }
      if (val.kit && (overwrite || !staticAssetMap[key].kit)){
        staticAssetMap[key].kit = val.kit;
      }
    });
  }

  function loadLocalStaticAssets(){
    if (typeof localStorage === 'undefined') return {};
    try{
      const raw = localStorage.getItem(LOCAL_STATIC_ASSETS_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return {};
      return parsed;
    }catch(err){
      return {};
    }
  }

  function persistLocalStaticAssets(map){
    if (typeof localStorage === 'undefined') return;
    try{
      localStorage.setItem(LOCAL_STATIC_ASSETS_KEY, JSON.stringify(map || {}));
    }catch(err){
      // ignore storage failures
    }
  }

  function applyGenericLogoFallback(img){
    if (!img) return;
    img.onerror = ()=>{
      img.onerror = null;
      img.src = DEFAULT_LOGO;
      if (img.classList && typeof img.classList.add === 'function'){
        img.classList.add('is-generic');
      }
    };
  }

  function shouldFallbackToGeneric(img){
    if (!img || !img.src) return false;
    if (img.src.indexOf('/assets/logos/generic/') === -1) return false;
    return !img.src.endsWith('/default.png');
  }

  if (typeof window !== 'undefined'){
    window.addEventListener('error', evt=>{
      const target = evt.target;
      if (target && target.tagName === 'IMG' && shouldFallbackToGeneric(target)){
        target.onerror = null;
        target.src = DEFAULT_LOGO;
        if (target.classList && typeof target.classList.add === 'function'){
          target.classList.add('is-generic');
        }
      }
    }, true);
  }

  function loadStaticAssetMap(){
    if (staticAssetPromise){
      return staticAssetPromise;
    }
    // Seed with local uploads + flag fallbacks immediately so custom logos appear
    // even before async fetches resolve.
    const localStaticAssets = loadLocalStaticAssets();
    const flagAssetMap = buildFlagAssetMap();
    staticAssetMap = {};
    mergeStaticAssetMap(localStaticAssets, { overwrite: true });
    mergeStaticAssetMap(flagAssetMap);
    staticAssetPromise = (async ()=>{
      let map = {};
      for (const src of TEAM_ASSET_SOURCES){
        try{
          const res = await fetch(src, { cache: 'no-store' });
          if (!res.ok){
            if (res.status === 404){
              continue;
            }
            console.warn('Team asset overrides unavailable at', src, res.status);
            continue;
          }
          const data = await res.json();
          const normalized = normalizeAssetOverrides(data);
          if (Object.keys(normalized).length && Object.keys(map).length === 0){
            map = normalized;
          }
        }catch(err){
          console.warn('Failed to load team assets from', src, err);
        }
      }
      staticAssetMap = map || {};
      const latestLocalAssets = loadLocalStaticAssets();
      mergeStaticAssetMap(latestLocalAssets, { overwrite: true });
      mergeStaticAssetMap(flagAssetMap);
      const colorAssetMap = await loadColorAssetMap();
      mergeStaticAssetMap(colorAssetMap);
      return staticAssetMap;
    })();
    staticAssetPromise.catch(()=>{
      staticAssetMap = {};
      const latestLocalAssets = loadLocalStaticAssets();
      mergeStaticAssetMap(latestLocalAssets, { overwrite: true });
      mergeStaticAssetMap(flagAssetMap);
    });
    return staticAssetPromise;
  }

  function getStaticTeamAsset(name){
    if (!name) return null;
    const keys = keyVariants(name);
    for (const key of keys){
      if (staticAssetMap && staticAssetMap[key]){
        return staticAssetMap[key];
      }
    }
    return null;
  }

  function registerTeamAsset(name, assets){
    if (!name || !assets || typeof assets !== 'object') return null;
    const keys = keyVariants(name);
    if (!keys.length) return null;
    let entry = null;
    keys.forEach(key=>{
      const existing = Object.assign({}, staticAssetMap[key] || {});
      if (assets.logo) existing.logo = assets.logo;
      if (assets.kit || assets.kitImage) existing.kit = assets.kit || assets.kitImage;
      staticAssetMap[key] = existing;
      entry = entry || existing;
      const localMap = loadLocalStaticAssets();
      localMap[key] = Object.assign({}, localMap[key] || {}, existing);
      persistLocalStaticAssets(localMap);
      dispatchEvent('ms:club-assets-updated', { teamName: name, key, assets: existing });
    });
    return entry;
  }

  const staticAssetsReady = loadStaticAssetMap();
  MS.applyGenericLogoFallback = applyGenericLogoFallback;

  function applyAssetsToMatch(match, key, assets){
    if (!match || !key) return false;
    let changed = false;
    const applySide = (sideName, logoProp, kitProp)=>{
      if (!sideName) return;
      if (normalizeTeamKey(sideName) !== key) return;
      if (assets.logo && match[logoProp] !== assets.logo){
        match[logoProp] = assets.logo;
        changed = true;
      }
      if (assets.kit && match[kitProp] !== assets.kit){
        match[kitProp] = assets.kit;
        changed = true;
      }
    };
    applySide(match.home, 'homeLogo', 'homeKit');
    applySide(match.origHome, 'homeLogo', 'homeKit');
    applySide(match.away, 'awayLogo', 'awayKit');
    applySide(match.origAway, 'awayLogo', 'awayKit');
    if (Array.isArray(match.legs)){
      match.legs.forEach(leg=>{
        if (!leg) return;
        applySide(leg.home, 'homeLogo', 'homeKit');
        applySide(leg.away, 'awayLogo', 'awayKit');
      });
    }
    return changed;
  }

  function applyAssetsToCompetition(comp, key, assets){
    if (!comp || !key) return false;
    let changed = false;
    (comp.teams || []).forEach(team=>{
      if (!team || normalizeTeamKey(team.name) !== key) return;
      if (assets.logo && team.logo !== assets.logo){
        team.logo = assets.logo;
        changed = true;
      }
      if (assets.kit){
        if (team.kit !== assets.kit){
          team.kit = assets.kit;
          changed = true;
        }
        if (team.kitImage !== assets.kit){
          team.kitImage = assets.kit;
          changed = true;
        }
      }
    });
    if (Array.isArray(comp.fixtures)){
      comp.fixtures.forEach(round=>{
        (round.matches || []).forEach(match=>{
          if (applyAssetsToMatch(match, key, assets)){
            changed = true;
          }
        });
      });
    }
    return changed;
  }

  function stripCompetitionMedia(comp){
    if (!comp) return false;
    let changed = false;
    (comp.teams || []).forEach(team=>{
      if (!team) return;
      if (team.logo && isDataUri(team.logo)){
        delete team.logo;
        changed = true;
      }
      if ((team.kit && isDataUri(team.kit)) || (team.kitImage && isDataUri(team.kitImage))){
        delete team.kit;
        delete team.kitImage;
        changed = true;
      }
    });
    (comp.fixtures || []).forEach(round=>{
      (round.matches || []).forEach(match=>{
        if (!match) return;
        ['homeLogo','awayLogo'].forEach(prop=>{
          if (match[prop] && isDataUri(match[prop])){
            delete match[prop];
            changed = true;
          }
        });
        ['homeKit','awayKit'].forEach(prop=>{
          if (match[prop] && isDataUri(match[prop])){
            delete match[prop];
            changed = true;
          }
        });
        if (Array.isArray(match.legs)){
          match.legs.forEach(leg=>{
            if (!leg) return;
            ['homeLogo','awayLogo'].forEach(prop=>{
              if (leg[prop] && isDataUri(leg[prop])){
                delete leg[prop];
                changed = true;
              }
            });
            ['homeKit','awayKit'].forEach(prop=>{
              if (leg[prop] && isDataUri(leg[prop])){
                delete leg[prop];
                changed = true;
              }
            });
          });
        }
      });
    });
    return changed;
  }

  function syncTeamAssets(u){
    if (!u) return false;
    const assetMap = {};
    Object.entries(u.customLogos || {}).forEach(([teamName, logo])=>{
      if (!logo) return;
      const key = normalizeTeamKey(teamName);
      if (!assetMap[key]) assetMap[key] = {};
      assetMap[key].logo = logo;
    });
    Object.entries(u.customKitImages || {}).forEach(([teamName, kit])=>{
      if (!kit) return;
      const key = normalizeTeamKey(teamName);
      if (!assetMap[key]) assetMap[key] = {};
      assetMap[key].kit = kit;
    });
    Object.entries(staticAssetMap || {}).forEach(([key, assets])=>{
      if (!assetMap[key]) assetMap[key] = {};
      if (assets.logo && !assetMap[key].logo){
        assetMap[key].logo = assets.logo;
      }
      if (assets.kit && !assetMap[key].kit){
        assetMap[key].kit = assets.kit;
      }
    });
    let changed = false;
    Object.entries(assetMap).forEach(([key, assets])=>{
      (u.customTeams || []).forEach(team=>{
        if (!team || normalizeTeamKey(team.name) !== key) return;
        if (assets.logo && team.logo !== assets.logo){
          team.logo = assets.logo;
          changed = true;
        }
        if (assets.kit){
          if (team.kit !== assets.kit){
            team.kit = assets.kit;
            changed = true;
          }
          if (team.kitImage !== assets.kit){
            team.kitImage = assets.kit;
            changed = true;
          }
        }
        if (!assets.logo && team.logo){
          delete team.logo;
        }
        if (!assets.kit && (team.kit || team.kitImage)){
          delete team.kit;
          delete team.kitImage;
        }
      });
      (u.createdCups || []).forEach(cup=>{
        if (applyAssetsToCompetition(cup, key, assets)){
          changed = true;
        }
      });
      (u.createdLeagues || []).forEach(league=>{
        if (applyAssetsToCompetition(league, key, assets)){
          changed = true;
        }
      });
    });
    (u.createdCups || []).forEach(cup=>{
      if (stripCompetitionMedia(cup)){
        changed = true;
      }
    });
    (u.createdLeagues || []).forEach(league=>{
      if (stripCompetitionMedia(league)){
        changed = true;
      }
    });
    return changed;
  }

  staticAssetsReady.then(()=>{
    const current = getCurrentUser();
    if (current && syncTeamAssets(current)){
      saveUser(current);
    }
  }).catch(()=>{});

  function initWeeklyIfNeeded(u){
    // initialize weekly reset values on first use
    if (!u){
      return null;
    }
    let changed = false;
    if (!u.lastReset){
      u.lastReset = nowTs();
      changed = true;
    }
    if (typeof u.cupsUsed === "undefined"){
      u.cupsUsed = 0;
      changed = true;
    }
    if (typeof u.leaguesUsed === "undefined"){
      u.leaguesUsed = 0;
      changed = true;
    }
    const assetsUpdated = syncTeamAssets(u);
    if (assetsUpdated){
      changed = true;
    }
    if (changed){
      saveUser(u);
    }
    return u;
  }

  function getWeeklyUsage(u){
    const current = initWeeklyIfNeeded(u || getCurrentUser());
    const limits = resolveTierLimits(current);
    if (!current){
      return {
        cupsUsed: 0,
        leaguesUsed: 0,
        maxCups: limits.cups,
        maxLeagues: limits.leagues,
        msUntilReset: WEEK_MS
      };
    }
    let elapsed = nowTs() - (current.lastReset || 0);
    if (!Number.isFinite(elapsed) || elapsed < 0){
      elapsed = 0;
    }
    if (elapsed >= WEEK_MS){
      current.cupsUsed = 0;
      current.leaguesUsed = 0;
      current.lastReset = nowTs();
      saveUser(current);
      elapsed = 0;
    }
    const msUntilReset = Math.max(0, WEEK_MS - elapsed);
    return {
      cupsUsed: current.cupsUsed || 0,
      leaguesUsed: current.leaguesUsed || 0,
      maxCups: limits.cups,
      maxLeagues: limits.leagues,
      msUntilReset
    };
  }

  function incrementWeekly(u, kind){
    const current = initWeeklyIfNeeded(u || getCurrentUser());
    if (!current) return null;
    if (kind === "cup") current.cupsUsed = (current.cupsUsed||0) + 1;
    if (kind === "league") current.leaguesUsed = (current.leaguesUsed||0) + 1;
    return current;
  }

  function clampSetting(value, min, max, fallback){
    const num = Number(value);
    if (Number.isFinite(num)){
      return Math.min(max, Math.max(min, num));
    }
    return fallback;
  }

  function getSimSettings(u){
    const user = initWeeklyIfNeeded(u || getCurrentUser()) || {};
    const stored = user.simSettings || {};
    return {
      randomness: clampSetting(stored.randomness ?? DEFAULT_SIM_SETTINGS.randomness, 0.05, 1, DEFAULT_SIM_SETTINGS.randomness),
      homeAdvantage: clampSetting(stored.homeAdvantage ?? DEFAULT_SIM_SETTINGS.homeAdvantage, 0, 160, DEFAULT_SIM_SETTINGS.homeAdvantage)
    };
  }

  function setSimSettings(patch){
    const user = getCurrentUser();
    if (!user){
      alert('Sign in to adjust simulation settings.');
      return getSimSettings();
    }
    const current = getSimSettings(user);
    const next = {
      randomness: clampSetting(patch.randomness ?? current.randomness, 0.05, 1, current.randomness),
      homeAdvantage: clampSetting(patch.homeAdvantage ?? current.homeAdvantage, 0, 160, current.homeAdvantage)
    };
    user.simSettings = next;
    saveUser(user);
    return next;
  }

  function ensureArray(value){
    return Array.isArray(value) ? value : [];
  }

  function hydrateDevUser(targetType){
    let user = getCurrentUser();
    if (!user){
      user = {
        uid: 'dev-local',
        email: 'dev@local.test',
        displayName: 'Dev Tester',
        userType: targetType,
        createdCups: [],
        createdLeagues: [],
        customTeams: [],
        customLogos: {},
        customKitImages: {},
        matchHistory: [],
        simSettings: Object.assign({}, DEFAULT_SIM_SETTINGS),
        lastLogin: nowTs()
      };
    }
    user.userType = targetType;
    user.createdCups = ensureArray(user.createdCups);
    user.createdLeagues = ensureArray(user.createdLeagues);
    user.customTeams = ensureArray(user.customTeams);
    user.matchHistory = ensureArray(user.matchHistory);
    user.customLogos = user.customLogos || {};
    user.customKitImages = user.customKitImages || {};
    if (!Number.isFinite(user.lastReset)){
      user.lastReset = nowTs();
    }
    if (!Number.isFinite(user.cupsUsed)){
      user.cupsUsed = 0;
    }
    if (!Number.isFinite(user.leaguesUsed)){
      user.leaguesUsed = 0;
    }
    return user;
  }

  function startPremiumCheckout(options){
    const fallback = ()=>{
      if (typeof window !== 'undefined'){
        const user = getCurrentUser();
        const type = resolveUserType(user);
        if (type === 'guest'){
          window.location.href = SIGNUP_REDIRECT;
        } else {
          alert('Premium checkout is unavailable right now. Please try again in a moment.');
        }
      }
    };
    return ensureCheckoutModule()
      .then(api=>api.start(options))
      .catch(err=>{
        console.error('Premium checkout failed to start:', err);
        fallback();
      });
  }

  function promptPremiumUpgrade(message){
    const copy = message || PREMIUM_BENEFITS_COPY;
    if (copy){
      try{
        alert(copy);
      }catch(err){}
    }
    return startPremiumCheckout();
  }

  function handleDevNavigation(options){
    if (options && options.redirect){
      if (typeof window !== 'undefined'){
        window.location.href = options.redirect;
      }
      return;
    }
    if (options && options.reload === false){
      return;
    }
    if (typeof window !== 'undefined' && window.location && typeof window.location.reload === 'function'){
      window.location.reload();
    }
  }

  function devActivatePremium(options){
    const user = hydrateDevUser('premium');
    user.devTier = 'premium';
    saveUser(user);
    handleDevNavigation(options);
    return user;
  }

  function devResetTier(options){
    let user = getCurrentUser();
    if (!user){
      setGuest();
      handleDevNavigation(options);
      return null;
    }
    user.userType = 'free';
    if (!Number.isFinite(user.lastReset)){
      user.lastReset = nowTs();
    }
    if (!Number.isFinite(user.cupsUsed)){
      user.cupsUsed = 0;
    }
    if (!Number.isFinite(user.leaguesUsed)){
      user.leaguesUsed = 0;
    }
    saveUser(user);
    handleDevNavigation(options);
    return user;
  }

  function formatScoreText(homeScore, awayScore){
    const home = Number.isFinite(homeScore) ? homeScore : '-';
    const away = Number.isFinite(awayScore) ? awayScore : '-';
    return `${home}-${away}`;
  }

  function clearStorageKey(key){
    if (typeof localStorage === 'undefined') return;
    try{
      localStorage.removeItem(key);
    }catch(err){}
  }

  function dispatchEvent(name, detail){
    if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function'){
      return;
    }
    window.dispatchEvent(new CustomEvent(name, { detail }));
  }

  function getRecentQuickMatches(){
    const stored = readJson(KEY_RECENT_MATCHES);
    if (!Array.isArray(stored)) return [];
    return stored
      .filter(entry => entry && entry.homeTeam && entry.awayTeam)
      .sort((a, b)=>(b.timestamp || 0) - (a.timestamp || 0))
      .slice(0, 50);
  }

  function rememberQuickMatch(match){
    if (!match || !match.homeTeam || !match.awayTeam){
      return;
    }
    const timestamp = Number.isFinite(match.timestamp) ? match.timestamp : Date.now();
    const entry = {
      homeTeam: match.homeTeam,
      awayTeam: match.awayTeam,
      homeScore: Number.isFinite(match.homeScore) ? Number(match.homeScore) : null,
      awayScore: Number.isFinite(match.awayScore) ? Number(match.awayScore) : null,
      scoreText: match.scoreText || formatScoreText(match.homeScore, match.awayScore),
      date: match.date || new Date().toISOString().slice(0,10),
      timestamp
    };
    const existing = readJson(KEY_RECENT_MATCHES);
    const normalized = Array.isArray(existing) ? existing.filter(Boolean) : [];
    const normHome = normalizeTeamKeyLocal(entry.homeTeam);
    const normAway = normalizeTeamKeyLocal(entry.awayTeam);
    const duplicateThreshold = 2000; // ms
    const filtered = normalized.filter(item=>{
      if (!item) return false;
      const sameHome = normalizeTeamKeyLocal(item.homeTeam) === normHome;
      const sameAway = normalizeTeamKeyLocal(item.awayTeam) === normAway;
      const sameScore = (item.scoreText || '') === (entry.scoreText || '');
      const sameDate = (item.date || '') === (entry.date || '');
      const closeInTime = Math.abs((item.timestamp || 0) - entry.timestamp) < duplicateThreshold;
      if (sameHome && sameAway && sameScore && sameDate && closeInTime){
        return false;
      }
      return true;
    });
    filtered.push(entry);
    const trimmed = filtered
      .sort((a,b)=>(a.timestamp || 0) - (b.timestamp || 0))
      .slice(-120);
    writeJson(KEY_RECENT_MATCHES, trimmed);
    dispatchEvent('ms:recent-matches-updated', getRecentQuickMatches());
  }

  function setPendingRematch(match){
    if (!match || !match.homeTeam || !match.awayTeam){
      clearStorageKey(KEY_PENDING_REMATCH);
      return;
    }
    const payload = {
      homeTeam: match.homeTeam,
      awayTeam: match.awayTeam,
      homeFormation: match.homeFormation || '',
      awayFormation: match.awayFormation || '',
      stadium: match.stadium || ''
    };
    writeJson(KEY_PENDING_REMATCH, payload);
  }

  function consumePendingRematch(){
    const data = readJson(KEY_PENDING_REMATCH);
    clearStorageKey(KEY_PENDING_REMATCH);
    if (data && data.homeTeam && data.awayTeam){
      return data;
    }
    return null;
  }

  function getFavoriteClubs(){
    const stored = readJson(KEY_FAVORITE_TEAMS);
    if (!Array.isArray(stored)) return [];
    return stored.filter(name => typeof name === 'string' && name.trim().length).slice(-20);
  }

  function isFavoriteClub(name){
    if (!name) return false;
    const normalized = normalizeTeamKeyLocal(name);
    return getFavoriteClubs().some(entry => normalizeTeamKeyLocal(entry) === normalized);
  }

  function toggleFavoriteClub(name){
    if (!name) return false;
    const normalized = normalizeTeamKeyLocal(name);
    const favorites = getFavoriteClubs();
    const index = favorites.findIndex(entry => normalizeTeamKeyLocal(entry) === normalized);
    let nextList = favorites.slice();
    let result = true;
    if (index >= 0){
      nextList.splice(index, 1);
      result = false;
    } else {
      nextList.push(name);
      if (nextList.length > 20){
        nextList = nextList.slice(-20);
      }
    }
    writeJson(KEY_FAVORITE_TEAMS, nextList);
    dispatchEvent('ms:favorites-updated', nextList);
    return result;
  }

  MS.getCurrentUser = getCurrentUser;
  MS.isUserHydrated = function(){ return idbUserReady; };
  MS.saveUser = saveUser;
  MS.setGuest = setGuest;
  MS.signOut = signOut;
  MS.isGuest = isGuest;
  MS.requireAuth = requireAuth;
  MS.getWeeklyUsage = getWeeklyUsage;
  MS.incrementWeekly = incrementWeekly;
  MS.getSimSettings = getSimSettings;
  MS.setSimSettings = setSimSettings;
  MS.getPlanCapabilities = getPlanCapabilities;
  MS.startPremiumCheckout = startPremiumCheckout;
  MS.promptPremiumUpgrade = promptPremiumUpgrade;
  MS.devActivatePremium = devActivatePremium;
  MS.devResetTier = devResetTier;
  MS.DEFAULT_SIM_SETTINGS = DEFAULT_SIM_SETTINGS;
  MS.normalizeTeamKey = normalizeTeamKey;
  MS.syncTeamAssets = syncTeamAssets;
  MS.getStaticTeamAsset = getStaticTeamAsset;
  MS.registerTeamAsset = registerTeamAsset;
  MS.whenStaticAssetsReady = function(){
    return staticAssetsReady;
  };
  MS.stripAccents = stripAccents;
  MS.getRecentQuickMatches = getRecentQuickMatches;
  MS.rememberQuickMatch = rememberQuickMatch;
  MS.setPendingRematch = setPendingRematch;
  MS.consumePendingRematch = consumePendingRematch;
  MS.getFavoriteClubs = getFavoriteClubs;
  MS.isFavoriteClub = isFavoriteClub;
  MS.toggleFavoriteClub = toggleFavoriteClub;

  // ==============================
  // Club Rosters + Lineups (v1)
  // ==============================

  const KEY_CLUB_ROSTERS_PREFIX = 'MS_CLUB_ROSTERS_V1_';
  const KEY_CLUB_LINEUP_PREFS_PREFIX = 'MS_CLUB_LINEUP_PREFS_V1_';

  const ROSTER_MAX_PLAYERS = 45;
  const ALLOWED_POSITIONS = [
    'GK','RB','LB','CB','RWB','LWB','DM','CM','AM','RM','LM','RW','LW','ST'
  ];
  const POSITION_ALIASES = {
    'goalkeeper': 'GK',
    'keeper': 'GK',
    'gk': 'GK',
    'goalie': 'GK',
    'df': 'CB',
    'def': 'CB',
    'defender': 'CB',
    'center back': 'CB',
    'centre back': 'CB',
    'centre-back': 'CB',
    'center-back': 'CB',
    'cb': 'CB',
    'rcb': 'CB',
    'lcb': 'CB',
    'right back': 'RB',
    'rb': 'RB',
    'left back': 'LB',
    'lb': 'LB',
    'right wing back': 'RWB',
    'right wing-back': 'RWB',
    'rwb': 'RWB',
    'left wing back': 'LWB',
    'left wing-back': 'LWB',
    'lwb': 'LWB',
    'defensive midfielder': 'DM',
    'defensive midfield': 'DM',
    'cdm': 'DM',
    'dm': 'DM',
    'holding midfielder': 'DM',
    'central midfielder': 'CM',
    'central midfield': 'CM',
    'cm': 'CM',
    'mf': 'CM',
    'mid': 'CM',
    'midfielder': 'CM',
    'attacking midfielder': 'AM',
    'attacking midfield': 'AM',
    'cam': 'AM',
    'am': 'AM',
    'right midfielder': 'RM',
    'rm': 'RM',
    'left midfielder': 'LM',
    'lm': 'LM',
    'right wing': 'RW',
    'right winger': 'RW',
    'rw': 'RW',
    'left wing': 'LW',
    'left winger': 'LW',
    'lw': 'LW',
    'striker': 'ST',
    'forward': 'ST',
    'fw': 'ST',
    'fwd': 'ST',
    'attacker': 'ST',
    'centre forward': 'ST',
    'center forward': 'ST',
    'cf': 'ST',
    'st': 'ST'
  };

  function activeUserId(){
    const u = getCurrentUser();
    // Guest data (rosters, lineup prefs) should be stored under a stable key so it
    // remains available across modes even if we create a lightweight local profile
    // after running a match.
    const tier = resolveUserType(u);
    if (tier === 'guest'){
      return 'guest';
    }
    const uid = u && (u.uid || u.id) ? String(u.uid || u.id) : 'guest';
    return uid || 'guest';
  }

  function safeParseJson(raw, fallback){
    if (!raw) return fallback;
    try{
      return JSON.parse(raw);
    }catch(err){
      return fallback;
    }
  }

  function mergeMapsByUpdatedAt(target, source){
    const out = (target && typeof target === 'object') ? Object.assign({}, target) : {};
    if (!source || typeof source !== 'object'){
      return out;
    }
    Object.keys(source).forEach(key=>{
      const incoming = source[key];
      const existing = out[key];
      if (!existing){
        out[key] = incoming;
        return;
      }
      const inTs = Number(incoming && incoming.updatedAt) || 0;
      const exTs = Number(existing && existing.updatedAt) || 0;
      if (inTs > exTs){
        out[key] = incoming;
      }
    });
    return out;
  }

  function migrateScopedStorageKey(oldKey, newKey){
    if (!oldKey || !newKey || oldKey === newKey) return;
    const oldRaw = readStore(localStorage, oldKey) || readStore(sessionStorage, oldKey);
    if (!oldRaw) return;
    const newRaw = readStore(localStorage, newKey) || readStore(sessionStorage, newKey);

    const oldObj = safeParseJson(oldRaw, null);
    const newObj = safeParseJson(newRaw, null);

    // If payloads are non-object (unexpected), fall back to the newest raw.
    let merged = null;
    if (oldObj && typeof oldObj === 'object' && newObj && typeof newObj === 'object'){
      merged = mergeMapsByUpdatedAt(newObj, oldObj);
    } else if (oldObj && typeof oldObj === 'object' && !newObj){
      merged = oldObj;
    } else if (!oldObj && newObj && typeof newObj === 'object'){
      merged = newObj;
    }

    if (merged){
      const serialized = JSON.stringify(merged);
      if (!writeStore(localStorage, newKey, serialized)){
        writeStore(sessionStorage, newKey, serialized);
      }
    } else if (!newRaw){
      // Best-effort raw copy (only if the new key does not already exist).
      if (!writeStore(localStorage, newKey, oldRaw)){
        writeStore(sessionStorage, newKey, oldRaw);
      }
    }

    // Clean up legacy key after migration.
    try{ localStorage.removeItem(oldKey); }catch(err){}
    try{ sessionStorage.removeItem(oldKey); }catch(err){}
  }

  function migrateGuestScopedStorage(){
    if (typeof localStorage === 'undefined') return;
    const u = getCurrentUser();
    if (!u) return;
    const tier = resolveUserType(u);
    if (tier !== 'guest') return;
    const legacyId = u && (u.uid || u.id) ? String(u.uid || u.id) : '';
    if (!legacyId || legacyId === 'guest') return;

    migrateScopedStorageKey(`${KEY_CLUB_ROSTERS_PREFIX}${legacyId}`, `${KEY_CLUB_ROSTERS_PREFIX}guest`);
    migrateScopedStorageKey(`${KEY_CLUB_LINEUP_PREFS_PREFIX}${legacyId}`, `${KEY_CLUB_LINEUP_PREFS_PREFIX}guest`);
  }

  // Run once on load so older guest profiles (ex: uid "quick-local") keep their
  // rosters + lineup prefs after we stabilize guest scoping.
  migrateGuestScopedStorage();

  function rosterStorageKey(){
    return `${KEY_CLUB_ROSTERS_PREFIX}${activeUserId()}`;
  }

  function lineupPrefsStorageKey(){
    return `${KEY_CLUB_LINEUP_PREFS_PREFIX}${activeUserId()}`;
  }

  function normalizeTeamTypeKey(teamType){
    const raw = String(teamType || '').trim();
    if (!raw) return '';
    const compact = raw.toLowerCase().replace(/\s+/g, '');
    if (compact === 'firstteam' || compact === 'first' || compact === 'senior' || compact === 'a') return '';
    if (compact === 'u20' || compact === 'u-20' || compact === 'under20') return 'u20';
    if (compact === 'u17' || compact === 'u-17' || compact === 'under17') return 'u17';
    return compact.replace(/[^a-z0-9]+/g, '');
  }

  function teamTypeSuffix(teamType){
    const key = normalizeTeamTypeKey(teamType);
    return key ? `::${key}` : '';
  }

  function clubKey(name, teamType){
    const base = normalizeTeamKey(name || '');
    if (!base) return '';
    return base + teamTypeSuffix(teamType);
  }

  function normalizePositionCode(raw){
    if (!raw && raw !== 0) return '';
    const source = String(raw).trim();
    if (!source) return '';
    const upper = source.toUpperCase();
    if (ALLOWED_POSITIONS.includes(upper)) return upper;
    const lowered = source.toLowerCase().replace(/\s+/g, ' ').trim();
    if (POSITION_ALIASES[lowered]) return POSITION_ALIASES[lowered];
    // Handle common short variants like 'CDM', 'CAM'
    if (lowered === 'cdm') return 'DM';
    if (lowered === 'cam') return 'AM';
    return '';
  }

  function coerceRating(value, fallback = 70){
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(1, Math.min(99, Math.round(n)));
  }

  function createPlayerId(){
    return `p_${Date.now()}_${Math.floor(Math.random() * 1e9)}`;
  }

  function loadRosterMap(){
    const stored = readJson(rosterStorageKey());
    return stored && typeof stored === 'object' ? stored : {};
  }

  function saveRosterMap(map){
    const ok = writeJson(rosterStorageKey(), map || {});
    if (ok){
      dispatchEvent('ms:club-rosters-updated', map || {});
    }
    return ok;
  }

  function loadLineupPrefsMap(){
    const stored = readJson(lineupPrefsStorageKey());
    return stored && typeof stored === 'object' ? stored : {};
  }

  function saveLineupPrefsMap(map){
    const ok = writeJson(lineupPrefsStorageKey(), map || {});
    if (ok){
      dispatchEvent('ms:club-lineup-prefs-updated', map || {});
    }
    return ok;
  }

  function sanitizePlayer(input){
    const raw = input && typeof input === 'object' ? input : {};
    const id = raw.id ? String(raw.id) : createPlayerId();
    const name = String(raw.name || raw.fullName || '').trim().slice(0, 40);
    const positionsList = normalizeSecondaryPositions(raw.positions);
    const primary = normalizePositionCode(
      raw.primaryPosition || raw.pos || raw.position || (positionsList[0] || '')
    ) || (positionsList[0] || 'CM');
    const secondary = Array.from(new Set([
      ...normalizeSecondaryPositions(raw.secondaryPositions),
      ...positionsList
    ])).filter(p=>p && p !== primary).slice(0, 3);
    const rating = coerceRating(raw.rating, 70);
    const number = raw.number !== undefined && raw.number !== null && String(raw.number).trim() !== ''
      ? Math.max(1, Math.min(99, parseInt(raw.number, 10) || 0))
      : null;

    const parsedAge = raw.age !== undefined && raw.age !== null && String(raw.age).trim() !== ''
      ? parseInt(raw.age, 10)
      : null;
    const age = Number.isFinite(parsedAge)
      ? Math.max(14, Math.min(45, parsedAge))
      : 24;

    const nationality = String(raw.nationality || raw.nation || raw.country || '').trim().slice(0, 40);

    const footRaw = String(raw.foot || raw.preferredFoot || raw.footedness || '').trim().toUpperCase();
    const foot = footRaw === 'L' || footRaw === 'R' || footRaw === 'B'
      ? footRaw
      : footRaw === 'LEFT' ? 'L'
      : footRaw === 'RIGHT' ? 'R'
      : footRaw === 'BOTH' ? 'B'
      : 'R';

    const fitnessRaw = raw.fitness !== undefined && raw.fitness !== null && String(raw.fitness).trim() !== ''
      ? Number(raw.fitness)
      : 100;
    const fitness = Number.isFinite(fitnessRaw)
      ? Math.max(0, Math.min(100, fitnessRaw))
      : 100;

    const attrSource = raw.attributes && typeof raw.attributes === 'object' ? raw.attributes : raw;
    const clamp20 = (v)=>{
      const num = Number(v);
      if (!Number.isFinite(num)) return null;
      return Math.max(1, Math.min(20, Math.round(num)));
    };
    const technical = clamp20(attrSource.technical);
    const mental = clamp20(attrSource.mental);
    const physical = clamp20(attrSource.physical);

    const rolesRaw = Array.isArray(raw.roles)
      ? raw.roles
      : (typeof raw.roles === 'string'
        ? raw.roles.split(',')
        : (typeof raw.preferredRoles === 'string' ? raw.preferredRoles.split(',') : []));
    const roles = rolesRaw
      .map(r=>String(r || '').trim())
      .filter(Boolean)
      .slice(0, 8);

    const bio = String(raw.bio || raw.description || raw.notes || '').trim().slice(0, 240);

    const injuryLabel = typeof raw.injuryStatus === 'string'
      ? raw.injuryStatus
      : (typeof raw.injury === 'string' ? raw.injury : '');
    const injuryStatus = String(injuryLabel || '').trim().slice(0, 60);
    const injured = Boolean(raw.injured || raw.isInjured || injuryStatus);

    return {
      id,
      name: name || `Player ${id.slice(-4)}`,
      primaryPosition: primary || 'CM',
      secondaryPositions: secondary,
      rating,
      number,
      age,
      nationality,
      foot,
      fitness,
      attributes: {
        technical: technical || 10,
        mental: mental || 10,
        physical: physical || 10
      },
      roles,
      bio,
      injured,
      injuryStatus: injuryStatus || '',
      updatedAt: Date.now()
    };
  }

  function getClubRoster(teamName, teamType){
    const key = clubKey(teamName, teamType);
    if (!key) return [];
    const map = loadRosterMap();
    const entry = map[key];
    const roster = entry && Array.isArray(entry.roster) ? entry.roster : (Array.isArray(entry) ? entry : []);
    return roster.filter(Boolean).map(sanitizePlayer);
  }

  function saveClubRoster(teamName, roster, teamType){
    const key = clubKey(teamName, teamType);
    if (!key) return false;
    const map = loadRosterMap();
    const list = (Array.isArray(roster) ? roster : [])
      .filter(Boolean)
      .slice(0, ROSTER_MAX_PLAYERS)
      .map(sanitizePlayer);
    map[key] = {
      clubName: teamName,
      updatedAt: Date.now(),
      roster: list
    };
    return saveRosterMap(map);
  }

  function upsertClubPlayer(teamName, player, teamType){
    const existing = getClubRoster(teamName, teamType);
    const nextPlayer = sanitizePlayer(player);
    const idx = existing.findIndex(p=>p && p.id === nextPlayer.id);
    const next = existing.slice();
    if (idx >= 0){
      next[idx] = Object.assign({}, existing[idx], nextPlayer, { updatedAt: Date.now() });
    } else {
      next.push(nextPlayer);
    }
    // Sort by position then rating desc then name
    next.sort((a,b)=>{
      const pa = String(a.primaryPosition || '');
      const pb = String(b.primaryPosition || '');
      if (pa !== pb) return pa.localeCompare(pb);
      const ra = Number(a.rating || 0);
      const rb = Number(b.rating || 0);
      if (ra !== rb) return rb - ra;
      return String(a.name || '').localeCompare(String(b.name || ''));
    });
    saveClubRoster(teamName, next, teamType);
    dispatchEvent('ms:club-roster-updated', { teamName, teamType: teamType || 'First Team', roster: next });
    return next;
  }

  function deleteClubPlayer(teamName, playerId, teamType){
    if (!playerId) return getClubRoster(teamName, teamType);
    const existing = getClubRoster(teamName, teamType);
    const next = existing.filter(p=>p && p.id !== playerId);
    saveClubRoster(teamName, next, teamType);
    dispatchEvent('ms:club-roster-updated', { teamName, teamType: teamType || 'First Team', roster: next });
    return next;
  }

  function clearClubRoster(teamName, teamType){
    return saveClubRoster(teamName, [], teamType);
  }

  function normalizeSecondaryPositions(value){
    if (!value && value !== 0) return [];
    if (Array.isArray(value)) return value.map(normalizePositionCode).filter(Boolean);
    const parts = String(value).split(/[,\s/]+/).map(normalizePositionCode).filter(Boolean);
    return parts;
  }

  function canPlayerPlayPosition(player, positionCode){
    const pos = normalizePositionCode(positionCode);
    if (!player || !pos) return false;
    const primary = normalizePositionCode(player.primaryPosition || player.pos || '');
    if (primary && primary === pos) return true;
    const secondary = normalizeSecondaryPositions(player.secondaryPositions);
    return secondary.includes(pos);
  }

  function parseFormationDigits(formationName){
    const raw = String(formationName || '').trim();
    if (!raw || raw.toLowerCase() === 'default'){
      return [4,3,3];
    }

    // Support compact formation codes (e.g. "442", "4231", "3142")
    // and variants such as "442_diamond" or "433_dm".
    // We intentionally only accept 3-5 digits to avoid accidentally
    // interpreting unrelated numeric strings.
    const compact = raw.replace(/[^0-9]/g, '');
    if (compact.length >= 3 && compact.length <= 5){
      return compact.split('').map(n=>parseInt(n, 10));
    }
    const match5 = raw.match(/(\d)\s*-\s*(\d)\s*-\s*(\d)\s*-\s*(\d)\s*-\s*(\d)/);
    if (match5){
      return match5.slice(1,6).map(n=>parseInt(n,10));
    }
    const match4 = raw.match(/(\d)\s*-\s*(\d)\s*-\s*(\d)\s*-\s*(\d)/);
    if (match4){
      return match4.slice(1,5).map(n=>parseInt(n,10));
    }
    const match3 = raw.match(/(\d)\s*-\s*(\d)\s*-\s*(\d)/);
    if (match3){
      return match3.slice(1,4).map(n=>parseInt(n,10));
    }
    return [4,3,3];
  }

  function buildPositionsForDefense(count){
    if (count === 5) return ['LWB','CB','CB','CB','RWB'];
    if (count === 4) return ['LB','CB','CB','RB'];
    if (count === 3) return ['CB','CB','CB'];
    if (count === 2) return ['CB','CB'];
    // fallback: pad with CBs
    return Array.from({ length: Math.max(2, count) }, (_, idx)=> (idx === 0 ? 'LB' : idx === count - 1 ? 'RB' : 'CB'));
  }

  function buildPositionsForAttack(count){
    if (count <= 1) return ['ST'];
    if (count === 2) return ['ST','ST'];
    if (count === 3) return ['LW','ST','RW'];
    if (count === 4) return ['LW','ST','ST','RW'];
    if (count === 5) return ['LW','ST','ST','ST','RW'];
    const list = ['LW'];
    for (let i = 0; i < count - 2; i++) list.push('ST');
    list.push('RW');
    return list;
  }

  function buildPositionsForMidLine(count, idx, digits, formationName){
    const isFirstMid = idx === 1;
    const isLastMid = idx === digits.length - 2;
    const attackCount = digits[digits.length - 1];
    const isNarrow = typeof formationName === 'string' && formationName.toLowerCase().includes('narrow');
    const is4321 = typeof formationName === 'string' && formationName.toLowerCase().startsWith('4-3-2-1');
    const is3421 = typeof formationName === 'string' && formationName.toLowerCase().startsWith('3-4-2-1');
    // Special case: 3-5-2 and variants
    if (count === 5 && digits[0] === 3 && digits.length === 3){
      return ['LWB','CM','CM','CM','RWB'];
    }
    if (count === 1){
      if (isFirstMid) return ['DM'];
      if (isLastMid && attackCount <= 2) return ['AM'];
      return ['CM'];
    }
    if (count === 2){
      if (isFirstMid) return ['DM','DM'];
      // 4-3-2-1 and 3-4-2-1 top two mids act as AMs
      if ((is4321 || is3421) && isLastMid) return ['AM','AM'];
      return ['CM','CM'];
    }
    if (count === 3){
      // Common 4-2-3-1 style
      if (isLastMid && attackCount === 1){
        if (isNarrow){
          // Narrow 4-2-3-1 uses central AMs rather than wingers
          return ['AM','AM','AM'];
        }
        return ['LW','AM','RW'];
      }
      // Holding 4-3-3 variants sometimes treated as DM+CM+CM
      if (isFirstMid && digits.length === 3 && digits[0] === 4 && attackCount === 3 && String(digits.join('-')).includes('4-3-3')){
        return ['CM','CM','CM'];
      }
      return ['CM','CM','CM'];
    }
    if (count === 4){
      return ['LM','CM','CM','RM'];
    }
    if (count === 5){
      return ['LM','CM','CM','CM','RM'];
    }
    if (count >= 6){
      const list = [];
      list.push('LM');
      for (let i = 0; i < count - 2; i++) list.push('CM');
      list.push('RM');
      return list;
    }
    return Array.from({ length: count }, ()=> 'CM');
  }

  function formationSlots(formationName){
    const digits = parseFormationDigits(formationName);
    const positions = ['GK'];
    const defense = buildPositionsForDefense(digits[0] || 4);
    positions.push(...defense);
    for (let i = 1; i < digits.length - 1; i++){
      positions.push(...buildPositionsForMidLine(digits[i] || 0, i, digits, formationName));
    }
    const attack = buildPositionsForAttack(digits[digits.length - 1] || 3);
    positions.push(...attack);
    // Ensure exactly 11
    const trimmed = positions.slice(0, 11);
    while (trimmed.length < 11) trimmed.push('CM');
    const counts = {};
    return trimmed.map(pos=>{
      const code = normalizePositionCode(pos) || 'CM';
      counts[code] = (counts[code] || 0) + 1;
      const slotKey = counts[code] === 1 && ['GK','RB','LB','RWB','LWB'].includes(code)
        ? code
        : `${code}${counts[code]}`;
      return {
        slotKey,
        position: code,
        label: code
      };
    });
  }

  function getClubLineupPrefs(teamName, teamType){
    const key = clubKey(teamName, teamType);
    if (!key) return null;
    const map = loadLineupPrefsMap();
    const entry = map[key];
    return entry && typeof entry === 'object' ? entry : null;
  }

  function saveClubLineupPrefs(teamName, formationName, slots, teamType){
    const key = clubKey(teamName, teamType);
    if (!key) return false;
    const map = loadLineupPrefsMap();
    const existing = map[key] && typeof map[key] === 'object' ? map[key] : {};
    map[key] = Object.assign({}, existing, {
      clubName: teamName,
      formation: formationName || existing.formation || 'Default',
      slots: slots && typeof slots === 'object' ? slots : (existing.slots || {}),
      updatedAt: Date.now()
    });
    return saveLineupPrefsMap(map);
  }

  function listClubSavedLineups(teamName, teamType){
    const prefs = getClubLineupPrefs(teamName, teamType);
    if (!prefs || typeof prefs !== 'object') return [];
    const list = Array.isArray(prefs.savedLineups) ? prefs.savedLineups : [];
    return list.filter(Boolean);
  }

  function saveNamedClubLineup(teamName, teamType, name, formationName, slots, benchIds){
    const key = clubKey(teamName, teamType);
    if (!key) return false;
    const map = loadLineupPrefsMap();
    const existing = map[key] && typeof map[key] === 'object' ? map[key] : {};
    const safeName = String(name || 'Lineup').trim().slice(0, 30) || 'Lineup';
    const record = {
      id: `lu_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: safeName,
      formation: formationName || existing.formation || 'Default',
      slots: slots && typeof slots === 'object' ? slots : {},
      benchIds: Array.isArray(benchIds) ? benchIds.slice(0, 30) : null,
      savedAt: Date.now()
    };
    const saved = Array.isArray(existing.savedLineups) ? existing.savedLineups.slice() : [];
    saved.push(record);
    // keep last 20
    const trimmed = saved.filter(Boolean).slice(-20);
    map[key] = Object.assign({}, existing, { savedLineups: trimmed });
    return saveLineupPrefsMap(map);
  }

  function deleteNamedClubLineup(teamName, teamType, lineupId){
    const key = clubKey(teamName, teamType);
    if (!key) return false;
    const map = loadLineupPrefsMap();
    const existing = map[key] && typeof map[key] === 'object' ? map[key] : null;
    if (!existing || !Array.isArray(existing.savedLineups)) return false;
    existing.savedLineups = existing.savedLineups.filter(l=>l && l.id !== lineupId);
    map[key] = existing;
    return saveLineupPrefsMap(map);
  }


  function buildPlaceholderRoster(teamName, formationName, teamType){
    const slots = formationSlots(formationName);
    return slots.map((slot, idx)=>{
      const number = idx + 1;
      const suffix = slot.position;
      return sanitizePlayer({
        id: `ph_${clubKey(teamName, teamType) || 'club'}_${slot.slotKey}`,
        name: `${suffix} ${number}`,
        primaryPosition: slot.position,
        rating: 70,
        number
      });
    });
  }

  function fillLineupFromRoster(teamName, formationName, requestedSlots, teamType){
    const slots = formationSlots(formationName);
    const roster = getClubRoster(teamName, teamType);
    const effectiveRoster = roster.length ? roster : buildPlaceholderRoster(teamName, formationName, teamType);
    const rosterById = new Map(effectiveRoster.map(p=>[p.id, p]));

    const used = new Set();
    const assignments = {};

    // 1) Apply requested slots first (from UI / payload)
    if (requestedSlots && typeof requestedSlots === 'object'){
      slots.forEach(slot=>{
        const pid = requestedSlots[slot.slotKey];
        if (!pid || used.has(pid)) return;
        const p = rosterById.get(pid);
        if (!p) return;
        assignments[slot.slotKey] = pid;
        used.add(pid);
      });
    }

    // 2) Apply saved prefs next (if still empty)
    const prefs = getClubLineupPrefs(teamName, teamType);
    if (prefs && prefs.slots && typeof prefs.slots === 'object'){
      slots.forEach(slot=>{
        if (assignments[slot.slotKey]) return;
        const pid = prefs.slots[slot.slotKey];
        if (!pid || used.has(pid)) return;
        const p = rosterById.get(pid);
        if (!p) return;
        assignments[slot.slotKey] = pid;
        used.add(pid);
      });
    }

    // 3) Auto-fill remaining slots by best fit
    const remainingPlayers = effectiveRoster.slice();
    slots.forEach(slot=>{
      if (assignments[slot.slotKey]) return;
      const candidates = remainingPlayers.filter(p=>p && !used.has(p.id));
      // 1) Primary position match
      let pool = candidates.filter(p=>normalizePositionCode(p.primaryPosition || '') === slot.position);
      // 2) Secondary match
      if (!pool.length){
        pool = candidates.filter(p=>canPlayerPlayPosition(p, slot.position));
      }
      // 3) Fallback: any remaining
      if (!pool.length){
        pool = candidates.slice();
      }
      if (!pool.length) return;
      pool.sort((a,b)=>{
        const ra = Number(a.rating || 0);
        const rb = Number(b.rating || 0);
        if (rb !== ra) return rb - ra;
        // deterministic tiebreak by name/id
        return String(a.name||'').localeCompare(String(b.name||'')) || String(a.id||'').localeCompare(String(b.id||''));
      });
      const pick = pool[0];
      assignments[slot.slotKey] = pick.id;
      used.add(pick.id);
    });

    // 4) Ensure every slot has a player (fallback placeholders)
    slots.forEach((slot, idx)=>{
      if (assignments[slot.slotKey]) return;
      const placeholder = sanitizePlayer({
        id: `temp_${clubKey(teamName, teamType) || 'club'}_${slot.slotKey}`,
        name: `Player ${idx + 1}`,
        primaryPosition: slot.position,
        rating: 65,
        number: idx + 1
      });
      rosterById.set(placeholder.id, placeholder);
      assignments[slot.slotKey] = placeholder.id;
    });

    const xi = slots.map(slot=>{
      const pid = assignments[slot.slotKey];
      const player = rosterById.get(pid);
      return {
        slotKey: slot.slotKey,
        position: slot.position,
        player: player ? Object.assign({}, player) : sanitizePlayer({ id: pid, name: pid, primaryPosition: slot.position })
      };
    });
    const players = xi.map(item=>item.player);

    // Bench = everyone not used in the XI.
    // We keep it simple: roster order (or rating sort) can be handled in UI.
    const usedIds = new Set(Object.values(assignments || {}).filter(Boolean));
    const bench = (effectiveRoster || [])
      .filter(p=>p && !usedIds.has(p.id))
      .map(p=>Object.assign({}, p));

    // Default sort: highest rating first (stable-ish for users).
    bench.sort((a, b)=>Number(b.rating || 0) - Number(a.rating || 0));

    const benchIds = bench.map(p=>p.id);
    return {
      teamName,
      formation: formationName || 'Default',
      slots: assignments,
      xi,
      players,
      bench,
      benchIds,
      generatedAt: Date.now()
    };
  }

  function ensureLineupsForPayload(payload){
    if (!payload || typeof payload !== 'object') return payload;
    try{
      // Prefer canonical keys (assetName / explicit roster name) when present.
      const homeTeam = payload.homeRosterName || payload.homeAssetName || payload.homeTeamName || payload.homeTeam || payload.team1 || payload.home || '';
      const awayTeam = payload.awayRosterName || payload.awayAssetName || payload.awayTeamName || payload.awayTeam || payload.team2 || payload.away || '';
      const homeFormation = payload.homeFormation || payload.formation1 || 'Default';
      const awayFormation = payload.awayFormation || payload.formation2 || 'Default';

      const lineupLooksComplete = (lineup)=>{
        if (!lineup || typeof lineup !== 'object') return false;
        if (!Array.isArray(lineup.xi) || lineup.xi.length < 11) return false;
        return lineup.xi.every(x=>x && x.player && x.player.name);
      };

      // Only build / overwrite a side if its lineup snapshot isn't already complete.
      if (!lineupLooksComplete(payload.homeLineup)){
        const homeRequested = payload.homeLineup && payload.homeLineup.slots
          ? payload.homeLineup.slots
          : (payload.homeLineupSlots || null);
        payload.homeLineup = fillLineupFromRoster(homeTeam, homeFormation, homeRequested);
      } else {
        payload.homeLineup.teamName = payload.homeLineup.teamName || homeTeam;
        payload.homeLineup.formation = payload.homeLineup.formation || homeFormation;
      }

      if (!lineupLooksComplete(payload.awayLineup)){
        const awayRequested = payload.awayLineup && payload.awayLineup.slots
          ? payload.awayLineup.slots
          : (payload.awayLineupSlots || null);
        payload.awayLineup = fillLineupFromRoster(awayTeam, awayFormation, awayRequested);
      } else {
        payload.awayLineup.teamName = payload.awayLineup.teamName || awayTeam;
        payload.awayLineup.formation = payload.awayLineup.formation || awayFormation;
      }
    }catch(err){
      console.warn('ensureLineupsForPayload failed', err);
    }
    return payload;
  }

  function generateDefaultRoster(teamName, teamType){
    // Generates a 23-player template roster (generic names).
    const slots = formationSlots('4-3-3');
    const base = [];
    // Starter XI template
    slots.forEach((slot, idx)=>{
      base.push(sanitizePlayer({
        name: `${slot.position} ${idx + 1}`,
        primaryPosition: slot.position,
        rating: 70,
        number: idx + 1
      }));
    });
    // Bench template
    const benchPositions = ['GK','CB','CB','RB','LB','DM','CM','AM','RW','LW','ST','ST'];
    benchPositions.forEach((pos, idx)=>{
      base.push(sanitizePlayer({
        name: `${pos} ${idx + 12}`,
        primaryPosition: pos,
        rating: 68,
        number: idx + 12
      }));
    });
    saveClubRoster(teamName, base, teamType);
    return base;
  }

  MS.normalizePositionCode = normalizePositionCode;
  MS.getAllowedPositions = ()=>ALLOWED_POSITIONS.slice();
  MS.getClubRoster = getClubRoster;
  MS.saveClubRoster = saveClubRoster;
  MS.upsertClubPlayer = upsertClubPlayer;
  MS.deleteClubPlayer = deleteClubPlayer;
  MS.clearClubRoster = clearClubRoster;
  MS.canPlayerPlayPosition = canPlayerPlayPosition;
  MS.getFormationSlots = formationSlots;
  MS.getClubLineupPrefs = getClubLineupPrefs;
  MS.saveClubLineupPrefs = saveClubLineupPrefs;
  MS.listClubSavedLineups = listClubSavedLineups;
  MS.saveNamedClubLineup = saveNamedClubLineup;
  MS.deleteNamedClubLineup = deleteNamedClubLineup;
  MS.buildLineup = fillLineupFromRoster;
  MS.ensureLineupsForPayload = ensureLineupsForPayload;
  MS.generateDefaultRoster = generateDefaultRoster;
  MS.createSeasonStore = createSeasonStore;
})(window.MS);

(function(){
  if (typeof document === 'undefined') return;
  if (document.querySelector('script[data-ms-club-search]')) return;
  const script = document.createElement('script');
  script.src = 'js/club_search.js';
  script.defer = true;
  script.setAttribute('data-ms-club-search', 'true');
  document.head.appendChild(script);
})();

(function(){
  if (typeof document === 'undefined') return;

  function applyNavTooltips(){
    const nav = document.querySelector('.site-header .nav');
    if (!nav) return;
    const items = nav.querySelectorAll('a, button');
    items.forEach(el=>{
      const label = (el.getAttribute('aria-label') || el.textContent || '').trim();
      if (label){
        el.setAttribute('data-tooltip', label);
      }
    });
  }

  function escapeHtml(value){
    return String(value || '').replace(/[&<>"']/g, ch=>({
      '&':'&amp;',
      '<':'&lt;',
      '>':'&gt;',
      '"':'&quot;',
      "'":'&#39;'
    }[ch] || ch));
  }

  function ensureAccountChip(){
    const nav = document.querySelector('.site-header .nav');
    if (!nav) return null;
    let chip = nav.querySelector('.account-chip');
    if (!chip){
      chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'account-chip hidden';
      chip.setAttribute('aria-label', 'Account');
      chip.addEventListener('click', ()=>{
        window.location.href = 'dashboard.html';
      });
    }
    const langBtn = nav.querySelector('#lang-switch-btn');
    if (langBtn && langBtn.parentNode === nav){
      if (chip.nextSibling !== langBtn){
        nav.insertBefore(chip, langBtn);
      }
    } else if (chip.parentNode !== nav || nav.lastElementChild !== chip){
      nav.appendChild(chip);
    }
    return chip;
  }

  const DASHBOARD_SELECTOR = 'a[href="dashboard.html"], a[data-dashboard-link="true"]';

  function syncDashboardLinkAccess(){
    if (typeof document === 'undefined') return;
    const nav = document.querySelector('.site-header .nav');
    if (!nav) return;
    const links = nav.querySelectorAll(DASHBOARD_SELECTOR);
    links.forEach(link=>{
      link.setAttribute('data-dashboard-link', 'true');
      if (!link.dataset.dashboardHref){
        const href = link.getAttribute('href');
        if (href){
          link.dataset.dashboardHref = href;
        }
      }
      const originalHref = link.dataset.dashboardHref || 'dashboard.html';
      if (!link.getAttribute('href')){
        link.setAttribute('href', originalHref);
      }
      link.classList.remove('nav-disabled');
      link.removeAttribute('aria-disabled');
    });
  }

  function renderAccountChip(){
    const chip = ensureAccountChip();
    if (!chip) return;
    const user = window.MS && typeof window.MS.getCurrentUser === 'function'
      ? window.MS.getCurrentUser()
      : null;
    if (!user){
      chip.classList.add('hidden');
      chip.innerHTML = '';
      chip.setAttribute('aria-label', 'Account');
      return;
    }
    const userType = user.userType || 'guest';
    const isGuest = userType === 'guest';
    const baseName = user.displayName || user.username || (user.email ? user.email.split('@')[0] : (isGuest ? 'Guest' : 'Account'));
    const safeName = escapeHtml(baseName);
    const isPremium = userType === 'premium';
    const planLabel = isPremium ? 'Premium' : (isGuest ? 'Guest' : 'Free');
    const crownHtml = isPremium
      ? '<img src="assets/badges/premium-badge.png" alt="Premium crown" class="account-chip-crown">'
      : '';
    chip.innerHTML = `${crownHtml}<span class="account-chip-name">${safeName}</span><span class="account-chip-plan">${planLabel}</span>`;
    chip.setAttribute('aria-label', `${baseName} (${planLabel})`);
    chip.classList.toggle('account-chip-premium', isPremium);
    chip.classList.remove('hidden');
  }

  function init(){
    applyNavTooltips();
    renderAccountChip();
    syncDashboardLinkAccess();
  }

  if (document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  document.addEventListener('msi18n:change', applyNavTooltips);
  window.addEventListener('ms:user-updated', ()=>{
    renderAccountChip();
    syncDashboardLinkAccess();
  });
  window.addEventListener('storage', (evt)=>{
    if (evt.key === 'MS_USER_VERSION'){
      renderAccountChip();
      syncDashboardLinkAccess();
    }
  });
})();
