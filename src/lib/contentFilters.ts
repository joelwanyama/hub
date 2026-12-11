// Explicit metadata choices; these do not imply availability, dubbing or complete catalogues.
export const ORIGIN_COUNTRIES=[['UG','Uganda'],['NG','Nigeria'],['KE','Kenya'],['ZA','South Africa'],['IN','India'],['KR','South Korea'],['TR','Türkiye'],['JP','Japan'],['GB','United Kingdom'],['US','United States']] as const;
export const ORIGINAL_LANGUAGES=[['en','English'],['hi','Hindi'],['ko','Korean'],['tr','Turkish'],['ja','Japanese'],['sw','Swahili'],['lg','Luganda'],['fr','French'],['ar','Arabic'],['es','Spanish']] as const;
export const FILM_GENRES:Record<string,string>={'Action':'28','Sci-Fi':'878','Thriller':'53','Comedy':'35','Animation':'16'};
export const SERIES_GENRES:Record<string,string>={'Crime & Mystery':'80','Drama':'18','Sci-Fi':'10765','Comedy':'35','Docuseries':'99'};
export const validOrigin=(value:string)=>ORIGIN_COUNTRIES.some(([code])=>code===value);
export const validLanguage=(value:string)=>ORIGINAL_LANGUAGES.some(([code])=>code===value);
export const isDiscoveryGenre=(category:string,filter:string)=>!filter||Object.hasOwn(category==='films'?FILM_GENRES:category==='series'?SERIES_GENRES:{},filter);
