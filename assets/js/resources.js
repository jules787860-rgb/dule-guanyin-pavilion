import * as T from './entrance-core.js'

const boot=window.exhibitBoot||{low:false}
export const lite=boot.low

// Timeout measures stalled transfers, not total duration on slow connections.
async function download(url,onProgress){
  const controller=new AbortController()
  let timer
  const arm=()=>{
    clearTimeout(timer)
    timer=setTimeout(()=>controller.abort(),25000)
  }
  arm()
  try{
    const response=await fetch(url,{signal:controller.signal})
    if(!response.ok)throw Error(url+' HTTP '+response.status)
    if(!response.body?.getReader)return await response.arrayBuffer()
    const reader=response.body.getReader()
    let total=response.headers.get('content-encoding')?0:Number(response.headers.get('content-length'))
    const chunks=[]
    let n=0
    for(;;){
      const {done,value}=await reader.read()
      if(done)break
      arm()
      // Proxies can omit Content-Length. Match the actual payload signature
      // to this release's GLB and gzip sizes in that case.
      if(!total&&onProgress&&!n){
        total=value[0]===31?9618311:url.endsWith('lite.glb')?6213168:16854192
      }
      chunks.push(value)
      n+=value.byteLength
      onProgress?.(n,total)
    }
    if(!n)throw Error('Empty response '+url)
    return await new Blob(chunks).arrayBuffer()
  }finally{clearTimeout(timer)}
}

export function outlines(){
  return download('assets/misc/pavilion.edges')
}

export async function model(name){
  const home=name==='pavilion'
  const full=home?'pavilion':'guanyin-r03'
  const small=name+'-lite.glb'
  const file=lite?small:full+'.glb'+(typeof DecompressionStream==='function'?'.gz':'')
  const loader=new T.Loader().setMeshoptDecoder(T.decoder)
  async function read(path){
    if(home){
      boot.phase('正在载入观音阁')
      boot.update(0,0)
    }
    let bytes=await download('assets/misc/'+path,home?boot.update:null)
    if(home){
      boot.update(1,1)
      boot.phase('正在绘制观音阁')
    }
    // Some hosts serve .gz as pre-decoded data, others as an opaque file.
    if(new Uint8Array(bytes,0,1)[0]===31){
      const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
      bytes=await new Response(stream).arrayBuffer()
    }
    return (await loader.parseAsync(bytes,'assets/misc/')).scene
  }
  try{return await read(file)}
  catch(e){
    if(file===small||e.name==='AbortError')throw e
    console.warn('切换到轻量模型',e)
    return read(small)
  }
}
