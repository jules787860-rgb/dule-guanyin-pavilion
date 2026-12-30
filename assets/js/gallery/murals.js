import {lite,download} from '../resources.js'
import {reliefs,movement} from './layers.js'
import {plate} from './plates.js'
import {L as Texture} from '../module-core-2.js'
import * as T from '../entrance-core.js'
import {halfWidth,bay,height,base,vertex,light} from './timber.js'

export const numerals='一 二 三 四 五 六 七 八 九 十 十一 十二 十三 十四 十五 十六'.split(' ')
export const nameOf=id=>'第'+numerals[id-1]+'铺'
export const muralURL=(id,dir='')=>'assets/murals/'+dir+(dir==='source/'?id:plate(id).file)+'.jpg'
const fragment=light+`
uniform sampler2D selfMap,beforeMap,afterMap,original;
uniform float lit,focus,compare,dim,motion;
uniform vec4 halo;
uniform float artId;
${movement}
void main(){
 if(compare>.999){gl_FragColor=vec4(texture2D(original,st).rgb,1.);return;}
 float f=.055*(1.-.995*focus);
 float u=mix(f,1.-f,st.x);
 vec2 p=vec2(u,1.-st.y);
 float t=clock*.79+artId*1.32;
 float power=motion*(1.-compare)*(.58+.28*lit+.22*focus);
 power*=smoothstep(.0,.07,min(min(p.x,1.-p.x),min(p.y,1.-p.y)));
 vec3 shift=displacement(p)*power;
 vec3 col=texture2D(selfMap,vec2(p.x-shift.x,1.-p.y+shift.y)).rgb;
 col*=1.+shift.z*vec3(1.,.87,.58);
 float edge=f*(.27*sin(p.y*24.+clock*.22)+.18*sin(p.y*52.-clock*.17))*motion;
 if(u<2.1*f)col=mix(texture2D(beforeMap,vec2(1.-2.*f+u,1.-p.y)).rgb,col,smoothstep(.02*f,1.98*f,u+edge));
 if(u>1.-2.1*f)col=mix(col,texture2D(afterMap,vec2(u-1.+2.*f,1.-p.y)).rgb,smoothstep(1.-1.98*f,1.-.02*f,u+edge));
 // Project broad pools below the actual silk shades. Keep the focused
 // painting and the atlas on their original colour path.
 float depth=4.145-world.y;
 float dz=world.z-lampZ();
 float beam=exp(-dz*dz/(1.29+.82*depth))*flame(lampZ());
 float wash=exp(-.31*pow(abs(depth-1.42),2.));
 float ledge=smoothstep(.0,.12,st.y)*smoothstep(.0,.154,1.-st.y);
 float shade=(.52+.48*ledge)*(.82+.23*lit);
 vec3 lightVal=(vec3(.547,.585,.60)+vec3(.547,.408,.28)*beam*(.4+.72*wash));
 lightVal+=vec3(.082,.058,.033)*wash;
 col*=mix(lightVal*shade,vec3(1.04,1.,.96),focus);
 // A moving glint follows the existing halo; no line is painted over the face.
 vec2 dc=(p-halo.xy)/halo.zw;
 float rho=length(dc);
 float glint=exp(-abs(rho-.949)*15.)*smoothstep(.03,.97,.5+.5*cos(atan(dc.y,dc.x)-t*.52));
 col+=vec3(.21,.142,.04)*glint*(.3+.7*focus)*motion;

 col*=1.-dim*.64;
 gl_FragColor=vec4(mix(mix(mist(col),col,focus),texture2D(original,st).rgb,compare),1.);
}`
// On direct hall entry there is no corridor walk to hide image latency.
// Retain the decoded images until the shared wall/atlas textures take over.
let arrivals
export function primeRotunda(){
 if(!['guanyin','hall','ending','scroll'].includes(new URLSearchParams(location.search).get('scene')))return
 const loader=new T.TextureLoader()
 async function preview(id){
   const bytes=await download(muralURL(id,'thumb/'),null)
   const src=URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'}))
   try{return await loader.loadAsync(src)}
   finally{URL.revokeObjectURL(src)}
 }
 arrivals=Array.from({length:16},(_,i)=>preview(i+1).catch(()=>null))
 return Promise.all(arrivals)
}
export function wallScroll(clock,reduced){
 const loader=new T.TextureLoader()
 const layers=reliefs(reduced)
 // A complete set of thumbnails keeps both walls visible on a slow connection.
 // Swap the image in the shared map, including the atlas and neighbouring panels.
 const maps=Array.from({length:16},()=>new Texture())
 const previews=[],sharp=new Map(),loading=new Map()
 function install(i,image){
   const map=maps[i]
   if(map.image===image)return
   if(map.image)map.dispose()
   map.image=image
   map.anisotropy=lite?2:4
   map.needsUpdate=true
 }
 function sharpen(id){
   const i=id-1
   if(sharp.has(i)){
     sharp.delete(i);sharp.set(i,true)
     return Promise.resolve()
   }
   if(loading.has(i))return loading.get(i)
   const task=loader.loadAsync(muralURL(id)).then(image=>{
     install(i,image)
     sharp.set(i,true)
     if(lite&&sharp.size>8){
       const first=sharp.keys().next().value
       if(previews[first]){
         sharp.delete(first)
         install(first,previews[first])
       }
     }
   }).catch(err=>console.warn('壁画高清图载入失败',id,err)).finally(()=>loading.delete(i))
   loading.set(i,task)
   return task
 }
 maps.forEach((map,i)=>{
   function accept(image){
     previews[i]=image
     if(!sharp.has(i))install(i,image)
   }
   const fetchPreview=()=>loader.load(muralURL(i+1,'thumb/'),accept,undefined,()=>sharpen(i+1))
   if(arrivals)arrivals[i].then(image=>image?accept(image):fetchPreview())
   else fetchPreview()
 })
 arrivals=null
 // The reconstruction maps are shared by the rotunda and the final atlas.
 const panels=[]
 for(let i=0;i<16;i++){
   const side=i<8?-1:1, id=i+1, index=i<8?i:15-i
   const uniforms={clock,...layers.setup(id),artId:{value:id},selfMap:{value:maps[i]},beforeMap:{value:maps[i===0||i===8?i:i-1]},
     afterMap:{value:maps[i===7||i===15?i:i+1]},original:{value:maps[i]},
     lit:{value:0},focus:{value:0},dim:{value:0},compare:{value:0},motion:{value:reduced?0:1}}
   const mesh=new T.Mesh(new T.Plane(bay+.0001,height),new T.Shader({uniforms,vertexShader:vertex,fragmentShader:fragment}))
   mesh.rotation.y=-side*Math.PI/2
   mesh.position.set(side*halfWidth,base+height/2,-bay*(index+.5))
   mesh.userData.artId=id
   panels.push({id,side,z:mesh.position.z,mesh,uniforms})
 }
 let raw=null,rawId=0,token=0
 async function original(id){
   const current=++token
   if(id===rawId)return
   const page=await loader.loadAsync(muralURL(id,'source/'))
   if(current!==token)return
   // Each page has a different gutter. Upload only the printed artwork as the texture.
   const [left,top,right,bottom]=plate(id).crop
   const canvas=document.createElement('canvas')
   canvas.width=right-left;canvas.height=bottom-top
   canvas.getContext('2d').drawImage(page,-left,-top)
   const image=new Texture(canvas)
   image.needsUpdate=true
   if(rawId)panels[rawId-1].uniforms.original.value=maps[rawId-1]
   raw?.dispose()
   raw=image
   rawId=id
   panels[id-1].uniforms.original.value=image
 }
 return {panels,original,layers,sharpen,maps}
}

export const wallURL=id=>'assets/murals/wall/'+id+'.webp'
export function originals(scene,clock){
 const loader=new T.TextureLoader()
 const maps=Array.from({length:16},(_,i)=>{
   const t=new Texture()
   t.anisotropy=lite?2:4
   loader.load(wallURL(i+1),img=>{t.image=img;t.needsUpdate=true},undefined,async()=>{
     const image=await crop(i+1)
     if(image){t.image=image;t.needsUpdate=true}
   })
   return t
 })
 const high=new Texture()
 high.anisotropy=4
 let ticket=0,large=0
 async function crop(id){
   const img=await loader.loadAsync(muralURL(id,'source/')).catch(()=>null)
   if(!img)return
   const [l,t,r,b]=plate(id).crop
   const canvas=document.createElement('canvas')
   canvas.width=r-l;canvas.height=b-t
   canvas.getContext('2d').drawImage(img,-l,-t)
   return canvas
 }
 async function detail(id){
   const key=++ticket
   if(large===id)return
   const canvas=await crop(id)
   if(key!==ticket||!canvas)return
   high.dispose();high.image=canvas;high.needsUpdate=true;large=id
 }
 const panels=maps.map((map,i)=>{
   const id=i+1,side=id<=8?1:-1,z=-bay*(i%8+.5)
   const neighbor=step=>Math.floor((i+step)/8)===Math.floor(i/8)?maps[i+step]:map
   const uniforms={clock,art:{value:map},left:{value:neighbor(side)},right:{value:neighbor(-side)},
     focus:{value:0},dim:{value:0},lit:{value:0}}
   const mesh=new T.Mesh(new T.Plane(bay+.0001,height),new T.Shader({
     uniforms,vertexShader:vertex,fragmentShader:light+`
       uniform sampler2D art,left,right;
       uniform float focus,dim,lit;
       void main(){
         float margin=.022*(1.-focus);
         float x=mix(margin,1.-margin,st.x);
         vec3 c=texture2D(art,vec2(x,st.y)).rgb;
         if(margin>.0001){
           if(x<2.*margin)c=mix(texture2D(left,vec2(1.-2.*margin+x,st.y)).rgb,c,smoothstep(0.,2.*margin,x));
           if(x>1.-2.*margin)c=mix(c,texture2D(right,vec2(x-1.+2.*margin,st.y)).rgb,smoothstep(1.-2.*margin,1.,x));
         }
         float depth=4.145-world.y;
         float dz=world.z-lampZ();
         float beam=exp(-dz*dz/(1.29+.82*depth))*flame(lampZ());
         float wash=exp(-.31*pow(abs(depth-1.42),2.));
         float edge=smoothstep(.0,.12,st.y)*smoothstep(.0,.154,1.-st.y);
         vec3 lamp=vec3(.65,.66,.65)+vec3(.47,.35,.21)*beam*(.4+.72*wash);
         vec3 wall=mist(c*lamp*(.55+.45*edge)*(.94+.24*lit));
         gl_FragColor=vec4(mix(wall,c,focus)*(1.-.74*dim),1.);
       }`
   }))
   mesh.rotation.y=-side*Math.PI/2
   mesh.position.set(side*halfWidth,base+height/2,z)
   scene.add(mesh)
   return {id,side,z,uniforms}
 })
 function tick(z,hover,active,k,dt){
   for(const {id,z:at,uniforms:u} of panels){
     const selected=id===active
     u.art.value=selected&&large===id?high:maps[id-1]
     u.focus.value=selected?k:0
     u.dim.value=selected?0:k
     u.lit.value=T.math.damp(u.lit.value,id===hover?1.4:Math.max(.08,1-Math.abs(z-at)*.098),4,dt)
   }
 }
 return {panels,tick,detail}
}
