import {brush} from './brush.js'
import * as T from '../entrance-core.js'
import {stories} from './stories.js'

// The chapter camera shares the wall textures, moving masks and unaltered book crops.
// Card, detail and full-plate framing are all calculated in actual image pixels.
export function reader(renderer,scroll,reduced){
 const scene=new T.Scene(),camera=new T.Ortho(-1,1,1,-1,0,12)
 camera.position.z=5
 const geometry=new T.Plane(1,1)
 const base=new T.Mesh(geometry)
 scene.add(base)
 let id=0,u,frame=null,raw=0,previousStep=-1,moveTime=0
 const keep=(x,a,b)=>Math.max(a,Math.min(x,b))
 const wipe=brush(scene,base)
 function draw({number,step,original,whole,zoom,age},dt,d,spots){
   if(id!==number){
     id=number
     const art=scroll.panels[id-1]
     base.material=art.mesh.material
     u=art.uniforms
     frame=null;raw=0;previousStep=-1
   }
   const w=innerWidth,h=innerHeight,narrow=w/h<1.06
   const img=(original?u.original:u.selfMap).value.image
   if(!img)return
   const ratio=img.width/img.height
   const points=stories[id-1].scenes
   const key=original?'source':'ai'
   if(previousStep!==step){moveTime=0;previousStep=step}
   moveTime+=dt
   const scenePoint=points[step]
   const via=scenePoint.via
   const travel=via&&!reduced&&!whole&&!original&&!zoom?T.math.smoothstep(moveTime,.55,1.95):1
   const [x,y]=scenePoint[key].map((v,i)=>via?T.math.lerp(via[i],v,travel):v)
   const intro=reduced?1:T.math.smoothstep(age,1.04,2.84)
   const reverse=points[step].ai[0]>=66&&!narrow&&!whole
   // The image fills the viewing area. Reserve the other side for the text.
   const full=Math.min(w*.91,Math.max(1,h-154)*ratio,h*.79*ratio)
   const close=Math.max(w*(narrow?1.02:.775),h*ratio*(narrow?.66:1.03))*
     T.math.lerp(1.03,points[step].scale,travel)*(zoom?1.59:1)
   const size=whole?full:T.math.lerp(full,close,intro)
   const sizeY=size/ratio
   const targetX=keep(w*(narrow?.5:reverse?.644:.356)-x*size/100,w*(narrow||reverse?1:.77)-size,reverse?w*.23:0)
   const topLimit=Math.max(0,Math.max(77,h*.105)-y*sizeY/100)
   const targetY=keep(h*(narrow?.329:.475)-y*sizeY/100,h*(narrow?.635:1)-sizeY,topLimit)
   const focus=whole?0:intro
   const ax=T.math.lerp((w-size)/2,targetX,focus)
   const ay=T.math.lerp((h-sizeY)/2,targetY,focus)
   const ease=1-Math.exp(-dt*(original?6.8:4.55))
   const target=[ax,ay,size,sizeY]
   if(!frame||reduced)frame=target
   for(let i=0;i<4;i++)frame[i]+=(target[i]-frame[i])*ease
   const [left,top,width,height]=frame
   const amount=reduced||original||whole?0:1
   const driftX=amount*(d.yaw*7+Math.sin(u.clock.value*.35)*2)
   const driftY=amount*(d.pitch*4+Math.cos(u.clock.value*.4)*2)
   const px=left+width/2+driftX,py=top+height/2+driftY
   camera.left=0;camera.right=w;camera.top=h;camera.bottom=0
   camera.updateProjectionMatrix()
   base.position.set(px,h-py,0)
   base.scale.set(width,height,1)
   u.lit.value=1;u.dim.value=0;u.focus.value=1
   scroll.layers.update(id,u,'close',d,amount*(1-intro))
   raw=reduced?+original:T.math.damp(raw,+original,9,dt)
   u.compare.value=raw
   const positioned=[]
   points.forEach((point,i)=>{
     const [x,y]=point[key]
     const sx=px+width*(x/100-.5),sy=py+height*(y/100-.5)
     const spot=spots[i]
     // Keep neighbouring taps distinct on small overviews, preserving the exact anchor with a leader.
     let tx=sx
     if(whole){
       const offsets=[0,-50,50,-100,100]
       const free=offsets.map(v=>sx+v).filter(cx=>cx>24&&cx<w-24&&
         positioned.every(([x,y])=>Math.hypot(cx-x,sy-y)>=48))
       // Move away from nearby anchors so leaders do not cross their hit targets.
       const nearest=positioned.find(([x,y])=>Math.hypot(sx-x,sy-y)<48)
       if(nearest)tx=free.find(cx=>(cx-sx)*(sx-nearest[0])>=0)??free[0]??sx
     }
     positioned.push([tx,sy])
     spot.style.transform='translate('+tx+'px,'+sy+'px) translate(-50%,-50%)'
     spot.style.setProperty('--offset',(sx-tx)+'px')
     const outside=sx<20||sx>w-20||sy<Math.max(55,h*.09)||sy>h-(narrow?53:70)
     const underText=narrow?sy>h*.546:reverse?sx<w*.365:sx>w*.635
     spot.hidden=original||outside||(!whole&&i!==step&&(zoom||underText||Math.hypot((point.ai[0]-x)*width/100,(point.ai[1]-y)*height/100)<45))
     spot.classList.toggle('label-left',sx>w*.54)
   })
   wipe.update(u.selfMap.value)
   renderer.render(scene,camera)
 }
 return {draw,wipe}
}

// The active atlas leaf is a small viewport of the wall material. Reuse the
// existing GL context. Only one moving leaf is needed, even during a long drag.
export function livePlate(renderer,scroll,reduced){
 const canvas=document.createElement('canvas')
 canvas.className='folio-live'
 const ctx=canvas.getContext('2d',{alpha:false})
 const scene=new T.Scene(),camera=new T.Ortho(-1,1,1,-1,0,8)
 camera.position.z=4
 const mesh=new T.Mesh(new T.Plane(2,2))
 scene.add(mesh)
 let previous=0,active=0
 return (card,id,d)=>{
   if(reduced)return
   const now=performance.now()
   if(id===active&&now-previous<48)return
   const art=scroll.panels[id-1],u=art.uniforms
   const img=u.selfMap.value.image
   if(!img)return
   if(active!==id){active=id;card.insertBefore(canvas,card.querySelector('i'))}
   previous=now
   const ratio=renderer.getPixelRatio()
   const width=Math.min(innerWidth,Math.ceil(card.offsetWidth*1.42))
   const height=Math.min(innerHeight,Math.ceil(card.offsetHeight*1.42))
   const w=Math.floor(width*ratio),h=Math.floor(height*ratio)
   if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}
   mesh.material=art.mesh.material
   const aspect=(img.width/img.height)/(w/h)
   mesh.scale.set(Math.max(1,aspect),Math.max(1,1/aspect),1)
   u.lit.value=1;u.focus.value=1;u.compare.value=u.dim.value=0
   scroll.layers.update(id,u,'leaf',d)
   renderer.setViewport(0,0,width,height)
   renderer.setScissor(0,0,width,height)
   renderer.setScissorTest(true)
   renderer.render(scene,camera)
   const gl=renderer.domElement
   ctx.drawImage(gl,0,gl.height-h,w,h,0,0,w,h)
   renderer.setScissorTest(false)
   renderer.setViewport(0,0,gl.width/ratio,gl.height/ratio)
 }
}
