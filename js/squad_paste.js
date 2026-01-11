(function(){
  if (typeof document === 'undefined') return;
  if (window.MSSquadPaste) return;

  function t(key, fallback){
    if (window.MSI18N && typeof window.MSI18N.translate === 'function'){
      return window.MSI18N.translate(key, fallback || key);
    }
    return fallback || key;
  }

  function escapeHtml(value){
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  const ROLE_NORMALIZATION_MAP = {
    GOL: 'GK',
    POR: 'GK',
    GOALKEEPER: 'GK',
    GOALIE: 'GK',
    GK: 'GK',
    GOALKEEPING: 'GK',
    DC: 'CB',
    DEFENDER: 'CB',
    DEF: 'CB',
    ZAG: 'CB',
    DFC: 'CB',
    DC: 'CB',
    DR: 'RB',
    DL: 'LB',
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
    'LEFT BACK': 'LB',
    'RIGHT BACK': 'RB',
    'LEFT-BACK': 'LB',
    'RIGHT-BACK': 'RB',
    'LEFTBACK': 'LB',
    'RIGHTBACK': 'RB',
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
    MIDFIELDER: 'CM',
    MC: 'CM',
    'MIDDLEFIELDER': 'CM',
    'MC D': 'CM',
    'MC I': 'CM',
    CM: 'CM',
    'CENTRAL MIDFIELD': 'CM',
    'CENTRAL MIDFIELDER': 'CM',
    MR: 'RW',
    ML: 'LW',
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
    ATTACKER: 'ST',
    FW: 'ST',
    FWD: 'ST'
  };
  const NATIONALITY_CODES = new Set([
    'BRA','ARG','URU','ESP','VEN','COL','ECU','PAR','PER','BOL','CHL','MEX','USA','CAN','ENG','FRA','GER','ITA','POR','NED','BEL','SUI','SWE','DEN','NOR','CRO','SRB','JPN','KOR','CMR','NGA','CIV','RSA','PAN','CRC',
    // Extra Wikipedia/Transfermarkt country shorthands
    'ALG','DZA','GHA','GAM','GMB','RWA','GUI','GIN','CIV','COTE','CIV','BF','BFA','BUR'
  ]);
  const POSITION_TOKENS = new Set([
    'GK','CB','RB','LB','RWB','LWB','DM','CM','AM','RW','LW','SS','ST',
    'DF','MF','FW','FWD','DC','DL','DR','MC','RM','LM'
  ]);

  function isCountryToken(token){
    if (!token) return false;
    const raw = String(token).trim();
    const upper = raw.replace(/\./g,'').toUpperCase();
    if (POSITION_TOKENS.has(upper)) return false;
    if (NATIONALITY_CODES.has(upper)) return true;
    // Treat any short all-caps token as a country code (common in Wikipedia/Sofascore exports).
    if (raw === raw.toUpperCase() && /^[A-Z]{2,4}$/.test(upper)) return true;
    return false;
  }
  const CLUB_STOPWORDS = new Set([
    'FC','CF','SC','AC','CA','AS','SV','FK','IF','CD','UD','CLUB','CLUBE','REAL','UNITED','CITY','ATLETICO','ATHLETICO','ATHLETIC','SPORTING','SPORT','DEPORTIVO','RACING',
    'BENFICA','CADIZ','CÁDIZ','VELEZ','VÉLEZ','SARSFIELD',
    'BOURNEMOUTH','KRASNODAR','FOREST','NOTTINGHAM','PARANAENSE','VALLE','INDEPENDIENTE','KPR','KSA','AL','REMO'
  ]);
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

  function normalizeRoleCode(val){
    const raw = String(val || '').trim();
    if (!raw) return '';
    const key = raw.toUpperCase().replace(/[-/]+/g, ' ').replace(/\s+/g, ' ');
    return ROLE_NORMALIZATION_MAP[key] || key;
  }

  function getRoleLabel(code){
    const clean = normalizeRoleCode(code);
    if (!clean) return '';
    const translator = window.MSI18N && typeof window.MSI18N.translate === 'function'
      ? window.MSI18N.translate
      : null;
    const translated = translator ? translator(`Role.${clean}`, '') : '';
    if (translated) return translated;
    const lang = window.MSI18N && typeof window.MSI18N.getLang === 'function' ? window.MSI18N.getLang() : null;
    const short = lang && lang.includes('-') ? lang.split('-')[0] : lang;
    const dict = (lang && ROLE_LABELS[lang]) || (short && ROLE_LABELS[short]) || ROLE_LABELS.en || {};
    return dict[clean] || clean;
  }

  function formatRoleWithCode(code){
    const clean = normalizeRoleCode(code);
    const label = getRoleLabel(clean);
    if (!label) return clean;
    return label === clean ? clean : `${label} (${clean})`;
  }

  function getAllowedPositions(){
    const list = (window.MS && typeof window.MS.getAllowedPositions === 'function')
      ? window.MS.getAllowedPositions()
      : ['GK','RB','LB','CB','RWB','LWB','DM','CM','AM','RM','LM','RW','LW','SS','ST'];
    return list.map(x=>String(x || '').toUpperCase()).filter(Boolean);
  }

  const POSITION_LIST = Array.from(new Set([
    ...getAllowedPositions(),
    'DF','MF','FW','FWD','DC','DL','DR','MC',
    ...Object.keys(ROLE_NORMALIZATION_MAP)
  ]));
  const POS_REGEX = new RegExp(`\\b(${POSITION_LIST.sort((a,b)=>b.length-a.length).join('|')})\\b`, 'i');
  const POS_SCAN_REGEX = new RegExp(`\\b(${POSITION_LIST.map(p=>p.replace(/[-/\\^$*+?.()|[\\]{}]/g, '\\$&')).join('|')})\\b`, 'ig');

  function normalizePosition(value){
    const v = String(value || '').toUpperCase().replace(/\s+/g, ' ').trim();
    if (!v) return '';
    return POSITION_LIST.includes(v) ? normalizeRoleCode(v) : '';
  }

  function stripNoise(text){
    return String(text || '')
      .replace(/\u00a0/g, ' ')
      .replace(/[\t]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function isDobLikeLine(raw){
    const txt = stripNoise(raw);
    if (!txt || !/\d/.test(txt)) return false;
    return DOB_LIKE_REGEX.test(txt);
  }

  function looksLikeName(value){
    if (!value) return false;
    const txt = stripNoise(value);
    if (isDobLikeLine(txt)) return false;
    if (!/[\p{L}]/u.test(txt)) return false;
    if (/^\d+[\s\d]*$/.test(txt)) return false;
    if (/^[A-Z]{1,4}$/.test(txt)) return false;
    const tokens = txt.split(' ').filter(Boolean);
    const upperTokens = tokens.map(t=>t.toUpperCase());
    const tokensAreClub = upperTokens.every(t=>CLUB_STOPWORDS.has(t));
    if (tokensAreClub) return false;
    if (tokens.length >= 1 && tokens.length <= 8 && txt.length >= 3 && txt.length <= 80){
      return true;
    }
    // Allow duplicated name strings (e.g., "John Doe John Doe") even if token count is higher.
    if (tokens.length % 2 === 0){
      const half = tokens.length / 2;
      const first = tokens.slice(0, half).join(' ').toLowerCase();
      const second = tokens.slice(half).join(' ').toLowerCase();
      if (first && first === second) return true;
    }
    return false;
  }

  function titleCaseName(value){
    if (!value) return '';
    return value.split(/\s+/).filter(Boolean).map(part=>{
      const lower = part.toLowerCase();
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    }).join(' ');
  }

  function isMetaLine(raw){
    if (!raw) return false;
    const txt = stripNoise(raw);
    if (isDobLikeLine(txt)) return true;
    if (/nationality/i.test(txt) && /height/i.test(txt)) return true;
    if (/^\d{2,3}\s*(cm|m)\b/i.test(txt)) return true;
    if (/^\d{1,3}\s*(yrs?|years)\b/i.test(txt)) return true;
    if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(txt)) return true;
    if (/^\d{1,3}$/.test(txt)) return true;
    if (/^(Doubtful|Out|Injured|Injury|Suspended)$/i.test(txt)) return true;
    if (/^(Hamstring|Thigh|Knee|Muscle|Leg|Groin|Back)$/i.test(txt)) return true;
    if (/medical condition/i.test(txt)) return true;
    if (/yellow cards/i.test(txt)) return true;
    if (/premier league/i.test(txt)) return true;
    if (/^[#]?\d+\s*$/.test(txt)) return true;
    if (/[€$£]\s*\d/i.test(txt)) return true;
    if (/\b(million|mill?n?|mil|k)\b/i.test(txt)) return true;
    return false;
  }

  const MONTH_WORDS = new Set([
    'JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER',
    'JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','SEPT','OCT','NOV','DEC',
    'AGE'
  ]);
  const DOB_LIKE_REGEX = /\b(?:JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|SEPT|OCT|NOV|DEC)[A-Z]*\.?\s+\d{1,2}(?:,\s*\d{2,4})?\s*(?:\(\s*\d{1,2}\s*\))?/i;
  const ORG_TAIL_WORDS = new Set(['ASSOCIATION','FEDERATION','CONFEDERATION','FOOTBALL','FEDERACAO','FEDERACIÓN','FEDERACAO','FEDERACAO','FEDERAZIONE','FEDERACION','FEDERACIO']);
  const NATIONALITY_TAIL_WORDS = new Set([
    'BRAZILIAN','FRENCH','SPANISH','ROYAL','SAUDI','ARABIAN','TURKISH','ITALIAN','RUSSIAN','ENGLISH','PORTUGUESE','GERMAN','DUTCH','SCOTTISH','WELSH',
    'ARGENTINE','ARGENTINIAN','MEXICAN','AMERICAN','IRANIAN','JAPANESE','KOREAN','POLISH','DANISH','SWEDISH','NORWEGIAN','BELGIAN','SWISS','CHILEAN',
    'COLOMBIAN','URUGUAYAN','PERUVIAN','PARAGUAYAN','ECUADORIAN','ALGERIAN','MOROCCAN','NIGERIAN','CAMEROONIAN','GHANAIAN','EGYPTIAN','QATARI'
  ]);
  const CLUB_NAME_TOKENS = new Set([
    'CHELSEA','ARSENAL','LIVERPOOL','TOTTENHAM','MANCHESTER','UNITED','CITY','INTER','MILAN','BETIS','PORTO','BENFICA','LYON','MARSEILLE','VILLARREAL',
    'PALMEIRAS','FLAMENGO','BOCA','RIVER','MADRID','BARCELONA','ROMA','JUVENTUS','GENOA','COMO','BOURNEMOUTH','VILLA','ASTON','ATLETICO','ATLÉTICO',
    'STRASBOURG','LEVERKUSEN','GILLOISE','MARSEILLE','VILLAREAL','PALACE','ASTON','VILLA','ROYALE'
  ]);
  const POSITION_SECTION_HEADINGS = new Set(['FORWARD','FORWARDS','MIDFIELDER','MIDFIELDERS','DEFENDER','DEFENDERS','GOALKEEPER','GOALKEEPERS','KEEPER','KEEPERS']);

  function isClubLine(raw){
    const upper = String(raw || '').toUpperCase();
    if (!upper) return false;
    // Skip obvious position list lines
    if (/,/.test(raw) && POS_REGEX.test(raw)) return false;
    const tokens = upper.replace(/[()]/g, ' ').split(/\s+/).filter(Boolean);
    if (!tokens.length) return false;
    const isAllCaps = raw === upper;
    const numPrefix = /^\s*(#?\d{1,3}|-)\s+/.test(raw);
    const stopwordCount = tokens.filter(t=>CLUB_STOPWORDS.has(t)).length;
    const hasClubKeyword = /\b(FC|CF|SC|AC|CA|AS|SV|FK|IF|CD|UD|B U21|RESERVE|RESERVA|CLUB|CLUBE|FUTBOL|FUTEBOL|FOOTBALL)\b/i.test(upper);
    if (numPrefix && (hasClubKeyword || stopwordCount >= 1)) return true;
    if (hasClubKeyword && stopwordCount >= 1) return true;
    if (numPrefix && stopwordCount >= 2) return true;
    if (stopwordCount >= 3) return true;
    if (tokens.every(t=>CLUB_STOPWORDS.has(t))) return true;
    if (tokens.some(t=>CLUB_NAME_TOKENS.has(t))) return true;
    if (/\b(FC|CF|SC|AC|CA|AS|SV|FK|IF|CD|UD|B U21|RESERVE|RESERVA)\b/i.test(upper)) return true;
    if (/\b(UNITED|CITY|REAL|INTER|ATLETICO|ATLÉTICO|MADRID|PARIS|GERMAIN|JUNIORS|PLATE|BOCA|RIVER|MILAN|ROMA|JUVENTUS|PORTO|BENFICA|LYON|MARSEILLE|VILLARREAL|BETIS|PALMEIRAS|FLAMENGO)\b/i.test(upper)) return true;
    if (tokens.length === 1 && isAllCaps && /^[A-Z]{3,}$/.test(tokens[0])) return true;
    if (/\b(CLUB|CLUBE|FUTBOL|FUTEBOL|FOOTBALL|SPORTING|SPORT|TEAM)\b/i.test(upper)) return true;
    return false;
  }

  function cleanPlayerName(name){
    const titled = titleCaseName(name);
    const tokens = titled.split(/\s+/).filter(Boolean);
    const filtered = tokens.filter(tok=>{
      if (/^[#]?\d+$/i.test(tok)) return false;
      const upper = tok.toUpperCase();
      if (MONTH_WORDS.has(upper)) return false;
      if (isCountryToken(tok)) return false;
      if (CLUB_STOPWORDS.has(upper)) return false;
      if (upper === 'THE') return false;
      if (ROLE_NORMALIZATION_MAP[upper]) return false;
      if (ORG_TAIL_WORDS.has(upper)) return false;
      if (NATIONALITY_TAIL_WORDS.has(upper)) return false;
      return true;
    });
    while (filtered.length && NATIONALITY_TAIL_WORDS.has(filtered[filtered.length - 1].toUpperCase())){
      filtered.pop();
    }
    // Trim trailing org-like tokens that slipped through (e.g., "Football", "Federation").
    while (filtered.length && ORG_TAIL_WORDS.has(filtered[filtered.length - 1].toUpperCase())){
      filtered.pop();
    }
    if (!filtered.length) return '';
    const len = filtered.length;
    if (len % 2 === 0){
      const half = len / 2;
      const first = filtered.slice(0, half).join(' ').toLowerCase();
      const second = filtered.slice(half).join(' ').toLowerCase();
      if (first === second) return titleCaseName(filtered.slice(0, half).join(' '));
    }
    // Cap overly long names that include club/association tails.
    const capped = filtered.length > 4 ? filtered.slice(0, 4) : filtered;
    return titleCaseName(capped.join(' '));
  }

  function parseLine(line, fallbackName){
    const raw = stripNoise(line);
    if (!raw) return null;
    const hasPosToken = POS_REGEX.test(raw);
    if (!hasPosToken && isMetaLine(raw)) return null;
    if (!hasPosToken && isClubLine(raw)) return null;

    // Find position codes in the line.
    const allPos = [];
    const scanRe = new RegExp(POS_SCAN_REGEX);
    let match;
    while ((match = scanRe.exec(raw)) !== null){
      const token = match[1] || match[0] || '';
      const allow = token.length > 3 || token === token.toUpperCase();
      if (!allow) continue;
      const mapped = normalizePosition(token);
      if (mapped) allPos.push(mapped);
      if (!scanRe.global) break;
    }
    const pos = allPos.length ? allPos[0] : '';
    if (!pos) return null;

    // Try to capture shirt number at start.
    let number = null;
    const numMatch = raw.match(/^\s*(\d{1,2})\b/);
    if (numMatch){
      const n = parseInt(numMatch[1], 10);
      if (Number.isFinite(n) && n >= 1 && n <= 99) number = n;
    }

    // Remove position + numbers + separators to get name.
    let name = raw
      .replace(POS_SCAN_REGEX, ' ')
      .replace(/^\s*\d{1,2}\b/, ' ')
      .replace(/\b\d{1,2}\b\s*$/, ' ')
      .replace(/\b(1[5-9]\d|2[0-2]\d)\b/g, ' ')
      .replace(/[,/]+/g, ' ')
      .replace(/[|•\-–—]+/g, ' ')
      .replace(/\(.*?\)/g, ' ')
      .replace(/\[.*?\]/g, ' ')
      .replace(/\bcm\b/gi, ' ')
      // Trim org/association tails from Wikipedia-style national team tables
      .replace(/\b(Federation|Association|Confederation)\b.*$/i, ' ')
      .replace(/\bFootball\b.*$/i, ' ');

    name = stripNoise(name);
    if (name && !/[a-zA-Z]/.test(name)){
      name = '';
    }
    if (pos === 'CM' && /\bcm\b/i.test(raw) && /\d/.test(raw)){
      return null; // height line accidentally matched CM
    }
    // If still too short, attempt a different split (some sources put name first).
    if (name.length < 2){
      const parts = POS_SCAN_REGEX ? raw.split(POS_SCAN_REGEX) : [];
      if (parts && parts.length){
        name = stripNoise(parts[0] || parts[parts.length - 1] || '');
      }
    }
    if (name.length < 2 && looksLikeName(fallbackName)){
      name = titleCaseName(fallbackName);
    }
    name = cleanPlayerName(name);
    // Ignore Transfermarkt club column lines like "26 MC El Bayadh" that leak through as CM.
    if (!fallbackName && pos === 'CM'){
      const firstToken = (name.split(' ').filter(Boolean)[0] || '').toUpperCase();
      if (/^[#]?\d{0,2}\s*MC\b/i.test(raw) && firstToken.length <= 3){
        return null;
      }
      if (/^\s*#?\d{1,3}\s*MC\b/i.test(raw)){
        return null;
      }
    }
    if (name.length < 2) return null;

    return { name, pos, number, positions: allPos };
  }

  function mapPosition(primary, allPositions){
    const pos = normalizeRoleCode(primary);
    const normalizedPositions = Array.isArray(allPositions) ? allPositions.map(normalizeRoleCode) : [];
    const has = (code)=>normalizedPositions.includes(code);
    if (!pos) return { primary: '', secondary: '' };
    if (pos === 'GK' || pos === 'RB' || pos === 'LB' || pos === 'CB' || pos === 'RW' || pos === 'LW' || pos === 'ST'){
      return { primary: pos, secondary: '' };
    }
    if (pos === 'DF') return { primary: 'CB', secondary: '' };
    if (pos === 'MF') return { primary: 'CM', secondary: '' };
    // Midfield combos
    if (pos === 'MC' && has('DM')){
      return { primary: 'DM', secondary: 'CM' };
    }
    if (pos === 'DM' && has('MC')){
      return { primary: 'DM', secondary: 'CM' };
    }
    if (pos === 'MC' && has('AM')){
      return { primary: 'CM', secondary: '' };
    }
    if (pos === 'LW' && has('RW')){
      return { primary: 'LW', secondary: 'RW' };
    }
    if (pos === 'RW' && has('LW')){
      return { primary: 'RW', secondary: 'LW' };
    }
    if (pos === 'MC') return { primary: 'CM', secondary: '' };
    if (pos === 'DM') return { primary: 'DM', secondary: '' };
    if (pos === 'AM' || pos === 'CAM') return { primary: 'AM', secondary: '' };
    return { primary: pos, secondary: '' };
  }

  function extractPositions(raw){
    if (!raw) return [];
    const positions = [];
    const scanRe = new RegExp(POS_SCAN_REGEX);
    let m;
    while ((m = scanRe.exec(raw)) !== null){
      const token = m[1] || m[0] || '';
      const allow = token.length > 3 || token === token.toUpperCase();
      if (!allow) continue;
      const mapped = normalizePosition(token);
      if (mapped) positions.push(mapped);
      if (!scanRe.global) break;
    }
    return positions;
  }

  function isCountryCode(raw){
    const val = String(raw || '').trim();
    if (!val) return false;
    const upper = val.toUpperCase();
    if (POSITION_TOKENS.has(upper)) return false;
    if (val === val.toUpperCase() && /^[A-Z]{2,3}$/.test(val)) return true;
    return false;
  }

  function parse(text){
    const lines = String(text || '').split(/\r?\n/);
    const out = [];
    let currentName = '';
    let hasMissingPositions = false;

    const emit = (payload)=>{
      const name = payload && payload.name ? payload.name : '';
      const posList = (payload && Array.isArray(payload.positions) ? payload.positions : null) || (payload && payload.pos ? [payload.pos] : []);
      const normalized = posList.map(normalizeRoleCode).filter(Boolean);
      const primary = normalized[0] || '';
      if (!name || !primary) return;
      const mapped = mapPosition(primary, normalized);
      out.push({
        name: cleanPlayerName(name),
        pos: mapped.primary,
        positions: normalized.length ? normalized : [mapped.primary],
        secondary: mapped.secondary || '',
        number: payload && Number.isFinite(payload.number) ? payload.number : null,
        missingPos: false
      });
    };

    lines.forEach(line=>{
      const raw = stripNoise(line);
      if (!raw) return;
      const hasPos = POS_REGEX.test(raw);
      const upper = raw.toUpperCase();
      const isHeading = POSITION_SECTION_HEADINGS.has(upper);
      if (isHeading && !currentName) {
        currentName = '';
        return;
      }
      if (isCountryToken(raw) || isCountryCode(raw)) return;
      if (!hasPos && isMetaLine(raw)) return;
      if (!hasPos && isClubLine(raw)) return;

      const parsedLine = parseLine(raw, currentName);
      if (parsedLine){
        emit(parsedLine);
        currentName = '';
        return;
      }

      if (hasPos){
        const positions = extractPositions(raw);
        if (currentName && positions.length){
          emit({ name: currentName, positions });
          currentName = '';
        } else {
          hasMissingPositions = true;
        }
        return;
      }

      if (looksLikeName(raw)){
        const cleanedName = cleanPlayerName(raw);
        if (cleanedName && (!currentName || currentName === cleanedName)){
          currentName = cleanedName;
        }
      }
    });

    if (currentName){
      hasMissingPositions = true;
    }

    const seen = new Set();
    const deduped = [];
    out.forEach(p=>{
      const key = `${p.name}`.toLowerCase() + '::' + p.pos;
      if (seen.has(key)) return;
      if (!p.name || !p.pos) return;
      seen.add(key);
      deduped.push(p);
    });
    deduped.__missingPos = hasMissingPositions;
    return deduped;
  }

  function buildId(teamName, teamType, name, pos, idx){
    const typePart = teamType ? String(teamType).toLowerCase().replace(/\s+/g,'') : '';
    const base = `${teamName || 'club'}_${typePart}_${name || 'player'}_${pos || ''}_${idx || 0}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    return `bp_${base}`;
  }

  function ensureModal(){
    let modal = document.getElementById('msSquadPasteModal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'msSquadPasteModal';
    modal.className = 'modal hidden';
    modal.setAttribute('aria-hidden', 'true');
    modal.innerHTML = `
      <div class="modal-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(t('Paste squad', 'Paste squad'))}">
        <div class="modal-header">
          <div class="modal-title">${escapeHtml(t('Paste squad', 'Paste squad'))}</div>
          <button class="modal-close" type="button" data-action="close">✕</button>
        </div>
        <div class="modal-subtitle" id="msSquadPasteSubtitle"></div>
        <textarea id="msSquadPasteInput" class="modal-textarea" placeholder="${escapeHtml(t('Copy and Paste squad from Transfermarket, Sofascore and Wikipedia websites...', 'Copy and Paste squad from Transfermarket, Sofascore and Wikipedia websites...'))}"></textarea>
        <div class="modal-actions">
          <button class="btn" type="button" data-action="preview">${escapeHtml(t('Preview', 'Preview'))}</button>
          <button class="btn btn-primary" type="button" data-action="apply" disabled>${escapeHtml(t('Apply to team', 'Apply to team'))}</button>
          <a class="btn btn-outline btn-sm" href="https://www.transfermarkt.us/" target="_blank" rel="noopener noreferrer"><span class="btn-icon icon-tm">TM</span>Transfermarkt</a>
          <a class="btn btn-outline btn-sm" href="https://www.sofascore.com/en-us/" target="_blank" rel="noopener noreferrer"><span class="btn-icon icon-sofa">S</span>Sofascore</a>
          <a class="btn btn-outline btn-sm" href="https://en.wikipedia.org/wiki/Main_Page" target="_blank" rel="noopener noreferrer"><span class="btn-icon icon-wiki">W</span>Wikipedia</a>
        </div>
        <div class="modal-preview">
          <div class="preview-title">${escapeHtml(t('Preview', 'Preview'))}</div>
          <div id="msSquadPastePreview" class="preview-list"></div>
          <div class="preview-meta" id="msSquadPasteMeta"></div>
        </div>
        <div class="modal-footnote">${escapeHtml(t('Tip: We only import Name + Position (GK/RB/CB/CM/ST...).', 'Tip: We only import Name + Position (GK/RB/CB/CM/ST...).'))}</div>
      </div>
    `;
    document.body.appendChild(modal);
    return modal;
  }

  function showModal(modal){
    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');
  }

  function hideModal(modal){
    modal.classList.add('hidden');
    modal.setAttribute('aria-hidden', 'true');
  }

  function dispatchRosterUpdated(teamName, roster, teamType){
    try{
      window.dispatchEvent(new CustomEvent('ms:club-roster-updated', { detail: { teamName, teamType: teamType || 'First Team', roster } }));
    }catch(err){}
  }

  let currentTeam = null;
  let currentTeamType = null;
  let lastParsed = [];
  let onAppliedCb = null;

  function open(teamName, opts){
    currentTeam = teamName || null;
    currentTeamType = opts && opts.teamType ? opts.teamType : null;
    lastParsed = [];
    onAppliedCb = opts && typeof opts.onApplied === 'function' ? opts.onApplied : null;

    const modal = ensureModal();
    const subtitle = modal.querySelector('#msSquadPasteSubtitle');
    const input = modal.querySelector('#msSquadPasteInput');
    const preview = modal.querySelector('#msSquadPastePreview');
    const meta = modal.querySelector('#msSquadPasteMeta');
    const applyBtn = modal.querySelector('[data-action="apply"]');
    if (subtitle){
      const typeLabel = currentTeamType ? ` (${currentTeamType})` : '';
      const label = t('Team: {name}', 'Team: {name}');
      subtitle.textContent = currentTeam ? label.replace('{name}', currentTeam) + typeLabel : '';
    }
    if (input) input.value = '';
    if (preview) preview.innerHTML = '';
    if (meta) meta.textContent = '';
    if (applyBtn) applyBtn.disabled = true;
    showModal(modal);
    if (input) setTimeout(()=>{ try{ input.focus(); }catch(err){} }, 50);
  }

  function close(){
    const modal = ensureModal();
    hideModal(modal);
    currentTeam = null;
    currentTeamType = null;
    lastParsed = [];
    onAppliedCb = null;
  }

  function renderPreview(options){
    const opts = options || {};
    const modal = ensureModal();
    const input = modal.querySelector('#msSquadPasteInput');
    const preview = modal.querySelector('#msSquadPastePreview');
    const meta = modal.querySelector('#msSquadPasteMeta');
    const applyBtn = modal.querySelector('[data-action="apply"]');
    if (opts.parseText !== false){
      const text = input ? input.value : '';
      lastParsed = parse(text);
    }
        const parsed = Array.isArray(lastParsed) ? lastParsed : [];
        parsed.__missingPos = parsed.some(p=>p && p.missingPos);
        const posOptions = getAllowedPositions()
          .map(p=>{
            const label = formatRoleWithCode(p);
            return `<option value="${escapeHtml(p)}">${escapeHtml(label)}</option>`;
          })
          .join('');
        if (preview){
          if (!parsed.length){
            preview.innerHTML = `<div class="muted small">No players detected. Make sure each line contains a position (e.g., GK, CB, CM, ST).</div>`;
          } else {
            preview.innerHTML = parsed.map((p, idx)=>{
              const useSelect = p.missingPos || p._editingPos;
              const positionControl = useSelect
                ? `<select class="pos-picker" data-idx="${idx}">${posOptions}</select>`
                : `<button type="button" class="pos-chip" data-idx="${idx}">${escapeHtml(formatRoleWithCode(p.pos))}</button>`;
              return `
            <div class="preview-item">
              ${positionControl}
              <span>${escapeHtml(p.name)}</span>
              ${p.number ? `<span class="muted small">#${escapeHtml(String(p.number))}</span>` : ''}
              ${p.secondary ? `<span class="muted small">${escapeHtml(p.secondary)}</span>` : ''}
            </div>
          `;
        }).join('');
        preview.querySelectorAll('select.pos-picker').forEach(sel=>{
          const idx = Number(sel.getAttribute('data-idx'));
          if (Number.isFinite(idx) && parsed[idx] && parsed[idx].pos){
            sel.value = parsed[idx].pos;
          }
        });
      }
    }
    if (meta){
      meta.textContent = parsed.length ? `${parsed.length} players ready.` : '';
    }
    if (applyBtn){
      applyBtn.disabled = !currentTeam || !parsed.length;
    }
  }

  function handlePreview(){
    renderPreview({ parseText: true });
  }

  function handleApply(){
    if (!currentTeam || !lastParsed.length || !window.MS || typeof window.MS.saveClubRoster !== 'function'){
      return;
    }
    const hasMissing = !!lastParsed.__missingPos || lastParsed.some(p=>p.missingPos);
    const existing = (typeof window.MS.getClubRoster === 'function') ? window.MS.getClubRoster(currentTeam, currentTeamType) : [];
    if (existing && existing.length){
      const ok = confirm('Replace the existing squad for this club with the pasted list?');
      if (!ok) return;
    }

    const roster = lastParsed.map((p, idx)=>{
      const secondary = (p.secondary || '').trim();
      return {
        id: buildId(currentTeam, currentTeamType, p.name, p.pos, idx),
        name: p.name,
        primaryPosition: p.pos,
        rating: 70,
        number: p.number || null,
        secondaryPositions: secondary ? [secondary] : []
      };
    });
    window.MS.saveClubRoster(currentTeam, roster, currentTeamType);
    dispatchRosterUpdated(currentTeam, roster, currentTeamType);
    if (hasMissing){
      alert('Some players were added without a position. Open the team page roster, click the player name, and set their correct position.');
    }
    if (onAppliedCb){
      try{ onAppliedCb({ teamName: currentTeam, teamType: currentTeamType || 'First Team', roster }); }catch(err){}
    }
    close();
  }

  function bindModalEvents(){
    const modal = ensureModal();
    if (modal.__msSquadPasteBound) return;
    modal.__msSquadPasteBound = true;
    modal.addEventListener('click', (evt)=>{
      const action = evt.target && evt.target.getAttribute ? evt.target.getAttribute('data-action') : null;
      if (!action) return;
      if (action === 'close') close();
      if (action === 'preview') handlePreview();
      if (action === 'apply') handleApply();
    });
    modal.addEventListener('change', (evt)=>{
      const sel = evt.target && evt.target.closest ? evt.target.closest('select.pos-picker') : null;
      if (!sel) return;
      const idx = Number(sel.getAttribute('data-idx'));
      if (!Number.isFinite(idx) || !lastParsed[idx]) return;
      const val = String(sel.value || '').trim().toUpperCase();
      const normalized = normalizeRoleCode(val);
      if (!normalized) return;
      lastParsed[idx].pos = normalized;
      lastParsed[idx].missingPos = false;
      lastParsed[idx].positions = [normalized];
      lastParsed[idx]._editingPos = false;
      lastParsed.__missingPos = lastParsed.some(p=>p.missingPos);
      renderPreview({ parseText: false });
    });
    modal.addEventListener('click', (evt)=>{
      const chip = evt.target && evt.target.closest ? evt.target.closest('button.pos-chip') : null;
      if (!chip) return;
      const idx = Number(chip.getAttribute('data-idx'));
      if (!Number.isFinite(idx) || !lastParsed[idx]) return;
      lastParsed[idx]._editingPos = true;
      renderPreview({ parseText: false });
    });
    document.addEventListener('keydown', (evt)=>{
      if (evt.key === 'Escape'){
        const m = document.getElementById('msSquadPasteModal');
        if (m && !m.classList.contains('hidden')) close();
      }
    });
  }
  bindModalEvents();

  window.MSSquadPaste = {
    open,
    close,
    parse
  };
})();
