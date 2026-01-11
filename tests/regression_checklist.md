# Manual Regression Checklist (Core Modes)

Use this checklist after pulling the updated ZIP to validate that simulation, progression, persistence, and navigation behave correctly.

## Environment
1. Run a local static server (see main response for commands).
2. Use a clean profile or Incognito window once, then repeat in a normal profile.
3. (Optional) Set `localStorage.MS_DEBUG_SIM = "1"` to enable extra diagnostics in the Console.

---

## Quick Match
1. Open `quick_match.html`.
2. Pick teams and start a match.
3. Use Pause/Fast/Quick Sim once each.
4. Confirm:
   - No double-finalization (no duplicated "Final score" entries).
   - Exit returns to the expected page without bounce-back.

## Live Match
1. Open `live_match.html` via any launch flow (quick match or fixtures page).
2. Run to full time.
3. Confirm:
   - The match completes once (no repeated persistence warnings in console).
   - Post-match UI renders once (share widgets, stats).

## League (Custom)
1. Open `league.html` → create a new league.
2. Go to Fixtures.
3. Simulate a single match.
4. Confirm:
   - You return to `league.html#league-fixtures`.
   - The match is marked played.
   - Standings update (P/W/D/L/GF/GA/Pts are consistent; no NaN).
5. If Premium account:
   - Use "Sim" on a round to simulate the whole round.
   - Confirm all matches in that round complete and you remain on the fixtures view.

## Cup (Knockout)
1. Open `cup.html` → create a knockout cup.
2. Simulate a single tie.
3. Confirm:
   - The tie is marked played and winner advances.
4. If Premium account:
   - Use "Sim Round" / round buttons.
   - Confirm the entire round simulates (no partial batch), and progression unlocks the next round.

## Champions League Simulator
1. Open `champions-league-simulator.html`.
2. Simulate a matchday and confirm:
   - All matches in the matchday complete (no partial matchday).
   - Standings/qualifiers update without NaN.
   - Navigation after each live match returns to the simulator.

## World Cup / Other Tournament Pages
1. Open `world-cup-2026.html`.
2. Simulate at least one round/matchday.
3. Confirm:
   - No stuck matchday.
   - Progression occurs.
   - Reloading the page retains progress.

---

## Smoke Test Harness
1. Open `tests/smokeSim.html`.
2. Click **Run smoke suite**.
3. Confirm it reports **PASS** and that totals are >= 50 match operations.
