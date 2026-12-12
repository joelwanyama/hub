package com.hub.staging;

/** Timing for the silent, focused Hub mark-to-wordmark introduction. */
final class LaunchTimeline {
  static final long DURATION_MS = 2400;
  private LaunchTimeline() {}
  private static float clamp(float x) { return Math.max(0f, Math.min(1f, x)); }
  private static float ease(float x) { x = clamp(x); return 1f - (1f-x)*(1f-x)*(1f-x); }
  static float markScale(long elapsed) { return 1f + 0.8f * (1f - ease((elapsed - 100f) / 600f)); }
  static float markOffset(long elapsed) { return -0.31f * ease((elapsed - 1050f) / 500f); }
  static float wordReveal(long elapsed) { return ease((elapsed - 1050f) / 600f); }
}
