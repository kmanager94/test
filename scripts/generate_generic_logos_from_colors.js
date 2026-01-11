const fs = require("fs");
const path = require("path");

const COLORS_PATH = path.join(
  process.cwd(),
  "match-of-the-day",
  "assets",
  "club_colors.json"
);
const OUTPUT_DIR = path.join(process.cwd(), "assets", "logos", "generic");

function slugify(name) {
  return name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

function buildSvg({ main, sub, title }) {
  const safeMain = main || "#0b1020";
  const safeSub = sub || "#e5e7eb";
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 24 24" role="img" aria-label="${title} badge">\n  <defs>\n    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">\n      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.6"/>\n      <stop offset="45%" stop-color="#ffffff" stop-opacity="0.08"/>\n      <stop offset="100%" stop-color="#000000" stop-opacity="0.18"/>\n    </linearGradient>\n    <radialGradient id="s" cx="32%" cy="28%" r="80%">\n      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.65"/>\n      <stop offset="60%" stop-color="#ffffff" stop-opacity="0"/>\n    </radialGradient>\n  </defs>\n  <title>${title}</title>\n  <circle cx="12" cy="12" r="11" fill="${safeSub}" stroke="rgba(0,0,0,0.22)" stroke-width="0.5"/>\n  <circle cx="12" cy="12" r="11" fill="url(#g)"/>\n  <circle cx="12" cy="12" r="8" fill="${safeMain}" stroke="rgba(0,0,0,0.2)" stroke-width="0.6"/>\n  <circle cx="12" cy="12" r="8" fill="url(#s)"/>\n</svg>\n`;
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function main() {
  const raw = JSON.parse(fs.readFileSync(COLORS_PATH, "utf8"));
  const entries = Object.entries(raw).sort((a, b) =>
    a[0].localeCompare(b[0])
  );

  ensureDir(OUTPUT_DIR);

  const existing = new Set(fs.readdirSync(OUTPUT_DIR));
  const seen = new Set();
  const collisions = [];
  let created = 0;
  let skippedExisting = 0;
  let skippedCollided = 0;

  for (const [name, colors] of entries) {
    const slug = slugify(name) || "club";
    const filename = `${slug}.svg`;
    const outPath = path.join(OUTPUT_DIR, filename);

    if (existing.has(filename)) {
      skippedExisting++;
      continue;
    }
    if (seen.has(slug)) {
      collisions.push({ name, slug });
      skippedCollided++;
      continue;
    }

    const svg = buildSvg({ main: colors.main, sub: colors.sub, title: name });
    fs.writeFileSync(outPath, svg, "utf8");
    seen.add(slug);
    existing.add(filename);
    created++;
  }

  console.log(
    `Created ${created} new generic logos in ${path.relative(
      process.cwd(),
      OUTPUT_DIR
    )}`
  );
  console.log(`Skipped ${skippedExisting} already present logos.`);
  if (skippedCollided) {
    console.log(
      `Skipped ${skippedCollided} entries due to slug collisions (first wins):`
    );
    collisions.slice(0, 10).forEach(({ name, slug }) =>
      console.log(`- ${name} -> ${slug}.svg`)
    );
    if (collisions.length > 10) {
      console.log(`...and ${collisions.length - 10} more`);
    }
  }
}

if (require.main === module) {
  main();
}
