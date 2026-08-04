# Contributing to SparkyPals

This is a private product repository. Obtain owner approval before sharing code,
artifacts or screenshots outside the repository.

## Development workflow

1. Create a focused branch from `main`.
2. Keep child privacy and authorization boundaries explicit.
3. Add runtime validation and tests for contract changes.
4. Run the required checks before requesting review.

```bash
npm install
npm test
npm run lint
npm run typecheck
npm run build
npm run build:desktop:web
cargo fmt --manifest-path apps/desktop/src-tauri/Cargo.toml --check
cargo clippy --manifest-path apps/desktop/src-tauri/Cargo.toml --locked -- -D warnings
```

Networking changes should also run the two-account smoke test and the relevant
capacity harness in an isolated environment with synthetic identities.

## Review expectations

Explain the user-facing outcome, data touched, authorization rule, offline
behavior, failure state, test evidence and rollback path. Update architecture,
security, release or design documentation when a durable decision changes.

Never describe unreviewed cryptography, untested capacity or unsigned packages
as production-ready.
