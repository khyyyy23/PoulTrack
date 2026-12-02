# Current setup: shared Firebase email/password session

The app and ESP32 now use servo-ea61a. The controller reuses auth and rtdb from
src/firebase/config.js in both development and production. Sign into the app
with your Firebase Authentication email/password account. No Firebase CLI owner
login, local relay, secondary Firebase app, or custom-token bridge is used by
the controller. Passwords are never stored in the controller configuration.

Replace `YOUR_AUTHORIZED_FIREBASE_UID` in `servo.database.rules.json` with the
authorized controller's Firebase UID before publishing the rules. The local file
permits this UID to read servoControl and submit RUN
requests, preserving duplicate-command prevention and the existing device-claim
rules. requestedBy is now the signed-in UID, without the old poultrack_ prefix.

The local rules file does not change the hosted database. In Firebase Console,
select servo-ea61a > Realtime Database > Rules. Merge the controller UID permission
from servo.database.rules.json into your existing servoControl rules and publish.
Preserve rules for other application data and the ESP32's existing authentication.
The supplied device rules require a servoDevice custom claim; verify the ESP32
has that claim before replacing its current rules. Email/password being enabled
does not by itself grant Realtime Database access.

Restart npm run dev after this update, sign into the app, and Retry Connection.
SERVO_ALLOWED_UIDS and SERVO_FIREBASE_ACCOUNT are only used by the legacy relay,
which is no longer registered in vite.config.js.

## Additional motors in Farm Control

In the same `servo-ea61a` Realtime Database, merge the `motorControl` branch
from `servo.database.rules.json` into the active rules. The Farm Control page
uses its existing Firebase session. Operators submit commands and the ESP32
identity with the `servoDevice` claim reports execution status.

The firmware must handle `/motorControl/allMotors` (`servoDurationMs` and
`stepperDurationMs`), `/motorControl/servo4` through `servo6` (`durationMs`),
and `/motorControl/stepper1` and `stepper2` (`distanceMeters`). Commands use
`RUN`, `FORWARD` or `BACKWARD`, and start with status `pending`. Update
the command node's status to `running`, then `completed` or `error`,
preserving the request ID and payload. The original manual feeding sequence
continues to use `/servoControl`.

---

The following sections document the previous cross-project integration and are
retained for reference. Their relay and bridge setup steps no longer apply.

# ESP32 servo integration

## Run locally without Cloud Functions or Blaze

The development server now provides an authenticated local relay. The page calls
same-origin /api/local-servo endpoints, so it does not call createServoSession or
need cross-origin access. Firebase Realtime Database remains online; the ESP32
keeps polling its existing servoControl node. Internet access is still required.

1. In your own PowerShell terminal, authorize the servo database owner:

```powershell
firebase.cmd login:add <your-authorized-account-email>
```

Complete Google sign-in in your browser. If that account is already added, skip
this step. The automated agent cannot complete this interactive sign-in for you.
2. .env.local is configured with the SERVER-ONLY setting:

```env
SERVO_FIREBASE_ACCOUNT=your-authorized-account@example.com
```

Do not add VITE_ to this setting or put refresh tokens in a client file. The local
relay reads the existing Firebase CLI login on this computer. No private service
account key, new billing plan, or deployed Function is needed for local operation.
3. Run the development server (one instance is enough):

```powershell
npm run dev
```

Use the localhost URL printed in that terminal. Sign into your existing authorized
PoulTrack account, open Farm Control, and click Retry Connection if necessary.
Click Feed Now to send a real RUN command. Do not use npm run preview for this mode;
preview serves the production build, which still uses the hosted secure bridge.

The local relay verifies the PoulTrack Firebase ID token and its authorized UID,
accepts requests only from the same computer/origin, and uses the selected CLI
account's OAuth token ONLY on the server. It never falls back to public database
access. Only servoControl can be read/written. The write uses an ETag/If-Match
conditional update so pending or running commands cannot be replaced. State
changes are streamed back to the browser. The motion sequence remains in firmware.

The target database must grant the selected CLI Google account database access.
Your previous primary-project CLI account did not have access to servo-ea61a;
that is why the owner account is selected explicitly. If the app reports a
PoulTrack-account authorization error, configure SERVO_ALLOWED_UIDS server-side
(or functions/.env.poultryloop) with the intended primary Firebase user UID.
The local relay is intentionally not available to other computers on the LAN.

Tests: npm run test:servo-local. These use simulated upstream data and do not move
physical servos. The browser check also confirms zero Cloud Functions requests
in local development. Hosted production still needs the deployment steps below.

## What was integrated

The existing Farm Control > Feed Now card directly triggers the controller. The
existing Manual Feeding panel includes Activate Servos, connection status, live
execution state, request ID, and Retry Connection. No page/navigation or firmware
servo sequence was replaced.

PoulTrack continues to use poultryloop for its users, data, notifications, and
reports. One lazily initialized named Firebase app (poultrack-servo-controller)
connects to servo-ea61a. The original app/login is never replaced.

Command path (servo project only):

```text
servoControl
```

Accepted activation writes:

```json
{
  "command": "RUN",
  "requestId": "unique UUID",
  "status": "pending",
  "requestedAt": 1730000000000,
  "requestedBy": "poultrack_<authorized-primary-uid>"
}
```

requestedAt is generated by Firebase serverTimestamp, not a literal string.
Existing extra device fields are preserved. completedAt/error from a prior request
are cleared. A transaction rejects replacement of a pending/running request, even
from another browser. The browser never executes any servo angle/timing logic and
never claims physical completion from a successful database write.

ESP32 firmware should PATCH status on this same node (running, then completed or
error), preserve requestId/requestedBy/requestedAt, and avoid re-executing a requestId.
The supplied existing GPIO 21/19/18 sequence remains entirely in firmware.
No heartbeat was supplied, so Firebase connectivity is reported separately and
ESP32 Online is not inferred from an available database connection.

When the Farm Control view is open, observed states belonging to the signed-in
user are mirrored into PoulTrack automationLogs for its existing analytics and
completion notifications. Closed-browser cross-project mirroring is not included;
that would require an additional server-side listener in the servo project.

## Current activation blocker

On inspection, poultryloop has billingEnabled=false. The secure callable
createServoSession cannot be deployed on the current plan. No billing was enabled,
no payment details were changed, no live RUN request was sent, and no production
rules were replaced. The device project is reportedly in public/test mode; the
app does not rely on unauthenticated public writes as an authentication bridge.

## Enable the secure bridge

1. Link a billing account / activate Blaze for poultryloop in Firebase Console.
   This is a billing decision for the project owner.
2. Use an account with administration access to BOTH Firebase projects. In Google
   Cloud Shell (gcloud already installed), run:

```sh
gcloud iam service-accounts create servo-bridge --project=poultryloop
gcloud iam service-accounts create servo-controller --project=servo-ea61a
gcloud services enable iamcredentials.googleapis.com --project=poultryloop
gcloud services enable identitytoolkit.googleapis.com --project=servo-ea61a
gcloud iam service-accounts add-iam-policy-binding servo-controller@servo-ea61a.iam.gserviceaccount.com --project=servo-ea61a --member=serviceAccount:servo-bridge@poultryloop.iam.gserviceaccount.com --role=roles/iam.serviceAccountTokenCreator
```

If a service account already exists, reuse it instead of recreating it. No service
account private-key download is required. The primary runtime account signs only
through the target project's service account. It does not get database-admin access.

3. functions/.env.poultryloop includes SERVO_ALLOWED_UIDS (comma-separated primary
   Firebase UIDs) and SERVO_SIGNER_SERVICE_ACCOUNT. The existing Firebase CLI owner's
   matching PoulTrack account was added to this allowlist. Other users are denied
   unless explicitly added by the administrator. Changing the allowlist requires
   redeploying the callable function.
4. Configure target Firebase Authentication and authenticate the ESP32 with a
   device-only Firebase identity carrying servoDevice:true. A trusted Admin SDK
   can set that custom claim on the ESP32 account. Do not put service account keys
   in the firmware or frontend. This changes authentication, not servo motion logic.
5. Review servo.database.rules.json against the existing target rules. It restricts
   browser commands to the signed servoController claim and device status updates
   to the servoDevice claim. Install these rules in servo-ea61a only AFTER the ESP32
   is authenticated; otherwise an unauthenticated existing polling sketch will stop
   working. The file denies access outside servoControl; merge intentionally if
   other target-project data exists. No public read/write rules are needed.
6. Deploy the callable and the website from the project root:

```powershell
firebase.cmd deploy --only functions:createServoSession --project poultryloop
npm run build
firebase.cmd deploy --only hosting --project poultryloop
```

7. Sign into the allowed PoulTrack account. Open Farm Control. Firebase connected
   means the authenticated servo channel and its live listener are ready. Click
   Feed Now once. Expect pending, then ESP32-reported running and completed/error.
   If pending never changes, inspect the ESP32 polling/authentication and request
   handling. The UI deliberately does not unlock a pending motor request by timeout.

## Files

- src/firebase/servoController.js: singleton secondary app, custom-token session,
  realtime state/connection listeners, atomic RUN request.
- src/composables/useServoController.js: connection/loading/error lifecycle.
- src/utils/servoController.js: request and status rules.
- src/components/FarmControlCenter.vue: existing Feed Now and controller status UI.
- src/components/PoultryDashboard.vue: mirror observed controller states to logs.
- functions/servo-controller.js: authenticated, allowlisted cross-project session.
- functions/index.js: export of the callable.
- functions/.env.poultryloop: server-only non-password bridge configuration.
- servo.database.rules.json: target project's proposed restricted rules.
- src/translations/tl.js: controller translations.

The application builds and the controller is testable without physical actuation,
but a live firmware/permission/deployment test is still required after activation.
