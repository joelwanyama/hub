package com.hub.staging;

/** Keep launcher errors until the activity is foregrounded; do not show UI in the background. */
final class DeferredLaunchError {
  private String pending;
  String report(boolean background, String message) {
    if (!background) return message;
    pending = message;
    return null;
  }
  String take() { String value = pending; pending = null; return value; }
  void clear() { pending = null; }
}
