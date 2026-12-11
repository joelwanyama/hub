import type {DiscoverItem} from '@/app/api/discover/route';
import type {EntertainmentItem} from '@/app/api/entertainment/route';

/** Reconstruct available local context without claiming to have a full catalogue record. */
export function savedEntertainmentDetails(item:DiscoverItem):EntertainmentItem|null {
 const match=/^(tmdb-(movie|tv|anime)|anilist)-(\d{1,10})$/.exec(item.id);
 if(!match)return null;
 const kind=match[1]==='anilist'||match[2]==='anime'?'anime':match[2]==='movie'?'film':'series';
 return {id:item.id,kind,title:item.title,subtitle:item.creator,posterUrl:item.thumbnailUrl,backdropUrl:item.thumbnailUrl,trailerEmbedUrl:item.embedUrl||null,year:null,score:null};
}
