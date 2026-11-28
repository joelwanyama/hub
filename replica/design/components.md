# Hub Component Specifications

All components use `@phosphor-icons/react`, CSS variables from `tokens.css`, `ease-out` transitions (`<= 240ms`), `:active { transform: scale(0.97); }`, and honor `prefers-reduced-motion`.

## TopNavBar
- variants: `transparent-hero` (gradient top scrim over hero), `solid-scrolled` (`#0b0b0f/95` + backdrop blur + bottom border)
- layout: single line (`h-16` 64px), Hub geometric wordmark, primary nav (`Home`, `Series`, `Films`, `New & Popular`, `My List`), expandable Search input, Notifications popover, Active Profile switcher dropdown
- states: default, scrolled, search-open, profile-menu-open, mobile-drawer
- used on: S02, S03, S04, S07

## HeroBillboard
- variants: `full-home` (`min-h-[76dvh] md:min-h-[82dvh]`), `compact-category`
- elements: full-bleed backdrop image + optional muted ambient `<video>` loop toggle, left-aligned title treatment, 1-line metadata strip (Match %, Year, Maturity pill, Format), concise 2-line synopsis, Play CTA (solid `#f4f4f7` -> `#0b0b0f`) + More Info CTA (`#272933/85`), right-aligned Mute/Replay button + Maturity tag
- used on: S02, S03

## CarouselRow & MediaCard
- variants: `landscape-16x9`, `continue-watching` (bottom progress bar + resume subtitle), `top10-ranked` (giant SVG/display numeral + 2:3 poster tile)
- interactions: smooth horizontal rail scroll, hover-visible left/right chevron paddles, page indicator pips in row header, hover-intent card expansion (`~280ms` hover dwell so fast cursor sweeps never jitter; zero scale(0) pops; transforms from `scale(0.98)` to elevated preview panel with Play, My List toggle, Like toggle, Expand chevron)
- a11y: keyboard tabbing focuses card cleanly, Enter/Space opens details or plays
- used on: S02, S03

## DetailModal
- layout: centered theater overlay (`max-w-4xl`), `scale(0.95) -> 1`, Escape/backdrop dismiss
- elements: 16:9 hero preview header with audio mute button, Play/Resume CTA, My List toggle, Rating toggle, metadata columns (Match/Year/Maturity/Quality/Audio + Cast/Genres/Creators), Season selector + numbered Episode list with progress bars, "More Like This" 3-column card grid
- used on: S02, S03, S04, S05, S07

## MediaPlayerHUD
- container: `min-h-[100dvh]` true theater black-obsidian canvas, native `<video>` with `<track kind="captions">`
- auto-hide: HUD & cursor fade cleanly after `3s` idle when playing and no popover/scrubbing active; mouse move, touch, or keyboard wakes immediately
- controls: Top bar (Back, Title + Episode, Playback stats pill), Center feedback (`-10s`, Play/Pause, `+10s`), Intro pill (`Skip Intro`, `S`), Next Episode autoplay countdown overlay (10s timer with Play Now / Cancel), Timeline scrubber (buffered bar, played `--color-accent`, hover frame thumbnail + chapter + timestamp tooltip), Bottom bar (Play/Pause, `-10s`, `+10s`, Volume slider popover, remaining clock, Speed `0.5x..2x` popover, Audio & Subtitles popover, Episodes drawer, PiP, Fullscreen, Shortcuts help `?`)
- keyboard: `Space`/`K` play-pause, `ArrowLeft`/`ArrowRight` ±10s, `ArrowUp`/`ArrowDown` volume, `M` mute, `F` fullscreen, `C` captions, `S` skip intro, `Escape` close popover or exit
- used on: S06
