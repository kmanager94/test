exports.handler = async function handler(){
  const key = process.env.API_FOOTBALL_KEY || '';
  if (!key){
    return { statusCode: 404, body: JSON.stringify({ error: 'API key not configured' }) };
  }
  return {
    statusCode: 200,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ key })
  };
};
