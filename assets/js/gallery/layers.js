import {lite} from '../resources.js'
import {sa as CanvasTexture} from '../module-core-2.js'
import {plates} from '../../murals/layers/plates.js'

// One texture per plate, regardless of the number of objects. The red and
// green bytes identify both sides of an outline. Blue is its distance field.
// Rasterize paths only, never read pixels from the artwork.
const count=32
const ns='http://www.w3.org/2000/svg'
const layouts=new Map()
export function layout(id){
 if(layouts.has(id))return layouts.get(id)
 const plate=plates[id-1]
 if(plate.layers.length>=count)throw Error('Too many layer indices for plate '+id)
 const svg=document.createElementNS(ns,'svg')
 svg.style.cssText='position:fixed;left:-9999px;visibility:hidden;pointer-events:none'
 const path=document.createElementNS(ns,'path')
 svg.append(path);document.body.append(svg)
 const bounds=new Float32Array(count*4)
 const parts=plate.layers.map(l=>{
   path.setAttribute('d',l.path)
   const box=path.getBBox(),pad=l.stroke/2
   const x=box.x-pad,y=box.y-pad,w=box.width+2*pad,h=box.height+2*pad
   bounds.set([x/plate.width,y/plate.height,plate.width/Math.max(w,1),plate.height/Math.max(h,1)],4*l.id)
   return {...l,shape:new Path2D(l.path),x,y,w,h}
 })
 svg.remove()
 const result={...plate,bounds,parts}
 layouts.set(id,result)
 return result
}

function field(id,w){
 const sheet=layout(id)
 const scale=w/sheet.width,h=Math.round(scale*sheet.height)
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 const g=c.getContext('2d',{willReadFrequently:true})
 g.scale(scale,scale)
 g.lineCap='round';g.lineJoin='round'
 const codes=new Uint8Array(w*h)
 for(const l of sheet.parts){
   const x=Math.max(0,Math.floor(l.x*scale)-2),y=Math.max(0,Math.floor(l.y*scale)-2)
   const width=Math.min(w-x,Math.ceil(l.w*scale)+5),height=Math.min(h-y,Math.ceil(l.h*scale)+5)
   if(l.stroke){g.lineWidth=l.stroke;g.stroke(l.shape)}
   else g.fill(l.shape)
   const pixels=g.getImageData(x,y,width,height).data
   for(let row=0,k=3;row<height;row++){
     for(let j=(y+row)*w+x,end=j+width;j<end;j++,k+=4)if(pixels[k]>=128)codes[j]=l.id
   }
   g.clearRect((x-1)/scale,(y-1)/scale,(width+2)/scale,(height+2)/scale)
 }
 const image=g.createImageData(w,h),rgba=image.data
 const max=5.8*scale
 const distance=new Float32Array(w*h).fill(max)
 const other=new Uint8Array(w*h)
 function pass(i,j,d){
   const shared=codes[i]===codes[j]
   const r=shared?distance[j]+d:d*.5
   if(r<distance[i]){distance[i]=r;other[i]=shared?other[j]:codes[j]}
 }
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
   if(x)pass(i,i-1,1)
   if(y){pass(i,i-w,1);if(x)pass(i,i-w-1,1.414);if(x<w-1)pass(i,i-w+1,1.414)}
 }
 for(let y=h-1,i=w*h-1;y>=0;y--)for(let x=w-1;x>=0;x--,i--){
   if(x<w-1)pass(i,i+1,1)
   if(y<h-1){pass(i,i+w,1);if(x)pass(i,i+w-1,1.414);if(x<w-1)pass(i,i+w+1,1.414)}
   const k=i*4
   rgba[k]=codes[i];rgba[k+1]=other[i];rgba[k+2]=255*distance[i]/max;rgba[k+3]=255
 }
 g.putImageData(image,0,0)
 const map=new CanvasTexture(c)
 map.generateMipmaps=false
 map.minFilter=map.magFilter=1003 // Three.NearestFilter, never interpolate integer part IDs
 return map
}

// Low-resolution fields stay with the walls. Only the current close-up gets
// the native-scale field, which is dropped on changing the selected plate.
export function reliefs(reduced){
 const low=new Map(),pending=[]
 const blank=document.createElement('canvas')
 blank.width=blank.height=1
 const empty=new CanvasTexture(blank)
 // Distance fields are independent. Spread the work across frames so that
 // opening the doors never waits for all sixteen canvas readbacks.
 function next(){
   if(!pending.length)return
   const id=pending.shift()
   low.set(id,field(id,lite?288:420))
   if(pending.length)schedule()
 }
 function schedule(){
   if(window.requestIdleCallback)window.requestIdleCallback(next,{timeout:120})
   else setTimeout(next,32)
 }
 let high=null,closeId=0,closeUniform=null
 function setup(id){
   const sheet=layout(id)
   const cut=empty
   low.set(id,cut)
   pending.push(id)
   if(pending.length===1)schedule()
   const halo=sheet.parts.find(l=>l.kind==='halo')
   return {cut:{value:cut},pose:{value:new Float32Array(4*count)},bounds:{value:sheet.bounds},
     halo:{value:[(halo.x+halo.w/2)/300,(halo.y+halo.h/2)/sheet.height,halo.w/600,halo.h/(2*sheet.height)]}}
 }
 function update(id,u,mode,d,arrival=0){
   if(mode==='close'&&closeId!==id){
     if(closeUniform)closeUniform.value=low.get(closeId)
     closeUniform=u.cut
     high?.dispose()
     high=field(id,lite?768:1050);closeId=id
   }
   u.cut.value=mode==='close'?high:low.get(id)
   const v=u.pose.value
   const clock=u.clock.value
   const pointer=reduced?0:mode==='wall'?.36:1
   const sx=d.yaw*pointer,sy=d.pitch*pointer
   const sheet=layout(id)
   for(const l of sheet.parts){
     const i=l.id*4,t=clock*.76+id*1.37+l.id*2.41
     const wave=Math.sin(t),cycle=Math.cos(t*.82)
     let dx=0,dy=0,lum=0,action=0,depth=0
     switch(l.kind){
       case 'mount':depth=-.78;lum=.012*wave;break
       case 'cloud':case 'mist':
         depth=l.kind==='cloud'?.46:-.43
         dx=wave*(l.kind==='cloud'?2.25:1.42);dy=cycle*.98;action=1;lum=.042*cycle;break
       case 'water':depth=-.53;action=2;lum=.025*cycle;break
       case 'attendant':depth=.72;dx=.58*wave;dy=.68*Math.cos(t*1.24);action=3;break
       case 'leaf':depth=.89;dx=1.4*wave;dy=.77*cycle;action=4;break
       case 'branch':depth=.66;dx=.58*wave;action=4;break
       case 'flame':lum=.17+.14*Math.sin(t*5.2);dy=-.62*wave;action=5;break
       case 'halo':lum=.032*cycle;break
       case 'body':depth=.15;break
       case 'robe':depth=.36;dx=.62*wave;dy=.48*cycle;action=6;break
       case 'pendant':depth=.55;dx=1.84*Math.sin(clock*1.32+id);action=7;break
       case 'beads':depth=.42;dy=1.02*wave;action=8;lum=.05*cycle;break
       case 'jewel':lum=.2+.19*wave;action=9;break
       case 'tiger':depth=.81;dy=.83*cycle;action=3;break
       case 'head':depth=.88;dx=.72*wave;dy=-1.18*cycle;action=3;break
       case 'tail':depth=.81;dx=1.23*wave;dy=cycle;action=6;break
       case 'bird':case 'pale':
         depth=1.24;dx=1.38*wave;dy=1.42*cycle;action=10;lum=.04*wave;break
       case 'ribbon':depth=.6;dx=.8*wave;dy=1.14*cycle;action=1;break
       case 'scroll':depth=.26;dy=cycle*.46;action=8;break
       case 'object':case 'staff':case 'idol':depth=.18;lum=.017*wave;break
     }
     v[i]=(dx+depth*sx*1.48)/300
     v[i+1]=(dy+depth*(sy*1.45+arrival*1.8))/sheet.height
     v[i+2]=lum
     v[i+3]=action
   }
 }
 return {setup,update}
}

// Interpolate just inside each seam, carrying the front contour into the
// adjacent pigment. One sample of the restoration avoids a second silhouette.
export const movement=`
uniform vec4 pose[32],bounds[32];
uniform sampler2D cut;
vec3 offsetFor(int id,vec2 p){
 vec4 a=pose[id],b=bounds[id];
 vec2 local=clamp((p-b.xy)*b.zw,0.,1.);
 float x=local.x,y=local.y;
 float t=clock*.83+float(id)*2.41+artId*1.37;
 int kind=int(a.w+.5);
 if(kind==1){
   a.x+=.00195*sin(t+y*4.);a.y+=.0014*cos(t*.7+x*4.);
   a.z+=.038*sin(t*1.05+x*4.-y*2.);
 }else if(kind==2){
   float tide=sin(24.*y-1.7*t+2.*cos(x*7.+t));
   a.x+=.0028*cos(t*1.1+5.*y);a.y+=.0012*tide;a.z+=.032*tide;
 }else if(kind==3){
   a.xy*=1.-smoothstep(.17,.99,y);
 }else if(kind==4){
   a.xy*=1.-y;
 }else if(kind==5){
   a.z+=.13*sin(floor(x*13.)*1.83+6.*t);a.y*=1.-y;
 }else if(kind==6){
   a.xy*=smoothstep(0.,.98,y);
 }else if(kind==7){
   a.x*=artId==4.?clamp((p.y-.28)/.25,0.,1.):clamp((p.y-.39)/.24,0.,1.);
 }else if(kind==8){
   a.xy*=sin(3.14159*x);
   a.z+=.085*pow(.5+.5*sin(t*2.-x*6.),6.);
 }else if(kind==9){
   a.z+=.43*exp(-length(local-vec2(.31,.29))*6.);
 }else if(kind==10){
   float wing=smoothstep(.09,.48,abs(x-.52));
   a.y+=.0036*wing*sin(t*4.8);
   a.x+=.0015*(x-.5)*cos(t*4.8);
 }
 return a.xyz;
}
vec3 displacement(vec2 p){
 vec3 m=texture2D(cut,vec2(p.x,1.-p.y)).rgb;
 int id=int(m.r*255.+.5);
 vec3 here=offsetFor(id,p);
 if(m.b>.99)return here;
 int adjacent=int(m.g*255.+.5);
 float edge=smoothstep(.0,1.,m.b);
 float influence=(1.-edge)*(adjacent>id?.69:.31);
 return mix(here,offsetFor(adjacent,p),influence);
}`
