# SparkyPals architecture

Status: engineering beta architecture, updated 2026-08-04. This document
separates what works today from the controls still required for a public child
social product.

## Product boundary

SparkyPals is a private digital clubhouse for ages 8–16. The child application
is a Tauri desktop client for macOS and Windows. Public pages, account handoff,
guardian controls, moderation surfaces, and API routes live in the Next.js web
application.

The current storage rule is intentionally simple:

| Data | Authoritative location | Cloud behavior |
| --- | --- | --- |
| Chat history | Encrypted desktop storage | Transiently relayed; not written to cloud chat tables |
| Journal | Encrypted desktop storage | Never uploaded by the redesigned client |
| Personal goals | Encrypted desktop storage | Never uploaded or scored |
| Identity and consent | Online service | Durable metadata |
| Friends and clubs | Online service | Durable, authorization-scoped metadata |
| Presence | Online realtime gateway | Ephemeral, expires quickly |
| Voice and video | Live media transport | Not recorded by SparkyPals |
| Leaderboard | Online service | Alias-only, opt-in, server-issued scores |

## Runtime topology

```mermaid
flowchart LR
    D["Child desktop<br/>Tauri 2 + React"]
    L["Encrypted local vault<br/>SQLite + Stronghold"]
    W["Public and guardian web<br/>Next.js"]
    A["Authenticated API<br/>Next.js route handlers"]
    G["Realtime gateways<br/>Socket.IO nodes"]
    V["Valkey<br/>rooms, admission, presence"]
    P["PostgreSQL / Supabase<br/>identity and metadata"]
    K["LiveKit SFU<br/>bounded media rooms"]
    T["TURN / TLS<br/>cross-network reachability"]
    M["Moderation console<br/>submitted evidence only"]

    D <--> L
    D -->|"HTTPS + device token"| A
    D <-->|"authenticated WebSocket"| G
    D <-->|"DTLS-SRTP media"| K
    D -.->|"ICE relay when needed"| T
    W --> A
    M --> A
    A --> P
    G --> P
    G <--> V
    K <--> V
```

## Workspace map

```text
apps/desktop/                 child desktop UI and Tauri shell
  src/components/             conversation and call surfaces
  src/lib/                    auth, local vault, chat, RTC and networking
  src-tauri/                  Rust commands, capabilities and native packaging
app/                          Next.js routes and public/guardian pages
components/                   shared web product surfaces
lib/                          API, persistence, auth and policy implementation
realtime/                     Socket.IO gateway and authorization
worker/                       background retention and workflow jobs
packages/contracts/           runtime-validated DTO and event contracts
packages/crypto/              native MLS boundary; fails closed when absent
packages/design-system/       shared tokens and UI foundations
packages/sync/                outbox, conflict, retry and safety primitives
services/realtime/            deployable realtime workspace and Docker image
services/worker/              worker workspace
infra/                        LiveKit, proxy and observability templates
supabase/                     hosted schema and policy migrations
scripts/                      deployment, capacity, smoke and release tooling
```

The repository-root Next.js app remains the web implementation during the
compatibility window; `apps/web` identifies it in the workspace graph.

## Identity and device activation

1. The desktop generates a P-256 device identity locally.
2. It requests a short-lived device-activation code from the API.
3. The user approves the device in an authenticated browser session.
4. The desktop exchanges the one-time code for a 15-minute access token and a
   rotating 30-day refresh token.
5. Refresh requires a signed freshness proof from the approved device key.
6. Revocation invalidates future access and removes the device from online
   authorization.

The desktop never asks the child to type their web password into the native
application. Device approval and account recovery stay browser-mediated.

## Realtime chat and presence

The desktop holds one shared Socket.IO connection per signed-in application.
The gateway:

- verifies the Supabase access token;
- loads the canonical profile through row-level security;
- authorizes each direct or club room against approved relationships or club
  membership;
- canonicalizes sender identity instead of trusting the client;
- applies global connection admission through Valkey;
- rate-limits chat, signaling, and call invitations;
- exposes health, readiness, and Prometheus metrics; and
- relays chat transiently without inserting chat bodies into cloud tables.

Room membership carries a UUID for every join. A delayed leave from an older UI
mount cannot remove a newer membership for the same socket and conversation.
The desktop retries the gateway after transient restarts and keeps local history
available while online delivery is unavailable.

Current chat confidentiality is TLS in transit plus encryption at rest on each
desktop. The relay can observe a message while forwarding it. Application-level
message E2EE is not claimed until the maintained OpenMLS provider and device-key
protocol pass independent review.

## Voice and video

Production group calls use short-lived LiveKit tokens issued only after room
membership and policy checks. The app sets non-recording bounded room limits:

- 25 participants for audio rooms;
- 12 participants for video rooms; and
- four participants for the peer-to-peer fallback.

The P2P fallback uses WebRTC DTLS-SRTP and is intended for small private rooms.
Cross-network reliability requires deployed STUN/TURN. A public 500-person beta
means many bounded rooms across the population, not one 500-person video room.

## Capacity model

The local authenticated gateway harness passed:

- 500 simultaneous WebSocket connections;
- 50 authorized sockets in one private chat room;
- 10 sent messages and 490/490 expected deliveries;
- 433 ms connection p95; and
- server-owned identity canonicalization.

Two gateway nodes share rooms through Valkey and enforce the normal three-device
limit globally. Local LiveKit smoke tests passed audio and video publication and
subscription with zero observed loss. External load generators against the
deployed DNS, TLS, load balancer, SFU, TURN, and database remain a release gate.

## Data and API contracts

All v2 contracts live in `packages/contracts` and use Zod runtime validation.
The API groups are:

- `/api/v2/auth/*` and `/api/v2/device-*` for identity and device grants;
- `/api/v2/consent`, `/age-policy`, and `/guardian/*` for family policy;
- `/api/v2/relationships/*` and `/clubs/*` for the approved social graph;
- `/api/v2/sync/*`, `/relay`, and `/keys` for encrypted-event foundations;
- `/api/v2/leaderboards/*` for opt-in server-scored seasons;
- `/api/v2/reports/*` and `/moderation/*` for safety workflows; and
- `/api/v2/online/rtc/token` for bounded media authorization.

Legacy routes stay behind compatibility adapters. Plaintext legacy message,
journal, and report writes are blocked where they would violate the redesigned
privacy model.

## Availability and failure behavior

- Journals, goals, previously loaded history, and drafts remain usable offline.
- Failed chat delivery is visible and can be retried; it is never silently
  represented as delivered.
- Presence expires and is not retained as behavioral history.
- Larger calls fail closed when LiveKit is unavailable.
- Production sync writes fail closed until device-signature verification is
  complete.
- Unavailable guardian or safety operations are disabled or report an explicit
  error instead of presenting fake success.

## Deployment model

The production template uses:

- a containerized Next.js web/API service;
- two or more realtime gateway replicas;
- Valkey for adapter state, rate limits, and jobs;
- PostgreSQL/Supabase for durable account and policy metadata;
- S3-compatible storage for future encrypted relay objects;
- a host-networked LiveKit/TURN deployment on a public compute host; and
- Caddy plus Prometheus/Grafana templates for ingress and operations.

The SFU must not run on a serverless request platform. Media needs direct UDP,
TCP fallback, stable public addressing, socket-buffer tuning, and bandwidth
telemetry.

## Public-release blockers

The repository is a working private engineering beta, not a public child-social
release. Public distribution remains blocked on:

- native OpenMLS completion and independent cryptographic review;
- production PostgreSQL, encrypted relay, LiveKit/TURN, and operational key
  management;
- external 500-identity and media-capacity testing;
- verified guardian identity/age assurance and approved regional policies;
- encrypted child-confirmed report evidence and staffed moderation operations;
- physical macOS and Windows install, recovery, update and accessibility tests;
- Apple Developer ID/notarization, Windows signing and updater signing; and
- qualified child-safety, privacy and legal review.

See `docs/security-model.md`, `docs/capacity-500.md`, and
`docs/release-readiness.md` for the detailed gates.
