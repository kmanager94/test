const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);
const admin = require("firebase-admin");

// Prevent initializing twice on Netlify
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_ADMIN)),
    databaseURL: process.env.FIREBASE_DB_URL
  });
}

const db = admin.firestore();

function extractUid(payload) {
  if (!payload) return null;
  const meta = payload.metadata || {};
  return (
    meta.uid ||
    meta.msUserId ||
    meta.userId ||
    meta.client_reference_id ||
    payload.client_reference_id ||
    null
  );
}

async function markPremium(uid, { customerId, subscriptionId }) {
  const now = new Date().toISOString();
  await db.collection("users").doc(uid).set(
    {
      premium: true,
      isPremium: true,
      premium_since: now,
      stripeCustomerId: customerId || null,
      stripeSubscriptionId: subscriptionId || null,
      subscription: "active",
      role: "premium",
    },
    { merge: true }
  );

  await db.collection("premium_users").doc(uid).set(
    {
      uid,
      activated_at: now,
      stripeCustomerId: customerId || null,
      stripeSubscriptionId: subscriptionId || null,
      status: "active",
    },
    { merge: true }
  );
}

async function markCanceled(uid, { customerId, subscriptionId, status }) {
  const now = new Date().toISOString();
  await db.collection("users").doc(uid).set(
    {
      premium: false,
      isPremium: false,
      role: "free",
      subscription: status || "canceled",
      premium_canceled_at: now,
      stripeCustomerId: customerId || null,
      stripeSubscriptionId: subscriptionId || null,
    },
    { merge: true }
  );

  await db.collection("premium_users").doc(uid).set(
    {
      uid,
      canceled_at: now,
      stripeCustomerId: customerId || null,
      stripeSubscriptionId: subscriptionId || null,
      status: status || "canceled",
    },
    { merge: true }
  );
}

exports.handler = async (event) => {
  if (event.httpMethod && event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  const sig = event.headers["stripe-signature"];

  let webhookEvent;
  try {
    const rawBody = event.isBase64Encoded
      ? Buffer.from(event.body, "base64").toString("utf8")
      : event.body;
    webhookEvent = stripe.webhooks.constructEvent(
      rawBody,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    console.log("Webhook signature error:", err);
    return { statusCode: 400, body: `Webhook Error: ${err.message}` };
  }

  // 🔥 When a checkout session is completed successfully
  if (webhookEvent.type === "checkout.session.completed") {
    const session = webhookEvent.data.object;
    const uid = extractUid(session);

    if (!uid) {
      console.log("NO UID FOUND IN METADATA!");
      return { statusCode: 200 };
    }

    console.log("✔ Premium payment received for UID:", uid);

    await markPremium(uid, {
      customerId: session.customer,
      subscriptionId: session.subscription,
    });

    console.log("✔ User upgraded to premium in Firestore");
  }

  // 🔥 Handle subscription status updates (downgrade if not active/trialing)
  if (webhookEvent.type === "customer.subscription.updated") {
    const subscription = webhookEvent.data.object;
    const status = subscription.status;
    const uid = extractUid(subscription);
    if (!uid) {
      console.log("Subscription update missing uid metadata");
      return { statusCode: 200 };
    }

    if (status === "active" || status === "trialing") {
      await markPremium(uid, {
        customerId: subscription.customer,
        subscriptionId: subscription.id,
      });
      console.log("✔ Subscription active for UID:", uid);
    } else {
      await markCanceled(uid, {
        customerId: subscription.customer,
        subscriptionId: subscription.id,
        status,
      });
      console.log("⚠ Subscription downgraded for UID:", uid, "status:", status);
    }
  }

  // 🔥 Handle subscription deletions (canceled)
  if (webhookEvent.type === "customer.subscription.deleted") {
    const subscription = webhookEvent.data.object;
    const uid = extractUid(subscription);
    if (!uid) {
      console.log("Subscription deletion missing uid metadata");
      return { statusCode: 200 };
    }
    await markCanceled(uid, {
      customerId: subscription.customer,
      subscriptionId: subscription.id,
      status: "canceled",
    });
    console.log("✔ Subscription canceled for UID:", uid);
  }

  return { statusCode: 200, body: "Success" };
};
