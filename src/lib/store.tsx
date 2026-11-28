"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { CATALOG, DEFAULT_PROFILES, getTitleById, getTitlesForProfile } from "./catalog";
import {
  CatalogTitle,
  HubPersistedState,
  ProfileState,
  RatingSentiment,
  ViewerProfile,
  WatchProgressEntry,
} from "./types";

const STORAGE_KEY = "hub.streaming.state.v1";

function createSeedState(): HubPersistedState {
  return {
    activeProfileId: "prof-joel",
    profiles: DEFAULT_PROFILES,
    perProfile: {
      "prof-joel": {
        continueWatching: {
          "orbital-sector-09": {
            titleId: "orbital-sector-09",
            episodeId: "orbital-sector-09-s1e2",
            positionSec: 12,
            durationSec: 32,
            updatedAt: Date.now() - 1000 * 60 * 15,
          },
          "rain-district": {
            titleId: "rain-district",
            episodeId: "rain-district-s1e1",
            positionSec: 19,
            durationSec: 32,
            updatedAt: Date.now() - 1000 * 60 * 60 * 3,
          },
          "apex-ridge": {
            titleId: "apex-ridge",
            episodeId: "apex-ridge-s1e1",
            positionSec: 7,
            durationSec: 32,
            updatedAt: Date.now() - 1000 * 60 * 60 * 12,
          },
          "eclipse-pavilion": {
            titleId: "eclipse-pavilion",
            positionSec: 22,
            durationSec: 32,
            updatedAt: Date.now() - 1000 * 60 * 60 * 24,
          },
        },
        myList: ["orbital-sector-09", "eclipse-pavilion", "after-hours-kaze", "rail-nine"],
        ratings: {
          "orbital-sector-09": "double_up",
          "rain-district": "up",
        },
      },
      "prof-maya": {
        continueWatching: {
          "abyssal-horizon": {
            titleId: "abyssal-horizon",
            episodeId: "abyssal-horizon-s1e1",
            positionSec: 15,
            durationSec: 32,
            updatedAt: Date.now() - 1000 * 60 * 40,
          },
          "after-hours-kaze": {
            titleId: "after-hours-kaze",
            positionSec: 11,
            durationSec: 32,
            updatedAt: Date.now() - 1000 * 60 * 180,
          },
        },
        myList: ["abyssal-horizon", "after-the-rain-rift", "velvet-room-live"],
        ratings: {
          "after-hours-kaze": "double_up",
        },
      },
      "prof-kip": {
        continueWatching: {
          "cloudharbor-tales": {
            titleId: "cloudharbor-tales",
            episodeId: "cloudharbor-tales-s1e1",
            positionSec: 14,
            durationSec: 32,
            updatedAt: Date.now() - 1000 * 60 * 30,
          },
        },
        myList: ["cloudharbor-tales", "lantern-cove", "after-the-rain-rift"],
        ratings: {
          "cloudharbor-tales": "double_up",
        },
      },
    },
  };
}

interface HubContextValue {
  hydrated: boolean;
  profiles: ViewerProfile[];
  activeProfile: ViewerProfile;
  activeState: ProfileState;
  accessibleCatalog: CatalogTitle[];
  detailModalTitle: CatalogTitle | null;
  openDetailModal: (titleId: string) => void;
  closeDetailModal: () => void;
  switchProfile: (profileId: string) => void;
  addProfile: (input: { name: string; isKids: boolean; avatarBg: string }) => void;
  updateProfile: (profileId: string, patch: Partial<ViewerProfile>) => void;
  deleteProfile: (profileId: string) => void;
  toggleMyList: (titleId: string) => void;
  isInMyList: (titleId: string) => boolean;
  setRating: (titleId: string, sentiment: RatingSentiment) => void;
  getRating: (titleId: string) => RatingSentiment;
  upsertWatchProgress: (entry: Omit<WatchProgressEntry, "updatedAt">) => void;
  removeWatchProgress: (titleId: string) => void;
  getWatchProgress: (titleId: string) => WatchProgressEntry | undefined;
}

const HubContext = createContext<HubContextValue | null>(null);

export function HubProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<HubPersistedState>(createSeedState);
  const [hydrated, setHydrated] = useState(false);
  const [detailModalTitleId, setDetailModalTitleId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as HubPersistedState;
        if (parsed && Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
          setState(parsed);
        }
      }
    } catch {
      // ignore corrupted storage and retain seed
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state, hydrated]);

  const activeProfile = useMemo(
    () => state.profiles.find((p) => p.id === state.activeProfileId) ?? state.profiles[0],
    [state.profiles, state.activeProfileId]
  );

  const activeState: ProfileState = useMemo(
    () =>
      state.perProfile[activeProfile.id] ?? {
        continueWatching: {},
        myList: [],
        ratings: {},
      },
    [state.perProfile, activeProfile.id]
  );

  const accessibleCatalog = useMemo(() => getTitlesForProfile(activeProfile), [activeProfile]);

  const detailModalTitle = useMemo(
    () => (detailModalTitleId ? getTitleById(detailModalTitleId) ?? null : null),
    [detailModalTitleId]
  );

  const openDetailModal = useCallback((titleId: string) => {
    setDetailModalTitleId(titleId);
  }, []);

  const closeDetailModal = useCallback(() => {
    setDetailModalTitleId(null);
  }, []);

  const switchProfile = useCallback((profileId: string) => {
    setDetailModalTitleId(null);
    setState((prev) => ({
      ...prev,
      activeProfileId: profileId,
    }));
  }, []);

  const addProfile = useCallback((input: { name: string; isKids: boolean; avatarBg: string }) => {
    const cleanName = input.name.trim().slice(0, 24) || "Viewer";
    const id = `prof-${Date.now().toString(36)}`;
    const newProf: ViewerProfile = {
      id,
      name: cleanName,
      avatarBg: input.avatarBg,
      avatarColor: input.avatarBg === "#f59e0b" ? "#0b0b0f" : "#ffffff",
      avatarSymbol: cleanName.charAt(0).toUpperCase(),
      isKids: input.isKids,
      autoplayNext: true,
      autoplayPreviews: true,
    };
    setState((prev) => ({
      ...prev,
      activeProfileId: id,
      profiles: [...prev.profiles, newProf],
      perProfile: {
        ...prev.perProfile,
        [id]: { continueWatching: {}, myList: [], ratings: {} },
      },
    }));
  }, []);

  const updateProfile = useCallback((profileId: string, patch: Partial<ViewerProfile>) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === profileId
          ? {
              ...p,
              ...patch,
              avatarSymbol: patch.name ? patch.name.trim().charAt(0).toUpperCase() || p.avatarSymbol : p.avatarSymbol,
            }
          : p
      ),
    }));
  }, []);

  const deleteProfile = useCallback((profileId: string) => {
    setState((prev) => {
      if (prev.profiles.length <= 1) return prev;
      const nextProfiles = prev.profiles.filter((p) => p.id !== profileId);
      const nextActive =
        prev.activeProfileId === profileId ? nextProfiles[0].id : prev.activeProfileId;
      const nextPerProfile = { ...prev.perProfile };
      delete nextPerProfile[profileId];
      return {
        ...prev,
        activeProfileId: nextActive,
        profiles: nextProfiles,
        perProfile: nextPerProfile,
      };
    });
  }, []);

  const toggleMyList = useCallback((titleId: string) => {
    setState((prev) => {
      const pid = prev.activeProfileId;
      const cur = prev.perProfile[pid] ?? { continueWatching: {}, myList: [], ratings: {} };
      const exists = cur.myList.includes(titleId);
      const nextList = exists ? cur.myList.filter((id) => id !== titleId) : [titleId, ...cur.myList];
      return {
        ...prev,
        perProfile: {
          ...prev.perProfile,
          [pid]: { ...cur, myList: nextList },
        },
      };
    });
  }, []);

  const isInMyList = useCallback(
    (titleId: string) => activeState.myList.includes(titleId),
    [activeState.myList]
  );

  const setRating = useCallback((titleId: string, sentiment: RatingSentiment) => {
    setState((prev) => {
      const pid = prev.activeProfileId;
      const cur = prev.perProfile[pid] ?? { continueWatching: {}, myList: [], ratings: {} };
      const existing = cur.ratings[titleId] ?? null;
      const nextSentiment = existing === sentiment ? null : sentiment;
      return {
        ...prev,
        perProfile: {
          ...prev.perProfile,
          [pid]: {
            ...cur,
            ratings: { ...cur.ratings, [titleId]: nextSentiment },
          },
        },
      };
    });
  }, []);

  const getRating = useCallback(
    (titleId: string): RatingSentiment => activeState.ratings[titleId] ?? null,
    [activeState.ratings]
  );

  const upsertWatchProgress = useCallback((entry: Omit<WatchProgressEntry, "updatedAt">) => {
    setState((prev) => {
      const pid = prev.activeProfileId;
      const cur = prev.perProfile[pid] ?? { continueWatching: {}, myList: [], ratings: {} };
      return {
        ...prev,
        perProfile: {
          ...prev.perProfile,
          [pid]: {
            ...cur,
            continueWatching: {
              ...cur.continueWatching,
              [entry.titleId]: {
                ...entry,
                updatedAt: Date.now(),
              },
            },
          },
        },
      };
    });
  }, []);

  const removeWatchProgress = useCallback((titleId: string) => {
    setState((prev) => {
      const pid = prev.activeProfileId;
      const cur = prev.perProfile[pid] ?? { continueWatching: {}, myList: [], ratings: {} };
      const nextCw = { ...cur.continueWatching };
      delete nextCw[titleId];
      return {
        ...prev,
        perProfile: {
          ...prev.perProfile,
          [pid]: { ...cur, continueWatching: nextCw },
        },
      };
    });
  }, []);

  const getWatchProgress = useCallback(
    (titleId: string) => activeState.continueWatching[titleId],
    [activeState.continueWatching]
  );

  const value = useMemo<HubContextValue>(
    () => ({
      hydrated,
      profiles: state.profiles,
      activeProfile,
      activeState,
      accessibleCatalog: accessibleCatalog.length > 0 ? accessibleCatalog : CATALOG,
      detailModalTitle,
      openDetailModal,
      closeDetailModal,
      switchProfile,
      addProfile,
      updateProfile,
      deleteProfile,
      toggleMyList,
      isInMyList,
      setRating,
      getRating,
      upsertWatchProgress,
      removeWatchProgress,
      getWatchProgress,
    }),
    [
      hydrated,
      state.profiles,
      activeProfile,
      activeState,
      accessibleCatalog,
      detailModalTitle,
      openDetailModal,
      closeDetailModal,
      switchProfile,
      addProfile,
      updateProfile,
      deleteProfile,
      toggleMyList,
      isInMyList,
      setRating,
      getRating,
      upsertWatchProgress,
      removeWatchProgress,
      getWatchProgress,
    ]
  );

  return <HubContext.Provider value={value}>{children}</HubContext.Provider>;
}

export function useHub() {
  const ctx = useContext(HubContext);
  if (!ctx) throw new Error("useHub must be used within HubProvider");
  return ctx;
}
