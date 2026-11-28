import { CatalogTitle, Episode, SubtitleTrack, ViewerProfile } from "./types";

function subs(key: string): SubtitleTrack[] {
  return [
    { lang: "en", label: "English (CC)", src: `/subtitles/${key}-en.vtt` },
    { lang: "es", label: "Espanol", src: `/subtitles/${key}-es.vtt` },
  ];
}

function makeChapters(introEnd = 9, creditsStart = 23) {
  return [
    { label: "Cold Open", startSec: 0 },
    { label: "Opening Titles", startSec: 2 },
    { label: "Act I", startSec: introEnd },
    { label: "Turning Point", startSec: 16 },
    { label: "Closing Credits", startSec: creditsStart },
  ];
}

function makeEpisodes(
  titleId: string,
  streamKey: string,
  artworkUrl: string,
  specs: Array<{ s: number; e: number; name: string; runtimeLabel: string; synopsis: string }>
): Episode[] {
  return specs.map((item) => ({
    id: `${titleId}-s${item.s}e${item.e}`,
    titleId,
    seasonNumber: item.s,
    episodeNumber: item.e,
    name: item.name,
    synopsis: item.synopsis,
    durationSec: 32,
    runtimeLabel: item.runtimeLabel,
    thumbnailUrl: artworkUrl,
    videoUrl: `/media/stream-${streamKey}.mp4`,
    streamKey,
    subtitles: subs(streamKey),
    introStartSec: 2,
    introEndSec: 9,
    creditsStartSec: 23,
    chapters: makeChapters(9, 23),
  }));
}

export const CATALOG: CatalogTitle[] = [
  {
    id: "orbital-sector-09",
    slug: "orbital-sector-09",
    kind: "series",
    title: "Orbital Sector 09",
    tagline: "When the relay darkens, orbit becomes a locked room.",
    synopsis:
      "A five-person telemetry crew stationed above a ringed exoplanet uncovers an encrypted transmission repeating every 42 minutes from their own hull.",
    releaseYear: 2026,
    maturityRating: "TV-MA",
    isKidsSafe: false,
    durationSec: 32,
    runtimeLabel: "2 Seasons",
    qualityBadge: "4K",
    audioBadge: "Spatial",
    matchScore: 98,
    genres: ["Sci-Fi", "Thriller", "Mystery"],
    moodTags: ["Atmospheric", "Suspenseful", "Cerebral"],
    cast: ["Nadia Osei", "Kenji Takahashi", "Soren Lindqvist", "Elena Vasquez"],
    creators: ["Mara Sato", "David Okafor"],
    backdropUrl: "/artwork/hero-solaris.jpg",
    posterUrl: "/posters/hero-solaris.jpg",
    videoUrl: "/media/stream-solaris.mp4",
    streamKey: "solaris",
    subtitles: subs("solaris"),
    introStartSec: 2,
    introEndSec: 9,
    creditsStartSec: 23,
    chapters: makeChapters(9, 23),
    top10Rank: 1,
    isFeaturedHero: true,
    isNewRelease: true,
    episodes: makeEpisodes("orbital-sector-09", "solaris", "/artwork/hero-solaris.jpg", [
      {
        s: 1,
        e: 1,
        name: "Twilight Ring",
        runtimeLabel: "54m",
        synopsis:
          "Commander Vera detects a six-arcsecond drift in the outer beacon array hours before eclipse.",
      },
      {
        s: 1,
        e: 2,
        name: "Silent Telemetry",
        runtimeLabel: "49m",
        synopsis:
          "Navigator Kio decodes a ghost log timestamped three weeks in the future.",
      },
      {
        s: 1,
        e: 3,
        name: "Airlock Four",
        runtimeLabel: "51m",
        synopsis:
          "Oxygen pressure drops inside the maintenance ring as communications with Earth sever.",
      },
      {
        s: 2,
        e: 1,
        name: "Periapsis",
        runtimeLabel: "58m",
        synopsis:
          "Six months after the blackout, a salvage shuttle docks with an empty command deck.",
      },
      {
        s: 2,
        e: 2,
        name: "Shadow Transit",
        runtimeLabel: "52m",
        synopsis:
          "Vera follows the thermal wake through the inner dust belt against flight rules.",
      },
    ]),
  },
  {
    id: "rain-district",
    slug: "rain-district",
    kind: "series",
    title: "Rain District",
    tagline: "Every harbor receipt has two carbon copies.",
    synopsis:
      "In a fog-bound port city where shipping manifests disappear at midnight, a veteran harbor investigator traces a courier ring through the docklands.",
    releaseYear: 2026,
    maturityRating: "TV-MA",
    isKidsSafe: false,
    durationSec: 32,
    runtimeLabel: "2 Seasons",
    qualityBadge: "4K",
    audioBadge: "Spatial",
    matchScore: 96,
    genres: ["Crime", "Drama", "Thriller"],
    moodTags: ["Gritty", "Neo-Noir", "Slow Burn"],
    cast: ["Haruki Mori", "Claire Moreau", "Tarek Haddad", "Linh Tran"],
    creators: ["Shinji Watanabe"],
    backdropUrl: "/artwork/hero-rain-district.jpg",
    posterUrl: "/posters/hero-rain-district.jpg",
    videoUrl: "/media/stream-noir.mp4",
    streamKey: "noir",
    subtitles: subs("noir"),
    introStartSec: 2,
    introEndSec: 9,
    creditsStartSec: 23,
    chapters: makeChapters(9, 23),
    top10Rank: 2,
    isNewRelease: true,
    episodes: makeEpisodes("rain-district", "noir", "/artwork/hero-rain-district.jpg", [
      {
        s: 1,
        e: 1,
        name: "Low Tide Manifest",
        runtimeLabel: "51m",
        synopsis:
          "Detective Sato arrives at Pier Four to find an unmarked barge still idling in dense fog.",
      },
      {
        s: 1,
        e: 2,
        name: "Sodium Light",
        runtimeLabel: "47m",
        synopsis:
          "Security reels from the customs warehouse reveal an insider keycard entry at 02:14.",
      },
      {
        s: 1,
        e: 3,
        name: "Dry Dock",
        runtimeLabel: "53m",
        synopsis:
          "Sato confronts a retired harbor pilot who recognizes the hull markings from 1998.",
      },
      {
        s: 2,
        e: 1,
        name: "Breakwater",
        runtimeLabel: "55m",
        synopsis:
          "A storm floods the lower archive, forcing rival precincts to share evidence.",
      },
    ]),
  },
  {
    id: "abyssal-horizon",
    slug: "abyssal-horizon",
    kind: "series",
    title: "Abyssal Horizon",
    tagline: "Four kilometers below daylight.",
    synopsis:
      "Deep-ocean engineers descend into uncharted volcanic trenches using silent ceramic submersibles to film ecosystems powered by geothermal fire.",
    releaseYear: 2025,
    maturityRating: "TV-PG",
    isKidsSafe: true,
    durationSec: 32,
    runtimeLabel: "1 Season",
    qualityBadge: "4K",
    audioBadge: "Spatial",
    matchScore: 95,
    genres: ["Documentary", "Nature", "Science"],
    moodTags: ["Wondrous", "Immersive", "Inspiring"],
    cast: ["Dr. Ama Mensah", "Capt. Jonas Berg", "Dr. Mei Lin"],
    creators: ["BBC / Hub Natural History Unit"],
    backdropUrl: "/artwork/hero-abyssal.jpg",
    posterUrl: "/posters/hero-abyssal.jpg",
    videoUrl: "/media/stream-abyssal.mp4",
    streamKey: "abyssal",
    subtitles: subs("abyssal"),
    introStartSec: 2,
    introEndSec: 9,
    creditsStartSec: 23,
    chapters: makeChapters(9, 23),
    top10Rank: 3,
    episodes: makeEpisodes("abyssal-horizon", "abyssal", "/artwork/hero-abyssal.jpg", [
      {
        s: 1,
        e: 1,
        name: "The Midnight Zone",
        runtimeLabel: "46m",
        synopsis:
          "Crew descends past 2,000 meters where bioluminescent jellyfish paint the sonar feed.",
      },
      {
        s: 1,
        e: 2,
        name: "Basalt Chimneys",
        runtimeLabel: "48m",
        synopsis:
          "Robot cameras lock onto towering mineral spires thriving near superheated vents.",
      },
      {
        s: 1,
        e: 3,
        name: "Canyon Drift",
        runtimeLabel: "44m",
        synopsis:
          "A sudden deep current carries the submersible into an unmapped canyon shelf.",
      },
    ]),
  },
  {
    id: "apex-ridge",
    slug: "apex-ridge",
    kind: "series",
    title: "Apex Ridge: Wet Stage",
    tagline: "Six hours of mountain rain. Zero telemetry margin.",
    synopsis:
      "Unfiltered cockpit access following privateer endurance teams battling fog, glowing brake rotors, and split-second pit calls through alpine night stages.",
    releaseYear: 2026,
    maturityRating: "TV-14",
    isKidsSafe: false,
    durationSec: 32,
    runtimeLabel: "2 Seasons",
    qualityBadge: "4K",
    audioBadge: "5.1",
    matchScore: 94,
    genres: ["Documentary", "Sports", "Action"],
    moodTags: ["Adrenaline", "High-Stakes", "Raw"],
    cast: ["Lucas Alverez", "Hanna Lind", "Matteo Rossi"],
    creators: ["Julian Mercer"],
    backdropUrl: "/artwork/art-horizon-rally.jpg",
    posterUrl: "/posters/art-horizon-rally.jpg",
    videoUrl: "/media/stream-rally.mp4",
    streamKey: "rally",
    subtitles: subs("rally"),
    introStartSec: 2,
    introEndSec: 9,
    creditsStartSec: 23,
    chapters: makeChapters(9, 23),
    top10Rank: 4,
    isNewRelease: true,
    episodes: makeEpisodes("apex-ridge", "rally", "/artwork/art-horizon-rally.jpg", [
      {
        s: 1,
        e: 1,
        name: "Rain Slicks",
        runtimeLabel: "43m",
        synopsis:
          "Qualification begins as an autumn front drops track temperatures eight degrees.",
      },
      {
        s: 1,
        e: 2,
        name: "Red Rotors",
        runtimeLabel: "45m",
        synopsis:
          "Brake duct failures force Lucas to nurse Car 17 down a three-kilometer descent.",
      },
      {
        s: 2,
        e: 1,
        name: "Midnight Pit Call",
        runtimeLabel: "49m",
        synopsis:
          "Engineers gamble on intermediate tires with ninety minutes left on the clock.",
      },
    ]),
  },
  {
    id: "cloudharbor-tales",
    slug: "cloudharbor-tales",
    kind: "series",
    title: "Cloudharbor Tales",
    tagline: "Above the mist, every island keeps a lantern lit.",
    synopsis:
      "Young sky-cartographer Lina and her curious timberwolf pup map drifting botanical islands linked by rope bridges and brass ferry balloons.",
    releaseYear: 2025,
    maturityRating: "G",
    isKidsSafe: true,
    durationSec: 32,
    runtimeLabel: "2 Seasons",
    qualityBadge: "4K",
    audioBadge: "Spatial",
    matchScore: 97,
    genres: ["Kids & Family", "Animation", "Adventure"],
    moodTags: ["Heartwarming", "Whimsical", "Imaginative"],
    cast: ["Zoe Kim", "Noah Patel", "Imani Brooks"],
    creators: ["Suncrest Animation"],
    backdropUrl: "/artwork/art-skyward-sprout.jpg",
    posterUrl: "/posters/art-skyward-sprout.jpg",
    videoUrl: "/media/stream-skyward.mp4",
    streamKey: "skyward",
    subtitles: subs("skyward"),
    introStartSec: 2,
    introEndSec: 9,
    creditsStartSec: 23,
    chapters: makeChapters(9, 23),
    top10Rank: 5,
    episodes: makeEpisodes("cloudharbor-tales", "skyward", "/artwork/art-skyward-sprout.jpg", [
      {
        s: 1,
        e: 1,
        name: "The Early Ferry Balloon",
        runtimeLabel: "24m",
        synopsis:
          "Lina races across West Bridge before the sunset trade winds lift the mail gondola.",
      },
      {
        s: 1,
        e: 2,
        name: "Waterfall Terrace",
        runtimeLabel: "23m",
        synopsis:
          "A missing brass compass sends the duo climbing behind the sky-garden falls.",
      },
      {
        s: 2,
        e: 1,
        name: "Lantern Festival",
        runtimeLabel: "25m",
        synopsis:
          "Every floating village synchronizes its glass beacons for the autumn equinox.",
      },
    ]),
  },
  {
    id: "rail-nine",
    slug: "rail-nine",
    kind: "series",
    title: "Rail Nine: Neon Drift",
    tagline: "Last train out bypasses every station on the map.",
    synopsis:
      "An off-grid courier riding an elevated maglev line above rain-soaked megatowers gets caught hauling an AI memory core wanted by three syndicates.",
    releaseYear: 2026,
    maturityRating: "TV-14",
    isKidsSafe: false,
    durationSec: 32,
    runtimeLabel: "1 Season",
    qualityBadge: "4K",
    audioBadge: "Spatial",
    matchScore: 93,
    genres: ["Animation", "Sci-Fi", "Action"],
    moodTags: ["Stylized", "Kinetic", "Cyberpunk"],
    cast: ["Ren Kobayashi", "Yuki Arai", "Dante Cruz"],
    creators: ["Studio Kurokawa"],
    backdropUrl: "/artwork/art-cyber-tokyo.jpg",
    posterUrl: "/posters/art-cyber-tokyo.jpg",
    videoUrl: "/media/stream-tokyo.mp4",
    streamKey: "tokyo",
    subtitles: subs("tokyo"),
    introStartSec: 2,
    introEndSec: 9,
    creditsStartSec: 23,
    chapters: makeChapters(9, 23),
    top10Rank: 6,
    isNewRelease: true,
    episodes: makeEpisodes("rail-nine", "tokyo", "/artwork/art-cyber-tokyo.jpg", [
      {
        s: 1,
        e: 1,
        name: "Sector Twelve Express",
        runtimeLabel: "28m",
        synopsis:
          "Ren boards the midnight loop only to realize the magnetic brakes have been overridden.",
      },
      {
        s: 1,
        e: 2,
        name: "Skyline Core",
        runtimeLabel: "26m",
        synopsis:
          "Drone patrols scan passenger cars as the train clears the upper cloud deck.",
      },
      {
        s: 1,
        e: 3,
        name: "Transfer Platform",
        runtimeLabel: "29m",
        synopsis:
          "An unlikely signal operator routes Power Track B straight through the storm grid.",
      },
    ]),
  },
  {
    id: "eclipse-pavilion",
    slug: "eclipse-pavilion",
    kind: "film",
    title: "The Eclipse Pavilion",
    tagline: "Built to measure one afternoon every forty years.",
    synopsis:
      "An architectural historian visits a remote concrete desert pavilion during a total solar eclipse and discovers the patron's final blueprint was never finished.",
    releaseYear: 2025,
    maturityRating: "PG-13",
    isKidsSafe: false,
    durationSec: 32,
    runtimeLabel: "1h 58m",
    qualityBadge: "4K",
    audioBadge: "Spatial",
    matchScore: 95,
    genres: ["Mystery", "Drama", "Sci-Fi"],
    moodTags: ["Minimalist", "Haunting", "Cerebral"],
    cast: ["Tomas Lindholm", "Elena Vance", "Kofi Boateng"],
    creators: ["Clara Vestergaard"],
    backdropUrl: "/artwork/art-monolith-glass.jpg",
    posterUrl: "/posters/art-monolith-glass.jpg",
    videoUrl: "/media/stream-monolith.mp4",
    streamKey: "monolith",
    subtitles: subs("monolith"),
    introStartSec: 2,
    introEndSec: 9,
    creditsStartSec: 23,
    chapters: makeChapters(9, 23),
    top10Rank: 7,
  },
  {
    id: "station-aurora",
    slug: "station-aurora",
    kind: "film",
    title: "Station Aurora",
    tagline: "When solar storms silence the sky, trust freezes first.",
    synopsis:
      "Stranded inside a geodesic Antarctic weather dome during a record geomagnetic blackout, two researchers race to verify whether an emergency beacon is real.",
    releaseYear: 2026,
    maturityRating: "R",
    isKidsSafe: false,
    durationSec: 32,
    runtimeLabel: "2h 06m",
    qualityBadge: "4K",
    audioBadge: "5.1",
    matchScore: 92,
    genres: ["Thriller", "Drama", "Action"],
    moodTags: ["Claustrophobic", "Tense", "Atmospheric"],
    cast: ["Freya Nystrom", "Isaac Cole", "Marek Novak"],
    creators: ["Henrik Solberg"],
    backdropUrl: "/artwork/art-alpine-signal.jpg",
    posterUrl: "/posters/art-alpine-signal.jpg",
    videoUrl: "/media/stream-alpine.mp4",
    streamKey: "alpine",
    subtitles: subs("alpine"),
    introStartSec: 2,
    introEndSec: 9,
    creditsStartSec: 23,
    chapters: makeChapters(9, 23),
    top10Rank: 8,
    isNewRelease: true,
  },
  {
    id: "after-hours-kaze",
    slug: "after-hours-kaze",
    kind: "film",
    title: "After Hours at Kaze",
    tagline: "Four seats. Open charcoal. Midnight service.",
    synopsis:
      "An intimate cinema portrait of a tiny late-night Kyoto-style counter where craftspeople, musicians, and night-shift workers gather over twelve-hour broth.",
    releaseYear: 2025,
    maturityRating: "TV-PG",
    isKidsSafe: true,
    durationSec: 32,
    runtimeLabel: "1h 34m",
    qualityBadge: "4K",
    audioBadge: "5.1",
    matchScore: 94,
    genres: ["Documentary", "Drama"],
    moodTags: ["Intimate", "Warm", "Meditative"],
    cast: ["Chef Kenji Aoki", "Yuna Sato"],
    creators: ["Aya Mizuno"],
    backdropUrl: "/artwork/art-midnight-kitchen.jpg",
    posterUrl: "/posters/art-midnight-kitchen.jpg",
    videoUrl: "/media/stream-kitchen.mp4",
    streamKey: "kitchen",
    subtitles: subs("kitchen"),
    introStartSec: 2,
    introEndSec: 9,
    creditsStartSec: 23,
    chapters: makeChapters(9, 23),
    top10Rank: 9,
  },
  {
    id: "after-the-rain-rift",
    slug: "after-the-rain-rift",
    kind: "film",
    title: "After the Rain: Rift",
    tagline: "The savanna transforms in sixty golden minutes.",
    synopsis:
      "Filmed over three wet seasons across East Africa's Rift Valley, tracking elephant matriarchs, acacia skies, and shimmering seasonal floodplains.",
    releaseYear: 2026,
    maturityRating: "G",
    isKidsSafe: true,
    durationSec: 32,
    runtimeLabel: "1h 42m",
    qualityBadge: "4K",
    audioBadge: "Spatial",
    matchScore: 97,
    genres: ["Documentary", "Nature", "Kids & Family"],
    moodTags: ["Breathtaking", "Lush", "Family-Friendly"],
    cast: ["Narrated by Grace Namukasa"],
    creators: ["Kampala Field Collective"],
    backdropUrl: "/artwork/art-savanna-storm.jpg",
    posterUrl: "/posters/art-savanna-storm.jpg",
    videoUrl: "/media/stream-savanna.mp4",
    streamKey: "savanna",
    subtitles: subs("savanna"),
    introStartSec: 2,
    introEndSec: 9,
    creditsStartSec: 23,
    chapters: makeChapters(9, 23),
    top10Rank: 10,
    isNewRelease: true,
  },
  {
    id: "velvet-room-live",
    slug: "velvet-room-live",
    kind: "film",
    title: "Nadia Okello: Velvet Room",
    tagline: "One microphone. Zero encore promises.",
    synopsis:
      "Recorded live at Kampala's historic Velvet Theater, Nadia Okello unpacks terrible roommates, chaotic weddings, and overnight bus etiquette.",
    releaseYear: 2026,
    maturityRating: "TV-MA",
    isKidsSafe: false,
    durationSec: 32,
    runtimeLabel: "1h 08m",
    qualityBadge: "HD",
    audioBadge: "5.1",
    matchScore: 91,
    genres: ["Comedy", "Stand-Up"],
    moodTags: ["Sharp", "Witty", "Live"],
    cast: ["Nadia Okello"],
    creators: ["Velvet Stage Productions"],
    backdropUrl: "/artwork/art-jazz-velvet.jpg",
    posterUrl: "/posters/art-jazz-velvet.jpg",
    videoUrl: "/media/stream-velvet.mp4",
    streamKey: "velvet",
    subtitles: subs("velvet"),
    introStartSec: 2,
    introEndSec: 9,
    creditsStartSec: 23,
    chapters: makeChapters(9, 23),
    isNewRelease: true,
  },
  {
    id: "lantern-cove",
    slug: "lantern-cove",
    kind: "film",
    title: "Lantern Cove",
    tagline: "Follow the glowing tide home.",
    synopsis:
      "Two curious siblings and their lighthouse-keeper father row out under the Milky Way to mend a cracked coastal star beacon before dawn.",
    releaseYear: 2025,
    maturityRating: "G",
    isKidsSafe: true,
    durationSec: 32,
    runtimeLabel: "1h 28m",
    qualityBadge: "4K",
    audioBadge: "Spatial",
    matchScore: 96,
    genres: ["Kids & Family", "Animation", "Adventure"],
    moodTags: ["Cozy", "Magical", "Uplifting"],
    cast: ["Samira Bello", "Leo Chen", "Owen Harper"],
    creators: ["Harborline Pictures"],
    backdropUrl: "/artwork/art-starlight-cove.jpg",
    posterUrl: "/posters/art-starlight-cove.jpg",
    videoUrl: "/media/stream-starlight.mp4",
    streamKey: "starlight",
    subtitles: subs("starlight"),
    introStartSec: 2,
    introEndSec: 9,
    creditsStartSec: 23,
    chapters: makeChapters(9, 23),
  },
];

export const DEFAULT_PROFILES: ViewerProfile[] = [
  {
    id: "prof-joel",
    name: "Joel",
    avatarColor: "#ffffff",
    avatarBg: "#c81824",
    avatarSymbol: "J",
    isKids: false,
    autoplayNext: true,
    autoplayPreviews: true,
  },
  {
    id: "prof-maya",
    name: "Maya",
    avatarColor: "#ffffff",
    avatarBg: "#1d4ed8",
    avatarSymbol: "M",
    isKids: false,
    autoplayNext: true,
    autoplayPreviews: true,
  },
  {
    id: "prof-kip",
    name: "Kip",
    avatarColor: "#0b0b0f",
    avatarBg: "#f59e0b",
    avatarSymbol: "K",
    isKids: true,
    autoplayNext: true,
    autoplayPreviews: false,
  },
];

export function getTitlesForProfile(profile: ViewerProfile): CatalogTitle[] {
  if (profile.isKids) {
    return CATALOG.filter((t) => t.isKidsSafe);
  }
  return CATALOG;
}

export function getTitleById(id: string): CatalogTitle | undefined {
  return CATALOG.find((t) => t.id === id);
}

export function getEpisode(title: CatalogTitle, episodeId?: string | null): Episode | undefined {
  if (!title.episodes || title.episodes.length === 0) return undefined;
  if (episodeId) {
    const match = title.episodes.find((ep) => ep.id === episodeId);
    if (match) return match;
  }
  return title.episodes[0];
}

export function getNextEpisode(title: CatalogTitle, currentEpId?: string | null): Episode | undefined {
  if (!title.episodes || title.episodes.length === 0) return undefined;
  if (!currentEpId) return title.episodes[1];
  const idx = title.episodes.findIndex((ep) => ep.id === currentEpId);
  if (idx >= 0 && idx + 1 < title.episodes.length) {
    return title.episodes[idx + 1];
  }
  return undefined;
}

export function getSimilarTitles(base: CatalogTitle, pool: CatalogTitle[]): CatalogTitle[] {
  const scored = pool
    .filter((t) => t.id !== base.id)
    .map((t) => {
      const overlap = t.genres.filter((g) => base.genres.includes(g)).length;
      return { title: t, score: overlap * 10 + (t.kind === base.kind ? 2 : 0) };
    })
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, 6).map((s) => s.title);
}

export function getAllGenres(pool: CatalogTitle[]): string[] {
  const set = new Set<string>();
  for (const t of pool) {
    for (const g of t.genres) set.add(g);
  }
  return Array.from(set).sort();
}

export function searchCatalog(query: string, pool: CatalogTitle[]): CatalogTitle[] {
  const q = query.trim().toLowerCase();
  if (!q) return pool;
  return pool.filter((t) => {
    const haystack = [
      t.title,
      t.tagline,
      t.synopsis,
      ...t.genres,
      ...t.moodTags,
      ...t.cast,
      ...t.creators,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function formatClock(sec: number): string {
  const clean = Math.max(0, Math.floor(sec));
  const m = Math.floor(clean / 60);
  const s = clean % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}
