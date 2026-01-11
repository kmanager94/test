const Stripe = require('stripe');

let stripeClient;
function getStripeClient() {
  if (stripeClient) {
    return stripeClient;
  }
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error('Stripe secret key is not configured');
  }
  stripeClient = new Stripe(secretKey);
  return stripeClient;
}

// Public price ID fallback (US) so checkout doesn't fail if env is missing
const DEFAULT_MONTHLY_PRICE_ID = 'price_1ST23F2Y4ErV7bGqF0KMLPHg';

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Content-Type': 'application/json',
};

function json(statusCode, payload) {
  return {
    statusCode,
    body: JSON.stringify(payload),
    headers,
  };
}

function cleanMetadata(meta) {
  const output = {};
  if (!meta || typeof meta !== 'object') {
    return output;
  }
  Object.entries(meta).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    const str = String(value);
    if (str) {
      output[key] = str;
    }
  });
  return output;
}

exports.handler = async function handler(event) {

  if (event.httpMethod === 'OPTIONS') {
    return json(200, {});
  }

  const method = (event.httpMethod || '').toUpperCase();
  if (method !== 'POST' && method !== 'GET') {
    return json(405, { error: 'Method Not Allowed' });
  }

  try {
    const stripe = getStripeClient();
    const parsedBody = event.body ? JSON.parse(event.body) : null;
    const priceId =
      (parsedBody && parsedBody.priceId) ||
      process.env.STRIPE_MONTHLY_PRICE_ID ||
      DEFAULT_MONTHLY_PRICE_ID;
    const user = parsedBody && parsedBody.user;
    const userId = user && (user.id || user.uid || user.userId);
    const customerEmail = user && typeof user.email === 'string' ? user.email : undefined;
    if (!userId) {
      console.error("CHECKOUT ERROR: Missing userId. Body:", parsedBody);
      return json(400, { error: "User session missing. Please log in again." });
    }
    const metadata = {
      msUserId: userId,
      msEmail: customerEmail || "",
      msUsername: (user && user.username) || "",
      msPlan: "premium"
    };
    if (!priceId) {
      throw new Error('Missing Stripe price ID');
    }

    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      client_reference_id: metadata.msUserId,
      customer_email: customerEmail,
      metadata,
      subscription_data: { metadata },
      success_url: 'https://soccerfootballsim.com/success?session_id={CHECKOUT_SESSION_ID}',
      cancel_url: 'https://soccerfootballsim.com/cancel',
    });

    return json(200, { url: session.url, sessionId: session.id });
  } catch (err) {
    console.error('Stripe checkout error', err);
    const statusCode = err.statusCode && Number.isInteger(err.statusCode) ? err.statusCode : 400;
    return json(statusCode, { error: err.message || 'Unexpected checkout error' });
  }
};
