if (typeof window !== 'undefined'){
  window.MS = window.MS || {};
}

(function(root){
  const MS = root.MS || {};
  function t(key, fallback){
    const translator = root.MSI18N && typeof root.MSI18N.translate === 'function'
      ? root.MSI18N.translate
      : null;
    if (translator){
      return translator(key, fallback !== undefined ? fallback : key);
    }
    return fallback !== undefined ? fallback : key;
  }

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
  const FORMATION_KEY = 'MS_TEAM_FORMATIONS';
  const ROUND_SIM_QUEUE_KEY = 'MS_ROUND_SIM_QUEUE';
  const METALLIC_BADGE = (root.MS && root.MS.DEFAULT_LOGO)
    ? root.MS.DEFAULT_LOGO
    : 'assets/logos/generic/default.svg';
  const DEFAULT_LOGO = METALLIC_BADGE;
  const DEFAULT_KIT = (typeof root !== 'undefined' && root.MS && root.MS.DEFAULT_KIT)
    ? root.MS.DEFAULT_KIT
    : 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGMAAQAABQABDQottAAAAABJRU5ErkJggg==';
  const CLUB_ASSET_EVENT = 'ms:club-logo-updated';
  const ACCENT_REGEX = /[\u0300-\u036f]/g;
  const GROUP_PLACEHOLDER_REGEX = /^Group\s+([A-Z0-9]+)\s+#(\d+)$/i;
  const STORAGE_KEYS = {
    cup: 'MS_LAST_CUP',
    league: 'MS_LAST_LEAGUE'
  };
  const CHAMPION_POPUP_KEY = 'MS_CHAMPION_POPUPS';
  let statsOverlayEl = null;
  let statsBodyEl = null;
  let statsCloseEl = null;

  // Prevent accidental double execution (double clicks, duplicated bindings) in
  // flows that navigate to Live Match or build round simulation batches.
  const SIM_DEBUG = (()=>{
    try{
      if (root && root.MS && root.MS.DEBUG_SIM) return true;
      if (typeof localStorage !== 'undefined' && localStorage.getItem('MS_DEBUG_SIM') === '1') return true;
      if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('MS_DEBUG_SIM') === '1') return true;
    }catch(err){}
    return false;
  })();
  let isSimulatingNav = false;
  function simLog(){
    if (!SIM_DEBUG || !root || !root.console || typeof root.console.log !== 'function') return;
    try{ root.console.log('[SFS SIM]', ...arguments); }catch(err){}
  }
  function acquireSimGuard(label){
    if (isSimulatingNav) {
      simLog('Blocked duplicate sim action:', label || 'sim');
      return false;
    }
    isSimulatingNav = true;
    // Safety release in case navigation is blocked.
    try{
      setTimeout(()=>{ isSimulatingNav = false; }, 2500);
    }catch(err){}
    return true;
  }
  function releaseSimGuard(){
    isSimulatingNav = false;
  }
  function withSimNavigationLock(btn, label, fn){
    if (!acquireSimGuard(label)) return;
    if (btn){
      try{ btn.disabled = true; }catch(err){}
    }
    let released = false;
    const release = ()=>{
      if (released) return;
      released = true;
      releaseSimGuard();
      if (btn){
        try{ btn.disabled = false; }catch(err){}
      }
    };
    // If we are still on this page shortly after the call, assume navigation failed.
    try{
      setTimeout(()=>{
        try{
          if (typeof document === 'undefined' || document.visibilityState !== 'hidden'){
            release();
          }
        }catch(_err){
          release();
        }
      }, 1400);
    }catch(err){}
    try{
      fn();
    }catch(err){
      release();
      throw err;
    }
  }

  function rememberLastSelection(key, value){
    if (!key || !value) return;
    try{
      if (typeof localStorage !== 'undefined'){
        localStorage.setItem(key, value);
      }
    }catch(err){}
    try{
      if (typeof sessionStorage !== 'undefined'){
        sessionStorage.setItem(key, value);
      }
    }catch(err){}
  }

  function readLastSelection(key){
    if (!key) return null;
    let stored = null;
    try{
      if (typeof localStorage !== 'undefined'){
        stored = localStorage.getItem(key);
      }
    }catch(err){}
    if (stored) return stored;
    try{
      if (typeof sessionStorage !== 'undefined'){
        stored = sessionStorage.getItem(key);
      }
    }catch(err){}
    return stored;
  }

  function clearLastSelection(key, id){
    if (!key) return;
    try{
      if (typeof localStorage !== 'undefined'){
        const current = localStorage.getItem(key);
        if (!id || current === id){
          localStorage.removeItem(key);
        }
      }
    }catch(err){}
    try{
      if (typeof sessionStorage !== 'undefined'){
        const current = sessionStorage.getItem(key);
        if (!id || current === id){
          sessionStorage.removeItem(key);
        }
      }
    }catch(err){}
  }

  function rememberLastCupSelection(id){
    rememberLastSelection(STORAGE_KEYS.cup, id);
  }

  function rememberLastLeagueSelection(id){
    rememberLastSelection(STORAGE_KEYS.league, id);
  }

  function getLastCupSelection(){
    return readLastSelection(STORAGE_KEYS.cup);
  }

  function getLastLeagueSelection(){
    return readLastSelection(STORAGE_KEYS.league);
  }

  function clearLastCupSelection(id){
    clearLastSelection(STORAGE_KEYS.cup, id);
  }

  function clearLastLeagueSelection(id){
    clearLastSelection(STORAGE_KEYS.league, id);
  }

  function stripAccents(value){
    if (value === null || value === undefined) return '';
    let str = String(value);
    if (typeof str.normalize === 'function'){
      str = str.normalize('NFD').replace(ACCENT_REGEX, '');
    }
    return str;
  }

  function displayTeamName(value){
    if (root.MS && typeof root.MS.displayTeamName === 'function'){
      return root.MS.displayTeamName(value || '');
    }
    return stripAccents(value || '');
  }

  function roundLabel(size){
    if (size === 2) return 'Final';
    if (size === 4) return 'Semi-finals';
    if (size === 8) return 'Quarter-finals';
    if (size === 16) return 'Round of 16';
    if (size === 32) return 'Round of 32';
    if (size === 64) return 'Round of 64';
    return `Round of ${size}`;
  }

  function normalizeLogoSrc(value){
    if (!value || value === 'default.png' || value === 'assets/logos/generic/default.svg' || value === DEFAULT_LOGO) return DEFAULT_LOGO;
    return value;
  }


  function hasCustomLogo(value){
    if (!value) return false;
    const normalized = normalizeLogoSrc(value);
    return normalized && normalized !== DEFAULT_LOGO;
  }

  function hasCustomKit(value){
    if (!value) return false;
    return value !== DEFAULT_KIT;
  }

  function shuffleArray(list){
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--){
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function buildTeamLookup(teams){
    const map = new Map();
    (teams || []).forEach(team=>{
      if (team && team.name){
        team.kit = team.kit || team.kitImage || '';
        map.set(team.name, team);
      }
    });
    return map;
  }

  function isDataUri(value){
    return typeof value === 'string' && value.trim().startsWith('data:');
  }

  function pruneMediaValue(value){
    if (!value) return '';
    return isDataUri(value) ? '' : value;
  }

  function pruneMatchMedia(match){
    if (!match) return;
    match.homeLogo = pruneMediaValue(match.homeLogo);
    match.awayLogo = pruneMediaValue(match.awayLogo);
    match.homeKit = pruneMediaValue(match.homeKit);
    match.awayKit = pruneMediaValue(match.awayKit);
    if (Array.isArray(match.legs)){
      match.legs.forEach(leg=>pruneMatchMedia(leg));
    }
  }

  function pruneFixtureCollection(fixtures){
    (fixtures || []).forEach(round=>{
      (round.matches || []).forEach(match=>pruneMatchMedia(match));
    });
    return fixtures;
  }

  function attachAssetsToTeams(teams){
    if (!Array.isArray(teams)) return [];
    return teams.map(team=>{
      if (!team || !team.name){
        return team;
      }
      const clone = Object.assign({}, team);
      const assets = resolveLatestTeamAssets(team.name, clone.logo, clone.kit || clone.kitImage);
      if (!clone.logo && assets.logo){
        clone.logo = assets.logo;
      }
      if (!clone.kit && clone.kitImage){
        clone.kit = clone.kitImage;
      }
      if (!clone.kit && assets.kit){
        clone.kit = assets.kit;
      }
      if (!clone.kitImage && clone.kit){
        clone.kitImage = clone.kit;
      }
      return clone;
    });
  }

  function getLogoForTeam(name, map){
    if (!name) return DEFAULT_LOGO;
    if (!map) return DEFAULT_LOGO;
    const entry = map.get(name);
    return entry && entry.logo ? normalizeLogoSrc(entry.logo) : DEFAULT_LOGO;
  }

  function getKitForTeam(name, map){
    if (!name || !map) return '';
    const entry = map.get(name);
    if (!entry) return '';
    return entry.kit || entry.kitImage || '';
  }

  function escapeAttr(value){
    return String(value || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  }

  function escapeSelectorValue(value){
    if (!value) return '';
    if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function'){
      return CSS.escape(value);
    }
    return String(value).replace(/["\\]/g, '\\$&');
  }

  function buildStandingsEntries(table, teamNames = []){
    const zeroStats = ()=>({ played:0, wins:0, draws:0, losses:0, goalsFor:0, goalsAgainst:0, points:0 });
    let sourceEntries = [];
    if (table && typeof table === 'object' && Object.keys(table).length){
      sourceEntries = Object.entries(table);
    }
    if (teamNames && teamNames.length){
      const existing = new Set(sourceEntries.map(entry=>entry[0]));
      teamNames.forEach(teamName=>{
        if (!teamName) return;
        if (!existing.has(teamName)){
          sourceEntries.push([teamName, zeroStats()]);
          existing.add(teamName);
        }
      });
    }
    if (!sourceEntries.length){
      return [];
    }
    return sourceEntries.map(([team, stats])=>({
      team,
      ...stats,
      goalDiff: (stats.goalsFor || 0) - (stats.goalsAgainst || 0)
    })).sort((a,b)=>{
      if (b.points !== a.points) return b.points - a.points;
      if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
      return b.goalsFor - a.goalsFor;
    });
  }

  function renderStandingsTable(table, opts = {}){
    const entries = buildStandingsEntries(table, opts.teams || []);
    const teamAssets = opts.teamAssets || {};
    if (!entries.length){
      return '<p class="muted">Standings will appear after matches are played.</p>';
    }
    const rows = entries.map((row, idx)=>{
      const teamLabel = escapeHtml(displayTeamName(row.team));
      const rowClasses = [];
      if (opts.highlightLeader && idx === 0){
        rowClasses.push('leader-row');
      }
      const classAttr = rowClasses.length ? ` class="${rowClasses.join(' ')}"` : '';
      const presetAssets = teamAssets[row.team] || {};
      const baseLogo = presetAssets.logo || row.logo;
      const baseKit = presetAssets.kit || presetAssets.kitImage || row.kit || row.kitImage;
      const assets = resolveLatestTeamAssets(row.team, baseLogo, baseKit);
      const logoSrc = escapeAttr(normalizeLogoSrc((assets && assets.logo) || DEFAULT_LOGO));
      const rawKit = (assets && assets.kit) || baseKit;
      const showKit = hasCustomKit(rawKit);
      const kitSrc = escapeAttr((showKit ? rawKit : '') || DEFAULT_KIT);
      const logoClass = hasCustomLogo(assets && assets.logo) ? 'team-standings-logo' : 'team-standings-logo is-generic';
      const kitClass = showKit ? 'team-standings-kit' : 'team-standings-kit is-generic';
      const attrName = escapeAttr(row.team || '');
      const attrLogo = logoSrc;
      const attrKit = kitSrc;
      return `
          <tr${classAttr}>
            <td>${idx + 1}</td>
            <td>
              <div class="team-standings-cell" data-team-name="${attrName}" data-default-logo="${attrLogo}" data-default-kit="${attrKit}">
                <span class="team-standings-name">${teamLabel}</span>
                <div class="team-standings-media">
                  <img data-team-logo="true" src="${logoSrc}" alt="${teamLabel} logo" class="${logoClass}">
                  <img data-team-kit="true" src="${kitSrc}" alt="${teamLabel} kit" class="${kitClass}">
                </div>
              </div>
            </td>
        <td>${row.played || 0}</td>
        <td>${row.wins || 0}</td>
        <td>${row.draws || 0}</td>
        <td>${row.losses || 0}</td>
        <td>${row.goalsFor || 0}</td>
        <td>${row.goalsAgainst || 0}</td>
        <td>${row.goalDiff}</td>
        <td>${row.points || 0}</td>
      </tr>
    `;
    }).join('');
    return `
      <table class="standings-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Team</th>
            <th>P</th>
            <th>W</th>
            <th>D</th>
            <th>L</th>
            <th>GF</th>
            <th>GA</th>
            <th>GD</th>
            <th>Pts</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  }

  function standingsTableHasGames(table){
    if (!table || typeof table !== 'object') return false;
    const values = Object.values(table);
    if (!values.length) return false;
    return values.some(rec=>{
      if (!rec || typeof rec !== 'object') return false;
      return (rec.played || 0) > 0
        || (rec.wins || 0) > 0
        || (rec.draws || 0) > 0
        || (rec.losses || 0) > 0
        || (rec.goalsFor || 0) > 0
        || (rec.goalsAgainst || 0) > 0
        || (rec.points || 0) > 0;
    });
  }

  function defaultStandingsRecord(){
    return { played:0, wins:0, draws:0, losses:0, goalsFor:0, goalsAgainst:0, points:0 };
  }

  function ensureStandingsRecord(record){
    const base = record || defaultStandingsRecord();
    ['played','wins','draws','losses','goalsFor','goalsAgainst','points'].forEach(key=>{
      if (typeof base[key] !== 'number' || !Number.isFinite(base[key])){
        base[key] = 0;
      }
    });
    return base;
  }

  function applyStandingsFromScore(homeRec, awayRec, homeScore, awayScore){
    if (!Number.isFinite(homeScore) || !Number.isFinite(awayScore)) return;
    ensureStandingsRecord(homeRec);
    ensureStandingsRecord(awayRec);
    homeRec.played += 1;
    awayRec.played += 1;
    homeRec.goalsFor += homeScore;
    homeRec.goalsAgainst += awayScore;
    awayRec.goalsFor += awayScore;
    awayRec.goalsAgainst += homeScore;
    if (homeScore > awayScore){
      homeRec.wins += 1;
      homeRec.points += 3;
      awayRec.losses += 1;
    } else if (homeScore < awayScore){
      awayRec.wins += 1;
      awayRec.points += 3;
      homeRec.losses += 1;
    } else {
      homeRec.draws += 1;
      awayRec.draws += 1;
      homeRec.points += 1;
      awayRec.points += 1;
    }
  }

  function extractMatchScoreForStandings(match){
    if (!match) return null;
    if (match.result && typeof match.result === 'object'){
      const fromResult = normalizeScoreObject({
        homeScore: match.result.homeScore,
        awayScore: match.result.awayScore
      });
      if (fromResult) return fromResult;
    }
    const fromScore = normalizeScoreObject(match.score);
    if (fromScore) return fromScore;
    const fromDirect = normalizeScoreObject({ homeScore: match.homeScore, awayScore: match.awayScore });
    if (fromDirect) return fromDirect;
    return null;
  }

  function computeLeagueStandingsFromFixtures(fixtures, teamNames){
    const table = {};
    (teamNames || []).forEach(name=>{
      if (!name) return;
      table[name] = ensureStandingsRecord(defaultStandingsRecord());
    });
    (fixtures || []).forEach(round=>{
      const matches = (round && Array.isArray(round.matches)) ? round.matches : [];
      matches.forEach(match=>{
        if (!match || !match.home || !match.away) return;
        if (match.home === 'BYE' || match.away === 'BYE') return;
        const score = extractMatchScoreForStandings(match);
        if (!score) return;
        const homeRec = table[match.home] ? ensureStandingsRecord(table[match.home]) : ensureStandingsRecord(defaultStandingsRecord());
        const awayRec = table[match.away] ? ensureStandingsRecord(table[match.away]) : ensureStandingsRecord(defaultStandingsRecord());
        applyStandingsFromScore(homeRec, awayRec, score.home, score.away);
        table[match.home] = homeRec;
        table[match.away] = awayRec;
      });
    });
    return table;
  }

  function renderBracketView(fixtures, opts={}){
    if (!fixtures || fixtures.length === 0){
      return '<p class="muted">No bracket available.</p>';
    }
    const rounds = fixtures.filter(block=>{
      if (!block || !block.matches || !block.matches.length) return false;
      const slug = slugRoundLabel(block.round);
      if (slug === 'champion') return false;
      if (isGroupRound(block.round)) return false;
      return true;
    });
    if (!rounds.length){
      return '<p class="muted">No bracket available.</p>';
    }
    const roundLocks = computeRoundLocks(rounds);
    const columns = rounds.map((block, idx)=>{
      const lockState = roundLocks[idx] || { locked:false };
      const matchesHtml = block.matches.map(match=>renderBracketMatch(match, block.round, opts, lockState)).join('');
      return `<div class="bracket-column"><h5>${block.round}</h5>${matchesHtml}</div>`;
    });
    const championMeta = getChampionMeta(fixtures);
    const includeTrophy = opts && opts.mode === 'cup' ? !!(championMeta && championMeta.name) : true;
    if (includeTrophy){
      const trophyColumn = `<div class="bracket-column trophy-column">${renderTrophyCard(championMeta)}</div>`;
      columns.push(trophyColumn);
    }
    return `<div class="bracket-view">${columns.join('')}</div>`;
}

function renderBracketMatch(match, roundLabel, opts, lockState = {}){
  const homeIsBye = !match.home || match.home === 'BYE';
  const awayIsBye = !match.away || match.away === 'BYE';
  if (homeIsBye && awayIsBye){
      return '';
    }
  if (homeIsBye || awayIsBye){
      const advancingName = homeIsBye ? match.away : match.home;
      const advancingLogo = homeIsBye ? match.awayLogo : match.homeLogo;
      const advancingKit = homeIsBye ? match.awayKit : match.homeKit;
      const byeName = homeIsBye ? match.home : match.away;
      const advancingAssets = resolveLatestTeamAssets(advancingName, advancingLogo, advancingKit);
      const byeAssets = resolveLatestTeamAssets(byeName || 'BYE', homeIsBye ? match.homeLogo : match.awayLogo, homeIsBye ? match.homeKit : match.awayKit);
      return `
        <div class="bracket-match bye-match">
          ${teamLineMarkup(advancingName, null, advancingLogo, advancingKit, { resolvedAssets: advancingAssets })}
          ${teamLineMarkup(byeName || 'BYE', null, homeIsBye ? match.homeLogo : match.awayLogo, homeIsBye ? match.homeKit : match.awayKit, { resolvedAssets: byeAssets })}
          <div class="bracket-leg-label">${match.note || `${advancingName || 'Team'} advances (bye)`}</div>
        </div>
      `;
    }
  const legs = Array.isArray(match.legs) && match.legs.length ? match.legs : [match];
  const displayScore = getMatchDisplayScore(match);
  const locked = !!lockState.locked;
  const lockReason = lockState.lockReason || lockState.lockMessage || PREVIOUS_ROUND_LOCK_MESSAGE;
  const baseHomeAssets = resolveLatestTeamAssets(match.home, match.homeLogo, match.homeKit);
  const baseAwayAssets = resolveLatestTeamAssets(match.away, match.awayLogo, match.awayKit);
  const teamRows = `
    ${teamLineMarkup(match.home, displayScore.home, match.homeLogo, match.homeKit, { resolvedAssets: baseHomeAssets })}
    ${teamLineMarkup(match.away, displayScore.away, match.awayLogo, match.awayKit, { resolvedAssets: baseAwayAssets })}
  `;
  const legControls = legs.map((leg, idx)=>{
      const legNumber = leg.leg || idx + 1;
      const label = match.twoLegged ? `Leg ${legNumber}` : 'Play';
      const legScore = leg.score || (match.result && !match.twoLegged ? { home: match.result.homeScore, away: match.result.awayScore } : null);
      const scoreMarkup = legScore ? `<div class="leg-score"><span>${legScore.home}</span><span>-</span><span>${legScore.away}</span></div>` : '';
      const legFinished = leg.finished || match.finished;
      const legHomeAssets = resolveLatestTeamAssets(leg.home || match.home, leg.homeLogo || match.homeLogo, leg.homeKit || match.homeKit);
      const legAwayAssets = resolveLatestTeamAssets(leg.away || match.away, leg.awayLogo || match.awayLogo, leg.awayKit || match.awayKit);
      const actionMarkup = legFinished ? '' : simButtonMarkup({
        home: leg.home || match.home,
        away: leg.away || match.away,
        homeLogo: legHomeAssets.logo || DEFAULT_LOGO,
        awayLogo: legAwayAssets.logo || DEFAULT_LOGO,
        homeKit: legHomeAssets.kit || '',
        awayKit: legAwayAssets.kit || '',
        round: match.twoLegged ? `${roundLabel} • Leg ${legNumber}` : roundLabel,
        leg: legNumber,
        twoLegged: !!match.twoLegged,
        context: opts,
        label: 'Sim',
        matchId: match.id,
        played: legFinished,
        locked,
        lockReason: locked ? lockReason : ''
      });
      return `
        <div class="bracket-leg-controls">
          <span class="bracket-leg-label">${label}</span>
          ${scoreMarkup || actionMarkup}
        </div>
      `;
    }).join('');
    const winnerMarkup = match.winner ? `<div class="leg-score">Winner: ${match.winner}</div>` : (match.draw ? `<div class="leg-score">Result: Draw</div>` : '');
    const penaltyMarkup = match.penalties ? `<div class="penalty-note">Penalties: ${match.penalties.home}-${match.penalties.away}</div>` : '';
    return `
      <div class="bracket-match${match.twoLegged ? ' two-leg' : ''}">
        ${teamRows}
        ${winnerMarkup}
        ${penaltyMarkup}
        ${legControls}
      </div>
    `;
  }

  function simButtonMarkup(config){
    const label = config.label || 'Sim';
    const attrs = {
      home: config.home || '',
      away: config.away || '',
      round: config.round || '',
      leg: config.leg || '',
      twoLegged: config.twoLegged ? 'true' : 'false',
      mode: (config.context && config.context.mode) || '',
      competition: (config.context && config.context.competitionId) || '',
      competitionName: (config.context && config.context.competitionName) || '',
      leagueId: (config.context && config.context.leagueId) || '',
      returnUrl: (config.context && config.context.returnUrl) || '',
      matchId: config.matchId || '',
      homeAway: config.homeAway || (config.context && config.context.homeAway) || false,
      homeLogo: config.homeLogo || '',
      awayLogo: config.awayLogo || '',
      homeKit: config.homeKit || '',
      awayKit: config.awayKit || '',
      played: !!config.played
    };
    const placeholderLocked = /#\d+/i.test(attrs.home) || /#\d+/i.test(attrs.away);
    const locked = placeholderLocked || !!config.locked;
    const lockReason = config.lockReason
      || (placeholderLocked ? 'Finish all group matches before playing knockout ties.' : '');
    const lockAttrs = locked
      ? `data-locked="true"${lockReason ? ` data-lock-message="${escapeAttr(lockReason)}" title="${escapeAttr(lockReason)}"` : ''} disabled`
      : '';
    return `
      <button class="sim-btn"
        data-home="${attrs.home}"
        data-away="${attrs.away}"
        data-home-logo="${escapeAttr(attrs.homeLogo)}"
        data-away-logo="${escapeAttr(attrs.awayLogo)}"
        data-home-kit="${escapeAttr(attrs.homeKit)}"
        data-away-kit="${escapeAttr(attrs.awayKit)}"
        data-round="${attrs.round}"
        data-leg="${attrs.leg}"
        data-two-legged="${attrs.twoLegged}"
        data-mode="${attrs.mode}"
        data-competition="${attrs.competition}"
        data-competition-name="${attrs.competitionName}"
        data-league-id="${attrs.leagueId}"
        data-match-id="${attrs.matchId}"
        data-home-away="${attrs.homeAway ? 'true' : 'false'}"
        data-return-url="${attrs.returnUrl}"
        data-played="${attrs.played ? 'true' : 'false'}"
        ${lockAttrs}>
        ${label}
      </button>
    `;
  }

  function generateLeagueFixtures(teams, seasonType){
    const preparedTeams = attachAssetsToTeams(teams || []);
    const names = preparedTeams.map(t=>t.name);
    const teamLookup = buildTeamLookup(preparedTeams);
    if (names.length < 2) return [];
    const doubleRound = seasonType === 'double';
    const schedule = (MS && typeof MS.buildBalancedRoundRobinSchedule === 'function')
      ? MS.buildBalancedRoundRobinSchedule(names, { doubleRound, maxHomeStreak: 2 })
      : null;

    const fallbackSchedule = ()=>{
      const list = names.slice();
      if (list.length % 2 === 1) list.push('BYE');
      const fixtures = [];
      let rotation = shuffleArray(list);
      const totalRounds = list.length - 1;
      for (let round = 0; round < totalRounds; round++){
        const matches = [];
        for (let i = 0; i < list.length / 2; i++){
          const home = rotation[i];
          const away = rotation[rotation.length - 1 - i];
          if (home !== 'BYE' && away !== 'BYE'){
            matches.push({ home, away });
          }
        }
        fixtures.push({ round, matches });
        const last = rotation.pop();
        rotation.splice(1, 0, last);
      }
      if (doubleRound){
        const mirrored = fixtures.map(r => ({
          round: r.round + totalRounds,
          matches: r.matches.map(m => ({ home: m.away, away: m.home }))
        }));
        fixtures.push(...mirrored);
      }
      return fixtures;
    };

    const rounds = Array.isArray(schedule) && schedule.length ? schedule : fallbackSchedule();
    const fixtures = rounds.map((round, idx) => {
      const matches = (round.matches || round).map((m, i)=>({
        id:`league_${Date.now()}_${idx}_${i}`,
        home: m.home,
        away: m.away,
        origHome: m.home,
        origAway: m.away,
        homeLogo: getLogoForTeam(m.home, teamLookup),
        awayLogo: getLogoForTeam(m.away, teamLookup),
        homeKit: getKitForTeam(m.home, teamLookup),
        awayKit: getKitForTeam(m.away, teamLookup)
      }));
      return { round: `Round ${idx + 1}`, matches };
    });

    return pruneFixtureCollection(fixtures);
  }

function nextPowerOfTwo(n){
  let size = 1;
  while (size < n){
    size *= 2;
  }
  return size;
}

function buildSeedOrder(size){
  if (size <= 1) return [1];
  if (size === 2) return [1,2];
  const previous = buildSeedOrder(size / 2);
  const order = [];
  for (let i = 0; i < previous.length; i++){
    order.push(previous[i]);
    order.push(size + 1 - previous[i]);
  }
  return order;
}

function applyBracketSeeding(entries, bracketSize){
  const order = buildSeedOrder(bracketSize);
  const positionMap = new Map();
  order.forEach((seed, idx)=>positionMap.set(seed, idx));
  const seeded = new Array(bracketSize).fill('BYE');
  entries.forEach((entry, idx)=>{
    const seedNumber = idx + 1;
    const slot = positionMap.get(seedNumber);
    if (slot !== undefined){
      seeded[slot] = entry;
    }
  });
  return seeded;
}

function parseGroupPlaceholder(value){
  if (!value || typeof value !== 'string') return null;
  const match = value.match(GROUP_PLACEHOLDER_REGEX);
  if (!match) return null;
  return {
    group: `Group ${match[1].toUpperCase()}`,
    rank: parseInt(match[2], 10)
  };
}

function sameGroupEntry(a, b){
  if (a === 'BYE' || b === 'BYE') return false;
  const infoA = parseGroupPlaceholder(a);
  const infoB = parseGroupPlaceholder(b);
  return infoA && infoB && infoA.group === infoB.group;
}

function avoidSameGroupFirstRound(entries){
  const arr = entries.slice();
  function swapCandidate(index){
    for (let j = 0; j < arr.length; j++){
      if (Math.floor(j / 2) === Math.floor(index / 2)) continue;
      if (arr[j] === 'BYE') continue;
      if (sameGroupEntry(arr[index], arr[j])) continue;
      const partner = j % 2 === 0 ? j + 1 : j - 1;
      if (partner < 0 || partner >= arr.length) continue;
      if (arr[partner] !== 'BYE' && sameGroupEntry(arr[partner], arr[index ^ 1])) continue;
      const tmp = arr[index];
      arr[index] = arr[j];
      arr[j] = tmp;
      return true;
    }
    return false;
  }
  for (let i = 0; i < arr.length; i += 2){
    const home = arr[i];
    const away = arr[i + 1];
    if (home === 'BYE' || away === 'BYE') continue;
    if (!sameGroupEntry(home, away)) continue;
    if (!swapCandidate(i + 1)){
      swapCandidate(i);
    }
  }
  return arr;
}

function chunkTeams(list, size){
  const res = [];
  for (let i = 0; i < list.length; i += size){
    res.push(list.slice(i, i + size));
  }
  return res;
}

function normalizeManualGroupSeed(manualGroups){
  if (!Array.isArray(manualGroups)) return null;
  const normalized = manualGroups.map(entry=>{
    if (!entry) return null;
    if (Array.isArray(entry)){
      return entry.filter(Boolean);
    }
    if (entry.teams && Array.isArray(entry.teams)){
      return entry.teams.filter(Boolean);
    }
    return null;
  }).filter(group=>group && group.length);
  return normalized.length ? normalized : null;
}

  function buildGroupRounds(names, teamLookup, groupSize, manualSeed, homeAndAway = false){
    const size = Math.max(3, groupSize || 4);
    let pools = [];
    if (manualSeed && manualSeed.length){
      pools = manualSeed.map(group=>group.filter(Boolean));
    } else {
      pools = chunkTeams(names.filter(Boolean), size);
    }
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const labelForIndex = (idx)=> alphabet[idx] ? `Group ${alphabet[idx]}` : `Group ${idx + 1}`;
    const groupRoundsPerGroup = [];
    const groupMeta = [];
    const baseTime = Date.now();

    pools.forEach((group, idx)=>{
      const label = labelForIndex(idx);
      const participants = group.slice();
      groupMeta.push({ label, teams: group.slice() });
      if (participants.length % 2 === 1){
        participants.push('BYE');
      }
      const singleLapRounds = participants.length - 1;
      const half = participants.length / 2;
      const rotation = participants.slice();
      let matchCounter = 0;
      const matchdays = [];

      for (let roundIndex = 0; roundIndex < singleLapRounds; roundIndex++){
        const matchdayMatches = [];
        for (let i = 0; i < half; i++){
          const home = rotation[i];
          const away = rotation[rotation.length - 1 - i];
          if (home === 'BYE' || away === 'BYE') continue;
          matchdayMatches.push({
            id: `group_${baseTime}_${idx}_${matchCounter++}`,
            home,
            away,
            origHome: home,
            origAway: away,
            homeLogo: getLogoForTeam(home, teamLookup),
            awayLogo: getLogoForTeam(away, teamLookup),
            homeKit: getKitForTeam(home, teamLookup),
            awayKit: getKitForTeam(away, teamLookup),
            groupLabel: label
          });
        }
        matchdays.push({
          round: `${label} • Matchday ${roundIndex + 1}`,
          matches: matchdayMatches,
          groupTeams: group.slice(),
          groupLabel: label
        });
        const tail = rotation.pop();
        rotation.splice(1, 0, tail);
      }

      if (homeAndAway){
        const firstLapLength = matchdays.length;
        matchdays.slice(0, firstLapLength).forEach((roundObj, idx2)=>{
          const swapped = roundObj.matches.map(match=>({
            id: `group_${baseTime}_${idx}_${matchCounter++}`,
            home: match.away,
            away: match.home,
            origHome: match.away,
            origAway: match.home,
            homeLogo: match.awayLogo,
            awayLogo: match.homeLogo,
            homeKit: match.awayKit,
            awayKit: match.homeKit,
            groupLabel: label
          }));
          matchdays.push({
            round: `${label} • Matchday ${firstLapLength + idx2 + 1}`,
            matches: swapped,
            groupTeams: roundObj.groupTeams,
            groupLabel: label
          });
        });
      }

      groupRoundsPerGroup.push(matchdays);
    });

    // Interleave matchdays across groups: all Matchday 1 (A,B,C...) then Matchday 2, etc.
    const maxMatchdays = Math.max(0, ...groupRoundsPerGroup.map(grp=>grp.length));
    const interleaved = [];
    for (let day = 0; day < maxMatchdays; day++){
      groupRoundsPerGroup.forEach(grp=>{
        if (grp[day]){
          interleaved.push(grp[day]);
        }
      });
    }

    return { rounds: interleaved, groups: groupMeta };
  }

function buildManualBracketEntrants(pairs, fallbackNames){
  if (!Array.isArray(pairs) || !pairs.length) return null;
  const entrants = [];
  pairs.forEach(pair=>{
    const home = pair && pair.home ? pair.home : 'BYE';
    const away = pair && pair.away ? pair.away : 'BYE';
    entrants.push(home || 'BYE', away || 'BYE');
  });
  return entrants;
}

  function generateCupFixtures(teams, options = {}){
  const preparedTeams = attachAssetsToTeams(teams || []);
  const names = preparedTeams.map(t=>t.name);
  const teamLookup = buildTeamLookup(preparedTeams);
  const twoLegged = Boolean(options.twoLegged);
  const homeAndAway = Boolean(options.homeAndAway);
  const format = options.format || 'knockout';
  const groupSize = Math.max(3, parseInt(options.groupSize, 10) || 4);
  const groupQualifiers = Math.max(1, Math.min(parseInt(options.groupQualifiers, 10) || 2, groupSize));
  const manualGroupSeed = normalizeManualGroupSeed(options.manualGroups);
  const manualBracketSeed = Array.isArray(options.manualBracket) ? options.manualBracket : null;
  if (names.length < 2) return [];
  let entrants = names.slice();
  const uniqueGroupLabels = [];
  const rounds = [];
  if (format === 'groups_knockout'){
    const shuffledNames = manualGroupSeed ? names.slice() : shuffleArray(names);
    const groupData = buildGroupRounds(shuffledNames, teamLookup, groupSize, manualGroupSeed, homeAndAway);
    rounds.push(...groupData.rounds);
    groupData.groups.forEach(meta=>{
      uniqueGroupLabels.push(meta.label);
    });
      const placeholders = [];
      for (let seed = 1; seed <= groupQualifiers; seed++){
        uniqueGroupLabels.forEach(label=>{
          placeholders.push(`${label} #${seed}`);
        });
      }
      entrants = placeholders.length ? placeholders : names.slice();
    }
    const bracketSize = Math.min(Math.max(nextPowerOfTwo(entrants.length), 2), 64);
    if (format !== 'groups_knockout' && manualBracketSeed && manualBracketSeed.length){
      const manualEntrants = buildManualBracketEntrants(manualBracketSeed, entrants);
      if (manualEntrants && manualEntrants.length){
        entrants = manualEntrants;
      }
    }
    let seeded = applyBracketSeeding(entrants, bracketSize);
    seeded = avoidSameGroupFirstRound(seeded);
    entrants = seeded;
    let matchCounter = 0;
    let matchNumberSeq = 1;

    while (entrants.length > 1){
      const matches = [];
      const nextRound = [];
      for (let i = 0; i < entrants.length; i += 2){
        const home = entrants[i];
        const away = entrants[i + 1];
        if (home === 'BYE' && away === 'BYE'){
          continue;
        }
        if (home === 'BYE' || away === 'BYE'){
          const adv = home === 'BYE' ? away : home;
          matches.push({
            matchNumber: matchNumberSeq++,
            home,
            away,
            note: `${adv} advances (bye)`,
            winner: adv,
            finished: true,
            played: true,
            result: { homeScore:0, awayScore:0 },
            homeLogo: getLogoForTeam(home, teamLookup),
            awayLogo: getLogoForTeam(away, teamLookup),
            homeKit: getKitForTeam(home, teamLookup),
            awayKit: getKitForTeam(away, teamLookup)
          });
          nextRound.push(adv);
        } else {
          const matchRecord = {
            id: `match_${Date.now()}_${matchCounter++}`,
            matchNumber: matchNumberSeq++,
            home,
            away,
            origHome: home,
            origAway: away,
            homeLogo: getLogoForTeam(home, teamLookup),
            awayLogo: getLogoForTeam(away, teamLookup),
            homeKit: getKitForTeam(home, teamLookup),
            awayKit: getKitForTeam(away, teamLookup)
          };
          if (twoLegged){
            matchRecord.twoLegged = true;
            matchRecord.legs = [
              { leg: 1, home, away, homeLogo: matchRecord.homeLogo, awayLogo: matchRecord.awayLogo, homeKit: matchRecord.homeKit, awayKit: matchRecord.awayKit },
              { leg: 2, home: away, away: home, homeLogo: matchRecord.awayLogo, awayLogo: matchRecord.homeLogo, homeKit: matchRecord.awayKit, awayKit: matchRecord.homeKit }
            ];
          }
          matches.push(matchRecord);
          nextRound.push(`Winner of Match ${matchRecord.matchNumber}`);
        }
      }
      rounds.push({ round: roundLabel(Math.max(2, entrants.length)), matches });
      entrants = nextRound;
      if (entrants.length === 1){
        rounds.push({ round: 'Champion', matches: [{ id:`match_${Date.now()}_${matchCounter++}`, home: entrants[0], away: '', origHome: entrants[0], origAway: '', note: 'Cup Winner TBD', homeLogo: getLogoForTeam(entrants[0], teamLookup), awayLogo: DEFAULT_LOGO }] });
      }
    }

    return pruneFixtureCollection(rounds);
  }

  function ensureMatchIdentifiers(fixtures){
    let counter = 0;
    let changed = false;
    (fixtures || []).forEach(round=>{
      (round.matches || []).forEach(match=>{
        if (match && !match.id && match.home && match.away){
          match.id = `match_${Date.now()}_${counter++}`;
          if (Array.isArray(match.legs)){
            match.legs = match.legs.map(leg=>Object.assign({}, leg));
          }
          changed = true;
        }
        if (match){
          if (!match.origHome) match.origHome = typeof match.home === 'string' ? match.home : (match.home && match.home.name) || match.home;
          if (!match.origAway) match.origAway = typeof match.away === 'string' ? match.away : (match.away && match.away.name) || match.away;
          if (!match.homeLogo){
            match.homeLogo = DEFAULT_LOGO;
          }
          if (!match.awayLogo){
            match.awayLogo = DEFAULT_LOGO;
          }
          if (!match.homeKit){
            match.homeKit = '';
          }
          if (!match.awayKit){
            match.awayKit = '';
          }
          if (Array.isArray(match.legs)){
            match.legs = match.legs.map(leg=>{
              if (!leg) return leg;
              if (!leg.homeLogo){
                leg.homeLogo = DEFAULT_LOGO;
              }
              if (!leg.awayLogo){
                leg.awayLogo = DEFAULT_LOGO;
              }
              if (!leg.homeKit){
                leg.homeKit = '';
              }
              if (!leg.awayKit){
                leg.awayKit = '';
              }
              return leg;
            });
          }
        }
      });
    });
    return changed;
  }

  function isGroupRound(label){
    return /^group\s/i.test((label || '').trim());
  }

  function normalizeGroupLabel(label){
    const value = (label || '').split('•')[0].trim();
    return isGroupRound(value) ? value : '';
  }

  function normalizePlaceholderValue(value){
    return (value || '').replace(/\s+/g, ' ').trim().toLowerCase();
  }

  function ensureGroupRecord(recordMap, team, logoMap, kitMap){
    if (!team) return;
    if (!recordMap[team]){
      recordMap[team] = {
        team,
        played:0,
        wins:0,
        draws:0,
        losses:0,
        goalsFor:0,
        goalsAgainst:0,
        points:0,
        form:[],
        logo: logoMap ? (logoMap[normalizeTeamName(team)] || DEFAULT_LOGO) : DEFAULT_LOGO,
        kit: kitMap ? (kitMap[normalizeTeamName(team)] || '') : ''
      };
    } else if (recordMap[team]){
      if (logoMap){
        recordMap[team].logo = logoMap[normalizeTeamName(team)] || recordMap[team].logo || DEFAULT_LOGO;
      }
      if (kitMap){
        recordMap[team].kit = kitMap[normalizeTeamName(team)] || recordMap[team].kit || '';
      }
    }
  }

  function buildLogoMapFromFixtures(fixtures){
    const map = {};
    (fixtures || []).forEach(round=>{
      (round.matches || []).forEach(match=>{
        if (!match) return;
        const homeKey = normalizeTeamKey(match.origHome || match.home);
        if (homeKey){
          map[homeKey] = resolveLatestTeamAssets(match.origHome || match.home, match.homeLogo, match.homeKit).logo || DEFAULT_LOGO;
        }
        const awayKey = normalizeTeamKey(match.origAway || match.away);
        if (awayKey){
          map[awayKey] = resolveLatestTeamAssets(match.origAway || match.away, match.awayLogo, match.awayKit).logo || DEFAULT_LOGO;
        }
        if (Array.isArray(match.legs)){
          match.legs.forEach(leg=>{
            if (!leg) return;
            const legHome = normalizeTeamKey(leg.home);
            if (legHome){
              map[legHome] = resolveLatestTeamAssets(leg.home, leg.homeLogo, leg.homeKit).logo || DEFAULT_LOGO;
            }
            const legAway = normalizeTeamKey(leg.away);
            if (legAway){
              map[legAway] = resolveLatestTeamAssets(leg.away, leg.awayLogo, leg.awayKit).logo || DEFAULT_LOGO;
            }
          });
        }
      });
    });
    return map;
  }

  function buildKitMapFromFixtures(fixtures){
    const map = {};
    (fixtures || []).forEach(round=>{
      (round.matches || []).forEach(match=>{
        if (!match) return;
        const homeKey = normalizeTeamKey(match.origHome || match.home);
        if (homeKey){
          map[homeKey] = resolveLatestTeamAssets(match.origHome || match.home, match.homeLogo, match.homeKit).kit || '';
        }
        const awayKey = normalizeTeamKey(match.origAway || match.away);
        if (awayKey){
          map[awayKey] = resolveLatestTeamAssets(match.origAway || match.away, match.awayLogo, match.awayKit).kit || '';
        }
        if (Array.isArray(match.legs)){
          match.legs.forEach(leg=>{
            if (!leg) return;
            const legHome = normalizeTeamKey(leg.home);
            if (legHome){
              map[legHome] = resolveLatestTeamAssets(leg.home, leg.homeLogo, leg.homeKit).kit || '';
            }
            const legAway = normalizeTeamKey(leg.away);
            if (legAway){
              map[legAway] = resolveLatestTeamAssets(leg.away, leg.awayLogo, leg.awayKit).kit || '';
            }
          });
        }
      });
    });
    return map;
  }

  function applyGroupResult(record, goalsFor, goalsAgainst){
    if (!record) return;
    record.played += 1;
    record.goalsFor += goalsFor;
    record.goalsAgainst += goalsAgainst;
    if (goalsFor > goalsAgainst){
      record.wins += 1;
      record.points += 3;
      record.form.push('W');
    } else if (goalsFor < goalsAgainst){
      record.losses += 1;
      record.form.push('L');
    } else {
      record.draws += 1;
      record.points += 1;
      record.form.push('D');
    }
    if (record.form.length > 5){
      record.form = record.form.slice(-5);
    }
  }

  function sortGroupRecords(records){
    return records.sort((a,b)=>{
      if (b.points !== a.points) return b.points - a.points;
      const gdA = a.goalsFor - a.goalsAgainst;
      const gdB = b.goalsFor - b.goalsAgainst;
      if (gdB !== gdA) return gdB - gdA;
      if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
      return a.team.localeCompare(b.team);
    });
  }

  function computeGroupTables(fixtures){
    const groups = {};
    const logoMap = buildLogoMapFromFixtures(fixtures);
    const kitMap = buildKitMapFromFixtures(fixtures);
    (fixtures || []).forEach(round=>{
      const label = normalizeGroupLabel(round.round);
      if (!label) return;
      groups[label] = groups[label] || { label, records:{}, participants:new Set(), schedule:{} };
      const bucket = groups[label];
      (round.groupTeams || []).forEach(team=>bucket.participants.add(team));
      (round.matches || []).forEach(match=>{
        if (!match) return;
        const home = match.origHome || match.home;
        const away = match.origAway || match.away;
        if (home) bucket.participants.add(home);
        if (away) bucket.participants.add(away);
        ensureGroupRecord(bucket.records, home, logoMap, kitMap);
        ensureGroupRecord(bucket.records, away, logoMap, kitMap);
        if (home){
          const key = normalizeTeamKey(home);
          bucket.schedule[key] = (bucket.schedule[key] || 0) + 1;
        }
        if (away){
          const key = normalizeTeamKey(away);
          bucket.schedule[key] = (bucket.schedule[key] || 0) + 1;
        }
        if (match.result && typeof match.result.homeScore === 'number' && typeof match.result.awayScore === 'number'){
          applyGroupResult(bucket.records[home], match.result.homeScore, match.result.awayScore);
          applyGroupResult(bucket.records[away], match.result.awayScore, match.result.homeScore);
        }
      });
    });
    return Object.values(groups).map(group=>{
      group.participants.forEach(team=>{
        ensureGroupRecord(group.records, team, logoMap, kitMap);
      });
      const records = sortGroupRecords(Object.values(group.records).map(record=>{
        return Object.assign({}, record, {
          goalDiff: record.goalsFor - record.goalsAgainst
        });
      }));
      const size = Math.max(group.participants.size, records.length);
      const scheduledMax = Math.max(0, ...Object.values(group.schedule || {}));
      const expectedMatches = Math.max(scheduledMax, size > 0 ? size - 1 : 0);
      const complete = records.length > 0 && records.every(rec => rec.played === expectedMatches);
      return { label: group.label, records, complete, expectedMatches };
    });
  }

  function applyGroupPlacementsLocal(fixtures, tables, qualifierCount){
    if (!fixtures || !tables || !tables.length) return fixtures;
    const limit = Math.max(1, qualifierCount || 2);
    const placementMap = {};
    tables.forEach(group=>{
      if (!group || !group.complete || !Array.isArray(group.records)) return;
      group.records.slice(0, limit).forEach((record, idx)=>{
        if (!record || !record.team) return;
        const key = normalizePlaceholderValue(`${group.label} #${idx + 1}`);
        placementMap[key] = record.team;
      });
    });
    if (!Object.keys(placementMap).length) return fixtures;
    const logoMap = buildLogoMapFromFixtures(fixtures);
    const kitMap = buildKitMapFromFixtures(fixtures);
    const replaceValue = (value)=>{
      if (!value) return value;
      const normalized = normalizePlaceholderValue(value);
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
          replacement.homeLogo = logoMap[normalizeTeamName(newHome)] || match.homeLogo || '';
          replacement.homeKit = kitMap[normalizeTeamName(newHome)] || match.homeKit || '';
        }
        if (newAway !== match.away){
          changed = true;
          replacement.away = newAway;
          replacement.awayLogo = logoMap[normalizeTeamName(newAway)] || match.awayLogo || '';
          replacement.awayKit = kitMap[normalizeTeamName(newAway)] || match.awayKit || '';
        }
        let legs = match.legs;
        if (Array.isArray(match.legs)){
          legs = match.legs.map(leg=>{
            if (!leg) return leg;
            const legHome = replaceValue(leg.home);
            const legAway = replaceValue(leg.away);
            if (legHome !== leg.home || legAway !== leg.away){
              const assetsHome = resolveLatestTeamAssets(legHome, leg.homeLogo, leg.homeKit);
              const assetsAway = resolveLatestTeamAssets(legAway, leg.awayLogo, leg.awayKit);
              return Object.assign({}, leg, {
                home: legHome,
                away: legAway,
                homeLogo: assetsHome.logo || leg.homeLogo || logoMap[normalizeTeamName(legHome)] || '',
                awayLogo: assetsAway.logo || leg.awayLogo || logoMap[normalizeTeamName(legAway)] || '',
                homeKit: assetsHome.kit || leg.homeKit || kitMap[normalizeTeamName(legHome)] || '',
                awayKit: assetsAway.kit || leg.awayKit || kitMap[normalizeTeamName(legAway)] || ''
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
        if (replacement.home){
          updated.origHome = replacement.home;
        }
        if (replacement.away){
          updated.origAway = replacement.away;
        }
        return updated;
      });
      return Object.assign({}, round, { matches });
    });
  }

  function renderFormTrack(form){
    if (!form || !form.length){
      return '<span class="muted small">—</span>';
    }
    return `<div class="form-track">${form.slice(-5).map(code=>{
      const cls = code.toLowerCase() === 'w' ? 'win' : (code.toLowerCase() === 'l' ? 'loss' : 'draw');
      return `<span class="form-dot form-${cls}">${code}</span>`;
    }).join('')}</div>`;
  }

  function renderGroupTables(tables, opts = {}){
    if (!tables || !tables.length){
      return '<p class="muted small">Play group matches to see standings.</p>';
    }
    const qualifierCut = Math.max(1, parseInt(opts.qualifiers, 10) || 2);
    const content = tables.map(group=>{
      const rows = group.records.map((record, idx)=>{
        const qualifierClass = idx < qualifierCut ? ' class="qualifier-row"' : '';
        const displayName = displayTeamName(record.team);
        const safeName = escapeHtml(displayName);
        const attrName = escapeAttr(record.team || '');
        const assets = resolveLatestTeamAssets(record.team, record.logo, record.kit || record.kitImage);
        const logoSrc = escapeAttr(normalizeLogoSrc((assets && assets.logo) || DEFAULT_LOGO));
        const rawKit = (assets && assets.kit) || record.kit || record.kitImage;
        const kitValue = rawKit || DEFAULT_KIT;
        const showKit = hasCustomKit(rawKit);
        const kitSrc = escapeAttr(kitValue);
        const logoClass = hasCustomLogo(assets && assets.logo) ? 'team-standings-logo' : 'team-standings-logo is-generic';
        const kitClass = showKit ? 'team-standings-kit' : 'team-standings-kit is-generic';
        return `
          <tr${qualifierClass}>
            <td>${idx + 1}</td>
            <td>
              <div class="team-standings-cell" data-team-name="${attrName}" data-default-logo="${logoSrc}" data-default-kit="${kitSrc}">
                <span class="team-standings-name">${safeName}</span>
                <div class="team-standings-media">
                  <img src="${logoSrc}" alt="${safeName} logo" class="${logoClass}">
                  <img data-team-kit="true" src="${kitSrc}" alt="${safeName} kit" class="${kitClass}">
                </div>
              </div>
            </td>
            <td>${record.played}</td>
            <td>${record.wins}</td>
            <td>${record.draws}</td>
            <td>${record.losses}</td>
            <td>${record.goalsFor}</td>
            <td>${record.goalsAgainst}</td>
            <td>${record.goalDiff}</td>
            <td>${record.points}</td>
            <td>${renderFormTrack(record.form)}</td>
          </tr>
        `;
      }).join('');
      return `
        <div class="group-standings">
          <h5>${group.label}</h5>
          <div class="standings-scroll">
            <table class="standings-table group-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Team</th>
                  <th>P</th>
                  <th>W</th>
                  <th>D</th>
                  <th>L</th>
                  <th>GF</th>
                  <th>GA</th>
                  <th>GD</th>
                  <th>Pts</th>
                  <th>Form</th>
                </tr>
              </thead>
              <tbody>${rows || '<tr><td colspan="11" class="muted small">No data yet.</td></tr>'}</tbody>
            </table>
          </div>
        </div>
      `;
    }).join('');
    return `<div class="group-standings-grid">${content}</div>`;
  }

  function ensureTwoLegStructure(fixtures){
    let changed = false;
    (fixtures || []).forEach(round=>{
      if (isGroupRound(round.round)){
        return; // group stages should never be treated as two-legged ties
      }
      (round.matches || []).forEach(match=>{
        if (match && !match.twoLegged && match.home !== 'BYE' && match.away !== 'BYE'){
          convertToTwoLeg(match);
          changed = true;
        }
      });
    });
    return changed;
  }

  function convertToTwoLeg(match){
    const home = match.origHome || match.home;
    const away = match.origAway || match.away;
    const leg1 = { leg:1, home, away };
    if (match.result){
      leg1.score = { home: match.result.homeScore, away: match.result.awayScore };
      leg1.finished = !!match.finished;
    }
    const leg2 = { leg:2, home: away, away: home };
    match.twoLegged = true;
    match.legs = [leg1, leg2];
    match.origHome = home;
    match.origAway = away;
    delete match.result;
    delete match.finished;
  }

  function loadFormationPrefs(){
    if (typeof localStorage === 'undefined') return {};
    try{
      return JSON.parse(localStorage.getItem(FORMATION_KEY)) || {};
    }catch(err){
      return {};
    }
  }

  function saveFormationPrefs(prefs){
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(FORMATION_KEY, JSON.stringify(prefs));
  }

  function getFormationPref(team){
    if (!team || team === 'BYE') return FORMATIONS[0];
    // Prefer the club's saved lineup formation (from team page) if available.
    try{
      if (typeof MS !== 'undefined' && MS && typeof MS.getClubLineupPrefs === 'function'){
        const saved = MS.getClubLineupPrefs(team);
        if (saved && saved.formation && FORMATIONS.includes(saved.formation)){
          return saved.formation;
        }
      }
    }catch(_err){/* fallback to local storage */}
    const prefs = loadFormationPrefs();
    return prefs[team] || FORMATIONS[0];
  }

  function setFormationPref(team, formation){
    if (!team || team === 'BYE') return;
    const prefs = loadFormationPrefs();
    prefs[team] = formation;
    saveFormationPrefs(prefs);
  }

  function renderFormationSelect(team, label){
    if (!team || team === 'BYE') return '';
    const current = getFormationPref(team);
    const options = FORMATIONS.map(f=>`<option value="${f}" ${f===current?'selected':''}>${f}</option>`).join('');
    return `
      <label class="formation-field">
        <span>${label}</span>
        <select class="formation-select" data-team="${team}">
          ${options}
        </select>
      </label>
    `;
  }

  function slugRoundLabel(label){
    return (label || '').replace(/[^a-z0-9]+/gi, ' ').trim().toLowerCase();
  }

  function getMatchdayIndex(label){
    if (!label) return null;
    const match = (label || '').match(/matchday\s+(\d+)/i);
    return match ? parseInt(match[1], 10) : null;
  }

  const PREVIOUS_ROUND_LOCK_MESSAGE = 'Finish all matches in the previous round before simulating the next round.';

  function isByeMatch(match){
    if (!match) return false;
    const homeBye = !match.home || match.home === 'BYE';
    const awayBye = !match.away || match.away === 'BYE';
    return homeBye || awayBye;
  }

  function renderFixtureList(fixtures, opts={}){
    if (!fixtures || fixtures.length === 0){
      return '<p class="muted">No fixtures generated yet.</p>';
    }
    const reorderCupRoundsForDisplay = (list)=>{
      if (!Array.isArray(list)) return list;
      const champion = [];
      const groups = [];
      const knockouts = [];
      list.forEach(block=>{
        const slug = slugRoundLabel(block.round);
        if (slug === 'champion'){
          champion.push(block);
          return;
        }
        if (isGroupRound(block.round)){
          groups.push(block);
          return;
        }
        knockouts.push(block);
      });
      const pending = knockouts.filter(roundHasPendingMatches);
      const completed = knockouts.filter(block=>!roundHasPendingMatches(block));
      return [...groups, ...pending, ...completed, ...champion];
    };

    const orderedFixtures = (opts.mode === 'cup')
      ? reorderCupRoundsForDisplay(fixtures)
      : fixtures;
    const renderableFixtures = (opts.mode === 'cup')
      ? orderedFixtures.filter(block=>slugRoundLabel(block.round) !== 'champion')
      : orderedFixtures;

    const groupRounds = renderableFixtures.filter(block=>isGroupRound(block.round));
    const matchdayValues = Array.from(new Set(groupRounds.map(block=>getMatchdayIndex(block.round)).filter(num=>Number.isFinite(num)))).sort((a,b)=>a-b);
    const resolveActiveMatchday = ()=>{
      for (const day of matchdayValues){
        const hasPending = groupRounds.some(block=>getMatchdayIndex(block.round) === day && roundHasPendingMatches(block));
        if (hasPending) return day;
      }
      return matchdayValues.length ? matchdayValues[matchdayValues.length - 1] : null;
    };
    const selectedMatchday = resolveActiveMatchday();
    const leagueRoundValues = (opts.mode === 'league')
      ? Array.from(new Set(renderableFixtures
        .filter(block=>!isGroupRound(block.round) && slugRoundLabel(block.round) !== 'champion')
        .map(block=>block.round || '')
        .filter(Boolean)))
      : [];
    const resolveActiveLeagueRound = ()=>{
      for (const label of leagueRoundValues){
        const hasPending = fixtures.some(block=>(block.round || '') === label && roundHasPendingMatches(block));
        if (hasPending) return label;
      }
      return leagueRoundValues.length ? leagueRoundValues[0] : null;
    };
    const selectedLeagueRound = resolveActiveLeagueRound();
    const matchdaySelector = matchdayValues.length > 1
      ? `
        <div class="fixture-round group-matchday-control">
          <div class="fixture-round-head">
            <h4>Group Matchday</h4>
            <select data-group-matchday-select>
              ${matchdayValues.map(day=>`<option value="${day}" ${day===selectedMatchday?'selected':''}>Matchday ${day}</option>`).join('')}
            </select>
            <button class="round-sim-btn btn btn-outline small" data-group-matchday-sim>Sim matchday</button>
          </div>
        </div>
      `
      : '';
    const leagueRoundSelector = (opts.mode === 'league' && leagueRoundValues.length > 1)
      ? `
        <div class="fixture-round group-matchday-control">
          <div class="fixture-round-head">
            <h4>Round</h4>
            <select data-league-round-select>
              ${leagueRoundValues.map(label=>`<option value="${escapeAttr(label)}" ${label===selectedLeagueRound?'selected':''}>${escapeHtml(label)}</option>`).join('')}
            </select>
          </div>
        </div>
      `
      : '';
    const championMeta = getChampionMeta(fixtures);
    const hasChampion = !!championMeta.name;
    const showCupChampionBanner = opts && opts.mode === 'cup' && hasChampion;
    const championBannerMarkup = showCupChampionBanner
      ? `
        <div class="champion-panel champion-panel-cup">
          <div class="champion-banner champion-banner-stack">
            <div class="champion-stack">
              ${renderTrophyCard(championMeta)}
              <div class="champion-details champion-caption">
                <p class="muted small">Cup complete</p>
                <h4>${escapeHtml(displayTeamName(championMeta.name))}</h4>
                <p class="muted small">${escapeHtml(opts.competitionName || 'Cup')} champions</p>
              </div>
            </div>
          </div>
        </div>
      `
      : '';
    if (opts && opts.mode === 'cup' && opts.competitionId && championMeta.name){
      maybeShowChampionPopup({
        type: 'cup',
        competitionId: opts.competitionId,
        competitionName: opts.competitionName || 'Cup',
        championName: championMeta.name,
        championLogo: championMeta.logo,
        returnUrl: opts.returnUrl || ''
      });
    }
    if (championMeta.name && opts && opts.competitionId && window.MS && window.MS.competitions && typeof window.MS.competitions.markChampion === 'function'){
      const compType = opts.mode === 'league' ? 'league' : 'cup';
      window.MS.competitions.markChampion(compType, opts.competitionId, championMeta.name);
    }

    const roundsForMarkup = (opts.mode === 'cup' && !hasChampion)
      ? renderableFixtures.filter(block=>slugRoundLabel(block.round) !== 'champion')
      : renderableFixtures;
    const roundLocks = computeRoundLocks(roundsForMarkup);
    const roundsMarkup = roundsForMarkup.map((block, idx) => {
      const roundKey = slugRoundLabel(block.round);
      const lockState = roundLocks[idx] || { locked:false };
      const roundLockedMessage = lockState.locked ? PREVIOUS_ROUND_LOCK_MESSAGE : '';
      const matchday = isGroupRound(block.round) ? getMatchdayIndex(block.round) : null;
      const hideMatchday = matchdayValues.length > 0 && matchday && selectedMatchday && matchday !== selectedMatchday;
      const matchdayAttr = matchday ? ` data-group-matchday="${matchday}"` : '';
      const leagueRoundAttr = opts.mode === 'league' ? ` data-league-round="${escapeAttr(block.round || '')}"` : '';
      const hideLeagueRound = opts.mode === 'league' && leagueRoundValues.length > 0 && selectedLeagueRound && (block.round || '') !== selectedLeagueRound;
      const hiddenStyle = (hideMatchday || hideLeagueRound) ? ' style="display:none;"' : '';
      if (roundKey === 'champion'){
        const trophyCard = renderTrophyCard(championMeta);
        return `
          <div class="fixture-round champion-round"${matchdayAttr}${leagueRoundAttr}${hiddenStyle}>
            <h4>${block.round}</h4>
            <div class="champion-banner">
              ${trophyCard}
            </div>
          </div>
        `;
      }
      return `
      <div class="fixture-round"${matchdayAttr}${leagueRoundAttr}${hiddenStyle}>
        <div class="fixture-round-head">
          <h4>${block.round}</h4>
          ${renderRoundActions(block, opts, lockState)}
        </div>
        <div class="fixture-matches">
          ${block.matches.map(match => {
            const homeIsBye = !match.home || match.home === 'BYE';
            const awayIsBye = !match.away || match.away === 'BYE';
            if (homeIsBye && awayIsBye){
              return '';
            }
            if (homeIsBye || awayIsBye){
              const team = homeIsBye ? match.away : match.home;
              const teamDisplay = displayTeamName(team || '—');
              const teamLabel = escapeHtml(teamDisplay);
              const byeNote = match.note || `${teamDisplay} advances (bye)`;
              return `
                <div class="fixture-match bye-match">
                  <div class="fixture-match-row">
                    <div class="fixture-side">
                      <span class="fixture-team">${teamLabel}</span>
                    </div>
                    <span class="fixture-vs">BYE</span>
                  </div>
                  <div class="fixture-bye-note">${escapeHtml(byeNote)}</div>
                </div>
              `;
            }
            const legs = Array.isArray(match.legs) && match.legs.length ? match.legs : [match];
            return legs.map((leg, idx)=>renderMatchLeg({
              legNumber: leg.leg || idx + 1,
              label: leg.label || (match.twoLegged ? `Leg ${leg.leg || idx + 1}` : ''),
              home: leg.home || match.home,
              away: leg.away || match.away,
              homeLogo: leg.homeLogo || match.homeLogo,
              awayLogo: leg.awayLogo || match.awayLogo,
              homeKit: leg.homeKit || match.homeKit,
              awayKit: leg.awayKit || match.awayKit,
              note: leg.note || match.note || '',
              round: block.round,
              twoLegged: !!match.twoLegged,
              context: opts,
              score: leg.score || (match.result && !match.twoLegged ? { home: match.result.homeScore, away: match.result.awayScore } : null),
              finished: leg.finished || match.finished,
              totalLegs: legs.length,
              winner: match.winner,
              draw: match.draw,
              matchId: match.id,
              stats: leg.stats || (!match.twoLegged ? match.stats : null),
              penalties: match.penalties && (leg.leg || idx + 1) === legs.length ? match.penalties : null,
              locked: lockState.locked,
              lockReason: lockState.locked ? roundLockedMessage : ''
            })).join('');
          }).join('')}
        </div>
      </div>
    `}).join('');
    return `${championBannerMarkup}${matchdaySelector}${leagueRoundSelector}${roundsMarkup}`;
  }

  // Normalizes score objects across older storage formats.
  // Accepts shapes like {home, away} or {homeScore, awayScore}.
  function normalizeScoreObject(score){
    if (!score || typeof score !== 'object') return null;
    const toNumber = (value)=>{
      if (typeof value === 'number' && Number.isFinite(value)) return value;
      if (typeof value === 'string'){
        const trimmed = value.trim();
        if (!trimmed) return null;
        const parsed = Number(trimmed);
        return Number.isFinite(parsed) ? parsed : null;
      }
      return null;
    };
    const pick = (obj, keys)=>{
      for (const key of keys){
        if (!Object.prototype.hasOwnProperty.call(obj, key)) continue;
        const num = toNumber(obj[key]);
        if (num !== null) return num;
      }
      return null;
    };
    const home = pick(score, ['home', 'homeScore', 'h']);
    const away = pick(score, ['away', 'awayScore', 'a']);
    if (home === null || away === null) return null;
    return { home, away };
  }

  // ------------------------------
  // Persisted-results rehydration
  // ------------------------------
  // In production, Cup/League pages can render from the user snapshot stored
  // in localStorage where fixtures may not contain the latest played flags/
  // score objects. However, match outcomes are reliably appended into
  // `ms_user.matchHistory`. To make fixtures/standings reload-safe, we
  // re-apply the latest matchHistory results into the in-memory fixtures data
  // *on page load* before rendering.
  function normalizeRoundKey(label){
    return String(label || '').trim().toLowerCase();
  }

  function safeNumber(n){
    if (typeof n === 'number' && Number.isFinite(n)) return n;
    if (typeof n === 'string' && n.trim() !== ''){
      const v = Number(n);
      return Number.isFinite(v) ? v : null;
    }
    return null;
  }

  function extractScoreFromHistoryEntry(entry){
    if (!entry || typeof entry !== 'object') return null;
    const hs = safeNumber(entry.homeScore);
    const as = safeNumber(entry.awayScore);
    if (hs !== null && as !== null) return { home: hs, away: as };
    if (entry.score){
      return normalizeScoreObject(entry.score);
    }
    if (entry.result){
      return normalizeScoreObject(entry.result);
    }
    return null;
  }

  function historyEntryKey(entry){
    if (!entry) return '';
    const roundLabel = String(entry.round || '');
    let legNumber = safeNumber(entry && entry.leg);
    if (legNumber === null){
      const match = roundLabel.match(/\bLeg\s*(\d+)\b/i);
      if (match){
        const parsed = parseInt(match[1], 10);
        if (Number.isFinite(parsed)) legNumber = parsed;
      }
    }
    if (entry.id){
      return legNumber !== null ? `id:${entry.id}|leg:${legNumber}` : `id:${entry.id}`;
    }
    const round = normalizeRoundKey(roundLabel);
    const home = String(entry.homeTeam || entry.home || '').trim();
    const away = String(entry.awayTeam || entry.away || '').trim();
    const leg = legNumber !== null ? `|leg:${legNumber}` : '';
    return `rt:${round}|h:${home}|a:${away}${leg}`;
  }

  function buildLatestHistoryIndex(matchHistory, filter){
    const index = new Map();
    if (!Array.isArray(matchHistory)) return index;
    for (const entry of matchHistory){
      if (!entry || typeof entry !== 'object') continue;
      if (filter && filter.type && entry.type !== filter.type) continue;
      if (filter && filter.competitionName && entry.competition !== filter.competitionName) continue;
      const key = historyEntryKey(entry);
      if (!key) continue;
      const ts = safeNumber(entry.ts) || safeNumber(entry.__ts) || safeNumber(entry.time) || 0;
      const existing = index.get(key);
      const existingTs = existing ? (safeNumber(existing.ts) || 0) : -1;
      if (!existing || ts >= existingTs){
        index.set(key, entry);
      }
    }
    return index;
  }

  
  function resetMatchForRehydration(match){
    if (!match) return;
    // Base flags
    match.played = false;
    match.finished = false;
    match.draw = false;
    if ('winner' in match) delete match.winner;
    if ('penalties' in match) delete match.penalties;

    // Clear single-leg score container
    if ('result' in match) delete match.result;

    // Clear leg-level scores for two-legged ties
    if (match.twoLegged && Array.isArray(match.legs)){
      for (const leg of match.legs){
        if (!leg) continue;
        leg.played = false;
        leg.finished = false;
        if ('score' in leg) delete leg.score;
      }
    }
  }

  function resetFixturesForRehydration(fixtures){
    if (!Array.isArray(fixtures)) return;
    for (const block of fixtures){
      if (!block || !Array.isArray(block.matches)) continue;
      for (const match of block.matches){
        resetMatchForRehydration(match);
      }
    }
  }

function applyHistoryToLeg(leg, score, entry){
    if (!leg || !score) return false;
    let changed = false;
    if (!leg.score || leg.score.home !== score.home || leg.score.away !== score.away){
      leg.score = { home: score.home, away: score.away };
      changed = true;
    }
    if (!leg.finished){
      leg.finished = true;
      changed = true;
    }
    if (!leg.played){
      leg.played = true;
      changed = true;
    }
    if (entry && entry.penalties && typeof entry.penalties === 'object'){
      // Store penalties on the parent match when possible; leave legs alone.
    }
    return changed;
  }

  function applyHistoryToMatch(match, score, entry){
    if (!match || !score) return false;
    let changed = false;
    // Base flags
    if (!match.played){ match.played = true; changed = true; }
    if (!match.finished){ match.finished = true; changed = true; }

    // Winner/draw
    const winner = entry ? entry.winner : null;
    if (winner !== undefined && match.winner !== winner){
      match.winner = winner;
      changed = true;
    }
    const isDraw = winner === null && score.home === score.away;
    if (match.draw !== isDraw){
      match.draw = isDraw;
      changed = true;
    }

    // Two-legged ties: if the history clearly refers to a specific leg, apply there.
    const round = entry ? String(entry.round || '') : '';
    const legFromRound = (function(){
      const m = round.match(/\bLeg\s*(\d+)\b/i);
      if (!m) return null;
      const n = parseInt(m[1], 10);
      return Number.isFinite(n) ? n : null;
    })();
    const legNumber = safeNumber(entry && entry.leg) || legFromRound;

    if (match.twoLegged && Array.isArray(match.legs) && match.legs.length && legNumber){
      const idx = Math.max(0, Math.min(match.legs.length - 1, legNumber - 1));
      const leg = match.legs[idx];
      if (applyHistoryToLeg(leg, score, entry)){
        changed = true;
      }
    } else {
      // Standard single-leg match (or legacy two-legged save storing aggregate in result)
      if (!match.result || match.result.homeScore !== score.home || match.result.awayScore !== score.away){
        match.result = { homeScore: score.home, awayScore: score.away };
        changed = true;
      }
    }

    if (entry && entry.penalties && typeof entry.penalties === 'object'){
      const pen = normalizeScoreObject(entry.penalties);
      if (pen && (!match.penalties || match.penalties.home !== pen.home || match.penalties.away !== pen.away)){
        match.penalties = { home: pen.home, away: pen.away };
        changed = true;
      }
    }

    return changed;
  }

  function findMatchInFixturesByHistory(fixtures, entry){
    if (!Array.isArray(fixtures) || !entry) return null;

    // 1) Prefer exact ID match (the only truly unique key if present)
    const entryId = entry.id;
    if (entryId){
      for (const block of fixtures){
        if (!block || !Array.isArray(block.matches)) continue;
        for (const match of block.matches){
          if (match && match.id === entryId){
            return { block, match };
          }
        }
      }
    }

    // 2) Strict structural match: round + home + away must all match exactly.
    const roundKey = normalizeRoundKey(entry.round);
    const home = String(entry.homeTeam || entry.home || '').trim();
    const away = String(entry.awayTeam || entry.away || '').trim();

    if (!roundKey || !home || !away) return null;

    for (const block of fixtures){
      if (!block || !Array.isArray(block.matches)) continue;

      const blockRoundKey = normalizeRoundKey(block.round);

      // If the fixture block doesn't have a round label, do NOT match it. This
      // prevents a single history entry from being applied to multiple blocks.
      if (!blockRoundKey) continue;

      if (blockRoundKey !== roundKey) continue;

      for (const match of block.matches){
        if (!match) continue;
        if (String(match.home || '').trim() === home && String(match.away || '').trim() === away){
          return { block, match };
        }
      }
    }
    return null;
  }

  function rehydrateFixturesFromMatchHistory(fixtures, matchHistory, filter){
    if (!Array.isArray(fixtures) || !Array.isArray(matchHistory)) return false;
    const index = buildLatestHistoryIndex(matchHistory, filter);
    if (!index.size) return false;
    let changed = false;
    for (const entry of index.values()){
      const score = extractScoreFromHistoryEntry(entry);
      if (!score) continue;
      const found = findMatchInFixturesByHistory(fixtures, entry);
      if (!found || !found.match) continue;
      // If a swapped match was found, swap score so it remains home/away consistent.
      const effectiveScore = found.swapped ? { home: score.away, away: score.home } : score;
      if (applyHistoryToMatch(found.match, effectiveScore, entry)){
        changed = true;
      }
    }
    return changed;
  }

  function renderMatchLeg(config){
    const vsLabel = config.note ? config.note : (config.label || 'x');
    const roundLabel = config.twoLegged ? `${config.round} • Leg ${config.legNumber}` : config.round;
    const normalizedScore = normalizeScoreObject(config.score);
    const homeScore = normalizedScore ? normalizedScore.home : null;
    const awayScore = normalizedScore ? normalizedScore.away : null;
    const locked = !!config.locked;
    const lockReason = config.lockReason || PREVIOUS_ROUND_LOCK_MESSAGE;
    const homeAssets = resolveLatestTeamAssets(config.home, config.homeLogo, config.homeKit);
    const awayAssets = resolveLatestTeamAssets(config.away, config.awayLogo, config.awayKit);
    const resolvedHomeLogo = homeAssets.logo || DEFAULT_LOGO;
    const resolvedAwayLogo = awayAssets.logo || DEFAULT_LOGO;
    const resolvedHomeKit = homeAssets.kit || '';
    const resolvedAwayKit = awayAssets.kit || '';
    const statusMarkup = normalizedScore
      ? ''
      : `<div class="leg-score pending">${config.twoLegged ? config.label : 'Not played yet'}</div>`;
    const showWinner = config.winner && (!config.twoLegged || config.legNumber === config.totalLegs);
    const winnerLabel = config.winner ? escapeHtml(displayTeamName(config.winner)) : '';
    const winnerMarkup = showWinner
      ? `<div class="leg-score">Winner: ${winnerLabel}</div>`
      : (config.draw && (!config.twoLegged || config.legNumber === config.totalLegs) ? `<div class="leg-score">Result: Draw</div>` : '');
    const statsAvailable = config.finished && config.stats && config.matchId;
    const statsButtonMarkup = statsAvailable
      ? `<div class="fixture-stats-link"><button class="link-btn match-stats-btn" data-match-id="${escapeAttr(config.matchId)}" data-leg-number="${config.legNumber || ''}" data-round-label="${escapeAttr(config.round || '')}">${t('View stats', 'View stats')}</button></div>`
      : '';
    const penaltyMarkup = config.penalties
      ? `<div class="penalty-note">Penalties: ${config.penalties.home}-${config.penalties.away}</div>`
      : '';
    const actionMarkup = config.finished ? '' : simButtonMarkup({
      home: config.home,
      away: config.away,
      homeLogo: resolvedHomeLogo,
      awayLogo: resolvedAwayLogo,
      homeKit: resolvedHomeKit,
      awayKit: resolvedAwayKit,
      round: roundLabel,
      leg: config.legNumber,
      twoLegged: config.twoLegged,
      context: config.context,
      homeAway: config.context && config.context.homeAway,
      matchId: config.matchId,
      played: config.finished || false,
      locked,
      lockReason: locked ? lockReason : ''
    });
    const homeFormationMarkup = renderFormationSelect(config.home, 'Home Formation');
    const awayFormationMarkup = renderFormationSelect(config.away, 'Away Formation');
    const centerActionMarkup = actionMarkup
      ? `<div class="fixture-center-actions">${actionMarkup}</div>`
      : '';
    return `
      <div class="fixture-match compact">
        <div class="fixture-match-row compact">
          <div class="fixture-side compact home-side">
            ${teamLineMarkup(config.home, homeScore, config.homeLogo, config.homeKit, { layout:'compact', position:'home', resolvedAssets: homeAssets })}
            ${homeFormationMarkup}
          </div>
          <div class="fixture-center compact">
            <span class="fixture-vs">${vsLabel}</span>
            ${statusMarkup}
            ${winnerMarkup}
            ${statsButtonMarkup}
            ${penaltyMarkup}
            ${centerActionMarkup}
          </div>
          <div class="fixture-side compact away-side">
            ${teamLineMarkup(config.away, awayScore, config.awayLogo, config.awayKit, { layout:'compact', position:'away', resolvedAssets: awayAssets })}
            ${awayFormationMarkup}
          </div>
        </div>
      </div>
    `;
  }

  function matchHasPendingSim(match){
    if (!match || isByeMatch(match)) return false;
    if (match.twoLegged && Array.isArray(match.legs)){
      return match.legs.some(leg=>leg && !leg.finished);
    }
    return !match.finished;
  }

  function roundHasPendingMatches(block){
    if (!block || !Array.isArray(block.matches)) return false;
    return block.matches.some(matchHasPendingSim);
  }

  function areGroupRoundsComplete(fixtures){
    const groupBlocks = (fixtures || []).filter(block=>isGroupRound(block && block.round));
    if (!groupBlocks.length) return false;
    return !groupBlocks.some(roundHasPendingMatches);
  }

  function reorderCupFixtureLayout(promoteBracket){
    if (typeof document === 'undefined') return;
    const fixtureList = document.getElementById('cupFixtureList');
    const container = fixtureList ? fixtureList.closest('.fixture-card') : null;
    if (!container) return;
    const bracketCard = container.querySelector('.bracket-card');
    const championCard = container.querySelector('#cupChampionCard');
    const bracketGodWrap = container.querySelector('#bracketGodWrap');
    const bracketEditor = container.querySelector('#cupBracketEditor');
    const order = promoteBracket
      ? [bracketCard, bracketGodWrap, bracketEditor, fixtureList, championCard]
      : [fixtureList, championCard, bracketCard, bracketGodWrap, bracketEditor];
    order.forEach(node=>{
      if (node && node.parentElement === container){
        container.appendChild(node);
      }
    });
  }

  function computeKnockoutRoundStates(fixtures){
    const locks = computeRoundLocks(fixtures);
    const states = [];
    (fixtures || []).forEach((block, idx)=>{
      if (!block || !block.matches || !block.matches.length) return;
      const slug = slugRoundLabel(block.round || '');
      if (slug === 'champion' || isGroupRound(block.round || '')) return;
      const lockState = locks[idx] || { locked:false };
      states.push({
        round: block.round || '',
        locked: !!lockState.locked,
        lockMessage: lockState.lockReason || lockState.lockMessage || PREVIOUS_ROUND_LOCK_MESSAGE,
        hasPending: roundHasPendingMatches(block)
      });
    });
    return states;
  }

  function computeRoundLocks(fixtures){
    const locks = [];
    let previousIncomplete = false;
    let currentMatchday = null;
    let matchdayIncomplete = false;

    (fixtures || []).forEach(block=>{
      const slug = slugRoundLabel(block.round || '');
      const isGroup = isGroupRound(block.round || '');
      const matchday = isGroup ? getMatchdayIndex(block.round) : null;

      if (isGroup){
        if (currentMatchday === null || matchday !== currentMatchday){
          // entering a new matchday; carry over incomplete state from prior matchday
          if (currentMatchday !== null && matchdayIncomplete){
            previousIncomplete = true;
          }
          currentMatchday = matchday;
          matchdayIncomplete = false;
        }
        locks.push({ locked: previousIncomplete });
        if (roundHasPendingMatches(block)){
          matchdayIncomplete = true;
        }
      } else {
        // Before moving to knockouts, if the last group matchday had pending matches, carry the lock.
        if (currentMatchday !== null && matchdayIncomplete){
          previousIncomplete = true;
        }
        currentMatchday = null;
        matchdayIncomplete = false;
        locks.push({ locked: previousIncomplete });
        if (slug !== 'champion' && roundHasPendingMatches(block)){
          previousIncomplete = true;
        }
      }
    });
    return locks;
  }

  function setupCupBracketRoundControls(cup, context){
    if (typeof document === 'undefined') return;
    const simBtn = document.getElementById('cupBracketRoundSim');
    const bracket = document.getElementById('cupBracket');
    if (!simBtn || !bracket) return;
    const states = computeKnockoutRoundStates(cup && cup.fixtures) || [];
    const escapeFn = (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') ? CSS.escape : (s => (s || '').replace(/"/g, '\\"'));

    function buildRoundPayloadsFromFixtures(roundLabel){
      if (!roundLabel || !cup || !Array.isArray(cup.fixtures)) return [];
      const targetSlug = slugRoundLabel(roundLabel);
      const block = cup.fixtures.find(b=>slugRoundLabel(b && b.round || '') === targetSlug);
      if (!block || !Array.isArray(block.matches)) return [];
      const payloads = [];
      (block.matches || []).forEach(match=>{
        if (!match || !match.home || !match.away || match.home === 'BYE' || match.away === 'BYE') return;
        const legs = match.twoLegged && Array.isArray(match.legs) && match.legs.length
          ? match.legs.map(leg=>Object.assign({}, leg))
          : [Object.assign({}, match, { leg: 1 })];
        legs.forEach((leg, idx)=>{
          const finished = leg.finished || match.finished;
          if (finished) return;
          const home = leg.home || match.home;
          const away = leg.away || match.away;
          if (!home || !away || home === 'BYE' || away === 'BYE') return;
          const homeAssets = resolveLatestTeamAssets(home, leg.homeLogo || match.homeLogo, leg.homeKit || match.homeKit);
          const awayAssets = resolveLatestTeamAssets(away, leg.awayLogo || match.awayLogo, leg.awayKit || match.awayKit);
          const dataset = {
            home,
            away,
            round: match.twoLegged ? `${block.round || roundLabel} • Leg ${leg.leg || idx + 1}` : (block.round || roundLabel),
            leg: String(leg.leg || idx + 1),
            twoLegged: match.twoLegged ? 'true' : 'false',
            mode: context.mode || 'cup',
            competition: context.competitionId || '',
            competitionName: context.competitionName || '',
            returnUrl: context.returnUrl || '',
            matchId: match.id || '',
            homeAway: context.homeAway ? 'true' : 'false',
            homeLogo: homeAssets.logo || DEFAULT_LOGO,
            awayLogo: awayAssets.logo || DEFAULT_LOGO,
            homeKit: homeAssets.kit || '',
            awayKit: awayAssets.kit || ''
          };
          payloads.push(buildSimPayload({ dataset }, context));
        });
      });
      return payloads.filter(Boolean);
    }

    function resolveTargetState(){
      if (!states.length) return null;
      const pendingUnlocked = states.find(s => s.hasPending && !s.locked);
      if (pendingUnlocked) return pendingUnlocked;
      const pendingLocked = states.find(s => s.hasPending);
      if (pendingLocked) return pendingLocked;
      return null;
    }

    function refreshButton(){
      const state = resolveTargetState();
      if (!state){
        simBtn.disabled = true;
        simBtn.title = 'No matches to simulate.';
        simBtn.textContent = 'Sim Round';
        simBtn.dataset.targetRound = '';
        return;
      }
      const label = state.round || 'Round';
      simBtn.textContent = `Sim ${label}`;
      simBtn.dataset.targetRound = state.round || '';
      const locked = !!state.locked;
      const pending = !!state.hasPending;
      simBtn.disabled = locked || !pending;
      simBtn.title = locked
        ? (state.lockMessage || PREVIOUS_ROUND_LOCK_MESSAGE)
        : (pending ? '' : 'No matches to simulate in this round.');
    }
    refreshButton();

    // Use a single assignment handler to avoid repeated bindings on re-render.
    simBtn.onclick = ()=>{
      const state = resolveTargetState();
      if (!state) return;
      if (state.locked){
        alert(state.lockMessage || PREVIOUS_ROUND_LOCK_MESSAGE);
        return;
      }
      const roundLabel = state.round || '';
      const selector = `.sim-btn[data-round="${escapeFn(roundLabel)}"], .sim-btn[data-round^="${escapeFn(roundLabel)} •"]`;
      const searchRoot = simBtn.closest('.fixture-card') || document;
      const buttons = Array.from(searchRoot.querySelectorAll(selector));
      const pendingButtons = buttons.filter(btn=>!btn.disabled && btn.dataset.played !== 'true');
      let payloads = pendingButtons.map(btn=>buildSimPayload(btn, context)).filter(Boolean);
      if (!payloads.length){
        payloads = buildRoundPayloadsFromFixtures(roundLabel);
      }
      if (!payloads.length){
        alert('No matches available to simulate.');
        refreshButton();
        return;
      }
      const label = state.round || 'this round';
      const confirmMessage = payloads.length === 1
        ? `Simulate ${label}?`
        : `Simulate all ${payloads.length} matches in ${label}?`;
      if (!window.confirm(confirmMessage)){
        return;
      }
      withSimNavigationLock(simBtn, 'cup-bracket-round', ()=>{
        startRoundSimBatch(payloads, context, label);
      });
    };
  }

  function renderRoundActions(block, opts, lockState = {}){
    const slug = slugRoundLabel(block.round || '');
    if (slug === 'champion') return '';
    const lockedByPrevious = !!lockState.locked;
    const lockMessage = lockState.lockReason || lockState.lockMessage || PREVIOUS_ROUND_LOCK_MESSAGE;
    const canSim = roundHasPendingMatches(block);
    const disabled = lockedByPrevious || !canSim;
    const label = opts.roundSimLabel || 'Sim';
    const btnClass = 'round-sim-btn btn small';
    return `
      <button
        class="${btnClass}"
        data-round="${escapeAttr(block.round || '')}"
        ${lockedByPrevious ? `title="${escapeAttr(lockMessage)}" data-lock-message="${escapeAttr(lockMessage)}"` : ''}
        ${disabled ? 'disabled' : ''}>
        ${label}
      </button>
    `;
  }

function resolveLatestTeamAssets(teamName, logo, kit){
  let resolvedLogo = logo;
  let resolvedKit = kit;
  const root = typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null);
  if (teamName && root && root.MS && typeof root.MS.getClubAssets === 'function'){
    const assets = root.MS.getClubAssets(teamName);
    if (assets){
      if (assets.logo) resolvedLogo = assets.logo;
      if (assets.kit) resolvedKit = assets.kit;
    }
  }
  if (teamName && root && root.MS && typeof root.MS.getTeamByName === 'function'){
    const latest = root.MS.getTeamByName(teamName);
    if (latest){
      if (latest.logo){
        resolvedLogo = latest.logo;
      }
      if (!resolvedKit && (latest.kitImage || latest.kit)){
        resolvedKit = latest.kitImage || latest.kit;
      }
    }
  } else if (teamName && typeof MS !== 'undefined' && typeof MS.getTeamByName === 'function'){
    const latest = MS.getTeamByName(teamName);
    if (latest){
      if (latest.logo){
        resolvedLogo = latest.logo;
      }
      if (!resolvedKit && (latest.kitImage || latest.kit)){
        resolvedKit = latest.kitImage || latest.kit;
      }
    }
  }
  if ((!resolvedLogo || resolvedLogo === 'default.png' || resolvedLogo === DEFAULT_LOGO) && root && root.MS && typeof root.MS.genericLogoPath === 'function'){
    resolvedLogo = root.MS.genericLogoPath(teamName);
  }
  return {
    logo: resolvedLogo,
    kit: resolvedKit
  };
}

function getResolvedMedia(teamName, logo, kit, cache){
  if (!teamName){
    return { logo: DEFAULT_LOGO, kit: '' };
  }
  const key = normalizeTeamName(teamName);
  if (cache && cache.has(key)){
    return cache.get(key);
  }
  const assets = resolveLatestTeamAssets(teamName, logo, kit);
  const payload = {
    logo: assets.logo || DEFAULT_LOGO,
    kit: assets.kit || ''
  };
  if (cache){
    cache.set(key, payload);
  }
  return payload;
}

  function isPlaceholderTeamName(name){
    if (!name) return true;
    const value = String(name).trim();
    if (value === 'BYE') return true;
    const lc = value.toLowerCase();
    return lc.indexOf('winner of') === 0
      || lc.indexOf('loser of') === 0
      || /#\d+/.test(value)
      || lc === 'tbd'
      || lc === 'bye';
  }

function teamLineMarkup(teamName, score, logo, kit, options){
  const opts = options || {};
  const layout = opts.layout || 'default';
  const position = opts.position || 'neutral';
  const latestAssets = opts.resolvedAssets || resolveLatestTeamAssets(teamName, logo, kit);
  const resolvedLogo = latestAssets.logo || DEFAULT_LOGO;
  const resolvedKit = latestAssets.kit || kit || '';
  const logoSrc = escapeAttr(normalizeLogoSrc(resolvedLogo));
  const showKit = hasCustomKit(resolvedKit);
  const kitSrc = escapeAttr(resolvedKit || DEFAULT_KIT);
  const logoClass = hasCustomLogo(resolvedLogo) ? 'team-line-logo' : 'team-line-logo is-generic';
  const kitClass = showKit ? 'team-line-kit' : 'team-line-kit is-generic';
  const displayName = displayTeamName(teamName || '—');
  const safeName = escapeHtml(displayName || '—');
  const attrName = escapeAttr(teamName || '');
  const teamUrl = (!isPlaceholderTeamName(teamName) && teamName)
    ? `team.html?team=${encodeURIComponent(teamName)}`
    : '';
  const classes = ['team-line'];
  if (layout === 'compact'){
    classes.push('compact');
  }
  if (position && position !== 'neutral'){
    classes.push(position);
  }
  const logoImg = `<img data-team-logo="true" class="${logoClass}" src="${logoSrc}" alt="${safeName} logo">`;
  const kitImg = `<img data-team-kit="true" class="${kitClass}" src="${kitSrc}" alt="${safeName} kit">`;
  const scoreMarkup = (score !== null && score !== undefined) ? `<span class="team-score">${score}</span>` : '';
  const nameContent = `<span class="team-name">${safeName}</span>`;
  const nameMarkup = teamUrl
    ? `<a class="team-name-link" href="${teamUrl}" data-team-link="true">${nameContent}</a>`
    : nameContent;

  if (layout === 'compact'){
    const mediaMarkup = `
      <span class="team-line-media">
        ${logoImg}
        ${kitImg}
      </span>
    `;
    const segments = position === 'home'
      ? [nameMarkup, mediaMarkup, scoreMarkup]
      : [scoreMarkup, mediaMarkup, nameMarkup];
    const content = segments.filter(Boolean).join('');
    return `
      <div class="${classes.join(' ')}" data-team-name="${attrName}" data-default-logo="${logoSrc}" data-default-kit="${kitSrc}">
        ${content}
      </div>
    `;
  }

  return `
    <div class="${classes.join(' ')}" data-team-name="${attrName}" data-default-logo="${logoSrc}" data-default-kit="${kitSrc}">
      ${logoImg}
      ${kitImg}
      ${nameMarkup}
      ${scoreMarkup}
    </div>
  `;
}

  function refreshTeamMediaDisplays(teamName){
    if (typeof document === 'undefined') return;
    const selector = teamName
      ? `[data-team-name="${escapeSelectorValue(teamName)}"]`
      : '[data-team-name]';
    const nodes = document.querySelectorAll(selector);
    if (!nodes || !nodes.length) return;
    nodes.forEach(node=>{
      const name = node.getAttribute('data-team-name') || teamName;
      if (!name) return;
      const fallbackLogo = node.getAttribute('data-default-logo') || '';
      const fallbackKit = node.getAttribute('data-default-kit') || '';
      const latestAssets = resolveLatestTeamAssets(name, fallbackLogo, fallbackKit) || {};
      const resolvedLogo = latestAssets.logo || fallbackLogo || DEFAULT_LOGO;
      const resolvedKit = latestAssets.kit || fallbackKit || DEFAULT_KIT;
      const finalLogo = normalizeLogoSrc(resolvedLogo);
      const finalKit = resolvedKit || DEFAULT_KIT;
      const customLogo = hasCustomLogo(resolvedLogo);
      const customKit = hasCustomKit(resolvedKit);
      const logoNodes = node.querySelectorAll('[data-team-logo]');
      const kitNodes = node.querySelectorAll('[data-team-kit]');
      node.setAttribute('data-default-logo', finalLogo);
      node.setAttribute('data-default-kit', finalKit);
      logoNodes.forEach(img=>{
        if (!img) return;
        img.src = finalLogo;
        img.alt = `${displayTeamName(name)} logo`;
        img.classList.toggle('is-generic', !customLogo);
      });
      kitNodes.forEach(img=>{
        if (!img) return;
        img.src = finalKit;
        img.alt = `${displayTeamName(name)} kit`;
        img.classList.toggle('is-generic', !customKit);
      });
    });
  }

  function renderTrophyCard(meta){
    const championName = meta && meta.name ? meta.name : '';
    const latestAssets = championName ? resolveLatestTeamAssets(championName, meta && meta.logo, null) : { logo: null };
    const name = championName ? escapeHtml(championName) : '';
    const logoSrc = escapeAttr(normalizeLogoSrc((latestAssets && latestAssets.logo) || DEFAULT_LOGO));
    const isGeneric = !hasCustomLogo(latestAssets && latestAssets.logo);
    const displayLabel = name || 'Champion';
    const nameMarkup = name ? `<span class="champion-name">${name}</span>` : '';
    const logoMarkup = `<img class="champion-logo${isGeneric ? ' is-generic' : ''}" src="${logoSrc}" alt="${displayLabel} logo">`;
    return `
      <div class="trophy-card">
        <div class="trophy-icon">🏆</div>
        <span class="champion-label">Champion</span>
        ${nameMarkup}
        ${logoMarkup}
      </div>
    `;
  }

  function normalizeTeamKey(name){
    return (name || '').trim().toLowerCase();
  }

  function normalizeTeamName(name){
    return normalizeTeamKey(name);
  }

  function escapeHtml(value){
    return String(value || '').replace(/[&<>"']/g, function(ch){
      switch(ch){
        case '&': return '&amp;';
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '"': return '&quot;';
        case "'": return '&#39;';
        default: return ch;
      }
    });
  }

  function getAggregateScore(match, team){
    if (!match || !match.aggregate || !match.aggregate.map) return null;
    const entry = match.aggregate.map[normalizeTeamKey(team)];
    return entry ? entry.value : null;
  }

  function getMatchDisplayScore(match){
    if (!match) return { home:null, away:null };
    if (match.twoLegged){
      const aggHome = getAggregateScore(match, match.origHome || match.home);
      const aggAway = getAggregateScore(match, match.origAway || match.away);
      if (aggHome !== null && aggAway !== null){
        return { home: aggHome, away: aggAway };
      }
      // Fallback: sum recorded leg scores if aggregate map is missing or partial.
      let legHome = 0;
      let legAway = 0;
      (match.legs || []).forEach(leg=>{
        if (!leg || !leg.score) return;
        if (typeof leg.score.home === 'number') legHome += leg.score.home;
        if (typeof leg.score.away === 'number') legAway += leg.score.away;
      });
      const hasLegScores = legHome + legAway > 0;
      return {
        home: aggHome !== null ? aggHome : (hasLegScores ? legHome : null),
        away: aggAway !== null ? aggAway : (hasLegScores ? legAway : null)
      };
    }
    if (match.result){
      return { home: match.result.homeScore, away: match.result.awayScore };
    }
    if (Array.isArray(match.legs)){
      const scoredLeg = match.legs.find(leg => leg && leg.score);
      if (scoredLeg && scoredLeg.score){
        return { home: scoredLeg.score.home, away: scoredLeg.score.away };
      }
    }
    return { home:null, away:null };
  }

  function findChampion(fixtures){
    const list = fixtures || [];
    const championRound = list.find(block => slugRoundLabel(block.round) === 'champion');
    if (championRound){
      const match = (championRound.matches || []).find(m => m && m.winner);
      if (match) return match.winner;
    }
    const finalRound = list.find(block => slugRoundLabel(block.round) === 'final');
    if (finalRound){
      const match = (finalRound.matches || []).find(m => m && m.winner);
      if (match) return match.winner;
    }
    return null;
  }

  function findTeamLogoInMatch(match, targetKey){
    if (!match || !targetKey) return null;
    const matchCandidates = [
      { name: match.home, logo: match.homeLogo },
      { name: match.away, logo: match.awayLogo },
      { name: match.origHome, logo: match.homeLogo },
      { name: match.origAway, logo: match.awayLogo }
    ];
    for (const candidate of matchCandidates){
      if (candidate && candidate.name && candidate.logo && normalizeTeamKey(candidate.name) === targetKey){
        return candidate.logo;
      }
    }
    if (Array.isArray(match.legs)){
      for (const leg of match.legs){
        if (!leg) continue;
        if (leg.home && leg.homeLogo && normalizeTeamKey(leg.home) === targetKey){
          return leg.homeLogo;
        }
        if (leg.away && leg.awayLogo && normalizeTeamKey(leg.away) === targetKey){
          return leg.awayLogo;
        }
      }
    }
    return null;
  }

  function findTeamLogoInFixtures(fixtures, teamName){
    if (!teamName) return null;
    const targetKey = normalizeTeamKey(teamName);
    if (!targetKey) return null;
    for (const block of fixtures || []){
      if (!block || !Array.isArray(block.matches)) continue;
      for (const match of block.matches){
        const logo = findTeamLogoInMatch(match, targetKey);
        if (logo) return logo;
      }
    }
    return null;
  }

  function getChampionMeta(fixtures){
    const name = findChampion(fixtures);
    if (!name) return { name: null, logo: null };
    let logo = findTeamLogoInFixtures(fixtures, name);
    if (!logo){
      const assets = resolveLatestTeamAssets(name, null, null);
      logo = assets.logo || null;
    }
    return { name, logo };
  }

  function isMatchComplete(match){
    if (!match) return false;
    if (match.finished) return true;
    if (match.result && typeof match.result.homeScore === 'number' && typeof match.result.awayScore === 'number'){
      return true;
    }
    return false;
  }

  function isLeagueSeasonComplete(fixtures){
    if (!Array.isArray(fixtures) || !fixtures.length) return false;
    return fixtures.every(round=>{
      const matches = (round && Array.isArray(round.matches)) ? round.matches : [];
      return matches.every(isMatchComplete);
    });
  }

  function computeLeagueChampionMeta(league){
    if (!league) return { name:null, logo:null, complete:false };
    const teamNames = (league.teams || []).map(team=>team.name);
    const entries = buildStandingsEntries(league.standings, teamNames);
    if (!entries.length){
      return { name:null, logo:null, complete:false };
    }
    const leader = entries[0];
    const assets = resolveLatestTeamAssets(leader.team, null, null);
    return {
      name: leader.team,
      logo: assets.logo || null,
      complete: isLeagueSeasonComplete(league.fixtures)
    };
  }

  function renderLeagueChampionPanel(league){
    const meta = computeLeagueChampionMeta(league);
    if (!meta.name){
      return `
        <div class="champion-placeholder">
          <p class="muted small">Play fixtures to determine the champion.</p>
        </div>
      `;
    }
    const trophyCard = renderTrophyCard({ name: meta.name, logo: meta.logo });
    const displayName = escapeHtml(displayTeamName(meta.name));
    const status = meta.complete ? 'Season complete' : 'Season in progress';
    const detail = meta.complete
      ? `${displayName} have clinched the league title.`
      : '';
    return `
      <div class="champion-banner champion-banner-stack">
        <div class="champion-stack">
          ${trophyCard}
          <div class="champion-details champion-caption">
            <p class="muted small">${status}</p>
            <h4>${displayName}</h4>
            ${detail ? `<p class="muted small">${detail}</p>` : ''}
          </div>
        </div>
      </div>
    `;
  }

  function renderCupChampionPanel(cup){
    if (!cup){
      return '';
    }
    const fixtures = cup.fixtures || [];
    const meta = getChampionMeta(fixtures);
    if (!meta.name){
      return '';
    }
    const trophyCard = renderTrophyCard(meta);
    const displayName = escapeHtml(displayTeamName(meta.name));
    const complete = fixtures.length > 0 && !fixtures.some(roundHasPendingMatches);
    const status = complete ? 'Cup complete' : 'Cup in progress';
    const detailCupName = escapeHtml(cup.name || 'Cup');
    const detail = `${displayName} are champions of ${detailCupName}.`;
    return `
      <div class="champion-banner champion-banner-stack">
        <div class="champion-stack">
          ${trophyCard}
          <div class="champion-details champion-caption">
            <p class="muted small">${status}</p>
            <h4>${displayName}</h4>
            <p class="muted small">${detail}</p>
          </div>
        </div>
      </div>
    `;
  }

  let championPopupOverlay = null;
  let championPopupContent = null;
  const championPopupSessionSeen = new Set();

  function markChampionPopupSeen(type, id){
    if (!type || !id) return;
    championPopupSessionSeen.add(`${type}:${id}`);
  }

  function hasChampionPopupBeenSeen(type, id){
    if (!type || !id) return false;
    return championPopupSessionSeen.has(`${type}:${id}`);
  }

  function ensureChampionPopupOverlay(){
    if (typeof document === 'undefined') return null;
    if (!championPopupOverlay){
      if (!document.body){
        return null;
      }
      championPopupOverlay = document.createElement('div');
      championPopupOverlay.className = 'champion-popup-overlay';
      championPopupOverlay.innerHTML = `
        <div class="champion-popup-card">
          <button class="champion-popup-close" aria-label="Close">×</button>
          <div class="champion-popup-content"></div>
          <div class="champion-popup-actions"></div>
        </div>
      `;
      document.body.appendChild(championPopupOverlay);
    championPopupContent = championPopupOverlay.querySelector('.champion-popup-content');
    const actions = championPopupOverlay.querySelector('.champion-popup-actions');
    const closeBtn = championPopupOverlay.querySelector('.champion-popup-close');
    const hide = ()=>championPopupOverlay.classList.remove('visible');
    closeBtn.addEventListener('click', hide);
    championPopupOverlay.addEventListener('click', evt=>{
      if (evt.target === championPopupOverlay){
        hide();
      }
    });
      actions.addEventListener('click', evt=>{
        if (evt.target && evt.target.matches('[data-popup-dismiss]')){
          hide();
        }
      });
    }
    return championPopupOverlay;
  }

  function showChampionPopup(opts){
    const overlay = ensureChampionPopupOverlay();
    if (!overlay || !championPopupContent) return;
    const displayName = escapeHtml(displayTeamName(opts.championName));
    const competitionName = escapeHtml(opts.competitionName || 'the competition');
    const trophy = renderTrophyCard({ name: opts.championName, logo: opts.championLogo });
    const actions = overlay.querySelector('.champion-popup-actions');
    if (championPopupContent){
      championPopupContent.innerHTML = `
        <div class="champion-popup-trophy">${trophy}</div>
        <p class="muted small">Champions of ${competitionName}</p>
        <h3>${displayName}</h3>
      `;
    }
    if (actions){
      actions.innerHTML = `
        <button type="button" class="btn" data-popup-dismiss>Awesome!</button>
      `;
      const dismissBtn = actions.querySelector('[data-popup-dismiss]');
      if (dismissBtn){
        dismissBtn.addEventListener('click', ()=>{
          overlay.classList.remove('visible');
        });
      }
    }
    overlay.classList.add('visible');
  }

  function maybeShowChampionPopup(opts){
    if (!opts || !opts.competitionId || !opts.championName){
      return;
    }
    const type = opts.type || 'cup';
    if (hasChampionPopupBeenSeen(type, opts.competitionId, opts.championName)){
      return;
    }
    const presenter = ()=>{
      showChampionPopup(opts);
      markChampionPopupSeen(type, opts.competitionId, opts.championName);
    };
    if (typeof document === 'undefined'){
      return;
    }
    if (document.readyState === 'loading'){
      document.addEventListener('DOMContentLoaded', presenter, { once:true });
    } else {
      presenter();
    }
  }

  function renderLeaderRows(list){
    if (!list || !list.length){
      return '<p class="muted small">No goal data yet.</p>';
    }
    return list.map(row=>{
      const name = escapeHtml(row.name || 'Player');
      const team = row.team ? `<span class="leaderboard-team">${escapeHtml(row.team)}</span>` : '';
      const val = escapeHtml(String(row.value || 0));
      return `<div class="leaderboard-row"><div><span class="leaderboard-name">${name}</span>${team}</div><span>${val}</span></div>`;
    }).join('');
  }

  function renderCompetitionLeaders(opts){
    if (!opts) return;
    const getter = (typeof MS.getCompetitionLeaderboards === 'function') ? MS.getCompetitionLeaderboards : null;
    const data = getter ? getter({
      mode: opts.mode,
      competitionName: opts.competitionName,
      limit: opts.limit || 8
    }) : { goals: [], assists: [] };
    const scorersEl = opts.scorersId ? document.getElementById(opts.scorersId) : null;
    const assistersEl = opts.assistersId ? document.getElementById(opts.assistersId) : null;
    const hintEl = opts.hintId ? document.getElementById(opts.hintId) : null;
    if (scorersEl) scorersEl.innerHTML = renderLeaderRows(data.goals);
    if (assistersEl) assistersEl.innerHTML = renderLeaderRows(data.assists);
    if (hintEl){
      const hasData = (data.goals && data.goals.length) || (data.assists && data.assists.length);
      hintEl.textContent = hasData
        ? 'Updated from your saved live simulations.'
        : 'Run live simulations to populate scorers and assisters.';
    }
  }

  function initLeagueFixturesPage(forceId){
    const u = (typeof MS.getCurrentUser === 'function' ? MS.getCurrentUser() : null) || { createdLeagues:[] };
    const select = document.getElementById('leagueSelect');
    const meta = document.getElementById('leagueMeta');
    const list = document.getElementById('leagueFixtureList');
    const standingsEl = document.getElementById('leagueStandings');
    const championEl = document.getElementById('leagueChampionCard');
    const bracket = document.getElementById('leagueBracket');

    // If we only have a compact cache snapshot, wait for the IndexedDB profile hydration.
    if (u && u.__cacheStub && typeof MS !== 'undefined' && typeof MS.isUserHydrated === 'function' && !MS.isUserHydrated()){
      if (meta) meta.textContent = 'Loading saved league data…';
      if (select){
        select.innerHTML = '<option>Loading…</option>';
        select.disabled = true;
      }
      if (list) list.innerHTML = '<p class="muted">Loading fixtures…</p>';
      if (standingsEl) standingsEl.innerHTML = '<p class="muted small">Loading standings…</p>';
      if (championEl){
        championEl.innerHTML = `
          <div class="champion-placeholder">
            <p class="muted small">Loading champion card…</p>
          </div>
        `;
      }
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function'){
        const handler = ()=>{
          try{ window.removeEventListener('ms:user-updated', handler); }catch(err){}
          try{ initLeagueFixturesPage(forceId); }catch(err){}
        };
        try{
          window.addEventListener('ms:user-updated', handler, { once:true });
        }catch(err){
          // Older browsers: `once` not supported.
          try{ window.addEventListener('ms:user-updated', handler); }catch(_err){}
        }
      }
      return;
    }
    const leagues = (u.createdLeagues || []).slice().sort((a,b)=>{
      const aTime = a && a.createdAt ? a.createdAt : 0;
      const bTime = b && b.createdAt ? b.createdAt : 0;
      return bTime - aTime;
    });
    const baseReturnUrl = (typeof window !== 'undefined' && window.location && window.location.pathname && window.location.pathname.indexOf('league_fixtures') !== -1)
      ? 'league_fixtures.html'
      : 'league.html#league-fixtures';

    if (leagues.length === 0){
      if (select){
        select.innerHTML = '<option>No leagues yet</option>';
        select.disabled = true;
      }
      if (list){
        list.innerHTML = '<p class="muted">Create a league to generate fixtures.</p>';
      }
      if (championEl){
        championEl.innerHTML = `
          <div class="champion-placeholder">
            <p class="muted small">Create a league to see the champion card.</p>
          </div>
        `;
      }
      if (standingsEl){
        standingsEl.innerHTML = '<p class="muted small">No standings yet.</p>';
      }
      // If the user profile is still hydrating from IndexedDB (or another tab
      // just updated the profile), retry once we receive the update event.
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function'){
        const handler = ()=>{
          try{ window.removeEventListener('ms:user-updated', handler); }catch(err){}
          try{ initLeagueFixturesPage(forceId); }catch(err){}
        };
        try{
          window.addEventListener('ms:user-updated', handler, { once:true });
        }catch(err){
          // Older browsers: `once` not supported.
          try{ window.addEventListener('ms:user-updated', handler); }catch(_err){}
        }
      }
      return;
    }

    function render(){
      const remembered = forceId || getLastLeagueSelection();
      let league = remembered ? leagues.find(l=>l.id === remembered) : null;
      if (!league){
        league = leagues[0];
      }
      if (!league) return;
      if (league && league.id){
        rememberLastLeagueSelection(league.id);
      }
      if (select){
        select.value = league.id;
      }
      if (MS.competitions && typeof MS.competitions.ensureRunHistoryForEntry === 'function'){
        MS.competitions.ensureRunHistoryForEntry(league);
      }
      if (!league.fixtures || league.fixtures.length === 0){
        league.fixtures = generateLeagueFixtures(league.teams || [], league.type || 'single');
        MS.saveUser(u);
      }
    if (ensureMatchIdentifiers(league.fixtures)){
      MS.saveUser(u);
    }

      // Re-apply persisted results from the append-only matchHistory into
      // the league fixtures before rendering. This makes the page reload-safe
      // on deployed builds where only matchHistory is guaranteed to persist.
      try{
        resetFixturesForRehydration(league.fixtures);
        rehydrateFixturesFromMatchHistory(league.fixtures, u.matchHistory || [], {
          type: 'league',
          competitionName: league.name
        });
      }catch(err){}
    meta.textContent = `${league.name || 'League'}`;
      const context = {
        mode:'league',
        competitionId: league.id,
        competitionName: league.name,
        leagueId: league.id,
        returnUrl: baseReturnUrl,
        competitionRef: league,
        fixturesRef: league.fixtures,
        homeAway: true
      };
      list.innerHTML = renderFixtureList(league.fixtures, context);
      attachFormationListeners(list, context);
      const teamList = (league.teams || []).map(t=>t.name);
      const teamAssetMap = {};
      (league.teams || []).forEach(team=>{
        if (!team || !team.name) return;
        const assets = resolveLatestTeamAssets(team.name, team.logo || team.logoUrl, team.kit || team.kitImage);
        teamAssetMap[team.name] = {
          logo: assets.logo || DEFAULT_LOGO,
          kit: assets.kit || ''
        };
      });

      // Self-heal standings for older sessions where fixture results were stored
      // but the standings table was never persisted (e.g., due to storage quota
      // issues or earlier save-order bugs).
      if (!league.standings || typeof league.standings !== 'object'){
        league.standings = {};
      }
      const rebuiltStandings = computeLeagueStandingsFromFixtures(league.fixtures, teamList);
      if (standingsTableHasGames(rebuiltStandings) && !standingsTableHasGames(league.standings)){
        league.standings = rebuiltStandings;
        MS.saveUser(u);
      }

      const leagueChampionMeta = computeLeagueChampionMeta(league);
      if (standingsEl){
        standingsEl.innerHTML = renderStandingsTable(league.standings, {
          teams: teamList,
          teamAssets: teamAssetMap,
          highlightLeader: true
        });
        if (typeof MS.refreshTeamMediaDisplays === 'function'){
          MS.refreshTeamMediaDisplays();
        }
      }
      if (championEl){
        championEl.innerHTML = renderLeagueChampionPanel(league);
      }
      renderCompetitionLeaders({
        mode: 'league',
        competitionName: league.name,
        limit: 8,
        scorersId: 'leagueTopScorers',
        assistersId: 'leagueTopAssisters',
        hintId: 'leagueStatsHint'
      });
      if (leagueChampionMeta.complete && leagueChampionMeta.name && MS.competitions && typeof MS.competitions.markChampion === 'function'){
        MS.competitions.markChampion('league', league.id, leagueChampionMeta.name);
      }
      if (leagueChampionMeta.complete && leagueChampionMeta.name){
        maybeShowChampionPopup({
          type: 'league',
          competitionId: league.id,
          competitionName: league.name,
          championName: leagueChampionMeta.name,
          championLogo: leagueChampionMeta.logo,
          returnUrl: baseReturnUrl
        });
      }
      if (bracket){
        bracket.innerHTML = renderBracketView(league.fixtures, context);
        attachFormationListeners(bracket, context);
      }
    }

    if (select){
      select.addEventListener('change', ()=>{
        rememberLastLeagueSelection(select.value);
        render();
      });
    }
    render();
  }

  function initLeagueStandingsTab(forceId){
    const u = (typeof MS.getCurrentUser === 'function' ? MS.getCurrentUser() : null) || { createdLeagues:[] };
    const select = document.getElementById('leagueStandingsSelect');
    const table = document.getElementById('leagueStandingsTable');
    const leagues = (u.createdLeagues || []).slice().sort((a,b)=>{
      const aTime = a && a.createdAt ? a.createdAt : 0;
      const bTime = b && b.createdAt ? b.createdAt : 0;
      return bTime - aTime;
    });

    if (!table) return;

    if (leagues.length === 0){
      if (select){
        select.innerHTML = '<option>No leagues yet</option>';
        select.disabled = true;
      }
      table.innerHTML = '<p class="muted">Create a league to generate standings.</p>';

      // Auto-refresh once the user profile finishes loading (IndexedDB hydrate).
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function'){
        const handler = ()=>{
          try{ window.removeEventListener('ms:user-updated', handler); }catch(err){}
          try{ initLeagueStandingsTab(forceId); }catch(err){}
        };
        try{
          window.addEventListener('ms:user-updated', handler, { once:true });
        }catch(err){
          try{ window.addEventListener('ms:user-updated', handler); }catch(_err){}
        }
      }
      return;
    }

    function render(){
      const remembered = forceId || getLastLeagueSelection();
      let league = remembered ? leagues.find(l=>l.id === remembered) : null;
      if (!league){
        league = leagues[0];
      }
      if (!league){
        table.innerHTML = '<p class="muted">No league selected.</p>';
        return;
      }
      if (league && league.id){
        rememberLastLeagueSelection(league.id);
      }
      if (select){
        select.value = league.id;
      }
      const teamList = (league.teams || []).map(t=>t.name);
      const teamAssetMap = {};
      (league.teams || []).forEach(team=>{
        if (!team || !team.name) return;
        const assets = resolveLatestTeamAssets(team.name, team.logo || team.logoUrl, team.kit || team.kitImage);
        teamAssetMap[team.name] = {
          logo: assets.logo || DEFAULT_LOGO,
          kit: assets.kit || ''
        };
      });

      // Self-heal standings if fixture results exist but the standings table is empty.
      if (!league.standings || typeof league.standings !== 'object'){
        league.standings = {};
      }
      const rebuiltStandings = computeLeagueStandingsFromFixtures(league.fixtures || [], teamList);
      if (standingsTableHasGames(rebuiltStandings) && !standingsTableHasGames(league.standings)){
        league.standings = rebuiltStandings;
        MS.saveUser(u);
      }

      table.innerHTML = renderStandingsTable(league.standings, {
        teams: teamList,
        teamAssets: teamAssetMap,
        highlightLeader: true
      });
      if (typeof MS.refreshTeamMediaDisplays === 'function'){
        MS.refreshTeamMediaDisplays();
      }
    }

    if (select){
      select.addEventListener('change', ()=>{
        rememberLastLeagueSelection(select.value);
        render();
      });
    }
    render();
  }

  function initCupFixturesPage(forceId){
    const u = (typeof MS.getCurrentUser === 'function' ? MS.getCurrentUser() : null) || { createdCups:[] };
    const select = document.getElementById('cupSelect'); // may be absent (auto-select latest cup)
    const meta = document.getElementById('cupMeta');
    const list = document.getElementById('cupFixtureList');
    const bracket = document.getElementById('cupBracket');
    const championEl = document.getElementById('cupChampionCard');
    const bracketGodWrap = document.getElementById('bracketGodWrap');
    const bracketGodToggle = document.getElementById('cupBracketGodMode');
    const bracketGodEditor = document.getElementById('cupBracketEditor');
    let bracketGodListenerAttached = false;
    let activeBracketCupId = null;

    // If we only have a compact cache snapshot, wait for the IndexedDB profile hydration.
    if (u && u.__cacheStub && typeof MS !== 'undefined' && typeof MS.isUserHydrated === 'function' && !MS.isUserHydrated()){
      if (meta) meta.textContent = 'Loading saved cup data…';
      if (select){
        select.innerHTML = '<option>Loading…</option>';
        select.disabled = true;
      }
      if (list) list.innerHTML = '<p class="muted">Loading fixtures…</p>';
      if (bracket) bracket.innerHTML = '<p class="muted">Loading bracket…</p>';
      if (championEl){
        championEl.innerHTML = `
          <div class="champion-placeholder">
            <p class="muted small">Loading champion card…</p>
          </div>
        `;
      }
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function'){
        const handler = ()=>{
          try{ window.removeEventListener('ms:user-updated', handler); }catch(err){}
          try{ initCupFixturesPage(forceId); }catch(err){}
        };
        try{
          window.addEventListener('ms:user-updated', handler, { once:true });
        }catch(err){
          // Older browsers: `once` not supported.
          try{ window.addEventListener('ms:user-updated', handler); }catch(_err){}
        }
      }
      return;
    }
    const cups = (u.createdCups || []).slice().sort((a,b)=>{
      const aTime = a && a.createdAt ? a.createdAt : 0;
      const bTime = b && b.createdAt ? b.createdAt : 0;
      return bTime - aTime;
    });
    const baseReturnUrl = (typeof window !== 'undefined' && window.location && window.location.pathname && window.location.pathname.indexOf('cup_fixtures') !== -1)
      ? 'cup_fixtures.html'
      : 'cup.html#cup-fixtures';
    const userIsPremium = () => {
      return u && u.userType === 'premium';
    };
    const isGroupRound = block=>{
      const slug = slugRoundLabel(block.round || '');
      return slug && slug.indexOf('group') === 0;
    };
    const isChampionRound = block=>{
      const slug = slugRoundLabel(block.round || '');
      return slug === 'champion';
    };

    function getKnockoutBlocks(fixtures){
      return (fixtures || []).filter(block=>{
        if (!block || !block.matches || !block.matches.length) return false;
        if (isGroupRound(block) || isChampionRound(block)) return false;
        return true;
      });
    }

    function findMatchById(cup, matchId){
      if (!cup || !matchId) return null;
      for (const block of (cup.fixtures || [])){
        if (!block || !Array.isArray(block.matches)) continue;
        for (const match of block.matches){
          if (match && match.id === matchId){
            return match;
          }
        }
      }
      return null;
    }

    function updateMatchMedia(match, slot, value){
      if (!match) return;
      const logoKey = slot === 'home' ? 'homeLogo' : 'awayLogo';
      const kitKey = slot === 'home' ? 'homeKit' : 'awayKit';
      if (!value){
        match[logoKey] = DEFAULT_LOGO;
        match[kitKey] = '';
        return;
      }
      const assets = resolveLatestTeamAssets(value, match[logoKey], match[kitKey]);
      match[logoKey] = (assets && assets.logo) || DEFAULT_LOGO;
      match[kitKey] = (assets && assets.kit) || '';
    }

    function buildBracketSelectOptions(cup, maxRoundIndex = null){
      const teamNames = (cup.teams || []).map(team=>team.name).filter(Boolean);
      const extraValues = new Set();
      const generatedPlaceholders = [];
      const blocks = getKnockoutBlocks(cup.fixtures);
      const limit = typeof maxRoundIndex === 'number' ? Math.max(0, maxRoundIndex) : blocks.length - 1;
      blocks.slice(0, limit + 1).forEach(block=>{
        (block.matches || []).forEach((match, idx)=>{
          ['home','away'].forEach(slot=>{
            const value = match[slot];
            if (value && !teamNames.includes(value)){
              extraValues.add(value);
            }
          });
          generatedPlaceholders.push(`Winner of ${block.round} • Match ${idx + 1}`);
        });
      });
      return { teamNames, extraValues: Array.from(extraValues), generatedPlaceholders };
    }

    function isScoreFilled(val){
      return val !== null && val !== undefined;
    }

    function isMatchPlayed(match){
      if (!match) return false;
      if (match.played || match.finished) return true;
      if (match.winner) return true;
      if (match.result && isScoreFilled(match.result.homeScore) && isScoreFilled(match.result.awayScore)) return true;
      if (isScoreFilled(match.homeGoals) && isScoreFilled(match.awayGoals)) return true;
      if (Array.isArray(match.legs) && match.legs.length){
        return match.legs.some(leg=>{
          if (!leg) return false;
          if (leg.played || leg.finished) return true;
          if (leg.score && isScoreFilled(leg.score.home) && isScoreFilled(leg.score.away)) return true;
          return isScoreFilled(leg.homeGoals) && isScoreFilled(leg.awayGoals);
        });
      }
      return false;
    }

    function isEditableMatch(match){
      if (!match) return false;
      if (isMatchPlayed(match)) return false;
      return true;
    }

    function renderBracketEditorContent(cup){
      if (!bracketGodEditor) return;
      const blocks = getKnockoutBlocks(cup.fixtures);
      if (!blocks.length){
        bracketGodEditor.innerHTML = '<p class="muted small">Knockout matchups will appear once the bracket is generated.</p>';
        return;
      }
      const makeSelect = (match, slot)=>{
        const current = match[slot] || '';
        const currentBlockIdx = blocks.findIndex(b => b && b.matches && b.matches.includes(match));
        const optionData = buildBracketSelectOptions(cup, currentBlockIdx);
        const combinedExtras = Array.from(new Set((optionData.extraValues || []).concat(optionData.generatedPlaceholders || [])));
        const options = [''].concat(optionData.teamNames, combinedExtras.filter(val=>val !== current));
        if (current && !options.includes(current)){
          options.push(current);
        }
        const label = slot === 'home' ? 'Home' : 'Away';
        const optsMarkup = options.map(val=>{
          const safe = escapeHtml(val);
          const selected = val === current ? ' selected' : '';
          const display = val || 'Select team';
          return `<option value="${escapeAttr(val)}"${selected}>${display}</option>`;
        }).join('');
        return `
          <label>
            ${label}
            <select data-match="${match.id}" data-slot="${slot}">
              ${optsMarkup}
            </select>
          </label>
        `;
      };
      let editableCount = 0;
      const rows = blocks.map(block=>{
        const editableMatches = (block.matches || []).filter(isEditableMatch);
        if (!editableMatches.length){
          return '';
        }
        const matchesMarkup = editableMatches.map((match, idx)=>{
          const matchLabel = `${block.round} • Match ${idx + 1}`;
          editableCount += 1;
          return `
            <div class="bracket-edit-row" data-match="${match.id}">
              <p class="muted small">${matchLabel}</p>
              <div class="bracket-edit-slots">
                ${makeSelect(match, 'home')}
                ${makeSelect(match, 'away')}
              </div>
            </div>
          `;
        }).join('');
        return `<section><div class="god-mode-column-head">${block.round}</div>${matchesMarkup}</section>`;
      }).filter(Boolean).join('');
      if (!editableCount){
        bracketGodEditor.innerHTML = '<p class="muted small">All knockout matches already played — future matchups are locked.</p>';
        return;
      }
      bracketGodEditor.innerHTML = `<div class="bracket-edit-board">${rows}</div>`;
      bracketGodEditor.querySelectorAll('select').forEach(selectEl=>{
        selectEl.addEventListener('change', evt=>{
          handleBracketSelectChange(evt, cup);
        });
      });
    }

    function captureMatchIdentity(match){
      if (!match) return { home: '', away: '' };
      return {
        home: match.origHome || match.home || '',
        away: match.origAway || match.away || ''
      };
    }

    function normalizePlaceholderValue(value){
      return (value || '').replace(/\s+/g, ' ').trim().toLowerCase();
    }

    function buildWinnerLookup(fixtures){
      const map = {};
      (fixtures || []).forEach(block=>{
        (block.matches || []).forEach((match, idx)=>{
          if (!match || !match.winner) return;
          const homeLabel = match.origHome || match.home;
          const awayLabel = match.origAway || match.away;
          const winner = match.winner;
          const store = key=>{
            if (!key) return;
            map[normalizePlaceholderValue(key)] = winner;
          };
          if (homeLabel && awayLabel){
            store(`Winner of ${homeLabel} vs ${awayLabel}`);
            store(`Winner of ${awayLabel} vs ${homeLabel}`);
          }
          if (match.matchNumber){
            store(`Winner of Match ${match.matchNumber}`);
            store(`Match ${match.matchNumber} Winner`);
          }
          if (block && block.round){
            const label = block.round;
            store(`Winner of ${label} • Match ${idx + 1}`);
            store(`Winner of ${label} - Match ${idx + 1}`);
            store(`Winner of ${label} Match ${idx + 1}`);
          }
          if (match.id){
            store(`Winner of match ${match.id}`);
          }
        });
      });
      return map;
    }

    function resolveWinnerPlaceholders(fixtures){
      const winnerMap = buildWinnerLookup(fixtures);
      if (!Object.keys(winnerMap).length) return fixtures;
      const resolveSlot = (value, depth = 0)=>{
        if (!value || depth > 6) return value;
        const norm = normalizePlaceholderValue(value);
        if (winnerMap[norm]) return winnerMap[norm];
        const matchNum = norm.match(/^winner of match\s+(\d+)/);
        if (matchNum){
          const lookup = `Winner of Match ${matchNum[1]}`;
          const resolved = winnerMap[normalizePlaceholderValue(lookup)];
          if (resolved) return resolved;
        }
        const match = norm.match(/^winner of (.+?) vs (.+)$/);
        if (!match) return value;
        const left = resolveSlot(match[1], depth + 1);
        const right = resolveSlot(match[2], depth + 1);
        const recomposed = `Winner of ${left} vs ${right}`;
        const recomposedKey = normalizePlaceholderValue(recomposed);
        if (winnerMap[recomposedKey]) return winnerMap[recomposedKey];
        if (left !== match[1] || right !== match[2]){
          return recomposed;
        }
        return value;
      };

      const applySlot = (entity, slot)=>{
        if (!entity || (slot !== 'home' && slot !== 'away')) return false;
        const current = entity[slot];
        const next = resolveSlot(current);
        if (next === current || !next) return false;
        entity[slot] = next;
        const origKey = slot === 'home' ? 'origHome' : 'origAway';
        entity[origKey] = next;
        const assets = resolveLatestTeamAssets(next, entity[slot === 'home' ? 'homeLogo' : 'awayLogo'], entity[slot === 'home' ? 'homeKit' : 'awayKit']);
        if (slot === 'home'){
          entity.homeLogo = assets.logo || entity.homeLogo || '';
          entity.homeKit = assets.kit || entity.homeKit || '';
        } else {
          entity.awayLogo = assets.logo || entity.awayLogo || '';
          entity.awayKit = assets.kit || entity.awayKit || '';
        }
        return true;
      };

      (fixtures || []).forEach(block=>{
        (block.matches || []).forEach(match=>{
          if (!match) return;
          let changed = false;
          changed = applySlot(match, 'home') || changed;
          changed = applySlot(match, 'away') || changed;
          if (Array.isArray(match.legs)){
            match.legs = match.legs.map(leg=>{
              if (!leg) return leg;
              const legChanged = applySlot(leg, 'home') || applySlot(leg, 'away');
              return legChanged ? Object.assign({}, leg) : leg;
            });
          }
          if (changed && typeof window !== 'undefined' && window.MS && typeof window.MS.syncByeNote === 'function'){
            window.MS.syncByeNote(match);
          }
        });
      });
      return fixtures;
    }

    function selectionsEqual(a, b){
      if (!a || !b) return false;
      const normA = normalizePlaceholderValue(a);
      const normB = normalizePlaceholderValue(b);
      if (normA && normB){
        return normA === normB;
      }
      return a === b;
    }

    function buildWinnerLabel(home, away){
      if (!home || !away) return '';
      return `Winner of ${home} vs ${away}`;
    }

    function computeAutoAdvancer(home, away){
      const homeBye = !home || home === 'BYE';
      const awayBye = !away || away === 'BYE';
      if (homeBye && awayBye) return '';
      if (homeBye && away && away !== 'BYE') return away;
      if (awayBye && home && home !== 'BYE') return home;
      return '';
    }

    function applyDirectSlotReplacement(entity, slot, value){
      if (!entity || !value || (slot !== 'home' && slot !== 'away')) return;
      const current = entity[slot] || '';
      if (current === value) return;
      const origKey = slot === 'home' ? 'origHome' : 'origAway';
      entity[slot] = value;
      entity[origKey] = value;
      updateMatchMedia(entity, slot, value);
      if (Array.isArray(entity.legs)){
        entity.legs.forEach(leg=>{
          if (!leg) return;
          if (slot === 'home'){
            leg.home = entity.home;
            leg.homeLogo = entity.homeLogo;
            leg.homeKit = entity.homeKit;
          } else {
            leg.away = entity.away;
            leg.awayLogo = entity.awayLogo;
            leg.awayKit = entity.awayKit;
          }
        });
      }
    }

    function replaceDirectWinner(entity, prevWinner, nextValue){
      if (!entity || !prevWinner || !nextValue) return;
      ['home','away'].forEach(slot=>{
        const current = entity[slot] || '';
        if (selectionsEqual(current, prevWinner)){
          applyDirectSlotReplacement(entity, slot, nextValue);
        }
      });
      syncByeNote(entity);
    }

    function replaceWinnerPlaceholders(entity, prevForward, prevReverse, winner){
      if (!entity || !winner) return;
      ['home','away'].forEach(slot=>{
        const current = entity[slot] || '';
        const normalized = normalizePlaceholderValue(current);
        if (normalized === prevForward || normalized === prevReverse){
          applyDirectSlotReplacement(entity, slot, winner);
        }
      });
    }

    function propagateAutoWinner(cup, match){
      if (!cup || !match || !match.winner) return;
      const home = match.origHome || match.home || '';
      const away = match.origAway || match.away || '';
      if (!home || !away) return;
      const prevForward = normalizePlaceholderValue(buildWinnerLabel(home, away));
      const prevReverse = normalizePlaceholderValue(buildWinnerLabel(away, home));
      (cup.fixtures || []).forEach(block=>{
        (block.matches || []).forEach(other=>{
          if (!other || other.id === match.id) return;
          replaceWinnerPlaceholders(other, prevForward, prevReverse, match.winner);
          if (Array.isArray(other.legs)){
            other.legs.forEach(leg=>replaceWinnerPlaceholders(leg, prevForward, prevReverse, match.winner));
          }
        });
      });
    }

    function resolveByeAdvance(cup, match){
      if (!match) return;
      const homeBye = !match.home || match.home === 'BYE';
      const awayBye = !match.away || match.away === 'BYE';
      const adv = computeAutoAdvancer(match.home, match.away);
      if (!adv || (homeBye && awayBye)) return;
      match.winner = adv;
      match.finished = true;
      match.played = true;
      match.result = { homeScore: 0, awayScore: 0 };
      match.draw = false;
      match.penalties = null;
      if (Array.isArray(match.legs)){
        match.legs.forEach(leg=>{
          if (!leg) return;
          leg.finished = true;
          leg.played = true;
          leg.score = { home: 0, away: 0 };
          if (homeBye){
            leg.home = match.home;
            leg.homeLogo = match.homeLogo;
            leg.homeKit = match.homeKit;
            leg.away = match.away;
            leg.awayLogo = match.awayLogo;
            leg.awayKit = match.awayKit;
          } else if (awayBye){
            leg.home = match.home;
            leg.homeLogo = match.homeLogo;
            leg.homeKit = match.homeKit;
            leg.away = match.away;
            leg.awayLogo = match.awayLogo;
            leg.awayKit = match.awayKit;
          }
        });
      }
      propagateAutoWinner(cup, match);
    }

    function syncByeNote(match){
      if (!match) return;
      const homeBye = !match.home || match.home === 'BYE';
      const awayBye = !match.away || match.away === 'BYE';
      if (homeBye && awayBye){
        if (match.note && /\badvances \(bye\)/i.test(match.note)){
          match.note = '';
        }
        return;
      }
      if (homeBye || awayBye){
        const adv = homeBye ? match.away : match.home;
        if (adv){
          match.note = `${adv} advances (bye)`;
        }
        return;
      }
      if (match.note && /\badvances \(bye\)/i.test(match.note)){
        match.note = '';
      }
    }

    MS.syncByeNote = syncByeNote;

    function updateEntityPlaceholders(entity, replacements){
      if (!entity) return;
      ['home','away'].forEach(slot=>{
        const current = entity[slot];
        if (!current) return;
        const normalized = normalizePlaceholderValue(current);
        if (replacements.prevForward && normalized === replacements.prevForward){
          entity[slot] = replacements.nextForward;
        } else if (replacements.prevReverse && normalized === replacements.prevReverse){
          entity[slot] = replacements.nextReverse;
        } else {
          return;
        }
        const origKey = slot === 'home' ? 'origHome' : 'origAway';
        if (entity[origKey]){
          const origNormalized = normalizePlaceholderValue(entity[origKey]);
          if (origNormalized === replacements.prevForward || origNormalized === replacements.prevReverse){
            entity[origKey] = entity[slot];
          }
        }
      });
    }

    function updateDependentPlaceholders(cup, match, prevHome, prevAway){
      if (!cup || !match || !prevHome || !prevAway) return;
      const newHome = match.origHome || match.home || '';
      const newAway = match.origAway || match.away || '';
      const prevAutoWinner = computeAutoAdvancer(prevHome, prevAway);
      const nextAutoWinner = computeAutoAdvancer(newHome, newAway);
      const nextForwardLabel = buildWinnerLabel(newHome, newAway) || '';
      const replacementForDirect = nextAutoWinner || nextForwardLabel;
      const replacements = {
        prevForward: normalizePlaceholderValue(buildWinnerLabel(prevHome, prevAway)),
        prevReverse: normalizePlaceholderValue(buildWinnerLabel(prevAway, prevHome)),
        nextForward: buildWinnerLabel(newHome, newAway) || '',
        nextReverse: buildWinnerLabel(newAway, newHome) || ''
      };
      (cup.fixtures || []).forEach(block=>{
        (block.matches || []).forEach(other=>{
          if (!other || other.id === match.id) return;
          updateEntityPlaceholders(other, replacements);
          if (prevAutoWinner && replacementForDirect){
            replaceDirectWinner(other, prevAutoWinner, replacementForDirect);
          }
          if (Array.isArray(other.legs)){
            other.legs.forEach(leg=>updateEntityPlaceholders(leg, replacements));
            if (prevAutoWinner && replacementForDirect){
              other.legs.forEach(leg=>replaceDirectWinner(leg, prevAutoWinner, replacementForDirect));
            }
          }
        });
      });
    }

    function applyBracketSlotValue(match, slot, value){
      if (!match || (slot !== 'home' && slot !== 'away')) return;
      match[slot] = value || '';
      const origKey = slot === 'home' ? 'origHome' : 'origAway';
      match[origKey] = match[slot];
      updateMatchMedia(match, slot, match[slot]);
      if (Array.isArray(match.legs)){
        match.legs.forEach(leg=>{
          if (!leg) return;
          if (slot === 'home'){
            leg.home = match.home;
            leg.homeLogo = match.homeLogo;
            leg.homeKit = match.homeKit;
          } else {
            leg.away = match.away;
            leg.awayLogo = match.awayLogo;
            leg.awayKit = match.awayKit;
          }
        });
      }
    }

    function findExistingBracketSelection(cup, matchId, value){
      if (!cup || !value) return null;
      const blocks = getKnockoutBlocks(cup.fixtures);
      for (const block of blocks){
        for (const candidate of (block.matches || [])){
          if (!candidate || candidate.id === matchId) continue;
          for (const slot of ['home', 'away']){
            if (selectionsEqual(candidate[slot] || '', value)){
              return { match: candidate, slot };
            }
          }
        }
      }
      return null;
    }

    function handleBracketSelectChange(evt, cup){
      if (!evt || !evt.target) return;
      const matchId = evt.target.dataset.match;
      const slot = evt.target.dataset.slot;
      if (!matchId || (slot !== 'home' && slot !== 'away')) return;
      const match = findMatchById(cup, matchId);
      if (!match) return;
      const value = evt.target.value || '';
      const currentValue = match[slot] || '';
      if (currentValue === value){
        return;
      }
      const prevIdentity = captureMatchIdentity(match);
      const otherSlot = slot === 'home' ? 'away' : 'home';
      if (value && match[otherSlot] && selectionsEqual(match[otherSlot], value)){
        alert('Home and away teams must be different.');
        evt.target.value = match[slot] || '';
        return;
      }
      const conflictingSelection = value ? findExistingBracketSelection(cup, matchId, value) : null;
      const conflictPrevIdentity = conflictingSelection ? captureMatchIdentity(conflictingSelection.match) : null;
      applyBracketSlotValue(match, slot, value);
      syncByeNote(match);
      resolveByeAdvance(cup, match);
      updateDependentPlaceholders(cup, match, prevIdentity.home, prevIdentity.away);
      if (conflictingSelection){
        applyBracketSlotValue(conflictingSelection.match, conflictingSelection.slot, currentValue);
        syncByeNote(conflictingSelection.match);
        resolveByeAdvance(cup, conflictingSelection.match);
        if (conflictPrevIdentity){
          updateDependentPlaceholders(cup, conflictingSelection.match, conflictPrevIdentity.home, conflictPrevIdentity.away);
        }
      }
      const wasEditing = bracketGodToggle && bracketGodToggle.checked;
      MS.saveUser(u);
      render({ preserveBracketEditing: wasEditing });
    }

    function setupBracketEditor(cup, preserveEditing){
      if (!bracketGodToggle || !bracketGodEditor){
        return;
      }
      const knockoutBlocks = getKnockoutBlocks(cup.fixtures);
      const canEdit = knockoutBlocks.length > 0;
      const helperText = canEdit
        ? 'Drag winners IRL? Pick teams for each knockout slot before simming.'
        : 'Knockout rounds will unlock bracket editing once generated.';
      if (bracketGodWrap){
        const detail = bracketGodWrap.querySelector('p.muted');
        if (detail){
          detail.textContent = helperText;
        }
      }
      const premium = userIsPremium();
      if (!premium){
        bracketGodToggle.checked = false;
        bracketGodToggle.disabled = true;
        bracketGodToggle.setAttribute('disabled', 'disabled');
        if (bracketGodWrap){
          const detail = bracketGodWrap.querySelector('p.muted');
          if (detail){
            detail.textContent = 'Upgrade to Premium to edit knockout matchups with Bracket God Mode.';
          }
        }
        bracketGodEditor.classList.add('hidden');
        bracketGodEditor.innerHTML = '<p class="muted small">Premium unlocks Bracket God Mode (custom knockout matchups).</p>';
        return;
      }
      if (canEdit){
        bracketGodToggle.disabled = false;
        bracketGodToggle.removeAttribute('disabled');
      } else {
        bracketGodToggle.disabled = true;
        bracketGodToggle.setAttribute('disabled', 'disabled');
      }
      if (!canEdit){
        bracketGodToggle.checked = false;
        bracketGodEditor.classList.add('hidden');
        bracketGodEditor.innerHTML = '<p class="muted small">Bracket God Mode unlocks once knockout rounds exist.</p>';
        return;
      }
      activeBracketCupId = cup.id;
      if (!bracketGodListenerAttached){
        bracketGodToggle.addEventListener('change', ()=>{
          if (!activeBracketCupId || bracketGodToggle.disabled) return;
          if (bracketGodToggle.checked){
            renderBracketEditorContent(cup);
            bracketGodEditor.classList.remove('hidden');
          } else {
            bracketGodEditor.classList.add('hidden');
          }
        });
        bracketGodListenerAttached = true;
      }
      if (preserveEditing){
        bracketGodToggle.checked = true;
      }
      if (bracketGodToggle.checked){
        renderBracketEditorContent(cup);
        bracketGodEditor.classList.remove('hidden');
      } else {
        bracketGodEditor.classList.add('hidden');
      }
    }

    if (!list || !bracket) return;

    if (cups.length === 0){
      if (select){
        select.innerHTML = '<option>No cups yet</option>';
        select.disabled = true;
      }
      list.innerHTML = '<p class="muted">Create a cup to generate fixtures.</p>';
      if (championEl){
        championEl.innerHTML = '';
      }

      // Auto-refresh once the user profile finishes loading (IndexedDB hydrate).
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function'){
        const handler = ()=>{
          try{ window.removeEventListener('ms:user-updated', handler); }catch(err){}
          try{ initCupFixturesPage(forceId); }catch(err){}
        };
        try{
          window.addEventListener('ms:user-updated', handler, { once:true });
        }catch(err){
          try{ window.addEventListener('ms:user-updated', handler); }catch(_err){}
        }
      }
      return;
    }

    function render(options = {}){
      let cup = null;
      const remembered = forceId || getLastCupSelection();
      if (remembered){
        cup = cups.find(c=>c.id === remembered) || null;
      }
      if (!cup){
        cup = cups[0];
      }
      if (!cup) return;
      if (cup.id && select){
        select.value = cup.id;
        rememberLastCupSelection(cup.id);
      }
      if (meta){
        meta.textContent = `${cup.name || 'Cup'} • ${cup.teams.length} clubs`;
      }
      const needsTwoLegUpgrade = cup.twoLegged && cup.fixtures && cup.fixtures.some(block=>block.matches && block.matches.some(match=>match && !match.twoLegged));
      if (!cup.fixtures || cup.fixtures.length === 0){
        cup.fixtures = generateCupFixtures(cup.teams || [], {
          twoLegged: cup.twoLegged,
          format: cup.format,
          groupSize: cup.groupSize,
          groupQualifiers: cup.groupQualifiers,
          manualGroups: cup.manualGroups,
          manualBracket: cup.manualBracket
        });
        MS.saveUser(u);
      }
      let updated = false;
      if (ensureMatchIdentifiers(cup.fixtures)){
        updated = true;
      }
      if (cup.twoLegged && ensureTwoLegStructure(cup.fixtures)){
        updated = true;
      }

      // Re-apply persisted results from the append-only matchHistory into
      // the cup fixtures before computing group tables / bracket slots.
      // This makes the page reload-safe on deployed builds where matchHistory
      // is the most reliable storage.
      try{
        resetFixturesForRehydration(cup.fixtures);
        rehydrateFixturesFromMatchHistory(cup.fixtures, u.matchHistory || [], {
          type: 'cup',
          competitionName: cup.name
        });
      }catch(err){}
      if (cup.format === 'groups_knockout' && typeof MS.computeGroupTables === 'function'){
        const tables = MS.computeGroupTables(cup.fixtures || []);
        const qualifiers = cup.groupQualifiers || Math.min(2, cup.groupSize || 4);
        const nextFixtures = applyGroupPlacementsLocal(cup.fixtures, tables, qualifiers);
        if (nextFixtures !== cup.fixtures){
          cup.fixtures = nextFixtures;
          updated = true;
        }
      }
      if (updated){
        MS.saveUser(u);
      }
      // Safety net: resolve any lingering winner placeholders before rendering (keeps finals populated).
      resolveWinnerPlaceholders(cup.fixtures);
      const championName = findChampion(cup.fixtures);
      cup.fixtures = cup.fixtures.map(block=>{
        if (slugRoundLabel(block.round) !== 'champion') return block;
        return Object.assign({}, block, {
          matches: block.matches.map(match=>{
            return championName
              ? { id: match.id, home: championName, away: '', note: '' }
              : { id: match.id, home: '—', away: '', note: '' };
          })
        });
      });
      if (meta){
        meta.textContent = `${cup.name || 'Cup'}`;
      }
      const context = {
        mode:'cup',
        competitionId: cup.id,
        competitionName: cup.name,
        returnUrl: baseReturnUrl,
        competitionRef: cup,
        fixturesRef: cup.fixtures,
        homeAway: !!cup.homeAndAway
      };
      list.innerHTML = renderFixtureList(cup.fixtures, context);
      attachFormationListeners(list, context);
      if (bracket){
        bracket.innerHTML = renderBracketView(cup.fixtures, context);
        attachFormationListeners(bracket, context);
      }
      const promoteBracket = areGroupRoundsComplete(cup.fixtures);
      reorderCupFixtureLayout(promoteBracket);
      setupCupBracketRoundControls(cup, context);
      if (championEl){
        championEl.innerHTML = '';
      }
      setupBracketEditor(cup, options.preserveBracketEditing);
      renderCompetitionLeaders({
        mode: 'cup',
        competitionName: cup.name,
        limit: 8,
        scorersId: 'cupTopScorers',
        assistersId: 'cupTopAssisters',
        hintId: 'cupStatsHint'
      });
      if (typeof MS.refreshTeamMediaDisplays === 'function'){
        MS.refreshTeamMediaDisplays();
      }
    }
    render();
  }

  function attachFormationListeners(rootEl, context = {}){
    if (!rootEl || typeof document === 'undefined') return;
    const currentUser = typeof MS.getCurrentUser === 'function' ? MS.getCurrentUser() : null;
    const userType = currentUser && currentUser.userType ? currentUser.userType : (currentUser ? 'free' : 'guest');
    const isGuest = userType === 'guest' || (typeof MS.isGuest === 'function' ? MS.isGuest() : false);
    const isPremium = userType === 'premium' || (typeof MS.isPremium === 'function' ? MS.isPremium() : false);
    const canSimRounds = isPremium;
    const guestMessage = context.mode === 'league'
      ? 'Free register to continue playing your custom league.'
      : context.mode === 'cup'
        ? 'Free register to continue playing your custom cup.'
        : 'Free register to continue playing.';
    const premiumMatchdayMessage = t(
      'Simulating an entire matchday is Premium only.',
      'Simulating an entire matchday is Premium only.'
    );
    const escapeFn = (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') ? CSS.escape : (s => (s||'').replace(/"/g, '\\"'));
    const selects = rootEl.querySelectorAll('.formation-select');
    selects.forEach(select=>{
      if (select.dataset.formationBound === 'true') return;
      select.dataset.formationBound = 'true';
      select.addEventListener('change', ()=>{
        const team = select.dataset.team;
        setFormationPref(team, select.value);
        if (typeof MS !== 'undefined' && MS && typeof MS.saveClubLineupPrefs === 'function' && team){
          try{
            MS.saveClubLineupPrefs(team, select.value || 'Default', null, null);
          }catch(_err){}
        }
        const query = `.formation-select[data-team="${escapeFn(team)}"]`;
        document.querySelectorAll(query).forEach(other=>{
          if (other !== select){
            other.value = select.value;
          }
        });
      });
    });

    const simButtons = rootEl.querySelectorAll('.sim-btn');
    simButtons.forEach(btn=>{
      if (btn.dataset.simBound === 'true') return;
      btn.dataset.simBound = 'true';
      const locked = btn.dataset.locked === 'true';
      const lockMessage = btn.dataset.lockMessage;
      if (locked){
        btn.classList.add('locked');
      }
      btn.addEventListener('click', ()=>{
        if (isGuest){
          alert(guestMessage);
          return;
        }
        if ((btn.disabled && locked) || locked){
          alert(lockMessage || 'Finish all group matches before playing knockout ties.');
          return;
        }
        const payload = buildSimPayload(btn, context);
        const isResim = btn.dataset.played === 'true';
        const isPremium = typeof MS.isPremium === 'function' ? MS.isPremium() : false;
        if (isResim && !isPremium){
          alert('Premium users only.');
          return;
        }
        if (!payload) return;
        if (window.MS && typeof MS.goToLiveMatch === 'function'){
          withSimNavigationLock(btn, 'single-match', ()=>{
            MS.goToLiveMatch(payload);
          });
        } else {
          console.warn('Live match navigation unavailable');
        }
      });
    });

    const roundButtons = rootEl.querySelectorAll('.round-sim-btn');
    roundButtons.forEach(btn=>{
      if (btn.hasAttribute('data-group-matchday-sim')) return;
      if (btn.dataset.roundSimBound === 'true') return;
      btn.dataset.roundSimBound = 'true';

      if (isGuest){
        btn.dataset.roundLockMessageBound = 'true';
        btn.classList.add('locked');
        btn.addEventListener('click', ()=>{
          alert(guestMessage);
        });
        return;
      }
      if (!canSimRounds){
        btn.dataset.roundLockMessageBound = 'true';
        btn.classList.add('locked');
        btn.addEventListener('click', ()=>{
          alert(t(
            'Free accounts can only simulate single matches (no round simulations). Upgrade to Premium to unlock round simulations.',
            'Free accounts can only simulate single matches (no round simulations). Upgrade to Premium to unlock round simulations.'
          ));
        });
        return;
      }

      btn.addEventListener('click', ()=>{
        if (btn.disabled) return;
        const roundEl = btn.closest('.fixture-round');
        if (!roundEl) return;
        // Determine already-played matches from persisted history rather than relying on
        // DOM dataset flags, which can be stale after reload.
        const playedIds = __getPlayedMatchIdSetForCompetition('cup', context && context.competitionName);

        const pendingButtons = Array.from(roundEl.querySelectorAll('.sim-btn'))
          .filter(inner=>{
            if (!inner || inner.disabled) return false;
            const mid = inner.dataset.matchId || '';
            if (mid){
              const leg = parseInt(inner.dataset.leg || '', 10);
              const key = Number.isFinite(leg) ? `${mid}|leg:${leg}` : String(mid);
              return !playedIds.has(key);
            }
            return inner.dataset.played !== 'true';
          });

        const payloads = pendingButtons.map(inner=>buildSimPayload(inner, context)).filter(Boolean);
        if (!payloads.length){
          alert('All matches in this round are already complete.');
          btn.disabled = true;
          return;
        }
        const label = btn.dataset.round || 'this round';
        const confirmMessage = payloads.length === 1
          ? `Simulate ${label}?`
          : `Simulate all ${payloads.length} matches in ${label}?`;
        if (!window.confirm(confirmMessage)){
          return;
        }
        withSimNavigationLock(btn, 'round-sim', ()=>{
          startRoundSimBatch(payloads, context, label);
        });
      });
    });

    const matchdaySelect = rootEl.querySelector('[data-group-matchday-select]');
    if (matchdaySelect && !matchdaySelect.dataset.bound){
      matchdaySelect.dataset.bound = 'true';
      const updateMatchdayVisibility = ()=>{
        const selected = parseInt(matchdaySelect.value, 10);
        rootEl.querySelectorAll('[data-group-matchday]').forEach(el=>{
          const val = parseInt(el.getAttribute('data-group-matchday'), 10);
          if (!selected || val === selected){
            el.style.display = '';
          } else {
            el.style.display = 'none';
          }
        });
      };
      matchdaySelect.addEventListener('change', updateMatchdayVisibility);
      updateMatchdayVisibility();
    }

    const matchdaySimBtn = rootEl.querySelector('[data-group-matchday-sim]');
    if (matchdaySimBtn && !matchdaySimBtn.dataset.bound){
      matchdaySimBtn.dataset.bound = 'true';
      if (!isPremium){
        matchdaySimBtn.classList.add('locked');
        matchdaySimBtn.title = premiumMatchdayMessage;
      }
      matchdaySimBtn.addEventListener('click', ()=>{
        if (!isPremium){
          alert(premiumMatchdayMessage);
          return;
        }
        const selectedMatchday = matchdaySelect ? parseInt(matchdaySelect.value, 10) : null;
        const cup = context && context.competitionRef;
        const user = MS.getCurrentUser();
        const pending = getPendingCupMatchesForMatchday(
          cup,
          selectedMatchday,
          user.matchHistory
        );

        if (pending.length === 0) {
          alert("All matches in this round are already complete.");
          return;
        }
        const rounds = Array.from(rootEl.querySelectorAll('.fixture-round[data-group-matchday]'))
          .filter(el => {
            const val = parseInt(el.getAttribute('data-group-matchday'), 10);
            return !selectedMatchday || val === selectedMatchday;
          });

        // Determine already-played matches from persisted history rather than relying on
        // DOM dataset flags, which can be stale after reload.
        const playedIds = __getPlayedMatchIdSetForCompetition('cup', context && context.competitionName);

        const pendingButtons = [];
        rounds.forEach(roundEl=>{
          roundEl.querySelectorAll('.sim-btn').forEach(btn=>{
            if (btn.disabled) return;
            const mid = btn.dataset.matchId || '';
            if (mid){
              const leg = parseInt(btn.dataset.leg || '', 10);
              const key = Number.isFinite(leg) ? `${mid}|leg:${leg}` : String(mid);
              if (!playedIds.has(key)) pendingButtons.push(btn);
            } else if (btn.dataset.played !== 'true'){
              pendingButtons.push(btn);
            }
          });
        });

        const payloads = pendingButtons.map(btn=>buildSimPayload(btn, context)).filter(Boolean);
        if (!payloads.length){
          alert('No matches available to simulate.');
          return;
        }
        const label = selectedMatchday ? `Matchday ${selectedMatchday}` : 'this matchday';
        const confirmMessage = payloads.length === 1
          ? `Simulate ${label}?`
          : `Simulate all ${payloads.length} matches in ${label}?`;
        if (!window.confirm(confirmMessage)){
          return;
        }
        withSimNavigationLock(matchdaySimBtn, 'matchday-sim', ()=>{
          startRoundSimBatch(payloads, context, label);
        });
      });
    }

    const leagueRoundSelect = rootEl.querySelector('[data-league-round-select]');
    if (leagueRoundSelect && !leagueRoundSelect.dataset.bound){
      leagueRoundSelect.dataset.bound = 'true';
      const updateRoundVisibility = ()=>{
        const selected = leagueRoundSelect.value;
        rootEl.querySelectorAll('[data-league-round]').forEach(el=>{
          const val = el.getAttribute('data-league-round');
          if (!selected || val === selected){
            el.style.display = '';
          } else {
            el.style.display = 'none';
          }
        });
      };
      leagueRoundSelect.addEventListener('change', updateRoundVisibility);
      updateRoundVisibility();
    }

    const statsButtons = rootEl.querySelectorAll('.match-stats-btn');
    statsButtons.forEach(btn=>{
      if (btn.dataset.statsBound === 'true') return;
      btn.dataset.statsBound = 'true';
      btn.addEventListener('click', ()=>{
        const matchId = btn.dataset.matchId;
        if (!matchId){
          alert('Stats unavailable for this match.');
          return;
        }
        const fixturesSource = context.fixturesRef || (context.competitionRef && context.competitionRef.fixtures);
        const match = findMatchInFixtures(fixturesSource, matchId);
        if (!match){
          alert('Stats unavailable for this match.');
          return;
        }
        const legNumber = parseInt(btn.dataset.legNumber || '', 10);
        let statsSource = match;
        if (match.twoLegged && Number.isFinite(legNumber)){
          const legData = findLegByNumber(match, legNumber);
          if (legData){
            statsSource = legData;
          }
        }
        const stats = statsSource && statsSource.stats;
        if (!stats){
          alert('No stats recorded for this match yet.');
          return;
        }
        const score = statsSource && statsSource.score
          ? { home: statsSource.score.home, away: statsSource.score.away }
          : (match.result ? { home: match.result.homeScore, away: match.result.awayScore } : null);
        openFixtureStats({
          stats,
          homeTeam: statsSource.home || match.home,
          awayTeam: statsSource.away || match.away,
          score,
          competition: context.competitionName || t('SoccerFootballSim - Match Simulator', 'SoccerFootballSim - Match Simulator'),
          round: btn.dataset.roundLabel || match.round || '',
          date: match.playedAt || ''
        });
      });
    });
  }

  function buildSimPayload(btn, context){
    if (!btn) return null;
    const home = btn.dataset.home;
    const away = btn.dataset.away;
    if (!home || !away || home === 'BYE' || away === 'BYE') return null;
    const competitionId = btn.dataset.competition || (context && context.competitionId) || '';
    const leagueId = btn.dataset.leagueId || (context && context.leagueId) || '';
    let fixturesSnapshot = null;
    // Avoid cloning the full fixture list into every Live Match payload when we
    // have a stable competitionId. This prevents quota issues and speeds up
    // matchday / round simulations.
    if (!competitionId){
      const fixtureRef = context.fixturesRef || (context.competitionRef && context.competitionRef.fixtures);
      if (fixtureRef){
        try{
          const cloned = JSON.parse(JSON.stringify(fixtureRef));
          fixturesSnapshot = stripFixtureAssets(cloned);
        }catch(err){
          fixturesSnapshot = null;
        }
      }
    }
    const payload = {
      mode: btn.dataset.mode || context.mode || 'fixture',
      competitionId,
      competitionName: btn.dataset.competitionName || context.competitionName || '',
      round: btn.dataset.round || '',
      homeTeam: home,
      awayTeam: away,
      homeFormation: getFormationPref(home),
      awayFormation: getFormationPref(away),
      returnUrl: btn.dataset.returnUrl || context.returnUrl || '',
      matchId: btn.dataset.matchId || '',
      fixtureId: btn.dataset.matchId || '',
      leagueId: leagueId || '',
      homeLogo: btn.dataset.homeLogo || DEFAULT_LOGO,
      awayLogo: btn.dataset.awayLogo || DEFAULT_LOGO,
      homeKit: btn.dataset.homeKit || '',
      awayKit: btn.dataset.awayKit || ''
    };
    if (fixturesSnapshot){
      payload.fixturesRef = fixturesSnapshot;
    }
    if (btn.dataset.leg){
      payload.leg = parseInt(btn.dataset.leg, 10) || 1;
    }
    if (btn.dataset.twoLegged){
      payload.twoLegged = btn.dataset.twoLegged === 'true';
    }
    if (btn.dataset.homeAway !== undefined){
      payload.homeAway = btn.dataset.homeAway === 'true';
    }
    // Two-legged ties: each home team gets home advantage in its leg
    if (payload.twoLegged){
      payload.homeAdvantage = true;
    } else if (payload.homeAway){
      payload.homeAdvantage = true;
    } else {
      payload.homeAdvantage = false;
    }
    if (window.MS && typeof MS.getSimSettings === 'function'){
      payload.simSettings = MS.getSimSettings();
    }
    return payload;
  }

  function getPendingCupMatchesForMatchday(cup, matchday, matchHistory) {
    if (!cup) return [];
    const fixtures = Array.isArray(cup.fixtures) ? cup.fixtures : [];
    if (!fixtures.length) return [];
    const targetMatchday = Number.isFinite(matchday) ? matchday : null;

    const playedIds = new Set(
      (matchHistory || [])
        .filter(h => h && h.type === 'cup' && h.competition === cup.name)
        .map(h => String(h.id || h.matchId || h.fixtureId))
        .filter(Boolean)
    );

    const pending = [];

    fixtures.forEach(block => {
      if (!block || !isGroupRound(block.round || '')) return;
      const blockMatchday = getMatchdayIndex(block.round);
      if (targetMatchday && blockMatchday !== targetMatchday) return;
      (block.matches || []).forEach(match => {
        if (!match || !match.home || !match.away || match.home === 'BYE' || match.away === 'BYE') return;
        const matchId = match.id || match.matchId || match.fixtureId;
        if (matchId && playedIds.has(String(matchId))) return;
        if (match.finished || match.played) return;
        pending.push(match);
      });
    });

    return pending;
  }


  // Build a fast lookup of already-simulated matches from ms_user.matchHistory.
  // This is more reliable than DOM dataset flags (which can get out of sync after reload).
  function __getPlayedMatchIdSetForCompetition(type, competitionName){
    try{
      const raw = localStorage.getItem('ms_user');
      if (!raw) return new Set();
      const user = JSON.parse(raw);
      const hist = Array.isArray(user.matchHistory) ? user.matchHistory : [];
      const set = new Set();
      for (const h of hist){
        if (!h) continue;
        if (type && h.type !== type) continue;
        if (competitionName && h.competition !== competitionName) continue;
        const id = h.id || h.matchId || h.fixtureId;
        if (!id) continue;
        let legNumber = safeNumber(h.leg);
        if (legNumber === null){
          const match = String(h.round || '').match(/\bLeg\s*(\d+)\b/i);
          if (match){
            const parsed = parseInt(match[1], 10);
            if (Number.isFinite(parsed)) legNumber = parsed;
          }
        }
        if (legNumber !== null){
          set.add(`${id}|leg:${legNumber}`);
        } else {
          set.add(String(id));
        }
      }
      return set;
    }catch(e){
      return new Set();
    }
  }

  function slimRoundSimPayload(payload){
    if (!payload || typeof payload !== 'object') return null;
    const clone = Object.assign({}, payload);
    // Biggest bloat source: full fixture snapshots are duplicated into each item.
    // Round batches can safely rely on competitionId lookups during persistence.
    if (clone.fixturesRef && clone.competitionId) delete clone.fixturesRef;
    if (clone.roundBatch) delete clone.roundBatch;
    return clone;
  }

  function startRoundSimBatch(payloads, context, roundLabel){
    if (!payloads || !payloads.length){
      alert('No matches available to simulate.');
      return;
    }
    const items = payloads.map(slimRoundSimPayload).filter(Boolean);
    if (!items.length){
      alert('No matches available to simulate.');
      return;
    }
    const batch = {
      id: `round_${Date.now().toString(36)}`,
      items,
      nextIndex: 0,
      returnUrl: (context && context.returnUrl) || (typeof window !== 'undefined' ? window.location.href : ''),
      mode: (context && context.mode) || '',
      competitionId: (context && context.competitionId) || '',
      roundLabel: roundLabel || ''
    };

    const stored = saveRoundSimQueue(batch);
    try{
      if (SIM_DEBUG){
        const size = JSON.stringify(batch).length;
        simLog('Round batch created', { items: items.length, bytes: size, stored });
      }
    }catch(_err){}

    // Always embed the batch on each payload so live_match can continue even if
    // storage is blocked or cleared between sims.
    launchRoundSimBatch(batch, { embedBatch: true });
  }

  function launchRoundSimBatch(batch, opts = {}){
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
    if (opts && opts.embedBatch){
      // Important: avoid circular refs by embedding a fresh copy.
      payload.roundBatch = {
        id: batch.id,
        items: batch.items.map(item=>Object.assign({}, item)),
        nextIndex: batch.nextIndex,
        returnUrl: batch.returnUrl,
        mode: batch.mode,
        competitionId: batch.competitionId,
        roundLabel: batch.roundLabel
      };
    }
    if (window.MS && typeof MS.goToLiveMatch === 'function'){
      MS.goToLiveMatch(payload);
    } else {
      console.warn('Live match navigation unavailable');
    }
  }

  function saveRoundSimQueue(batch){
    const serialized = (()=>{
      try{ return JSON.stringify(batch || {}); }catch(err){ return null; }
    })();
    if (!serialized) return false;
    let stored = false;
    const write = (store)=>{
      if (!store) return;
      try{
        store.setItem(ROUND_SIM_QUEUE_KEY, serialized);
        stored = true;
      }catch(err){
        if (SIM_DEBUG){
          simLog('Unable to store round simulation queue', err && err.name ? err.name : err);
        }
      }
    };
    try{ write(localStorage); }catch(_err){}
    try{ write(sessionStorage); }catch(_err){}
    return stored;
  }

  function clearRoundSimQueue(){
    const clear = (store)=>{
      if (!store) return;
      try{ store.removeItem(ROUND_SIM_QUEUE_KEY); }catch(err){}
    };
    try{ clear(localStorage); }catch(_err){}
    try{ clear(sessionStorage); }catch(_err){}
  }

	function stripFixtureAssets(fixtures){
	  if (!Array.isArray(fixtures)) return fixtures;
	  fixtures.forEach(round=>{
	    (round.matches || []).forEach(match=>{
	      if (!match) return;
	      delete match.homeLogo;
	      delete match.awayLogo;
	      delete match.homeKit;
	      delete match.awayKit;
	      if (Array.isArray(match.legs)){
	        match.legs.forEach(leg=>{
	          if (!leg) return;
	          delete leg.homeLogo;
	          delete leg.awayLogo;
	          delete leg.homeKit;
	          delete leg.awayKit;
	        });
	      }
	    });
	  });
	  return fixtures;
	}
  
  function handleTeamLogoClick(evt){
    const logoTarget = evt.target.closest('.team-line-logo, .team-standings-logo');
    if (!logoTarget) return;
    const target = logoTarget.closest('[data-team-name]');
    if (!target) return;
    if (logoTarget.closest('[data-disable-team-links="true"]')) return;
    const teamName = target.getAttribute('data-team-name');
    if (isPlaceholderTeamName(teamName)) return;
    if (window.MS && typeof window.MS.openTeamPage === 'function'){
      window.MS.openTeamPage(teamName, { teamType:'club' });
    } else if (window.MS && typeof window.MS.showTeamModal === 'function'){
	    window.MS.showTeamModal(teamName);
	  }
	}
  
	document.addEventListener('click', handleTeamLogoClick);

  function handleTeamLineClick(evt){
    const lineTarget = evt.target.closest('.team-line, .team-standings-cell');
    if (!lineTarget) return;
    if (evt.target.closest('.sim-btn')) return;
    if (lineTarget.closest('[data-disable-team-links="true"]')) return;
    const teamName = lineTarget.getAttribute('data-team-name');
    if (isPlaceholderTeamName(teamName)) return;
    if (window.MS && typeof window.MS.openTeamPage === 'function'){
      window.MS.openTeamPage(teamName, { teamType:'club' });
    } else if (window.MS && typeof window.MS.showTeamModal === 'function'){
      window.MS.showTeamModal(teamName);
    }
  }

  document.addEventListener('click', handleTeamLineClick);
 
	if (typeof document !== 'undefined'){
	  document.addEventListener(CLUB_ASSET_EVENT, evt=>{
	    const detailName = evt && evt.detail && evt.detail.team;
	    refreshTeamMediaDisplays(detailName);
	  });
	}

  function ensureStatsOverlayRefs(){
    if (typeof document === 'undefined') return { overlay:null, body:null, close:null };
    if (!statsOverlayEl){
      statsOverlayEl = document.getElementById('matchStatsOverlay');
      statsBodyEl = document.getElementById('matchStatsBody');
      statsCloseEl = document.getElementById('matchStatsClose');
      if (statsCloseEl && !statsCloseEl.dataset.bound){
        statsCloseEl.addEventListener('click', closeFixtureStats);
        statsCloseEl.dataset.bound = 'true';
      }
      if (statsOverlayEl && !statsOverlayEl.dataset.bound){
        statsOverlayEl.addEventListener('click', evt=>{
          if (evt.target === statsOverlayEl){
            closeFixtureStats();
          }
        });
        statsOverlayEl.dataset.bound = 'true';
      }
    }
    return { overlay: statsOverlayEl, body: statsBodyEl, close: statsCloseEl };
  }

  function findMatchInFixtures(fixtures, matchId){
    if (!fixtures || !matchId) return null;
    for (const block of fixtures){
      if (!block || !Array.isArray(block.matches)) continue;
      for (const match of block.matches){
        if (match && match.id === matchId){
          return match;
        }
      }
    }
    return null;
  }

  function findLegByNumber(match, legNumber){
    if (!match || !Array.isArray(match.legs)) return null;
    for (let i = 0; i < match.legs.length; i++){
      const leg = match.legs[i];
      const currentNumber = Number.isFinite(leg.leg) ? leg.leg : (i + 1);
      if (currentNumber === legNumber){
        return leg;
      }
    }
    return null;
  }

  function safeScoreValue(value){
    return Number.isFinite(value) ? value : '—';
  }

  function getTeamMediaPayload(teamName){
    const assets = resolveLatestTeamAssets(teamName, '', '');
    return {
      name: teamName || '',
      display: displayTeamName(teamName || ''),
      logo: (assets && assets.logo) || DEFAULT_LOGO,
      kit: (assets && assets.kit) || DEFAULT_KIT
    };
  }

  function buildFixtureStatPairs(stats){
    if (!stats || typeof stats !== 'object') return [];
    const possHome = Number.isFinite(stats.possessionHome) ? stats.possessionHome : 50;
    const possAway = Number.isFinite(stats.possessionAway) ? stats.possessionAway : (100 - possHome);
    const shotsOnTargetHome = Number(stats.shotsOnTargetHome) || 0;
    const shotsOnTargetAway = Number(stats.shotsOnTargetAway) || 0;
    const shotsOffHome = Number(stats.shotsOffHome) || 0;
    const shotsOffAway = Number(stats.shotsOffAway) || 0;
    const totalShotsHome = shotsOnTargetHome + shotsOffHome;
    const totalShotsAway = shotsOnTargetAway + shotsOffAway;
    return [
      { labelKey: 'Ball Possession', fallback: 'Ball Possession', home: possHome, away: possAway, format: 'percent' },
      { labelKey: 'Shots', fallback: 'Shots', home: totalShotsHome, away: totalShotsAway },
      { labelKey: 'Shots on Target', fallback: 'Shots on Target', home: shotsOnTargetHome, away: shotsOnTargetAway },
      { labelKey: 'Corner Kicks', fallback: 'Corner Kicks', home: Number(stats.cornersHome) || 0, away: Number(stats.cornersAway) || 0 },
      { labelKey: 'Fouls', fallback: 'Fouls', home: Number(stats.foulsHome) || 0, away: Number(stats.foulsAway) || 0 }
    ];
  }

  function renderFixtureStatRows(rows){
    if (!rows || !rows.length){
      return '<p class="muted small">No stats recorded for this match.</p>';
    }
    return `
      <div class="share-stats">
        ${rows.map(row=>{
          const homeVal = Number(row.home) || 0;
          const awayVal = Number(row.away) || 0;
          const base = (typeof row.total === 'number' && row.total > 0) ? row.total : (homeVal + awayVal || 1);
          const homePct = Math.max(0, Math.min(100, Math.round((homeVal / base) * 100)));
          const awayPct = 100 - homePct;
          const label = escapeHtml(t(row.labelKey || row.fallback, row.fallback || row.label || ''));
          const homeDisplay = row.format === 'percent' ? `${homeVal}%` : homeVal;
          const awayDisplay = row.format === 'percent' ? `${awayVal}%` : awayVal;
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
        }).join('')}
      </div>
    `;
  }

  function renderFixtureStatsTeamBlock(team){
    const name = escapeHtml(team.display || team.name || '');
    const classes = ['share-team'];
    if (team.position === 'away'){
      classes.push('away');
    }
    const logoClasses = ['share-logo'];
    const kitClasses = ['share-kit'];
    if (!team.logo || team.logo === DEFAULT_LOGO){
      logoClasses.push('is-generic');
    }
    if (!team.kit || team.kit === DEFAULT_KIT){
      kitClasses.push('is-generic');
    }
    return `
      <div class="${classes.join(' ')}">
        <span class="team-name">${name}</span>
        <div class="share-media">
          <img src="${team.logo || DEFAULT_LOGO}" class="${logoClasses.join(' ')}" alt="${name} logo">
          <img src="${team.kit || DEFAULT_KIT}" class="${kitClasses.join(' ')}" alt="${name} kit">
        </div>
      </div>
    `;
  }

  function openFixtureStats(details){
    const refs = ensureStatsOverlayRefs();
    if (!refs.overlay || !refs.body){
      alert('Stats unavailable right now.');
      return;
    }
    const homeTeam = getTeamMediaPayload(details.homeTeam);
    const awayTeam = Object.assign({}, getTeamMediaPayload(details.awayTeam), { position: 'away' });
    const score = details.score || {};
    const competitionLabel = escapeHtml(details.competition || t('SoccerFootballSim - Match Simulator', 'SoccerFootballSim - Match Simulator'));
    const roundLabel = escapeHtml(details.round || t('Match Result', 'Match Result'));
    const statsRows = buildFixtureStatPairs(details.stats);
    const statsSection = renderFixtureStatRows(statsRows);
    refs.body.innerHTML = `
      <div class="match-stats-card share-card">
        <p class="eyebrow">${competitionLabel}</p>
        <h3>${roundLabel}</h3>
        <div class="share-score">
          ${renderFixtureStatsTeamBlock(homeTeam)}
          <div class="share-scoreline">
            <span class="team-score">${safeScoreValue(score.home !== undefined ? score.home : details.homeScore)}</span>
            <span class="dash">-</span>
            <span class="team-score">${safeScoreValue(score.away !== undefined ? score.away : details.awayScore)}</span>
          </div>
          ${renderFixtureStatsTeamBlock(awayTeam)}
        </div>
        ${statsSection}
      </div>
    `;
    refs.overlay.classList.add('open');
    refs.overlay.setAttribute('aria-hidden', 'false');
  }

  function closeFixtureStats(){
    const refs = ensureStatsOverlayRefs();
    if (!refs.overlay) return;
    refs.overlay.classList.remove('open');
    refs.overlay.setAttribute('aria-hidden', 'true');
  }
 
 	const exports = {
	  generateLeagueFixtures,
	  generateCupFixtures,
	  renderFixtureList,
    renderBracketView,
    renderStandingsTable,
    computeGroupTables,
    renderGroupTables,
    initLeagueFixturesPage,
    initLeagueStandingsTab,
    initCupFixturesPage,
    stripFixtureAssets,
    rememberLastCupSelection,
    rememberLastLeagueSelection,
    getLastCupSelection,
    getLastLeagueSelection,
    clearLastCupSelection,
    clearLastLeagueSelection,
    computeLeagueChampionMeta,
    renderLeagueChampionPanel,
    renderCupChampionPanel,
    attachAssetsToTeams,
 	  refreshTeamMediaDisplays
 	};

  if (root.MS){
    Object.assign(root.MS, exports);
  } else {
    root.MS = exports;
  }

})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : global));
