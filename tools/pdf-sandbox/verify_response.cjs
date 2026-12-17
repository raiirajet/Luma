// Synthetic QA bridge: stdin is sandbox JSON, argv is a fixture digest.
const {validateRasterResponse,MAX_RESPONSE}=require('../../functions/pdf-evidence-response');
async function main(){
 const chunks=[];let size=0,body,pages=[];
 try{
  for await(const chunk of process.stdin){
   size+=chunk.length;if(size>MAX_RESPONSE)throw Error('too large');
   chunks.push(chunk);
  }
  body=Buffer.concat(chunks,size);
  pages=await validateRasterResponse(body,process.argv[2]);
  process.stdout.write(String(pages.length)+'\n');
 }finally{for(const chunk of chunks)chunk.fill(0);body?.fill(0);for(const page of pages)page.fill(0);}
}
main().catch(()=>{process.stderr.write('PDF raster response rejected.\n');process.exitCode=1;});
