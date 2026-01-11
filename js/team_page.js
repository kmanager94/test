// Team Page (replaces team modal) — FM-like club hub
(function(){
  const FORMATIONS = [
    'Default',
    '4-2-3-1 Wide',
    '4-4-2 (Flat)',
    '4-4-2 Diamond (Narrow)',
    '4-2-2-2',
    '4-3-3 Holding (DM)',
    '4-3-3 Attacking (with CAM)',
    '4-3-3 Narrow',
    '4-1-2-3 DM Wide',
    '4-2-3-1 Narrow (Double DM)',
    '4-1-4-1',
    '4-3-2-1',
    '4-2-4',
    '4-6-0',
    '3-5-2',
    '3-4-1-2',
    '3-1-4-2',
    '3-5-2 Wing-Backs',
    '3-4-3',
    '3-4-3 Narrow',
    '3-4-3 Diamond',
    '3-4-2-1',
    '3-2-2-3 (WM)',
    '3-3-3-1',
    '3-6-1',
    '5-3-2',
    '5-2-3',
    '5-4-1',
    '5-2-1-2',
    '5-1-3-1',
    '3-2-4-1',
    '2-3-5 (Pyramid)',
    '2-3-2-3 (WW)',
    '3-1-6 / 2-3-5 Hybrid'
  ];
  const POS_CODES = ['GK','RB','LB','CB','RWB','LWB','DM','CM','AM','RM','LM','RW','LW','SS','ST'];
  const ROLE_NORMALIZATION_MAP = {
    GOL: 'GK',
    POR: 'GK',
    GOALKEEPER: 'GK',
    GOALIE: 'GK',
    GK: 'GK',
    DC: 'CB',
    ZAG: 'CB',
    DFC: 'CB',
    CB: 'CB',
    'CENTRE BACK': 'CB',
    'CENTER BACK': 'CB',
    'CENTRE-BACK': 'CB',
    'CENTER-BACK': 'CB',
    'CENTREBACK': 'CB',
    'CENTERBACK': 'CB',
    LD: 'RB',
    LI: 'LB',
    DL: 'LB',
    LB: 'LB',
    DR: 'RB',
    RB: 'RB',
    RWB: 'RWB',
    LWB: 'LWB',
    'ALA D': 'RWB',
    'ALA E': 'LWB',
    'RIGHT BACK': 'RB',
    'LEFT BACK': 'LB',
    'RIGHT WING BACK': 'RWB',
    'LEFT WING BACK': 'LWB',
    DM: 'DM',
    DMC: 'DM',
    VOL: 'DM',
    MDC: 'DM',
    'DEFENSIVE MIDFIELD': 'DM',
    'DEFENSIVE MIDFIELDER': 'DM',
    MC: 'CM',
    'MC D': 'CM',
    'MC I': 'CM',
    CM: 'CM',
    'CENTRAL MIDFIELD': 'CM',
    'CENTRAL MIDFIELDER': 'CM',
    AMC: 'AM',
    AM: 'AM',
    MEI: 'AM',
    MP: 'AM',
    'ATTACKING MIDFIELD': 'AM',
    'ATTACKING MIDFIELDER': 'AM',
    MR: 'RW',
    RM: 'RW',
    RW: 'RW',
    PD: 'RW',
    ED: 'RW',
    'RIGHT WINGER': 'RW',
    ML: 'LW',
    LM: 'LW',
    LW: 'LW',
    PE: 'LW',
    EI: 'LW',
    'LEFT WINGER': 'LW',
    SS: 'SS',
    SA: 'SS',
    'SECOND STRIKER': 'SS',
    CF: 'ST',
    ST: 'ST',
    CA: 'ST',
    DCENTRO: 'ST',
    'CENTRE FORWARD': 'ST',
    'CENTRE-FORWARD': 'ST',
    'CENTER FORWARD': 'ST',
    'CENTER-FORWARD': 'ST',
    STRIKER: 'ST',
    FORWARD: 'ST',
    ATTACKER: 'ST'
  };
  const ROLE_LABELS = {
    en: {
      GK: 'Goalkeeper',
      CB: 'Center Back',
      RB: 'Right Back',
      LB: 'Left Back',
      RWB: 'Right Wing Back',
      LWB: 'Left Wing Back',
      DM: 'Defensive Midfielder',
      CM: 'Central Midfielder',
      AM: 'Attacking Midfielder',
      RW: 'Right Winger',
      LW: 'Left Winger',
      SS: 'Second Striker',
      ST: 'Striker'
    },
    'pt-BR': {
      GK: 'Goleiro',
      CB: 'Zagueiro',
      RB: 'Lateral Direito',
      LB: 'Lateral Esquerdo',
      RWB: 'Ala Direito',
      LWB: 'Ala Esquerdo',
      DM: 'Volante',
      CM: 'Meio-campista Central',
      AM: 'Meia Ofensivo',
      RW: 'Ponta Direita',
      LW: 'Ponta Esquerda',
      SS: 'Segundo Atacante',
      ST: 'Centroavante'
    },
    es: {
      GK: 'Portero',
      CB: 'Defensa Central',
      RB: 'Lateral Derecho',
      LB: 'Lateral Izquierdo',
      RWB: 'Carrilero Derecho',
      LWB: 'Carrilero Izquierdo',
      DM: 'Pivote',
      CM: 'Mediocampista Central',
      AM: 'Mediapunta',
      RW: 'Extremo Derecho',
      LW: 'Extremo Izquierdo',
      SS: 'Segundo Delantero',
      ST: 'Delantero Centro'
    }
  };

  function t(key, fallback){
    if (window.MSI18N && typeof window.MSI18N.translate === 'function'){
      return window.MSI18N.translate(key, fallback !== undefined ? fallback : key);
    }
    return fallback !== undefined ? fallback : key;
  }

  const CLUB_META_KEY = 'ms_club_meta_v1';
  const CLUB_TACTICS_KEY = 'ms_club_tactics_v1';
  const LAST_MATCH_CACHE_KEY = 'MS_LAST_MATCH_ENTRY_V1';
  const TEAM_MATCH_CACHE_KEY = 'MS_TEAM_MATCH_CACHE_V1';

  function normalizeCountryName(name){
    return String(name || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z]/g, '')
      .trim();
  }

  const COUNTRY_NAMES = [
    'Afghanistan','Albania','Algeria','Andorra','Angola','Antigua and Barbuda','Argentina','Armenia','Australia','Austria','Azerbaijan',
    'Bahamas','Bahrain','Bangladesh','Barbados','Belarus','Belgium','Belize','Benin','Bhutan','Bolivia','Bosnia and Herzegovina','Botswana','Brazil','Brunei','Bulgaria','Burkina Faso','Burundi',
    'Cambodia','Cameroon','Canada','Cape Verde','Central African Republic','Chad','Chile','China','Colombia','Comoros','Congo','Congo DR','Costa Rica','Cote dIvoire','Croatia','Cuba','Cyprus','Czech Republic',
    'Denmark','Djibouti','Dominica','Dominican Republic',
    'Ecuador','Egypt','El Salvador','Equatorial Guinea','Eritrea','Estonia','Eswatini','Ethiopia',
    'Fiji','Finland','France',
    'Gabon','Gambia','Georgia','Germany','Ghana','Greece','Grenada','Guatemala','Guinea','Guinea-Bissau','Guyana',
    'Haiti','Honduras','Hong Kong','Hungary',
    'Iceland','India','Indonesia','Iran','Iraq','Ireland','Israel','Italy',
    'Jamaica','Japan','Jordan',
    'Kazakhstan','Kenya','Kiribati','Kosovo','Kuwait','Kyrgyzstan',
    'Laos','Latvia','Lebanon','Lesotho','Liberia','Libya','Liechtenstein','Lithuania','Luxembourg',
    'Madagascar','Malawi','Malaysia','Maldives','Mali','Malta','Marshall Islands','Mauritania','Mauritius','Mexico','Micronesia','Moldova','Monaco','Mongolia','Montenegro','Morocco','Mozambique','Myanmar',
    'Namibia','Nauru','Nepal','Netherlands','New Zealand','Nicaragua','Niger','Nigeria','North Korea','North Macedonia','Norway',
    'Oman',
    'Pakistan','Palau','Palestine','Panama','Papua New Guinea','Paraguay','Peru','Philippines','Poland','Portugal',
    'Qatar',
    'Romania','Russia','Rwanda',
    'Saint Kitts and Nevis','Saint Lucia','Saint Vincent and the Grenadines','Samoa','San Marino','Sao Tome and Principe','Saudi Arabia','Senegal','Serbia','Seychelles','Sierra Leone','Singapore','Slovakia','Slovenia','Solomon Islands','Somalia','South Africa','South Korea','South Sudan','Spain','Sri Lanka','Sudan','Suriname','Sweden','Switzerland','Syria',
    'Taiwan','Tajikistan','Tanzania','Thailand','Togo','Tonga','Trinidad and Tobago','Tunisia','Turkey','Turkmenistan','Tuvalu',
    'Uganda','Ukraine','United Arab Emirates','United Kingdom','United States','United States of America','Uruguay','Uzbekistan',
    'Vanuatu','Vatican City','Venezuela','Vietnam',
    'Yemen',
    'Zambia','Zimbabwe',
    // UK home nations and other common football regions
    'England','Scotland','Wales','Northern Ireland','Great Britain','Faroe Islands','Gibraltar','Macau'
  ];
  const COUNTRY_LOOKUP = new Set(COUNTRY_NAMES.map(normalizeCountryName));

  function resetCreateForm(){
    if (els.createName) els.createName.value = '';
    if (els.createCountry) els.createCountry.value = '';
    if (els.createRating){
      els.createRating.value = 1500;
      els.createRating.min = 1000;
      els.createRating.max = 2100;
    }
    if (els.createRatingOut){
      els.createRatingOut.value = 1500;
      els.createRatingOut.textContent = 1500;
    }
  }

  function populateCountryOptions(){
    if (!els.countryDatalist) return;
    if (els.countryDatalist.__msLoaded) return;
    els.countryDatalist.__msLoaded = true;
    const frag = document.createDocumentFragment();
    COUNTRY_NAMES.forEach(name=>{
      const opt = document.createElement('option');
      opt.value = name;
      frag.appendChild(opt);
    });
    els.countryDatalist.innerHTML = '';
    els.countryDatalist.appendChild(frag);
  }

  function isUserCustomTeam(teamName){
    if (!teamName || !window.MS || typeof MS.getCurrentUser !== 'function') return false;
    const u = MS.getCurrentUser() || {};
    const list = Array.isArray(u.customTeams) ? u.customTeams : [];
    const key = normalizeTeamKey(teamName);
    return list.some(t => normalizeTeamKey(t.name) === key);
  }

  function renameClubMeta(oldName, newName){
    if (!oldName || !newName) return;
    const map = loadMap(CLUB_META_KEY);
    const oldKey = normalizeTeamKey(oldName);
    const newKey = normalizeTeamKey(newName);
    if (oldKey === newKey) return;
    if (map[newKey]) return; // don't overwrite
    if (map[oldKey]){
      map[newKey] = Object.assign({}, map[oldKey], { updatedAt: Date.now() });
      delete map[oldKey];
      saveMap(CLUB_META_KEY, map);
    }
  }

  const $ = (sel)=>document.querySelector(sel);

  const els = {
    loginLink: $('#loginLink'),
    teamBadge: $('#teamBadge'),
    teamBadgeInput: $('#teamBadgeInput'),
    teamName: $('#teamName'),
    formationTeamNameText: $('#formationTeamNameText'),
    teamSubline: $('#teamSubline'),
    teamFlag: $('#teamFlag'),
    teamSublineText: $('#teamSublineText'),
    teamStars: $('#teamStars'),
    teamRatingNumber: $('#teamRatingNumber'),
    teamSeasonSelect: $('#teamSeasonSelect'),
    teamTypeSelect: $('#teamTypeSelect'),
    teamSeasonKpi: $('#teamSeasonKpi'),
    teamTypeKpi: $('#teamTypeKpi'),
    teamMotto: $('#teamMotto'),
    clubInfoBtn: $('#clubInfoBtn'),
    createBar: $('#teamCreateBar'),
    createName: $('#createTeamName'),
    createCountry: $('#createTeamCountry'),
    createRating: $('#createTeamRating'),
    createRatingOut: $('#createTeamRatingOut'),
    createSave: $('#createTeamSave'),
    teamEditBtn: $('#teamEditBtn'),

    squadSearch: $('#squadSearch'),
    squadTabs: $('#squadTabs'),
    squadList: $('#squadList'),
    squadHint: $('#squadHint'),
    addPlayerBtn: $('#addPlayerBtn'),
    batchAddBtn: $('#batchAddBtn'),
    importSquadBtn: $('#importSquadBtn'),
    resetSquadBtn: $('#resetSquadBtn'),

    saveLineupBtn: $('#saveLineupBtn'),
    loadLineupSelect: $('#loadLineupSelect'),
    loadLineupBtn: $('#loadLineupBtn'),
    deleteLineupBtn: $('#deleteLineupBtn'),

    tacticPresets: $('#tacticPresets'),
    mentalitySelect: $('#mentalitySelect'),
    widthRange: $('#widthRange'),
    pressRange: $('#pressRange'),

    chemistryPill: $('#chemistryPill'),
    fitnessPill: $('#fitnessPill'),
    benchPill: $('#benchPill'),

    formationCard: $('#teamFormationCard'),
    formationSelect: $('#teamFormationSelect'),

    refreshMatchesBtn: $('#refreshMatchesBtn'),
    matchHistoryList: $('#matchHistoryList'),
    matchHistoryHint: $('#matchHistoryHint'),

    seasonKpis: $('#seasonKpis'),
    seasonHint: $('#seasonHint'),

    teamStatsKpis: $('#teamStatsKpis'),
    topScorers: $('#topScorers'),
    topAssisters: $('#topAssisters'),
    topMinutes: $('#topMinutes'),

    trophyList: $('#trophyList'),
    pastSeasons: $('#pastSeasons'),

    playerModal: $('#playerModal'),
    playerModalTitle: $('#playerModalTitle'),
    playerModalSubtitle: $('#playerModalSubtitle'),
    pfName: $('#pfName'),
    pfAge: $('#pfAge'),
    pfNationality: $('#pfNationality'),
    pfFoot: $('#pfFoot'),
    pfPrimary: $('#pfPrimary'),
    pfSecondary: $('#pfSecondary'),
    pfRating: $('#pfRating'),
    pfNumber: $('#pfNumber'),
    pfFitness: $('#pfFitness'),
    pfRoles: $('#pfRoles'),
    pfTech: $('#pfTech'),
    pfMental: $('#pfMental'),
    pfPhysical: $('#pfPhysical'),
    pfTechVal: $('#pfTechVal'),
    pfMentalVal: $('#pfMentalVal'),
    pfPhysicalVal: $('#pfPhysicalVal'),
    pfBio: $('#pfBio'),
    playerStatsPills: $('#playerStatsPills'),
    deletePlayerBtn: $('#deletePlayerBtn'),
    promotePlayerBtn: $('#promotePlayerBtn'),
    savePlayerBtn: $('#savePlayerBtn'),

    clubModal: $('#clubModal'),
    clubMottoInput: $('#clubMottoInput'),
    clubCountryInput: $('#clubCountryInput'),
    clubFoundedInput: $('#clubFoundedInput'),
    clubStadiumInput: $('#clubStadiumInput'),
    clubCapacityInput: $('#clubCapacityInput'),
    clubBioInput: $('#clubBioInput'),
    saveClubInfoBtn: $('#saveClubInfoBtn'),
    countryDatalist: document.querySelector('#countryList')
  };

  const state = {
    teamName: '',
    teamType: 'First Team',
    season: 'all',
    isNationalTeam: false,
    isCreateMode: false,
    squadTab: 'all',
    search: '',
    roster: [],
    lineup: null,
    tacticPreset: 'balanced',
    tactics: { mentality: 'Balanced', width: 50, press: 50 },
    goalCounts: {},
    playerStats: null, // computed season stats
    matchHistory: []
  };

  let editingPlayerId = null;

  function isGuestUser(){
    try{
      if (window.MS && typeof MS.isGuest === 'function'){
        return MS.isGuest();
      }
    }catch(err){}
    const readKey = (key)=>{
      try{ return localStorage.getItem(key) || sessionStorage.getItem(key); }catch(err){ return null; }
    };
    const storedType = (readKey('ms_userType') || '').toLowerCase();
    if (storedType){
      return storedType === 'guest';
    }
    const current = (MS.getCurrentUser && MS.getCurrentUser()) || null;
    const type = (current && current.userType || '').toLowerCase();
    if (!type || type === 'guest') return true;
    const hasEmail = Boolean(current && current.email);
    return !hasEmail;
  }

  function detectLang(){
    const raw = (window.MSI18N && typeof MSI18N.getLang === 'function' && MSI18N.getLang())
      || (document.documentElement && document.documentElement.lang)
      || (navigator && navigator.language)
      || 'en';
    const lower = String(raw || 'en').toLowerCase();
    if (lower.startsWith('pt')) return 'pt';
    if (lower.startsWith('es')) return 'es';
    return 'en';
  }

  function requireRegisteredUser(){
    const current = (MS.getCurrentUser && MS.getCurrentUser()) || {};
    if (!current || current.userType === 'guest' || isGuestUser()){
      const lang = detectLang();
      const messages = {
        en: 'Create a free account to create or edit custom clubs.',
        pt: 'Crie uma conta gratuita para criar ou editar clubes personalizados.',
        es: 'Crea una cuenta gratuita para crear o editar clubes personalizados.'
      };
      alert(messages[lang] || messages.en);
      return false;
    }
    return true;
  }

  function normalizeTeamKey(name){
    if (window.MS && typeof MS.normalizeTeamKey === 'function') return MS.normalizeTeamKey(name || '');
    return String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g,'');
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

  function normalizeRoleCode(val){
    const raw = String(val || '').trim();
    if (!raw) return '';
    const upper = raw.toUpperCase().replace(/\s+/g, ' ');
    if (window.MS && typeof window.MS.normalizePositionCode === 'function'){
      const normalized = window.MS.normalizePositionCode(upper);
      if (normalized) return normalized;
    }
    return ROLE_NORMALIZATION_MAP[upper] || upper;
  }

  function normalizePlayerPositions(player){
    if (!player || typeof player !== 'object') return player;
    const normalizeList = (value)=>{
      if (!value) return [];
      if (Array.isArray(value)){
        return Array.from(new Set(value.map(normalizeRoleCode).filter(Boolean)));
      }
      if (typeof value === 'string'){
        return Array.from(new Set(value.split(',').map(normalizeRoleCode).filter(Boolean)));
      }
      return [];
    };
    const out = { ...player };
    const positionList = normalizeList(out.positions);
    const primary = out.primaryPosition || out.position || out.role || positionList[0] || '';
    out.primaryPosition = normalizeRoleCode(primary) || '';
    const mergedSecondary = Array.from(new Set([
      ...normalizeList(out.secondaryPositions),
      ...positionList
    ])).filter(pos=>pos && pos !== out.primaryPosition);
    out.secondaryPositions = mergedSecondary;

    if (Array.isArray(out.roles) || typeof out.roles === 'string'){
      out.roles = normalizeList(out.roles);
    } else if (out.role){
      const normRole = normalizeRoleCode(out.role);
      out.roles = normRole ? [normRole] : [];
    } else {
      out.roles = Array.isArray(out.roles) ? normalizeList(out.roles) : [];
    }

    return out;
  }

  function getRoleLabel(code){
    const clean = normalizeRoleCode(code);
    if (!clean) return '';
    const translator = window.MSI18N && typeof window.MSI18N.translate === 'function'
      ? window.MSI18N.translate
      : null;
    const fallback = (ROLE_LABELS.en && ROLE_LABELS.en[clean]) ? ROLE_LABELS.en[clean] : clean;
    const translated = translator ? translator(`Role.${clean}`, '') : '';
    if (translated) return translated;
    const lang = window.MSI18N && typeof window.MSI18N.getLang === 'function' ? window.MSI18N.getLang() : null;
    const short = lang && lang.includes('-') ? lang.split('-')[0] : lang;
    const dict = (lang && ROLE_LABELS[lang]) || (short && ROLE_LABELS[short]) || ROLE_LABELS.en || {};
    return dict[clean] || fallback;
  }

  function formatRoleWithCode(code){
    const clean = normalizeRoleCode(code);
    const label = getRoleLabel(clean);
    if (!label) return clean;
    if (label === clean) return clean;
    return `${label} (${clean})`;
  }

  function tacticKey(teamName, teamType){
    const base = normalizeTeamKey(teamName);
    const suffix = normalizeTeamTypeKey(teamType);
    return suffix ? `${base}::${suffix}` : base;
  }

  function baseMatchKey(name){
    if (window.MS && typeof MS.normalizeTeamKey === 'function') return MS.normalizeTeamKey(name || '');
    const raw = String(name || '');
    const noAccents = typeof raw.normalize === 'function'
      ? raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      : raw;
    return noAccents.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function matchTeamKey(name){
    const raw = String(name || '');
    const scrubbed = raw
      .replace(/\([^)]*\)/g, ' ')
      .replace(/\b([A-Z]{2,3})\b/g, ' ')
      .replace(/\bnational team\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return baseMatchKey(scrubbed || raw);
  }

  function isSameTeamName(a, b){
    const ka = matchTeamKey(a);
    const kb = matchTeamKey(b);
    if (!ka || !kb) return false;
    if (ka === kb) return true;
    return ka.includes(kb) || kb.includes(ka);
  }

  function isExactTeamName(a, b){
    const ka = normalizeTeamKey(a);
    const kb = normalizeTeamKey(b);
    return ka && kb ? ka === kb : false;
  }

  function isNationalTeamEntry(entry){
    if (!entry) return false;
    const type = String(entry.type || entry.teamType || entry.category || '').toLowerCase();
    const nationLabel = String(entry.nation || entry.country || '').toLowerCase();
    return !!(
      entry.isNationalTeam ||
      entry.nationalTeam ||
      type === 'national' ||
      nationLabel.includes('national team')
    );
  }

  function currentTeamEntry(){
    if (!state.teamName) return null;
    if (window.MS && typeof MS.getTeamProfile === 'function'){
      const profile = MS.getTeamProfile(state.teamName);
      if (profile && profile.team) return profile.team;
    }
    if (window.MS && typeof MS.getTeamByName === 'function'){
      return MS.getTeamByName(state.teamName);
    }
    return null;
  }

  function safeParse(jsonText, fallback){
    try{
      return JSON.parse(jsonText);
    }catch(err){
      return fallback;
    }
  }

  function loadMap(key){
    const read = (store)=>{
      try{
        return store ? store.getItem(key) : null;
      }catch(err){
        return null;
      }
    };
    return safeParse(read(localStorage) || read(sessionStorage) || 'null', {}) || {};
  }

  function saveMap(key, map){
    let ok = false;
    const payload = JSON.stringify(map || {});
    try{
      localStorage.setItem(key, payload);
      ok = true;
    }catch(err){}
    try{
      sessionStorage.setItem(key, payload);
      ok = true;
    }catch(err){}
    return ok;
  }

  function readCachedMatchEntry(){
    const safeRead = (store)=>{
      try{
        return store ? store.getItem(LAST_MATCH_CACHE_KEY) : null;
      }catch(err){
        return null;
      }
    };
    const raw = safeRead(localStorage) || safeRead(sessionStorage);
    if (!raw) return null;
    const parsed = safeParse(raw, null);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed.entry || parsed;
  }

  function loadGenericResults(){
    const read = (store)=>{
      try{
        const raw = store ? store.getItem('MS_GENERIC_RESULTS') : null;
        return raw ? safeParse(raw, []) : [];
      }catch(err){
        return [];
      }
    };
    const merged = [...read(localStorage), ...read(sessionStorage)];
    const seen = new Set();
    return merged
      .filter(Boolean)
      .filter(item=>{
        const key = `${item.ts || ''}_${(item.payload && item.payload.homeTeam) || ''}_${(item.payload && item.payload.awayTeam) || ''}_${item.homeScore || ''}_${item.awayScore || ''}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map(item=>{
        const payload = item && item.payload ? item.payload : {};
        const date = item.ts ? new Date(item.ts).toISOString().slice(0,10) : (item.date || '');
        const homeTeam = payload.homeTeam || (Array.isArray(payload.teams) ? payload.teams[0] : '');
        const awayTeam = payload.awayTeam || (Array.isArray(payload.teams) ? payload.teams[1] : '');
        const homeScore = Number.isFinite(Number(item.homeScore)) ? Number(item.homeScore) : null;
        const awayScore = Number.isFinite(Number(item.awayScore)) ? Number(item.awayScore) : null;
        const result = (homeScore !== null && awayScore !== null) ? `${homeScore}-${awayScore}` : (item.result || '');
        const homeAdvantage = payload.homeAdvantage;
        const homeAdvantageLevel = payload.homeAdvantageLevel || (homeAdvantage === false ? 'neutral' : '');
        const isNeutral = homeAdvantage === false || (String(homeAdvantageLevel).toLowerCase() === 'neutral');
        return {
          id: item.id || `generic_${item.ts || Date.now()}`,
          type: payload.mode || 'quick',
          competition: payload.competitionName || payload.mode || 'Quick Match',
          round: payload.round || payload.roundLabel || '',
          teams: [homeTeam, awayTeam],
          result,
          date,
          ts: item.ts || null,
          homeTeam,
          awayTeam,
          homeScore,
          awayScore,
          winner: (homeScore === null || awayScore === null)
            ? null
            : (homeScore === awayScore ? null : (homeScore > awayScore ? homeTeam : awayTeam)),
          homeAdvantage,
          homeAdvantageLevel,
          isNeutral,
          details: item.details || null,
          stats: item.stats || null
        };
      });
  }

  function loadTeamMatchCache(){
    const read = (store)=>{
      try{
        const raw = store ? store.getItem(TEAM_MATCH_CACHE_KEY) : null;
        return raw ? safeParse(raw, {}) : {};
      }catch(err){
        return {};
      }
    };
    const local = read(localStorage);
    const session = read(sessionStorage);
    const merged = Object.assign({}, local);
    Object.keys(session || {}).forEach(key=>{
      const list = Array.isArray(session[key]) ? session[key] : [];
      merged[key] = Array.isArray(merged[key]) ? merged[key].concat(list) : list.slice();
    });
    return merged;
  }

  function clearCachedMatchEntry(){
    try{ localStorage.removeItem(LAST_MATCH_CACHE_KEY); }catch(err){}
    try{ sessionStorage.removeItem(LAST_MATCH_CACHE_KEY); }catch(err){}
  }

  function loadTeamMatchCacheEntries(teamName){
    const map = loadTeamMatchCache();
    const key = matchTeamKey(teamName);
    if (!key) return [];
    const matches = [];
    Object.keys(map || {}).forEach(k=>{
      if (matchTeamKey(k) !== key) return;
      const list = Array.isArray(map[k]) ? map[k] : [];
      list.forEach(item=>{
        if (!item) return;
        matches.push(item);
      });
    });
    return matches;
  }

  function matchEntriesEqual(a, b){
    if (!a || !b) return false;
    if (a.id && b.id && a.id === b.id) return true;
    const homeA = matchTeamKey(a.homeTeam || (Array.isArray(a.teams) ? a.teams[0] : '') || '');
    const awayA = matchTeamKey(a.awayTeam || (Array.isArray(a.teams) ? a.teams[1] : '') || '');
    const homeB = matchTeamKey(b.homeTeam || (Array.isArray(b.teams) ? b.teams[0] : '') || '');
    const awayB = matchTeamKey(b.awayTeam || (Array.isArray(b.teams) ? b.teams[1] : '') || '');
    const sameTeams = homeA === homeB && awayA === awayB;
    const sameDate = String(a.date || '') === String(b.date || '');
    const scoreA = (Number.isFinite(Number(a.homeScore)) && Number.isFinite(Number(a.awayScore)))
      ? `${a.homeScore}-${a.awayScore}`
      : String(a.result || '');
    const scoreB = (Number.isFinite(Number(b.homeScore)) && Number.isFinite(Number(b.awayScore)))
      ? `${b.homeScore}-${b.awayScore}`
      : String(b.result || '');
    const sameScore = scoreA === scoreB;
    return sameTeams && sameDate && sameScore;
  }

  function hydrateMatchHistoryFromCache(){
    const entry = readCachedMatchEntry();
    if (!entry || !state.teamName) return null;
    const teamKey = matchTeamKey(state.teamName);
    const homeKey = matchTeamKey(entry.homeTeam || (Array.isArray(entry.teams) ? entry.teams[0] : '') || '');
    const awayKey = matchTeamKey(entry.awayTeam || (Array.isArray(entry.teams) ? entry.teams[1] : '') || '');
    if (!teamKey || (!isSameTeamName(homeKey, teamKey) && !isSameTeamName(awayKey, teamKey))) return null;

    let user = getUser();
    if (!user){
      user = {
        uid: 'guest',
        userType: 'guest',
        matchHistory: [],
        createdCups: [],
        createdLeagues: [],
        customTeams: []
      };
    }
    user.matchHistory = Array.isArray(user.matchHistory) ? user.matchHistory : [];
    const exists = user.matchHistory.some(m=>matchEntriesEqual(m, entry));
    if (!exists){
      user.matchHistory.push(entry);
      if (user.matchHistory.length > 120){
        user.matchHistory = user.matchHistory.slice(-120);
      }
      if (typeof MS !== 'undefined' && MS && typeof MS.saveUser === 'function'){
        MS.saveUser(user);
      } else {
        try{
          localStorage.setItem('ms_user', JSON.stringify(user));
          localStorage.setItem('ms_userType', user.userType || 'guest');
          localStorage.setItem('MS_USER_VERSION', String(Date.now()));
        }catch(err){}
      }
    }
    clearCachedMatchEntry();
    return entry;
  }

  function getClubMeta(teamName){
    const map = loadMap(CLUB_META_KEY);
    const key = normalizeTeamKey(teamName);
    const entry = map[key] && typeof map[key] === 'object' ? map[key] : {};
    return Object.assign({ motto:'', founded:'', stadium:'', capacity:'', bio:'', rating:null, country:'' }, entry);
  }

  function saveClubMeta(teamName, meta){
    const map = loadMap(CLUB_META_KEY);
    const key = normalizeTeamKey(teamName);
    map[key] = Object.assign({}, map[key] || {}, meta || {}, { updatedAt: Date.now() });
    return saveMap(CLUB_META_KEY, map);
  }

  function getTactics(teamName, teamType){
    const map = loadMap(CLUB_TACTICS_KEY);
    const key = tacticKey(teamName, teamType);
    const entry = map[key] && typeof map[key] === 'object' ? map[key] : {};
    const tactics = Object.assign({ preset:'balanced', mentality:'Balanced', width:50, press:50 }, entry);
    return tactics;
  }

  function saveTactics(teamName, teamType, tactics){
    const map = loadMap(CLUB_TACTICS_KEY);
    const key = tacticKey(teamName, teamType);
    map[key] = Object.assign({}, map[key] || {}, tactics || {}, { updatedAt: Date.now() });
    return saveMap(CLUB_TACTICS_KEY, map);
  }

  function getTeamFromUrl(){
    const params = new URLSearchParams(window.location.search || '');
    let team = params.get('team') || params.get('club') || '';
    if (!team){
      const path = window.location.pathname || '';
      const match = path.match(/\/team\/([^\/?#]+)/i);
      if (match && match[1]){
        try{
          team = decodeURIComponent(match[1]).replace(/_/g,' ');
        }catch(err){
          team = match[1].replace(/_/g,' ');
        }
      }
    }
    return canonicalTeamName(team);
  }

  function canonicalTeamName(name){
    const raw = String(name || '').trim();
    if (!raw) return '';
    const key = matchTeamKey(raw);
    const aliasMap = {
      'inter':'Inter Milan',
      'intermilan':'Inter Milan',
      'internazionale':'Inter Milan',
      'fcinternazionale':'Inter Milan',
      'intermilano':'Inter Milan'
    };
    for (const [alias,target] of Object.entries(aliasMap)){
      if (matchTeamKey(alias) === key) return target;
    }
    return raw;
  }

  function teamSlugSegment(name){
    const base = String(name || 'team')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    return base || 'team';
  }

  function getTypeFromUrl(){
    const params = new URLSearchParams(window.location.search || '');
    const type = String(params.get('type') || '').trim();
    if (!type) return '';
    const upper = type.toUpperCase();
    if (upper === 'U20') return 'U20';
    if (upper === 'U17') return 'U17';
    return 'First Team';
  }

  function escapeHtml(str){
    return String(str || '')
      .replace(/&/g,'&amp;')
      .replace(/</g,'&lt;')
      .replace(/>/g,'&gt;')
      .replace(/"/g,'&quot;')
      .replace(/'/g,'&#039;');
  }

  function getDisplayName(teamName){
    if (window.MS && typeof MS.displayTeamName === 'function') return MS.displayTeamName(teamName);
    return teamName;
  }

  function ensureHeadElement(selector, creator){
    if (!document || !document.head) return null;
    const existing = document.head.querySelector(selector);
    if (existing) return existing;
    const el = creator();
    document.head.appendChild(el);
    return el;
  }

  function setTeamMeta(teamName){
    if (!teamName || !document || !document.head) return;
    const displayName = getDisplayName(teamName) || 'Team';
    const slug = teamSlugSegment(teamName || displayName);
    const title = `${displayName} Fixtures, Squad, Players, Stats & Match Simulator | SoccerFootballSim`;
    const description = `View ${displayName} full squad, player positions, formations, team ratings, match results, and simulate games.`;
    const canonical = `https://soccerfootballsim.com/team/${slug}`;

    document.title = title;

    const descTag = ensureHeadElement('meta[name=\"description\"]', ()=>{
      const m = document.createElement('meta');
      m.setAttribute('name','description');
      return m;
    });
    if (descTag) descTag.setAttribute('content', description);

    const canonTag = ensureHeadElement('link[rel=\"canonical\"]', ()=>{
      const l = document.createElement('link');
      l.setAttribute('rel','canonical');
      return l;
    });
    if (canonTag) canonTag.setAttribute('href', canonical);

    const ogTitle = ensureHeadElement('meta[property=\"og:title\"]', ()=>{
      const m = document.createElement('meta');
      m.setAttribute('property','og:title');
      return m;
    });
    if (ogTitle) ogTitle.setAttribute('content', title);

    const ogDesc = ensureHeadElement('meta[property=\"og:description\"]', ()=>{
      const m = document.createElement('meta');
      m.setAttribute('property','og:description');
      return m;
    });
    if (ogDesc) ogDesc.setAttribute('content', description);

    const ogUrl = ensureHeadElement('meta[property=\"og:url\"]', ()=>{
      const m = document.createElement('meta');
      m.setAttribute('property','og:url');
      return m;
    });
    if (ogUrl) ogUrl.setAttribute('content', canonical);
  }

  function registerTeamLogo(dataUrl){
    if (!ensureCanUploadLogo()) return;
    if (!dataUrl) return;
    if (window.MS && typeof MS.registerTeamAsset === 'function'){
      MS.registerTeamAsset(state.teamName || 'Team', { logo: dataUrl });
    }
    try{
      const rawName = state.teamName || 'team';
      const normKey = normalizeTeamKey(rawName);
      const keys = Array.from(new Set([rawName, normKey].filter(Boolean)));
      const raw = localStorage.getItem('ms_static_assets') || '{}';
      const map = JSON.parse(raw);
      keys.forEach(k=>{
        map[k] = Object.assign({}, map[k] || {}, { logo: dataUrl });
        window.dispatchEvent(new CustomEvent('ms:club-assets-updated', {
          detail: { teamName: rawName, key: k, assets: map[k] }
        }));
      });
      localStorage.setItem('ms_static_assets', JSON.stringify(map));
    }catch(err){
      // ignore storage issues
    }
    if (els.teamBadge) els.teamBadge.src = dataUrl;
  }

  function ensureCanUploadLogo(){
    const hasGuestFlag = (window.MS && typeof MS.isGuest === 'function');
    if (hasGuestFlag){
      if (MS.isGuest()){
        alert(t('Sign up free to upload club logos.', 'Sign up free to upload club logos.'));
        return false;
      }
      return true;
    }
    const user = getUser();
    if (!user || user.userType === 'guest'){
      alert(t('Sign up free to upload club logos.', 'Sign up free to upload club logos.'));
      return false;
    }
    return true;
  }

  function ensureCanEditRoster(){
    const hasGuestFlag = (window.MS && typeof MS.isGuest === 'function');
    if (hasGuestFlag){
      if (MS.isGuest()){
        alert(t('Sign up free to edit squads.', 'Sign up free to edit squads.'));
        return false;
      }
      return true;
    }
    const user = getUser();
    if (!user || user.userType === 'guest'){
      alert(t('Sign up free to edit squads.', 'Sign up free to edit squads.'));
      return false;
    }
    return true;
  }

  function getClubAssets(teamName){
    if (window.MS && typeof MS.getClubAssets === 'function'){
      return MS.getClubAssets(teamName) || {};
    }
    return {};
  }

  function formatStars(rating){
    const r = Number(rating);
    if (!Number.isFinite(r)) return '☆☆☆☆☆';
    // Map typical Elo-ish ratings into 1-5 stars.
    const stars = Math.max(1, Math.min(5, Math.round((r - 1200) / 140)));
    return '★★★★★'.slice(0, stars) + '☆☆☆☆☆'.slice(0, 5 - stars);
  }

  function setLoginLink(){
    if (!els.loginLink || !window.MS) return;
    const user = typeof MS.getCurrentUser === 'function' ? MS.getCurrentUser() : null;
    const isGuest = typeof MS.isGuest === 'function' ? MS.isGuest() : !user;
    if (user && !isGuest){
      els.loginLink.textContent = 'Logout';
      els.loginLink.href = '#';
      els.loginLink.addEventListener('click', (e)=>{
        e.preventDefault();
        if (typeof MS.signOut === 'function') MS.signOut();
        window.location.href = 'index.html';
      });
    }
  }

  function populateSeasonSelect(){
    if (!els.teamSeasonSelect) return;
    const years = collectSeasonYears(state.matchHistory);
    const sel = els.teamSeasonSelect;
    sel.innerHTML = '';
    const optAll = document.createElement('option');
    optAll.value = 'all';
    optAll.textContent = t('All seasons', 'All seasons');
    sel.appendChild(optAll);
    years.forEach(y=>{
      const opt = document.createElement('option');
      opt.value = String(y);
      opt.textContent = String(y);
      sel.appendChild(opt);
    });
    sel.value = state.season;
  }

  function collectSeasonYears(matches){
    const years = new Set();
    (matches || []).forEach(m=>{
      const date = String(m && m.date ? m.date : '');
      const year = date.slice(0,4);
      if (/^\d{4}$/.test(year)) years.add(year);
    });
    const list = Array.from(years);
    list.sort((a,b)=>Number(b)-Number(a));
    return list;
  }

  function getUser(){
    const apiUser = window.MS && typeof MS.getCurrentUser === 'function' ? MS.getCurrentUser() : null;
    if (apiUser) return apiUser;
    const readRaw = (store, key)=>{
      try{
        const raw = store ? store.getItem(key) : null;
        return raw ? safeParse(raw, null) : null;
      }catch(err){
        return null;
      }
    };
    // Prefer session copy (often freshest), then local.
    return readRaw(sessionStorage, 'ms_user') || readRaw(localStorage, 'ms_user') || null;
  }

  function loadRecentQuickMatches(){
    // Pull from ms_recent_matches (rememberQuickMatch) as a fallback history source
    const entries = [];
    const read = (store)=>{
      try{
        const raw = store ? store.getItem('ms_recent_matches') : null;
        if (!raw) return [];
        const parsed = safeParse(raw, []);
        return Array.isArray(parsed) ? parsed : [];
      }catch(err){
        return [];
      }
    };
    const combined = [...read(localStorage), ...read(sessionStorage)];
    const seen = new Set();
    combined.forEach(item=>{
      if (!item || !item.homeTeam || !item.awayTeam) return;
      const key = `${item.timestamp || ''}_${item.homeTeam}_${item.awayTeam}_${item.scoreText || ''}_${item.date || ''}`;
      if (seen.has(key)) return;
      seen.add(key);
      const homeScore = Number.isFinite(Number(item.homeScore)) ? Number(item.homeScore) : null;
      const awayScore = Number.isFinite(Number(item.awayScore)) ? Number(item.awayScore) : null;
      const result = item.scoreText || ((homeScore !== null && awayScore !== null) ? `${homeScore}-${awayScore}` : '');
      entries.push({
        id: `recent_${item.timestamp || Date.now()}`,
        type: 'quick',
        competition: 'Quick Match',
        round: '',
        teams: [item.homeTeam, item.awayTeam],
        result,
        date: item.date || (item.timestamp ? new Date(item.timestamp).toISOString().slice(0,10) : ''),
        ts: item.timestamp || null,
        homeTeam: item.homeTeam,
        awayTeam: item.awayTeam,
        homeScore,
        awayScore,
        winner: (homeScore === null || awayScore === null)
          ? null
          : (homeScore === awayScore ? null : (homeScore > awayScore ? item.homeTeam : item.awayTeam)),
        details: null,
        stats: null
      });
    });
    return entries;
  }

  function sortMatches(matches){
    const val = (m)=>{
      if (!m) return 0;
      const ts = Number(m.ts || m.timestamp);
      if (Number.isFinite(ts)) return ts;
      const parsed = Date.parse(m.date || '');
      return Number.isFinite(parsed) ? parsed : 0;
    };
    return (matches || []).slice().sort((a,b)=>{
      const tb = val(b);
      const ta = val(a);
      if (tb !== ta) return tb - ta;
      const db = String(b.date || '');
      const da = String(a.date || '');
      return db.localeCompare(da);
    });
  }

  function getMatchesForTeam(){
    const user = getUser();
    const history = user && Array.isArray(user.matchHistory) ? user.matchHistory : [];
    const generic = loadGenericResults();
    const recent = loadRecentQuickMatches();
    const cacheEntries = loadTeamMatchCacheEntries(state.teamName);
    const combined = [...history, ...generic, ...recent, ...cacheEntries].filter(m=>{
      return isSameTeamName(m.homeTeam || '', state.teamName) || isSameTeamName(m.awayTeam || '', state.teamName);
    });
    const deduped = [];
    combined.forEach(m=>{
      if (!m) return;
      const exists = deduped.some(x=>matchEntriesEqual(x, m));
      if (!exists) deduped.push(m);
    });
    return sortMatches(deduped);
  }

  function filterMatchesBySeason(matches){
    if (state.season === 'all') return matches;
    return (matches || []).filter(m=>String(m.date || '').startsWith(String(state.season)));
  }

  function ensureFormationOptions(){
    if (!els.formationSelect) return;
    const sel = els.formationSelect;
    if (sel.__msOptionsReady) return;
    sel.__msOptionsReady = true;
    sel.innerHTML = '';
    FORMATIONS.forEach(f=>{
      const opt = document.createElement('option');
      opt.value = f;
      opt.textContent = f;
      sel.appendChild(opt);
    });
  }

  function cleanNationLabel(label){
    if (!label) return '';
    const str = String(label).trim();
    if (!str) return '';
    const bulletParts = str.split('•').map(s=>s.trim()).filter(Boolean);
    if (bulletParts.length) return bulletParts[0];
    const dashParts = str.split(' - ');
    if (dashParts.length > 1 && /flight|division|league|premier|top/i.test(dashParts[1] || '')){
      return dashParts[0].trim();
    }
    return str;
  }

  function extractNationLabel(profile, entry){
    const candidates = [
      profile && profile.team && (profile.team.displayNation || profile.team.nation || profile.team.country),
      profile && (profile.displayNation || profile.nation || profile.country),
      entry && (entry.displayNation || entry.nation || entry.country)
    ];
    const raw = candidates.find(Boolean) || '';
    return cleanNationLabel(raw);
  }

  function updateHeader(){
    const profile = window.MS && typeof MS.getTeamProfile === 'function'
      ? MS.getTeamProfile(state.teamName)
      : null;
    const indexEntry = window.MS && typeof MS.getTeamByName === 'function'
      ? MS.getTeamByName(state.teamName)
      : null;
    setTeamMeta(state.teamName || 'Team');
    state.isNationalTeam = isNationalTeamEntry((profile && profile.team) || indexEntry);
    const meta = getClubMeta(state.teamName);
    const assets = getClubAssets(state.teamName);
    const logo = assets.logo || 'assets/logos/generic/default.svg';
    if (els.teamBadge) els.teamBadge.src = logo;
    if (els.formationHeaderLogoImg) els.formationHeaderLogoImg.src = logo;

    if (els.teamName) els.teamName.textContent = getDisplayName(state.teamName) || 'Team';
    if (els.formationTeamNameText) els.formationTeamNameText.textContent = getDisplayName(state.teamName) || 'Team';
    if (els.teamSubline){
      const metaCountry = (meta.country || '').trim();
      // Prefer saved country for custom teams; fall back to profile/index.
      const nationLabel = metaCountry || extractNationLabel(profile, indexEntry) || '';
      const parts = [];
      if (nationLabel) parts.push(nationLabel);
      if (els.teamSublineText){
        els.teamSublineText.textContent = parts.join(' • ') || '—';
      }
      const flagUrl = (nationLabel && window.MS && typeof MS.flagUrlForTeam === 'function')
        ? MS.flagUrlForTeam(nationLabel)
        : '';
      if (els.teamFlag){
        if (flagUrl){
          els.teamFlag.style.backgroundImage = `url(${flagUrl})`;
          els.teamFlag.classList.remove('hidden');
          els.teamFlag.setAttribute('title', nationLabel);
          els.teamFlag.setAttribute('aria-label', nationLabel);
        } else {
          els.teamFlag.style.backgroundImage = '';
          els.teamFlag.classList.add('hidden');
          els.teamFlag.removeAttribute('title');
          els.teamFlag.removeAttribute('aria-label');
        }
      }
    }

    const rating = (profile && profile.team && profile.team.rating)
      || (profile && profile.rating)
      || (indexEntry && indexEntry.rating)
      || meta.rating
      || null;
    if (els.teamStars) els.teamStars.textContent = formatStars(rating);
    if (els.teamRatingNumber){
      const ratingLabel = Number.isFinite(Number(rating))
        ? t('Rating: {value}', 'Rating: {value}').replace('{value}', Math.round(Number(rating)))
        : t('Rating: —', 'Rating: —');
      els.teamRatingNumber.textContent = ratingLabel;
    }

    if (els.teamSeasonKpi){
      const label = t('Season: {value}', 'Season: {value}')
        .replace('{value}', state.season === 'all' ? t('All', 'All') : state.season);
      els.teamSeasonKpi.textContent = label;
    }
    if (els.teamTypeKpi){
      const label = t('Squad: {value}', 'Squad: {value}').replace('{value}', t(state.teamType, state.teamType));
      els.teamTypeKpi.textContent = label;
    }

    // Club meta (motto, etc.)
    if (els.teamMotto){
      const bits = [];
      if (meta.motto) bits.push(meta.motto);
      if (meta.founded) bits.push(`Founded ${meta.founded}`);
      if (meta.stadium){
        const cap = meta.capacity ? ` (${meta.capacity})` : '';
        bits.push(`${meta.stadium}${cap}`);
      }
      // Keep country out of the motto line; it's shown in the subline above.
      els.teamMotto.textContent = bits.join(' • ');
    }
  }

  function openModal(modalEl){
    if (!modalEl) return;
    modalEl.classList.remove('hidden');
    modalEl.setAttribute('aria-hidden','false');
  }

  function closeModal(modalEl){
    if (!modalEl) return;
    modalEl.classList.add('hidden');
    modalEl.setAttribute('aria-hidden','true');
  }

  function bindModalClose(modalEl){
    if (!modalEl) return;
    modalEl.addEventListener('click', (evt)=>{
      const closeBtn = evt.target.closest('[data-action="close"]');
      if (closeBtn){
        closeModal(modalEl);
        return;
      }
      if (evt.target === modalEl){
        closeModal(modalEl);
      }
    });
  }

  function updateNationalLockUI(){
    const locked = state.isNationalTeam === true;
    const fields = [els.clubMottoInput, els.clubCountryInput, els.clubFoundedInput];
    fields.forEach(input=>{
      if (!input) return;
      input.disabled = locked;
      input.readOnly = locked;
      input.classList.toggle('input-locked', locked);
      if (locked){
        input.setAttribute('title', 'Locked for national teams');
      } else {
        input.removeAttribute('title');
      }
    });
    if (locked && els.clubCountryInput && !els.clubCountryInput.value){
      const entry = currentTeamEntry();
      const nation = entry && (entry.country || entry.nation || '');
      if (nation) els.clubCountryInput.value = nation;
    }
  }

  function bindTabs(){
    if (!els.squadTabs) return;
    els.squadTabs.addEventListener('click', (evt)=>{
      const tab = evt.target.closest('button[data-tab]');
      if (!tab) return;
      const next = tab.getAttribute('data-tab') || 'all';
      state.squadTab = next;
      Array.from(els.squadTabs.querySelectorAll('button[data-tab]')).forEach(btn=>{
        btn.classList.toggle('active', btn === tab);
      });
      renderSquad();
    });
  }

  function positionGroup(pos){
    const p = normalizeRoleCode(pos);
    if (p === 'GK') return 'Goalkeepers';
    if (['RB','LB','CB','RWB','LWB'].includes(p)) return 'Defenders';
    if (['DM','CM','AM','RM','LM'].includes(p)) return 'Midfielders';
    return 'Attackers';
  }

  function groupRoster(roster, mode){
    const groups = new Map();
    (roster || []).forEach(player=>{
      if (!player) return;
      const primary = normalizeRoleCode(player.primaryPosition || '');
      let key = 'Other';
      if (mode === 'position'){
        key = primary || 'Other';
      } else if (mode === 'role'){
        const roles = Array.isArray(player.roles) ? player.roles.map(normalizeRoleCode).filter(Boolean) : [];
        key = roles.length ? roles[0] : 'Unassigned';
      } else {
        key = positionGroup(primary);
      }
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(player);
    });

    // Sort groups in sensible order.
    const orderedKeys = [];
    if (mode === 'position'){
      POS_CODES.forEach(p=>{ if (groups.has(p)) orderedKeys.push(p); });
      groups.forEach((_, k)=>{ if (!orderedKeys.includes(k)) orderedKeys.push(k); });
    } else if (mode === 'role'){
      const keys = Array.from(groups.keys()).sort((a,b)=>String(a).localeCompare(String(b)));
      keys.forEach(k=>orderedKeys.push(k));
    } else {
      ['Goalkeepers','Defenders','Midfielders','Attackers','Other'].forEach(k=>{ if (groups.has(k)) orderedKeys.push(k); });
      groups.forEach((_, k)=>{ if (!orderedKeys.includes(k)) orderedKeys.push(k); });
    }

    return orderedKeys.map(k=>({ key:k, players: (groups.get(k) || []).slice() }));
  }

  function sortRoster(players){
    return (players || []).slice().sort((a,b)=>{
      const pa = normalizeRoleCode(a && a.primaryPosition);
      const pb = normalizeRoleCode(b && b.primaryPosition);
      if (pa !== pb) return pa.localeCompare(pb);
      const ra = Number(a.rating || 0);
      const rb = Number(b.rating || 0);
      if (rb !== ra) return rb - ra;
      return String(a.name || '').localeCompare(String(b.name || ''));
    });
  }

  function rosterWithSearch(roster){
    const q = String(state.search || '').trim().toLowerCase();
    if (!q) return roster;
    return (roster || []).filter(p=>{
      const name = String(p.name || '').toLowerCase();
      const primary = normalizeRoleCode(p && p.primaryPosition).toLowerCase();
      const posLabel = getRoleLabel(primary).toLowerCase();
      const sec = Array.isArray(p && p.secondaryPositions) ? p.secondaryPositions.map(normalizeRoleCode).join(',').toLowerCase() : '';
      const secLabel = Array.isArray(p && p.secondaryPositions) ? p.secondaryPositions.map(normalizeRoleCode).map(getRoleLabel).join(',').toLowerCase() : '';
      return name.includes(q) || primary.includes(q) || posLabel.includes(q) || sec.includes(q) || secLabel.includes(q);
    });
  }

  function normalizePlayerName(name){
    const raw = String(name || '');
    const base = typeof raw.normalize === 'function'
      ? raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      : raw;
    return base.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function buildNameIndex(roster){
    const map = new Map();
    (roster || []).forEach(p=>{
      const key = normalizePlayerName(p && p.name);
      if (key && p && p.id && !map.has(key)){
        map.set(key, p.id);
      }
    });
    return map;
  }

  function nameKey(name){
    const norm = normalizePlayerName(name);
    return norm ? `name:${norm}` : '';
  }

  function resolvePlayerId({ id, name, nameIndex }){
    if (id) return id;
    if (nameIndex){
      const hit = nameIndex.get(normalizePlayerName(name));
      if (hit) return hit;
    }
    return '';
  }

  function computeSeasonPlayerStats(matches, roster){
    // Returns { goals: {playerId: n}, assists: {playerId: n}, minutes:{playerId:n} }
    const goals = {};
    const assists = {};
    const minutes = {};
    const nameIndex = buildNameIndex(roster);

    const teamKey = matchTeamKey(state.teamName);

    (matches || []).forEach(m=>{
      if (!m) return;
      const homeKey = matchTeamKey(m.homeTeam || '');
      const awayKey = matchTeamKey(m.awayTeam || '');
      const side = isSameTeamName(homeKey, teamKey) ? 'home' : (isSameTeamName(awayKey, teamKey) ? 'away' : null);
      if (!side) return;

      const details = m.details && typeof m.details === 'object' ? m.details : null;
      const endMinute = details && Number.isFinite(Number(details.endMinute)) ? Number(details.endMinute) : 90;
      const timeline = details && Array.isArray(details.timeline) ? details.timeline : [];

      timeline.forEach(evt=>{
        if (!evt || evt.kind !== 'goal') return;
        if (evt.teamRef !== side) return;
        const scorerId = resolvePlayerId({ id: evt.scorerId || '', name: evt.scorerName || '', nameIndex }) || nameKey(evt.scorerName);
        const assistantId = resolvePlayerId({ id: evt.assistantId || '', name: evt.assistantName || '', nameIndex }) || nameKey(evt.assistantName);
        if (scorerId){
          goals[scorerId] = (goals[scorerId] || 0) + 1;
        }
        if (assistantId){
          assists[assistantId] = (assists[assistantId] || 0) + 1;
        }
      });

      // minutes played
      const startLineups = details && details.startLineups ? details.startLineups : null;
      const line = startLineups && startLineups[side] ? startLineups[side] : null;
      const xi = line && Array.isArray(line.xi) ? line.xi : [];
      const bench = line && Array.isArray(line.bench) ? line.bench : [];
      const subs = timeline.filter(evt=>evt && evt.kind === 'sub' && evt.teamRef === side);

      const outAt = {};
      const inAt = {};
      subs.forEach(s=>{
        const minute = Number(s.minute);
        if (!Number.isFinite(minute)) return;
        if (s.playerOutId) outAt[s.playerOutId] = minute;
        const inId = s.playerInId || resolvePlayerId({ id: '', name: s.playerInName || '', nameIndex }) || nameKey(s.playerInName);
        if (inId) inAt[inId] = minute;
      });

      xi.forEach(slot=>{
        const pid = resolvePlayerId({
          id: (slot && slot.player && slot.player.id) ? slot.player.id : (slot && slot.playerId ? slot.playerId : ''),
          name: slot && slot.player ? slot.player.name : '',
          nameIndex
        }) || nameKey(slot && slot.player ? slot.player.name : '');
        if (!pid) return;
        const out = outAt[pid];
        const played = Number.isFinite(out) ? Math.max(0, Math.min(endMinute, out)) : endMinute;
        minutes[pid] = (minutes[pid] || 0) + played;
      });

      // bench entries
      const benchIds = bench.map(p=>{
        return resolvePlayerId({ id: p && p.id ? p.id : '', name: p && p.name, nameIndex }) || nameKey(p && p.name);
      }).filter(Boolean);
      benchIds.forEach(pid=>{
        const start = inAt[pid];
        if (!Number.isFinite(start)) return;
        const played = Math.max(0, endMinute - start);
        minutes[pid] = (minutes[pid] || 0) + played;
      });
    });

    return { goals, assists, minutes };
  }

  function computeTeamGoalCountsFromMatches(matches){
    const counts = {};
    const stats = computeSeasonPlayerStats(matches, state.roster);
    Object.keys(stats.goals || {}).forEach(pid=>{
      counts[pid] = stats.goals[pid];
    });
    return counts;
  }

  function renderSquad(){
    if (!els.squadList) return;

    const roster = rosterWithSearch(state.roster);
    const mode = state.squadTab === 'position' ? 'position' : (state.squadTab === 'role' ? 'role' : 'group');
    const groups = groupRoster(roster, mode);

    if (!roster.length){
      const emptyMsg = t('No players yet. Use “Batch Add” to paste a full squad in seconds.', 'No players yet. Use “Batch Add” to paste a full squad in seconds.');
      els.squadList.innerHTML = `<div class="muted-small">${escapeHtml(emptyMsg)}</div>`;
      if (els.squadHint){
        const hint = t('Batch format example: “John Smith, ST” (one per line).', 'Batch format example: “John Smith, ST” (one per line).');
        els.squadHint.textContent = hint;
      }
      return;
    }

    const stats = state.playerStats;
    const goals = stats && stats.goals ? stats.goals : {};
    const assists = stats && stats.assists ? stats.assists : {};

    const container = document.createElement('div');

    groups.forEach(group=>{
      const groupPlayers = sortRoster(group.players);
      const title = document.createElement('div');
      title.style.margin = '12px 0 6px';
      title.style.fontWeight = '1000';
      title.style.color = '#0f172a';
      const groupKey = group.key || 'Other';
      const groupLabel = (state.squadTab === 'position' || state.squadTab === 'role')
        ? (getRoleLabel(groupKey) || groupKey)
        : groupKey;
      title.textContent = groupLabel;
      container.appendChild(title);

      const table = document.createElement('table');
      table.className = 'squad-table';
      table.innerHTML = `
        <thead>
          <tr>
            <th>#</th>
            <th>Name</th>
            <th>Pos</th>
            <th>OVR</th>
            <th>Fitness</th>
            <th>G</th>
            <th>A</th>
          </tr>
        </thead>
        <tbody></tbody>
      `;
      const tbody = table.querySelector('tbody');

      groupPlayers.forEach(player=>{
        const tr = document.createElement('tr');
        const pid = player.id || '';
        const primaryPos = normalizeRoleCode(player.primaryPosition || '');
        const secs = Array.isArray(player.secondaryPositions) ? player.secondaryPositions.map(normalizeRoleCode).filter(Boolean) : [];
        const posLabel = getRoleLabel(primaryPos) || primaryPos;
        const secLabel = secs.map(code=>getRoleLabel(code) || code).filter(Boolean).join(', ');
        const baseLabel = posLabel || secLabel || primaryPos || '—';
        const posText = secLabel && posLabel ? `${posLabel} (${secLabel})` : (secLabel || baseLabel);
        const fitness = Number.isFinite(Number(player.fitness)) ? Number(player.fitness) : 100;
        const fitnessPill = fitness < 50
          ? `<span class="badge-pill danger">${Math.round(fitness)}%</span>`
          : `<span class="badge-pill ok">${Math.round(fitness)}%</span>`;

        const injuryLabelRaw = String(player.injuryStatus || '').trim();
        const isInjured = Boolean(player.injured || injuryLabelRaw);
        const injuryLabel = injuryLabelRaw || (isInjured ? 'Injured' : '');

        const availabilityHtml = isInjured
          ? `<span class="badge-pill danger">${escapeHtml(injuryLabel)}</span> ${fitnessPill}`
          : fitnessPill;

        tr.innerHTML = `
          <td>${player.number ? escapeHtml(String(player.number)) : '—'}</td>
          <td><span class="player-link" data-player-id="${escapeHtml(pid)}">${escapeHtml(player.name || 'Player')}</span></td>
          <td>${escapeHtml(posText || '—')}</td>
          <td>${escapeHtml(String(player.rating || '—'))}</td>
          <td>${availabilityHtml}</td>
          <td>${escapeHtml(String(goals[pid] || 0))}</td>
          <td>${escapeHtml(String(assists[pid] || 0))}</td>
        `;
        tbody.appendChild(tr);
      });

      table.addEventListener('click', (evt)=>{
        const link = evt.target.closest('.player-link');
        if (!link) return;
        const pid = link.getAttribute('data-player-id');
        const player = state.roster.find(p=>p && p.id === pid);
        if (!player) return;
        openPlayerProfile(player);
      });

      container.appendChild(table);
    });

    els.squadList.innerHTML = '';
    els.squadList.appendChild(container);

    if (els.squadHint) els.squadHint.textContent = '';
  }

  function populatePositionSelect(selectEl){
    if (!selectEl) return;
    if (selectEl.__msReady) return;
    selectEl.__msReady = true;
    selectEl.innerHTML = '';
    POS_CODES.forEach(pos=>{
      const opt = document.createElement('option');
      opt.value = pos;
      opt.textContent = formatRoleWithCode(pos);
      selectEl.appendChild(opt);
    });
  }

  function openPlayerProfile(player){
    if (!player || !els.playerModal) return;
    editingPlayerId = player.id || null;

    populatePositionSelect(els.pfPrimary);

    const p = player;
    const attrs = p.attributes && typeof p.attributes === 'object' ? p.attributes : { technical: 10, mental: 10, physical: 10 };
    const primaryPos = normalizeRoleCode(p.primaryPosition || 'CM') || 'CM';
    const secondary = Array.isArray(p.secondaryPositions) ? p.secondaryPositions.map(normalizeRoleCode).filter(Boolean) : [];
    const roles = Array.isArray(p.roles) ? p.roles.map(normalizeRoleCode).filter(Boolean) : [];
    const posLabel = getRoleLabel(primaryPos) || primaryPos;

    if (els.playerModalTitle) els.playerModalTitle.textContent = `${p.name || 'Player'} — ${posLabel}`;
    if (els.playerModalSubtitle){
      els.playerModalSubtitle.textContent = state.teamType === 'First Team'
        ? 'First Team'
        : `${state.teamType} (Youth team)`;
    }

    if (els.pfName) els.pfName.value = p.name || '';
    if (els.pfAge) els.pfAge.value = p.age || '';
    if (els.pfNationality) els.pfNationality.value = p.nationality || '';
    if (els.pfFoot) els.pfFoot.value = p.foot || 'R';
    if (els.pfPrimary) els.pfPrimary.value = primaryPos;
    if (els.pfSecondary) els.pfSecondary.value = secondary.join(', ');
    if (els.pfRating) els.pfRating.value = p.rating || 70;
    if (els.pfNumber) els.pfNumber.value = p.number || '';
    if (els.pfFitness) els.pfFitness.value = Number.isFinite(Number(p.fitness)) ? Math.round(Number(p.fitness)) : 100;
    if (els.pfRoles) els.pfRoles.value = roles.join(', ');
    if (els.pfBio) els.pfBio.value = p.bio || '';

    const setAttr = (inputEl, outEl, val)=>{
      if (!inputEl || !outEl) return;
      inputEl.value = val;
      outEl.textContent = String(val);
    };
    setAttr(els.pfTech, els.pfTechVal, attrs.technical || 10);
    setAttr(els.pfMental, els.pfMentalVal, attrs.mental || 10);
    setAttr(els.pfPhysical, els.pfPhysicalVal, attrs.physical || 10);

    // Show match stats pills
    renderPlayerMatchStats(p.id);

    // Promote button only for youth teams
    if (els.promotePlayerBtn){
      els.promotePlayerBtn.style.display = (state.teamType === 'First Team') ? 'none' : 'inline-flex';
    }

    openModal(els.playerModal);
  }

  

  function computePlayerForm(playerId, maxMatches){
    const max = Number.isFinite(Number(maxMatches)) ? Number(maxMatches) : 5;
    const matches = filterMatchesBySeason(state.matchHistory || []);
    const teamKey = matchTeamKey(state.teamName);

    let counted = 0;
    let goals = 0;
    let assists = 0;

    for (let i = 0; i < matches.length; i++){
      if (counted >= max) break;
      const m = matches[i];
      if (!m) continue;

      const homeKey = matchTeamKey(m.homeTeam || '');
      const awayKey = matchTeamKey(m.awayTeam || '');
      const side = isSameTeamName(homeKey, teamKey) ? 'home' : (isSameTeamName(awayKey, teamKey) ? 'away' : null);
      if (!side) continue;

      const details = m.details && typeof m.details === 'object' ? m.details : null;
      const timeline = details && Array.isArray(details.timeline) ? details.timeline : null;
      if (!timeline) continue;

      counted += 1;

      timeline.forEach(evt=>{
        if (!evt) return;
        const kind = String(evt.kind || evt.type || '').toLowerCase();
        if (kind !== 'goal') return;
        if (evt.teamRef !== side) return;
        if (evt.scorerId && evt.scorerId === playerId) goals += 1;
        if (evt.assistantId && evt.assistantId === playerId) assists += 1;
      });
    }

    return { matches: counted, goals, assists };
  }

function renderPlayerMatchStats(playerId){
    if (!els.playerStatsPills) return;
    els.playerStatsPills.innerHTML = '';
    const stats = state.playerStats;
    const goals = stats && stats.goals ? stats.goals[playerId] || 0 : 0;
    const assists = stats && stats.assists ? stats.assists[playerId] || 0 : 0;
    const minutes = stats && stats.minutes ? stats.minutes[playerId] || 0 : 0;

    const mk = (label, value)=>{
      const div = document.createElement('div');
      div.className = 'badge-pill';
      div.textContent = `${label}: ${value}`;
      return div;
    };
    els.playerStatsPills.appendChild(mk('Goals', goals));
    els.playerStatsPills.appendChild(mk('Assists', assists));
    els.playerStatsPills.appendChild(mk('Minutes', minutes));

    const form = computePlayerForm(playerId, 5);
    const formLabel = form.matches ? `Form (last ${form.matches})` : 'Form (last 5)';
    const formValue = form.matches ? `${form.goals}G ${form.assists}A` : '—';
    els.playerStatsPills.appendChild(mk(formLabel, formValue));
  }

  function closePlayerProfile(){
    editingPlayerId = null;
    closeModal(els.playerModal);
  }

  function collectPlayerFormPayload(){
    const payload = {};
    const normalizeList = (value, limit)=>{
      const arr = Array.isArray(value) ? value : String(value || '').split(',');
      return Array.from(new Set(arr.map(s=>normalizeRoleCode(String(s || '').trim())).filter(Boolean))).slice(0, limit);
    };
    payload.id = editingPlayerId || undefined;
    payload.name = String(els.pfName && els.pfName.value ? els.pfName.value : '').trim();
    payload.age = els.pfAge && els.pfAge.value !== '' ? Number(els.pfAge.value) : undefined;
    payload.nationality = String(els.pfNationality && els.pfNationality.value ? els.pfNationality.value : '').trim();
    payload.foot = els.pfFoot ? els.pfFoot.value : 'R';
    payload.primaryPosition = normalizeRoleCode(els.pfPrimary ? els.pfPrimary.value : 'CM') || 'CM';
    payload.secondaryPositions = normalizeList(els.pfSecondary && els.pfSecondary.value, 3);
    payload.rating = els.pfRating && els.pfRating.value !== '' ? Number(els.pfRating.value) : undefined;
    payload.number = els.pfNumber && els.pfNumber.value !== '' ? Number(els.pfNumber.value) : null;
    payload.fitness = els.pfFitness && els.pfFitness.value !== '' ? Number(els.pfFitness.value) : undefined;
    payload.roles = normalizeList(els.pfRoles && els.pfRoles.value, 8);
    payload.bio = String(els.pfBio && els.pfBio.value ? els.pfBio.value : '').trim().slice(0, 240);
    payload.attributes = {
      technical: Number(els.pfTech ? els.pfTech.value : 10),
      mental: Number(els.pfMental ? els.pfMental.value : 10),
      physical: Number(els.pfPhysical ? els.pfPhysical.value : 10)
    };
    return payload;
  }

  function savePlayerFromModal(){
    if (!ensureCanEditRoster()) return;
    if (!window.MS || typeof MS.upsertClubPlayer !== 'function'){
      alert('Roster editing unavailable.');
      return;
    }
    const payload = normalizePlayerPositions(collectPlayerFormPayload());
    if (!payload.name){
      alert('Player name is required.');
      return;
    }
    MS.upsertClubPlayer(state.teamName, payload, state.teamType);
    closePlayerProfile();
    refreshAll();
  }

  function deletePlayerFromModal(){
    if (!editingPlayerId) return;
    if (!ensureCanEditRoster()) return;
    if (!window.MS || typeof MS.deleteClubPlayer !== 'function') return;
    const ok = confirm('Delete this player from the squad?');
    if (!ok) return;
    MS.deleteClubPlayer(state.teamName, editingPlayerId, state.teamType);
    closePlayerProfile();
    refreshAll();
  }

  function promotePlayer(){
    if (!editingPlayerId) return;
    if (state.teamType === 'First Team') return;
    if (!ensureCanEditRoster()) return;
    if (!window.MS || typeof MS.upsertClubPlayer !== 'function') return;

    const player = state.roster.find(p=>p && p.id === editingPlayerId);
    if (!player) return;

    const ok = confirm('Promote this player to the First Team? (They will be removed from the youth squad.)');
    if (!ok) return;

    MS.upsertClubPlayer(state.teamName, player, 'First Team');
    MS.deleteClubPlayer(state.teamName, editingPlayerId, state.teamType);

    closePlayerProfile();
    refreshAll();
  }

  function addNewPlayer(){
    if (!ensureCanEditRoster()) return;
    populatePositionSelect(els.pfPrimary);
    editingPlayerId = null;
    if (els.playerModalTitle) els.playerModalTitle.textContent = 'New player';
    if (els.playerModalSubtitle) els.playerModalSubtitle.textContent = state.teamType;

    if (els.pfName) els.pfName.value = '';
    if (els.pfAge) els.pfAge.value = '';
    if (els.pfNationality) els.pfNationality.value = '';
    if (els.pfFoot) els.pfFoot.value = 'R';
    if (els.pfPrimary) els.pfPrimary.value = 'CM';
    if (els.pfSecondary) els.pfSecondary.value = '';
    if (els.pfRating) els.pfRating.value = 70;
    if (els.pfNumber) els.pfNumber.value = '';
    if (els.pfFitness) els.pfFitness.value = 100;
    if (els.pfRoles) els.pfRoles.value = '';
    if (els.pfBio) els.pfBio.value = '';

    const setAttr = (inputEl, outEl, val)=>{
      if (!inputEl || !outEl) return;
      inputEl.value = val;
      outEl.textContent = String(val);
    };
    setAttr(els.pfTech, els.pfTechVal, 10);
    setAttr(els.pfMental, els.pfMentalVal, 10);
    setAttr(els.pfPhysical, els.pfPhysicalVal, 10);

    if (els.playerStatsPills) els.playerStatsPills.innerHTML = '';
    if (els.promotePlayerBtn) els.promotePlayerBtn.style.display = 'none';
    openModal(els.playerModal);
  }

  function openClubModal(){
    if (!els.clubModal) return;
    const meta = getClubMeta(state.teamName);
    if (els.clubMottoInput) els.clubMottoInput.value = meta.motto || '';
    if (els.clubCountryInput) els.clubCountryInput.value = meta.country || '';
    if (els.clubFoundedInput) els.clubFoundedInput.value = meta.founded || '';
    if (els.clubStadiumInput) els.clubStadiumInput.value = meta.stadium || '';
    if (els.clubCapacityInput) els.clubCapacityInput.value = meta.capacity || '';
    if (els.clubBioInput) els.clubBioInput.value = meta.bio || '';
    updateNationalLockUI();
    openModal(els.clubModal);
  }

  function saveClubModal(){
    const existing = getClubMeta(state.teamName);
    const locked = state.isNationalTeam === true;
    const meta = {
      motto: locked
        ? existing.motto || ''
        : String(els.clubMottoInput && els.clubMottoInput.value ? els.clubMottoInput.value : '').trim().slice(0,90),
      country: locked
        ? existing.country || ''
        : String(els.clubCountryInput && els.clubCountryInput.value ? els.clubCountryInput.value : '').trim().slice(0,60),
      founded: locked
        ? existing.founded || ''
        : String(els.clubFoundedInput && els.clubFoundedInput.value ? els.clubFoundedInput.value : '').trim().slice(0,10),
      stadium: String(els.clubStadiumInput && els.clubStadiumInput.value ? els.clubStadiumInput.value : '').trim().slice(0,60),
      capacity: String(els.clubCapacityInput && els.clubCapacityInput.value ? els.clubCapacityInput.value : '').trim().slice(0,12),
      bio: String(els.clubBioInput && els.clubBioInput.value ? els.clubBioInput.value : '').trim().slice(0,240)
    };
    saveClubMeta(state.teamName, meta);
    closeModal(els.clubModal);
    updateHeader();
  }

  function doBatchAdd(){
    if (!ensureCanEditRoster()) return;
    if (!window.MSSquadPaste || typeof MSSquadPaste.open !== 'function'){
      alert('Batch add unavailable.');
      return;
    }
    MSSquadPaste.open(state.teamName, {
      teamType: state.teamType,
      onApplied: ()=>{
        refreshAll();
      }
    });
  }

  function doExport(){
    const roster = state.roster || [];
    const payload = JSON.stringify(roster, null, 2);
    const copied = (()=>{ // prefer clipboard API when available
      try{
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function'){
          navigator.clipboard.writeText(payload);
          return true;
        }
      }catch(err){}
      return false;
    })();
    if (copied){
      alert('Squad JSON copied to clipboard. Paste it wherever you like.');
      return;
    }
    // Fallback: show prompt for manual copy
    prompt('Copy this squad JSON:', payload);
  }

  function doImport(){
    if (!ensureCanEditRoster()) return;
    const raw = prompt('Paste squad JSON (array of players):');
    if (!raw) return;
    const data = safeParse(raw, null);
    if (!Array.isArray(data)){
      alert('Invalid JSON — expected an array.');
      return;
    }
    const normalized = data.map(normalizePlayerPositions).filter(p=>p && typeof p === 'object');
    if (!window.MS || typeof MS.saveClubRoster !== 'function'){
      alert('Roster import unavailable.');
      return;
    }
    MS.saveClubRoster(state.teamName, normalized, state.teamType);
    refreshAll();
  }

  function doReset(){
    if (!ensureCanEditRoster()) return;
    const ok = confirm('Reset this squad? This removes all players for this team type.');
    if (!ok) return;
    if (!window.MS || typeof MS.clearClubRoster !== 'function'){
      alert('Reset unavailable.');
      return;
    }
    MS.clearClubRoster(state.teamName, state.teamType);
    // keep lineup prefs but clear assignments
    if (typeof MS.saveClubLineupPrefs === 'function'){
      MS.saveClubLineupPrefs(state.teamName, 'Default', {}, state.teamType);
    }
    refreshAll();
  }

  function loadRoster(){
    if (!window.MS || typeof MS.getClubRoster !== 'function') return [];
    const roster = MS.getClubRoster(state.teamName, state.teamType) || [];
    return Array.isArray(roster) ? roster.map(normalizePlayerPositions) : [];
  }

  function loadLastUsedLineup(){
    if (!window.MS || typeof MS.getClubLineupPrefs !== 'function') return null;
    return MS.getClubLineupPrefs(state.teamName, state.teamType);
  }

  function buildLineupFromPrefs(){
    if (!window.MS || typeof MS.buildLineup !== 'function') return null;
    const prefs = loadLastUsedLineup();
    const formation = prefs && prefs.formation ? prefs.formation : 'Default';
    const slots = prefs && prefs.slots ? prefs.slots : null;
    const lineup = MS.buildLineup(state.teamName, formation, slots, state.teamType);
    return lineup;
  }

  function updateLineupState(nextLineup){
    state.lineup = nextLineup;
    if (!state.lineup) return;

    // Keep formation select synced
    if (els.formationSelect){
      try{ els.formationSelect.value = state.lineup.formation || 'Default'; }catch(err){}
    }

    // Persist as last-used lineup
    if (window.MS && typeof MS.saveClubLineupPrefs === 'function'){
      MS.saveClubLineupPrefs(state.teamName, state.lineup.formation || 'Default', state.lineup.slots || {}, state.teamType);
    }
  }

  function handleSwap(evt){
    if (!evt || !state.lineup) return;
    const source = evt.source;
    const target = evt.target;
    if (!source || !target) return;

    const lineup = state.lineup;

    const xi = Array.isArray(lineup.xi) ? lineup.xi : [];
    const bench = Array.isArray(lineup.bench) ? lineup.bench : [];

    function idxInXi(slotKey){
      return xi.findIndex(s=>s && s.slotKey === slotKey);
    }
    function idxInBench(pid){
      return bench.findIndex(p=>p && p.id === pid);
    }

    // Source info
    const sIsSlot = source.kind === 'slot';
    const tIsSlot = target.kind === 'slot';

    if (sIsSlot && tIsSlot){
      const a = idxInXi(source.slotKey);
      const b = idxInXi(target.slotKey);
      if (a < 0 || b < 0) return;
      const tmp = xi[a].player;
      xi[a].player = xi[b].player;
      xi[b].player = tmp;
    } else if (sIsSlot && !tIsSlot){
      const a = idxInXi(source.slotKey);
      const b = idxInBench(target.playerId);
      if (a < 0 || b < 0) return;
      const tmp = xi[a].player;
      xi[a].player = bench[b];
      bench[b] = tmp;
    } else if (!sIsSlot && tIsSlot){
      const a = idxInBench(source.playerId);
      const b = idxInXi(target.slotKey);
      if (a < 0 || b < 0) return;
      const tmp = bench[a];
      bench[a] = xi[b].player;
      xi[b].player = tmp;
    } else {
      // bench ↔ bench (reorder)
      const a = idxInBench(source.playerId);
      const b = idxInBench(target.playerId);
      if (a < 0 || b < 0) return;
      const tmp = bench[a];
      bench[a] = bench[b];
      bench[b] = tmp;
    }

    // Rebuild slots mapping from XI
    const nextSlots = {};
    xi.forEach(slot=>{
      if (!slot || !slot.slotKey) return;
      if (slot.player && slot.player.id){
        nextSlots[slot.slotKey] = slot.player.id;
      }
    });
    lineup.slots = nextSlots;

    // Update
    updateLineupState(lineup);
    renderFormation();
    renderReadiness();
  }

  function renderFormation(){
    if (!els.formationCard || !window.MSFormationCard) return;
    const card = els.formationCard;
    const lineup = state.lineup;
    if (!lineup) return;

    MSFormationCard.render(card, lineup, {
      teamName: getDisplayName(state.teamName),
      formation: lineup.formation || 'Default',
      interactive: true,
      canPlay: (window.MS && typeof MS.canPlayerPlayPosition === 'function') ? MS.canPlayerPlayPosition : null,
      goalCounts: state.goalCounts || {},
      emptyBenchLabel: t('No bench players yet.', 'No bench players yet.')
    });
    MSFormationCard.bindInteractions(card, {
      interactive: true,
      onSwap: handleSwap
    });
    const tn = card.querySelector('.team-name');
    if (tn) tn.textContent = getDisplayName(state.teamName);
  }

  function renderReadiness(){
    if (!state.lineup) return;
    const xi = Array.isArray(state.lineup.xi) ? state.lineup.xi : [];
    const bench = Array.isArray(state.lineup.bench) ? state.lineup.bench : [];
    const canPlay = (window.MS && typeof MS.canPlayerPlayPosition === 'function') ? MS.canPlayerPlayPosition : null;

    let inPos = 0;
    let lowFitness = 0;

    xi.forEach(slot=>{
      if (!slot || !slot.player) return;
      const p = slot.player;
      const pos = slot.position;
      if (!canPlay || canPlay(p, pos)) inPos += 1;
      const fitness = Number.isFinite(Number(p.fitness)) ? Number(p.fitness) : 100;
      if (fitness < 60) lowFitness += 1;
    });

    const chemistry = xi.length ? Math.round((inPos / xi.length) * 100) : 0;

    if (els.chemistryPill){
      const label = t('Chemistry: {value}%', 'Chemistry: {value}%').replace('{value}', chemistry);
      els.chemistryPill.textContent = label;
      els.chemistryPill.classList.toggle('danger', chemistry < 70);
      els.chemistryPill.classList.toggle('ok', chemistry >= 70);
    }
    if (els.fitnessPill){
      const fitnessLabel = lowFitness
        ? t('Fitness: {value} low', 'Fitness: {value} low').replace('{value}', lowFitness)
        : t('Fitness: OK', 'Fitness: OK');
      els.fitnessPill.textContent = fitnessLabel;
      els.fitnessPill.classList.toggle('danger', lowFitness > 0);
      els.fitnessPill.classList.toggle('ok', lowFitness === 0);
    }
    if (els.benchPill){
      const benchLabel = t('Bench: {value}', 'Bench: {value}').replace('{value}', bench.length);
      els.benchPill.textContent = benchLabel;
    }
  }

  function refreshSavedLineups(){
    if (!els.loadLineupSelect || !window.MS) return;
    if (typeof MS.listClubSavedLineups !== 'function'){
      els.loadLineupSelect.innerHTML = '';
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = t('No saved lineups', 'No saved lineups');
      els.loadLineupSelect.appendChild(opt);
      return;
    }
    const list = MS.listClubSavedLineups(state.teamName, state.teamType) || [];
    els.loadLineupSelect.innerHTML = '';
    const base = document.createElement('option');
    base.value = '';
    base.textContent = list.length ? t('Select saved lineup…', 'Select saved lineup…') : t('No saved lineups', 'No saved lineups');
    els.loadLineupSelect.appendChild(base);
    list.slice().reverse().forEach(item=>{
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = `${item.name} — ${item.formation || 'Default'}`;
      els.loadLineupSelect.appendChild(opt);
    });
    updateDeleteLineupState();
  }

  function saveLineup(){
    if (!state.lineup) return;
    if (!window.MS || typeof MS.saveNamedClubLineup !== 'function'){
      alert('Saved lineups unavailable.');
      return;
    }
    const name = prompt('Lineup name (e.g., vs Big Teams):', 'My XI');
    if (!name) return;

    const benchIds = Array.isArray(state.lineup.bench) ? state.lineup.bench.map(p=>p && p.id ? p.id : '').filter(Boolean) : null;
    MS.saveNamedClubLineup(state.teamName, state.teamType, name, state.lineup.formation || 'Default', state.lineup.slots || {}, benchIds);
    refreshSavedLineups();
  }

  function reorderBench(lineup, benchIds){
    if (!lineup || !Array.isArray(lineup.bench) || !Array.isArray(benchIds) || !benchIds.length) return lineup;
    const index = {};
    benchIds.forEach((id, i)=>{ if (id) index[id] = i; });
    lineup.bench.sort((a,b)=>{
      const ia = a && a.id && index[a.id] !== undefined ? index[a.id] : 9999;
      const ib = b && b.id && index[b.id] !== undefined ? index[b.id] : 9999;
      if (ia !== ib) return ia - ib;
      return String(a && a.name ? a.name : '').localeCompare(String(b && b.name ? b.name : ''));
    });
    return lineup;
  }

  function loadLineup(){
    if (!els.loadLineupSelect) return;
    const id = els.loadLineupSelect.value;
    if (!id) return;
    if (!window.MS || typeof MS.listClubSavedLineups !== 'function' || typeof MS.buildLineup !== 'function') return;

    const list = MS.listClubSavedLineups(state.teamName, state.teamType) || [];
    const item = list.find(l=>l && l.id === id);
    if (!item) return;

    const lineup = MS.buildLineup(state.teamName, item.formation || 'Default', item.slots || {}, state.teamType);
    reorderBench(lineup, item.benchIds);
    updateLineupState(lineup);
    renderFormation();
    renderReadiness();
  }

  function deleteLineup(){
    if (!els.loadLineupSelect) return;
    const id = els.loadLineupSelect.value;
    if (!id){
      alert('Select a saved lineup to delete.');
      return;
    }
    if (!window.MS || typeof MS.deleteNamedClubLineup !== 'function'){
      alert('Deleting saved lineups is unavailable.');
      return;
    }
    const list = MS.listClubSavedLineups ? MS.listClubSavedLineups(state.teamName, state.teamType) || [] : [];
    const item = list.find(l=>l && l.id === id);
    const name = item && item.name ? item.name : 'this lineup';
    const confirmed = window.confirm(`Delete "${name}"? This cannot be undone.`);
    if (!confirmed) return;
    const ok = MS.deleteNamedClubLineup(state.teamName, state.teamType, id);
    if (ok === false){
      alert('Unable to delete this lineup. Please try again.');
      return;
    }
    refreshSavedLineups();
    if (els.loadLineupSelect) els.loadLineupSelect.value = '';
    updateDeleteLineupState();
  }

  function updateDeleteLineupState(){
    if (!els.deleteLineupBtn || !els.loadLineupSelect) return;
    const hasSelection = !!els.loadLineupSelect.value;
    els.deleteLineupBtn.disabled = !hasSelection;
  }

  function setTacticPreset(preset){
    const p = String(preset || '').toLowerCase();
    state.tacticPreset = p || 'balanced';
    // Simple instruction defaults
    if (p === 'attacking'){
      state.tactics.mentality = 'Attacking';
      state.tactics.width = 65;
      state.tactics.press = 70;
    } else if (p === 'defensive'){
      state.tactics.mentality = 'Defensive';
      state.tactics.width = 45;
      state.tactics.press = 40;
    } else {
      state.tactics.mentality = 'Balanced';
      state.tactics.width = 50;
      state.tactics.press = 50;
    }
    applyTacticsToUI();
    persistTactics();
  }

  function applyTacticsToUI(){
    if (els.mentalitySelect) els.mentalitySelect.value = state.tactics.mentality || 'Balanced';
    if (els.widthRange) els.widthRange.value = String(Number(state.tactics.width || 50));
    if (els.pressRange) els.pressRange.value = String(Number(state.tactics.press || 50));

    if (els.tacticPresets){
      Array.from(els.tacticPresets.querySelectorAll('button[data-preset]')).forEach(btn=>{
        const key = String(btn.getAttribute('data-preset') || '').toLowerCase();
        btn.classList.toggle('active', key === state.tacticPreset);
      });
    }
  }

  function persistTactics(){
    saveTactics(state.teamName, state.teamType, Object.assign({}, state.tactics, { preset: state.tacticPreset }));
  }

  function loadTacticsToState(){
    const t = getTactics(state.teamName, state.teamType);
    state.tacticPreset = String(t.preset || 'balanced').toLowerCase();
    state.tactics = { mentality: t.mentality || 'Balanced', width: Number(t.width || 50), press: Number(t.press || 50) };
  }

  function isNeutralVenue(match){
    if (!match) return false;
    if (match.isNeutral === true) return true;
    if (match.homeAdvantage === false) return true;
    const level = String(match.homeAdvantageLevel || '').toLowerCase();
    if (level === 'neutral' || level === 'none') return true;
    const detailLevel = match.details && match.details.homeAdvantageLevel
      ? String(match.details.homeAdvantageLevel).toLowerCase()
      : '';
    if (detailLevel === 'neutral' || detailLevel === 'none') return true;
    if (match.details && match.details.homeAdvantage === false) return true;
    if (match.details && match.details.isNeutral === true) return true;
    return false;
  }

  function renderMatchHistory(){
    if (!els.matchHistoryList) return;

    const all = state.matchHistory || [];
    const filtered = filterMatchesBySeason(all);

    if (!filtered.length){
      const emptyText = t('No matches recorded for this team yet. Play a match to populate history.', 'No matches recorded for this team yet. Play a match to populate history.');
      els.matchHistoryList.innerHTML = `<div class="muted-small">${escapeHtml(emptyText)}</div>`;
      if (els.matchHistoryHint) els.matchHistoryHint.textContent = '';
      return;
    }

    const teamKey = matchTeamKey(state.teamName);

    const listEl = document.createElement('div');
    listEl.className = 'match-list';

    filtered.forEach(match=>{
      const home = match.homeTeam || '';
      const away = match.awayTeam || '';
      const homeKey = matchTeamKey(home);
      const awayKey = matchTeamKey(away);
      const isHome = isSameTeamName(homeKey, teamKey);
      const opp = isHome ? away : home;

      const hs = Number(match.homeScore || 0);
      const as = Number(match.awayScore || 0);
      const our = isHome ? hs : as;
      const their = isHome ? as : hs;
      const result = our > their ? 'W' : our < their ? 'L' : 'D';
      const resultClass = result === 'W' ? 'result-win' : result === 'L' ? 'result-loss' : 'result-draw';
      const resultLabel = result === 'W'
        ? t('Win', 'Win')
        : result === 'L'
          ? t('Loss', 'Loss')
          : t('Draw', 'Draw');

      const comp = match.competition || t('Quick Match', 'Quick Match');
      const date = match.date || '';
      const venueTag = isNeutralVenue(match)
        ? t('Neutral', 'Neutral')
        : (isHome ? t('Home', 'Home') : t('Away', 'Away'));

      const wrapper = document.createElement('div');
      wrapper.className = 'match-item';
      wrapper.innerHTML = `
        <div class="match-top">
          <div>
            <div style="font-weight:1000;color:#0f172a;">${escapeHtml(getDisplayName(state.teamName))} vs ${escapeHtml(getDisplayName(opp))}</div>
            <div class="match-meta">${escapeHtml(date)} • ${escapeHtml(comp)} • ${escapeHtml(venueTag)}</div>
          </div>
          <div style="display:flex;gap:10px;align-items:center;">
            <div class="match-score">${escapeHtml(String(hs))} - ${escapeHtml(String(as))}</div>
            <div class="match-result ${resultClass}" title="${escapeHtml(resultLabel)}">${escapeHtml(result)}</div>
            <button class="match-toggle" type="button">${escapeHtml(t('Details', 'Details'))}</button>
          </div>
        </div>
        <div class="match-expand"></div>
      `;

      const expand = wrapper.querySelector('.match-expand');
      const toggle = wrapper.querySelector('.match-toggle');

      const details = match.details && typeof match.details === 'object' ? match.details : null;
      expand.innerHTML = buildMatchDetailsHtml(match, details);

      toggle.addEventListener('click', ()=>{
        wrapper.classList.toggle('open');
        toggle.textContent = wrapper.classList.contains('open') ? t('Hide', 'Hide') : t('Details', 'Details');
      });

      listEl.appendChild(wrapper);
    });

    els.matchHistoryList.innerHTML = '';
    els.matchHistoryList.appendChild(listEl);

    if (els.matchHistoryHint){
      const total = filtered.length;
      const hint = total
        ? t('Showing {count} matches.', 'Showing {count} matches.').replace('{count}', total)
        : '';
      els.matchHistoryHint.textContent = hint;
    }
  }

  function buildMatchDetailsHtml(match, details){
    if (!details){
      const empty = t('No detailed timeline saved for this match.', 'No detailed timeline saved for this match.');
      return `<div class="muted-small">${escapeHtml(empty)}</div>`;
    }
    const timeline = Array.isArray(details.timeline) ? details.timeline.slice() : [];
    timeline.sort((a,b)=>Number(a.minute||0) - Number(b.minute||0));

    const homeName = match.homeTeam || t('Home', 'Home');
    const awayName = match.awayTeam || t('Away', 'Away');

    const goalRows = timeline.filter(e=>e && e.kind === 'goal');
    const subRows = timeline.filter(e=>e && e.kind === 'sub');

    const lineups = details.startLineups && typeof details.startLineups === 'object' ? details.startLineups : null;

    const lineupHtml = lineups
      ? `
        <div style="margin-top:10px;">
          <div class="muted-small" style="font-weight:900;margin-bottom:6px;">${escapeHtml(t('Lineups', 'Lineups'))}</div>
          <div class="two-col">
            <div>
              <div class="muted-small" style="font-weight:900;margin-bottom:6px;">${escapeHtml(getDisplayName(homeName))}</div>
              ${renderLineupList(lineups.home)}
            </div>
            <div>
              <div class="muted-small" style="font-weight:900;margin-bottom:6px;text-align:right;">${escapeHtml(getDisplayName(awayName))}</div>
              ${renderLineupList(lineups.away, true)}
            </div>
          </div>
        </div>
      `
      : '';

    const goalsHtml = goalRows.length
      ? `
        <div style="margin-top:10px;">
          <div class="muted-small" style="font-weight:900;margin-bottom:6px;">${escapeHtml(t('Goals & assists', 'Goals & assists'))}</div>
          ${renderGoalsList(goalRows, homeName, awayName)}
        </div>
      `
      : '';

    const subsHtml = subRows.length
      ? `
        <div style="margin-top:10px;">
          <div class="muted-small" style="font-weight:900;margin-bottom:6px;">${escapeHtml(t('Substitutions', 'Substitutions'))}</div>
          ${renderSubsList(subRows, homeName, awayName)}
        </div>
      `
      : '';

    const timelineHtml = timeline.length
      ? `
        <div style="margin-top:10px;">
          <div class="muted-small" style="font-weight:900;margin-bottom:6px;">${escapeHtml(t('Timeline', 'Timeline'))}</div>
          ${renderTimeline(timeline, homeName, awayName)}
        </div>
      `
      : `<div class="muted-small">${escapeHtml(t('No goals or substitutions recorded.', 'No goals or substitutions recorded.'))}</div>`;

    return lineupHtml + goalsHtml + subsHtml + timelineHtml;
  }

  function renderLineupList(lineup, alignRight){
    const data = lineup && typeof lineup === 'object' ? lineup : null;
    if (!data) return '<div class="muted-small">—</div>';
    const xi = Array.isArray(data.xi) ? data.xi : [];
    const bench = Array.isArray(data.bench) ? data.bench : [];
    const list = xi.map(s=>{
      const p = s && s.player ? s.player : null;
      if (!p) return '';
      const pos = s.position || p.primaryPosition || '';
      return `<div class="muted-small" style="font-weight:800;${alignRight?'text-align:right;':''}">${escapeHtml(pos)} — ${escapeHtml(p.name || 'Player')}</div>`;
    }).join('');

    const benchList = bench.map(p=>{
      if (!p) return '';
      return `<span class="badge-pill" style="margin:4px 4px 0 0;${alignRight?'float:right;':''}">${escapeHtml(p.name || 'Player')}</span>`;
    }).join('');

    return `
      <div>${list || '<div class="muted-small">—</div>'}</div>
      <div style="margin-top:6px;overflow:hidden;">${benchList || `<div class="muted-small">${escapeHtml(t('Bench: —', 'Bench: —'))}</div>`}</div>
    `;
  }

  function renderGoalsList(goals, homeName, awayName){
    const rows = (goals || []).map(e=>{
      const scorer = e.scorerName || '—';
      const assist = e.assistantName ? ` (A: ${escapeHtml(e.assistantName)})` : '';
      const scoreText = e.scoreText ? ` • ${e.scoreText}` : '';
      const side = e.teamRef === 'home' ? homeName : awayName;
      return `<div class="muted-small" style="font-weight:800;">${escapeHtml(String(e.minute||''))}' • ${escapeHtml(getDisplayName(side))} — ⚽ ${escapeHtml(scorer)}${assist}${escapeHtml(scoreText)}</div>`;
    }).join('');
    return rows || '<div class="muted-small">—</div>';
  }

  function renderSubsList(subs, homeName, awayName){
    const rows = (subs || []).map(e=>{
      const out = e.playerOutName || '—';
      const inn = e.playerInName || '—';
      const side = e.teamRef === 'home' ? homeName : awayName;
      return `<div class="muted-small" style="font-weight:800;">${escapeHtml(String(e.minute||''))}' • ${escapeHtml(getDisplayName(side))} — ↔ ${escapeHtml(out)} → ${escapeHtml(inn)}</div>`;
    }).join('');
    return rows || '<div class="muted-small">—</div>';
  }

  function renderTimeline(events, homeName, awayName){
    const rows = (events || []).map(e=>{
      const minute = `${e.minute || ''}'`;
      const left = e.teamRef === 'home' ? timelinePill(e) : '';
      const right = e.teamRef === 'away' ? timelinePill(e) : '';
      return `
        <div class="timeline-row">
          <div class="timeline-side home">${left}</div>
          <div class="timeline-minute">${escapeHtml(minute)}</div>
          <div class="timeline-side away">${right}</div>
        </div>
      `;
    }).join('');
    return `<div class="timeline">${rows}</div>`;
  }

  function timelinePill(e){
    if (!e) return '';
    if (e.kind === 'goal'){
      const scorer = e.scorerName || '—';
      const assist = e.assistantName ? ` <span class="muted">(${escapeHtml(e.assistantName)})</span>` : '';
      const score = e.scoreText ? `<span class="muted">${escapeHtml(e.scoreText)}</span>` : '';
      return `<span class="timeline-pill">⚽ <strong>${escapeHtml(scorer)}</strong>${assist} ${score}</span>`;
    }
    if (e.kind === 'sub'){
      const out = e.playerOutName || '—';
      const inn = e.playerInName || '—';
      return `<span class="timeline-pill">↔ <strong>${escapeHtml(out)}</strong> <span class="muted">→</span> <strong>${escapeHtml(inn)}</strong></span>`;
    }
    return '';
  }

  function renderFormChips(values){
    const list = Array.isArray(values) ? values : [];
    if (!list.length) return '—';
    return list.map(code=>{
      const c = String(code || '').toUpperCase();
      const cls = c === 'W' ? 'form-chip form-win' : c === 'L' ? 'form-chip form-loss' : 'form-chip form-draw';
      const label = c === 'W' ? t('Win', 'Win') : c === 'L' ? t('Loss', 'Loss') : t('Draw', 'Draw');
      return `<span class="${cls}" title="${label}">${escapeHtml(c)}</span>`;
    }).join('');
  }

  function renderSeasonOverview(){
    if (!els.seasonKpis) return;
    const matches = filterMatchesBySeason(state.matchHistory || []);
    if (!matches.length){
      els.seasonKpis.innerHTML = '';
      if (els.seasonHint) els.seasonHint.textContent = t('Play matches to populate season data.', 'Play matches to populate season data.');
      return;
    }
    const teamKey = matchTeamKey(state.teamName);

    let played = 0, wins = 0, draws = 0, losses = 0;
    const form = [];

    matches.forEach(m=>{
      const homeKey = matchTeamKey(m.homeTeam || '');
      const awayKey = matchTeamKey(m.awayTeam || '');
      const isHome = isSameTeamName(homeKey, teamKey);
      if (!isHome && !isSameTeamName(awayKey, teamKey)) return;

      played += 1;
      const hs = Number(m.homeScore || 0);
      const as = Number(m.awayScore || 0);
      const our = isHome ? hs : as;
      const their = isHome ? as : hs;
      if (our > their){ wins += 1; form.push('W'); }
      else if (our < their){ losses += 1; form.push('L'); }
      else { draws += 1; form.push('D'); }
    });

    const points = wins * 3 + draws;
    const formValues = form.slice(-5);
    const participationCount = countCompetitionParticipation(state.teamName);

    const kpis = [
      { label: t('Played', 'Played'), value: played },
      { label: t('Points', 'Points'), value: points },
      { label: t('W-D-L', 'W-D-L'), value: `${wins}-${draws}-${losses}` },
      { label: t('Leagues & cups participation', 'Leagues & cups participation'), value: participationCount },
      { label: t('Form (last 5)', 'Form (last 5)'), value: formValues, kind:'form' }
    ];

    els.seasonKpis.innerHTML = '';
    kpis.forEach(k=>{
      const div = document.createElement('div');
      div.className = 'small-kpi';
      const valueHtml = k.kind === 'form'
        ? renderFormChips(Array.isArray(k.value) ? k.value : [])
        : escapeHtml(String(k.value));
      const valueClass = k.kind === 'form' ? 'kpi-value kpi-form' : 'kpi-value';
      div.innerHTML = `<div class="kpi-label">${escapeHtml(k.label)}</div><div class="${valueClass}">${valueHtml}</div>`;
      els.seasonKpis.appendChild(div);
    });

    if (els.seasonHint){
      els.seasonHint.textContent = t('Participation totals sync from your created leagues/cups, domestic leagues, Champions League, and Super League runs on this device.', 'Participation totals sync from your created leagues/cups, domestic leagues, Champions League, and Super League runs on this device.');
    }
  }

  

  function computePrimaryLeagueName(){
    const user = getUser();
    if (!user || !Array.isArray(user.createdLeagues)) return '';
    const teamKey = matchTeamKey(state.teamName);

    const candidates = user.createdLeagues
      .filter(l=>{
        if (!l || !l.standings || typeof l.standings !== 'object') return false;
        const keys = Object.keys(l.standings || {});
        return keys.some(name=>matchTeamKey(name) === teamKey);
      })
      .slice()
      .sort((a,b)=>Number(b.updatedAt||b.createdAt||0) - Number(a.updatedAt||a.createdAt||0));

    if (!candidates.length) return '';
    return String(candidates[0].name || '').trim();
  }

function computeLeaguePosition(){
    const user = getUser();
    if (!user || !Array.isArray(user.createdLeagues)) return '';
    const teamKey = matchTeamKey(state.teamName);

    // Find most recently updated league containing this team & having standings.
    const candidates = user.createdLeagues
      .filter(l=>{
        if (!l || !l.standings || typeof l.standings !== 'object') return false;
        const keys = Object.keys(l.standings || {});
        return keys.some(name=>matchTeamKey(name) === teamKey);
      })
      .slice()
      .sort((a,b)=>Number(b.updatedAt||b.createdAt||0) - Number(a.updatedAt||a.createdAt||0));

    if (!candidates.length) return '';
    const league = candidates[0];
    const standings = league.standings || {};
    const table = Object.keys(standings).map(name=>{
      const rec = standings[name] || {};
      return {
        name,
        key: matchTeamKey(name),
        pts: Number(rec.points || 0),
        gd: Number(rec.goalDifference || 0),
        gf: Number(rec.goalsFor || 0)
      };
    });
    table.sort((a,b)=>{
      if (b.pts !== a.pts) return b.pts - a.pts;
      if (b.gd !== a.gd) return b.gd - a.gd;
      return b.gf - a.gf;
    });

    const idx = table.findIndex(t=>t.key === teamKey);
    if (idx < 0) return '';
    return `${idx + 1} / ${table.length} (${league.name || 'League'})`;
  }

  function renderStatsHub(){
    if (!els.teamStatsKpis) return;
    const matches = filterMatchesBySeason(state.matchHistory || []);
    const teamKey = normalizeTeamKey(state.teamName);

    let gf = 0, ga = 0;
    let cleanSheets = 0;
    let shotsTotal = 0;
    let possessionTotal = 0;
    let countStats = 0;

    matches.forEach(m=>{
      const homeKey = matchTeamKey(m.homeTeam || '');
      const awayKey = matchTeamKey(m.awayTeam || '');
      const isHome = isSameTeamName(homeKey, teamKey);
      if (!isHome && !isSameTeamName(awayKey, teamKey)) return;

      const hs = Number(m.homeScore || 0);
      const as = Number(m.awayScore || 0);
      const our = isHome ? hs : as;
      const their = isHome ? as : hs;
      gf += our;
      ga += their;
      if (their === 0) cleanSheets += 1;

      const stats = m.stats && typeof m.stats === 'object' ? m.stats : null;
      if (stats){
        const on = isHome ? Number(stats.shotsOnTargetHome||0) : Number(stats.shotsOnTargetAway||0);
        const off = isHome ? Number(stats.shotsOffHome||0) : Number(stats.shotsOffAway||0);
        const poss = isHome ? Number(stats.possessionHome||0) : Number(stats.possessionAway||0);
        if (Number.isFinite(on) && Number.isFinite(off)){
          shotsTotal += (on + off);
          possessionTotal += (Number.isFinite(poss) ? poss : 0);
          countStats += 1;
        }
      }
    });

    const avgShots = countStats ? (shotsTotal / countStats) : 0;
    const avgPoss = countStats ? (possessionTotal / countStats) : 0;
    const gd = gf - ga;

    const kpis = [
      { label: t('Goals scored', 'Goals scored'), value: gf },
      { label: t('Goals conceded', 'Goals conceded'), value: ga },
      { label: t('Goal diff', 'Goal diff'), value: gd >= 0 ? `+${gd}` : `${gd}` },
      { label: t('Clean sheets', 'Clean sheets'), value: cleanSheets },
      { label: t('Avg shots / match', 'Avg shots / match'), value: countStats ? avgShots.toFixed(1) : '—' },
      { label: t('Avg possession', 'Avg possession'), value: countStats ? `${avgPoss.toFixed(1)}%` : '—' }
    ];

    els.teamStatsKpis.innerHTML = '';
    kpis.forEach(k=>{
      const div = document.createElement('div');
      div.className = 'small-kpi';
      div.innerHTML = `<div class="kpi-label">${escapeHtml(k.label)}</div><div class="kpi-value">${escapeHtml(String(k.value))}</div>`;
      els.teamStatsKpis.appendChild(div);
    });

    renderPlayerLeaderboards();
  }

  function renderPlayerLeaderboards(){
    const roster = state.roster || [];
    const stats = state.playerStats || { goals:{}, assists:{}, minutes:{} };

    const toRows = (map)=>{
      return roster.map(p=>{
        const pid = p && p.id ? p.id : '';
        return { player: p, value: Number(map[pid] || 0) };
      }).filter(r=>r.player).sort((a,b)=>b.value - a.value);
    };

    const topGoals = toRows(stats.goals).slice(0, 8);
    const topAssists = toRows(stats.assists).slice(0, 8);
    const topMinutes = toRows(stats.minutes).slice(0, 8);

    const renderSmallTable = (rows)=>{
      if (!rows.length) return '<div class="muted-small">—</div>';
      const items = rows.map(r=>{
        const name = r.player.name || 'Player';
        const pos = getRoleLabel(normalizeRoleCode(r.player.primaryPosition || '')) || r.player.primaryPosition || '';
        return `<div class="muted-small" style="font-weight:800;display:flex;justify-content:space-between;gap:10px;"><span>${escapeHtml(name)} <span class="muted-small">(${escapeHtml(pos)})</span></span><span>${escapeHtml(String(r.value))}</span></div>`;
      }).join('');
      return items;
    };

    if (els.topScorers) els.topScorers.innerHTML = renderSmallTable(topGoals);
    if (els.topAssisters) els.topAssisters.innerHTML = renderSmallTable(topAssists);
    if (els.topMinutes) els.topMinutes.innerHTML = renderSmallTable(topMinutes);
  }

  const DOMESTIC_LEAGUE_SOURCES = [
    {
      label: 'Premier League',
      storageKeys: ['sfs_pl_2025'],
      teams: ['Arsenal','Aston Villa','Bournemouth','Brentford','Brighton','Burnley','Chelsea','Crystal Palace','Everton','Fulham','Leeds United','Liverpool','Manchester City','Manchester Utd','Newcastle','Nottingham Forest','Tottenham','West Ham','Wolves','Sunderland']
    },
    {
      label: 'Bundesliga',
      storageKeys: ['sfs_bundesliga_2025'],
      teams: ['Bayern Munich','Bayer Leverkusen','Borussia Dortmund','RB Leipzig','VfB Stuttgart','Eintracht Frankfurt','SC Freiburg','VfL Wolfsburg','TSG Hoffenheim','Borussia Monchengladbach','Union Berlin','Werder Bremen','Mainz 05','FC Augsburg','Koln','Hamburger SV','St. Pauli','1. FC Heidenheim']
    },
    {
      label: 'La Liga',
      storageKeys: ['sfs_laliga_2025_state'],
      teams: ['Athletic Club','Atlético Madrid','Barcelona','Celta Vigo','Deportivo Alavés','Elche','Espanyol','Getafe','Girona FC','Levante UD','Mallorca','Osasuna','Rayo Vallecano','Real Betis','Real Madrid','Real Sociedad','Sevilla FC','Valencia CF','Villarreal CF','Real Oviedo']
    },
    {
      label: 'Serie A',
      storageKeys: ['sfs_serie_a_2025'],
      teams: ['Inter Milan','AC Milan','Juventus','Napoli','Atalanta','AS Roma','Lazio','Fiorentina','Bologna','Torino','Monza','Genoa','Udinese','Sassuolo','Parma','Cagliari','Verona','Venezia','Empoli','Lecce']
    },
    {
      label: 'Ligue 1',
      storageKeys: ['sfs_ligue1_2025'],
      teams: ['Paris Saint-Germain','Marseille','AS Monaco','RC Lens','LOSC Lille','Lyon','Stade Rennais','OGC Nice','Stade Brestois','RC Strasbourg','Toulouse','FC Nantes','FC Metz','Angers SCO','Lorient','Auxerre','Le Havre AC','Paris FC']
    },
    {
      label: 'Campeonato Brasileiro',
      storageKeys: ['sfs_brasileiro_2026'],
      teams: ['Atlético Mineiro','Botafogo','Athletico Paranaense','Chapecoense','Coritiba','Flamengo','Vasco da Gama','Cruzeiro','Bahia','Vitória','Fluminense','Grêmio','Mirassol','Red Bull Bragantino','Remo','Santos','São Paulo','Corinthians','Internacional','Palmeiras']
    }
  ];
  const SUPER_LEAGUE_TIER_IDS = ['tier1','tier2','tier3','tier4','tier5'];

  const SUPER_LEAGUE_TIER_LABELS = {
    tier1: 'Tier 1',
    tier2: 'Tier 2',
    tier3: 'Tier 3',
    tier4: 'Tier 4',
    tier5: 'Tier 5'
  };

  function readStoredJson(key){
    const read = (store)=>{
      try{
        const raw = store ? store.getItem(key) : null;
        return raw ? safeParse(raw, null) : null;
      }catch(err){
        return null;
      }
    };
    return read(localStorage) || read(sessionStorage) || null;
  }

  function competitionTeamsInclude(list, teamKey){
    return (Array.isArray(list) ? list : []).some(entry=>{
      const name = entry && entry.name ? entry.name : entry;
      return isSameTeamName(name, teamKey);
    });
  }

  function mapContainsTeam(mapObj, teamKey){
    if (!mapObj) return false;
    const checkPair = (home, away)=>{
      return isSameTeamName(home, teamKey) || isSameTeamName(away, teamKey);
    };
    if (Array.isArray(mapObj)){
      return mapObj.some(entry=>{
        if (!entry || typeof entry !== 'object') return false;
        return checkPair(entry.homeTeam || entry.home, entry.awayTeam || entry.away);
      });
    }
    return Object.keys(mapObj || {}).some(key=>{
      if (key){
        const parts = key.split('::');
        if (parts.length >= 3 && checkPair(parts[1], parts[2])) return true;
      }
      const val = mapObj[key];
      if (!val || typeof val !== 'object') return false;
      return checkPair(val.homeTeam || val.home, val.awayTeam || val.away);
    });
  }

  function countCompetitionParticipation(teamName){
    const teamKey = matchTeamKey(teamName);
    if (!teamKey) return 0;
    const seen = new Set();
    const user = getUser() || {};

    (user.createdLeagues || []).forEach(league=>{
      if (!league) return;
      if (competitionTeamsInclude(league.teams, teamKey)){
        seen.add(`league:${league.id || league.name || String(league.createdAt || '')}`);
      }
    });

    (user.createdCups || []).forEach(cup=>{
      if (!cup) return;
      if (competitionTeamsInclude(cup.teams, teamKey)){
        seen.add(`cup:${cup.id || cup.name || String(cup.createdAt || '')}`);
      }
    });

    DOMESTIC_LEAGUE_SOURCES.forEach(source=>{
      if (!source || !Array.isArray(source.teams)) return;
      const participates = source.teams.some(name=>isSameTeamName(name, teamKey));
      if (!participates) return;
      const hasData = (source.storageKeys || []).some(k=>!!readStoredJson(k));
      if (hasData) seen.add(`domestic:${source.label || (source.storageKeys ? source.storageKeys[0] : '')}`);
    });

    const slHistory = readStoredJson('sls_history_v1');
    if (Array.isArray(slHistory)){
      slHistory.forEach(entry=>{
        const tiers = entry && entry.tiers ? entry.tiers : null;
        if (!tiers) return;
        SUPER_LEAGUE_TIER_IDS.forEach(id=>{
          const tier = tiers[id];
          if (!tier) return;
          const champion = tier.champion;
          const standings = Array.isArray(tier.standings) ? tier.standings : [];
          const inTier = (champion && isSameTeamName(champion, teamKey))
            || standings.some(row=>row && isSameTeamName(row.team, teamKey));
          if (inTier) seen.add(`superleague:history:${entry.season || id}`);
        });
      });
    }

    SUPER_LEAGUE_TIER_IDS.forEach(id=>{
      const stored = readStoredJson(`sls_${id}_v2`);
      if (stored && competitionTeamsInclude(stored.teams, teamKey)){
        seen.add(`superleague:${id}`);
      }
    });

    ['MS_UCL_RESULTS','MS_UCL_KO_RESULTS'].forEach(key=>{
      const map = readStoredJson(key);
      if (map && mapContainsTeam(map, teamKey)){
        seen.add('ucl');
      }
    });

    return seen.size;
  }

  function hasScoreFields(target, homeKey, awayKey){
    if (!target) return false;
    return typeof target[homeKey] === 'number' && typeof target[awayKey] === 'number';
  }

  function extractMatchScore(match){
    if (!match) return null;
    if (hasScoreFields(match, 'homeGoals', 'awayGoals')) return { home: match.homeGoals, away: match.awayGoals };
    if (hasScoreFields(match, 'homeScore', 'awayScore')) return { home: match.homeScore, away: match.awayScore };
    if (match.result && hasScoreFields(match.result, 'homeScore', 'awayScore')) return { home: match.result.homeScore, away: match.result.awayScore };
    if (match.score && hasScoreFields(match.score, 'home', 'away')) return { home: match.score.home, away: match.score.away };
    if (Array.isArray(match.legs)){
      const scoredLeg = match.legs.find(leg=>leg && leg.score && hasScoreFields(leg.score, 'home', 'away'));
      if (scoredLeg) return { home: scoredLeg.score.home, away: scoredLeg.score.away };
    }
    return null;
  }

  function matchIsComplete(match){
    if (!match) return false;
    if (match.finished) return true;
    return Boolean(extractMatchScore(match));
  }

  function normalizeStoredRound(round, idx){
    if (!round) return [];
    if (Array.isArray(round.matches)) return round.matches;
    if (Array.isArray(round)){
      return round.map(m=>{
        if (m && typeof m.home === 'undefined' && typeof m.homeTeamId !== 'undefined'){
          return {
            round: typeof m.round === 'number' ? m.round : idx,
            home: m.homeTeamId,
            away: m.awayTeamId,
            homeGoals: Number.isFinite(m.homeGoals) ? m.homeGoals : null,
            awayGoals: Number.isFinite(m.awayGoals) ? m.awayGoals : null,
            played: !!m.played,
            stats: m.stats || null
          };
        }
        return m;
      }).filter(Boolean);
    }
    return [];
  }

  function computeStoredLeagueChampion(source){
    const holder = source.storageKeys.map(k=>readStoredJson(k)).find(entry=>entry && Array.isArray(entry.fixtures));
    if (!holder) return null;
    const rounds = holder.fixtures.map((round, idx)=>normalizeStoredRound(round, idx)).filter(r=>Array.isArray(r) && r.length);
    if (!rounds.length) return null;
    if (!rounds.every(r=>r.every(matchIsComplete))) return null;
    const table = source.teams.map((team, idx)=>({ id: idx, team, pts:0, gd:0, gf:0 }));
    const tableMap = new Map();
    table.forEach(row=>tableMap.set(row.id, row));
    rounds.forEach(round=>{
      round.forEach(match=>{
        const score = extractMatchScore(match);
        if (!score) return;
        const homeId = typeof match.home === 'number' ? match.home : match.homeTeamId;
        const awayId = typeof match.away === 'number' ? match.away : match.awayTeamId;
        const homeRow = tableMap.get(homeId);
        const awayRow = tableMap.get(awayId);
        if (!homeRow || !awayRow) return;
        homeRow.gf += score.home;
        awayRow.gf += score.away;
        homeRow.gd += (score.home - score.away);
        awayRow.gd += (score.away - score.home);
        if (score.home > score.away){
          homeRow.pts += 3;
        } else if (score.home < score.away){
          awayRow.pts += 3;
        } else {
          homeRow.pts += 1;
          awayRow.pts += 1;
        }
      });
    });
    table.sort((a,b)=>{
      if (b.pts !== a.pts) return b.pts - a.pts;
      if (b.gd !== a.gd) return b.gd - a.gd;
      return b.gf - a.gf || a.team.localeCompare(b.team);
    });
    return table.length ? table[0].team : null;
  }

  function buildStandingsEntriesFromMap(standings, teamList){
    if (!teamList || !teamList.length) return [];
    const map = standings || {};
    if (!Object.keys(map).length) return [];
    const records = teamList.map(name=>{
      const key = Object.keys(map).find(k=>isExactTeamName(k, name)) || name;
      const rec = map[key] || {};
      const gf = Number(rec.goalsFor || rec.gf || 0);
      const ga = Number(rec.goalsAgainst || rec.ga || 0);
      const gd = Number.isFinite(rec.goalDifference) ? Number(rec.goalDifference) : (gf - ga);
      return {
        team: name,
        pts: Number(rec.points || rec.pts || 0),
        gd,
        gf
      };
    });
    records.sort((a,b)=>{
      if (b.pts !== a.pts) return b.pts - a.pts;
      if (b.gd !== a.gd) return b.gd - a.gd;
      return b.gf - a.gf || a.team.localeCompare(b.team);
    });
    return records;
  }

  function isLeagueFixturesComplete(fixtures){
    if (!Array.isArray(fixtures) || !fixtures.length) return false;
    return fixtures.every(round=>{
      const matches = Array.isArray(round && round.matches) ? round.matches : (Array.isArray(round) ? round : []);
      if (!matches.length) return false;
      return matches.every(matchIsComplete);
    });
  }

  function findCupChampion(fixtures){
    if (!Array.isArray(fixtures)) return null;
    const slug = (label)=>(label || '').split('•')[0].trim().toLowerCase();
    const championRound = fixtures.find(block=>slug(block.round) === 'champion');
    if (championRound){
      const match = (championRound.matches || []).find(m=>m && m.winner);
      if (match && match.winner) return match.winner;
    }
    const finalRound = fixtures.find(block=>slug(block.round) === 'final');
    if (finalRound){
      const match = (finalRound.matches || []).find(m=>m && m.winner);
      if (match && match.winner) return match.winner;
    }
    return null;
  }

  function collectCustomCompetitionTitles(teamName){
    const user = getUser();
    const result = { league:[], cup:[] };
    if (!user || !teamName) return result;
    const recordWins = (list, label)=>{ if (label) list.push(label); };
    (user.createdCups || []).forEach(cup=>{
      let recorded = false;
      const runs = Array.isArray(cup.runHistory) ? cup.runHistory : [];
      runs.forEach(run=>{
        if (run && run.winner && isSameTeamName(run.winner, teamName)){
          recordWins(result.cup, `${cup.name || 'Cup'} winner`);
          recorded = true;
        }
      });
      if (recorded) return;
      const champion = cup.champion || findCupChampion(cup.fixtures || []);
      if (champion && isExactTeamName(champion, teamName)){
        recordWins(result.cup, `${cup.name || 'Cup'} winner`);
      }
    });
    (user.createdLeagues || []).forEach(league=>{
      let recorded = false;
      const runs = Array.isArray(league.runHistory) ? league.runHistory : [];
      runs.forEach(run=>{
        if (run && run.winner && isExactTeamName(run.winner, teamName)){
          recordWins(result.league, `${league.name || 'League'} champion`);
          recorded = true;
        }
      });
      if (recorded) return;
      const derivedChampion = league.champion || null;
      if (derivedChampion && isExactTeamName(derivedChampion, teamName)){
        recordWins(result.league, `${league.name || 'League'} champion`);
        return;
      }
      const fixturesComplete = isLeagueFixturesComplete(league.fixtures || []);
      if (!fixturesComplete) return;
      const teamList = (league.teams || []).map(t=>t && t.name ? t.name : t).filter(Boolean);
      const entries = buildStandingsEntriesFromMap(league.standings || {}, teamList);
      if (entries.length && isExactTeamName(entries[0].team, teamName)){
        recordWins(result.league, `${league.name || 'League'} champion`);
      }
    });
    return result;
  }

  function collectDomesticLeagueTitles(teamName){
    if (!teamName) return [];
    const winners = [];
    DOMESTIC_LEAGUE_SOURCES.forEach(source=>{
      const champion = computeStoredLeagueChampion(source);
      if (champion && isExactTeamName(champion, teamName)){
        winners.push(`${source.label} champion`);
      }
    });
    return winners;
  }

  function collectSuperLeagueTitles(teamName){
    if (!teamName) return [];
    const history = readStoredJson('sls_history_v1') || [];
    if (!Array.isArray(history)) return [];
    const winners = [];
    history.forEach(entry=>{
      const tiers = entry && entry.tiers ? entry.tiers : null;
      if (!tiers) return;
      Object.entries(tiers).forEach(([tierId, data])=>{
        if (!data || !data.champion) return;
        if (!isExactTeamName(data.champion, teamName)) return;
        const label = SUPER_LEAGUE_TIER_LABELS[tierId] || tierId.toUpperCase();
        const seasonLabel = entry && entry.season ? ` (Season ${entry.season})` : '';
        winners.push(`Super League ${label} champion${seasonLabel}`);
      });
    });
    return winners;
  }

  function collectUclTitles(teamName){
    if (!teamName) return [];
    const map = readStoredJson('MS_UCL_KO_RESULTS') || {};
    const entries = Object.values(map || {});
    if (!entries.length) return [];
    const finalLegs = entries.filter(entry=>{
      const label = String(entry && entry.roundLabel ? entry.roundLabel : '');
      return /\bfinal\b/i.test(label);
    });
    if (!finalLegs.length) return [];
    if (!finalLegs.every(entry=>hasScoreFields(entry, 'homeScore', 'awayScore') || extractMatchScore(entry))) return [];
    const teams = new Set();
    const totals = {};
    let penaltiesRef = null;
    finalLegs.forEach(entry=>{
      if (!entry) return;
      const homeKey = normalizeTeamKey(entry.homeTeam);
      const awayKey = normalizeTeamKey(entry.awayTeam);
      teams.add(entry.homeTeam);
      teams.add(entry.awayTeam);
      const score = extractMatchScore(entry);
      if (!score) return;
      totals[homeKey] = (totals[homeKey] || 0) + Number(score.home || 0);
      totals[awayKey] = (totals[awayKey] || 0) + Number(score.away || 0);
      if (entry.penalties) penaltiesRef = entry;
    });
    const teamKeys = Object.keys(totals);
    if (teamKeys.length < 2) return [];
    let winnerKey = null;
    if (totals[teamKeys[0]] === totals[teamKeys[1]]){
      const pens = penaltiesRef && penaltiesRef.penalties;
      if (pens && typeof pens.home === 'number' && typeof pens.away === 'number' && pens.home !== pens.away){
        const last = penaltiesRef;
        winnerKey = pens.home > pens.away ? matchTeamKey(last.homeTeam) : matchTeamKey(last.awayTeam);
      }
    } else {
      winnerKey = totals[teamKeys[0]] > totals[teamKeys[1]] ? teamKeys[0] : teamKeys[1];
    }
    if (!winnerKey) return [];
    const winnerName = Array.from(teams).find(name=>normalizeTeamKey(name) === winnerKey);
    if (winnerName && isExactTeamName(winnerName, teamName)){
      return ['UEFA Champions League champion'];
    }
    return [];
  }

  function collectClubTrophies(teamName){
    const stats = { leagueTitles:0, cupWins:0, uclWins:0, details:[] };
    if (!teamName) return stats;
    const add = (type, labels)=>{
      (labels || []).forEach(label=>{
        if (type === 'league') stats.leagueTitles += 1;
        else if (type === 'cup') stats.cupWins += 1;
        else if (type === 'ucl') stats.uclWins += 1;
        if (label) stats.details.push(label);
      });
    };
    const custom = collectCustomCompetitionTitles(teamName);
    add('league', custom.league);
    add('cup', custom.cup);
    add('league', collectDomesticLeagueTitles(teamName));
    add('league', collectSuperLeagueTitles(teamName));
    add('ucl', collectUclTitles(teamName));
    return stats;
  }

  function renderClubHistory(){
    if (!els.trophyList || !els.pastSeasons) return;

    const trophies = collectClubTrophies(state.teamName);
    const trophyItems = [];
    if (Number(trophies.leagueTitles || 0)) trophyItems.push(t('League titles: {count}', 'League titles: {count}').replace('{count}', trophies.leagueTitles));
    if (Number(trophies.cupWins || 0)) trophyItems.push(t('Cup wins: {count}', 'Cup wins: {count}').replace('{count}', trophies.cupWins));
    if (Number(trophies.uclWins || 0)) trophyItems.push(t('Champions League: {count}', 'Champions League: {count}').replace('{count}', trophies.uclWins));
    const detailCounts = {};
    (trophies.details || []).forEach(label=>{
      if (!label) return;
      detailCounts[label] = (detailCounts[label] || 0) + 1;
    });
    Object.entries(detailCounts).forEach(([label,count])=>{
      trophyItems.push(count > 1 ? `${label} (x${count})` : label);
    });

    if (!trophyItems.length){
      trophyItems.push(t('No trophies recorded yet (from your sims).', 'No trophies recorded yet (from your sims).'));
    }

    els.trophyList.innerHTML = trophyItems.map(t=>`<div class="muted-small" style="font-weight:900;">🏆 ${escapeHtml(t)}</div>`).join('');

    // Past seasons derived from match history years
    const years = collectSeasonYears(state.matchHistory);
    if (!years.length){
      els.pastSeasons.innerHTML = '<div class="muted-small">—</div>';
      return;
    }
    const lines = years.map(y=>{
      const matches = (state.matchHistory || []).filter(m=>String(m.date||'').startsWith(String(y)));
      const summary = computeSeasonSummary(matches);
      return `<div class="muted-small" style="font-weight:900;">${escapeHtml(String(y))}: ${escapeHtml(summary)}</div>`;
    }).join('');
    els.pastSeasons.innerHTML = lines;
  }

  function computeSeasonSummary(matches){
    const teamKey = matchTeamKey(state.teamName);
    let p=0,w=0,d=0,l=0,gf=0,ga=0;
    (matches||[]).forEach(m=>{
      const homeKey = matchTeamKey(m.homeTeam||'');
      const awayKey = matchTeamKey(m.awayTeam||'');
      const isHome = isSameTeamName(homeKey, teamKey);
      if (!isHome && !isSameTeamName(awayKey, teamKey)) return;
      p++;
      const hs = Number(m.homeScore||0);
      const as = Number(m.awayScore||0);
      const our = isHome ? hs : as;
      const their = isHome ? as : hs;
      gf += our; ga += their;
      if (our > their) w++;
      else if (our < their) l++;
      else d++;
    });
    if (!p) return t('No matches', 'No matches');
    return `${w}-${d}-${l}, GF ${gf}, GA ${ga}`;
  }

  function refreshAll(){
    const cachedEntry = hydrateMatchHistoryFromCache();
    // 1) Roster
    state.roster = loadRoster();
    state.isNationalTeam = isNationalTeamEntry(currentTeamEntry());

    // 2) Matches & season selector
    state.matchHistory = getMatchesForTeam();
    if (cachedEntry && Array.isArray(state.matchHistory)){
      const already = state.matchHistory.some(m=>matchEntriesEqual(m, cachedEntry));
      if (!already){
        state.matchHistory.unshift(cachedEntry);
      }
    }
    populateSeasonSelect();

    // 3) Season player stats & goal counts (used in formation card)
    const filteredMatches = filterMatchesBySeason(state.matchHistory);
    state.playerStats = computeSeasonPlayerStats(filteredMatches, state.roster);
    state.goalCounts = computeTeamGoalCountsFromMatches(filteredMatches);

    // 4) Lineup
    const lineup = buildLineupFromPrefs();
    updateLineupState(lineup);

    // 5) Render UI
    updateHeader();
    renderSquad();
    renderFormation();
    renderReadiness();
    refreshSavedLineups();
    renderMatchHistory();
    renderSeasonOverview();
    renderStatsHub();
    renderClubHistory();
    updateNationalLockUI();
  }

  function bindEvents(){
    // Upload custom badge
    if (els.teamBadge && els.teamBadgeInput){
      els.teamBadge.style.cursor = 'pointer';
      els.teamBadge.addEventListener('click', ()=>{
        if (!ensureCanUploadLogo()) return;
        try{ els.teamBadgeInput.value = ''; }catch(err){}
        els.teamBadgeInput.click();
      });
      els.teamBadgeInput.addEventListener('change', ()=>{
        const file = els.teamBadgeInput.files && els.teamBadgeInput.files[0];
        if (!ensureCanUploadLogo()) return;
        try{ els.teamBadgeInput.value = ''; }catch(err){}
        if (!file) return;
        if (!file.type || !file.type.startsWith('image/')){
          alert('Please choose an image file (PNG, SVG, or JPG).');
          return;
        }
        const reader = new FileReader();
        reader.onload = ()=>{
          const dataUrl = reader.result;
          if (dataUrl) registerTeamLogo(dataUrl);
        };
        reader.readAsDataURL(file);
      });
    }

    // Team type changes
    if (els.teamTypeSelect){
      els.teamTypeSelect.addEventListener('change', ()=>{
        state.teamType = els.teamTypeSelect.value || 'First Team';
        if (els.teamTypeKpi){
          const label = t('Squad: {value}', 'Squad: {value}').replace('{value}', t(state.teamType, state.teamType));
          els.teamTypeKpi.textContent = label;
        }
        loadTacticsToState();
        applyTacticsToUI();
        refreshAll();
      });
    }

    // Season changes
    if (els.teamSeasonSelect){
      els.teamSeasonSelect.addEventListener('change', ()=>{
        state.season = els.teamSeasonSelect.value || 'all';
        if (els.teamSeasonKpi){
          const label = t('Season: {value}', 'Season: {value}')
            .replace('{value}', state.season === 'all' ? t('All', 'All') : state.season);
          els.teamSeasonKpi.textContent = label;
        }
        refreshAll();
      });
    }

    // Search
    if (els.squadSearch){
      els.squadSearch.addEventListener('input', ()=>{
        state.search = els.squadSearch.value || '';
        renderSquad();
      });
    }

    // Add / batch / import / export / reset
    if (els.addPlayerBtn) els.addPlayerBtn.addEventListener('click', addNewPlayer);
    if (els.batchAddBtn) els.batchAddBtn.addEventListener('click', doBatchAdd);
    if (els.importSquadBtn) els.importSquadBtn.addEventListener('click', doImport);
    if (els.resetSquadBtn) els.resetSquadBtn.addEventListener('click', doReset);
    if (els.clubInfoBtn){
      els.clubInfoBtn.addEventListener('click', ()=>{
        state.isNationalTeam = isNationalTeamEntry(currentTeamEntry());
        openClubModal();
      });
    }

    // Formation select
    if (els.formationSelect){
      els.formationSelect.addEventListener('change', ()=>{
        if (!window.MS || typeof MS.buildLineup !== 'function') return;
        const formation = els.formationSelect.value || 'Default';
        const lineup = MS.buildLineup(state.teamName, formation, null, state.teamType);
        if (lineup){
          lineup.formation = formation;
        }
        updateLineupState(lineup);
        renderFormation();
        renderReadiness();
      });
    }

    // Lineup controls
    if (els.saveLineupBtn) els.saveLineupBtn.addEventListener('click', saveLineup);
    if (els.loadLineupBtn) els.loadLineupBtn.addEventListener('click', loadLineup);
    if (els.deleteLineupBtn) els.deleteLineupBtn.addEventListener('click', deleteLineup);
    if (els.loadLineupSelect){
      els.loadLineupSelect.addEventListener('change', updateDeleteLineupState);
    }

    // Presets / tactics
    if (els.tacticPresets){
      els.tacticPresets.addEventListener('click', (evt)=>{
        const btn = evt.target.closest('button[data-preset]');
        if (!btn) return;
        setTacticPreset(btn.getAttribute('data-preset') || 'balanced');
      });
    }
    if (els.mentalitySelect){
      els.mentalitySelect.addEventListener('change', ()=>{
        state.tactics.mentality = els.mentalitySelect.value || 'Balanced';
        persistTactics();
      });
    }
    if (els.widthRange){
      els.widthRange.addEventListener('input', ()=>{
        state.tactics.width = Number(els.widthRange.value || 50);
        persistTactics();
      });
    }
    if (els.pressRange){
      els.pressRange.addEventListener('input', ()=>{
        state.tactics.press = Number(els.pressRange.value || 50);
        persistTactics();
      });
    }

    // Match history refresh
    if (els.refreshMatchesBtn){
      els.refreshMatchesBtn.addEventListener('click', ()=>{
        refreshAll();
      });
    }

    // Player modal controls
    bindModalClose(els.playerModal);
    bindModalClose(els.clubModal);

    const bindSlider = (inputEl, outEl)=>{
      if (!inputEl || !outEl) return;
      inputEl.addEventListener('input', ()=>{ outEl.textContent = String(inputEl.value); });
    };
    bindSlider(els.pfTech, els.pfTechVal);
    bindSlider(els.pfMental, els.pfMentalVal);
    bindSlider(els.pfPhysical, els.pfPhysicalVal);

    if (els.savePlayerBtn) els.savePlayerBtn.addEventListener('click', savePlayerFromModal);
    if (els.deletePlayerBtn) els.deletePlayerBtn.addEventListener('click', deletePlayerFromModal);
    if (els.promotePlayerBtn) els.promotePlayerBtn.addEventListener('click', promotePlayer);

    // Close player modal on escape
    document.addEventListener('keydown', (evt)=>{
      if (evt.key === 'Escape'){
        if (els.playerModal && !els.playerModal.classList.contains('hidden')) closePlayerProfile();
        if (els.clubModal && !els.clubModal.classList.contains('hidden')) closeModal(els.clubModal);
      }
    });

    // Club info
    if (els.saveClubInfoBtn) els.saveClubInfoBtn.addEventListener('click', saveClubModal);

    // Update on roster changes from other pages
    window.addEventListener('ms:club-roster-updated', (evt)=>{
      const detail = evt && evt.detail ? evt.detail : null;
      if (!detail) return;
      if (normalizeTeamKey(detail.teamName || '') !== normalizeTeamKey(state.teamName)) return;
      // Respect teamType if present; otherwise assume first team.
      const t = detail.teamType || 'First Team';
      if (String(t) !== String(state.teamType)) return;
      refreshAll();
    });
  }

  function setupCollapsibleSections(){
    const sections = Array.from(document.querySelectorAll('[data-collapsible]'));
    sections.forEach(section=>{
      const targetId = section.getAttribute('data-collapsible');
      const body = targetId ? document.getElementById(targetId) : section.querySelector('.section-body');
      const toggle = section.querySelector('.section-toggle');
      const label = toggle ? toggle.querySelector('.toggle-label') : null;
      const heading = section.querySelector('h2');
      if (!body || !toggle) return;

      const setExpanded = (expanded)=>{
        const isOpen = !!expanded;
        section.classList.toggle('collapsed', !isOpen);
        toggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        if (label) label.textContent = isOpen ? t('Hide', 'Hide') : t('Show', 'Show');
        const name = heading && heading.textContent ? heading.textContent.trim() : 'section';
        const aria = isOpen
          ? t('Collapse {section}', 'Collapse {section}').replace('{section}', name)
          : t('Expand {section}', 'Expand {section}').replace('{section}', name);
        toggle.setAttribute('aria-label', aria);
        if (isOpen){
          body.removeAttribute('hidden');
        } else {
          body.setAttribute('hidden', 'true');
        }
      };

      const startCollapsed = section.hasAttribute('data-start-collapsed');
      setExpanded(!startCollapsed);

      toggle.addEventListener('click', ()=>{
        const expanded = toggle.getAttribute('aria-expanded') === 'true';
        setExpanded(!expanded);
      });
    });
  }

  function setupLiveSync(){
    const sync = ()=>{
      if (!state.teamName) return;
      refreshAll();
    };
    window.addEventListener('ms:user-updated', sync);
    window.addEventListener('storage', (evt)=>{
      if (evt && (evt.key === 'MS_USER_VERSION' || evt.key === LAST_MATCH_CACHE_KEY || evt.key === 'MS_GENERIC_RESULTS')){
        sync();
      }
    });
    window.addEventListener('focus', sync);
    // When returning via back/forward cache, focus/visibility events can be flaky
    // across browsers. pageshow is the most reliable hook to refresh persisted
    // storage-driven stats.
    window.addEventListener('pageshow', sync);
    document.addEventListener('visibilitychange', ()=>{
      if (!document.hidden){
        sync();
      }
    });
  }

  async function ensureTeamsLoaded(){
    if (!window.MS || typeof MS.loadAllTeams !== 'function') return;
    try{
      await MS.loadAllTeams();
    }catch(err){
      // ignore
    }
  }

  async function init(){
    setLoginLink();
    populateCountryOptions();

    const params = new URLSearchParams(window.location.search || '');
    state.teamName = getTeamFromUrl();
    state.isCreateMode = params.get('mode') === 'create' || params.has('create') || !state.teamName;
    if (!state.teamName){
      state.teamName = 'New Club';
    }
    setTeamMeta(state.teamName);
    const currentUser = (MS.getCurrentUser && MS.getCurrentUser()) || {};
    const customList = Array.isArray(currentUser.customTeams) ? currentUser.customTeams : [];
    const isUserCustom = customList.some(t=>normalizeTeamKey(t.name) === normalizeTeamKey(state.teamName));

    const shouldShowEditor = state.isCreateMode || isUserCustom;

    if (els.teamEditBtn){
      els.teamEditBtn.style.display = shouldShowEditor ? 'inline-flex' : 'none';
      els.teamEditBtn.addEventListener('click', ()=>{
        if (els.createBar) els.createBar.classList.toggle('hidden');
      });
    }

    if (shouldShowEditor && els.createBar){
      els.createBar.classList.add('hidden'); // start hidden until user clicks edit
      const isEdit = !state.isCreateMode && isUserCustom;
      const currentMeta = getClubMeta(state.teamName);
      const custom = isEdit ? customList.find(t=>normalizeTeamKey(t.name) === normalizeTeamKey(state.teamName)) : null;
      const prefillName = state.teamName || 'New Club';
      const prefillCountry = (custom && custom.country) || currentMeta.country || '';
      const prefillRating = (custom && custom.rating) || currentMeta.rating || 1500;
      if (els.createName) els.createName.value = prefillName;
      if (els.createCountry) els.createCountry.value = prefillCountry;
      if (els.createRating){
        els.createRating.min = 1000;
        els.createRating.max = 2100;
        els.createRating.value = prefillRating;
      }
      if (els.createRatingOut){
        els.createRatingOut.value = prefillRating;
        els.createRatingOut.textContent = prefillRating;
      }
      if (els.createSave){
        els.createSave.textContent = isEdit ? 'Save club' : 'Save & open club';
      }
      const syncRatingOut = ()=>{
        if (els.createRatingOut && els.createRating) els.createRatingOut.textContent = els.createRating.value;
      };
      if (els.createRating) els.createRating.addEventListener('input', syncRatingOut);
      if (els.createSave){
        els.createSave.addEventListener('click', ()=>{
          if (!requireRegisteredUser('create or edit custom clubs')){
            return;
          }
          const name = (els.createName && els.createName.value.trim()) || 'New Club';
          const rawCountry = els.createCountry ? (els.createCountry.value.trim()) : '';
          const country = rawCountry && COUNTRY_LOOKUP.has(normalizeCountryName(rawCountry))
            ? rawCountry
            : '';
          const rating = els.createRating ? Number(els.createRating.value) : null;
          const clampedRating = Math.min(2100, Math.max(1000, Number.isFinite(rating) ? rating : 1500));
          const prevName = state.teamName;
          state.teamName = name;
          if (els.createRatingOut) els.createRatingOut.textContent = clampedRating;
          if (prevName !== state.teamName){
            renameClubMeta(prevName, state.teamName);
          }
          saveClubMeta(state.teamName, { country, rating: clampedRating });
          // Persist as a custom club for pickers/search
          try{
            const user = (MS.getCurrentUser && MS.getCurrentUser()) || { userType:'guest', customTeams: [] };
            user.customTeams = Array.isArray(user.customTeams) ? user.customTeams : [];
            const prevNorm = normalizeTeamKey(prevName);
            user.customTeams = user.customTeams.filter(t=>normalizeTeamKey(t.name) !== prevNorm);
            user.customTeams.push({
              name: state.teamName,
              country,
              rating: clampedRating,
              color: '#0055FF',
              isCustom: true
            });
            if (typeof MS !== 'undefined' && MS && typeof MS.saveUser === 'function'){
              MS.saveUser(user);
              if (typeof MS.loadAllTeams === 'function'){
                MS.loadAllTeams(true).catch(()=>{});
              }
            } else {
              try{
                localStorage.setItem('ms_user', JSON.stringify(user));
                localStorage.setItem('ms_userType', user.userType || 'guest');
                localStorage.setItem('MS_USER_VERSION', String(Date.now()));
              }catch(err){}
            }
            if (typeof window !== 'undefined'){
              try{ window.dispatchEvent(new Event('ms:user-updated')); }catch(err){}
            }
          }catch(err){
            console.warn('Failed to save custom team', err);
          }
          if (els.teamSubline){
            const parts = [];
            if (country) parts.push(country);
            if (els.teamSublineText){
              els.teamSublineText.textContent = parts.join(' • ') || '—';
            }
            const flagUrl = (country && window.MS && typeof MS.flagUrlForTeam === 'function')
              ? MS.flagUrlForTeam(country)
              : '';
            if (els.teamFlag){
              if (flagUrl){
                els.teamFlag.style.backgroundImage = `url(${flagUrl})`;
                els.teamFlag.classList.remove('hidden');
                els.teamFlag.setAttribute('title', country);
                els.teamFlag.setAttribute('aria-label', country);
              } else {
                els.teamFlag.style.backgroundImage = '';
                els.teamFlag.classList.add('hidden');
                els.teamFlag.removeAttribute('title');
                els.teamFlag.removeAttribute('aria-label');
              }
            }
          }
          state.isCreateMode = false;
          if (els.createBar) els.createBar.classList.add('hidden');
          resetCreateForm();
          if (window.history && window.history.replaceState){
            const next = `team.html?team=${encodeURIComponent(state.teamName)}`;
            try{ window.history.replaceState(null, '', next); }catch(err){}
          }
          updateHeader();
          refreshAll();
        });
      }
    } else if (els.createBar){
      els.createBar.classList.add('hidden');
    }

    state.teamType = getTypeFromUrl() || state.teamType;
    if (els.teamTypeSelect) els.teamTypeSelect.value = state.teamType;

    // Load team index (for league/country label, rating, etc.)
    await ensureTeamsLoaded();

    // Load tactics for this team type
    loadTacticsToState();
    applyTacticsToUI();

    // Formation options
    ensureFormationOptions();

    // Bind UI
    bindTabs();
    bindEvents();
    setupCollapsibleSections();

    // Initial match history + season options
    state.matchHistory = getMatchesForTeam();
    state.season = 'all';
    populateSeasonSelect();

    setupLiveSync();
    refreshAll();

    if (window.MSI18N && typeof window.MSI18N.subscribe === 'function'){
      window.MSI18N.subscribe(()=>{
        populateSeasonSelect();
        renderReadiness();
        renderMatchHistory();
        renderSeasonOverview();
        renderStatsHub();
        renderClubHistory();
        updateHeader();
      });
    }
  }

  init();
})();
