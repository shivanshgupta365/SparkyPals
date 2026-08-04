# Security policy

SparkyPals handles child-account and communication surfaces. Treat every
security report as sensitive.

## Reporting a vulnerability

Do not open a public issue containing exploit details, credentials, private
conversation data or information about a child account. Use GitHub private
vulnerability reporting for this repository, or contact the repository owner
through a private channel.

Include the affected component, reproduction steps, impact, environment and the
minimum evidence needed to validate the issue. Use synthetic adult test
identities only.

## Supported version

Only the current `main` engineering beta is maintained. No build is approved
for a public child beta until the gates in `docs/release-readiness.md` close.

## Security rules for contributors

- Never commit `.env` files, tokens, certificates, private keys, identity
  documents, production database exports or real child data.
- Never log plaintext chats, journal text, media, encryption keys, report
  evidence or complete contact graphs.
- Keep room authorization server-side and fail closed on unknown policy.
- Use maintained cryptographic libraries; do not introduce custom primitives.
- Test authorization bypass, replay, rate limits, malicious attachments,
  revocation and updater integrity for affected changes.
- Do not weaken reporting, blocking, privacy or guardian controls behind a paid
  entitlement.

## Current confidentiality boundary

Chat is transiently relayed over TLS and stored encrypted on participating
desktops. The relay can observe a body while forwarding it. Voice/video use
WebRTC transport encryption and are not recorded by SparkyPals. Application-
level message/media E2EE is a planned, independently reviewed release gate.
