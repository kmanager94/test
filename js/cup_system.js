(function(global){
  const isBrowser = typeof window !== 'undefined' && typeof window.fetch === 'function';
  const nodeFs = !isBrowser ? require('fs') : null;
  const nodePath = !isBrowser ? require('path') : null;
  const DEFAULT_RATING = 1600;
  const RATING_SOURCES = ['data/elo_ratings.json', 'data/club_elos.json'];
  const RESULTS_SOURCE = 'data/cup_results.json';
  const STORAGE_RESULTS_KEY = 'cup_results';
  const STORAGE_RATINGS_KEY = 'cup_elo_ratings';

  const rootMS = global.MS = global.MS || {};

  class CupSystem{
    constructor(options = {}){
      this.format = options.format || 'two_leg'; // default format for new ties
      this.rounds = options.rounds || [];
      this.results = options.results || {};
      this.ratings = Object.assign({}, options.ratings || {});
      this.ratingSource = options.ratingSource || RATING_SOURCES[0];
      this.resultSource = options.resultSource || RESULTS_SOURCE;
      this.storageKey = options.storageKey || STORAGE_RESULTS_KEY;
    }

    static async bootstrap(options = {}){
      const [ratings, stored] = await Promise.all([
        CupSystem.loadRatings(options.ratingSource),
        CupSystem.loadStoredResults(options.resultSource)
      ]);
      return new CupSystem({
        format: options.format,
        ratings,
        rounds: (stored && stored.rounds) || [],
        results: (stored && stored.results) || {},
        ratingSource: options.ratingSource,
        resultSource: options.resultSource,
        storageKey: options.storageKey
      });
    }

    static async loadRatings(preferredSource){
      const localSnapshot = readStorage(STORAGE_RATINGS_KEY);
      if (localSnapshot && localSnapshot.clubs){
        return normalizeRatings(localSnapshot.clubs);
      }
      const sources = preferredSource ? [preferredSource, ...RATING_SOURCES.filter(s=>s!==preferredSource)] : RATING_SOURCES;
      for (const file of sources){
        const data = await loadJson(file);
        const normalized = normalizeRatingBlob(data);
        if (normalized && Object.keys(normalized).length){
          return normalized;
        }
      }
      return {};
    }

    static async loadStoredResults(source){
      const localSnapshot = readStorage(STORAGE_RESULTS_KEY);
      if (localSnapshot && localSnapshot.results){
        return localSnapshot;
      }
      const data = await loadJson(source || RESULTS_SOURCE);
      return data || { rounds: [], results: {} };
    }

    makeKey(home, away){
      return [home, away].map(name => (name || '').trim().toLowerCase()).sort().join('__');
    }

    ensureTieRecord(home, away, format){
      const key = this.makeKey(home, away);
      if (!this.results[key]){
        this.results[key] = {
          key,
          format: format || this.format,
          teams: [],
          agg: {},
          legs: [],
          winner: null,
          finishedAt: null
        };
      }
      const tie = this.results[key];
      [home, away].forEach(team=>{
        if (team && !tie.teams.includes(team)){
          tie.teams.push(team);
        }
      });
      if (format) tie.format = format;
      return tie;
    }

    lookupTie(home, away){
      return this.results[this.makeKey(home, away)] || null;
    }

    getRating(team){
      return this.ratings[team] || DEFAULT_RATING;
    }

    setRating(team, value){
      if (!team) return;
      this.ratings[team] = Math.round(value || DEFAULT_RATING);
    }

    playMatch(home, away, goalsHome, goalsAway, leg = 1, opts = {}){
      if (!home || !away){
        throw new Error('CupSystem.playMatch requires home and away team names.');
      }
      const format = opts.format || this.format;
      const tie = this.ensureTieRecord(home, away, format);
      const homeAdvantage = typeof opts.homeAdvantage === 'boolean'
        ? opts.homeAdvantage
        : (format === 'two_leg' ? true : false);

      const eloEngine = CupSystem.getEloEngine();
      const ratingHome = this.getRating(home);
      const ratingAway = this.getRating(away);
      const updated = eloEngine.update({
        eloHome: ratingHome,
        eloAway: ratingAway,
        homeGoals: goalsHome,
        awayGoals: goalsAway,
        isNeutral: !homeAdvantage
      });
      this.setRating(home, updated.newHome);
      this.setRating(away, updated.newAway);

      tie.legs.push({
        leg,
        format,
        home,
        away,
        goalsHome,
        goalsAway,
        homeAdvantage,
        playedAt: Date.now()
      });
      tie.agg[home] = (tie.agg[home] || 0) + goalsHome;
      tie.agg[away] = (tie.agg[away] || 0) + goalsAway;

      const shouldFinalize = (format === 'one_leg' && tie.legs.length >= 1) ||
        (format === 'two_leg' && tie.legs.length >= 2);
      if (shouldFinalize){
        this.finalizeTie(home, away, opts);
      } else {
        this.saveRatings();
        this.saveResults();
      }
      return tie;
    }

    finalizeTie(home, away, opts = {}){
      const tie = this.lookupTie(home, away);
      if (!tie){
        console.warn('CupSystem: no tie found to finalize for', home, away);
        return null;
      }
      const format = tie.format || this.format;
      const teamA = tie.teams[0];
      const teamB = tie.teams[1];
      if (!teamA || !teamB) return null;
      const aggA = tie.agg[teamA] || 0;
      const aggB = tie.agg[teamB] || 0;

      if (format === 'two_leg' && tie.legs.length < 2) return null;
      if (format === 'one_leg' && tie.legs.length < 1) return null;

      let winner = null;
      if (aggA > aggB){
        winner = teamA;
      } else if (aggB > aggA){
        winner = teamB;
      } else {
        winner = this.penaltyShootout(teamA, teamB);
      }
      tie.winner = winner;
      tie.finishedAt = Date.now();

      this.rounds.push({
        round: opts.round || `Knockout`,
        matchup: `${teamA} vs ${teamB}`,
        aggregate: `${aggA}-${aggB}`,
        winner
      });

      this.saveRatings();
      this.saveResults();
      if (typeof console !== 'undefined'){
        console.log(`🏆 ${winner} advances to the next round!`);
      }
      return winner;
    }

    penaltyShootout(home, away){
      const ratingHome = Math.max(this.getRating(home), 1);
      const ratingAway = Math.max(this.getRating(away), 1);
      const probabilityHome = ratingHome / (ratingHome + ratingAway);
      const winner = Math.random() < probabilityHome ? home : away;
      if (typeof console !== 'undefined'){
        console.log(`⚡ Penalty shootout! Winner: ${winner}`);
      }
      return winner;
    }

    nextRound(){
      return Object.values(this.results)
        .filter(tie => Boolean(tie.winner))
        .map(tie => tie.winner);
    }

    resetTie(home, away){
      const key = this.makeKey(home, away);
      if (this.results[key]){
        delete this.results[key];
        this.saveResults();
      }
    }

    saveResults(){
      const payload = {
        rounds: this.rounds,
        results: this.results,
        updatedAt: Date.now()
      };
      if (isBrowser){
        try{
          localStorage.setItem(this.storageKey, JSON.stringify(payload));
        }catch(err){
          console.warn('CupSystem: unable to persist results', err);
        }
      } else if (nodeFs && nodePath){
        const target = nodePath.resolve(__dirname, '..', this.resultSource || RESULTS_SOURCE);
        nodeFs.writeFileSync(target, JSON.stringify(payload, null, 2));
      }
    }

    saveRatings(){
      const payload = { clubs: this.ratings, updatedAt: Date.now() };
      if (isBrowser){
        try{
          localStorage.setItem(STORAGE_RATINGS_KEY, JSON.stringify(payload));
        }catch(err){
          console.warn('CupSystem: unable to persist ratings', err);
        }
      } else if (nodeFs && nodePath){
        const target = nodePath.resolve(__dirname, '..', this.ratingSource || RATING_SOURCES[0]);
        nodeFs.writeFileSync(target, JSON.stringify(payload, null, 2));
      }
    }
  }

  CupSystem.getEloEngine = function(){
    if (global.EloSim && global.EloSim.EloEngine){
      return global.EloSim.EloEngine;
    }
    return {
      update({ eloHome, eloAway, homeGoals, awayGoals, isNeutral }){
        const HOME_ADV = isNeutral ? 0 : 60;
        const expectedHome = 1 / (1 + Math.pow(10, ((eloAway) - (eloHome + HOME_ADV)) / 400));
        const expectedAway = 1 - expectedHome;
        const resultHome = homeGoals === awayGoals ? 0.5 : (homeGoals > awayGoals ? 1 : 0);
        const resultAway = 1 - resultHome;
        const goalDiff = Math.abs(homeGoals - awayGoals);
        const mov = 1 + Math.min(goalDiff, 4) * 0.15;
        const K = 24;
        return {
          newHome: eloHome + K * mov * (resultHome - expectedHome),
          newAway: eloAway + K * mov * (resultAway - expectedAway)
        };
      }
    };
  };

  function normalizeRatings(clubsMap){
    const result = {};
    Object.entries(clubsMap || {}).forEach(([name, rating])=>{
      if (!name) return;
      if (typeof rating === 'number'){
        result[name] = rating;
      } else if (rating && typeof rating === 'object'){
        result[rating.name || name] = rating.elo || rating.rating || DEFAULT_RATING;
      }
    });
    return result;
  }

  function normalizeRatingBlob(blob){
    if (!blob) return null;
    if (blob.clubs){
      return normalizeRatings(blob.clubs);
    }
    if (blob.index){
      const result = {};
      Object.keys(blob.index).forEach(key=>{
        const entry = blob.index[key];
        if (entry && entry.name){
          result[entry.name] = entry.elo || DEFAULT_RATING;
        }
      });
      return result;
    }
    return null;
  }

  async function loadJson(file){
    if (!file) return null;
    if (isBrowser){
      try{
        const res = await fetch(file, { cache: 'no-cache' });
        if (!res.ok) return null;
        return await res.json();
      }catch(err){
        console.warn('CupSystem: fetch failed for', file, err);
        return null;
      }
    }
    if (!nodeFs || !nodePath) return null;
    try{
      const abs = nodePath.resolve(__dirname, '..', file);
      if (!nodeFs.existsSync(abs)) return null;
      return JSON.parse(nodeFs.readFileSync(abs, 'utf8'));
    }catch(err){
      console.warn('CupSystem: read failed for', file, err);
      return null;
    }
  }

  function readStorage(key){
    if (typeof localStorage === 'undefined') return null;
    try{
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    }catch(err){
      console.warn('CupSystem: unable to read storage', key, err);
      return null;
    }
  }

  CupSystem.normalizeRatingBlob = normalizeRatingBlob;
  CupSystem.loadJson = loadJson;

  global.CupSystem = CupSystem;
  rootMS.CupSystem = CupSystem;
  rootMS.loadCupSystem = (options)=>CupSystem.bootstrap(options);

  if (typeof module !== 'undefined' && module.exports){
    module.exports = { CupSystem };
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
