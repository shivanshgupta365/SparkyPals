# SparkyPals v1.0.0-beta.0 Local Tester

This private engineering prerelease preserves the first complete macOS tester build of the SparkyPals local-first desktop social app.

## Included

- Universal macOS application for Apple Silicon and Intel Macs.
- Local-first chat history, journal entries, and personal goals.
- Authenticated device connection through the companion web portal.
- Invite-only friends, private clubs, chat, voice, and video tester flows.
- Two-node Socket.IO realtime service with Valkey-backed coordination.
- LiveKit-backed two-person voice and video rooms.
- Guardian, safety, progress, and privacy-aware leaderboard surfaces.

## Verification snapshot

- 53 of 53 automated tests passed.
- TypeScript, production web, and desktop Vite builds passed.
- A 500-client authenticated websocket capacity run passed, including 50-member room delivery.
- A two-account chat, voice, and video flow passed on the local tester stack.
- The DMG passed checksum, mount, launch, universal-binary, entitlement, and deep-signature checks.

## Local tester requirements

The packaged application is a network-beta client, not a standalone hosted service. Social networking requires the matching SparkyPals web/API, realtime, Valkey, and LiveKit services. The documented local defaults are:

- Web and guardian portal: `http://127.0.0.1:3001`
- Realtime gateway: `http://127.0.0.1:3010`
- Desktop preview during development: `http://127.0.0.1:1420`

## macOS trust status

The application is ad-hoc signed and is not Apple-notarized. It is suitable for private testing and archival recovery. Public distribution still requires an Apple Developer ID certificate and notarization.

## Integrity

DMG SHA-256:

`434215b5d516f360958b8b023dc24f3337ab4f8dc2acb0abf3678baf3aaf8f75`

The release also includes the committed checksum file and machine-readable manifest.

## Not included

- No private environment files, secrets, local databases, personal captures, or child data are stored in GitHub.
- No Windows installer is attached to this macOS release. The repository contains a Windows build lane for a Windows runner.
- Production signing, notarization, legal approval, security review, and operated moderation remain public-release gates.
