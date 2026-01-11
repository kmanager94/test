// Loads continent->nation->clubs JSON and provides search helpers
window.MS = window.MS || {};

(function(MS){
  // Ensure iOS team picker assets are available globally
  (function ensureIOSPicker(){
    if (document.querySelector('script[src*="team_picker_ios.js"]')) return;
    const s = document.createElement('script');
    s.src = 'js/team_picker_ios.js';
    s.async = true;
    document.head.appendChild(s);
  })();

  const DEFAULT_RATING = 1600;
  const DEFAULT_LOGO = (typeof window !== 'undefined' && window.MS && window.MS.DEFAULT_LOGO)
    ? window.MS.DEFAULT_LOGO
    : 'assets/logos/generic/default.svg';
  const DEFAULT_KIT = (typeof window !== 'undefined' && window.MS && window.MS.DEFAULT_KIT)
    ? window.MS.DEFAULT_KIT
    : 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGMAAQAABQABDQottAAAAABJRU5ErkJggg==';
  const LOGO_LIMIT = 500 * 1024;
  const DIACRITIC_REGEX = /[\u0300-\u036f]/g;
  const DIGIT_REGEX = /[0-9]/g;
  const MULTISPACE_REGEX = /\s+/g;
  const TEAM_LIST_UPDATED_EVENT = 'ms:team-list-updated';

  const DATA_PREFIX = typeof MS.dataPathPrefix === 'string'
    ? (MS.dataPathPrefix.endsWith('/') ? MS.dataPathPrefix : `${MS.dataPathPrefix}/`)
    : '';
  const FRIENDLY_TEAM_NAMES = {
    'olympique marseille': 'Marseille',
    'excelsior rotterdam': 'Excelsior',
    'aston villa': 'Aston Villa',
    'arsenal': 'Arsenal',
    'bournemouth': 'Bournemouth',
    'chelsea': 'Chelsea',
    'everton': 'Everton',
    'forest': 'Nottingham Forest',
    'man city': 'Manchester City',
    'brighton': 'Brighton & Hove Albion',
    'sunderland': 'Sunderland',
    'newcastle': 'Newcastle United',
    'burnley': 'Burnley',
    'tottenham': 'Tottenham Hotspur',
    'brentford': 'Brentford',
    'leeds': 'Leeds United',
    'liverpool': 'Liverpool',
    'villarreal': 'Villarreal CF',
    'getafe': 'Getafe CF',
    'alaves': 'Deportivo Alavés',
    'real sociedad': 'Real Sociedad',
    'real sociedad honduras': 'Real Sociedad (Honduras)',
    'real sociedad (honduras)': 'Real Sociedad (Honduras)',
    'real betis': 'Real Betis',
    'barcelona': 'Barcelona',
    'athletic club': 'Athletic Club',
    'atletico madrid': 'Atlético Madrid',
    'sassuolo': 'US Sassuolo Calcio',
    'fiorentina': 'ACF Fiorentina',
    'inter milan': 'Inter Milan',
    'inter': 'Inter Milan',
    'internazionale': 'Inter Milan',
    'inter milano': 'Inter Milan',
    'como': 'Como 1907',
    'verona': 'Hellas Verona',
    'atalanta': 'Atalanta BC',
    'nantes': 'Nantes',
    'rc lens': 'RC Lens',
    'toulouse': 'Toulouse',
    'strasbourg': 'Strasbourg',
    'psg': 'PSG',
    'rennes': 'Stade Rennais',
    'heidenheim': 'Heidenheim',
    '1 heidenheim': 'Heidenheim',
    'freiburg': 'SC Freiburg',
    'koln': 'Koln',
    '1 koln': 'Koln',
    'st pauli': 'FC St. Pauli',
    'st. pauli': 'FC St. Pauli',
    'augsburg': 'FC Augsburg',
    'leverkusen': 'Bayer Leverkusen',
    'stuttgart': 'VfB Stuttgart',
    'bayern munich': 'Bayern Munich',
    'wolfsburg': 'VfL Wolfsburg',
    'union berlin': 'Union Berlin',
    '1 union berlin': 'Union Berlin',
    'rb leipzig': 'RB Leipzig',
    'frankfurt': 'Eintracht Frankfurt',
    'eyupspor': 'Eyüpspor',
    'kayserispor': 'Kayserispor',
    'konyaspor': 'Konyaspor',
    'rizespor': 'Çaykur Rizespor',
    'basaksehir': 'İstanbul Başakşehir',
    'fenerbahce': 'Fenerbahçe',
    'santa clara': 'Santa Clara',
    'casa pia': 'Casa Pia',
    'avs': 'AVS Futebol SAD',
    'rio ave': 'Rio Ave',
    'famalicao': 'Famalicão',
    'braga': 'SC Braga',
    'charlton': 'Charlton Athletic',
    'portsmouth': 'Portsmouth',
    'derby county': 'Derby County',
    'leicester city': 'Leicester City',
    'watford': 'Watford',
    'norwich': 'Norwich City',
    'seattle sounders': 'Seattle Sounders FC',
    'seattle sounders fc': 'Seattle Sounders FC',
    'seattle sounder fc': 'Seattle Sounders FC',
    'blackburn': 'Blackburn Rovers',
    'sheffield wednesday': 'Sheffield Wednesday',
    'bristol city': 'Bristol City',
    'millwall': 'Millwall',
    'ipswich': 'Ipswich Town',
    'coventry': 'Coventry City',
    'preston': 'Preston North End',
    'wrexham': 'Wrexham AFC',
    'qpr': 'Queens Park Rangers',
    'west brom': 'West Bromwich Albion',
    'wolves': 'Wolverhampton',
    'wolverhampton': 'Wolverhampton',
    'west ham united': 'West Ham',
    'sheffield united': 'Sheffield United',
    'stoke city': 'Stoke City',
    'southampton': 'Southampton',
    'birmingham city': 'Birmingham City',
    'swansea city': 'Swansea City',
    'oxford united': 'Oxford United',
    'heerenveen': 'SC Heerenveen',
    'psv': 'PSV',
    'fortuna sittard': 'Fortuna Sittard',
    'ajax': 'Ajax',
    'heracles almelo': 'Heracles Almelo',
    'telstar': 'SC Telstar',
    'feyenoord': 'Feyenoord',
    'zwolle': 'PEC Zwolle'
  };
  const TEAM_KEY_ALIASES = {
    'marseille': 'olympique marseille',
    'excelsior': 'excelsior rotterdam',
    'sbv excelsior': 'excelsior rotterdam',
    'sbvexcelsior': 'excelsior rotterdam',
    'man city': 'manchester city',
    'rc lens': 'rc lens',
    'st pauli': 'st. pauli',
    'st. pauli': 'st. pauli',
    '1 heidenheim': 'heidenheim',
    'heidenheim': 'heidenheim',
    '1 koln': 'koln',
    'koln': 'koln',
    'wolfsburg': 'vfl wolfsburg',
    'west brom': 'west bromwich albion',
    'blackburn': 'blackburn rovers',
    'ipswich': 'ipswich town',
    'coventry': 'coventry city',
    'preston': 'preston north end',
    'wrexham': 'wrexham afc',
    'telstar': 'sc telstar',
    'psv': 'psv',
    'avsfutebol': 'avs',
    'avs futebol sad': 'avs',
    '1 union berlin': 'union berlin',
    'union berlin': 'union berlin',
    'seattle sounders': 'seattle sounders fc',
    'seattle sounder fc': 'seattle sounders fc',
    'inter': 'inter milan',
    'internazionale': 'inter milan',
    'fc internazionale': 'inter milan',
    'inter milano': 'inter milan'
  };

  let teamModalReady = null;
  function ensureTeamModal(){
    if (typeof window === 'undefined') return Promise.resolve();
    if (window.MS && typeof window.MS.showTeamModal === 'function') return Promise.resolve();
    if (teamModalReady) return teamModalReady;
    teamModalReady = new Promise(resolve=>{
      const script = document.createElement('script');
      script.src = 'js/team_modal.js';
      script.async = true;
      script.onload = ()=>resolve();
      script.onerror = ()=>resolve();
      document.head.appendChild(script);
    });
    return teamModalReady;
  }

  function hashString(value){
    let h = 0;
    for (let i = 0; i < value.length; i++){
      h = (h << 5) - h + value.charCodeAt(i);
      h |= 0;
    }
    return Math.abs(h);
  }
  function buildFallbackBadge(name, palette){
    const base = name && name.trim() ? name : 'club';
    const seed = hashString(base.toLowerCase());
    const hue = seed % 360;
    const hue2 = (hue + 200) % 360;
    const outer = (palette && palette.outer) || `hsl(${hue},65%,55%)`;
    const inner = (palette && palette.inner) || `hsl(${hue2},72%,48%)`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24"><defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#ffffff" stop-opacity="0.6"/><stop offset="45%" stop-color="#ffffff" stop-opacity="0.08"/><stop offset="100%" stop-color="#000000" stop-opacity="0.18"/></linearGradient><radialGradient id="s" cx="32%" cy="28%" r="80%"><stop offset="0%" stop-color="#ffffff" stop-opacity="0.65"/><stop offset="60%" stop-color="#ffffff" stop-opacity="0"/></radialGradient></defs><circle cx="12" cy="12" r="11" fill="${outer}" stroke="rgba(0,0,0,0.22)" stroke-width="0.5"/><circle cx="12" cy="12" r="11" fill="url(#g)"/><circle cx="12" cy="12" r="8" fill="${inner}" stroke="rgba(0,0,0,0.2)" stroke-width="0.6"/><circle cx="12" cy="12" r="8" fill="url(#s)"/></svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
  }

  // Palette keys are normalized (lowercase, accent-stripped) to avoid random colors.
  const TEAM_COLOR_PALETTES = {
    // Premier League
    'arsenal': { inner: '#ef0107', outer: '#ffffff' },
    'aston villa': { inner: '#95bfe5', outer: '#7a003c' },
    'bournemouth': { inner: '#cc0000', outer: '#000000' },
    'brentford': { inner: '#d20000', outer: '#ffffff' },
    'brighton': { inner: '#0057b8', outer: '#ffffff' },
    'burnley': { inner: '#6c1d45', outer: '#99d6ea' },
    'chelsea': { inner: '#034694', outer: '#ffffff' },
    'crystal palace': { inner: '#1b458f', outer: '#c4122e' },
    'everton': { inner: '#003399', outer: '#ffffff' },
    'fulham': { inner: '#000000', outer: '#ffffff' },
    'leeds united': { inner: '#1d428a', outer: '#fff200' },
    'liverpool': { inner: '#c8102e', outer: '#f6eb61' },
    'manchester city': { inner: '#6cabdd', outer: '#1c2c5b' },
    'manchester united': { inner: '#da291c', outer: '#ffd100' },
    'manchester utd': { inner: '#da291c', outer: '#ffd100' },
    'newcastle': { inner: '#000000', outer: '#ffffff' },
    'newcastle united': { inner: '#000000', outer: '#ffffff' },
    'nottingham forest': { inner: '#e42229', outer: '#ffffff' },
    'tottenham': { inner: '#001c58', outer: '#ffffff' },
    'tottenham hotspur': { inner: '#001c58', outer: '#ffffff' },
    'west ham': { inner: '#7a263a', outer: '#1bb1e7' },
    'west ham united': { inner: '#7a263a', outer: '#1bb1e7' },
    'wolves': { inner: '#f9a01b', outer: '#231f20' },
    'wolverhampton wanderers': { inner: '#f9a01b', outer: '#231f20' },
    'sunderland': { inner: '#e2231a', outer: '#ffffff' },
    // La Liga
    'athletic club': { inner: '#cc0000', outer: '#ffffff' },
    'athletic bilbao': { inner: '#cc0000', outer: '#ffffff' },
    'atletico madrid': { inner: '#d50032', outer: '#0032a0' },
    'barcelona': { inner: '#a50044', outer: '#004d98' },
    'celta vigo': { inner: '#a7d3e9', outer: '#d50032' },
    'deportivo alaves': { inner: '#0033a0', outer: '#ffffff' },
    'elche': { inner: '#007a33', outer: '#ffffff' },
    'espanyol': { inner: '#0070bb', outer: '#ffffff' },
    'getafe': { inner: '#003da5', outer: '#d50032' },
    'girona': { inner: '#d50032', outer: '#ffffff' },
    'girona fc': { inner: '#d50032', outer: '#ffffff' },
    'levante': { inner: '#00205b', outer: '#a50044' },
    'levante ud': { inner: '#00205b', outer: '#a50044' },
    'mallorca': { inner: '#d50032', outer: '#000000' },
    'osasuna': { inner: '#ce1126', outer: '#003087' },
    'rayo vallecano': { inner: '#ffffff', outer: '#d50032' },
    'real betis': { inner: '#009639', outer: '#ffffff' },
    'real madrid': { inner: '#ffffff', outer: '#febe10' },
    'real sociedad': { inner: '#0057b7', outer: '#ffffff' },
    'sevilla': { inner: '#ffffff', outer: '#d50032' },
    'sevilla fc': { inner: '#ffffff', outer: '#d50032' },
    'valencia': { inner: '#ffffff', outer: '#ff8200' },
    'valencia cf': { inner: '#ffffff', outer: '#ff8200' },
    'villarreal': { inner: '#ffdd00', outer: '#0033a0' },
    'villarreal cf': { inner: '#ffdd00', outer: '#0033a0' },
    'real oviedo': { inner: '#0033a1', outer: '#f6d300' },
    'oviedo': { inner: '#0033a1', outer: '#f6d300' },
    // Serie A
    'us sassuolo calcio': { inner: '#0b8a3a', outer: '#000000' },
    'sassuolo': { inner: '#0b8a3a', outer: '#000000' },
    'acf fiorentina': { inner: '#5f259f', outer: '#ffffff' },
    'inter': { inner: '#0051a2', outer: '#000000' },
    'inter milan': { inner: '#0051a2', outer: '#000000' },
    'como 1907': { inner: '#009ddc', outer: '#ffffff' },
    'como': { inner: '#009ddc', outer: '#ffffff' },
    'hellas verona': { inner: '#003a6c', outer: '#f1c40f' },
    'verona': { inner: '#003a6c', outer: '#f1c40f' },
    'atalanta': { inner: '#00529f', outer: '#000000' },
    'atalanta bc': { inner: '#00529f', outer: '#000000' },
    // Ligue 1
    'nantes': { inner: '#fce100', outer: '#0a7f42' },
    'rc lens': { inner: '#d50000', outer: '#ffd400' },
    'toulouse': { inner: '#633492', outer: '#ffffff' },
    'strasbourg': { inner: '#0057b8', outer: '#ffffff' },
    'psg': { inner: '#001c58', outer: '#d50000' },
    'stade rennais': { inner: '#d50000', outer: '#000000' },
    // Bundesliga
    '1. fc heidenheim': { inner: '#d50000', outer: '#0033a0' },
    'heidenheim': { inner: '#d50000', outer: '#0033a0' },
    'sc freiburg': { inner: '#d50000', outer: '#000000' },
    'freiburg': { inner: '#d50000', outer: '#000000' },
    '1. fc koln': { inner: '#d50000', outer: '#ffffff' },
    'koln': { inner: '#d50000', outer: '#ffffff' },
    'fc st. pauli': { inner: '#5b3a29', outer: '#ffffff' },
    'st pauli': { inner: '#5b3a29', outer: '#ffffff' },
    'fc augsburg': { inner: '#0a7f42', outer: '#d50000' },
    'augsburg': { inner: '#0a7f42', outer: '#d50000' },
    'bayer leverkusen': { inner: '#d50000', outer: '#000000' },
    'vfb stuttgart': { inner: '#d50000', outer: '#ffffff' },
    'bayern munich': { inner: '#d50000', outer: '#0057b8' },
    'vfl wolfsburg': { inner: '#0ccd3c', outer: '#ffffff' },
    'wolfsburg': { inner: '#0ccd3c', outer: '#ffffff' },
    'union berlin': { inner: '#d50000', outer: '#ffcc00' },
    'rb leipzig': { inner: '#d50000', outer: '#ffffff' },
    'eintracht frankfurt': { inner: '#d50000', outer: '#000000' },
    'frankfurt': { inner: '#d50000', outer: '#000000' },
    // Süper Lig
    'eyupsor': { inner: '#5b0aa8', outer: '#f5b700' },
    'eyupspor': { inner: '#5b0aa8', outer: '#f5b700' },
    'kayserispor': { inner: '#d50000', outer: '#ffd400' },
    'konyaspor': { inner: '#0a7f42', outer: '#ffffff' },
    'caykur rizespor': { inner: '#0066cc', outer: '#0a7f42' },
    'rizespor': { inner: '#0066cc', outer: '#0a7f42' },
    'istanbul basaksehir': { inner: '#ff7f00', outer: '#00205b' },
    'basaksehir': { inner: '#ff7f00', outer: '#00205b' },
    'fenerbahce': { inner: '#feda00', outer: '#00205b' },
    // Liga Portugal
    'santa clara': { inner: '#d50000', outer: '#ffffff' },
    'casa pia': { inner: '#000000', outer: '#ffffff' },
    'avs futebol sad': { inner: '#d50000', outer: '#ffd400' },
    'avs': { inner: '#d50000', outer: '#ffd400' },
    'rio ave': { inner: '#0a7f42', outer: '#ffffff' },
    'famalicao': { inner: '#0033a0', outer: '#ffd400' },
    'sc braga': { inner: '#d50000', outer: '#ffffff' },
    // Championship
    'charlton athletic': { inner: '#d50000', outer: '#ffffff' },
    'portsmouth': { inner: '#0033a0', outer: '#ffd400' },
    'derby county': { inner: '#000000', outer: '#ffffff' },
    'leicester city': { inner: '#0032a0', outer: '#fedd00' },
    'watford': { inner: '#fedd00', outer: '#d50000' },
    'norwich city': { inner: '#009639', outer: '#fedd00' },
    'blackburn rovers': { inner: '#0033a0', outer: '#d50000' },
    'sheffield wednesday': { inner: '#0057b8', outer: '#ffffff' },
    'bristol city': { inner: '#d50000', outer: '#ffffff' },
    'millwall': { inner: '#0b1020', outer: '#ffffff' },
    'ipswich town': { inner: '#003399', outer: '#d50000' },
    'coventry city': { inner: '#69b3e7', outer: '#000000' },
    'preston north end': { inner: '#0b1020', outer: '#ffffff' },
    'wrexham afc': { inner: '#d50000', outer: '#0a7f42' },
    'queens park rangers': { inner: '#1b4ba0', outer: '#ffffff' },
    'west bromwich albion': { inner: '#002d62', outer: '#ffffff' },
    'sheffield united': { inner: '#d50000', outer: '#000000' },
    'stoke city': { inner: '#d50000', outer: '#ffffff' },
    'southampton': { inner: '#d50000', outer: '#ffffff' },
    'birmingham city': { inner: '#0033a0', outer: '#ffffff' },
    'swansea city': { inner: '#000000', outer: '#ffffff' },
    'oxford united': { inner: '#fedd00', outer: '#0b1020' },
    // Eredivisie
    'sc heerenveen': { inner: '#0057b8', outer: '#ffffff' },
    'psv': { inner: '#d50000', outer: '#ffffff' },
    'fortuna sittard': { inner: '#009639', outer: '#ffd400' },
    'ajax': { inner: '#d50000', outer: '#ffffff' },
    'heracles almelo': { inner: '#000000', outer: '#ffffff' },
    'sc telstar': { inner: '#ffd400', outer: '#0033a0' },
    'feyenoord': { inner: '#d50000', outer: '#ffffff' },
    'pec zwolle': { inner: '#0057b8', outer: '#ffffff' }
  };

  function teamPaletteName(name){
    if (!name) return '';
    return stripAccents(String(name).toLowerCase()).replace(MULTISPACE_REGEX, ' ').trim();
  }

  function badgeForTeam(name){
    const palette = TEAM_COLOR_PALETTES[teamPaletteName(name)];
    if (MS && typeof MS.genericLogoPath === 'function'){
      const logo = MS.genericLogoPath(name);
      if (logo && logo !== DEFAULT_LOGO){
        return logo;
      }
    }
    return buildFallbackBadge(name, palette);
  }

  function inferDataPrefix(){
    if (DATA_PREFIX) return DATA_PREFIX;
    if (typeof document !== 'undefined'){
      const current = document.currentScript;
      const scripts = current ? [current] : Array.from(document.querySelectorAll('script'));
      const tag = scripts.find(s=>s.src && s.src.includes('search_teams.js'));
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

  const CLUB_ELO_PATH = dataPath('data/club_elos.json');
  const LOGO_UPDATED_EVENT = 'ms:club-logo-updated';
  const FEATURED_PREMIER_LALIGA = [
    // Premier League 2025/26
    { name: 'Arsenal', nation: 'England • Premier League', country: 'England', continent: 'Europe' },
    { name: 'Aston Villa', nation: 'England • Premier League', country: 'England', continent: 'Europe' },
    { name: 'Bournemouth', nation: 'England • Premier League', country: 'England', continent: 'Europe' },
    { name: 'Brentford', nation: 'England • Premier League', country: 'England', continent: 'Europe' },
    { name: 'Brighton & Hove Albion', nation: 'England • Premier League', country: 'England', continent: 'Europe' },
    { name: 'Burnley', nation: 'England • Premier League', country: 'England', continent: 'Europe' },
    { name: 'Chelsea', nation: 'England • Premier League', country: 'England', continent: 'Europe' },
    { name: 'Crystal Palace', nation: 'England • Premier League', country: 'England', continent: 'Europe' },
    { name: 'Everton', nation: 'England • Premier League', country: 'England', continent: 'Europe' },
    { name: 'Fulham', nation: 'England • Premier League', country: 'England', continent: 'Europe' },
    { name: 'Leeds United', nation: 'England • Premier League', country: 'England', continent: 'Europe' },
    { name: 'Liverpool', nation: 'England • Premier League', country: 'England', continent: 'Europe' },
    { name: 'Manchester City', nation: 'England • Premier League', country: 'England', continent: 'Europe' },
    { name: 'Manchester United', nation: 'England • Premier League', country: 'England', continent: 'Europe' },
    { name: 'Newcastle United', nation: 'England • Premier League', country: 'England', continent: 'Europe' },
    { name: 'Nottingham Forest', nation: 'England • Premier League', country: 'England', continent: 'Europe' },
    { name: 'Tottenham Hotspur', nation: 'England • Premier League', country: 'England', continent: 'Europe' },
    { name: 'West Ham United', nation: 'England • Premier League', country: 'England', continent: 'Europe' },
    { name: 'Wolverhampton', nation: 'England • Premier League', country: 'England', continent: 'Europe' },
    { name: 'Sunderland', nation: 'England • Premier League', country: 'England', continent: 'Europe' },
    // La Liga 2025/26
    { name: 'Athletic Club', nation: 'Spain • La Liga', country: 'Spain', continent: 'Europe' },
    { name: 'Atlético Madrid', nation: 'Spain • La Liga', country: 'Spain', continent: 'Europe' },
    { name: 'Barcelona', nation: 'Spain • La Liga', country: 'Spain', continent: 'Europe' },
    { name: 'Celta Vigo', nation: 'Spain • La Liga', country: 'Spain', continent: 'Europe' },
    { name: 'Deportivo Alavés', nation: 'Spain • La Liga', country: 'Spain', continent: 'Europe' },
    { name: 'Elche', nation: 'Spain • La Liga', country: 'Spain', continent: 'Europe' },
    { name: 'Espanyol', nation: 'Spain • La Liga', country: 'Spain', continent: 'Europe' },
    { name: 'Getafe', nation: 'Spain • La Liga', country: 'Spain', continent: 'Europe' },
    { name: 'Girona FC', nation: 'Spain • La Liga', country: 'Spain', continent: 'Europe' },
    { name: 'Levante UD', nation: 'Spain • La Liga', country: 'Spain', continent: 'Europe' },
    { name: 'Mallorca', nation: 'Spain • La Liga', country: 'Spain', continent: 'Europe' },
    { name: 'Osasuna', nation: 'Spain • La Liga', country: 'Spain', continent: 'Europe' },
    { name: 'Rayo Vallecano', nation: 'Spain • La Liga', country: 'Spain', continent: 'Europe' },
    { name: 'Real Betis', nation: 'Spain • La Liga', country: 'Spain', continent: 'Europe' },
    { name: 'Real Madrid', nation: 'Spain • La Liga', country: 'Spain', continent: 'Europe' },
    { name: 'Real Sociedad', nation: 'Spain • La Liga', country: 'Spain', continent: 'Europe' },
    { name: 'Sevilla FC', nation: 'Spain • La Liga', country: 'Spain', continent: 'Europe' },
    { name: 'Valencia CF', nation: 'Spain • La Liga', country: 'Spain', continent: 'Europe' },
    { name: 'Villarreal CF', nation: 'Spain • La Liga', country: 'Spain', continent: 'Europe' },
    { name: 'Real Oviedo', nation: 'Spain • La Liga', country: 'Spain', continent: 'Europe' }
  ];
  const TEAM_SOURCES = [
    { path: dataPath('data/europe_clubs_full_v2.json'), parser: (data)=>parseRegionCountryMap(data, 'Europe') },
    { path: dataPath('data/africa_clubs.json'), parser: (data)=>parseCountryMap(data, 'Africa') },
    { path: dataPath('data/asia_clubs.json'), parser: (data)=>parseCountryMap(data, 'Asia') },
    { path: dataPath('data/americas_clubs.json'), parser: parseAmericasMap },
    { path: dataPath('data/brazil_leagues_2025.json'), parser: (data)=>parseCountryLeagueMap(data, 'Americas') },
    { path: dataPath('data/italy_serie_b_2025.json'), parser: (data)=>parseCountryLeagueMap(data, 'Europe') },
    { path: dataPath('data/teams/england_leagues_2025.json'), parser: (data)=>parseCountryLeagueMap(data, 'Europe') },
    { path: dataPath('data/teams/france_leagues_2025.json'), parser: (data)=>parseCountryLeagueMap(data, 'Europe') },
    { path: dataPath('data/teams/germany_2_3_leagues_2025.json'), parser: (data)=>parseCountryLeagueMap(data, 'Europe') },
    { path: dataPath('data/teams/spain_leagues_2025.json'), parser: (data)=>parseCountryLeagueMap(data, 'Europe') },
    { path: dataPath('data/teams/oceania_clubs.json'), parser: (data)=>parseCountryMap(data, 'Oceania') }
  ];
  const WORLD_CUP_DATA_PATH = dataPath('data/world_cup_2026.json');
  const WORLD_CUP_CONTINENT_MAP = {
    'albania': 'Europe',
    'algeria': 'Africa',
    'argentina': 'Americas',
    'australia': 'Asia',
    'austria': 'Europe',
    'belgium': 'Europe',
    'bolivia': 'Americas',
    'bosnia and herzegovina': 'Europe',
    'brazil': 'Americas',
    'canada': 'Americas',
    'cape verde': 'Africa',
    'colombia': 'Americas',
    'croatia': 'Europe',
    'curacao': 'Americas',
    'czech republic': 'Europe',
    'czechia': 'Europe',
    'denmark': 'Europe',
    'dr congo': 'Africa',
    'ecuador': 'Americas',
    'egypt': 'Africa',
    'england': 'Europe',
    'france': 'Europe',
    'germany': 'Europe',
    'ghana': 'Africa',
    'haiti': 'Americas',
    'iran': 'Asia',
    'iraq': 'Asia',
    'ireland': 'Europe',
    'italy': 'Europe',
    'ivory coast': 'Africa',
    'jamaica': 'Americas',
    'japan': 'Asia',
    'jordan': 'Asia',
    'kosovo': 'Europe',
    'mexico': 'Americas',
    'morocco': 'Africa',
    'netherlands': 'Europe',
    'new caledonia': 'Oceania',
    'new zealand': 'Oceania',
    'north macedonia': 'Europe',
    'northern ireland': 'Europe',
    'norway': 'Europe',
    'panama': 'Americas',
    'paraguay': 'Americas',
    'poland': 'Europe',
    'portugal': 'Europe',
    'qatar': 'Asia',
    'romania': 'Europe',
    'saudi arabia': 'Asia',
    'scotland': 'Europe',
    'senegal': 'Africa',
    'slovakia': 'Europe',
    'south africa': 'Africa',
    'south korea': 'Asia',
    'spain': 'Europe',
    'suriname': 'Americas',
    'sweden': 'Europe',
    'switzerland': 'Europe',
    'tunisia': 'Africa',
    'turkey': 'Europe',
    'ukraine': 'Europe',
    'united states': 'Americas',
    'uruguay': 'Americas',
    'uzbekistan': 'Asia',
    'wales': 'Europe'
  };
  const EXTRA_CLUBS = [
    { name: 'CD Tondela', nation: 'Portugal • Liga Portugal 2', country: 'Portugal', continent: 'Europe', rating: 1420 },
    { name: 'Eyüpspor', nation: 'Turkey • Süper Lig', country: 'Turkey', continent: 'Europe', rating: 1500 }
  ];
  // Small supplement for clubs not present in upstream lists but used in Match of the Day fixtures.
  const CUSTOM_MATCHDAY_TEAMS = [
    { name: 'Como 1907', nation: 'Italy • Serie A', country: 'Italy', continent: 'Europe', rating: 1520 },
    { name: 'US Sassuolo Calcio', nation: 'Italy • Serie A', country: 'Italy', continent: 'Europe', rating: 1560 },
    { name: 'Elche CF', nation: 'Spain • Segunda División', country: 'Spain', continent: 'Europe', rating: 1485 },
    { name: 'AVS Futebol SAD', nation: 'Portugal • Liga Portugal 2', country: 'Portugal', continent: 'Europe', rating: 1425 },
    { name: 'Dender', nation: 'Belgium • Pro League', country: 'Belgium', continent: 'Europe', rating: 1400 },
    { name: 'Zulte Waregem', nation: 'Belgium • Pro League', country: 'Belgium', continent: 'Europe', rating: 1460 },
    { name: 'La Louvière', nation: 'Belgium • Pro League', country: 'Belgium', continent: 'Europe', rating: 1380 },
    { name: 'FC Metz', nation: 'France • Ligue 1', country: 'France', continent: 'Europe', rating: 1500 },
    { name: 'Stade Rennais', nation: 'France • Ligue 1', country: 'France', continent: 'Europe', rating: 1650 },
    { name: 'Vitória de Guimarães', nation: 'Portugal • Liga Portugal', country: 'Portugal', continent: 'Europe', rating: 1580 },
    { name: 'PEC Zwolle', nation: 'Netherlands • Eredivisie', country: 'Netherlands', continent: 'Europe', rating: 1460 },
    { name: 'SC Heerenveen', nation: 'Netherlands • Eredivisie', country: 'Netherlands', continent: 'Europe', rating: 1505 },
    { name: 'Vasco da Gama', nation: 'Brazil • Brasileirão', country: 'Brazil', continent: 'Americas', rating: 1620 },
    { name: 'Sport Recife', nation: 'Brazil • Brasileirão', country: 'Brazil', continent: 'Americas', rating: 1540 },
    { name: 'Paris FC', nation: 'France • Ligue 1', country: 'France', continent: 'Europe', rating: 1500 }
  ].concat(FEATURED_PREMIER_LALIGA);

  const REGION_DISPLAY_CACHE = {};
  let REGION_LOOKUP_CACHE = null;
  let userAssetsSynced = false;
  const REGION_ALIAS_TO_CODE = {
    'usa': 'US',
    'unitedstates': 'US',
    'unitedstatesofamerica': 'US',
    'uae': 'AE',
    'unitedarabemirates': 'AE',
    'czechrepublic': 'CZ',
    'democraticrepublicofthecongo': 'CD',
    'democraticrepublicofcongo': 'CD',
    'drcongo': 'CD',
    'republicofthecongo': 'CG',
    'republicofcongo': 'CG',
    'congo': 'CG',
    'ivorycoast': 'CI',
    'capeverde': 'CV',
    'caboverde': 'CV',
    'saotomeandprincipe': 'ST',
    'saotomeeprincipe': 'ST',
    'easttimor': 'TL',
    'turkey': 'TR',
    'republicofireland': 'IE',
    'palestine': 'PS',
    'palestinianterritories': 'PS',
    'kosovo': 'XK',
    'northmacedonia': 'MK',
    'southsudan': 'SS',
    'syria': 'SY',
    'syrianarabrepublic': 'SY',
    'myanmar': 'MM',
    'burma': 'MM',
    'chinesetaipei': 'TW',
    'republicofchina': 'TW',
    'chinapr': 'CN',
    'peoplesrepublicofchina': 'CN',
    'hongkong': 'HK',
    'hongkongchina': 'HK',
    'hongkongsar': 'HK',
    'hongkongsarchina': 'HK',
    'macau': 'MO',
    'macao': 'MO',
    'macauchina': 'MO',
    'macaosar': 'MO',
    'bosniaandherzegovina': 'BA',
    'trinidadandtobago': 'TT',
    'saintvincentandthegrenadines': 'VC',
    'saintkittsandnevis': 'KN',
    'saintlucia': 'LC',
    'antiguaandbarbuda': 'AG',
    'federatedstatesofmicronesia': 'FM',
    'swaziland': 'SZ',
    'tahiti': 'PF',
    'newcaledonia': 'NC',
    'republicofkorea': 'KR',
    'korearepublic': 'KR',
    'koreadpr': 'KP',
    'republicofchinaontaiwan': 'TW',
    'democraticpeoplesrepublicofkorea': 'KP',
    'koreademocraticpeoplesrepublic': 'KP',
    'iriran': 'IR',
    'islamicrepublicofiran': 'IR',
    'stateofpalestine': 'PS',
    'holysee': 'VA',
    'bolivarianrepublicofvenezuela': 'VE',
    'venezuela bolivarian republic': 'VE',
    'boliviaplurinationalstate': 'BO',
    'plurinationalstateofbolivia': 'BO',
    'unitedrepublicoftanzania': 'TZ',
    'russianfederation': 'RU',
    'republicofmoldova': 'MD',
    'unitedstatesvirginislands': 'VI',
    'us': 'US'
  };
  const SPECIAL_NATION_LABELS = {
    'england': { en: 'England', 'pt': 'Inglaterra', 'pt-BR': 'Inglaterra', es: 'Inglaterra' },
    'scotland': { en: 'Scotland', 'pt': 'Escócia', 'pt-BR': 'Escócia', es: 'Escocia' },
    'wales': { en: 'Wales', 'pt': 'País de Gales', 'pt-BR': 'País de Gales', es: 'Gales' },
    'northernireland': { en: 'Northern Ireland', 'pt': 'Irlanda do Norte', 'pt-BR': 'Irlanda do Norte', es: 'Irlanda del Norte' }
  };

  function stripAccents(value){
    if (value === null || value === undefined) return '';
    let str = String(value);
    if (typeof str.normalize === 'function'){
      str = str.normalize('NFD').replace(DIACRITIC_REGEX, '');
    }
    return str;
  }

  function getI18nService(){
    if (typeof window !== 'undefined' && window.MSI18N){
      return window.MSI18N;
    }
    if (typeof globalThis !== 'undefined' && globalThis.MSI18N){
      return globalThis.MSI18N;
    }
    return null;
  }

  function t(key, fallback){
    if (!key) return fallback || '';
    const service = getI18nService();
    if (service && typeof service.translate === 'function'){
      return service.translate(key, fallback !== undefined ? fallback : key);
    }
    return fallback !== undefined ? fallback : key;
  }

  function subscribeToLangChanges(handler){
    const service = getI18nService();
    if (service && typeof service.subscribe === 'function'){
      return service.subscribe(handler);
    }
    if (typeof document !== 'undefined' && typeof handler === 'function'){
      document.addEventListener('msi18n:change', handler);
      return function(){
        document.removeEventListener('msi18n:change', handler);
      };
    }
    return function(){};
  }

  function normalizeRegionKey(value){
    if (!value && value !== 0) return '';
    let normalized = String(value)
      .normalize('NFD')
      .replace(DIACRITIC_REGEX, '')
      .toLowerCase();
    normalized = normalized.replace(/\bst[.\s]/g, 'saint ');
    normalized = normalized.replace(/&/g, ' and ');
    normalized = normalized.replace(/\bthe\b/g, ' ');
    return normalized.replace(/[^a-z0-9]/g, '');
  }

  function getCurrentLang(){
    const service = getI18nService();
    if (service && typeof service.getLang === 'function'){
      const lang = service.getLang();
      if (lang) return lang;
    }
    if (typeof document !== 'undefined'){
      const htmlLang = document.documentElement.getAttribute('lang');
      if (htmlLang) return htmlLang;
    }
    return 'en';
  }

  function getRegionDisplay(locale){
    if (typeof Intl === 'undefined' || typeof Intl.DisplayNames !== 'function'){
      return null;
    }
    const attempts = [];
    if (locale) attempts.push(locale);
    if (locale && locale.includes('-')){
      attempts.push(locale.split('-')[0]);
    }
    attempts.push('en');
    for (let i = 0; i < attempts.length; i++){
      const loc = attempts[i];
      if (!loc) continue;
      if (!REGION_DISPLAY_CACHE[loc]){
        try{
          REGION_DISPLAY_CACHE[loc] = new Intl.DisplayNames([loc], { type: 'region' });
        }catch(err){
          REGION_DISPLAY_CACHE[loc] = null;
        }
      }
      if (REGION_DISPLAY_CACHE[loc]){
        return REGION_DISPLAY_CACHE[loc];
      }
    }
    return null;
  }

  function buildRegionLookup(){
    if (REGION_LOOKUP_CACHE) return REGION_LOOKUP_CACHE;
    const map = new Map();
    if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function'){
      let codes = [];
      if (typeof Intl.supportedValuesOf === 'function'){
        try{
          codes = Intl.supportedValuesOf('region');
        }catch(err){
          codes = [];
        }
      }
      if (!codes || codes.length === 0){
        codes = ['US','BR','ES','PT','AR','CL','CO','FR','DE','IT','NL','BE','SE','NO','DK','FI','IS','IE','JP','KR','CN','AU','NZ','ZA','NG','EG','MA','TN','TR','RU','UA','PL','MX','CA','UY','PY','BO','PE','EC','VE','PA','CR','HN','GT','SV','NI'];
      }
      try{
        const englishDisplay = new Intl.DisplayNames(['en'], { type: 'region' });
        codes.forEach(code=>{
          try{
            const label = englishDisplay.of(code);
            registerRegionLabel(label, code, map);
          }catch(err){}
        });
      }catch(err){}
    }
    Object.keys(REGION_ALIAS_TO_CODE).forEach(alias=>{
      const key = normalizeRegionKey(alias);
      if (key){
        map.set(key, REGION_ALIAS_TO_CODE[alias]);
      }
    });
    REGION_LOOKUP_CACHE = map;
    return map;
  }

  function registerRegionLabel(label, code, map){
    if (!label || !code || !map) return;
    const variants = [label];
    if (label.includes('(')){
      variants.push(label.split('(')[0].trim());
    }
    if (label.includes('-')){
      variants.push(...label.split('-').map(part=>part.trim()));
    }
    if (label.includes('/')){
      variants.push(...label.split('/').map(part=>part.trim()));
    }
    if (label.includes(',')){
      variants.push(...label.split(',').map(part=>part.trim()));
    }
    variants.forEach(variant=>{
      const key = normalizeRegionKey(variant);
      if (!key || map.has(key)) return;
      map.set(key, code);
    });
  }

  function translateNationLabel(name){
    if (!name) return '';
    const lang = getCurrentLang();
    const normalized = normalizeRegionKey(name);
    const special = SPECIAL_NATION_LABELS[normalized];
    if (special){
      const langBase = lang && lang.includes('-') ? lang.split('-')[0] : lang;
      if (special[lang]) return special[lang];
      if (langBase && special[langBase]) return special[langBase];
      if (special.en) return special.en;
    }
    const lookup = buildRegionLookup();
    const code = lookup.get(normalized);
    if (code){
      const display = getRegionDisplay(lang);
      if (display){
        try{
          const label = display.of(code);
          if (label) return label;
        }catch(err){}
      }
    }
    const dictKey = `nation:${name}`;
    const dictValue = t(dictKey, null);
    if (dictValue) return dictValue;
    return t(name, name);
  }

  let allTeams = [];
  let baseTeams = [];
  let loaded = false;
  let clubEloCache = null;
  let staticAssetsApplied = false;
  const teamIndex = new Map();
  const logoInput = document.createElement('input');
  logoInput.type = 'file';
  logoInput.accept = 'image/png,image/jpeg,image/svg+xml';
  logoInput.style.display = 'none';
  let pendingLogoTeam = null;
  let logoUploadCallback = null;
  document.addEventListener('DOMContentLoaded', ()=>{
    document.body.appendChild(logoInput);
  });

  function emitClubAssetEvent(teamName, assets){
    if (typeof document === 'undefined') return;
    const detail = {
      team: teamName || '',
      assets: assets || {}
    };
    let evt = null;
    const CustomEvt = (typeof window !== 'undefined' && window.CustomEvent) ? window.CustomEvent : (typeof CustomEvent === 'function' ? CustomEvent : null);
    if (CustomEvt){
      evt = new CustomEvt(LOGO_UPDATED_EVENT, { detail });
    } else if (typeof Event === 'function'){
      evt = new Event(LOGO_UPDATED_EVENT);
      evt.detail = detail;
    }
    if (!evt) return;
    if (!evt.detail){
      evt.detail = detail;
    }
    document.dispatchEvent(evt);
  }

  function canonicalContinent(continent){
    const value = (continent || '').toLowerCase();
    if (value.includes('america')) return 'Americas';
    if (value.includes('europe')) return 'Europe';
    if (value.includes('africa')) return 'Africa';
    if (value.includes('asia')) return 'Asia';
    if (value.includes('oceania')) return 'Oceania';
    if (value.includes('custom')) return 'Custom';
    return continent || 'Global';
  }

  function normalizeSearchString(value){
    if (!value && value !== 0) return '';
    return String(value)
      .normalize('NFD')
      .replace(DIACRITIC_REGEX, '')
      .replace(DIGIT_REGEX, '')
      .toLowerCase()
      .replace(MULTISPACE_REGEX, ' ')
      .trim();
  }

  function normalizeTeamKey(name){
    if (!name) return '';
    let normalized = String(name).trim();
    if (typeof normalized.normalize === 'function'){
      normalized = normalized.normalize('NFD').replace(DIACRITIC_REGEX, '');
    }
    normalized = normalized.toLowerCase()
      .replace(/\butd\b/g, 'united')
      .replace(/\bfc\b/g, '')
      .replace(/\bafc\b/g, '')
      .replace(/\bathletic club\b/g, 'athletic bilbao')
      .replace(/\bunion sg\b/g, 'union saint gilloise')
      .replace(/\busg\b/g, 'union saint gilloise')
      .replace(/saint-gilloise/g, 'saint gilloise')
      .replace(/\bst[.\\s-]/g, 'saint ');
    return normalized.replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function resolveTeamKey(name){
    const key = normalizeTeamKey(name);
    const aliasTarget = TEAM_KEY_ALIASES[key];
    return aliasTarget ? normalizeTeamKey(aliasTarget) : key;
  }
  function normalizeNationKey(value){
    if (!value && value !== 0) return '';
    let normalized = String(value).trim();
    if (typeof normalized.normalize === 'function'){
      normalized = normalized.normalize('NFD').replace(DIACRITIC_REGEX, '');
    }
    return normalized.toLowerCase();
  }
  function normalizeCountryKey(value){
    if (!value && value !== 0) return '';
    let normalized = String(value).trim();
    if (typeof normalized.normalize === 'function'){
      normalized = normalized.normalize('NFD').replace(DIACRITIC_REGEX, '');
    }
    return normalized.toLowerCase();
  }

  function isDataUri(value){
    return typeof value === 'string' && value.trim().startsWith('data:');
  }

  function applyLogoToTeam(name, logo){
    const key = resolveTeamKey(name);
    const team = teamIndex.get(key);
    if (team){
      team.logo = logo || DEFAULT_LOGO;
      decorateSearchFields(team);
    }
  }

  function applyStaticAssetOverrides(map){
    if (!map || !Object.keys(map).length) return;
    Object.entries(map).forEach(([key, assets])=>{
      if (!key || !assets) return;
      const team = teamIndex.get(key);
      if (!team) return;
      if (assets.logo){
        team.logo = assets.logo;
      }
      if (assets.kit){
        team.kitImage = assets.kit;
        team.kit = assets.kit;
      }
      decorateSearchFields(team);
    });
  }

  // Live update when local assets change (e.g., logo uploaded on team page)
  if (typeof window !== 'undefined'){
    window.addEventListener('ms:club-assets-updated', (evt)=>{
      const detail = evt && evt.detail ? evt.detail : null;
      if (!detail || !detail.teamName) return;
      const asset = detail.assets || {};
      applyStaticAssetOverrides({ [resolveTeamKey(detail.teamName)]: asset });
      broadcastTeamListUpdate();
    });
  }

  function buildCustomTeamsFromUser(user){
    if (!user || !Array.isArray(user.customTeams)) return [];
    return user.customTeams.map(t=>{
      const customTeam = {
        continent: 'Custom',
        nation: 'Club Created',
        name: t.name,
        rating: t.rating || DEFAULT_RATING,
        country: t.country || '',
        logo: t.logo || '',
        color: t.color || '#8888ff',
        kitImage: t.kitImage || t.kit || '',
        kit: t.kit || '',
        isCustom: true
      };
      decorateSearchFields(customTeam);
      return customTeam;
    });
  }

  function broadcastTeamListUpdate(){
    if (typeof window === 'undefined') return;
    try{
      window.dispatchEvent(new Event(TEAM_LIST_UPDATED_EVENT));
    }catch(err){}
  }

  function rebuildTeamCollections(user){
    const merged = baseTeams.slice();
    const currentUser = user || (MS.getCurrentUser && MS.getCurrentUser());
    const customEntries = buildCustomTeamsFromUser(currentUser);
    customEntries.forEach(entry => merged.push(entry));
    merged.sort((a,b)=>a.name.localeCompare(b.name));
    allTeams = merged;
    teamIndex.clear();
    merged.forEach(team=>{
      const key = normalizeTeamKey(team.name);
      const existing = teamIndex.get(key);
      const pick = choosePreferredTeam(existing, team);
      teamIndex.set(key, pick);
    });
    Object.entries(TEAM_KEY_ALIASES).forEach(([alias, target])=>{
      const targetKey = normalizeTeamKey(target);
      const aliasKey = normalizeTeamKey(alias);
      if (teamIndex.has(targetKey) && !teamIndex.has(aliasKey)){
        teamIndex.set(aliasKey, teamIndex.get(targetKey));
      }
    });
    broadcastTeamListUpdate();
  }

  function choosePreferredTeam(existing, candidate){
    if (!existing) return candidate;
    if (candidate && candidate.isCustom && !existing.isCustom) return candidate;
    if (existing && existing.isCustom && (!candidate || !candidate.isCustom)) return existing;
    const candRating = candidate && Number.isFinite(candidate.rating) ? Number(candidate.rating) : null;
    const existRating = existing && Number.isFinite(existing.rating) ? Number(existing.rating) : null;
    if (candRating !== null && existRating !== null){
      return candRating >= existRating ? candidate : existing;
    }
    if (candRating !== null && existRating === null) return candidate;
    if (candRating === null && existRating !== null) return existing;
    return existing || candidate;
  }

  function applyUserLogos(user){
    if (!user || !user.customLogos) return;
    Object.entries(user.customLogos).forEach(([club, logo])=>{
      applyLogoToTeam(club, logo);
    });
  }

  function applyUserKitImages(user){
    if (!user || !user.customKitImages) return;
    Object.entries(user.customKitImages).forEach(([club, kit])=>{
      const entry = teamIndex.get(resolveTeamKey(club));
      if (entry){
        entry.kitImage = kit;
        decorateSearchFields(entry);
      }
    });
  }

  function namesMatch(name, normalizedKey){
    if (!name || !normalizedKey) return false;
    return normalizeTeamKey(name) === normalizedKey;
  }

  function applyAssetsToMatch(match, key, assets){
    if (!match || !key) return false;
    let changed = false;
    const applySide = (isHome)=>{
      const logoProp = isHome ? 'homeLogo' : 'awayLogo';
      const kitProp = isHome ? 'homeKit' : 'awayKit';
      if (assets.logo && !isDataUri(assets.logo) && match[logoProp] !== assets.logo){
        match[logoProp] = assets.logo;
        changed = true;
      }
      if (assets.kit && !isDataUri(assets.kit) && match[kitProp] !== assets.kit){
        match[kitProp] = assets.kit;
        changed = true;
      }
      if (match[logoProp] && isDataUri(match[logoProp])){
        delete match[logoProp];
        changed = true;
      }
      if (match[kitProp] && isDataUri(match[kitProp])){
        delete match[kitProp];
        changed = true;
      }
    };
    if (namesMatch(match.home, key) || namesMatch(match.origHome, key)){
      applySide(true);
    }
    if (namesMatch(match.away, key) || namesMatch(match.origAway, key)){
      applySide(false);
    }
    if (Array.isArray(match.legs)){
      match.legs.forEach(leg=>{
        if (!leg) return;
        if (namesMatch(leg.home, key)){
          if (assets.logo && leg.homeLogo !== assets.logo){
            leg.homeLogo = assets.logo;
            changed = true;
          }
          if (assets.kit && leg.homeKit !== assets.kit){
            leg.homeKit = assets.kit;
            changed = true;
          }
        }
        if (namesMatch(leg.away, key)){
          if (assets.logo && leg.awayLogo !== assets.logo){
            leg.awayLogo = assets.logo;
            changed = true;
          }
          if (assets.kit && leg.awayKit !== assets.kit){
            leg.awayKit = assets.kit;
            changed = true;
          }
        }
      });
    }
    return changed;
  }

  function applyAssetsToCompetition(comp, key, assets){
    if (!comp || !key) return false;
    let changed = false;
    (comp.teams || []).forEach(team=>{
      if (!team) return;
      if (namesMatch(team.name, key)){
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

  function updateUserTeamAssets(user, teamName, assets){
    if (!user || !teamName) return false;
    const key = normalizeTeamKey(teamName);
    if (!key) return false;
    let changed = false;
    (user.customTeams || []).forEach(team=>{
      if (!team) return;
      if (namesMatch(team.name, key)){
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
      }
    });
    (user.createdCups || []).forEach(cup=>{
      if (applyAssetsToCompetition(cup, key, assets)){
        changed = true;
      }
    });
    (user.createdLeagues || []).forEach(league=>{
      if (applyAssetsToCompetition(league, key, assets)){
        changed = true;
      }
    });
    return changed;
  }

  function refreshUserTeamAssets(user){
    if (!user) return false;
    let changed = false;
    Object.entries(user.customLogos || {}).forEach(([teamName, logo])=>{
      if (updateUserTeamAssets(user, teamName, { logo })){
        changed = true;
      }
    });
    Object.entries(user.customKitImages || {}).forEach(([teamName, kit])=>{
      if (updateUserTeamAssets(user, teamName, { kit })){
        changed = true;
      }
    });
    return changed;
  }

  function namesMatch(name, normalizedKey){
    if (!name || !normalizedKey) return false;
    return normalizeTeamKey(name) === normalizedKey;
  }

  function applyAssetsToMatch(match, key, assets){
    if (!match || !key) return;
    const updateHome = namesMatch(match.home, key) || namesMatch(match.origHome, key);
    const updateAway = namesMatch(match.away, key) || namesMatch(match.origAway, key);
    if (updateHome){
      if (assets.logo) match.homeLogo = assets.logo;
      if (assets.kit) match.homeKit = assets.kit;
    }
    if (updateAway){
      if (assets.logo) match.awayLogo = assets.logo;
      if (assets.kit) match.awayKit = assets.kit;
    }
    if (Array.isArray(match.legs)){
      match.legs.forEach(leg=>{
        if (!leg) return;
        if (namesMatch(leg.home, key)){
          if (assets.logo) leg.homeLogo = assets.logo;
          if (assets.kit) leg.homeKit = assets.kit;
        }
        if (namesMatch(leg.away, key)){
          if (assets.logo) leg.awayLogo = assets.logo;
          if (assets.kit) leg.awayKit = assets.kit;
        }
      });
    }
  }

  function applyAssetsToCompetition(comp, key, assets){
    if (!comp || !key) return;
    (comp.teams || []).forEach(team=>{
      if (!team) return;
      if (namesMatch(team.name, key)){
        if (assets.logo) team.logo = assets.logo;
        if (assets.kit){
          team.kit = assets.kit;
          team.kitImage = assets.kit;
        }
      }
    });
    if (Array.isArray(comp.fixtures)){
      comp.fixtures.forEach(round=>{
        (round.matches || []).forEach(match=>applyAssetsToMatch(match, key, assets));
      });
    }
  }

  function updateUserTeamAssets(user, teamName, assets){
    if (!user || !teamName) return;
    const key = normalizeTeamKey(teamName);
    if (!key) return;
    (user.customTeams || []).forEach(team=>{
      if (namesMatch(team.name, key)){
        if (assets.logo) team.logo = assets.logo;
        if (assets.kit){
          team.kit = assets.kit;
          team.kitImage = assets.kit;
        }
      }
    });
    (user.createdCups || []).forEach(cup=>applyAssetsToCompetition(cup, key, assets));
    (user.createdLeagues || []).forEach(league=>applyAssetsToCompetition(league, key, assets));
  }

  function saveUserClubLogo(team, logoData){
    if (!team) return;
    const user = MS.getCurrentUser && MS.getCurrentUser();
    if (!user){
      alert(t('Sign in to add custom logos.', 'Sign in to add custom logos.'));
      return;
    }
    user.customLogos = user.customLogos || {};
    user.customLogos[team.name] = logoData;
    applyLogoToTeam(team.name, logoData);
    updateUserTeamAssets(user, team.name, { logo: logoData });
    if (typeof MS.syncTeamAssets === 'function'){
      MS.syncTeamAssets(user);
    }
    if (typeof MS.saveUser === 'function'){
      MS.saveUser(user);
    }
    teamIndex.set(normalizeTeamKey(team.name), Object.assign({}, teamIndex.get(normalizeTeamKey(team.name)), { logo: logoData }));
    applyUserLogos(user);
    emitClubAssetEvent(team.name, { logo: logoData });
  }

  function handleLogoFileChange(){
    if (!pendingLogoTeam){
      logoInput.value = '';
      return;
    }
    const file = logoInput.files && logoInput.files[0];
    if (!file){
      pendingLogoTeam = null;
      return;
    }
    if (file.size > LOGO_LIMIT){
      alert(t('Logo must be 500 KB or smaller.', 'Logo must be 500 KB or smaller.'));
      logoInput.value = '';
      pendingLogoTeam = null;
      return;
    }
    const reader = new FileReader();
    reader.onload = function(){
      const data = reader.result;
      const teamCopy = pendingLogoTeam;
      saveUserClubLogo(teamCopy, data);
      pendingLogoTeam = null;
      logoInput.value = '';
      if (typeof logoUploadCallback === 'function'){
        logoUploadCallback(data, teamCopy);
      }
      logoUploadCallback = null;
    };
    reader.onerror = function(){
      alert(t('Unable to read that image. Please try another file.', 'Unable to read that image. Please try another file.'));
      pendingLogoTeam = null;
      logoInput.value = '';
      logoUploadCallback = null;
    };
    reader.readAsDataURL(file);
  }

  logoInput.addEventListener('change', handleLogoFileChange);
  MS.openLogoUploader = function(team, cb){
    const user = MS.getCurrentUser && MS.getCurrentUser();
    if (!user){
      alert(t('Sign in to upload club logos.', 'Sign in to upload club logos.'));
      return;
    }
    if (!team || !team.name){
      alert(t('Select a valid team first.', 'Select a valid team first.'));
      return;
    }
    pendingLogoTeam = team;
    logoUploadCallback = function(data){
      if (typeof cb === 'function'){
        cb(data);
      }
    };
    logoInput.value = '';
    logoInput.click();
  };

  function saveTeamKitImage(teamName, image){
    const user = MS.getCurrentUser && MS.getCurrentUser();
    if (!user){
      alert(t('Sign in to save kits.', 'Sign in to save kits.'));
      return;
    }
    user.customKitImages = user.customKitImages || {};
    user.customKitImages[teamName] = image;
    const customTeam = (user.customTeams || []).find(team=>normalizeTeamKey(team.name) === normalizeTeamKey(teamName));
    if (customTeam){
      customTeam.kit = image;
      customTeam.kitImage = image;
    }
    const entry = teamIndex.get(normalizeTeamKey(teamName));
    if (entry){
      entry.kitImage = image;
      decorateSearchFields(entry);
    }
    updateUserTeamAssets(user, teamName, { kit: image });
    if (typeof MS.syncTeamAssets === 'function'){
      MS.syncTeamAssets(user);
    }
    if (typeof MS.saveUser === 'function'){
      MS.saveUser(user);
    }
    emitClubAssetEvent(teamName, { kit: image });
    if (typeof MS.refreshTeamMediaDisplays === 'function'){
      MS.refreshTeamMediaDisplays(teamName);
    }
  }

  function slugRoundLabel(value){
    return (value || '').split('•')[0].trim().toLowerCase();
  }

  function findCupChampion(fixtures){
    if (!Array.isArray(fixtures)) return null;
    const championRound = fixtures.find(block => slugRoundLabel(block.round) === 'champion');
    if (championRound){
      const match = (championRound.matches || []).find(m => m && m.winner);
      if (match && match.winner) return match.winner;
    }
    const finalRound = fixtures.find(block => slugRoundLabel(block.round) === 'final');
    if (finalRound){
      const match = (finalRound.matches || []).find(m => m && m.winner);
      if (match && match.winner) return match.winner;
    }
    return null;
  }

  function collectCompetitionStats(teamName, user){
    const stats = { cupEntries:0, cupWins:0, leagueEntries:0, leagueTitles:0 };
    if (!user || !teamName) return stats;
    const targetKey = normalizeTeamKey(teamName);
    const matchesTarget = value=>{
      if (!value) return false;
      const raw = typeof value === 'string' ? value : (value.name || '');
      return normalizeTeamKey(raw) === targetKey;
    };
    function recordRun(run, kind){
      if (!run || !Array.isArray(run.teams)) return;
      if (!run.teams.some(matchesTarget)) return;
      if (kind === 'cup'){
        stats.cupEntries++;
        if (run.winner && matchesTarget(run.winner)){
          stats.cupWins++;
        }
      } else {
        stats.leagueEntries++;
        if (run.winner && matchesTarget(run.winner)){
          stats.leagueTitles++;
        }
      }
    }
    (user.createdCups || []).forEach(cup=>{
      let recorded = false;
      if (Array.isArray(cup.runHistory) && cup.runHistory.length){
        cup.runHistory.forEach(run=>recordRun(run, 'cup'));
        recorded = true;
      }
      if (!recorded && Array.isArray(cup.teams) && cup.teams.some(team=>matchesTarget(team.name || team))){
        stats.cupEntries++;
      }
      const champion = cup.champion || findCupChampion(cup.fixtures || []);
      if (champion && matchesTarget(champion)){
        stats.cupWins++;
      }
    });
    (user.createdLeagues || []).forEach(league=>{
      let recorded = false;
      if (Array.isArray(league.runHistory) && league.runHistory.length){
        league.runHistory.forEach(run=>recordRun(run, 'league'));
        recorded = true;
      }
      if (!recorded && Array.isArray(league.teams) && league.teams.some(team=>matchesTarget(team.name || team))){
        stats.leagueEntries++;
      }
      const champion = league.champion || null;
      if (champion && matchesTarget(champion)){
        stats.leagueTitles++;
      }
    });
    return stats;
  }

  function getTeamProfile(teamName){
    const team = getTeamByName(teamName) || { name: teamName, rating: DEFAULT_RATING, logo: DEFAULT_LOGO, nation: 'Custom', kit: DEFAULT_KIT };
    const user = MS.getCurrentUser && MS.getCurrentUser();
    const assets = MS.getClubAssets ? MS.getClubAssets(teamName) : null;
    const customLogo = (user && user.customLogos && user.customLogos[teamName]) || '';
    const customKit = (user && user.customKitImages && user.customKitImages[teamName]) || '';
    const kitImage = customKit || (assets && assets.kit) || team.kitImage || team.kit || DEFAULT_KIT;
    const logoImage = customLogo || (assets && assets.logo) || team.logo || DEFAULT_LOGO;
    const recentMatches = [];
    if (user && Array.isArray(user.matchHistory)){
      const history = user.matchHistory.slice().reverse();
      const seen = new Set();
      const targetKey = normalizeTeamKey(teamName);
      history.forEach(match=>{
        if (recentMatches.length >= 5) return;
        if (!Array.isArray(match.teams)) return;
        const involved = match.teams.some(name => normalizeTeamKey(name) === targetKey);
        if (!involved) return;
        const key = match.id || `${match.date || ''}:${match.teams.join('-')}:${match.result || ''}`;
        if (seen.has(key)) return;
        seen.add(key);
        recentMatches.push(match);
      });
    }
    return {
      name: team.name,
      displayName: team.displayName || stripAccents(team.name),
      nation: team.nation || 'Global',
      displayNation: team.displayNation || stripAccents(team.nation || 'Global'),
      rating: team.rating || DEFAULT_RATING,
      logo: logoImage,
      kitImage,
      kit: kitImage,
      recentMatches,
      competitions: collectCompetitionStats(teamName, user)
    };
  }

  function decorateSearchFields(team){
    if (!team) return;
    const normKey = normalizeTeamKey(team.name);
    const friendly = FRIENDLY_TEAM_NAMES[normKey];
    if (friendly){
      team.assetSource = team.assetSource || team.name;
      team.assetName = team.assetName || friendly;
    } else {
      team.assetName = team.assetName || team.name;
    }
    team.logo = team.logo ? team.logo : DEFAULT_LOGO;
    if (!team.kitImage){
      team.kitImage = team.kit || '';
    }
    team.displayName = friendly || stripAccents(team.name || '');
    if (friendly){
      team.friendlyName = friendly;
    }
    team.displayNation = stripAccents(team.nation || '');
    const searchTokens = [team.name];
    if (friendly && friendly !== team.name){
      searchTokens.push(friendly);
    }
    team.searchName = normalizeSearchString(searchTokens.filter(Boolean).join(' '));
    team.searchNation = normalizeSearchString(team.nation);
  }

  function pushClub(target, continent, nation, name){
    const cleanName = (name || '').trim();
    if (!cleanName) return;
    const continentLabel = canonicalContinent(continent);
    const labelWithAccent = cleanName;
    const asciiLabel = stripAccents(cleanName);
    const displayNation = stripAccents(nation || continent || 'Club');
    target.push({
      continent: continentLabel,
      nation: nation || continent || 'Club',
      displayNation,
      name: labelWithAccent,
      displayName: labelWithAccent,
      rating: DEFAULT_RATING,
      logo: '',
      isCustom: false
    });
  }

  function addClubsFromEntry(target, continent, pathParts, entry){
    if (!entry) return;
    const label = (pathParts || []).filter(Boolean).join(' • ') || continent;
    if (Array.isArray(entry)){
      entry.forEach(club => pushClub(target, continent, label, club));
      return;
    }
    if (typeof entry !== 'object') return;

    if (Array.isArray(entry.clubs)){
      const leagueLabel = entry.league ? `${label} • ${entry.league}` : label;
      entry.clubs.forEach(club => pushClub(target, continent, leagueLabel, club));
      return;
    }

    for (const [nestedKey, nestedVal] of Object.entries(entry)){
      addClubsFromEntry(target, continent, [...(pathParts || []), nestedKey], nestedVal);
    }
  }

  function parseCountryMap(data, continent){
    const teams = [];
    if (!data || typeof data !== 'object') return teams;
    for (const [nation, clubs] of Object.entries(data)){
      addClubsFromEntry(teams, continent, [nation], clubs);
    }
    return teams;
  }

  function parseRegionCountryMap(data, continent){
    const teams = [];
    if (!data || typeof data !== 'object') return teams;
    for (const [, countries] of Object.entries(data)){
      if (Array.isArray(countries)){
        addClubsFromEntry(teams, continent, [], countries);
      } else if (countries && typeof countries === 'object'){
        for (const [nation, clubs] of Object.entries(countries)){
          addClubsFromEntry(teams, continent, [nation], clubs);
        }
      }
    }
    return teams;
  }

  function parseCountryLeagueMap(data, continent){
    const teams = [];
    if (!data || typeof data !== 'object') return teams;
    for (const [nation, leagues] of Object.entries(data)){
      if (!leagues || typeof leagues !== 'object') continue;
      for (const [league, clubs] of Object.entries(leagues)){
        addClubsFromEntry(teams, continent, [nation, league], clubs);
      }
    }
    return teams;
  }

  function parseAmericasMap(data){
    const teams = [];
    if (!data || typeof data !== 'object') return teams;
    for (const [region, countries] of Object.entries(data)){
      if (Array.isArray(countries)){
        addClubsFromEntry(teams, 'Americas', [region], countries);
        continue;
      }
      if (!countries || typeof countries !== 'object') continue;
      for (const [nation, clubs] of Object.entries(countries)){
        addClubsFromEntry(teams, 'Americas', [nation], clubs);
      }
    }
    return teams;
  }

  function worldCupContinent(name){
    const key = normalizeTeamKey(name);
    return WORLD_CUP_CONTINENT_MAP[key] || 'Global';
  }

  function worldCupFlag(name){
    if (MS && typeof MS.flagUrlForTeam === 'function'){
      const url = MS.flagUrlForTeam(name);
      if (url) return url;
    }
    return '';
  }

  function collectWorldCupTeams(data){
    const set = new Set();
    if (!data || typeof data !== 'object') return set;
    Object.keys(data.ratings || {}).forEach(name=>set.add(name));
    Object.values(data.groupStage || {}).forEach(group=>{
      if (!group || typeof group !== 'object') return;
      if (group.playoffPath && Array.isArray(group.playoffPath.options)){
        group.playoffPath.options.forEach(name=>set.add(name));
      }
      (group.fixtures || []).forEach(pair=>{
        (pair || []).forEach(name=>{
          if (typeof name !== 'string') return;
          if (/winner/i.test(name)) return;
          set.add(name);
        });
      });
    });
    return set;
  }

  async function loadWorldCupTeams(){
    try{
      const res = await fetch(WORLD_CUP_DATA_PATH);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const names = collectWorldCupTeams(data);
      const ratings = (data && data.ratings) || {};
      const teams = [];
      names.forEach(name=>{
        const rating = Number.isFinite(ratings[name]) ? Number(ratings[name]) : DEFAULT_RATING;
        teams.push({
          name,
          nation: `${name} • National Team`,
          country: name,
          continent: worldCupContinent(name),
          rating,
          logo: worldCupFlag(name) || badgeForTeam(name),
          assetName: name,
          assetSource: name,
          isNationalTeam: true
        });
      });
      return teams;
    }catch(err){
      console.warn('Failed to load World Cup teams', err);
      return [];
    }
  }

  function parseNationLabel(label){
    if (!label) return { country: '', detail: '' };
    const parts = label.split('•').map(part => part.trim()).filter(Boolean);
    return {
      country: parts[0] || label,
      detail: parts.slice(1).join(' • ')
    };
  }

  function isNationalTeam(team){
    if (!team) return false;
    const type = (team.type || '').toLowerCase();
    const nationLabel = String(team.nation || '').toLowerCase();
    return !!(
      team.isNationalTeam ||
      team.nationalTeam ||
      team.teamType === 'national' ||
      team.category === 'national' ||
      type === 'national' ||
      nationLabel.includes('national team')
    );
  }

  function findRatingEntry(team, ratingIndex){
    if (!ratingIndex) return null;
    const meta = parseNationLabel(team.nation);
    const candidates = [
      makeRatingKey(meta.country, team.name),
      makeRatingKey(meta.detail, team.name),
      makeRatingKey(team.nation, team.name),
      makeRatingKey(team.continent, team.name),
      makeRatingKey('global', team.name)
    ].filter(Boolean);
    for (const key of candidates){
      if (ratingIndex[key]) return ratingIndex[key];
    }
    return null;
  }

  function applyClubRating(team, ratingIndex){
    if (!ratingIndex) return;
    const entry = findRatingEntry(team, ratingIndex);
    if (!entry) return;
    team.rating = Math.round(entry.elo);
    if (entry.league){
      team.nation = `${entry.country} • ${entry.league}`;
    } else if (entry.country){
      team.nation = entry.country;
    }
    if (entry.region){
      team.continent = entry.region;
    }
  }

  function buildHierarchy(items){
    const continents = new Map();

    function pushTeam(team){
      if (!team) return;
      const continent = canonicalContinent(team.continent);
      const meta = parseNationLabel(team.nation);
      const nationKey = meta.country || continent;
      if (!continents.has(continent)){
        continents.set(continent, new Map());
      }
      const nations = continents.get(continent);
      if (!nations.has(nationKey)){
        nations.set(nationKey, []);
      }
      nations.get(nationKey).push({
        team,
        nation: nationKey,
        nationSearch: normalizeSearchString(nationKey),
        detail: meta.detail || '',
        detailSearch: normalizeSearchString(meta.detail || '')
      });
    }

    let customAlreadyIncluded = false;
    items.forEach(team=>{
      if (team && team.isCustom){
        customAlreadyIncluded = true;
      }
      pushTeam(team);
    });

    if (!customAlreadyIncluded){
      const fallbackUser = MS.getCurrentUser && MS.getCurrentUser();
      const fallbackCustomTeams = buildCustomTeamsFromUser(fallbackUser);
      if (fallbackCustomTeams.length){
        fallbackCustomTeams.forEach(pushTeam);
        customAlreadyIncluded = true;
      }
    }
    if (customAlreadyIncluded){
      if (!continents.has('Custom')){
        continents.set('Custom', new Map());
      }
      const customMap = continents.get('Custom');
      if (!customMap.has('Custom Teams')){
        customMap.set('Custom Teams', []);
      }
    }

    for (const nations of continents.values()){
      for (const [nation, entries] of nations.entries()){
        entries.sort((a,b)=>a.team.name.localeCompare(b.team.name));
      }
    }
    return continents;
  }

  function filterHierarchy(base, query){
    const q = normalizeSearchString(query || '');
    if (!q) return base;
    const filtered = new Map();
    for (const [continent, nations] of base.entries()){
      const filteredNations = new Map();
      for (const [nation, entries] of nations.entries()){
        const subset = entries.filter(({team, nationSearch, detailSearch})=>{
          return (team.searchName && team.searchName.includes(q)) ||
            (team.searchNation && team.searchNation.includes(q)) ||
            (nationSearch && nationSearch.includes(q)) ||
            (detailSearch && detailSearch.includes(q));
        });
        if (subset.length){
          filteredNations.set(nation, subset);
        }
      }
      if (filteredNations.size){
        filtered.set(continent, filteredNations);
      }
    }
    return filtered;
  }

  function firstKey(map){
    if (!map) return null;
    const iter = map.keys().next();
    return iter.done ? null : iter.value;
  }

  function countTeamsInMap(nationMap){
    if (!nationMap) return 0;
    let total = 0;
    nationMap.forEach(entries => total += entries.length);
    return total;
  }

  async function loadAllTeams(forceReload){
    if (!loaded || forceReload){
      const teamFetches = TEAM_SOURCES.map(async (source)=>{
        try{
          const res = await fetch(source.path);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();
          return source.parser(data) || [];
        }catch(err){
          console.warn('Failed to load teams from', source.path, err);
          return [];
        }
      });

      const [results, ratingData, worldCupTeams] = await Promise.all([
        Promise.all(teamFetches),
        loadClubRatings(),
        loadWorldCupTeams()
      ]);

      const bundled = results.flat()
        .concat(worldCupTeams || [], CUSTOM_MATCHDAY_TEAMS, EXTRA_CLUBS);

      const deduped = new Map();
      for (const team of bundled){
        const key = `${normalizeTeamKey(team.name)}__${normalizeCountryKey(team.country || team.nation)}`;
        if (!deduped.has(key)){
          deduped.set(key, team);
        }
      }
      // Add featured PL/La Liga only if not already present to avoid duplicates
      FEATURED_PREMIER_LALIGA.forEach(team=>{
        const key = `${normalizeTeamKey(team.name)}__${normalizeCountryKey(team.country || team.nation)}`;
        if (!deduped.has(key)){
          deduped.set(key, team);
        }
      });

      const ratingIndex = (ratingData && ratingData.index) || {};

      baseTeams = Array.from(deduped.values())
        .map(team=>{
          applyClubRating(team, ratingIndex);
          decorateSearchFields(team);
          return team;
        })
        .sort((a,b)=>a.name.localeCompare(b.name));
      loaded = true;
    }

    const currentUser = MS.getCurrentUser && MS.getCurrentUser();
    if (baseTeams.length){
      rebuildTeamCollections(currentUser);
    }

    if (!staticAssetsApplied && MS && typeof MS.whenStaticAssetsReady === 'function'){
      try{
        const overrides = await MS.whenStaticAssetsReady();
        applyStaticAssetOverrides(overrides || {});
      }catch(err){
        console.warn('Static team assets failed to load', err);
      }finally{
        staticAssetsApplied = true;
      }
    }
    applyUserLogos(currentUser);
    applyUserKitImages(currentUser);
    ensureUserAssetsSynced();
    // Refresh team index logos from local static overrides (e.g., uploaded via team page)
    if (MS && typeof MS.getStaticTeamAsset === 'function'){
      allTeams.forEach(team=>{
        const asset = MS.getStaticTeamAsset(team.name);
        if (asset && asset.logo){
          team.logo = asset.logo;
        }
        if (asset && asset.kit){
          team.kit = asset.kit;
        }
      });
    }
    return allTeams;
  }

  function searchTeams(query){
    const q = normalizeSearchString(query||'');
    if (!q) return allTeams.slice(0, 50);
    return allTeams.filter(t => 
      (t.searchName && t.searchName.includes(q)) ||
      (t.searchNation && t.searchNation.includes(q))
    ).slice(0, 50);
  }

  function getTeamByName(name){
    return teamIndex.get(resolveTeamKey(name));
  }

  function getClubAssets(name){
    function findUserAsset(map, names){
      if (!map) return null;
      for (const key of names){
        if (map[key]) return map[key];
      }
      const normalizedTargets = names.map(normalizeTeamKey);
      for (const [key, value] of Object.entries(map)){
        if (normalizedTargets.includes(normalizeTeamKey(key))){
          return value;
        }
      }
      return null;
    }

    if (!name) return { logo: DEFAULT_LOGO, kit: '' };
    const key = resolveTeamKey(name);
    const entry = teamIndex.get(key);
    const assetLookupName = (entry && entry.assetName) ? entry.assetName : name;
    const assetFallbackName = (entry && entry.assetSource) ? entry.assetSource : '';
    const lookupNames = [assetLookupName, name, assetFallbackName].filter(Boolean);
    let staticAsset = null;
    if (MS.getStaticTeamAsset){
      for (const candidate of lookupNames){
        staticAsset = MS.getStaticTeamAsset(candidate);
        if (staticAsset) break;
      }
    }
    const user = MS.getCurrentUser && MS.getCurrentUser();
    const userLogo = findUserAsset(user && user.customLogos, lookupNames);
    const userKit = findUserAsset(user && user.customKitImages, lookupNames);
    const entryLogo = entry && entry.logo ? entry.logo : null;
    const flagLogo = (MS && typeof MS.flagUrlForTeam === 'function') ? MS.flagUrlForTeam(assetLookupName) : '';
    const genericLogo = (MS && typeof MS.genericLogoPath === 'function') ? MS.genericLogoPath(assetLookupName) : DEFAULT_LOGO;
    const staticLogo = (staticAsset && staticAsset.logo && staticAsset.logo !== DEFAULT_LOGO)
      ? staticAsset.logo
      : genericLogo;
    const entryKit = entry && (entry.kitImage || entry.kit) ? (entry.kitImage || entry.kit) : null;
    const staticKit = staticAsset && staticAsset.kit ? staticAsset.kit : null;
    let finalLogo = userLogo || staticLogo || entryLogo || flagLogo || genericLogo || DEFAULT_LOGO;
    if (!finalLogo || finalLogo === DEFAULT_LOGO){
      finalLogo = flagLogo || badgeForTeam(name);
    }
    const finalKit = userKit || entryKit || staticKit || '';
    return {
      logo: finalLogo,
      kit: finalKit
    };
  }

  function attachSearch(inputEl, resultsEl, onSelect, opts){
    if (!inputEl || !resultsEl) return;
    const options = Object.assign({
      openTeamModal: true,
      autoSelectOnClick: false,
      allowTeamTabModal: true
    }, opts || {});
    const allowTeamModal = options.openTeamModal !== false;
    const allowTeamTabModal = options.allowTeamTabModal !== false;
    const autoSelectOnClick = options.autoSelectOnClick === true;

    let hierarchy = buildHierarchy(allTeams);
    if (hierarchy.size === 0) return;

    const shouldClearAfterSelect = inputEl.dataset.clearAfterSelect === 'true';
    const addButtonLabelKey = inputEl.getAttribute('data-add-label') || 'Add Team';

    let activeContinent = firstKey(hierarchy);
    let activeNation = null;
    let pendingTeam = null;
    let currentTeams = [];

    resultsEl.innerHTML = '';

    const panel = document.createElement('div');
    panel.className = 'results-panel';
    let pointerInside = false;

    const header = document.createElement('div');
    header.className = 'picker-header';
    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'picker-add-btn';
    const columnTitles = [];
    addBtn.disabled = true;
    if (autoSelectOnClick){
      addBtn.style.display = 'none';
      addBtn.setAttribute('aria-hidden', 'true');
      addBtn.tabIndex = -1;
    }
    header.appendChild(addBtn);

    const columns = document.createElement('div');
    columns.className = 'picker-columns';

    const continentsCol = document.createElement('div');
    continentsCol.className = 'picker-column continents-column';
    const continentTitle = document.createElement('p');
    continentTitle.className = 'column-title';
    continentsCol.appendChild(continentTitle);
    columnTitles.push({ el: continentTitle, key: 'Continent' });
    const continentList = document.createElement('div');
    continentList.className = 'picker-list';
    continentsCol.appendChild(continentList);

    const nationsCol = document.createElement('div');
    nationsCol.className = 'picker-column nations-column';
    const nationTitle = document.createElement('p');
    nationTitle.className = 'column-title';
    nationsCol.appendChild(nationTitle);
    columnTitles.push({ el: nationTitle, key: 'Nation' });
    const nationList = document.createElement('div');
    nationList.className = 'picker-list';
    nationsCol.appendChild(nationList);

    const teamsCol = document.createElement('div');
    teamsCol.className = 'picker-column teams-column';
    const teamsTitle = document.createElement('p');
    teamsTitle.className = 'column-title';
    teamsCol.appendChild(teamsTitle);
    columnTitles.push({ el: teamsTitle, key: 'Teams' });
    const teamsList = document.createElement('div');
    teamsList.className = 'picker-list teams-list';
    teamsCol.appendChild(teamsList);

    columns.appendChild(continentsCol);
    columns.appendChild(nationsCol);
    columns.appendChild(teamsCol);

    panel.appendChild(header);
    panel.appendChild(columns);
    resultsEl.appendChild(panel);

    const langDetach = subscribeToLangChanges(()=>{
      applyStaticTranslations();
      if (panel.classList.contains('open')){
        render();
      }
    });
    if (typeof window !== 'undefined' && typeof langDetach === 'function'){
      const cleanupEvent = 'onpagehide' in window ? 'pagehide' : 'visibilitychange';
      window.addEventListener(cleanupEvent, langDetach, { once: true });
    }

    function applyStaticTranslations(){
      addBtn.textContent = t(addButtonLabelKey, addButtonLabelKey);
      columnTitles.forEach(({ el, key })=>{
        if (el){
          el.textContent = t(key, key);
        }
      });
    }
    applyStaticTranslations();

    function detachTeamListListener(){
      if (typeof window === 'undefined') return;
      window.removeEventListener(TEAM_LIST_UPDATED_EVENT, handleTeamListUpdate);
    }

    function handleTeamListUpdate(){
      hierarchy = buildHierarchy(allTeams);
      if (panel.classList.contains('open')){
        render();
      } else {
        pendingTeam = null;
        updateAddButton();
      }
    }

    if (typeof window !== 'undefined'){
      window.addEventListener(TEAM_LIST_UPDATED_EVENT, handleTeamListUpdate);
      const cleanupEvent = 'onpagehide' in window ? 'pagehide' : 'visibilitychange';
      window.addEventListener(cleanupEvent, detachTeamListListener, { once: true });
    }

    function updateAddButton(){
      if (autoSelectOnClick) return;
      addBtn.disabled = !pendingTeam;
    }

    function renderEmptyState(messageKey){
      const message = t(messageKey, messageKey);
      continentList.innerHTML = '';
      nationList.innerHTML = '';
      teamsList.innerHTML = `<div class="picker-empty">${message}</div>`;
      pendingTeam = null;
      updateAddButton();
    }

    function render(){
      const query = (inputEl.value || '').trim();
      const view = query ? filterHierarchy(hierarchy, query) : hierarchy;
      panel.classList.add('open');

      if (!view || view.size === 0){
        activeContinent = null;
        activeNation = null;
        renderEmptyState('No clubs match that search yet.');
        return;
      }

      if (!activeContinent || !view.has(activeContinent)){
        activeContinent = firstKey(view);
      }
      const nationsMap = view.get(activeContinent);
      if (!nationsMap || nationsMap.size === 0){
        activeNation = null;
      } else if (!activeNation || !nationsMap.has(activeNation)){
        activeNation = firstKey(nationsMap);
      }

      currentTeams = (nationsMap && activeNation) ? (nationsMap.get(activeNation) || []) : [];
      if (pendingTeam){
        const stillExists = currentTeams.some(entry =>
          entry.team.name === pendingTeam.name && entry.team.nation === pendingTeam.nation
        );
        if (!stillExists){
          pendingTeam = null;
        }
      }

      renderContinents(view);
      renderNations(nationsMap);
      renderTeams(currentTeams);
      updateAddButton();
      positionPanel();
    }

    function renderContinents(view){
      continentList.innerHTML = '';
      const entries = Array.from(view.entries()).sort((a,b)=>a[0].localeCompare(b[0]));
      entries.forEach(([name, nations])=>{
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'picker-item';
        if (name === activeContinent) button.classList.add('active');
        const total = countTeamsInMap(nations);
        const label = t(name, name);
        button.innerHTML = `<span>${label}</span><span class="count">${total}</span>`;
        button.addEventListener('click', ()=>{
          if (activeContinent === name) return;
          activeContinent = name;
          activeNation = null;
          pendingTeam = null;
          render();
        });
        continentList.appendChild(button);
      });
    }

    function renderNations(nationsMap){
      nationList.innerHTML = '';
      if (!nationsMap || nationsMap.size === 0){
        const isCustom = activeContinent === 'Custom';
        const emptyMsgKey = isCustom ? 'No custom teams yet.' : 'No nations in this region.';
        nationList.innerHTML = `<div class="picker-empty">${t(emptyMsgKey, emptyMsgKey)}</div>`;
        if (isCustom){
          nationList.innerHTML += `<a class="picker-manage-btn" href="team_creator.html">${t('Manage Teams', 'Manage Teams')}</a>`;
        }
        return;
      }
      const entries = Array.from(nationsMap.entries()).sort((a,b)=>a[0].localeCompare(b[0]));
      entries.forEach(([nation, teams])=>{
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'picker-item';
        if (nation === activeNation) button.classList.add('active');
        const label = translateNationLabel(nation);
        button.innerHTML = `<span>${label}</span><span class="count">${teams.length}</span>`;
        button.addEventListener('click', ()=>{
          if (activeNation === nation) return;
          activeNation = nation;
          pendingTeam = null;
          render();
        });
        nationList.appendChild(button);
      });
    }

    function renderTeams(entries){
      teamsList.innerHTML = '';
      if (!entries || entries.length === 0){
        const isCustom = activeContinent === 'Custom';
        const emptyKey = isCustom ? 'No custom teams yet.' : 'No clubs to show.';
        teamsList.innerHTML = `<div class="picker-empty">${t(emptyKey, emptyKey)}</div>`;
        if (isCustom){
          teamsList.innerHTML += `<a class="picker-manage-btn" href="team_creator.html">${t('Open Team Creator', 'Open Team Creator')}</a>`;
        }
        return;
      }
      entries.forEach(entry=>{
        const { team, nation } = entry;
        const row = document.createElement('div');
        row.className = 'picker-team';
        row.tabIndex = 0;
        row.setAttribute('role','button');
        if (pendingTeam && pendingTeam.name === team.name && pendingTeam.nation === team.nation){
          row.classList.add('active');
        }
        const assetOverrides = (window.MS && typeof window.MS.getClubAssets === 'function')
          ? window.MS.getClubAssets(team.name)
          : null;
        const rawLogo = (assetOverrides && assetOverrides.logo) || team.logo || DEFAULT_LOGO;
        const rawKit = (assetOverrides && assetOverrides.kit) || team.kitImage || team.kit || '';
        const hasCustomLogo = rawLogo && rawLogo !== DEFAULT_LOGO;
        const hasCustomKit = rawKit && rawKit !== DEFAULT_KIT;
        const allowGenericLogo = team.isCustom;
        const allowGenericKit = team.isCustom;
        const logoSrc = hasCustomLogo ? rawLogo : (allowGenericLogo ? rawLogo || DEFAULT_LOGO : DEFAULT_LOGO);
        const kitSrc = hasCustomKit ? rawKit : (allowGenericKit ? (rawKit || DEFAULT_KIT) : DEFAULT_KIT);
        const logoButtonLabel = t('Team Tab', 'Team Tab');
        const logoButtonMarkup = `<button type="button" class="logo-upload-btn">${logoButtonLabel}</button>`;
        const ratingLabel = t('Rating', 'Rating');
        const displayName = team.displayName || stripAccents(team.name || '');
        const nationLabel = stripAccents(translateNationLabel(nation));
        const openTeamCard = (triggerOpts)=>{
          const fromTeamTab = triggerOpts && triggerOpts.fromTeamTab;
          const allowModal = allowTeamModal || (allowTeamTabModal && fromTeamTab);
          if (!allowModal) return;
          ensureTeamModal()
            .then(()=>{
              if (window.MS && typeof MS.loadAllTeams === 'function'){
                return MS.loadAllTeams().catch(()=>{});
              }
            })
            .then(()=>{
              if (window.MS && typeof MS.showTeamModal === 'function'){
                MS.showTeamModal(team.name);
              }
            });
        };
        row.innerHTML = `
            <div class="team-chip">
              <div class="team-media">
              <img class="team-logo-thumb${(hasCustomLogo || allowGenericLogo) ? '' : ' is-generic'}" src="${logoSrc}" alt="${displayName} logo">
              <img class="team-kit-thumb${(hasCustomKit || allowGenericKit) ? '' : ' is-generic'}" src="${kitSrc}" alt="${displayName} kit">
              </div>
              <div class="team-info">
              <div class="team-title">${displayName}</div>
              <div class="team-tags">
                <span class="tag tag-faint">${nationLabel}</span>
                <span class="rating-pill">${ratingLabel} ${team.rating}</span>
              </div>
            </div>
            ${logoButtonMarkup}
          </div>
        `;
        const handleSelect = ()=>{
          pendingTeam = team;
          renderTeams(entries);
          updateAddButton();
          if (autoSelectOnClick){
            finalizeSelection(team);
          } else {
            openTeamCard();
          }
        };
        row.addEventListener('click', handleSelect);
        row.addEventListener('keypress', (evt)=>{
          if (evt.key === 'Enter' || evt.key === ' '){
            evt.preventDefault();
            handleSelect();
          }
        });
        const teamTabTrigger = row.querySelector('.logo-upload-btn');
        if (teamTabTrigger){
          teamTabTrigger.addEventListener('click', (evt)=>{
            evt.stopPropagation();
            openTeamCard({ fromTeamTab: true });
          });
        }
        teamsList.appendChild(row);
      });
    }

    function finalizeSelection(team){
      if (!team) return;
      onSelect(team);
      if (team && team.name && window.SFSAnalytics && typeof window.SFSAnalytics.recordTeamPick === 'function'){
        window.SFSAnalytics.recordTeamPick(team.name);
      }
      const needsRefocus = shouldClearAfterSelect;
      if (shouldClearAfterSelect){
        inputEl.value = '';
      } else {
        inputEl.value = team.displayName || stripAccents(team.name || '');
      }
      pendingTeam = null;
      updateAddButton();
      closePanel();
      if (needsRefocus){
        setTimeout(()=>inputEl.focus(), 0);
      }
    }

    addBtn.addEventListener('click', ()=>finalizeSelection(pendingTeam));
    document.addEventListener(LOGO_UPDATED_EVENT, ()=>{
      renderTeams(currentTeams);
    });

    function positionPanel(){
      requestAnimationFrame(()=>{
        const panelRect = panel.getBoundingClientRect();
        const inputRect = inputEl.getBoundingClientRect();
        const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
        const spaceBelow = viewportHeight - inputRect.bottom;
        const spaceAbove = inputRect.top;
        const needsDropUp = panelRect.height > spaceBelow && spaceAbove > spaceBelow;
        if (needsDropUp){
          panel.classList.add('drop-up');
        } else {
          panel.classList.remove('drop-up');
        }
      });
    }

    function closePanel(){
      panel.classList.remove('open');
      panel.classList.remove('drop-up');
      pendingTeam = null;
      updateAddButton();
    }

    inputEl.addEventListener('focus', render);
    inputEl.addEventListener('input', render);
    inputEl.addEventListener('keydown', (e)=>{
      if (e.key === 'Escape'){
        closePanel();
        inputEl.blur();
      } else if (e.key === 'Enter'){
        e.preventDefault();
        if (pendingTeam){
          finalizeSelection(pendingTeam);
        }
      }
    });

    document.addEventListener('pointerdown', (e)=>{
      pointerInside = panel.contains(e.target) || e.target === inputEl;
    });

    document.addEventListener('click', ()=>{
      if (!pointerInside){
        closePanel();
      }
      pointerInside = false;
    });

    window.addEventListener('resize', positionPanel);
  }

  function slugifyKey(value){
    if (!value) return '';
    return value.toString()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function makeRatingKey(country, club){
    if (!club) return '';
    const countrySlug = slugifyKey(country || 'global');
    const clubSlug = slugifyKey(club);
    return `${countrySlug}::${clubSlug}`;
  }

  async function loadClubRatings(){
    if (clubEloCache) return clubEloCache;
    try{
      const res = await fetch(CLUB_ELO_PATH);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      clubEloCache = data || { index: {} };
    }catch(err){
      console.warn('Failed to load Elo index', err);
      clubEloCache = { index: {} };
    }
    return clubEloCache;
  }

  // Feed global iOS picker when teams are available (dedup nations/clubs)
  loadAllTeams().then(function(teams){
    if (!window.MS || typeof window.MS.setTeamPickerData !== 'function') return;
    const clubsOnly = (Array.isArray(teams) ? teams : []).filter(team=>!isNationalTeam(team));
    const nationalTeams = (Array.isArray(teams) ? teams : []).filter(isNationalTeam);
    const norm = (s)=>stripAccents(String(s || '')).toLowerCase().replace(/\s+/g, ' ').trim();
    const cleanClubKey = (name)=>{
      let k = stripAccents(String(name || '')).toLowerCase();
      k = k.replace(/\butd\b/g, 'united')
           .replace(/\bfc\b/g, '')
           .replace(/\bafc\b/g, '')
           .replace(/\bathletic club\b/g, 'athletic bilbao')
           .replace(/\bunion sg\b/g, 'union saint gilloise')
           .replace(/\busg\b/g, 'union saint gilloise')
           .replace(/saint-gilloise/g, 'saint gilloise')
           .replace(/\bst[.\s-]/g, 'saint ');
      k = k.replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
      return k;
    };
    const cleanNation = (raw)=>{
      const base = String(raw || 'Unknown').split('•')[0].trim();
      return base || 'Unknown';
    };
    const contMap = new Map();
    const nationMap = new Map();
    clubsOnly.forEach(team=>{
      if (!team || !team.name) return;
      const contKey = norm(team.continent || 'All');
      const contLabel = (team.continent || 'All').trim() || 'All';
      const rawNation = (team.country || team.nation || 'Unknown');
      const nationLabel = cleanNation(rawNation);
      const nationKey = norm(nationLabel);
      const clubLabel = team.displayName || team.name;
      const clubKey = cleanClubKey(clubLabel);
      if (!contMap.has(contKey)){
        contMap.set(contKey, { label: contLabel, nations: new Map() });
      }
      const contBucket = contMap.get(contKey);
      if (!contBucket.nations.has(nationKey)){
        contBucket.nations.set(nationKey, { label: nationLabel, clubs: new Map() });
      }
      const nationBucket = contBucket.nations.get(nationKey);
      if (!nationBucket.clubs.has(clubKey)){
        nationBucket.clubs.set(clubKey, clubLabel);
      }
    });
    nationalTeams.forEach(team=>{
      if (!team || !team.name) return;
      const contKey = norm(team.continent || 'All');
      const contLabel = (team.continent || 'All').trim() || 'All';
      const nationLabel = cleanNation(team.country || team.nation || 'Unknown');
      const nationKey = norm(nationLabel);
      if (!nationMap.has(contKey)){
        nationMap.set(contKey, { label: contLabel, nations: new Map() });
      }
      const contBucket = nationMap.get(contKey);
      if (!contBucket.nations.has(nationKey)){
        contBucket.nations.set(nationKey, nationLabel);
      }
    });
    const tree = {};
    const nationTree = {};
    contMap.forEach(cont=>{
      const nationsObj = {};
      cont.nations.forEach(nation=>{
        const clubs = Array.from(nation.clubs.values()).sort((a,b)=>a.localeCompare(b));
        nationsObj[nation.label] = clubs;
      });
      tree[cont.label] = nationsObj;
    });
    nationMap.forEach(cont=>{
      const nationsObj = {};
      cont.nations.forEach(nation=>{
        nationsObj[nation] = nation;
      });
      nationTree[cont.label] = nationsObj;
    });
    window.MS.setTeamPickerData({ clubs: tree, nations: nationTree });
  }).catch(()=>{});

  MS.loadAllTeams = loadAllTeams;
  MS.attachSearch = attachSearch;
  MS.searchTeams = (q)=>searchTeams(q);
  MS.getTeamByName = getTeamByName;
  MS.saveTeamKitImage = saveTeamKitImage;
  MS.getTeamProfile = getTeamProfile;
  MS.stripAccents = stripAccents;
  MS.normalizeTeamKey = resolveTeamKey;
  MS.displayTeamName = stripAccents;
  MS.getClubAssets = getClubAssets;
  if (typeof window !== 'undefined'){
    window.addEventListener('ms:user-updated', ()=>{
      if (!loaded || !baseTeams.length) return;
      const user = MS.getCurrentUser && MS.getCurrentUser();
      rebuildTeamCollections(user);
      applyUserLogos(user);
      applyUserKitImages(user);
    });
  }
  function ensureUserAssetsSynced(){
    if (userAssetsSynced) return;
    const current = MS.getCurrentUser && MS.getCurrentUser();
    if (current){
      const changed = refreshUserTeamAssets(current);
      if (changed && typeof MS.saveUser === 'function'){
        MS.saveUser(current);
      }
    }
    userAssetsSynced = true;
  }
  ensureUserAssetsSynced();
})(window.MS);
