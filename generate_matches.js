// generate_matches.js — JSON-based match page generator
// © SoccerFootballSim — fixed to parse <script type="application/json"> blocks properly.

const fs = require("fs");
const path = require("path");
const cheerio = require("cheerio");

const SITE_BASE_URL = "https://soccerfootballsim.com";

const MATCHDAY_HTML = path.join(__dirname, "match-of-the-day", "index.html");
const MATCHES_ROOT = path.join(__dirname, "matches");
const MATCHDAY_DAILY_ROOT = path.join(__dirname, "match-of-the-day");
const SITEMAP_PATH = path.join(__dirname, "sitemap.xml");

// --------------------------------
// Utilities
// --------------------------------

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function slugify(str) {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/fc|cd|sc|ud|cf|fk|vv|ac|1\.|sv|jk/gi, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function niceDate(date) {
  const [y, m, d] = date.split("-");
  return `${d}/${m}/${y}`;
}

function niceDateLong(date) {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

// --------------------------------
// Load master HTML + extract JSON matchday data
// --------------------------------

function loadMatchdayJson() {
  if (!fs.existsSync(MATCHDAY_HTML)) {
    console.error("❌ ERROR: match-of-the-day/index.html not found.");
    process.exit(1);
  }

  const html = fs.readFileSync(MATCHDAY_HTML, "utf8");
  const $ = cheerio.load(html);

  const datasets = [];

  $('script.matchday-json[type="application/json"]').each((i, el) => {
    try {
      const txt = $(el).html();
      const obj = JSON.parse(txt);

      if (obj.date && Array.isArray(obj.matches)) {
        datasets.push(obj);
      }
    } catch (err) {
      console.error("⚠️ JSON parse error:", err);
    }
  });

  return datasets;
}

// --------------------------------
// Build individual match pages
// --------------------------------

function makeMatchPage(match) {
  const { date, home, away, league, ko } = match;

  const pretty = niceDate(date);
  const title = `${home} vs ${away} - Match Simulator & Predictions (${pretty})`;

  const slug = `${slugify(home)}-vs-${slugify(away)}`;
  const url = `${SITE_BASE_URL}/matches/${date}/${slug}.html`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SportsEvent",
    name: `${home} vs ${away}`,
    startDate: ko ? `${date}T${ko}:00` : date,
    homeTeam: { "@type": "SportsTeam", name: home },
    awayTeam: { "@type": "SportsTeam", name: away },
    location: { "@type": "Place", name: league },
    description: `Simulate ${home} vs ${away} using SoccerFootballSim.`,
  };

  return `
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<meta name="description" content="Simulate ${home} vs ${away} in ${league}. Live match engine, probability model, and instant results.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="canonical" href="${url}">
<script type="application/ld+json">${JSON.stringify(jsonLd, null, 2)}</script>
<link rel="stylesheet" href="/assets/css/matchday.css">
</head>
<body>

<header class="match-page-header">
  <h1>${home} vs ${away}</h1>
  <p>${league}</p>
  <p>${pretty}${ko ? " • Kickoff: " + ko : ""}</p>
</header>

<main>
  <a href="quick_match.html?home=${encodeURIComponent(home)}&away=${encodeURIComponent(away)}" class="simulate-btn">
    Simulate ${home} vs ${away}
  </a>
</main>

</body>
</html>
  `;
}

// --------------------------------
// Generate all match pages and daily pages
// --------------------------------

function generateMatches(datasets) {
  const matchUrls = [];

  datasets.forEach((day) => {
    const date = day.date;

    const dailyDir = path.join(MATCHDAY_DAILY_ROOT, date);
    ensureDir(dailyDir);

    const pretty = niceDateLong(date);
    const dailyUrl = `${SITE_BASE_URL}/match-of-the-day/${date}/`;

    // build daily page HTML
    let dailyHtml = `
<!doctype html>
<html>
<head>
<title>Matches of ${pretty} | Matchday Simulator</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="canonical" href="${dailyUrl}">
</head>
<body>
<h1>Matches of ${pretty}</h1>
<div class="grid">
`;

    day.matches.forEach((m) => {
      dailyHtml += `<p>${m.home} vs ${m.away}</p>\n`;
    });

    dailyHtml += `
</div>
</body>
</html>
`;

    fs.writeFileSync(path.join(dailyDir, "index.html"), dailyHtml, "utf8");

    // generate individual pages
    day.matches.forEach((m) => {
      const slug = `${slugify(m.home)}-vs-${slugify(m.away)}`;
      const dir = path.join(MATCHES_ROOT, date);
      ensureDir(dir);

      const file = path.join(dir, `${slug}.html`);
      const html = makeMatchPage({ date, home: m.home, away: m.away, league: m.league, ko: m.ko });

      fs.writeFileSync(file, html, "utf8");

      matchUrls.push(`${SITE_BASE_URL}/matches/${date}/${slug}.html`);
    });

    matchUrls.push(dailyUrl);
  });

  return matchUrls;
}

// --------------------------------
// Update sitemap
// --------------------------------

function updateSitemap(urls) {
  if (!fs.existsSync(SITEMAP_PATH)) {
    console.warn("⚠️ sitemap.xml not found, skipping update.");
    return;
  }

  let xml = fs.readFileSync(SITEMAP_PATH, "utf8");
  let inserts = "";

  urls.forEach((u) => {
    if (!xml.includes(u)) {
      inserts += `
  <url>
    <loc>${u}</loc>
    <changefreq>daily</changefreq>
  </url>`;
    }
  });

  xml = xml.replace("</urlset>", `${inserts}\n</urlset>`);
  fs.writeFileSync(SITEMAP_PATH, xml, "utf8");

  console.log(`✅ Added ${urls.length} URLs to sitemap`);
}

// --------------------------------
// MAIN
// --------------------------------

console.log("Reading matchday index...");
const datasets = loadMatchdayJson();

console.log(`Found ${datasets.length} JSON matchday datasets.`);

console.log("Generating match pages...");
const urls = generateMatches(datasets);

console.log("Updating sitemap...");
updateSitemap(urls);

console.log("Done!");
