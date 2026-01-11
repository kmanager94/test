(function(){
  // Lightweight formation card renderer + interactions.
  // Used by Quick Match (interactive) and Live Match (read-only).

  function clamp(value, min, max){
    return Math.max(min, Math.min(max, value));
  }

  function escapeHtml(value){
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function parseFormationDigits(formationName){
    const raw = String(formationName || '').trim();
    if (!raw || raw.toLowerCase() === 'default') return [4,3,3];
    const compact = raw.replace(/[^0-9]/g, '');
    if (compact.length >= 3 && compact.length <= 5){
      return compact.split('').map(n=>parseInt(n, 10));
    }
    const match5 = raw.match(/(\d)\s*-\s*(\d)\s*-\s*(\d)\s*-\s*(\d)\s*-\s*(\d)/);
    if (match5) return match5.slice(1,6).map(n=>parseInt(n, 10));
    const match4 = raw.match(/(\d)\s*-\s*(\d)\s*-\s*(\d)\s*-\s*(\d)/);
    if (match4) return match4.slice(1,5).map(n=>parseInt(n, 10));
    const match3 = raw.match(/(\d)\s*-\s*(\d)\s*-\s*(\d)/);
    if (match3) return match3.slice(1,4).map(n=>parseInt(n, 10));
    return [4,3,3];
  }

  function abbreviateName(name){
    const raw = String(name || '').trim();
    if (!raw) return 'Player';
    // Keep short names as-is.
    if (raw.length <= 14) return raw;
    const parts = raw.split(/\s+/).filter(Boolean);
    if (parts.length >= 2){
      const first = parts[0];
      const last = parts[parts.length - 1];
      const initial = first ? `${first[0]}.` : '';
      const candidate = `${initial} ${last}`.trim();
      if (candidate.length <= 14) return candidate;
      return candidate.slice(0, 14);
    }
    return raw.slice(0, 14);
  }

  function computeRows(lineup, formationName){
    const xi = lineup && Array.isArray(lineup.xi) ? lineup.xi : [];
    if (xi.length < 11) return [];
    const digits = parseFormationDigits(formationName || (lineup && lineup.formation) || 'Default');
    const rows = [];
    rows.push({ slots: [xi[0]] }); // GK
    let idx = 1;
    digits.forEach(d=>{
      const n = Math.max(0, Number(d) || 0);
      rows.push({ slots: xi.slice(idx, idx + n) });
      idx += n;
    });
    // If malformed (not exactly 11), fall back to evenly spaced rows by positions.
    if (idx !== 11){
      return [
        { slots: [xi[0]] },
        { slots: xi.slice(1, 5) },
        { slots: xi.slice(5, 8) },
        { slots: xi.slice(8, 11) }
      ];
    }
    return rows;
  }

  function computeSlotCoordinates(rows, flipY, formationName, flipX){
    if (!rows.length) return;
    const top = 14;
    const bottom = 86;
    const span = bottom - top;
    const last = Math.max(1, rows.length - 1);

    function rowPositions(row){
      return (row && Array.isArray(row.slots))
        ? row.slots.map(s=>String(s && s.position || '').toUpperCase())
        : [];
    }

    function isDoubleDmRow(row){
      const positions = rowPositions(row);
      if (positions.length !== 2) return false;
      const nameHint = typeof formationName === 'string' && formationName.toLowerCase().includes('double dm');
      const bothDm = positions.every(p=>p === 'DM');
      return nameHint || bothDm;
    }

    function isDoubleCmRow(row){
      if (!row || !Array.isArray(row.slots)) return false;
      if (row.slots.length !== 2) return false;
      const positions = rowPositions(row);
      const nameHint = typeof formationName === 'string' && formationName.toLowerCase().includes('double cm');
      const bothCm = positions.every(p=>p === 'CM');
      return nameHint || bothCm;
    }

    function isDoubleAmRow(row){
      if (!row || !Array.isArray(row.slots)) return false;
      if (row.slots.length !== 2) return false;
      const positions = rowPositions(row);
      const nameHint = typeof formationName === 'string' && formationName.toLowerCase().includes('double am');
      const bothAm = positions.every(p=>p === 'AM');
      return nameHint || bothAm;
    }

    function isDoubleStRow(row){
      if (!row || !Array.isArray(row.slots)) return false;
      if (row.slots.length !== 2) return false;
      const positions = rowPositions(row);
      const nameHint = typeof formationName === 'string' && formationName.toLowerCase().includes('double st');
      const bothSt = positions.every(p=>p === 'ST');
      return nameHint || bothSt;
    }

    rows.forEach((row, rIdx)=>{
      const yBase = bottom - (span * (rIdx / last));
      const y = flipY ? (100 - yBase) : yBase;
      const slots = row.slots || [];
      const n = slots.length || 1;
      const doubleDm = isDoubleDmRow(row);
      const doubleCm = isDoubleCmRow(row);
      const doubleAm = isDoubleAmRow(row);
      const doubleSt = isDoubleStRow(row);
      slots.forEach((slot, i)=>{
        let x;
        if (n === 1){
          x = 50;
        } else if (n === 2 && doubleDm){
          // Keep the two DMs closer together for double-DM shapes
          const spread = 12;
          x = i === 0 ? (50 - spread) : (50 + spread);
        } else if (n === 2 && doubleCm){
          // Nudge paired CMs closer together in double-CM lines
          const spread = 16;
          x = i === 0 ? (50 - spread) : (50 + spread);
        } else if (n === 2 && doubleAm){
          // AM pairs sit closer than default winger width
          const spread = 20;
          x = i === 0 ? (50 - spread) : (50 + spread);
        } else if (n === 2 && doubleSt){
          // ST pairs sit closer to mirror strike partnerships
          const spread = 14;
          x = i === 0 ? (50 - spread) : (50 + spread);
        } else {
          x = 15 + (70 * (i / Math.max(1, n - 1)));
        }
        slot.__x = clamp(x, 8, 92);
        slot.__y = clamp(y, 8, 92);
        if (flipX){
          slot.__x = 100 - slot.__x;
        }
      });
    });
  }

  function render(cardEl, lineup, opts){
    if (!cardEl) return;
    const options = opts && typeof opts === 'object' ? opts : {};
    const side = options.side || cardEl.getAttribute('data-team') || '';
    const flipY = side === 'away';
    const teamNameEl = cardEl.querySelector('.team-name');
    const formationSelect = cardEl.querySelector('.formationSelect');
    const formationLabel = cardEl.querySelector('.formation-label');
    const pitchEl = cardEl.querySelector('.pitch');
    const benchRow = cardEl.querySelector('.bench-row');

    const teamName = options.teamName || (lineup && lineup.teamName) || '';
    if (teamNameEl) teamNameEl.textContent = teamName || (side ? side.toUpperCase() : '');

    const formationValue = options.formation || (lineup && lineup.formation) || 'Default';
    if (formationSelect){
      // Only set if present in options list; otherwise keep.
      try{ formationSelect.value = formationValue; }catch(err){}
      if (options.readonly) formationSelect.disabled = true;
    }
    if (formationLabel){
      formationLabel.textContent = formationValue && formationValue !== 'Default'
        ? String(formationValue)
        : 'Default';
    }

    const goalCounts = options.goalCounts && typeof options.goalCounts === 'object' ? options.goalCounts : null;
    const canPlay = typeof options.canPlay === 'function' ? options.canPlay : null;

    if (pitchEl){
      pitchEl.innerHTML = '';
      const rows = computeRows(lineup, formationValue);
      const flipX = side === 'away';
      computeSlotCoordinates(rows, flipY, formationValue, flipX);
      rows.forEach(row=>{
        (row.slots || []).forEach(slot=>{
          if (!slot) return;
          const player = slot.player || {};
          const pid = player.id || '';
          const rating = (player && typeof player.rating === 'number') ? player.rating : (player && player.rating ? Number(player.rating) : null);
          const goalCount = goalCounts && pid ? Number(goalCounts[pid] || 0) : 0;
          const isOutOfPos = canPlay && player && slot.position ? !canPlay(player, slot.position) : false;

          const slotDiv = document.createElement('div');
          slotDiv.className = 'pitch-slot';
          slotDiv.style.left = `${slot.__x}%`;
          slotDiv.style.top = `${slot.__y}%`;
          slotDiv.setAttribute('data-ms-slot', '1');
          slotDiv.setAttribute('data-slot-key', slot.slotKey || '');
          slotDiv.setAttribute('data-player-id', pid);

          const posLabel = document.createElement('div');
          posLabel.className = 'slot-pos';
          posLabel.textContent = slot.position || '';

          const chip = document.createElement('div');
          chip.className = 'player-chip';
          if (isOutOfPos) chip.classList.add('out-of-pos');
          chip.setAttribute('data-ms-player', '1');
          chip.setAttribute('data-location', 'slot');
          chip.setAttribute('data-slot-key', slot.slotKey || '');
          chip.setAttribute('data-player-id', pid);
          chip.setAttribute('draggable', options.interactive ? 'true' : 'false');
          const nameText = abbreviateName(player.name || 'Player');
          chip.innerHTML = `${escapeHtml(nameText)}${Number.isFinite(rating) ? ` <span class="chip-rating">${escapeHtml(String(rating))}</span>` : ''}${goalCount ? ` <span class="chip-goals">⚽${goalCount > 1 ? `×${goalCount}` : ''}</span>` : ''}`;

          slotDiv.appendChild(posLabel);
          slotDiv.appendChild(chip);
          pitchEl.appendChild(slotDiv);
        });
      });
    }

    if (benchRow){
      benchRow.innerHTML = '';
      const bench = lineup && Array.isArray(lineup.bench) ? lineup.bench : [];
      bench.forEach(player=>{
        if (!player) return;
        const pid = player.id || '';
        const rating = (player && typeof player.rating === 'number') ? player.rating : (player && player.rating ? Number(player.rating) : null);
        const chip = document.createElement('div');
        chip.className = 'bench-player';
        chip.setAttribute('data-ms-player', '1');
        chip.setAttribute('data-location', 'bench');
        chip.setAttribute('data-player-id', pid);
        chip.setAttribute('draggable', options.interactive ? 'true' : 'false');
        const nameText = abbreviateName(player.name || 'Player');
        chip.innerHTML = `${escapeHtml(nameText)}${Number.isFinite(rating) ? ` <span class="chip-rating">${escapeHtml(String(rating))}</span>` : ''}`;
        benchRow.appendChild(chip);
      });
      if (!bench.length){
        const empty = document.createElement('div');
        empty.className = 'muted small';
        empty.textContent = options.emptyBenchLabel || 'No bench players.';
        benchRow.appendChild(empty);
      }
    }
  }

  function bindInteractions(cardEl, handlers){
    if (!cardEl || !handlers || typeof handlers.onSwap !== 'function') return;
    if (cardEl.__msFormationBound) return;
    cardEl.__msFormationBound = true;

    let selectedEl = null;
    let selectedInfo = null;

    function clearSelected(){
      if (selectedEl){
        selectedEl.classList.remove('is-selected');
      }
      selectedEl = null;
      selectedInfo = null;
    }

    function infoFromEl(el){
      if (!el) return null;
      const loc = el.getAttribute('data-location');
      const pid = el.getAttribute('data-player-id');
      if (!loc || !pid) return null;
      const info = { kind: loc === 'slot' ? 'slot' : 'bench', playerId: pid };
      if (info.kind === 'slot'){
        info.slotKey = el.getAttribute('data-slot-key') || '';
      }
      return info;
    }

    function setDropTarget(el, on){
      if (!el) return;
      const slotEl = el.closest('.pitch-slot');
      if (slotEl){
        slotEl.classList.toggle('drop-target', !!on);
        return;
      }
      if (el.classList && el.classList.contains('bench-player')){
        el.classList.toggle('drop-target', !!on);
      }
    }

    cardEl.addEventListener('click', (evt)=>{
      const chip = evt.target.closest('[data-ms-player="1"]');
      if (!chip) return;
      if (handlers.interactive === false) return;
      const info = infoFromEl(chip);
      if (!info) return;
      if (!selectedInfo){
        selectedInfo = info;
        selectedEl = chip;
        chip.classList.add('is-selected');
        return;
      }
      // Same element toggles off.
      if (selectedEl === chip){
        clearSelected();
        return;
      }
      const targetInfo = info;
      const sourceInfo = selectedInfo;
      clearSelected();
      handlers.onSwap({
        side: cardEl.getAttribute('data-team') || '',
        source: sourceInfo,
        target: targetInfo,
        via: 'tap'
      });
    });

    cardEl.addEventListener('dragstart', (evt)=>{
      const chip = evt.target.closest('[data-ms-player="1"]');
      if (!chip || handlers.interactive === false) return;
      const info = infoFromEl(chip);
      if (!info) return;
      chip.classList.add('dragging');
      try{
        evt.dataTransfer.setData('text/plain', JSON.stringify({
          side: cardEl.getAttribute('data-team') || '',
          source: info
        }));
      }catch(err){}
    });

    cardEl.addEventListener('dragend', (evt)=>{
      const chip = evt.target.closest('[data-ms-player="1"]');
      if (chip) chip.classList.remove('dragging');
      // Clear any drop-target indicators.
      cardEl.querySelectorAll('.drop-target').forEach(el=>el.classList.remove('drop-target'));
    });

    cardEl.addEventListener('dragover', (evt)=>{
      if (handlers.interactive === false) return;
      const slot = evt.target.closest('.pitch-slot');
      const bench = evt.target.closest('.bench-player');
      if (!slot && !bench) return;
      evt.preventDefault();
      setDropTarget(slot ? slot : bench, true);
    });

    cardEl.addEventListener('dragleave', (evt)=>{
      if (handlers.interactive === false) return;
      const slot = evt.target.closest('.pitch-slot');
      const bench = evt.target.closest('.bench-player');
      if (!slot && !bench) return;
      setDropTarget(slot ? slot : bench, false);
    });

    cardEl.addEventListener('drop', (evt)=>{
      if (handlers.interactive === false) return;
      const slot = evt.target.closest('.pitch-slot');
      const bench = evt.target.closest('.bench-player');
      if (!slot && !bench) return;
      evt.preventDefault();
      const payload = evt.dataTransfer ? evt.dataTransfer.getData('text/plain') : '';
      let data = null;
      try{ data = payload ? JSON.parse(payload) : null; }catch(err){ data = null; }
      if (!data || !data.source) return;
      const targetEl = bench ? bench : (slot ? slot.querySelector('[data-ms-player="1"]') : null);
      const targetInfo = targetEl ? infoFromEl(targetEl) : null;
      if (!targetInfo) return;
      cardEl.querySelectorAll('.drop-target').forEach(el=>el.classList.remove('drop-target'));
      handlers.onSwap({
        side: cardEl.getAttribute('data-team') || '',
        source: data.source,
        target: targetInfo,
        via: 'drag'
      });
    });
  }

  window.MSFormationCard = {
    parseFormationDigits,
    render,
    bindInteractions
  };
})();
