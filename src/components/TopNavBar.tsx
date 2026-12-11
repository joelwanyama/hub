"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Bell,
  CaretDown,
  List,
  MagnifyingGlass,
  PencilSimple,
  X,
} from "@phosphor-icons/react";
import { useHub } from "@/lib/store";
import { historyFor, HISTORY_EVENT } from "@/lib/history";
import { getSavedList } from "@/lib/myList";
import type { DiscoverItem } from "@/app/api/discover/route";
import { useGlobalPlayer } from "./GlobalPlayerContext";
import { HubMark } from "./HubMark";

const NAV_ITEMS = [
  { label: "Home", href: "/" },
  { label: "Music", href: "/browse/music" },
  { label: "Films & Series", href: "/browse/films" },
  { label: "Sports", href: "/sports" },
  { label: "Live TV", href: "/live-tv" },
  { label: "Explore all", href: "/browse" },
  { label: "Kids", href: "/kids" },
  { label: "My List", href: "/my-list" },
];

export function TopNavBar() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { profiles, activeProfile, switchProfile } = useHub();
  const { playItem } = useGlobalPlayer();
  const [recent, setRecent] = useState<DiscoverItem[]>([]);
  useEffect(() => { const refresh=()=>setRecent(historyFor(activeProfile.id)); refresh(); window.addEventListener(HISTORY_EVENT,refresh); return()=>window.removeEventListener(HISTORY_EVENT,refresh); }, [activeProfile.id]);

  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);
  const [updates,setUpdates]=useState<{id:string;title:string;date:string;kind:string;episode:{season:number;number:number;name:string}|null}[]>([]);
  useEffect(()=>{if(!notifOpen)return;const saved=getSavedList(activeProfile.id);const ids=saved.map(i=>i.id).filter(id=>/^tmdb-(movie|tv|anime)-\d+$/.test(id)).slice(0,12);if(!ids.length){setUpdates([]);return}const controller=new AbortController();fetch('/api/updates',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ids}),signal:controller.signal}).then(r=>r.json()).then(d=>{if(!controller.signal.aborted)setUpdates(Array.isArray(d.updates)?d.updates:[])}).catch(()=>{});return()=>controller.abort()},[notifOpen,activeProfile.id]);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchScope = useRef("");
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (pathname === "/search") {
      setSearchOpen(true);
      setQuery(searchParams.get("q") ?? "");
    }
  }, [pathname, searchParams]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        setSearchOpen(true);
        requestAnimationFrame(() => searchInputRef.current?.focus());
      }
      if (e.key === "Escape") {
        setNotifOpen(false);
        setProfileOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const handleSearchChange = (value: string) => {
    setQuery(value);
    const next = pathname === "/search" ? new URLSearchParams(searchParams.toString()) : new URLSearchParams();
    const scope = pathname === "/search" ? (searchParams.get("scope") || "") : (pathname.match(/^\/browse\/(films|series|anime)/)?.[1] || "");
    searchScope.current = scope;
    if (scope) next.set("scope", scope); else next.delete("scope");
    if (value.trim()) next.set("q", value); else next.delete("q");
    if (value.trim() || pathname === "/search") router.replace(next.toString() ? `/search?${next}` : "/search");
  };

  const toggleSearch = () => {
    if (!searchOpen) {
      searchScope.current = pathname === "/search" ? (searchParams.get("scope") || "") : (pathname.match(/^\/browse\/(films|series|anime)/)?.[1] || "");
      setSearchOpen(true);
      setNotifOpen(false);
      setProfileOpen(false);
      requestAnimationFrame(() => searchInputRef.current?.focus());
    } else if (!query.trim()) {
      setSearchOpen(false);
    } else {
      setQuery("");
      if (pathname === "/search") router.push("/");
      setSearchOpen(false);
    }
  };

  const isTransparentHero = pathname === "/" || pathname.startsWith("/browse/");

  return (
    <header
      className={`fixed top-0 inset-x-0 z-40 transition-colors duration-200 ${
        scrolled || !isTransparentHero || mobileMenuOpen
          ? "bg-[#0b0b0f]/95 backdrop-blur-md border-b border-[#2a2b36]/70"
          : "bg-gradient-to-b from-[#0b0b0f]/90 via-[#0b0b0f]/55 to-transparent"
      }`}
    >
      <div className="mx-auto max-w-[1600px] px-4 md:px-10 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6 lg:gap-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              className="md:hidden flex flex-col items-center p-1 rounded-md text-[#f4f4f7] hover:bg-[#1d1e26]"
            >
              {mobileMenuOpen ? <X size={22} weight="bold" /> : <><List size={22} weight="bold" /><span className="text-[10px] font-semibold">Menu</span></>}
            </button>
            <Link href="/" aria-label="Hub Home" className="shrink-0">
              <HubMark />
            </Link>
          </div>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-5 lg:gap-6 overflow-x-auto no-scrollbar max-w-[52vw] xl:max-w-[65vw]">
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`text-sm whitespace-nowrap transition-colors ${
                    active
                      ? "font-semibold text-[#f4f4f7]"
                      : "font-medium text-[#a6a9b8] hover:text-[#f4f4f7]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div ref={menuContainerRef} className="flex items-center gap-3 md:gap-4 relative">
          {/* Expandable Search Input */}
          <div
            className={`flex items-center transition-all duration-200 rounded-md ${
              searchOpen
                ? "bg-[#14141a] border border-[#686c82] px-2.5 py-1.5 w-48 sm:w-64"
                : "border border-transparent"
            }`}
          >
            <button
              type="button"
              onClick={toggleSearch}
              aria-label="Search titles"
              className="text-[#f4f4f7] hover:text-white p-1 shrink-0"
            >
              <MagnifyingGlass size={20} weight="bold" />
            </button>
            {searchOpen && (
              <>
                <input
                  ref={searchInputRef}
                  type="search"
                  value={query}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder="Search titles or videos"
                  aria-label="Search titles or videos in navigation"
                  className="ml-2 w-full bg-transparent text-sm text-[#f4f4f7] placeholder:text-[#a6a9b8] focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      handleSearchChange("");
                      searchInputRef.current?.focus();
                    }}
                    aria-label="Clear search"
                    className="text-[#a6a9b8] hover:text-[#f4f4f7] ml-1"
                  >
                    <X size={15} weight="bold" />
                  </button>
                )}
              </>
            )}
          </div>

          {activeProfile.isKids && (
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded bg-[#f59e0b] text-[#0b0b0f] text-xs font-bold tracking-wide">
              KIDS
            </span>
          )}

          {/* Notifications Bell */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setNotifOpen((v) => !v);
                setProfileOpen(false);
              }}
              aria-label="Notifications"
              className="relative p-1.5 rounded-md text-[#f4f4f7] hover:bg-[#1d1e26] transition-colors"
            >
              <Bell size={20} weight="bold" />

            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-lg bg-[#14141a] border border-[#2a2b36] shadow-[0_20px_48px_rgba(0,0,0,0.72)] overflow-hidden z-50">
                <div className="px-4 py-2.5 border-b border-[#2a2b36] flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#a6a9b8]">
                    Notifications
                  </span>
                  <span className="text-xs text-zinc-400">My List</span>
                </div>
                <div className="divide-y divide-[#2a2b36]">
                  {updates.map(u=>{const saved=getSavedList(activeProfile.id).find(i=>i.id===u.id);const today=new Date().toISOString().slice(0,10);const status=u.date>today?'Upcoming':'Released';return <button key={u.id} onClick={()=>{if(saved){setNotifOpen(false);playItem(saved)}}} className="w-full px-4 py-3 text-left hover:bg-zinc-800"><p className="text-xs text-red-300">{u.episode?`${status} · S${u.episode.season} E${u.episode.number}`:status} · {u.date}</p><p className="truncate text-sm font-semibold">{u.title}</p></button>})}
                  {recent.length ? recent.slice(0,3).map((item) => <button key={item.id} onClick={()=>{setNotifOpen(false);playItem(item)}} className="w-full px-4 py-3 text-left hover:bg-zinc-800"><p className="text-xs text-zinc-400">Recently opened</p><p className="text-sm font-semibold truncate">{item.title}</p></button>) : <p className="p-4 text-sm text-zinc-400">No recent Hub activity yet.</p>}
                  <Link href="/history" onClick={()=>setNotifOpen(false)} className="block p-4 text-xs underline text-zinc-300">View history</Link>
                </div>
              </div>
            )}
          </div>

          {/* Profile Switcher Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileOpen((v) => !v);
                setNotifOpen(false);
              }}
              aria-label={`Active profile: ${activeProfile.name}`}
              aria-expanded={profileOpen}
              className="flex items-center gap-2 rounded-md py-1 px-1 hover:bg-[#1d1e26] transition-colors"
            >
              <span
                className="w-8 h-8 rounded-md flex items-center justify-center text-sm font-bold shadow-sm"
                style={{
                  backgroundColor: activeProfile.avatarBg,
                  color: activeProfile.avatarColor,
                }}
              >
                {activeProfile.avatarSymbol}
              </span>
              <CaretDown
                size={14}
                weight="bold"
                className={`text-[#f4f4f7] transition-transform duration-150 ${
                  profileOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-lg bg-[#14141a] border border-[#2a2b36] shadow-[0_20px_48px_rgba(0,0,0,0.72)] overflow-hidden z-50">
                <div className="p-2 space-y-1">
                  {profiles.map((p) => {
                    const isCurrent = p.id === activeProfile.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          switchProfile(p.id);
                          setProfileOpen(false);
                        }}
                        className={`w-full px-2.5 py-2 rounded-md flex items-center justify-between text-sm transition-colors ${
                          isCurrent
                            ? "bg-[#1d1e26] text-[#f4f4f7] font-semibold"
                            : "text-[#a6a9b8] hover:bg-[#1d1e26] hover:text-[#f4f4f7]"
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <span
                            className="w-7 h-7 rounded flex items-center justify-center text-xs font-bold"
                            style={{ backgroundColor: p.avatarBg, color: p.avatarColor }}
                          >
                            {p.avatarSymbol}
                          </span>
                          <span>{p.name}</span>
                        </span>
                        {p.isKids && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#f59e0b] text-[#0b0b0f]">
                            KIDS
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                <div className="border-t border-[#2a2b36] p-2 space-y-1">
                  <Link
                    href="/profiles"
                    onClick={() => setProfileOpen(false)}
                    className="w-full px-2.5 py-2 rounded-md flex items-center gap-2.5 text-sm text-[#f4f4f7] hover:bg-[#1d1e26] transition-colors"
                  >
                    <PencilSimple size={16} />
                    <span>Manage Profiles</span>
                  </Link>
                  <Link href="/history" onClick={()=>setProfileOpen(false)} className="block px-2.5 py-2 rounded text-sm text-zinc-300 hover:bg-zinc-800">Recently opened</Link>
                  <Link href="/my-list" onClick={()=>setProfileOpen(false)} className="block px-2.5 py-2 rounded text-sm text-zinc-300 hover:bg-zinc-800">My List</Link>
                  <Link href="/settings" onClick={()=>setProfileOpen(false)} className="block px-2.5 py-2 rounded text-sm text-zinc-300 hover:bg-zinc-800">Settings · Data saver</Link>
                  <Link href="/install" onClick={()=>setProfileOpen(false)} className="block px-2.5 py-2 rounded text-sm text-zinc-300 hover:bg-zinc-800">Install Hub</Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-[#2a2b36] bg-[#0b0b0f] px-4 py-3 flex flex-col gap-1 max-h-[calc(100dvh-4rem)] overflow-y-auto"
        >
          <p className="px-3 py-2 text-xs text-zinc-400">Choose a section, then swipe its tabs to explore.</p>
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`px-3 py-2.5 rounded-md text-sm font-medium ${
                  active ? "bg-[#1d1e26] text-[#f4f4f7] font-semibold" : "text-[#a6a9b8]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      )}
    </header>
  );
}
