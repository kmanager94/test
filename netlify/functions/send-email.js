// netlify/functions/send-email.js
const fetch = (...args) => import('node-fetch').then(({default: f}) => f(...args));

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const EMAIL_FROM = process.env.EMAIL_FROM || 'SoccerFootballSim <no-reply@soccerfootballsim.com>';

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method not allowed' };
  }

  if (!RESEND_API_KEY) {
    return { statusCode: 500, body: 'RESEND_API_KEY missing' };
  }

  const { to, subject, html } = JSON.parse(event.body || "{}");

  if (!to) {
    return { statusCode: 400, body: 'Missing email recipient' };
  }

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: EMAIL_FROM,
        to,
        subject,
        html
      })
    });

    if (!r.ok) {
      const txt = await r.text();
      console.error("Email error:", txt);
      return { statusCode: 500, body: txt };
    }

    return { statusCode: 200, body: 'OK' };

  } catch (err) {
    console.error(err);
    return { statusCode: 500, body: 'Unexpected error' };
  }
};
