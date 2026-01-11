(() => {
  const tabsEl = document.getElementById('sl-tabs');
  const mainPanel = document.getElementById('sl-main-panel');
  const historyPanel = document.getElementById('sl-history-panel');
  const historyContainer = document.getElementById('sl-history-content-inline');
  const HISTORY_KEY = 'sls_history_v1';
  const t = (key, fallback) => {
    if (window.MSI18N && typeof MSI18N.translate === 'function') {
      return MSI18N.translate(key, fallback !== undefined ? fallback : key);
    }
    return fallback !== undefined ? fallback : key;
  };

  if (!tabsEl || !mainPanel || !historyPanel || !historyContainer) return;

  const historyApi = (window.MS && MS.SuperLeagueHistory) || {};

  function loadHistory(){
    if (historyApi.loadHistory) return historyApi.loadHistory();
    try{
      const raw = localStorage.getItem(HISTORY_KEY);
      const parsed = JSON.parse(raw || '[]');
      return Array.isArray(parsed) ? parsed : [];
    }catch(err){
      return [];
    }
  }

  function orderedHistory(){
    return loadHistory()
      .filter(Boolean)
      .slice()
      .sort((a,b)=>(a.season||0)-(b.season||0));
  }

  let selectedSeason = (historyApi.getCurrentSeason && historyApi.getCurrentSeason()) || 0;

  function clampSeason(season){
    const hist = orderedHistory();
    if (!hist.length) return 0;
    const min = hist[0].season || 1;
    const max = hist[hist.length - 1].season || min;
    const target = season || max;
    return Math.min(max, Math.max(min, target));
  }

  function renderStandingsTable(rows){
    if (!rows || !rows.length){
      return `<div class="history-empty inline">${t('No table available for this season.')}</div>`;
    }
    const body = rows.map((row, idx)=>`
      <tr>
        <td>${idx + 1}</td>
        <td class="team">${row.team || '-'}</td>
        <td>${row.mp || 0}</td>
        <td>${row.w || 0}</td>
        <td>${row.d || 0}</td>
        <td>${row.l || 0}</td>
        <td>${row.gf || 0}</td>
        <td>${row.ga || 0}</td>
        <td>${row.gd || 0}</td>
        <td>${row.pts || 0}</td>
      </tr>
    `).join('');
    return `
      <table class="history-standings">
        <thead>
          <tr><th>#</th><th>${t('Team')}</th><th>MP</th><th>W</th><th>D</th><th>L</th><th>GF</th><th>GA</th><th>GD</th><th>PTS</th></tr>
        </thead>
        <tbody>${body}</tbody>
      </table>
    `;
  }

  function renderSeasonHistory(seasonNumber){
    const hist = orderedHistory();
    if (!hist.length){
      historyContainer.innerHTML = `<div class="history-empty inline">${t('Play and advance seasons to build your Super League history. Records stay locally in your browser.')}</div>`;
      return;
    }

    selectedSeason = clampSeason(seasonNumber);
    const entry = hist.find(h=>h.season === selectedSeason) || hist[hist.length - 1];
    const minSeason = hist[0].season || 1;
    const maxSeason = hist[hist.length - 1].season || minSeason;
    const tierOrder = [
      { id: 'tier1', label: t('Tier 1') },
      { id: 'tier2', label: t('Tier 2') },
      { id: 'tier3', label: t('Tier 3') },
      { id: 'tier4', label: t('Tier 4') },
      { id: 'tier5', label: t('Tier 5') }
    ];

    const tiersHtml = tierOrder.map(({id,label})=>{
      const tier = entry.tiers && entry.tiers[id];
      if (!tier) return '';
      const promoted = (tier.promoted || []).join(', ') || '—';
      const relegated = (tier.relegated || []).join(', ') || (id === 'tier5' ? '—' : '—');
      const newcomers = id === 'tier5'
        ? ((tier.newcomers || [])
            .map(n=>n && n.name ? n.name : '')
            .filter(Boolean)
            .join(', ') || '—')
        : '';
      const tableId = `history-table-${id}`;
      return `
        <div class="history-tier">
          <div class="tier-head-row">
            <div>
              <h4>${label}</h4>
              <p class="muted">${t('Champion')}: ${tier.champion || '—'}${tier.champion ? ' 🏆' : ''}</p>
            </div>
            <button class="history-toggle" data-target="${tableId}">${t('View Table ▸')}</button>
          </div>
          <div class="history-moves">
            <div><strong>${t('Promoted:')}</strong> ${promoted}</div>
            <div><strong>${id === 'tier5' ? t('Relegated to Non-League:') : t('Relegated:')}</strong> ${relegated}</div>
            ${id === 'tier5' ? `<div><strong>${t('New Clubs Added (by Elo):')}</strong> ${newcomers}</div>` : ''}
          </div>
          <div id="${tableId}" class="history-table hidden">
            ${renderStandingsTable(tier.standings || [])}
          </div>
        </div>
      `;
    }).join('');

    historyContainer.innerHTML = `
      <div class="history-head">
        <div>
          <h3>${t('Season History')}</h3>
          <p class="muted">${t('Stored locally on this device')}</p>
        </div>
        <div class="history-season-nav">
          <button class="history-nav" data-delta="-1" ${selectedSeason <= minSeason ? 'disabled' : ''}>◀</button>
          <span class="history-season-label">${t('Season')} ${entry.season}</span>
          <button class="history-nav" data-delta="1" ${selectedSeason >= maxSeason ? 'disabled' : ''}>▶</button>
        </div>
      </div>
      ${tiersHtml || `<div class="history-empty inline">${t('No tier data recorded yet for this season.')}</div>`}
    `;
  }

  function changeSeason(delta){
    if (!delta) return;
    const hist = orderedHistory();
    if (!hist.length) return;
    const minSeason = hist[0].season || 1;
    const maxSeason = hist[hist.length - 1].season || minSeason;
    selectedSeason = clampSeason((selectedSeason || maxSeason) + delta);
    renderSeasonHistory(selectedSeason);
  }

  function toggleTable(targetId, button){
    const table = targetId ? historyContainer.querySelector(`#${targetId}`) : null;
    if (!table) return;
    const isHidden = table.classList.toggle('hidden');
    if (button){
      button.textContent = isHidden ? t('View Table ▸') : t('Hide Table ▾');
    }
  }

  function showTab(tab){
    const showHistory = tab === 'history';
    mainPanel.classList.toggle('hidden', showHistory);
    historyPanel.classList.toggle('hidden', !showHistory);
    tabsEl.querySelectorAll('[data-tab]').forEach(btn=>{
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    if (showHistory){
      renderSeasonHistory(selectedSeason || undefined);
    }
  }

  tabsEl.addEventListener('click', (e)=>{
    const btn = e.target.closest('[data-tab]');
    if (!btn) return;
    const tab = btn.dataset.tab;
    if (!tab) return;
    showTab(tab);
  });

  historyContainer.addEventListener('click', (e)=>{
    const nav = e.target.closest('.history-nav');
    if (nav && nav.dataset.delta){
      changeSeason(parseInt(nav.dataset.delta, 10));
      return;
    }
    const toggle = e.target.closest('.history-toggle');
    if (toggle){
      toggleTable(toggle.dataset.target, toggle);
    }
  });

  if (window.MSI18N && typeof MSI18N.subscribe === 'function') {
    MSI18N.subscribe(()=>{
      const active = tabsEl.querySelector('.sl-tab-btn.active');
      if (active && active.dataset.tab === 'history') {
        renderSeasonHistory(selectedSeason || undefined);
      }
    });
  }

  showTab('overview');

  window.renderSeasonHistory = renderSeasonHistory;
})();
