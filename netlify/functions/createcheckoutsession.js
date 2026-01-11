const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);

// Public price ID fallback (US) so checkout doesn't fail if env is missing
const DEFAULT_MONTHLY_PRICE_ID = "price_1ST23F2Y4ErV7bGqF0KMLPHg";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Content-Type": "application/json",
};

function json(statusCode, body) {
  return {
    statusCode,
    headers,
    body: JSON.stringify(body || {}),
  };
}

function parseBody(event) {
  if (!event) return {};
  const raw = event.isBase64Encoded
    ? Buffer.from(event.body || "", "base64").toString("utf8")
    : event.body;
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch (err) {
    console.warn("Checkout payload parse error", err.message);
    return {};
  }
}

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") {
    return json(200, {});
  }
  const method = (event.httpMethod || "").toUpperCase();
  if (method !== "POST" && method !== "GET") {
    // allow GET for environments that block POST during previews/static hosting
    return json(405, { error: "Method Not Allowed" });
  }

  try {
    const { uid, email, priceId } = parseBody(event);
    if (!uid) {
      return json(400, { error: "Please login first" });
    }

    const resolvedPrice =
      priceId || process.env.STRIPE_MONTHLY_PRICE_ID || DEFAULT_MONTHLY_PRICE_ID;
    if (!resolvedPrice) {
      return json(500, { error: "Stripe price is not configured" });
    }

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      payment_method_types: ["card"],
      customer_email: email || null,
      metadata: { uid, email: email || "" },
      subscription_data: { metadata: { uid, email: email || "" } },
      line_items: [
        {
          price: resolvedPrice, // price_xxx
          quantity: 1,
        },
      ],
      success_url: "https://soccerfootballsim.com/success",
      cancel_url: "https://soccerfootballsim.com/cancel",
    });

    return json(200, { url: session.url });
  } catch (err) {
    console.error("Stripe checkout error", err);
    const status = err && err.statusCode ? err.statusCode : 500;
    return json(status, { error: err.message || "Unexpected error" });
  }
};
