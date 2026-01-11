// Global "Search Club" launcher for the site header
(function(){
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const SEARCH_MODULE_SRC = 'js/search_teams.js';
  const TEAM_MODAL_SRC = 'js/team_modal.js';
  const TRIGGER_ATTR = 'data-club-search-trigger';
  const TYPE_CLUBS = 'clubs';
  const TYPE_NATIONS = 'nations';
  const scriptPromises = {};

  let overlayEl = null;
  let listEl = null;
  let searchInputEl = null;
  let emptyStateEl = null;
  let toggleButtons = [];
  let isLoading = false;
  let clubsCache = [];
  let nationsCache = [];
  let activeType = TYPE_CLUBS;
  let searchModulePromise = null;
  let teamModalPromise = null;
  const ACCENT_REGEX = /[\u0300-\u036f]/g;

  function getI18nService(){
    const root = typeof globalThis !== 'undefined' ? globalThis : window;
    return root && root.MSI18N ? root.MSI18N : null;
  }

  function t(key, fallback){
    const svc = getI18nService();
    if (svc && typeof svc.translate === 'function'){
      return svc.translate(key, fallback !== undefined ? fallback : key);
    }
    return fallback !== undefined ? fallback : key;
  }

  function init(){
    const navs = document.querySelectorAll('.site-header .nav');
    if (!navs.length) return;
    navs.forEach(nav =>{
      if (nav.querySelector(`[${TRIGGER_ATTR}]`)) return;
      const trigger = document.createElement('a');
      trigger.href = '#';
      const label = t('Search Team', 'Search Team');
      trigger.textContent = label;
      trigger.className = 'nav-search-btn';
      trigger.setAttribute(TRIGGER_ATTR, 'true');
      trigger.setAttribute('aria-label', label);
      trigger.setAttribute('data-tooltip', label);
      trigger.addEventListener('click', evt=>{
        evt.preventDefault();
        openOverlay();
      });
      const dashboardLink = nav.querySelector('a[href="dashboard.html"]');
      const langBtn = nav.querySelector('#lang-switch-btn');
      if (dashboardLink){
        nav.insertBefore(trigger, dashboardLink);
      } else if (langBtn){
        nav.insertBefore(trigger, langBtn);
      } else {
        nav.appendChild(trigger);
      }
    });
    applyTranslations();
  }

  function ensureOverlay(){
    if (overlayEl) return overlayEl;
    overlayEl = document.createElement('div');
    overlayEl.id = 'clubSearchOverlay';
    overlayEl.className = 'club-search-overlay';
    overlayEl.innerHTML = `
      <div class="club-search-modal" role="dialog" aria-modal="true" aria-labelledby="clubSearchTitle">
        <header class="club-search-header">
          <div>
            <h3 id="clubSearchTitle">Search Team</h3>
            <p class="muted small" data-club-search-subtitle>Browse clubs and national teams.</p>
          </div>
          <button type="button" class="club-search-close" data-club-search-close aria-label="Close search">&times;</button>
        </header>
        <div class="club-search-body">
          <div class="club-search-controls">
            <input type="search" data-club-search-input placeholder="Type to filter teams" aria-label="Filter teams">
            <div class="club-search-toggle" role="group" aria-label="Search type">
              <button type="button" class="club-search-type-btn active" data-club-search-type="clubs">Clubs</button>
              <button type="button" class="club-search-type-btn" data-club-search-type="nations">Nations</button>
            </div>
          </div>
          <div class="club-search-list" data-club-search-list></div>
        </div>
      </div>
    `;
    document.body.appendChild(overlayEl);
    listEl = overlayEl.querySelector('[data-club-search-list]');
    searchInputEl = overlayEl.querySelector('[data-club-search-input]');
    toggleButtons = Array.from(overlayEl.querySelectorAll('[data-club-search-type]'));
    emptyStateEl = document.createElement('p');
    emptyStateEl.className = 'muted small';

    overlayEl.addEventListener('click', evt=>{
      if (evt.target === overlayEl){
        closeOverlay();
      }
    });
    const closeBtn = overlayEl.querySelector('[data-club-search-close]');
    if (closeBtn){
      closeBtn.addEventListener('click', closeOverlay);
    }
    if (searchInputEl){
      searchInputEl.addEventListener('input', handleSearchInput);
    }
    toggleButtons.forEach(btn=>{
      btn.addEventListener('click', handleTypeToggle);
    });
    updateToggleUI();
    applyTranslations();
    return overlayEl;
  }

  function openOverlay(){
    ensureOverlay();
    updateToggleUI();
    overlayEl.classList.add('open');
    if (window.MS && typeof window.MS.setTeamModalUploadEnabled === 'function'){
      window.MS.setTeamModalUploadEnabled(true);
    }
    document.body.classList.add('club-search-lock');
    document.addEventListener('keydown', handleKeydown);
    if (searchInputEl){
      searchInputEl.value = '';
      searchInputEl.focus({ preventScroll: true });
    }
    if (!clubsCache.length && !nationsCache.length && !isLoading){
      loadTeams();
    } else {
      renderFilteredList();
    }
  }

  function closeOverlay(options = {}){
    const keepUploads = options && options.keepUploads;
    if (!overlayEl) return;
    overlayEl.classList.remove('open');
    if (!keepUploads && window.MS && typeof window.MS.setTeamModalUploadEnabled === 'function'){
      window.MS.setTeamModalUploadEnabled(false);
    }
    document.body.classList.remove('club-search-lock');
    document.removeEventListener('keydown', handleKeydown);
  }

  function handleKeydown(evt){
    if (evt.key === 'Escape'){
      closeOverlay();
    }
  }

  function handleSearchInput(){
    renderFilteredList();
  }

  function setListMessage(text){
    if (!listEl) return;
    emptyStateEl.textContent = text;
    listEl.innerHTML = '';
    listEl.appendChild(emptyStateEl);
  }

  function getEmptyMessage(type){
    if (type === TYPE_NATIONS){
      return t('No nations match that search.', 'No nations match that search.');
    }
    return t('No clubs match that search.', 'No clubs match that search.');
  }

  function getActiveItems(){
    return activeType === TYPE_NATIONS ? nationsCache : clubsCache;
  }

  function renderFilteredList(){
    if (isLoading){
      setListMessage(t('Loading teams...', 'Loading teams...'));
      return;
    }
    if (!clubsCache.length && !nationsCache.length){
      return;
    }
    const source = getActiveItems();
    const value = normalizeSearch((searchInputEl && searchInputEl.value || '').trim());
    const filtered = value ? source.filter(entry => entry.search.includes(value)) : source;
    renderTeams(filtered);
  }

  function updateToggleUI(){
    if (!toggleButtons || !toggleButtons.length) return;
    toggleButtons.forEach(btn=>{
      const isActive = btn.dataset.clubSearchType === activeType;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
  }

  function handleTypeToggle(evt){
    const btn = evt.currentTarget;
    const type = btn && btn.dataset ? btn.dataset.clubSearchType : '';
    if (!type || type === activeType) return;
    if (type !== TYPE_CLUBS && type !== TYPE_NATIONS) return;
    activeType = type;
    updateToggleUI();
    renderFilteredList();
  }

  function renderTeams(items, type = activeType){
    if (!listEl) return;
    if (!items.length){
      setListMessage(getEmptyMessage(type));
      return;
    }
    const frag = document.createDocumentFragment();
    let currentLetter = '';
    items.forEach(entry =>{
      const letter = getLetter(entry.label || entry.name);
      if (letter !== currentLetter){
        currentLetter = letter;
        const divider = document.createElement('div');
        divider.className = 'club-search-letter';
        divider.textContent = currentLetter;
        frag.appendChild(divider);
      }
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'club-search-row';
      const title = document.createElement('span');
      title.className = 'club-search-row-title';
      title.textContent = entry.label;
      const subtitle = document.createElement('span');
      subtitle.className = 'club-search-row-sub';
      subtitle.textContent = entry.subtitle || '';
      row.appendChild(title);
      row.appendChild(subtitle);
      row.dataset.teamName = entry.name;
      row.addEventListener('click', ()=>{
        closeOverlay({ keepUploads: true });
        if (window.MS && typeof window.MS.setTeamModalUploadEnabled === 'function'){
          window.MS.setTeamModalUploadEnabled(true);
        }
        openTeamCard(entry.name);
      });
      frag.appendChild(row);
    });
    listEl.innerHTML = '';
    listEl.appendChild(frag);
  }

  function getLetter(name){
    if (!name) return '#';
    const letter = name.charAt(0).toUpperCase();
    if (letter >= 'A' && letter <= 'Z') return letter;
    return '#';
  }

  function formatCountry(nation){
    if (!nation) return t('Unknown', 'Unknown');
    const parts = nation.split('\u2022');
    return (parts[0] || nation).trim() || t('Unknown', 'Unknown');
  }

  function formatNationDetail(nation){
    if (!nation) return '';
    const parts = nation.split('\u2022').map(part => part.trim()).filter(Boolean);
    return parts.slice(1).join(' • ');
  }

  function isNationalTeamEntry(team){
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

  function buildSubtitle(country, detail, isNational){
    // Display only the country; omit league/tier detail for a cleaner subtitle
    return country;
  }

  function loadScriptOnce(src){
    if (!src) return Promise.reject(new Error('Missing script src'));
    if (scriptPromises[src]) return scriptPromises[src];
    const existing = Array.from(document.getElementsByTagName('script')).find(script => {
      const attr = script.getAttribute('src') || '';
      return attr.includes(src);
    });
    if (existing){
      scriptPromises[src] = Promise.resolve();
      return scriptPromises[src];
    }
    scriptPromises[src] = new Promise((resolve, reject)=>{
      const script = document.createElement('script');
      script.src = src;
      script.async = false;
      script.onload = ()=>resolve();
      script.onerror = ()=>reject(new Error(`Failed to load ${src}`));
      document.head.appendChild(script);
    });
    return scriptPromises[src];
  }

  function ensureSearchModule(){
    if (window.MS && typeof window.MS.loadAllTeams === 'function'){
      return Promise.resolve();
    }
    if (!searchModulePromise){
      searchModulePromise = loadScriptOnce(SEARCH_MODULE_SRC).catch(err=>{
        searchModulePromise = null;
        throw err;
      });
    }
    return searchModulePromise;
  }

  function injectTeamModalMarkup(){
    if (document.getElementById('teamModalOverlay')) return;
    const template = `
      <div class="team-modal-overlay" id="teamModalOverlay">
        <div class="team-modal" role="dialog" aria-modal="true" aria-labelledby="teamModalTitle">
          <header>
            <div>
              <h3 id="teamModalTitle">Club Insights</h3>
              <p class="muted small" id="teamModalSubtitle"></p>
            </div>
            <div class="team-modal-actions">
              <button class="btn btn-outline favorite-btn" id="teamModalFavoriteBtn" type="button">⭐ Favorite</button>
              <button class="team-modal-close" id="teamModalClose" aria-label="Close">&times;</button>
            </div>
          </header>
          <div class="team-modal-body">
            <div class="team-modal-media">
              <img id="teamModalLogo" class="team-modal-logo" alt="Club logo">
              <button class="btn btn-outline" id="teamModalLogoBtn" type="button">Update Logo</button>
              <div class="team-modal-kits">
                <img id="teamModalKitPreview" class="team-modal-jersey" alt="Kit preview">
                <button class="btn btn-outline" id="teamModalKitBtn" type="button">Upload Jersey</button>
                <input type="file" id="teamModalKitInput" accept="image/png,image/jpeg,image/svg+xml" hidden>
              </div>
            </div>
            <div>
              <div class="team-modal-section">
                <h4>Recent Matches</h4>
                <ul class="team-modal-list" id="teamModalRecent"></ul>
              </div>
              <div class="team-modal-section">
                <h4>Competitions</h4>
                <div class="team-modal-stats" id="teamModalStats"></div>
              </div>

              <div class="team-modal-section team-modal-squad" id="teamModalSquadSection">
                <div class="team-modal-section-head">
                  <h4>Squad</h4>
                  <div class="team-modal-section-actions">
                    <button class="btn btn-outline btn-sm" id="teamModalAddPlayerBtn" type="button">+ Add</button>
                    <button class="btn btn-outline btn-sm" id="teamModalAutoSquadBtn" type="button">Auto</button>
                    <button class="btn btn-outline btn-sm btn-danger" id="teamModalClearSquadBtn" type="button">Clear</button>
                  </div>
                </div>
                <ul class="team-modal-roster" id="teamModalRosterList"></ul>
                <p class="muted small team-modal-roster-hint" id="teamModalRosterHint"></p>
                <form class="team-modal-roster-form" id="teamModalRosterForm" hidden>
                  <input type="hidden" id="teamModalPlayerId" value="">
                  <div class="team-modal-form-grid">
                    <label class="team-modal-field">
                      <span class="muted small">Name</span>
                      <input type="text" id="teamModalPlayerName" maxlength="40" required>
                    </label>
                    <label class="team-modal-field">
                      <span class="muted small">Primary Position</span>
                      <select id="teamModalPlayerPos"></select>
                    </label>
                    <label class="team-modal-field">
                      <span class="muted small">Secondary (comma)</span>
                      <input type="text" id="teamModalPlayerSecondary" maxlength="40" placeholder="e.g. LW, AM">
                    </label>
                    <label class="team-modal-field">
                      <span class="muted small">Rating</span>
                      <input type="number" id="teamModalPlayerRating" min="1" max="99" value="70">
                    </label>
                    <label class="team-modal-field">
                      <span class="muted small">Number</span>
                      <input type="number" id="teamModalPlayerNumber" min="1" max="99" placeholder="">
                    </label>
                  </div>
                  <div class="team-modal-form-actions">
                    <button class="btn btn-primary" type="submit">Save Player</button>
                    <button class="btn btn-outline" id="teamModalCancelPlayer" type="button">Cancel</button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', template);
  }

  function ensureTeamModal(){
    if (window.MS && typeof window.MS.showTeamModal === 'function'){
      return Promise.resolve();
    }
    if (!teamModalPromise){
      teamModalPromise = ensureSearchModule()
        .then(()=>{
          injectTeamModalMarkup();
          return loadScriptOnce(TEAM_MODAL_SRC);
        })
        .catch(err=>{
          teamModalPromise = null;
          throw err;
        });
    }
    return teamModalPromise;
  }

  function openTeamCard(teamName){
    ensureTeamModal().then(()=>{
      if (window.MS && typeof window.MS.showTeamModal === 'function'){
        window.MS.showTeamModal(teamName);
      } else {
        alert(teamName);
      }
    }).catch(err=>{
      console.warn('[club-search] Unable to open team card', err);
    });
  }

  async function loadTeams(){
    if (isLoading) return;
    isLoading = true;
    setListMessage(t('Loading teams...', 'Loading teams...'));
    try{
      await ensureSearchModule();
      if (!window.MS || typeof window.MS.loadAllTeams !== 'function'){
        throw new Error('Team loader unavailable');
      }
      const data = await window.MS.loadAllTeams();
      const mapped = (Array.isArray(data) ? data : []).slice();
      const entries = mapped
        .map(team=>{
          const country = formatCountry(team.nation);
          const detail = formatNationDetail(team.nation);
          const label = displayName(team.displayName || team.name);
          const isNational = isNationalTeamEntry(team);
          const subtitle = buildSubtitle(country, detail, isNational);
          const countryLabel = stripAccents(country);
          const detailLabel = stripAccents(detail);
          return {
            name: team.name,
            label,
            subtitle,
            search: normalizeSearch(`${label} ${countryLabel} ${detailLabel} ${isNational ? 'national' : 'club'}`),
            type: isNational ? TYPE_NATIONS : TYPE_CLUBS
          };
        })
        .sort((a,b)=>a.label.localeCompare(b.label));
      clubsCache = entries.filter(entry => entry.type === TYPE_CLUBS);
      nationsCache = entries.filter(entry => entry.type === TYPE_NATIONS);
    }catch(err){
      console.error('[club-search] Failed to load teams', err);
      setListMessage(t('Unable to load teams. Please try again.', 'Unable to load teams. Please try again.'));
    }finally{
      isLoading = false;
      renderFilteredList();
    }
  }

  function applyTranslations(){
    const label = t('Search Team', 'Search Team');
    document.querySelectorAll(`[${TRIGGER_ATTR}]`).forEach(btn=>{
      btn.textContent = label;
      btn.setAttribute('aria-label', label);
      btn.setAttribute('data-tooltip', label);
    });
    if (overlayEl){
      const title = overlayEl.querySelector('#clubSearchTitle');
      if (title) title.textContent = label;
      const subtitle = overlayEl.querySelector('[data-club-search-subtitle]');
      if (subtitle){
        subtitle.textContent = t('Browse clubs and national teams.', 'Browse clubs and national teams.');
      }
      const closeBtn = overlayEl.querySelector('[data-club-search-close]');
      if (closeBtn){
        closeBtn.setAttribute('aria-label', t('Close search', 'Close search'));
      }
      if (searchInputEl){
        const placeholder = t('Type to filter teams', 'Type to filter teams');
        searchInputEl.placeholder = placeholder;
        searchInputEl.setAttribute('aria-label', placeholder);
      }
      const clubsBtn = overlayEl.querySelector('[data-club-search-type="clubs"]');
      if (clubsBtn){
        const clubsLabel = t('Clubs', 'Clubs');
        clubsBtn.textContent = clubsLabel;
        clubsBtn.setAttribute('aria-label', clubsLabel);
      }
      const nationsBtn = overlayEl.querySelector('[data-club-search-type="nations"]');
      if (nationsBtn){
        const nationsLabel = t('Nations', 'Nations');
        nationsBtn.textContent = nationsLabel;
        nationsBtn.setAttribute('aria-label', nationsLabel);
      }
      updateToggleUI();
    }
  }

  if (document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  document.addEventListener('msi18n:change', applyTranslations);
})();
  function stripAccents(value){
    const source = value === null || value === undefined ? '' : String(value);
    if (window.MS && typeof window.MS.stripAccents === 'function'){
      return window.MS.stripAccents(source);
    }
    if (typeof source.normalize === 'function'){
      return source.normalize('NFD').replace(ACCENT_REGEX, '');
    }
    return source;
  }

  function displayName(value){
    if (window.MS && typeof window.MS.displayTeamName === 'function'){
      return window.MS.displayTeamName(value || '');
    }
    return stripAccents(value || '');
  }

  function normalizeSearch(value){
    return stripAccents(value || '').toLowerCase();
  }
