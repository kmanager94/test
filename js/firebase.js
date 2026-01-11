import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAnalytics } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-analytics.js';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getDatabase,
  ref,
  get
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

const firebaseConfig = {
  apiKey: 'AIzaSyBvwr5DuB6B-UwN_UVgfEpyvm0o3dfkVzc',
  authDomain: 'soccerfootballsim-5e6ea.firebaseapp.com',
  projectId: 'soccerfootballsim-5e6ea',
  storageBucket: 'soccerfootballsim-5e6ea.firebasestorage.app',
  messagingSenderId: '309027084833',
  appId: '1:309027084833:web:26596d702b1aa699aea160',
  measurementId: 'G-SB72FZJLWB'
};

const app = initializeApp(firebaseConfig);
let analytics = null;
try{
  analytics = getAnalytics(app);
} catch(err){
  console.warn('Firebase analytics unavailable:', err);
}

const auth = getAuth(app);
const db = getDatabase(app);

function registerUser(email, password){
  return createUserWithEmailAndPassword(auth, email, password)
    .then(userCredential=>{
      console.log('User registered:', userCredential.user);
      return userCredential.user;
    })
    .catch(error=>{
      console.error('Registration error:', error.message);
      throw error;
    });
}

function loginUser(email, password){
  return signInWithEmailAndPassword(auth, email, password)
    .then(userCredential=>{
      console.log('User logged in:', userCredential.user);
      return userCredential.user;
    })
    .catch(error=>{
      console.error('Login error:', error.message);
      throw error;
    });
}

function logoutUser(){
  return signOut(auth)
    .then(()=>{
      console.log('User signed out');
    })
    .catch(error=>{
      console.error('Sign-out error:', error.message);
      throw error;
    });
}

window.MSFirebase = {
  app,
  analytics,
  auth,
  db,
  get,
  ref,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  registerUser,
  loginUser,
  logoutUser
};
