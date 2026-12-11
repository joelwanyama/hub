export type PortableSnapshot={revision:string;epoch:string;sequence:number;encrypted:string};
export function makePortableArchive<T>(snapshot:PortableSnapshot,key:string,validateEncrypted:(encrypted:string)=>Promise<T>):Promise<string>;
export function inspectPortableArchive<T>(raw:string,key:string,validateEncrypted:(encrypted:string)=>Promise<T>):Promise<{snapshot:PortableSnapshot;review:T}>;
