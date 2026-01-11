window.MS = window.MS || {};

(function(MS){
  const KEY = 'MS_LIVE_MATCH';
  const WINDOW_NAME_PREFIX = '__MS_LIVE_MATCH__::';
  const TEAM_MATCH_CACHE_KEY = 'MS_TEAM_MATCH_CACHE_V1';
  // Resolve the site root based on where live_sim.js is served from so we work on subpaths too.
  const LIVE_MATCH_PATH = (() => {
    try{
      const script = document.currentScript || Array.from(document.scripts).find(s => (s.src || '').includes('live_sim.js'));
      if (!script) return '/live_match.html';
      const url = new URL(script.src, window.location.href);
      const parts = url.pathname.split('/');
      parts.pop(); // remove live_sim.js
      if (parts.length) parts.pop(); // remove /js folder
      let base = parts.join('/') || '/';
      if (!base.startsWith('/')) base = '/' + base;
      if (!base.endsWith('/')) base += '/';
      return `${base}live_match.html`;
    }catch(err){
      console.warn('Unable to derive live_match path; falling back to root', err);
      return '/live_match.html';
    }
  })();

  function goToLiveMatch(payload){
    if (!payload){
      console.error('Missing live match payload');
      return;
    }
    // Attach lineups (from saved club rosters or placeholders) so live_match can
    // display Starting XIs and use player names in commentary.
    try{
      if (window.MS && typeof window.MS.ensureLineupsForPayload === 'function'){
        window.MS.ensureLineupsForPayload(payload);
      }
    }catch(err){
      console.warn('Unable to attach lineups to payload', err);
    }
    // Persist the full payload for live_match to consume.
    try{
      sessionStorage.setItem('MS_LIVE_MATCH_PAYLOAD', JSON.stringify(payload));
    }catch(_err){}
    if (window.SFSAnalytics && typeof window.SFSAnalytics.recordStat === 'function'){
      window.SFSAnalytics.recordStat('matches_simulated');
    }
    const serialized = JSON.stringify(payload);
    let stored = false;

    try{
      sessionStorage.setItem(KEY, serialized);
      stored = true;
    }catch(err){
      console.warn('Unable to store live match payload in sessionStorage', err);
    }
    try{
      localStorage.setItem(KEY, serialized);
      stored = true;
    }catch(err){
      console.warn('Unable to store live match payload in localStorage', err);
    }

    if (!stored){
      // Escape hatch when storage is blocked/full: window.name survives a full page navigation.
      try{
        window.name = WINDOW_NAME_PREFIX + serialized;
        stored = true;
      }catch(err){
        console.warn('Unable to store live match payload in window.name', err);
      }
    }

    if (!stored){
      alert('Unable to launch Live Match because browser storage is blocked or full. Please enable cookies/storage or clear site data.');
      return;
    }

    window.location.href = LIVE_MATCH_PATH;
  }

  function consumeLiveMatch(){
    try{
      const safeGet = (store)=>{
        try{
          return store ? store.getItem(KEY) : null;
        }catch(err){
          return null;
        }
      };
      const rawSession = safeGet(sessionStorage);
      const rawLocal = safeGet(localStorage);
      let raw = rawSession || rawLocal || null;

      if (!raw && typeof window !== 'undefined'){
        try{
          const name = window.name || '';
          if (name && name.startsWith(WINDOW_NAME_PREFIX)){
            raw = name.slice(WINDOW_NAME_PREFIX.length);
          }
        }catch(err){}
      }

      if (!raw) return null;
      const data = JSON.parse(raw);
      try{ sessionStorage.removeItem(KEY); }catch(_err){}
      try{ localStorage.removeItem(KEY); }catch(_err){}
      try{
        if (typeof window !== 'undefined'){
          const name = window.name || '';
          if (name && name.startsWith(WINDOW_NAME_PREFIX)){
            window.name = '';
          }
        }
      }catch(_err){}
      return data;
    }catch(err){
      console.warn('Unable to read live match payload', err);
      return null;
    }
  }

  function safeParse(raw, fallback){
    try{
      return raw ? JSON.parse(raw) : fallback;
    }catch(err){
      return fallback;
    }
  }

  function loadTeamMatchCacheEntries(){
    const readMap = (store)=>{
      try{
        const raw = store ? store.getItem(TEAM_MATCH_CACHE_KEY) : null;
        return raw ? safeParse(raw, {}) : {};
      }catch(err){
        return {};
      }
    };
    const localMap = readMap(localStorage);
    const sessionMap = readMap(sessionStorage);
    const merged = Object.assign({}, localMap);
    Object.keys(sessionMap || {}).forEach(key=>{
      const list = Array.isArray(sessionMap[key]) ? sessionMap[key] : [];
      merged[key] = Array.isArray(merged[key]) ? merged[key].concat(list) : list.slice();
    });
    const entries = [];
    const seen = new Set();
    Object.keys(merged || {}).forEach(teamKey=>{
      const list = Array.isArray(merged[teamKey]) ? merged[teamKey] : [];
      list.forEach(item=>{
        if (!item) return;
        const dedupeKey = item.id
          ? `id:${item.id}`
          : `k:${normalizeKey(item.homeTeam || (Array.isArray(item.teams) ? item.teams[0] : ''))}|${normalizeKey(item.awayTeam || (Array.isArray(item.teams) ? item.teams[1] : ''))}|${normalizeKey(item.round || '')}|${item.ts || ''}`;
        if (seen.has(dedupeKey)) return;
        seen.add(dedupeKey);
        entries.push(item);
      });
    });
    return entries;
  }

  function normalizeKey(value){
    if (!value) return '';
    try{
      return value.toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    }catch(err){
      return value.toString().toLowerCase().trim();
    }
  }

  function pushLeader(map, id, name, team){
    // Use both stable ids and normalized name+team keys so stats survive roster edits/renames.
    const normName = normalizeKey(name);
    const normTeam = normalizeKey(team);
    const nameKey = (normName || normTeam) ? `name:${normName}|team:${normTeam}` : '';
    const idKey = id ? `id:${id}` : '';
    if (!idKey && !nameKey) return;
    const existingById = idKey ? map.get(idKey) : null;
    const existingByName = nameKey ? map.get(nameKey) : null;
    let entry = existingById || existingByName || { name: name || 'Player', team: team || '', value: 0 };
    if (existingById && existingByName && existingById !== existingByName){
      entry = existingById;
      entry.value += existingByName.value;
    }
    entry.name = name || entry.name || 'Player';
    entry.team = team || entry.team || '';
    entry.value += 1;
    if (idKey) map.set(idKey, entry);
    if (nameKey) map.set(nameKey, entry);
  }

  function gatherCompetitionMatches(opts){
    const user = (typeof MS.getCurrentUser === 'function') ? MS.getCurrentUser() : null;
    const history = (user && Array.isArray(user.matchHistory)) ? user.matchHistory : [];
    const cacheEntries = loadTeamMatchCacheEntries();
    const source = history.concat(cacheEntries);
    const modeKey = normalizeKey(opts && opts.mode);
    const compKey = normalizeKey(opts && opts.competitionName);
    const latest = new Map();
    source.forEach(entry=>{
      if (!entry || !entry.details) return false;
      if (modeKey && normalizeKey(entry.type || entry.mode) !== modeKey) return false;
      if (compKey && normalizeKey(entry.competition || '') !== compKey) return false;
      const timeline = entry.details && Array.isArray(entry.details.timeline) ? entry.details.timeline : [];
      if (!timeline.length) return false;
      const home = normalizeKey(entry.homeTeam || (Array.isArray(entry.teams) ? entry.teams[0] : ''));
      const away = normalizeKey(entry.awayTeam || (Array.isArray(entry.teams) ? entry.teams[1] : ''));
      const round = normalizeKey(entry.round || '');
      const key = (home && away)
        ? `pair:${modeKey}:${compKey}:${home}:${away}:${round}`
        : `id:${entry.id || Math.random().toString(36).slice(2)}`;
      const current = latest.get(key);
      if (!current || (Number(entry.ts || 0) > Number(current.ts || 0))){
        latest.set(key, entry);
      }
      return true;
    });
    return Array.from(latest.values());
  }

  function buildLeaderboards(matches, limit){
    const goals = new Map();
    const assists = new Map();
    matches.forEach(match=>{
      if (!match || !match.details) return;
      const details = match.details || {};
      const timeline = Array.isArray(details.timeline) ? details.timeline : [];
      const homeName = match.homeTeam || (Array.isArray(match.teams) ? match.teams[0] : '');
      const awayName = match.awayTeam || (Array.isArray(match.teams) ? match.teams[1] : '');
      const goalSeen = new Set();
      const assistSeen = new Set();
      timeline.forEach(evt=>{
        if (!evt || evt.kind !== 'goal') return;
        const teamRef = evt.teamRef || '';
        const teamName = teamRef === 'home' ? homeName : (teamRef === 'away' ? awayName : '');
        const scorerKey = `${teamRef}|${normalizeKey(evt.scorerId || evt.scorerName)}|${evt.minute || ''}|${evt.scoreText || ''}`;
        if (!goalSeen.has(scorerKey) && (evt.scorerName || evt.scorerId)){
          goalSeen.add(scorerKey);
          pushLeader(goals, evt.scorerId || '', evt.scorerName || 'Player', teamName);
        }
        const assistKey = `${teamRef}|${normalizeKey(evt.assistantId || evt.assistantName)}|${evt.minute || ''}|${evt.scoreText || ''}`;
        if (!assistSeen.has(assistKey) && (evt.assistantName || evt.assistantId)){
          assistSeen.add(assistKey);
          pushLeader(assists, evt.assistantId || '', evt.assistantName || 'Player', teamName);
        }
      });
    });
    const toRows = (map)=>{
      const rows = Array.from(new Set(map.values()));
      rows.sort((a,b)=>{
        if (b.value !== a.value) return b.value - a.value;
        return (a.name || '').localeCompare(b.name || '');
      });
      return rows.slice(0, limit);
    };
    return { goals: toRows(goals), assists: toRows(assists) };
  }

  MS.getCompetitionLeaderboards = function(opts){
    const matches = gatherCompetitionMatches(opts || {});
    const lim = opts && Number.isFinite(opts.limit) ? opts.limit : 8;
    return buildLeaderboards(matches, lim);
  };

  function shuffleArray(list){
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--){
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function normalizeTeamList(teamIds){
    const clean = (teamIds || []).filter(t => t !== undefined && t !== null);
    if (clean.length % 2 === 1){
      clean.push('__BYE__');
    }
    return clean;
  }

  function buildRoundRobinBase(teamIds, doubleRound){
    const teams = normalizeTeamList(teamIds);
    const rotation = shuffleArray(teams);
    const rounds = [];
    const totalRounds = teams.length - 1;
    for (let r = 0; r < totalRounds; r++){
      const matches = [];
      for (let i = 0; i < teams.length / 2; i++){
        const a = rotation[i];
        const b = rotation[teams.length - 1 - i];
        if (a === '__BYE__' || b === '__BYE__') continue;
        const pair = Math.random() < 0.5 ? [a, b] : [b, a];
        matches.push({ home: pair[0], away: pair[1] });
      }
      rounds.push({ round: r, matches });
      const fixed = rotation[0];
      const rest = rotation.slice(1);
      rest.unshift(rest.pop());
      rotation.splice(1, rotation.length - 1, ...rest);
      rotation[0] = fixed;
    }
    if (!doubleRound) return rounds;
    const mirror = rounds.map((round, idx) => ({
      round: idx + totalRounds,
      matches: round.matches.map(m => ({ home: m.away, away: m.home }))
    }));
    return rounds.concat(mirror);
  }

  function orderRoundsWithHomeLimit(rounds, maxRun, attempts){
    const maxAttempts = attempts || 200;
    const cap = maxRun && Number.isFinite(maxRun) ? maxRun : 2;
    const pool = rounds.slice();
    for (let attempt = 0; attempt < maxAttempts; attempt++){
      const remaining = shuffleArray(pool);
      const schedule = [];
      const streak = new Map();
      const last = new Map();
      const fits = (round)=>{
        return round.matches.every(m=>{
          const hLast = last.get(m.home);
          const aLast = last.get(m.away);
          const hCount = (hLast === 'home' ? (streak.get(m.home) || 0) + 1 : 1);
          const aCount = (aLast === 'away' ? (streak.get(m.away) || 0) + 1 : 1);
          return hCount <= cap && aCount <= cap;
        });
      };
      const apply = (round)=>{
        round.matches.forEach(m=>{
          const hLast = last.get(m.home);
          const aLast = last.get(m.away);
          streak.set(m.home, hLast === 'home' ? (streak.get(m.home) || 0) + 1 : 1);
          streak.set(m.away, aLast === 'away' ? (streak.get(m.away) || 0) + 1 : 1);
          last.set(m.home, 'home');
          last.set(m.away, 'away');
        });
      };
      let failed = false;
      while (remaining.length){
        const candidates = remaining.filter(fits);
        if (!candidates.length){ failed = true; break; }
        const choice = candidates[Math.floor(Math.random() * candidates.length)];
        schedule.push(choice);
        remaining.splice(remaining.indexOf(choice), 1);
        apply(choice);
      }
      if (!failed){
        return schedule.map((round, idx)=>({ round: idx, matches: round.matches }));
      }
    }
    return null;
  }

  function rebalanceSingleLegSchedule(rounds, maxRun){
    const cap = maxRun && Number.isFinite(maxRun) ? maxRun : 2;
    const target = Math.ceil((rounds || []).length / 2);
    const attempts = 150;
    let best = null;
    let bestMax = Infinity;
    for (let attempt = 0; attempt < attempts; attempt++){
      const ordered = attempt === 0 ? (rounds || []).slice() : shuffleArray(rounds || []);
      const homeTotals = new Map();
      const awayTotals = new Map();
      const streak = new Map();
      const last = new Map();
      let maxSeen = 0;
      const balanced = ordered.map((round, idx)=>{
        const matches = [];
        (round.matches || round).forEach(match=>{
          const options = [
            { home: match.home, away: match.away },
            { home: match.away, away: match.home }
          ];
          let pick = options[0];
          let bestPenalty = Infinity;
          options.forEach(opt=>{
            const hLast = last.get(opt.home);
            const aLast = last.get(opt.away);
            const hStreak = hLast === 'home' ? (streak.get(opt.home) || 0) + 1 : 1;
            const aStreak = aLast === 'away' ? (streak.get(opt.away) || 0) + 1 : 1;
            const hTotal = (homeTotals.get(opt.home) || 0) + 1;
            const aTotal = (awayTotals.get(opt.away) || 0) + 1;
            const overCap = Math.max(0, hStreak - cap) + Math.max(0, aStreak - cap);
            const overTotal = Math.max(0, hTotal - target) + Math.max(0, aTotal - target);
            const penalty =
              overCap * 500 +
              overTotal * 50 +
              Math.abs(hTotal - target) +
              Math.abs(aTotal - target);
            if (penalty < bestPenalty){
              bestPenalty = penalty;
              pick = opt;
            }
          });
          const roundLabel = typeof round.round === 'number' ? round.round : idx;
          matches.push({ round: roundLabel, home: pick.home, away: pick.away });
          const hLast = last.get(pick.home);
          const aLast = last.get(pick.away);
          const hStreak = hLast === 'home' ? (streak.get(pick.home) || 0) + 1 : 1;
          const aStreak = aLast === 'away' ? (streak.get(pick.away) || 0) + 1 : 1;
          streak.set(pick.home, hStreak);
          streak.set(pick.away, aStreak);
          last.set(pick.home, 'home');
          last.set(pick.away, 'away');
          homeTotals.set(pick.home, (homeTotals.get(pick.home) || 0) + 1);
          awayTotals.set(pick.away, (awayTotals.get(pick.away) || 0) + 1);
          maxSeen = Math.max(maxSeen, hStreak, aStreak);
        });
        return { round: typeof round.round === 'number' ? round.round : idx, matches };
      });
      if (maxSeen < bestMax){
        bestMax = maxSeen;
        best = balanced;
      }
      if (maxSeen <= cap){
        return { schedule: balanced, maxRun: maxSeen };
      }
    }
    return { schedule: best || (rounds || []), maxRun: bestMax };
  }

  function buildBalancedRoundRobinSchedule(teamIds, options = {}){
    const doubleRound = !!options.doubleRound;
    const maxRun = options.maxHomeStreak || 2;
    const roundLimit = Number(options.roundLimit || 0);
    const attempts = Number(options.attempts || (doubleRound ? 30 : 80));
    let lastPool = null;
    for (let i = 0; i < attempts; i++){
      const base = buildRoundRobinBase(teamIds, doubleRound);
      let pool = base;
      if (roundLimit && roundLimit > 0 && roundLimit < base.length){
        pool = shuffleArray(base).slice(0, roundLimit);
      }
      lastPool = pool;
      const ordered = orderRoundsWithHomeLimit(pool, maxRun, 400);
      if (ordered && ordered.length){
        if (doubleRound) return ordered;
        const { schedule: balanced, maxRun: maxSeen } = rebalanceSingleLegSchedule(ordered, maxRun);
        if (balanced && balanced.length && maxSeen <= maxRun){
          return balanced;
        }
      }
    }
    const pool = lastPool || buildRoundRobinBase(teamIds, doubleRound);
    const baseSchedule = pool.map((round, idx)=>({ round: idx, matches: round.matches }));
    if (doubleRound) return baseSchedule;
    const { schedule: balancedFallback } = rebalanceSingleLegSchedule(baseSchedule, maxRun);
    return balancedFallback;
  }

  MS.goToLiveMatch = goToLiveMatch;
  MS.consumeLiveMatch = consumeLiveMatch;
  MS.buildBalancedRoundRobinSchedule = buildBalancedRoundRobinSchedule;
})(window.MS);
