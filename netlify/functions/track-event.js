import admin from "firebase-admin";

let db;

if (!admin.apps.length) {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;

  if (!raw) {
    throw new Error("Missing FIREBASE_SERVICE_ACCOUNT_JSON");
  }

  const serviceAccount = JSON.parse(raw);

  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    projectId: serviceAccount.project_id,
  });
}

db = admin.firestore();

function today() {
  return new Date().toISOString().slice(0, 10);
}

/* =========================
   Netlify Function
   ========================= */
export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  let data;
  try {
    data = JSON.parse(event.body || "{}");
  } catch {
    return { statusCode: 400, body: "Invalid JSON" };
  }

  const dateId = today();
  const batch = db.batch();

  /* =========================
     CLUB MATCH SIMULATED
     ========================= */
  if (data.type === "club_match_simulated") {
    const { homeClub, awayClub } = data;

    batch.set(
      db.doc("stats/global"),
      { totalMatches: admin.firestore.FieldValue.increment(1) },
      { merge: true }
    );

    batch.set(
      db.doc(`stats_daily/${dateId}`),
      { matches: admin.firestore.FieldValue.increment(1) },
      { merge: true }
    );

    if (homeClub) {
      batch.set(
        db.doc(`club_usage/${homeClub}`),
        { count: admin.firestore.FieldValue.increment(1) },
        { merge: true }
      );
    }

    if (awayClub) {
      batch.set(
        db.doc(`club_usage/${awayClub}`),
        { count: admin.firestore.FieldValue.increment(1) },
        { merge: true }
      );
    }

    // MATCH OF THE DAY (club vs club)
    if (homeClub && awayClub) {
      const today = new Date().toISOString().slice(0, 10);
      const matchKey = `${homeClub} vs ${awayClub}`;

      batch.set(
        db.doc(`motd/${today}/matches/${matchKey}`),
        { count: admin.firestore.FieldValue.increment(1) },
        { merge: true }
      );
    }
  }

  /* =========================
     NATION MATCH SIMULATED
     ========================= */
  if (data.type === "nation_match_simulated") {
    const { homeNation, awayNation } = data;

    batch.set(
      db.doc("stats/global"),
      { totalNationMatches: admin.firestore.FieldValue.increment(1) },
      { merge: true }
    );

    batch.set(
      db.doc(`stats_daily/${dateId}`),
      { nationMatches: admin.firestore.FieldValue.increment(1) },
      { merge: true }
    );

    if (homeNation) {
      batch.set(
        db.doc(`nation_usage/${homeNation}`),
        { count: admin.firestore.FieldValue.increment(1) },
        { merge: true }
      );
    }

    if (awayNation) {
      batch.set(
        db.doc(`nation_usage/${awayNation}`),
        { count: admin.firestore.FieldValue.increment(1) },
        { merge: true }
      );
    }
  }

  /* =========================
     MATCH SIMULATED (PER USER)
     ========================= */
  if (data.type === "match_simulated") {
    const { userId } = data;

    // Per-user counter (this is your main goal)
    if (userId) {
      batch.set(
        db.doc(`user_match_counts/${userId}`),
        { matches: admin.firestore.FieldValue.increment(1) },
        { merge: true }
      );
    }
  }

  /* =========================
     CUP CREATED
     ========================= */
  if (data.type === "cup_created") {
    batch.set(
      db.doc("stats/global"),
      { totalCups: admin.firestore.FieldValue.increment(1) },
      { merge: true }
    );

    batch.set(
      db.doc(`stats_daily/${dateId}`),
      { cups: admin.firestore.FieldValue.increment(1) },
      { merge: true }
    );
  }

  /* =========================
     LEAGUE CREATED
     ========================= */
  if (data.type === "league_created") {
    batch.set(
      db.doc("stats/global"),
      { totalLeagues: admin.firestore.FieldValue.increment(1) },
      { merge: true }
    );

    batch.set(
      db.doc(`stats_daily/${dateId}`),
      { leagues: admin.firestore.FieldValue.increment(1) },
      { merge: true }
    );
  }

  await batch.commit();

  return {
    statusCode: 200,
    headers: { "Content-Type": "text/plain" },
    body: "ok"
  };
}
