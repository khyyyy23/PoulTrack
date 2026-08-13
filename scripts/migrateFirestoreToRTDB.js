// Migration script: Firestore -> Realtime Database (Firebase Admin SDK)
// Usage:
// 1. In Firebase Console -> Project Settings -> Service accounts -> Generate private key
//    Save the JSON file as `serviceAccountKey.json` at the repo root.
// 2. Set env var FIREBASE_DATABASE_URL or edit the `databaseURL` variable below.
// 3. Install admin SDK: npm install firebase-admin
// 4. Run: node scripts/migrateFirestoreToRTDB.js

import { initializeApp, cert } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { getDatabase } from 'firebase-admin/database'
import path from 'path'
import fs from 'fs'

const serviceAccountPath = path.resolve(process.cwd(), 'serviceAccountKey.json')
if (!fs.existsSync(serviceAccountPath)) {
  console.error('serviceAccountKey.json not found at repo root. Place your Firebase service account JSON there.')
  process.exit(1)
}

const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'))
const databaseURL = process.env.FIREBASE_DATABASE_URL || 'https://your-database.firebaseio.com'

initializeApp({
  credential: cert(serviceAccount),
  databaseURL,
})

const firestore = getFirestore()
const rtdb = getDatabase()

async function migrateCollection(collectionName) {
  console.log(`Migrating collection: ${collectionName}`)
  const snapshot = await firestore.collection(collectionName).get()
  for (const doc of snapshot.docs) {
    const data = doc.data()
    await rtdb.ref(`${collectionName}/${doc.id}`).set(data)
    console.log(`  migrated ${collectionName}/${doc.id}`)
  }
}

;(async () => {
  try {
    const collections = [
      'schedules',
      'poultry',
      'pickups',
      'wasteLogs',
      'automationLogs',
      'feeds',
      'sales',
      'expenses',
      'customers'
    ]

    for (const col of collections) {
      await migrateCollection(col)
    }

    console.log('Migration complete')
    process.exit(0)
  } catch (err) {
    console.error('Migration failed:', err)
    process.exit(1)
  }
})()
