// netlify/functions/cancel-subscription.js
const Stripe = require('stripe');
const admin = require('firebase-admin');

function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error('STRIPE_SECRET_KEY not set');
  }
  return new Stripe(process.env.STRIPE_SECRET_KEY);
}

// Simple Firebase Admin init
if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();
const FieldValue = admin.firestore.FieldValue;

exports.handler = async (event) => {
  // Only allow POST
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }

  try {
    const body = event.body ? JSON.parse(event.body) : {};
    const uid = body.uid;

    if (!uid) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Missing uid' }),
      };
    }

    // Get the user from Firestore (where your webhook stored subscription ids)
    const snap = await db.collection('users').doc(uid).get();
    if (!snap.exists) {
      return {
        statusCode: 404,
        body: JSON.stringify({ error: 'User not found' }),
      };
    }

    const user = snap.data();
    const subscriptionId = user.stripeSubscriptionId;

    if (!subscriptionId) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'No Stripe subscription for this user' }),
      };
    }

    const stripe = getStripe();

    // OPTION A: cancel at period end (user keeps access until paid period is over)
    // const sub = await stripe.subscriptions.update(subscriptionId, {
    //   cancel_at_period_end: true,
    // });

    // OPTION B: cancel immediately (no more charges, access removed right away)
    const sub = await stripe.subscriptions.cancel(subscriptionId);

    // You already downgrade in your webhook on `customer.subscription.deleted`,
    // but we can also update Firestore immediately so UI reacts faster.
    await db.collection('users').doc(uid).set(
      {
        userType: 'free',
        premium: false,
        isPremium: false,
        role: 'free',
        subscription: 'canceled',
        premium_canceled_at: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return {
      statusCode: 200,
      body: JSON.stringify({
        success: true,
        subscriptionId: sub.id,
        status: sub.status,
      }),
      headers: { 'Content-Type': 'application/json' },
    };
  } catch (err) {
    console.error('Cancel subscription error:', err);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Cancel subscription failed', detail: err.message }),
    };
  }
};
