"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {clearBrowseSnapshots} from './browseReturn';
import {clearListContext} from './listReturn';
import { CATALOG, getTitleById, getTitlesForProfile } from "./catalog";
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
  const kids: ViewerProfile = {id:"prof-kids",name:"Kids",avatarBg:"#f59e0b",avatarColor:"#0b0b0f",avatarSymbol:"K",isKids:true,autoplayNext:false,autoplayPreviews:false};
  return {activeProfileId:kids.id,profiles:[kids],perProfile:{[kids.id]:{continueWatching:{},myList:[],ratings:{}}}};
}

interface HubContextValue {
  hydrated: boolean;
  needsSetup: boolean;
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
  const [needsSetup,setNeedsSetup]=useState(true);
  const [storageReadError,setStorageReadError]=useState(false);
  const [storageWriteError,setStorageWriteError]=useState(false);
  const pendingProfileCleanup=useRef(new Set<string>());
  const [detailModalTitleId, setDetailModalTitleId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as HubPersistedState;
        if (!parsed || !Array.isArray(parsed.profiles) || !parsed.profiles.length || parsed.profiles.some(p=>!p || typeof p.id!=='string' || !p.id || typeof p.name!=='string') || typeof parsed.activeProfileId!=='string' || !parsed.perProfile || typeof parsed.perProfile!=='object' || Array.isArray(parsed.perProfile)) throw Error('Invalid profile storage');
        {
          if (!parsed.profiles.some(p=>p.id==='prof-kids')) {
            const seed=createSeedState();
            parsed.profiles=[...parsed.profiles,...seed.profiles];
            parsed.perProfile={...parsed.perProfile,...seed.perProfile};
          }
          setState(parsed);
          setNeedsSetup(!parsed.profiles.some(p=>!p.isKids));
        }
      }
    } catch {
      // Never replace an unreadable profile record with a fresh seed.
      setStorageReadError(true);
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated || storageReadError) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      // Remove collection data only after the profile deletion is durably stored.
      for(const id of pendingProfileCleanup.current){if(!state.profiles.some(p=>p.id===id)){window.localStorage.removeItem(`hub_custom_lists_v1_${id}`);clearBrowseSnapshots(id);clearListContext(id);pendingProfileCleanup.current.delete(id)}}
      setStorageWriteError(false);
    } catch {
      setStorageWriteError(true);
    }
  }, [state, hydrated, storageReadError]);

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
    setNeedsSetup(false);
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
              ...(p.id==='prof-kids'?{name:'Kids',isKids:true}:{}),
              avatarSymbol: patch.name ? patch.name.trim().charAt(0).toUpperCase() || p.avatarSymbol : p.avatarSymbol,
            }
          : p
      ),
    }));
  }, []);

  const deleteProfile = useCallback((profileId: string) => {
    if (!state.profiles.some(p=>p.id===profileId) || state.profiles.length<=1 || profileId==='prof-kids' || state.profiles.filter(p=>!p.isKids).length<=1) return;
    pendingProfileCleanup.current.add(profileId);
    setState((prev) => {
      if (prev.profiles.length <= 1 || profileId==='prof-kids'  || prev.profiles.filter(p=>!p.isKids).length<=1) return prev;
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
  }, [state.profiles]);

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
      needsSetup,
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
      needsSetup,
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

  if(hydrated&&storageReadError)return <main className="min-h-screen bg-[#0b0b0f] px-5 pt-24 text-white"><h1 className="text-2xl font-bold">Hub couldn’t read its profile data</h1><p role="alert" className="mt-4 max-w-xl text-sm text-amber-300">Your existing data has not been replaced. Check whether browser storage is available, then try again. Don’t clear site data if you want to preserve it.</p><button type="button" onClick={()=>window.location.reload()} className="mt-5 rounded bg-white/10 px-4 py-3 font-semibold">Try again</button></main>;
  return <HubContext.Provider value={value}>{storageWriteError&&<div role="alert" className="fixed inset-x-0 top-0 z-[100] bg-amber-200 p-3 text-center text-sm font-semibold text-black">Hub couldn’t save profile changes to this device. Check browser storage.</div>}{children}</HubContext.Provider>;
}

export function useHub() {
  const ctx = useContext(HubContext);
  if (!ctx) throw new Error("useHub must be used within HubProvider");
  return ctx;
}
