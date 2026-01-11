
# SoccerFootballSim - Match Simulator — Starter Kit (v3.1, Light Theme)

This is a VS Code–ready static starter kit that implements your blueprint:
- Guest: unlimited quick matches (must re-select teams), randomized stadium, home advantage hidden.
- Free Registered: home advantage visible; 1 Cup + 1 League per 7 days; Team Creator up to 10 teams.
- Premium: unlimited cups/leagues/teams (demo upgrade button available).

## Run locally
1. Open the folder in VS Code.
2. Install "Live Server" extension (Ritwick Dey).
3. Right-click `index.html` → "Open with Live Server".

## Files
- `index.html`, `auth.html`, `dashboard.html`, `quick_match.html`, `create_cup.html`, `create_league.html`, `team_creator.html`
- CSS in `css/` (light theme)
- JS in `js/`
- Sample teams in `data/teams/`

## Notes
- Authentication now uses Firebase Auth (see `assets/js/firebase.js` + `js/auth.js`) with a localStorage fallback for offline demo play, and Premium upgrades run through Stripe Checkout + the Netlify function in `netlify/functions/create-checkout-session.js`.
- Team logos are referenced but not included. Use placeholders in `assets/logos/` or remove `logo` fields.
- Expand the team database as needed by adding more clubs to the JSON files.
- Weekly reset for Free users is handled on sign-in and when checking limits.

## Customize
- Colors: edit CSS variables in `css/style.css`.
- Stadiums: edit the array in `js/quickmatch.js`.
- Rating influence: tweak expected goals formula in `js/quickmatch.js`.
- Club assets: add global logo/kit overrides in `data/team_assets.json` (or create `data/team_assets.local.json`) so every cup/league automatically uses your artwork.
