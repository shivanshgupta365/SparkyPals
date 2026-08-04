# SparkyPals realtime service

This workspace package owns authenticated Socket.IO coordination. The implementation remains at
`realtime/server.ts` during the compatibility migration so existing Docker commands continue to
work. Connections require a valid session token, join per-user/per-device rooms, and explicitly
subscribe to authorized channel, group, or direct-thread rooms.

Realtime never carries plaintext v2 conversation bodies. It signals encrypted sync availability,
presence, call invitations, policy updates, device revocation, and moderation restrictions.
