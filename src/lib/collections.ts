import type {DiscoverItem} from '@/app/api/discover/route';
export type CollectionKey='stem'|'natgeo'|'wrestling';
type Entry={youtube:string;title:string;creator:string;group:string};
const raw:Record<CollectionKey,Entry[]>={
 stem:[
 {youtube:'P2gAMsmZHp4',title:'Studying Earth From Space',creator:'NASA JPL Education',group:'Earth & space'},
 {youtube:'lQeg--SSa9g',title:'STEMonstrations',creator:'Learn With NASA',group:'Engineering & experiments'},
 {youtube:'f9UgjxI2xzM',title:'Monitoring Earth from Space',creator:'NASA JPL Education',group:'Earth & space'},
 {youtube:'zjZbSxKSdMg',title:'Exploring Asteroids with Psyche',creator:'NASA JPL Education',group:'Earth & space'},
 {youtube:'zW-j7XGb2yc',title:'NASA STEM: The Future of Space',creator:'NASA Video',group:'Engineering & experiments'},
 {youtube:'g3zBBXECLuM',title:'NASA Women of STEM',creator:'NASA',group:'People in STEM'},
 {youtube:'QCW0VQtQa-8',title:'Why Things Float!',creator:'SciShow Kids',group:'Young learners'},
 {youtube:'mKSNQuQrsm0',title:'Counting! Mini Math Movies',creator:'Scratch Garden',group:'Young learners'},
 ],
 natgeo:[
 {youtube:'xi6r3hZe5Tg',title:'City of the Future: Singapore',creator:'National Geographic',group:'People & places'},
 {youtube:'dafAOtgqAi8',title:'The Mighty Mississippi',creator:'Nat Geo Animals',group:'Wildlife & nature'},
 {youtube:'ufvC32TOBmc',title:'Enter the Planet of the Birds',creator:'Nat Geo Animals',group:'Wildlife & nature'},
 {youtube:'ah8U0-fV6k8',title:'Secrets of the Octopus',creator:'National Geographic',group:'Wildlife & nature'},
 {youtube:'Ap8jTCMK3c4',title:'Jungles: Survival of the Fittest',creator:'National Geographic',group:'Wildlife & nature'},
 {youtube:'Qn9kWK6AqIA',title:'Secret Sunken Cities',creator:'National Geographic',group:'History & exploration'},
 {youtube:'qyTNzTYFqlw',title:'Crocodile: Amazing Animals',creator:'Nat Geo Kids',group:'Nat Geo Kids'},
 {youtube:'J20eXhZTHEo',title:'Cheetah: Amazing Animals',creator:'Nat Geo Kids',group:'Nat Geo Kids'},
 ],
 wrestling:[
 {youtube:'6ju2T5iZrtE',title:'LA Knight vs. Jey Uso',creator:'WWE',group:'WWE full matches'},
 {youtube:'YVnq0mDytiE',title:'2025 Women’s Royal Rumble Match',creator:'WWE',group:'WWE full matches'},
 {youtube:'GWLvp-918Mw',title:'John Cena vs. Rusev: I Quit Match',creator:'WWE',group:'WWE full matches'},
 {youtube:'bIAGg48lb3U',title:'Team Cena vs. Team Authority',creator:'WWE Vault',group:'WWE full matches'},
 {youtube:'CeRrtA0HOPM',title:'Kenny Omega vs. Will Ospreay',creator:'All Elite Wrestling',group:'AEW full matches'},
 {youtube:'4iX3moHgUWM',title:'The Golden Elite vs. Bullet Club Gold',creator:'All Elite Wrestling',group:'AEW full matches'},
 {youtube:'pLSI8UU3rP0',title:'Aussie Open vs. MJF & Adam Cole',creator:'All Elite Wrestling',group:'AEW full matches'},
 {youtube:'XkqmuhzYi5U',title:'FTR vs. The Young Bucks',creator:'All Elite Wrestling',group:'AEW full matches'},
 ]
};
export const collectionConfig:Record<CollectionKey,{title:string;description:string}>={stem:{title:'STEM Education',description:'Explore science, technology, engineering and maths through free educational videos.'},natgeo:{title:'National Geographic',description:'Explore wildlife, nature, history and our planet with selected videos from National Geographic and Nat Geo Animals.'},wrestling:{title:'Wrestling',description:'Watch selected full matches freely published by WWE and AEW. These are on-demand videos, not a live premium-event service.'}};
export function collectionItems(key:CollectionKey):DiscoverItem[]{return raw[key].map(v=>({id:`${key}-${v.youtube}`,kind:'video',format:'video',title:v.title,creator:v.creator,thumbnailUrl:`https://i.ytimg.com/vi/${v.youtube}/hqdefault.jpg`,durationLabel:v.group,viewCount:'',embedUrl:`https://www.youtube.com/embed/${v.youtube}?autoplay=1&rel=0`,watchUrl:`https://www.youtube.com/watch?v=${v.youtube}`}))}
