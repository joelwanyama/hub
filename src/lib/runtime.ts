// The public Android research preview is intentionally disconnected from
// production push registration. This does not change the live Hub origin.
export function isResearchPreview(): boolean {
  return typeof window !== 'undefined' && window.location.hostname.toLowerCase() === 'hub-android-research-preview.hub-2d4.workers.dev';
}
