/* ================================
   ELO + POSSESSION ENGINE
   (c) plug-and-play for your simulator
   ================================= */

const RNG = (() => {
  // Simple seeded RNG to avoid identical matches when you don't want them.
  let seed = Date.now() % 2147483647;
  return {
    reseed(s) { seed = (s >>> 0) || 1; },
    rand() { seed = (seed * 48271) % 2147483647; return (seed & 2147483647) / 2147483647; },
    normal(mu = 0, sigma = 1) { // Box–Muller
      const u = 1 - RNG.rand(); const v = 1 - RNG.rand();
      return mu + sigma * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    }
  };
})();

/* ================= ELO ================= */

const Elo = {
  // Reasonable defaults; tweak if your league has more parity or chaos.
  K_BASE: 24,
  HOME_ADVANTAGE_ELO: 60, // ~60 Elo for home team
  MOV_MULT: (goalDiff) => 1 + Math.min(goalDiff, 4) * 0.15, // margin of victory multiplier

  expectedScore(eloA, eloB, homeAdvElo = Elo.HOME_ADVANTAGE_ELO, isNeutral = false) {
    const hAdv = isNeutral ? 0 : (Number(homeAdvElo) || Elo.HOME_ADVANTAGE_ELO);
    return 1 / (1 + Math.pow(10, (eloB - (eloA + hAdv)) / 400));
  },

  update({ eloHome, eloAway, homeGoals, awayGoals, isNeutral = false, homeAdvElo }) {
    const hAdv = isNeutral ? 0 : (Number(homeAdvElo) || Elo.HOME_ADVANTAGE_ELO);
    const expH = Elo.expectedScore(eloHome, eloAway, hAdv, isNeutral);
    const expA = 1 - expH;

    const resultH = homeGoals === awayGoals ? 0.5 : (homeGoals > awayGoals ? 1 : 0);
    const resultA = 1 - resultH;

    const gd = Math.abs(homeGoals - awayGoals);
    const mov = Elo.MOV_MULT(gd);

    // Adaptive K: tighten if both teams have high volume of matches
    const K = Elo.K_BASE;

    const newHome = eloHome + K * mov * (resultH - expH);
    const newAway = eloAway + K * mov * (resultA - expA);

    return { newHome, newAway, expH, expA };
  }
};

/* ============== TACTIC & STYLE EFFECTS ON POSSESSION ============== */
/* You can extend this table with your simulator’s tactics.
   Positive = more ball, Negative = concede the ball.
*/
const TACTIC_POSSESSION_BONUS = {
  '4-2-3-1 Narrow (Gegenpress)': +0.03,
  '4-3-3 Holding (DM)': +0.015,
  '4-4-2 (Flat)': 0,
  '3-4-2-1': +0.01,
  '5-3-2': -0.01,
  '4-2-2-2': +0.005,
  'Default': 0
};

const STYLE_MODS = {
  pressHigh: +0.01,
  sitBack: -0.015,
  shortPassing: +0.01,
  direct: -0.01,
};

/* ============== POSSESSION MODEL ==============

We compute a *possession strength* from:
- Elo (logistic-squashed difference)
- Tactic/style modifiers
- Home advantage
- In-match state (leading teams often reduce possession slightly)
- Random micro-variance to keep it organic

Then normalize to 100%.
*/

function logistic(x) { return 1 / (1 + Math.exp(-x)); }

function possessionStrength(team, context) {
  const {
    elo, tactic = 'Default', style = {}, isHome = false,
    goalDelta = 0 // teamGoals - oppGoals
  } = team;

  const { oppElo, isNeutral = false, minute = 0, homeAdvElo = Elo.HOME_ADVANTAGE_ELO } = context;

  // Elo effect (scaled)
  const advPush = (isHome && !isNeutral) ? ((Number(homeAdvElo) || Elo.HOME_ADVANTAGE_ELO) * 0.42) : 0;
  const eloDiff = elo - oppElo + advPush; // home boost scaled down for possession impact
  const eloTerm = (logistic(eloDiff / 120) - 0.5) * 0.18; // max ~±9%

  const tacticTerm = (TACTIC_POSSESSION_BONUS[tactic] ?? 0);

  // Style toggles (booleans)
  let styleTerm = 0;
  Object.keys(STYLE_MODS).forEach(k => {
    if (style[k]) styleTerm += STYLE_MODS[k];
  });

  // Game state: leading may cede a touch of ball, trailing pushes
  const stateTerm = Math.max(-0.02, Math.min(0.02, -0.01 * Math.sign(goalDelta)));

  // Time smoothing (opening minutes looser, later stabilizes)
  const timeDamp = 0.6 + 0.4 * Math.min(minute / 90, 1);

  // Micro-variance (very small; keeps 50/50 from locking)
  const noise = RNG.normal(0, 0.004);

  // Base 50%; add terms then damp
  const raw = 0.5 + (eloTerm + tacticTerm + styleTerm + stateTerm + noise) * timeDamp;

  // Clamp to avoid silly 65–35 outliers except in huge mismatches
  return Math.max(0.40, Math.min(0.60, raw));
}

/* ============== LIVE POSSESSION TICKER ==============

Call this every N milliseconds during the match loop.
It nudges possession towards the target strength smoothly.
*/

function createPossessionTracker() {
  let homeShare = 0.5; // running possession %
  let ticks = 0;

  return {
    step(params) {
      const {
        minute,
        home, away, // { elo, tactic, style:{}, isHome, goals }
        isNeutral = false,
        homeAdvElo = Elo.HOME_ADVANTAGE_ELO,
        stepSeconds = 5 // one update per 5s of match time
      } = params;

      const targetHome = possessionStrength(
        { elo: home.elo, tactic: home.tactic, style: home.style, isHome: true, goalDelta: home.goals - away.goals },
        { oppElo: away.elo, isNeutral, minute, homeAdvElo }
      );
      const homeFromAwayView = 1 - possessionStrength(
        { elo: away.elo, tactic: away.tactic, style: away.style, isHome: false, goalDelta: away.goals - home.goals },
        { oppElo: home.elo, isNeutral, minute, homeAdvElo }
      );

      // Reconcile both targets (average), then ease toward it
      const unifiedTarget = (targetHome + homeFromAwayView) / 2;

      // Ease factor: small to be smooth; faster as ticks increase (stabilize midgame)
      const alpha = Math.min(0.12, 0.05 + ticks * 0.0006);
      homeShare = homeShare + alpha * (unifiedTarget - homeShare);
      homeShare = Math.max(0.33, Math.min(0.67, homeShare)); // safety clamp
      ticks++;

      return {
        home: homeShare,
        away: 1 - homeShare,
        stepSeconds
      };
    },
    snapshot() { return { home: homeShare, away: 1 - homeShare }; }
  };
}

/* ============== STATS ALLOCATOR ==============

Turn possession into realistic stat volumes per phase:
- Shots scale mildly with possession and chance quality (Elo gap & style)
- xG is shots * chanceQuality
- Fouls/offsides/corners loosely tied to territory & style
*/

function allocateStats(possession, ctx) {
  const { minute, totalMinutes = 96, home, away } = ctx; // 90 + stoppage
  const phase = Math.max(1, minute - (minute % 5)); // 5-min blocks

  // Baselines per full match (tweak to taste)
const MATCH_BASE = {
  shots: 24,          // total both teams
  xg: 2.65,            // total both teams
  corners: 10.2,
  fouls: 23.4,
  offsides: 2.8,
  yellows: 3.9,
  reds: 0.15
};

  // Scale by phase time
  const phaseFrac = 5 / totalMinutes;

  // Chance quality bump for stronger Elo
  const eloGap = (home.elo - away.elo) / 400; // ~±0.5 typical
  const homeChanceQ = 1 + Math.max(-0.3, Math.min(0.3, eloGap * 0.6));
  const awayChanceQ = 1 - Math.max(-0.25, Math.min(0.25, eloGap * 0.5));

  // Style multipliers
  const fastPace = (s) => (s.pressHigh || s.direct) ? 1.06 : 1.0;
  const patient = (s) => (s.shortPassing && !s.direct) ? 0.96 : 1.0;

  const homeTempo = fastPace(home.style) * patient(home.style);
  const awayTempo = fastPace(away.style) * patient(away.style);

  // Shots split
  const baseShotsPhase = MATCH_BASE.shots * phaseFrac;
  const homeShotBias = clamp01(0.5 + (possession.home - 0.5) * 0.3);
  const baseHomeShots = baseShotsPhase * homeShotBias;
  const baseAwayShots = Math.max(0, baseShotsPhase - baseHomeShots);
  const homeShotsExp = baseHomeShots * homeTempo;
  const awayShotsExp = baseAwayShots * awayTempo;

  // xG per shot (quality)
  const baseXgPhase = MATCH_BASE.xg * phaseFrac;
  const homeXg = baseXgPhase * (0.5 + (homeChanceQ - 1) * 0.35);
  const awayXg = baseXgPhase - homeXg;

  // Corners scale with attacking territory (possession bias)
  const baseCornersPhase = MATCH_BASE.corners * phaseFrac;
  const expectedHomeOnTarget = homeShotsExp * 0.34;
  const expectedAwayOnTarget = awayShotsExp * 0.34;
  const totalExpectedOnTarget = Math.max(0.1, expectedHomeOnTarget + expectedAwayOnTarget);
  const homeCornersShare = expectedHomeOnTarget / totalExpectedOnTarget;
  const homeCorners = baseCornersPhase * homeCornersShare;
  const awayCorners = baseCornersPhase - homeCorners;

  // Fouls & offsides
  const aggressionBump = (style)=> (style.pressHigh ? 0.12 : 0) + (style.direct ? 0.05 : 0) - (style.sitBack ? 0.08 : 0);
  const homeAgg = 1 + aggressionBump(home.style);
  const awayAgg = 1 + aggressionBump(away.style);
  const baseFoulsPhase = MATCH_BASE.fouls * phaseFrac;
  const homeFoulShare = clamp01(0.5 + (possession.away - 0.5) * 0.25);
  const weightHome = homeFoulShare * homeAgg;
  const weightAway = (1 - homeFoulShare) * awayAgg;
  const weightTotal = Math.max(0.01, weightHome + weightAway);
  const homeFouls = baseFoulsPhase * (weightHome / weightTotal);
  const awayFouls = Math.max(0, baseFoulsPhase - homeFouls);

  const baseOffsidesPhase = MATCH_BASE.offsides * phaseFrac;
  const homeOffsides = baseOffsidesPhase * clamp01(0.5 + (homeTempo - 1) * 0.4);
  const awayOffsides = baseOffsidesPhase - homeOffsides;

  // Discipline (per-foul conversion)
  const yellowPerFoul = MATCH_BASE.yellows / MATCH_BASE.fouls;
  const redPerFoul = MATCH_BASE.reds / MATCH_BASE.fouls;
  const homeYellows = homeFouls * yellowPerFoul;
  const awayYellows = awayFouls * yellowPerFoul;
  const homeReds = homeFouls * redPerFoul;
  const awayReds = awayFouls * redPerFoul;

  // Realizations with small randomness
  const jitter = (x) => Math.max(0, Math.round(x + RNG.normal(0, 0.25)));
  return {
    shots: { home: jitter(homeShotsExp), away: jitter(awayShotsExp) },
    xg:    { home: +(homeXg + RNG.normal(0, 0.05)).toFixed(2), away: +(awayXg + RNG.normal(0, 0.05)).toFixed(2) },
    corners: { home: jitter(homeCorners), away: jitter(awayCorners) },
    fouls: { home: jitter(homeFouls), away: jitter(awayFouls) },
    offsides: { home: jitter(homeOffsides), away: jitter(awayOffsides) },
    yellows: { home: jitterCard(homeYellows), away: jitterCard(awayYellows) },
    reds: { home: jitterRare(homeReds), away: jitterRare(awayReds) }
  };
}

function clamp01(value){
  return Math.max(0, Math.min(1, value));
}

function jitterCard(x){
  const base = x + RNG.normal(0, 0.1);
  return Math.max(0, +(base).toFixed(2));
}

function jitterRare(x){
  const base = x + RNG.normal(0, 0.05);
  return Math.max(0, +(base).toFixed(3));
}

/* ============== GOALS FROM xG (simple) ============== */

function goalsFromXg(xg) {
  // Convert xG to discrete goals—Skellam-ish via Poisson assumes independence
  const poisson = (lambda) => {
    // Knuth’s
    const L = Math.exp(-lambda);
    let k = 0, p = 1;
    do { k++; p *= RNG.rand(); } while (p > L);
    return k - 1;
  };
  return { home: poisson(Math.max(0, xg.home)), away: poisson(Math.max(0, xg.away)) };
}

/* ============== PUBLIC API ============== */

const EloModule = {
  EloEngine: Elo,
  makePossessionTracker: () => createPossessionTracker(),
  computePhaseStats: (possessionSnapshot, ctx) => allocateStats(possessionSnapshot, ctx),
  simulateGoalsFromXg: (xg) => goalsFromXg(xg),
  setSeed: (s) => RNG.reseed(s)
};

if (typeof window !== 'undefined'){
  window.EloSim = EloModule;
}

if (typeof module !== 'undefined' && module.exports){
  module.exports = EloModule;
}
