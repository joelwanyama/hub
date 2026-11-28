# Recon map: Netflix Signed-In Browse & Media Player (Web)

Scope: Signed-in streaming media hub experience — profile selection, hero billboard, multi-row carousel presentation, hover-expand preview cards, category/search browsing, title details & episode selector, My List, and the full-viewport theater media player HUD.
For: `joelwanyama/hub` (video hub clean-room build)
Date: 2026-11-28
Authorization / Route: Public sources & help documentation via `replica-recon` (zero authentication bypass, zero proprietary code/asset inspection).

## Sources

| # | source | URL | notes |
| --- | --- | --- | --- |
| 1 | Netflix Help Center — Keyboard shortcuts | https://help.netflix.com/en/node/24855 | Space/Enter play-pause, F fullscreen, Esc exit, Left/Right 10s seek, Up/Down volume, M mute, S skip intro |
| 2 | Netflix Help Center — Playback speed | https://help.netflix.com/en/node/116584 | Speed selector menu while paused/playing on web browsers |
| 3 | Netflix Help Center — Accessibility & captions | https://help.netflix.com/en/node/116022 | Subtitles, closed captions, audio descriptions, keyboard navigation |
| 4 | Netflix Help Center — Video chapters & speed | https://help.netflix.com/en/node/514966417078884 | Hovering scrubber displays chapter/preview; Audio & Subtitles menu |
| 5 | Netflix Browse guide | https://techdows.com/how-to-browse-all-netflix-movies-and-tv-shows-4-ways.html | Profile picker, Shows/Movies/New & Popular/My List nav, genre rows, Top 10 row, Search |
| 6 | Netflix Application User Manual | https://manuals.plus/asin/B005ZXWMUS | Who's Watching profiles, Kids mode, My List, Categories menu |

## Core loop

Sign into a viewer profile, scan personalized hero & horizontal media rows with instant preview metadata, inspect episodes or launch playback in one click, and control playback effortlessly inside an auto-hiding cinema HUD that saves resume state back to Continue Watching.

## Screens

| ID | screen | route / how to reach | purpose | key components | states seen |
| --- | --- | --- | --- | --- | --- |
| S01 | Profile Picker ("Who's Watching?") | `/profiles` (or initial profile gate toggle) | Select or switch viewer profile (incl. Kids mode filtering) and manage profile preferences | ProfileCard grid, Avatar tile, Kids badge, Add/Edit profile modal, Continue CTA | default, manage-mode, add-profile, hover/focus |
| S02 | Signed-In Home / Browse | `/` | Primary video presentation: hero billboard, Continue Watching, Top 10, genre carousels | TopNavBar (transparent->solid on scroll), HeroBillboard, CarouselRow, MediaCard, HoverPreviewPopover, Top10Card | loading-skeleton, filled, muted/unmuted preview, hover-expanded, mobile, error |
| S03 | Category & Genre Browse | `/browse/[category]` (`series`, `films`, `new-popular`) | Focused view for Series, Films, or New & Popular with Genre selector and layout toggle (Row vs Grid) | CategorySubHeader, GenreDropdown, ViewModeToggle (rows/grid), HeroBanner, FilteredRows/Grid | all-genres, filtered-genre, grid-view, empty |
| S04 | Instant Search | `/search?q=` (plus expanding navbar search input) | Live client-instant title, genre, cast, and keyword search across accessible catalog | SearchBar, QueryPills, Responsive PosterGrid, EmptySearchSuggestions | empty-prompt, typing-results, zero-matches |
| S05 | Title Detail & Episodes Modal | `?title=[id]` overlay from any card or Hero `More Info` | Deep view: backdrop preview, Play/Resume, My List, Like, Synopsis, Season/Episode selector, More Like This | ModalShell, PreviewHeader, ActionBar, MetadataGrid, SeasonDropdown, EpisodeRowList, SimilarGrid | film-detail, series-episodes, loading, my-list-added |
| S06 | Fullscreen Theater Media Player | `/watch/[id]` (and `?ep=[epId]`) | Full-viewport video playback with auto-hiding HUD, scrubber thumbnail preview, Skip Intro, Next Episode, Captions, Speed, Episodes drawer | VideoSurface, TopHudBar, CenterSeekOverlay, SkipIntroPill, NextEpisodeCard, ScrubberWithPreview, BottomControlBar, AudioSubtitlesPopover, SpeedPopover, EpisodesDrawer, ShortcutsModal | playing-hud-visible, playing-hud-hidden, paused, buffering, scrubbing, captions-on, intro-window, next-episode-countdown, fullscreen, pip |
| S07 | My List & Watch History | `/my-list` | Saved watchlist + Continue Watching management | MediaGrid, RemoveFromList action, Resume/ClearProgress controls | empty-list, populated |

## Flows

```
F01 Browse -> Preview -> Watch -> Resume State Saved
    S02 (Home) -> hover MediaCard -> click Play OR open S05 (Detail Modal) -> click Play -> S06 (Media Player) -> scrub/watch -> Back to S02 (Continue Watching updated with exact timestamp & progress bar)
    happy path clicks: 1 (direct card Play) or 2 (More Info -> Play)
    edge: offline/media error fallback, Kids profile hides mature titles, resume at 0 if finished (>95%)

F02 Switch Profile
    S02 TopNav avatar menu OR S01 (/profiles) -> click Profile -> S02 reloads profile-scoped Continue Watching, My List, and maturity filter
    happy path clicks: 1-2
    edge: Kids profile filters PG/G only, new profile creation, last profile cannot be deleted

F03 Multi-Episode Playback & Next Episode
    S05 (Series Detail) -> pick Season -> click Episode -> S06 (Player) -> Skip Intro (S) -> open Episodes drawer or wait for Next Episode 10s countdown -> auto-advances to next episode
    happy path clicks: 2
    edge: last episode of final season offers "Back to Browse" instead of Next Episode; cancel Next Episode hides countdown

F04 Search & Filter by Genre
    S02 TopNav Search icon -> type query -> S04 live grid -> click card -> S05 or S06
    happy path clicks: 2
    edge: whitespace query returns to previous route, zero matches show popular suggestions

F05 Configure Player Playback (Speed, Audio, Subtitles, Shortcuts)
    S06 (Player) -> click Captions/Audio icon -> toggle English CC / Spanish / Off -> click Speed icon -> pick 1.25x -> use Space/ArrowLeft/ArrowRight/M/F/S/C keys
    happy path clicks: 2
    edge: popovers prevent HUD auto-hide while open; Escape closes open popover before exiting player
```

## Components

| component | variants | states | used on |
| --- | --- | --- | --- |
| TopNavBar | transparent-overlay, solid-scrolled | default, search-expanded, profile-menu-open, mobile-drawer | S02, S03, S04, S07 |
| HeroBillboard | full-home, compact-category | static-art, muted-preview-active, reduced-motion | S02, S03 |
| CarouselRow | landscape-16x9, continue-watching, top-10-ranked | idle, hover-arrows-visible, scrolled-start, scrolled-mid, scrolled-end | S02, S03 |
| MediaCard | standard-16x9, progress-overlay, top10-numbered | default, hover-intent-expanded, focused, loading-skeleton | S02, S03, S04, S07 |
| HoverPreviewCard | floating-portal | mounting, active-actions, reduced-motion | S02, S03 |
| DetailModal | series, film | open, scrolled, episode-playing, closed | S02, S03, S04, S05, S07 |
| MediaPlayerHUD | full-controls, minimal-mobile | visible, auto-hidden, scrubbing, popover-open, intro-prompt, next-ep-countdown | S06 |
| Button | primary-solid, secondary-glass, icon-circle, ghost | default, hover, active, focus-visible, disabled | all |

## Inferred data model

```
Profile      id, name, avatar_color, avatar_label, is_kids, autoplay_next, autoplay_previews, created_at
             evidence: S01 profile cards, S02 profile switcher, Help Center playback settings
             confidence: high

Title        id, slug, kind ('film' | 'series'), title, tagline, synopsis, release_year, maturity_rating,
             duration_sec, quality_badge ('4K' | 'HD'), audio_badge ('Spatial' | '5.1'), match_score,
             genres (text[]), cast_list (text[]), creators (text[]), backdrop_url, poster_url, preview_video_url,
             intro_start_sec, intro_end_sec, credits_start_sec, is_top10, top10_rank, is_featured_hero
             evidence: S02 hero + cards, S05 metadata + badges, S06 Skip Intro + credits
             confidence: high

Episode      id, title_id, season_number, episode_number, name, synopsis, duration_sec,
             thumbnail_url, video_url, subtitle_tracks (jsonb), intro_start_sec, intro_end_sec, credits_start_sec
             evidence: S05 season dropdown + episode cards, S06 Episodes drawer + Next Episode
             confidence: high

WatchEntry   profile_id, title_id, episode_id, position_sec, duration_sec, updated_at
             evidence: S02 Continue Watching row progress bars, S06 resume playback
             confidence: high

MyListItem   profile_id, title_id, added_at
             evidence: S02/S05 My List toggle, S07 My List grid
             confidence: high

Rating       profile_id, title_id, sentiment ('up' | 'double_up' | 'down')
             evidence: S02 hover card / S05 detail modal like button
             confidence: high
```

Relationships: `Profile 1-n WatchEntry`, `Profile 1-n MyListItem`, `Profile 1-n Rating`, `Title 1-n Episode`.

## Feature matrix

See `replica/features.csv`. Must: 18, should: 6, could: 3, skip: 3.

## Out of scope (cannot or should not be cloned)

- Copyrighted Netflix catalog, trailers, logos, proprietary fonts, or private streaming/DRM endpoints (clean-room uses original Hub branding + locally generated cinema MP4 clips & artwork)
- Paid subscription billing & Widevine/FairPlay DRM licensing
- Multi-device Cast SDK / proprietary household IP enforcement

## Size

Screens: 7, flows: 5, entities: 6. Hard parts: Hover-expand preview cards without carousel clipping, flicker-free auto-hiding player HUD with popovers + scrubber thumbnail preview, seamless Continue Watching state sync, WCAG AA dark-cinema contrast. Size: M.
