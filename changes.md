# Patch: Realism & Elo Fixes (2025-11-10)

This patch focuses on **more realistic Elo-driven outcomes** and **stat lines**, plus minor bug fixes.

## Highlights

- **Goal model now uses Elo**: `planGoalCounts()` replaced with an Elo-expected-score–driven Poisson model. Stronger teams have a realistic edge; home advantage is handled via the Elo engine’s `HOME_ADVANTAGE_ELO`.
- **Shots on target fixed**: On-target ratios reduced to realistic ranges (~30–36%), eliminating inflated SoT.
- **Saves made realistic**: No artificial minimum of 2 saves; they now depend on shots on target.
- **Offsides trimmed**: Reduced to realistic frequencies.
- **Possession & match baselines tuned**:
  - Total shots baseline: **24** (both teams).
  - Total xG baseline: **2.65**.
  - Possession clamps widened slightly (33–67% tracker, 40–60% phase target) to allow genuine dominance without absurd extremes.

## Files touched

- `js/live_match.js`
  - `planGoalCounts()` — **rewritten** to use Elo expected score and Poisson.
  - `splitShots()` — SoT ratio narrowed to _0.30 + rand(0–0.06)_.
  - `generateStats()` — SoT ratios narrowed; offsides upper bound reduced; saves computation no longer forced ≥2.
- `js/elo_possession.js`
  - `MATCH_BASE` — `shots: 24`, `xg: 2.65`, `offsides: 2.8`.
  - Possession ELO term: home boost from **+35 → +25 Elo** in possession calc.
  - Phase clamp widened from **0.42–0.58 → 0.40–0.60**.
  - Tracker clamp widened from **35–65% → 33–67%**.

## Why these changes?

- **Elo → goals**: Previously goals were planned from a raw rating diff, not Elo’s expected score; outcomes could skew and conflict with the engine’s possession/shots. The new model aligns goals with Elo expectations **and** the rest of the engine.
- **Stat realism**: Top-league averages (2018–2025) cluster around ~24–26 shots, ~2.6–2.8 xG, ~10 corners, ~3–4 yellows, and SoT shares ~30–36%. The patch centers on those.
- **Home advantage**: Reduced in possession weighting to avoid over-dominance while still observable in outcomes.

## Dev notes

- If you want continent/country/league-specific home advantage, expose team `region` in the match payload and call a region-aware `homeAdv` in `elo_possession.js`.
- `data/club_elos.json` already seeds plausible strengths. To re-seed from source lists, run:
  ```bash
  node scripts/build_club_elos.js
  ```
  (Weights live in `data/elo_country_weights.json`.)

## Optional follow-ups (not required for this patch)

- Use `phaseStats.xg` to schedule higher-probability goal minutes (Dixon–Coles style thinning).
- Add region-aware home advantage map (Americas +5–10 Elo vs Europe, etc.) if you pass `homeRegion` in the live payload.
- Calibrate K-factors per competition type (league vs. cup vs. friendly) if you start persisting ratings in `data/elo_ratings.json`.

— Generated automatically as part of the **Realism & Elo Fixes** patch.