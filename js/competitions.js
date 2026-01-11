(function(MS){
  if (!MS) return;

  const EVENT_NAME = 'ms:competitions-changed';

  function dispatch(action, detail){
    if (typeof window === 'undefined') return;
    try{
      window.dispatchEvent(new CustomEvent(EVENT_NAME, {
        detail: Object.assign({ action }, detail || {})
      }));
    }catch(err){
      console.warn('Unable to dispatch competitions event', err);
    }
  }

  function ensureUser(mandatory = true){
    let user = null;
    if (typeof MS.getCurrentUser === 'function'){
      user = MS.getCurrentUser();
    }
    if (!user && mandatory && typeof MS.requireAuth === 'function'){
      user = MS.requireAuth();
    }
    if (!user){
      throw new Error('Authentication required');
    }
    user.createdCups = user.createdCups || [];
    user.createdLeagues = user.createdLeagues || [];
    return user;
  }

  function getPlanCaps(user){
    if (typeof MS.getPlanCapabilities === 'function'){
      return MS.getPlanCapabilities(user);
    }
    return null;
  }

  function assertTeamLimit(user, kind, totalTeams){
    const caps = getPlanCaps(user);
    if (!caps) return;
    const limit = kind === 'cup' ? caps.maxCupTeams : caps.maxLeagueTeams;
    if (typeof limit === 'number' && Number.isFinite(limit) && totalTeams > limit){
      const noun = kind === 'cup' ? 'cup' : 'league';
      throw new Error(`Your plan allows up to ${limit} teams per ${noun}. Upgrade to Premium for larger tournaments.`);
    }
  }

  function assertWeeklyAvailability(user, kind){
    if (typeof MS.getWeeklyUsage !== 'function') return;
    const usage = MS.getWeeklyUsage(user);
    if (!usage) return;
    const cap = kind === 'cup' ? usage.maxCups : usage.maxLeagues;
    const used = kind === 'cup' ? usage.cupsUsed : usage.leaguesUsed;
    if (Number.isFinite(cap) && used >= cap){
      const noun = kind === 'cup' ? 'cups' : 'leagues';
      throw new Error(`Weekly ${noun} limit reached for your plan. Premium unlocks unlimited cups + leagues, God Mode placements, custom kit/logo uploads, and the gold crown badge.`);
    }
  }

  const MAX_MEDIA_LENGTH = 3000000;

  function sanitizeMediaValue(value){
    if (typeof value !== 'string' || value.length === 0){
      return '';
    }
    const trimmed = value.trim();
    if (!trimmed){
      return '';
    }
    if (trimmed.startsWith('data:') && trimmed.length > MAX_MEDIA_LENGTH){
      console.warn('Skipping oversized media value for team');
      return '';
    }
    return trimmed;
  }

  function resolveTeamAssets(team){
    if (!team || !team.name) return { logo:'', kit:'' };
    const assets = MS.getClubAssets ? MS.getClubAssets(team.name) : null;
    const logoSource = team.logo || (assets && assets.logo) || '';
    const kitSource = team.kitImage || team.kit || (assets && assets.kit) || '';
    const isCustom = Boolean(team.isCustom || (team.source && team.source === 'custom'));
    return {
      logo: isCustom && logoSource.trim().startsWith('data:') ? sanitizeMediaValue(logoSource) : '',
      kit: isCustom && kitSource.trim().startsWith('data:') ? sanitizeMediaValue(kitSource) : ''
    };
  }

  function snapshotTeam(team){
    if (!team) return null;
    const base = Object.assign({}, team);
    const assets = resolveTeamAssets(base);
    base.logo = assets.logo;
    base.kit = assets.kit;
    base.kitImage = assets.kit;
    return base;
  }

  function prepareTeams(list){
    const teams = (list || []).map(snapshotTeam).filter(Boolean);
    if (typeof MS.attachAssetsToTeams === 'function'){
      return MS.attachAssetsToTeams(teams);
    }
    return teams;
  }

  function extractTeamNames(entry){
    return (entry && entry.teams ? entry.teams : []).map(team=>{
      if (!team) return '';
      if (typeof team === 'string') return team;
      return team.name || '';
    }).filter(Boolean);
  }

  function createRunEntry(entry){
    return {
      teams: extractTeamNames(entry),
      winner: null,
      startedAt: Date.now()
    };
  }

  function ensureRunHistory(entry){
    if (!entry) return [];
    if (!Array.isArray(entry.runHistory) || !entry.runHistory.length){
      entry.runHistory = [createRunEntry(entry)];
    }
    return entry.runHistory;
  }

  function startNewRun(entry){
    if (!entry) return;
    const history = ensureRunHistory(entry);
    history.push(createRunEntry(entry));
    if (history.length > 50){
      entry.runHistory = history.slice(-50);
    }
  }

  function markRunWinner(entry, winner){
    if (!entry || !winner) return;
    const history = ensureRunHistory(entry);
    const current = history[history.length - 1];
    if (!current) return;
    if (current.winner === winner) return;
    current.winner = winner;
    current.completedAt = Date.now();
  }

  function normalizeName(value){
    return (value || '').toString().trim();
  }

  function slugName(value){
    return normalizeName(value).toLowerCase();
  }

  function generateUniqueName(requested, existingNames, fallbackPrefix){
    const existing = new Set((existingNames || []).map(slugName).filter(Boolean));
    const base = normalizeName(requested);
    if (!base){
      const prefix = fallbackPrefix || 'Cup';
      let idx = 1;
      let candidate = `${prefix} #${idx}`;
      while (existing.has(slugName(candidate))){
        idx += 1;
        candidate = `${prefix} #${idx}`;
      }
      return candidate;
    }
    if (!existing.has(slugName(base))){
      return base;
    }
    let suffix = 2;
    let candidate = `${base} (${suffix})`;
    while (existing.has(slugName(candidate))){
      suffix += 1;
      candidate = `${base} (${suffix})`;
    }
    return candidate;
  }

  function stripDataUri(value){
    if (!value) return '';
    if (typeof value === 'string' && value.trim().startsWith('data:')){
      return '';
    }
    return value;
  }

  function pruneMatchMedia(match){
    if (!match) return;
    match.homeLogo = stripDataUri(match.homeLogo);
    match.awayLogo = stripDataUri(match.awayLogo);
    match.homeKit = stripDataUri(match.homeKit);
    match.awayKit = stripDataUri(match.awayKit);
    if (Array.isArray(match.legs)){
      match.legs.forEach(leg=>pruneMatchMedia(leg));
    }
  }

  function pruneCompetitionMedia(comp){
    if (!comp) return;
    (comp.teams || []).forEach(team=>{
      if (!team) return;
      team.logo = stripDataUri(team.logo);
      team.kit = stripDataUri(team.kit);
      team.kitImage = stripDataUri(team.kitImage);
    });
    (comp.fixtures || []).forEach(round=>{
      (round.matches || []).forEach(match=>pruneMatchMedia(match));
    });
  }

  function saveUser(user, meta){
    if (MS.saveUser && MS.saveUser(user)){
      dispatch(meta.action, meta);
      return true;
    }
    return false;
  }

  function createCup(config){
    const user = ensureUser();
    assertWeeklyAvailability(user, 'cup');
    const rawTeams = config.teams || [];
    assertTeamLimit(user, 'cup', rawTeams.length);
    const teams = prepareTeams(rawTeams);
    const existingNames = (user.createdCups || []).map(c=>c && c.name ? c.name : '').filter(Boolean);
    const safeName = generateUniqueName(config.name, existingNames, 'Cup');
    const cup = {
      id: config.id || ('cup_' + Math.random().toString(36).slice(2,9)),
      name: safeName,
      format: config.format || 'knockout',
      homeAndAway: !!config.homeAndAway,
      twoLegged: !!config.twoLegged,
      groupSize: config.groupSize || null,
      groupQualifiers: config.groupQualifiers || null,
      manualGroups: Array.isArray(config.manualGroups) ? config.manualGroups : null,
      manualBracket: Array.isArray(config.manualBracket) ? config.manualBracket : null,
      teams: teams.map(t=>({
        name: t.name,
        rating: t.rating,
        nation: t.nation,
        logo: stripDataUri(t.logo),
        kit: stripDataUri(t.kit)
      })),
      createdAt: Date.now(),
      fixtures: []
    };
    if (typeof MS.generateCupFixtures === 'function'){
      cup.fixtures = MS.generateCupFixtures(teams, {
        twoLegged: cup.twoLegged,
        homeAndAway: cup.homeAndAway,
        format: cup.format,
        groupSize: cup.groupSize,
        groupQualifiers: cup.groupQualifiers,
        manualGroups: cup.manualGroups,
        manualBracket: cup.manualBracket
      });
    }
    pruneCompetitionMedia(cup);
    ensureRunHistory(cup);
    user.createdCups.push(cup);
    if (typeof MS.incrementWeekly === 'function'){
      MS.incrementWeekly(user, 'cup');
    }
    if (!saveUser(user, { action:'create', type:'cup', id: cup.id })){
      user.createdCups.pop();
      return null;
    }
    return cup;
  }

  function createLeague(config){
    const user = ensureUser();
    assertWeeklyAvailability(user, 'league');
    const rawTeams = config.teams || [];
    assertTeamLimit(user, 'league', rawTeams.length);
    const teams = prepareTeams(rawTeams);
    const existingNames = (user.createdLeagues || []).map(c=>c && c.name ? c.name : '').filter(Boolean);
    const safeName = generateUniqueName(config.name, existingNames, 'League');
    const league = {
      id: config.id || ('league_' + Math.random().toString(36).slice(2,9)),
      name: safeName,
      type: config.type || 'single',
      teams: teams.map(t=>({
        name: t.name,
        rating: t.rating,
        nation: t.nation,
        color: t.color || '#8888ff',
        logo: stripDataUri(t.logo),
        kit: stripDataUri(t.kit)
      })),
      createdAt: Date.now(),
      standings: {},
      fixtures: []
    };
    if (typeof MS.generateLeagueFixtures === 'function'){
      league.fixtures = MS.generateLeagueFixtures(teams, league.type);
    }
    pruneCompetitionMedia(league);
    ensureRunHistory(league);
    user.createdLeagues.push(league);
    if (typeof MS.incrementWeekly === 'function'){
      MS.incrementWeekly(user, 'league');
    }
    if (!saveUser(user, { action:'create', type:'league', id: league.id })){
      user.createdLeagues.pop();
      return null;
    }
    return league;
  }

  function resetCompetition(type, id){
    const user = ensureUser();
    assertWeeklyAvailability(user, type);
    const listKey = type === 'cup' ? 'createdCups' : 'createdLeagues';
    const list = user[listKey] || [];
    const entry = list.find(record => record.id === id);
    if (!entry) return false;
    const teams = prepareTeams(entry.teams || []);
    if (type === 'cup' && typeof MS.generateCupFixtures === 'function'){
      entry.fixtures = MS.generateCupFixtures(teams, {
        twoLegged: entry.twoLegged,
        format: entry.format,
        groupSize: entry.groupSize,
        groupQualifiers: entry.groupQualifiers,
        manualGroups: entry.manualGroups || null,
        manualBracket: entry.manualBracket || null
      });
    } else if (type === 'league' && typeof MS.generateLeagueFixtures === 'function'){
      entry.fixtures = MS.generateLeagueFixtures(teams, entry.type || 'single');
      entry.standings = {};
    }
    pruneCompetitionMedia(entry);
    startNewRun(entry);
    entry.champion = null;
    if (typeof MS.incrementWeekly === 'function'){
      MS.incrementWeekly(user, type);
    }
    return saveUser(user, { action:'reset', type, id });
  }

  function deleteCompetition(type, id){
    const user = ensureUser();
    const listKey = type === 'cup' ? 'createdCups' : 'createdLeagues';
    const before = user[listKey].length;
    user[listKey] = (user[listKey] || []).filter(entry => entry.id !== id);
    if (user[listKey].length === before) return false;
    return saveUser(user, { action:'delete', type, id });
  }

  function listCompetitions(type){
    const user = ensureUser(false);
    if (!user) return [];
    const listKey = type === 'cup' ? 'createdCups' : 'createdLeagues';
    const arr = (user[listKey] || []).slice();
    return arr.sort((a,b)=>{
      const aTime = a && a.createdAt ? a.createdAt : 0;
      const bTime = b && b.createdAt ? b.createdAt : 0;
      return bTime - aTime;
    });
  }

  function markCompetitionChampion(type, id, winner){
    if (!type || !id || !winner) return false;
    const user = ensureUser(false);
    if (!user) return false;
    const listKey = type === 'cup' ? 'createdCups' : 'createdLeagues';
    const entry = (user[listKey] || []).find(record => record.id === id);
    if (!entry) return false;
    const history = ensureRunHistory(entry);
    const current = history[history.length - 1] || null;
    const previousWinner = current ? current.winner : null;
    markRunWinner(entry, winner);
    let changed = previousWinner !== winner;
    if (entry.champion !== winner){
      entry.champion = winner;
      changed = true;
    }
    if (!changed) return false;
    const ok = saveUser(user, { action:'champion', type, id });
    if (ok) return true;
    // Fallback: persist directly if saveUser fails (e.g., quota/IndexedDB issues)
    try{
      user.__updatedAt = Date.now();
      localStorage.setItem('ms_user', JSON.stringify(user));
      localStorage.setItem('ms_userType', user.userType || 'guest');
      localStorage.setItem('MS_USER_VERSION', String(Date.now()));
      return true;
    }catch(err){
      console.warn('Failed to persist champion update', err);
      return false;
    }
  }

  MS.competitions = Object.assign(MS.competitions || {}, {
    createCup,
    createLeague,
    resetCompetition,
    deleteCompetition,
    getCups: ()=>listCompetitions('cup'),
    getLeagues: ()=>listCompetitions('league'),
    ensureRunHistoryForEntry: ensureRunHistory,
    beginRunForEntry: startNewRun,
    markChampion: markCompetitionChampion
  });

})(window.MS);
