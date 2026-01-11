// analytics.js
// Tracks team picks in Firestore. Safe to import as a module; also exposes a global helper for non-module code.
import { doc, setDoc, increment } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore.js";

const db = window.MSFirebase && window.MSFirebase.firestore;

function normalizeTeamName(name) {
  if (!name) return "";
  return String(name)
    .replace(/\b(F[CS]|CF|SC|AFC)\b\.?/gi, "") // remove FC, SC, etc.
    .replace(/\(.*?\)/g, "") // remove text in ()
    .replace(/\s{2,}/g, " ") // collapse double spaces
    .trim();
}

export async function recordTeamPick(rawName) {
  if (!db) {
    console.warn("Firestore unavailable for analytics.");
    return;
  }
  const teamName = normalizeTeamName(rawName);
  if (!teamName) return;

  const ref = doc(db, "teamStats", teamName);

  try {
    await setDoc(ref, { picks: increment(1) }, { merge: true });
  } catch (err) {
    console.error("Error recording team pick:", err);
  }
}

export async function recordStat(statName) {
  if (!db) {
    console.warn("Firestore unavailable for analytics.");
    return;
  }
  if (!statName) return;
  const ref = doc(db, "siteStats", statName);
  try {
    await setDoc(ref, { count: increment(1) }, { merge: true });
  } catch (err) {
    console.error("Error recording stat:", statName, err);
  }
}

// Expose for non-module scripts
if (typeof window !== "undefined") {
  window.SFSAnalytics = window.SFSAnalytics || {};
  window.SFSAnalytics.recordTeamPick = recordTeamPick;
  window.SFSAnalytics.recordStat = recordStat;
}
