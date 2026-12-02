# Live ESP32 sensor monitoring

This integration uses the existing Vue 3/Vite app and the shared Firebase app,
Authentication session, and Realtime Database in src/firebase/config.js. No new
dependencies or installation commands are needed.

## Updated source

- src/components/PoultryDashboard.vue owns one sensor subscription for the signed-in dashboard and passes the state to its existing views.
- src/components/FarmControlCenter.vue shows sensor monitoring, analog Water Check, the sensor temperature/feed status in the house summary, and last servo activation. Feed Now opens the panel; ACTIVATE SERVOS submits the command.
- src/components/SensorMonitoring.vue renders the five cards, database connection, timestamp, loading, unavailable, retry, and stale states using existing theme variables and responsive cards.
- src/composables/useSensorMonitoring.js listens to sensorData and .info/connected and removes both listeners and its clock timer on unmount. It only reads Firebase.
- src/utils/sensorData.js validates readings and computes feed detection and freshness. sensorData.test.js checks the boundaries and invalid data.
- servo.database.rules.json adds a scoped sensorData permission; the servoControl rules are preserved.

The existing src/firebase/servoController.js still sends RUN with a unique requestId,
pending status, server timestamp, and requestedBy through its transaction. Pending
or running requests cannot be replaced. Device status drives completion. No firmware,
servo movement, timing, GPIO, or sensor-triggered servo automation was added.
Existing legacy telemetry, climate commands, navigation, reports, and settings remain.

## Firebase rules

The app reads /sensorData from servo-ea61a. Enabling email/password authentication
does not itself grant database access. If the sensor panel reports access denied,
open Firebase Console > servo-ea61a > Realtime Database > Rules and add this read
permission at sensorData:

```json
".read": "auth != null && (auth.uid == 'YOUR_AUTHORIZED_FIREBASE_UID' || auth.token.servoController == true || auth.token.servoDevice == true)"
```

Replace `YOUR_AUTHORIZED_FIREBASE_UID` with the authorized controller's Firebase
UID before publishing the rule.
Preserve the working ESP32 write permissions and all other database paths. The
local servo.database.rules.json includes a device-only sensor writer example
using the servoDevice custom claim. Only use that write rule if the ESP32 has
that claim. Do not replace the live database's entire rule set with the example
file without merging the existing application and device permissions. No rules
were published by this change, and no database data was changed.

## Check sensor readings

1. Run npm run dev and sign into the existing application.
2. Open Dashboard or Farm Control. Look for Firebase connected and Sensor Monitoring.
3. In Firebase Console > Realtime Database > Data, inspect the ESP32's actual
   /sensorData object: waterLevel, feedDistance, feedStatus, temperature, humidity,
   and updatedAt (Unix epoch milliseconds).
4. Compare the live readings with the cards. Let the ESP32 send another update;
   values and Last Updated must change without refreshing the page.
5. Feed distance at or below 10 cm shows FEEDS DETECTED; above 10 shows LOW OR EMPTY.
   Missing, nonpositive, or invalid distance, or an explicit NO ECHO device report,
   shows NO ECHO. This calculation is display-only. Water is raw analog data,
   not a calibrated percentage or volume. Temperature and humidity use two decimals.
6. Stop device sensor uploads. After two minutes the reading is labeled stale,
   while its last value and original timestamp remain visible. Missing or invalid
   timestamps never show as recent. The label indicates recent sensor reporting,
   not proof of a separate hardware heartbeat. Times display in Asia/Singapore.
7. Disconnect the browser network: Firebase disconnected and last available
   readings are displayed. Restore the connection to resume updates. The retry
   button is available for listener errors. Missing data shows a waiting message;
   invalid individual fields show Unavailable rather than zero.

## Check servo control

With the hardware ready for a manual run, open Farm Control > Feed Now and press
ACTIVATE SERVOS once. Inspect /servoControl for RUN, a new requestId, pending,
requestedAt, and requestedBy. Check that the button disables during pending/running
and enables after the ESP32 reports completed or error. The UI never marks a
request completed just because the write succeeded. Sensor updates must leave
/servoControl unchanged. No physical servo run was performed during development.

## Local checks

```powershell
node --test src/utils/sensorData.test.js src/utils/servoController.test.js
npm run build
```

These tests use input fixtures only, never display mock readings in the app, and
do not write to the live database or move hardware.
