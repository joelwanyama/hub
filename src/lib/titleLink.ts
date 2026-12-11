// Public links identify catalogue metadata only: never a stream URL, profile or search text.
export type TitleIdentity={id:string;kind:'film'|'series'|'anime';source:'tmdb'|'anilist';number:string};
export function parseTitleId(id:string):TitleIdentity|null{
 const m=/^(tmdb-(movie|tv|anime)|anilist)-([1-9]\d{0,9})$/.exec(id);if(!m)return null;
 const n=Number(m[3]);if(!Number.isSafeInteger(n)||(m[1]==='anilist'&&n>2147483647))return null;
 return {id,kind:m[1]==='anilist'||m[2]==='anime'?'anime':m[2]==='movie'?'film':'series',source:m[1]==='anilist'?'anilist':'tmdb',number:m[3]};
}
export function titlePath(id:string){return parseTitleId(id)?`/title/${id}`:null}
/** Fixed existing provider templates; user-supplied or metadata-provided URLs are never accepted. */
export function titlePlayback(identity:TitleIdentity){return identity.source==='anilist'?`https://vidsrc.cc/v2/embed/anime/ani${identity.number}/1/sub`:identity.kind==='film'?`https://vidsrc.to/embed/movie/${identity.number}`:`https://vidsrc.to/embed/tv/${identity.number}/1/1`}
