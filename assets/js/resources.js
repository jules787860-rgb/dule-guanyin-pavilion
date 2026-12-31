import * as T from './entrance-core.js'

const boot=window.exhibitBoot||{low:false}
export const lite=boot.low

// One monotonic counter for this release's opening assets. Retries never
// add the same bytes twice. Reserve completion for decoding and GPU setup.
const received=new Map()
const homeFile=boot.phone?'pavilion-lite.glb':typeof DecompressionStream==='function'?'pavilion.glb.gz':'pavilion.glb'
const sizes={'pavilion-lite.glb': 7363100, 'pavilion.glb.gz': 16134240, 'pavilion.glb': 32806852}
const total=sizes[homeFile]+14718180+495264
let loaded=0
function report(key,bytes){
  const last=received.get(key)||0
  if(bytes<=last)return
  received.set(key,bytes)
  loaded+=bytes-last
  boot.update(Math.min(loaded,total*.99),total)
}

// A slow transfer has no deadline. Back off only after a failed request,
// and let an online event wake pending retries as soon as connectivity returns.
function waitForRetry(delay){
  return new Promise(resolve=>{
    const timer=setTimeout(resume,delay)
    window.addEventListener('online',resume)
    function resume(){
      clearTimeout(timer)
      window.removeEventListener('online',resume)
      resolve()
    }
  })
}

export async function download(url,key=url){
  const path=url+(url.startsWith('assets/misc/pavilion')?'?v=24':'')
  let delay=1000
  for(;;){
    try{
      const response=await fetch(path)
      if(response.ok){
        const bytes=await readBytes(response,n=>{
          if(key==='pavilion'){
            const size=url.endsWith('.gz')&&!response.headers.get('content-encoding')?sizes['pavilion.glb.gz']:
              url.endsWith('lite.glb')?sizes['pavilion-lite.glb']:sizes['pavilion.glb']
            report(key,Math.floor(Math.min(n/size,1)*sizes[homeFile]))
          }else if(key)report(key,n)
        })
        if(bytes.byteLength)return bytes
      }else{
        const status=response.status
        if(status<500&&![408,425,429].includes(status))throw Error(url+' HTTP '+status)
        await response.body?.cancel()
      }
    }catch(error){
      if(!['TypeError','NetworkError','AbortError','TimeoutError'].includes(error.name))throw error
    }
    await waitForRetry(delay)
    delay=Math.min(15000,delay*2)
  }
}

async function readBytes(response,progress){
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
    chunks.push(value)
    n+=value.byteLength
    progress(n)
  }
  return new Blob(chunks).arrayBuffer()
}

export function outlines(){
  return download('assets/misc/pavilion.edges')
}

export async function model(name){
  const home=name==='pavilion'
  const film=name==='history'
  const asset=home||film?'pavilion':name==='attendants'?'attendants-v3':'guanyin-r08'
  const original=asset+'.glb'
  const file=home?homeFile:!film&&boot.phone?asset+'-lite.glb':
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
