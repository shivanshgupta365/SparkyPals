# SparkyPals networking product status

Date: 2026-08-04

## Working now

The local development stack provides a functional, privacy-scoped social
networking slice rather than a static prototype:

- a Tauri desktop installation creates a P-256 device identity and stores its
  private key and session material behind the local Stronghold boundary;
- a short-lived code is approved in the signed-in web flow, then exchanged once
  for a 15-minute access token and rotating 30-day refresh token;
- refresh requests are signed by the device key and revocation disables future
  access;
- children connect through private invite codes; there is no public child
  search or stranger directory;
- approved relationships can be accepted, rejected, blocked, or unlinked;
- approved contacts receive friend-scoped online/idle/chat presence with
  60-second expiry;
- children can create and list private clubs under the current resolved policy;
- the shared leaderboard is loaded through the authenticated device API;
- guardians can see real linked devices and revoke them through the protected
  guardian dashboard;
- the desktop remains useful offline for journal, personal goals, drafts, and
  previously stored local state.
- chat, call invitations, and small-room WebRTC signaling use a two-node
  authenticated Socket.IO gateway with Valkey-backed cross-node rooms;
- chat content is relayed transiently and stored only in each participant's
  encrypted local database, while friends, clubs, identity, policy, presence,
  and call authorization stay online;
- bounded group audio/video uses short-lived LiveKit room tokens after RLS
  membership checks, with a four-person peer fallback when the SFU is absent.

## End-to-end evidence

| Check | Result |
| --- | --- |
| Workspace TypeScript | Passed |
| ESLint | Passed |
| Automated tests | 53/53 passed |
| Production dependency audit | 0 known vulnerabilities |
| Next.js production build | Passed, 93 routes |
| Desktop Vite build | Passed, 1,920 modules |
| Rust `cargo check` | Passed |
| Device activation | Passed through browser approval and desktop auto-connect |
| Key-bound refresh rotation | Passed |
| Invite-code relationship | Passed and approved |
| Private club creation | Passed |
| Friend-scoped realtime presence | Passed with `in_chat` state |
| Browser responsive approval flow | Passed at desktop and 390 x 844 without horizontal overflow |
| Authenticated gateway capacity | Passed at 500 simultaneous sockets; p95 connect 433 ms |
| Cross-node account cap | Passed; fourth session rejected across two gateway nodes |
| Private-room fanout | Passed with 50 sockets and 490/490 expected remote deliveries |
| Two-node relay | Passed between `realtime-a` and `realtime-b` through Valkey |
| Two-account browser chat | Passed live in both directions with zero console errors |
| Two-account browser voice | Passed with both participants at 2/4 connected |
| Rapid voice-to-video rejoin | Passed with session-scoped membership; both sides at 2/4 connected |
| Two-account browser video tracks | Passed; live local and remote audio/video tracks on both sides |
| LiveKit audio smoke | Passed, 4/4 subscriber tracks, 0% packet loss |
| LiveKit video smoke | Passed, 4/4 subscriber tracks, 0% packet loss |
| macOS universal package | Passed for `arm64` and `x86_64` |
| macOS signature and DMG integrity | Passed for ad-hoc tester signature and disk-image CRC |

The repeatable network check is `npm run test:network:smoke` while the web and
realtime services are running. Browser media evidence from the final pass is in
`qa-evidence/2026-08-04/`.

## Local tester

Start the services:

```bash
npm run dev:web -- -p 3001
npm run realtime
```

Download the local tester DMG from private release
`v1.0.0-beta.0-local-tester`:

`SparkyPals_1.0.0-beta.0_universal.dmg`

SHA-256:

`3bcbbe78f607c93ba1c1abd6316e766e6210e536e10779c3605a1b018b5e52a0`

The local tester is intentionally compiled for loopback services only. The
ordinary package channel remains pinned to `https://api.sparkypals.app` and
rejects insecure or unapproved production origins.

## Honest product boundary

This is a working networked engineering beta, not yet a public child-social
network release. Shared messages cross the authenticated gateway over TLS and
are stored only in encrypted local device history; the gateway can still see a
message while relaying it. Native OpenMLS group messaging and independent
review remain required before claiming application-level E2EE. The app does
not store cloud chat history or substitute a custom cryptographic protocol.

The following are mandatory before a public beta:

1. complete and independently review OpenMLS message/key distribution and
   device-signature verification for sync writes;
2. replace development file persistence with normalized PostgreSQL repositories
   and provision Valkey, encrypted S3-compatible relay, and LiveKit E2EE;
3. implement production passkeys/email magic links and verified regional age
   and guardian-assurance providers;
4. finish encrypted, child-confirmed report evidence and moderator decryption;
5. verify multi-device recovery, revocation, reinstall, calls, updater, and
   local-data preservation on physical macOS and Windows machines;
6. obtain Developer ID/notarization, Windows signing, and updater-signing
   credentials;
7. complete independent security/cryptography review, qualified regional legal
   review, moderation staffing, incident response, and child-readable policies.

The Windows x64 MSI/NSIS workflow is present in
`.github/workflows/desktop-build.yml`, but a trusted Windows artifact must be
built and exercised on Windows with the required signing credentials.
