"use client";

import React, { Suspense, useEffect } from "react";
import {clearHomeReturn, observeHomeHistoryReturn} from "@/lib/homeReturn";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { HubProvider, useHub } from "@/lib/store";
import { GlobalPlayerProvider } from "./GlobalPlayerContext";
import { ProfileSetup } from "./ProfileSetup";
import { SectionNav } from "./SectionNav";
import { MobileNav } from "./MobileNav";
import { MusicOnboarding } from "./MusicOnboarding";
import { MiniPlayerBar } from "./MiniPlayerBar";
import { TopNavBar } from "./TopNavBar";
import { DetailModal } from "./DetailModal";
import { PwaProvider } from "./PwaProvider";
import { ContentNotifications } from "./ContentNotifications";
import { SportsNotifications } from "./SportsNotifications";
import { PushPreferenceSync } from "./PushPreferenceSync";

function ShellFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { activeProfile, hydrated, needsSetup } = useHub();
  useEffect(() => {
    window.addEventListener('popstate', observeHomeHistoryReturn);
    return () => window.removeEventListener('popstate', observeHomeHistoryReturn);
  }, []);
  useEffect(() => { if (pathname !== '/' && window.location.pathname !== '/') clearHomeReturn(); }, [pathname]);
  const restricted = activeProfile.isKids && !["/", "/profiles", "/kids"].includes(pathname);
  const hideChrome = pathname.startsWith("/watch") || pathname.startsWith("/profiles");

  if (!hydrated) return <div className="min-h-screen bg-[#0b0b0f]" />;
  if (needsSetup) return <ProfileSetup />;
  return (
    <div className="min-h-[100dvh] bg-[#0b0b0f] text-[#f4f4f7] flex flex-col">
      {!hideChrome && (
        <Suspense fallback={<div className="h-16" />}>
          {activeProfile.isKids ? <header className="fixed z-40 top-0 inset-x-0 bg-[#0b0b0f]/95 border-b border-white/10 px-4 h-16 flex items-center justify-between"><Link href="/" className="text-xl font-black text-red-500">HUB <span className="text-amber-300 text-sm">KIDS</span></Link><Link href="/profiles" className="text-sm text-zinc-300">Switch profile</Link></header> : <TopNavBar />}
        </Suspense>
      )}
      <main className={`flex-1 ${!hideChrome && !activeProfile.isKids ? "pb-20 md:pb-0" : ""}`}>{!restricted && !activeProfile.isKids && <SectionNav/>}{restricted ? <div className="min-h-screen pt-28 px-6"><h1 className="text-2xl font-bold">Explore Hub Kids</h1><p className="mt-3 text-zinc-400">This section is not included in the Kids collection.</p><Link href="/" className="mt-6 inline-block underline">Back to Kids home</Link></div> : children}</main>
      {!hideChrome && (
        <footer className="mx-auto w-full max-w-[1600px] px-4 md:px-10 py-12 mt-12 border-t border-[#2a2b36]/60 text-xs text-[#a6a9b8] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-semibold text-[#f4f4f7]">Hub</p>
          </div>
          <div className="flex flex-wrap gap-5">
            <span>Playback and availability vary by source</span>
          </div>
        </footer>
      )}
      {!hideChrome && !activeProfile.isKids && <MobileNav/>}
      <DetailModal />
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <PwaProvider><HubProvider>
      <GlobalPlayerProvider>
        <ShellFrame>{children}</ShellFrame>
        <ContentNotifications />
        <SportsNotifications />
        <PushPreferenceSync />
        <MiniPlayerBar />
        <MusicOnboarding />
      </GlobalPlayerProvider>
    </HubProvider></PwaProvider>
  );
}
