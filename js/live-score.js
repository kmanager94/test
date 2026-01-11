(function(){
  if (typeof document === 'undefined') return;

  let API_KEY = resolveApiKey();
  let apiKeyPromise = null;
  const TOP10_LEAGUES = [39, 140, 135, 78, 61, 2, 3, 94, 99, 88];
  const LIVE_STATUS_CODES = ['1H', '2H', 'ET', 'P'];
  const USER_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const QUICK_MATCH_URL = 'quick_match.html#live-fixture';
  const TEAM_CREATOR_URL = 'team_creator.html';
  const STOP_WORDS = new Set(['fc','cf','sc','ac','club','clubs','afc','sfc','cfc','cd','sd','ud','deportivo','sporting']);
  const matchCache = new Map();
  let originalMatches = [];
  let initialized = false;
  let teamDirectoryPromise = null;
  const normalizedTeamIndex = new Map();

  function getLocalDate() {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().split('T')[0];
  }

  function buildNormalizedKey(name, trimStops){
    if (!name && name !== 0) return '';
    let normalized = String(name)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ');
    let tokens = normalized.split(/\s+/).filter(Boolean);
    if (trimStops){
      tokens = trimEdgeStopTokens(tokens);
    }
    return tokens.join(' ').trim();
  }

  function trimEdgeStopTokens(tokens){
    let start = 0;
    let end = tokens.length;
    while (start < end && STOP_WORDS.has(tokens[start])){
      start++;
    }
    while (end > start && STOP_WORDS.has(tokens[end - 1])){
      end--;
    }
    return tokens.slice(start, end);
  }

  function registerTeamName(team, value){
    if (!team || !value) return;
    const exactKey = buildNormalizedKey(value, false);
    if (exactKey && !normalizedTeamIndex.has(exactKey)){
      normalizedTeamIndex.set(exactKey, team);
    }
    const trimmedKey = buildNormalizedKey(value, true);
    if (trimmedKey && !normalizedTeamIndex.has(trimmedKey)){
      normalizedTeamIndex.set(trimmedKey, team);
    }
  }

  function buildTeamBridgeIndex(teams){
    normalizedTeamIndex.clear();
    (teams || []).forEach(team=>{
      if (!team || !team.name) return;
      registerTeamName(team, team.name);
      if (team.displayName) registerTeamName(team, team.displayName);
      if (team.searchName) registerTeamName(team, team.searchName);
      if (Array.isArray(team.aliases)){
        team.aliases.forEach(alias=>registerTeamName(team, alias));
      }
    });
  }

  function ensureTeamBridgeReady(){
    if (teamDirectoryPromise){
      return teamDirectoryPromise;
    }
    if (!window.MS || typeof window.MS.loadAllTeams !== 'function'){
      teamDirectoryPromise = Promise.resolve([]);
      return teamDirectoryPromise;
    }
    teamDirectoryPromise = window.MS.loadAllTeams().then(teams=>{
      buildTeamBridgeIndex(teams || []);
      return teams;
    }).catch(err=>{
      console.warn('Unable to load club list for live bridge', err);
      return [];
    });
    return teamDirectoryPromise;
  }

  function resolveRosterTeam(name){
    if (!name) return null;
    if (window.MS && typeof window.MS.getTeamByName === 'function'){
      const match = window.MS.getTeamByName(name);
      if (match) return match;
    }
    const exactKey = buildNormalizedKey(name, false);
    if (exactKey && normalizedTeamIndex.has(exactKey)){
      return normalizedTeamIndex.get(exactKey);
    }
    const trimmedKey = buildNormalizedKey(name, true);
    if (trimmedKey && normalizedTeamIndex.has(trimmedKey)){
      return normalizedTeamIndex.get(trimmedKey);
    }
    return null;
  }

  function warnTeamsNeedCreation(list){
    if (!list.length) return;
    const bullets = list.map(name=>`• ${name}`).join('\n');
    const prompt = `This fixture includes team names that are not in your SoccerFootballSim roster:\n\n${bullets}\n\nOpen Team Creator to add them now?`;
    const shouldOpen = window.confirm(prompt);
    if (shouldOpen){
      const win = window.open(TEAM_CREATOR_URL, '_blank', 'noopener');
      if (!win){
        window.location.href = TEAM_CREATOR_URL;
      }
    }
  }

  function launchQuickMatchBridge(homeTeamName, awayTeamName, missingTeams){
    if (window.MS && typeof window.MS.setPendingRematch === 'function'){
      try{
        window.MS.setPendingRematch({
          homeTeam: homeTeamName,
          awayTeam: awayTeamName
        });
      }catch(err){
        console.warn('Unable to store pending live match', err);
      }
    }
    const win = window.open(QUICK_MATCH_URL, '_blank', 'noopener');
    if (!win){
      window.location.href = QUICK_MATCH_URL;
    }
    if (Array.isArray(missingTeams) && missingTeams.length){
      const notice = missingTeams.length === 1
        ? `${missingTeams[0]} is missing from your roster. Quick Match will load the other club and you can add this team via Team Creator.`
        : `These clubs are missing from your roster:\n• ${missingTeams.join('\n• ')}\n\nUse Team Creator to add them, then refresh Quick Match.`;
      setTimeout(()=>alert(notice), 200);
    }
  }

  async function tryBridgeToQuickMatch(match, homeName, awayName){
    if (!window.MS || typeof window.MS.loadAllTeams !== 'function'){
      return false;
    }
    await ensureTeamBridgeReady();
    const homeTeam = resolveRosterTeam(homeName);
    const awayTeam = resolveRosterTeam(awayName);
    if (!homeTeam && !awayTeam){
      warnTeamsNeedCreation([homeName, awayName]);
      return true;
    }
    const missing = [];
    if (!homeTeam) missing.push(homeName);
    if (!awayTeam) missing.push(awayName);
    launchQuickMatchBridge(homeTeam ? homeTeam.name : homeName, awayTeam ? awayTeam.name : awayName, missing);
    return true;
  }

  function init(){
    // Force Football tab to be active on page load
    const footballNav = document.querySelector('.nav-link[data-sport="football"]');
    if (footballNav) {
      footballNav.classList.add('active');
    }
    const wizardContent = document.getElementById('live-wizard');
    if (wizardContent) {
      wizardContent.classList.add('active');
    }
    if (!API_KEY){
      console.warn('Live Score: API key not set. Add API_FOOTBALL_KEY via localStorage (ms_api_football_key), query param ?apiKey=, or window.API_FOOTBALL_KEY.');
    }
    if (initialized) return;
    initialized = true;
    const liveForm = document.getElementById('live-form');
    const liveDateInput = document.getElementById('live-date');
    const liveStatus = document.getElementById('live-status');
    const liveMatches = document.getElementById('live-matches');
    const filterLiveBtn = document.getElementById('filter-live');
    const filterTop10Btn = document.getElementById('filter-top10');
    const filterResetBtn = document.getElementById('filter-reset');
    const closeDetailBtn = document.getElementById('close-detail');
    const timezoneIndicator = document.getElementById('timezone-indicator');
    const gameContent = document.getElementById('game-content');
    const detailContent = document.getElementById('detail-content');
    const standingsForm = document.getElementById('standings-form');
    const standingsLeague = document.getElementById('standings-league');
    const standingsSeason = document.getElementById('standings-season');
    const standingsStatus = document.getElementById('standings-status');
    const standingsTable = document.getElementById('standings-table');
    const configWidget = document.querySelector('api-sports-widget[data-type="config"]');
    const gamesWidget = document.querySelector('api-sports-widget[data-type="games"]');

    const placeholderMarkup = '<div class="text-center text-muted py-3" data-placeholder="true">Select a game, standings, or player to view details.</div>';

    function renderDetailPlaceholder(){
      if (!detailContent) return;
      detailContent.innerHTML = placeholderMarkup;
    }

  function updateDetailPanelState(){
      if (!gameContent || !detailContent) return;
      const hasPlaceholder = detailContent.querySelector('[data-placeholder]') !== null;
      const hasRichContent = !hasPlaceholder && detailContent.textContent.trim().length > 0;
      if (hasRichContent){
        gameContent.classList.remove('is-empty');
        document.body.classList.add('detail-panel-open');
      } else {
        gameContent.classList.add('is-empty');
        document.body.classList.remove('detail-panel-open');
      }
    }

    if (closeDetailBtn && detailContent && gameContent) {
      closeDetailBtn.addEventListener('click', () => {
        renderDetailPlaceholder();
        updateDetailPanelState();
      });

      const detailObserver = new MutationObserver(() => {
        updateDetailPanelState();
      });
      detailObserver.observe(detailContent, { childList: true, subtree: true });
      updateDetailPanelState();
    }

    function refreshWidgetDates() {
      const today = getLocalDate();

      if (configWidget) {
        configWidget.setAttribute('data-sport', 'football');
        configWidget.setAttribute('data-timezone', USER_TIMEZONE);
        configWidget.setAttribute('data-date', today);
      }

      if (gamesWidget) {
        gamesWidget.setAttribute('data-sport', 'football');
        gamesWidget.setAttribute('data-date', today);
      }
    }

    function whenWidgetsReady() {
      if (typeof customElements === 'undefined' || typeof customElements.whenDefined !== 'function') {
        return Promise.resolve();
      }
      return customElements.whenDefined('api-sports-widget').catch(() => {});
    }

    async function fetchWithFallback(serverUrl, directUrl) {
      try {
        const serverRes = await fetch(serverUrl);
        if (serverRes.ok) return serverRes;
        console.warn('Live Score: serverless API returned', serverRes.status);
      } catch (err) {
        console.warn('Live Score: serverless API failed', err);
      }

      if (!API_KEY) {
        console.warn('Live Score: Cannot fallback to direct API without API_FOOTBALL_KEY');
        return null;
      }

      try {
        const directRes = await fetch(directUrl, {
          headers: { 'x-apisports-key': API_KEY }
        });
        if (directRes.ok) return directRes;
        console.warn('Live Score: direct API returned', directRes.status);
        return directRes;
      } catch (err) {
        console.warn('Live Score: direct API failed', err);
        return null;
      }
    }

    function activateSport(sport) {
      const widget = document.querySelector('api-sports-widget[data-type="config"]');
      const leaguesWidget = document.querySelector('api-sports-widget[data-type="leagues"]');
      const gamesWidgetLocal = document.querySelector('api-sports-widget[data-type="games"]');
      const gameWidget = document.querySelector('api-sports-widget[data-type="game"]');

      if (widget) {
        widget.setAttribute('data-sport', sport);
      }
      [leaguesWidget, gamesWidgetLocal, gameWidget].forEach((el) => {
        if (!el) return;
        el.setAttribute('data-sport', sport);
      });
    }

    activateSport('football');
    refreshWidgetDates();

    setTimeout(() => {
      activateSport('football');
      refreshWidgetDates();
      document.querySelectorAll('api-sports-widget').forEach((w) => {
        if (w.refresh) w.refresh();
        if (typeof w.connectedCallback === 'function') w.connectedCallback();
      });
    }, 50);

    whenWidgetsReady().then(() => {
      // Reapply defaults once components are defined so they hydrate correctly
      activateSport('football');
      refreshWidgetDates();
      document.querySelectorAll('api-sports-widget').forEach((w) => {
        if (w.refresh) w.refresh();
        if (typeof w.connectedCallback === 'function') w.connectedCallback();
      });
    });

    if (timezoneIndicator) {
      timezoneIndicator.textContent = `Kickoff times shown in ${USER_TIMEZONE.replace(/_/g, ' ')}`;
    }

    if (liveForm && liveDateInput) {
      liveDateInput.value = getLocalDate();
      liveForm.addEventListener('submit', (event) => {
        event.preventDefault();
        loadLiveScores(liveDateInput.value);
      });
    }

    if (standingsForm && standingsLeague && standingsSeason && standingsStatus && standingsTable) {
      standingsLeague.value = 39;
      standingsSeason.value = new Date().getFullYear();
      loadStandings(standingsLeague.value, standingsSeason.value);

      standingsForm.addEventListener('submit', (event) => {
        event.preventDefault();
        loadStandings(standingsLeague.value, standingsSeason.value);
      });
    }

    document.addEventListener('click', (event) => {
      const navLink = event.target.closest('.nav-link[data-sport]');
      if (!navLink) return;
      const sport = navLink.getAttribute('data-sport');
      const targetSelector = navLink.getAttribute('href');
      const isHashLink = !!(targetSelector && targetSelector.startsWith('#'));
      event.preventDefault();

      if (isHashLink) {
        const targetEl = document.querySelector(targetSelector);
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        if (history && typeof history.replaceState === 'function') {
          history.replaceState(null, '', 'livescore/index.html');
        } else {
          window.location.hash = targetSelector;
        }
      }

      const widget = document.querySelector('api-sports-widget[data-type="config"]');
      const leaguesWidget = document.querySelector('api-sports-widget[data-type="leagues"]');
      const gamesWidgetLocal = document.querySelector('api-sports-widget[data-type="games"]');
      const gameWidget = document.querySelector('api-sports-widget[data-type="game"]');

      if (widget) {
        widget.setAttribute('data-sport', sport);
      }
      [leaguesWidget, gamesWidgetLocal, gameWidget].forEach((el) => {
        if (!el) return;
        el.setAttribute('data-sport', sport);
      });

      document.dispatchEvent(new Event('DOMContentLoaded', { bubbles: true, cancelable: true }));
    });

    document.addEventListener('click', (event) => {
      const button = event.target.closest('.simulate-match');
      if (!button) return;
      event.preventDefault();

      const fixtureId = button.getAttribute('data-fixture');
      if (!fixtureId) return;

      const match = matchCache.get(fixtureId) || originalMatches.find((m) => String(m.fixture?.id) === fixtureId);
      if (!match) {
        alert('Match data unavailable for simulation.');
        return;
      }

      simulateMatch(match);
    });

    async function loadLiveScores(date) {
      if (!date) return;
      // Key lives server-side; function proxy handles auth.
      if (liveStatus) {
        liveStatus.textContent = 'Loading matches...';
      }
      if (liveMatches) {
        liveMatches.innerHTML = '';
      }

      const serverUrl = `/.netlify/functions/fixtures?date=${encodeURIComponent(date)}&timezone=${encodeURIComponent(USER_TIMEZONE)}`;
      const directUrl = `https://v3.football.api-sports.io/fixtures?date=${encodeURIComponent(date)}&timezone=${encodeURIComponent(USER_TIMEZONE)}`;

      try {
        const res = await fetchWithFallback(serverUrl, directUrl);

        if (!res || !res.ok) {
          if (liveStatus) {
            liveStatus.textContent = `API Error: ${res ? res.status : 'Unavailable'}`;
          }
          return;
        }

        const data = await res.json();
        const fixtures = data.response || [];

        originalMatches = fixtures;
        cacheMatches(fixtures);
        renderLiveMatches(fixtures);
        renderTrending(fixtures);
        renderMOTD(fixtures);

        if (liveStatus) {
          liveStatus.textContent = fixtures.length
            ? `Showing ${fixtures.length} matches on ${date}`
            : 'No games available for this date.';
        }
      } catch (e) {
        if (liveStatus) {
          liveStatus.textContent = 'Network error loading matches.';
        }
      }
    }

    async function loadTodayMatches() {
      const today = getLocalDate();
      const serverUrl = `/.netlify/functions/fixtures?date=${encodeURIComponent(today)}&timezone=${encodeURIComponent(USER_TIMEZONE)}`;
      const directUrl = `https://v3.football.api-sports.io/fixtures?date=${encodeURIComponent(today)}&timezone=${encodeURIComponent(USER_TIMEZONE)}`;

      try {
        const res = await fetchWithFallback(serverUrl, directUrl);

        if (!res || !res.ok) {
          if (liveStatus) {
            liveStatus.textContent = `API Error: ${res ? res.status : 'Unavailable'}`;
          }
          return;
        }

        const data = await res.json();
        const matches = data.response || [];

        originalMatches = matches;
        cacheMatches(matches);
        renderLiveMatches(matches);
        renderTrending(matches);
        renderMOTD(matches);

        if (liveStatus) {
          liveStatus.textContent = matches.length
            ? `Showing ${matches.length} matches on ${today}`
            : 'No games available for today.';
        }

        if (liveDateInput) {
          liveDateInput.value = today;
        }
      } catch (err) {
        console.error(err);
        if (liveStatus) {
          liveStatus.textContent = 'Could not load matches.';
        }
      }
    }

    function cacheMatches(matches) {
      matchCache.clear();
      matches.forEach((match) => {
        const id = match.fixture?.id;
        if (id !== undefined && id !== null) {
          matchCache.set(String(id), match);
        }
      });
    }

    function renderLiveMatches(fixtures) {
      if (!liveMatches) return;
      liveMatches.innerHTML = '';

      if (!fixtures || fixtures.length === 0) {
        liveMatches.innerHTML = '<p class="text-muted small mb-0">No matches to display.</p>';
        return;
      }

      fixtures.forEach((fixture) => {
        const match = document.createElement('div');
        match.className = 'match-card';

        const kickoff = new Date(fixture.fixture.date);
        const home = fixture.teams.home?.name || 'Home';
        const away = fixture.teams.away?.name || 'Away';
        const homeScore = fixture.goals.home ?? '-';
        const awayScore = fixture.goals.away ?? '-';
        const status = fixture.fixture.status?.long || 'Scheduled';
        const fixtureId = fixture.fixture?.id;
        const simulateButton = fixtureId ? `
            <div class="match-actions">
              <button type="button" class="btn btn-sm btn-warning simulate-match" aria-label="Simulate ${home} vs ${away}" data-fixture="${fixtureId}">
                Sim
              </button>
            </div>
          ` : '';

        match.innerHTML = `
          <div class="teams">
            <span>${home}</span>
            <span>${homeScore} - ${awayScore}</span>
            <span>${away}</span>
          </div>
          <div class="meta">
            ${kickoff.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone: USER_TIMEZONE })} · ${status}
          </div>
          ${simulateButton}
        `;

        liveMatches.appendChild(match);
      });
    }

    function rateMatch(match) {
      const homeGoals = match.goals?.home ?? 0;
      const awayGoals = match.goals?.away ?? 0;
      let score = 0;

      score += (homeGoals + awayGoals) * 10;
      score += (5 - Math.abs(homeGoals - awayGoals)) * 5;

      if (LIVE_STATUS_CODES.includes(match.fixture?.status?.short)) {
        score += 40;
      }

      if (match.league?.id && TOP10_LEAGUES.includes(match.league.id)) {
        score += 20;
      }

      return score;
    }

    function matchCard(match) {
      const homeTeam = match.teams?.home?.name || 'Home';
      const awayTeam = match.teams?.away?.name || 'Away';
      const homeScore = match.goals?.home ?? '-';
      const awayScore = match.goals?.away ?? '-';
      const status = match.fixture?.status?.long || 'Scheduled';
      const elapsed = match.fixture?.status?.elapsed ?? 0;
      const leagueName = match.league?.name || 'League';
      const kickoff = match.fixture?.date
        ? new Date(match.fixture.date).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone: USER_TIMEZONE })
        : 'TBD';
      const fixtureId = match.fixture?.id;
      const simulateButton = fixtureId ? `
          <div class="match-actions">
            <button type="button" class="btn btn-sm btn-outline-warning simulate-match" aria-label="Simulate ${homeTeam} vs ${awayTeam}" data-fixture="${fixtureId}">
              Sim
            </button>
          </div>
        ` : '';

      return `
        <div class="match-card">
          <div class="match-league">${leagueName}</div>
          <div class="match-teams">${homeTeam} ${homeScore} - ${awayScore} ${awayTeam}</div>
          <div class="match-time">${status} · ${elapsed}' · ${kickoff}</div>
          ${simulateButton}
        </div>
      `;
    }

    function renderMOTD(matches) {
      const motdContainer = document.getElementById('motd');
      if (!motdContainer) return;

      if (!matches || !matches.length) {
        motdContainer.innerHTML = '<p class="text-muted small mb-0">No matches today.</p>';
        return;
      }

      const best = matches
        .map((m) => ({ ...m, rating: rateMatch(m) }))
        .sort((a, b) => b.rating - a.rating)[0];

      const kickoffTime = best.fixture?.date
        ? new Date(best.fixture.date).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short', timeZone: USER_TIMEZONE })
        : 'TBD';

      const fixtureId = best.fixture?.id;
      const simulateButton = fixtureId ? `
          <div class="text-end mt-3">
            <button type="button" class="btn btn-warning simulate-match" aria-label="Simulate ${best.teams?.home?.name || 'Home'} vs ${best.teams?.away?.name || 'Away'}" data-fixture="${fixtureId}">Sim</button>
          </div>
        ` : '';

      motdContainer.innerHTML = `
        <div class="motd-card">
          <h3>${best.league?.name || 'League'}</h3>
          <h2>${best.teams?.home?.name || 'Home'} ${best.goals?.home ?? '-'} - ${best.goals?.away ?? '-'} ${best.teams?.away?.name || 'Away'}</h2>
          <p>Status: ${best.fixture?.status?.long || 'Scheduled'}</p>
          <p>Kick-off: ${kickoffTime} (${USER_TIMEZONE})</p>
          ${simulateButton}
        </div>
      `;
    }

    function renderTrending(matches) {
      const trendingContainer = document.getElementById('trending-list');
      if (!trendingContainer) return;

      if (!matches || !matches.length) {
        trendingContainer.innerHTML = '<p class="text-muted small mb-0">No trending fixtures.</p>';
        return;
      }

      const trending = [...matches]
        .map((m) => ({ ...m, rating: rateMatch(m) }))
        .sort((a, b) => b.rating - a.rating)
        .slice(0, 5)
        .map((match) => matchCard(match))
        .join('');

      trendingContainer.innerHTML = trending || '<p class="text-muted small mb-0">No trending fixtures.</p>';
    }

    if (filterLiveBtn) {
      filterLiveBtn.addEventListener('click', () => {
        const liveOnly = originalMatches.filter((m) => LIVE_STATUS_CODES.includes(m.fixture?.status?.short || ''));
        renderLiveMatches(liveOnly);
        renderTrending(liveOnly);
        renderMOTD(liveOnly);
        if (liveStatus) {
          liveStatus.textContent = `Live now: ${liveOnly.length} matches.`;
        }
      });
    }

    if (filterTop10Btn) {
      filterTop10Btn.addEventListener('click', () => {
        const top10Only = originalMatches.filter((m) => m.league?.id && TOP10_LEAGUES.includes(m.league.id));
        renderLiveMatches(top10Only);
        renderTrending(top10Only);
        renderMOTD(top10Only);
        if (liveStatus) {
          liveStatus.textContent = `Top leagues: ${top10Only.length} matches.`;
        }
      });
    }

    if (filterResetBtn) {
      filterResetBtn.addEventListener('click', () => {
        renderLiveMatches(originalMatches);
        renderTrending(originalMatches);
        renderMOTD(originalMatches);
        if (liveStatus) {
          liveStatus.textContent = originalMatches.length
            ? `Showing ${originalMatches.length} matches.`
            : 'No matches loaded yet.';
        }
      });
    }

    async function loadStandings(leagueId, season) {
      if (!leagueId || !season || !standingsStatus || !standingsTable) return;
      standingsStatus.textContent = 'Loading standings...';
      standingsTable.innerHTML = '';

      const serverUrl = `/.netlify/functions/standings?league=${encodeURIComponent(leagueId)}&season=${encodeURIComponent(season)}`;
      const directUrl = `https://v3.football.api-sports.io/standings?league=${encodeURIComponent(leagueId)}&season=${encodeURIComponent(season)}`;

      try {
        const res = await fetchWithFallback(serverUrl, directUrl);

        if (!res || !res.ok) {
          standingsStatus.textContent = `API Error: ${res ? res.status : 'Unavailable'}`;
          return;
        }

        const data = await res.json();

        if (!data.response.length) {
          standingsStatus.textContent = 'No standings data.';
          return;
        }

        const table = data.response[0].league.standings[0];
        renderStandings(table);
        standingsStatus.textContent = `Standings for league ${leagueId} - ${season}`;
      } catch (e) {
        standingsStatus.textContent = 'Error loading standings.';
      }
    }

    function renderStandings(rows) {
      if (!rows || !rows.length || !standingsTable) return;

      const table = document.createElement('table');
      table.className = 'standings-table table table-sm';
      table.innerHTML = `
        <thead>
          <tr>
            <th>#</th>
            <th>Team</th>
            <th>MP</th>
            <th>W</th>
            <th>D</th>
            <th>L</th>
            <th>GD</th>
            <th>Pts</th>
          </tr>
        </thead>
      `;

      const body = document.createElement('tbody');

      rows.forEach((row) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${row.rank}</td>
          <td>${row.team?.name || 'Team'}</td>
          <td>${row.all?.played ?? '-'}</td>
          <td>${row.all?.win ?? '-'}</td>
          <td>${row.all?.draw ?? '-'}</td>
          <td>${row.all?.lose ?? '-'}</td>
          <td>${row.goalsDiff ?? '-'}</td>
          <td>${row.points ?? '-'}</td>
        `;
        body.appendChild(tr);
      });

      table.appendChild(body);
      standingsTable.innerHTML = '';
      standingsTable.appendChild(table);
    }

    async function simulateMatch(match) {
      if (!match) return;
      const home = match.teams?.home?.name || 'Home';
      const away = match.teams?.away?.name || 'Away';
      try{
        const bridged = await tryBridgeToQuickMatch(match, home, away);
        if (bridged){
          if (liveStatus) {
            liveStatus.textContent = `Opening Quick Match for ${home} vs ${away}...`;
          }
          return;
        }
      }catch(err){
        console.warn('Live bridge failed, falling back to legacy sim', err);
      }
      runLegacySim(match, home, away);
    }

    function runLegacySim(match, home, away){
      if (window.SoccerFootballSimEngine?.simulate) {
        window.SoccerFootballSimEngine.simulate(match);
      } else if (window.SoccerFootballSim?.simulate) {
        window.SoccerFootballSim.simulate(match);
      } else {
        console.log('SoccerFootballSim payload', match);
        alert(`Simulation triggered for ${home} vs ${away}. Connect SoccerFootballSim engine to process this match.`);
        return;
      }

      if (liveStatus) {
        liveStatus.textContent = `Simulating ${home} vs ${away}...`;
      }
    }

    loadTodayMatches();
  }

  function resolveApiKey(){
    if (typeof window === 'undefined') return '';
    const fromGlobal = window.API_FOOTBALL_KEY || (window.env && window.env.API_FOOTBALL_KEY);
    const fromQuery = (()=> {
      try{
        const params = new URLSearchParams(window.location.search);
        return params.get('apiKey') || params.get('apikey') || '';
      }catch(err){
        return '';
      }
    })();
    const fromStorage = (()=> {
      try{
        return localStorage.getItem('ms_api_football_key') || '';
      }catch(err){
        return '';
      }
    })();
    const key = fromGlobal || fromQuery || fromStorage || '';
    if (key && key !== fromStorage){
      try{ localStorage.setItem('ms_api_football_key', key); }catch(err){}
    }
    const widget = document.querySelector('api-sports-widget[data-type="config"]');
    if (widget && key){
      widget.setAttribute('data-key', key);
    }
    return key;
  }

  function ensureApiKey(){ return Promise.resolve(''); }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
