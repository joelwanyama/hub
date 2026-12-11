export type TmdbMediaType = "movie" | "tv";

/** Restrict discovery years to real four-digit release years within the supported range. */
export function parseReleaseYear(value: string | null): number | null {
  if (!value || !/^\d{4}$/.test(value)) return null;
  const year = Number(value);
  return year >= 1888 && year <= 2100 ? year : null;
}

/** Construct only TMDB-supported movie/TV search or discovery parameters. */
export function buildTmdbRequest(type: TmdbMediaType, apiKey: string, genre: string, search: string, homeCycle: number | null, year: number | null, origin = "", originalLanguage = "") {
  const params = new URLSearchParams({api_key:apiKey});
  let endpoint = `trending/${type}/week`;
  if (homeCycle !== null && !genre && !search && year === null && !origin && !originalLanguage) {
    const views = [
      {endpoint:`trending/${type}/day`,page:1},{endpoint:`trending/${type}/day`,page:2},
      {endpoint:`discover/${type}`,page:1},{endpoint:`discover/${type}`,page:2},
      {endpoint:`trending/${type}/week`,page:2},{endpoint:`discover/${type}`,page:3},
    ];
    const view = views[homeCycle];
    if (view) { endpoint = view.endpoint; params.set('page',String(view.page)); }
  }
  if (search) { endpoint=`search/${type}`; params.set('query',search); params.set('include_adult','false'); }
  else if (genre || year !== null || origin || originalLanguage) { endpoint=`discover/${type}`; if (genre) params.set('with_genres',genre); }
  if (endpoint.startsWith('discover/')) {params.set('sort_by','popularity.desc');params.set('include_adult','false');}
  if (endpoint.startsWith('discover/')) {if(origin)params.set('with_origin_country',origin);if(originalLanguage)params.set('with_original_language',originalLanguage);}
  if (year !== null) {
    const key = type === 'tv' ? 'first_air_date_year' : search ? 'year' : 'primary_release_year';
    params.set(key,String(year));
  }
  return {endpoint, params};
}
