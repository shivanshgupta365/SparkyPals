# SparkyPals 500-person beta capacity

## Product limits

- 500 registered beta accounts are supported by the application model.
- Each child profile may have up to 100 approved or pending trusted relationships.
- Private clubs contain at most 50 approved members and 12 channels.
- Voice rooms contain at most 25 participants.
- Video rooms contain at most 12 participants.
- The peer-to-peer call fallback is limited to four participants. Larger rooms fail closed until LiveKit is configured.
- Chat uses one authenticated WebSocket connection per signed-in app. Two
  Socket.IO gateway nodes share room state through Valkey and can be increased
  independently of the web/API service.
- Every direct or club room join is authorized against Supabase RLS data. The
  client cannot choose its display identity or enter an unapproved room.
- Chat bodies are transient TLS relay payloads and are not inserted into cloud
  chat tables. Each receiving device stores its own encrypted local history.
  Application-level message E2EE remains a separate security-review gate.

These limits are intentionally smaller than a public Discord-style server. SparkyPals has no public child directory or open room discovery.

## Chat capacity evidence

Chat no longer depends on Supabase Realtime Broadcast, so the connected Free
project's 200-client Realtime quota is not the chat connection ceiling. Supabase
Auth and PostgreSQL/RLS remain the identity and authorization source.

The repeatable authenticated gateway test was rerun on 2026-08-04 after the
room-membership reconnect hardening and passed locally with:

- 500 simultaneous WebSocket connections;
- 1,147 ms total connect wall time, 31 ms p50, and 433 ms p95;
- 50 authorized sockets in a private room;
- 10 messages and 490 expected remote deliveries;
- canonical server-owned sender identity; and
- cross-node room delivery through Valkey between `realtime-a` and
  `realtime-b`.

The two-account browser regression also passed voice, leave/rejoin, and video
using real authenticated tester accounts. Both sides reached `2/4 connected`,
and each video surface contained live local and remote audio/video tracks.
Room events now carry a per-join UUID so a delayed leave from an older React
mount cannot remove the replacement call membership.

The high-volume connection test uses one synthetic adult staging identity with
an isolated per-user override. Normal runtime policy permits three active
connections per account. Before public launch, repeat the run from external
generators with 500 synthetic non-child identities against the deployed DNS,
TLS, load balancer, and database.

Run it with:

```bash
REALTIME_URL=https://realtime.example.com \
REALTIME_LOAD_TOKEN_FILE=/secure/path/to/500-staging-access-tokens.txt \
REALTIME_LOAD_PEER_ID=approved-peer-id \
REALTIME_LOAD_CONVERSATION_ID=direct-approved-relationship-id \
npm run test:capacity:realtime
```

The token file is newline-delimited, stays outside the repository, and lets the
same harness exercise the production per-user connection limit instead of the
single-identity local override.

## Media deployment

LiveKit is the production group-call path. The repository includes a local
port-mapped profile and a dedicated host-networked Linux deployment in
`infra/livekit`. Production requires a public WebSocket endpoint, trusted TLS,
direct public UDP/TCP media ports, TURN/TLS, metrics, and a compute-optimized
host. Do not deploy LiveKit to a serverless platform.

The local host-network SFU smoke test passed both audio and low-resolution
video with two publishers, two subscribers, every expected track delivered,
and zero observed packet loss. This verifies the media pipeline, not 500-person
capacity.

The web token endpoint is `/api/v2/online/rtc/token`. It:

- validates the current Supabase access token;
- checks approved direct relationships or club-channel membership through RLS;
- rate-limits call-token issuance in PostgreSQL;
- creates bounded, non-recording LiveKit rooms;
- returns a ten-minute join token without exposing the LiveKit secret.

Set these only on the web/token server:

```text
SUPABASE_URL=https://project.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
LIVEKIT_URL=wss://rtc.example.com
LIVEKIT_API_KEY=...
LIVEKIT_API_SECRET=...
```

## Load-test gate

Run LiveKit tests from a separate compute VM with adequate bandwidth, never from a child production client:

```bash
brew install livekit-cli
LIVEKIT_URL=wss://rtc.example.com \
LIVEKIT_API_KEY=... \
LIVEKIT_API_SECRET=... \
LOAD_DURATION=5m \
./scripts/load/livekit-capacity.sh audio
```

The `audio` profile creates 20 rooms of 25 participants. The `video` profile
creates 42 rooms of 12 participants. The harness now inspects every room log
because the LiveKit CLI may exit zero after ICE timeouts. It fails incomplete
subscription totals, connection errors, NaN rates, or packet loss above one
percent. Infrastructure telemetry must additionally show p95 join time below
five seconds and no sustained node CPU above 75 percent.

Run all load tests only in isolated staging with synthetic adult identities. Do
not manufacture child production accounts or load-test the production safety
database.
