# Releases and recovery

## Downloading the macOS tester

Private release assets are stored on GitHub under:

`https://github.com/shivanshgupta365/SparkyPals/releases`

The first archived build is the prerelease
`v1.0.0-beta.0-local-tester`. This suffix is the explicit automation signal for
an unsigned/ad-hoc private tester package; an exact version tag is reserved for
signed production releases. Download
`SparkyPals_1.0.0-beta.0_universal.dmg` from its Assets section while signed in
to an account that can access the private repository.

The artifact is universal for Apple Silicon and Intel Macs. It is ad-hoc signed
and intended only for local engineering tests. It is not Apple-notarized.

## Verify the download

Expected SHA-256:

```text
3bcbbe78f607c93ba1c1abd6316e766e6210e536e10779c3605a1b018b5e52a0
```

Verify on macOS:

```bash
shasum -a 256 SparkyPals_1.0.0-beta.0_universal.dmg
hdiutil verify SparkyPals_1.0.0-beta.0_universal.dmg
```

The repository also stores the checksum and release manifest under
`docs/releases/v1.0.0-beta.0-local-tester/`.

## What the local tester expects

This particular DMG is intentionally compiled for loopback services:

- web/API: `http://localhost:3001`;
- realtime: `http://localhost:3010`; and
- guardian portal: `http://localhost:3001/guardians`.

Start the source services before testing the social features. The application
still opens without them and keeps local Journal and Progress data available,
but friends, clubs, chat delivery, calls and leaderboards need the online stack.

## Recovering after deleting the computer copy

1. Sign in to GitHub and clone the private repository.
2. Download the DMG from the private prerelease.
3. Copy `.env.example` to a local ignored environment file and add fresh
   credentials; real secrets are intentionally not stored in GitHub.
4. Run `npm install`, then start web, desktop preview and realtime services as
   described in the README.

Source control and the installer can be recovered from GitHub. Local journals,
personal goals and local chat history cannot be recovered from the repository;
they remain on the original device unless a separate encrypted backup was made.

## Windows

The GitHub Actions desktop workflow packages private semantic prereleases as a
Windows x64 NSIS installer. The current private release includes
`SparkyPals_1.0.0-beta.0_x64-setup.exe` with SHA-256
`b054a7c3c1fda53186577c9ac4299039026e3dab7d9dd780484ff17554838643`.
WiX does not accept labels such as `beta.0` in MSI product versions, so the MSI
requirement activates for exact trusted release versions together with NSIS. A
trusted downloadable Windows release still needs physical install testing and
code-signing credentials.
