# Ad-free playback options for Hub

## Bottom line
No verified source found that gives Hub free, ad-free, in-app playback of a large catalog of current studio films and series worldwide. Metadata or availability APIs do not grant streaming rights. Ad-free viewing of current titles generally requires the viewer's subscription/rental or a distribution deal. Country, title, subscription tier and rights matter. No option below has been verified for full in-app playback in Uganda.

## Candidates

1. **Licensed streaming partners / content distributors** — best route for a large, current in-Hub catalog with controllable ad policy. Negotiate title rights for each territory, playback/DRM, captions, costs and app integration. Can be ad-free, but not inherently free; no contract or catalog validated here. Needs business approval and typically money.
2. **Where-to-watch aggregation** — use Hub's existing TMDB API and JustWatch watch-provider data, or Watchmode. This can show legitimate subscription/rental providers for a selected title, then link out. It is *not* streaming inside Hub and a listed service may offer both ad and ad-free plans. TMDB requires JustWatch attribution; verify actual regional coverage and commercial licensing. Watchmode reports daily availability across many providers, but its free Developer plan is non-commercial, attributed and limited to three countries; commercial plan is paid. Verify that target countries such as Uganda are covered before building.
3. **Internet Archive public-domain/creator-authorized material** — potentially free and playable; good for classic or independent titles, not a reliable supply of current studio hits. Rights must be checked per work, version and territory; an upload alone does not establish rights. Browser CORS/range behavior must be tested. In an earlier Hub test a direct video response lacked browser CORS, so functionality cannot be assumed.
4. **Netflix and other paid subscriptions** — broad, frequently updated catalogs with ad-free subscription tiers; viewers watch in the provider's app/site unless a separate integration deal permits otherwise. Availability differs by region, and live events may have commercial breaks even on ad-free plans. Do not imply a paid account can be embedded into Hub or that its full catalog is always available.
5. **Library services such as Kanopy** — eligibility depends on a participating library or university and tickets/limits can apply. Useful supplemental source where available, not verified for Uganda or for embedding in Hub.

## YouTube and current sources
YouTube controls ads in its embedded player; its developer policies explicitly prohibit blocking ads in embedded playback. Live broadcasters control advertisements carried in a stream. Existing movie/series third-party embeds may show ads or redirects and may fail; Hub cannot reliably remove those ads without changing sources. Existing streams have not been verified as licensed. Keep them only with a visible warning as the user requested; do not describe them as ad-free.

## Suggested next step
Use Hub's existing catalog for discovery, add region-aware "Where to watch" links with required attribution after confirming license/coverage; separately pilot a small rights-verified archive shelf and explore a commercial content partnership. This hybrid improves choice, but it is not equivalent to free, ad-free, in-app access to every new movie.

Sources:
- https://developer.themoviedb.org/reference/movie-watch-providers
- https://developer.themoviedb.org/docs/faq
- https://api.watchmode.com/ and https://api.watchmode.com/pricing
- https://help.archive.org/help/movies-and-videos-a-basic-guide/
- https://help.netflix.com/en/node/24926 and https://help.netflix.com/en/node/126831
- https://help.kanopy.com/en-us/4171.htm and https://help.kanopy.com/en-us/4260.htm
- https://developers.google.com/youtube/terms/developer-policies-guide
