// Import the functions you need from the SDKs you need
import { initializeApp } from 'firebase/app'
import { getFirestore } from 'firebase/firestore'
import { getAuth } from 'firebase/auth'
import { getStorage } from 'firebase/storage'
import { getDatabase } from 'firebase/database'

// TODO: Add your Firebase project's configuration
// Go to Firebase Console > Project Settings > General > Your apps > Web app
const firebaseConfig = {
  apiKey: "AIzaSyACTXFOGbXn2ZvozzpMS1Gb8eCRQ8aA8DA",
  authDomain: "poultryloop.firebaseapp.com",
  projectId: "poultryloop",
  // Realtime Database URL
  databaseURL: "https://poultryloop-default-rtdb.asia-southeast1.firebasedatabase.app/",
  storageBucket: "poultryloop.firebasestorage.app",
  messagingSenderId: "469208048122",
  appId: "1:469208048122:web:718baf76fd2a9a0f148443"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig)

// Initialize Firebase services
const db = getFirestore(app)
const auth = getAuth(app)
const storage = getStorage(app)
// Realtime Database (for IoT / streaming data)
const rtdb = getDatabase(app)

export { app, db, auth, storage, rtdb }
