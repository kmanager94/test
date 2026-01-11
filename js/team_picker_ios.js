/* ===============================
   TEAM PICKER — iOS STYLE (Global)
   =============================== */
(function(window){
  const MS = window.MS = window.MS || {};
  const PICKER_ID = 'iosPicker';
  const CSS_PATH = 'css/team_picker_ios.css';
  let overlay, colCont, colNat, colClub, btnCancel, btnDone, btnAdd, searchInput, typeToggle, subtitleEl;
  let readyPromise = null;
  let i18nSubscribed = false;

  const state = {
    trees: { clubs: {}, nations: {} },
    selection: {
      clubs: { continent: null, nation: null, club: null },
      nations: { continent: null, nation: null }
    },
    activeType: 'clubs',
    onDone: null,
    searchTerm: '',
    addedTeams: new Set(),
    allowMultiAdd: true
  };

  const normalizeAddedName = (name)=>String(name || '').toLowerCase().trim();

  const t = (key, fallback)=>{
    if (window.MSI18N && typeof window.MSI18N.translate === 'function'){
      return window.MSI18N.translate(key, fallback !== undefined ? fallback : key);
    }
    return fallback !== undefined ? fallback : key;
  };

  const translateLabel = (label)=>{
    const str = label === undefined || label === null ? '' : String(label);
    return t(str, str);
  };

  const translateNationLabel = (label)=>{
    const cleaned = cleanNationLabel(label);
    return translateLabel(cleaned);
  };

  function ensureCss(){
    if (document.querySelector(`link[href*="${CSS_PATH}"]`)) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = CSS_PATH;
    document.head.appendChild(link);
  }

  function cleanNationLabel(label){
    if (!label) return 'Unknown';
    const parts = String(label).split('•');
    return (parts[0] || label).trim() || 'Unknown';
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

  function buildTypeToggle(){
    const wrap = document.createElement('div');
    wrap.className = 'ios-picker-type-toggle';
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', t('Team type', 'Team type'));

    const btnClubs = document.createElement('button');
    btnClubs.type = 'button';
    btnClubs.dataset.type = 'clubs';
    btnClubs.className = 'ios-picker-toggle';
    btnClubs.textContent = t('Clubs', 'Clubs');
    btnClubs.setAttribute('aria-pressed', 'true');

    const btnNations = document.createElement('button');
    btnNations.type = 'button';
    btnNations.dataset.type = 'nations';
    btnNations.className = 'ios-picker-toggle';
    btnNations.textContent = t('Nations', 'Nations');
    btnNations.setAttribute('aria-pressed', 'false');

    wrap.appendChild(btnClubs);
    wrap.appendChild(btnNations);
    return wrap;
  }

  function applyAddedBadge(el, label){
    if (!el) return;
    const key = normalizeAddedName(label || el.dataset.clubName || el.textContent || '');
    const shouldAdd = state.addedTeams && state.addedTeams.has(key);
    let badge = el.querySelector('.ios-picker-check');
    el.classList.toggle('added', !!shouldAdd);
    if (shouldAdd){
      if (!badge){
        badge = document.createElement('span');
        badge.className = 'ios-picker-check';
        badge.textContent = '✓';
        el.insertBefore(badge, el.firstChild);
      }
    } else if (badge){
      badge.remove();
    }
  }

  function cacheDomRefs(){
    overlay = document.getElementById(PICKER_ID);
    colCont = document.getElementById('pickerContinent');
    colNat = document.getElementById('pickerNation');
    colClub = document.getElementById('pickerClub');
    searchInput = document.getElementById('iosPickerSearch');
    btnCancel = document.getElementById('iosPickerCancel');
    btnAdd = document.getElementById('iosPickerAdd');
    btnDone = document.getElementById('iosPickerDone');
    typeToggle = overlay ? overlay.querySelector('.ios-picker-type-toggle') : null;
    subtitleEl = overlay ? overlay.querySelector('.ios-picker-subtitle') : null;
  }

  function buildOverlay(){
    overlay = document.getElementById(PICKER_ID);
    if (!overlay){
      const tpl = document.createElement('div');
      tpl.innerHTML = `
        <div class="ios-picker-overlay" id="${PICKER_ID}" aria-hidden="true" data-picker-type="clubs">
          <div class="ios-picker-sheet">
            <header class="ios-picker-header">
              <button id="iosPickerCancel" class="ios-picker-btn-cancel" type="button">${t('Cancel', 'Cancel')}</button>
              <h3 class="ios-picker-title">${t('Select Team', 'Select Team')}</h3>
              <div class="ios-picker-actions">
                <button id="iosPickerAdd" class="ios-picker-btn-add" type="button">${t('Add Team', 'Add Team')}</button>
                <button id="iosPickerDone" class="ios-picker-btn-done" type="button">${t('Done', 'Done')}</button>
              </div>
            </header>
            <div class="ios-picker-meta">
              <p class="ios-picker-subtitle">${t('Clubs and National Teams', 'Clubs and National Teams')}</p>
              <div class="ios-picker-type-toggle" role="group" aria-label="${t('Team type', 'Team type')}">
                <button class="ios-picker-toggle active" data-type="clubs" type="button" aria-pressed="true">${t('Clubs', 'Clubs')}</button>
                <button class="ios-picker-toggle" data-type="nations" type="button" aria-pressed="false">${t('Nations', 'Nations')}</button>
              </div>
            </div>
            <div class="ios-picker-search">
              <input type="search" id="iosPickerSearch" placeholder="${t('Type team name…', 'Type team name…')}" aria-label="${t('Search team', 'Search team')}">
            </div>
            <div class="ios-picker-columns">
              <div class="ios-picker-column" id="pickerContinent"></div>
              <div class="ios-picker-column" id="pickerNation"></div>
              <div class="ios-picker-column" id="pickerClub"></div>
            </div>
          </div>
        </div>`;
      document.body.appendChild(tpl.firstElementChild);
    }
    cacheDomRefs();
    wireButtons();
    updateTypeUI();
  }

  function ensureMetaSection(){
    if (!overlay) return;
    const sheet = overlay.querySelector('.ios-picker-sheet');
    const search = overlay.querySelector('.ios-picker-search');
    let meta = overlay.querySelector('.ios-picker-meta');
    if (!meta){
      meta = document.createElement('div');
      meta.className = 'ios-picker-meta';
      const subtitle = document.createElement('p');
      subtitle.className = 'ios-picker-subtitle';
      subtitle.textContent = t('Clubs and National Teams', 'Clubs and National Teams');
      meta.appendChild(subtitle);
      meta.appendChild(buildTypeToggle());
      if (sheet){
        if (search){
          sheet.insertBefore(meta, search);
        } else {
          sheet.appendChild(meta);
        }
      }
    } else {
      if (!meta.querySelector('.ios-picker-subtitle')){
        const subtitle = document.createElement('p');
        subtitle.className = 'ios-picker-subtitle';
        subtitle.textContent = t('Clubs and National Teams', 'Clubs and National Teams');
        meta.insertBefore(subtitle, meta.firstChild);
      }
      if (!meta.querySelector('.ios-picker-type-toggle')){
        meta.appendChild(buildTypeToggle());
      }
    }
  }

  function ensureAddButton(){
    if (!overlay) return;
    btnAdd = document.getElementById('iosPickerAdd');
    btnDone = document.getElementById('iosPickerDone');
    if (btnAdd) return;
    const header = overlay.querySelector('.ios-picker-header');
    if (!header || !btnDone) return;
    let actions = overlay.querySelector('.ios-picker-actions');
    if (!actions){
      actions = document.createElement('div');
      actions.className = 'ios-picker-actions';
      if (btnDone.parentElement === header){
        header.replaceChild(actions, btnDone);
        actions.appendChild(btnDone);
      } else {
        header.appendChild(actions);
        actions.appendChild(btnDone);
      }
    }
    const addBtn = document.createElement('button');
    addBtn.id = 'iosPickerAdd';
    addBtn.className = 'ios-picker-btn-add';
    addBtn.type = 'button';
    addBtn.textContent = t('Add Team', 'Add Team');
    actions.insertBefore(addBtn, actions.firstChild);
    btnAdd = addBtn;
  }

  function ensureSearchField(){
    if (searchInput) return;
    if (!overlay) return;
    const sheet = overlay.querySelector('.ios-picker-sheet');
    const cols = overlay.querySelector('.ios-picker-columns');
    const wrap = document.createElement('div');
    wrap.className = 'ios-picker-search';
    const input = document.createElement('input');
    input.type = 'search';
    input.id = 'iosPickerSearch';
    input.placeholder = t('Type team name…', 'Type team name…');
    input.setAttribute('aria-label', t('Search team', 'Search team'));
    wrap.appendChild(input);
    if (sheet && cols){
      sheet.insertBefore(wrap, cols);
    }
    searchInput = input;
  }

  function ensureOverlayReady(){
    if (overlay && colCont && colNat && colClub && overlay.querySelector('.ios-picker-meta')){
      ensureI18nBinding();
      applyPickerTranslations();
      return Promise.resolve();
    }
    if (readyPromise) return readyPromise;
    ensureCss();
    readyPromise = new Promise(resolve=>{
      const create = ()=>{
        if (!document.body){
          document.addEventListener('DOMContentLoaded', create, { once:true });
          return;
        }
        buildOverlay();
        ensureMetaSection();
        ensureSearchField();
        ensureAddButton();
        cacheDomRefs();
        wireButtons();
        updateTypeUI();
        applyPickerTranslations();
        ensureI18nBinding();
        resolve();
      };
      create();
    });
    return readyPromise;
  }

  function getActiveTree(){
    return state.activeType === 'nations' ? state.trees.nations : state.trees.clubs;
  }

  function getSelection(){
    return state.selection[state.activeType];
  }

  function getSelectedTeamName(){
    const sel = getSelection();
    return state.activeType === 'nations' ? (sel.nation || null) : (sel.club || null);
  }

  function updateTypeUI(){
    if (!overlay) return;
    overlay.setAttribute('data-picker-type', state.activeType);
    if (typeToggle){
      Array.from(typeToggle.querySelectorAll('button[data-type]')).forEach(btn=>{
        const active = btn.dataset.type === state.activeType;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        const labelKey = btn.dataset.type === 'nations' ? 'Nations' : 'Clubs';
        btn.textContent = t(labelKey, labelKey);
      });
      typeToggle.setAttribute('aria-label', t('Team type', 'Team type'));
    }
    if (subtitleEl){
      subtitleEl.textContent = t('Clubs and National Teams', 'Clubs and National Teams');
    }
  }

  function rerenderLists(){
    if (!colCont || !colNat) return;
    renderContinents();
    const sel = getSelection();
    renderNations(sel.continent);
    if (state.activeType === 'clubs'){
      renderClubs(sel.continent, sel.nation);
    } else if (colClub){
      clearColumn(colClub);
    }
  }

  function applyPickerTranslations(){
    if (!overlay) return;
    const title = overlay.querySelector('.ios-picker-title');
    if (title){
      title.textContent = t('Select Team', 'Select Team');
    }
    if (btnCancel){
      btnCancel.textContent = t('Cancel', 'Cancel');
    }
    if (btnDone){
      btnDone.textContent = t('Done', 'Done');
    }
    if (btnAdd){
      btnAdd.textContent = t('Add Team', 'Add Team');
    }
    if (subtitleEl){
      subtitleEl.textContent = t('Clubs and National Teams', 'Clubs and National Teams');
    }
    if (typeToggle){
      const clubsBtn = typeToggle.querySelector('button[data-type="clubs"]');
      const nationsBtn = typeToggle.querySelector('button[data-type="nations"]');
      if (clubsBtn) clubsBtn.textContent = t('Clubs', 'Clubs');
      if (nationsBtn) nationsBtn.textContent = t('Nations', 'Nations');
      typeToggle.setAttribute('aria-label', t('Team type', 'Team type'));
    }
    if (searchInput){
      searchInput.placeholder = t('Type team name…', 'Type team name…');
      searchInput.setAttribute('aria-label', t('Search team', 'Search team'));
    }
    rerenderLists();
  }

  function ensureI18nBinding(){
    if (i18nSubscribed) return;
    if (window.MSI18N && typeof window.MSI18N.subscribe === 'function'){
      window.MSI18N.subscribe(applyPickerTranslations);
      i18nSubscribed = true;
      return;
    }
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function'){
      document.addEventListener('msi18n:change', applyPickerTranslations);
      i18nSubscribed = true;
    }
  }

  function setActiveType(type){
    const normalized = type === 'nations' ? 'nations' : 'clubs';
    if (state.activeType === normalized) return;
    state.activeType = normalized;
    resetSearch();
    updateTypeUI();
    autoSelectDefaults();
  }

  function clearColumn(col){
    if (col) col.innerHTML = '';
  }

  function resetSearch(){
    state.searchTerm = '';
    if (searchInput){
      searchInput.value = '';
    }
  }

  function close(){
    if (!overlay) return;
    resetSearch();
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('ios-picker-open');
  }

  function renderContinents(){
    if (!colCont) return;
    const sel = getSelection();
    clearColumn(colCont);
    Object.keys(getActiveTree()).sort().forEach(cont=>{
      const div = document.createElement('div');
      div.className = 'ios-picker-item';
      const label = translateLabel(cont);
      div.innerText = label;
      div.title = label;
      div.onclick = ()=>selectContinent(cont, div);
      if (cont === sel.continent) div.classList.add('selected');
      colCont.appendChild(div);
    });
  }

  function renderNations(cont){
    if (!colNat) return;
    clearColumn(colNat);
    if (state.activeType === 'nations' && colClub){
      clearColumn(colClub);
    }
    const tree = getActiveTree();
    const sel = getSelection();
    const selectedCont = cont || sel.continent;
    const nations = tree[selectedCont] ? Object.keys(tree[selectedCont]).sort() : [];
    const search = state.searchTerm;
    const filtered = search ? nations.filter(n=>{
      const base = n.toLowerCase();
      if (base.includes(search)) return true;
      const translated = translateNationLabel(n).toLowerCase();
      return translated !== base && translated.includes(search);
    }) : nations;
    filtered.forEach(nation=>{
      const div = document.createElement('div');
      div.className = 'ios-picker-item';
      div.dataset.clubName = nation;
      const label = translateNationLabel(nation);
      div.innerText = label;
      div.title = label;
      div.onclick = ()=>selectNation(selectedCont, nation, div);
      if (nation === sel.nation) div.classList.add('selected');
      applyAddedBadge(div, nation);
      colNat.appendChild(div);
    });
  }

  function renderClubs(cont, nation){
    if (!colClub || state.activeType !== 'clubs') return;
    clearColumn(colClub);
    const search = state.searchTerm;
    let clubs = [];
    if (search){
      Object.values(state.trees.clubs).forEach(nations=>{
        Object.values(nations).forEach(clubList=>{
          (clubList || []).forEach(name=>{
            if (name.toLowerCase().includes(search)){
              clubs.push(name);
            }
          });
        });
      });
    } else {
      clubs = (state.trees.clubs[cont] && state.trees.clubs[cont][nation]) ? state.trees.clubs[cont][nation] : [];
    }
    const sel = state.selection.clubs;
    clubs.forEach(clubName=>{
      const div = document.createElement('div');
      div.className = 'ios-picker-item';
      div.dataset.clubName = clubName;
      div.onclick = ()=>selectClub(clubName, div);
      if (clubName === sel.club) div.classList.add('selected');
      applyAddedBadge(div, clubName);
      const label = document.createElement('span');
      label.className = 'ios-picker-label';
      label.textContent = clubName;
      div.appendChild(label);
      colClub.appendChild(div);
    });
  }

  function ensureSelectionDefaults(){
    const tree = getActiveTree();
    const sel = getSelection();
    const continents = Object.keys(tree);
    if (!continents.length) return;
    if (!sel.continent || !tree[sel.continent]){
      sel.continent = continents.sort()[0];
    }
    const contTree = tree[sel.continent] || {};
    const nations = Object.keys(contTree);
    if (state.activeType === 'nations'){
      if (!nations.length){
        sel.nation = null;
        return;
      }
      if (!sel.nation || !contTree[sel.nation]){
        sel.nation = nations.sort()[0];
      }
    } else {
      if (!nations.length){
        sel.nation = null;
        sel.club = null;
        return;
      }
      if (!sel.nation || !contTree[sel.nation]){
        sel.nation = nations.sort()[0];
      }
      const clubs = contTree[sel.nation] || [];
      if (!sel.club || !clubs.includes(sel.club)){
        sel.club = clubs[0] || null;
      }
    }
  }

  function selectContinent(cont, el){
    const sel = getSelection();
    sel.continent = cont;
    sel.nation = null;
    if (state.activeType === 'clubs'){
      sel.club = null;
    }
    if (colCont){
      Array.from(colCont.children).forEach(x=>x.classList.remove('selected'));
    }
    if (el) el.classList.add('selected');
    ensureSelectionDefaults();
    renderNations(sel.continent);
    if (state.activeType === 'clubs'){
      renderClubs(sel.continent, sel.nation);
    }
  }

  function selectNation(cont, nation, el){
    const sel = getSelection();
    sel.continent = cont;
    sel.nation = nation;
    if (colNat){
      Array.from(colNat.children).forEach(x=>x.classList.remove('selected'));
    }
    if (el) el.classList.add('selected');
    if (state.activeType === 'clubs'){
      sel.club = null;
      renderClubs(cont, nation);
    }
  }

  function selectClub(club, el){
    const sel = state.selection.clubs;
    sel.club = club;
    if (colClub){
      Array.from(colClub.children).forEach(x=>x.classList.remove('selected'));
    }
    if (el) el.classList.add('selected');
  }

  function handleSearch(term){
    state.searchTerm = (term || '').toLowerCase().trim();
    const sel = getSelection();
    if (state.activeType === 'nations'){
      renderNations(sel.continent);
    } else {
      const cont = sel.continent || Object.keys(state.trees.clubs)[0];
      const nation = cont ? (sel.nation || Object.keys(state.trees.clubs[cont] || {})[0]) : null;
      renderClubs(cont, nation);
    }
  }

  function autoSelectDefaults(){
    if (!colCont || !colNat || !colClub) return;
    ensureSelectionDefaults();
    renderContinents();
    const sel = getSelection();
    renderNations(sel.continent);
    if (state.activeType === 'clubs'){
      renderClubs(sel.continent, sel.nation);
    } else {
      clearColumn(colClub);
    }
  }

  function setData(clubsTree, nationsTree){
    let clubs = {};
    let nations = {};
    if (arguments.length === 1 && clubsTree && typeof clubsTree === 'object' && (clubsTree.clubs || clubsTree.nations)){
      clubs = clubsTree.clubs || {};
      nations = clubsTree.nations || nationsTree || {};
    } else {
      clubs = clubsTree || {};
      nations = nationsTree || {};
    }
    state.trees = { clubs, nations };
    if (!Object.keys(clubs || {}).length && Object.keys(nations || {}).length){
      state.activeType = 'nations';
    } else if (Object.keys(clubs || {}).length){
      state.activeType = 'clubs';
    }
    state.selection = {
      clubs: { continent: null, nation: null, club: null },
      nations: { continent: null, nation: null }
    };
    ensureOverlayReady().then(()=>{
      updateTypeUI();
      autoSelectDefaults();
    });
  }

  function buildTreesFromTeams(teams){
    const clubs = {};
    const nations = {};
    (teams || []).forEach(team=>{
      if (!team || !team.name) return;
      const cont = (team.continent || 'All').trim() || 'All';
      const nationLabel = cleanNationLabel(team.country || team.nation || 'Unknown');
      if (isNationalTeam(team)){
        if (!nations[cont]) nations[cont] = {};
        if (!nations[cont][nationLabel]) nations[cont][nationLabel] = nationLabel;
      } else {
        if (!clubs[cont]) clubs[cont] = {};
        if (!clubs[cont][nationLabel]) clubs[cont][nationLabel] = [];
        clubs[cont][nationLabel].push(team.name);
      }
    });
    Object.keys(clubs).forEach(cont=>{
      Object.keys(clubs[cont]).forEach(nation=>{
        clubs[cont][nation].sort((a,b)=>a.localeCompare(b));
      });
    });
    return { clubs, nations };
  }

  function preselectTeam(target){
    if (!target) return false;
    const needle = String(target).toLowerCase();
    let foundType = null;
    Object.entries(state.trees.clubs || {}).some(([cont, nations])=>{
      return Object.entries(nations || {}).some(([nation, clubs])=>{
        const match = (clubs || []).find(c=>String(c).toLowerCase() === needle);
        if (match){
          state.selection.clubs = { continent: cont, nation, club: match };
          foundType = 'clubs';
          return true;
        }
        return false;
      });
    });
    if (foundType){
      state.activeType = foundType;
      return true;
    }
    Object.entries(state.trees.nations || {}).some(([cont, nations])=>{
      return Object.keys(nations || {}).some(nation=>{
        if (String(nation).toLowerCase() === needle){
          state.selection.nations = { continent: cont, nation };
          foundType = 'nations';
          return true;
        }
        return false;
      });
    });
    if (foundType){
      state.activeType = foundType;
      return true;
    }
    return false;
  }

  function open(opts){
    state.onDone = opts && typeof opts.onDone === 'function' ? opts.onDone : null;
    const preselect = opts && opts.preselect ? String(opts.preselect).toLowerCase() : null;
    const preAdded = opts && Array.isArray(opts.addedTeams) ? opts.addedTeams : [];
    state.allowMultiAdd = !(opts && opts.allowMultiAdd === false);
    const normalized = preAdded.map(normalizeAddedName).filter(Boolean);
    if (state.allowMultiAdd){
      state.addedTeams = new Set(normalized);
    } else {
      const first = normalized.length ? normalized[0] : null;
      state.addedTeams = first ? new Set([first]) : new Set();
    }

    const openOverlay = ()=>{
      if (!overlay) return;
      overlay.classList.add('open');
      overlay.setAttribute('aria-hidden', 'false');
      document.body.classList.add('ios-picker-open');
      if (preselect){
        preselectTeam(preselect);
      }
      updateTypeUI();
      autoSelectDefaults();
    };

    const ensureData = ()=>{
      if (Object.keys(state.trees.clubs).length || Object.keys(state.trees.nations).length){
        openOverlay();
        return;
      }
      if (MS.loadAllTeams){
        MS.loadAllTeams().then(teams=>{
          setData(buildTreesFromTeams(Array.isArray(teams) ? teams : []));
          openOverlay();
        }).catch(()=>{
          setData({});
          openOverlay();
        });
      } else {
        openOverlay();
      }
    };

    ensureOverlayReady().then(ensureData);
  }

  function wireButtons(){
    if (btnCancel){
      btnCancel.onclick = close;
    }
    if (btnAdd){
      btnAdd.onclick = ()=>{
        const selected = getSelectedTeamName();
        if (state.onDone && selected){
          state.onDone(selected);
        }
        markAddedTeam(selected);
      };
    }
    if (btnDone){
      btnDone.onclick = ()=>{
        const selected = getSelectedTeamName();
        if (state.onDone && selected){
          state.onDone(selected);
        }
        markAddedTeam(selected);
        close();
      };
    }
    if (searchInput){
      searchInput.addEventListener('input', (e)=>handleSearch(e.target.value));
    }
    if (typeToggle){
      Array.from(typeToggle.querySelectorAll('button[data-type]')).forEach(btn=>{
        btn.onclick = ()=>setActiveType(btn.dataset.type);
      });
    }
    overlay?.addEventListener('click', (e)=>{
      if (e.target === overlay) close();
    });
  }

  ensureOverlayReady();

  MS.openTeamPicker = open;
  MS.setTeamPickerData = setData;

  function markAddedTeam(name){
    if (!name) return;
    if (!state.addedTeams) state.addedTeams = new Set();
    const key = normalizeAddedName(name);
    if (state.allowMultiAdd){
      state.addedTeams.add(key);
    } else {
      state.addedTeams = key ? new Set([key]) : new Set();
    }
    [colClub, colNat].forEach(col=>{
      if (!col) return;
      Array.from(col.querySelectorAll('.ios-picker-item')).forEach(node=>{
        applyAddedBadge(node);
      });
    });
  }
})(window);
