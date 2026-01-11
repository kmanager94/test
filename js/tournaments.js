// Cup/League creation with weekly limits and local persistence
window.MS = window.MS || {};

(function(MS){
  const ACCENT_REGEX = /[\u0300-\u036f]/g;
  const DEFAULT_LOGO = (typeof window !== 'undefined' && window.MS && window.MS.DEFAULT_LOGO)
    ? window.MS.DEFAULT_LOGO
    : 'assets/logos/generic/default.svg';
  const DEFAULT_KIT = (typeof window !== 'undefined' && window.MS && window.MS.DEFAULT_KIT)
    ? window.MS.DEFAULT_KIT
    : 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGMAAQAABQABDQottAAAAABJRU5ErkJggg==';
  const CLUB_ASSET_EVENT = 'ms:club-logo-updated';
  const ROUND_LABELS = ['Final','Semi-finals','Quarter-finals','Round of 16','Round of 32','Round of 64'];
  const PREMIUM_PERKS_COPY = 'Premium unlocks unlimited cups + leagues, God Mode placements, custom kit/logo uploads, and the exclusive gold crown badge.';
  const ONE_HOUR_MS = 60 * 60 * 1000;
  const ONE_DAY_MS = 24 * ONE_HOUR_MS;

  function t(key, fallback){
    if (window.MSI18N && typeof window.MSI18N.translate === 'function'){
      return window.MSI18N.translate(key, fallback !== undefined ? fallback : key);
    }
    return fallback !== undefined ? fallback : key;
  }

  function nextPowerOfTwo(value){
    let power = 1;
    const target = Math.max(2, value || 0);
    while (power < target){
      power <<= 1;
    }
    return Math.min(64, power);
  }

  function stripAccents(value){
    if (value === null || value === undefined) return '';
    let str = String(value);
    if (typeof str.normalize === 'function'){
      str = str.normalize('NFD').replace(ACCENT_REGEX, '');
    }
    return str;
  }

  function displayTeamName(name){
    if (MS && typeof MS.displayTeamName === 'function'){
      return MS.displayTeamName(name || '');
    }
    return stripAccents(name || '');
  }

  function normalizeTeamKeyLocal(value){
    if (!value) return '';
    if (MS && typeof MS.normalizeTeamKey === 'function'){
      return MS.normalizeTeamKey(value);
    }
    return stripAccents(String(value || ''))
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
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

  function getTeamKind(team){
    return isNationalTeam(team) ? 'nation' : 'club';
  }

  function describeTeamKind(kind){
    return kind === 'nation' ? 'national teams' : 'clubs';
  }

  function promptTeamLimit(kind, limit, userType){
    const noun = kind === 'league' ? 'league' : 'cup';
    if (userType === 'premium'){
      alert(`This plan allows up to ${limit} teams per ${noun}.`);
      return;
    }
    const tierLabel = userType === 'free' ? 'Free' : 'Guest';
    const message = `${tierLabel} accounts allow up to ${limit} teams per ${noun}. Premium unlocks unlimited teams.`;
    alert(message);
  }

  const filterClubTeams = (list)=>Array.isArray(list) ? list.filter(team=>!isNationalTeam(team)) : [];

  function buildPickerTree(list){
    const tree = {};
    (Array.isArray(list) ? list : []).forEach(team=>{
      if (!team || !team.name) return;
      const cont = (team.continent || 'All').trim() || 'All';
      const nation = (String(team.country || team.nation || 'Club').split('•')[0] || 'Club').trim() || 'Club';
      const label = team.displayName || team.name;
      if (!tree[cont]) tree[cont] = {};
      if (!tree[cont][nation]) tree[cont][nation] = [];
      tree[cont][nation].push(label);
    });
    Object.keys(tree).forEach(cont=>{
      Object.keys(tree[cont]).forEach(nation=>{
        tree[cont][nation].sort((a,b)=>a.localeCompare(b));
      });
    });
    return tree;
  }

  function buildNationPickerTree(list){
    const tree = {};
    (Array.isArray(list) ? list : []).forEach(team=>{
      if (!team || !team.name) return;
      if (!isNationalTeam(team)) return;
      const cont = (team.continent || 'All').trim() || 'All';
      const nation = (String(team.country || team.nation || team.name).split('•')[0] || team.name).trim() || team.name;
      if (!tree[cont]) tree[cont] = {};
      if (!tree[cont][nation]) tree[cont][nation] = nation;
    });
    return tree;
  }

  function applyClubPickerData(list){
    const clubsOnly = filterClubTeams(list || []);
    const nationTree = buildNationPickerTree(list || []);
    const apply = ()=>{
      if (typeof MS.setTeamPickerData !== 'function') return false;
      MS.setTeamPickerData({
        clubs: buildPickerTree(clubsOnly),
        nations: nationTree
      });
      return true;
    };
    if (apply()) return;
    let attempts = 0;
    const retry = ()=>{
      if (apply()) return;
      attempts += 1;
      if (attempts < 5){
        setTimeout(retry, 75);
      }
    };
    setTimeout(retry, 75);
  }

  function buildTeamIndex(list){
    const map = new Map();
    (Array.isArray(list) ? list : []).forEach(team=>{
      if (!team || !team.name) return;
      map.set(normalizeTeamKeyLocal(team.name), team);
    });
    return map;
  }

  function formatResetCountdown(ms){
    if (!Number.isFinite(ms) || ms <= 0){
      return 'Weekly limits reset soon.';
    }
    const days = Math.floor(ms / ONE_DAY_MS);
    const hours = Math.ceil((ms % ONE_DAY_MS) / ONE_HOUR_MS);
    const parts = [];
    if (days > 0){
      parts.push(`${days}d`);
    }
    if (hours > 0){
      parts.push(`${hours}h`);
    }
    return parts.length ? `New slots unlock in ${parts.join(' ')}` : 'Weekly limits reset soon.';
  }

  function handleWeeklyLimit(kind, usage){
    // Weekly limits are ignored for creation to avoid blocking guests/free users.
    return false;
  }

  function formatNationLabel(nation){
    if (!nation) return 'Custom';
    const primary = nation.split('\u2022')[0];
    const trimmed = (primary || nation).trim();
    return stripAccents(trimmed || 'Custom');
  }

  function getPlanCaps(user){
    if (typeof MS.getPlanCapabilities === 'function'){
      return MS.getPlanCapabilities(user);
    }
    return null;
  }

  function getChipAsset(chip, type){
    const teamName = chip && chip.dataset ? chip.dataset.teamName : '';
    const assets = teamName && MS.getClubAssets ? MS.getClubAssets(teamName) : null;
    const attr = type === 'logo' ? 'defaultLogo' : 'defaultKit';
    const fallback = chip && chip.dataset ? chip.dataset[attr] : '';
    const defaultSrc = type === 'logo' ? DEFAULT_LOGO : DEFAULT_KIT;
    const candidate = (assets && assets[type]) || fallback || '';
    const generic = !candidate || candidate === defaultSrc;
    return { src: generic ? defaultSrc : candidate, generic };
  }

  const MAX_MEDIA_LENGTH = 3000000; // ~3 MB

  function sanitizeMediaValue(value){
    if (typeof value !== 'string' || value.length === 0){
      return '';
    }
    const trimmed = value.trim();
    if (!trimmed){
      return '';
    }
    if (trimmed.startsWith('data:') && trimmed.length > MAX_MEDIA_LENGTH){
      console.warn('Media value trimmed due to size');
      return '';
    }
    return trimmed;
  }

  function isDataUri(value){
    return typeof value === 'string' && value.trim().startsWith('data:');
  }

  function stripDataUri(value){
    if (!value) return '';
    return isDataUri(value) ? '' : value;
  }

  function pruneFixtureMedia(fixtures){
    (fixtures || []).forEach(round=>{
      (round.matches || []).forEach(match=>{
        if (!match) return;
        match.homeLogo = stripDataUri(match.homeLogo);
        match.awayLogo = stripDataUri(match.awayLogo);
        match.homeKit = stripDataUri(match.homeKit);
        match.awayKit = stripDataUri(match.awayKit);
        if (Array.isArray(match.legs)){
          match.legs.forEach(leg=>{
            if (!leg) return;
            leg.homeLogo = stripDataUri(leg.homeLogo);
            leg.awayLogo = stripDataUri(leg.awayLogo);
            leg.homeKit = stripDataUri(leg.homeKit);
            leg.awayKit = stripDataUri(leg.awayKit);
          });
        }
      });
    });
  }

  function getPersistentTeamAssets(team){
    if (!team || !team.name) return { logo:'', kit:'' };
    const isCustom = Boolean(team.isCustom || (team.source && team.source === 'custom'));
    if (!isCustom){
      return { logo:'', kit:'' };
    }
    const assets = MS.getClubAssets ? MS.getClubAssets(team.name) : null;
    const fromAssetsLogo = assets && assets.logo ? assets.logo : '';
    const fromAssetsKit = assets && assets.kit ? assets.kit : '';
    const logoSource = team.logo || fromAssetsLogo || '';
    const kitSource = team.kitImage || team.kit || fromAssetsKit || '';
    const logo = isDataUri(logoSource) ? sanitizeMediaValue(logoSource) : '';
    const kit = isDataUri(kitSource) ? sanitizeMediaValue(kitSource) : '';
    return { logo, kit };
  }

  function refreshChipMedia(chip){
    if (!chip) return;
    const logoImg = chip.querySelector('.chip-logo');
    const kitImg = chip.querySelector('.chip-kit');
    if (logoImg){
      const { src, generic } = getChipAsset(chip, 'logo');
      logoImg.src = src || DEFAULT_LOGO;
      if (typeof MS.applyGenericLogoFallback === 'function'){
        MS.applyGenericLogoFallback(logoImg);
      }
      logoImg.classList.toggle('is-generic', generic);
    }
    if (kitImg){
      const { src, generic } = getChipAsset(chip, 'kit');
      kitImg.src = src || DEFAULT_KIT;
      kitImg.classList.toggle('is-generic', generic);
    }
  }

  function ensureTeamChip(container, team, onRemove, options = {}){
    const showAssignmentFlag = options.showAssignmentFlag === true;
    const chip = document.createElement('span');
    chip.className = 'chip chip-team';
    chip.dataset.teamName = team.name;
    chip.dataset.defaultLogo = team.logo || team.logoUrl || '';
    chip.dataset.defaultKit = team.kitImage || team.kit || '';
    chip.tabIndex = 0;
    chip.setAttribute('role', 'button');
    const nationLabel = formatNationLabel(team.nation);
    const teamLabel = displayTeamName(team.name);
    chip.innerHTML = `
      <span class="chip-media">
        <img data-team-logo="true" class="chip-logo" alt="${teamLabel} logo">
        <img data-team-kit="true" class="chip-kit" alt="${teamLabel} kit">
      </span>
      <div class="chip-info">
        <strong>${teamLabel}</strong>
        <span class="muted small">${nationLabel}</span>
        <span class="chip-flag${showAssignmentFlag ? '' : ' hidden'}" data-chip-flag>Needs slot</span>
      </div>
      <button title="Remove">✕</button>
    `;
    refreshChipMedia(chip);
    const removeBtn = chip.querySelector('button[title="Remove"]');
    removeBtn.addEventListener('click', (evt)=>{
      evt.stopPropagation();
      container.removeChild(chip);
      onRemove();
    });
    chip.addEventListener('click', (evt)=>{
      if (evt.target === removeBtn || (evt.target && evt.target.closest && evt.target.closest('button[title="Remove"]'))) return;
      if (window.MS && typeof MS.openTeamPage === 'function'){
        const teamType = getTeamKind(team) === 'nation' ? 'national' : 'club';
        MS.openTeamPage(team.name, { teamType });
      }
    });
    chip.addEventListener('keypress', (evt)=>{
      if (evt.key === 'Enter' || evt.key === ' '){
        evt.preventDefault();
        if (window.MS && typeof MS.openTeamPage === 'function'){
          const teamType = getTeamKind(team) === 'nation' ? 'national' : 'club';
          MS.openTeamPage(team.name, { teamType });
        }
      }
    });
    container.appendChild(chip);
  }
  if (typeof document !== 'undefined'){
    document.addEventListener(CLUB_ASSET_EVENT, ()=>{
      document.querySelectorAll('.chip-team').forEach(refreshChipMedia);
    });
  }

  // ---------- CUP ----------
  MS.initCupCreator = function(u){
    const nameEl = document.getElementById('cupName');
    const selectedWrap = document.getElementById('selectedCupTeams');
    const pickerBtn = document.getElementById('cupTeamPickerBtn');
    const formatEl = document.getElementById('cupFormat');
    const twoLeggedEl = document.getElementById('twoLegged');
    const groupSettingsWrap = document.getElementById('groupSettings');
    const groupSizeEl = document.getElementById('groupSizeSelect');
    const groupQualifiersEl = document.getElementById('groupQualifiersSelect');
    const createBtn = document.getElementById('createCupBtn');
    const godModeToggle = document.getElementById('cupGodModeToggle');
    const godModeTypeGroups = document.getElementById('godModeTypeGroups');
    const godModeTypeKnockout = document.getElementById('godModeTypeKnockout');
    const godModeToggleHint = document.getElementById('godModeToggleHint');
    const godModeWrap = document.getElementById('godModeBoard');
    const godModePoolEl = document.getElementById('godModePool');
    const godModeGroupsEl = document.getElementById('godModeGroups');
    const godModeStatusEl = document.getElementById('godModeStatus');
    const godModeResetBtn = document.getElementById('godModeResetBtn');

    let selected = [];
    let selectedKind = null;
    let teamIndex = new Map();
    let teamsPromise = null;

    function refreshTeamIndex(list){
      const teams = Array.isArray(list) ? list.filter(Boolean) : [];
      teamIndex = buildTeamIndex(teams);
      return teams;
    }

    function resolveTeamByName(name){
      if (!name) return null;
      return teamIndex.get(normalizeTeamKeyLocal(name))
        || (MS.getTeamByName ? MS.getTeamByName(name) : null);
    }

    function resetSelectedKind(){
      if (!selected.length){
        selectedKind = null;
        return;
      }
      selectedKind = getTeamKind(selected[0]);
    }

    if (!nameEl || !selectedWrap || !createBtn) return;

    const userIsPremium = ()=>{
      const current = MS.getCurrentUser ? MS.getCurrentUser() : null;
      return current && current.userType === 'premium';
    };
    const GOD_MODE_LABELS = ['A','B','C','D','E','F','G','H'];
    const godModeState = {
      enabled: false,
      mode: 'groups',
      initialized: false,
      pool: [],
      groups: {},
      bracket: {}
    };
    GOD_MODE_LABELS.forEach(label=>{
      godModeState.groups[label] = [];
    });
    let draggingTeam = null;
    if (godModeResetBtn){
      godModeResetBtn.disabled = true;
    }
    function getGodModeHint(mode){
      return mode === 'knockout'
        ? t('Assign teams directly into the knockout bracket (opening round).', 'Assign teams directly into the knockout bracket (opening round).')
        : t('Drag picked teams into custom groups to mirror real tournaments.', 'Drag picked teams into custom groups to mirror real tournaments.');
    }
    function setGodModeMode(mode){
      const nextMode = mode === 'knockout' ? 'knockout' : 'groups';
      const prevMode = godModeState.mode;
      godModeState.mode = nextMode;
      if (prevMode !== nextMode){
        godModeState.initialized = false;
      }
      if (godModeTypeGroups){
        godModeTypeGroups.checked = nextMode === 'groups';
      }
      if (godModeTypeKnockout){
        godModeTypeKnockout.checked = nextMode === 'knockout';
      }
      if (godModeToggleHint){
        godModeToggleHint.textContent = getGodModeHint(nextMode);
      }
      renderGodModeBoard();
      syncGodModeAvailability();
    }

    function isGroupsFormat(){
      return formatEl && formatEl.value === 'groups_knockout';
    }

    function getGodModeMode(){
      return godModeState.mode || 'groups';
    }

    function getGroupSizeLimit(){
      if (!groupSizeEl) return 4;
      const value = parseInt(groupSizeEl.value, 10);
      return Math.max(3, Number.isFinite(value) ? value : 4);
    }

    function isGodModeActive(){
      if (!godModeState.enabled) return false;
      const currentMode = getGodModeMode();
      if (currentMode === 'groups'){
        return isGroupsFormat();
      }
      return true;
    }

    function pruneGodModeAssignments(){
      const allowed = new Set(selected.map(team=>team.name));
      godModeState.pool = godModeState.pool.filter(name=>allowed.has(name));
      GOD_MODE_LABELS.forEach(label=>{
        godModeState.groups[label] = godModeState.groups[label].filter(name=>allowed.has(name));
      });
      Object.keys(godModeState.bracket).forEach(round=>{
        godModeState.bracket[round] = (godModeState.bracket[round] || []).filter(match=>{
          if (!match) return false;
          if (match.home && !allowed.has(match.home)){
            match.home = '';
          }
          if (match.away && !allowed.has(match.away)){
            match.away = '';
          }
          return true;
        });
      });
    }

    function resetGodModeAssignments(){
      godModeState.pool = selected.map(team=>team.name);
      GOD_MODE_LABELS.forEach(label=>{
        godModeState.groups[label] = [];
      });
      godModeState.bracket = {};
      ensureBracketStructure();
      godModeState.initialized = true;
    }

    function getKnockoutRoundSequence(teamCount){
      const bracketSize = nextPowerOfTwo(Math.max(2, teamCount || 0));
      const roundsNeeded = Math.max(1, Math.round(Math.log2(bracketSize)));
      const subset = ROUND_LABELS.slice(0, roundsNeeded).reverse();
      return subset;
    }

    function ensureBracketStructure(){
      const teams = Math.max(2, selected.length);
      const sequence = getKnockoutRoundSequence(teams);
      const bracketSize = nextPowerOfTwo(teams);
      sequence.forEach((label, idx)=>{
        if (!godModeState.bracket[label]){
          const divisor = Math.pow(2, idx + 1);
          const matchCount = Math.max(1, Math.floor(bracketSize / divisor));
          godModeState.bracket[label] = Array.from({ length: matchCount }, ()=>({ home:'', away:'' }));
        } else {
          const divisor = Math.pow(2, idx + 1);
          const matchCount = Math.max(1, Math.floor(bracketSize / divisor));
          if (godModeState.bracket[label].length !== matchCount){
            godModeState.bracket[label] = Array.from({ length: matchCount }, ()=>({ home:'', away:'' }));
          }
        }
      });
      Object.keys(godModeState.bracket).forEach(key=>{
        if (!sequence.includes(key)){
          delete godModeState.bracket[key];
        }
      });
    }

    function ensureGodModeInitialized(){
      if (!godModeState.initialized){
        resetGodModeAssignments();
      } else {
        pruneGodModeAssignments();
        ensureBracketStructure();
        selected.forEach(team=>{
          if (!godModeState.pool.includes(team.name) && !isTeamPlaced(team.name)){
            godModeState.pool.push(team.name);
          }
        });
      }
    }

    function isTeamPlaced(teamName){
      if (!teamName) return false;
      if (GOD_MODE_LABELS.some(label=>godModeState.groups[label].includes(teamName))){
        return true;
      }
      return Object.values(godModeState.bracket || {}).some(matches=>{
        return Array.isArray(matches) && matches.some(match=>{
          if (!match) return false;
          return match.home === teamName || match.away === teamName;
        });
      });
    }

    function addTeamToGodModePool(teamName){
      if (!teamName) return;
      if (godModeState.pool.includes(teamName)) return;
      if (!isTeamPlaced(teamName)){
        godModeState.pool.push(teamName);
      }
    }

    function removeTeamFromGodMode(teamName){
      if (!teamName) return;
      godModeState.pool = godModeState.pool.filter(name=>name !== teamName);
      GOD_MODE_LABELS.forEach(label=>{
        const bucket = godModeState.groups[label];
        const idx = bucket.indexOf(teamName);
        if (idx !== -1){
          bucket.splice(idx, 1);
        }
      });
      Object.keys(godModeState.bracket).forEach(round=>{
        (godModeState.bracket[round] || []).forEach(match=>{
          if (!match) return;
          if (match.home === teamName){
            match.home = '';
          }
          if (match.away === teamName){
            match.away = '';
          }
        });
      });
    }

    function moveTeamToTarget(teamName, target){
      if (!teamName) return;
      removeTeamFromGodMode(teamName);
      if (target === 'pool'){
        godModeState.pool.push(teamName);
      } else if (godModeState.groups[target]){
        const limit = getGroupSizeLimit();
        if (godModeState.groups[target].length >= limit){
          alert(`Group ${target} is already full (limit ${limit}).`);
          godModeState.pool.push(teamName);
        } else {
          godModeState.groups[target].push(teamName);
        }
      }
      renderGodModeBoard();
    }

    function assignTeamToMatch(roundLabel, matchIndex, slot, teamName){
      if (!roundLabel || typeof matchIndex !== 'number' || !slot) return;
      const matches = godModeState.bracket[roundLabel];
      if (!matches || !matches[matchIndex]) return;
      const previous = matches[matchIndex][slot];
      if (previous && previous === teamName){
        return;
      }
      removeTeamFromGodMode(teamName);
      if (previous){
        addTeamToGodModePool(previous);
      }
      matches[matchIndex][slot] = teamName;
      renderGodModeBoard();
    }

    function getTeamMeta(teamName){
      return selected.find(team=>team.name === teamName);
    }

    function createGodModeCard(teamName){
      const card = document.createElement('div');
      card.className = 'god-mode-card';
      card.draggable = true;
      card.dataset.teamName = teamName;
      const meta = getTeamMeta(teamName) || {};
      const label = displayTeamName(teamName);
      const rating = meta.rating ? `Rating ${meta.rating}` : (meta.nation ? formatNationLabel(meta.nation) : '');
      card.innerHTML = `<span>${label}</span><span>${rating || ''}</span>`;
      card.addEventListener('dragstart', evt=>{
        draggingTeam = teamName;
        evt.dataTransfer.effectAllowed = 'move';
        evt.dataTransfer.setData('text/plain', teamName);
      });
      card.addEventListener('dragend', ()=>{
        draggingTeam = null;
      });
      return card;
    }

    function attachDropZone(el, target){
      if (!el) return;
      const key = typeof target === 'string' ? target : JSON.stringify(target);
      if (el.dataset.godDropBound === key){
        return;
      }
      el.dataset.godDropBound = key;
      el.addEventListener('dragover', evt=>{
        if (!draggingTeam) return;
        evt.preventDefault();
        el.classList.add('drag-over');
      });
      el.addEventListener('dragleave', ()=>{
        el.classList.remove('drag-over');
      });
      el.addEventListener('drop', evt=>{
        const data = draggingTeam || evt.dataTransfer.getData('text/plain');
        draggingTeam = null;
        el.classList.remove('drag-over');
        if (!data) return;
        if (typeof target === 'string'){
          moveTeamToTarget(data, target);
        } else if (target && target.kind === 'match'){
          assignTeamToMatch(target.round, target.matchIndex, target.slot, data);
        }
      });
    }

    function updateGodModeStatus(){
      if (!godModeStatusEl){
        return;
      }
      const mode = getGodModeMode();
      if (godModeToggleHint){
        godModeToggleHint.textContent = getGodModeHint(mode);
      }
      if (!isGodModeActive()){
        godModeStatusEl.textContent = mode === 'knockout'
          ? 'Enable God Mode to manually assign the knockout bracket.'
          : 'Enable God Mode (Groups + Knockout) to manually arrange teams.';
        return;
      }
      if (mode === 'knockout'){
        const sequence = getKnockoutRoundSequence(selected.length);
        const firstRound = sequence[0];
        const matches = godModeState.bracket[firstRound] || [];
        const totalSlots = matches.length * 2;
        const filledSlots = matches.reduce((sum, match)=>sum + (match.home ? 1 : 0) + (match.away ? 1 : 0), 0);
        godModeStatusEl.textContent = `${filledSlots}/${totalSlots} knockout slots assigned for ${firstRound}.`;
        return;
      }
      const total = selected.length;
      const remaining = godModeState.pool.length;
      const assigned = Math.max(0, total - remaining);
      godModeStatusEl.textContent = `${assigned}/${total} teams assigned • Group size limit ${getGroupSizeLimit()}`;
    }

    function renderGodModeBoard(){
      if (!godModeWrap) return;
      const active = isGodModeActive();
      godModeWrap.classList.toggle('hidden', !active);
      if (!active){
        updateGodModeStatus();
        updateChipAssignmentFlags('clear');
        return;
      }
      ensureGodModeInitialized();
      updateGodModeStatus();
      if (getGodModeMode() === 'knockout'){
        renderKnockoutBoard();
      } else {
        renderGroupBoard();
      }
      if (godModeResetBtn){
        godModeResetBtn.disabled = false;
      }
    }

    function renderPoolSection(){
      if (!godModePoolEl) return;
      godModePoolEl.innerHTML = '';
      if (!selected.length){
        const empty = document.createElement('p');
        empty.className = 'muted small';
        empty.textContent = 'Add teams to start building the bracket.';
        godModePoolEl.appendChild(empty);
      } else if (!godModeState.pool.length){
        const empty = document.createElement('p');
        empty.className = 'muted small';
        empty.textContent = 'All teams assigned.';
        godModePoolEl.appendChild(empty);
      } else {
        godModeState.pool.forEach(name=>{
          godModePoolEl.appendChild(createGodModeCard(name));
        });
      }
      attachDropZone(godModePoolEl, 'pool');
    }

    function renderGroupBoard(){
      renderPoolSection();
      if (!godModeGroupsEl) return;
      godModeGroupsEl.innerHTML = '';
      GOD_MODE_LABELS.forEach(label=>{
        const column = document.createElement('div');
        column.className = 'god-mode-column';
        const head = document.createElement('div');
        head.className = 'god-mode-column-head';
        const count = godModeState.groups[label].length;
        head.innerHTML = `<span>Group ${label}</span><span class="muted small">${count}/${getGroupSizeLimit()}</span>`;
        column.appendChild(head);
        const list = document.createElement('div');
        list.className = 'god-mode-list';
        godModeState.groups[label].forEach(name=>{
          list.appendChild(createGodModeCard(name));
        });
        column.appendChild(list);
        attachDropZone(list, label);
        godModeGroupsEl.appendChild(column);
      });
      updateChipAssignmentFlags();
    }

    function renderKnockoutBoard(){
      renderPoolSection();
      if (!godModeGroupsEl) return;
      ensureBracketStructure();
      const sequence = getKnockoutRoundSequence(selected.length);
      const firstRound = sequence[0];
      const matches = godModeState.bracket[firstRound] || [];
      godModeGroupsEl.innerHTML = '';
      if (!matches.length){
        const msg = document.createElement('p');
        msg.className = 'muted small';
        msg.textContent = 'Add more teams to unlock knockout slots.';
        godModeGroupsEl.appendChild(msg);
        return;
      }
      const wrapper = document.createElement('div');
      wrapper.className = 'knockout-board';
      matches.forEach((match, idx)=>{
        const matchCard = document.createElement('div');
        matchCard.className = 'knockout-match';
        const head = document.createElement('div');
        head.className = 'god-mode-column-head';
        head.textContent = `${firstRound} • Match ${idx + 1}`;
        matchCard.appendChild(head);
        const slots = document.createElement('div');
        slots.className = 'bracket-edit-slots';
        slots.appendChild(createKnockoutSlot(firstRound, idx, 'home', match.home));
        slots.appendChild(createKnockoutSlot(firstRound, idx, 'away', match.away));
        matchCard.appendChild(slots);
        wrapper.appendChild(matchCard);
      });
      godModeGroupsEl.appendChild(wrapper);
      updateChipAssignmentFlags();
    }

    function createKnockoutSlot(roundLabel, matchIndex, slot, value){
      const slotEl = document.createElement('div');
      slotEl.className = 'god-mode-slot';
      slotEl.dataset.round = roundLabel;
      slotEl.dataset.matchIndex = matchIndex;
      slotEl.dataset.slot = slot;
      if (value){
        slotEl.classList.remove('empty');
        const card = createGodModeCard(value);
        slotEl.appendChild(card);
        const clearBtn = document.createElement('button');
        clearBtn.type = 'button';
        clearBtn.className = 'slot-clear';
        clearBtn.setAttribute('aria-label', 'Remove team');
        clearBtn.textContent = '×';
        clearBtn.addEventListener('click', evt=>{
          evt.stopPropagation();
          removeTeamFromGodMode(value);
          addTeamToGodModePool(value);
          renderGodModeBoard();
        });
        slotEl.appendChild(clearBtn);
      } else {
        slotEl.classList.add('empty');
        const placeholder = document.createElement('span');
        placeholder.className = 'muted small';
        placeholder.textContent = 'Drop team here';
        slotEl.appendChild(placeholder);
      }
      attachDropZone(slotEl, { kind:'match', round: roundLabel, matchIndex, slot });
      return slotEl;
    }

    function updateChipAssignmentFlags(forceState){
      const chips = typeof document !== 'undefined'
        ? document.querySelectorAll('.chip-team')
        : [];
      if (!chips.length) return;
      const showFlags = isGodModeActive();
      chips.forEach(chip=>{
        const flag = chip.querySelector('[data-chip-flag]');
        if (flag){
          flag.classList.toggle('hidden', !showFlags);
        }
        if (!showFlags){
          chip.classList.remove('is-assigned');
          if (flag){
            flag.classList.remove('assigned');
            flag.textContent = 'Needs slot';
          }
          return;
        }
        const teamName = chip.dataset.teamName;
        const exists = selected.some(t=>t.name === teamName);
        const assigned = forceState === 'clear'
          ? false
          : (exists && isTeamPlaced(teamName));
        chip.classList.toggle('is-assigned', assigned);
        if (flag){
          flag.textContent = assigned ? 'Selected' : 'Needs slot';
          flag.classList.toggle('assigned', assigned);
        }
      });
    }

    function syncGodModeVisibility(){
      if (!godModeWrap) return;
      if (!isGodModeActive()){
        godModeWrap.classList.add('hidden');
        updateGodModeStatus();
        updateChipAssignmentFlags('clear');
        if (godModeResetBtn){
          godModeResetBtn.disabled = true;
        }
        return;
      }
      renderGodModeBoard();
    }

    function syncGodModeAvailability(){
      if (!godModeToggle) return;
      const premium = userIsPremium();
      if (!premium){
        godModeToggle.checked = false;
        godModeState.enabled = false;
        godModeToggle.disabled = true;
        godModeToggle.setAttribute('disabled', 'disabled');
        if (godModeTypeGroups){
          godModeTypeGroups.disabled = true;
        }
        if (godModeTypeKnockout){
          godModeTypeKnockout.disabled = true;
        }
        if (godModeToggleHint){
          godModeToggleHint.textContent = 'Upgrade to Premium for God Mode (manual groups + bracket control).';
        }
        if (godModeResetBtn){
          godModeResetBtn.disabled = true;
        }
        syncGodModeVisibility();
        return;
      }
      if (godModeTypeGroups){
        godModeTypeGroups.removeAttribute('disabled');
      }
      if (godModeTypeKnockout){
        godModeTypeKnockout.removeAttribute('disabled');
      }
      const mode = getGodModeMode();
      const groupsAvailable = isGroupsFormat();
      const modeSupported = (mode === 'groups' && groupsAvailable) || (mode === 'knockout');
      if (mode === 'groups' && !groupsAvailable){
        setGodModeMode('knockout');
        return;
      }
      if (modeSupported){
        godModeToggle.disabled = false;
        godModeToggle.removeAttribute('disabled');
      } else {
        godModeToggle.disabled = true;
        godModeToggle.setAttribute('disabled', 'disabled');
      }
      if (!modeSupported){
        godModeToggle.checked = false;
        godModeState.enabled = false;
      }
      syncGodModeVisibility();
    }
    if (!nameEl || !selectedWrap || !createBtn) return;

    function getCupTeamLimit(){
      const user = MS.getCurrentUser ? MS.getCurrentUser() : null;
      const caps = getPlanCaps(user || { userType:'guest' });
      const capVal = caps && typeof caps.maxCupTeams === 'number' ? caps.maxCupTeams : null;
      if (capVal === Infinity) return Infinity;
      if (capVal && capVal > 0) return capVal;
      return 8; // guest/free fallback
    }

    function addTeam(t){
      if (selected.find(x=>x.name === t.name)) return;
      const teamKind = getTeamKind(t);
      if (selectedKind && selectedKind !== teamKind){
        const activeLabel = describeTeamKind(selectedKind);
        const blockedLabel = describeTeamKind(teamKind);
        alert(`You can't mix ${activeLabel} and ${blockedLabel} in the same cup. Remove the existing ${activeLabel} to add ${blockedLabel}.`);
        return;
      }
      const limit = getCupTeamLimit();
      const userType = (MS.getCurrentUser && MS.getCurrentUser() && MS.getCurrentUser().userType) || 'guest';
      if (Number.isFinite(limit) && selected.length >= limit){
        promptTeamLimit('cup', limit, userType);
        return;
      }
      const clone = Object.assign({}, t);
      selected.push(clone);
      if (!selectedKind){
        selectedKind = teamKind;
      }
      ensureTeamChip(selectedWrap, clone, ()=>{
        selected = selected.filter(x=>x.name !== clone.name);
        removeTeamFromGodMode(clone.name);
        resetSelectedKind();
        renderGodModeBoard();
      }, { showAssignmentFlag: true });
      updateChipAssignmentFlags();
      if (isGodModeActive()){
        ensureGodModeInitialized();
        addTeamToGodModePool(clone.name);
        renderGodModeBoard();
      }
    }

    function openTeamPicker(){
      const launch = ()=>{
        if (!MS.openTeamPicker) return;
        MS.openTeamPicker({
          addedTeams: selected.map(team=>team.name),
          onDone:(clubName)=>{
            const team = resolveTeamByName(clubName);
            if (team){
              addTeam(team);
            }
          }
        });
      };
      if (teamsPromise){
        teamsPromise.finally(launch);
      } else {
        launch();
      }
    }

    teamsPromise = MS.loadAllTeams().then((teams)=>{
      const allTeams = refreshTeamIndex(teams);
      applyClubPickerData(allTeams);
      return allTeams;
    }).catch(()=>{
      const allTeams = refreshTeamIndex([]);
      applyClubPickerData(allTeams);
      return allTeams;
    });

    if (pickerBtn){
      pickerBtn.addEventListener('click', openTeamPicker);
    }
    if (typeof window !== 'undefined'){
      window.addEventListener('ms:user-updated', syncGodModeAvailability);
    }

    if (godModeTypeGroups){
      godModeTypeGroups.addEventListener('change', ()=>{
        if (godModeTypeGroups.checked){
          setGodModeMode('groups');
        }
      });
    }
    if (godModeTypeKnockout){
      godModeTypeKnockout.addEventListener('change', ()=>{
        if (godModeTypeKnockout.checked){
          setGodModeMode('knockout');
        }
      });
    }

    setGodModeMode(godModeState.mode);

    if (godModeToggle){
      godModeToggle.addEventListener('change', ()=>{
        godModeState.enabled = !!godModeToggle.checked;
        if (godModeState.enabled){
          ensureGodModeInitialized();
        }
        syncGodModeVisibility();
      });
    }

    if (godModeResetBtn){
      godModeResetBtn.addEventListener('click', ()=>{
        resetGodModeAssignments();
        renderGodModeBoard();
      });
    }

    function updateQualifierOptions(){
      if (!groupSizeEl || !groupQualifiersEl) return;
      const size = Math.max(1, parseInt(groupSizeEl.value, 10) || 4);
      const current = parseInt(groupQualifiersEl.value, 10) || 2;
      groupQualifiersEl.innerHTML = '';
      for (let i = 1; i <= size; i++){
        const opt = document.createElement('option');
        opt.value = i;
        opt.textContent = `Top ${i} advance`;
        if (i === Math.min(current, size)){
          opt.selected = true;
        }
        groupQualifiersEl.appendChild(opt);
      }
    }

    function syncGroupSettings(){
      if (!groupSettingsWrap) return;
      const show = formatEl.value === 'groups_knockout';
      groupSettingsWrap.classList.toggle('hidden', !show);
      if (show){
        updateQualifierOptions();
      }
      if (godModeTypeGroups){
        godModeTypeGroups.disabled = !show;
      }
      if (!show && getGodModeMode() === 'groups'){
        setGodModeMode('knockout');
      }
      syncGodModeAvailability();
    }

    function buildManualGroupsPayload(){
      if (!isGodModeActive() || getGodModeMode() !== 'groups'){
        return null;
      }
      ensureGodModeInitialized();
      pruneGodModeAssignments();
      if (!selected.length){
        alert('Add teams before using God Mode.');
        return null;
      }
      if (godModeState.pool.length){
        alert('Assign all teams to a group or disable God Mode before creating the cup.');
        return null;
      }
      const limit = getGroupSizeLimit();
      const payload = [];
      const seen = new Set();
      for (const label of GOD_MODE_LABELS){
        const teams = godModeState.groups[label];
        if (!teams || !teams.length) continue;
        if (teams.length > limit){
          alert(`Group ${label} exceeds the ${limit}-team limit.`);
          return null;
        }
        for (const name of teams){
          if (seen.has(name)){
            alert(`${displayTeamName(name)} is assigned more than once. Please fix the board.`);
            return null;
          }
          seen.add(name);
        }
        payload.push({ label: `Group ${label}`, teams: teams.slice() });
      }
      if (!payload.length){
        alert('God Mode is enabled, but no teams were assigned to groups.');
        return null;
      }
      if (seen.size !== selected.length){
        alert('Every selected team must be assigned to exactly one group.');
        return null;
      }
      return payload;
    }

    function buildManualKnockoutPayload(){
      if (!isGodModeActive() || getGodModeMode() !== 'knockout'){
        return null;
      }
      ensureGodModeInitialized();
      pruneGodModeAssignments();
      if (!selected.length){
        alert('Add teams before using God Mode.');
        return null;
      }
      if (godModeState.pool.length){
        alert('Assign all teams to knockout slots or disable God Mode before creating the cup.');
        return null;
      }
      const sequence = getKnockoutRoundSequence(selected.length);
      const firstRound = sequence[0];
      const matches = godModeState.bracket[firstRound] || [];
      if (!matches.length){
        alert('No knockout matches available to configure.');
        return null;
      }
      let valid = true;
      const payload = matches.map((match, idx)=>{
        const home = match.home || '';
        const away = match.away || '';
        if (!home && !away){
          alert(`Match ${idx + 1} in ${firstRound} is empty. Assign at least one team.`);
          valid = false;
        }
        if (home && away && home === away){
          alert(`Match ${idx + 1} in ${firstRound} uses the same team twice.`);
          valid = false;
        }
        return { home, away };
      });
      if (!valid){
        return null;
      }
      return payload;
    }

    if (groupSizeEl){
      groupSizeEl.addEventListener('change', ()=>{
        updateQualifierOptions();
        renderGodModeBoard();
      });
    }
    if (formatEl){
      formatEl.addEventListener('change', syncGroupSettings);
    }
    syncGroupSettings();
    syncGodModeVisibility();

    createBtn.addEventListener('click', (e)=>{
      e.preventDefault();
      const currentUser = MS.getCurrentUser ? MS.getCurrentUser() : null;
      const workingUser = currentUser || { userType:'guest', createdCups:[], createdLeagues:[], matchHistory:[] };
      const isGuest = !currentUser || workingUser.userType === 'guest';
      if (window.SFSAnalytics && typeof window.SFSAnalytics.recordStat === 'function'){
        window.SFSAnalytics.recordStat('cups_created');
      }
      const usage = currentUser ? MS.getWeeklyUsage(currentUser) : null;
      const planCaps = getPlanCaps(workingUser);
      const capVal = planCaps && typeof planCaps.maxCupTeams === 'number' ? planCaps.maxCupTeams : null;
      const maxTeams = (capVal && capVal > 0) || capVal === Infinity
        ? capVal
        : (workingUser.userType === 'premium' ? 64 : 8);

      if (currentUser && handleWeeklyLimit('cup', usage)){
        return;
      }
      if (selected.length < 4){ alert('Add at least 4 teams'); return; }
      if (selected.length > maxTeams){ alert(`Too many teams (max ${maxTeams})`); return; }

      const isGroupFormat = formatEl.value === 'groups_knockout';
      const groupSize = isGroupFormat && groupSizeEl ? Math.max(3, parseInt(groupSizeEl.value, 10) || 4) : null;
      const groupQualifiers = isGroupFormat && groupQualifiersEl
        ? Math.min(Math.max(1, parseInt(groupQualifiersEl.value, 10) || 2), groupSize || 4)
        : null;

      const detailedTeams = selected.map(t=>{
      const assets = getPersistentTeamAssets(t);
      const logo = assets.logo;
      const kitImage = assets.kit;
        return {
          name: t.name,
          rating: t.rating,
          nation: t.nation,
          logo,
          kit: kitImage
        };
      });

      let manualGroups = null;
      let manualBracket = null;
      if (isGodModeActive()){
        if (getGodModeMode() === 'groups' && isGroupFormat){
          manualGroups = buildManualGroupsPayload();
          if (!manualGroups){
            return;
          }
        }
        if (getGodModeMode() === 'knockout' && !isGroupFormat){
          manualBracket = buildManualKnockoutPayload();
          if (!manualBracket){
            return;
          }
        }
      }

      const homeAwayMode = twoLeggedEl && twoLeggedEl.value === 'home_away';

      const payload = {
        name: nameEl.value || 'My Cup',
        format: formatEl.value,
        twoLegged: homeAwayMode,
        homeAndAway: homeAwayMode,
        groupSize,
        groupQualifiers,
        teams: detailedTeams,
        manualGroups,
        manualBracket
      };

      const hasCompetitionsModule = currentUser && MS.competitions && typeof MS.competitions.createCup === 'function';
      let createdCup = null;
      if (hasCompetitionsModule){
        try{
          createdCup = MS.competitions.createCup(payload);
        }catch(err){
          alert((err && err.message) ? err.message : 'Unable to save cup. Please try again.');
          return;
        }
      } else {
        if (currentUser){ MS.incrementWeekly(currentUser, 'cup'); }
        let teamsPrepared = detailedTeams;
        if (MS.attachAssetsToTeams){
          teamsPrepared = MS.attachAssetsToTeams(detailedTeams);
        }
        const storedTeams = teamsPrepared.map(t=>({
          name: t.name,
          rating: t.rating,
          nation: t.nation,
          logo: stripDataUri(t.logo),
          kit: stripDataUri(t.kit)
        }));
        const legacyCup = {
          id: 'cup_' + Math.random().toString(36).slice(2,9),
          name: payload.name,
          format: payload.format,
          homeAndAway: payload.homeAndAway,
          twoLegged: payload.twoLegged,
          groupSize: payload.groupSize,
          groupQualifiers: payload.groupQualifiers,
          manualGroups: payload.manualGroups || null,
          manualBracket: payload.manualBracket || null,
          teams: storedTeams,
          createdAt: Date.now(),
          fixtures: MS.generateCupFixtures
            ? MS.generateCupFixtures(teamsPrepared, {
                twoLegged: payload.twoLegged,
                homeAndAway: payload.homeAndAway,
                format: payload.format,
                groupSize: payload.groupSize,
                groupQualifiers: payload.groupQualifiers,
                manualGroups: payload.manualGroups || null,
                manualBracket: payload.manualBracket || null
              })
            : []
        };
        pruneFixtureMedia(legacyCup.fixtures);
        workingUser.createdCups = workingUser.createdCups || [];
        workingUser.createdCups.push(legacyCup);
        if (MS.saveUser(workingUser)){
          createdCup = legacyCup;
        } else {
          workingUser.createdCups.pop();
        }
      }

      if (!createdCup){
        alert('Unable to save cup. Please try again.');
        return;
      }
      if (!currentUser && workingUser){
        workingUser.createdCups = workingUser.createdCups || [];
        if (!workingUser.createdCups.find(c=>c && c.id === createdCup.id)){
          workingUser.createdCups.push(createdCup);
        }
        MS.saveUser(workingUser);
      }
      if (MS.rememberLastCupSelection){
        MS.rememberLastCupSelection(createdCup.id);
      }
      alert('Cup created and saved to your account!');
      window.location.href = 'cup.html?auto=cup-fixtures';
    });
  }

  // ---------- LEAGUE ----------
  MS.initLeagueCreator = function(u){
    const nameEl = document.getElementById('leagueName');
    const selectedWrap = document.getElementById('selectedLeagueTeams');
    const pickerBtn = document.getElementById('leagueTeamPickerBtn');
    const seasonTypeEl = document.getElementById('seasonType');
    const createBtn = document.getElementById('createLeagueBtn');

    let selected = [];
    let selectedKind = null;
    let teamIndex = new Map();
    let teamsPromise = null;

    function refreshTeamIndex(list){
      const teams = Array.isArray(list) ? list.filter(Boolean) : [];
      teamIndex = buildTeamIndex(teams);
      return teams;
    }

    function resolveTeamByName(name){
      if (!name) return null;
      return teamIndex.get(normalizeTeamKeyLocal(name))
        || (MS.getTeamByName ? MS.getTeamByName(name) : null);
    }

    function resetSelectedKind(){
      if (!selected.length){
        selectedKind = null;
        return;
      }
      selectedKind = getTeamKind(selected[0]);
    }

    function getLeagueTeamLimit(){
      const user = MS.getCurrentUser ? MS.getCurrentUser() : null;
      const caps = getPlanCaps(user || { userType:'guest' });
      const capVal = caps && typeof caps.maxLeagueTeams === 'number' ? caps.maxLeagueTeams : null;
      if (capVal && capVal > 0) return capVal;
      if (capVal === Infinity) return Infinity;
      return 20;
    }

    function addTeam(t){
      if (selected.find(x=>x.name === t.name)) return;
      const teamKind = getTeamKind(t);
      if (selectedKind && selectedKind !== teamKind){
        const activeLabel = describeTeamKind(selectedKind);
        const blockedLabel = describeTeamKind(teamKind);
        alert(`You can't mix ${activeLabel} and ${blockedLabel} in the same league. Remove the existing ${activeLabel} to add ${blockedLabel}.`);
        return;
      }
      const limit = getLeagueTeamLimit();
      const userType = (MS.getCurrentUser && MS.getCurrentUser() && MS.getCurrentUser().userType) || 'guest';
      if (Number.isFinite(limit) && selected.length >= limit){
        promptTeamLimit('league', limit, userType);
        return;
      }
      selected.push(t);
      if (!selectedKind){
        selectedKind = teamKind;
      }
      ensureTeamChip(selectedWrap, t, ()=>{
        selected = selected.filter(x=>x.name !== t.name);
        resetSelectedKind();
      });
    }

    function openTeamPicker(){
      const launch = ()=>{
        if (!MS.openTeamPicker) return;
        MS.openTeamPicker({
          addedTeams: selected.map(team=>team.name),
          onDone:(clubName)=>{
            const team = resolveTeamByName(clubName);
            if (team){
              addTeam(team);
            }
          }
        });
      };
      if (teamsPromise){
        teamsPromise.finally(launch);
      } else {
        launch();
      }
    }

    teamsPromise = MS.loadAllTeams().then((teams)=>{
      const allTeams = refreshTeamIndex(teams);
      applyClubPickerData(allTeams);
      return allTeams;
    }).catch(()=>{
      const allTeams = refreshTeamIndex([]);
      applyClubPickerData(allTeams);
      return allTeams;
    });

    if (pickerBtn){
      pickerBtn.addEventListener('click', openTeamPicker);
    }
    if (typeof window !== 'undefined'){
      // No extra team-list listener to avoid recursive loadAllTeams triggers.
    }

    createBtn.addEventListener('click', (e)=>{
      e.preventDefault();
      const currentUser = MS.getCurrentUser ? MS.getCurrentUser() : null;
      const workingUser = currentUser || { userType:'guest', createdLeagues:[], createdCups:[], matchHistory:[] };
      const isGuest = !currentUser || workingUser.userType === 'guest';
      const usage = currentUser ? MS.getWeeklyUsage(currentUser) : null;
      const planCaps = getPlanCaps(workingUser);
      const capVal = planCaps && typeof planCaps.maxLeagueTeams === 'number' ? planCaps.maxLeagueTeams : null;
      const planMaxTeams = (capVal && capVal > 0) || capVal === Infinity ? capVal : 20;
      const maxTeams = planMaxTeams;

      // Allow creation even if weekly limits would otherwise block; sims stay gated elsewhere.
      if (selected.length < 4){ alert('Add at least 4 teams'); return; }
      if (selected.length > maxTeams){ alert(`Too many teams (max ${maxTeams})`); return; }

      const detailedLeagueTeams = selected.map(t=>{
      const assets = getPersistentTeamAssets(t);
      const logo = assets.logo;
      const kitImage = assets.kit;
        return {
          name: t.name,
          rating: t.rating,
          nation: t.nation,
          color: t.color || '#8888ff',
          logo,
          kit: kitImage
        };
      });

      const payload = {
        name: nameEl.value || 'My League',
        type: seasonTypeEl.value,
        teams: detailedLeagueTeams
      };

      const persistCreatedLeague = (userObj, leagueObj)=>{
        if (!userObj || !leagueObj) return;
        userObj.createdLeagues = Array.isArray(userObj.createdLeagues) ? userObj.createdLeagues : [];
        const exists = userObj.createdLeagues.some(l=>l && l.id === leagueObj.id);
        if (!exists){
          userObj.createdLeagues.push(leagueObj);
        }
        if (typeof MS.saveUser === 'function'){
          MS.saveUser(userObj);
        }
      };

      const hasLeagueModule = currentUser && MS.competitions && typeof MS.competitions.createLeague === 'function';
      let createdLeague = null;
      if (hasLeagueModule){
        try{
          createdLeague = MS.competitions.createLeague(payload);
        }catch(err){
          alert((err && err.message) ? err.message : 'Unable to save league. Please try again.');
          return;
        }
      } else {
        if (currentUser){ MS.incrementWeekly(currentUser, 'league'); }
        let teamsPrepared = detailedLeagueTeams;
        if (MS.attachAssetsToTeams){
          teamsPrepared = MS.attachAssetsToTeams(detailedLeagueTeams);
        }
        const storedTeams = teamsPrepared.map(t=>({
          name: t.name,
          rating: t.rating,
          nation: t.nation,
          color: t.color || '#8888ff',
          logo: stripDataUri(t.logo),
          kit: stripDataUri(t.kit)
        }));
        const legacyLeague = {
          id: 'league_' + Math.random().toString(36).slice(2,9),
          name: payload.name,
          type: payload.type,
          teams: storedTeams,
          createdAt: Date.now(),
          standings: {},
          fixtures: MS.generateLeagueFixtures
            ? MS.generateLeagueFixtures(teamsPrepared, payload.type)
            : []
        };
        pruneFixtureMedia(legacyLeague.fixtures);
        workingUser.createdLeagues = workingUser.createdLeagues || [];
        workingUser.createdLeagues.push(legacyLeague);
        if (MS.saveUser(workingUser)){
          createdLeague = legacyLeague;
        } else {
          workingUser.createdLeagues.pop();
        }
      }

      if (!createdLeague){
        alert('Unable to save league. Please try again.');
        return;
      }
      persistCreatedLeague(currentUser || workingUser, createdLeague);
      if (MS.rememberLastLeagueSelection){
        MS.rememberLastLeagueSelection(createdLeague.id);
      }
      alert('League created and saved to your account!');
      window.location.href = 'league.html?auto=league-fixtures';
    });
  }

})(window.MS);
