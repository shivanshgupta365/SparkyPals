# SparkyPals Quality and Loophole Audit

Date: 2026-07-30

Scope: merged security/privacy, UX/accessibility, gameplay/gamification, runtime/release, and reliability review of the local-first desktop app and guardian web portal.

Update 2026-08-04: desktop activation/networking is implemented and verified by
an automated two-account network smoke test, browser-rendered approval, live
chat, voice, rapid voice-to-video rejoin, and authenticated 500-socket testing.

## Specialist lanes deployed

1. **Security and child privacy** — authentication, guardian authorization, age/consent policy, sessions, devices, sync, realtime, blocking/reporting, telemetry, desktop capabilities, and child-only API separation.
2. **UX, accessibility, and product quality** — guardian policy integrity, interaction truthfulness, keyboard/focus behavior, touch targets, navigation semantics, journal destruction safety, progress accuracy, responsive affordances, and unavailable-beta states.
3. **Runtime, data, and release reliability** — packaged desktop configuration, authentication boundary, leaderboard concurrency, private-goal invariants, corrupt local data recovery, PostgreSQL schema parity, CI, migrations, APIs, and installer readiness.

## Fixed critical and high-priority findings

### Security and privacy

- **P0 fixed: guardian authorization bypass.** Account roles are explicit, child accounts are rejected from guardian pages and APIs, and guardian settings require an active account-purpose grant for the exact child.
- **P0 fixed: underage registration bypass.** Ages 8–12 cannot self-register; the ambiguous 11–13 legacy band fails closed; teen self-registration is permitted only by an approved resolved region policy.
- **P0 contained: unaudited sync writes.** Production sync writes now return a safe unavailable response until device-signature verification is implemented and audited.
- **P1 fixed: replayable server-side session records.** Session identifiers are stored as keyed hashes, with legacy migration and revocation compatibility.
- **P1 fixed: implicit device trust.** New devices no longer auto-approve; approval now happens through a short-lived browser device code under an eligible child or exact linked-guardian session.
- **P1 fixed: realtime plaintext and origin loopholes.** Coordination events use strict event-specific allowlists, and production startup requires exact allowed origins.
- **P1 fixed: incomplete blocking.** Blocking is idempotent, validates the target, ends active calls, updates relationship state, hides unsafe presence paths, and requires an explicit unblock.
- **P1 fixed: misleading desktop safety actions.** Local Block confirms and persists isolation. Report and overflow actions no longer claim success when the authenticated service is unavailable.
- **P1 fixed: weak vault setup.** New vaults require a confirmed, non-trivial 6–8 digit PIN and throttle repeated failures. Existing 4–5 digit vault PINs remain unlockable to avoid data loss.
- **P2 fixed: proxy-header spoofing.** Forwarded client IPs are ignored unless trusted proxy mode is explicitly enabled.
- **P2 fixed: leaderboard impersonation.** Reserved aliases and case-insensitive duplicates are rejected.
- **P2 fixed: child telemetry leakage.** Contact, conversation, reaction, journal, and network identifiers were removed from child analytics.
- **P2 fixed: overbroad native permissions.** Desktop opener access is restricted to approved guardian HTTPS/local development URLs; filesystem, telephone, and email opening permissions were removed.
- **P2 fixed: role separation.** Guardian and privileged accounts cannot call child-only social, sync, relay, RTC, report, device, or leaderboard APIs.

### Product, UX, accessibility, and gameplay quality

- **P1 fixed: guardian policy overwrite risk.** The dashboard loads and validates canonical guardian settings before saving, and includes loading, error, retry, and save-status states.
- **P1 fixed: fabricated guardian information.** Fake device names, sync times, storage totals, and request counts were removed. Unbuilt recovery, export, deletion, request-review, and inventory controls are truthfully disabled.
- **P1 fixed: blank avatars.** Solid hexadecimal colors and gradients now render through the correct CSS property.
- **P1 fixed: keyboard-inaccessible overlays.** Dialogs and drawers receive focus, trap Tab, close with Escape, and restore focus to their trigger.
- **P1 fixed: unsafe permanent journal deletion.** Permanent deletion requires confirmation and preserves the entry when deletion fails.
- **P1 fixed: dead interactions.** Home club tabs, club links, reactions, categories, friend chips, and relevant desktop actions now respond; unfinished controls are labeled and disabled instead of pretending to work.
- **P1 fixed: goal-system loopholes.** The local store enforces five active goals, valid schedules, bounded count progress, accurate completion history, and no same-day streak inflation.
- **P1 fixed: silent corrupt-data loss.** Invalid local fallback records are quarantined under a recovery key instead of overwritten.
- **P2 fixed: inaccurate progress presentation.** Zero progress renders as zero and meters expose accessible names and values.
- **P2 fixed: undersized controls.** Primary actions, reactions, filters, schedule controls, chat actions, and icon buttons now meet the 44 px target.
- **P2 fixed: weak navigation semantics.** Skip links, current-page state, main-content targets, grouped toggle semantics, and status announcements were added.
- **P2 fixed: pressure and readability issues.** Progress/leaderboard labels were enlarged, filters have clear pressed states, and unavailable notifications/attachments/profile actions are honestly described.

### Runtime, data, and release reliability

- **P0 fixed: packaged desktop API target.** Native production builds default to the CSP-approved `https://api.sparkypals.app`; insecure, relative, or invalid production origins fail during configuration.
- **P0 fixed in the local stack: missing native cloud activation.** The desktop uses a P-256 device identity, browser approval, hashed opaque tokens, key-signed refresh rotation, revocation, and an explicit connected/local-only state. Physical packaged-app evidence remains a release gate.
- **P1 fixed: leaderboard race conditions.** PostgreSQL identity/idempotency locking prevents duplicate issuance and serializes the 100-Sparks daily cap.
- **P1 fixed: unvalidated score inputs.** Source, identity, idempotency, timestamp, and finite-point rules are enforced at runtime.
- **P1 fixed: incomplete durable schema.** Leaderboard seasons, profiles, events, results, constraints, uniqueness rules, foreign keys, and indexes are represented in the Drizzle schema.
- **P1 fixed: misleading API failures.** Invalid leaderboard seasons return `400`; unavailable persistence returns `503`.
- **P2 fixed: incomplete CI.** CI now runs production dependency audit, workspace type checks, all tests, web and desktop builds, and release-version alignment.

## Verification evidence

- TypeScript: passed across all workspaces.
- ESLint: passed with zero errors.
- Automated tests: **53/53 passed** across desktop, sync, realtime, and worker workspaces.
- Next.js production build: passed; **93 routes** generated.
- Desktop React/Vite production build: passed.
- Rust `cargo check`: passed.
- Production dependency audit: zero known production vulnerabilities.
- Live local smoke checks:
  - `http://localhost:1420` — HTTP 200.
  - `http://localhost:3001/guardians` — HTTP 200.
  - `http://localhost:3001/api/health` — HTTP 200.
- PostgreSQL concurrency evidence from the runtime lane:
  - 20 simultaneous identical leaderboard events produced 1 award and 19 duplicates.
  - Ten simultaneous 30-point events produced exactly the 100-Sparks daily cap.

## Remaining release blockers

These are not being represented as completed:

### P0 public-beta gates

- Physical macOS/Windows verification of browser handoff, Stronghold persistence, refresh/revocation, reinstall, and recovery; native recovery remains incomplete.
- Audited OpenMLS/device signature verification. Production sync writes intentionally remain unavailable until it exists.
- Production encrypted relay storage and acknowledgement cleanup.
- LiveKit E2EE key distribution and full physical multi-device call testing.
- Authenticated evidence selection, encryption, submission, and authorized moderator decryption for reports.
- Verified guardian/age-assurance provider and reviewed region-by-region policy matrix.
- Proper macOS signing/notarization and signed Windows MSI/NSIS builds.
- Independent security/cryptography review, legal review, moderation staffing, and incident-response readiness.

### P1 quality gates

- Native PIN change/recovery and biometric/device-unlock flows.
- Guardian request queue, export, deletion, and recovery APIs. Device inventory and revocation are now connected to live v2 device state.
- Live PostgreSQL, Valkey TLS/ACL, object storage, proxy, CORS, and outage testing.
- Physical macOS and Windows install, update, rollback, uninstall, local-data preservation, OS scaling, system-browser, and native notification tests.
- VoiceOver, Narrator, keyboard-only, 200–400% zoom, measured contrast, reduced-motion, and responsive screenshot review.
- Transactional database uniqueness and moderation/profanity policy for public aliases.

## Artifact status

A fresh universal macOS local tester was produced after this hardening pass and
archived as the private GitHub prerelease asset
`SparkyPals_1.0.0-beta.0_universal.dmg`. It is ad-hoc signed, not notarized, and
restricted to loopback services. Its tag-built SHA-256 is
`3bcbbe78f607c93ba1c1abd6316e766e6210e536e10779c3605a1b018b5e52a0`.
The same tag workflow also produced the Windows x64 NSIS tester with SHA-256
`b054a7c3c1fda53186577c9ac4299039026e3dab7d9dd780484ff17554838643`.
It must not be presented as a public release; owner signing credentials,
notarization, updater signing, and the P0 gates above remain required.

## Audit limitation

The current run completed static/code checks, live HTTP/network smoke tests, and browser-rendered desktop/mobile checks of device approval and connected desktop surfaces. It does **not** claim WCAG certification or a complete native assistive-technology pass; VoiceOver/Narrator and physical Windows evidence remain required.
