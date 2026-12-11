"use client";

import {removeProfileLocalData} from '@/lib/profileLocalData';
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, PencilSimple, Plus, Trash, X } from "@phosphor-icons/react";
import { useHub } from "@/lib/store";
import { HubMark } from "@/components/HubMark";
import { ViewerProfile } from "@/lib/types";

const SWATCHES = ["#c81824", "#1d4ed8", "#0f766e", "#7c3aed", "#f59e0b"];

export default function ProfilesPage() {
  const router = useRouter();
  const {
    profiles,
    activeProfile,
    switchProfile,
    addProfile,
    updateProfile,
    deleteProfile,
  } = useHub();

  const [managing, setManaging] = useState(false);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ViewerProfile | null>(null);

  const [draftName, setDraftName] = useState("");
  const [draftKids, setDraftKids] = useState(false);
  const [draftBg, setDraftBg] = useState(SWATCHES[0]);
  const [draftAutoplayNext, setDraftAutoplayNext] = useState(true);
  const [draftAutoplayPreviews, setDraftAutoplayPreviews] = useState(true);

  const openCreate = () => {
    setDraftName("");
    setDraftKids(false);
    setDraftBg(SWATCHES[2]);
    setCreating(true);
  };

  const openEdit = (p: ViewerProfile) => {
    setDraftName(p.name);
    setDraftKids(p.isKids);
    setDraftBg(p.avatarBg);
    setDraftAutoplayNext(p.autoplayNext);
    setDraftAutoplayPreviews(p.autoplayPreviews);
    setEditing(p);
  };

  const submitCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftName.trim()) return;
    addProfile({ name: draftName.trim(), isKids: draftKids, avatarBg: draftBg });
    setCreating(false);
    router.push("/");
  };

  const submitEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !draftName.trim()) return;
    updateProfile(editing.id, {
      name: draftName.trim(),
      isKids: draftKids,
      avatarBg: draftBg,
      avatarColor: draftBg === "#f59e0b" ? "#0b0b0f" : "#ffffff",
      autoplayNext: draftAutoplayNext,
      autoplayPreviews: draftAutoplayPreviews,
    });
    setEditing(null);
  };

  return (
    <div className="min-h-[100dvh] bg-[#0b0b0f] text-[#f4f4f7] flex flex-col">
      <header className="mx-auto w-full max-w-[1600px] px-4 md:px-10 h-16 flex items-center justify-between">
        <Link href="/" aria-label="Return Home">
          <HubMark />
        </Link>
        <Link
          href="/"
          className="text-sm font-semibold text-[#a6a9b8] hover:text-[#f4f4f7] transition-colors"
        >
          Back to Browse
        </Link>
      </header>

      <div className="flex-1 flex flex-col items-center justify-center px-4 py-12">
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-center">
          {managing ? "Manage Profiles" : "Who's watching?"}
        </h1>
        <p className="mt-2 text-sm text-[#a6a9b8] text-center">
          {managing
            ? "Select any profile to update preferences, autoplay, or Kids mode."
            : "Switch profiles to personalize your Continue Watching and My List."}
        </p>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-6 sm:gap-8 max-w-4xl">
          {profiles.map((p) => {
            const isCurrent = p.id === activeProfile.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  if (managing) {
                    openEdit(p);
                  } else {
                    switchProfile(p.id);
                    router.push("/");
                  }
                }}
                className="group flex flex-col items-center gap-3 focus:outline-none"
              >
                <div
                  className={`relative w-28 h-28 sm:w-36 sm:h-36 rounded-xl flex items-center justify-center text-4xl sm:text-5xl font-extrabold shadow-lg transition-all duration-150 ${
                    isCurrent && !managing
                      ? "ring-4 ring-[#f4f4f7]"
                      : "border-2 border-transparent group-hover:border-[#f4f4f7]"
                  }`}
                  style={{ backgroundColor: p.avatarBg, color: p.avatarColor }}
                >
                  <span>{p.avatarSymbol}</span>

                  {p.isKids && (
                    <span className="absolute bottom-2 px-2 py-0.5 rounded bg-[#0b0b0f]/85 text-[#f59e0b] text-[10px] font-extrabold tracking-wider">
                      KIDS
                    </span>
                  )}

                  {managing && (
                    <span className="absolute inset-0 rounded-xl bg-[#0b0b0f]/60 flex items-center justify-center text-[#f4f4f7]">
                      <PencilSimple size={32} weight="bold" />
                    </span>
                  )}
                </div>

                <span className="text-base font-medium text-[#a6a9b8] group-hover:text-[#f4f4f7] transition-colors">
                  {p.name}
                </span>
              </button>
            );
          })}

          {profiles.length < 5 && (
            <button
              type="button"
              onClick={openCreate}
              className="group flex flex-col items-center gap-3 focus:outline-none"
            >
              <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-xl border-2 border-dashed border-[#686c82] bg-[#14141a] group-hover:bg-[#1d1e26] group-hover:border-[#f4f4f7] flex items-center justify-center text-[#a6a9b8] group-hover:text-[#f4f4f7] transition-colors">
                <Plus size={36} weight="bold" />
              </div>
              <span className="text-base font-medium text-[#a6a9b8] group-hover:text-[#f4f4f7]">
                Add Profile
              </span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setManaging((m) => !m)}
          className={`hub-press mt-12 px-7 py-2.5 rounded-md text-sm font-semibold tracking-wide border transition-colors ${
            managing
              ? "bg-[#f4f4f7] text-[#0b0b0f] border-[#f4f4f7]"
              : "bg-transparent text-[#a6a9b8] border-[#686c82] hover:text-[#f4f4f7] hover:border-[#f4f4f7]"
          }`}
        >
          {managing ? "Done" : "Manage Profiles"}
        </button>
      </div>

      {/* Create Profile Modal */}
      {creating && (
        <div className="fixed inset-0 z-50 bg-[#0b0b0f]/85 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={submitCreate}
            className="w-full max-w-md rounded-xl bg-[#14141a] border border-[#2a2b36] p-6 space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Add Profile</h2>
              <button
                type="button"
                onClick={() => setCreating(false)}
                aria-label="Cancel"
                className="text-[#a6a9b8] hover:text-[#f4f4f7]"
              >
                <X size={20} weight="bold" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#a6a9b8] mb-2">
                Profile Name
              </label>
              <input
                type="text"
                required
                maxLength={24}
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="Enter name"
                className="w-full px-3.5 py-2.5 rounded-md bg-[#1d1e26] border border-[#686c82] text-sm text-[#f4f4f7] focus:outline-none focus:border-[#f4f4f7]"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold uppercase tracking-wider text-[#a6a9b8] mb-2">
                Avatar Accent
              </span>
              <div className="flex items-center gap-3">
                {SWATCHES.map((sw) => (
                  <button
                    key={sw}
                    type="button"
                    onClick={() => setDraftBg(sw)}
                    aria-label={`Select color ${sw}`}
                    className={`w-9 h-9 rounded-full flex items-center justify-center border-2 ${
                      draftBg === sw ? "border-white scale-110" : "border-transparent"
                    }`}
                    style={{ backgroundColor: sw }}
                  >
                    {draftBg === sw && (
                      <Check
                        size={16}
                        weight="bold"
                        className={sw === "#f59e0b" ? "text-[#0b0b0f]" : "text-white"}
                      />
                    )}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={draftKids}
                onChange={(e) => setDraftKids(e.target.checked)}
                className="w-4 h-4 accent-[#c81824]"
              />
              <span className="text-sm text-[#f4f4f7]">
                Kids profile (Hub Kids collection; not a parental lock)
              </span>
            </label>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="px-4 py-2 rounded-md border border-[#686c82] text-sm font-semibold text-[#a6a9b8] hover:text-[#f4f4f7]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="hub-press px-5 py-2 rounded-md bg-[#f4f4f7] text-[#0b0b0f] text-sm font-bold"
              >
                Save Profile
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Profile Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-[#0b0b0f]/85 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={submitEdit}
            className="w-full max-w-md rounded-xl bg-[#14141a] border border-[#2a2b36] p-6 space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Edit Profile</h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Cancel"
                className="text-[#a6a9b8] hover:text-[#f4f4f7]"
              >
                <X size={20} weight="bold" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#a6a9b8] mb-2">
                Profile Name
              </label>
              <input
                type="text"
                required
                maxLength={24}
                value={draftName}
                disabled={editing.id === "prof-kids"}
                onChange={(e) => setDraftName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md bg-[#1d1e26] border border-[#686c82] text-sm text-[#f4f4f7] focus:outline-none focus:border-[#f4f4f7]"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold uppercase tracking-wider text-[#a6a9b8] mb-2">
                Avatar Color
              </span>
              <div className="flex items-center gap-3">
                {SWATCHES.map((sw) => (
                  <button
                    key={sw}
                    type="button"
                    onClick={() => setDraftBg(sw)}
                    className={`w-9 h-9 rounded-full flex items-center justify-center border-2 ${
                      draftBg === sw ? "border-white scale-110" : "border-transparent"
                    }`}
                    style={{ backgroundColor: sw }}
                  >
                    {draftBg === sw && (
                      <Check
                        size={16}
                        weight="bold"
                        className={sw === "#f59e0b" ? "text-[#0b0b0f]" : "text-white"}
                      />
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <p className="text-xs text-zinc-400">Hub Kids uses a hand-picked collection, not a guaranteed age-rating filter. YouTube can show ads and links; profiles have no PIN.</p>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftKids}
                  disabled={editing.id === "prof-kids"}
                  onChange={(e) => setDraftKids(e.target.checked)}
                  className="w-4 h-4 accent-[#c81824]"
                />
                <span className="text-sm text-[#f4f4f7]">Use the Hub Kids collection (not a parental lock)</span>
              </label>

              {!draftKids && <p className="text-xs text-zinc-400">Autoplay preferences apply to supported Hub catalogue players, not YouTube or external embeds.</p>}
              {!draftKids && <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftAutoplayNext}
                  onChange={(e) => setDraftAutoplayNext(e.target.checked)}
                  className="w-4 h-4 accent-[#c81824]"
                />
                <span className="text-sm text-[#f4f4f7]">
                  Autoplay next episode in a series
                </span>
              </label>}

              {!draftKids && <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftAutoplayPreviews}
                  onChange={(e) => setDraftAutoplayPreviews(e.target.checked)}
                  className="w-4 h-4 accent-[#c81824]"
                />
                <span className="text-sm text-[#f4f4f7]">
                  Autoplay previews while browsing
                </span>
              </label>}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-[#2a2b36]">
              {editing.id !== "prof-kids" && (editing.isKids || profiles.filter(p=>!p.isKids).length>1) ? (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Delete ${editing.name}? This removes their Hub data on this device. External accounts and cloud alert registrations are not removed.`)) {
                      const id=editing.id;
                      removeProfileLocalData(id);
                      deleteProfile(id); setEditing(null);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold text-[#ef4444] hover:bg-[#1d1e26]"
                >
                  <Trash size={15} weight="bold" />
                  <span>Delete</span>
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 rounded-md border border-[#686c82] text-sm font-semibold text-[#a6a9b8] hover:text-[#f4f4f7]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="hub-press px-5 py-2 rounded-md bg-[#f4f4f7] text-[#0b0b0f] text-sm font-bold"
                >
                  Save
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
