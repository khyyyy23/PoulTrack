# PoulTrack - Firebase Setup Guide

## Firebase Integration Completed! 🎉

Your Vue.js app is now connected to Firebase. Here's what you need to do:

## Step 1: Set Up Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Create a new project (or use existing one)
3. Click "Add app" and select "Web" (</> icon)
4. Register your app with a nickname (e.g., "PoulTrack")
5. Copy the Firebase configuration values

## Step 2: Configure Your App

Open `src/firebase/config.js` and replace the placeholder values with your actual Firebase configuration:

```javascript
const firebaseConfig = {
  apiKey: "YOUR_ACTUAL_API_KEY",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project-id",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc123"
}
```

## Step 3: Enable Firestore Database

1. In Firebase Console, go to **Firestore Database**
2. Click "Create database"
3. Start in **Test Mode** (for development)
4. Choose a location closest to your users
5. Click "Enable"

## Step 4: Set Firestore Rules (Important!)

In Firebase Console > Firestore Database > Rules, update the rules:

### For Development (Test Mode):
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if true;
    }
  }
}
```

### For Production (Secure):
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /poultry/{poultryId} {
      allow read: if true;
      allow write: if request.auth != null;
    }
  }
}
```

## Step 5: Run Your App

```bash
npm run dev
```

## Files Created

- `src/firebase/config.js` - Firebase initialization
- `src/firebase/database.js` - Database service functions
- `src/components/FirebaseDemo.vue` - Example CRUD component
- `.env.local` - Environment variables template

## Available Database Functions

```javascript
import { dbService } from './firebase/database'

// Add document
await dbService.addDocument('collection', { data })

// Get all documents
await dbService.getDocuments('collection')

// Get single document
await dbService.getDocument('collection', 'documentId')

// Update document
await dbService.updateDocument('collection', 'documentId', { newData })

// Delete document
await dbService.deleteDocument('collection', 'documentId')
```

## Collections for PoulTrack

You can create these collections:
- `poultry` - Poultry records
- `feeds` - Feed inventory
- `sales` - Sales transactions
- `expenses` - Business expenses
- `customers` - Customer information

## Next Steps

1. Configure Firebase settings in `config.js`
2. Enable Firestore in Firebase Console
3. Test the demo component
4. Build your actual PoulTrack features!

## Realtime Database (RTDB) — Migration & Setup

If you prefer Realtime Database (RTDB) for real-time streaming and lower-latency updates, this project now supports RTDB. Steps:

1. In Firebase Console, go to **Realtime Database** and click **Create database**.
2. Choose a location and start in **Test Mode** for development.
3. Add your `databaseURL` to `src/firebase/config.js` (the file now includes a `databaseURL` placeholder).

### Security rules (RTDB)
For development (open):
```
{
  "rules": {
    ".read": true,
    ".write": true
  }
}
```

For production (require auth for writes):
```
{
  "rules": {
    ".read": true,
    ".write": "auth != null"
  }
}
```

For per-user data isolation (recommended):
```
{
  "rules": {
    "users": {
      "$uid": {
        ".read": "auth != null && auth.uid === $uid",
        ".write": "auth != null && auth.uid === $uid"
      }
    }
  }
}
```

This rule ensures each authenticated user can only read and write their own data under `/users/{uid}/...`.

### Migrating Firestore data to RTDB
A helper migration script is included at `scripts/migrateFirestoreToRTDB.js`. It uses the Firebase Admin SDK and requires a service account key.

Steps to run migration:

1. In Firebase Console > Project Settings > Service accounts, generate a new private key and download the JSON. Save it as `serviceAccountKey.json` at the repo root.
2. Set your RTDB URL in an environment variable (Windows):

```powershell
setx FIREBASE_DATABASE_URL "https://your-database.firebaseio.com"
```

3. Install `firebase-admin`:

```bash
npm install firebase-admin
```

4. Run the migration script:

```bash
node scripts/migrateFirestoreToRTDB.js
```

The script will migrate common collections (`schedules`, `poultry`, `pickups`, `wasteLogs`, `automationLogs`, etc.) into RTDB under the same top-level keys.

If you prefer, I can run or tailor the migration script for a specific collection — tell me which collections to migrate or provide the service account key and RTDB URL and I will run it.

## Need Help?

- [Firebase Documentation](https://firebase.google.com/docs)
- [Firestore Guide](https://firebase.google.com/docs/firestore)
