const fetch = global.fetch || require('node-fetch');

exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Content-Type': 'application/json'
  };

  // Handle preflight
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  const API_KEY = process.env.API_FOOTBALL_KEY;
  if (!API_KEY) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: 'Missing API_FOOTBALL_KEY' }) };
  }

  const rawPath = event.path || '';
  // Strip the function prefix, leaving the proxied API path (e.g., "/leagues")
  const proxyPath = rawPath.replace(/^\/.netlify\/functions\/api\/?/, '');

  if (!proxyPath) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'Missing proxied endpoint path' }) };
  }

  const targetUrl = new URL(`https://v3.football.api-sports.io/${proxyPath.replace(/^\/+/, '')}`);
  if (event.rawQueryString) {
    targetUrl.search = event.rawQueryString;
  }

  try {
    const res = await fetch(targetUrl.toString(), {
      headers: {
        'x-apisports-key': API_KEY
      }
    });

    const data = await res.json();
    return {
      statusCode: res.status || 200,
      headers,
      body: JSON.stringify(data)
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: 'Proxy Error', detail: err.message })
    };
  }
};
