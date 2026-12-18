"use client";
import {useHub} from "@/lib/store";

import React, { useEffect, useRef, useState } from "react";
import {useDialogBack} from "@/lib/useDialogBack";

export interface UserTaste {
  genres: string[];
  artists: string[];
  customVibe?: string;
}

const GENRE_OPTIONS = [
  { id: "Afrobeats", color: "from-amber-600 to-orange-900" },
  { id: "Amapiano", color: "from-emerald-600 to-teal-900" },
  { id: "Hip-Hop", color: "from-red-600 to-rose-950" },
  { id: "R&B / Soul", color: "from-purple-600 to-indigo-950" },
  { id: "Lo-Fi & Chill", color: "from-sky-600 to-blue-950" },
  { id: "Gospel", color: "from-yellow-600 to-amber-950" },
  { id: "Pop", color: "from-pink-600 to-fuchsia-950" },
  { id: "Reggae / Dancehall", color: "from-green-600 to-emerald-950" },
  { id: "Podcasts", color: "from-violet-600 to-purple-950" },
  { id: "DJ Mixes", color: "from-cyan-600 to-slate-900" },
];

const ARTIST_OPTIONS = [
  "Burna Boy",
  "Wizkid",
  "Tems",
  "Rema",
  "Drake",
  "SZA",
  "Kendrick Lamar",
  "Fred again..",
  "Boiler Room",
  "Joe Rogan",
  "Eddy Kenzo",
  "Joshua Baraka",
];

interface SpotifyTasteModalProps {
  open: boolean;
  initialTaste: UserTaste | null;
  onSave: (taste: UserTaste) => void;
  onClose?: () => void;
}

export function SpotifyTasteModal({
  open,
  initialTaste,
  onSave,
  onClose,
}: SpotifyTasteModalProps) {
  const {activeProfile}=useHub();
  const [step, setStep] = useState<1 | 2>(1);
  const [genres, setGenres] = useState<string[]>(initialTaste?.genres ?? []);
  const [artists, setArtists] = useState<string[]>(initialTaste?.artists ?? []);
  const [customVibe, setCustomVibe] = useState(initialTaste?.customVibe ?? "");
  const panelRef=useRef<HTMLDivElement>(null), closeRef=useRef<HTMLButtonElement>(null), onCloseRef=useRef(onClose);
  onCloseRef.current=onClose;
  const isTopDialog=useDialogBack(open && !!onClose,()=>onCloseRef.current?.());

  useEffect(() => { if (open) { setStep(1); setGenres(initialTaste?.genres ?? []); setArtists(initialTaste?.artists ?? []); setCustomVibe(initialTaste?.customVibe ?? ""); } }, [open]); // reset on each opening, without resetting edits while open
  useEffect(()=>{
    if(!open)return;
    const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;
    (closeRef.current||panelRef.current)?.focus();
    const key=(event:KeyboardEvent)=>{
      if(!isTopDialog() || document.querySelector('[role="dialog"][aria-modal="true"]:not([data-music-preferences])'))return;
      if(event.key==='Escape' && onCloseRef.current){event.preventDefault();onCloseRef.current();return}
      if(event.key!=='Tab')return;
      const controls=Array.from(panelRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])')||[]);
      if(!controls.length)return;
      const first=controls[0],last=controls[controls.length-1];
      if(event.shiftKey && (document.activeElement===first || !panelRef.current?.contains(document.activeElement))){event.preventDefault();last.focus()}
      else if(!event.shiftKey && (document.activeElement===last || !panelRef.current?.contains(document.activeElement))){event.preventDefault();first.focus()}
    };
    window.addEventListener('keydown',key);return()=>{window.removeEventListener('keydown',key);if(previous?.isConnected)previous.focus()};
  },[open]);

  const handleConnectYouTube = () => {
    window.location.assign(`/api/youtube/auth?profile=${encodeURIComponent(activeProfile.id)}`);
  };

  if (!open) return null;

  const toggleGenre = (g: string) => {
    setGenres((prev) =>
      prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]
    );
  };

  const toggleArtist = (a: string) => {
    setArtists((prev) =>
      prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]
    );
  };

  const handleFinish = () => {
    onSave({
      genres: genres.length > 0 ? genres : ["Pop"],
      artists,
      customVibe: customVibe.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-md">
      <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="music-preferences-title" data-music-preferences tabIndex={-1} className="relative flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#121216] shadow-2xl">
        {/* Top bar */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#e50914]">
              Step {step} of 2
            </p>
            <h2 id="music-preferences-title" className="text-xl font-extrabold text-white">
              {step === 1
                ? "What do you like to listen to?"
                : "Choose artists & creators you like"}
            </h2>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              ref={closeRef}
              aria-label="Close music preferences"
              className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-white hover:bg-white/20"
            >
              ✕
            </button>
          )}
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-6">
          <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3">
            <div>
              <p className="text-xs font-bold text-white">Have a YouTube account?</p>
              <p className="text-[11px] text-zinc-400">
                Connect to view your playlists, liked videos and subscriptions for this session.
              </p>
            </div>
            <button
              type="button"
              onClick={handleConnectYouTube}
              className="shrink-0 rounded-full bg-[#ff0000] px-4 py-2 text-xs font-bold text-white transition hover:bg-red-700"
            >
              Connect YouTube
            </button>
          </div>

          {step === 1 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {GENRE_OPTIONS.map((g) => {
                const selected = genres.includes(g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => toggleGenre(g.id)}
                    aria-pressed={selected}
                    className={`relative overflow-hidden rounded-xl bg-gradient-to-br ${g.color} p-4 text-left transition ${
                      selected
                        ? "ring-2 ring-white scale-[1.02]"
                        : "opacity-80 hover:opacity-100"
                    }`}
                  >
                    <span className="text-sm font-bold text-white">{g.id}</span>
                    {selected && (
                      <span className="absolute top-2.5 right-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[11px] font-black text-black">
                        ✓
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap gap-2.5">
                {ARTIST_OPTIONS.map((artist) => {
                  const selected = artists.includes(artist);
                  return (
                    <button
                      key={artist}
                      type="button"
                      onClick={() => toggleArtist(artist)}
                      aria-pressed={selected}
                      className={`rounded-full border px-4 py-2 text-xs font-semibold transition ${
                        selected
                          ? "border-white bg-white text-black"
                          : "border-white/15 bg-white/5 text-zinc-200 hover:border-white/40"
                      }`}
                    >
                      {artist}
                    </button>
                  );
                })}
              </div>

              <div>
                <label htmlFor="music-custom-vibe" className="block text-xs font-semibold text-zinc-400 mb-1.5">
                  Or describe any specific vibe / artist (optional)
                </label>
                <input
                  id="music-custom-vibe"
                  type="text"
                  value={customVibe}
                  onChange={(e) => setCustomVibe(e.target.value)}
                  placeholder="e.g. Kampala nightlife mixes, 90s R&B, tech podcasts..."
                  className="w-full rounded-lg border border-white/15 bg-zinc-900 px-4 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-white focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/10 px-6 py-4">
          {step === 2 ? (
            <button
              type="button"
              onClick={() => setStep(1)}
              className="rounded-full border border-white/20 px-5 py-2 text-xs font-bold text-white hover:bg-white/10"
            >
              Back
            </button>
          ) : (
            <span className="text-xs text-zinc-400">
              {genres.length === 0
                ? "Pick 1 or more genres"
                : `${genres.length} selected`}
            </span>
          )}

          {step === 1 ? (
            <button
              type="button"
              onClick={() => setStep(2)}
              className="rounded-full bg-white px-6 py-2 text-xs font-extrabold text-black transition hover:scale-105"
            >
              Next
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="rounded-full bg-[#e50914] px-7 py-2 text-xs font-extrabold text-white transition hover:bg-red-700"
            >
              Start Listening
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
