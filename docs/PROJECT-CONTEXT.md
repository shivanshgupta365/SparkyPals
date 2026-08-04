# SparkyPals project context

## How the product evolved

SparkyPals began as a colorful web social dashboard and was redesigned into a
desktop-first, local-first child clubhouse. The selected Nex Neighborhood art
direction became the binding visual language while the product architecture
moved away from a single cloud web app.

The major evolution was:

1. preserve the recognizable SparkyPals logo and Nex robot;
2. rebuild public, child and guardian surfaces around a consistent design
   system;
3. move private Journal and Progress data to the desktop vault;
4. separate personal growth from the shared opt-in leaderboard;
5. replace public-discovery assumptions with invite-only relationships and
   private clubs;
6. add browser-approved native device activation;
7. replace demo realtime behavior with authenticated, authorized gateway nodes;
8. verify two-person chat, voice and video; and
9. add a realistic 500-account gateway and bounded-SFU deployment model.

## Locked product decisions

- Target ages are 8–16.
- Ages 8–12 require verified guardian setup; teen behavior follows approved
  regional policy.
- There is no public child directory, stranger discovery, advertising,
  behavioral profiling or sale of personal data.
- Guardians control consent and boundaries without routine conversation access.
- Journal, private goals and local chat history belong to the child device.
- Shared ranking is alias-only, opt-in and independent from private behavior.
- Nex is a guide and creative coach, not an emotional-companion substitute.
- Safety, reporting, blocking and basic guardian controls are never paywalled.
- Public release stays blocked until security, compliance, signing and
  operational gates work together.

## Current engineering snapshot

Working in the local beta:

- Next.js public, auth, guardian, leaderboard and moderation surfaces;
- Tauri 2 macOS/Windows desktop codebase;
- encrypted local Journal, Progress and chat history foundations;
- private invite relationships and clubs;
- browser-approved P-256 device activation and rotating refresh credentials;
- authenticated two-node Socket.IO gateway with Valkey;
- transient live chat, presence, call invites and WebRTC signaling;
- small-room P2P voice/video and LiveKit group-call integration;
- 500 authenticated gateway-connection validation;
- macOS universal DMG packaging and Windows x64 CI packaging; and
- design, capacity, release, retention and regional-policy documentation.

Implemented foundations that are deliberately fail-closed or not public-ready:

- native OpenMLS provider and message key lifecycle;
- signed sync writes and multi-device conflict/recovery completion;
- encrypted relay object production storage;
- child-confirmed encrypted report evidence;
- production guardian assurance and passkeys;
- production SFU/TURN and external load validation; and
- signed/notarized macOS and signed Windows distribution.

## Repository source of truth

- Product intent: `docs/PRODUCT-VISION.md`
- Technical topology: `docs/ARCHITECTURE.md`
- Durable tradeoffs: `docs/DECISIONS.md`
- Security boundary: `docs/security-model.md`
- Capacity evidence: `docs/capacity-500.md`
- Current networking status: `docs/networking-product-status.md`
- Release gates: `docs/release-readiness.md`
- Visual system: `docs/sparkypals-design-map.md` and `design-qa.md`
- Installer recovery: `docs/RELEASES.md`

## Recommended continuation order

1. Provision staging PostgreSQL, Valkey, realtime DNS/TLS and LiveKit/TURN.
2. Run external gateway and media load tests with synthetic adult identities.
3. Complete maintained OpenMLS integration and independent review.
4. Finish signed sync, encrypted relay and device recovery.
5. Finish encrypted report evidence and moderation operations.
6. Integrate guardian assurance and approve initial regional policies.
7. Run physical macOS/Windows accessibility, update and recovery matrices.
8. Add trusted platform signing/notarization and enable a controlled beta.

## Preservation note

GitHub preserves the source, design evidence, release metadata and downloadable
DMG. It intentionally does not preserve ignored local `.env` credentials,
Stronghold secrets, journals, private goals, local messages or device databases.
Those require a separate encrypted backup policy.
