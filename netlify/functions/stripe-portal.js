// netlify/functions/stripe-portal.js
const Stripe = require('stripe');
const admin = require('firebase-admin');

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Content-Type': 'application/json',
};

let stripeClient;
function getStripe() {
  if (stripeClient) return stripeClient;
  stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY);
  return stripeClient;
}

function normalizePrivateKey(key) {
  if (!key) return key;
  return key.includes('\\n') ? key.replace(/\\n/g, '\n') : key;
}

function tryParseJson(raw) {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (err) {
    try {
      const decoded = Buffer.from(raw, 'base64').toString('utf8');
      return JSON.parse(decoded);
    } catch (decodeErr) {
      return null;
    }
  }
}

function loadServiceAccount() {
  const candidates = [
    process.env.FIREBASE_SERVICE_ACCOUNT,
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON,
    process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON,
    process.env.FIREBASE_ADMIN,
  ];
  for (const raw of candidates) {
    const parsed = tryParseJson(raw);
    if (parsed) {
      if (parsed.private_key) {
        parsed.private_key = normalizePrivateKey(parsed.private_key);
      }
      return parsed;
    }
  }
  return null;
}

function getFirestore() {
  if (!admin.apps.length) {
    const serviceAccount = loadServiceAccount();
    if (!serviceAccount) {
      throw new Error('Firebase service account not configured');
    }
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  }
  return admin.firestore();
}

function json(statusCode, body) {
  return {
    statusCode,
    headers,
    body: typeof body === 'string' ? body : JSON.stringify(body || {}),
  };
}

exports.handler = async function (event) {
  if (event.httpMethod === 'OPTIONS') {
    return json(200, {});
  }
  const method = (event.httpMethod || '').toUpperCase();
  if (method !== 'POST' && method !== 'GET') {
    return json(405, { error: 'Method Not Allowed' });
  }

  try {
    const { uid } = JSON.parse(event.body || '{}');
    if (!uid) {
      return json(400, { error: 'Missing uid' });
    }

    const db = getFirestore();
    const snap = await db.collection('users').doc(uid).get();
    if (!snap.exists) {
      return json(404, { error: 'User not found' });
    }

    const data = snap.data() || {};
    let stripeCustomerId = data.stripeCustomerId || data.stripe_customer_id;

    // Fallback: search by email if not stored yet
    if (!stripeCustomerId && data.email) {
      try {
        const stripe = getStripe();
        const search = await stripe.customers.search({
          query: `email:'${data.email}'`,
          limit: 1,
        });
        if (search && search.data && search.data.length) {
          stripeCustomerId = search.data[0].id;
          await db.collection('users').doc(uid).set(
            { stripeCustomerId },
            { merge: true }
          );
        }
      } catch (err) {
        console.warn('Stripe customer search failed', err.message);
      }
    }

    if (!stripeCustomerId) {
      return json(400, { error: 'No Stripe customer for user' });
    }

    const stripe = getStripe();
    const session = await stripe.billingPortal.sessions.create({
      customer: stripeCustomerId,
      return_url: 'https://soccerfootballsim.com/account',
    });

    return json(200, { url: session.url });
  } catch (err) {
    console.error('Portal error', err);
    const status = err && err.statusCode ? err.statusCode : 500;
    return json(status, { error: 'Portal error' });
  }
};
