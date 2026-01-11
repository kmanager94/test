const admin = require('firebase-admin');

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS, HEAD',
  'Content-Type': 'application/json'
};

let firebaseApp;

function normalizePrivateKey(key){
  if (!key) return key;
  return key.includes('\\n') ? key.replace(/\\n/g, '\n') : key;
}

function tryParseJson(raw){
  if (!raw) return null;
  try{
    return JSON.parse(raw);
  }catch(err){
    try{
      const decoded = Buffer.from(raw, 'base64').toString('utf8');
      return JSON.parse(decoded);
    }catch(decodeErr){
      return null;
    }
  }
}

function loadServiceAccount(){
  const candidates = [
    process.env.FIREBASE_SERVICE_ACCOUNT,
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON,
    process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON,
    process.env.FIREBASE_ADMIN
  ];
  for (const raw of candidates){
    const parsed = tryParseJson(raw);
    if (parsed){
      if (parsed.private_key){
        parsed.private_key = normalizePrivateKey(parsed.private_key);
      }
      return parsed;
    }
  }
  return null;
}

function getFirebaseApp(){
  if (firebaseApp) return firebaseApp;

  const serviceAccount = loadServiceAccount();
  if (!serviceAccount){
    throw new Error('Firebase service account not configured');
  }

  const projectId = serviceAccount.project_id;
  const inferredDb = projectId ? `https://${projectId}-default-rtdb.firebaseio.com` : undefined;
  const legacyDb = projectId ? `https://${projectId}.firebaseio.com` : undefined;
  const databaseURL = process.env.FIREBASE_DATABASE_URL || inferredDb || legacyDb;

  const config = { credential: admin.credential.cert(serviceAccount) };
  if (databaseURL){
    config.databaseURL = databaseURL;
  }
  firebaseApp = admin.initializeApp(config);
  return firebaseApp;
}

async function loadPremiumFlags(app, uid){
  const firestore = admin.firestore(app);
  const doc = await firestore.collection('users').doc(uid).get();
  if (doc.exists){
    return doc.data() || {};
  }

  // Legacy fallback: Realtime Database
  try{
    const db = admin.database(app);
    const snap = await db.ref('users/' + uid).get();
    return snap && snap.exists() ? snap.val() : {};
  }catch(err){
    console.warn('Realtime premium lookup failed', err.message);
    return {};
  }
}

function computeIsPremium(data){
  if (!data || typeof data !== 'object') return false;
  return Boolean(
    data.userType === 'premium' ||
    data.plan === 'premium' ||
    data.premium === true ||
    data.isPremium === true ||
    data.role === 'premium' ||
    data.subscription === 'premium'
  );
}

exports.handler = async (event)=>{
  if (event.httpMethod === 'OPTIONS'){
    return { statusCode: 200, headers, body: '' };
  }
  const method = (event.httpMethod || '').toUpperCase();
  if (method === 'HEAD'){
    return { statusCode: 200, headers, body: '' };
  }
  if (method !== 'POST' && method !== 'GET'){
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  const authHeader = event.headers && (event.headers.authorization || event.headers.Authorization);
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  if (!token){
    return { statusCode: 401, headers, body: JSON.stringify({ error: 'Missing ID token' }) };
  }

  try{
    const app = getFirebaseApp();
    const decoded = await admin.auth(app).verifyIdToken(token);
    const uid = decoded && decoded.uid;
    if (!uid){
      return { statusCode: 401, headers, body: JSON.stringify({ error: 'Invalid token' }) };
    }

    const data = await loadPremiumFlags(app, uid);
    const premium = computeIsPremium(data);

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        userId: uid,
        premium,
        data: data || {}
      })
    };
  }catch(err){
    console.error('get-premium-status error', err);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: 'Error fetching premium status' })
    };
  }
};
