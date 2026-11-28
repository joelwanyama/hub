# Hub — Streaming Interface & HTML5 Theater Media Player

**Hub** is a clean-room streaming web application inspired by Netflix's signed-in video presentation interface and fullscreen theater media player, built with **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, and locally mastered **H.264/AAC MP4 + WebVTT** streams.

---

## 1. Repository Architecture & File Map

```text
hub/
├── .gitignore                   # Excludes node_modules, .next, qa-shots, secrets
├── .vercelignore                # Enforces Vercel deploys ONLY runtime Next.js code + public/ assets (excludes replica/ & docs)
├── next.config.ts               # Next.js runtime configuration
├── package.json                 # Dependencies: next 16, react 19, @phosphor-icons/react, motion
│
├── src/
│   ├── app/
│   │   ├── layout.tsx           # Root HTML shell, Plus Jakarta Sans + JetBrains Mono fonts, AppShell wrapper
│   │   ├── globals.css          # Dark-cinema WCAG AA design tokens, custom Top 10 stroke numerals, WebVTT cue styles
│   │   ├── page.tsx             # Signed-in Home: Hero Billboard + Continue Watching + Trending + Top 10 + My List + Genre rows
│   │   ├── profiles/page.tsx    # Profile Picker ("Who's watching?"), Kids mode filtering, Add/Edit/Delete profiles
│   │   ├── browse/[category]/page.tsx  # Series, Films, and New & Popular with Genre dropdown + Rows/Grid view switcher
│   │   ├── search/page.tsx      # Instant live search across titles, genres, mood tags, creators, and cast
│   │   ├── my-list/page.tsx     # Saved Watchlist grid + Continue Watching progress history cleanup
│   │   └── watch/[id]/page.tsx  # Fullscreen Theater Media Player route (?ep= episode support)
│   │
│   ├── components/
│   │   ├── AppShell.tsx         # Client HubProvider + sticky nav + footer + global DetailModal host
│   │   ├── HubMark.tsx          # Geometric H brand emblem & wordmark
│   │   ├── TopNavBar.tsx        # Scroll-reactive nav (transparent scrim -> frosted obsidian), search (/), alerts, profile menu
│   │   ├── HeroBillboard.tsx    # Full-bleed cinema hero with muted preview loop, mute/replay toggle, Resume & More Info CTAs
│   │   ├── CarouselRow.tsx      # Horizontal rail with hover paddles and active page indicator pips
│   │   ├── MediaCard.tsx        # Standard, Continue Watching, and Top 10 numbered cards + viewport-portal hover preview card
│   │   ├── DetailModal.tsx      # Title synopsis, cast/mood metadata, Season selector, Episode progress list, More Like This
│   │   └── TheaterPlayer.tsx    # Custom HTML5 cinema player HUD (scrub thumbs, WebVTT captions, speed, Skip Intro, Next Episode)
│   │
│   └── lib/
│       ├── types.ts             # CatalogTitle, Episode, SubtitleTrack, ChapterMarker, ViewerProfile, WatchProgressEntry
│       ├── catalog.ts           # 12-title clean-room catalog (Series + Films + Docs + Kids) & episode/search helpers
│       └── store.tsx            # Profile-scoped persistence (Continue Watching timestamps, My List, Likes, Active Profile)
│
├── public/                      # Runtime-only static assets served on Vercel CDN (100% referenced by catalog & player)
│   ├── artwork/                 # 12 widescreen 16:9 cinema backdrops (.jpg)
│   ├── posters/                 # 12 cropped 2:3 Top-10 posters (.jpg)
│   ├── media/*.mp4              # 12 locally encoded 720p/540p H.264 + AAC streams (.mp4, faststart)
│   ├── media/thumbs/*.jpg       # 96 extracted scrub-preview frames (8 per video)
│   └── subtitles/*.vtt          # 24 synced WebVTT caption tracks (English CC + Espanol)
│
└── replica/                     # Clean-room design & engineering knowledge base (GitHub only; excluded from Vercel deploy)
    ├── recon.md                 # Signed-in screen inventory, flows, and inferred data model
    ├── features.csv             # 29 active parity features (100/100 parity verified) + clean-room exclusions
    ├── architecture.md          # Stack decisions, edge cases, and build order
    ├── schema.sql               # Postgres / Supabase DDL + Row Level Security policies
    ├── github-study.md          # Study of official Netflix OSS, top GitHub streaming clones, and Rust verdict
    └── design/
        ├── tokens.json          # WCAG AA/AAA verified palette & spacing/motion system
        ├── tokens.css           # CSS custom properties
        └── components.md        # Component interaction contracts
```

---

## 2. Core Features & Player Controls

### Signed-In Browse Presentation
- **Profile Gate & Kids Filter (`/profiles`)**: Starter profiles (`Joel`, `Maya`, `Kip [Kids]`) plus Add/Edit/Delete profiles, avatar swatch colors, autoplay toggles, and automatic `G / PG / TV-PG` maturity filtering in Kids mode.
- **Hero Billboard**: Full-bleed key art transitioning into a muted ambient video loop with mute/replay control, maturity tag, and `Play / Resume` + `More Info`.
- **Carousels & Viewport-Portal Hover Preview Cards**: `Continue Watching` progress bars, giant outlined `Top 10` numerals paired with `2:3` posters, pagination pips, and `createPortal`-mounted hover preview cards (`Play`, `My List`, `Thumbs Up`, `More Info`) that never clip inside horizontal scroll rails.
- **Title Detail & Episodes Modal**: Live muted preview, `Like` / `Love` ratings, Cast/Genres/Mood tags, Season dropdown, numbered Episode list with resume bars, and `More Like This`.

### Theater Media Player (`/watch/[id]`)
- **Auto-Hiding Cinema HUD**: Fades controls and cursor cleanly after `3s` idle while playing; stays visible when paused, scrubbing, or inside menus.
- **Scrubber Frame Preview & Chapters**: Hovering the seek bar displays extracted frame thumbnails, exact timestamp, and chapter labels (`Cold Open`, `Opening Titles`, `Act I`, `Turning Point`, `Closing Credits`).
- **Smart Playback Flows**: `Skip Intro` pill inside intro window (`2s–9s`), `Next Episode` 10-second autoplay countdown card during closing credits, in-player **Episodes** drawer, **Playback Speed** (`0.5x–2x`), **Audio & Subtitles** (`Off`, `English CC`, `Espanol`), Volume slider, Picture-in-Picture, and Fullscreen.

#### Keyboard Shortcuts
| Key | Action |
| --- | --- |
| `Space` / `K` | Play or Pause |
| `Left` / `Right` (`J` / `L`) | Seek `-10s` / `+10s` |
| `Up` / `Down` | Volume Up / Down |
| `M` | Mute / Unmute |
| `C` | Cycle Closed Captions (`Off` / `English CC` / `Espanol`) |
| `S` | Skip Intro (when active) |
| `F` | Toggle Fullscreen |
| `?` | Toggle Keyboard Shortcuts Overlay |
| `Esc` | Close active popover or return to Browse |
| `/` | Focus Search from any browse screen |

---

## 3. GitHub Study & Rust Decision Summary

Full breakdown lives in [`replica/github-study.md`](./replica/github-study.md):
- **Netflix OSS (`Netflix/*`)**: Uses `falcor`/`dgs-framework` for graph data fetching, `vmaf` for perceptual bitrate quality, `conductor`/`maestro` for media workflows, and keeps `Cadmium` (ABR/EME player), `Gibbon` (TV UI), `BIF` trickplay, DRM, and CDN proprietary.
- **Top Clones & Players (`hls.js`, `shaka-player`, `video.js` v10, `Kinora`, `netflx-web`, `Kyoo`)**: Shows best practices to bring in next (`hls.js` adaptive `.m3u8` engine inside `TheaterPlayer`, `navigator.mediaSession`, Profile PINs, subtitle styling, and Supabase Postgres persistence).
- **Rust Verdict**: **Not needed for Hub's web UI, Auth/CRUD, or native browser `<video>` decoding.** Rust should only be introduced later if Hub self-hosts high-volume video upload transcoding/packaging (`Scuffle` / FFmpeg workers), high-concurrency edge segment proxies (`axum`), client `AudioWorklet` DSP in WASM, or a `Tauri + libmpv` desktop app.

---

## 4. Local Development & Deployment

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # Production Next.js build
```

### Live Deployment & Vercel Enforcement
- **Live Production URL:** https://hub-chi-dusky.vercel.app
- **Vercel Project:** `hub` (`prj_bNrVpKsVzxhRKUUVfdppF917cayO` under team `joel-ba91`)
- **Automated CI/CD:** Pushing to `joelwanyama/hub` `main` triggers `.github/workflows/deploy.yml`, which executes `scripts/deploy-vercel.mjs` using repository secrets (`VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`).
- **Strict Runtime Filter:** `.vercelignore` excludes `replica/`, `scripts/`, `.github/`, `README.md`, `*.md`, and caches so **only the runtime Next.js app (`src/`, configs) and active `public/` assets (`183` files total) are uploaded and served on Vercel**.
