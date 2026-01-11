#!/usr/bin/env node
/**
 * Quick distribution check for club Elo seeds.
 * Prints counts and basic stats by region and by country.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CLUB_ELOS = path.join(ROOT, 'data', 'club_elos.json');

function load(){
  const raw = JSON.parse(fs.readFileSync(CLUB_ELOS, 'utf8'));
  return raw.index || {};
}

function stats(values){
  values = values.slice().sort((a,b)=>a-b);
  const n = values.length;
  const sum = values.reduce((a,b)=>a+b,0);
  const mean = sum / Math.max(1,n);
  const p = (q)=>values[Math.max(0, Math.min(n-1, Math.floor(q*(n-1))))];
  return { n, min: values[0], p5: p(0.05), p25: p(0.25), p50: p(0.5), p75: p(0.75), p95: p(0.95), max: values[n-1], mean: Math.round(mean*10)/10 };
}

function main(){
  const idx = load();
  const byRegion = new Map();
  const byCountry = new Map();
  for (const [key, rec] of Object.entries(idx)){
    const r = rec.region || 'Global';
    const c = rec.country || 'Country';
    (byRegion.get(r) || byRegion.set(r, []).get(r)).push(rec.elo);
    (byCountry.get(c) || byCountry.set(c, []).get(c)).push(rec.elo);
  }
  console.log('=== Elo seeds by region ===');
  for (const [r,list] of byRegion.entries()){
    const s = stats(list);
    console.log(`${r.padEnd(10)} n=${s.n} min=${s.min} p25=${s.p25} p50=${s.p50} p75=${s.p75} p95=${s.p95} max=${s.max} mean=${s.mean}`);
  }
  console.log('\n=== Top countries (by max) ===');
  const countries = Array.from(byCountry.entries()).map(([k,v])=>[k, stats(v)]);
  countries.sort((a,b)=>b[1].max - a[1].max);
  for (const [c, s] of countries.slice(0, 15)){
    console.log(`${c.padEnd(18)} n=${s.n} min=${s.min} p25=${s.p25} p50=${s.p50} p75=${s.p75} p95=${s.p95} max=${s.max} mean=${s.mean}`);
  }
}
main();