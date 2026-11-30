# Presence interview reminders — prepared, NOT deployed

This package contains a Firebase Functions v2 backend for the recruiting reminder screen. It has no credentials, imported production candidate data, or active schedule. No Cloud Functions, billing, IAM, database rules, provider account, or real SMS was changed while preparing it. The current frontend remains a manual-compose tool until connection is completed.

## Behavior

- The confirmed interview's own candidate record is the only source for name, actual `mobile`, date, and time. `phone` (safe/relay number) is never used as a fallback.
- Interview-day default is **09:00 Asia/Seoul**. Reservations are created ahead of time in SOLAPI. The provider's reservation survives closing the browser; a Cloud Scheduler job is not required.
- Source: `/userPreferences/{owner}/recruitingCamp/candidates/{candidateId}` and `settings/reminders`. Only status `booked` is eligible. Cancelled, deleted, no-show, excluded, manually-confirmed, passed interview/time, and invalid phone/date cases are excluded.
- The literal requested default is preserved in code/UI. **😊 is a 4-byte character unsupported by SOLAPI SMS/LMS**. It produces `template_requires_review`; it is not silently removed. Before activation, approve an SMS-compatible template or select and implement an emoji-capable channel separately. Direct SMS app composition continues to keep the original text.
- A saved client setting cannot assert connection, reservation, or delivery. `REMINDER_ENABLED=false`, an unverified provider, missing secrets, and an owner outside the allowlist all fail closed.
- The shared sender is fixed server-side to `01051781713`. Default allowlist contains only the administrator alias `admin`. Add another recruiter only after explicit authorization for use of the shared sender. Ordinary IC/leader manual app-compose use is unaffected. A manually-confirmed recipient on a different candidate also suppresses the same day's automation, including when no provider quota record exists. New manual records can preserve `recipient`; older records fall back to the candidate's current mobile and cannot reconstruct a historical number changed before this feature existed.
- The default global daily cap is **30 candidate/date jobs** (conservative capacity guard, not a price quote). Server env can lower it or raise it up to 100 after operational review. A global day/recipient claim also prevents duplicate same-day phone reminders across candidates/allowed owners. Cancelled/failed attempts retain their capacity claim for that date to prevent churn from bypassing the cap.
- Status lives under `/recruitingReminderStatus`, outside client-writable preferences. Leases and quotas are also server-only. The API returns sanitized status, without full recipient number, message body, provider ID, or credentials.

## API contract

One HTTPS function: `recruitingReminderApi`. Only POST JSON with `Authorization: Bearer <Firebase ID token>`. Exact CORS origins: `https://presence.co.kr`, `https://hub.presence.co.kr`. CORS is not authorization; every request also verifies the token, existing workbook `authSessions` mapping, matching `loginIndex`, active account, and server allowlist for sender operations. Anonymous Firebase transport authentication by itself grants nothing. `owner`, `sender`, `phone`, and arbitrary message fields supplied in the request are ignored.

Actions:

| Body | Result |
| --- | --- |
| `{action:"status"}` | `connected`, `serverConnected`, `authorized`, `autoEnabled`, `reason`, sender, timezone, time, supportedActions |
| `{action:"list"}` | capabilities and `jobs` for authenticated owner only; unauthorized senders receive an empty list |
| `{action:"reconcile",cursor?:"candidate-id"}` | source recheck in pages of 25; `results`, `nextCursor`; follow all cursors |
| `{action:"cancel",candidateId,interviewDate}` | cancel only an owned existing job; provider confirmation required |
| `{action:"poll",candidateId,interviewDate}` | query the existing provider group; no new message is created |
| `{action:"send-now",candidateId,confirm:true}` | explicitly send today's still-upcoming interview reminder; no silent catch-up |

`jobs[].scheduledAt` is epoch milliseconds. Status enum: `blocked`, `preparing`, `scheduled`, `submitted`, `delivered`, `failed`, `cancelled`, `unknown`. Only `status=scheduled` plus `providerStatus=SCHEDULED` and the server's scheduledAt is a confirmed reservation. Submission is not delivery. `delivered` is only recorded after querying a COMPLETE one-message group whose `sentSuccess` is 1 and `sentFailed` is 0. There is no unauthenticated webhook endpoint.

Client desired settings remain at `settings/reminders`: `{enabled,time,timezone,template}`. Client sender is only a preparation field; it cannot override the server sender. A connection-ready frontend must explicitly support capabilities and server status before enabling automatic mode; the shipped unconnected UI intentionally keeps enabled=false.

## Duplicate, update, and uncertainty controls

1. Stable job key = interview date plus SHA-256 of candidate ID; owner paths isolate data.
2. RTDB transactions take an owner lease before provider work. The job's operation phase is persisted **before** each mutating provider request. Duplicate concurrent triggers cannot submit a second group.
3. Schedule/date/phone/template changes cancel the old confirmed provider reservation before creating a replacement. The candidate, settings, and account are reread before the provider can send. Source candidates/preferences are never rewritten by this service.
4. Provider group creation, message addition, reservation and immediate submission are separate steps. The group ID is saved before adding or scheduling. Transport ambiguity records `unknown`; triggers and repeated reconcile will not create another message. Use poll/provider console to resolve it first. An unknown creation without an ID requires an operator to investigate by the hashed custom job metadata; never clear the ledger and retry blindly.
5. A past reservation timestamp is never submitted. Today's missed 09:00 job remains blocked; an explicit future-interview `send-now` confirmation is necessary.
6. Manual cancellation suppresses the unchanged candidate/date fingerprint. Changing the underlying source creates a new intended version.

## Local validation

Run from this directory:

```sh
npm test
npm run check
```

Tests use built-in Node tests, synthetic records, an in-memory RTDB adapter, and a fake provider. They do not install dependencies, make network calls, use production credentials, or send messages. Production Firebase imports require `npm install` during deployment preparation. Install and commit a reviewed lockfile before a real release; none is falsely represented as integration-tested here.

## Connection and deployment handoff — NOT executed

The live `presence-team` project currently has no SMS provider and the backend/billing prerequisites are not enabled. Completing this section changes paid infrastructure, permissions, and external messaging capability; it needs a concrete administrator decision and credentials supplied via the provider/cloud console, never a candidate memo or public repository.

1. Create the SOLAPI account, complete required account verification, verify ownership of the approved sender `01051781713`, and fund the service. Check current provider fees and requirements directly in its console. Create a restricted credential with group read/write and the needed message-send permissions only.
2. Approve the final SMS-compatible message text (the default emoji must not be silently removed), recipient consent/use policy, daily capacity, and administrator-only allowlist. Do not use production candidate numbers as test recipients.
3. Review `presence-team` billing upgrade and required APIs for Functions v2/Cloud Run/Eventarc/Cloud Build/Artifact Registry/Secret Manager. Enabling them, connecting billing, or granting IAM was not part of this preparation. The code names a dedicated `recruiting-reminders-runtime` service account (not created here); configure its RTDB access and access only to these two secrets. Restrict deployment privileges separately. Do not grant broad project Owner to the runtime. Use REMINDER_RUNTIME_SERVICE_ACCOUNT for a staging project's dedicated account.
4. Create Secret Manager secrets `PRESENCE_SOLAPI_API_KEY` and `PRESENCE_SOLAPI_API_SECRET` through a secure console flow. Bind them only to these functions. Never put values in `.env`, client HTML, candidate data, logs, git, command-line arguments, screenshots, or this README.
5. Review the three top-level RTDB server-only paths in `database.rules.fragment.json`. Merge these **additional paths into the complete current rules**, preserving all existing paths. This is not a replacement rules file. Verify no ancestor `.read`/`.write=true` grants access: child false cannot revoke an ancestor grant. Run emulator tests for both anonymous and workbook-user identities. If ancestor grants exist, resolve that scope before deployment; API-only reading is the intended design.
6. Review runtime environment using `.env.example`: keep REMINDER_ENABLED=false and REMINDER_PROVIDER_VERIFIED=false on the first deployment. REMINDER_ALLOWED_OWNERS defaults to `admin`; do not expand it merely because a user is active. Set max instances/cost monitoring, usage alerts, and the provider's own limits.
7. Integrate this source using a **distinct `recruiting-reminders` Firebase codebase**, as shown by `firebase.json.example`. Merge into the real Firebase configuration. Preserve every existing codebase/source. Never use a broad functions deployment that offers to delete unrelated deployed functions. Intended reviewed scope: `firebase deploy --only functions:recruiting-reminders --project presence-team` after confirming the CLI's codebase syntax and deployment diff in the actual project. No deploy command has been run.
8. With automation still off, verify CORS/auth/owner isolation and rules on a staging project. Then use a controlled, explicitly consented test recipient and an approved future test date to verify create/add/schedule, provider list, cancel, and result polling. Confirm no text mutation, correct sender, exact Seoul time, and app-closed delivery. Test duplicate and cancellation races without using real candidates.
9. Only after those checks, mark provider verified, bind the confirmed HTTPS endpoint in the frontend meta config, deploy that connection UI, and separately enable global and approved-owner desired settings. Initial reconcile processes only future times; no overdue text sends automatically. Before activating a connected manual-compose flow, require confirmed cancellation of any provider reservation before opening the SMS app; recording manual confirmation after actual sending alone cannot eliminate a race with an already-due reservation. Unknown cancellation must block that compose shortcut. The default unconnected UI has no live reservations.
10. Observe first bookings and delivery reports before increasing capacity. The service records private job status; do not log request bodies/provider payloads. Choose and implement a retention policy for private ledger/quota records that preserves deduplication for all outstanding reservations.

### Disable and rollback

Global env disable stops creating new reservations; **it does not recall reservations already held by SOLAPI**. Cancel existing groups and confirm PENDING in the provider first, then turn off client/global settings. During credential revocation/network outage, existing reservations may still fire until the provider confirms cancellation. If an update cannot confirm cancellation, it blocks the replacement and shows unknown rather than claiming success. Keep ledger evidence for investigation. Do not delete ledger entries, restore a stale backup over current groups, or activate new sends to compensate for an unknown outcome.

## Primary references checked 2026-11-30

- [Firebase Realtime Database Functions v2 triggers](https://firebase.google.com/docs/functions/database-events?gen=2nd)
- [SOLAPI API key authentication](https://solapi.com/developers/api/authentication-api-key)
- [Create a group](https://solapi.com/developers/api/msg-groups-createMessageGroup)
- [Add messages](https://solapi.com/developers/api/msg-groups-addGroupMessages)
- [Schedule](https://solapi.com/developers/api/msg-groups-scheduleGroupMessage)
- [Cancel a reservation](https://solapi.com/developers/api/msg-groups-ancelScheduledGroupMessage)
- [Read group status](https://solapi.com/developers/api/msg-groups-getGroupInfo)
- [Send pending group](https://solapi.com/developers/api/msg-groups-sendGroupMessage)
- [Group status schema](https://solapi.com/developers/api/msg-groups)
- [SMS/LMS emoji limitations](https://solapi.dev/guides/sms-faq-emoji)
