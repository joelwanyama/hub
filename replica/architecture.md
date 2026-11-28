# Architecture: Hub (clean-room rebuild of Netflix signed-in browse & theater player)

## Stack

| layer | choice | why |
| --- | --- | --- |
| web | Next.js 16 (App Router) + React 19 + TypeScript | Matches workspace defaults, RSC shell + crisp client player/carousel islands |
| styling | Tailwind CSS v4 + CSS design tokens (`replica/design/tokens.css`) | Zero-runtime token theming + strict color/radius consistency |
| motion | `motion/react` + CSS `@starting-style`/GPU transforms | Restrained <300ms theater transitions honoring `prefers-reduced-motion` |
| icons | `@phosphor-icons/react` | Single clean open-source icon family with crisp fill/regular weights |
| database | Local typed catalog + `localStorage` persistence (plus `replica/schema.sql` for Postgres/Supabase) | Works offline & in preview immediately while ready for Supabase Auth/Postgres next phase |
| media | Locally encoded H.264 + AAC `.mp4` streams + WebVTT captions + extracted scrub stills (`public/media/`) | Zero broken CDN links, zero CORS blocks, guaranteed canvas/scrub thumbnail compatibility |
| testing | Playwright + custom 25-check/flow QA suite + `replica-diff` (`parity.py`, `contrast.py`) | Automated verification of playback, keyboard shortcuts, layout, and AA contrast |

## Schema

Tables: 6 (designed for Supabase Postgres in `replica/schema.sql`, mirrored by client store for zero-config instant preview). Access rules: Supabase RLS scoped by `auth.uid()` -> profile ownership (`user_id`), Kids rating filter enforced in query layer.

## API / Client Store Contracts

| method / route | does | who | input | output | flow |
| --- | --- | --- | --- | --- | --- |
| `GET /` | Render signed-in Hub Home with Hero & Carousel rows | Active profile | Profile cookie/state | Hero + Rows | F01 |
| `GET /profiles` | Render profile picker & manage profiles | User | - | Profiles list | F02 |
| `GET /browse/[category]` | Render Series / Films / New & Popular with genre filter | Active profile | `category`, `?genre=` | Filtered rows/grid | F04 |
| `GET /search` | Live search across catalog titles, genres, cast | Active profile | `?q=` | Matching titles | F04 |
| `GET /my-list` | Saved watchlist + Continue Watching cleanup | Active profile | Profile state | Saved & progress titles | F01 |
| `GET /watch/[id]` | Fullscreen Theater Media Player with HUD & episodes | Active profile | `id`, `?ep=`, `?t=` | `<video>` + controls | F01, F03, F05 |
| `store.upsertWatchProgress()` | Persist playback seconds & episode resume marker | Active profile | `{profileId, titleId, episodeId, positionSec, durationSec}` | Updated watch row | F01, F03 |
| `store.toggleMyList()` | Add/remove title in active profile's My List | Active profile | `{profileId, titleId}` | Updated list | F01 |
| `store.setRating()` | Save thumbs-up / love / clear sentiment | Active profile | `{profileId, titleId, sentiment}` | Updated rating | F01 |

## The parts that bite

- **Hover preview portal vs overflow-x carousels:** Horizontally scrollable rows use `overflow-x: hidden/auto`, which clips vertically expanding cards. Fix: render the elevated hover-preview card in a viewport-positioned floating overlay or give rows generous vertical bleed padding (`py-10 -my-10`) with dynamic edge-alignment (left edge pins right, right edge pins left).
- **Auto-hiding player HUD vs open menus & keyboard focus:** If the HUD hides after 3s while Speed/Subtitles/Episodes drawers are open, users lose context. Fix: pause the idle timer whenever `isPaused || isScrubbing || activePopover !== null || showNextEpisodeCard`.
- **Browser autoplay & `<video>` readiness:** Browsers block unmuted autoplay before user gesture. Fix: hero background previews default muted; clicking Play navigates cleanly via user gesture to `/watch/[id]` where unmuted playback starts smoothly, with safe `.play().catch(...)` muted fallback if needed.
- **Scrubbing thumbnail preview accuracy:** Use extracted JPEG frame strips/stills mapped deterministically to video percentage (`0%..100%`) so scrub hover is instant with zero secondary video decoder stutter.

## Build order

1. **Vertical slice (Shell + S02 Home + S06 Player):** Tokens + TopNav + Hero + 2 Carousel rows + working `/watch/[id]` H.264 player saving Continue Watching progress.
2. **Must-haves:** S01 Profile Picker + Kids filter, S02 Top 10 & Hover Preview Cards, S04 Search, S05 Title Detail & Episodes Modal, S06 Skip Intro / Next Episode / WebVTT Captions / Volume / Scrubber Preview.
3. **Should & Could-haves:** Playback speed (`0.5x–2x`), In-player Episodes drawer, PiP, Fullscreen, Keyboard shortcuts modal (`?`), My List & Continue Watching cleanup (`/my-list`), Category view toggle (`/browse/[category]`).
4. **Verification:** `contrast.py`, `parity.py`, Playwright E2E across `1440x900` and `390x844`, real `<video>` playback assertions, git commits per stage.
