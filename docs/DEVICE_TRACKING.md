# Device tracking

Open `/devices` after signing in. Create a tracker, generate a pairing code and open `/tracker` on the phone that will provide GPS samples. Enter the code, then choose Start sharing and grant location permission. Codes expire after ten minutes and can only be redeemed once. Re-pairing replaces the old device credential. Pause or unpair a tracker from its dashboard to prevent further uploads.

The tracker page sends GPS samples at most every ten seconds while it is open and receiving location updates. It requires HTTPS (or localhost). Browser background suspension can stop GPS updates; native mobile clients can use the same API for background tracking. Device access is owner-scoped. Existing family membership does not grant access to private trackers.

## REST API

All management endpoints use the existing account bearer token. The two tracker endpoints use a pairing code or scoped device bearer credential. Each response uses the existing success/data envelope.

| Method | Path under `/api/v1/devices` | Purpose |
|---|---|---|
| GET | `/` | List devices |
| POST | `/` | Create device (`name`) |
| PATCH | `/:id` | Rename or pause (`name`, `enabled`) |
| POST | `/:id/pairing` | Generate code |
| POST | `/pair` | Redeem `code`, obtain `credential` |
| POST | `/:id/revoke` | Revoke credentials |
| POST | `/:id/positions` | Submit `sampleId`, `latitude`, `longitude`, `accuracy`, `recordedAt` |
| GET | `/:id/positions` | Recent history (`limit`, `before`) |
| GET / POST | `/:id/geofences` | List/create (`name`, `latitude`, `longitude`, `radiusM`) |
| DELETE | `/:id/geofences/:fenceId` | Delete safe zone |
| GET | `/:id/alerts` | Recent enter/exit transitions |
| POST | `/push-tokens` | Register FCM `token` for current login session |
| DELETE | `/push-tokens/:id` | Remove FCM installation |

GPS sample IDs must be UUIDs and unique within a device. Retries with the same sample ID are idempotent. Old samples are stored in history without changing the current geofence state. Circular geofences accept 25–10,000 metre radii. The first reliable location establishes the initial inside/outside state; later transitions generate alerts. Samples overlapping the boundary within their accuracy radius do not change the state.

Authenticated owner sockets receive `device:position` and `device:alert` after database commit. A reconnect refreshes history and alerts.

## Firebase setup

1. In Firebase Console select the intended project and enable Cloud Messaging. Create a service-account credential for the backend and mount it as a Render secret file, rather than committing it.
2. Set backend environment variables `FCM_ENABLED=true` and `GOOGLE_APPLICATION_CREDENTIALS=/etc/secrets/firebase-service-account.json` (or configure Application Default Credentials). Existing in-app alerts are available with FCM disabled.
3. Register a Firebase web app and generate a Web Push certificate (VAPID key). Set `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID` and `VITE_FIREBASE_VAPID_KEY` in the frontend build environment. These are public web-app settings, not service-account credentials. Rebuild the frontend.
4. Open Devices and select Enable push for the browser receiving alerts. Grant notification permission. A mobile app can instead register its FCM token using the REST endpoint.
5. Pair a tracker, create a fence, submit a position inside and then outside it. Check the in-app alert and Firebase receipt. The worker retries transient delivery failures and removes invalid tokens. Delivery is at least once, so consumers may deduplicate using `alertId`.

Migration `007_devices_tracking` runs automatically on startup. Existing migrations and authentication are reused. To test locally, set `DEVICE_TEST_DATABASE_URL` to a fresh disposable database ending in `_test` and run `npm test`.
