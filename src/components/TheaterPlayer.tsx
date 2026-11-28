"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowClockwise,
  ArrowCounterClockwise,
  Check,
  ClosedCaptioning,
  CornersIn,
  CornersOut,
  Gauge,
  Keyboard,
  ListBullets,
  Pause,
  PictureInPicture,
  Play,
  SkipForward,
  SpeakerHigh,
  SpeakerLow,
  SpeakerSlash,
  X,
} from "@phosphor-icons/react";
import { CatalogTitle, Episode } from "@/lib/types";
import { formatClock, getEpisode, getNextEpisode } from "@/lib/catalog";
import { useHub } from "@/lib/store";

interface TheaterPlayerProps {
  title: CatalogTitle;
  initialEpisodeId?: string | null;
}

type PopoverKind = "speed" | "subs" | "episodes" | "shortcuts" | "volume" | null;

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export function TheaterPlayer({ title, initialEpisodeId }: TheaterPlayerProps) {
  const router = useRouter();
  const { activeProfile, getWatchProgress, upsertWatchProgress } = useHub();

  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const scrubberRef = useRef<HTMLDivElement>(null);
  const hideTimerRef = useRef<number | null>(null);
  const seekFeedbackTimerRef = useRef<number | null>(null);

  const [currentEpisodeId, setCurrentEpisodeId] = useState<string | undefined>(() => {
    if (title.kind === "series") {
      return getEpisode(title, initialEpisodeId)?.id;
    }
    return undefined;
  });

  const activeEpisode: Episode | undefined = useMemo(
    () => (title.kind === "series" ? getEpisode(title, currentEpisodeId) : undefined),
    [title, currentEpisodeId]
  );

  const nextEpisode = useMemo(
    () => (title.kind === "series" ? getNextEpisode(title, activeEpisode?.id) : undefined),
    [title, activeEpisode?.id]
  );

  const mediaSrc = activeEpisode?.videoUrl ?? title.videoUrl;
  const posterSrc = activeEpisode?.thumbnailUrl ?? title.backdropUrl;
  const streamKey = activeEpisode?.streamKey ?? title.streamKey;
  const subtitles = activeEpisode?.subtitles ?? title.subtitles;
  const chapters = activeEpisode?.chapters ?? title.chapters;
  const introStartSec = activeEpisode?.introStartSec ?? title.introStartSec;
  const introEndSec = activeEpisode?.introEndSec ?? title.introEndSec;
  const creditsStartSec = activeEpisode?.creditsStartSec ?? title.creditsStartSec;

  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(title.durationSec);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [subtitleLang, setSubtitleLang] = useState<"off" | "en" | "es">("en");
  const [audioTrack, setAudioTrack] = useState<"original" | "ad">("original");
  const [activeCueText, setActiveCueText] = useState<string>("");
  const [hudVisible, setHudVisible] = useState(true);
  const [activePopover, setActivePopover] = useState<PopoverKind>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [scrubHoverPct, setScrubHoverPct] = useState<number | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [seekBurst, setSeekBurst] = useState<"-10" | "+10" | "play" | "pause" | null>(null);
  const [nextEpDismissed, setNextEpDismissed] = useState(false);
  const [nextCountdown, setNextCountdown] = useState(10);
  const [drawerSeason, setDrawerSeason] = useState(activeEpisode?.seasonNumber ?? 1);

  const showSkipIntro = currentTime >= introStartSec && currentTime < introEndSec;
  const showNextCard =
    Boolean(nextEpisode) &&
    activeProfile.autoplayNext &&
    !nextEpDismissed &&
    currentTime >= creditsStartSec;

  // Sync saved position on episode change
  useEffect(() => {
    setNextEpDismissed(false);
    setNextCountdown(10);
    if (activeEpisode) setDrawerSeason(activeEpisode.seasonNumber);

    const vid = videoRef.current;
    if (!vid) return;

    const saved = getWatchProgress(title.id);
    const shouldResume =
      saved &&
      (!activeEpisode || saved.episodeId === activeEpisode.id) &&
      saved.positionSec > 1 &&
      saved.positionSec < saved.durationSec * 0.92;

    const startTime = shouldResume ? saved.positionSec : 0;

    const onReady = () => {
      try {
        if (startTime > 0 && Math.abs(vid.currentTime - startTime) > 1) {
          vid.currentTime = startTime;
        }
      } catch {
        // ignore seek before seekable
      }
      vid.playbackRate = playbackRate;
      vid.volume = volume;
      vid.muted = muted;
      vid.play().catch(() => {
        // Browser policy fallback: start muted if unmuted autoplay blocked
        vid.muted = true;
        setMuted(true);
        vid.play().catch(() => setIsPlaying(false));
      });
    };

    if (vid.readyState >= 1) {
      onReady();
    } else {
      vid.addEventListener("loadedmetadata", onReady, { once: true });
    }
    return () => vid.removeEventListener("loadedmetadata", onReady);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mediaSrc, title.id, activeEpisode?.id]);

  // Persist watch progress cleanly
  const saveCurrentProgress = useCallback(
    (pos: number, dur: number) => {
      if (!Number.isFinite(dur) || dur <= 0) return;
      upsertWatchProgress({
        titleId: title.id,
        episodeId: activeEpisode?.id,
        positionSec: Math.max(0, Math.min(dur, Math.round(pos))),
        durationSec: Math.round(dur),
      });
    },
    [title.id, activeEpisode?.id, upsertWatchProgress]
  );

  // Sync WebVTT tracks + live active cue text
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;

    const syncTracks = () => {
      const tracks = vid.textTracks;
      let nextCue = "";
      for (let i = 0; i < tracks.length; i++) {
        const track = tracks[i];
        const matches = subtitleLang !== "off" && track.language === subtitleLang;
        track.mode = matches ? "hidden" : "disabled";
        if (matches && track.activeCues && track.activeCues.length > 0) {
          const lines: string[] = [];
          for (let j = 0; j < track.activeCues.length; j++) {
            const c = track.activeCues[j] as VTTCue;
            if (c.text) lines.push(c.text);
          }
          nextCue = lines.join("\n");
        }
      }
      setActiveCueText(nextCue);
    };

    syncTracks();
    const tracks = vid.textTracks;
    const listeners: Array<() => void> = [];
    for (let i = 0; i < tracks.length; i++) {
      const tr = tracks[i];
      tr.addEventListener("cuechange", syncTracks);
      listeners.push(() => tr.removeEventListener("cuechange", syncTracks));
    }

    return () => listeners.forEach((fn) => fn());
  }, [subtitleLang, mediaSrc, currentTime]);

  // Auto-hide HUD timer when playing smoothly
  const wakeHud = useCallback(() => {
    setHudVisible(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    if (!isPlaying || isScrubbing || activePopover !== null || showNextCard) return;
    hideTimerRef.current = window.setTimeout(() => {
      setHudVisible(false);
    }, 3000);
  }, [isPlaying, isScrubbing, activePopover, showNextCard]);

  useEffect(() => {
    wakeHud();
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, [wakeHud]);

  const flashBurst = (kind: "-10" | "+10" | "play" | "pause") => {
    setSeekBurst(kind);
    if (seekFeedbackTimerRef.current) window.clearTimeout(seekFeedbackTimerRef.current);
    seekFeedbackTimerRef.current = window.setTimeout(() => setSeekBurst(null), 460);
  };

  const togglePlay = useCallback(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play().catch(() => {});
      flashBurst("play");
    } else {
      vid.pause();
      saveCurrentProgress(vid.currentTime, vid.duration || duration);
      flashBurst("pause");
    }
    wakeHud();
  }, [duration, saveCurrentProgress, wakeHud]);

  const seekBy = useCallback(
    (deltaSec: number) => {
      const vid = videoRef.current;
      if (!vid) return;
      const target = Math.max(0, Math.min(vid.duration || duration, vid.currentTime + deltaSec));
      vid.currentTime = target;
      setCurrentTime(target);
      saveCurrentProgress(target, vid.duration || duration);
      flashBurst(deltaSec < 0 ? "-10" : "+10");
      wakeHud();
    },
    [duration, saveCurrentProgress, wakeHud]
  );

  const seekTo = useCallback(
    (sec: number) => {
      const vid = videoRef.current;
      if (!vid) return;
      const target = Math.max(0, Math.min(vid.duration || duration, sec));
      vid.currentTime = target;
      setCurrentTime(target);
      saveCurrentProgress(target, vid.duration || duration);
      wakeHud();
    },
    [duration, saveCurrentProgress, wakeHud]
  );

  const toggleMute = useCallback(() => {
    const vid = videoRef.current;
    if (!vid) return;
    const nextMuted = !muted;
    vid.muted = nextMuted;
    setMuted(nextMuted);
    wakeHud();
  }, [muted, wakeHud]);

  const adjustVolume = useCallback(
    (nextVol: number) => {
      const vid = videoRef.current;
      const clamped = Math.max(0, Math.min(1, Number(nextVol.toFixed(2))));
      setVolume(clamped);
      if (vid) {
        vid.volume = clamped;
        if (clamped > 0 && muted) {
          vid.muted = false;
          setMuted(false);
        }
        if (clamped === 0) {
          vid.muted = true;
          setMuted(true);
        }
      }
      wakeHud();
    },
    [muted, wakeHud]
  );

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore sandbox fullscreen block
    }
    wakeHud();
  }, [wakeHud]);

  const togglePiP = useCallback(async () => {
    const vid = videoRef.current;
    if (!vid) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled) {
        await vid.requestPictureInPicture();
      }
    } catch {
      // ignore unsupported pip
    }
    wakeHud();
  }, [wakeHud]);

  const handleSkipIntro = useCallback(() => {
    seekTo(introEndSec + 0.3);
  }, [introEndSec, seekTo]);

  const switchToEpisode = useCallback(
    (ep: Episode) => {
      setActivePopover(null);
      setCurrentEpisodeId(ep.id);
      router.replace(`/watch/${title.id}?ep=${ep.id}`);
    },
    [router, title.id]
  );

  // Fullscreen listener
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // Next Episode Countdown inside Credits window
  useEffect(() => {
    if (!showNextCard || !nextEpisode) return;
    const timer = window.setInterval(() => {
      setNextCountdown((c) => {
        if (c <= 1) {
          switchToEpisode(nextEpisode);
          return 0;
        }
        return c - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [showNextCard, nextEpisode, switchToEpisode]);

  // Authentic Netflix Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();

      if (e.key === " " || k === "k") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "ArrowLeft" || k === "j") {
        e.preventDefault();
        seekBy(-10);
      } else if (e.key === "ArrowRight" || k === "l") {
        e.preventDefault();
        seekBy(10);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        adjustVolume(volume + 0.1);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        adjustVolume(volume - 0.1);
      } else if (k === "m") {
        e.preventDefault();
        toggleMute();
      } else if (k === "f") {
        e.preventDefault();
        toggleFullscreen();
      } else if (k === "c") {
        e.preventDefault();
        setSubtitleLang((prev) => (prev === "off" ? "en" : prev === "en" ? "es" : "off"));
        wakeHud();
      } else if (k === "s" && showSkipIntro) {
        e.preventDefault();
        handleSkipIntro();
      } else if (e.key === "?") {
        e.preventDefault();
        setActivePopover((p) => (p === "shortcuts" ? null : "shortcuts"));
      } else if (e.key === "Escape") {
        if (activePopover !== null) {
          setActivePopover(null);
        } else if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        } else {
          router.push("/");
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    togglePlay,
    seekBy,
    adjustVolume,
    volume,
    toggleMute,
    toggleFullscreen,
    showSkipIntro,
    handleSkipIntro,
    activePopover,
    router,
    wakeHud,
  ]);

  // Scrubber hover & pointer drag
  const calcScrubPct = (clientX: number) => {
    const rect = scrubberRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  };

  useEffect(() => {
    if (!isScrubbing) return;
    const onMove = (e: PointerEvent) => {
      const pct = calcScrubPct(e.clientX);
      setScrubHoverPct(pct);
      seekTo(pct * duration);
    };
    const onUp = () => setIsScrubbing(false);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp, { once: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [isScrubbing, duration, seekTo]);

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const bufferedPct = duration > 0 ? Math.min(100, (bufferedEnd / duration) * 100) : 0;
  const remainingSec = Math.max(0, duration - currentTime);

  const hoverTime = scrubHoverPct !== null ? scrubHoverPct * duration : 0;
  const hoverThumbIndex = Math.min(7, Math.max(0, Math.floor((scrubHoverPct ?? 0) * 8)));
  const hoverChapter = useMemo(() => {
    let found = chapters[0]?.label ?? "";
    for (const ch of chapters) {
      if (hoverTime >= ch.startSec) found = ch.label;
    }
    return found;
  }, [chapters, hoverTime]);

  const seasons = useMemo(() => {
    if (!title.episodes) return [];
    return Array.from(new Set(title.episodes.map((e) => e.seasonNumber))).sort((a, b) => a - b);
  }, [title.episodes]);

  return (
    <div
      ref={containerRef}
      onMouseMove={wakeHud}
      onTouchStart={wakeHud}
      className={`relative w-full min-h-[100dvh] h-[100dvh] bg-[#0b0b0f] overflow-hidden select-none ${
        hudVisible ? "cursor-default" : "cursor-none"
      }`}
    >
      {/* Core HTML5 Video Surface */}
      <video
        ref={videoRef}
        src={mediaSrc}
        poster={posterSrc}
        playsInline
        preload="auto"
        onClick={() => {
          if (activePopover !== null) {
            setActivePopover(null);
            return;
          }
          togglePlay();
        }}
        onDoubleClick={toggleFullscreen}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onTimeUpdate={(e) => {
          const vid = e.currentTarget;
          setCurrentTime(vid.currentTime);
          if (vid.buffered.length > 0) {
            setBufferedEnd(vid.buffered.end(vid.buffered.length - 1));
          }
          if (Math.floor(vid.currentTime) % 2 === 0) {
            saveCurrentProgress(vid.currentTime, vid.duration || duration);
          }
        }}
        onEnded={() => {
          saveCurrentProgress(duration, duration);
          if (nextEpisode && activeProfile.autoplayNext) {
            switchToEpisode(nextEpisode);
          } else {
            setIsPlaying(false);
            setHudVisible(true);
          }
        }}
        className="w-full h-full object-contain bg-black"
      >
        {subtitles.map((sub) => (
          <track
            key={`${streamKey}-${sub.lang}`}
            kind="captions"
            srcLang={sub.lang}
            label={sub.label}
            src={sub.src}
          />
        ))}
      </video>

      {/* Active Captions Overlay (guaranteed crisp positioning above HUD scrubber) */}
      {subtitleLang !== "off" && activeCueText && (
        <div
          aria-live="polite"
          className={`pointer-events-none absolute inset-x-0 flex justify-center px-6 transition-all duration-200 z-20 ${
            hudVisible ? "bottom-28 sm:bottom-32" : "bottom-10 sm:bottom-14"
          }`}
        >
          <span className="max-w-2xl px-4 py-1.5 rounded bg-[#0b0b0f]/85 text-[#f4f4f7] text-sm sm:text-lg font-medium text-center leading-snug shadow-lg">
            {activeCueText}
          </span>
        </div>
      )}

      {/* Center Action Feedback Burst */}
      {seekBurst && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center z-20">
          <div className="w-20 h-20 rounded-full bg-[#0b0b0f]/75 border border-[#686c82] backdrop-blur-md flex flex-col items-center justify-center text-[#f4f4f7] shadow-2xl">
            {seekBurst === "play" && <Play size={32} weight="fill" />}
            {seekBurst === "pause" && <Pause size={32} weight="fill" />}
            {seekBurst === "-10" && (
              <>
                <ArrowCounterClockwise size={26} weight="bold" />
                <span className="text-xs font-bold tabular-nums mt-0.5">-10s</span>
              </>
            )}
            {seekBurst === "+10" && (
              <>
                <ArrowClockwise size={26} weight="bold" />
                <span className="text-xs font-bold tabular-nums mt-0.5">+10s</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Top HUD Gradient & Controls */}
      <div
        className={`absolute top-0 inset-x-0 z-30 p-4 sm:p-6 md:px-8 bg-gradient-to-b from-[#0b0b0f]/90 via-[#0b0b0f]/45 to-transparent flex items-center justify-between gap-4 transition-opacity duration-200 ${
          hudVisible ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (videoRef.current) {
                saveCurrentProgress(
                  videoRef.current.currentTime,
                  videoRef.current.duration || duration
                );
              }
              router.push("/");
            }}
            aria-label="Back to Browse"
            className="hub-press inline-flex items-center gap-2 px-3 py-2 rounded-full bg-[#14141a]/80 hover:bg-[#1d1e26] border border-[#2a2b36] text-[#f4f4f7] text-sm font-semibold"
          >
            <ArrowLeft size={20} weight="bold" />
            <span className="hidden sm:inline">Back to Browse</span>
          </button>

          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-bold text-[#f4f4f7] truncate">
              {title.title}
            </h1>
            {activeEpisode ? (
              <p className="text-xs sm:text-sm text-[#a6a9b8] truncate">
                S{activeEpisode.seasonNumber} E{activeEpisode.episodeNumber}: {activeEpisode.name}
              </p>
            ) : (
              <p className="text-xs sm:text-sm text-[#a6a9b8] truncate">
                {title.releaseYear} · {title.maturityRating} · {title.qualityBadge} {title.audioBadge}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActivePopover((p) => (p === "shortcuts" ? null : "shortcuts"))}
          aria-label="Keyboard shortcuts"
          title="Keyboard shortcuts (?)"
          className="hub-press p-2 rounded-full bg-[#14141a]/80 hover:bg-[#1d1e26] border border-[#2a2b36] text-[#f4f4f7]"
        >
          <Keyboard size={20} weight="bold" />
        </button>
      </div>

      {/* Skip Intro Pill */}
      {showSkipIntro && (
        <div className="absolute right-6 sm:right-10 bottom-28 sm:bottom-32 z-40">
          <button
            type="button"
            onClick={handleSkipIntro}
            className="hub-press inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#f4f4f7] hover:bg-white text-[#0b0b0f] text-sm font-bold shadow-[0_8px_24px_rgba(0,0,0,0.65)]"
          >
            <span>Skip Intro</span>
            <span className="px-1.5 py-0.5 rounded bg-[#0b0b0f]/15 text-[11px] font-bold">S</span>
          </button>
        </div>
      )}

      {/* Next Episode Autoplay Countdown Card */}
      {showNextCard && nextEpisode && (
        <div className="absolute right-4 sm:right-10 bottom-28 sm:bottom-32 z-40 w-80 sm:w-96 rounded-xl overflow-hidden bg-[#14141a]/95 border border-[#2a2b36] shadow-[0_20px_48px_rgba(0,0,0,0.8)] backdrop-blur-md p-4">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-[#a6a9b8]">
              Next Episode in <span className="text-[#f4f4f7] tabular-nums">{nextCountdown}s</span>
            </span>
            <button
              type="button"
              onClick={() => setNextEpDismissed(true)}
              aria-label="Cancel autoplay next episode"
              className="text-[#a6a9b8] hover:text-[#f4f4f7]"
            >
              <X size={16} weight="bold" />
            </button>
          </div>
          <div className="flex items-center gap-3">
            <img
              src={nextEpisode.thumbnailUrl}
              alt={nextEpisode.name}
              className="w-24 aspect-video rounded object-cover border border-[#2a2b36] shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#a6a9b8]">
                S{nextEpisode.seasonNumber} · E{nextEpisode.episodeNumber}
              </p>
              <p className="text-sm font-bold text-[#f4f4f7] truncate">{nextEpisode.name}</p>
            </div>
          </div>
          <div className="mt-3.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => switchToEpisode(nextEpisode)}
              className="hub-press flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-[#f4f4f7] hover:bg-white text-[#0b0b0f] text-xs font-bold"
            >
              <Play size={14} weight="fill" />
              <span>Play Next Now</span>
            </button>
            <button
              type="button"
              onClick={() => setNextEpDismissed(true)}
              className="hub-press px-3 py-2 rounded-md bg-[#272933] hover:bg-[#1d1e26] text-[#f4f4f7] text-xs font-semibold"
            >
              Watch Credits
            </button>
          </div>
        </div>
      )}

      {/* Popover Panels */}
      {activePopover === "speed" && (
        <div
          role="dialog"
          aria-label="Playback speed"
          className="absolute right-4 sm:right-24 bottom-24 z-40 w-56 rounded-xl bg-[#14141a]/95 border border-[#2a2b36] shadow-[0_20px_48px_rgba(0,0,0,0.85)] backdrop-blur-md p-3"
        >
          <div className="flex items-center justify-between px-2 pb-2 border-b border-[#2a2b36] mb-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-[#a6a9b8]">
              Playback Speed
            </span>
            <button
              type="button"
              onClick={() => setActivePopover(null)}
              aria-label="Close speed menu"
              className="text-[#a6a9b8] hover:text-[#f4f4f7]"
            >
              <X size={14} weight="bold" />
            </button>
          </div>
          <div className="space-y-0.5">
            {SPEEDS.map((spd) => {
              const selected = playbackRate === spd;
              return (
                <button
                  key={spd}
                  type="button"
                  onClick={() => {
                    setPlaybackRate(spd);
                    if (videoRef.current) videoRef.current.playbackRate = spd;
                    setActivePopover(null);
                  }}
                  className={`w-full px-3 py-2 rounded-md flex items-center justify-between text-sm transition-colors ${
                    selected
                      ? "bg-[#1d1e26] text-[#f4f4f7] font-bold"
                      : "text-[#a6a9b8] hover:bg-[#1d1e26] hover:text-[#f4f4f7]"
                  }`}
                >
                  <span className="tabular-nums">
                    {spd}x {spd === 1 ? "(Normal)" : ""}
                  </span>
                  {selected && <Check size={15} weight="bold" className="text-[#f43f4c]" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {activePopover === "subs" && (
        <div
          role="dialog"
          aria-label="Audio and Subtitles"
          className="absolute right-4 sm:right-16 bottom-24 z-40 w-80 rounded-xl bg-[#14141a]/95 border border-[#2a2b36] shadow-[0_20px_48px_rgba(0,0,0,0.85)] backdrop-blur-md p-4"
        >
          <div className="flex items-center justify-between pb-2.5 border-b border-[#2a2b36] mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#a6a9b8]">
              Audio & Subtitles
            </span>
            <button
              type="button"
              onClick={() => setActivePopover(null)}
              aria-label="Close captions menu"
              className="text-[#a6a9b8] hover:text-[#f4f4f7]"
            >
              <X size={14} weight="bold" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-bold text-[#f4f4f7] mb-2">Audio</p>
              <div className="space-y-1">
                {[
                  { id: "original", label: `English (${title.audioBadge})` },
                  { id: "ad", label: "English [Audio Desc]" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAudioTrack(opt.id as "original" | "ad")}
                    className={`w-full px-2.5 py-2 rounded-md text-left text-xs flex items-center justify-between ${
                      audioTrack === opt.id
                        ? "bg-[#1d1e26] text-[#f4f4f7] font-bold"
                        : "text-[#a6a9b8] hover:bg-[#1d1e26]"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {audioTrack === opt.id && <Check size={13} weight="bold" />}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-[#f4f4f7] mb-2">Subtitles</p>
              <div className="space-y-1">
                {[
                  { id: "off", label: "Off" },
                  { id: "en", label: "English (CC)" },
                  { id: "es", label: "Espanol" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSubtitleLang(opt.id as "off" | "en" | "es")}
                    className={`w-full px-2.5 py-2 rounded-md text-left text-xs flex items-center justify-between ${
                      subtitleLang === opt.id
                        ? "bg-[#1d1e26] text-[#f4f4f7] font-bold"
                        : "text-[#a6a9b8] hover:bg-[#1d1e26]"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {subtitleLang === opt.id && <Check size={13} weight="bold" />}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activePopover === "episodes" && title.episodes && (
        <div
          role="dialog"
          aria-label="Episodes drawer"
          className="absolute right-4 sm:right-10 bottom-24 z-40 w-[min(92vw,420px)] max-h-[60dvh] flex flex-col rounded-xl bg-[#14141a]/95 border border-[#2a2b36] shadow-[0_20px_48px_rgba(0,0,0,0.85)] backdrop-blur-md overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-[#2a2b36] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-sm font-bold text-[#f4f4f7]">Episodes</span>
              {seasons.length > 1 && (
                <select
                  aria-label="Select season"
                  value={drawerSeason}
                  onChange={(e) => setDrawerSeason(Number(e.target.value))}
                  className="px-2 py-1 rounded bg-[#1d1e26] border border-[#686c82] text-xs font-semibold text-[#f4f4f7]"
                >
                  {seasons.map((s) => (
                    <option key={s} value={s}>
                      Season {s}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <button
              type="button"
              onClick={() => setActivePopover(null)}
              aria-label="Close episodes"
              className="text-[#a6a9b8] hover:text-[#f4f4f7]"
            >
              <X size={16} weight="bold" />
            </button>
          </div>
          <div className="overflow-y-auto divide-y divide-[#2a2b36] p-2">
            {title.episodes
              .filter((e) => e.seasonNumber === drawerSeason)
              .map((ep) => {
                const current = ep.id === activeEpisode?.id;
                return (
                  <button
                    key={ep.id}
                    type="button"
                    onClick={() => switchToEpisode(ep)}
                    className={`w-full p-2.5 rounded-lg flex items-center gap-3 text-left transition-colors ${
                      current ? "bg-[#1d1e26]" : "hover:bg-[#1d1e26]/70"
                    }`}
                  >
                    <img
                      src={ep.thumbnailUrl}
                      alt={ep.name}
                      className="w-24 aspect-video rounded object-cover border border-[#2a2b36] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-[#f4f4f7] truncate">
                          {ep.episodeNumber}. {ep.name}
                        </p>
                        <span className="text-[11px] text-[#a6a9b8] tabular-nums">
                          {ep.runtimeLabel}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#a6a9b8] line-clamp-2">{ep.synopsis}</p>
                    </div>
                  </button>
                );
              })}
          </div>
        </div>
      )}

      {activePopover === "shortcuts" && (
        <div
          role="dialog"
          aria-label="Keyboard shortcuts"
          className="absolute right-4 sm:right-8 top-20 z-40 w-72 rounded-xl bg-[#14141a]/95 border border-[#2a2b36] shadow-[0_20px_48px_rgba(0,0,0,0.85)] backdrop-blur-md p-4"
        >
          <div className="flex items-center justify-between pb-2 border-b border-[#2a2b36] mb-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-[#a6a9b8]">
              Player Shortcuts
            </span>
            <button
              type="button"
              onClick={() => setActivePopover(null)}
              aria-label="Close shortcuts"
              className="text-[#a6a9b8] hover:text-[#f4f4f7]"
            >
              <X size={14} weight="bold" />
            </button>
          </div>
          <div className="space-y-1.5 text-xs">
            {[
              ["Space / K", "Play or Pause"],
              ["Left / Right", "Rewind / Forward 10s"],
              ["Up / Down", "Volume Up / Down"],
              ["M", "Mute / Unmute"],
              ["C", "Cycle Captions"],
              ["S", "Skip Intro"],
              ["F", "Toggle Fullscreen"],
              ["Esc", "Close Menu / Exit"],
            ].map(([keyLabel, desc]) => (
              <div key={keyLabel} className="flex items-center justify-between gap-2">
                <span className="text-[#a6a9b8]">{desc}</span>
                <kbd className="px-1.5 py-0.5 rounded bg-[#1d1e26] border border-[#2a2b36] text-[#f4f4f7] font-mono text-[11px]">
                  {keyLabel}
                </kbd>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bottom Theater Control Bar */}
      <div
        className={`pointer-events-none absolute bottom-0 inset-x-0 z-30 px-4 sm:px-8 pb-5 pt-16 bg-gradient-to-t from-[#0b0b0f]/95 via-[#0b0b0f]/75 to-transparent transition-opacity duration-200 ${
          hudVisible ? "opacity-100" : "opacity-0"
        }`}
      >
        {/* Interactive Timeline Scrubber with Hover Frame Preview */}
        <div className={`relative mb-4 ${hudVisible ? "pointer-events-auto" : "pointer-events-none"}`}>
          {scrubHoverPct !== null && (
            <div
              className="pointer-events-none absolute bottom-6 -translate-x-1/2 flex flex-col items-center z-40"
              style={{ left: `${Math.min(92, Math.max(8, scrubHoverPct * 100))}%` }}
            >
              <div className="rounded-md overflow-hidden border-2 border-[#f4f4f7] bg-[#14141a] shadow-2xl">
                <img
                  src={`/media/thumbs/${streamKey}-${hoverThumbIndex}.jpg`}
                  alt=""
                  className="w-36 h-20 object-cover"
                />
              </div>
              <div className="mt-1.5 px-2.5 py-0.5 rounded bg-[#14141a]/95 border border-[#2a2b36] text-center">
                <p className="text-[11px] font-bold text-[#f4f4f7] tabular-nums">
                  {formatClock(hoverTime)}
                </p>
                {hoverChapter && (
                  <p className="text-[10px] text-[#a6a9b8] whitespace-nowrap">{hoverChapter}</p>
                )}
              </div>
            </div>
          )}

          <div className="flex items-center gap-3">
            <div
              ref={scrubberRef}
              role="slider"
              tabIndex={0}
              aria-label="Seek timeline"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(currentTime)}
              onPointerDown={(e) => {
                setIsScrubbing(true);
                const pct = calcScrubPct(e.clientX);
                setScrubHoverPct(pct);
                seekTo(pct * duration);
              }}
              onMouseMove={(e) => setScrubHoverPct(calcScrubPct(e.clientX))}
              onMouseLeave={() => {
                if (!isScrubbing) setScrubHoverPct(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft") {
                  e.preventDefault();
                  seekBy(-10);
                }
                if (e.key === "ArrowRight") {
                  e.preventDefault();
                  seekBy(10);
                }
              }}
              className="relative flex-1 h-5 flex items-center cursor-pointer group/scrub"
            >
              <div className="relative w-full h-1.5 group-hover/scrub:h-2.5 transition-all rounded-full bg-[#272933] overflow-hidden">
                {/* Buffered Track */}
                <div
                  className="absolute inset-y-0 left-0 bg-[#686c82]/45"
                  style={{ width: `${bufferedPct}%` }}
                />
                {/* Played Crimson Track */}
                <div
                  className="absolute inset-y-0 left-0 bg-[#c81824]"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              {/* Chapter Marker Ticks */}
              {chapters.map((ch) => {
                const pct = duration > 0 ? (ch.startSec / duration) * 100 : 0;
                if (pct <= 1 || pct >= 99) return null;
                return (
                  <span
                    key={ch.label}
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 -translate-y-1/2 w-0.5 h-2 bg-[#f4f4f7]/45"
                    style={{ left: `${pct}%` }}
                  />
                );
              })}

              {/* Playhead Dot */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-[#c81824] border-2 border-white shadow-md scale-90 group-hover/scrub:scale-110 transition-transform"
                style={{ left: `${progressPct}%` }}
              />
            </div>

            <span className="text-xs sm:text-sm font-mono font-medium text-[#f4f4f7] tabular-nums w-12 text-right shrink-0">
              -{formatClock(remainingSec)}
            </span>
          </div>
        </div>

        {/* Left + Right Transport Controls */}
        <div className={`flex items-center justify-between gap-1 sm:gap-4 ${hudVisible ? "pointer-events-auto" : "pointer-events-none"}`}>
          <div className="flex items-center gap-0.5 sm:gap-3">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? "Pause" : "Play"}
              className="hub-press p-1.5 sm:p-2 rounded-full text-[#f4f4f7] hover:bg-[#1d1e26]"
            >
              {isPlaying ? <Pause size={24} weight="fill" /> : <Play size={24} weight="fill" />}
            </button>

            <button
              type="button"
              onClick={() => seekBy(-10)}
              aria-label="Rewind 10 seconds"
              className="hub-press p-1.5 sm:p-2 rounded-full text-[#f4f4f7] hover:bg-[#1d1e26] flex items-center gap-0.5"
            >
              <ArrowCounterClockwise size={21} weight="bold" />
              <span className="text-[11px] font-bold hidden sm:inline">10</span>
            </button>

            <button
              type="button"
              onClick={() => seekBy(10)}
              aria-label="Forward 10 seconds"
              className="hub-press p-1.5 sm:p-2 rounded-full text-[#f4f4f7] hover:bg-[#1d1e26] flex items-center gap-0.5"
            >
              <ArrowClockwise size={21} weight="bold" />
              <span className="text-[11px] font-bold hidden sm:inline">10</span>
            </button>

            {/* Volume Toggle + Inline Slider */}
            <div className="relative flex items-center gap-2 group/vol">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted || volume === 0 ? "Unmute" : "Mute"}
                className="hub-press p-1.5 sm:p-2 rounded-full text-[#f4f4f7] hover:bg-[#1d1e26]"
              >
                {muted || volume === 0 ? (
                  <SpeakerSlash size={21} weight="bold" />
                ) : volume < 0.5 ? (
                  <SpeakerLow size={21} weight="bold" />
                ) : (
                  <SpeakerHigh size={21} weight="bold" />
                )}
              </button>

              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => adjustVolume(Number(e.target.value))}
                aria-label="Volume level"
                className="hidden sm:block w-20 accent-[#c81824] cursor-pointer"
              />
            </div>

            <div className="hidden md:flex items-center gap-2 pl-2 text-xs text-[#a6a9b8]">
              <span className="font-semibold text-[#f4f4f7] truncate max-w-[200px]">
                {title.title}
              </span>
              {activeEpisode && (
                <span className="truncate max-w-[180px]">
                  S{activeEpisode.seasonNumber}:E{activeEpisode.episodeNumber} {activeEpisode.name}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-0.5 sm:gap-2.5">
            {nextEpisode && (
              <button
                type="button"
                onClick={() => switchToEpisode(nextEpisode)}
                aria-label={`Next episode: ${nextEpisode.name}`}
                title={`Next: ${nextEpisode.name}`}
                className="hub-press p-1.5 sm:p-2 rounded-full text-[#f4f4f7] hover:bg-[#1d1e26]"
              >
                <SkipForward size={20} weight="bold" />
              </button>
            )}

            {title.episodes && title.episodes.length > 0 && (
              <button
                type="button"
                onClick={() => setActivePopover((p) => (p === "episodes" ? null : "episodes"))}
                aria-label="Episodes"
                title="Episodes"
                className={`hub-press p-1.5 sm:p-2 rounded-full hover:bg-[#1d1e26] ${
                  activePopover === "episodes" ? "text-[#f43f4c]" : "text-[#f4f4f7]"
                }`}
              >
                <ListBullets size={20} weight="bold" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setActivePopover((p) => (p === "subs" ? null : "subs"))}
              aria-label="Audio and Subtitles"
              title="Audio & Subtitles (C)"
              className={`hub-press p-1.5 sm:p-2 rounded-full hover:bg-[#1d1e26] flex items-center gap-1 ${
                activePopover === "subs" || subtitleLang !== "off"
                  ? "text-[#f4f4f7]"
                  : "text-[#a6a9b8]"
              }`}
            >
              <ClosedCaptioning
                size={21}
                weight={subtitleLang !== "off" ? "fill" : "bold"}
              />
            </button>

            <button
              type="button"
              onClick={() => setActivePopover((p) => (p === "speed" ? null : "speed"))}
              aria-label="Playback Speed"
              title="Playback Speed"
              className={`hub-press px-2 py-1.5 rounded-full hover:bg-[#1d1e26] flex items-center gap-1 text-xs font-bold tabular-nums ${
                activePopover === "speed" ? "text-[#f43f4c]" : "text-[#f4f4f7]"
              }`}
            >
              <Gauge size={19} weight="bold" />
              <span>{playbackRate}x</span>
            </button>

            <button
              type="button"
              onClick={togglePiP}
              aria-label="Picture in Picture"
              title="Picture in Picture"
              className="hidden sm:inline-flex hub-press p-2 rounded-full text-[#f4f4f7] hover:bg-[#1d1e26]"
            >
              <PictureInPicture size={21} weight="bold" />
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              title="Fullscreen (F)"
              className="hub-press p-1.5 sm:p-2 rounded-full text-[#f4f4f7] hover:bg-[#1d1e26]"
            >
              {isFullscreen ? (
                <CornersIn size={21} weight="bold" />
              ) : (
                <CornersOut size={21} weight="bold" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
