import * as T from './entrance-core.js'

const boot=window.exhibitBoot||{low:false}
export const lite=boot.low

// One monotonic counter for this release's opening assets. Retries never
// add the same bytes twice. Reserve completion for decoding and GPU setup.
const received=new Map()
const homeFile=boot.phone?'pavilion-lite.glb':typeof DecompressionStream==='function'?'pavilion.glb.gz':'pavilion.glb'
const sizes={'pavilion-lite.glb': 7168260, 'pavilion.glb.gz': 15566330, 'pavilion.glb': 31852048}
const total=sizes[homeFile]+14718180+495264
let loaded=0
function report(key,bytes){
  const last=received.get(key)||0
  if(bytes<=last)return
  received.set(key,bytes)
  loaded+=bytes-last
  boot.update(Math.min(loaded,total*.99),total)
}

// A transfer may be slow, but should not hang indefinitely without data.
export async function download(url,key=url){
  const controller=new AbortController()
  let timer
  function arm(){
    clearTimeout(timer)
    timer=setTimeout(()=>controller.abort(),25000)
  }
  arm()
  try{
    const response=await fetch(url+(url.startsWith('assets/misc/pavilion')?'?v=22':''),{signal:controller.signal})
    if(!response.ok)throw Error(url+' HTTP '+response.status)
    const progress=n=>{
      if(key==='pavilion'){
        const size=url.endsWith('.gz')&&!response.headers.get('content-encoding')?sizes['pavilion.glb.gz']:
          url.endsWith('lite.glb')?sizes['pavilion-lite.glb']:sizes['pavilion.glb']
        report(key,Math.floor(Math.min(n/size,1)*sizes[homeFile]))
      }else if(key)report(key,n)
    }
    if(!response.body?.getReader){
      const data=await response.arrayBuffer()
      progress(data.byteLength)
      return data
    }
    const reader=response.body.getReader(),chunks=[]
    let n=0
    for(;;){
      const {done,value}=await reader.read()
      if(done)break
      arm()
      chunks.push(value)
      n+=value.byteLength
      progress(n)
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
  const film=name==='history'
  const original=home||film?'pavilion.glb':'guanyin-r03.glb'
  const file=home?homeFile:!film&&boot.phone?'guanyin-lite.glb':
    original+(typeof DecompressionStream==='function'?'.gz':'')
  const loader=new T.Loader().setMeshoptDecoder(T.decoder)
  async function read(path){
    let bytes=await download('assets/misc/'+path,home?'pavilion':null)
    // Some hosts serve .gz as pre-decoded data, others as an opaque file.
    if(new Uint8Array(bytes,0,1)[0]===31){
      const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
      bytes=await new Response(stream).arrayBuffer()
    }
    return (await loader.parseAsync(bytes,'assets/misc/')).scene
  }
  try{return await read(file)}
  catch(e){
    if(!file.endsWith('.gz')||e.name==='AbortError')throw e
    console.warn('重试原精度模型',e)
    return read(original)
  }
}
