(() => {
  window.MS = window.MS || {};
  const DEFAULT_LOGO = (window.MS && MS.DEFAULT_LOGO) ? MS.DEFAULT_LOGO : 'websitelogo/soccer-football-sim-icon.svg';
  const DEFAULT_KIT = (window.MS && MS.DEFAULT_KIT) ? MS.DEFAULT_KIT : '';
  const TEAM_LINK_TITLE = 'Mickey Glove';
  const ROUND_SIM_QUEUE_KEY = 'MS_ROUND_SIM_QUEUE';
  const FORMATION_KEY = 'MS_TEAM_FORMATIONS';
  const TEAM_POOL = { loaded:false, teams:[], map:{} };
  const CLUB_ELO_CACHE = { loaded:false, list:[] };
  const CLUB_ELO_PATH = 'data/club_elos.json';
  const t = (key, fallback) => {
    if (window.MSI18N && typeof MSI18N.translate === 'function') {
      return MSI18N.translate(key, fallback !== undefined ? fallback : key);
    }
    return fallback !== undefined ? fallback : key;
  };
  function escapeHtml(v){
    return String(v || '').replace(/[&<>\"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch] || ch));
  }
  function teamPageHref(name){
    const clean = (name || '').toString().trim();
    if (window.MS && typeof MS.buildTeamPageUrl === 'function'){
      return MS.buildTeamPageUrl(clean);
    }
    return clean ? `team.html?team=${encodeURIComponent(clean)}` : 'team.html';
  }
  function renderTeamLink(name, opts = {}){
    const safeName = escapeHtml(name);
    const href = teamPageHref(name);
    const logoAttrs = opts.logoAttrs ? `${opts.logoAttrs} ` : '';
    const kitAttrs = opts.kitAttrs ? `${opts.kitAttrs} ` : '';
    const nameClass = opts.nameClass ? ` class="${opts.nameClass}"` : '';
    const logo = opts.logo ? `<img ${logoAttrs}src="${opts.logo}" alt="${safeName} logo">` : '';
    const kit = opts.kit ? `<img ${kitAttrs}src="${opts.kit}" alt="${safeName} kit">` : '';
    const extraClass = opts.linkClass ? ` ${opts.linkClass}` : '';
    const nameSpan = safeName ? `<span${nameClass}>${safeName}</span>` : '';
    const parts = [];
    if (!opts.logoLast && logo) parts.push(logo);
    parts.push(nameSpan);
    if (opts.logoLast && logo) parts.push(logo);
    if (kit) parts.push(kit);
    return `<a class="team-link${extraClass}" href="${href}" title="${TEAM_LINK_TITLE}">${parts.join('')}</a>`;
  }
  function pageLang(){
    const lang = (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang)
      ? document.documentElement.lang.toLowerCase()
      : '';
    return lang;
  }
  function seasonLockMessage(){
    const lang = pageLang();
    if (lang.startsWith('pt')){
      return 'Escolha o tipo de temporada e bloqueie antes de iniciar as simulações.';
    }
    if (lang.startsWith('es')){
      return 'Elige el tipo de temporada y bloquéalo antes de empezar las simulaciones.';
    }
    return t('Pick a season type and lock it before starting match simulations.');
  }
  function godModePremiumNote(){
    const lang = pageLang();
    if (lang.startsWith('pt')){
      return 'O God Mode é um recurso Premium que permite trocar clubes entre divisões, colocar seus times favoritos em qualquer nível e usar escudos oficiais.';
    }
    if (lang.startsWith('es')){
      return 'God Mode es una función Premium que te permite cambiar clubes entre divisiones, poner a tus equipos favoritos en cualquier división y usar escudos oficiales.';
    }
    return 'God Mode is a premium feature that lets you swap clubs between tiers, place your favorite teams in any division, and use official logos.';
  }
  function initSubscribeShortcut(){
    if (typeof document === 'undefined') return;
    const btn = document.getElementById('sl-subscribe-btn');
    if (!btn) return;
    const clickHandler = ()=>{
      if (btn.disabled) return;
      btn.disabled = true;
      const done = ()=>{ btn.disabled = false; };
      const kickoff = ()=>{
        if (window.MS && typeof MS.startPremiumCheckout === 'function'){
          return MS.startPremiumCheckout({ source: 'super_league_subscribe' });
        }
        if (window.MSPremiumCheckout && typeof window.MSPremiumCheckout.start === 'function'){
          return window.MSPremiumCheckout.start({ source: 'super_league_subscribe' });
        }
        throw new Error('Checkout unavailable');
      };
      Promise.resolve()
        .then(kickoff)
        .catch(()=>{
          const user = (window.MS && typeof MS.getCurrentUser === 'function') ? MS.getCurrentUser() : null;
          const type = user && user.userType ? user.userType : ((window.MS && typeof MS.isGuest === 'function' && MS.isGuest()) ? 'guest' : 'free');
          if (type === 'guest'){
            window.location.href = 'auth.html#plans';
          } else {
            alert('Checkout is unavailable right now. Please try again shortly.');
          }
        })
        .finally(done);
    };
    btn.addEventListener('click', clickHandler);
  }
  const COUNTRY_MAP = {
    // Tier 1
    'Real Madrid':'ES','Manchester City':'GB','Bayern Munich':'DE','Paris Saint-Germain':'FR','Liverpool':'GB','Barcelona':'ES','Inter Milan':'IT','Arsenal':'GB','Atletico Madrid':'ES','Chelsea':'GB','Flamengo':'BR','Palmeiras':'BR','Botafogo':'BR','River Plate':'AR','Boca Juniors':'AR','Al Ahly':'EG','Al Hilal':'SA','Al Nassr':'SA','Borussia Dortmund':'DE','Napoli':'IT',
    // Tier 2
    'Juventus':'IT','AC Milan':'IT','Benfica':'PT','Ajax':'NL','RB Leipzig':'DE','Tottenham Hotspur':'GB','Roma':'IT','Lazio':'IT','Sevilla':'ES','Villarreal':'ES','Porto':'PT','Sporting CP':'PT','Atalanta':'IT','Real Sociedad':'ES','Corinthians':'BR','São Paulo':'BR','Internacional':'BR','Racing Club':'AR','Independiente':'AR','Nacional':'UY',
    // Tier 3
    'West Ham United':'GB','Brighton & Hove Albion':'GB','Eintracht Frankfurt':'DE','Werder Bremen':'DE','Lyon':'FR','Marseille':'FR','Fiorentina':'IT','Torino':'IT','Real Betis':'ES','Celta Vigo':'ES','Gremio':'BR','Fluminense':'BR','Athletico Paranaense':'BR','Estudiantes':'AR','Vélez Sarsfield':'AR','Al Ittihad':'SA','LAFC':'US','Seattle Sounders FC':'US','Club América':'MX','Tigres UANL':'MX',
    // Tier 4
    'Aston Villa':'GB','Wolves':'GB','Crystal Palace':'GB','Valencia':'ES','Osasuna':'ES','Bologna':'IT','Udinese':'IT','Mainz 05':'DE','Augsburg':'DE','Rennes':'FR','Fortaleza':'BR','Lanús':'AR','Rosario Central':'AR','Barcelona SC':'EC','Universidad Católica':'CL','Inter Miami':'US','Orlando City':'US','Monterrey':'MX','Toluca':'MX','Al Shabab':'SA',
    // Tier 5
    'Brentford':'GB','Nottingham Forest':'GB','Getafe':'ES','Almería':'ES','Monza':'IT','Salernitana':'IT','Bochum':'DE','Heidenheim':'DE','Strasbourg':'FR','Nantes':'FR','Bahia':'BR','Vasco da Gama':'BR','Argentinos Juniors':'AR','Defensa y Justicia':'AR','Independiente del Valle':'EC','CF Montreal':'CA','Vancouver Whitecaps':'CA','Real Salt Lake':'US','Chivas Guadalajara':'MX','Al Ettifaq':'SA'
  };
  const COUNTRY_NAME_MAP = {
    'england':'GB','united kingdom':'GB','uk':'GB','spain':'ES','germany':'DE','france':'FR','italy':'IT','brazil':'BR','argentina':'AR','egypt':'EG','saudi arabia':'SA','saudi':'SA','uruguay':'UY','portugal':'PT','netherlands':'NL','holland':'NL','usa':'US','united states':'US','mexico':'MX','ecuador':'EC','chile':'CL','canada':'CA'
  };
  const COUNTRY_CONTINENT_MAP = {
    'GB':'europe','UK':'europe','ES':'europe','DE':'europe','FR':'europe','IT':'europe','PT':'europe','NL':'europe','BE':'europe','AT':'europe','CH':'europe','DK':'europe','SE':'europe','NO':'europe','FI':'europe',
    'BR':'south america','AR':'south america','UY':'south america','CL':'south america','EC':'south america','CO':'south america','PE':'south america','PY':'south america','BO':'south america','VE':'south america',
    'US':'north america','CA':'north america','MX':'north america','CR':'north america','PA':'north america','HN':'north america','SV':'north america',
    'SA':'asia','QA':'asia','AE':'asia','OM':'asia','KW':'asia','CN':'asia','JP':'asia','KR':'asia','IN':'asia','AU':'oceania','NZ':'oceania',
    'EG':'africa','NG':'africa','MA':'africa','TN':'africa','DZ':'africa','SN':'africa','GH':'africa','CI':'africa','CM':'africa','ZA':'africa'
  };
  const HISTORY_KEY = 'sls_history_v1';
  const LAST_TIER_KEY = 'sls_last_tier';

  function loadHistoryList(){
    if (typeof localStorage === 'undefined') return [];
    try{
      const raw = localStorage.getItem(HISTORY_KEY);
      const parsed = JSON.parse(raw || '[]');
      return Array.isArray(parsed) ? parsed : [];
    }catch(err){
      return [];
    }
  }

  function saveHistoryList(list){
    if (typeof localStorage === 'undefined') return;
    try{
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list || []));
    }catch(err){}
  }

  function nextSeasonNumber(){
    const history = loadHistoryList();
    const lastSeason = history.length ? history[history.length - 1].season || 0 : 0;
    return lastSeason + 1;
  }

  function addHistoryEntry(entry){
    if (!entry || typeof entry !== 'object') return;
    const history = loadHistoryList();
    history.push(entry);
    history.sort((a,b)=>(a.season||0)-(b.season||0));
    saveHistoryList(history.slice(-50));
  }

  function loadLastTierSelection(){
    if (typeof localStorage === 'undefined') return '';
    try{
      return localStorage.getItem(LAST_TIER_KEY) || '';
    }catch(_err){
      return '';
    }
  }

  function saveLastTierSelection(tierId){
    if (!tierId || typeof localStorage === 'undefined') return;
    try{
      localStorage.setItem(LAST_TIER_KEY, tierId);
    }catch(_err){}
  }

  function getTierFromUrl(){
    if (typeof window === 'undefined') return '';
    try{
      const params = new URLSearchParams(window.location.search || '');
      const hash = (window.location.hash || '').replace(/^#/,'');
      const hashParams = hash && hash.includes('=') ? new URLSearchParams(hash) : null;
      return params.get('tier') || (hashParams ? hashParams.get('tier') : '');
    }catch(_err){
      return '';
    }
  }

  function loadFormationPrefs(){
    if (typeof localStorage === 'undefined') return {};
    try{
      const raw = localStorage.getItem(FORMATION_KEY);
      const parsed = JSON.parse(raw || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    }catch(_err){
      return {};
    }
  }

  function getClubFormation(teamName){
    if (!teamName || teamName === 'BYE') return 'Default';
    try{
      if (window.MS && typeof MS.getClubLineupPrefs === 'function'){
        const saved = MS.getClubLineupPrefs(teamName);
        if (saved && saved.formation){
          return saved.formation;
        }
      }
    }catch(_err){/* ignore and fall back */}
    const prefs = loadFormationPrefs();
    const stored = prefs[teamName];
    if (typeof stored === 'string' && stored.trim()) return stored;
    return 'Default';
  }
  const TIERS = [
    {
      id: 'tier1',
      name: 'Tier 1 – World Elite',
      promo: 'Champion (no promotion)',
      relegate: 'Bottom 4 → Tier 2',
      baseRating: 92,
      teams: [
        'Real Madrid','Manchester City','Bayern Munich','Paris Saint-Germain','Liverpool','Barcelona','Inter Milan','Arsenal','Atletico Madrid','Chelsea','Flamengo','Palmeiras','Botafogo','River Plate','Boca Juniors','Al Ahly','Al Hilal','Al Nassr','Borussia Dortmund','Napoli'
      ]
    },
    {
      id: 'tier2',
      name: 'Tier 2 – Elite Contenders',
      promo: 'Top 4 → Tier 1',
      relegate: 'Bottom 4 → Tier 3',
      baseRating: 88,
      teams: [
        'Juventus','AC Milan','Benfica','Ajax','RB Leipzig','Tottenham Hotspur','Roma','Lazio','Sevilla','Villarreal','Porto','Sporting CP','Atalanta','Real Sociedad','Corinthians','São Paulo','Internacional','Racing Club','Independiente','Nacional'
      ]
    },
    {
      id: 'tier3',
      name: 'Tier 3 – Strong International',
      promo: 'Top 4 → Tier 2',
      relegate: 'Bottom 4 → Tier 4',
      baseRating: 84,
      teams: [
        'West Ham United','Brighton & Hove Albion','Eintracht Frankfurt','Werder Bremen','Lyon','Marseille','Fiorentina','Torino','Real Betis','Celta Vigo','Gremio','Fluminense','Athletico Paranaense','Estudiantes','Vélez Sarsfield','Al Ittihad','LAFC','Seattle Sounders FC','Club América','Tigres UANL'
      ]
    },
    {
      id: 'tier4',
      name: 'Tier 4 – Competitive Global',
      promo: 'Top 4 → Tier 3',
      relegate: 'Bottom 4 → Tier 5',
      baseRating: 80,
      teams: [
        'Aston Villa','Wolves','Crystal Palace','Valencia','Osasuna','Bologna','Udinese','Mainz 05','Augsburg','Rennes','Fortaleza','Lanús','Rosario Central','Barcelona SC','Universidad Católica','Inter Miami','Orlando City','Monterrey','Toluca','Al Shabab'
      ]
    },
    {
      id: 'tier5',
      name: 'Tier 5 – Global Entry',
      promo: 'Top 4 → Tier 4',
      relegate: 'No relegation',
      baseRating: 76,
      teams: [
        'Brentford','Nottingham Forest','Getafe','Almería','Monza','Salernitana','Bochum','Heidenheim','Strasbourg','Nantes','Bahia','Vasco da Gama','Argentinos Juniors','Defensa y Justicia','Independiente del Valle','CF Montreal','Vancouver Whitecaps','Real Salt Lake','Chivas Guadalajara','Al Ettifaq'
      ]
    }
  ];

  const MODE_OPTIONS = {
    full: { label: 'Full Season (38, home/away)', roundsMultiplier: 2, neutral: false },
    fast: { label: 'Fast Season (19, neutral)', roundsMultiplier: 1, neutral: true }
  };
  const GENERIC_RESULTS_KEY = 'MS_GENERIC_RESULTS';
  const TIER_BY_ID = {};
  TIERS.forEach(def => { TIER_BY_ID[def.id] = def; });
  const MODULE_REGISTRY = {};
  const GLOBAL_LOCK_KEY = 'sls_global_lock_v1';
  const GLOBAL_LOCK_EVENT = 'ms:sls-lock-all';

  // Prevent duplicate matchday simulations (double-clicks / repeated bindings)
  // from creating overlapping live-match batches.
  let slsSimulating = false;
  function withSlsSimGuard(label, fn){
    if (slsSimulating){
      try{ console.warn('Duplicate simulation blocked', label || 'sls'); }catch(_err){}
      return;
    }
    slsSimulating = true;
    // Auto-release if navigation is blocked.
    let timer = null;
    try{
      timer = setTimeout(()=>{ slsSimulating = false; }, 2000);
      return fn();
    }catch(err){
      throw err;
    }finally{
      if (timer) clearTimeout(timer);
      slsSimulating = false;
    }
  }

  function resetAllSeasons(){
    setGlobalLockEnabled(false);
    if (typeof localStorage !== 'undefined'){
      try{ localStorage.removeItem(HISTORY_KEY); }catch(_){}
      TIERS.forEach(def=>{
        try{ localStorage.removeItem(`sls_${def.id}_v2`); }catch(_){}
      });
    }
    TIERS.forEach(def=>{
      const mod = MODULE_REGISTRY[def.id];
      if (mod && typeof mod.resetToSeasonOne === 'function'){
        mod.resetToSeasonOne();
      }
    });
  }

  function isGlobalLockEnabled(){
    if (typeof localStorage === 'undefined') return false;
    try{
      return localStorage.getItem(GLOBAL_LOCK_KEY) === '1';
    }catch(err){
      return false;
    }
  }

  function setGlobalLockEnabled(enabled){
    if (typeof localStorage === 'undefined') return;
    try{
      localStorage.setItem(GLOBAL_LOCK_KEY, enabled ? '1' : '0');
    }catch(err){}
  }

  function buildReturnUrl(tierId, roundIdx){
    if (typeof window === 'undefined'){
      return 'super-league-simulator.html';
    }
    try{
      const url = new URL(window.location.href);
      const numericRound = Number(roundIdx);
      if (Number.isFinite(numericRound)){
        url.hash = `md-${Math.max(1, Math.round(numericRound) + 1)}`;
      }
      if (tierId){
        url.searchParams.set('tier', tierId);
      }
      return `${url.pathname}${url.search}${url.hash}`;
    }catch(_err){
      const safeTier = tierId ? encodeURIComponent(tierId) : '';
      const numericRound = Number(roundIdx);
      const hash = Number.isFinite(numericRound) ? `#md-${Math.round(numericRound) + 1}` : (window.location.hash || '');
      const search = safeTier ? `?tier=${safeTier}` : (window.location.search || '');
      return `${window.location.pathname}${search}${hash}`;
    }
  }

  function simulateMatchdayAcrossTiers(roundIdx, sourceTierId){
    return withSlsSimGuard('simulateMatchdayAcrossTiers', ()=>{
      const targetRound = Number.isFinite(roundIdx) ? roundIdx : 0;
    if (!requireRegistered(t('simulate a matchday'))) return;
    if (!requirePremium(t('simulate a matchday'))) return;

    const liveCapable = window.MS && typeof MS.goToLiveMatch === 'function';
    const unlocked = [];
    const liveItems = [];
    const quickList = [];
    let hasRound = false;

    TIERS.forEach(def=>{
      const mod = MODULE_REGISTRY[def.id];
      if (!mod) return;
      if (typeof mod.setRound === 'function'){
        mod.setRound(targetRound, { render: true, save: true });
      }
      if (typeof mod.getRoundInfo !== 'function') return;
      const info = mod.getRoundInfo(targetRound);
      if (!info.round){
        return;
      }
      hasRound = true;
      if (!info.locked){
        unlocked.push(t(def.name));
        return;
      }
      if (!info.pending || !info.pending.length){
        return;
      }
      if (liveCapable && typeof mod.getRoundPayloads === 'function'){
        const payloads = mod.getRoundPayloads(targetRound) || [];
        if (payloads.length) liveItems.push(...payloads);
      } else if (typeof mod.quickSimRound === 'function'){
        quickList.push({ mod, roundIdx: info.roundIdx });
      }
    });

    if (unlocked.length){
      alert(`${t('Lock the season type before simulating.')} ${unlocked.join(', ')}`);
      return;
    }

    if (!liveItems.length && !quickList.length){
      const message = hasRound
        ? t('All matches in this matchday are already complete across every tier.')
        : t('Unable to simulate this matchday.');
      alert(message);
      return;
    }

    if (liveCapable && liveItems.length){
      const batch = {
        id: `round_${Date.now().toString(36)}`,
        items: liveItems,
        nextIndex: 0,
        returnUrl: buildReturnUrl(sourceTierId || '', targetRound),
        mode: 'super_league',
        competitionId: sourceTierId || 'super_league',
        roundLabel: `${t('Matchday')} ${targetRound + 1}`
      };
      saveRoundSimQueue(batch);
      launchRoundSimBatch(batch);
      return;
    }

    quickList.forEach(entry=>{
      entry.mod.quickSimRound(entry.roundIdx, { render: true, save: true });
    });
    });
  }

  function resolveRating(value, fallback){
    const num = Number(value);
    return Number.isFinite(num) ? num : fallback;
  }

  function countryToContinent(country){
    const key = (country || '').toString().toLowerCase();
    if (!key) return '';
    const code = COUNTRY_NAME_MAP[key];
    if (code && COUNTRY_CONTINENT_MAP[code]) return COUNTRY_CONTINENT_MAP[code];
    const upper = key.toUpperCase();
    if (COUNTRY_CONTINENT_MAP[upper]) return COUNTRY_CONTINENT_MAP[upper];
    return '';
  }

  function isNationalEntry(team){
    if (!team) return false;
    const type = (team.type || team.teamType || '').toString().toLowerCase();
    const nationLabel = (team.nation || team.country || '').toString().toLowerCase();
    const name = (team.name || '').toString().toLowerCase();
    const looksLikeNation = nationLabel && (name === nationLabel || name.replace(/\s+/g,'') === `${nationLabel.replace(/\s+/g,'')}nationalteam`);
    return !!(
      team.isNationalTeam ||
      team.nationalTeam ||
      team.category === 'national' ||
      type === 'national' ||
      nationLabel.includes('national team') ||
      looksLikeNation
    );
  }

  function dedupeRoster(list, used){
    const seen = new Set();
    const clean = [];
    (list || []).forEach(t=>{
      const key = normalizeName(t.name);
      if (!key || seen.has(key)) return;
      seen.add(key);
      clean.push(t);
      if (used) used.add(key);
    });
    return clean;
  }

  function findTeamSlotAcrossModules(name, excludeTierId){
    const key = normalizeName(name);
    if (!key) return null;
    for (const [tierId, mod] of Object.entries(MODULE_REGISTRY)) {
      if (!mod || tierId === excludeTierId) continue;
      if (typeof mod.findTeamIndex !== 'function') continue;
      const idx = mod.findTeamIndex(name);
      if (idx === -1) continue;
      const snapshot = typeof mod.getTeamSnapshot === 'function' ? mod.getTeamSnapshot(idx) : null;
      return { tierId, mod, index: idx, snapshot };
    }
    return null;
  }

  function teamEntryFor(name){
    const key = normalizeName(name);
    return TEAM_POOL.map[key];
  }

  function eloToTierRating(eloValue){
    const base = Number(eloValue);
    if (!Number.isFinite(base)) return 72;
    const scaled = 60 + (base - 1300) / 20;
    return Math.max(60, Math.min(95, Math.round(scaled)));
  }

  async function loadClubEloIndex(){
    if (CLUB_ELO_CACHE.loaded) return CLUB_ELO_CACHE.list;
    try{
      const res = await fetch(CLUB_ELO_PATH);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const list = Object.values((data && data.index) || {})
        .filter(entry=>entry && entry.name)
        .map(entry=>({
          name: entry.name,
          country: entry.country || '',
          continent: (entry.region || '').toLowerCase(),
          rating: entry.elo || entry.rating || 0
        }))
        .sort((a,b)=>(b.rating - a.rating) || a.name.localeCompare(b.name));
      CLUB_ELO_CACHE.list = list;
    }catch(err){
      console.warn('Super League: failed to load club Elo index', err);
      CLUB_ELO_CACHE.list = [];
    }
    CLUB_ELO_CACHE.loaded = true;
    return CLUB_ELO_CACHE.list;
  }

  function teamContinent(entry){
    if (!entry) return '';
    const raw = (entry.continent || entry.region || entry.confederation || '').toString().toLowerCase();
    if (raw) return raw;
    const fromCountry = countryToContinent(entry.country || entry.nation || '');
    return fromCountry ? fromCountry.toLowerCase() : '';
  }

  function requireRegistered(action){
    const type = getUserType();
    if (type === 'guest'){
      const message = action
        ? `${t('Create a free account to')} ${action}.`
        : t('Create a free account to continue.');
      alert(message);
      return false;
    }
    return true;
  }

  function cloneTeamFromMap(row, sourceTierId, teamMaps){
    const map = teamMaps[sourceTierId] || new Map();
    const found = map.get(normalizeName(row.team));
    const fallbackRating = (TIER_BY_ID[sourceTierId] && TIER_BY_ID[sourceTierId].baseRating) || 80;
    const base = found ? {...found} : { name: row.team, rating: ratingFor(row.team, fallbackRating) };
    base.short = shortName(base.name);
    base.rating = resolveRating(base.rating, ratingFor(base.name, fallbackRating));
    return base;
  }

  function requirePremium(action){
    const type = getUserType();
    if (type !== 'premium'){
      alert(`${t('Premium required to')} ${action}.`);
      return false;
    }
    return true;
  }

  async function advanceSeason(){
    const order = TIERS.map(t=>t.id);
    const missing = order.filter(id=>!MODULE_REGISTRY[id]);
    if (missing.length){
      alert(t('Please open the Super League to initialize all tiers before advancing.'));
      return;
    }
    const incomplete = order.filter(id=>{
      const mod = MODULE_REGISTRY[id];
      return !mod || !mod.isComplete();
    });
    if (incomplete.length){
      alert(`${t('Finish every matchday in:')} ${incomplete.join(', ')} ${t('before starting next season.')}`);
      return;
    }
    const [pool, eloIndex] = await Promise.all([
      ensureTeamPool().catch(()=>[]),
      loadClubEloIndex().catch(()=>[])
    ]);
    const eloList = Array.isArray(eloIndex) ? eloIndex : [];
    if (!pool || !pool.length){
      console.warn('Super League: team pool empty; cannot fill new clubs.');
    }
    const lastId = order[order.length - 1];
    const standings = {};
    const teamMaps = {};
    const placedNames = new Set();
    const blockedNextSeason = new Set(); // Keep relegated Tier 5 clubs out for one season
    const tier5Newcomers = [];
    const norm = (n)=>normalizeName(n);
    order.forEach(id=>{
      const mod = MODULE_REGISTRY[id];
      standings[id] = mod.getStandings();
      teamMaps[id] = new Map(mod.getTeams().map(t=>[normalizeName(t.name), {...t}]));
    });
    const lastTierRows = standings[lastId] || [];
    lastTierRows.slice(-4).forEach(row=>{
      const key = row && row.team ? norm(row.team) : '';
      if (key) blockedNextSeason.add(key);
    });
    const promotions = {};
    const relegations = {};
    order.forEach((id, idx)=>{
      const rows = standings[id] || [];
      promotions[id] = idx === 0 ? [] : rows.slice(0, 4);
      relegations[id] = idx === order.length - 1 ? [] : rows.slice(-4);
    });
    const newRosters = {};
    order.forEach((id, idx)=>{
      const rows = standings[id] || [];
      let staying;
      if (idx === 0){
        staying = rows.slice(0, rows.length - 4);
      } else if (idx === order.length - 1){
        staying = rows.slice(4, rows.length - 4);
      } else {
        staying = rows.slice(4, rows.length - 4);
      }
      const incomingFromAbove = idx > 0 ? relegations[order[idx - 1]] : [];
      const incomingFromBelow = idx < order.length - 1 ? promotions[order[idx + 1]] : [];
      const combined = [
        ...staying.map(r=>[r, id]),
        ...incomingFromAbove.map(r=>[r, order[idx - 1]]),
        ...incomingFromBelow.map(r=>[r, order[idx + 1]])
      ];
      const roster = combined
        .map(([row, sourceId]) => cloneTeamFromMap(row, sourceId, teamMaps))
        .filter(t=>!placedNames.has(norm(t.name)));
      newRosters[id] = dedupeRoster(roster, placedNames);
    });

    async function pickNewClubs(count){
      if (!count || count <= 0) return [];

// Build name-keyed indexes, but keep the *best* rating when names collide (common across countries).
const poolMap = new Map();
(pool || []).forEach((t)=>{
  const k = norm(t.name);
  const v = resolveRating((t.rating != null ? t.rating : t.elo), 0);
  const prev = poolMap.get(k);
  const prevV = prev ? resolveRating((prev.rating != null ? prev.rating : prev.elo), 0) : -Infinity;
  if (!prev || v > prevV) poolMap.set(k, t);
});

const eloMap = new Map();
(eloList || []).forEach((e)=>{
  const k = norm(e.name);
  const v = resolveRating((e.rating != null ? e.rating : e.elo), 0);
  const prevV = eloMap.get(k);
  if (prevV == null || v > prevV) eloMap.set(k, v);
});
      const isReserve = (name)=>{
        const k = norm(name);
        return /\b(b|ii|iii|u19|u20|u21|u23|reserves?)\b/.test(k) || k.includes(' b ');
      };
      const isBlocked = (key)=>placedNames.has(key) || blockedNextSeason.has(key);
      const lowerTierPenalty = (name)=>{
        const meta = poolMap.get(norm(name));
        const league = ((meta && (meta.league || meta.domesticLeague || meta.competition)) || '').toString().toLowerCase();
        if (!league) return 0;
        const secondTierMarkers = [
          /segunda/, /second division/, /liga\\s*2/, /ligue\\s*2/,
          /2\\.?\\s*liga/, /2\\.?\\s*bundesliga/, /bundesliga\\s*2/,
          /serie\\s*b/, /championship/, /primera\\s*b/, /j2\\b/,
          /k\\s*league\\s*2/, /bkt\\s*serie/, /liga2/, /liga\\s* pro\\s*2/
        ];
        return secondTierMarkers.some(rx => rx.test(league)) ? 120 : 0;
      };
      const hashStr = (s)=>{
        const key = (s || '').toString();
        let h = 0;
        for (let i = 0; i < key.length; i++) {
          h = ((h * 31) + key.charCodeAt(i)) >>> 0;
        }
        return h;
      };
      const scoreFor = (name)=>{
        const key = norm(name);
        const fromPool = poolMap.get(key);
        const poolRating = fromPool ? resolveRating((fromPool.rating != null ? fromPool.rating : fromPool.elo), 0) : 0;
        const baseElo = eloMap.has(key) ? resolveRating(eloMap.get(key), 0) : null;
        const baseline = baseElo != null ? baseElo : (poolRating || resolveRating(ratingFor(name, 0), 0));
        const adjusted = Math.max(40, baseline - lowerTierPenalty(name));
        return adjusted;
      };
      const candidates = new Map();
      const consider = (entry)=>{
        const name = entry && entry.name ? entry.name : entry;
        const key = norm(name);
        if (!key || isBlocked(key)) return;
        if (isReserve(name)) return;
        const fromPool = poolMap.get(key);
        if (isNationalEntry(entry)) return;
        if (isNationalEntry(fromPool)) return;
        const ratingValue = scoreFor(name);
        if (!Number.isFinite(ratingValue)) return;
        const best = candidates.get(key);
        const rating = eloToTierRating(ratingValue);
        const payload = {
          name: fromPool && fromPool.name ? fromPool.name : name,
          ratingValue,
          rating,
          short: shortName(name)
        };
        if (!best || ratingValue > best.ratingValue) {
          candidates.set(key, payload);
        }
      };
      (eloList || []).forEach(e=>consider(e));
      (pool || []).forEach(p=>consider(p));
      const sorted = Array.from(candidates.values())
        .sort((a,b)=>(b.ratingValue - a.ratingValue) || (hashStr(a.name) - hashStr(b.name)));

      const picked = [];
      for (const c of sorted){
        if (picked.length >= count) break;
        const key = norm(c.name);
        if (isBlocked(key)) continue;
        placedNames.add(key);
        picked.push(c);
      }
      return picked;
    }

    if (newRosters[lastId].length < 20){
      const needed = 20 - newRosters[lastId].length;
      const newcomers = await pickNewClubs(needed);
      tier5Newcomers.push(...newcomers);
      newRosters[lastId].push(...newcomers);
    } else if (newRosters[lastId].length > 20){
      newRosters[lastId] = newRosters[lastId].slice(0, 20);
    }
    newRosters[lastId] = dedupeRoster(newRosters[lastId], placedNames);
    // If still short, keep pulling strongest available regardless of continent until 20
    if (newRosters[lastId].length < 20){
      const moreNeeded = 20 - newRosters[lastId].length;
      const filler = await pickNewClubs(moreNeeded);
      tier5Newcomers.push(...filler);
      newRosters[lastId].push(...filler);
      newRosters[lastId] = dedupeRoster(newRosters[lastId], placedNames);
      if (newRosters[lastId].length > 20){
        newRosters[lastId] = newRosters[lastId].slice(0, 20);
      }
    }
    if (newRosters[lastId].length < 20){
      console.warn('Super League: Tier 5 still missing clubs after refill', { size: newRosters[lastId].length, poolSize: pool ? pool.length : 0 });
    }

    const historyEntry = {
      season: nextSeasonNumber(),
      tiers: {}
    };
    const newcomerIndex = new Map();
    const normNew = (name)=>normalizeName(name||'');
    tier5Newcomers.forEach(n=>{
      if (!n || !n.name) return;
      const key = normNew(n.name);
      if (key && !newcomerIndex.has(key)){
        newcomerIndex.set(key, {
          name: n.name,
          rating: Math.round(n.ratingValue || n.rating || 0) || undefined
        });
      }
    });
    order.forEach((id, idx)=>{
      const rows = standings[id] || [];
      const promotedNames = (promotions[id] || []).map(r=>r.team);
      const relegatedRows = idx === order.length - 1 ? rows.slice(-4) : (relegations[id] || []);
      const tierEntry = {
        champion: rows[0] ? rows[0].team : '',
        promoted: promotedNames,
        relegated: relegatedRows.map(r=>r.team),
        standings: rows.map(r=>({...r}))
      };
      if (id === lastId){
        tierEntry.newcomers = Array.from(newcomerIndex.values());
      }
      historyEntry.tiers[id] = tierEntry;
    });
    addHistoryEntry(historyEntry);

    setGlobalLockEnabled(false);
    order.forEach(id=>{
      const mod = MODULE_REGISTRY[id];
      if (mod && Array.isArray(newRosters[id])) {
        mod.resetTeams(newRosters[id]);
      }
    });
    alert(t('Next season started with promotions and relegations applied across all tiers.'));
  }

  function getAssets(name) {
    if (window.MS && typeof MS.getClubAssets === 'function') {
      const assets = MS.getClubAssets(name);
      return {
        logo: assets && assets.logo ? assets.logo : DEFAULT_LOGO,
        kit: assets && assets.kit ? assets.kit : DEFAULT_KIT
      };
    }
    return { logo: DEFAULT_LOGO, kit: DEFAULT_KIT };
  }

  function ratingFor(name, fallback) {
    if (window.MS && typeof MS.getTeamByName === 'function') {
      const found = MS.getTeamByName(name);
      if (found && found.rating) {
        return Math.round(found.rating);
      }
    }
    const key = normalizeName(name);
    const pool = TEAM_POOL.map && TEAM_POOL.map[key];
    if (pool && pool.rating) return pool.rating;
    return fallback;
  }

  function countryCode(name) {
    const key = (name||'').toLowerCase();
    if (TEAM_POOL.map && TEAM_POOL.map[key] && TEAM_POOL.map[key].country) {
      const cc = COUNTRY_NAME_MAP[TEAM_POOL.map[key].country.toLowerCase()];
      if (cc) return cc;
    }
    if (window.MS && typeof MS.getTeamByName === 'function') {
      const found = MS.getTeamByName(name);
      if (found && found.country) {
        const cc = COUNTRY_NAME_MAP[found.country.toLowerCase()];
        if (cc) return cc;
      }
    }
    return COUNTRY_MAP[name] || 'INT';
  }

  function flagClass(code) {
    return `flag-${code.toLowerCase()}`;
  }

  function normalizeName(name){
    if (!name) return '';
    return name
      .toString()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase();
  }

  function loadGenericResults(){
    try{
      const raw = sessionStorage.getItem(GENERIC_RESULTS_KEY) || localStorage.getItem(GENERIC_RESULTS_KEY);
      const parsed = JSON.parse(raw || '[]');
      return Array.isArray(parsed) ? parsed : [];
    }catch(err){
      return [];
    }
  }

  function saveGenericResults(list){
    const serialized = JSON.stringify(list || []);
    try{ localStorage.setItem(GENERIC_RESULTS_KEY, serialized); }catch(err){}
    try{ sessionStorage.setItem(GENERIC_RESULTS_KEY, serialized); }catch(err){}
  }

  async function ensureTeamPool(){
    if (TEAM_POOL.loaded && TEAM_POOL.teams.length) return TEAM_POOL.teams;
    TEAM_POOL.teams = TEAM_POOL.teams || [];
    let data = [];
    if (window.MS && typeof MS.loadAllTeams === 'function') {
      try{
        data = await MS.loadAllTeams();
      }catch(err){
        console.warn('Super League: failed to load full team database', err);
      }
      if ((!data || !data.length) && typeof MS.loadAllTeams === 'function') {
        try{
          data = await MS.loadAllTeams(true);
        }catch(err){
          console.warn('Super League: retry loadAllTeams failed', err);
        }
      }
    }
    TEAM_POOL.teams = (data||[]).map(t=>({
      name: t.name,
      rating: Math.round(t.rating||80),
      country: (t.country || t.nation || '').toString().toLowerCase(),
      nation: (t.nation || t.country || '').toString().toLowerCase(),
      league: t.league || t.domesticLeague || t.competition || '',
      continent: (t.continent || t.region || t.confederation || '').toString().toLowerCase(),
      region: (t.region || t.continent || '').toString().toLowerCase(),
      type: t.type || t.teamType || '',
      teamType: t.teamType || '',
      isNationalTeam: !!(t.isNationalTeam || t.nationalTeam || t.category === 'national')
    })).filter(t=>t && t.name);
    if (!TEAM_POOL.teams.length) {
      TEAM_POOL.teams = [];
    }
    TEAM_POOL.map = {};
    TEAM_POOL.teams.forEach(t => { TEAM_POOL.map[normalizeName(t.name)] = t; });
    TEAM_POOL.loaded = true;
    return TEAM_POOL.teams;
  }

  function getUserType(){
    try{
      if(typeof MS==="undefined") throw new Error('noMS');
      if(typeof MS.isGuest==="function"&&MS.isGuest()) return "guest";
      const u=typeof MS.getCurrentUser==="function"?MS.getCurrentUser():null;
      if(u&&u.userType) return u.userType;
    }catch(err){}
    // Fallback to storage keys used across the app
    const readKey=(key)=>{
      try{return localStorage.getItem(key)||sessionStorage.getItem(key);}catch(_){return null;}
    };
    const storedType=readKey("ms_userType")||readKey("ms_user_type");
    if(storedType) return storedType;
    const storedUser=readKey("ms_user");
    if(storedUser){
      try{
        const parsed=JSON.parse(storedUser);
        if(parsed&&parsed.userType) return parsed.userType;
      }catch(_){}
    }
    return "guest";
  }

  function shortName(name) {
    if (!name) return '';
    return name.length > 14 ? name.slice(0, 12) + '…' : name;
  }

  function buildTeams(def) {
    return def.teams.map((name, idx) => {
      const baseline = Math.max(68, Math.round(def.baseRating - idx * 0.6));
      return {
        id: idx,
        name,
        short: shortName(name),
        rating: ratingFor(name, baseline)
      };
    });
  }

  function createSchedule(teamIds, mode) {
    const doubleRound = MODE_OPTIONS[mode].roundsMultiplier === 2;
    const schedule = (MS && typeof MS.buildBalancedRoundRobinSchedule === 'function')
      ? MS.buildBalancedRoundRobinSchedule(teamIds, { doubleRound, maxHomeStreak: 2 })
      : null;

    const fallback = ()=>{
      const rounds = [];
      const rot = teamIds.slice();
      const teamsCount = rot.length;
      for (let r = 0; r < teamsCount - 1; r++) {
        const round = [];
        for (let i = 0; i < teamsCount / 2; i++) {
          let home = rot[i];
          let away = rot[teamsCount - 1 - i];
          round.push({ home, away });
        }
        rounds.push({ round: r, matches: round });
        const fixed = rot[0];
        const rest = rot.slice(1);
        rest.unshift(rest.pop());
        rot.splice(1, rot.length - 1, ...rest);
        rot[0] = fixed;
      }
      if (doubleRound){
        const mirror = rounds.map((r, idx)=>({
          round: idx + (teamsCount - 1),
          matches: r.matches.map(m=>({ home: m.away, away: m.home }))
        }));
        rounds.push(...mirror);
      }
      return rounds;
    };

    const rounds = Array.isArray(schedule) && schedule.length ? schedule : fallback();
    return rounds.map((round, idx)=>
      (round.matches || round).map(m=>({
        round: typeof round.round === 'number' ? round.round : idx,
        home: m.home,
        away: m.away,
        homeGoals: null,
        awayGoals: null,
        played: false,
        stats: null
      }))
    );
  }

  function goalSample(base) {
    const p = [0.26, 0.26, 0.20, 0.14, 0.09, 0.05];
    let r = Math.random();
    let c = 0;
    let x = 0;
    for (let i = 0; i < p.length; i++) {
      c += p[i];
      if (r <= c) { x = i; break; }
    }
    const adj = base - 1.4;
    if (adj > 0 && Math.random() < adj * 0.5 && x < 5) x++;
    if (adj < 0 && Math.random() < (-adj) * 0.5 && x > 0) x--;
    return x;
  }

  function simulateMatch(match, teams, mode) {
    match.stats = null; // clear stale stats on re-sim
    const homeTeam = teams[match.home];
    const awayTeam = teams[match.away];
    const diff = (homeTeam.rating - awayTeam.rating) / 10;
    const neutral = MODE_OPTIONS[mode].neutral;
    let hb = (neutral ? 1.35 : 1.55) + diff * 0.25;
    let ab = (neutral ? 1.35 : 1.15) - diff * 0.15;
    hb = Math.min(Math.max(hb, 0.4), 3.2);
    ab = Math.min(Math.max(ab, 0.2), 2.8);
    match.homeGoals = goalSample(hb);
    match.awayGoals = goalSample(ab);
    match.played = true;
  }

  function buildLivePayload(match, roundIdx, def, teams, mode){
    if (!match) return null;
    const homeTeam = teams[match.home];
    const awayTeam = teams[match.away];
    if (!homeTeam || !awayTeam) return null;
    const modeCfg = MODE_OPTIONS[mode] || MODE_OPTIONS.full;
    const totalRounds = typeof expectedRoundsForMode === 'function'
      ? expectedRoundsForMode(mode)
      : (teams.length > 1 ? (teams.length - 1) * (modeCfg.roundsMultiplier || 1) : 0);
    const roundLabel = formatRoundLabel(roundIdx, totalRounds);
    const neutral = MODE_OPTIONS[mode] ? MODE_OPTIONS[mode].neutral : false;
    const homeAssets = getAssets(homeTeam.name);
    const awayAssets = getAssets(awayTeam.name);
    const base = {
      mode: 'super_league',
      competitionId: def && def.id ? def.id : '',
      competitionName: def && def.name ? def.name : 'Super League',
      round: roundLabel,
      homeTeam: homeTeam.name,
      awayTeam: awayTeam.name,
      homeRating: Math.round(homeTeam.rating || 80),
      awayRating: Math.round(awayTeam.rating || 80),
      homeAdvantage: !neutral,
      homeCountry: homeTeam.country || homeTeam.nation || '',
      awayCountry: awayTeam.country || awayTeam.nation || '',
      homeRegion: homeTeam.continent || homeTeam.region || '',
      awayRegion: awayTeam.continent || awayTeam.region || '',
      homeFormation: getClubFormation(homeTeam.name),
      awayFormation: getClubFormation(awayTeam.name),
      homeLogo: homeAssets.logo || DEFAULT_LOGO,
      awayLogo: awayAssets.logo || DEFAULT_LOGO,
      homeKit: homeAssets.kit || '',
      awayKit: awayAssets.kit || '',
      returnUrl: buildReturnUrl(def && def.id, roundIdx)
    };
    if (neutral){
      base.home_edge_lock = 'neutral';
      base.neutral = true;
    }
    if (window.MS && typeof MS.getSimSettings === 'function'){
      base.simSettings = MS.getSimSettings();
    }
    return base;
  }

  function saveRoundSimQueue(batch){
    const payload = JSON.stringify(batch || {});
    try{ localStorage.setItem(ROUND_SIM_QUEUE_KEY, payload); }catch(_err){}
    try{ sessionStorage.setItem(ROUND_SIM_QUEUE_KEY, payload); }catch(_err){}
  }

  function clearRoundSimQueue(){
    try{ localStorage.removeItem(ROUND_SIM_QUEUE_KEY); }catch(_err){}
    try{ sessionStorage.removeItem(ROUND_SIM_QUEUE_KEY); }catch(_err){}
  }

  function launchRoundSimBatch(batch){
    if (!batch || !batch.items || !batch.items.length) return;
    const current = batch.items[batch.nextIndex];
    if (!current){
      clearRoundSimQueue();
      return;
    }
    const payload = Object.assign({}, current, {
      batchId: batch.id,
      autoQuickSim: true
    });
    if (window.MS && typeof MS.goToLiveMatch === 'function'){
      MS.goToLiveMatch(payload);
    } else {
      console.warn('Live match navigation unavailable');
    }
  }

  function startRoundLiveSim(roundIdx, def, teams, fixtures, mode){
    const round = fixtures[roundIdx] || [];
    const pendingPayloads = round
      .filter(m=>m && !m.played)
      .map(m=>buildLivePayload(m, roundIdx, def, teams, mode))
      .filter(Boolean);
    if (!pendingPayloads.length){
      alert(t('All matches in this round are already complete.'));
      return;
    }
    const batch = {
      id: `round_${Date.now().toString(36)}`,
      items: pendingPayloads,
      nextIndex: 0,
      returnUrl: buildReturnUrl(def && def.id, roundIdx),
      mode: 'super_league',
      competitionId: def && def.id ? def.id : '',
      roundLabel: (() => {
        const modeCfg = MODE_OPTIONS[mode] || MODE_OPTIONS.full;
        const totalRounds = teams.length > 1 ? (teams.length - 1) * (modeCfg.roundsMultiplier || 1) : 0;
        return formatRoundLabel(roundIdx, totalRounds);
      })()
    };
    saveRoundSimQueue(batch);
    launchRoundSimBatch(batch);
  }

  function headToHeadScore(aId, bId, fixtures) {
    let ptsA = 0, ptsB = 0, gdA = 0;
    fixtures.forEach(round => {
      round.forEach(m => {
        if (!m.played) return;
        if (m.home === aId && m.away === bId) {
          const ha = m.homeGoals, aa = m.awayGoals;
          gdA += ha - aa;
          if (ha > aa) ptsA += 3; else if (ha < aa) ptsB += 3; else { ptsA++; ptsB++; }
        }
        if (m.home === bId && m.away === aId) {
          const hb = m.homeGoals, ab = m.awayGoals;
          gdA += ab - hb; // from A perspective
          if (hb > ab) ptsB += 3; else if (hb < ab) ptsA += 3; else { ptsA++; ptsB++; }
        }
      });
    });
    return { ptsA, ptsB, gdA };
  }

  function computeStandings(fixtures, teams) {
    const table = {};
    teams.forEach(t => {
      table[t.id] = { team: t.name, id: t.id, mp: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
    });
    fixtures.forEach(r => r.forEach(m => {
      if (!m.played) return;
      const H = table[m.home], A = table[m.away];
      H.mp++; A.mp++;
      H.gf += m.homeGoals; H.ga += m.awayGoals;
      A.gf += m.awayGoals; A.ga += m.homeGoals;
      if (m.homeGoals > m.awayGoals) { H.w++; A.l++; H.pts += 3; }
      else if (m.homeGoals < m.awayGoals) { A.w++; H.l++; A.pts += 3; }
      else { H.d++; A.d++; H.pts++; A.pts++; }
    }));
    const arr = Object.values(table).map(v => ({ ...v, gd: v.gf - v.ga }));
    arr.sort((a, b) => {
      return (
        b.pts - a.pts ||
        b.gd - a.gd ||
        b.gf - a.gf ||
        (() => {
          const hh = headToHeadScore(a.id, b.id, fixtures);
          return (hh.ptsB - hh.ptsA) || (hh.gdA ? (hh.gdA > 0 ? -1 : 1) : 0);
        })() ||
        a.team.localeCompare(b.team)
      );
    });
    return arr;
  }

  function formatRoundLabel(roundIdx, total) {
    return `${t('Matchday')} ${roundIdx + 1} ${t('of')} ${total}`;
  }

  function createModule(def) {
    const teams = buildTeams(def);
    const originalTeams = JSON.parse(JSON.stringify(teams));
    const root = document.createElement('section');
    root.className = 'card sl-league';
    root.id = `sl-${def.id}`;
    root.innerHTML = `
      <div class="sl-header">
        <div>
          <p class="eyebrow" data-i18n="${def.name}">${t(def.name)}</p>
          <h3 class="sl-title">${t(def.name)} • ${t('Standings & Fixtures')}</h3>
        </div>
        <div class="sl-controls-top">
          <button type="button" class="btn btn-primary sl-lock" data-i18n="Lock season">${t('Lock season')}</button>
          <button type="button" class="btn btn-outline sl-god" data-i18n="God Mode">${t('God Mode')}</button>
          <button type="button" class="btn btn-outline sl-reset" data-i18n="Reset">${t('Reset')}</button>
          <button type="button" class="btn btn-outline sl-next-season" data-i18n="Start next season">${t('Start next season')}</button>
          <label class="sl-mode">
            <span data-i18n="Season">${t('Season')}</span>
            <select class="sl-mode-select">
              <option value="full" data-i18n="Full Season (38, home/away)">${t('Full Season (38, home/away)')}</option>
              <option value="fast" data-i18n="Fast Season (19, neutral)">${t('Fast Season (19, neutral)')}</option>
            </select>
          </label>
        </div>
      </div>
      <p class="muted sl-god-note sl-global-god-note"></p>
      <div class="sl-body">
        <div class="sl-fixtures">
          <div class="sl-fixtures-head">
            <h4 data-i18n="Fixtures">${t('Fixtures')}</h4>
            <span class="muted sl-round-label"></span>
          </div>
          <div class="sl-fixtures-controls">
            <label>
              <span data-i18n="Matchday">${t('Matchday')}</span>
              <select class="sl-round-select"></select>
            </label>
            <button type="button" class="btn btn-primary sl-sim-round" data-i18n="Simulate matchday">${t('Simulate matchday')}</button>
            <button type="button" class="btn btn-outline sl-sim-season" data-i18n="Simulate full season">${t('Simulate full season')}</button>
          </div>
          <div class="sl-round-status muted"></div>
          <div class="sl-fixture-list"></div>
        </div>
          <div class="sl-standings">
          <div class="sl-standings-head">
            <h4 data-i18n="Standings">${t('Standings')}</h4>
            <span class="muted" data-i18n="Live after each sim">${t('Live after each sim')}</span>
          </div>
          <div class="sl-god-panel" hidden>
            <h5 data-i18n="God Mode (pre-season)">${t('God Mode (pre-season)')}</h5>
            <p data-i18n="Swap any two clubs before the first match. Premium required.">${t('Swap any two clubs before the first match. Premium required.')}</p>
            <p class="muted sl-god-note">${godModePremiumNote()}</p>
            <div class="sl-god-actions">
              <div class="sl-god-field">
                <label data-i18n="From this tier">${t('From this tier')}</label>
                <input class="sl-god-a" type="search" placeholder="${t('Search tier club')}" list="sl-god-a-${def.id}">
                <datalist id="sl-god-a-${def.id}" class="sl-god-a-list"></datalist>
              </div>
              <div class="sl-god-field">
                <label data-i18n="Replace with (all clubs)">${t('Replace with (all clubs)')}</label>
                <input class="sl-god-b" type="search" placeholder="${t('Search any club')}" list="sl-god-b-${def.id}">
                <datalist id="sl-god-b-${def.id}" class="sl-god-b-list"></datalist>
              </div>
              <button type="button" class="sl-god-swap" data-i18n="Swap clubs">${t('Swap clubs')}</button>
              <button type="button" class="sl-god-reset" data-i18n="Reset swaps">${t('Reset swaps')}</button>
            </div>
          </div>
          <table class="sl-table">
            <thead>
              <tr>
                <th>#</th><th style="text-align:left;" data-i18n="Club">${t('Club')}</th><th>MP</th><th>W</th><th>D</th><th>L</th><th>GF</th><th>GA</th><th>GD</th><th>Pts</th>
              </tr>
            </thead>
            <tbody class="sl-table-body"></tbody>
          </table>
          <div class="sl-legend">
            ${def.id === 'tier1' ? `<span><span class="swatch swatch-stay"></span>${t('Champion')}</span>` : `<span><span class="swatch swatch-promote"></span>${t('Top 4 promoted')}</span>`}
            ${def.id === 'tier5' ? '' : `<span><span class="swatch swatch-releg"></span>${t('Bottom 4 relegated')}</span>`}
          </div>
          <div class="sl-leaders">
            <div class="fixtures-header" style="margin-top:8px;">
              <h4>${t('League Statistics')}</h4>
              <span class="leaderboard-meta">${t('Live sim goals & assists')}</span>
            </div>
            <div class="leaderboard-grid">
              <div class="leaderboard-card">
                <h4>${t('Top scorers')}</h4>
                <div class="sl-leader-scorers"></div>
              </div>
              <div class="leaderboard-card">
                <h4>${t('Top assisters')}</h4>
                <div class="sl-leader-assisters"></div>
              </div>
            </div>
            <p class="muted small sl-leader-hint">${t('Sim matches with the live engine to track player stats.')}</p>
          </div>
        </div>
      </div>
    `;

    const state = {
      mode: 'full',
      teams,
      fixtures: [],
      currentRound: 0,
      locked: isGlobalLockEnabled(),
      storageKey: `sls_${def.id}_v2`
    };

    function clampRoundIndex(idx){
      const total = expectedRounds();
      const max = total > 0 ? total - 1 : 0;
      const num = Number(idx);
      if (!Number.isFinite(num)) return Math.min(state.currentRound, max);
      return Math.min(Math.max(0, num), max);
    }

    function setRoundIndex(idx, opts = {}){
      const next = clampRoundIndex(idx);
      state.currentRound = next;
      const roundSelect = root.querySelector('.sl-round-select');
      if (roundSelect) roundSelect.value = next;
      if (opts.render !== false) renderAll();
      if (opts.save !== false) save();
      return next;
    }

    function earliestIncompleteRound(){
      if (!Array.isArray(state.fixtures)) return null;
      const idx = state.fixtures.findIndex(round => Array.isArray(round) && round.some(m => m && !m.played));
      return idx === -1 ? null : idx;
    }

    function getRoundInfo(targetIdx){
      const roundIdx = clampRoundIndex(targetIdx);
      const round = state.fixtures[roundIdx] || null;
      const pending = round ? round.filter(m => m && !m.played) : [];
      return {
        roundIdx,
        round,
        pending,
        locked: state.locked,
        mode: state.mode,
        totalRounds: expectedRounds()
      };
    }

    function getRoundPayloads(targetIdx){
      const info = getRoundInfo(targetIdx);
      if (!info.round || !info.pending.length) return [];
      return info.pending
        .map(m => buildLivePayload(m, info.roundIdx, def, teams, state.mode))
        .filter(Boolean);
    }

    function quickSimRound(targetIdx, opts = {}) {
      const info = getRoundInfo(targetIdx);
      if (!info.round) return { ...info, simulated: 0 };
      if (!info.locked && !opts.ignoreLock){
        if (opts.alertOnLock) alert(t('Lock the season type before simulating.'));
        return { ...info, simulated: 0, blocked: true };
      }
      if (!info.pending.length){
        if (opts.alertIfNone) alert(t('All matches in this round are already complete.'));
        return { ...info, simulated: 0 };
      }
      info.pending.forEach(m => simulateMatch(m, teams, state.mode));
      if (opts.render !== false) renderAll();
      if (opts.save !== false) save();
      return { ...info, simulated: info.pending.length };
    }

    function findTeamIndex(name){
      const key = normalizeName(name);
      return teams.findIndex(t => normalizeName(t.name) === key);
    }

    function setTeamData(idx, payload){
      if (idx < 0 || idx >= teams.length) return false;
      if (!payload || !payload.name) return false;
      teams[idx].name = payload.name;
      teams[idx].short = shortName(payload.short || payload.name);
      teams[idx].rating = resolveRating(payload.rating, teams[idx].rating);
      return true;
    }

    function replaceTeamAt(idx, payload){
      if (!setTeamData(idx, payload)) return false;
      renderAll();
      save();
      return true;
    }

    function replaceTeamByName(name, payload){
      const idx = findTeamIndex(name);
      if (idx === -1) return false;
      return replaceTeamAt(idx, payload);
    }

    function getTeamSnapshot(idx){
      const t = teams[idx];
      return t ? {...t} : null;
    }

    function isSeasonComplete(){
      return state.fixtures.length > 0 && state.fixtures.every(r => r.every(m => m.played));
    }

    function expectedRounds() {
      return (teams.length - 1) * MODE_OPTIONS[state.mode].roundsMultiplier;
    }

    function hasMatchesPlayed() {
      return state.fixtures.some(r => r.some(m => m.played));
    }

    function save() {
      try {
        localStorage.setItem(state.storageKey, JSON.stringify({
          mode: state.mode,
          fixtures: state.fixtures,
          currentRound: state.currentRound,
          locked: state.locked,
          teams
        }));
      } catch (err) {}
    }

    function load() {
      try {
        const raw = localStorage.getItem(state.storageKey);
        if (!raw) return false;
        const parsed = JSON.parse(raw);
        if (!parsed || !Array.isArray(parsed.fixtures)) return false;
        const neededRounds = expectedRoundsForMode(parsed.mode || 'full');
        if (parsed.fixtures.length !== neededRounds) return false;
        state.mode = parsed.mode || 'full';
        state.fixtures = parsed.fixtures;
        state.currentRound = Math.min(parsed.currentRound || 0, state.fixtures.length - 1);
        state.locked = !!parsed.locked || isGlobalLockEnabled();
        if (parsed.teams && Array.isArray(parsed.teams) && parsed.teams.length === teams.length) {
          parsed.teams.forEach((t, idx) => {
            if (!teams[idx]) return;
            teams[idx].name = t.name;
            teams[idx].short = t.short;
            teams[idx].rating = t.rating;
          });
        }
        return true;
      } catch (err) { return false; }
    }

    function expectedRoundsForMode(mode) {
      const opt = MODE_OPTIONS[mode] || MODE_OPTIONS.full;
      return (teams.length - 1) * opt.roundsMultiplier;
    }

    function regenerate(mode = state.mode) {
      state.mode = mode;
      state.fixtures = createSchedule(teams.map(t => t.id), mode);
      state.currentRound = 0;
      state.locked = isGlobalLockEnabled();
      buildRoundSelect();
      renderAll();
      save();
    }

    function resetTeams(newTeamList){
      if (!Array.isArray(newTeamList) || !newTeamList.length) return;
      const normalized = newTeamList.map((t, idx)=>({
        id: idx,
        name: t.name,
        short: shortName(t.name),
        rating: resolveRating(t.rating, ratingFor(t.name, Math.max(68, Math.round(def.baseRating - idx * 0.6))))
      }));
      teams.splice(0, teams.length, ...normalized);
      originalTeams.splice(0, originalTeams.length, ...normalized.map(t=>({...t})));
      regenerate(state.mode);
    }

    function resetToSeasonOne(){
      const base = buildTeams(def);
      teams.splice(0, teams.length, ...base);
      originalTeams.splice(0, originalTeams.length, ...base.map(t=>({...t})));
      state.mode = 'full';
      state.locked = false;
      state.currentRound = 0;
      state.fixtures = createSchedule(teams.map(t => t.id), state.mode);
      buildRoundSelect();
      renderAll();
      save();
    }

    function buildRoundSelect() {
      const sel = root.querySelector('.sl-round-select');
      if (!sel) return;
      sel.innerHTML = '';
      const total = expectedRounds();
      for (let i = 0; i < total; i++) {
        const opt = document.createElement('option');
        opt.value = i;
        opt.textContent = `${t('Matchday')} ${i + 1}`;
        sel.appendChild(opt);
      }
      sel.value = state.currentRound;
    }

    function renderFixtures() {
      const list = root.querySelector('.sl-fixture-list');
      const lbl = root.querySelector('.sl-round-label');
      const status = root.querySelector('.sl-round-status');
      const round = state.fixtures[state.currentRound] || [];
      const totalRounds = expectedRounds();
      if (lbl) lbl.textContent = formatRoundLabel(state.currentRound, totalRounds);
      const playedCount = round.filter(m => m.played).length;
      if (status) {
        const completedLabel = t('Completed');
        const pendingLabel = t('pending');
        const playedLabel = t('played');
        const lockedLabel = t('Season locked');
        const statusText = playedCount === round.length
          ? completedLabel
          : `${round.length - playedCount} ${pendingLabel} • ${playedCount} ${playedLabel}`;
        status.innerHTML = `<span class="status-pill"><span class="dot ${playedCount === round.length ? '' : 'pending'}"></span>${statusText}${state.locked ? ` • ${lockedLabel}` : ''}</span>`;
      }
      list.innerHTML = round.map((m, idx) => {
        const home = teams[m.home];
        const away = teams[m.away];
        const homeAssets = getAssets(home.name);
        const awayAssets = getAssets(away.name);
        const score = m.played ? `${m.homeGoals} - ${m.awayGoals}` : '- : -';
        const logoAttrs = `class="fixture-logo" onerror="this.onerror=null;this.src='${DEFAULT_LOGO}'"`;
        const homeLink = renderTeamLink(home.name,{logo:homeAssets.logo,logoAttrs,logoLast:true});
        const awayLink = renderTeamLink(away.name,{logo:awayAssets.logo,logoAttrs});
        return `
          <div class="sl-fixture-row ${m.played ? 'played' : ''}">
            <div class="fixture-side home" style="display:flex;align-items:center;gap:8px;flex-direction:row;justify-content:flex-start;">
              ${homeLink}
            </div>
            <div class="fixture-score">${score}</div>
            <div class="fixture-side away" style="display:flex;align-items:center;gap:8px;flex-direction:row;justify-content:flex-end;">
              ${awayLink}
            </div>
            <div class="fixture-actions">
              <button class="btn-sim" data-i="${idx}">${m.played ? t('Re-sim') : t('Sim')}</button>
            </div>
          </div>
        `;
      }).join('');
    }

    function renderTable() {
      const body = root.querySelector('.sl-table-body');
      const standings = computeStandings(state.fixtures, teams);
      buildGodSelects();
      body.innerHTML = standings.map((row, idx) => {
        let posClass = '';
        if (def.id === 'tier1') {
          if (idx === 0) posClass = 'pos-champion';
          else if (idx >= standings.length - 4) posClass = 'pos-releg';
        } else {
          if (idx < 4) posClass = 'pos-promote';
          if (idx >= standings.length - 4) posClass = 'pos-releg';
        }
        const assets = getAssets(row.team);
        const teamCell = renderTeamLink(row.team,{
          logo: assets.logo,
          logoAttrs: `class="standings-logo" onerror="this.onerror=null;this.src='${DEFAULT_LOGO}'"`,
          nameClass: 'club-name',
          linkClass: 'club-link'
        });
        return `
          <tr class="${posClass}">
            <td>${idx + 1}</td>
            <td class="club-cell">${teamCell}</td>
            <td>${row.mp}</td><td>${row.w}</td><td>${row.d}</td><td>${row.l}</td>
            <td>${row.gf}</td><td>${row.ga}</td><td>${row.gd}</td><td>${row.pts}</td>
          </tr>
        `;
      }).join('');
    }

    function renderLeaderList(rows){
      if (!rows || !rows.length){
        return `<div class="muted small">${t('No goal data yet.')}</div>`;
      }
      return rows.map(row=>{
        const name = escapeHtml(row.name || 'Player');
        const team = row.team ? `<span class="leaderboard-team">${escapeHtml(row.team)}</span>` : '';
        const val = escapeHtml(String(row.value || 0));
        return `<div class="leaderboard-row"><div><span class="leaderboard-name">${name}</span>${team}</div><span>${val}</span></div>`;
      }).join('');
    }

    function renderLeaders(){
      if (!window.MS || typeof MS.getCompetitionLeaderboards !== 'function') return;
      const data = MS.getCompetitionLeaderboards({
        mode: 'super_league',
        competitionName: def && def.name ? def.name : 'Super League',
        limit: 8
      }) || { goals: [], assists: [] };
      const scorersEl = root.querySelector('.sl-leader-scorers');
      const assistersEl = root.querySelector('.sl-leader-assisters');
      const hintEl = root.querySelector('.sl-leader-hint');
      if (scorersEl) scorersEl.innerHTML = renderLeaderList(data.goals);
      if (assistersEl) assistersEl.innerHTML = renderLeaderList(data.assists);
      if (hintEl){
        const hasData = (data.goals && data.goals.length) || (data.assists && data.assists.length);
        hintEl.textContent = hasData
          ? t('Updated from saved live simulations.')
          : t('Run live simulations to populate scorers and assisters.');
      }
    }

    function renderAll() {
      if (isGlobalLockEnabled() && !state.locked) {
        state.locked = true;
      }
      renderFixtures();
      renderTable();
      renderLeaders();
      const modeSelect = root.querySelector('.sl-mode-select');
      const lockBtn = root.querySelector('.sl-lock');
      const godBtn = root.querySelector('.sl-god');
      const godPanel = root.querySelector('.sl-god-panel');
      const simRoundBtn = root.querySelector('.sl-sim-round');
      const simSeasonBtn = root.querySelector('.sl-sim-season');
      const userType = getUserType();
      if (modeSelect) modeSelect.disabled = state.locked || hasMatchesPlayed();
      if (lockBtn) lockBtn.disabled = state.locked;
      if (godBtn) {
        const disabled = hasMatchesPlayed();
        godBtn.disabled = disabled;
        godBtn.textContent = disabled ? t('God Mode (locked)') : t('God Mode');
      }
      if (simRoundBtn) {
        const earliest = earliestIncompleteRound();
        const lockFuture = earliest !== null && state.currentRound > earliest;
        simRoundBtn.disabled = !!lockFuture;
        simRoundBtn.title = lockFuture ? t('Finish previous matchdays before simulating this round.') : '';
      }
      if (simSeasonBtn) simSeasonBtn.disabled = false;
      if (godPanel) godPanel.hidden = true;
    }

    function applyLanguage(){
      const eyebrow = root.querySelector('.eyebrow');
      const title = root.querySelector('.sl-title');
      const meta = root.querySelector('.sl-meta');
      const lockBtn = root.querySelector('.sl-lock');
      const godBtn = root.querySelector('.sl-god');
      const resetBtn = root.querySelector('.sl-reset');
      const nextSeasonBtn = root.querySelector('.sl-next-season');
      const modeLabel = root.querySelector('.sl-mode span');
      const modeSelect = root.querySelector('.sl-mode-select');
      const fixturesHead = root.querySelector('.sl-fixtures h4');
      const matchdayLabel = root.querySelector('.sl-fixtures-controls span');
      const simRoundBtn = root.querySelector('.sl-sim-round');
      const simSeasonBtn = root.querySelector('.sl-sim-season');
      const standingsHead = root.querySelector('.sl-standings h4');
      const standingsNote = root.querySelector('.sl-standings .muted');
      const statsHeader = root.querySelector('.sl-leaders .fixtures-header h4');
      const statsMeta = root.querySelector('.sl-leaders .leaderboard-meta');
      const statCards = root.querySelectorAll('.sl-leaders .leaderboard-card h4');
      const statsHint = root.querySelector('.sl-leader-hint');
      const godTitle = root.querySelector('.sl-god-panel h5');
      const godDesc = root.querySelector('.sl-god-panel p');
      const godNote = root.querySelector('.sl-god-note');
      const globalGodNote = root.querySelector('.sl-global-god-note');
      const fromLabel = root.querySelector('.sl-god-field label');
      const fromInput = root.querySelector('.sl-god-a');
      const replaceLabel = root.querySelectorAll('.sl-god-field label')[1];
      const replaceInput = root.querySelector('.sl-god-b');
      const swapBtn = root.querySelector('.sl-god-swap');
      const resetSwapBtn = root.querySelector('.sl-god-reset');
      if (eyebrow) eyebrow.textContent = t(def.name);
      if (title) title.textContent = `${t(def.name)} • ${t('Standings & Fixtures')}`;
      if (meta) meta.textContent = `↑ ${t(def.promo)} · ↓ ${t(def.relegate)}`;
      if (lockBtn) lockBtn.textContent = t('Lock season');
      if (godBtn) godBtn.textContent = hasMatchesPlayed() ? t('God Mode (locked)') : t('God Mode');
      if (resetBtn) resetBtn.textContent = t('Reset');
      if (nextSeasonBtn) nextSeasonBtn.textContent = t('Start next season');
      if (modeLabel) modeLabel.textContent = t('Season');
      if (modeSelect) {
        const fullOpt = modeSelect.querySelector('option[value="full"]');
        const fastOpt = modeSelect.querySelector('option[value="fast"]');
        if (fullOpt) fullOpt.textContent = t('Full Season (38, home/away)');
        if (fastOpt) fastOpt.textContent = t('Fast Season (19, neutral)');
      }
      if (fixturesHead) fixturesHead.textContent = t('Fixtures');
      if (matchdayLabel) matchdayLabel.textContent = t('Matchday');
      if (simRoundBtn) simRoundBtn.textContent = t('Simulate matchday');
      if (simSeasonBtn) simSeasonBtn.textContent = t('Simulate full season');
      if (standingsHead) standingsHead.textContent = t('Standings');
      if (standingsNote) standingsNote.textContent = t('Live after each sim');
      if (statsHeader) statsHeader.textContent = t('League Statistics');
      if (statsMeta) statsMeta.textContent = t('Live sim goals & assists');
      if (statCards && statCards[0]) statCards[0].textContent = t('Top scorers');
      if (statCards && statCards[1]) statCards[1].textContent = t('Top assisters');
      if (statsHint) statsHint.textContent = t('Sim matches with the live engine to track player stats.');
      if (godTitle) godTitle.textContent = t('God Mode (pre-season)');
      if (godDesc) godDesc.textContent = t('Swap any two clubs before the first match. Premium required.');
      if (godNote) godNote.textContent = godModePremiumNote();
      if (globalGodNote) globalGodNote.textContent = godModePremiumNote();
      if (fromLabel) fromLabel.textContent = t('From this tier');
      if (fromInput) fromInput.setAttribute('placeholder', t('Search tier club'));
      if (replaceLabel) replaceLabel.textContent = t('Replace with (all clubs)');
      if (replaceInput) replaceInput.setAttribute('placeholder', t('Search any club'));
      if (swapBtn) swapBtn.textContent = t('Swap clubs');
      if (resetSwapBtn) resetSwapBtn.textContent = t('Reset swaps');
      buildRoundSelect();
      renderAll();
    }

    function simulateRound() {
      const earliest = earliestIncompleteRound();
      if (earliest !== null && state.currentRound > earliest){
        alert(t('Finish previous matchdays before simulating this round.'));
        setRoundIndex(earliest);
        return;
      }
      simulateMatchdayAcrossTiers(state.currentRound, def.id);
    }

    function simulateSeason() {
      if (!requireRegistered(t('simulate a full season'))) return;
      if (!requirePremium(t('simulate a full season'))) return;
      if (!state.locked) { alert(t('Lock the season type before simulating.')); return; }
      state.fixtures.forEach(round => {
        if (!round) return;
        round.forEach(m => {
          if (!m.played) simulateMatch(m, teams, state.mode);
        });
      });
      state.currentRound = state.fixtures.length ? state.fixtures.length - 1 : 0;
      const roundSelect = root.querySelector('.sl-round-select');
      if (roundSelect) roundSelect.value = state.currentRound;
      renderAll();
      save();
    }

    function simulateSingle(index) {
      const round = state.fixtures[state.currentRound];
      if (!round || !round[index]) return;
      const earliest = earliestIncompleteRound();
      if (earliest !== null && state.currentRound > earliest){
        alert(t('Finish previous matchdays before simulating this round.'));
        setRoundIndex(earliest);
        return;
      }
      if (!state.locked){
        alert(seasonLockMessage());
        return;
      }
      if (!requireRegistered(t('simulate a match'))) return;
      const match = round[index];
      const home = teams[match.home];
      const away = teams[match.away];
      if (!home || !away) return;
      const userType = getUserType();
      if (match.played && userType !== 'premium'){
        alert(t('Premium users only.'));
        return;
      }
      const livePayload = buildLivePayload(match, state.currentRound, def, teams, state.mode);
      if (livePayload && window.MS && typeof MS.goToLiveMatch === 'function'){
        MS.goToLiveMatch(livePayload);
      } else {
        const params = new URLSearchParams();
        params.set('home', home.name);
        params.set('away', away.name);
        params.set('return', buildReturnUrl(def && def.id, state.currentRound));
        params.set('mode', 'super_league');
        params.set('round', formatRoundLabel(state.currentRound, expectedRounds()));
        params.set('competition', `${def.name} (${t('Super League')})`);
        if (state.mode === 'fast'){
          params.set('home_edge_lock', 'neutral');
          params.set('neutral', '1');
        } else {
          params.set('home_edge_lock', 'full');
        }
        window.location.href = `quick_match.html?${params.toString()}`;
      }
    }

    function buildGodSelects(){
      const aInput = root.querySelector('.sl-god-a');
      const bInput = root.querySelector('.sl-god-b');
      const aList = root.querySelector('.sl-god-a-list');
      const bList = root.querySelector('.sl-god-b-list');
      if (!aInput || !bInput || !aList || !bList) return;
      const setOpts = (listEl, pool)=>{
        const seen=new Set();
        listEl.innerHTML = pool.map(t=>{
          const key=normalizeName(t.name);
          if(seen.has(key)) return '';
          seen.add(key);
          return `<option value="${t.name}"></option>`;
        }).join('');
      };
      setOpts(aList, teams);
      ensureTeamPool().then(pool=>{
        if (pool && pool.length) setOpts(bList, pool);
      }).catch(()=>{});
    }

    function attachEvents() {
      const roundSelect = root.querySelector('.sl-round-select');
      const simRoundBtn = root.querySelector('.sl-sim-round');
      const simSeasonBtn = root.querySelector('.sl-sim-season');
      const modeSelect = root.querySelector('.sl-mode-select');
      const lockBtn = root.querySelector('.sl-lock');
      const nextSeasonBtn = root.querySelector('.sl-next-season');
      const godBtn = root.querySelector('.sl-god');
      const resetBtn = root.querySelector('.sl-reset');
      const fixtureList = root.querySelector('.sl-fixture-list');
      const godReset = root.querySelector('.sl-god-reset');

      if (roundSelect) {
        roundSelect.addEventListener('change', (e) => {
          setRoundIndex(parseInt(e.target.value, 10) || 0);
        });
      }

      if (simRoundBtn) simRoundBtn.addEventListener('click', simulateRound);
      if (simSeasonBtn) simSeasonBtn.addEventListener('click', simulateSeason);
      if (nextSeasonBtn) nextSeasonBtn.addEventListener('click', advanceSeason);

      if (modeSelect) {
        modeSelect.addEventListener('change', (e) => {
          const mode = e.target.value === 'fast' ? 'fast' : 'full';
          regenerate(mode);
          modeSelect.value = mode;
        });
      }

      if (lockBtn) {
        lockBtn.addEventListener('click', () => {
          state.locked = true;
          setGlobalLockEnabled(true);
          window.dispatchEvent(new CustomEvent(GLOBAL_LOCK_EVENT));
          renderAll();
          save();
        });
      }

      if (godBtn) {
        godBtn.addEventListener('click', () => {
          if (hasMatchesPlayed()) { alert(t('God Mode disabled after season starts.')); return; }
          const type = getUserType();
          if (type !== 'premium') { alert(t('Premium required: upgrade to use God Mode.')); return; }
          const panel = root.querySelector('.sl-god-panel');
          if (panel) {
            panel.hidden = !panel.hidden;
            buildGodSelects();
            ensureTeamPool();
          }
        });
      }

      const godSwap = root.querySelector('.sl-god-swap');
      if (godSwap) {
        godSwap.addEventListener('click', () => {
          if (hasMatchesPlayed()) { alert(t('God Mode disabled after season starts.')); return; }
          const type = getUserType();
          if (type !== 'premium') { alert(t('Premium required: upgrade to use God Mode.')); return; }
          const aSel = root.querySelector('.sl-god-a');
          const bSel = root.querySelector('.sl-god-b');
          if (!aSel || !bSel) return;
          const aName = (aSel.value||'').trim();
          const bName = (bSel.value||'').trim();
          if (!aName || !bName || aName.toLowerCase() === bName.toLowerCase()) { alert(t('Choose two different clubs.')); return; }
          const ia = findTeamIndex(aName);
          const ib = findTeamIndex(bName);

          const resolveClub = (name)=>{
            const key=normalizeName(name);
            if (TEAM_POOL.map && TEAM_POOL.map[key]) return TEAM_POOL.map[key];
            if (window.MS && typeof MS.getTeamByName==="function"){
              const found=MS.getTeamByName(name);
              if(found) return { name: found.name || name, rating: Math.round(found.rating||80), country:(found.country||'').toLowerCase() };
            }
            return { name, rating:80, country:'' };
          };

          if (ia===-1) { alert(t('Pick a club from this tier in the first box.')); return; }
          const outgoing = getTeamSnapshot(ia);
          if (!outgoing) { alert(t('Pick a club from this tier in the first box.')); return; }
          const crossTierSlot = ib === -1 ? findTeamSlotAcrossModules(bName, def.id) : null;
          const incoming = (() => {
            if (ib !== -1) return getTeamSnapshot(ib);
            if (crossTierSlot && crossTierSlot.snapshot) return {...crossTierSlot.snapshot};
            const resolved = resolveClub(bName);
            return { name: resolved.name, short: shortName(resolved.name), rating: resolved.rating };
          })();

          if (!incoming || !incoming.name) { alert(t('Choose two different clubs.')); return; }

          setTeamData(ia, incoming);

          if (ib !== -1){
            setTeamData(ib, outgoing);
          } else if (crossTierSlot && crossTierSlot.mod && typeof crossTierSlot.mod.replaceTeamAt === 'function'){
            crossTierSlot.mod.replaceTeamAt(crossTierSlot.index, outgoing);
          }
          buildGodSelects();
          renderAll();
          save();
        });
      }

      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          const ok = confirm(t('Reset all Super League seasons, clear history, and restore Season 1 teams?'));
          if (!ok) return;
          resetAllSeasons();
        });
      }

      if (fixtureList) {
        fixtureList.addEventListener('click', (e) => {
          const btn = e.target.closest('.btn-sim');
          if (!btn) return;
          const idx = parseInt(btn.dataset.i, 10);
          simulateSingle(idx);
        });
      }

      if (godReset) {
        godReset.addEventListener('click', () => {
          if (hasMatchesPlayed()) { alert(t('Cannot reset swaps after matches have started.')); return; }
          const type = getUserType();
          if (type !== 'premium') { alert(t('Premium required to reset swaps.')); return; }
          teams.splice(0, teams.length, ...originalTeams.map(t=>({...t})));
          regenerate(state.mode);
        });
      }
    }

    window.addEventListener(GLOBAL_LOCK_EVENT, () => {
      if (!state.locked) {
        state.locked = true;
        renderAll();
        save();
      }
    });

    // init
    buildRoundSelect();
    if (!load()) {
      regenerate('full');
    } else {
      const modeSelect = root.querySelector('.sl-mode-select');
      if (modeSelect) modeSelect.value = state.mode;
      buildRoundSelect();
      renderAll();
    }
    attachEvents();
    if (window.MSI18N && typeof MSI18N.subscribe === 'function') {
      MSI18N.subscribe(() => {
        applyLanguage();
      });
    }
    const api = {
      id: def.id,
      name: def.name,
      root,
      setRound: (idx, opts)=>setRoundIndex(idx, opts),
      getRoundInfo: (idx)=>getRoundInfo(idx),
      getRoundPayloads: (idx)=>getRoundPayloads(idx),
      quickSimRound: (idx, opts)=>quickSimRound(idx, opts),
      getStandings: () => computeStandings(state.fixtures, teams),
      isComplete: () => isSeasonComplete(),
      getTeams: () => teams.map(t=>({...t})),
      getTeamSnapshot,
      findTeamIndex,
      replaceTeamAt,
      replaceTeamByName,
      resetTeams,
      resetToSeasonOne,
      applyExternalResult: (result)=>{
        if (!result) return false;
        const homeKey = normalizeName(result.homeTeam);
        const awayKey = normalizeName(result.awayTeam);
        let applied = false;
        state.fixtures.forEach(round=>{
          if (!round || applied) return;
          round.forEach(match=>{
            if (applied || !match) return;
            const h = teams[match.home];
            const a = teams[match.away];
            if (!h || !a) return;
            if (normalizeName(h.name) === homeKey && normalizeName(a.name) === awayKey){
              match.homeGoals = Number.isFinite(result.homeScore) ? result.homeScore : (match.homeGoals||0);
              match.awayGoals = Number.isFinite(result.awayScore) ? result.awayScore : (match.awayGoals||0);
              match.played = true;
              applied = true;
            }
          });
        });
        if (applied){
          renderAll();
          save();
        }
        return applied;
      }
    };
    MODULE_REGISTRY[def.id] = api;
    root.__sls = api;
    return root;
  }

  async function init() {
    const host = document.getElementById('sl-tier-modules');
    const picker = document.getElementById('sl-tier-select');
    if (!host) return;
    TIERS.forEach(def=>{
      if (!MODULE_REGISTRY[def.id]) createModule(def);
    });
    const modules = MODULE_REGISTRY;

    function applyPendingResults(){
      const entries = loadGenericResults();
      if (!entries || !entries.length) return;
      const remaining = [];
      entries.forEach(entry=>{
        const payload = entry && entry.payload;
        if (!payload || payload.mode !== 'super_league'){
          remaining.push(entry);
          return;
        }
        const compName = (payload.competitionName || '').toLowerCase();
        const matchObj = {
          homeTeam: payload.homeTeam,
          awayTeam: payload.awayTeam,
          homeScore: entry.homeScore,
          awayScore: entry.awayScore
        };
        let applied = false;
        TIERS.forEach(def=>{
          if (applied) return;
          if (compName && !compName.includes(def.name.toLowerCase())) return;
          const mod = modules[def.id];
          if (mod && typeof mod.applyExternalResult === 'function'){
            applied = mod.applyExternalResult(matchObj);
          }
        });
        if (!applied){
          remaining.push(entry);
        }
      });
      if (remaining.length !== entries.length){
        saveGenericResults(remaining);
      }
    }

    function showTier(id) {
      const def = TIERS.find(t => t.id === id) || TIERS[0];
      const mod = modules[def.id];
      if (!mod || !mod.root) return;
      saveLastTierSelection(def.id);
      if (picker && picker.value !== def.id) picker.value = def.id;
      host.innerHTML = '';
      host.appendChild(mod.root);
    }

    const isValidTierId = (val)=>TIERS.some(t=>t.id === val);
    const initial = (() => {
      const fromUrl = getTierFromUrl();
      if (fromUrl && isValidTierId(fromUrl)) return fromUrl;
      const stored = loadLastTierSelection();
      if (stored && isValidTierId(stored)) return stored;
      if (picker && isValidTierId(picker.value)) return picker.value;
      return (TIERS[0] && TIERS[0].id) || 'tier1';
    })();
    try{
      const url = new URL(window.location.href);
      if (initial && url.searchParams.get('tier') !== initial){
        url.searchParams.set('tier', initial);
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      }
    }catch(_err){}
    showTier(initial);
    applyPendingResults();

    if (picker) {
      picker.addEventListener('change', e => {
        const tierId = e.target.value;
        if (isValidTierId(tierId)){
          saveLastTierSelection(tierId);
          try{
            const url = new URL(window.location.href);
            url.searchParams.set('tier', tierId);
            window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
          }catch(_err){}
          showTier(tierId);
        }
      });
    }
  }

  MS.SuperLeagueHistory = {
    loadHistory: loadHistoryList,
    saveHistory: saveHistoryList,
    addEntry: addHistoryEntry,
    getCurrentSeason: ()=> {
      const hist = loadHistoryList();
      return hist.length ? hist[hist.length - 1].season || 0 : 0;
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ()=>{
      init();
      initSubscribeShortcut();
    });
  } else {
    init();
    initSubscribeShortcut();
  }
})();
