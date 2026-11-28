# GitHub Streaming Architecture Study & Rust Decision Map

Prepared for: `joelwanyama/hub`
Date: 2026-11-28

## 1. Official Netflix Open-Source Repositories (`Netflix/*`)

Netflix shares large parts of its distributed cloud, orchestration, data-graph, and video-quality tooling, while keeping its client playback heuristics, DRM, CDN, and ranking models proprietary.

| Repository | Stars | Stack | What it does | Relevance to Hub |
| --- | ---: | --- | --- | --- |
| `Netflix/falcor` | 10,569 | JavaScript | JSON Graph data fetching + client cache deduping | Explains why Hub groups home rows + metadata into cohesive state queries instead of N+1 per-card fetches |
| `Netflix/dgs-framework` | 3,397 | Kotlin / Java | GraphQL backend-for-frontend server framework | Reference if Hub later introduces a dedicated federated GraphQL gateway |
| `Netflix/vmaf` | 5,665 | C / FFmpeg | Perceptual video quality assessment (VMAF score) | Reference standard for judging compressed bitrate rungs (`1080p/720p/480p`) during future transcoding |
| `Netflix/conductor` & `Netflix/maestro` | 12,753 / 3,859 | Java | DAG workflow orchestrators | Pattern for async ingest -> probe -> transcode -> thumbnail -> ready webhook pipelines |
| `Netflix/ttal-dapt-conv` | - | JS | Converts TTAL timed-text to TTML2 Dubbing/Audio Description (`DAPT`) | Shows how streaming platforms model multi-language subtitle + Audio Description tracks cleanly |
| `Netflix/pollyjs` | 10,250 | JavaScript | Record/replay HTTP fixtures | Useful reference for deterministic offline/CI API testing |
| `Netflix/Hystrix` / `zuul` / `chaosmonkey` | 14k–24k | Java / Go | Edge gateway routing, circuit breaking, chaos resilience | Cloud-scale SRE patterns (unneeded on Vercel + Supabase early stage) |

### What Netflix Does NOT Open-Source (and Our Clean-Room Equivalents)

| Proprietary Netflix System | Role inside Netflix | Open-Source / Clean-Room Equivalent for Hub |
| --- | --- | --- |
| **Cadmium** (Web Player Core) | HTML5 MSE/EME engine, ABR bitrate switching, CDN failover | `video-dev/hls.js` (`17,071★`) or `shaka-project/shaka-player` (`8,291★`) under Hub's custom React HUD |
| **Gibbon** (TV UI Engine) | Hardware-accelerated TV canvas UI | React 19 + GPU transforms + spatial focus navigation (Netflix TechBlog migrated Web Player UI to React with video events isolated from root re-renders) |
| **BIF** Trickplay Files | Binary index frames for timeline scrubbing preview | Extracted JPEG frame thumbs (currently live in `public/media/thumbs/`) or WebVTT sprite sheets (`thumbs.vtt`) |
| **Multi-DRM** (Widevine/FairPlay/PlayReady) | Hardware decryption & license servers | Signed time-limited Storage URLs (Supabase Storage) or managed Mux/Cloudflare Stream signed playback tokens |
| **Open Connect** & **ML Rankers** | ISP-embedded CDN & personalized matrix ranking | Vercel Edge / Storage CDN + SQL/deterministic taste & genre matching |

---

## 2. High-Quality Open-Source Netflix Clones & Streaming Platforms Studied

| Repository | Stack | Strongest Architectural Ideas | Gaps / What Not to Copy |
| --- | --- | --- | --- |
| `sadmann7/netflx-web` (`771★`) | Next.js App Router, TypeScript, tRPC, Prisma, Tailwind | Clean route groups (`(auth)`, `(dashboard)`), profile PIN reset flow, profile add/edit forms, debounced search, skeleton loading screens | Relies primarily on TMDB/trailers without a custom adaptive theater player or Continue Watching resume engine |
| `Supp-2020/streaming-platform` (*Kinora*) | Next.js, TypeScript, Tailwind, Video.js, HLS | Closest UX match to Hub: real HLS playback, **Media Session API** (OS lock-screen & hardware media keys), **quality menu**, **subtitle style settings**, **parental controls**, `/downloads` & `/offline` routes | Mock local storage only (no Postgres/Auth persistence) |
| `yadavchandan84/NetFlix` | Next.js 16, React 19, Prisma + Postgres, Mux, Tailwind v4 | Production pattern for **admin video upload -> Mux transcode -> webhook -> Postgres `playbackId`**, clean Vercel + Postgres architecture | Lean on external YouTube embeds for non-uploaded items |
| `Devaansh08/Netflix-Clone` | React 19, Vite, TanStack Query, Express 5, MongoDB, `hls.js` | **`hls.js` resolution switcher** (`Auto/1080p/720p/480p`), query prefetching, **Web Audio API synthesized startup sting** (zero copyrighted audio) | Separate Express server unnecessary when Next.js + Supabase handles API/RLS directly |
| `zoriya/Kyoo` | TypeScript front, Auth/API, Go + FFmpeg `transcoder/`, `scanner/` | Clean separation of **web UI vs media scanner vs FFmpeg transcoder** generating HLS/fMP4 segments, thumbnail sprites, and subtitle extraction on demand | Full self-hosted Docker microservices stack is heavier than needed if using cloud storage/Mux |
| `videojs/video.js` v10 (`40,266★`), `video-dev/hls.js` (`17,071★`), `shaka-project/shaka-player` (`8,291★`) | TypeScript / JS MSE+EME | Battle-tested adaptive bitrate engines (`vidstack/player` is officially deprecated in favor of `video.js` v10). `hls.js` drops straight onto Hub's existing `<video>` element! | Default player chrome looks generic; always pair with Hub's custom React HUD |

### Immediate High-Leverage Upgrades Surfaceable for Hub (No Rust Needed)
1. **Adaptive HLS Streaming (`hls.js`)**: Wire `hls.js` cleanly inside `TheaterPlayer.tsx` so any `.m3u8` URL gets `Auto / 1080p / 720p / 480p` quality switching while keeping `.mp4` working seamlessly too.
2. **Browser Media Session API (`navigator.mediaSession`)**: Bind hardware play/pause, ±10s skip, Next Episode, and poster artwork to Mac/Windows/Android/iOS media keys.
3. **Profile PIN Lock & Subtitle Appearance Preferences**: Allow 4-digit PIN protection on adult profiles (blocking exit from Kids profile) plus saved CC font size/background opacity.
4. **Supabase Auth + Postgres + RLS + Storage**: Promote Hub's `replica/schema.sql` from `localStorage` into live Supabase tables (`profiles`, `titles`, `episodes`, `watch_entries`, `my_list_items`, `ratings`) + Vercel deployment.

---

## 3. Rust Evaluation for Hub: Necessary vs. Over-Engineering

**Short Verdict:** **Rust is NOT necessary for Hub right now**, and putting Rust in the frontend UI or standard CRUD/auth layer would slow development significantly for zero user-facing benefit. Rust only earns its complexity at **four concrete systems boundaries** if Hub grows into self-hosted media infrastructure.

| Layer / Feature | Should Rust Be Used? | Why / Engineering Tradeoff | Recommended Technology Instead |
| --- | --- | --- | --- |
| **Web UI (Carousels, Modals, Profiles, Player HUD)** | **No** | DOM rendering & motion are I/O/paint bound, not systems-CPU bound. Rust frontend WASM frameworks add compile friction & lose Next.js SSR/React ecosystem velocity | **TypeScript + Next.js 16 + React 19 + Tailwind** (already built) |
| **Standard Auth, Watchlist, Progress Sync APIs** | **No** | Latency bottleneck is Postgres/network I/O, not JS runtime speed | **Supabase Auth/Postgres + Next.js Route Handlers** |
| **In-Browser H.264/VP9/AV1 Video Decoding** | **No** | Browsers already use GPU hardware decoders inside `<video>` + MSE. Software decoding in Rust/WASM uses far more battery and drops frames at 1080p/4K | **Native `<video>` + `hls.js` / `shaka-player`** |
| **Video Upload -> HLS/DASH Packaging & Sprite CLI/Worker** | **Optional (Phase 3+)** | Reference: `ScuffleCloud/scuffle` (`419★` Rust crates: `mp4`, `h264`, `h265`, `aac`, `transmuxer`, `ffmpeg`). Great if self-hosting a low-memory media ingest worker on a VPS | **Now:** Mux / Cloudflare Stream or local FFmpeg script. **Later (self-hosted at scale):** Rust worker orchestrating FFmpeg + `mp4` packaging |
| **High-Throughput Edge Segment Proxy / Watermarked Manifests** | **Only at Scale** | Reference: `kukuhtw/ppv_stream_rust` (`63★`, Axum + HLS + signed segments). Zero GC pauses matter at 10k+ req/s custom manifest rewriting | **Now:** Signed Supabase Storage / CDN URLs. **Later:** `axum` / `hyper` Rust media gateway |
| **In-Browser Audio DSP / Custom Demuxer WASM (`AudioWorklet`)** | **Optional Polish** | Rust compiles cleanly to small zero-GC `.wasm` (`wasm-bindgen`) for real-time audio EQ, dialogue boost, or waveform/loudness metering without main-thread stutter | Web Audio API nodes first; **Rust->WASM `AudioWorklet`** only if adding custom cinema EQ / LUFS audio DSP |
| **Native Desktop App (MKV / HEVC / DTS Support)** | **Yes (Only if Native App)** | Browsers refuse MKV/AC3/DTS codecs. **Tauri** uses a small Rust backend + `libmpv` while keeping Hub's exact Next.js UI! | Stay web-first; choose **Tauri (Rust + React)** only if shipping a downloadable desktop media client |
