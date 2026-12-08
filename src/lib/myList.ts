"use client";

import type { DiscoverItem } from "@/app/api/discover/route";

const MY_LIST_KEY = "hub_discover_mylist_v1";

export function getSavedList(): DiscoverItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(MY_LIST_KEY);
    return raw ? (JSON.parse(raw) as DiscoverItem[]) : [];
  } catch {
    return [];
  }
}

export function isInSavedList(id: string): boolean {
  return getSavedList().some((item) => item.id === id);
}

export function toggleSavedList(item: DiscoverItem): boolean {
  const list = getSavedList();
  const exists = list.some((x) => x.id === item.id);
  const next = exists ? list.filter((x) => x.id !== item.id) : [item, ...list];
  try {
    localStorage.setItem(MY_LIST_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return !exists;
}
