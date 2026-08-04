# v1-desktop release readiness

## Implemented local foundation

- [x] npm workspaces and shared versioned contracts
- [x] Tauri 2 desktop shell with minimum window size and native bundle configuration
- [x] SQLite migrations and Stronghold secret-storage boundary
- [x] local-first chat/journal/outbox interactions
- [x] local deterministic personal-information and coercion warning baseline
- [x] Nex Neighborhood desktop UI using production mascot assets
- [x] authenticated, room-scoped realtime gateway foundation
- [x] normalized PostgreSQL migration foundation
- [x] `/api/v2` device, consent, relationship, club, key-package, sync, relay, report, entitlement, guardian-policy, auth, and RTC routes
- [x] guardian and moderator web surfaces
- [x] macOS universal DMG and Windows x64 MSI/NSIS CI packaging lanes
- [x] release artifact manifests and SHA-256 checksum generation
- [x] fail-closed signing, notarization, and updater-signing release hooks
- [x] browser-approved desktop device activation, P-256 key-bound refresh rotation, scoped bearer authentication, CORS allowlist, realtime device authentication, and revocation
- [x] connected desktop invite-code relationships, private clubs, realtime presence, and shared leaderboard client
- [x] two-node Valkey-backed chat/call gateway with Supabase token verification,
  RLS room authorization, reconnect, rate limits, health checks, and metrics
- [x] repeatable 500-WebSocket authenticated capacity harness and strict
  LiveKit room-output validator
- [x] host-networked Linux LiveKit/Valkey/TURN deployment template with bounded
  rooms, Prometheus metrics, and documented firewall/socket-buffer requirements
- [x] session-scoped call memberships that survive rapid voice/video rejoin
  without delayed leave events removing the new room state
- [x] two-account browser voice/video validation with live local and remote
  tracks, plus preserved screenshot evidence

## Desktop release workflow

`.github/workflows/desktop-build.yml` creates two kinds of build:

- Pull requests and manual `release: false` runs produce unsigned tester artifacts. macOS uses an ad-hoc signature; Windows packages remain unsigned.
- a `v*` tag or manual `release: true` run requires trusted signing credentials, enables signed Tauri updater artifacts, and fails before packaging if any required value is missing.

Every packaging lane verifies the expected installer formats and uploads a release manifest plus `SHA256SUMS.<platform>.txt`. A `v*` tag also creates a GitHub prerelease and attaches the verified macOS and Windows assets.
The workflow rejects mismatched versions across the root package, desktop package, Tauri configuration, and Rust crate, and a release tag must exactly match `v<version>`.
Packaged clients default to `https://api.sparkypals.app`; the desktop frontend
build validates that any `VITE_WEB_API_URL` override matches the Tauri CSP.
Guardian Zone defaults to `https://sparkypals.com/guardians` and accepts an
absolute HTTPS `VITE_GUARDIAN_PORTAL_URL` override.

Local packaging commands mirror the CI target names:

- `npm run desktop:build:macos-universal`
- `APPLE_SIGNING_IDENTITY=- npm run desktop:build:macos-local-tester` for a clearly labeled loopback-only tester
- `npm run desktop:build:windows-x64` (run on Windows)
- `npm run release:collect:macos` or `npm run release:collect:windows` after packaging to stage and verify the expected installers

Required GitHub Actions secrets for a trusted release:

- macOS: `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY`, `APPLE_ID`, `APPLE_PASSWORD`, and `APPLE_TEAM_ID`
- Windows: `WINDOWS_CERTIFICATE` (base64 PFX) and `WINDOWS_CERTIFICATE_PASSWORD`
- updater: `TAURI_SIGNING_PRIVATE_KEY` and optional `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`

Required GitHub Actions variables:

- `TAURI_UPDATER_PUBLIC_KEY`
- `TAURI_UPDATER_ENDPOINT` using HTTPS
- optional `WINDOWS_TIMESTAMP_URL`; the workflow defaults to DigiCert's timestamp service

For the optional local observability profile, write the same 32+ character value used by
`METRICS_BEARER_TOKEN` to `secrets/metrics_bearer_token.txt`, or set
`METRICS_BEARER_TOKEN_FILE` to another local secret-file path. Prometheus reads this file
as a bearer credential and the file is never copied into the image.

Optional defense-in-depth secret:

- `WINDOWS_CERTIFICATE_THUMBPRINT`; when set, the workflow rejects a PFX whose imported thumbprint differs

The release workflow deliberately does not contain vendor credentials, certificates, private keys, or an enabled public download channel.
Platform credentials are scoped to the exact validation/import/build steps that need them; the macOS runner does not receive the Windows PFX and the Windows runner does not receive Apple credentials.

## External/public-beta blockers

- [ ] **P0:** complete physical macOS and Windows testing of the implemented
  device-activation flow, including system-browser handoff, Stronghold key
  persistence, refresh rotation, offline expiry, guardian revocation, CORS,
  reinstall, and compromised-device recovery. The code and automated local
  network smoke test now work; physical-platform evidence is still required.
- [ ] populate and approve the Figma foundations/components/screen file after the MCP plan limit resets
- [ ] complete native OpenMLS implementation and independent security review
- [ ] provision PostgreSQL, Valkey, S3-compatible relay, LiveKit, mail/passkey, and moderation-key services <!-- gitleaks:allow; service names only -->
- [ ] repeat the 500-identity gateway test and 500-participant audio/video tests
  against the provisioned staging hosts; local gateway and small SFU smoke tests
  pass, but a laptop is not production media-capacity evidence
- [ ] replace the development `data/v2-app-db.json` repository with normalized PostgreSQL-backed v2 persistence and make the importer populate normalized tables instead of the legacy `app_state` blob
- [ ] implement production passkey and magic-link assurance providers
- [ ] complete physical multi-device sync, revocation, and recovery testing
- [ ] provision Apple Developer ID signing/notarization credentials as protected GitHub Actions secrets
- [ ] provision a Windows code-signing PFX and password as protected GitHub Actions secrets
- [ ] provision Tauri updater signing keys, public key, and production HTTPS update endpoint
- [ ] staff moderation/support and validate escalation/appeal operations
- [ ] complete qualified counsel review and approve region policies
- [ ] publish child/guardian privacy notices, terms, rules, reporting, refunds, deletion, and transparency commitments
- [ ] complete DPIA/best-interests assessment, subprocessors, incident response, retention jobs, and consent evidence review

## Release rule

No public download button or update channel may be enabled until every external blocker is closed. Local unsigned artifacts are for development testing only.

## Current private tester artifact

- Release: `v1.0.0-beta.0-local-tester` in the private GitHub repository
- Asset: `SparkyPals_1.0.0-beta.0_universal.dmg`
- Architecture: universal `arm64` + `x86_64`
- Size: 15,479,488 bytes
- SHA-256: `3bcbbe78f607c93ba1c1abd6316e766e6210e536e10779c3605a1b018b5e52a0`
- Verification: the tagged GitHub macOS job passed, the release asset was
  downloaded again, its SHA-256 matched, and its DMG CRC verified
- Windows beta asset: `SparkyPals_1.0.0-beta.0_x64-setup.exe`, SHA-256
  `b054a7c3c1fda53186577c9ac4299039026e3dab7d9dd780484ff17554838643`
- Network target: loopback-only web `:3001`, realtime `:3010`, and guardian portal `:3001/guardians`

These tester artifacts are not publicly trusted or notarized and are
intentionally separated from the normal production-origin artifacts. They are
suitable only for local engineering tests.
