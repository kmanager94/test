#!/usr/bin/env node
/**
 * Generates club-level Elo seeds by combining all club data files.
 * The output is a lookup JSON consumed by the front-end search module.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const OUTPUT_PATH = path.join(DATA_DIR, 'club_elos.json');
const WEIGHTS_PATH = path.join(DATA_DIR, 'elo_country_weights.json');
const MANUAL_ELO_OVERRIDES = [
  { name: 'CD Tondela', country: 'Portugal', league: 'Liga Portugal 2', region: 'Europe', elo: 1420 },
  { name: 'Eyüpspor', country: 'Turkey', league: 'Süper Lig', region: 'Europe', elo: 1500 },
  { name: 'Como 1907', country: 'Italy', league: 'Serie A', region: 'Europe', elo: 1520 },
  { name: 'US Sassuolo Calcio', country: 'Italy', league: 'Serie A', region: 'Europe', elo: 1560 },
  { name: 'Elche CF', country: 'Spain', league: 'Segunda División', region: 'Europe', elo: 1485 },
  { name: 'AVS Futebol SAD', country: 'Portugal', league: 'Liga Portugal 2', region: 'Europe', elo: 1425 },
  { name: 'Dender', country: 'Belgium', league: 'Pro League 2', region: 'Europe', elo: 1400 },
  { name: 'Zulte Waregem', country: 'Belgium', league: 'Pro League', region: 'Europe', elo: 1460 },
  { name: 'La Louvière', country: 'Belgium', league: 'Pro League 2', region: 'Europe', elo: 1380 },
  { name: 'FC Metz', country: 'France', league: 'Ligue 1', region: 'Europe', elo: 1500 },
  { name: 'Stade Rennais', country: 'France', league: 'Ligue 1', region: 'Europe', elo: 1650 },
  { name: 'Vitória de Guimarães', country: 'Portugal', league: 'Liga Portugal', region: 'Europe', elo: 1580 },
  { name: 'PEC Zwolle', country: 'Netherlands', league: 'Eredivisie', region: 'Europe', elo: 1460 },
  { name: 'SC Heerenveen', country: 'Netherlands', league: 'Eredivisie', region: 'Europe', elo: 1505 },
  { name: 'Vasco da Gama', country: 'Brazil', league: 'Brasileirão', region: 'Americas', elo: 1620 },
  { name: 'Sport Recife', country: 'Brazil', league: 'Brasileirão', region: 'Americas', elo: 1540 },
  { name: 'Paris FC', country: 'France', league: 'Ligue 2', region: 'Europe', elo: 1500 },
  { name: 'Telstar', country: 'Netherlands', league: 'Eredivisie', region: 'Europe', elo: 1535 }
];

const TEAM_SOURCES = [
  { file: 'data/europe_clubs_full_v2.json', parser: parseRegionCountryMap, region: 'Europe' },
  { file: 'data/africa_clubs.json', parser: parseCountryMap, region: 'Africa' },
  { file: 'data/asia_clubs.json', parser: parseCountryMap, region: 'Asia' },
  { file: 'data/americas_clubs.json', parser: parseAmericasMap, region: 'Americas' },
  { file: 'data/brazil_leagues_2025.json', parser: parseCountryLeagueMap, region: 'Americas' },
  { file: 'data/italy_serie_b_2025.json', parser: parseCountryLeagueMap, region: 'Europe' },
  { file: 'data/teams/england_leagues_2025.json', parser: parseCountryLeagueMap, region: 'Europe' },
  { file: 'data/teams/france_leagues_2025.json', parser: parseCountryLeagueMap, region: 'Europe' },
  { file: 'data/teams/germany_2_3_leagues_2025.json', parser: parseCountryLeagueMap, region: 'Europe' },
  { file: 'data/teams/spain_leagues_2025.json', parser: parseCountryLeagueMap, region: 'Europe' },
  { file: 'data/teams/oceania_clubs.json', parser: parseCountryMap, region: 'Oceania' }
];

function loadJson(relPath){
  const filePath = path.join(ROOT, relPath);
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function canonicalContinent(continent){
  const value = (continent || '').toLowerCase();
  if (value.includes('america')) return 'Americas';
  if (value.includes('europe')) return 'Europe';
  if (value.includes('africa')) return 'Africa';
  if (value.includes('asia')) return 'Asia';
  if (value.includes('oceania')) return 'Oceania';
  return continent || 'Global';
}

function pushClub(target, continent, nation, name){
  const cleanName = (name || '').trim();
  if (!cleanName) return;
  target.push({
    continent: canonicalContinent(continent),
    nation: nation || continent || 'Club',
    name: cleanName
  });
}

function addClubsFromEntry(target, continent, pathParts, entry){
  if (!entry) return;
  if (Array.isArray(entry)){
    entry.forEach(club => pushClub(target, continent, pathParts.join(' • '), club));
    return;
  }
  if (typeof entry !== 'object') return;
  if (Array.isArray(entry.clubs)){
    const label = entry.league
      ? [...pathParts, entry.league].filter(Boolean).join(' • ')
      : pathParts.join(' • ');
    entry.clubs.forEach(club => pushClub(target, continent, label, club));
    return;
  }
  for (const [nestedKey, nestedVal] of Object.entries(entry)){
    addClubsFromEntry(target, continent, [...pathParts, nestedKey], nestedVal);
  }
}

function parseCountryMap(data, continent){
  const teams = [];
  if (!data || typeof data !== 'object') return teams;
  for (const [nation, clubs] of Object.entries(data)){
    addClubsFromEntry(teams, continent, [nation], clubs);
  }
  return teams;
}

function parseRegionCountryMap(data, continent){
  const teams = [];
  if (!data || typeof data !== 'object') return teams;
  for (const [, countries] of Object.entries(data)){
    if (Array.isArray(countries)){
      addClubsFromEntry(teams, continent, [], countries);
      continue;
    }
    if (!countries || typeof countries !== 'object') continue;
    for (const [nation, clubs] of Object.entries(countries)){
      addClubsFromEntry(teams, continent, [nation], clubs);
    }
  }
  return teams;
}

function parseCountryLeagueMap(data, continent){
  const teams = [];
  if (!data || typeof data !== 'object') return teams;
  for (const [nation, leagues] of Object.entries(data)){
    if (!leagues || typeof leagues !== 'object') continue;
    for (const [league, clubs] of Object.entries(leagues)){
      addClubsFromEntry(teams, continent, [nation, league], clubs);
    }
  }
  return teams;
}

function parseAmericasMap(data){
  const teams = [];
  if (!data || typeof data !== 'object') return teams;
  for (const [, block] of Object.entries(data)){
    if (Array.isArray(block)){
      addClubsFromEntry(teams, 'Americas', [], block);
      continue;
    }
    if (!block || typeof block !== 'object') continue;
    for (const [nation, entry] of Object.entries(block)){
      addClubsFromEntry(teams, 'Americas', [nation], entry);
    }
  }
  return teams;
}

function parseNationLabel(label){
  if (!label) return { country: '', detail: '' };
  const parts = label.split('•').map(part => part.trim()).filter(Boolean);
  return {
    country: parts[0] || label,
    detail: parts.slice(1).join(' • ')
  };
}

function slugify(value){
  return (value || '')
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function makeKey(country, name){
  const countrySlug = slugify(country || 'global');
  const nameSlug = slugify(name || '');
  return `${countrySlug}::${nameSlug}`;
}

function loadTeams(){
  const teams = [];
  for (const source of TEAM_SOURCES){
    const abs = path.join(ROOT, source.file);
    if (!fs.existsSync(abs)){
      console.warn('Missing source', source.file);
      continue;
    }
    const data = JSON.parse(fs.readFileSync(abs, 'utf8'));
    const parsed = source.parser(data, source.region) || [];
    teams.push(...parsed);
  }
  return teams;
}

function loadWeights(){
  if (!fs.existsSync(WEIGHTS_PATH)){
    throw new Error('Missing weights file: ' + WEIGHTS_PATH);
  }
  return JSON.parse(fs.readFileSync(WEIGHTS_PATH, 'utf8'));
}

function clamp(value, min, max){
  return Math.max(min, Math.min(max, value));
}

function assignRatings(entries, weights){
  const regionDefaults = weights.regions || {};
  const countryOverrides = weights.countries || {};
  const clubOverrides = weights.clubOverrides || {};
  const ratingIndex = {};
  const groups = new Map();

  entries.forEach(entry=>{
    const meta = parseNationLabel(entry.nation);
    const country = meta.country || entry.continent;
    const league = meta.detail || `${country} Top Flight`;
    const key = `${country}::${league}`.toLowerCase();
    if (!groups.has(key)){
      groups.set(key, {
        country,
        league,
        region: entry.continent,
        teams: []
      });
    }
    groups.get(key).teams.push(entry.name);
  });

  for (const group of groups.values()){
    const config = resolveConfig(group.region, group.country, group.league, regionDefaults, countryOverrides);
    const orderedTeams = orderTeams(group.teams, getRankingOverride(group.country, group.league, countryOverrides));
    orderedTeams.forEach((teamName, index)=>{
      const overrideKey = makeKey(group.country, teamName);
      const override = clubOverrides[overrideKey];
      const rating = override
        ? override.elo
        : Math.round(Math.max(config.floor, config.base - config.decay * index));
      const record = {
        name: teamName,
        country: group.country,
        league: group.league,
        region: config.region,
        elo: rating,
        tier: config.tier
      };
      const storeKey = overrideKey;
      if (!ratingIndex[storeKey] || ratingIndex[storeKey].elo < record.elo){
        ratingIndex[storeKey] = record;
      }
    });
  }
  return ratingIndex;
}

function stripYearSuffix(label){
  if (!label) return '';
  return String(label).trim().replace(/\s*\(?\d{4}\)?\s*$/, '').trim();
}

function findLeagueConfig(countryConfig, league){
  if (!countryConfig || !countryConfig.leagues || !league) return null;
  const leagues = countryConfig.leagues;
  if (leagues[league]) return leagues[league];
  const stripped = stripYearSuffix(league);
  if (leagues[stripped]) return leagues[stripped];
  for (const key of Object.keys(leagues)){
    if (stripYearSuffix(key) === stripped){
      return leagues[key];
    }
  }
  return null;
}

function resolveConfig(region, country, league, regionDefaults, countryOverrides){
  const regionDefault = regionDefaults[region] || regionDefaults.Global || { base: 1700, decay: 15, floor: 1250 };
  const countryConfig = countryOverrides[country] || {};
  const leagueOverrides = findLeagueConfig(countryConfig, league);
  return {
    base: (leagueOverrides && leagueOverrides.base) ?? countryConfig.base ?? regionDefault.base,
    decay: (leagueOverrides && leagueOverrides.decay) ?? countryConfig.decay ?? regionDefault.decay,
    floor: (leagueOverrides && leagueOverrides.floor) ?? countryConfig.floor ?? regionDefault.floor,
    region: countryConfig.region || region || 'Global',
    tier: leagueOverrides && leagueOverrides.tier ? leagueOverrides.tier : (countryConfig.tier || 1)
  };
}

function getRankingOverride(country, league, countryOverrides){
  const config = countryOverrides[country];
  if (!config) return null;
  const leagueConfig = findLeagueConfig(config, league);
  if (leagueConfig && Array.isArray(leagueConfig.ranking)){
    return leagueConfig.ranking;
  }
  if (Array.isArray(config.ranking)){
    return config.ranking;
  }
  return null;
}
function orderTeams(teams, ranking){
  const list = [...teams];
  if (!ranking || ranking.length === 0){
    // Preserve source order; many input files are already curated or table-ordered.
    return list;
  }
  const rankMap = new Map();
  ranking.forEach((name, idx)=>{
    rankMap.set(slugify(name), idx);
  });
  return list
    .map((name, idx)=>{
      const key = slugify(name);
      const rank = rankMap.has(key) ? rankMap.get(key) : Number.MAX_SAFE_INTEGER;
      return { name, idx, rank };
    })
    .sort((a,b)=> (a.rank - b.rank) || (a.idx - b.idx))
    .map(x=>x.name);
}

function buildOutput(index){
  const meta = {
    generatedAt: new Date().toISOString(),
    totalClubs: Object.keys(index).length
  };
  return { meta, index };
}

function applyManualOverrides(index){
  MANUAL_ELO_OVERRIDES.forEach(entry=>{
    if (!entry || !entry.name) return;
    const country = entry.country || entry.region || 'Global';
    const key = makeKey(country, entry.name);
    const record = {
      name: entry.name,
      country,
      league: entry.league || `${country} Top Flight`,
      region: entry.region || canonicalContinent(country),
      elo: Math.round(entry.elo || 1600),
      tier: entry.tier || 1
    };
    const existing = index[key];
    if (!existing || (existing.elo || 0) < record.elo){
      index[key] = record;
    }
  });
}

function main(){
  const teams = loadTeams();
  if (!teams.length){
    throw new Error('No clubs discovered. Ensure data files are present.');
  }
  const weights = loadWeights();
  const ratingIndex = assignRatings(teams, weights);
  applyManualOverrides(ratingIndex);
  const output = buildOutput(ratingIndex);
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(output, null, 2));
  console.log(`Generated ${output.meta.totalClubs} club Elo seeds -> ${path.relative(ROOT, OUTPUT_PATH)}`);
}

main();
