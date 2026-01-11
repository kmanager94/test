// =======================================
// UEFA Champions League – Schedule & Logic
// Standalone JS file for SoccerFootballSim
// =======================================

// -------------------------------
// 1) GROUP STAGE / LEAGUE SCHEDULE
// (Matchdays 1–8, no dates, no scores)
// -------------------------------

const STATIC_CHAMPIONS_LEAGUE_SCHEDULE = {
  1: [
    { home: "Athletic Bilbao", away: "Arsenal" },
    { home: "PSV Eindhoven", away: "Union Saint-Gilloise" },
    { home: "Juventus", away: "Borussia Dortmund" },
    { home: "Real Madrid", away: "Marseille" },
    { home: "Benfica", away: "Qarabağ" },
    { home: "Tottenham Hotspur", away: "Villarreal" },
    { home: "Olympiacos", away: "Pafos" },
    { home: "Slavia Prague", away: "Bodø/Glimt" },
    { home: "Ajax", away: "Inter Milan" },
    { home: "Bayern Munich", away: "Chelsea" },
    { home: "Liverpool", away: "Atlético Madrid" },
    { home: "Paris Saint-Germain", away: "Atalanta" },
    { home: "Club Brugge", away: "Monaco" },
    { home: "Copenhagen", away: "Bayer Leverkusen" },
    { home: "Eintracht Frankfurt", away: "Galatasaray" },
    { home: "Manchester City", away: "Napoli" },
    { home: "Newcastle United", away: "Barcelona" },
    { home: "Sporting CP", away: "Kairat" }
  ],

  2: [
    { home: "Atalanta", away: "Club Brugge" },
    { home: "Kairat", away: "Real Madrid" },
    { home: "Atlético Madrid", away: "Eintracht Frankfurt" },
    { home: "Chelsea", away: "Benfica" },
    { home: "Inter Milan", away: "Slavia Prague" },
    { home: "Bodø/Glimt", away: "Tottenham Hotspur" },
    { home: "Galatasaray", away: "Liverpool" },
    { home: "Marseille", away: "Ajax" },
    { home: "Pafos", away: "Bayern Munich" },
    { home: "Qarabağ", away: "Copenhagen" },
    { home: "Union Saint-Gilloise", away: "Newcastle United" },
    { home: "Arsenal", away: "Olympiacos" },
    { home: "Monaco", away: "Manchester City" },
    { home: "Bayer Leverkusen", away: "PSV Eindhoven" },
    { home: "Borussia Dortmund", away: "Athletic Bilbao" },
    { home: "Barcelona", away: "Paris Saint-Germain" },
    { home: "Napoli", away: "Sporting CP" },
    { home: "Villarreal", away: "Juventus" }
  ],

  3: [
    { home: "Barcelona", away: "Olympiacos" },
    { home: "Kairat", away: "Pafos" },
    { home: "Arsenal", away: "Atlético Madrid" },
    { home: "Bayer Leverkusen", away: "Paris Saint-Germain" },
    { home: "Copenhagen", away: "Borussia Dortmund" },
    { home: "Newcastle United", away: "Benfica" },
    { home: "PSV Eindhoven", away: "Napoli" },
    { home: "Union Saint-Gilloise", away: "Inter Milan" },
    { home: "Villarreal", away: "Manchester City" },
    { home: "Athletic Bilbao", away: "Qarabağ" },
    { home: "Galatasaray", away: "Bodø/Glimt" },
    { home: "Monaco", away: "Tottenham Hotspur" },
    { home: "Atalanta", away: "Slavia Prague" },
    { home: "Chelsea", away: "Ajax" },
    { home: "Eintracht Frankfurt", away: "Liverpool" },
    { home: "Bayern Munich", away: "Club Brugge" },
    { home: "Real Madrid", away: "Juventus" },
    { home: "Sporting CP", away: "Marseille" }
  ],

  4: [
    { home: "Slavia Prague", away: "Arsenal" },
    { home: "Napoli", away: "Eintracht Frankfurt" },
    { home: "Atlético Madrid", away: "Union Saint-Gilloise" },
    { home: "Bodø/Glimt", away: "Monaco" },
    { home: "Juventus", away: "Sporting CP" },
    { home: "Liverpool", away: "Real Madrid" },
    { home: "Olympiacos", away: "PSV Eindhoven" },
    { home: "Paris Saint-Germain", away: "Bayern Munich" },
    { home: "Tottenham Hotspur", away: "Copenhagen" },
    { home: "Pafos", away: "Villarreal" },
    { home: "Qarabağ", away: "Chelsea" },
    { home: "Ajax", away: "Galatasaray" },
    { home: "Club Brugge", away: "Barcelona" },
    { home: "Inter Milan", away: "Kairat" },
    { home: "Manchester City", away: "Borussia Dortmund" },
    { home: "Newcastle United", away: "Athletic Bilbao" },
    { home: "Marseille", away: "Atalanta" },
    { home: "Benfica", away: "Bayer Leverkusen" }
  ],

  5: [
    { home: "Ajax", away: "Benfica" },
    { home: "Galatasaray", away: "Union Saint-Gilloise" },
    { home: "Borussia Dortmund", away: "Villarreal" },
    { home: "Chelsea", away: "Barcelona" },
    { home: "Bodø/Glimt", away: "Juventus" },
    { home: "Manchester City", away: "Bayer Leverkusen" },
    { home: "Marseille", away: "Newcastle United" },
    { home: "Slavia Prague", away: "Athletic Bilbao" },
    { home: "Napoli", away: "Qarabağ" },
    { home: "Copenhagen", away: "Kairat" },
    { home: "Pafos", away: "Monaco" },
    { home: "Arsenal", away: "Bayern Munich" },
    { home: "Atlético Madrid", away: "Inter Milan" },
    { home: "Eintracht Frankfurt", away: "Atalanta" },
    { home: "Liverpool", away: "PSV Eindhoven" },
    { home: "Olympiacos", away: "Real Madrid" },
    { home: "Paris Saint-Germain", away: "Tottenham Hotspur" },
    { home: "Sporting CP", away: "Club Brugge" }
  ],

  6: [
    { home: "Kairat", away: "Olympiacos" },
    { home: "Bayern Munich", away: "Sporting CP" },
    { home: "Monaco", away: "Galatasaray" },
    { home: "Atalanta", away: "Chelsea" },
    { home: "Barcelona", away: "Eintracht Frankfurt" },
    { home: "Inter Milan", away: "Liverpool" },
    { home: "PSV Eindhoven", away: "Atlético Madrid" },
    { home: "Union Saint-Gilloise", away: "Marseille" },
    { home: "Tottenham Hotspur", away: "Slavia Prague" },
    { home: "Qarabağ", away: "Ajax" },
    { home: "Villarreal", away: "Copenhagen" },
    { home: "Athletic Bilbao", away: "Paris Saint-Germain" },
    { home: "Bayer Leverkusen", away: "Newcastle United" },
    { home: "Borussia Dortmund", away: "Bodø/Glimt" },
    { home: "Club Brugge", away: "Arsenal" },
    { home: "Juventus", away: "Pafos" },
    { home: "Real Madrid", away: "Manchester City" },
    { home: "Benfica", away: "Napoli" }
  ],

  7: [
    { home: "Kairat", away: "Club Brugge" },
    { home: "Bodø/Glimt", away: "Manchester City" },
    { home: "Copenhagen", away: "Napoli" },
    { home: "Inter Milan", away: "Arsenal" },
    { home: "Olympiacos", away: "Bayer Leverkusen" },
    { home: "Real Madrid", away: "Monaco" },
    { home: "Sporting CP", away: "Paris Saint-Germain" },
    { home: "Tottenham Hotspur", away: "Borussia Dortmund" },
    { home: "Villarreal", away: "Ajax" },
    { home: "Galatasaray", away: "Atlético Madrid" },
    { home: "Qarabağ", away: "Eintracht Frankfurt" },
    { home: "Atalanta", away: "Athletic Bilbao" },
    { home: "Chelsea", away: "Pafos" },
    { home: "Bayern Munich", away: "Union Saint-Gilloise" },
    { home: "Juventus", away: "Benfica" },
    { home: "Newcastle United", away: "PSV Eindhoven" },
    { home: "Marseille", away: "Liverpool" },
    { home: "Slavia Prague", away: "Barcelona" }
  ],

  8: [
    { home: "Ajax", away: "Olympiacos" },
    { home: "Arsenal", away: "Kairat" },
    { home: "Monaco", away: "Juventus" },
    { home: "Athletic Bilbao", away: "Sporting CP" },
    { home: "Atlético Madrid", away: "Bodø/Glimt" },
    { home: "Bayer Leverkusen", away: "Villarreal" },
    { home: "Borussia Dortmund", away: "Inter Milan" },
    { home: "Club Brugge", away: "Marseille" },
    { home: "Eintracht Frankfurt", away: "Tottenham Hotspur" },
    { home: "Barcelona", away: "Copenhagen" },
    { home: "Liverpool", away: "Qarabağ" },
    { home: "Manchester City", away: "Galatasaray" },
    { home: "Pafos", away: "Slavia Prague" },
    { home: "Paris Saint-Germain", away: "Newcastle United" },
    { home: "PSV Eindhoven", away: "Bayern Munich" },
    { home: "Union Saint-Gilloise", away: "Atalanta" },
    { home: "Benfica", away: "Real Madrid" },
    { home: "Napoli", away: "Chelsea" }
  ]
};

// -------------------------------------
// 1b) Helpers for randomized schedule generation
// -------------------------------------

const CHAMPIONS_LEAGUE_TEAMS = [
  "Ajax",
  "Arsenal",
  "Atalanta",
  "Athletic Bilbao",
  "Atlético Madrid",
  "Barcelona",
  "Bayer Leverkusen",
  "Bayern Munich",
  "Benfica",
  "Bodø/Glimt",
  "Borussia Dortmund",
  "Chelsea",
  "Club Brugge",
  "Copenhagen",
  "Eintracht Frankfurt",
  "Galatasaray",
  "Inter Milan",
  "Juventus",
  "Kairat",
  "Liverpool",
  "Manchester City",
  "Marseille",
  "Monaco",
  "Napoli",
  "Newcastle United",
  "Olympiacos",
  "PSV Eindhoven",
  "Pafos",
  "Paris Saint-Germain",
  "Qarabağ",
  "Real Madrid",
  "Slavia Prague",
  "Sporting CP",
  "Tottenham Hotspur",
  "Union Saint-Gilloise",
  "Villarreal"
];

const CHAMPIONS_SCHEDULE_KEY = "MS_CL_SCHEDULE_V2";

function addHomeAdvantage(scheduleObj) {
  const clone = {};
  Object.keys(scheduleObj || {}).forEach(matchday => {
    clone[matchday] = (scheduleObj[matchday] || []).map(m => ({
      ...m,
      homeAdvantage: true
    }));
  });
  return clone;
}

const FALLBACK_CHAMPIONS_LEAGUE_SCHEDULE = addHomeAdvantage(
  STATIC_CHAMPIONS_LEAGUE_SCHEDULE
);

function maxSideRun(scheduleObj) {
  const streak = new Map();
  const last = new Map();
  let worst = 0;
  const days = Object.keys(scheduleObj || {})
    .map(n => parseInt(n, 10))
    .filter(n => !Number.isNaN(n))
    .sort((a, b) => a - b);
  days.forEach(day => {
    (scheduleObj[day] || []).forEach(match => {
      const homeStreak = last.get(match.home) === "home" ? (streak.get(match.home) || 0) + 1 : 1;
      const awayStreak = last.get(match.away) === "away" ? (streak.get(match.away) || 0) + 1 : 1;
      streak.set(match.home, homeStreak);
      streak.set(match.away, awayStreak);
      last.set(match.home, "home");
      last.set(match.away, "away");
      worst = Math.max(worst, homeStreak, awayStreak);
    });
  });
  return worst;
}

function orderScheduleWithCap(scheduleObj, cap) {
  const capVal = cap && Number.isFinite(cap) ? cap : 2;
  const rounds = Object.keys(scheduleObj || {}).map(key => ({
    round: Number(key),
    matches: (scheduleObj[key] || []).map(m => ({ ...m }))
  }));
  const shuffle = list => {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--){
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };
  for (let attempt = 0; attempt < 200; attempt++){
    const remaining = shuffle(rounds);
    const streak = new Map();
    const last = new Map();
    const ordered = [];
    let failed = false;
    while (remaining.length){
      const candidates = remaining.filter(round=>{
        return (round.matches || []).every(m=>{
          const hLast = last.get(m.home);
          const aLast = last.get(m.away);
          const hCount = hLast === "home" ? (streak.get(m.home) || 0) + 1 : 1;
          const aCount = aLast === "away" ? (streak.get(m.away) || 0) + 1 : 1;
          return hCount <= capVal && aCount <= capVal;
        });
      });
      if (!candidates.length){ failed = true; break; }
      const choice = candidates[Math.floor(Math.random() * candidates.length)];
      ordered.push(choice);
      remaining.splice(remaining.indexOf(choice), 1);
      choice.matches.forEach(m=>{
        const hLast = last.get(m.home);
        const aLast = last.get(m.away);
        streak.set(m.home, hLast === "home" ? (streak.get(m.home) || 0) + 1 : 1);
        streak.set(m.away, aLast === "away" ? (streak.get(m.away) || 0) + 1 : 1);
        last.set(m.home, "home");
        last.set(m.away, "away");
      });
    }
    if (!failed){
      const mapped = {};
      ordered.forEach((round, idx)=>{
        mapped[idx + 1] = (round.matches || []).map(m => ({ ...m, homeAdvantage: m.homeAdvantage !== false }));
      });
      return mapped;
    }
  }
  return scheduleObj;
}

function readStoredChampionsLeagueSchedule() {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(CHAMPIONS_SCHEDULE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return addHomeAdvantage(parsed);
  } catch (_err) {
    return null;
  }
}

function saveChampionsLeagueSchedule(scheduleObj) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(CHAMPIONS_SCHEDULE_KEY, JSON.stringify(scheduleObj || {}));
  } catch (_err) {}
}

function buildRandomChampionsLeagueSchedule() {
  let best = null;
  let bestRun = Infinity;
  if (
    typeof window !== "undefined" &&
    window.MS &&
    typeof window.MS.buildBalancedRoundRobinSchedule === "function"
  ) {
    for (let attempt = 0; attempt < 60; attempt++){
      try {
        const rounds = window.MS.buildBalancedRoundRobinSchedule(CHAMPIONS_LEAGUE_TEAMS, {
          doubleRound: false,
          roundLimit: 8,
          maxHomeStreak: 2
        });
        if (Array.isArray(rounds) && rounds.length) {
          const rawSchedule = {};
          rounds.forEach((round, idx) => {
            const matches = (round.matches || round).map(m => ({
              home: m.home,
              away: m.away,
              homeAdvantage: true
            }));
            rawSchedule[idx + 1] = matches;
          });
          let schedule = orderScheduleWithCap(rawSchedule, 2);
          const run = maxSideRun(schedule);
          if (run < bestRun) {
            bestRun = run;
            best = schedule;
          }
          if (Object.keys(schedule).length === 8 && run <= 2) {
            return schedule;
          }
        }
      } catch (_err) {}
    }
  }
  const fallback = orderScheduleWithCap(
    addHomeAdvantage(FALLBACK_CHAMPIONS_LEAGUE_SCHEDULE),
    2
  );
  const fallbackRun = maxSideRun(fallback);
  if (best && bestRun <= fallbackRun) return best;
  return fallback;
}

function ensureChampionsLeagueSchedule() {
  const stored = readStoredChampionsLeagueSchedule();
  if (stored && Object.keys(stored).length) {
    const run = maxSideRun(stored);
    if (run <= 2) return stored;
    const repaired = orderScheduleWithCap(stored, 2);
    saveChampionsLeagueSchedule(repaired);
    return repaired;
  }
  const fresh = buildRandomChampionsLeagueSchedule();
  saveChampionsLeagueSchedule(fresh);
  return fresh;
}

function resetChampionsLeagueSchedule() {
  const fresh = buildRandomChampionsLeagueSchedule();
  saveChampionsLeagueSchedule(fresh);
  return fresh;
}

const championsLeagueSchedule = ensureChampionsLeagueSchedule();

// -------------------------------
// 2) ADVANCEMENT / SEEDING RULES
// -------------------------------

// Positions 1–36 in the final league table:
const championsLeagueAdvancementRules = [
  {
    from: 1,
    to: 8,
    stageId: "round_of_16",
    stageName: "Round of 16",
    seeded: true
  },
  {
    from: 9,
    to: 16,
    stageId: "knockout_playoffs",
    stageName: "Knockout phase play-offs",
    seeded: true
  },
  {
    from: 17,
    to: 24,
    stageId: "knockout_playoffs",
    stageName: "Knockout phase play-offs",
    seeded: false
  }
  // 25–36: eliminated
];

function getAdvancementByPosition(position) {
  for (const rule of championsLeagueAdvancementRules) {
    if (position >= rule.from && position <= rule.to) {
      return {
        stageId: rule.stageId,
        stageName: rule.stageName,
        seeded: rule.seeded
      };
    }
  }
  return {
    stageId: "eliminated",
    stageName: "Eliminated",
    seeded: false
  };
}

// sortedTable: best → worst
// e.g. [{ team: "Real Madrid", points: 22, gd: 15 }, ...]
function applyChampionsLeagueAdvancement(sortedTable) {
  return sortedTable.map((row, index) => {
    const position = index + 1;
    const adv = getAdvancementByPosition(position);
    return {
      ...row,
      position,
      ...adv
    };
  });
}

// -------------------------------
// 3) KNOCKOUT SETTINGS & HELPERS
// -------------------------------

const knockoutSettings = {
  twoLeggedRounds: ["playoffs", "round_of_16", "quarterfinals", "semi_finals"],
  finalTwoLegged: false,
  homeAdvantage: true
};

// Create one two-legged tie object
// seededTeam gets the 2nd leg at home
function createTwoLeggedTie(roundId, tieIndex, seededTeamName, unseededTeamName) {
  return {
    id: `${roundId}_T${tieIndex}`,
    roundId,
    seededTeam: seededTeamName,
    unseededTeam: unseededTeamName,
    legs: [
      {
        leg: 1,
        home: unseededTeamName,
        away: seededTeamName,
        homeAdvantage: true
      },
      {
        leg: 2,
        home: seededTeamName,
        away: unseededTeamName,
        homeAdvantage: true
      }
    ]
  };
}

// 9–16 (seeded) vs 17–24 (unseeded)
// table = result of applyChampionsLeagueAdvancement
function buildKnockoutPlayoffTies(table) {
  const seeded = table
    .filter(t => t.stageId === "knockout_playoffs" && t.seeded)
    .sort((a, b) => a.position - b.position);   // 9–16

  const unseeded = table
    .filter(t => t.stageId === "knockout_playoffs" && !t.seeded)
    .sort((a, b) => a.position - b.position);   // 17–24

  const ties = [];
  for (let i = 0; i < seeded.length; i++) {
    const s = seeded[i];                         // 9,10,...,16
    const u = unseeded[unseeded.length - 1 - i]; // 24,23,...,17
    ties.push(createTwoLeggedTie("playoffs", i + 1, s.team, u.team));
  }
  return ties;
}

// Round of 16: top 8 vs playoff winners
// playoffWinnersInAnyOrder: ["Team A", "Team B", ...] (8 teams)
function buildRoundOf16Ties(table, playoffWinnersInAnyOrder) {
  const top8 = table
    .filter(t => t.stageId === "round_of_16")
    .sort((a, b) => a.position - b.position); // 1–8

  const ties = [];
  for (let i = 0; i < top8.length; i++) {
    const seededTeamName = top8[i].team;
    const unseededTeamName =
      playoffWinnersInAnyOrder[playoffWinnersInAnyOrder.length - 1 - i];
    ties.push(
      createTwoLeggedTie("round_of_16", i + 1, seededTeamName, unseededTeamName)
    );
  }
  return ties;
}

// Generic 2-leg rounds (QF, SF, etc.)
// teamsInOrder: ["Winner R16_1", "Winner R16_2", ...]
function buildTwoLeggedRound(roundId, teamsInOrder) {
  const ties = [];
  for (let i = 0; i < teamsInOrder.length; i += 2) {
    const teamA = teamsInOrder[i];
    const teamB = teamsInOrder[i + 1];
    ties.push(createTwoLeggedTie(roundId, i / 2 + 1, teamA, teamB));
  }
  return ties;
}

// Final – neutral by default
function buildFinalTie(team1, team2) {
  if (knockoutSettings.finalTwoLegged) {
    return buildTwoLeggedRound("final", [team1, team2])[0];
  }
  return {
    id: "final",
    roundId: "final",
    neutralVenue: true,
    legs: [
      {
        leg: 1,
        home: team1,
        away: team2,
        homeAdvantage: false // neutral
      }
    ]
  };
}

// ------------------------------------
// 4) EXPORT TO GLOBAL (BROWSER USAGE)
// ------------------------------------

if (typeof window !== "undefined") {
  window.championsLeagueSchedule = championsLeagueSchedule;
  window.resetChampionsLeagueSchedule = resetChampionsLeagueSchedule;
  window.championsLeagueTeams = CHAMPIONS_LEAGUE_TEAMS;
  window.championsLeagueAdvancementRules = championsLeagueAdvancementRules;
  window.getAdvancementByPosition = getAdvancementByPosition;
  window.applyChampionsLeagueAdvancement = applyChampionsLeagueAdvancement;
  window.knockoutSettings = knockoutSettings;
  window.createTwoLeggedTie = createTwoLeggedTie;
  window.buildKnockoutPlayoffTies = buildKnockoutPlayoffTies;
  window.buildRoundOf16Ties = buildRoundOf16Ties;
  window.buildTwoLeggedRound = buildTwoLeggedRound;
  window.buildFinalTie = buildFinalTie;
}
