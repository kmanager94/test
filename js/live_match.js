function clamp(value, min, max){
  return Math.max(min, Math.min(max, value));
}

function randomBetween(min, max){
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function boundedRandom(min, max, bias = 0){
  if (min > max){
    const tmp = min;
    min = max;
    max = tmp;
  }
  const base = randomBetween(min, max) + bias;
  return clamp(base, min, max);
}

function fillTemplate(str, replacements){
  if (!str) return '';
  return str.replace(/\{(\w+)\}/g, (match, key)=>{
    if (Object.prototype.hasOwnProperty.call(replacements, key)){
      return replacements[key];
    }
    return match;
  });
}

function formatMinuteDisplay(minute, phases){
  const firstStop = (phases && phases.firstHalf) || 0;
  const secondStop = (phases && phases.secondHalf) || 0;
  if (minute <= 45){
    return `${String(Math.max(1, minute)).padStart(2,'0')}'`;
  }
  if (minute <= 45 + firstStop){
    const extra = minute - 45;
    return `45'+${extra}`;
  }
  const adjusted = minute - firstStop;
  if (adjusted <= 90){
    return `${String(Math.max(45, adjusted)).padStart(2,'0')}'`;
  }
  const extra = adjusted - 90;
  return `90'+${Math.min(extra, secondStop)}`;
}

function getMsI18n(){
  if (typeof window === 'undefined') return null;
  return window.MSI18N || null;
}

function translateLiveKey(key, fallback){
  if (!key) return '';
  const api = getMsI18n();
  if (api && typeof api.translate === 'function'){
    return api.translate(key, fallback);
  }
  return fallback !== undefined ? fallback : key;
}

function formatLiveText(key, replacements){
  const template = translateLiveKey(key, key);
  return fillTemplate(template, replacements || {});
}

function subscribeToLangChange(handler){
  if (typeof handler !== 'function' || typeof document === 'undefined'){
    return function(){};
  }
  const wrapped = function(event){
    handler(event && event.detail ? event.detail.lang : (document.documentElement.getAttribute('lang') || 'en'));
  };
  document.addEventListener('msi18n:change', wrapped);
  return function(){
    document.removeEventListener('msi18n:change', wrapped);
  };
}

// Live match payload helpers (sessionStorage bridge from launch pages)
window.MS = window.MS || {};
let MATCH_FINALIZED = false;
MS.getLiveMatchPayload = function(){
  try{
    const raw = sessionStorage.getItem('MS_LIVE_MATCH_PAYLOAD');
    return raw ? JSON.parse(raw) : null;
  }catch(err){
    return null;
  }
};
MS.consumeLiveMatchPayload = function(){
  const payload = MS.getLiveMatchPayload();
  try{ sessionStorage.removeItem('MS_LIVE_MATCH_PAYLOAD'); }catch(_err){}
  return payload;
};

const STAT_MAP = {
  shotsOnTarget: { home: 'shotsOnTargetHome', away: 'shotsOnTargetAway' },
  shotsOffTarget: { home: 'shotsOffHome', away: 'shotsOffAway' },
  fouls: { home: 'foulsHome', away: 'foulsAway' },
  corners: { home: 'cornersHome', away: 'cornersAway' },
  offsides: { home: 'offsidesHome', away: 'offsidesAway' },
  yellow: { home: 'yellowHome', away: 'yellowAway' },
  red: { home: 'redHome', away: 'redAway' },
  saves: { home: 'savesHome', away: 'savesAway' }
};
const ROUND_SIM_QUEUE_KEY = 'MS_ROUND_SIM_QUEUE';
const LAST_MATCH_CACHE_KEY = 'MS_LAST_MATCH_ENTRY_V1';
const TEAM_MATCH_CACHE_KEY = 'MS_TEAM_MATCH_CACHE_V1';

const POSSESSION_EFFECTS = {
  shotsOnTarget: { favor: 'event', magnitude: 3 },
  shotsOffTarget: { favor: 'event', magnitude: 2 },
  corners: { favor: 'event', magnitude: 2 },
  fouls: { favor: 'opponent', magnitude: 2 },
  offsides: { favor: 'opponent', magnitude: 1 },
  yellow: { favor: 'opponent', magnitude: 2 },
  red: { favor: 'opponent', magnitude: 4 },
  saves: { favor: 'opponent', magnitude: 2 }
};

const NON_BUDGETED_STATS = new Set([
  'possessionHome',
  'possessionAway',
  'savesHome',
  'savesAway'
]);

let liveStatsContainer = null;
const liveStatCardMap = new Map();
// Exposed so result persistence can reuse match details outside the live scope.
let matchDetailsEvents = [];
let startingLineupsSnapshot = null;
const GOAL_HIGHLIGHT_SOURCE = 'goalhighlight/goalHighlights.json';
const GOAL_HIGHLIGHT_CANVAS = { width: 1000, height: 600 };
let goalHighlightLibraryPromise = null;
let goalHighlightLibrary = [];
let matchDetailIdSeed = Date.now();
let matchDetailIdCounter = 0;

function normalizeRegion(value){
  const v = (value || '').toString().toLowerCase();
  if (!v) return '';
  if (v.includes('north america') || v.includes('south america') || v.includes('america')) return 'americas';
  if (v.includes('europe')) return 'europe';
  if (v.includes('africa')) return 'africa';
  if (v.includes('asia')) return 'asia';
  if (v.includes('oceania')) return 'oceania';
  if (v.includes('australia')) return 'oceania';
  return v;
}

function computeHomeAdvantageElo(payload){
  const EloAPI = (typeof window !== 'undefined' && window.EloSim && window.EloSim.EloEngine) ? window.EloSim.EloEngine : null;
  const base = EloAPI && typeof EloAPI.HOME_ADVANTAGE_ELO === 'number' ? EloAPI.HOME_ADVANTAGE_ELO : 60;
  if (payload && payload.homeAdvantage === false){
    return 0;
  }
  const level = payload ? (payload.homeAdvantageLevel || '') : '';
  if (level && level.toLowerCase() === 'neutral'){
    return 0;
  }
  const requested = Number(payload && payload.homeAdvantageStrength);
  let adv = Number.isFinite(requested) ? requested : base;
  if (!Number.isFinite(requested)){
    if (level && level.toLowerCase() === 'slight'){
      adv = base * 0.55;
    } else if (level && level.toLowerCase() === 'full'){
      adv = base;
    }
  }
  const homeRegion = normalizeRegion(payload && (payload.homeRegion || payload.homeContinent || payload.homeCountry));
  const awayRegion = normalizeRegion(payload && (payload.awayRegion || payload.awayContinent || payload.awayCountry));
  if (homeRegion && awayRegion && homeRegion !== awayRegion){
    adv += Math.max(5, Math.round(adv * 0.18)); // bump for long-haul/unfamiliar
  }
  return Math.max(0, adv);
}

const commentaryPool = {
  kickoff: ['The match starts.'],
  goal: [
    '⚽ Goal! {scorer} ({team})',
    'GOAL for {team}! {scorer} finds the net.'
  ],
  substitution: [
    'Substitution for {team}: {playerOut} off, {playerIn} on.',
    '{team} make a change — {playerOut} is replaced by {playerIn}.'
  ],
  shot: ['Shot missed.', 'Close! Just wide.'],
  save: ['Saved by the keeper.'],
  foul: ['Foul committed.'],
  corner: ['Corner kick coming up.'],
  halftime: ['Half time whistle.'],
  fulltime: ['Full time — match ends.']
};
const DEFAULT_LOGO = (typeof window !== 'undefined' && window.MS && window.MS.DEFAULT_LOGO)
  ? window.MS.DEFAULT_LOGO
  : 'assets/logos/generic/default.svg';
const DEFAULT_KIT = (typeof window !== 'undefined' && window.MS && window.MS.DEFAULT_KIT)
  ? window.MS.DEFAULT_KIT
  : 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGMAAQAABQABDQottAAAAABJRU5ErkJggg==';
const DEFAULT_SIM_SETTINGS = { randomness: 0.35, homeAdvantage: 60 };

function hashString(value){
  let h = 0;
  for (let i = 0; i < value.length; i++){
    h = (h << 5) - h + value.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}
function buildFallbackBadge(name){
  const base = name && name.trim() ? name : 'club';
  const seed = hashString(base.toLowerCase());
  const hue = seed % 360;
  const hue2 = (hue + 200) % 360;
  const outer = `hsl(${hue},65%,55%)`;
  const inner = `hsl(${hue2},72%,48%)`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24"><defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#ffffff" stop-opacity="0.6"/><stop offset="45%" stop-color="#ffffff" stop-opacity="0.08"/><stop offset="100%" stop-color="#000000" stop-opacity="0.18"/></linearGradient><radialGradient id="s" cx="32%" cy="28%" r="80%"><stop offset="0%" stop-color="#ffffff" stop-opacity="0.65"/><stop offset="60%" stop-color="#ffffff" stop-opacity="0"/></radialGradient></defs><circle cx="12" cy="12" r="11" fill="${outer}" stroke="rgba(0,0,0,0.22)" stroke-width="0.5"/><circle cx="12" cy="12" r="11" fill="url(#g)"/><circle cx="12" cy="12" r="8" fill="${inner}" stroke="rgba(0,0,0,0.2)" stroke-width="0.6"/><circle cx="12" cy="12" r="8" fill="url(#s)"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function generateMatchDetailId(){
  matchDetailIdCounter += 1;
  return `md-${matchDetailIdSeed}-${matchDetailIdCounter}`;
}

function loadGoalHighlightLibrary(){
  if (goalHighlightLibraryPromise){
    return goalHighlightLibraryPromise;
  }
  if (typeof fetch !== 'function'){
    goalHighlightLibraryPromise = Promise.resolve([]);
    return goalHighlightLibraryPromise;
  }
  goalHighlightLibraryPromise = fetch(GOAL_HIGHLIGHT_SOURCE)
    .then(res=>res && res.ok ? res.json() : { highlights: [] })
    .then(data=>{
      const list = Array.isArray(data.highlights) ? data.highlights : [];
      goalHighlightLibrary = list.map(normalizeHighlightItem).filter(Boolean);
      return goalHighlightLibrary;
    })
    .catch(err=>{
      console.warn('Unable to load goal highlights', err);
      goalHighlightLibrary = [];
      return goalHighlightLibrary;
    });
  return goalHighlightLibraryPromise;
}

function normalizeHighlightItem(item){
  if (!item) return null;
  const ballPath = Array.isArray(item.ballPath)
    ? item.ballPath.map(p=>({
      x: Number(p && p.x),
      y: Number(p && p.y)
    })).filter(p=>Number.isFinite(p.x) && Number.isFinite(p.y))
    : [];
  if (!ballPath.length) return null;
  const goal = item.goal && Number.isFinite(item.goal.x) && Number.isFinite(item.goal.y)
    ? { x: Number(item.goal.x), y: Number(item.goal.y) }
    : null;
  return {
    id: item.id || '',
    side: item.side === 'right' ? 'right' : 'left',
    assisted: !!item.assisted,
    ballPath,
    goal
  };
}

function pickGoalHighlightFromLibrary(meta){
  if (!meta || !goalHighlightLibrary || !goalHighlightLibrary.length) return null;
  const side = meta.teamRef === 'away' ? 'right' : 'left';
  const assisted = !!(meta.assisted || meta.assistantName);
  const filters = [
    (item)=>item.side === side && item.assisted === assisted,
    (item)=>item.side === side,
    ()=>true
  ];
  const seedStr = `${side}_${assisted ? 'A' : 'U'}_${meta.minute || 0}_${meta.scorerName || ''}_${meta.scoreText || ''}`;
  for (const filter of filters){
    const pool = goalHighlightLibrary.filter(filter);
    if (pool.length){
      const idx = Math.abs(hashString(seedStr)) % pool.length;
      return pool[idx];
    }
  }
  return null;
}

function drawGoalHighlightPitch(ctx){
  if (!ctx) return;
  ctx.fillStyle = '#9fce9f';
  ctx.fillRect(0, 0, GOAL_HIGHLIGHT_CANVAS.width, GOAL_HIGHLIGHT_CANVAS.height);

  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;

  ctx.strokeRect(20, 20, 960, 560);

  ctx.beginPath();
  ctx.moveTo(500, 20);
  ctx.lineTo(500, 580);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(500, 300, 70, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeRect(820, 180, 160, 240);
  ctx.strokeRect(20, 180, 160, 240);
  ctx.strokeRect(920, 240, 60, 120);
  ctx.strokeRect(20, 240, 60, 120);

  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.strokeRect(6, 260, 14, 80);
  ctx.fillRect(6, 260, 14, 80);
  ctx.strokeRect(980, 260, 14, 80);
  ctx.fillRect(980, 260, 14, 80);
  ctx.restore();

  const arcRadius = 80;
  const spotY = 300;
  const leftBoxFront = 180;
  const rightBoxFront = 820;
  const leftSpotX = 20 + 160 * (11 / 18);
  const rightSpotX = 980 - 160 * (11 / 18);
  const leftArcAngle = Math.acos(
    Math.min(1, Math.max(-1, (leftBoxFront - leftSpotX) / arcRadius))
  );
  const rightArcAngle = Math.acos(
    Math.min(1, Math.max(-1, (rightSpotX - rightBoxFront) / arcRadius))
  );

  ctx.beginPath();
  ctx.arc(leftSpotX, spotY, arcRadius, -leftArcAngle, leftArcAngle);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(rightSpotX, spotY, arcRadius, Math.PI - rightArcAngle, Math.PI + rightArcAngle);
  ctx.stroke();

  const cornerRadius = 18;
  ctx.beginPath();
  ctx.arc(20, 20, cornerRadius, 0, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(980, 20, cornerRadius, Math.PI / 2, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(20, 580, cornerRadius, -Math.PI / 2, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(980, 580, cornerRadius, Math.PI, Math.PI * 1.5);
  ctx.stroke();
}

const goalHighlightLogoCache = new Map();
function playGoalHighlight(ctx, data, onComplete){
  if (!ctx || !data){
    return function(){};
  }
  const ballPath = Array.isArray(data.ballPath) ? data.ballPath : [];
  const totalSegments = ballPath.length - 1;
  if (totalSegments < 1){
    drawGoalHighlightPitch(ctx);
    return function(){};
  }
  let frame = 0;
  const framesPerSegment = 40;
  const totalFrames = framesPerSegment * Math.max(totalSegments, 0);
  let cancelled = false;

  function renderFrame(segment, t){
    ctx.clearRect(0, 0, GOAL_HIGHLIGHT_CANVAS.width, GOAL_HIGHLIGHT_CANVAS.height);
    drawGoalHighlightPitch(ctx);
    drawStaticHighlightLogos(ctx, data, goalHighlightLogoCache);
    drawPartialHighlightPath(ctx, ballPath, segment, t);

    if (segment < totalSegments){
      const p1 = ballPath[segment];
      const p2 = ballPath[segment + 1];
      const bx = (p1.x + (p2.x - p1.x) * t) * 10;
      const by = (p1.y + (p2.y - p1.y) * t) * 10;
      ctx.beginPath();
      ctx.fillStyle = '#fff';
      ctx.arc(bx, by, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    drawProgressHighlightLogos(ctx, data, segment, t, goalHighlightLogoCache);
  }

  function step(){
    if (cancelled) return;
    const segment = Math.min(totalSegments - 1, Math.floor(frame / framesPerSegment));
    const t = (frame % framesPerSegment) / framesPerSegment;
    renderFrame(segment, t);
    frame++;
    if (frame < totalFrames){
      requestAnimationFrame(step);
    } else {
      renderFrame(totalSegments - 1, 1);
      if (!cancelled && typeof onComplete === 'function'){
        onComplete();
      }
    }
  }

  requestAnimationFrame(step);
  return function cancel(){
    cancelled = true;
  };
}

function drawPartialHighlightPath(ctx, path, segment, t){
  if (!path?.length || path.length < 2) return;
  const totalSegments = path.length - 1;
  const seg = Math.min(Math.max(segment, 0), totalSegments);
  const doneSegments = Math.max(0, Math.min(seg, totalSegments - 1));

  ctx.strokeStyle = '#000';
  ctx.lineWidth = 3;
  ctx.beginPath();

  const start = path[0];
  ctx.moveTo(start.x * 10, start.y * 10);

  for (let i = 1; i <= doneSegments; i++){
    ctx.lineTo(path[i].x * 10, path[i].y * 10);
  }

  if (seg < totalSegments){
    const p1 = path[seg];
    const p2 = path[seg + 1];
    const mx = (p1.x + (p2.x - p1.x) * t) * 10;
    const my = (p1.y + (p2.y - p1.y) * t) * 10;
    ctx.lineTo(mx, my);
  }

  ctx.stroke();
}

function drawProgressHighlightLogos(ctx, data, segment, t, cache){
  if (!data.ballPath || !data.ballPath.length) return;
  const { url, label } = getActiveHighlightLogo(data.team, data);
  const size = 26;
  const half = size / 2;
  const visitedCount = Math.min(segment + 1 + (t > 0 ? 1 : 0), data.ballPath.length);
  const totalSegments = data.ballPath.length - 1;
  const isFinalSegment = segment === totalSegments - 1;

  for (let i = 0; i < visitedCount; i++){
    const p = data.ballPath[i];
    const isLastPoint = i === data.ballPath.length - 1;
    if (isLastPoint){
      drawHighlightSoccerBall(ctx, p.x * 10, p.y * 10, half);
    } else {
      drawHighlightLogoCircle(ctx, p.x * 10, p.y * 10, half, label, url, cache);
    }
  }

  if (segment < data.ballPath.length - 1){
    const p1 = data.ballPath[segment];
    const p2 = data.ballPath[segment + 1];
    const mx = (p1.x + (p2.x - p1.x) * t) * 10;
    const my = (p1.y + (p2.y - p1.y) * t) * 10;
    if (isFinalSegment){
      drawHighlightSoccerBall(ctx, mx, my, half);
    } else {
      drawHighlightLogoCircle(ctx, mx, my, half, label, url, cache);
    }
  }
}

function drawHighlightLogoCircle(ctx, x, y, radius, label, url, cache){
  if (url){
    const entry = getHighlightLogoEntry(url, cache);
    if (entry.status === 'ready'){
      drawHighlightImageContain(ctx, entry.img, x, y, radius * 2);
      return;
    }
    return;
  }
  ctx.beginPath();
  ctx.fillStyle = '#202b20';
  ctx.strokeStyle = '#dfe5df';
  ctx.lineWidth = 2;
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#dfe5df';
  ctx.font = 'bold 12px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y);
}

function getActiveHighlightLogo(team, data){
  const side = team === 'away' ? 'A' : 'H';
  const url = side === 'A' ? data.awayLogo : data.homeLogo;
  return { label: side, url };
}

function drawHighlightSoccerBall(ctx, x, y, radius){
  ctx.save();
  ctx.font = `${Math.max(10, radius * 1.6)}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('⚽️', x, y + radius * 0.08);
  ctx.restore();
}

function drawStaticHighlightLogos(ctx, data, cache){
  const radius = 40;
  drawHighlightLogoCircle(ctx, 70, 70, radius, 'H', data.homeLogo, cache);
  drawHighlightLogoCircle(ctx, 930, 70, radius, 'A', data.awayLogo, cache);
}

function getHighlightLogoEntry(url, cache){
  if (!cache) return null;
  let entry = cache.get(url);
  if (!entry){
    const img = new Image();
    entry = { img, status: 'loading' };
    cache.set(url, entry);
    img.crossOrigin = 'anonymous';
    img.onload = ()=>{ entry.status = 'ready'; };
    img.onerror = ()=>{ entry.status = 'error'; };
    img.src = url;
  }
  return entry;
}

function drawHighlightImageContain(ctx, image, centerX, centerY, boxSize){
  if (!image || !ctx) return;
  const scale = Math.min(boxSize / image.width, boxSize / image.height);
  const drawW = image.width * scale;
  const drawH = image.height * scale;
  ctx.drawImage(image, centerX - drawW / 2, centerY - drawH / 2, drawW, drawH);
}

function pickCommentaryKey(type){
  const pool = commentaryPool[type];
  if (!pool || !pool.length) return '';
  return pool[Math.floor(Math.random() * pool.length)];
}

function createCommentaryEvent(commentaryType, teamRef, extras){
  return Object.assign({
    commentaryType,
    teamRef: teamRef || null,
    effects: []
  }, extras || {});
}

function createShotMissEvent(teamRef){
  return createCommentaryEvent('shot', teamRef, {
    effects: [{ kind: 'shotsOffTarget', team: teamRef }]
  });
}

function createShotSavedEvent(teamRef){
  return createCommentaryEvent('save', teamRef, {
    effects: [
      { kind: 'shotsOnTarget', team: teamRef },
      { kind: 'saves', team: oppositeTeam(teamRef) }
    ]
  });
}

function createCornerEvent(teamRef){
  return createCommentaryEvent('corner', teamRef, {
    effects: [{ kind: 'corners', team: teamRef }]
  });
}

function createFoulEvent(teamRef){
  return createCommentaryEvent('foul', teamRef, {
    effects: [{ kind: 'fouls', team: teamRef }]
  });
}

function createSubstitutionEvent(teamRef, fixedMinute){
  const minute = (typeof fixedMinute === 'number' && Number.isFinite(fixedMinute)) ? fixedMinute : null;
  return createCommentaryEvent('substitution', teamRef, {
    type: teamRef === 'home' ? 'sub-home' : 'sub-away',
    fixedMinute: minute,
    // playerOut/playerIn are resolved at process time based on current XI/bench state.
    playerOutId: null,
    playerOutName: null,
    playerInId: null,
    playerInName: null,
    slotKey: null
  });
}

function pickGoalScorerFromLineup(lineup){
  try{
    if (!lineup || !Array.isArray(lineup.xi)) return null;
    const candidates = lineup.xi
      .map(item=>({
        position: item.position,
        player: item.player
      }))
      .filter(x=>x.player && x.player.id && x.player.name);
    if (!candidates.length) return null;

    const weights = candidates.map(({ position, player })=>{
      const pos = String(position || '').toUpperCase();
      let w = 1;
      if (pos === 'ST') w = 5;
      else if (pos === 'RW' || pos === 'LW') w = 4;
      else if (pos === 'AM' || pos === 'CAM') w = 3.5;
      else if (pos === 'CM' || pos === 'RM' || pos === 'LM') w = 2.5;
      else if (pos === 'DM' || pos === 'CDM') w = 1.8;
      else if (pos === 'RB' || pos === 'LB' || pos === 'RWB' || pos === 'LWB') w = 1.2;
      else if (pos === 'CB') w = 0.9;
      else if (pos === 'GK') w = 0.15;
      const rating = typeof player.rating === 'number' ? player.rating : 70;
      return Math.max(0.05, w * (0.75 + (rating / 200)));
    });

    const total = weights.reduce((s, v)=>s + v, 0);
    let roll = Math.random() * total;
    for (let i = 0; i < candidates.length; i++){
      roll -= weights[i];
      if (roll <= 0){
        const chosen = candidates[i].player;
        return { id: chosen.id, name: chosen.name };
      }
    }
    const fallback = candidates[candidates.length - 1].player;
    return { id: fallback.id, name: fallback.name };
  }catch(err){
    return null;
  }
}

function pickGoalAssistantFromLineup(lineup, scorerId){
  // Assist attribution is intentionally lightweight: prefer creators (AM/Wingers/Mids),
  // exclude GK and the scorer, and allow some goals to have no assist.
  try{
    if (!lineup || !Array.isArray(lineup.xi)) return null;
    if (Math.random() < 0.18) return null; // ~18% unassisted goals
    const sid = scorerId ? String(scorerId) : null;
    const candidates = lineup.xi
      .filter(x=>x && x.player && x.player.id && x.player.name)
      .filter(x=>String(x.position || '').toUpperCase() !== 'GK')
      .filter(x=>!sid || String(x.player.id) !== sid);
    if (!candidates.length) return null;

    const weights = candidates.map(({ position, player })=>{
      const pos = String(position || '').toUpperCase();
      let w = 1;
      if (pos === 'AM' || pos === 'CAM') w = 5;
      else if (pos === 'RW' || pos === 'LW') w = 4.5;
      else if (pos === 'RM' || pos === 'LM') w = 3.5;
      else if (pos === 'CM') w = 3.2;
      else if (pos === 'DM' || pos === 'CDM') w = 2.4;
      else if (pos === 'RB' || pos === 'LB' || pos === 'RWB' || pos === 'LWB') w = 2.0;
      else if (pos === 'ST' || pos === 'CF') w = 1.6;
      else if (pos === 'CB') w = 0.9;
      const rating = typeof player.rating === 'number' ? player.rating : 70;
      return Math.max(0.05, w * (0.75 + (rating / 220)));
    });

    const total = weights.reduce((s, v)=>s + v, 0);
    let roll = Math.random() * total;
    for (let i = 0; i < candidates.length; i++){
      roll -= weights[i];
      if (roll <= 0){
        const chosen = candidates[i].player;
        return { id: chosen.id, name: chosen.name };
      }
    }
    const fallback = candidates[candidates.length - 1].player;
    return { id: fallback.id, name: fallback.name };
  }catch(err){
    return null;
  }
}

function createGoalPlay(teamRef, payload){
  return createCommentaryEvent('goal', teamRef, {
    type: teamRef === 'home' ? 'goal-home' : 'goal-away',
    // scorer/assistant are assigned at *process time* so late goals can reflect substitutions.
    scorerId: null,
    scorerName: null,
    assistantId: null,
    assistantName: null,
    effects: [{ kind: 'shotsOnTarget', team: teamRef }]
  });
}

function createKickoffEvent(){
  return createCommentaryEvent('kickoff', 'home', { type: 'kickoff', fixedMinute: 1 });
}

function createHalftimeEvent(firstStop){
  return createCommentaryEvent('halftime', null, {
    type: 'half-time',
    fixedMinute: 45 + firstStop
  });
}

function createFulltimeEvent(totalMinute){
  return createCommentaryEvent('fulltime', null, {
    type: 'full-time',
    fixedMinute: totalMinute
  });
}

function isGenericLogoSrc(src, badge){
  if (!src) return true;
  const str = String(src);
  const lower = str.toLowerCase();
  const defaultLower = DEFAULT_LOGO ? String(DEFAULT_LOGO).toLowerCase() : '';
  const badgeMatch = badge && str === badge;
  const looksDefault = badgeMatch
    || (!!defaultLower && lower === defaultLower)
    || lower === 'default.svg'
    || lower === 'default.png'
    || lower.endsWith('/default.svg')
    || lower.endsWith('/default.png')
    || lower.includes('default.svg?')
    || lower.includes('default.png?');
  return looksDefault;
}

function applyLogo(el, src, label, isGeneric, isNation){
  if (!el) return;
  const needsFallback = isGeneric || isGenericLogoSrc(src);
  el.classList.toggle('is-generic', !!needsFallback);
  el.classList.toggle('is-nation', !!isNation);
  if (needsFallback){
    el.style.visibility = 'hidden';
    el.style.opacity = '0';
    if (el.removeAttribute){
      el.removeAttribute('src');
    }
    if (label){
      el.alt = `${label} logo`;
    }
    return;
  }
  el.style.visibility = '';
  el.style.opacity = '';
  el.src = src;
  if (el.classList){
    el.classList.remove('is-generic');
  }
  if (label){
    el.alt = `${label} logo`;
  }
}

function applyKit(el, src, label){
  if (!el) return;
  const isCustom = Boolean(src && src !== DEFAULT_KIT);
  if (!isCustom){
    el.style.visibility = 'hidden';
    el.style.opacity = '0';
    el.classList.add('is-generic');
    if (el.removeAttribute){
      el.removeAttribute('src');
    }
    if (label){
      el.alt = `${label} kit`;
    }
    return;
  }
  el.style.visibility = '';
  el.style.opacity = '';
  el.src = src;
  if (el.classList){
    el.classList.toggle('is-generic', !isCustom);
  }
  if (label){
    el.alt = `${label} kit`;
  }
}

function insertGoalEvents(queue, teamRef, count, payload){
  for (let i = 0; i < count; i++){
    const goalEvent = createGoalPlay(teamRef, payload);
    const idx = randomBetween(1, Math.max(1, queue.length - 2));
    queue.splice(idx, 0, goalEvent);
  }
}

function shuffleArray(list){
  const arr = list.slice();
  for (let i = arr.length - 1; i > 0; i--){
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

(function(){
  const rawPayload = (window.MS && typeof MS.consumeLiveMatch === 'function') ? MS.consumeLiveMatch() : null;
  const payload = (rawPayload && typeof rawPayload === 'object') ? rawPayload : {};
  const feedEl = document.getElementById('liveFeed');
  const statusEl = document.getElementById('feedStatus');
  const homeScoreEl = document.getElementById('homeScore');
  const awayScoreEl = document.getElementById('awayScore');
  const clockEl = document.getElementById('liveClock');
  const homePossValue = document.getElementById('homePossValue');
  const awayPossValue = document.getElementById('awayPossValue');
  const homeLogoEl = document.getElementById('homeLogo');
  const awayLogoEl = document.getElementById('awayLogo');
  const homeKitEl = document.getElementById('homeKit');
  const awayKitEl = document.getElementById('awayKit');
  liveStatsContainer = document.querySelector('.live-stats-scroll');
  const shareBtn = document.getElementById('shareResultBtn');
  const shareOverlay = document.getElementById('shareResultOverlay');
  const shareCloseBtn = document.getElementById('shareResultClose');
  const shareHomeNameEl = document.getElementById('shareHomeName');
  const shareTitleEl = document.getElementById('shareTitle');
  const shareEyebrowEl = document.getElementById('shareCardEyebrow');
  const shareAwayNameEl = document.getElementById('shareAwayName');
  const shareHomeScoreEl = document.getElementById('shareHomeScore');
  const shareHomeLogoEl = document.getElementById('shareHomeLogo');
  const shareHomeKitEl = document.getElementById('shareHomeKit');
  const shareAwayLogoEl = document.getElementById('shareAwayLogo');
  const shareAwayKitEl = document.getElementById('shareAwayKit');
  const shareAwayScoreEl = document.getElementById('shareAwayScore');
  const shareMetaEl = document.getElementById('shareResultMeta');
  const shareSummaryEl = document.getElementById('shareResultSummary');
  const shareStatsEl = document.getElementById('shareStatsSummary');
  const sharePenaltyNoteEl = document.getElementById('sharePenaltyNote');
  const shareNativeBtn = document.getElementById('shareNativeBtn');
  const shareCopyBtn = document.getElementById('shareCopyBtn');
  const shareDownloadBtn = document.getElementById('shareDownloadBtn');
  const shareCardEl = document.getElementById('shareResultCard');
  const goalHighlightOverlay = document.getElementById('goalHighlightOverlay');
  const goalHighlightCanvas = document.getElementById('goalHighlightCanvas');
  const goalHighlightTitleEl = document.getElementById('goalHighlightTitle');
  const goalHighlightMetaEl = document.getElementById('goalHighlightMeta');
  const goalHighlightLoader = document.getElementById('goalHighlightLoader');
  const goalHighlightError = document.getElementById('goalHighlightError');
  const goalHighlightCloseBtn = document.getElementById('goalHighlightClose');
  const goalHighlightReplayBtn = document.getElementById('goalHighlightReplay');
  const goalHighlightBackdrop = goalHighlightOverlay ? goalHighlightOverlay.querySelector('.goal-highlight-backdrop') : null;
  const goalHighlightCtx = goalHighlightCanvas ? goalHighlightCanvas.getContext('2d') : null;
  let cancelGoalHighlight = null;
  let activeHighlightEventId = null;
  let activeHighlightMeta = null;
  let activeHighlightItem = null;
  if (goalHighlightCanvas){
    goalHighlightCanvas.width = GOAL_HIGHLIGHT_CANVAS.width;
    goalHighlightCanvas.height = GOAL_HIGHLIGHT_CANVAS.height;
  }

  // New: Formation Cards + Match Details timeline (goals + substitutions only)
  const matchDetailsListEl = document.getElementById('matchDetailsList');
  const liveHomeFormationCard = document.getElementById('liveHomeFormationCard');
  const liveAwayFormationCard = document.getElementById('liveAwayFormationCard');
  const liveHomeCardTeamNameEl = document.getElementById('liveHomeCardTeamName');
  const liveAwayCardTeamNameEl = document.getElementById('liveAwayCardTeamName');
  const liveHomeCardFormationEl = document.getElementById('liveHomeCardFormation');
  const liveAwayCardFormationEl = document.getElementById('liveAwayCardFormation');
  let finalShareData = null;
  if (shareBtn){
    shareBtn.disabled = true;
  }

  if (!rawPayload || typeof rawPayload !== 'object'){
    console.warn('No live match payload found; redirecting to dashboard.');
    if (typeof window !== 'undefined' && window.location){
      const fallback = typeof document !== 'undefined' && document.referrer ? document.referrer : 'dashboard.html';
      window.location.href = fallback;
    }
    return;
  }

  const isWorldCupMode = !!(payload && (payload.mode === 'world_cup_2026' || String(payload.competitionName || '').toLowerCase().includes('world cup')));
  payload.homeIsNationalTeam = !!(payload && (payload.homeIsNationalTeam || isWorldCupMode));
  payload.awayIsNationalTeam = !!(payload && (payload.awayIsNationalTeam || isWorldCupMode));

  // Older saved payloads may not include lineups. Only backfill if missing so
  // we don't override an existing "frozen" Starting XI snapshot.
  const missingLineups = !payload.homeLineup || !payload.awayLineup;
  if (missingLineups){
    try{
      if (window.MS && typeof MS.ensureLineupsForPayload === 'function'){
        MS.ensureLineupsForPayload(payload);
      }
    }catch(err){
      console.warn('Failed to ensure lineups', err);
    }
  }

  // Bench backfill (older payloads may have XI but no bench).
  function ensureBenchOnLineup(teamKey, lineup){
    if (!lineup) return lineup;
    if (!lineup.slots && Array.isArray(lineup.xi)){
      try{
        lineup.slots = {};
        lineup.xi.forEach(item=>{
          if (item && item.slotKey && item.player && item.player.id){
            lineup.slots[item.slotKey] = item.player.id;
          }
        });
      }catch(_err){/* noop */}
    }
    if (Array.isArray(lineup.bench)){
      if (!Array.isArray(lineup.benchIds)){
        lineup.benchIds = lineup.bench.map(p=>p && p.id).filter(Boolean);
      }
      return lineup;
    }
    const roster = (window.MS && typeof MS.getClubRoster === 'function') ? MS.getClubRoster(teamKey) : [];
    const used = new Set();
    if (Array.isArray(lineup.xi)){
      lineup.xi.forEach(item=>{
        if (item && item.player && item.player.id) used.add(item.player.id);
      });
    }
    lineup.bench = (roster || []).filter(p=>p && p.id && !used.has(p.id)).map(p=>Object.assign({}, p));
    lineup.bench.sort((a,b)=>(b.rating||0)-(a.rating||0));
    lineup.benchIds = lineup.bench.map(p=>p.id);
    return lineup;
  }

  payload.homeLineup = ensureBenchOnLineup(payload.homeAssetName || payload.homeTeam, payload.homeLineup);
  payload.awayLineup = ensureBenchOnLineup(payload.awayAssetName || payload.awayTeam, payload.awayLineup);

  function markLogoShape(el, isNation, isGeneric){
    if (!el) return;
    el.classList.toggle('is-nation', !!isNation);
    el.classList.toggle('is-generic', !!isGeneric);
  }

  // Ensure badge fallbacks travel with payloads that may lack logos
  if (payload){
    if (!payload.homeLogo && payload.homeBadge){
      payload.homeLogo = payload.homeBadge;
    }
    if (!payload.awayLogo && payload.awayBadge){
      payload.awayLogo = payload.awayBadge;
    }
  }

  let statusKey = 'Simulating...';
  const exitBtn = document.getElementById('backToDashboard');
  if (!payload){
    statusKey = 'Awaiting match...';
    function renderNoDataState(){
      feedEl.innerHTML = '';
      const msg = document.createElement('p');
      msg.className = 'muted';
      msg.textContent = formatLiveText('No match data detected. Please launch a Sim again.');
      feedEl.appendChild(msg);
      statusEl.textContent = formatLiveText(statusKey);
      exitBtn.textContent = formatLiveText('Go Back');
    }
    renderNoDataState();
    exitBtn.addEventListener('click', ()=>{
      window.history.back();
    });
    subscribeToLangChange(renderNoDataState);
    return;
  }

  if (goalHighlightOverlay){
    goalHighlightOverlay.hidden = true;
    goalHighlightOverlay.setAttribute('aria-hidden', 'true');
  }
  if (goalHighlightLoader){
    goalHighlightLoader.hidden = true;
  }
  if (goalHighlightError){
    goalHighlightError.hidden = true;
  }
  if (goalHighlightCtx){
    resetGoalHighlightCanvas();
  }
  loadGoalHighlightLibrary().catch(()=>{});

  function syncStatus(){
    statusEl.textContent = formatLiveText(statusKey);
  }
  syncStatus();

  const home = payload.homeTeam || translateLiveKey('Home');
  const away = payload.awayTeam || translateLiveKey('Away');
  const homeFormationEl = document.getElementById('homeFormation');
  const awayFormationEl = document.getElementById('awayFormation');
  const venueEl = document.getElementById('liveVenue');
  const homeFormationValue = payload.homeFormation || 'Default';
  const awayFormationValue = payload.awayFormation || 'Default';
  const venueName = (payload.stadium || '').trim() ? payload.stadium : null;
  const homeNameEl = document.getElementById('homeName');
  const awayNameEl = document.getElementById('awayName');
  const homeSummaryEl = document.getElementById('homeSummary');
  const awaySummaryEl = document.getElementById('awaySummary');
  homeNameEl.textContent = home;
  awayNameEl.textContent = away;
  homeSummaryEl.textContent = home;
  awaySummaryEl.textContent = away;
  // sanitize generic flags and suppress logos if they are placeholders
  function sanitizeLogo(side){
    const logo = payload[`${side}Logo`] || '';
    const badge = payload[`${side}Badge`] || '';
    const flag = !!payload[`${side}LogoIsGeneric`];
    const isGeneric = flag || isGenericLogoSrc(logo, badge);
    payload[`${side}LogoIsGeneric`] = isGeneric;
    if (isGeneric){
      payload[`${side}Logo`] = '';
    }
  }
  sanitizeLogo('home');
  sanitizeLogo('away');

  const isNation = (side)=> side === 'home' ? payload.homeIsNationalTeam : payload.awayIsNationalTeam;

  function pickFinalLogo(teamKey, providedLogo, isGenericFlag){
    if (providedLogo && !isGenericFlag && !isGenericLogoSrc(providedLogo, null)){
      return Promise.resolve(providedLogo);
    }
    return resolveClubLogo(teamKey);
  }

  (async ()=>{
    const homeLookup = payload.homeAssetName || home;
    const awayLookup = payload.awayAssetName || away;
    const homeFinal = await pickFinalLogo(homeLookup, payload.homeLogo, payload.homeLogoIsGeneric);
    const awayFinal = await pickFinalLogo(awayLookup, payload.awayLogo, payload.awayLogoIsGeneric);

    payload.homeLogo = homeFinal || '';
    payload.awayLogo = awayFinal || '';
    payload.homeLogoIsGeneric = !payload.homeLogo || isGenericLogoSrc(payload.homeLogo, payload.homeBadge);
    payload.awayLogoIsGeneric = !payload.awayLogo || isGenericLogoSrc(payload.awayLogo, payload.awayBadge);

    if (payload.homeLogo) {
      homeLogoEl.src = payload.homeLogo;
      homeLogoEl.style.visibility = 'visible';
      homeLogoEl.style.opacity = '1';
    } else {
      homeLogoEl.removeAttribute('src');
      homeLogoEl.style.visibility = 'hidden';
    }
    markLogoShape(homeLogoEl, isNation('home'), payload.homeLogoIsGeneric);

    if (payload.awayLogo) {
      awayLogoEl.src = payload.awayLogo;
      awayLogoEl.style.visibility = 'visible';
      awayLogoEl.style.opacity = '1';
    } else {
      awayLogoEl.removeAttribute('src');
      awayLogoEl.style.visibility = 'hidden';
    }
    markLogoShape(awayLogoEl, isNation('away'), payload.awayLogoIsGeneric);
  })();

  // If the payload was slimmed (e.g., batch simulations), kits may be omitted
  // to avoid storage quota issues. Restore kits from saved club assets when
  // available so live matches still render expected kits.
  try{
    if (typeof MS !== 'undefined' && typeof MS.getClubAssets === 'function'){
      const homeLookup = payload.homeAssetName || home;
      const awayLookup = payload.awayAssetName || away;
      if (!payload.homeKit){
        const assets = MS.getClubAssets(homeLookup);
        if (assets && assets.kit && assets.kit !== DEFAULT_KIT){
          payload.homeKit = assets.kit;
        }
      }
      if (!payload.awayKit){
        const assets = MS.getClubAssets(awayLookup);
        if (assets && assets.kit && assets.kit !== DEFAULT_KIT){
          payload.awayKit = assets.kit;
        }
      }
    }
  }catch(_err){}

  applyKit(homeKitEl, payload.homeKit, home);
  applyKit(awayKitEl, payload.awayKit, away);

  function resolveFormationLabel(value){
    if (!value) return '';
    if (value === 'Default'){
      return translateLiveKey('Default');
    }
    return value;
  }

  function syncFormationLabels(){
    homeFormationEl.textContent = formatLiveText('Formation: {value}', { value: resolveFormationLabel(homeFormationValue) });
    awayFormationEl.textContent = formatLiveText('Formation: {value}', { value: resolveFormationLabel(awayFormationValue) });
  }

  function syncVenue(){
    if (!venueEl) return;
    // Stadium name hidden per request
    venueEl.textContent = '';
  }

  syncFormationLabels();
  syncVenue();

  // ------------------------------
  // Formation cards (XI + Bench)
  // ------------------------------

  const goalCounts = { home: new Map(), away: new Map() };
  function buildTeamPageUrl(teamName){
    if (window.MS && typeof window.MS.buildTeamPageUrl === 'function'){
      return MS.buildTeamPageUrl(teamName);
    }
    const name = String(teamName || '').trim();
    if (!name) return 'team.html';
    const params = new URLSearchParams();
    params.set('team', name);
    return `team.html?${params.toString()}`;
  }

  function wireTeamNameLink(el, teamName){
    if (!el) return;
    el.textContent = teamName || '';
    el.dataset.teamUrl = buildTeamPageUrl(teamName);
    el.setAttribute('title', teamName ? `Open ${teamName} team page` : 'Open team page');
    el.setAttribute('role', 'link');
    el.tabIndex = 0;
    el.classList.add('team-name-link');
    if (!el.dataset.teamLinkBound){
      const handler = (evt)=>{
        if (evt.type === 'keydown'){
          if (evt.key !== 'Enter' && evt.key !== ' '){
            return;
          }
          evt.preventDefault();
        }
        const url = el.dataset.teamUrl || buildTeamPageUrl(el.textContent || '');
        if (!url) return;
        const newTab = evt.metaKey || evt.ctrlKey || evt.button === 1;
        if (newTab){
          window.open(url, '_blank', 'noopener');
        } else {
          window.location.href = url;
        }
      };
      el.addEventListener('click', handler);
      el.addEventListener('keydown', handler);
      el.dataset.teamLinkBound = '1';
    }
  }

  function renderFormationCards(){
    if (!window.MSFormationCard) return;
    if (liveHomeCardTeamNameEl){
      liveHomeCardTeamNameEl.removeAttribute('data-i18n');
      liveHomeCardTeamNameEl.textContent = home;
    }
    if (liveAwayCardTeamNameEl){
      liveAwayCardTeamNameEl.removeAttribute('data-i18n');
      liveAwayCardTeamNameEl.textContent = away;
    }
    wireTeamNameLink(liveHomeCardTeamNameEl, home);
    wireTeamNameLink(liveAwayCardTeamNameEl, away);
    if (liveHomeCardFormationEl) liveHomeCardFormationEl.textContent = resolveFormationLabel(homeFormationValue);
    if (liveAwayCardFormationEl) liveAwayCardFormationEl.textContent = resolveFormationLabel(awayFormationValue);

    if (liveHomeFormationCard){
      MSFormationCard.render(liveHomeFormationCard, payload.homeLineup || { xi: [], bench: [] }, {
        teamName: home,
        teamSide: 'home',
        interactive: false,
        canPlayPosition: (window.MS && MS.canPlayerPlayPosition) ? MS.canPlayerPlayPosition : null,
        goalCounts: goalCounts.home
      });
    }
    if (liveAwayFormationCard){
      MSFormationCard.render(liveAwayFormationCard, payload.awayLineup || { xi: [], bench: [] }, {
        teamName: away,
        teamSide: 'away',
        interactive: false,
        canPlayPosition: (window.MS && MS.canPlayerPlayPosition) ? MS.canPlayerPlayPosition : null,
        goalCounts: goalCounts.away
      });
    }
  }

  // Initial render
  renderFormationCards();

  // ------------------------------
  // Starting XI display
  // ------------------------------

  const lineupItemIndex = { home: new Map(), away: new Map() };

  function renderLineupsCard(){
    if (!liveStatsContainer) return;
    const homeLineup = payload.homeLineup;
    const awayLineup = payload.awayLineup;
    if (!homeLineup && !awayLineup) return;

    let card = liveStatsContainer.querySelector('[data-stat="lineups"]');
    if (!card){
      card = document.createElement('div');
      card.className = 'ls-card ls-lineups';
      card.setAttribute('data-stat', 'lineups');
      card.innerHTML = `
        <h4>Starting XIs</h4>
        <div class="ls-lineups-grid">
          <div class="ls-lineup-col" data-lineup-side="home">
            <h5 class="ls-lineup-title"></h5>
            <ol class="ls-lineup-list"></ol>
          </div>
          <div class="ls-lineup-col" data-lineup-side="away">
            <h5 class="ls-lineup-title"></h5>
            <ol class="ls-lineup-list"></ol>
          </div>
        </div>
      `;
      liveStatsContainer.insertBefore(card, liveStatsContainer.firstChild);
    }

    const homeCol = card.querySelector('[data-lineup-side="home"]');
    const awayCol = card.querySelector('[data-lineup-side="away"]');
    if (homeCol){
      const titleEl = homeCol.querySelector('.ls-lineup-title');
      if (titleEl) titleEl.textContent = home;
      renderLineupList(homeCol.querySelector('.ls-lineup-list'), homeLineup, 'home');
    }
    if (awayCol){
      const titleEl = awayCol.querySelector('.ls-lineup-title');
      if (titleEl) titleEl.textContent = away;
      renderLineupList(awayCol.querySelector('.ls-lineup-list'), awayLineup, 'away');
    }
  }

  function renderLineupList(listEl, lineup, teamRef){
    if (!listEl) return;
    const idx = lineupItemIndex[teamRef];
    if (idx && typeof idx.clear === 'function') idx.clear();

    const xi = lineup && Array.isArray(lineup.xi) ? lineup.xi : [];
    listEl.innerHTML = '';
    if (!xi.length){
      const li = document.createElement('li');
      li.className = 'muted small';
      li.textContent = 'No lineup data.';
      listEl.appendChild(li);
      return;
    }
    xi.forEach((slot)=>{
      const player = slot && slot.player ? slot.player : null;
      const li = document.createElement('li');
      li.className = 'ls-lineup-item';
      li.dataset.teamRef = teamRef;
      if (player && player.id){
        li.dataset.playerId = player.id;
      }
      const ratingText = player && typeof player.rating === 'number' ? String(player.rating) : '';
      li.innerHTML = `
        <span class="ls-pos">${slot.position || ''}</span>
        <span class="ls-name">${player && player.name ? player.name : 'Player'}</span>
        <span class="ls-meta">${ratingText}</span>
        <span class="ls-goals" data-count="0"></span>
      `;
      listEl.appendChild(li);
      if (player && player.id && idx){
        idx.set(player.id, li);
      }
    });
  }

  function bumpLineupGoalMarker(teamRef, playerId){
    if (!teamRef || !playerId) return;
    const idx = lineupItemIndex[teamRef];
    if (!idx || typeof idx.get !== 'function') return;
    const li = idx.get(playerId);
    if (!li) return;
    const badge = li.querySelector('.ls-goals');
    if (!badge) return;
    const current = Number(badge.dataset.count || '0') || 0;
    const next = current + 1;
    badge.dataset.count = String(next);
    badge.textContent = next === 1 ? '⚽' : `⚽×${next}`;
  }

  let paused = false;
  let fastForward = false;
  let quickSimMode = false;
  let matchCompleted = false;
  let pendingTimeout = null;
  let persistPromise = null;
  let persistComplete = false;
  let exitQueued = false;

  const defaultReturn = determineReturnUrl(payload);
  const exitLabelKey = payload.mode === 'cup' || payload.mode === 'league' ? 'Return to Competition' : 'Exit Live Match';
  const backLink = document.querySelector('.back-link');
  function syncExitButton(){
    if (!exitBtn) return;
    if (matchCompleted && !persistComplete){
      exitBtn.textContent = formatLiveText('Saving result...');
      return;
    }
    exitBtn.textContent = formatLiveText(exitLabelKey);
  }
  function updateExitButtonState(){
    if (!exitBtn) return;
    exitBtn.disabled = matchCompleted && !persistComplete;
    syncExitButton();
  }
  function navigateToReturn(){
    exitQueued = false;
    window.location.href = defaultReturn;
  }
  function waitForPersistThenExit(){
    if (!exitBtn) return;
    exitQueued = true;
    exitBtn.disabled = true;
    exitBtn.textContent = formatLiveText('Saving result...');
    const check = ()=>{
      if (persistComplete){
        navigateToReturn();
        return;
      }
      if (persistPromise){
        persistPromise.finally(()=>{
          if (exitQueued){
            navigateToReturn();
          }
        });
        return;
      }
      setTimeout(check, 200);
    };
    check();
  }
  function handleExitRequest(){
    if (!matchCompleted){
      const ok = window.confirm('Match still running. Exit without saving?');
      if (!ok) return;
      navigateToReturn();
      return;
    }
    if (!persistComplete){
      waitForPersistThenExit();
      return;
    }
    navigateToReturn();
  }
  updateExitButtonState();
  exitBtn.addEventListener('click', ()=>{
    handleExitRequest();
  });
  if (backLink){
    backLink.addEventListener('click', (evt)=>{
      evt.preventDefault();
      handleExitRequest();
    });
  }

  const EloAPI = window.EloSim || null;
  const useEloEngine = Boolean(EloAPI && typeof EloAPI.makePossessionTracker === 'function');
  if (useEloEngine && typeof EloAPI.setSeed === 'function'){
    EloAPI.setSeed(Date.now() + Math.floor(Math.random() * 1000));
  }

  const currentStats = createInitialStats();
  const targetStats = useEloEngine ? null : generateStats(payload);
  let possessionTarget = useEloEngine ? null : (targetStats ? targetStats.possessionHome : 50);
  const statBudget = targetStats ? JSON.parse(JSON.stringify(targetStats)) : null;
  renderStats(currentStats, home, away);
  // Legacy list view (kept as a fallback).
  // If the Formation Cards are present, they are the primary lineup UI.
  if (!liveHomeFormationCard && !liveAwayFormationCard){
    renderLineupsCard();
  }
  const homeAdvElo = computeHomeAdvantageElo(payload);

  let feedMinute = 1;
  let homeScore = 0;
  let awayScore = 0;
  const queueData = buildEventQueue(home, away, payload, targetStats) || { events: [], phases: { firstHalf:0, secondHalf:0 } };
  const events = queueData.events || [];
  const phaseConfig = queueData.phases || { firstHalf: 0, secondHalf: 0 };
  const feedHistory = [];
  matchDetailsEvents = [];
  startingLineupsSnapshot = null;

  // ------------------------------
  // Match Details (Goals + Subs)
  // ------------------------------
  if (matchDetailsListEl){
    matchDetailsListEl.innerHTML = '';
  }
  matchDetailsEvents.length = 0;

  // Capture starting lineups (for match history details / season stats)
  startingLineupsSnapshot = {
    home: snapshotLineupForPersist(payload.homeLineup),
    away: snapshotLineupForPersist(payload.awayLineup)
  }

  function buildGoalHighlightMeta(teamRef, minute, evt, homeScoreValue, awayScoreValue){
    const safeHome = Number.isFinite(homeScoreValue) ? homeScoreValue : null;
    const safeAway = Number.isFinite(awayScoreValue) ? awayScoreValue : null;
    const scoreLabel = typeof evt.scoreText === 'string' && evt.scoreText
      ? evt.scoreText
      : (safeHome !== null && safeAway !== null ? `${safeHome}-${safeAway}` : '');
    return {
      teamRef,
      minute: Number.isFinite(minute) ? minute : 0,
      scorerName: evt.scorerName || '',
      assistantName: evt.assistantName || '',
      assisted: Boolean(evt.assistantName),
      scoreText: scoreLabel,
      scorerId: evt.scorerId || null
    };
  }

  function normalizeGoalHighlightMeta(raw, fallback){
    const base = raw && typeof raw === 'object' ? raw : {};
    const minute = Number.isFinite(Number(base.minute)) ? Number(base.minute) : (fallback ? fallback.minute : 0);
    const scoreText = String(base.scoreText || (fallback ? fallback.scoreText : '') || '');
    return {
      teamRef: base.teamRef === 'away' ? 'away' : (fallback ? fallback.teamRef : 'home'),
      minute,
      scorerName: base.scorerName || (fallback ? fallback.scorerName : '') || '',
      assistantName: base.assistantName || (fallback ? fallback.assistantName : '') || '',
      assisted: base.assisted !== undefined ? !!base.assisted : !!(base.assistantName || (fallback ? fallback.assistantName : '')),
      scoreText,
      scorerId: base.scorerId || (fallback ? fallback.scorerId : null)
    };
  }

  function addMatchDetailRow({ id, teamRef, kind, minute, scorerName, assistantName, playerOut, playerIn, scoreText, hasHighlight }){
    if (!matchDetailsListEl) return;
    // Hard-filter: ONLY goals and substitutions.
    if (kind !== 'goal' && kind !== 'sub') return;

    const row = document.createElement('div');
    row.className = 'md-row';
    if (id){
      row.dataset.eventId = id;
    }
    const homeCell = document.createElement('div');
    homeCell.className = 'md-cell md-home';
    const awayCell = document.createElement('div');
    awayCell.className = 'md-cell md-away';

    const minLabel = formatMinuteDisplay(typeof minute === 'number' ? minute : feedMinute, phaseConfig);

    if (teamRef === 'home'){
      homeCell.innerHTML = buildMatchDetailHtml({
        side: 'home', kind, minLabel, scorerName, assistantName, playerOut, playerIn, scoreText, eventId: id, hasHighlight
      });
    } else {
      awayCell.innerHTML = buildMatchDetailHtml({
        side: 'away', kind, minLabel, scorerName, assistantName, playerOut, playerIn, scoreText, eventId: id, hasHighlight
      });
    }

    row.appendChild(homeCell);
    row.appendChild(awayCell);
    matchDetailsListEl.appendChild(row);
    matchDetailsListEl.scrollTop = matchDetailsListEl.scrollHeight;
  }

  

  function normalizeMatchDetailEvent(evt){
    const obj = evt && typeof evt === 'object' ? evt : {};
    const kind = String(obj.kind || obj.type || '').toLowerCase();
    const teamRef = obj.teamRef === 'away' ? 'away' : 'home';
    const minute = Number.isFinite(Number(obj.minute)) ? Number(obj.minute) : 0;
    const id = obj.id || obj.matchDetailId || generateMatchDetailId();

    const homeScoreNum = Number(obj.homeScore ?? obj.homeGoals ?? '');
    const awayScoreNum = Number(obj.awayScore ?? obj.awayGoals ?? '');
    const scoreText = String(obj.scoreText || '').trim() || (Number.isFinite(homeScoreNum) && Number.isFinite(awayScoreNum) ? `${homeScoreNum}-${awayScoreNum}` : '');

    const normalized = {
      id,
      kind,
      teamRef,
      minute,
      scoreText
    };

    if (kind === 'goal'){
      normalized.scorerId = obj.scorerId || null;
      normalized.assistantId = obj.assistantId || null;
      normalized.scorerName = obj.scorerName || '';
      normalized.assistantName = obj.assistantName || '';
    } else if (kind === 'sub'){
      normalized.playerOutId = obj.playerOutId || null;
      normalized.playerInId = obj.playerInId || null;
      normalized.playerOutName = obj.playerOutName || '';
      normalized.playerInName = obj.playerInName || '';
    }

    if (kind === 'goal' || obj.highlight){
      normalized.highlight = normalizeGoalHighlightMeta(obj.highlight, normalized);
    }

    return normalized;
  }

  function pushMatchDetail(evt){
    const normalized = normalizeMatchDetailEvent(evt);
    if (!normalized || !normalized.kind) return;

    matchDetailsEvents.push(normalized);

    addMatchDetailRow({
      id: normalized.id,
      teamRef: normalized.teamRef,
      kind: normalized.kind,
      minute: normalized.minute,
      scorerName: normalized.scorerName,
      assistantName: normalized.assistantName,
      playerOut: normalized.playerOutName,
      playerIn: normalized.playerInName,
      scoreText: normalized.scoreText,
      hasHighlight: !!normalized.highlight
    });
  }

function buildMatchDetailHtml({ side, kind, minLabel, scorerName, assistantName, playerOut, playerIn, scoreText, eventId, hasHighlight }){
    const safe = (value)=>String(value || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    const minuteHtml = `<span class="md-minute">${safe(minLabel)}</span>`;
    const scoreHtml = scoreText ? `<span class="md-score">${safe(scoreText)}</span>` : '';
    const ballHtml = kind === 'goal' ? `<span class="md-icon" aria-hidden="true">⚽</span>` : '';
    const playHtml = kind === 'goal' && hasHighlight
      ? `<button class="md-play-btn" type="button" data-highlight-id="${safe(eventId || '')}" aria-label="Play goal highlight">▶️</button>`
      : '';

    if (kind === 'goal'){
      const scorer = `<strong>${safe(scorerName || '')}</strong>`;
      const assist = assistantName ? ` <span class="md-assist">${safe(assistantName)}</span>` : '';
      const names = `<span class="md-names">${scorer}${assist}</span>`;
      if (side === 'home'){
        return `<div class="md-event">${minuteHtml}${ballHtml}${scoreHtml}${names}${playHtml}</div>`;
      }
      return `<div class="md-event">${playHtml}${names}${scoreHtml}${ballHtml}${minuteHtml}</div>`;
    }

    // kind === 'sub'
    const outName = `<strong>${safe(playerOut || '')}</strong>`;
    const inName = playerIn ? ` <span class="md-assist">${safe(playerIn)}</span>` : '';
    const icons = `<span class="md-icons"><span class="md-sub-out" aria-hidden="true">↩</span><span class="md-sub-in" aria-hidden="true">↪</span></span>`;
    const names = `<span class="md-names">${outName}${inName}</span>`;
    if (side === 'home'){
      return `<div class="md-event">${minuteHtml}${icons}${names}</div>`;
    }
    return `<div class="md-event">${names}${icons}${minuteHtml}</div>`;
  }

  function toggleGoalHighlightOverlay(show){
    if (!goalHighlightOverlay) return;
    goalHighlightOverlay.hidden = !show;
    goalHighlightOverlay.classList.toggle('is-visible', !!show);
    goalHighlightOverlay.setAttribute('aria-hidden', show ? 'false' : 'true');
  }

  function isGoalHighlightVisible(){
    return !!(goalHighlightOverlay && !goalHighlightOverlay.hidden && goalHighlightOverlay.classList.contains('is-visible'));
  }

  function stopGoalHighlightPlayback(){
    if (cancelGoalHighlight){
      cancelGoalHighlight();
      cancelGoalHighlight = null;
    }
  }

  function resetGoalHighlightCanvas(){
    if (!goalHighlightCtx) return;
    goalHighlightCtx.clearRect(0, 0, GOAL_HIGHLIGHT_CANVAS.width, GOAL_HIGHLIGHT_CANVAS.height);
    drawGoalHighlightPitch(goalHighlightCtx);
  }

  function setGoalHighlightStatus({ loading, error }){
    if (goalHighlightLoader){
      goalHighlightLoader.hidden = !loading;
    }
    if (goalHighlightError){
      goalHighlightError.hidden = !error;
      goalHighlightError.textContent = error || '';
    }
  }

  function updateGoalHighlightLabels(meta){
    if (!meta) return;
    if (goalHighlightTitleEl){
      const teamName = meta.teamRef === 'away' ? away : home;
      goalHighlightTitleEl.textContent = `${teamName} goal`;
    }
    if (goalHighlightMetaEl){
      const minuteLabel = formatMinuteDisplay(meta.minute || 0, phaseConfig);
      const assistLabel = meta.assistantName ? ` (assist: ${meta.assistantName})` : '';
      const scoreLabel = meta.scoreText ? ` • ${meta.scoreText}` : '';
      goalHighlightMetaEl.textContent = `${minuteLabel} ${meta.scorerName || ''}${assistLabel}${scoreLabel}`.trim();
    }
  }

  function startGoalHighlightPlayback(highlight, meta){
    if (!goalHighlightCtx || !highlight){
      setGoalHighlightStatus({ loading: false, error: 'No highlight available for this goal.' });
      return;
    }
    setGoalHighlightStatus({ loading: false, error: '' });
    resetGoalHighlightCanvas();
    const payload = {
      team: meta && meta.teamRef === 'away' ? 'away' : 'home',
      ballPath: highlight.ballPath || [],
      goal: highlight.goal || null,
      homeLogo: homeLogoEl ? homeLogoEl.src : '',
      awayLogo: awayLogoEl ? awayLogoEl.src : ''
    };
    stopGoalHighlightPlayback();
    cancelGoalHighlight = playGoalHighlight(goalHighlightCtx, payload, ()=>{
      if (!isGoalHighlightVisible() || !activeHighlightEventId){
        return;
      }
      // Small pause before looping to keep the motion readable.
      setTimeout(()=>{
        if (isGoalHighlightVisible() && activeHighlightEventId){
          startGoalHighlightPlayback(highlight, meta);
        }
      }, 300);
    });
  }

  function playGoalHighlightForEvent(eventId){
    if (!goalHighlightOverlay || !goalHighlightCanvas) return;
    const entry = matchDetailsEvents.find(evt=>evt && evt.id === eventId);
    if (!entry || entry.kind !== 'goal') return;
    activeHighlightEventId = eventId;
    activeHighlightMeta = entry.highlight || {
      teamRef: entry.teamRef,
      minute: entry.minute,
      scorerName: entry.scorerName,
      assistantName: entry.assistantName,
      assisted: !!entry.assistantName,
      scoreText: entry.scoreText,
      scorerId: entry.scorerId || null
    };
    activeHighlightItem = null;
    toggleGoalHighlightOverlay(true);
    setGoalHighlightStatus({ loading: true, error: '' });
    resetGoalHighlightCanvas();
    updateGoalHighlightLabels(activeHighlightMeta);
    loadGoalHighlightLibrary()
      .then(()=>{
        const chosen = pickGoalHighlightFromLibrary(activeHighlightMeta);
        activeHighlightItem = chosen;
        if (!chosen){
          setGoalHighlightStatus({ loading: false, error: 'No highlight available for this goal.' });
          return;
        }
        startGoalHighlightPlayback(chosen, activeHighlightMeta);
      })
      .catch(()=>{
        setGoalHighlightStatus({ loading: false, error: 'Unable to load highlight data.' });
      });
  }

  function replayActiveGoalHighlight(){
    if (!activeHighlightEventId){
      return;
    }
    if (activeHighlightItem && activeHighlightMeta){
      startGoalHighlightPlayback(activeHighlightItem, activeHighlightMeta);
      return;
    }
    playGoalHighlightForEvent(activeHighlightEventId);
  }

  function closeGoalHighlightOverlay(){
    toggleGoalHighlightOverlay(false);
    stopGoalHighlightPlayback();
    activeHighlightEventId = null;
    activeHighlightItem = null;
    activeHighlightMeta = null;
  }

  function appendFeedEntry(entry){
    const wrapper = document.createElement('div');
    wrapper.className = 'feed-item';
    wrapper.innerHTML = `<time>${formatMinuteDisplay(entry.minute, phaseConfig)}</time><span>${formatLiveText(entry.key, entry.replacements)}</span>`;
    feedEl.appendChild(wrapper);
  }

  function addFeedItem(key, replacements, minuteOverride){
    const minute = typeof minuteOverride === 'number' ? minuteOverride : feedMinute;
    const entry = {
      key,
      replacements: Object.assign({}, replacements || {}),
      minute
    };
    feedHistory.push(entry);
    appendFeedEntry(entry);
    feedEl.scrollTop = feedEl.scrollHeight;
  }

  function resolveCommentaryForEvent(evt){
    if (!evt) return { key: '', replacements: {} };
    if (evt.commentaryType){
      const key = pickCommentaryKey(evt.commentaryType);
      if (!key) return { key: '', replacements: {} };
      const replacements = Object.assign({}, evt.replacements || {});
      if (evt.teamRef){
        replacements.team = evt.teamRef === 'home' ? home : away;
      }
      if (evt.commentaryType === 'goal'){
        replacements.scorer = evt.scorerName || replacements.scorer || 'A player';
      }
      return { key, replacements };
    }
    return { key: evt.localeKey || '', replacements: evt.replacements || {} };
  }

  function rebuildFeed(){
    const atBottom = Math.abs((feedEl.scrollHeight - feedEl.clientHeight) - feedEl.scrollTop) < 4;
    feedEl.innerHTML = '';
    feedHistory.forEach(appendFeedEntry);
    if (atBottom){
      feedEl.scrollTop = feedEl.scrollHeight;
    }
  }

  if (matchDetailsListEl){
    matchDetailsListEl.addEventListener('click', (evt)=>{
      const btn = evt.target.closest('.md-play-btn');
      if (!btn) return;
      const id = btn.getAttribute('data-highlight-id');
      if (id){
        playGoalHighlightForEvent(id);
      }
    });
  }
  if (goalHighlightReplayBtn){
    goalHighlightReplayBtn.addEventListener('click', ()=>{
      replayActiveGoalHighlight();
    });
  }
  if (goalHighlightCloseBtn){
    goalHighlightCloseBtn.addEventListener('click', closeGoalHighlightOverlay);
  }
  if (goalHighlightBackdrop){
    goalHighlightBackdrop.addEventListener('click', closeGoalHighlightOverlay);
  }
  document.addEventListener('keydown', (evt)=>{
    if (evt.key === 'Escape' && goalHighlightOverlay && !goalHighlightOverlay.hidden){
      closeGoalHighlightOverlay();
    }
  });

  const matchEndMinute = 90 + phaseConfig.firstHalf + phaseConfig.secondHalf;
  const engineCtx = useEloEngine ? createEloEngineContext(EloAPI, payload, home, away, matchEndMinute) : null;
  if (engineCtx){
    stepEngineAndUpdate(engineCtx, 0);
  } else {
    updatePossessionDisplay(currentStats, homePossValue, awayPossValue);
  }

  // ------------------------------
  // Substitutions state + logic
  // ------------------------------
  const subsMade = { home: 0, away: 0 };
  const maxSubsPerTeam = 3;

  function pickWeightedPlayerByRating(players){
    if (!Array.isArray(players) || players.length === 0) return null;
    // Weight by rating (default 70) but keep some randomness.
    const weights = players.map(p=>{
      const r = (p && typeof p.rating === 'number') ? p.rating : 70;
      return Math.max(1, Math.round(r));
    });
    const total = weights.reduce((a,b)=>a+b, 0);
    let roll = Math.random() * total;
    for (let i=0;i<players.length;i++){
      roll -= weights[i];
      if (roll <= 0) return players[i];
    }
    return players[players.length - 1];
  }

  function applySubstitution(teamRef){
    if (teamRef !== 'home' && teamRef !== 'away') return null;
    if (subsMade[teamRef] >= maxSubsPerTeam) return null;
    const lineup = teamRef === 'home' ? payload.homeLineup : payload.awayLineup;
    if (!lineup || !Array.isArray(lineup.xi)) return null;
    const bench = Array.isArray(lineup.bench) ? lineup.bench : [];
    if (!bench.length) return null;

    const normalizePos = (pos)=>(String(pos || '').toUpperCase());
    const outCandidates = lineup.xi.filter(item=>{
      if (!item || !item.player || !item.player.id) return false;
      const pos = normalizePos(item.position);
      return pos !== 'GK';
    });
    if (!outCandidates.length) return null;

    const outSlot = outCandidates[Math.floor(Math.random() * outCandidates.length)];
    const outPlayer = outSlot.player;
    const outPos = normalizePos(outSlot.position || (outPlayer && (outPlayer.primaryPosition || outPlayer.position)));
    if (!outPos || outPos === 'GK') return null;

    const inPool = bench.filter(p=>{
      if (!p || !p.id) return false;
      const benchPos = normalizePos(p.position || p.primaryPosition);
      if (benchPos === 'GK') return false;
      if (benchPos === outPos) return true;
      if (window.MS && typeof MS.canPlayerPlayPosition === 'function'){
        return MS.canPlayerPlayPosition(p, outPos);
      }
      return false;
    });
    if (!inPool.length) return null;

    const inPlayer = pickWeightedPlayerByRating(inPool);
    if (!inPlayer) return null;

    // Replace the XI slot
    lineup.xi = lineup.xi.map(item=>{
      if (!item || item.slotKey !== outSlot.slotKey) return item;
      return Object.assign({}, item, { player: Object.assign({}, inPlayer) });
    });
    lineup.slots = lineup.slots || {};
    lineup.slots[outSlot.slotKey] = inPlayer.id;

    // Bench bookkeeping: remove incoming; do not re-add outgoing (no re-entry)
    lineup.bench = bench.filter(p=>p && p.id !== inPlayer.id);
    lineup.bench.sort((a,b)=>(b.rating||0)-(a.rating||0));
    lineup.benchIds = lineup.bench.map(p=>p.id);

    subsMade[teamRef] += 1;

    return {
      slotKey: outSlot.slotKey,
      outPlayer: Object.assign({}, outPlayer),
      inPlayer: Object.assign({}, inPlayer)
    };
  }

  function syncDerivedSaveStats(){
    currentStats.savesHome = Math.max(0, currentStats.shotsOnTargetAway - awayScore);
    currentStats.savesAway = Math.max(0, currentStats.shotsOnTargetHome - homeScore);
  }

  function scheduleNext(delay){
    if (paused){
      pendingTimeout = null;
      return;
    }
    if (quickSimMode){
      processEvent(true);
      return;
    }
    const speedFactor = fastForward ? 0.25 : 1;
    const nextDelay = delay * speedFactor;
    pendingTimeout = setTimeout(()=>processEvent(), nextDelay);
  }

  function processEvent(skipDelay){
    if (matchCompleted){
      return;
    }
    if (!events.length){
      finalizeMatch().catch(err=>console.warn('Failed to finalize match', err));
      return;
    }
    const evt = events.shift();
    if (!evt){
      scheduleNext(200);
      return;
    }

    if (typeof evt.minute === 'number' && Number.isFinite(evt.minute)){
      feedMinute = evt.minute;
    } else {
      feedMinute = clamp((feedMinute || 0) + 1, 1, matchEndMinute);
    }

    const wasGoalHome = evt.type === 'goal-home';
    const wasGoalAway = evt.type === 'goal-away';
    const wasSubHome = evt.type === 'sub-home';
    const wasSubAway = evt.type === 'sub-away';
    const wasGoal = wasGoalHome || wasGoalAway;
    const wasSub = wasSubHome || wasSubAway;

    // Resolve substitution actors and mutate lineup state before UI/Commentary.
    if (wasSub){
      const teamRef = wasSubHome ? 'home' : 'away';
      const subResult = applySubstitution(teamRef);
      if (subResult){
        evt.playerOutId = subResult.outPlayer.id;
        evt.playerInId = subResult.inPlayer.id;
        evt.replacements = Object.assign({}, evt.replacements || {}, {
          playerOut: subResult.outPlayer.name || 'Player',
          playerIn: subResult.inPlayer.name || 'Player'
        });
        // Match Details timeline (SUB)
        pushMatchDetail({
          type: 'sub',
          teamRef,
          minute: feedMinute,
          playerOutName: subResult.outPlayer.name || 'Player',
          playerInName: subResult.inPlayer.name || 'Player',
          playerOutId: subResult.outPlayer.id || null,
          playerInId: subResult.inPlayer.id || null
        });
        renderFormationCards();
      } else {
        // Nothing to do (no bench / max subs). Suppress commentary.
        evt.commentaryType = null;
      }
    }

    // Resolve goal scorer/assistant BEFORE incrementing score so we can write it to UI/timeline.
    if (wasGoal){
      const teamRef = wasGoalHome ? 'home' : 'away';
      const lineup = teamRef === 'home' ? payload.homeLineup : payload.awayLineup;

      if (!evt.scorerId){
        const scorer = pickGoalScorerFromLineup(lineup);
        evt.scorerId = scorer ? scorer.id : null;
        evt.scorerName = scorer ? scorer.name : 'A player';
      }
      if (!evt.scorerName && evt.scorerId){
        evt.scorerName = (lineup && Array.isArray(lineup.players))
          ? (lineup.players.find(p=>p && p.id === evt.scorerId)?.name || 'A player')
          : 'A player';
      }

      if (!evt.assistantId && !evt.assistantName){
        const assistant = pickGoalAssistantFromLineup(lineup, evt.scorerId);
        evt.assistantId = assistant ? assistant.id : null;
        evt.assistantName = assistant ? assistant.name : '';
      }

      evt.replacements = Object.assign({}, evt.replacements || {}, {
        scorer: evt.scorerName || 'A player'
      });
    }

    // Update score AFTER resolving scorer/assistant.
    if (wasGoalHome){
      homeScore++;
      homeScoreEl.textContent = homeScore;
    }
    if (wasGoalAway){
      awayScore++;
      awayScoreEl.textContent = awayScore;
    }

    // Goal markers + Match Details entry.
    if (wasGoal){
      const teamRef = wasGoalHome ? 'home' : 'away';
      if (evt.scorerId && goalCounts[teamRef]){
        goalCounts[teamRef].set(evt.scorerId, (goalCounts[teamRef].get(evt.scorerId) || 0) + 1);
      }
      bumpLineupGoalMarker(teamRef, evt.scorerId);
      pushMatchDetail({
        type: 'goal',
        teamRef,
        minute: feedMinute,
        scorerName: evt.scorerName || 'A player',
        assistantName: evt.assistantName || '',
        scorerId: evt.scorerId || null,
        assistantId: evt.assistantId || null,
        homeScore,
        awayScore,
        highlight: buildGoalHighlightMeta(teamRef, feedMinute, evt, homeScore, awayScore)
      });
      renderFormationCards();
    }

    clockEl.textContent = formatMinuteDisplay(feedMinute, phaseConfig);
    if (engineCtx){
      stepEngineAndUpdate(engineCtx, feedMinute);
    }
    if (evt.commentaryType === 'halftime'){
      statusKey = 'Half-time';
      syncStatus();
    } else if (evt.commentaryType === 'fulltime'){
      statusKey = 'Full-time';
      syncStatus();
    }
    const commentary = resolveCommentaryForEvent(evt);
    if (commentary.key){
      addFeedItem(commentary.key, commentary.replacements, evt.minute);
    }
    if (wasGoalHome || wasGoalAway){
      addFeedItem('Score update: {home} {homeScore}-{awayScore} {away}.', {
        home,
        away,
        homeScore,
        awayScore
      });
    }
    const momentumTeam = wasGoalHome ? 'home' : wasGoalAway ? 'away' : evt.momentumTeam;
    applyEffects(evt.effects, momentumTeam, evt.type);
    if (skipDelay){
      processEvent(true);
    } else {
      scheduleNext(evt.delay || 1500);
    }
  }

  async function finalizeMatch(){
    if (MATCH_FINALIZED) return;
    MATCH_FINALIZED = true;
    // ---- STATS TRACKING (PRODUCTION) ----
    try {
      fetch("/.netlify/functions/track-event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: (payload.homeIsNationalTeam || payload.awayIsNationalTeam)
            ? "nation_match_simulated"
            : "club_match_simulated",
          homeClub: (payload.homeIsNationalTeam || payload.awayIsNationalTeam) ? null : payload.homeTeam,
          awayClub: (payload.homeIsNationalTeam || payload.awayIsNationalTeam) ? null : payload.awayTeam,
          homeNation: payload.homeIsNationalTeam ? payload.homeTeam : null,
          awayNation: payload.awayIsNationalTeam ? payload.awayTeam : null
        })
      });
    } catch (err) {
      console.warn("Stats tracking failed", err);
    }
    // ---- END STATS TRACKING ----
    if (matchCompleted){
      return;
    }
    // Prevent race conditions where a pending timeout triggers another finalize
    // while the first persistence pass is still running.
    matchCompleted = true;
    if (pendingTimeout){
      try{ clearTimeout(pendingTimeout); }catch(_err){}
      pendingTimeout = null;
    }
    feedMinute = matchEndMinute;
    if (engineCtx){
      stepEngineAndUpdate(engineCtx, matchEndMinute);
    }
    clockEl.textContent = formatMinuteDisplay(feedMinute, phaseConfig);
    statusKey = 'Full-time';
    syncStatus();
    addFeedItem('Final score: {home} {homeScore}-{awayScore} {away}.', {
      home,
      away,
      homeScore,
      awayScore
    }, feedMinute);
    enterPostMatchState();
    persistComplete = false;
    updateExitButtonState();
    persistPromise = (async ()=>{
      try{
        const meta = await persistResult(payload, homeScore, awayScore, currentStats, matchEndMinute) || {};
        if (typeof sfsTrackMatchSimulated === "function") {
          sfsTrackMatchSimulated();
        }
        return meta;
      }catch(err){
        console.warn('Failed to persist result', err);
        return {};
      }
    })();
    let outcomeMeta = {};
    try{
      outcomeMeta = await persistPromise;
    }catch(_err){
      outcomeMeta = {};
    }
    persistComplete = true;
    updateExitButtonState();
    if (exitQueued){
      navigateToReturn();
      return;
    }
    finalShareData = createShareData({
      home,
      away,
      homeScore,
      awayScore,
      payload,
      stats: currentStats,
      outcome: outcomeMeta
    });
    if (shareBtn){
      shareBtn.disabled = false;
    }
    continueRoundSimBatch();
  }

  function continueRoundSimBatch(){
    if (!payload) return;
    if (!payload.batchId && payload.roundBatch && payload.roundBatch.id){
      payload.batchId = payload.roundBatch.id;
    }
    if (!payload.batchId) return;
    const batchId = payload.batchId;

    // IMPORTANT:
    // - Storage writes can fail (quota / blocked storage), leaving an old queue in
    //   localStorage. If we always prefer localStorage, we can mistakenly load a
    //   stale queue and stop the batch early.
    // - First payloads embed the batch (roundBatch). We re-embed the batch on
    //   each hop so the batch can continue even when storage is unavailable.
    let queue = loadRoundSimQueue(batchId);
    if ((!queue || queue.id !== batchId || !Array.isArray(queue.items)) && payload.roundBatch && payload.roundBatch.id === batchId){
      queue = Object.assign({}, payload.roundBatch);
      queue.nextIndex = Number.isFinite(queue.nextIndex) ? queue.nextIndex : 0;
      // Best-effort persistence (can fail under quota).
      saveRoundSimQueue(queue);
    }

    if (!queue || queue.id !== batchId || !Array.isArray(queue.items)){
      clearRoundSimQueue();
      const fallback = determineReturnUrl(payload);
      setTimeout(()=>{
        window.location.href = fallback;
      }, 400);
      return;
    }

    queue.nextIndex = Number.isFinite(queue.nextIndex) ? queue.nextIndex : 0;
    queue.nextIndex += 1;

    if (queue.nextIndex >= queue.items.length){
      clearRoundSimQueue();
      const target = queue.returnUrl || determineReturnUrl(payload);
      setTimeout(()=>{
        window.location.href = target;
      }, 400);
      return;
    }

    // Persist updated pointer (best effort).
    saveRoundSimQueue(queue);

    // Re-embed the batch so subsequent matches can continue even if storage
    // is unavailable.
    const embeddedBatch = {
      id: queue.id,
      items: (queue.items || []).map(item=>Object.assign({}, item)),
      nextIndex: queue.nextIndex,
      returnUrl: queue.returnUrl,
      mode: queue.mode,
      competitionId: queue.competitionId,
      roundLabel: queue.roundLabel
    };

    const nextPayload = Object.assign({}, queue.items[queue.nextIndex], {
      batchId: queue.id,
      autoQuickSim: true,
      roundBatch: embeddedBatch
    });
    setTimeout(()=>{
      MS.goToLiveMatch(nextPayload);
    }, 400);
  }

  function canIncrementStatKey(key){
    if (!statBudget) return true;
    if (NON_BUDGETED_STATS.has(key)) return true;
    if (!Object.prototype.hasOwnProperty.call(statBudget, key)) return true;
    const max = statBudget[key];
    if (typeof max !== 'number') return true;
    return currentStats[key] < max;
  }

  function incrementStat(effect){
    const map = STAT_MAP[effect.kind];
    if (!map) return false;
    const key = map[effect.team];
    if (!key) return false;
    if (!canIncrementStatKey(key)) return false;
    currentStats[key]++;
    return true;
  }

  function applyEffects(effects, momentumTeam, eventType){
    if (engineCtx){
      if (applyCardEffects(effects)){
        renderStats(currentStats, home, away);
      }
      return;
    }
    let changed = false;
    (effects || []).forEach(effect=>{
      if (incrementStat(effect)){
        changed = true;
      }
      const possCfg = POSSESSION_EFFECTS[effect.kind];
      if (possCfg){
        const favoredTeam = possCfg.favor === 'event' ? effect.team : oppositeTeam(effect.team);
        const nextTarget = adjustPossessionTarget(possessionTarget, favoredTeam, possCfg.magnitude);
        if (nextTarget !== possessionTarget){
          possessionTarget = nextTarget;
          changed = true;
        }
      }
    });
    syncDerivedSaveStats();
    if (momentumTeam){
      const nextTarget = adjustPossessionTarget(possessionTarget, momentumTeam, 2);
      if (nextTarget !== possessionTarget){
        possessionTarget = nextTarget;
        changed = true;
      }
    }
    if (eventType === 'goal-home'){
      const nextTarget = adjustPossessionTarget(possessionTarget, 'home', 4);
      if (nextTarget !== possessionTarget){
        possessionTarget = nextTarget;
        changed = true;
      }
    } else if (eventType === 'goal-away'){
      const nextTarget = adjustPossessionTarget(possessionTarget, 'away', 4);
      if (nextTarget !== possessionTarget){
        possessionTarget = nextTarget;
        changed = true;
      }
    }
    if (possessionTarget !== null){
      changed = nudgePossession(possessionTarget, currentStats) || changed;
    }
    if (changed){
      renderStats(currentStats, home, away);
      updatePossessionDisplay(currentStats, homePossValue, awayPossValue);
    } else {
      updatePossessionDisplay(currentStats, homePossValue, awayPossValue);
    }
  }

  function applyCardEffects(effects){
    let changed = false;
    (effects || []).forEach(effect=>{
      if (effect.kind !== 'yellow' && effect.kind !== 'red') return;
      if (incrementStat(effect)){
        changed = true;
      }
    });
    return changed;
  }

  function stepEngineAndUpdate(ctx, minute){
    const statsChanged = stepEloEngineState(ctx, minute, homeScore, awayScore, currentStats);
    syncDerivedSaveStats();
    updatePossessionDisplay(currentStats, homePossValue, awayPossValue);
    if (statsChanged){
      renderStats(currentStats, home, away);
    }
  }

  const pauseBtn = document.getElementById('pauseResumeBtn');
  const fastBtn = document.getElementById('fastForwardBtn');
  const quickBtn = document.getElementById('quickSimBtn');
  const rematchBtn = document.getElementById('rematchBtn');
  const rematchEnabled = payload && payload.mode === 'quick';

  function syncControlLabels(){
    if (pauseBtn){
      pauseBtn.textContent = formatLiveText(paused ? 'Resume' : 'Pause');
    }
    if (fastBtn){
      fastBtn.textContent = formatLiveText(fastForward ? 'Normal Speed' : '4× Speed');
    }
    if (quickBtn){
      quickBtn.textContent = formatLiveText('Quick Sim');
    }
    if (rematchBtn){
      rematchBtn.textContent = formatLiveText('Rematch');
      if (!rematchEnabled){
        rematchBtn.hidden = true;
        rematchBtn.disabled = true;
      }
    }
  }
  syncControlLabels();
  function refreshLocalizedUI(){
    syncStatus();
    syncExitButton();
    syncFormationLabels();
    syncVenue();
    syncControlLabels();
    rebuildFeed();
    renderStats(currentStats, home, away);
    updatePossessionDisplay(currentStats, homePossValue, awayPossValue);
  }
  subscribeToLangChange(()=>{
    refreshLocalizedUI();
  });

  function toggleFastForward(){
    fastForward = !fastForward;
    syncControlLabels();
  }

  function startQuickSim(){
    quickSimMode = true;
    pauseBtn.disabled = true;
    fastBtn.disabled = true;
    quickBtn.disabled = true;
    processEvent(true);
  }

  function enterPostMatchState(){
    matchCompleted = true;
    if (pauseBtn){
      pauseBtn.disabled = true;
      pauseBtn.hidden = true;
    }
    if (fastBtn){
      fastBtn.disabled = true;
      fastBtn.hidden = true;
    }
    if (quickBtn){
      quickBtn.disabled = true;
      quickBtn.hidden = true;
    }
    if (rematchBtn){
      if (!rematchEnabled){
        rematchBtn.hidden = true;
        rematchBtn.disabled = true;
        return;
      }
      rematchBtn.hidden = false;
      rematchBtn.disabled = false;
      rematchBtn.textContent = formatLiveText('Rematch');
    }
  }

  function queueRematch(){
    if (!payload || !payload.homeTeam || !payload.awayTeam){
      return null;
    }
    const rematchPayload = {
      homeTeam: payload.homeTeam,
      awayTeam: payload.awayTeam,
      homeFormation: payload.homeFormation || '',
      awayFormation: payload.awayFormation || '',
      stadium: payload.stadium || ''
    };
    let stored = false;
    if (window.MS && typeof MS.setPendingRematch === 'function'){
      try{
        MS.setPendingRematch(rematchPayload);
        stored = true;
      }catch(err){
        console.warn('Unable to queue rematch via MS', err);
      }
    }
    if (!stored){
      try{
        localStorage.setItem('ms_pending_rematch', JSON.stringify(rematchPayload));
        stored = true;
      }catch(err){}
      try{
        sessionStorage.setItem('ms_pending_rematch', JSON.stringify(rematchPayload));
        stored = true;
      }catch(err){}
      if (!stored){
        console.warn('Unable to persist rematch selection');
      }
    }
    return rematchPayload;
  }

  function handleRematch(){
    if (!rematchEnabled) return;
    queueRematch();
    window.location.href = 'quick_match.html';
  }

  pauseBtn.addEventListener('click', ()=>{
    if (quickSimMode || matchCompleted) return;
    if (paused){
      paused = false;
      syncControlLabels();
      processEvent();
    } else {
      paused = true;
      syncControlLabels();
      if (pendingTimeout){
        clearTimeout(pendingTimeout);
        pendingTimeout = null;
      }
    }
  });

  fastBtn.addEventListener('click', ()=>{
    if (quickSimMode || matchCompleted) return;
    toggleFastForward();
  });

  quickBtn.addEventListener('click', ()=>{
    if (quickSimMode || matchCompleted) return;
    startQuickSim();
  });

  if (rematchBtn){
    rematchBtn.addEventListener('click', handleRematch);
  }

  if (payload && payload.autoQuickSim){
    setTimeout(()=>{
      if (!quickSimMode){
        startQuickSim();
      }
    }, 200);
  }

function createShareData(ctx){
  const outcome = ctx.outcome || {};
  const penalties = ctx.penalties || outcome.penalties || null;
  const competitionLabel = ctx.payload.competitionName
      || (ctx.payload.mode === 'cup' ? 'Cup Match' : ctx.payload.mode === 'league' ? 'League Match' : '');
    const roundLabel = ctx.payload.round || '';
    const summary = roundLabel || competitionLabel || '';
    const dateLabel = new Date().toLocaleDateString(undefined, { dateStyle: 'medium' });
    const data = {
      home: ctx.home,
      away: ctx.away,
      homeScore: ctx.homeScore,
      awayScore: ctx.awayScore,
      homeLogo: ctx.payload.homeLogo,
      awayLogo: ctx.payload.awayLogo,
      homeLogoIsGeneric: !!ctx.payload.homeLogoIsGeneric,
      awayLogoIsGeneric: !!ctx.payload.awayLogoIsGeneric,
      homeIsNationalTeam: !!ctx.payload.homeIsNationalTeam,
      awayIsNationalTeam: !!ctx.payload.awayIsNationalTeam,
      homeKit: ctx.payload.homeKit,
      awayKit: ctx.payload.awayKit,
      competition: competitionLabel,
      round: roundLabel,
      dateLabel,
      summary,
      mode: ctx.payload.mode || 'quick',
      penalties: penalties || null
    };
  if (penalties && Number.isFinite(penalties.home) && Number.isFinite(penalties.away)){
    data.penaltyNote = `PK ${penalties.home}-${penalties.away}`;
  } else {
    data.penaltyNote = '';
  }
  data.metaLine = formatShareMetaLine(data);
  data.text = buildShareText(data);
  data.statPairs = buildShareStatPairs(ctx.stats || currentStats);
  return data;
}

function renderShareStats(rows){
  if (!shareStatsEl) return;
  if (!rows || !rows.length){
    shareStatsEl.innerHTML = '';
    return;
  }
  shareStatsEl.innerHTML = rows.map(row=>{
    const { homePct, awayPct, homeVal, awayVal } = computeStatPercents(row);
    const label = translateLiveKey(row.label, row.label);
    const homeDisplay = formatStatValue(homeVal, row.format);
    const awayDisplay = formatStatValue(awayVal, row.format);
    return `
      <div class="stat-row">
        <div class="stat-value">${homeDisplay}</div>
        <div class="stat-label">
          <span>${label}</span>
          <div class="stat-bar">
            <div class="stat-bar-fill home" style="width:${homePct}%;"></div>
            <div class="stat-bar-fill away" style="width:${awayPct}%;"></div>
          </div>
        </div>
        <div class="stat-value">${awayDisplay}</div>
      </div>
    `;
  }).join('');
}

function formatShareMetaLine(data){
  const parts = [];
  if (data.round) parts.push(data.round);
  return parts.join(' • ');
}

function buildShareText(data){
  const lines = [
    `${data.home} ${data.homeScore}-${data.awayScore} ${data.away}`
  ];
  const meta = data.metaLine || formatShareMetaLine(data);
    if (meta){
      lines.push(meta);
    }
    if (data.penaltyNote){
      lines.push(data.penaltyNote);
    }
    lines.push('#MatchSimulator');
    return lines.join('\n');
  }

  function populateShareOverlay(){
    if (!finalShareData || !shareOverlay) return;
    if (shareTitleEl){
      shareTitleEl.textContent = formatLiveText('Match Result');
    }
    if (shareEyebrowEl){
      shareEyebrowEl.textContent = formatLiveText('SoccerFootballSim - Match Simulator');
    }
    if (shareHomeNameEl) shareHomeNameEl.textContent = finalShareData.home;
    if (shareAwayNameEl) shareAwayNameEl.textContent = finalShareData.away;
    if (shareHomeScoreEl) shareHomeScoreEl.textContent = finalShareData.homeScore;
    if (shareAwayScoreEl) shareAwayScoreEl.textContent = finalShareData.awayScore;
    if (shareMetaEl){
      shareMetaEl.textContent = finalShareData.metaLine || '';
      shareMetaEl.hidden = !finalShareData.metaLine;
    }
    if (shareSummaryEl){
      shareSummaryEl.textContent = finalShareData.summary || '';
      shareSummaryEl.hidden = !finalShareData.summary;
    }
    if (sharePenaltyNoteEl){
      if (finalShareData.penaltyNote){
        sharePenaltyNoteEl.textContent = finalShareData.penaltyNote;
        sharePenaltyNoteEl.hidden = false;
      } else {
        sharePenaltyNoteEl.textContent = '';
        sharePenaltyNoteEl.hidden = true;
      }
    }
    if (shareHomeLogoEl){
      applyLogo(shareHomeLogoEl, finalShareData.homeLogo, finalShareData.home, finalShareData.homeLogoIsGeneric, finalShareData.homeIsNationalTeam);
    }
    if (shareHomeKitEl){
      applyKit(shareHomeKitEl, finalShareData.homeKit, finalShareData.home);
    }
    if (shareAwayLogoEl){
      applyLogo(shareAwayLogoEl, finalShareData.awayLogo, finalShareData.away, finalShareData.awayLogoIsGeneric, finalShareData.awayIsNationalTeam);
    }
    if (shareAwayKitEl){
      applyKit(shareAwayKitEl, finalShareData.awayKit, finalShareData.away);
    }
    renderShareStats(finalShareData.statPairs);
  }

  function openShareOverlay(){
    if (!finalShareData || !shareOverlay) return;
    populateShareOverlay();
    shareOverlay.classList.add('open');
    shareOverlay.setAttribute('aria-hidden', 'false');
  }

  function closeShareOverlay(){
    if (!shareOverlay) return;
    shareOverlay.classList.remove('open');
    shareOverlay.setAttribute('aria-hidden', 'true');
  }

  function handleShareCopy(){
    if (!finalShareData || !shareCopyBtn) return;
    const text = finalShareData.text || buildShareText(finalShareData);
    const original = shareCopyBtn.textContent;
    const notify = (msg)=>{
      shareCopyBtn.textContent = msg;
      setTimeout(()=>{ shareCopyBtn.textContent = original; }, 1200);
    };
    if (navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(()=>notify('Copied!')).catch(()=>notify('Failed'));
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      try{
        document.execCommand('copy');
        notify('Copied!');
      }catch(err){
        notify('Failed');
      }
      document.body.removeChild(textarea);
    }
  }

  function handleNativeShare(){
    if (!finalShareData) return;
    const text = finalShareData.text || buildShareText(finalShareData);
    if (navigator.share){
      navigator.share({
        title: 'SoccerFootballSim - Match Simulator',
        text
      }).catch(()=>{});
    } else {
      handleShareCopy();
    }
  }

  function generateShareImage(data){
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 675;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, '#2563eb');
    gradient.addColorStop(1, '#0f172a');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(15,23,42,0.35)';
    ctx.fillRect(60, 60, canvas.width - 120, canvas.height - 120);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '52px "Inter","Segoe UI",sans-serif';
    ctx.fillText('SoccerFootballSim - Match Simulator', 90, 130);

    ctx.font = '88px "Inter","Segoe UI",sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(data.home, 90, 260);
    ctx.fillText(data.away, 90, 420);

    ctx.textAlign = 'center';
    ctx.font = '120px "Inter","Segoe UI",sans-serif';
    ctx.fillText(`${data.homeScore}`, 670, 270);
    ctx.fillText(`${data.awayScore}`, 670, 420);
    ctx.font = '90px "Inter","Segoe UI",sans-serif';
    ctx.fillText('-', 670, 350);
    ctx.textAlign = 'left';

    ctx.font = '34px "Inter","Segoe UI",sans-serif';
    ctx.fillStyle = '#cbd5f5';
    ctx.fillText(data.metaLine, 90, 520);
    ctx.fillText('#MatchSimulator', 90, 570);
    return canvas.toDataURL('image/png');
  }

  function triggerDownload(url){
    const link = document.createElement('a');
    link.href = url;
    link.download = `match-result-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  function downloadShareCard(){
    if (!finalShareData) return;
    const fallback = ()=>{
      const url = generateShareImage(finalShareData);
      triggerDownload(url);
    };
    if (window.html2canvas && shareCardEl){
      const bodyZoom = parseFloat(getComputedStyle(document.body).zoom) || 1;
      const wrapper = document.createElement('div');
      wrapper.style.position = 'fixed';
      wrapper.style.left = '-99999px';
      wrapper.style.top = '0';
      wrapper.style.zIndex = '-1';
      wrapper.style.zoom = bodyZoom === 0 ? 1 : (1 / bodyZoom);
      const clone = shareCardEl.cloneNode(true);
      clone.style.margin = '0';
      wrapper.appendChild(clone);
      document.body.appendChild(wrapper);
      html2canvas(clone, {
        backgroundColor: getComputedStyle(shareCardEl).backgroundColor || '#eef2ff',
        scale: Math.max(window.devicePixelRatio, 2),
        useCORS: true,
        imageTimeout: 2000
      }).then(canvas=>{
        triggerDownload(canvas.toDataURL('image/png'));
      }).catch(fallback).finally(()=>{
        document.body.removeChild(wrapper);
      });
    } else {
      fallback();
    }
  }

  if (shareBtn){
    shareBtn.addEventListener('click', ()=>{
      if (!finalShareData) return;
      openShareOverlay();
    });
  }
  if (shareCloseBtn){
    shareCloseBtn.addEventListener('click', closeShareOverlay);
  }
  if (shareOverlay){
    shareOverlay.addEventListener('click', evt=>{
      if (evt.target === shareOverlay){
        closeShareOverlay();
      }
    });
  }
  if (shareCopyBtn){
    shareCopyBtn.addEventListener('click', handleShareCopy);
  }
  if (shareNativeBtn){
    shareNativeBtn.addEventListener('click', handleNativeShare);
  }
  if (shareDownloadBtn){
    shareDownloadBtn.addEventListener('click', downloadShareCard);
  }

  processEvent();

})();

function getLiveStatsContainer(){
  if (liveStatsContainer) return liveStatsContainer;
  if (typeof document === 'undefined') return null;
  liveStatsContainer = document.querySelector('.live-stats-scroll');
  return liveStatsContainer;
}

function estimateXG(onTarget, offTarget){
  const safeOn = Number(onTarget) || 0;
  const safeOff = Number(offTarget) || 0;
  return safeOn * 0.34 + safeOff * 0.08;
}

function formatStatValue(value, format){
  if (format === 'percent'){
    return `${Math.round(value)}%`;
  }
  if (format === 'decimal'){
    return (value || 0).toFixed(2);
  }
  return Number.isFinite(value) ? value : 0;
}

function buildLiveStatRows(stats){
  const safeStats = stats || {};
  const possHome = typeof safeStats.possessionHome === 'number' ? safeStats.possessionHome : 50;
  const possAway = 100 - possHome;
  const onTargetHome = Number(safeStats.shotsOnTargetHome) || 0;
  const onTargetAway = Number(safeStats.shotsOnTargetAway) || 0;
  const offHome = Number(safeStats.shotsOffHome) || 0;
  const offAway = Number(safeStats.shotsOffAway) || 0;
  const shotsHome = onTargetHome + offHome;
  const shotsAway = onTargetAway + offAway;
  const xgHome = estimateXG(onTargetHome, offHome);
  const xgAway = estimateXG(onTargetAway, offAway);
  return [
    { key: 'possession', label: 'Ball Possession', home: possHome, away: possAway, format: 'percent', total: 100 },
    { key: 'xg', label: 'xG', home: xgHome, away: xgAway, format: 'decimal' },
    { key: 'shots', label: 'Shots', home: shotsHome, away: shotsAway },
    { key: 'shotsOnTarget', label: 'Shots on Target', home: onTargetHome, away: onTargetAway },
    { key: 'corners', label: 'Corner Kicks', home: Number(safeStats.cornersHome) || 0, away: Number(safeStats.cornersAway) || 0 },
    { key: 'fouls', label: 'Fouls', home: Number(safeStats.foulsHome) || 0, away: Number(safeStats.foulsAway) || 0 }
  ];
}

function buildShareStatPairs(stats){
  return buildLiveStatRows(stats);
}

function computeStatPercents(row){
  const homeVal = Number(row.home) || 0;
  const awayVal = Number(row.away) || 0;
  const total = typeof row.total === 'number' ? row.total : (homeVal + awayVal);
  if (!total || total <= 0){
    return { homePct: 50, awayPct: 50, homeVal, awayVal };
  }
  const homePct = clamp(Math.round((homeVal / total) * 100), 0, 100);
  const awayPct = 100 - homePct;
  return { homePct, awayPct, homeVal, awayVal };
}

function resolveLiveStatCard(key){
  if (liveStatCardMap.has(key)) return liveStatCardMap.get(key);
  const container = getLiveStatsContainer();
  if (!container) return null;
  let card = container.querySelector(`[data-stat="${key}"]`);
  if (!card){
    card = document.createElement('div');
    card.className = 'ls-card';
    card.setAttribute('data-stat', key);
    card.innerHTML = `
      <h4></h4>
      <div class="ls-bar">
        <span class="ls-value home" data-side="home">0</span>
        <div class="stat-bar">
          <div class="stat-bar-fill home" style="width:50%;"></div>
          <div class="stat-bar-fill away" style="width:50%;"></div>
        </div>
        <span class="ls-value away" data-side="away">0</span>
      </div>
    `;
    container.appendChild(card);
  }
  const ref = {
    card,
    title: card.querySelector('h4'),
    homeValue: card.querySelector('[data-side="home"]'),
    awayValue: card.querySelector('[data-side="away"]'),
    homeFill: card.querySelector('.stat-bar-fill.home'),
    awayFill: card.querySelector('.stat-bar-fill.away')
  };
  liveStatCardMap.set(key, ref);
  return ref;
}

function renderLiveStatCards(rows){
  const container = getLiveStatsContainer();
  if (!container || !rows) return;
  rows.forEach(row=>{
    if (!row || !row.key) return;
    const ref = resolveLiveStatCard(row.key);
    if (!ref) return;
    const label = translateLiveKey(row.label, row.label);
    const { homePct, awayPct } = computeStatPercents(row);
    if (ref.title){
      ref.title.textContent = label;
    }
    if (ref.homeValue){
      ref.homeValue.textContent = formatStatValue(row.home, row.format);
    }
    if (ref.awayValue){
      ref.awayValue.textContent = formatStatValue(row.away, row.format);
    }
    if (ref.homeFill){
      ref.homeFill.style.width = `${homePct}%`;
    }
    if (ref.awayFill){
      ref.awayFill.style.width = `${awayPct}%`;
    }
  });
}

function resolveSimSettings(payload){
  if (!payload) return DEFAULT_SIM_SETTINGS;
  const settings = (payload.simSettings && typeof payload.simSettings === 'object') ? payload.simSettings : {};
  const userSettings = (typeof window !== 'undefined' && window.MS && typeof window.MS.getSimSettings === 'function')
    ? (window.MS.getSimSettings() || {})
    : {};
  const merged = Object.assign({}, userSettings, settings);
  return {
    randomness: clamp(Number(merged.randomness ?? DEFAULT_SIM_SETTINGS.randomness), 0.05, 1),
    homeAdvantage: clamp(Number(merged.homeAdvantage ?? DEFAULT_SIM_SETTINGS.homeAdvantage), 0, 160)
  };
}

function generateStats(payload){
  const { randomness, homeAdvantage } = resolveSimSettings(payload);
  const homeRating = payload.homeRating || 1600;
  const awayRating = payload.awayRating || 1600;
  const homeAdvBoost = payload.homeAdvantage ? homeAdvantage : 0;
  // Allow larger gaps to show up in the stat model so heavy favourites dominate
  const strengthDiffRaw = (homeRating + homeAdvBoost - awayRating) / 130;
  const strengthDiff = clamp(strengthDiffRaw, -8, 8);

  const homePossMean = clamp(50 + strengthDiff * 3.4, 25, 72);
  const homePoss = clamp(Math.round(homePossMean + randomBetween(-4, 4) * randomness), 24, 74);
  const awayPoss = 100 - homePoss;

  const totalShotsMean = 24 + randomBetween(-2, 2) * randomness;
  let homeShotMean = clamp(totalShotsMean / 2 + strengthDiff * 0.9, 3, 20);
  let awayShotMean = clamp(totalShotsMean - homeShotMean, 4, 20);
  const homeShots = clamp(Math.round(homeShotMean + randomBetween(-2, 2) * randomness), 3, 22);
  const awayShots = clamp(Math.round(awayShotMean + randomBetween(-2, 2) * randomness), 3, 22);

  let shotsOnTargetHome = clamp(Math.round(homeShots * (0.30 + Math.random() * 0.06 * randomness)), 1, Math.max(1, homeShots - 1));
  let shotsOnTargetAway = clamp(Math.round(awayShots * (0.29 + Math.random() * 0.06 * randomness)), 1, Math.max(1, awayShots - 1));
  const shotsOffHome = Math.max(0, homeShots - shotsOnTargetHome);
  const shotsOffAway = Math.max(0, awayShots - shotsOnTargetAway);

  const baseFouls = 11 + randomBetween(-2, 2) * randomness;
  const foulsHome = clamp(Math.round(baseFouls - strengthDiff * 0.5 + randomBetween(-1, 1) * randomness), 7, 18);
  const foulsAway = clamp(Math.round(baseFouls + strengthDiff * 0.5 + randomBetween(-1, 1) * randomness), 7, 18);

  const cornersHome = clamp(Math.round(homeShots * 0.3 + randomBetween(-1, 1) * randomness), 2, 12);
  const cornersAway = clamp(Math.round(awayShots * 0.28 + randomBetween(-1, 1) * randomness), 1, 11);

  const yellowHome = clamp(Math.round(foulsHome * 0.18 + randomBetween(0, 2) * randomness), 0, 6);
  const yellowAway = clamp(Math.round(foulsAway * 0.18 + randomBetween(0, 2) * randomness), 0, 6);
  const redProb = 0.08 * randomness;
  const redHome = Math.random() < redProb ? 1 : 0;
  const redAway = Math.random() < redProb ? 1 : 0;

  return {
    possessionHome: homePoss,
    possessionAway: awayPoss,
    shotsOnTargetHome,
    shotsOnTargetAway,
    shotsOffHome,
    shotsOffAway,
    foulsHome,
    foulsAway,
    cornersHome,
    cornersAway,
    offsidesHome: boundedRandom(0, 3, strengthDiff),
    offsidesAway: boundedRandom(0, 3, -strengthDiff),
    yellowHome,
    yellowAway,
    redHome,
    redAway,
    savesHome: Math.max(0, Math.round(shotsOnTargetAway * 0.42)),
    savesAway: Math.max(0, Math.round(shotsOnTargetHome * 0.42))
  };
}

function createInitialStats(){
  return {
    possessionHome: 50,
    possessionAway: 50,
    shotsOnTargetHome: 0,
    shotsOnTargetAway: 0,
    shotsOffHome: 0,
    shotsOffAway: 0,
    foulsHome: 0,
    foulsAway: 0,
    cornersHome: 0,
    cornersAway: 0,
    offsidesHome: 0,
    offsidesAway: 0,
    yellowHome: 0,
    yellowAway: 0,
    redHome: 0,
    redAway: 0,
    savesHome: 0,
    savesAway: 0
  };
}

function renderStats(stats, home, away){
  const table = document.getElementById('statsTable');
  const rows = [
    { key: 'Shots', homeVal: (stats.shotsOnTargetHome + stats.shotsOffHome), awayVal: (stats.shotsOnTargetAway + stats.shotsOffAway) },
    { key: 'Shots On Target', homeVal: stats.shotsOnTargetHome, awayVal: stats.shotsOnTargetAway },
    { key: 'Shots Off Target', homeVal: stats.shotsOffHome, awayVal: stats.shotsOffAway },
    { key: 'Fouls', homeVal: stats.foulsHome, awayVal: stats.foulsAway },
    { key: 'Corner Kicks', homeVal: stats.cornersHome, awayVal: stats.cornersAway }
  ];
  table.innerHTML = rows.map(row=>{
    const label = translateLiveKey(row.key);
    const homeVal = row.homeVal;
    const awayVal = row.awayVal;
    const total = homeVal + awayVal;
    const homePct = total ? Math.round((homeVal / total) * 100) : 50;
    const awayPct = 100 - homePct;
    const homeClass = homeVal > awayVal ? 'stat-value leading' : 'stat-value';
    const awayClass = awayVal > homeVal ? 'stat-value leading' : 'stat-value';
    return `
      <div class="stat-row">
        <div class="${homeClass}">${homeVal}</div>
        <div class="stat-label">
          <span>${label}</span>
          <div class="stat-bar">
            <div class="stat-bar-fill home" style="width:${homePct}%;"></div>
            <div class="stat-bar-fill away" style="width:${awayPct}%;"></div>
          </div>
        </div>
        <div class="${awayClass}">${awayVal}</div>
      </div>
    `;
  }).join('');
  renderLiveStatCards(buildLiveStatRows(stats));
}

function updatePossessionDisplay(stats, homeLabel, awayLabel){
  homeLabel.textContent = `${stats.possessionHome}%`;
  awayLabel.textContent = `${stats.possessionAway}%`;
}

function nudgePossession(targetValue, current){
  if (current.possessionHome === targetValue) return false;
  const step = randomBetween(1, 3);
  if (current.possessionHome < targetValue){
    current.possessionHome = clamp(current.possessionHome + step, 0, 100);
  } else {
    current.possessionHome = clamp(current.possessionHome - step, 0, 100);
  }
  current.possessionAway = 100 - current.possessionHome;
  return true;
}

function oppositeTeam(team){
  return team === 'home' ? 'away' : team === 'away' ? 'home' : null;
}

function adjustPossessionTarget(currentTarget, team, magnitude){
  if (!team || magnitude <= 0) return currentTarget;
  const direction = team === 'home' ? 1 : team === 'away' ? -1 : 0;
  if (direction === 0) return currentTarget;
  const delta = randomBetween(1, magnitude) * direction;
  const updated = clamp(Math.round(currentTarget + delta), 30, 70);
  return updated;
}

function createEloEngineContext(api, payload, homeName, awayName, totalMinutes){
  if (!api) return null;
  const homeAdvElo = computeHomeAdvantageElo(payload);
  const tracker = api.makePossessionTracker();
  const homeStyle = typeof payload.homeStyle === 'object' && payload.homeStyle ? payload.homeStyle : {};
  const awayStyle = typeof payload.awayStyle === 'object' && payload.awayStyle ? payload.awayStyle : {};
  const homeModel = {
    name: homeName,
    elo: payload.homeRating || 1600,
    tactic: payload.homeTactic || payload.homeFormation || 'Default',
    style: homeStyle,
    isHome: true,
    goals: 0
  };
  const awayModel = {
    name: awayName,
    elo: payload.awayRating || 1600,
    tactic: payload.awayTactic || payload.awayFormation || 'Default',
    style: awayStyle,
    isHome: false,
    goals: 0
  };
  return {
    api,
    tracker,
    home: homeModel,
    away: awayModel,
    trackerMinute: 0,
    nextStatMinute: 5,
    totalMinutes,
    isNeutral: !payload.homeAdvantage,
    homeAdvElo,
    lastSnapshot: tracker.snapshot()
  };
}

function stepEloEngineState(ctx, minute, homeGoals, awayGoals, stats){
  if (!ctx) return false;
  ctx.home.goals = homeGoals;
  ctx.away.goals = awayGoals;
  const targetMinute = Math.max(0, Math.min(ctx.totalMinutes, Math.floor(minute)));
  let statsChanged = false;
  const processPhaseStats = ()=>{
    while (ctx.nextStatMinute <= ctx.trackerMinute && ctx.nextStatMinute <= ctx.totalMinutes){
      const snap = ctx.tracker.snapshot();
      const phaseStats = ctx.api.computePhaseStats(snap, {
        minute: ctx.nextStatMinute,
        totalMinutes: ctx.totalMinutes,
        home: ctx.home,
        away: ctx.away
      });
      if (applyEnginePhaseStats(phaseStats, stats, homeGoals, awayGoals)){
        statsChanged = true;
      }
      ctx.nextStatMinute += 5;
    }
  };
  while (ctx.trackerMinute < targetMinute){
    ctx.trackerMinute += 1;
    ctx.lastSnapshot = ctx.tracker.step({
      minute: ctx.trackerMinute,
      home: ctx.home,
      away: ctx.away,
      isNeutral: ctx.isNeutral,
      homeAdvElo: ctx.homeAdvElo,
      stepSeconds: 60
    });
    processPhaseStats();
  }
  processPhaseStats();
  if (ctx.lastSnapshot){
    stats.possessionHome = Math.round(ctx.lastSnapshot.home * 100);
    stats.possessionAway = 100 - stats.possessionHome;
  }
  return statsChanged;
}

function applyEnginePhaseStats(phaseStats, stats, homeGoals, awayGoals){
  if (!phaseStats) return false;
  let changed = false;
  const homeShots = splitShots(phaseStats.shots && phaseStats.shots.home);
  const awayShots = splitShots(phaseStats.shots && phaseStats.shots.away);
  if (homeShots.on){
    stats.shotsOnTargetHome += homeShots.on;
    changed = true;
  }
  if (homeShots.off){
    stats.shotsOffHome += homeShots.off;
    changed = true;
  }
  if (awayShots.on){
    stats.shotsOnTargetAway += awayShots.on;
    changed = true;
  }
  if (awayShots.off){
    stats.shotsOffAway += awayShots.off;
    changed = true;
  }
  const homeCorners = Math.max(0, Math.round((phaseStats.corners && phaseStats.corners.home) || 0));
  const awayCorners = Math.max(0, Math.round((phaseStats.corners && phaseStats.corners.away) || 0));
  if (homeCorners){
    stats.cornersHome += homeCorners;
    changed = true;
  }
  if (awayCorners){
    stats.cornersAway += awayCorners;
    changed = true;
  }
  const homeFouls = Math.max(0, Math.round((phaseStats.fouls && phaseStats.fouls.home) || 0));
  const awayFouls = Math.max(0, Math.round((phaseStats.fouls && phaseStats.fouls.away) || 0));
  if (homeFouls){
    stats.foulsHome += homeFouls;
    changed = true;
  }
  if (awayFouls){
    stats.foulsAway += awayFouls;
    changed = true;
  }
  const homeOffsides = Math.max(0, Math.round((phaseStats.offsides && phaseStats.offsides.home) || 0));
  const awayOffsides = Math.max(0, Math.round((phaseStats.offsides && phaseStats.offsides.away) || 0));
  if (homeOffsides){
    stats.offsidesHome += homeOffsides;
    changed = true;
  }
  if (awayOffsides){
    stats.offsidesAway += awayOffsides;
    changed = true;
  }
  const homeYellows = Math.max(0, Math.round((phaseStats.yellows && phaseStats.yellows.home) || 0));
  const awayYellows = Math.max(0, Math.round((phaseStats.yellows && phaseStats.yellows.away) || 0));
  if (homeYellows){
    stats.yellowHome += homeYellows;
    changed = true;
  }
  if (awayYellows){
    stats.yellowAway += awayYellows;
    changed = true;
  }
  const homeReds = Math.max(0, Math.round((phaseStats.reds && phaseStats.reds.home) || 0));
  const awayReds = Math.max(0, Math.round((phaseStats.reds && phaseStats.reds.away) || 0));
  if (homeReds){
    stats.redHome += homeReds;
    changed = true;
  }
  if (awayReds){
    stats.redAway += awayReds;
    changed = true;
  }
  const nextSavesHome = Math.max(0, stats.shotsOnTargetAway - awayGoals);
  const nextSavesAway = Math.max(0, stats.shotsOnTargetHome - homeGoals);
  if (nextSavesHome !== stats.savesHome){
    stats.savesHome = nextSavesHome;
    changed = true;
  }
  if (nextSavesAway !== stats.savesAway){
    stats.savesAway = nextSavesAway;
    changed = true;
  }
  return changed;
}

function splitShots(total){
  const shots = Math.max(0, Math.round(total || 0));
  if (!shots) return { on: 0, off: 0 };
  const accuracy = 0.30 + Math.random() * 0.06;
  let on = 0;
  for (let i = 0; i < shots; i++){
    if (Math.random() < accuracy){
      on++;
    }
  }
  on = Math.min(on, shots);
  return { on, off: shots - on };
}

function resolveMomentumTeam(momentum, teamPick, homeFavored){
  if (!momentum){
    return teamPick || null;
  }
  if (momentum === 'opponent'){
    return oppositeTeam(teamPick);
  }
  if (momentum === 'favored'){
    return homeFavored ? 'home' : 'away';
  }
  if (momentum === 'underdog'){
    return homeFavored ? 'away' : 'home';
  }
  if (momentum === 'random'){
    return Math.random() > 0.5 ? 'home' : 'away';
  }
  if (momentum === 'home' || momentum === 'away'){
    return momentum;
  }
  return teamPick || null;
}

function buildEventQueue(home, away, payload, statPlan){
  const plan = statPlan || generateStats(payload);
  const firstStop = randomBetween(1, 4);
  const secondStop = randomBetween(2, 6);
  const totalMinutes = 90 + firstStop + secondStop;

  const goalPlan = planGoalCounts(payload);
  const events = [];

  function addEvents(count, factory){
    const n = Math.max(0, Number(count) || 0);
    for (let i = 0; i < n; i++){
      events.push(factory());
    }
  }

  const homeOnTargetPlan = Math.max(plan.shotsOnTargetHome || 1, (goalPlan.home || 0) + 1);
  const awayOnTargetPlan = Math.max(plan.shotsOnTargetAway || 1, (goalPlan.away || 0) + 1);

  addEvents(plan.shotsOffHome || 0, ()=>createShotMissEvent('home'));
  addEvents(plan.shotsOffAway || 0, ()=>createShotMissEvent('away'));

  addEvents(Math.max(0, homeOnTargetPlan - (goalPlan.home || 0)), ()=>createShotSavedEvent('home'));
  addEvents(Math.max(0, awayOnTargetPlan - (goalPlan.away || 0)), ()=>createShotSavedEvent('away'));

  addEvents(plan.cornersHome || 0, ()=>createCornerEvent('home'));
  addEvents(plan.cornersAway || 0, ()=>createCornerEvent('away'));

  addEvents(plan.foulsHome || 0, ()=>createFoulEvent('home'));
  addEvents(plan.foulsAway || 0, ()=>createFoulEvent('away'));

  let playEvents = shuffleArray(events);
  insertGoalEvents(playEvents, 'home', goalPlan.home || 0, payload);
  insertGoalEvents(playEvents, 'away', goalPlan.away || 0, payload);

  // Substitutions (bench-driven, resolved at process time)
  try{
    const homeBenchCount = payload && payload.homeLineup && Array.isArray(payload.homeLineup.bench)
      ? payload.homeLineup.bench.length : 0;
    const awayBenchCount = payload && payload.awayLineup && Array.isArray(payload.awayLineup.bench)
      ? payload.awayLineup.bench.length : 0;

    const MAX_SUBS = 3;
    const plannedHomeSubs = homeBenchCount ? randomBetween(1, Math.min(MAX_SUBS, homeBenchCount)) : 0;
    const plannedAwaySubs = awayBenchCount ? randomBetween(1, Math.min(MAX_SUBS, awayBenchCount)) : 0;

    const subMinStart = 55;
    const subMinEnd = Math.min(88, totalMinutes - 1);

    function uniqueMinutes(count){
      const set = new Set();
      const cap = Math.max(0, count || 0);
      let guard = 0;
      while (set.size < cap && guard++ < 100){
        set.add(randomBetween(subMinStart, subMinEnd));
      }
      return Array.from(set).sort((a,b)=>a-b);
    }

    uniqueMinutes(plannedHomeSubs).forEach(min=>playEvents.push(createSubstitutionEvent('home', min)));
    uniqueMinutes(plannedAwaySubs).forEach(min=>playEvents.push(createSubstitutionEvent('away', min)));
  } catch (e){ /* ignore */ }

  playEvents.unshift(createKickoffEvent());
  playEvents.push(createHalftimeEvent(firstStop));
  playEvents.push(createFulltimeEvent(totalMinutes));

  const ordered = assignChronologicalMinutes(playEvents, firstStop, secondStop);
  return { events: ordered, phases: { firstHalf: firstStop, secondHalf: secondStop } };
}

function poissonSample(lambda){
  const safeLambda = Math.max(lambda, 0.05);
  const L = Math.exp(-safeLambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= Math.random();
  } while (p > L);
  return Math.max(0, k - 1);
}

function planGoalCounts(payload){
  const EloAPI = (typeof window !== 'undefined' && window.EloSim) ? window.EloSim : null;
  const Elo = EloAPI && EloAPI.EloEngine ? EloAPI.EloEngine : null;

  const eloHome = Number(payload.homeRating || 1600);
  const eloAway = Number(payload.awayRating || 1600);
  const isNeutral = !payload.homeAdvantage;
  const simSettings = resolveSimSettings(payload);
  const randomness = clamp(simSettings.randomness, 0.05, 1);
  const advFromPayload = computeHomeAdvantageElo(payload);
  const HADV = Number.isFinite(simSettings.homeAdvantage) ? simSettings.homeAdvantage : advFromPayload;

  // Expected score from Elo (includes home advantage when not neutral)
  const expH = (Elo && typeof Elo.expectedScore === 'function')
    ? Elo.expectedScore(eloHome, eloAway, HADV, isNeutral)
    : (1 / (1 + Math.pow(10, (eloAway - (eloHome + (isNeutral ? 0 : HADV))) / 400)));

  // Base total goals (modulated by randomness)
  const baseTotal = 2.65 + (Math.random() - 0.5) * (0.45 * randomness + 0.05);

  // Stronger skew when randomness is low; more chaos when high
  const skew = 1 + (1 - randomness) * 0.8;
  const spread = expH - 0.5;
  const weightedSpread = spread * (1 + Math.abs(spread) * (2 * skew));
  const tilt = Math.min(0.45, Math.abs(spread) * 1.5);
  const minShare = 0.5 - tilt;
  const maxShare = 0.5 + tilt;
  const shareHome = clamp(0.5 + weightedSpread, minShare, maxShare);

  let muHome = Math.max(0.1, baseTotal * shareHome + (isNeutral ? 0 : 0.04));
  let muAway = Math.max(0.1, baseTotal - muHome);

  // Small lean toward the favourite that fades as randomness increases
  const lean = (expH - 0.5) * (0.75 - 0.45 * randomness);
  if (lean){
    muHome = clamp(muHome + lean, 0.1, 5.5);
    muAway = clamp(baseTotal - muHome, 0.1, 5.0);
  }

  return {
    home: clamp(poissonSample(muHome), 0, 8),
    away: clamp(poissonSample(muAway), 0, 8)
  };
}

function assignChronologicalMinutes(events, firstStop, secondStop){
  const totalMinutes = 90 + firstStop + secondStop;
  const mapped = events.map((evt, idx)=>Object.assign({}, evt, { minute: evt.minute || 0, _order: evt._order ?? idx }));
  mapped.forEach((evt, idx)=>{
    if (typeof evt.fixedMinute === 'number'){
      evt.minute = evt.fixedMinute;
      return;
    }
    const fraction = idx / Math.max(mapped.length - 1, 1);
    const minuteEstimate = Math.round(fraction * totalMinutes);
    evt.minute = clamp(Math.max(1, minuteEstimate), 1, totalMinutes);
  });
  if (mapped.length){
    mapped[0].minute = Math.max(1, mapped[0].minute);
    mapped[mapped.length - 1].minute = totalMinutes;
  }
  mapped.sort((a, b)=>{
    if (a.minute === b.minute){
      return (a._order || 0) - (b._order || 0);
    }
    return a.minute - b.minute;
  });
  for (let i = 1; i < mapped.length; i++){
    if (mapped[i].minute <= mapped[i - 1].minute){
      mapped[i].minute = Math.min(totalMinutes, mapped[i - 1].minute + 1);
    }
  }
  return mapped;
}

function normalizeKoTieLabel(label){
  return (label || '').replace(/\s*•\s*Leg\s*\d+\s*$/i, '').trim().toLowerCase();
}

function loadKoResultMapSafe(){
  if (typeof localStorage === 'undefined') return {};
  try{
    const raw = localStorage.getItem('MS_UCL_KO_RESULTS') || (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('MS_UCL_KO_RESULTS') : null);
    return raw ? JSON.parse(raw) : {};
  }catch(err){
    return {};
  }
}

function shouldGenerateChampionsLeaguePenalties(payload, homeScore, awayScore){
  if (!payload || payload.mode !== 'champions_league_knockout') return false;

  const roundLabel = typeof payload.round === 'string' ? payload.round : '';
  const isFinal = /final/i.test(roundLabel);
  const legMatch = roundLabel.match(/leg\s*(\d+)/i);
  const legNumber = legMatch ? parseInt(legMatch[1], 10) : null;

  // Single-leg final: only if the match itself is a draw
  if (isFinal && (!legNumber || legNumber === 1)){
    return homeScore === awayScore;
  }

  // Only evaluate multi-leg ties on the deciding leg
  if (!legNumber || legNumber === 1) return false;

  const tieLabel = normalizeKoTieLabel(roundLabel);
  if (!tieLabel) return false;

  const koMap = loadKoResultMapSafe();
  let otherLeg = null;
  Object.values(koMap || {}).forEach(entry=>{
    if (!entry || !entry.roundLabel) return;
    const entryTie = normalizeKoTieLabel(entry.roundLabel);
    if (entryTie !== tieLabel) return;
    const entryLegMatch = entry.roundLabel.match(/leg\s*(\d+)/i);
    const entryLeg = entryLegMatch ? parseInt(entryLegMatch[1], 10) : null;
    if (entryLeg && entryLeg !== legNumber){
      otherLeg = entry;
    }
  });
  if (!otherLeg) return false;

  const homePrev = namesMatch(otherLeg.homeTeam, payload.homeTeam) ? Number(otherLeg.homeScore || 0)
    : namesMatch(otherLeg.awayTeam, payload.homeTeam) ? Number(otherLeg.awayScore || 0)
    : 0;
  const awayPrev = namesMatch(otherLeg.homeTeam, payload.awayTeam) ? Number(otherLeg.homeScore || 0)
    : namesMatch(otherLeg.awayTeam, payload.awayTeam) ? Number(otherLeg.awayScore || 0)
    : 0;
  const aggHome = homePrev + Number(homeScore || 0);
  const aggAway = awayPrev + Number(awayScore || 0);
  return aggHome === aggAway;
}

function persistCupAndLeagueFixture(result, userOverride) {
  const user = userOverride || MS.getCurrentUser();
  if (!user) return;

  // --- CUPS ---
  if (user.createdCups) {
    for (const cup of user.createdCups) {
      if (cup.name !== result.competition) continue;

      for (const group of cup.groups || []) {
        for (const fixture of group.matches || []) {
          if (
            fixture.homeTeam === result.homeTeam &&
            fixture.awayTeam === result.awayTeam &&
            fixture.round === result.round
          ) {
            fixture.homeScore = result.homeScore;
            fixture.awayScore = result.awayScore;
            fixture.finished = true;
            fixture.played = true;
            MS.saveUser(user);
            console.log("[SAVE] Cup fixture persisted");
            return;
          }
        }
      }
    }
  }

  // --- LEAGUES ---
  if (user.createdLeagues) {
    for (const league of user.createdLeagues) {
      if (league.name !== result.competition) continue;

      for (const fixture of league.fixtures || []) {
        if (
          fixture.homeTeam === result.homeTeam &&
          fixture.awayTeam === result.awayTeam &&
          fixture.round === result.round
        ) {
          fixture.homeScore = result.homeScore;
          fixture.awayScore = result.awayScore;
          fixture.finished = true;
          fixture.played = true;
          MS.saveUser(user);
          console.log("[SAVE] League fixture persisted");
          return;
        }
      }
    }
  }
}

function waitForUserHydration(timeoutMs = 2000){
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function'){
    return Promise.resolve();
  }
  return new Promise(resolve=>{
    let done = false;
    const finish = ()=>{
      if (done) return;
      done = true;
      resolve();
    };
    const timer = setTimeout(finish, timeoutMs);
    const handler = ()=>{
      try{ window.removeEventListener('ms:user-updated', handler); }catch(_err){}
      try{ clearTimeout(timer); }catch(_err){}
      finish();
    };
    try{
      window.addEventListener('ms:user-updated', handler, { once:true });
    }catch(err){
      finish();
    }
  });
}

function readStoredUser(storage){
  if (!storage) return null;
  try{
    const raw = storage.getItem('ms_user');
    return raw ? JSON.parse(raw) : null;
  }catch(err){
    return null;
  }
}

function isUserStub(user){
  return !!(user && user.__cacheStub);
}

function getBestStoredUser(){
  const fromSession = readStoredUser(typeof sessionStorage !== 'undefined' ? sessionStorage : null);
  const fromLocal = readStoredUser(typeof localStorage !== 'undefined' ? localStorage : null);
  if (fromSession && !isUserStub(fromSession)) return fromSession;
  if (fromLocal && !isUserStub(fromLocal)) return fromLocal;
  return fromSession || fromLocal || null;
}

async function getHydratedUser(){
  if (typeof MS === 'undefined' || !MS || typeof MS.getCurrentUser !== 'function'){
    return null;
  }
  let u = MS.getCurrentUser();
  const stored = getBestStoredUser();
  if (!u) return stored;
  if (!isUserStub(u)) return u;
  if (stored && !isUserStub(stored)) return stored;
  if (typeof MS.isUserHydrated === 'function' && !MS.isUserHydrated()){
    await waitForUserHydration();
    u = MS.getCurrentUser();
    if (u && !isUserStub(u)) return u;
    const storedAfter = getBestStoredUser();
    if (storedAfter && !isUserStub(storedAfter)) return storedAfter;
  }
  return u || stored || null;
}

async function persistResult(payload, homeScore, awayScore, stats, endMinute){
  const storedPayload = (typeof MS !== 'undefined' && typeof MS.consumeLiveMatchPayload === 'function')
    ? MS.consumeLiveMatchPayload()
    : (typeof MS !== 'undefined' && typeof MS.getLiveMatchPayload === 'function')
      ? MS.getLiveMatchPayload()
      : null;
  payload = storedPayload || payload || null;
  if (!payload){
    console.warn('Unable to store generic result (missing payload)');
    return null;
  }
  const finalEndMinute = Number.isFinite(endMinute) ? endMinute : 90;
  const persistMeta = { penalties: (stats && stats.penalties) || null };
  const today = new Date().toISOString().slice(0,10);
  const statsSummary = summarizeStats(stats);
  const isChampionsLeague = payload.mode === 'champions_league' || payload.mode === 'champions_league_knockout';
  if (isChampionsLeague){
    try{
      const needsPenalties = shouldGenerateChampionsLeaguePenalties(payload, homeScore, awayScore);
      if (!needsPenalties){
        persistMeta.penalties = null;
      } else if (!persistMeta.penalties){
        const randomWinner = Math.random() < 0.5 ? payload.homeTeam : payload.awayTeam;
        persistMeta.penalties = generatePenaltyScore(payload.homeTeam, payload.awayTeam, randomWinner);
      }
      const roundLabel = typeof payload.round === 'string' ? payload.round : '';
      const mdMatch = roundLabel.match(/matchday\s*(\d+)/i);
      const isLeaguePhase = Boolean(mdMatch);
      const matchdayValue = mdMatch ? mdMatch[1] : null;
      const resultKey = isLeaguePhase
        ? `${matchdayValue || roundLabel || ''}::${payload.homeTeam}::${payload.awayTeam}`
        : `KO::${roundLabel || 'Knockout'}::${payload.homeTeam}::${payload.awayTeam}`;
      const lastKey = isLeaguePhase ? 'MS_UCL_LAST_RESULT' : 'MS_UCL_LAST_KO_RESULT';
      const mapKey = isLeaguePhase ? 'MS_UCL_RESULTS' : 'MS_UCL_KO_RESULTS';
      const data = {
        homeTeam: payload.homeTeam,
        awayTeam: payload.awayTeam,
        homeScore,
        awayScore,
        matchday: isLeaguePhase ? matchdayValue : null,
        roundLabel: roundLabel || null,
        homeLogo: payload.homeLogo,
        awayLogo: payload.awayLogo,
        homeKit: payload.homeKit,
        awayKit: payload.awayKit,
        stats: statsSummary,
        penalties: persistMeta.penalties || null,
        ts: Date.now()
      };
      const serialized = JSON.stringify(data);
      localStorage.setItem(lastKey, serialized);
      try{
        sessionStorage.setItem(lastKey, serialized);
      }catch(err){}
      // Persist per-fixture result map to block rematches + show scores
      try{
        const rawMap = localStorage.getItem(mapKey) || sessionStorage.getItem(mapKey);
        const map = rawMap ? JSON.parse(rawMap) : {};
        map[resultKey] = data;
        const mapSerialized = JSON.stringify(map);
        localStorage.setItem(mapKey, mapSerialized);
        try{ sessionStorage.setItem(mapKey, mapSerialized); }catch(err){}
      }catch(err){}
    }catch(err){}
    // Fall through so generic history caches update the team page.
  }
  if (payload.mode === 'quick' && window.MS && typeof MS.rememberQuickMatch === 'function'){
    MS.rememberQuickMatch({
      homeTeam: payload.homeTeam,
      awayTeam: payload.awayTeam,
      homeScore,
      awayScore,
      date: today
    });
  }
  // Store a lightweight, mode-agnostic snapshot so external pages (e.g., Premier League) can ingest results.
  try{
    const genericKey = 'MS_GENERIC_RESULTS';
    const entry = {
      ts: Date.now(),
      homeScore,
      awayScore,
      penalties: persistMeta.penalties || null,
      stats: statsSummary,
      // Keep a lightweight but rich snapshot so other pages can hydrate details
      // without waiting for the user profile to sync.
      details: {
        endMinute: finalEndMinute,
        timeline: Array.isArray(matchDetailsEvents) ? matchDetailsEvents.slice() : [],
        startLineups: startingLineupsSnapshot
      },
      payload: {
        mode: payload.mode || '',
        competitionName: payload.competitionName || '',
        round: payload.round || '',
        roundLabel: payload.round || '',
        homeTeam: payload.homeTeam,
        awayTeam: payload.awayTeam,
        returnUrl: payload.returnUrl || ''
      }
    };
    const readList = (store)=>{
      try{
        const raw = store ? store.getItem(genericKey) : null;
        return raw ? JSON.parse(raw) : [];
      }catch(err){
        return [];
      }
    };
    const merged = [...readList(localStorage), ...readList(sessionStorage)];
    const seen = new Set();
    const list = merged.filter(item=>{
      if (!item) return false;
      const key = `${item.ts || ''}_${(item.payload && item.payload.homeTeam) || ''}_${(item.payload && item.payload.awayTeam) || ''}_${item.homeScore || ''}_${item.awayScore || ''}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    list.push(entry);
    const serialized = JSON.stringify(list.slice(-100));
    let stored = false;
    try{
      localStorage.setItem(genericKey, serialized);
      stored = true;
    }catch(err){}
    try{
      sessionStorage.setItem(genericKey, serialized);
      stored = true;
    }catch(err){}
    if (!stored){
      console.warn('Unable to store generic result');
    }
  }catch(err){
    console.warn('Unable to store generic result', err);
  }
  try{
    let u = await getHydratedUser();
    if (!u && MS && typeof MS.saveUser === 'function'){
      // Create a lightweight local guest profile so match history + team pages work
      // even when the player is not signed in (applies to *all* modes).
      u = {
        uid: 'guest',
        userType: 'guest',
        matchHistory: [],
        createdCups: [],
        createdLeagues: [],
      customTeams: []
    };
    MS.saveUser(u);
  }
  if (!u) return persistMeta;
  const leagueId = payload && (payload.leagueId || (payload.mode === 'league' ? payload.competitionId : ''));
  const statsSummary = summarizeStats(stats);
  const details = {
    endMinute: finalEndMinute,
    timeline: Array.isArray(matchDetailsEvents) ? matchDetailsEvents.slice() : [],
    startLineups: startingLineupsSnapshot,
      endLineups: {
        home: snapshotLineupForPersist(payload.homeLineup),
        away: snapshotLineupForPersist(payload.awayLineup)
      }
    };

    const result = recordMatchHistory(u, payload, homeScore, awayScore, stats, details);
    persistCupAndLeagueFixture(result, u);
    cacheLastMatchEntry(result);
    cacheTeamMatchEntry(result);
    if (payload.mode === 'quick'){
      safeSaveUser(u);
      return persistMeta;
    }
    const listName = payload.mode === 'cup' ? 'createdCups' : 'createdLeagues';
    const competitions = Array.isArray(u[listName]) ? u[listName] : [];
    if (!Array.isArray(u[listName])){
      u[listName] = competitions;
    }
    // NOTE: League fixtures + standings are updated through the shared competition
    // update flow below (updateFixtureMatch + updateStandings). We intentionally do
    // not pre-write fixture results here because that can cause `previousScore` to
    // match the current score and cancel out the standings update.
    if (payload.mode === 'league'){
      if (!leagueId){
        console.warn('No leagueId — skipping league persistence');
        safeSaveUser(u);
        return persistMeta;
      }
      if (!payload.competitionId){
        payload.competitionId = leagueId;
      }
    }
    let comp = competitions.find(c => c && c.id === payload.competitionId);
    if (!comp && payload && payload.homeTeam && payload.awayTeam){
      // Fallback: locate the competition by matching the current fixture teams.
      comp = competitions.find(entry=>{
        if (!entry || !Array.isArray(entry.fixtures)) return false;
        return Boolean(findFirstMatchingMatch(entry.fixtures, payload));
      });
      if (comp && comp.id && !payload.competitionId){
        payload.competitionId = comp.id;
      }
    }
    if (!comp){
      // Last resort: if we have fixture refs on the payload, create a stub cup entry so
      // single-match sims still persist (helps when payload.competitionId is missing).
      if (payload.mode === 'league'){
        console.error('League not found in user — result not saved');
        safeSaveUser(u);
        return persistMeta;
      }
      if (payload.mode === 'cup' && Array.isArray(payload.fixturesRef)){
        const stubId = payload.competitionId || `cup_${Date.now().toString(36)}`;
        comp = {
          id: stubId,
          name: payload.competitionName || 'Cup',
          fixtures: payload.fixturesRef,
          teams: payload.teams || [],
          format: payload.format || 'knockout',
          createdAt: Date.now()
        };
        competitions.unshift(comp);
        u[listName] = competitions;
        payload.competitionId = stubId;
      } else {
        safeSaveUser(u);
        return persistMeta;
      }
    }
    if (!comp || !Array.isArray(comp.fixtures)){
      console.error('Competition fixtures missing — result not saved');
      safeSaveUser(u);
      return persistMeta;
    }
    if (!Array.isArray(comp.fixtures)){
      comp.fixtures = [];
    }
    const previousScore = payload.mode === 'league'
      ? findExistingMatchScore(comp.fixtures, payload)
      : null;
    let winnerInfo = null;
    let matchUpdated = false;
    if (Array.isArray(comp.fixtures)){
      if (payload.matchId){
        comp.fixtures = comp.fixtures.map(round=>{
          let roundChanged = false;
          const updatedMatches = (round.matches || []).map(match=>{
            if (!match || match.id !== payload.matchId) return match;
            const result = updateFixtureMatch(match, payload, homeScore, awayScore, statsSummary);
            if (result.match !== match){
              roundChanged = true;
              matchUpdated = true;
              if (!winnerInfo && result.winner){
                winnerInfo = {
                  home: match.origHome || match.home,
                  away: match.origAway || match.away,
                  winner: result.winner
                };
              }
              if (!persistMeta.penalties && result.penalties){
                persistMeta.penalties = result.penalties;
              }
            }
            return result.match;
          });
          return roundChanged ? Object.assign({}, round, { matches: updatedMatches }) : round;
        });
      }
      if (!matchUpdated){
        const target = findFirstMatchingMatch(comp.fixtures, payload);
        if (target){
          const updated = updateFixtureMatch(target, payload, homeScore, awayScore, statsSummary);
          if (updated && updated.match && updated.match !== target){
            comp.fixtures = comp.fixtures.map(round=>{
              const newMatches = (round.matches || []).map(match=>{
                if (match && match.id === target.id){
                  if (!winnerInfo && updated.winner){
                    winnerInfo = {
                      home: match.origHome || match.home,
                      away: match.origAway || match.away,
                      winner: updated.winner
                    };
                  }
                  if (!persistMeta.penalties && updated.penalties){
                    persistMeta.penalties = updated.penalties;
                  }
                  matchUpdated = true;
                  return updated.match;
                }
                return match;
              });
              return Object.assign({}, round, { matches: newMatches });
            });
          }
        }
      }
      if (!matchUpdated){
        const payloadRound = normalizeRoundLabel(payload.round);
        comp.fixtures = comp.fixtures.map(round => {
          if (normalizeRoundLabel(round.round) !== payloadRound) return round;
          let roundChanged = false;
          const updatedMatches = (round.matches || []).map(match=>{
            const result = updateFixtureMatch(match, payload, homeScore, awayScore, statsSummary);
            if (result.match !== match){
              roundChanged = true;
              matchUpdated = true;
              if (!winnerInfo && result.winner){
                winnerInfo = {
                  home: match.origHome || match.home,
                  away: match.origAway || match.away,
                  winner: result.winner
                };
              }
              if (!persistMeta.penalties && result.penalties){
                persistMeta.penalties = result.penalties;
              }
            }
            return result.match;
          });
          return roundChanged ? Object.assign({}, round, { matches: updatedMatches }) : round;
        });
      }
      if (matchUpdated && winnerInfo){
        const mediaOpts = { fast: true };
        comp.fixtures = await propagateBracketAdvancement(comp.fixtures, winnerInfo.home, winnerInfo.away, winnerInfo.winner, mediaOpts);
        comp.fixtures = await cleanupBracketPlaceholders(comp.fixtures, mediaOpts);
      }
    }
    if (payload.mode === 'league'){
      comp.standings = updateStandings(
        comp.standings || {},
        payload.homeTeam,
        payload.awayTeam,
        homeScore,
        awayScore,
        previousScore
      );
    }
    if (payload.mode === 'cup'){
      const champion = findChampionFromFixtures(comp.fixtures || []);
      if (champion){
        comp.champion = champion;
        updateRunHistoryWinner(comp, champion);
        if (MS && MS.competitions && typeof MS.competitions.markChampion === 'function'){
          try{ MS.competitions.markChampion('cup', comp.id, champion); }catch(_err){}
        }
      }
    }
    if (payload.mode === 'cup' && comp.format === 'groups_knockout' && window.MS && typeof MS.computeGroupTables === 'function'){
      const tables = MS.computeGroupTables(comp.fixtures || []);
      const qualifierCount = comp.groupQualifiers || Math.min(2, comp.groupSize || 4);
      comp.fixtures = await applyGroupPlacementsToFixtures(comp.fixtures, tables, qualifierCount, { fast: true });
    }
    safeSaveUser(u);
    return persistMeta;
  }catch(err){
    console.warn('Failed to persist result', err);
    return persistMeta;
  }
}

function summarizeStats(stats){
  if (!stats || typeof stats !== 'object') return null;
  const clone = {
    possessionHome: stats.possessionHome,
    possessionAway: stats.possessionAway,
    shotsOnTargetHome: stats.shotsOnTargetHome,
    shotsOnTargetAway: stats.shotsOnTargetAway,
    shotsOffHome: stats.shotsOffHome,
    shotsOffAway: stats.shotsOffAway,
    foulsHome: stats.foulsHome,
    foulsAway: stats.foulsAway,
    cornersHome: stats.cornersHome,
    cornersAway: stats.cornersAway,
    offsidesHome: stats.offsidesHome,
    offsidesAway: stats.offsidesAway,
    yellowHome: stats.yellowHome,
    yellowAway: stats.yellowAway,
    redHome: stats.redHome,
    redAway: stats.redAway,
    savesHome: stats.savesHome,
    savesAway: stats.savesAway
  };
  return clone;
}

function safeSaveUser(u){
  if (!u) return;
  if (typeof MS !== 'undefined' && MS && typeof MS.saveUser === 'function'){
    try{
      const ok = MS.saveUser(u);
      if (ok !== false){
        return;
      }
      console.warn('MS.saveUser reported failure, falling back to direct storage write.');
    }catch(err){
      console.warn('MS.saveUser threw; falling back to direct storage write.', err);
    }
  }
  try{
    u.__updatedAt = Date.now();
  }catch(err){}
  try{
    localStorage.setItem('ms_user', JSON.stringify(u));
    localStorage.setItem('ms_userType', u.userType || 'guest');
    localStorage.setItem('MS_USER_VERSION', String(Date.now()));
  }catch(err){}
  try{
    sessionStorage.setItem('ms_user', JSON.stringify(u));
    sessionStorage.setItem('ms_userType', u.userType || 'guest');
    sessionStorage.setItem('MS_USER_VERSION', String(Date.now()));
  }catch(err){}
}

function cacheLastMatchEntry(entry){
  if (!entry) return;
  const payload = { entry, ts: Date.now() };
  try{
    localStorage.setItem(LAST_MATCH_CACHE_KEY, JSON.stringify(payload));
  }catch(err){}
  try{
    sessionStorage.setItem(LAST_MATCH_CACHE_KEY, JSON.stringify(payload));
  }catch(err){}
}

function normalizeTeamKeyLocal(name){
  const raw = String(name || '');
  const base = typeof raw.normalize === 'function'
    ? raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    : raw;
  return base.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function loadTeamMatchCache(){
  const read = (store)=>{
    try{
      const raw = store ? store.getItem(TEAM_MATCH_CACHE_KEY) : null;
      return raw ? JSON.parse(raw) : {};
    }catch(err){
      return {};
    }
  };
  const localMap = read(localStorage);
  const sessionMap = read(sessionStorage);
  const merged = Object.assign({}, localMap);
  Object.keys(sessionMap || {}).forEach(key=>{
    const list = Array.isArray(sessionMap[key]) ? sessionMap[key] : [];
    merged[key] = Array.isArray(merged[key]) ? merged[key].concat(list) : list.slice();
    const seen = new Set();
    merged[key] = merged[key].filter(item=>{
      if (!item) return false;
      const k = `${item.ts || ''}_${item.homeTeam || ''}_${item.awayTeam || ''}_${item.homeScore || ''}_${item.awayScore || ''}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }).slice(-50);
  });
  return merged;
}

function saveTeamMatchCache(map){
  const payload = JSON.stringify(map || {});
  let ok = false;
  try{ localStorage.setItem(TEAM_MATCH_CACHE_KEY, payload); ok = true; }catch(err){}
  try{ sessionStorage.setItem(TEAM_MATCH_CACHE_KEY, payload); ok = true; }catch(err){}
  return ok;
}

function cacheTeamMatchEntry(entry){
  // Deprecated: the per-team match cache caused significant web-storage bloat and quota errors.
  // Generic results + user match history already cover the required UI/leaderboard use-cases.
  return;
}

function recordMatchHistory(user, payload, homeScore, awayScore, stats, details){
  if (!user) return null;
  const date = new Date().toISOString().slice(0,10);
  const matchId = payload.matchId || `hist_${Date.now()}_${Math.random().toString(36).slice(2,7)}`;
  const homeAdvantageLevel = payload.homeAdvantageLevel || (payload.homeAdvantage === false ? 'neutral' : '');
  const isNeutral = payload.homeAdvantage === false || (String(homeAdvantageLevel).toLowerCase() === 'neutral');
  const legNumber = Number.isFinite(payload.leg) ? payload.leg : parseInt(payload.leg, 10);
  user.matchHistory = user.matchHistory || [];
  const entry = {
    id: matchId,
    ts: Date.now(),
    type: payload.mode || 'friendly',
    competition: payload.competitionName || payload.mode || 'Quick Match',
    round: payload.round || '',
    teams: [payload.homeTeam, payload.awayTeam],
    result: `${homeScore}-${awayScore}`,
    date,
    homeTeam: payload.homeTeam,
    awayTeam: payload.awayTeam,
    homeScore,
    awayScore,
    winner: homeScore === awayScore ? null : (homeScore > awayScore ? payload.homeTeam : payload.awayTeam),
    homeAdvantage: payload.homeAdvantage === false ? false : true,
    homeAdvantageLevel,
    isNeutral,
    details: details || null,
    stats: summarizeStats(stats)
  };
  if (Number.isFinite(legNumber)) entry.leg = legNumber;
  if (payload.twoLegged) entry.twoLegged = true;
  user.matchHistory.push(entry);
  if (user.matchHistory.length > 120){
    user.matchHistory = user.matchHistory.slice(-120);
  }
  return entry;
}

function updateStandings(current, home, away, homeScore, awayScore, previousScore){
  const table = JSON.parse(JSON.stringify(current || {}));
  [home, away].forEach(team=>{
    table[team] = table[team] || defaultStandingsRecord();
    ensureStandingsRecord(table[team]);
  });
  const homeRec = table[home];
  const awayRec = table[away];
  if (previousScore && Number.isFinite(previousScore.home) && Number.isFinite(previousScore.away)){
    applyStandingsDelta(homeRec, awayRec, previousScore.home, previousScore.away, -1);
  }
  applyStandingsDelta(homeRec, awayRec, homeScore, awayScore, 1);
  sanitizeStandingsRecord(homeRec);
  sanitizeStandingsRecord(awayRec);
  return table;
}

function defaultStandingsRecord(){
  return { played:0, wins:0, draws:0, losses:0, goalsFor:0, goalsAgainst:0, points:0 };
}

function ensureStandingsRecord(record){
  ['played','wins','draws','losses','goalsFor','goalsAgainst','points'].forEach(key=>{
    if (typeof record[key] !== 'number'){
      record[key] = 0;
    }
  });
}

function sanitizeStandingsRecord(record){
  ['played','wins','draws','losses','goalsFor','goalsAgainst','points'].forEach(key=>{
    record[key] = Math.max(0, Number(record[key]) || 0);
  });
}

function applyStandingsDelta(homeRec, awayRec, homeScore, awayScore, direction){
  if (!Number.isFinite(homeScore) || !Number.isFinite(awayScore)) return;
  ensureStandingsRecord(homeRec);
  ensureStandingsRecord(awayRec);
  homeRec.played += direction;
  awayRec.played += direction;
  homeRec.goalsFor += direction * homeScore;
  homeRec.goalsAgainst += direction * awayScore;
  awayRec.goalsFor += direction * awayScore;
  awayRec.goalsAgainst += direction * homeScore;
  if (homeScore > awayScore){
    homeRec.wins += direction;
    homeRec.points += 3 * direction;
    awayRec.losses += direction;
  } else if (homeScore < awayScore){
    awayRec.wins += direction;
    awayRec.points += 3 * direction;
    homeRec.losses += direction;
  } else {
    homeRec.draws += direction;
    awayRec.draws += direction;
    homeRec.points += direction;
    awayRec.points += direction;
  }
}

function findExistingMatchScore(fixtures, payload){
  if (!fixtures || !payload || !payload.round) return null;
  const targetRound = normalizeRoundLabel(payload.round);
  for (const round of fixtures){
    if (normalizeRoundLabel(round.round) !== targetRound) continue;
    for (const match of (round.matches || [])){
      if (!isMatchingFixture(match, payload)) continue;
      const score = extractExistingScore(match, payload);
      if (score) return score;
    }
  }
  return null;
}

function isMatchingFixture(match, payload){
  if (!match || !payload) return false;
  if (payload.matchId && match.id){
    return match.id === payload.matchId;
  }
  return namesMatch(match.home, payload.homeTeam) && namesMatch(match.away, payload.awayTeam);
}

function extractExistingScore(match, payload){
  if (!match) return null;
  if (match.twoLegged && Array.isArray(match.legs)){
    const targetLeg = match.legs.find(leg=>{
      return leg && leg.score && namesMatch(leg.home, payload.homeTeam) && namesMatch(leg.away, payload.awayTeam);
    });
    if (targetLeg && targetLeg.score){
      return { home: targetLeg.score.home, away: targetLeg.score.away };
    }
  }
  if (match.result && typeof match.result.homeScore === 'number' && typeof match.result.awayScore === 'number'){
    return { home: match.result.homeScore, away: match.result.awayScore };
  }
  return null;
}

function updateFixtureMatch(match, payload, homeScore, awayScore, statsSummary){
  if (!match) return { match, winner: null };
  const matchIdMatches = payload.matchId && match.id && match.id === payload.matchId;
  const isDirectMatch = matchIdMatches || (namesMatch(match.home, payload.homeTeam) && namesMatch(match.away, payload.awayTeam));
  if (!isDirectMatch && matchIdMatches){
    // Force attach the score when IDs line up but team labels drifted (placeholders, typos, accent differences).
    const allowPenalties = payload && payload.mode === 'cup' && !(/^group/i.test(payload.round || ''));
    const legOutcome = determineLegOutcome(
      match.home,
      match.away,
      payload.homeTeam,
      payload.awayTeam,
      homeScore,
      awayScore,
      allowPenalties
    );
    return {
      match: Object.assign({}, match, {
        result: { homeScore, awayScore },
        // Keep a normalized score shape for UI components that read `match.score`.
        score: { home: homeScore, away: awayScore },
        finished: true,
        winner: legOutcome.winner || null,
        penalties: legOutcome.penalties || match.penalties,
        draw: legOutcome.draw || false,
        stats: statsSummary || match.stats || null
      }),
      winner: legOutcome.winner || null,
      penalties: legOutcome.penalties || null,
      draw: legOutcome.draw || false
    };
  }
  if (match.twoLegged && Array.isArray(match.legs)){
    const targetLegNumber = Number.isFinite(payload.leg) ? payload.leg : parseInt(payload.leg, 10);
    let legUpdated = false;
    const legs = match.legs.map(leg=>{
      const legNumber = Number.isFinite(leg.leg) ? leg.leg : null;
      const matchesByNumber = Number.isFinite(targetLegNumber) && Number.isFinite(legNumber) && targetLegNumber === legNumber;
      const matchesByTeams = namesMatch(leg.home, payload.homeTeam) && namesMatch(leg.away, payload.awayTeam);
      if (matchesByNumber || matchesByTeams){
        legUpdated = true;
        return Object.assign({}, leg, {
          score: { home: homeScore, away: awayScore },
          finished: true,
          stats: statsSummary || null
        });
      }
      return leg;
    });
    if (!legUpdated && matchIdMatches){
      // Fallback: update the first unfinished leg when matchId matches but team labels differ.
      const idx = legs.findIndex(leg=>leg && !leg.finished);
      const targetIdx = idx >= 0 ? idx : 0;
      legs[targetIdx] = Object.assign({}, legs[targetIdx] || {}, {
        score: { home: homeScore, away: awayScore },
        finished: true,
        stats: statsSummary || null
      });
      legUpdated = true;
    }
    if (!legUpdated) return { match, winner: null };
    const aggregateDetails = computeAggregateTotals(legs, match);
    const aggregate = {
      home: aggregateDetails.home,
      away: aggregateDetails.away,
      map: aggregateDetails.map
    };
    const allFinished = legs.every(leg=>leg.finished);
    const tieOutcome = allFinished
      ? determineTieOutcome(aggregate, match.home, match.away, payload.homeTeam, payload.awayTeam, homeScore, awayScore)
      : null;
    const winner = tieOutcome ? tieOutcome.winner : null;
    const penalties = tieOutcome && tieOutcome.penalties ? tieOutcome.penalties : match.penalties;
    const updatedMatch = Object.assign({}, match, {
        legs,
        aggregate,
        winner: winner || match.winner,
        penalties,
        draw: !winner && !tieOutcome
      });
    updatedMatch.stats = statsSummary || match.stats || null;
    updatedMatch.origHome = match.origHome || match.home;
    updatedMatch.origAway = match.origAway || match.away;
    return {
      match: updatedMatch,
      winner: winner || null,
      penalties,
      draw: !winner && !tieOutcome
    };
  }
  if (!isDirectMatch) return { match, winner: null };
  const isGroupRound = payload && payload.round && /^group/i.test(payload.round);
  const allowPenalties = payload && (payload.mode === 'cup' || payload.mode === 'champions_league_knockout') && !isGroupRound;
  const legOutcome = determineLegOutcome(match.home, match.away, payload.homeTeam, payload.awayTeam, homeScore, awayScore, allowPenalties);
  const winner = legOutcome.winner;
  const baseMatch = Object.assign({}, match, {
      result: { homeScore, awayScore },
      // Keep a normalized score shape for UI components that read `match.score`.
      score: { home: homeScore, away: awayScore },
      finished: true,
      winner,
      penalties: legOutcome.penalties || match.penalties,
      draw: legOutcome.draw || false,
      stats: statsSummary || null
    });
  baseMatch.origHome = match.origHome || match.home;
  baseMatch.origAway = match.origAway || match.away;
  return {
    match: baseMatch,
    winner,
    penalties: legOutcome.penalties || null,
    draw: legOutcome.draw || false
  };
}

function determineTieOutcome(aggregate, matchHome, matchAway, payloadHome, payloadAway, homeScore, awayScore){
  if (aggregate.home > aggregate.away){
    return { winner: matchHome };
  }
  if (aggregate.away > aggregate.home){
    return { winner: matchAway };
  }
  return determineLegOutcome(matchHome, matchAway, payloadHome, payloadAway, homeScore, awayScore, true);
}

function determineLegOutcome(matchHome, matchAway, payloadHome, payloadAway, homeScore, awayScore, allowPenalties){
  if (homeScore > awayScore){
    return { winner: matchHome };
  }
  if (homeScore < awayScore){
    return { winner: matchAway };
  }
  let winner = null;
  if (namesMatch(payloadHome, matchHome)){
    winner = matchHome;
  } else if (namesMatch(payloadAway, matchAway)){
    winner = matchAway;
  } else {
    winner = payloadHome || matchHome;
  }
  if (allowPenalties){
    const penalties = generatePenaltyScore(matchHome, matchAway, winner);
    return { winner, penalties };
  }
  return { winner: null, draw: true };
}

function normalizeTeamName(name){
  const raw = (name || '').toString().trim();
  if (!raw) return '';
  try{
    if (typeof MS !== 'undefined' && MS && typeof MS.normalizeTeamKey === 'function'){
      return MS.normalizeTeamKey(raw);
    }
  }catch(_err){/* noop */}
  const stripped = raw.normalize ? raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : raw;
  return stripped.toLowerCase();
}

function namesMatch(a, b){
  return normalizeTeamName(a) === normalizeTeamName(b);
}

function snapshotLineupForPersist(lineup){
  if (!lineup || typeof lineup !== 'object') return null;
  const xi = Array.isArray(lineup.xi) ? lineup.xi : [];
  const bench = Array.isArray(lineup.bench) ? lineup.bench : [];
  return {
    formation: lineup.formation || 'Default',
    xi: xi.map(s=>{
      const player = s && s.player ? s.player : null;
      return {
        slotKey: s && s.slotKey ? s.slotKey : null,
        position: s && s.position ? s.position : (player && player.primaryPosition ? player.primaryPosition : null),
        player: player ? {
          id: player.id || null,
          name: player.name || null,
          primaryPosition: player.primaryPosition || null,
          rating: player.rating || null,
          number: player.number || null
        } : null
      };
    }).filter(Boolean),
    bench: bench.map(p=>{
      if (!p) return null;
      return {
        id: p.id || null,
        name: p.name || null,
        primaryPosition: p.primaryPosition || null,
        rating: p.rating || null,
        number: p.number || null
      };
    }).filter(Boolean)
  };
}

function findFirstMatchingMatch(fixtures, payload){
  if (!fixtures || !payload) return null;
  const homeKey = normalizeTeamName(payload.homeTeam);
  const awayKey = normalizeTeamName(payload.awayTeam);
  for (const round of fixtures){
    for (const match of (round.matches || [])){
      if (!match) continue;
      const baseHome = normalizeTeamName(match.home || match.origHome);
      const baseAway = normalizeTeamName(match.away || match.origAway);
      if (homeKey && awayKey && baseHome === homeKey && baseAway === awayKey){
        return match;
      }
      if (payload.matchId && match.id === payload.matchId){
        return match;
      }
    }
  }
  return null;
}

function findChampionFromFixtures(fixtures){
  if (!Array.isArray(fixtures)) return null;
  const slugRoundLabel = (label)=>(label || '').split('•')[0].trim().toLowerCase();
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

function updateRunHistoryWinner(comp, winner){
  if (!comp || !winner) return;
  const teams = (comp.teams || []).map(t=>t && t.name ? t.name : t).filter(Boolean);
  if (!Array.isArray(comp.runHistory) || !comp.runHistory.length){
    comp.runHistory = [{
      teams,
      winner,
      startedAt: comp.createdAt || Date.now(),
      completedAt: Date.now()
    }];
    return;
  }
  const current = comp.runHistory[comp.runHistory.length - 1];
  if (current){
    current.winner = winner;
    current.completedAt = Date.now();
    if (!Array.isArray(current.teams) || !current.teams.length){
      current.teams = teams;
    }
  }
}

function generatePenaltyScore(matchHome, matchAway, winner){
  const base = 3 + Math.floor(Math.random() * 3); // 3-5
  const margin = 1 + Math.floor(Math.random() * 2); // 1-2
  let home = base;
  let away = base;
  if (winner === matchHome){
    away = Math.max(0, home - margin);
  } else {
    home = Math.max(0, away - margin);
  }
  return { home, away };
}

function buildWinnerMap(fixtures){
  const map = {};
  (fixtures || []).forEach(round=>{
    (round.matches || []).forEach((match, matchIndex)=>{
      if (!match || !match.winner) return;
      const homeLabel = match.origHome || match.home;
      const awayLabel = match.origAway || match.away;
      if (homeLabel && awayLabel){
        const forwardKey = normalizePlaceholder(`Winner of ${homeLabel} vs ${awayLabel}`);
        const reverseKey = normalizePlaceholder(`Winner of ${awayLabel} vs ${homeLabel}`);
        map[forwardKey] = match.winner;
        map[reverseKey] = match.winner;
      }
      if (match.matchNumber){
        const numKey = normalizePlaceholder(`Winner of Match ${match.matchNumber}`);
        const altNumKey = normalizePlaceholder(`Match ${match.matchNumber} Winner`);
        map[numKey] = match.winner;
        map[altNumKey] = match.winner;
      }
      if (round && round.round){
        const label = round.round;
        const bulletKey = normalizePlaceholder(`Winner of ${label} • Match ${matchIndex + 1}`);
        const dashKey = normalizePlaceholder(`Winner of ${label} - Match ${matchIndex + 1}`);
        const plainKey = normalizePlaceholder(`Winner of ${label} Match ${matchIndex + 1}`);
        map[bulletKey] = match.winner;
        map[dashKey] = match.winner;
        map[plainKey] = match.winner;
      }
      if (match.id){
        const idKey = normalizePlaceholder(`Winner of match ${match.id}`);
        map[idKey] = match.winner;
      }
    });
  });
  return map;
}

async function resolveClubLogo(teamName) {
  if (!teamName) return "";

  // Prefer explicit assets already resolved for the club (includes generic svg files we ship).
  const assetLogo = (window.MS && typeof window.MS.getClubAssets === 'function')
    ? ((window.MS.getClubAssets(teamName) || {}).logo || '')
    : '';
  if (assetLogo && assetLogo !== DEFAULT_LOGO){
    const isData = assetLogo.startsWith('data:');
    if (isData || await imageExists(assetLogo)) {
      return assetLogo;
    }
  }

  const ids = [];
  if (window.MS && typeof window.MS.normalizeTeamId === 'function'){
    const normalized = window.MS.normalizeTeamId(teamName);
    if (normalized) ids.push(normalized);
  }
  const base = teamName.toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\(.*?\)/g, '')
    .replace(/logo/g, '')
    .trim();
  const compact = base.replace(/[^a-z0-9]/g, '');
  const dashed = base.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (compact) ids.push(compact);
  if (dashed && !ids.includes(dashed)) ids.push(dashed);

  for (const id of ids){
    const userLogo = `/assets/logos/clubs/${id}.png`;
    if (await imageExists(userLogo)) {
      return userLogo;
    }
  }
  for (const id of ids){
    const genericSVG = `/assets/logos/generic/${id}.svg`;
    if (await imageExists(genericSVG)) {
      return genericSVG;
    }
  }

  return "";
}

function imageExists(url) {
  return new Promise(resolve=>{
    const img = new Image();
    img.onload = ()=>resolve(true);
    img.onerror = ()=>resolve(false);
    img.src = url;
  });
}

async function resolveLiveMedia(teamName, logo, kit, cache){
  if (!teamName){
    return { logo: '', kit: '' };
  }
  const key = normalizeTeamName(teamName);
  if (cache && cache.has(key)){
    return cache.get(key);
  }
  const customLogo = logo && !isGenericLogoSrc(logo, null) ? logo : '';
  const finalLogo = customLogo || await resolveClubLogo(teamName);
  let resolvedKit = kit || '';
  if (!resolvedKit && window.MS && typeof window.MS.getClubAssets === 'function'){
    const assets = window.MS.getClubAssets(teamName);
    if (assets && assets.kit){
      resolvedKit = assets.kit;
    }
  }
  const payload = {
    logo: finalLogo,
    kit: resolvedKit
  };
  if (cache){
    cache.set(key, payload);
  }
  return payload;
}

function buildLogoMapFast(fixtures){
  const entries = {};
  const add = (name, logo)=>{
    if (!name || !logo) return;
    const key = normalizeTeamName(name);
    if (key) entries[key] = logo;
  };
  for (const round of fixtures || []){
    if (!round || !Array.isArray(round.matches)) continue;
    for (const match of round.matches || []){
      if (!match) continue;
      add(match.origHome || match.home, match.homeLogo);
      add(match.origAway || match.away, match.awayLogo);
      if (Array.isArray(match.legs)){
        for (const leg of match.legs){
          if (!leg) continue;
          add(leg.home, leg.homeLogo);
          add(leg.away, leg.awayLogo);
        }
      }
    }
  }
  return entries;
}

async function buildLogoMap(fixtures, opts = {}){
  if (opts && opts.fast){
    return buildLogoMapFast(fixtures);
  }
  const entries = {};
  const cache = new Map();
  for (const round of fixtures || []){
    if (!round || !Array.isArray(round.matches)) continue;
    for (const match of round.matches || []){
      if (!match) continue;
      const homeName = match.origHome || match.home;
      const awayName = match.origAway || match.away;
      if (homeName){
        const media = await resolveLiveMedia(homeName, match.homeLogo, match.homeKit, cache);
        entries[normalizeTeamName(homeName)] = media.logo || '';
      }
      if (awayName){
        const media = await resolveLiveMedia(awayName, match.awayLogo, match.awayKit, cache);
        entries[normalizeTeamName(awayName)] = media.logo || '';
      }
      if (Array.isArray(match.legs)){
        for (const leg of match.legs){
          if (!leg) continue;
          if (leg.home){
            const media = await resolveLiveMedia(leg.home, leg.homeLogo, leg.homeKit, cache);
            entries[normalizeTeamName(leg.home)] = media.logo || '';
          }
          if (leg.away){
            const media = await resolveLiveMedia(leg.away, leg.awayLogo, leg.awayKit, cache);
            entries[normalizeTeamName(leg.away)] = media.logo || '';
          }
        }
      }
    }
  }
  return entries;
}

async function cleanupBracketPlaceholders(fixtures, opts = {}){
  if (!fixtures || !Array.isArray(fixtures)) return fixtures;
  const winnerMap = buildWinnerMap(fixtures);
  const logoMap = await buildLogoMap(fixtures, opts);
  const kitMap = await buildKitMap(fixtures, opts);
  const replaceSlot = (entity, slot)=>{
    if (!entity || (slot !== 'home' && slot !== 'away')) return false;
    const current = entity[slot];
    const next = replacePlaceholder(current, winnerMap);
    if (next !== current){
      entity[slot] = next;
      const origKey = slot === 'home' ? 'origHome' : 'origAway';
      entity[origKey] = next;
      const norm = normalizeTeamName(next);
      const logoKey = slot === 'home' ? 'homeLogo' : 'awayLogo';
      const kitKey = slot === 'home' ? 'homeKit' : 'awayKit';
      if (!entity[logoKey]){
        entity[logoKey] = logoMap[norm] || entity[logoKey] || '';
      }
      if (!entity[kitKey]){
        entity[kitKey] = kitMap[norm] || entity[kitKey] || '';
      }
      return true;
    }
    return false;
  };
  const normalizeLeg = leg=>{
    if (!leg) return leg;
    let changed = false;
    changed = replaceSlot(leg, 'home') || changed;
    changed = replaceSlot(leg, 'away') || changed;
    if (changed){
      const homeKey = normalizeTeamName(leg.home);
      const awayKey = normalizeTeamName(leg.away);
      if (!leg.homeLogo){
        leg.homeLogo = logoMap[homeKey] || '';
      }
      if (!leg.awayLogo){
        leg.awayLogo = logoMap[awayKey] || '';
      }
      if (!leg.homeKit){
        leg.homeKit = kitMap[homeKey] || '';
      }
      if (!leg.awayKit){
        leg.awayKit = kitMap[awayKey] || '';
      }
    }
    return leg;
  };
  return fixtures.map(round=>{
    if (!round || !Array.isArray(round.matches)) return round;
    const matches = round.matches.map(match=>{
      if (!match) return match;
      let changed = false;
      changed = replaceSlot(match, 'home') || changed;
      changed = replaceSlot(match, 'away') || changed;
      if (Array.isArray(match.legs)){
        match.legs = match.legs.map(normalizeLeg);
      }
      if (changed){
        if (typeof window !== 'undefined' && window.MS && typeof window.MS.syncByeNote === 'function'){
          window.MS.syncByeNote(match);
        }
        return Object.assign({}, match);
      }
      return match;
    });
    return Object.assign({}, round, { matches });
  });
}

function buildKitMapFast(fixtures){
  const entries = {};
  const add = (name, kit)=>{
    if (!name || !kit) return;
    const key = normalizeTeamName(name);
    if (key) entries[key] = kit;
  };
  for (const round of fixtures || []){
    if (!round || !Array.isArray(round.matches)) continue;
    for (const match of round.matches || []){
      if (!match) continue;
      add(match.origHome || match.home, match.homeKit);
      add(match.origAway || match.away, match.awayKit);
      if (Array.isArray(match.legs)){
        for (const leg of match.legs){
          if (!leg) continue;
          add(leg.home, leg.homeKit);
          add(leg.away, leg.awayKit);
        }
      }
    }
  }
  return entries;
}

async function buildKitMap(fixtures, opts = {}){
  if (opts && opts.fast){
    return buildKitMapFast(fixtures);
  }
  const entries = {};
  const cache = new Map();
  for (const round of fixtures || []){
    if (!round || !Array.isArray(round.matches)) continue;
    for (const match of round.matches || []){
      if (!match) continue;
      const homeName = match.origHome || match.home;
      const awayName = match.origAway || match.away;
      if (homeName){
        const media = await resolveLiveMedia(homeName, match.homeLogo, match.homeKit, cache);
        entries[normalizeTeamName(homeName)] = media.kit;
      }
      if (awayName){
        const media = await resolveLiveMedia(awayName, match.awayLogo, match.awayKit, cache);
        entries[normalizeTeamName(awayName)] = media.kit;
      }
      if (Array.isArray(match.legs)){
        for (const leg of match.legs){
          if (!leg) continue;
          if (leg.home){
            const media = await resolveLiveMedia(leg.home, leg.homeLogo, leg.homeKit, cache);
            entries[normalizeTeamName(leg.home)] = media.kit;
          }
          if (leg.away){
            const media = await resolveLiveMedia(leg.away, leg.awayLogo, leg.awayKit, cache);
            entries[normalizeTeamName(leg.away)] = media.kit;
          }
        }
      }
    }
  }
  return entries;
}

async function applyGroupPlacementsToFixtures(fixtures, tables, qualifierCount, opts = {}){
  if (!fixtures || !tables || !tables.length) return fixtures;
  const placementMap = {};
  const limit = Math.max(1, qualifierCount || 2);
  tables.forEach(group=>{
    if (!group || !group.complete) return;
    (group.records || []).slice(0, limit).forEach((record, idx)=>{
      if (!record || !record.team) return;
      const key = normalizePlaceholder(`${group.label} #${idx + 1}`);
      placementMap[key] = record.team;
    });
  });
  if (!Object.keys(placementMap).length) return fixtures;
  const logoMap = await buildLogoMap(fixtures, opts);
  const kitMap = await buildKitMap(fixtures, opts);
  const replaceValue = (value)=>{
    if (!value) return value;
    const normalized = normalizePlaceholder(value);
    return placementMap[normalized] || value;
  };
  return fixtures.map(round=>{
    const matches = (round.matches || []).map(match=>{
      if (!match) return match;
      let changed = false;
      const newHome = replaceValue(match.home);
      const newAway = replaceValue(match.away);
      const replacement = {};
      if (newHome !== match.home){
        changed = true;
        replacement.home = newHome;
        replacement.homeLogo = logoMap[normalizeTeamName(newHome)] || '';
        replacement.homeKit = kitMap[normalizeTeamName(newHome)] || '';
      }
      if (newAway !== match.away){
        changed = true;
        replacement.away = newAway;
        replacement.awayLogo = logoMap[normalizeTeamName(newAway)] || '';
        replacement.awayKit = kitMap[normalizeTeamName(newAway)] || '';
      }
      let legs = match.legs;
      if (Array.isArray(match.legs)){
        legs = match.legs.map(leg=>{
          if (!leg) return leg;
          const legHome = replaceValue(leg.home);
          const legAway = replaceValue(leg.away);
          if (legHome !== leg.home || legAway !== leg.away){
            changed = true;
            return Object.assign({}, leg, {
              home: legHome,
              away: legAway,
              homeLogo: logoMap[normalizeTeamName(legHome)] || '',
              awayLogo: logoMap[normalizeTeamName(legAway)] || '',
              homeKit: kitMap[normalizeTeamName(legHome)] || '',
              awayKit: kitMap[normalizeTeamName(legAway)] || ''
            });
          }
          return leg;
        });
      }
      if (!changed) return match;
      const updated = Object.assign({}, match, replacement);
      if (legs !== match.legs){
        updated.legs = legs;
      }
      return updated;
    });
    return Object.assign({}, round, { matches });
  });
}

async function propagateBracketAdvancement(fixtures, home, away, winner, opts = {}){
  if (!fixtures || !winner || !home || !away) return fixtures;
  const winnerMap = buildWinnerMap(fixtures);
  const logoMap = await buildLogoMap(fixtures, opts);
  const placeholderA = normalizePlaceholder(`Winner of ${home} vs ${away}`);
  const placeholderB = normalizePlaceholder(`Winner of ${away} vs ${home}`);
  winnerMap[placeholderA] = winner;
  winnerMap[placeholderB] = winner;
  return fixtures.map(round=>{
    const matches = (round.matches || []).map(match=>{
      if (!match) return match;
      if (match.winner){
        const winnerKey = normalizeTeamName(match.winner);
        if (winnerKey){
          const homeKey = normalizeTeamName(match.origHome || match.home);
          const awayKey = normalizeTeamName(match.origAway || match.away);
          if (homeKey === winnerKey && match.homeLogo){
            logoMap[winnerKey] = match.homeLogo;
          } else if (awayKey === winnerKey && match.awayLogo){
            logoMap[winnerKey] = match.awayLogo;
          }
        }
      }
      let changed = false;
      const nextHome = replacePlaceholder(match.home, winnerMap);
      const nextAway = replacePlaceholder(match.away, winnerMap);
      let nextLegs = match.legs;
      const replacement = {};
      if (nextHome !== match.home){
        changed = true;
        replacement.home = nextHome;
        replacement.homeLogo = logoMap[normalizeTeamName(nextHome)] || '';
      }
      if (nextAway !== match.away){
        changed = true;
        replacement.away = nextAway;
        replacement.awayLogo = logoMap[normalizeTeamName(nextAway)] || '';
      }
      if (Array.isArray(match.legs)){
        nextLegs = match.legs.map(leg=>{
          const legHome = replacePlaceholder(leg.home, winnerMap);
          const legAway = replacePlaceholder(leg.away, winnerMap);
          if (legHome !== leg.home || legAway !== leg.away){
            changed = true;
            return Object.assign({}, leg, {
              home: legHome,
              away: legAway,
              homeLogo: logoMap[normalizeTeamName(legHome)] || '',
              awayLogo: logoMap[normalizeTeamName(legAway)] || ''
            });
          }
          return leg;
        });
      }
      const updated = changed ? Object.assign({}, match, replacement, { legs: nextLegs }) : match;
      if (changed){
        if (replacement.home){
          updated.origHome = replacement.home;
        }
        if (replacement.away){
          updated.origAway = replacement.away;
        }
        if (typeof window !== 'undefined' && window.MS && typeof window.MS.syncByeNote === 'function'){
          window.MS.syncByeNote(updated);
        }
      }
      const updatedHomeKey = normalizeTeamName(updated.origHome || updated.home);
      const updatedAwayKey = normalizeTeamName(updated.origAway || updated.away);
      if (!updated.homeLogo){
        updated.homeLogo = logoMap[updatedHomeKey] || '';
      } else if (updatedHomeKey){
        logoMap[updatedHomeKey] = updated.homeLogo;
      }
      if (!updated.awayLogo){
        updated.awayLogo = logoMap[updatedAwayKey] || '';
      } else if (updatedAwayKey){
        logoMap[updatedAwayKey] = updated.awayLogo;
      }
      if (match.winner && (updated.home === match.winner || updated.away === match.winner)){
        updated.finished = true;
      }
      return updated;
    });
    return Object.assign({}, round, { matches });
  });
}

function computeAggregateTotals(legs, match){
  const totals = {};
  legs.forEach(leg=>{
    if (!leg || !leg.score) return;
    addAggregateScore(totals, leg.home, leg.score.home);
    addAggregateScore(totals, leg.away, leg.score.away);
  });
  const homeTotal = totals[normalizeTeamName(match.home)] ? totals[normalizeTeamName(match.home)].value : 0;
  const awayTotal = totals[normalizeTeamName(match.away)] ? totals[normalizeTeamName(match.away)].value : 0;
  return {
    home: homeTotal,
    away: awayTotal,
    map: totals
  };
}

function addAggregateScore(map, team, value){
  const key = normalizeTeamName(team);
  if (!key) return;
  if (!map[key]){
    map[key] = { label: team, value: 0 };
  }
  map[key].value += value;
}

function getAggregateValue(match, team){
  if (!match || !match.aggregate || !match.aggregate.map) return null;
  const entry = match.aggregate.map[normalizeTeamName(team)];
  return entry ? entry.value : null;
}

function normalizePlaceholder(value){
  return (value || '').replace(/\s+/g, ' ').trim().toLowerCase();
}

function replacePlaceholder(value, winnerMap){
  if (!value) return value;
  const resolved = resolvePlaceholder(value, winnerMap, 0);
  return resolved;
}

function resolvePlaceholder(value, winnerMap, depth){
  if (!value || depth > 5) return value;
  const normalized = normalizePlaceholder(value);
  if (winnerMap[normalized]){
    return winnerMap[normalized];
  }
  const matchNum = normalized.match(/^winner of match\s+(\d+)/);
  if (matchNum){
    const lookup = normalizePlaceholder(`Winner of Match ${matchNum[1]}`);
    if (winnerMap[lookup]){
      return winnerMap[lookup];
    }
  }
  const match = normalized.match(/^winner of (.+?) vs (.+)$/);
  if (!match) return value;
  const left = resolvePlaceholder(match[1], winnerMap, depth + 1);
  const right = resolvePlaceholder(match[2], winnerMap, depth + 1);
  const recomposed = `Winner of ${left} vs ${right}`;
  const recomposedKey = normalizePlaceholder(recomposed);
  if (winnerMap[recomposedKey]){
    return winnerMap[recomposedKey];
  }
  if (left !== match[1] || right !== match[2]){
    return recomposed;
  }
  return value;
}
function determineReturnUrl(payload){
  if (payload && payload.returnUrl){
    return payload.returnUrl;
  }
  if (!payload || !payload.mode){
    return 'quick_match.html';
  }
  if (payload.mode === 'cup'){
    return 'cup.html#cup-fixtures';
  }
  if (payload.mode === 'league'){
    return 'league.html#league-fixtures';
  }
  if (payload.mode === 'world_cup_2026'){
    return 'world-cup-2026.html';
  }
  if (payload.mode === 'champions_league' || payload.mode === 'champions_league_knockout'){
    return 'champions-league-simulator.html';
  }
  if (payload.mode === 'quick'){
    return 'quick_match.html';
  }
  return 'quick_match.html';
}

function normalizeRoundLabel(label){
  return (label || '').split('•')[0].trim();
}

function loadRoundSimQueue(batchId){
  const read = (storage)=>{
    if (!storage) return null;
    try{
      const raw = storage.getItem(ROUND_SIM_QUEUE_KEY);
      return raw ? JSON.parse(raw) : null;
    }catch(err){
      return null;
    }
  };

  const local = (typeof localStorage !== 'undefined') ? read(localStorage) : null;
  const session = (typeof sessionStorage !== 'undefined') ? read(sessionStorage) : null;

  // If a batchId is provided, prefer a matching queue. This avoids the common
  // failure mode where localStorage retains a stale queue because an overwrite
  // failed (quota), while sessionStorage contains the current batch.
  if (batchId){
    if (local && local.id === batchId) return local;
    if (session && session.id === batchId) return session;
    return null;
  }

  return local || session || null;
}

function saveRoundSimQueue(queue){
  const serialized = JSON.stringify(queue);
  const write = (storage)=>{
    if (!storage) return;
    try{
      // Remove any existing queue first to reduce the chance of quota errors
      // leaving a stale queue behind.
      try{ storage.removeItem(ROUND_SIM_QUEUE_KEY); }catch(_err){}
      storage.setItem(ROUND_SIM_QUEUE_KEY, serialized);
    }catch(err){
      console.warn('Unable to persist round simulation queue', err);
    }
  };
  if (typeof localStorage !== 'undefined') write(localStorage);
  if (typeof sessionStorage !== 'undefined') write(sessionStorage);
}

function clearRoundSimQueue(){
  const clear = (storage)=>{
    if (!storage) return;
    try{
      storage.removeItem(ROUND_SIM_QUEUE_KEY);
    }catch(err){
      console.warn('Unable to clear round simulation queue', err);
    }
  };
  if (typeof localStorage !== 'undefined') clear(localStorage);
  if (typeof sessionStorage !== 'undefined') clear(sessionStorage);
}
