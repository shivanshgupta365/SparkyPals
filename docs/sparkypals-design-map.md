# SparkyPals design map

## Direction

The rebuilt product follows the selected “Cosmic Clubhouse Lite” direction: a pale clubhouse canvas, indigo navigation rail, mission-first home hierarchy, roomy white surfaces, and a restrained 3D Nex mascot. The target audience is ages 8–16, so the system is playful without reading as preschool UI.

## Foundations

| Token | Value | Use |
| --- | --- | --- |
| Canvas | `#F4F7FF` | App background |
| Surface | `#FFFFFF` | Primary content surfaces |
| Cream | `#FFFAF0` | Friendly community moments |
| Lilac | `#F3EFFF` | Reflection and invitations |
| Ink | `#17214B` | Primary text |
| Indigo | `#20265D` | Navigation and grounded controls |
| Blue | `#2968F2` | Primary actions and progress |
| Cyan | `#35C7EE` | Chat and discovery accents |
| Coral | `#FF7C74` | Friends accents |
| Yellow | `#F6C955` | Voice and streak accents |
| Mint | `#53CDA8` | Video and safety success |
| Violet | `#8D6DEB` | Journal and reflection accents |

Headings use Space Grotesk. Body and controls use Manrope. Primary surfaces use 22–32px radii, thin cool-gray borders, and soft low-contrast shadows.

## Navigation model

- Desktop: Home, Friends, Clubs, Journal, Progress, Leaderboard. Chat, Voice, and Video are contextual tabs inside Clubs.
- Desktop utility rail: Safety Center, Guardian Zone, profile, and local-sync status.
- Mobile: Home, Friends, Clubs, Journal, More. More contains Progress, Leaderboard, Safety, Profile, and sign-out.
- Compatibility: existing `AppSurface` URLs and route contracts remain unchanged. `AppNavigationGroup` maps them into the new navigation model.

## Privacy and progress model

- Journal is a violet-accented, device-local writing workspace with an encrypted entry list, focused editor, trash recovery, and optional offline Nex prompts.
- Progress is a mint-and-blue personal space for encrypted habits, counters, milestones, streaks, and private Growth Badges.
- Leaderboard is a separate, opt-in seasonal community surface. It exposes approved aliases, avatars, levels, badges, and capped Sparks only.
- Journal text and personal goal data never feed rankings, guardian exports, analytics, or social presence.
- The signed-in web Journal and Progress routes explain the local-first model and hand off to the desktop app instead of storing private content.

## Guardian entry points

- `/guardians` is the public family-facing explanation of consent, controls, encryption, local storage, and private child spaces.
- `/guardian` remains the authenticated guardian dashboard.
- The child desktop rail opens Guardian Zone in the system browser through the configured guardian portal URL.
- The public website footer exposes the same For Guardians destination.

## Component map

| Design concept | Code |
| --- | --- |
| App rail, mobile dock, club mode tabs | `components/social/social-shell.tsx` |
| Logo and Nex poses | `components/social/brand.tsx` |
| Surface, avatar, eyebrow, progress primitives | `components/social/primitives.tsx` |
| Mission-first home | `components/social/home-surface.tsx` |
| Local-only journal handoff | `components/social/journal-surface.tsx` |
| Private progress handoff | `components/social/progress-surface.tsx` |
| Seasonal community board | `components/social/leaderboards-surface.tsx` |
| Guardian introduction | `app/guardians/page.tsx` |
| Public introduction | `components/social/public-home.tsx` |
| Sign in, sign up, recovery | `components/social/auth-form.tsx` |
| Colors, focus, reduced motion | `app/globals.css` |

## Asset map

| Asset | State | Primary consumers |
| --- | --- | --- |
| `/public/sparkypals-logo.png` | Brand mark | Public header, auth header, app rail |
| `/public/illustrations/nex-welcome.png` | Welcome | Public hero, authenticated home |
| `/public/illustrations/nex-idle.png` | Calm / empty | Auth and empty states |
| `/public/illustrations/nex-success.png` | Success | Save and completion states |

## Accessibility and motion

- Primary targets are at least 44px tall on touch layouts.
- Every interactive control has a visible focus ring.
- Status and validation feedback use semantic `role="status"` or `role="alert"` where applicable.
- Nex uses a gentle floating motion only when reduced motion is not requested.
- `prefers-reduced-motion: reduce` disables decorative and transition motion.
