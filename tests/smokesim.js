/*
  Smoke Simulation Harness
  - Runs quick invariants checks over fixture generation and result application
  - Designed to be opened in a browser via http://localhost:...
*/

(function(){
  const out = document.getElementById('output');
  const statusEl = document.getElementById('status');
  const runBtn = document.getElementById('runBtn');
  const clearBtn = document.getElementById('clearBtn');

  function setStatus(text){
    if (statusEl) statusEl.textContent = text;
  }

  function log(line){
    if (!out) return;
    out.textContent += line + '\n';
  }

  function clearOutput(){
    if (out) out.textContent = '';
    setStatus('Idle');
  }

  function assert(cond, msg){
    if (!cond){
      throw new Error(msg);
    }
  }

  function randInt(max){
    return Math.floor(Math.random() * max);
  }

  function randScore(){
    return { home: randInt(6), away: randInt(6) };
  }

  function makeTeams(count, prefix){
    return Array.from({ length: count }, (_, i)=>({ name: `${prefix} Team ${i + 1}` }));
  }

  function ensureTable(table, teamName){
    if (!table[teamName]){
      table[teamName] = { played:0, wins:0, draws:0, losses:0, goalsFor:0, goalsAgainst:0, points:0 };
    }
  }

  function applyLeagueResult(table, home, away, hg, ag){
    ensureTable(table, home);
    ensureTable(table, away);
    const h = table[home];
    const a = table[away];
    h.played += 1;
    a.played += 1;
    h.goalsFor += hg;
    h.goalsAgainst += ag;
    a.goalsFor += ag;
    a.goalsAgainst += hg;
    if (hg > ag){
      h.wins += 1; h.points += 3;
      a.losses += 1;
    } else if (hg < ag){
      a.wins += 1; a.points += 3;
      h.losses += 1;
    } else {
      h.draws += 1; a.draws += 1;
      h.points += 1; a.points += 1;
    }
  }

  function validateFiniteTable(table){
    Object.entries(table).forEach(([team, rec])=>{
      Object.entries(rec).forEach(([k, v])=>{
        assert(Number.isFinite(v), `Non-finite stat ${team}.${k}=${v}`);
        assert(v >= 0, `Negative stat ${team}.${k}=${v}`);
      });
    });
  }

  function calcExpectedPointsFromResults(results){
    let expected = 0;
    results.forEach(r=>{
      if (r.hg === r.ag) expected += 2;
      else expected += 3;
    });
    return expected;
  }

  function calcTablePoints(table){
    return Object.values(table).reduce((sum, rec)=>sum + (rec.points || 0), 0);
  }

  function isByeMatch(m){
    return !m || !m.home || !m.away || m.home === 'BYE' || m.away === 'BYE';
  }

  function normalizeKey(value){
    return (value || '').toString().toLowerCase().replace(/\s+/g, ' ').trim();
  }

  function resolveWinnerPlaceholder(value, winnerByMatchNumber){
    if (!value) return value;
    const match = value.toString().match(/^Winner of Match\s+(\d+)$/i);
    if (!match) return value;
    const num = parseInt(match[1], 10);
    return winnerByMatchNumber[num] || value;
  }

  function resolveGroupPlaceholder(value, placements){
    if (!value) return value;
    const key = normalizeKey(value);
    return placements[key] || value;
  }

  function playSingleLegMatch(match, opts){
    if (!match || isByeMatch(match) || match.finished) return null;
    match.home = resolveGroupPlaceholder(resolveWinnerPlaceholder(match.home, opts.winnerByMatchNumber), opts.placements);
    match.away = resolveGroupPlaceholder(resolveWinnerPlaceholder(match.away, opts.winnerByMatchNumber), opts.placements);
    if (isByeMatch(match)) return null;

    const score = randScore();
    match.result = { homeScore: score.home, awayScore: score.away };
    match.finished = true;
    match.played = true;

    if (opts.allowDraw){
      match.draw = score.home === score.away;
      match.winner = score.home === score.away ? null : (score.home > score.away ? match.home : match.away);
      return match.winner;
    }

    // Knockout: resolve winner, break ties via penalties
    if (score.home === score.away){
      const pickHome = Math.random() < 0.5;
      match.penalties = { home: pickHome ? 5 : 4, away: pickHome ? 4 : 5 };
      match.winner = pickHome ? match.home : match.away;
    } else {
      match.winner = score.home > score.away ? match.home : match.away;
    }
    return match.winner;
  }

  function playTwoLeggedMatch(match, opts){
    if (!match || isByeMatch(match) || match.finished) return null;
    match.home = resolveGroupPlaceholder(resolveWinnerPlaceholder(match.home, opts.winnerByMatchNumber), opts.placements);
    match.away = resolveGroupPlaceholder(resolveWinnerPlaceholder(match.away, opts.winnerByMatchNumber), opts.placements);
    if (!Array.isArray(match.legs) || match.legs.length < 2){
      return playSingleLegMatch(match, opts);
    }
    match.legs.forEach(leg=>{
      if (!leg || leg.finished) return;
      leg.home = resolveGroupPlaceholder(resolveWinnerPlaceholder(leg.home, opts.winnerByMatchNumber), opts.placements);
      leg.away = resolveGroupPlaceholder(resolveWinnerPlaceholder(leg.away, opts.winnerByMatchNumber), opts.placements);
      if (isByeMatch(leg)){
        leg.finished = true;
        leg.score = { home: 0, away: 0 };
        return;
      }
      const score = randScore();
      leg.score = { home: score.home, away: score.away };
      leg.finished = true;
    });

    // Aggregate
    const totals = new Map();
    const add = (team, v)=>{
      const k = normalizeKey(team);
      totals.set(k, (totals.get(k) || 0) + v);
    };
    match.legs.forEach(leg=>{
      if (!leg || !leg.score) return;
      add(leg.home, leg.score.home);
      add(leg.away, leg.score.away);
    });
    const homeTotal = totals.get(normalizeKey(match.home)) || 0;
    const awayTotal = totals.get(normalizeKey(match.away)) || 0;
    match.aggregate = { home: homeTotal, away: awayTotal };

    if (homeTotal === awayTotal){
      const pickHome = Math.random() < 0.5;
      match.penalties = { home: pickHome ? 5 : 4, away: pickHome ? 4 : 5 };
      match.winner = pickHome ? match.home : match.away;
    } else {
      match.winner = homeTotal > awayTotal ? match.home : match.away;
    }
    match.finished = true;
    match.played = true;
    return match.winner;
  }

  function simulateLeagueScenario(){
    assert(window.MS && typeof window.MS.generateLeagueFixtures === 'function', 'MS.generateLeagueFixtures not found');

    const teams = makeTeams(12, 'League');
    const fixtures = window.MS.generateLeagueFixtures(teams, 'double');
    assert(Array.isArray(fixtures) && fixtures.length > 0, 'League fixtures not generated');

    const table = {};
    const results = [];
    let played = 0;
    const roundsToPlay = Math.min(10, fixtures.length);
    for (let r = 0; r < roundsToPlay; r++){
      const round = fixtures[r];
      assert(round && Array.isArray(round.matches), `League round ${r+1} missing matches`);
      round.matches.forEach(match=>{
        if (!match || isByeMatch(match)) return;
        const score = randScore();
        match.result = { homeScore: score.home, awayScore: score.away };
        match.finished = true;
        match.played = true;
        applyLeagueResult(table, match.home, match.away, score.home, score.away);
        results.push({ hg: score.home, ag: score.away });
        played += 1;
      });
    }

    validateFiniteTable(table);
    const expectedPoints = calcExpectedPointsFromResults(results);
    const tablePoints = calcTablePoints(table);
    assert(expectedPoints === tablePoints, `League points mismatch: expected ${expectedPoints}, got ${tablePoints}`);

    // Ensure all matches in played rounds are marked played.
    for (let r = 0; r < roundsToPlay; r++){
      fixtures[r].matches.forEach(match=>{
        if (!match || isByeMatch(match)) return;
        assert(match.finished === true, `League match not finished in round ${r+1}`);
        assert(match.result && Number.isFinite(match.result.homeScore) && Number.isFinite(match.result.awayScore), `League match result missing in round ${r+1}`);
      });
    }

    log(`League scenario: ${played} matches simulated; points invariant OK.`);
    return played;
  }

  function simulateCupKnockoutScenario(){
    assert(window.MS && typeof window.MS.generateCupFixtures === 'function', 'MS.generateCupFixtures not found');

    const teams = makeTeams(16, 'Cup');
    const fixtures = window.MS.generateCupFixtures(teams, { format: 'knockout', twoLegged: false, homeAndAway: false });
    assert(Array.isArray(fixtures) && fixtures.length > 0, 'Cup fixtures not generated');

    const winnerByMatchNumber = {};
    let played = 0;
    fixtures.forEach(round=>{
      (round.matches || []).forEach(match=>{
        if (!match || match.finished) return;
        if (isByeMatch(match)) return;
        const winner = playSingleLegMatch(match, { allowDraw: false, winnerByMatchNumber, placements: {} });
        assert(winner, 'Cup match winner not resolved');
        if (match.matchNumber){
          winnerByMatchNumber[match.matchNumber] = winner;
        }
        played += 1;
      });
    });

    // Basic completion check
    const incomplete = [];
    fixtures.forEach(round=>{
      (round.matches || []).forEach(match=>{
        if (!match || isByeMatch(match)) return;
        const slug = (round.round || '').toString().toLowerCase();
        if (slug === 'champion') return;
        if (!match.finished){
          incomplete.push({ round: round.round, home: match.home, away: match.away });
        }
      });
    });
    assert(incomplete.length === 0, `Cup knockout scenario has unfinished matches: ${JSON.stringify(incomplete[0])}`);

    log(`Cup knockout scenario: ${played} matches simulated; completion invariant OK.`);
    return played;
  }

  function simulateGroupKnockoutScenario(){
    const teams = makeTeams(16, 'Group');
    const fixtures = window.MS.generateCupFixtures(teams, {
      format: 'groups_knockout',
      groupSize: 4,
      groupQualifiers: 2,
      twoLegged: true,
      homeAndAway: false
    });
    assert(Array.isArray(fixtures) && fixtures.length > 0, 'Groups+Knockout fixtures not generated');

    // Simulate group stage matchday 1 across all groups (matchday completion invariant)
    const md1Blocks = fixtures.filter(b => /^group\s/i.test((b.round || '').toString()) && /matchday\s+1/i.test((b.round || '').toString()));
    assert(md1Blocks.length > 0, 'No group matchday 1 blocks found');
    let groupPlayed = 0;
    md1Blocks.forEach(block=>{
      (block.matches || []).forEach(match=>{
        if (!match || isByeMatch(match)) return;
        const score = randScore();
        match.result = { homeScore: score.home, awayScore: score.away };
        match.finished = true;
        match.played = true;
        groupPlayed += 1;
      });
    });
    md1Blocks.forEach(block=>{
      (block.matches || []).forEach(match=>{
        if (!match || isByeMatch(match)) return;
        assert(match.finished === true, `Group matchday 1 match not finished in ${block.round}`);
      });
    });

    // Simulate remaining group matches
    fixtures.forEach(block=>{
      if (!/^group\s/i.test((block.round || '').toString())) return;
      (block.matches || []).forEach(match=>{
        if (!match || isByeMatch(match) || match.finished) return;
        const score = randScore();
        match.result = { homeScore: score.home, awayScore: score.away };
        match.finished = true;
        match.played = true;
        groupPlayed += 1;
      });
    });

    // Compute tables using in-project logic
    const tables = window.MS.computeGroupTables(fixtures);
    assert(Array.isArray(tables) && tables.length > 0, 'computeGroupTables returned no tables');
    assert(tables.every(t=>t && t.complete), 'Not all group tables are marked complete after simulation');

    const placements = {};
    tables.forEach(group=>{
      group.records.slice(0, 2).forEach((rec, idx)=>{
        placements[normalizeKey(`${group.label} #${idx + 1}`)] = rec.team;
      });
    });

    // Simulate knockout (two-legged) rounds
    const winnerByMatchNumber = {};
    let played = 0;
    fixtures.forEach(round=>{
      const isGroup = /^group\s/i.test((round.round || '').toString());
      const isChampion = (round.round || '').toString().toLowerCase() === 'champion';
      if (isGroup || isChampion) return;
      (round.matches || []).forEach(match=>{
        if (!match || match.finished) return;
        if (isByeMatch(match)) return;
        const winner = match.twoLegged ? playTwoLeggedMatch(match, { allowDraw: false, winnerByMatchNumber, placements }) : playSingleLegMatch(match, { allowDraw: false, winnerByMatchNumber, placements });
        assert(winner, 'Knockout match winner not resolved');
        if (match.matchNumber){
          winnerByMatchNumber[match.matchNumber] = winner;
        }
        played += match.twoLegged ? (Array.isArray(match.legs) ? match.legs.length : 2) : 1;
      });
    });

    // Validate completion on non-champion rounds
    const remaining = [];
    fixtures.forEach(round=>{
      const isChampion = (round.round || '').toString().toLowerCase() === 'champion';
      if (isChampion) return;
      (round.matches || []).forEach(match=>{
        if (!match || isByeMatch(match)) return;
        const isGroup = /^group\s/i.test((round.round || '').toString());
        if (isGroup){
          assert(match.finished === true, `Group match not finished: ${round.round}`);
          return;
        }
        if (!match.finished){
          remaining.push({ round: round.round, home: match.home, away: match.away });
        }
      });
    });
    assert(remaining.length === 0, `Groups+Knockout scenario has unfinished knockout matches: ${JSON.stringify(remaining[0])}`);

    log(`Groups+Knockout scenario: ${groupPlayed} group matches + ${played} knockout legs simulated; group matchday completion + tables OK.`);
    return groupPlayed + played;
  }

  function runSuite(){
    setStatus('Running');
    runBtn.disabled = true;
    try{
      log('--- Smoke simulation suite starting ---');
      let totalMatches = 0;
      totalMatches += simulateLeagueScenario();
      totalMatches += simulateCupKnockoutScenario();
      totalMatches += simulateGroupKnockoutScenario();

      assert(totalMatches >= 50, `Suite produced too few simulated matches (${totalMatches}).`);
      log(`--- PASS: Smoke suite complete. (>= ${totalMatches} match operations) ---`);
      setStatus('PASS');
    }catch(err){
      console.error(err);
      log(`--- FAIL: ${err && err.message ? err.message : String(err)} ---`);
      setStatus('FAIL');
    }finally{
      runBtn.disabled = false;
    }
  }

  if (runBtn){
    runBtn.addEventListener('click', runSuite);
  }
  if (clearBtn){
    clearBtn.addEventListener('click', clearOutput);
  }

  clearOutput();
})();
