# SparkyPals

SparkyPals is a local-first social clubhouse for ages 8–16. The child experience is a Tauri 2 desktop app for macOS and Windows; the Next.js web app provides public pages, authentication handoff, guardian controls, and a scoped moderation console.

The beta is private-by-default: no advertising, behavioural profiling, public child directory, stranger discovery, or routine guardian access to conversations.

![SparkyPals Nex Neighborhood desktop](docs/design-qa/desktop-1440x1024-final.png)

## Private macOS download

The verified universal macOS local tester is archived as a private GitHub
prerelease asset:

[Download SparkyPals v1.0.0-beta.0 local tester](https://github.com/shivanshgupta365/SparkyPals/releases/tag/v1.0.0-beta.0-local-tester)

The DMG supports Apple Silicon and Intel Macs. It is ad-hoc signed for local
engineering use and is not notarized for public distribution. See
[Releases and recovery](./docs/RELEASES.md) for its SHA-256, verification steps,
loopback service requirements, and full recovery instructions.

## Release train

Version: `1.0.0-beta.0` (`v1-desktop`)

Current local implementation:

- Tauri 2 + React + Vite desktop shell
- encrypted local SQLite and media-vault foundations
- Stronghold-backed profile master-key boundary
- offline journal, chat outbox, vault status, and local safety warnings
- invite-only friends/private clubs interaction model
- authenticated, room-scoped Socket.IO gateway
- browser-approved desktop activation with one-time codes, P-256 device identities, short-lived access tokens, rotating key-signed refresh tokens, CORS enforcement, and revocation
- working desktop invite-code relationships, private-club creation, live trusted-circle presence, and shared leaderboards
- versioned `/api/v2` contracts for consent, devices, relationships, clubs, keys, sync, relay metadata, reports, guardian settings, entitlements, and RTC
- guardian portal at `/guardian`
- moderation console at `/moderation` for admin accounts
- download/readiness page at `/download`

Cryptography in a public beta remains blocked until the native OpenMLS provider is complete and independently reviewed. The application fails closed at the shared MLS boundary instead of substituting a custom protocol.

## Workspace

```text
apps/
  desktop/       Tauri child app, local database, vault, native shell
  web/           workspace entry for the repository-root Next.js app
packages/
  contracts/     versioned Zod DTOs and event schemas
  crypto/        audited native OpenMLS provider boundary
  design-system/ Figma-aligned design tokens and shared primitives
  sync/          outbox, cursors, reducers, retries, safety classifier
services/
  realtime/      authenticated Socket.IO service workspace
  worker/        BullMQ workflow service workspace
```

Legacy web routes remain at the repository root during the compatibility window.

## Local development

Install once:

```bash
npm install
```

Desktop browser preview:

```bash
npm run dev:desktop
```

Desktop preview: `http://localhost:1420`

Native Tauri app:

```bash
npm run desktop:dev
```

Web and guardian portal:

```bash
npm run dev:web -- -p 3001
```

Web: `http://localhost:3001`

Realtime gateway:

```bash
npm run realtime
```

Realtime: `http://localhost:3010`

The production chat path is a two-node Socket.IO gateway with shared Valkey
rooms. It verifies Supabase access tokens, authorizes every private
conversation through RLS, relays chat transiently, and leaves encrypted chat
history on participant devices. It does not use Supabase Realtime Broadcast.

Deterministic synthetic accounts are created only when sample data is enabled.
Their values live in the local fixture implementation and must never be reused
for production or real child accounts. Moderation requires a separate
privileged test identity.

### Two-person LAN testing

For two testers on the same Wi-Fi or wired network, run one command on the host
Mac:

```bash
npm run dev:lan
```

Open the printed desktop preview URL on each tester machine. Each tester should
approve their device through the printed guardian/web portal URL, exchange
private invite codes, then open Friends or Clubs to test chat, call invitations,
voice, video, and private club channels. Same-LAN WebRTC can work without a TURN
server; testers on different networks need `VITE_RTC_ICE_SERVERS` configured
with a real STUN/TURN service before reliable voice/video testing.

### Desktop service URLs

Development uses the Vite `/api` proxy at `http://localhost:3001` and opens
Guardian Zone at `http://localhost:3001/guardians`.

Packaged builds default to the CSP-approved API origin
`https://api.sparkypals.app` and Guardian Zone
`https://sparkypals.com/guardians`. `VITE_GUARDIAN_PORTAL_URL` may replace the
guardian URL with another absolute HTTPS URL. `VITE_WEB_API_URL`, when set for
a production build, must remain `https://api.sparkypals.app` until the Tauri
CSP is deliberately updated alongside it. Production builds fail during Vite
configuration when either URL is insecure or incompatible.

For an explicitly labeled local macOS tester that talks only to services on
the same computer, start the web and realtime commands above, then run:

```bash
APPLE_SIGNING_IDENTITY=- npm run desktop:build:macos-local-tester
```

This channel accepts only `localhost` or `127.0.0.1` for API, realtime, and
guardian handoff. It does not relax the production origin checks and must not
be distributed as a public release.

## Verification

```bash
npm test
npm run test:network:smoke # while web :3001 and realtime :3010 are running
npm run test:capacity:realtime # authenticated 500-WebSocket staging test
npm run test:capacity:livekit -- audio # run from an external load generator
npm run typecheck
npm run lint
npm run build:desktop:web
npm run build
cargo check --manifest-path apps/desktop/src-tauri/Cargo.toml
```

The locally verified capacity boundary and production SFU topology are in
[capacity-500.md](./docs/capacity-500.md) and
[infra/livekit/README.md](./infra/livekit/README.md). A 500-connection chat run
passes locally; 500-person media remains a staging-host acceptance gate because
SFU capacity is CPU- and bandwidth-bound.

Create a local unsigned macOS build:

```bash
npm run desktop:build
```

Create Windows installers from a Windows machine or Windows CI runner with the
Tauri Windows toolchain installed:

```bash
npm run desktop:build:windows-x64
```

Trusted public installers require the signing, notarization, security-review, legal, and operations gates listed in [release-readiness.md](./docs/release-readiness.md).

The current implementation and verified tester evidence are recorded in
[networking-product-status.md](./docs/networking-product-status.md).

## Design

The binding Nex Neighborhood direction is preserved in the committed
[visual-continuity board](./docs/design-qa/redesign-visual-continuity.png).

Figma destination: [SparkyPals v1 Desktop](https://www.figma.com/design/DkOvTPimYjlJlSE38G0oXs)

The Figma file exists, but its page/library population is currently blocked by the Starter-plan Figma MCP call limit. The code design tokens remain in `packages/design-system/src/tokens.css`, and [figma-status.md](./docs/figma-status.md) records the exact handoff.

## Architecture and policy docs

- [System architecture](./docs/ARCHITECTURE.md)
- [Project history and continuation context](./docs/PROJECT-CONTEXT.md)
- [Product vision and creative rationale](./docs/PRODUCT-VISION.md)
- [Architecture decision records](./docs/DECISIONS.md)
- [Releases and full recovery](./docs/RELEASES.md)
- [Security model](./docs/security-model.md)
- [Retention map](./docs/retention-map.md)
- [Region policy](./docs/region-policy.md)
- [Release readiness](./docs/release-readiness.md)
- [Design map](./docs/sparkypals-design-map.md)

## Product surfaces

| Private journal | Personal progress | Guardian explanation |
| --- | --- | --- |
| ![Journal](docs/design-qa/desktop-journal-1280x1024-redesign.png) | ![Progress](docs/design-qa/desktop-progress-1280x1024-redesign.png) | ![Guardians](docs/design-qa/guardians-1440x1024-final.png) |

These artifacts are engineering inputs, not legal advice or evidence of completed counsel/security approval.
