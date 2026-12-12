import type {DiscoverItem} from '@/app/api/discover/route';
export type Channel={id:string;title:string;logo:string;categories:string[];url:string};
export function playableChannel(ch:Channel):DiscoverItem{return {id:ch.id,kind:'video',format:'video',title:ch.title,creator:ch.categories.join(' · '),thumbnailUrl:ch.logo,durationLabel:'Live TV',viewCount:'',embedUrl:ch.url,watchUrl:ch.url}}
