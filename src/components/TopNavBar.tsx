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
  Users,
  X,
} from "@phosphor-icons/react";
import { useHub } from "@/lib/store";
import { HubMark } from "./HubMark";

const NAV_ITEMS = [
  { label: "Home", href: "/" },
  { label: "Music", href: "/browse/music" },
  { label: "DJ Mixes & Radio", href: "/browse/mixes" },
  { label: "Podcasts & Shows", href: "/browse/podcasts" },
  { label: "Playlists", href: "/browse/playlists" },
  { label: "Series", href: "/browse/series" },
  { label: "Anime", href: "/browse/anime" },
  { label: "Sports", href: "/sports" },
  { label: "Live TV", href: "/live-tv" },
  { label: "Films", href: "/browse/films" },
  { label: "New & Popular", href: "/browse/new-popular" },
  { label: "My List", href: "/my-list" },
  { label: "Install Hub", href: "/install" },
  { label: "YouTube Library", href: "/youtube-library" },
];

const NOTIFICATIONS = [
  {
    id: "n1",
    titleId: "orbital-sector-09",
    title: "New Season Arriving",
    body: "Orbital Sector 09 Season 2 is streaming in 4K Spatial.",
    time: "2h ago",
    thumb: "/artwork/hero-solaris.jpg",
  },
  {
    id: "n2",
    titleId: "rain-district",
    title: "Continue Rain District",
    body: "Resume Episode 1 right from the docklands sequence.",
    time: "1d ago",
    thumb: "/artwork/hero-rain-district.jpg",
  },
  {
    id: "n3",
    titleId: "after-the-rain-rift",
    title: "Now in Top 10",
    body: "After the Rain: Rift climbed into today's Top 10.",
    time: "3d ago",
    thumb: "/artwork/art-savanna-storm.jpg",
  },
];

export function TopNavBar() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { profiles, activeProfile, switchProfile, openDetailModal } = useHub();

  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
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
    const trimmed = value.trim();
    if (trimmed.length > 0) {
      router.replace(`/search?q=${encodeURIComponent(value)}`);
    } else if (pathname === "/search") {
      router.replace("/search");
    }
  };

  const toggleSearch = () => {
    if (!searchOpen) {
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
              className="md:hidden p-1.5 rounded-md text-[#f4f4f7] hover:bg-[#1d1e26]"
            >
              {mobileMenuOpen ? <X size={22} weight="bold" /> : <List size={22} weight="bold" />}
            </button>
            <Link href="/" aria-label="Hub Home" className="shrink-0">
              <HubMark />
            </Link>
          </div>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-5 lg:gap-6">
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
                  placeholder="Titles, genres, cast"
                  aria-label="Search titles, genres, or cast"
                  className="ml-2 w-full bg-transparent text-sm text-[#f4f4f7] placeholder:text-[#a6a9b8] focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      if (pathname === "/search") router.replace("/search");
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
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#c81824]" />
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 rounded-lg bg-[#14141a] border border-[#2a2b36] shadow-[0_20px_48px_rgba(0,0,0,0.72)] overflow-hidden z-50">
                <div className="px-4 py-2.5 border-b border-[#2a2b36] flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#a6a9b8]">
                    Notifications
                  </span>
                  <span className="text-xs text-[#a6a9b8]">3 new</span>
                </div>
                <div className="divide-y divide-[#2a2b36]">
                  {NOTIFICATIONS.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        openDetailModal(n.titleId);
                      }}
                      className="w-full px-3.5 py-3 flex items-start gap-3 text-left hover:bg-[#1d1e26] transition-colors"
                    >
                      <img
                        src={n.thumb}
                        alt=""
                        className="w-16 h-9 rounded object-cover shrink-0 border border-[#2a2b36]"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#f4f4f7] truncate">{n.title}</p>
                        <p className="text-xs text-[#a6a9b8] line-clamp-2 mt-0.5">{n.body}</p>
                        <p className="text-[11px] text-[#a6a9b8] mt-1">{n.time}</p>
                      </div>
                    </button>
                  ))}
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
                  <Link
                    href="/profiles"
                    onClick={() => setProfileOpen(false)}
                    className="w-full px-2.5 py-2 rounded-md flex items-center gap-2.5 text-sm text-[#a6a9b8] hover:bg-[#1d1e26] hover:text-[#f4f4f7] transition-colors"
                  >
                    <Users size={16} />
                    <span>Switch Screen</span>
                  </Link>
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
          className="md:hidden border-t border-[#2a2b36] bg-[#0b0b0f] px-4 py-3 flex flex-col gap-1"
        >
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
