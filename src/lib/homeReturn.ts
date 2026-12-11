"use client";

// In-memory handoff for SPA Back/Forward. Cleared on leaving Home; never persists across a fresh launch or reload.
type ReturnContext = {profile: string; category: string};
let pending: ReturnContext | null = null;
export const HOME_RETURN_EVENT = 'hub:home-history-return';
export function rememberHomeContext(profile: string, category: string) {
  try { window.history.replaceState({...window.history.state, hubHomeContext:{profile,category}}, '', window.location.href); } catch { /* Navigation still works without restoration. */ }
}
export function observeHomeHistoryReturn(event: PopStateEvent) {
  if (window.location.pathname !== '/') {pending=null;return;}
  const value=event.state?.hubHomeContext;
  pending=value && typeof value.profile==='string' && typeof value.category==='string' ? value : null;
  window.dispatchEvent(new Event(HOME_RETURN_EVENT));
}
export function clearHomeReturn() { pending = null; }
export function readHomeReturn(profile: string): string | null {
  return pending?.profile===profile ? pending.category : null;
}
