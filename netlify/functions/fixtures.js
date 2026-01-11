const fetch = global.fetch || require("node-fetch");

exports.handler = async (event) => {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Content-Type": "application/json"
  };

  // Handle preflight
  if (event.httpMethod === "OPTIONS") {
    return {
      statusCode: 200,
      headers,
      body: ""
    };
  }

  const query = event.queryStringParameters || {};
  const date = query.date;
  const timezone = query.timezone || "UTC";

  const API_KEY = process.env.API_FOOTBALL_KEY;
  if (!API_KEY) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: "Missing API_FOOTBALL_KEY" }) };
  }

  if (!date) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "Missing required 'date' query param" }) };
  }

  const url = `https://v3.football.api-sports.io/fixtures?date=${encodeURIComponent(date)}&timezone=${encodeURIComponent(timezone)}`;

  try {
    const response = await fetch(url, {
      headers: {
        "x-apisports-key": API_KEY
      }
    });

    const data = await response.json();

    return {
      statusCode: response.status || 200,
      headers,
      body: JSON.stringify(data)
    };
  } catch (error) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: "Proxy Error",
        detail: error.message
      })
    };
  }
};
