(function(root){
  const PATH = 'data/club_elos.json';
  const ALIASES = {
    // Premier League
    'brighton':'brightonhovealbion',
    'manchesterutd':'manchesterunited',
    'newcastle':'newcastleunited',
    'tottenham':'tottenhamhotspur',
    'westham':'westhamunited',
    'wolves':'wolverhampton',
    // Bundesliga
    'unionberlin':'1fcunionberlin',
    'koln':'1fckoln',
    // La Liga
    'athleticclub':'athleticclub',
    'athleticclubbilbao':'athleticclub',
    'deportivoalaves':'alaves',
    'elche':'elchecf',
    'getafe':'getafecf',
    'gironafc':'girona',
    'levanteud':'levante',
    'realoviedo':'oviedo',
    // Serie A
    'asroma':'roma',
    'inter':'intermilan',
    'internazionale':'intermilan',
    'fcinternazionale':'intermilan',
    'sassuolo':'ussassuolocalcio',
    'verona':'hellasverona',
    // Ligue 1
    'stadebrestois':'brest',
    'toulouse':'toulousefc',
    'angerssco':'angers'
  };
  let cache = null;
  let pending = null;

  function normalize(name){
    try{
      return (name || '')
        .toString()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g,'')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g,'');
    }catch(_err){
      return (name || '').toString().toLowerCase().replace(/[^a-z0-9]+/g,'');
    }
  }

  function ratingFromElo(elo){
    const base = 80 + (Number(elo) - 1600) / 10;
    return Math.max(60, Math.min(95, Math.round(base)));
  }

  function load(){
    if (cache) return Promise.resolve(cache);
    if (pending) return pending;
    pending = fetch(PATH)
      .then(res=>{
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(data=>{
        const idx = (data && data.index) || {};
        const map = {};
        Object.values(idx).forEach(entry=>{
          if (!entry || !entry.name) return;
          const key = normalize(entry.name);
          if (!key) return;
          const payload = {
            elo: Number(entry.elo || entry.rating || 0) || null,
            country: entry.country || entry.nation || '',
            region: entry.region || entry.continent || ''
          };
          if (!map[key]) map[key] = [];
          map[key].push(payload);
        });
        Object.entries(ALIASES).forEach(([alias, target])=>{
          if (map[alias] || !map[target]) return;
          map[alias] = map[target];
        });
        cache = map;
        return map;
      })
      .catch(err=>{
        console.warn('Club Elo index failed to load', err);
        cache = {};
        return cache;
      })
      .finally(()=>{
        pending = null;
      });
    return pending;
  }

  function pickBest(entries){
    if (!entries || !entries.length) return null;
    return entries.reduce((best, cur)=>{
      if (!best) return cur;
      const eloA = Number(best.elo) || 0;
      const eloB = Number(cur.elo) || 0;
      if (eloB > eloA) return cur;
      return best;
    }, null);
  }

  function get(name){
    if (!cache) return null;
    const list = cache[normalize(name)];
    return pickBest(list);
  }

  root.MS = root.MS || {};
  root.MS.loadClubEloIndex = load;
  root.MS.getClubEloEntry = get;
  root.MS.eloToOverallRating = ratingFromElo;
})(typeof window !== 'undefined' ? window : this);
