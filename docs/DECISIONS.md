# SparkyPals decision record

These short architecture decision records explain the durable rationale behind
the current product. They are not a transcript of private working notes.

## ADR-001: Tauri 2 for the child desktop client

**Status:** accepted

**Decision:** use Tauri 2 with React/Vite instead of wrapping the web server in
Electron.

**Why:** the desktop app needs local SQLite, native secret storage, smaller
installers, lower idle memory use, native permissions, OS deep links and a clear
boundary between private local data and online metadata.

**Tradeoff:** Rust/native packaging and cross-platform CI add complexity.

## ADR-002: local authority for private child content

**Status:** accepted

**Decision:** keep journals, personal goals and chat history encrypted on the
device. Social metadata and authorization remain online.

**Why:** this reduces cloud exposure and keeps private writing outside guardian,
analytics and ranking systems while preserving useful offline behavior.

**Tradeoff:** recovery and cross-device history require an explicit encrypted
backup design rather than appearing automatically.

## ADR-003: dedicated authenticated realtime gateway

**Status:** accepted

**Decision:** use Socket.IO gateway replicas with Valkey instead of relying on
the connected Supabase project's Realtime Broadcast quota.

**Why:** the gateway can support the 500-account beta target, authorize each
room against the social graph, canonicalize identity, apply global admission
limits and expose operational metrics.

**Tradeoff:** SparkyPals owns another stateful service and must operate it
reliably.

## ADR-004: bounded LiveKit rooms for media

**Status:** accepted

**Decision:** use LiveKit for group media with 25-person audio and 12-person
video caps, plus a four-person WebRTC peer fallback.

**Why:** an SFU is the practical open-source foundation for multi-party calls;
bounded rooms are more appropriate for a private child clubhouse than giant
broadcast rooms.

**Tradeoff:** production media requires public compute, TURN, bandwidth
planning, external load tests and key-distribution review.

## ADR-005: invite-only relationship graph

**Status:** accepted

**Decision:** relationships start through private codes and policy approval;
there is no global child search.

**Why:** it prevents the networking product from becoming a public child
directory and makes room authorization understandable.

**Tradeoff:** growth is slower and onboarding requires deliberate coordination.

## ADR-006: guardian boundaries without routine transcripts

**Status:** accepted

**Decision:** guardians control consent, contacts policy, devices, quiet hours,
recovery, export and deletion but do not receive routine access to private
conversations.

**Why:** children need both protection and age-appropriate private space.

**Tradeoff:** safety workflows need explicit, child-confirmed evidence bundles
and well-trained moderation rather than blanket surveillance.

## ADR-007: separate private progress from shared competition

**Status:** accepted

**Decision:** `/progress` is device-local self-development;
`/leaderboards` is a separate opt-in seasonal game.

**Why:** a child should be able to form habits or journal without converting
private behavior into public rank.

**Tradeoff:** scoring sources must be server-issued and carefully limited.

## ADR-008: no application-level E2EE claim before review

**Status:** accepted

**Decision:** describe current chat as TLS transient relay plus encrypted local
history. Do not call it application-level E2EE until maintained OpenMLS wiring,
key distribution, device rotation and independent review are complete.

**Why:** security language must match the implementation.

**Tradeoff:** the engineering beta has a narrower confidentiality claim.

## ADR-009: one release train, gated public launch

**Status:** accepted

**Decision:** child app, guardian controls, moderation, packaging, security and
compliance advance in one `v1-desktop` release train. A local tester can ship
internally, but the public beta stays blocked until every P0 gate is closed.

**Why:** communication features for children cannot be responsibly launched as
an isolated UI demo.

**Tradeoff:** public release takes longer and depends on external credentials,
infrastructure, counsel and staffing.
