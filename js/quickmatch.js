// Quick match logic with guest/registered rules
(function(){
  const DEFAULT_LOGO = (typeof window !== 'undefined' && window.MS && window.MS.DEFAULT_LOGO)
    ? window.MS.DEFAULT_LOGO
    : 'assets/logos/generic/default.svg';
  const DEFAULT_KIT = (typeof window !== 'undefined' && window.MS && window.MS.DEFAULT_KIT)
    ? window.MS.DEFAULT_KIT
    : 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGMAAQAABQABDQottAAAAABJRU5ErkJggg==';
  const CLUB_ASSET_EVENT = 'ms:club-logo-updated';
  const isGuest = (typeof MS !== 'undefined' && typeof MS.isGuest === 'function') ? MS.isGuest() : true;
  const homeAdvantageLabel = document.getElementById('homeAdvantageLabel');
  const stadiumPickerLabel = document.getElementById('stadiumPickerLabel');
  const stadiumSelect = document.getElementById('stadiumSelect');
  const stadiumRandomLabel = document.getElementById('stadiumRandomLabel');
  const modeNote = document.getElementById('modeNote');
  const loginLink = document.getElementById('loginLink');
  const previewTeam1 = document.getElementById('previewTeam1');
  const previewTeam2 = document.getElementById('previewTeam2');
  const previewTeam1Name = document.getElementById('previewTeam1Name');
  const previewTeam2Name = document.getElementById('previewTeam2Name');
  const previewTeam1Logo = document.getElementById('previewTeam1Logo');
  const previewTeam2Logo = document.getElementById('previewTeam2Logo');
  const previewTeam1Kit = document.getElementById('previewTeam1Kit');
  const previewTeam2Kit = document.getElementById('previewTeam2Kit');
  const resultPanel = document.getElementById('resultPanel');
  const statsOverlay = document.getElementById('matchStatsOverlay');
  const statsBody = document.getElementById('matchStatsBody');
  const statsClose = document.getElementById('matchStatsClose');
  const tacticSelect1 = document.getElementById('team1Tactic');
  const tacticSelect2 = document.getElementById('team2Tactic');
  const favoriteHomeList = document.getElementById('team1Favorites');
  const favoriteAwayList = document.getElementById('team2Favorites');
  const surpriseBtn = document.getElementById('surpriseMatchBtn');
  const onboardingOverlay = document.getElementById('quickOnboarding');
  const onboardingTitle = document.getElementById('onboardingTitle');
  const onboardingBody = document.getElementById('onboardingBody');
  const onboardingProgress = document.getElementById('onboardingProgress');
  const onboardingNextBtn = document.getElementById('onboardingNextBtn');
  const onboardingSkipBtn = document.getElementById('onboardingSkipBtn');
  const ONBOARDING_KEY = 'ms_seen_onboarding';
  // cache resolved logos so we can pass them into live_match without re-resolving
  const resolvedLogos = new Map();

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

  // Use generic stadium types so users don't see specific venue names
  const stadiums = [
    "National Stadium", "City Stadium", "Coastal Stadium", "Mountain Stadium",
    "Dome Stadium", "Open-Air Stadium", "Training Ground", "Championship Stadium"
  ];
  const onboardingSteps = [
    {
      title: 'Pick your home team here.',
      body: 'Use the Team 1 search panel on the left to set the home club.',
      target: '.home-panel'
    },
    {
      title: 'Pick your away team here.',
      body: 'Search the Team 2 panel on the right for the opponent.',
      target: '.away-panel'
    },
    {
      title: 'Click “Simulate Match” to watch the live sim.',
      body: 'Once both teams are ready, hit Simulate or the Kick Off button.',
      target: '#simulateBtn'
    }
  ];
  let onboardingStepIndex = 0;
  let onboardingHighlightTarget = null;
  let allTeamsCache = [];
  let pendingRematch = MS.consumePendingRematch ? MS.consumePendingRematch() : null;
  const searchParams = (typeof window !== 'undefined' && window.location)
    ? new URLSearchParams(window.location.search || '')
    : null;
  const presetHome = searchParams ? searchParams.get('home') : null;
  const presetAway = searchParams ? searchParams.get('away') : null;

  function t(key, fallback){
    if (window.MSI18N && typeof window.MSI18N.translate === 'function'){
      return window.MSI18N.translate(key, fallback);
    }
    return fallback;
  }

  if (!isGuest && MS.getCurrentUser && MS.getCurrentUser()){
    loginLink.textContent = 'Logout';
    loginLink.href = '#';
    loginLink.addEventListener('click', (e)=>{ e.preventDefault(); MS.signOut(); window.location.reload(); });
  }

  // UI gating
  if (isGuest){
    homeAdvantageLabel.classList.add('hidden');
    stadiumPickerLabel.classList.add('hidden');
    stadiumRandomLabel.style.display = 'inline';
    modeNote.textContent = "Guest mode: unlimited matches, re-select teams each time. Stadium is randomized. Home advantage hidden.";
  } else {
    // registered
    homeAdvantageLabel.classList.remove('hidden');
    stadiumPickerLabel.classList.remove('hidden');
    stadiumRandomLabel.style.display = 'none';
    // populate stadiums
    stadiums.forEach(s => {
      const opt = document.createElement('option');
      opt.value = s; opt.textContent = s;
      stadiumSelect.appendChild(opt);
    });
  }

  let team1 = null, team2 = null;

  function applyMediaAsset(img, src, fallback){
    if (!img) return;
    const isLogo = fallback === DEFAULT_LOGO;
    const finalSrc = src || fallback;
    const lower = (finalSrc || '').toString().toLowerCase();
    const defaultLogoLower = (DEFAULT_LOGO || '').toString().toLowerCase();
    const defaultKitLower = (DEFAULT_KIT || '').toString().toLowerCase();
    const templateSvg = lower.startsWith('data:image/svg') && (
      lower.includes('outergloss')
      || lower.includes('innerglow')
      || lower.includes('lineargradient%20id%3dg')
      || lower.includes('lineargradient%20id%3D%22g%22')
      || lower.includes('lineargradient%20id%3D%27g%27')
      || lower.includes('<lineargradient id=\"g\"')
      || lower.includes('<lineargradient id=\'g\'')
      || lower.includes('circle%20cx%3D%2760%27%20cy%3D%2760%27')
    );
    const isDefaultLogo = isLogo && (
      !finalSrc
      || lower === defaultLogoLower
      || lower === 'default.svg'
      || lower === 'default.png'
      || lower.endsWith('/default.svg')
      || lower.endsWith('/default.png')
      || lower.includes('default.svg?')
      || lower.includes('default.png?')
      || templateSvg
    );
    const isDefaultKit = !isLogo && (
      !finalSrc
      || lower === defaultKitLower
      || lower === 'default.png'
      || lower.endsWith('/default.png')
    );

    if (!finalSrc){
      if (img.removeAttribute){ img.removeAttribute('src'); }
      img.classList.add('is-generic');
      img.style.visibility = 'hidden';
      img.style.opacity = '0';
      return;
    }
    img.src = finalSrc;
    img.classList.toggle('is-generic', isLogo ? isDefaultLogo : isDefaultKit);
    img.style.visibility = '';
    img.style.opacity = '';
  }

  function displayTeamLabel(team, fallback){
    const base = team && team.name ? team.name : (fallback || '');
    if (window.MS && typeof MS.displayTeamName === 'function'){
      return base ? MS.displayTeamName(base) : fallback || '';
    }
    if (!base) return fallback || '';
    return typeof base.normalize === 'function'
      ? base.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      : base;
  }

  function getSavedFormationForTeam(team){
    if (!team || !team.name) return null;
    if (!MS || typeof MS.getClubLineupPrefs !== 'function') return null;
    const prefs = MS.getClubLineupPrefs(team.name);
    const formation = prefs && prefs.formation ? prefs.formation : null;
    if (!formation) return null;
    return FORMATIONS.includes(formation) ? formation : null;
  }

  function applySavedFormation(side, team){
    const select = side === 'away' ? tacticSelect2 : tacticSelect1;
    if (!select) return;
    const preferred = getSavedFormationForTeam(team);
    if (!preferred) return;
    select.value = preferred;
  }

  function populateTactics(){
    [tacticSelect1, tacticSelect2].forEach(select=>{
      if (!select) return;
      select.innerHTML = '';
      FORMATIONS.forEach(f=>{
        const opt = document.createElement('option');
        opt.value = f;
        opt.textContent = f;
        select.appendChild(opt);
      });
    });
  }
  populateTactics();
  renderFavorites();
  window.addEventListener('ms:favorites-updated', renderFavorites);

  function sanitizeHistoryEntries(list){
    if (!Array.isArray(list)) return [];
    return list.filter(entry => entry && typeof entry === 'object');
  }

  function safeScoreSegment(value){
    return Number.isFinite(value) ? value : '-';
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

  function getTeamMediaPayload(teamName){
    const assets = teamName && MS.getClubAssets ? MS.getClubAssets(teamName) : null;
    const logo = assets && assets.logo ? assets.logo : DEFAULT_LOGO;
    const kit = assets && assets.kit ? assets.kit : DEFAULT_KIT;
    return {
      raw: teamName || '',
      display: displayTeamLabel({ name: teamName }, teamName),
      logo,
      kit
    };
  }

  function renderFavoriteList(container, favorites, slot){
    if (!container) return;
    if (!favorites.length){
      container.innerHTML = '<p class="favorites-empty muted small">Add favorites from any club modal.</p>';
      return;
    }
    container.innerHTML = favorites.map(name=>{
      const label = escapeHtml(displayTeamLabel({ name }, name));
      return `<button type="button" class="favorite-chip" data-slot="${slot}" data-team="${escapeHtml(name)}">${label}</button>`;
    }).join('');
    container.querySelectorAll('button').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        applyFavoriteSelection(btn.dataset.team, slot);
      });
    });
  }

  function renderFavorites(){
    const favorites = (MS.getFavoriteClubs && MS.getFavoriteClubs()) || [];
    renderFavoriteList(favoriteHomeList, favorites, 'home');
    renderFavoriteList(favoriteAwayList, favorites, 'away');
  }

  function applyFavoriteSelection(name, slot){
    if (!name || !MS || typeof MS.getTeamByName !== 'function') return;
    const team = MS.getTeamByName(name);
    if (!team) return;
    if (slot === 'home'){
      team1 = team;
    } else {
      team2 = team;
    }
    updatePreview();
  }

  function findTeamByName(name){
    if (!name) return null;
    const normalize = (value)=>{
      if (value === null || value === undefined) return '';
      let base = String(value).trim();
      if (MS && typeof MS.stripAccents === 'function'){
        base = MS.stripAccents(base);
      } else if (base.normalize){
        base = base.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      }
      return base.toLowerCase();
    };
    const target = normalize(name);
    if (MS.getTeamByName){
      const direct = MS.getTeamByName(name);
      if (direct) return direct;
      const normalizedHit = MS.getTeamByName(target);
      if (normalizedHit) return normalizedHit;
    }
    return allTeamsCache.find(team => team.name && normalize(team.name) === target) || null;
  }

  function applyRematchSelection(details){
    if (!details) return;
    const home = findTeamByName(details.homeTeam);
    const away = findTeamByName(details.awayTeam);
    if (home){
      team1 = home;
    }
    if (away){
      team2 = away;
    }
    updatePreview();
    if (tacticSelect1){
      if (details.homeFormation && FORMATIONS.includes(details.homeFormation)){
        tacticSelect1.value = details.homeFormation;
      } else {
        applySavedFormation('home', team1);
      }
    }
    if (tacticSelect2){
      if (details.awayFormation && FORMATIONS.includes(details.awayFormation)){
        tacticSelect2.value = details.awayFormation;
      } else {
        applySavedFormation('away', team2);
      }
    }
    if (!isGuest && stadiumSelect && details.stadium){
      const exists = Array.from(stadiumSelect.options || []).some(opt=>opt.value === details.stadium);
      if (exists){
        stadiumSelect.value = details.stadium;
      }
    }
  }

  function applyUrlPreset(){
    if (!presetHome && !presetAway) return false;
    let updated = false;
    const home = findTeamByName(presetHome);
    const away = findTeamByName(presetAway);
    if (home){
      team1 = home;
      updated = true;
    }
    if (away){
      team2 = away;
      updated = true;
    }
    if (updated){
      updatePreview();
      applySavedFormation('home', team1);
      applySavedFormation('away', team2);
    }
    return updated;
  }

  function getHighEloPool(){
    const elite = allTeamsCache.filter(team => (team.rating || 0) >= 1750);
    return elite.length >= 2 ? elite : allTeamsCache;
  }

  function pickRandomTeam(pool, exclude){
    if (!Array.isArray(pool) || !pool.length) return null;
    let choice = pool[Math.floor(Math.random() * pool.length)];
    let guard = 0;
    while (choice && exclude && choice.name === exclude.name && guard < 5){
      choice = pool[Math.floor(Math.random() * pool.length)];
      guard++;
    }
    return choice;
  }

  function randomizeMatchSettings(){
    const formation1 = FORMATIONS[Math.floor(Math.random() * FORMATIONS.length)];
    const formation2 = FORMATIONS[Math.floor(Math.random() * FORMATIONS.length)];
    if (tacticSelect1){
      tacticSelect1.value = formation1;
    }
    if (tacticSelect2){
      tacticSelect2.value = formation2;
    }
    const homeAdvCheckbox = document.getElementById('homeAdvantage');
    if (homeAdvCheckbox){
      homeAdvCheckbox.checked = Math.random() > 0.5;
    }
    if (!isGuest && stadiumSelect && stadiumSelect.options.length){
      stadiumSelect.selectedIndex = Math.floor(Math.random() * stadiumSelect.options.length);
    }
  }

  function triggerSurpriseMatch(){
    if (!allTeamsCache.length){
      alert('Still loading teams. Try again in a moment.');
      return;
    }
    const pool = getHighEloPool();
    const home = pickRandomTeam(pool);
    let away = pickRandomTeam(pool, home);
    if (!away){
      away = pickRandomTeam(allTeamsCache, home);
    }
    if (home){
      team1 = home;
    }
    if (away){
      team2 = away;
    }
    updatePreview();
    randomizeMatchSettings();
    simulate();
  }

function estimateXg(onTarget, offTarget){
  return (Number(onTarget) || 0) * 0.34 + (Number(offTarget) || 0) * 0.08;
}

  function formatStatValue(value, format){
    if (format === 'percent'){
      if (!Number.isFinite(value)) return '0%';
      return `${Math.round(value)}%`;
    }
    if (format === 'decimal'){
      return (Number(value) || 0).toFixed(2);
    }
    if (value === null || value === undefined || value === ''){
      return '0';
    }
    return value;
  }

function buildMatchStatPairs(stats){
  if (!stats || typeof stats !== 'object') return [];
  const safe = key => Number(stats[key]) || 0;
  const possHome = Number.isFinite(stats.possessionHome) ? stats.possessionHome : 50;
  const possAway = Number.isFinite(stats.possessionAway) ? stats.possessionAway : (100 - possHome);
  const shotsHome = safe('shotsOnTargetHome') + safe('shotsOffHome');
  const shotsAway = safe('shotsOnTargetAway') + safe('shotsOffAway');
  return [
    { labelKey: 'Ball Possession', fallback: 'Ball Possession', home: possHome, away: possAway, format: 'percent', total: 100 },
    { labelKey: 'Expected Goals', fallback: 'Expected Goals', home: estimateXg(safe('shotsOnTargetHome'), safe('shotsOffHome')), away: estimateXg(safe('shotsOnTargetAway'), safe('shotsOffAway')), format: 'decimal' },
    { labelKey: 'Shots', fallback: 'Shots', home: shotsHome, away: shotsAway },
    { labelKey: 'Shots on Target', fallback: 'Shots on Target', home: safe('shotsOnTargetHome'), away: safe('shotsOnTargetAway') },
    { labelKey: 'Corner Kicks', fallback: 'Corner Kicks', home: safe('cornersHome'), away: safe('cornersAway') },
    { labelKey: 'Fouls', fallback: 'Fouls', home: safe('foulsHome'), away: safe('foulsAway') }
  ];
}

function renderMatchStatsRows(rows){
  if (!rows.length){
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
        const label = escapeHtml(t(row.labelKey || row.label, row.label || ''));
        return `
          <div class="stat-row">
            <div class="stat-value">${formatStatValue(homeVal, row.format)}</div>
            <div class="stat-label">
              <span>${label}</span>
              <div class="stat-bar">
                <div class="stat-bar-fill home" style="width:${homePct}%;"></div>
                <div class="stat-bar-fill away" style="width:${awayPct}%;"></div>
              </div>
            </div>
            <div class="stat-value">${formatStatValue(awayVal, row.format)}</div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function renderStatsTeamBlock(team){
  const name = escapeHtml((team && (team.display || team.raw)) || '');
  const classes = ['share-team'];
  if (team.position === 'away'){
    classes.push('away');
  }
  const logoSrc = team && team.logo ? team.logo : DEFAULT_LOGO;
  const kitSrc = team && team.kit ? team.kit : DEFAULT_KIT;
  const logoClasses = ['share-logo'];
  const kitClasses = ['share-kit'];
  if (!team || !team.logo || team.logo === DEFAULT_LOGO){
    logoClasses.push('is-generic');
  }
  if (!team || !team.kit || team.kit === DEFAULT_KIT){
    kitClasses.push('is-generic');
  }
  return `
    <div class="${classes.join(' ')}">
      <span class="team-name">${name}</span>
      <div class="share-media">
        <img src="${logoSrc}" class="${logoClasses.join(' ')}" alt="${name} logo">
        <img src="${kitSrc}" class="${kitClasses.join(' ')}" alt="${name} kit">
      </div>
    </div>
  `;
}

  function shouldShowOnboarding(){
    if (!onboardingOverlay) return false;
    try{
      return typeof localStorage !== 'undefined' && !localStorage.getItem(ONBOARDING_KEY);
    }catch(err){
      return false;
    }
  }

  function markOnboardingSeen(){
    try{
      if (typeof localStorage !== 'undefined'){
        localStorage.setItem(ONBOARDING_KEY, '1');
      }
    }catch(err){}
  }

  function setOnboardingHighlight(selector){
    if (onboardingHighlightTarget){
      onboardingHighlightTarget.classList.remove('onboarding-highlight');
    }
    onboardingHighlightTarget = selector ? document.querySelector(selector) : null;
    if (onboardingHighlightTarget){
      onboardingHighlightTarget.classList.add('onboarding-highlight');
    }
  }

  function closeOnboarding(){
    if (!onboardingOverlay) return;
    onboardingOverlay.classList.remove('open');
    onboardingOverlay.setAttribute('aria-hidden', 'true');
    setOnboardingHighlight(null);
  }

  function updateOnboardingStep(){
    if (!onboardingOverlay) return;
    if (onboardingStepIndex >= onboardingSteps.length){
      markOnboardingSeen();
      closeOnboarding();
      return;
    }
    const step = onboardingSteps[onboardingStepIndex];
    onboardingOverlay.classList.add('open');
    onboardingOverlay.setAttribute('aria-hidden', 'false');
    if (onboardingTitle){
      onboardingTitle.textContent = step.title;
    }
    if (onboardingBody){
      onboardingBody.textContent = step.body;
    }
    if (onboardingProgress){
      onboardingProgress.textContent = `Step ${onboardingStepIndex + 1} of ${onboardingSteps.length}`;
    }
    if (onboardingNextBtn){
      onboardingNextBtn.textContent = onboardingStepIndex === onboardingSteps.length - 1 ? 'Done' : 'Next';
    }
    setOnboardingHighlight(step.target);
  }

  function startOnboarding(){
    if (!shouldShowOnboarding()) return;
    onboardingStepIndex = 0;
    updateOnboardingStep();
  }

  function advanceOnboarding(){
    onboardingStepIndex += 1;
    if (onboardingStepIndex >= onboardingSteps.length){
      markOnboardingSeen();
      closeOnboarding();
      return;
    }
    updateOnboardingStep();
  }

  function updatePreview(){
    if (previewTeam1Name){
      previewTeam1Name.textContent = team1 ? displayTeamLabel(team1) : '';
    }
    if (previewTeam2Name){
      previewTeam2Name.textContent = team2 ? displayTeamLabel(team2) : '';
    }
    const assets1 = team1 && MS.getClubAssets ? MS.getClubAssets(team1.name) : null;
    const assets2 = team2 && MS.getClubAssets ? MS.getClubAssets(team2.name) : null;
    if (team1 && assets1 && assets1.logo){
      resolvedLogos.set(team1.name, assets1.logo);
    }
    if (team2 && assets2 && assets2.logo){
      resolvedLogos.set(team2.name, assets2.logo);
    }
    if (previewTeam1){
      if (team1){
        previewTeam1.setAttribute('data-team-name', team1.name);
        const fallbackLogo = (assets1 && assets1.logo) || team1.logo || DEFAULT_LOGO;
        const fallbackKit = (assets1 && assets1.kit) || team1.kitImage || DEFAULT_KIT;
        previewTeam1.setAttribute('data-default-logo', fallbackLogo);
        previewTeam1.setAttribute('data-default-kit', fallbackKit);
      } else {
        previewTeam1.removeAttribute('data-team-name');
        previewTeam1.removeAttribute('data-default-logo');
        previewTeam1.removeAttribute('data-default-kit');
      }
    }
    if (previewTeam2){
      if (team2){
        previewTeam2.setAttribute('data-team-name', team2.name);
        const fallbackLogo2 = (assets2 && assets2.logo) || team2.logo || DEFAULT_LOGO;
        const fallbackKit2 = (assets2 && assets2.kit) || team2.kitImage || DEFAULT_KIT;
        previewTeam2.setAttribute('data-default-logo', fallbackLogo2);
        previewTeam2.setAttribute('data-default-kit', fallbackKit2);
      } else {
        previewTeam2.removeAttribute('data-team-name');
        previewTeam2.removeAttribute('data-default-logo');
        previewTeam2.removeAttribute('data-default-kit');
      }
    }
    loadBetterTeamLogo(team1?.name, previewTeam1Logo);
    loadBetterTeamLogo(team2?.name, previewTeam2Logo);
    applyMediaAsset(previewTeam1Kit, assets1 && assets1.kit ? assets1.kit : (team1 && team1.kitImage), DEFAULT_KIT);
    applyMediaAsset(previewTeam2Kit, assets2 && assets2.kit ? assets2.kit : (team2 && team2.kitImage), DEFAULT_KIT);
    if (team1 && window.MS && typeof MS.refreshTeamMediaDisplays === 'function'){
      MS.refreshTeamMediaDisplays(team1.name);
    }
    if (team2 && window.MS && typeof MS.refreshTeamMediaDisplays === 'function'){
      MS.refreshTeamMediaDisplays(team2.name);
    }
  }

  function onSelect1(t){
    team1 = t;
    if (t && t.name && window.SFSAnalytics && typeof window.SFSAnalytics.recordTeamPick === 'function'){
      window.SFSAnalytics.recordTeamPick(t.name);
    }
    applySavedFormation('home', team1);
    updatePreview();
  }
  function onSelect2(t){
    team2 = t;
    if (t && t.name && window.SFSAnalytics && typeof window.SFSAnalytics.recordTeamPick === 'function'){
      window.SFSAnalytics.recordTeamPick(t.name);
    }
    applySavedFormation('away', team2);
    updatePreview();
  }
  updatePreview();

  MS.loadAllTeams().then((teams)=>{
    if (Array.isArray(teams)){
      allTeamsCache = teams;
    }
    const i1 = document.getElementById('team1Input');
    const r1 = document.getElementById('team1Results');
    const i2 = document.getElementById('team2Input');
    const r2 = document.getElementById('team2Results');
    MS.attachSearch(i1, r1, onSelect1, { openTeamModal: false });
    MS.attachSearch(i2, r2, onSelect2, { openTeamModal: false });
    const urlPresetApplied = applyUrlPreset();
    if (!urlPresetApplied && pendingRematch){
      applyRematchSelection(pendingRematch);
    }
    pendingRematch = null;
  });
  document.addEventListener(CLUB_ASSET_EVENT, updatePreview);
  if (window.MSI18N && typeof window.MSI18N.subscribe === 'function'){
    window.MSI18N.subscribe(function(){ updatePreview(); });
  } else {
    document.addEventListener('msi18n:change', updatePreview);
  }

  function simulate(){
    if (!team1 || !team2){
      alert('Select both teams first'); return;
    }
    const isGenericLogo = (src, badge)=> {
      if (!src) return true;
      const lower = String(src).toLowerCase();
      const defaultLower = DEFAULT_LOGO ? String(DEFAULT_LOGO).toLowerCase() : '';
      if (badge && src === badge) return true;
      if (defaultLower && lower === defaultLower) return true;
      if (lower === 'default.svg' || lower === 'default.png') return true;
      if (lower.endsWith('/default.svg') || lower.endsWith('/default.png')) return true;
      if (lower.includes('default.svg?') || lower.includes('default.png?')) return true;
      return false;
    };
    const stadium = isGuest ? stadiums[Math.floor(Math.random()*stadiums.length)] : (stadiumSelect.value || stadiums[0]);
    const homeAdvantageOn = (!isGuest && document.getElementById('homeAdvantage').checked);
    const tactic1 = tacticSelect1 ? tacticSelect1.value : 'Default';
    const tactic2 = tacticSelect2 ? tacticSelect2.value : 'Default';
    const assets1 = MS.getClubAssets ? MS.getClubAssets(team1.name) : null;
    const assets2 = MS.getClubAssets ? MS.getClubAssets(team2.name) : null;
    const resolvedHomeLogo = resolvedLogos.get(team1.name) || (assets1 && assets1.logo);
    const resolvedAwayLogo = resolvedLogos.get(team2.name) || (assets2 && assets2.logo);
    const homeLogoGeneric = !resolvedHomeLogo || isGenericLogo(resolvedHomeLogo, null);
    const awayLogoGeneric = !resolvedAwayLogo || isGenericLogo(resolvedAwayLogo, null);
    const homeCountry = team1.country || team1.nation || '';
    const awayCountry = team2.country || team2.nation || '';
    const homeRegion = team1.continent || team1.region || '';
    const awayRegion = team2.continent || team2.region || '';
    const payload = {
      mode: 'quick',
      homeTeam: team1.name,
      awayTeam: team2.name,
      homeFormation: tactic1,
      awayFormation: tactic2,
      stadium,
      homeRating: team1.rating || 1600,
      awayRating: team2.rating || 1600,
      homeAdvantage: homeAdvantageOn,
      homeCountry,
      awayCountry,
      homeRegion,
      awayRegion,
      homeLogo: (!homeLogoGeneric && resolvedHomeLogo) ? resolvedHomeLogo : '',
      awayLogo: (!awayLogoGeneric && resolvedAwayLogo) ? resolvedAwayLogo : '',
      homeLogoIsGeneric: homeLogoGeneric,
      awayLogoIsGeneric: awayLogoGeneric,
      homeKit: (assets1 && assets1.kit) || (team1 && (team1.kitImage || team1.kit)) || '',
      awayKit: (assets2 && assets2.kit) || (team2 && (team2.kitImage || team2.kit)) || '',
      simSettings: MS.getSimSettings ? MS.getSimSettings() : null
    };
    if (MS && typeof MS.goToLiveMatch === 'function'){
      MS.goToLiveMatch(payload);
    }
  }

  document.getElementById('simulateBtn').addEventListener('click', simulate);
  const quickSimBtn = document.getElementById('quickSimBtn');
  if (quickSimBtn){
    quickSimBtn.addEventListener('click', simulate);
  }
  if (surpriseBtn){
    surpriseBtn.addEventListener('click', triggerSurpriseMatch);
  }

  function openMatchStats(match){
    if (!statsOverlay || !statsBody || !match) return;
    const teams = Array.isArray(match.teams) ? match.teams : [];
    const homeRaw = match.homeTeam || teams[0] || 'Home';
    const awayRaw = match.awayTeam || teams[1] || 'Away';
    const homeTeam = getTeamMediaPayload(homeRaw);
    const awayTeam = getTeamMediaPayload(awayRaw);
    const competition = t('SoccerFootballSim - Match Simulator', 'SoccerFootballSim - Match Simulator');
    const subtitle = '';
    const statsRows = buildMatchStatPairs(match.stats);
    const statsSection = statsRows.length ? renderMatchStatsRows(statsRows) : '<p class="muted small">No stats recorded for this match.</p>';
    const title = t('Match Result', 'Match Result');
    statsBody.innerHTML = `
      <div class="match-stats-card share-card">
        <p class="eyebrow">${escapeHtml(competition)}</p>
        <h3>${escapeHtml(title)}</h3>
        ${subtitle ? `<p class="muted small">${subtitle}</p>` : ''}
        <div class="share-score">
          ${renderStatsTeamBlock(homeTeam)}
          <div class="share-scoreline">
            <span class="team-score">${safeScoreSegment(match.homeScore)}</span>
            <span class="dash">-</span>
            <span class="team-score">${safeScoreSegment(match.awayScore)}</span>
          </div>
          ${renderStatsTeamBlock(Object.assign({}, awayTeam, { position:'away' }))}
        </div>
        ${statsSection}
      </div>
    `;
    statsOverlay.classList.add('open');
    statsOverlay.setAttribute('aria-hidden', 'false');
  }

  function closeMatchStats(){
    if (!statsOverlay) return;
    statsOverlay.classList.remove('open');
    statsOverlay.setAttribute('aria-hidden', 'true');
  }

  if (statsClose){
    statsClose.addEventListener('click', closeMatchStats);
  }
  if (statsOverlay){
    statsOverlay.addEventListener('click', evt=>{
      if (evt.target === statsOverlay){
        closeMatchStats();
      }
    });
  }

  if (onboardingNextBtn){
    onboardingNextBtn.addEventListener('click', advanceOnboarding);
  }
  if (onboardingSkipBtn){
    onboardingSkipBtn.addEventListener('click', ()=>{
      markOnboardingSeen();
      closeOnboarding();
    });
  }

  function normalizeRecentValue(value){
    if (value === null || value === undefined) return '';
    return String(value).trim().toLowerCase();
  }

  function buildMatchKey(match){
    if (!match) return '';
    const teams = Array.isArray(match.teams) ? match.teams : [];
    const homeName = normalizeRecentValue(match.homeTeam || teams[0] || '');
    const awayName = normalizeRecentValue(match.awayTeam || teams[1] || '');
    const scoreText = match.result || `${safeScoreSegment(match.homeScore)}-${safeScoreSegment(match.awayScore)}`;
    const score = normalizeRecentValue(scoreText);
    const date = normalizeRecentValue(match.date || '');
    return [homeName, awayName, score, date].join('|');
  }

  function renderRecentResults(){
    if (!resultPanel) return;
    const user = MS.getCurrentUser && MS.getCurrentUser();
    const history = sanitizeHistoryEntries(user && user.matchHistory ? user.matchHistory : []);
    if (!history.length){
      resultPanel.innerHTML = '<p class="muted small">Play matches to see your recent results here.</p>';
      return;
    }
    const deduped = [];
    const seen = new Set();
    for (let i = history.length - 1; i >= 0 && deduped.length < 10; i--){
      const match = history[i];
      if (!match) continue;
      const key = buildMatchKey(match);
      if (seen.has(key)) continue;
      seen.add(key);
      deduped.push(match);
    }
    const lookup = new Map();
    const rows = deduped.map((match, idx)=>{
      const key = `${match.id || 'match'}_${idx}`;
      lookup.set(key, match);
      const teams = Array.isArray(match.teams) ? match.teams : [match.homeTeam || '', match.awayTeam || ''];
      const home = displayTeamLabel({ name: teams[0] || match.homeTeam }, teams[0] || match.homeTeam);
      const away = displayTeamLabel({ name: teams[1] || match.awayTeam }, teams[1] || match.awayTeam);
      const date = match.date || '—';
      const score = match.result || `${safeScoreSegment(match.homeScore)}-${safeScoreSegment(match.awayScore)}`;
      const hasStats = match.stats && typeof match.stats === 'object';
      const statsBtn = hasStats ? `<button class="link-btn match-stats-btn" data-match="${key}">View stats</button>` : '';
      return `
        <div class="recent-row">
          <span>${escapeHtml(date)}</span>
          <span>${escapeHtml(home)} vs ${escapeHtml(away)}</span>
          <span>${escapeHtml(String(score))}</span>
          <span>${statsBtn}</span>
        </div>
      `;
    }).join('');
    resultPanel.innerHTML = `
      <div class="recent-results-head">
        <h4>Recent Matches</h4>
      </div>
      <div class="recent-table">
        <div class="recent-row recent-head"><span>Date</span><span>Match</span><span>Score</span><span></span></div>
        ${rows}
      </div>
    `;
    resultPanel.querySelectorAll('.match-stats-btn').forEach(btn=>{
      const match = lookup.get(btn.dataset.match);
      if (match){
        btn.addEventListener('click', ()=>openMatchStats(match));
      }
    });
  }

  async function loadBetterTeamLogo(teamName, imgEl){
    if (!teamName || !imgEl) return null;
    // Reuse the shared loader so slug rules stay consistent across pages.
    if (MS && typeof MS.loadTeamLogo === 'function'){
      const found = await MS.loadTeamLogo(teamName, imgEl);
      if (found){
        resolvedLogos.set(teamName, found);
        imgEl.style.display = 'block';
        imgEl.style.visibility = 'visible';
        imgEl.style.opacity = '1';
        return found;
      }
    }

    // Fallback to whatever assets are already resolved for the club.
    const assetLogo = (MS && typeof MS.getClubAssets === 'function')
      ? ((MS.getClubAssets(teamName) || {}).logo || '')
      : '';
    if (assetLogo){
      imgEl.src = assetLogo;
      imgEl.style.display = 'block';
      imgEl.style.visibility = 'visible';
      imgEl.style.opacity = '1';
      resolvedLogos.set(teamName, assetLogo);
      return assetLogo;
    }

    imgEl.removeAttribute('src');
    imgEl.style.display = 'none';
    resolvedLogos.delete(teamName);
    return null;
  }

  function imageExists(url){
    return new Promise(resolve=>{
      const img = new Image();
      img.onload = ()=>resolve(true);
      img.onerror = ()=>resolve(false);
      img.src = url;
    });
  }

  startOnboarding();
  renderRecentResults();
})();
