package com.hub.staging;

public final class LaunchTimelineTest {
  private static void check(boolean condition, String message) {
    if (!condition) throw new AssertionError(message);
  }
  public static void main(String[] args) {
    check(LaunchTimeline.DURATION_MS == 2400, "duration");
    check(LaunchTimeline.markScale(0) > LaunchTimeline.markScale(700), "mark shrinks");
    check(LaunchTimeline.wordReveal(1000) == 0f, "word starts hidden");
    check(LaunchTimeline.wordReveal(1650) == 1f, "word fully revealed");
    check(LaunchTimeline.markOffset(0) == 0f, "mark starts centered");
    check(LaunchTimeline.markOffset(1550) < 0f, "mark moves left");
    float previousScale = Float.MAX_VALUE, previousReveal = -1f, previousOffset = 1f;
    for (long t = 0; t <= LaunchTimeline.DURATION_MS + 100; t += 10) {
      float scale = LaunchTimeline.markScale(t), reveal = LaunchTimeline.wordReveal(t), offset = LaunchTimeline.markOffset(t);
      check(scale >= 1f && scale <= 1.8f && scale <= previousScale, "scale at " + t);
      check(reveal >= 0f && reveal <= 1f && reveal >= previousReveal, "reveal at " + t);
      check(offset <= 0f && offset >= -.31f && offset <= previousOffset, "offset at " + t);
      previousScale = scale; previousReveal = reveal; previousOffset = offset;
    }
    System.out.println("LaunchTimeline tests passed");
  }
}
