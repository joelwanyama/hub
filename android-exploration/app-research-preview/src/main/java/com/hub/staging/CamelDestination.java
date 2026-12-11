package com.hub.staging;

import java.util.regex.Pattern;

/** Only allow explicit Camel destinations; never carry arbitrary URLs or query strings. */
final class CamelDestination {
  private static final Pattern MATCH = Pattern.compile("^/football/match-[a-z0-9-]+/(?:live/|animation/)?[a-z0-9]+/?$", Pattern.CASE_INSENSITIVE);
  private static final String ORIGIN = "https://www.camel1.tv";
  private CamelDestination() {}
  static String fromPath(String path) {
    if ("/".equals(path)) return ORIGIN + "/";
    if (path != null && path.length() <= 512 && MATCH.matcher(path).matches()) return ORIGIN + path;
    return null;
  }
}
