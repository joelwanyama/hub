"use client";

import React, { Suspense } from "react";
import { usePathname } from "next/navigation";
import { HubProvider } from "@/lib/store";
import { GlobalPlayerProvider } from "./GlobalPlayerContext";
import { MiniPlayerBar } from "./MiniPlayerBar";
import { TopNavBar } from "./TopNavBar";
import { DetailModal } from "./DetailModal";
import { PwaProvider } from "./PwaProvider";

function ShellFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const hideChrome = pathname.startsWith("/watch") || pathname.startsWith("/profiles");

  return (
    <div className="min-h-[100dvh] bg-[#0b0b0f] text-[#f4f4f7] flex flex-col">
      {!hideChrome && (
        <Suspense fallback={<div className="h-16" />}>
          <TopNavBar />
        </Suspense>
      )}
      <main className="flex-1">{children}</main>
      {!hideChrome && (
        <footer className="mx-auto w-full max-w-[1600px] px-4 md:px-10 py-12 mt-12 border-t border-[#2a2b36]/60 text-xs text-[#a6a9b8] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-semibold text-[#f4f4f7]">Hub Streaming Showcase</p>
            <p>Clean-room streaming presentation and HTML5 theater player built on Hub.</p>
          </div>
          <div className="flex flex-wrap gap-5">
            <span>Audio & Subtitles</span>
            <span>Accessibility</span>
            <span>Keyboard Shortcuts (?)</span>
            <span>4K Spatial Playback</span>
          </div>
        </footer>
      )}
      <DetailModal />
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <PwaProvider><HubProvider>
      <GlobalPlayerProvider>
        <ShellFrame>{children}</ShellFrame>
        <MiniPlayerBar />
      </GlobalPlayerProvider>
    </HubProvider></PwaProvider>
  );
}
