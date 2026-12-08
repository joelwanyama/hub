import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const title = (searchParams.get("title") || "").trim();
  const artist = (searchParams.get("artist") || "").trim();

  if (!title) {
    return NextResponse.json({ syncedLyrics: null, plainLyrics: null });
  }

  try {
    const params = new URLSearchParams({ track_name: title });
    if (artist) params.set("artist_name", artist);

    const res = await fetch(`https://lrclib.net/api/get?${params.toString()}`, {
      headers: { "User-Agent": "HubDiscover/1.0" },
      next: { revalidate: 3600 },
    });

    if (!res.ok) {
      return NextResponse.json({ syncedLyrics: null, plainLyrics: null });
    }

    const data = await res.json();
    return NextResponse.json({
      syncedLyrics: data.syncedLyrics ?? null,
      plainLyrics: data.plainLyrics ?? null,
    });
  } catch {
    return NextResponse.json({ syncedLyrics: null, plainLyrics: null });
  }
}
