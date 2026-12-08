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

function lockupContent(node: unknown): string {
  if (!node || typeof node !== "object") return "";
  const obj = node as Record<string, unknown>;
  if (typeof obj.content === "string") return obj.content;
  if (typeof obj.simpleText === "string") return obj.simpleText;
  if (Array.isArray(obj.runs)) {
    return obj.runs
      .map((r) => (r && typeof r === "object" && typeof (r as Record<string, unknown>).text === "string" ? (r as Record<string, unknown>).text : ""))
      .join("");
  }
  return "";
}

function findWatchEndpoint(node: unknown): { videoId: string; playlistId: string } {
  if (!node || typeof node !== "object") return { videoId: "", playlistId: "" };
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findWatchEndpoint(item);
      if (found.videoId || found.playlistId) return found;
    }
    return { videoId: "", playlistId: "" };
  }
  const obj = node as Record<string, unknown>;
  if (obj.watchEndpoint && typeof obj.watchEndpoint === "object") {
    const w = obj.watchEndpoint as Record<string, unknown>;
    return {
      videoId: typeof w.videoId === "string" ? w.videoId : "",
      playlistId: typeof w.playlistId === "string" ? w.playlistId : "",
    };
  }
  for (const val of Object.values(obj)) {
    if (val && typeof val === "object") {
      const found = findWatchEndpoint(val);
      if (found.videoId || found.playlistId) return found;
    }
  }
  return { videoId: "", playlistId: "" };
}

function lockupThumbnailUrl(lockup: Record<string, unknown>): string {
  const contentImage = (lockup.contentImage ?? {}) as Record<string, unknown>;
  const collection = (contentImage.collectionThumbnailViewModel ?? {}) as Record<string, unknown>;
  const primary = (collection.primaryThumbnail ?? {}) as Record<string, unknown>;
  const thumbVm =
    (primary.thumbnailViewModel as Record<string, unknown> | undefined) ??
    (contentImage.thumbnailViewModel as Record<string, unknown> | undefined) ??
    {};
  const image = (thumbVm.image ?? {}) as Record<string, unknown>;
  const sources = Array.isArray(image.sources) ? (image.sources as Array<{ url?: string }>) : [];
  return sources[sources.length - 1]?.url || "";
}

function lockupBadgeText(lockup: Record<string, unknown>): string {
  const contentImage = (lockup.contentImage ?? {}) as Record<string, unknown>;
  const collection = (contentImage.collectionThumbnailViewModel ?? {}) as Record<string, unknown>;
  const primary = (collection.primaryThumbnail ?? {}) as Record<string, unknown>;
  const thumbVm =
    (primary.thumbnailViewModel as Record<string, unknown> | undefined) ??
    (contentImage.thumbnailViewModel as Record<string, unknown> | undefined) ??
    {};
  const overlays = Array.isArray(thumbVm.overlays) ? (thumbVm.overlays as Array<Record<string, unknown>>) : [];
  for (const overlay of overlays) {
    const badgeVm = overlay.thumbnailOverlayBadgeViewModel as Record<string, unknown> | undefined;
    const badges = Array.isArray(badgeVm?.thumbnailBadges)
      ? (badgeVm!.thumbnailBadges as Array<Record<string, unknown>>)
      : [];
    for (const badge of badges) {
      const badgeModel = badge.thumbnailBadgeViewModel as Record<string, unknown> | undefined;
      if (typeof badgeModel?.text === "string" && badgeModel.text) return badgeModel.text;
    }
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

  // YouTube's newer search layout returns playlists (and some videos) as
  // lockupViewModel instead of playlistRenderer/videoRenderer.
  if (obj.lockupViewModel && typeof obj.lockupViewModel === "object") {
    const lockup = obj.lockupViewModel as Record<string, unknown>;
    const contentType = typeof lockup.contentType === "string" ? lockup.contentType : "";
    const contentId = typeof lockup.contentId === "string" ? lockup.contentId : "";
    const endpoint = findWatchEndpoint(lockup);
    const isPlaylistLockup = contentType.includes("PLAYLIST") || Boolean(endpoint.playlistId);
    const playlistId = isPlaylistLockup ? contentId || endpoint.playlistId : "";
    const videoId = endpoint.videoId || (!isPlaylistLockup ? contentId : "");

    const metadata = (lockup.metadata ?? {}) as Record<string, unknown>;
    const lockupMeta = (metadata.lockupMetadataViewModel ?? {}) as Record<string, unknown>;
    const title = lockupContent(lockupMeta.title) || "Untitled";
    const metaInner = (lockupMeta.metadata ?? {}) as Record<string, unknown>;
    const contentMeta = (metaInner.contentMetadataViewModel ?? {}) as Record<string, unknown>;
    const rows = Array.isArray(contentMeta.metadataRows)
      ? (contentMeta.metadataRows as Array<Record<string, unknown>>)
      : [];

    let creator = "Creator";
    let viewsDuration = "";
    for (const row of rows) {
      const parts = Array.isArray(row.metadataParts)
        ? (row.metadataParts as Array<Record<string, unknown>>)
        : [];
      const texts = parts.map((p) => lockupContent(p.text)).filter(Boolean);
      if (!texts.length) continue;
      if (creator === "Creator" && texts[0] && texts[0] !== "Playlist") {
        creator = texts[0];
      }
      const joined = texts.join(" · ");
      if (joined.includes("·")) viewsDuration = joined;
    }

    const thumbnailUrl = lockupThumbnailUrl(lockup);
    const badgeText = lockupBadgeText(lockup);
    const [viewsPart, durationPart] = viewsDuration
      ? viewsDuration.split("·").map((s) => s.trim())
      : ["", ""];

    if (playlistId && !seen.has(playlistId)) {
      seen.add(playlistId);
      out.push({
        id: playlistId,
        kind: "playlist",
        format: "playlist",
        title,
        creator,
        thumbnailUrl:
          thumbnailUrl.startsWith("//") ? `https:${thumbnailUrl}` : thumbnailUrl ||
          "https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg",
        durationLabel: badgeText || "Playlist",
        viewCount: "Playlist",
        embedUrl: `https://www.youtube.com/embed/videoseries?list=${playlistId}&autoplay=1`,
        watchUrl: `https://www.youtube.com/playlist?list=${playlistId}`,
      });
    } else if (videoId && !seen.has(videoId)) {
      seen.add(videoId);
      out.push({
        id: videoId,
        kind: "video",
        format: inferFormat(title, requestedFormat, false),
        title,
        creator,
        thumbnailUrl:
          thumbnailUrl.startsWith("//") ? `https:${thumbnailUrl}` : thumbnailUrl ||
          `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        durationLabel: durationPart || badgeText || "Stream",
        viewCount: viewsPart || "",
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

function continuationOf(root: unknown): string | null {
  if (!root || typeof root !== "object") return null;
  if (Array.isArray(root)) { for (const item of root) { const t=continuationOf(item); if(t)return t; } return null; }
  const o=root as Record<string,unknown>;
  const renderer=o.continuationItemRenderer as {continuationEndpoint?:{continuationCommand?:{token?:string}}}|undefined;
  const token=renderer?.continuationEndpoint?.continuationCommand?.token;
  if(typeof token==='string'&&token.length<5000)return token;
  for(const value of Object.values(o)){if(value&&typeof value==='object'){const t=continuationOf(value);if(t)return t;}}
  return null;
}
function youtubeFilterParams(type:string, sort:string, duration:string):string {
 const top:number[]=[];if(sort==='date')top.push(8,2);else if(sort==='views')top.push(8,3);
 const filters:number[]=[];if(type==='video')filters.push(16,1);else if(type==='playlist')filters.push(16,3);
 if(type!=='playlist'){if(duration==='short')filters.push(24,1);else if(duration==='long')filters.push(24,3);}
 if(filters.length)top.push(18,filters.length,...filters);
 return top.length?Buffer.from(top).toString('base64'):'';
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const isPrivate = searchParams.get("private")==="1";
  const rawQuery = (searchParams.get("q") || "global music").trim().slice(0,160);
  const token = searchParams.get("continuation") || "";
  if(token && (token.length>5000 || !/^[A-Za-z0-9_=%-]+$/.test(token))) return NextResponse.json({error:"Invalid continuation",items:[]},{status:400});
  const type = searchParams.get("type") || "all";
  const sort = searchParams.get("sort") || "relevance";
  const duration = searchParams.get("duration") || "any";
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
    let res:Response;
    if(token){
      res=await fetch("https://www.youtube.com/youtubei/v1/search?key=AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8",{method:"POST",headers:{"User-Agent":USER_AGENT,"Content-Type":"application/json"},body:JSON.stringify({context:{client:{clientName:"WEB",clientVersion:"2.20251201.00.00"}},continuation:token}),signal:AbortSignal.timeout(15000),cache:"no-store"});
    } else {
      const sp=youtubeFilterParams(type==='all'&&format==='playlist'?'playlist':type,sort,duration);
      const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}${sp ? `&sp=${encodeURIComponent(sp)}` : ""}`;
      res=await fetch(url,{headers:{"User-Agent":USER_AGENT,"Accept-Language":"en-US,en;q=0.9"},...(isPrivate ? {cache:"no-store" as const} : {next:{revalidate:300}}),signal:AbortSignal.timeout(15000)});
    }
    if (!res.ok) {
      return NextResponse.json(
        { items: [], query, error: `Upstream returned ${res.status}` },
        { status: 502 }
      );
    }

    const initialData = token ? await res.json() : extractInitialData(await res.text());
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
      items: type==='video' ? items.filter(i=>i.kind==='video') : type==='playlist' ? items.filter(i=>i.kind==='playlist') : items,
      continuation: continuationOf(initialData),
    },isPrivate?{headers:{"Cache-Control":"no-store"}}:undefined);
  } catch (err) {
    return NextResponse.json(
      { items: [], query: rawQuery, error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}
