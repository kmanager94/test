// js/analytics.js

function sfsGetUserId() {
  // Logged-in user
  if (
    window.auth &&
    window.auth.currentUser &&
    window.auth.currentUser.uid
  ) {
    return "uid_" + window.auth.currentUser.uid;
  }

  // Guest fallback
  var guestId = localStorage.getItem("sfs_guest_id");
  if (!guestId) {
    if (window.crypto && crypto.randomUUID) {
      guestId = crypto.randomUUID();
    } else {
      guestId = Date.now() + "_" + Math.random();
    }
    localStorage.setItem("sfs_guest_id", guestId);
  }

  return "guest_" + guestId;
}

function sfsTrackMatchSimulated() {
  try {
    fetch("/.netlify/functions/track-event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "match_simulated",
        userId: sfsGetUserId(),
      }),
    });
  } catch (e) {
    console.warn("Analytics failed:", e);
  }
}
