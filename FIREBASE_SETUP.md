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

## Need Help?

- [Firebase Documentation](https://firebase.google.com/docs)
- [Firestore Guide](https://firebase.google.com/docs/firestore)

## Closed-App Phone Alerts

PoulTrack includes Firebase Cloud Messaging (FCM) support for notifications that can arrive while the web app is closed.

### One-time Firebase setup

1. In Firebase Console, open **Project settings > Cloud Messaging**.
2. Under **Web Push certificates**, generate a key pair.
3. Add the public key to the local environment as:

```bash
VITE_FIREBASE_VAPID_KEY=your_web_push_certificate_public_key
```

4. Confirm that the Firebase project selected by `.firebaserc` is the same project used by `src/firebase/config.js`.
5. Install and deploy the Functions:

```bash
cd functions
npm install
cd ..
firebase deploy --only functions,hosting
```

6. Open PoulTrack on the phone, sign in, and open the notification bell and select **Enable**. Allow notifications when prompted.

The deployed Functions listen for low feeder telemetry and run a scheduled check every minute for devices that have stopped reporting. The service worker in `public/firebase-messaging-sw.js` displays notifications when the app is closed. Firebase scheduled Functions require billing to be enabled for the project.

## Automatic feeder mode

The Dashboard Auto Feeder switch persists `users/{uid}/automation/feeding/enabled`.
Enabling it does not turn on the motor. Backend Functions queue an `action: feed`,
`mode: auto` request under `users/{uid}/automationLogs` when either:

- fresh telemetry reports `feederEmpty: true` (or a supported feed level/weight is zero), or
- a feeding schedule is due (Once or Daily, using Asia/Singapore time).

Deploy the updated Functions before expecting background execution. Requests expire
in two minutes. The backend deduplicates schedule occurrences and issues at most
one empty-triggered request until telemetry reports a refill. Low feed (e.g. 10%)
is an alert condition, not the automatic empty trigger. No catch-up feeding occurs
for schedules older than two minutes or while the device reports stale readings.

Device integration is required: firmware must listen to `automationLogs`, claim each
pending command once, recheck the enabled flag for automatic commands immediately
before dispensing, reject expired commands, execute one bounded feed cycle, and
acknowledge `running`, then `completed` or `failed`. Firmware must stop an active
automatic cycle and discard pending automatic commands when mode is disabled.
Manual Feed Now requests remain independent of automatic mode. No device firmware
is included in this repository; physical operation cannot be verified here.

## Scheduled automated waste collection

1. Enable Scheduled Collection in Composting.
2. Add a Waste Collection activity in Scheduling (Once or Daily).
3. Deploy `collectWasteOnSchedule` and `logCompletedWasteCollection`.

The settings path is `users/{uid}/automation/wasteCollection`. At the due time
(Asia/Singapore), the backend queues one `system: wasteCollection`, `action: collect`,
`mode: auto` command under `automationLogs`, provided device telemetry is fresh.
Each occurrence is deduplicated. Requests expire after two minutes; missed slots
are not executed later. An existing running or unexpired pending collection blocks
additional collection commands.

Firmware must claim each command once, check expiry and the enabled setting before
starting, run one bounded collection cycle, and acknowledge running/completed/failed.
When disabled, it must discard pending automatic collection requests. On completion,
report the actual collected weight in `wasteCollectedKg`, with `completedAt`,
`updatedAt`, and `deviceId`. A completion with a positive measured weight creates
one waste log automatically; missing or invalid weights never become invented totals.
Compost temperature/moisture/pH remain separate `compostReadings` device reports.
The app subscribes to collection commands, waste logs, and compost readings for live
status updates. Physical operation requires compatible device firmware.

## Analytics history and reports

Analytics & Reports combines existing saved records with `users/{uid}/activityHistory`.
Deploy `archiveFarmActivity` and `archiveDeviceReadings` to persist future create,
update, and delete events plus device reading snapshots, even when the browser is
closed. Existing overwritten readings or deleted records cannot be reconstructed.
RTDB security rules must allow the signed-in user to read their own activityHistory;
only trusted backend Functions should write this archive.

Archive keys derive from CloudEvent IDs to make retried deliveries idempotent.
Updates preserve previousData. Telemetry supports a direct reading object or a
map of device/reading IDs. Analytics uses actual saved readings, never example data.

Reports include the full filtered history, timestamps in Asia/Singapore, status,
automation actions, schedules, collections, compost sensor values, fertilizer data,
and JSON details. Images remain attached to their source records; their binary data
is replaced with a photo marker in activity downloads. PDF uses a standard Latin
font; CSV preserves Unicode.

Consumption contract: feedDispensedKg/feedDispensed/dispensedFeedKg and
waterDispensedL/waterDispensed/dispensedWaterL are interval dispensing amounts.
Devices publishing running counters must set consumptionMode to cumulative.
For cumulative reports only observed changes within the selected range are counted;
the initial counter is a baseline. Duplicate timestamps per device are counted once,
using the latest snapshot. A lower counter starts a new counter cycle. Missing
values are never interpreted as consumption. Sensor/device timestamps are retained
in raw data; archive occurrence timestamps indicate when the database change occurred.

## Notifications, including when the website is closed

The app header has a notification bell with an unread inbox and an Enable button.
The backend creates persistent notifications for:
- Device offline: latest valid reading older than two minutes (checked every minute).
- Feed low: positive feed percentage at or below 20%.
- Feeder empty: feederEmpty true, feed percentage zero, or zero measured feed weight.
- Water low: water percentage at or below 20%.
- Process complete: an automation command or compost process transitions to completed.

Each sensor alert is issued once per episode and re-arms after recovery. Missing
or stale sensor values never create invented low-level alerts. Notifications are
stored under users/{uid}/notifications; retries use a delivery lease and remember
successful token deliveries. Only permanently invalid registration tokens are
removed, rather than removing tokens on transient FCM errors.

Activation:
1. In Firebase Console > Project settings > Cloud Messaging > Web configuration,
   generate/copy the Web Push public VAPID key.
2. Add VITE_FIREBASE_VAPID_KEY=<public key> to .env.local, then rebuild Hosting.
3. Deploy Functions on the Blaze plan. This includes checkFeederOnTelemetry,
   checkDevicesOffline, notifyProcessCompleted, sendUserNotification, and
   retryUserNotifications. Existing automation/archive Functions remain needed.
4. Ensure RTDB rules allow the owner to read their notifications, mark readAt,
   and manage their notificationTokens. Notification creation and delivery fields
   should only be writable by the backend. An existing parent write grant cannot
   be overridden with a restrictive child rule; review the existing rules first.
5. Use the hosted HTTPS site. Click the bell > Enable and grant browser permission
   on every phone/computer that should receive notifications.
6. On iPhone/iPad, use Add to Home Screen, launch the installed app, and enable
   notifications from there. A manifest is included for standalone installation.

FCM notification payloads are displayed by its service worker automatically when
backgrounded; the custom worker does not display a duplicate notification. When
foregrounded, a toast and realtime inbox show new notifications. Tokens are
re-registered on startup when permission was previously granted, localized to the
selected language, and detached on sign-out. Delivery depends on browser/OS support,
network access, notification permission and OS notification settings; a force-stopped
browser, powered-off phone, or disabled OS notifications cannot be guaranteed delivery.
No physical sensors or live FCM delivery have been tested without device telemetry,
configured VAPID credentials, and deployed backend Functions.

## PoulTrack administrator console

The web app authenticates against **servo-ea61a**, while the Firebase CLI defaults
to **poultryloop**. An operator with access to servo-ea61a must deploy the
administrator callable to that project explicitly. Its runtime identity needs
Firebase Authentication user management and Realtime Database access.

- In the live servo-ea61a Realtime Database rules, verify clients cannot read or
  write `poultrackAdmin`. A parent rule that grants access overrides a child
  denial. Merge changes into the live rules to preserve farmer and device access.
- For larger archives, add an `occurredAt` index under
  `users/$uid/activityHistory` in those live rules.
- Deploy the callable from the repository root with
  `firebase deploy --project servo-ea61a --only functions:poultrackAdmin`.
  Build and release the web app through the normal hosting workflow.
- Use Google Application Default Credentials with permission to manage
  Firebase Auth in servo-ea61a. Run
  `node scripts/grantAdmin.mjs <existing-account-email-or-uid>` from the root.
  The script verifies the claim and preserves the account's other claims.
- Sign out and back in, open the profile menu, and choose **Administration**.
  Account actions enable or disable farmer sign-in. The device screen saves the
  freshness threshold used by that screen and refreshes on demand. Select a farm
  account to request a report and review recent archived events. Account status
  and monitoring changes are also logged in Cloud Logging.

Before release, verify a farmer cannot call the administrator function and an
administrator can list accounts, refresh telemetry, save the freshness threshold,
and export a report. Use a test farmer account to verify disable and re-enable.

## Run the PoulTrack demo without billing

From the project folder, run `npm run demo`. Keep that terminal open and visit
http://127.0.0.1:5174. The demo uses its own Firebase project ID and starts fresh
each time. Its sample controller status and readings come from the local
database. Camera and push notifications are disabled in this mode.

| Demo account | Email | Password |
| --- | --- | --- |
| Administrator | admin@example.test | PoulTrackDemo123! |
| Farmer | farmer@example.test | PoulTrackDemo123! |

Sign in as the administrator, open the profile menu, and choose **Administration**.
Use the farmer row to test account status changes or open a sample report. The
Emulator Suite UI is at http://127.0.0.1:4010. Press Ctrl+C in the terminal to stop.

The first run needs the Firebase CLI, Java 21 or newer, and an internet connection
to fetch emulator binaries. On this workspace the launcher can use a portable JDK
under `.poultrack-demo.local/jdk`. A new checkout can use Java on its PATH.
