// Import the functions you need from the SDKs you need
import { initializeApp } from 'firebase/app'
import { getFirestore } from 'firebase/firestore'
import { connectAuthEmulator, getAuth } from 'firebase/auth'
import { connectStorageEmulator, getStorage } from 'firebase/storage'
import { connectDatabaseEmulator, getDatabase } from 'firebase/database'
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions'

// Firebase project shared with the ESP32 controller
// Go to Firebase Console > Project Settings > General > Your apps > Web app
const firebaseConfig = {
  apiKey: "AIzaSyDJbDkxgWgqwl-6o9anegbYlaJra_ZzQaw",
  authDomain: "servo-ea61a.firebaseapp.com",
  projectId: "servo-ea61a",
  // Realtime Database URL
  databaseURL: "https://servo-ea61a-default-rtdb.asia-southeast1.firebasedatabase.app",
  storageBucket: "servo-ea61a.firebasestorage.app",
  messagingSenderId: "440427822460",
  appId: "1:440427822460:web:a1094bda773cfb0e7eb8f9",
  measurementId: "G-7K1K7WKMFQ"
};

// Initialize Firebase
const emulatorDemo = import.meta.env.DEV && import.meta.env.MODE === 'emulator'
const app = initializeApp(emulatorDemo ? {
  apiKey: 'demo-poultrack-key',
  projectId: 'demo-poultrack',
  databaseURL: 'http://127.0.0.1:9000?ns=demo-poultrack-default-rtdb',
  storageBucket: 'demo-poultrack.appspot.com',
  appId: 'demo-poultrack-web'
} : firebaseConfig)

// Initialize Firebase services
const db = getFirestore(app)
const auth = getAuth(app)
const storage = getStorage(app)
// Realtime Database (for IoT / streaming data)
const rtdb = getDatabase(app)
const functions = getFunctions(app, 'asia-southeast1')

if (emulatorDemo) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099')
  connectDatabaseEmulator(rtdb, '127.0.0.1', 9000)
  connectFunctionsEmulator(functions, '127.0.0.1', 5011)
  connectStorageEmulator(storage, '127.0.0.1', 9199)
}

export { app, db, auth, storage, rtdb, functions, emulatorDemo }
