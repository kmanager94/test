const fs = require("fs");
const path = require("path");

const MATCHDAY_DIR = path.join(process.cwd(), "match-of-the-day");
const OUTPUT_PATH = path.join(MATCHDAY_DIR, "assets", "club_colors.json");

function readHtmlFiles(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  return entries.flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) return readHtmlFiles(fullPath);
    if (entry.isFile() && fullPath.endsWith(".html")) return [fullPath];
    return [];
  });
}

function collectBadgeColors(htmlFiles) {
  const pattern =
    /class="club-badge"[^>]*style="([^"]+)"[^>]*>\s*<\/span>\s*<span>([^<]+)<\/span>/gi;
  const clubMap = new Map();
  const collisions = [];

  for (const file of htmlFiles) {
    const html = fs.readFileSync(file, "utf8");
    let match;

    while ((match = pattern.exec(html))) {
      const style = match[1];
      const club = match[2].trim();
      const mainMatch = /--main:\s*(#[0-9a-fA-F]{3,6})/i.exec(style);
      const subMatch = /--sub:\s*(#[0-9a-fA-F]{3,6})/i.exec(style);
      if (!mainMatch || !subMatch) continue;

      const main = mainMatch[1].toUpperCase();
      const sub = subMatch[1].toUpperCase();
      const prev = clubMap.get(club);

      if (prev && (prev.main !== main || prev.sub !== sub)) {
        collisions.push({
          club,
          prev,
          next: { main, sub },
          file: path.relative(process.cwd(), file),
        });
      }

      // Later occurrences overwrite earlier ones so the newest values win.
      clubMap.set(club, { main, sub });
    }
  }

  return { clubMap, collisions };
}

function writeOutput(clubMap) {
  const sorted = [...clubMap.entries()].sort((a, b) =>
    a[0].localeCompare(b[0])
  );
  const asObject = Object.fromEntries(sorted);
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(asObject, null, 2));
  return { count: sorted.length, outputPath: OUTPUT_PATH };
}

function main() {
  const htmlFiles = readHtmlFiles(MATCHDAY_DIR).sort();
  const { clubMap, collisions } = collectBadgeColors(htmlFiles);
  const { count, outputPath } = writeOutput(clubMap);

  console.log(`Wrote ${count} club color entries to ${path.relative(process.cwd(), outputPath)}`);
  if (collisions.length) {
    console.log(
      `Found ${collisions.length} duplicate names with different colors (newest kept):`
    );
    collisions.slice(-20).forEach(({ club, prev, next, file }) => {
      console.log(
        `- ${club}: overwrote ${prev.main}/${prev.sub} with ${next.main}/${next.sub} from ${file}`
      );
    });
    if (collisions.length > 20) {
      console.log(`...and ${collisions.length - 20} more differences`);
    }
  }
}

if (require.main === module) {
  main();
}
