/** Read a small JSON request without trusting Content-Length or buffering an unbounded body. */
export async function readJsonBody(request:Request,maxBytes:number):Promise<unknown>{
 const length=request.headers.get('content-length');
 if(length!==null&&/^\d+$/.test(length)&&Number(length)>maxBytes)throw new RangeError('Request too large');
 if(!request.body)throw new SyntaxError('Missing request body');
 const reader=request.body.getReader(),chunks:Uint8Array[]=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>maxBytes){await reader.cancel().catch(()=>{});throw new RangeError('Request too large')}chunks.push(value)}}finally{reader.releaseLock()}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength}
 return JSON.parse(new TextDecoder().decode(bytes));
}
