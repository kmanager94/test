// update_team_sitemap.js — append team-friendly URLs to sitemap.xml
// Collects club names from local datasets and ensures /team/<slug> URLs are listed.

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const DATA_DIR = path.join(ROOT, "data");
const TEAMS_DIR = path.join(DATA_DIR, "teams");

const SITE_BASE_URL = process.env.SITE_BASE_URL || "https://soccerfootballsim.com";
const SITEMAP_PATH = path.join(ROOT, "sitemap.xml");

function slugifyTeam(name) {
  const base = String(name || "team")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || "team";
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (err) {
    console.warn(`Skipping ${path.basename(file)} (${err.message})`);
    return null;
  }
}

function normalizeKey(name) {
  return String(name || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .trim();
}

function isLikelyTeamName(name) {
  const s = String(name || "").trim();
  if (!s || s.length < 2 || s.length > 80) return false;
  if (!/[a-z]/i.test(s)) return false;
  if (/(league|ligue|division|conference|grupo|group|round|playoff|cup|table|qualifier|matchday|fixture|championship)/i.test(s)) {
    return false;
  }
  return true;
}

function addName(map, name) {
  if (!isLikelyTeamName(name)) return;
  const key = normalizeKey(name);
  if (!key) return;
  if (!map.has(key)) {
    map.set(key, String(name).trim());
  }
}

function collectFromClubElos(map) {
  const file = path.join(DATA_DIR, "club_elos.json");
  if (!fs.existsSync(file)) return;
  const data = readJson(file);
  if (!data || !data.index || typeof data.index !== "object") return;
  Object.values(data.index).forEach((entry) => {
    if (entry && entry.name) addName(map, entry.name);
  });
}

function collectFromTeamAssets(map, file) {
  if (!fs.existsSync(file)) return;
  const data = readJson(file);
  if (!data || typeof data !== "object") return;
  Object.keys(data).forEach((key) => {
    if (key.startsWith("__")) return;
    addName(map, key);
  });
}

function collectArrayStrings(map, file) {
  if (!fs.existsSync(file)) return;
  const data = readJson(file);
  if (!data) return;

  const walk = (value, inArray) => {
    if (Array.isArray(value)) {
      value.forEach((v) => walk(v, true));
      return;
    }
    if (value && typeof value === "object") {
      Object.values(value).forEach((v) => walk(v, false));
      return;
    }
    if (typeof value === "string" && inArray) {
      addName(map, value);
    }
  };

  walk(data, false);
}

function listJsonFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => path.join(dir, f));
}

function collectTeamNames() {
  const names = new Map();

  collectFromClubElos(names);

  listJsonFiles(DATA_DIR).forEach((file) => {
    if (file.endsWith("club_elos.json")) return;
    if (file.endsWith("team_assets.json") || file.endsWith("team_assets.local.json")) return;
    collectArrayStrings(names, file);
  });

  listJsonFiles(TEAMS_DIR).forEach((file) => collectArrayStrings(names, file));

  collectFromTeamAssets(names, path.join(DATA_DIR, "team_assets.json"));
  collectFromTeamAssets(names, path.join(DATA_DIR, "team_assets.local.json"));

  return Array.from(names.values()).sort((a, b) => a.localeCompare(b));
}

function loadExistingLocs(xml) {
  const locs = new Set();
  const re = /<loc>([^<]+)<\/loc>/g;
  let match;
  while ((match = re.exec(xml))) {
    locs.add(match[1]);
  }
  return locs;
}

function buildTeamUrls(names) {
  return names.map((name) => `${SITE_BASE_URL}/team/${slugifyTeam(name)}`);
}

function updateSitemap(urls) {
  if (!fs.existsSync(SITEMAP_PATH)) {
    console.warn("sitemap.xml not found, skipping update.");
    return 0;
  }

  let xml = fs.readFileSync(SITEMAP_PATH, "utf8");
  // Drop existing team URLs to avoid stale/encoded entries.
  xml = xml.replace(/<url>\s*<loc>[^<]*\/team\/[^<]*<\/loc>[\s\S]*?<\/url>\s*/gi, "");
  const existing = loadExistingLocs(xml);
  const today = new Date().toISOString().slice(0, 10);

  const missing = urls.filter((u) => !existing.has(u));
  if (!missing.length) {
    console.log("No new team URLs to add.");
    return 0;
  }

  const block = missing
    .map(
      (u) => `  <url>
    <loc>${u}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
  </url>`
    )
    .join("\n");

  xml = xml.replace("</urlset>", `${block}\n</urlset>`);
  fs.writeFileSync(SITEMAP_PATH, xml, "utf8");

  console.log(`Added ${missing.length} team URLs to sitemap.xml`);
  return missing.length;
}

function main() {
  const names = collectTeamNames();
  console.log(`Collected ${names.length} unique team names.`);

  const urls = buildTeamUrls(names);
  console.log(`Prepared ${urls.length} team URLs.`);

  const added = updateSitemap(urls);
  console.log(`Done. ${added} new URLs added to sitemap.xml.`);
}

main();
