import { NextRequest, NextResponse } from "next/server";

export type DiscoverFormat = "all" | "music" | "video" | "podcast" | "mix" | "playlist";

export interface DiscoverItem {
  id: string;
  kind: "video" | "playlist";
  format: Exclude<DiscoverFormat, "all">;
  title: string;
  creator: string;
  thumbnailUrl: string;
  durationLabel: string;
  viewCount: string;
  embedUrl: string;
  watchUrl: string;
}

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

function extractInitialData(html: string): Record<string, unknown> | null {
  const markers = [
    "var ytInitialData = ",
    "window[\"ytInitialData\"] = ",
    "ytInitialData = ",
  ];
  for (const marker of markers) {
    const idx = html.indexOf(marker);
    if (idx === -1) continue;
    const start = html.indexOf("{", idx + marker.length);
    if (start === -1) continue;
    let depth = 0;
    let inString = false;
    let escape = false;
    for (let i = start; i < html.length; i++) {
      const ch = html[i];
      if (inString) {
        if (escape) {
          escape = false;
        } else if (ch === "\\") {
          escape = true;
        } else if (ch === "\"") {
          inString = false;
        }
        continue;
      }
      if (ch === "\"") {
        inString = true;
      } else if (ch === "{") {
        depth++;
      } else if (ch === "}") {
        depth--;
        if (depth === 0) {
          try {
            return JSON.parse(html.slice(start, i + 1));
          } catch {
            return null;
          }
        }
      }
    }
  }
  return null;
}

function readText(node: unknown): string {
  if (!node || typeof node !== "object") return "";
  const obj = node as Record<string, unknown>;
  if (typeof obj.simpleText === "string") return obj.simpleText;
  if (Array.isArray(obj.runs)) {
    return obj.runs
      .map((r) => (r && typeof r === "object" && typeof (r as Record<string, unknown>).text === "string" ? (r as Record<string, unknown>).text : ""))
      .join("");
  }
  return "";
}

function inferFormat(title: string, requestedFormat: DiscoverFormat, isPlaylist: boolean): Exclude<DiscoverFormat, "all"> {
  if (isPlaylist) return "playlist";
  if (requestedFormat !== "all") return requestedFormat;
  const lower = title.toLowerCase();
  if (lower.includes("podcast") || lower.includes("episode") || lower.includes("interview")) return "podcast";
  if (lower.includes("mix") || lower.includes("dj set") || lower.includes("mashup") || lower.includes("nonstop")) return "mix";
  if (lower.includes("official video") || lower.includes("music video") || lower.includes("live")) return "video";
  return "music";
}

function collectItems(
  node: unknown,
  requestedFormat: DiscoverFormat,
  out: DiscoverItem[],
  seen: Set<string>
) {
  if (!node || typeof node !== "object" || out.length >= 24) return;
  if (Array.isArray(node)) {
    for (const item of node) collectItems(item, requestedFormat, out, seen);
    return;
  }

  const obj = node as Record<string, unknown>;

  if (obj.videoRenderer && typeof obj.videoRenderer === "object") {
    const v = obj.videoRenderer as Record<string, unknown>;
    const videoId = typeof v.videoId === "string" ? v.videoId : "";
    if (videoId && !seen.has(videoId)) {
      seen.add(videoId);
      const title = readText(v.title) || "Untitled";
      const creator = readText(v.ownerText) || readText(v.longBylineText) || "Creator";
      const durationLabel = readText(v.lengthText) || "Stream";
      const viewCount = readText(v.shortViewCountText) || readText(v.viewCountText) || "";
      const thumbs = (v.thumbnail as { thumbnails?: Array<{ url?: string }> } | undefined)?.thumbnails;
      const thumbnailUrl =
        thumbs?.[thumbs.length - 1]?.url ||
        `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

      out.push({
        id: videoId,
        kind: "video",
        format: inferFormat(title, requestedFormat, false),
        title,
        creator,
        thumbnailUrl: thumbnailUrl.startsWith("//") ? `https:${thumbnailUrl}` : thumbnailUrl,
        durationLabel,
        viewCount,
        embedUrl: `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`,
        watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
      });
    }
  }

  if (obj.playlistRenderer && typeof obj.playlistRenderer === "object") {
    const p = obj.playlistRenderer as Record<string, unknown>;
    const playlistId = typeof p.playlistId === "string" ? p.playlistId : "";
    if (playlistId && !seen.has(playlistId)) {
      seen.add(playlistId);
      const title = readText(p.title) || "Playlist";
      const creator = readText(p.shortBylineText) || readText(p.longBylineText) || "YouTube Playlist";
      const videoCount = readText(p.videoCountText) || "Playlist";
      const thumbs = (p.thumbnails as Array<{ thumbnails?: Array<{ url?: string }> }> | undefined)?.[0]?.thumbnails;
      const thumbnailUrl =
        thumbs?.[thumbs.length - 1]?.url ||
        "https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg";

      out.push({
        id: playlistId,
        kind: "playlist",
        format: "playlist",
        title,
        creator,
        thumbnailUrl: thumbnailUrl.startsWith("//") ? `https:${thumbnailUrl}` : thumbnailUrl,
        durationLabel: `${videoCount} tracks`,
        viewCount: "Playlist",
        embedUrl: `https://www.youtube.com/embed/videoseries?list=${playlistId}&autoplay=1`,
        watchUrl: `https://www.youtube.com/playlist?list=${playlistId}`,
      });
    }
  }

  for (const val of Object.values(obj)) {
    if (val && typeof val === "object") {
      collectItems(val, requestedFormat, out, seen);
    }
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const rawQuery = (searchParams.get("q") || "afrobeats chill mix").trim();
  const format = (searchParams.get("format") || "all") as DiscoverFormat;

  const formatSuffix: Record<DiscoverFormat, string> = {
    all: "",
    music: " official audio",
    video: " official music video",
    podcast: " podcast full episode",
    mix: " dj mix nonstop",
    playlist: " playlist",
  };

  const query = `${rawQuery}${formatSuffix[format] ?? ""}`.trim();

  try {
    const spParam = format === "playlist" ? "&sp=EgIQAw%253D%253D" : "";
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}${spParam}`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": USER_AGENT,
        "Accept-Language": "en-US,en;q=0.9",
      },
      next: { revalidate: 300 },
    });

    if (!res.ok) {
      return NextResponse.json(
        { items: [], query, error: `Upstream returned ${res.status}` },
        { status: 502 }
      );
    }

    const html = await res.text();
    const initialData = extractInitialData(html);
    if (!initialData) {
      return NextResponse.json(
        { items: [], query, error: "Could not parse discovery feed" },
        { status: 502 }
      );
    }

    const items: DiscoverItem[] = [];
    collectItems(initialData, format, items, new Set());

    return NextResponse.json({
      query: rawQuery,
      format,
      count: items.length,
      items,
    });
  } catch (err) {
    return NextResponse.json(
      { items: [], query: rawQuery, error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}
