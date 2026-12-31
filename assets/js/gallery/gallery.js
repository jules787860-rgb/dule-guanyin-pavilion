import * as T from '../entrance-core.js'
import {architecture,bay,base,height,length,halfWidth} from './timber.js'
import {wallScroll,originals,wallURL,nameOf} from './murals.js'
import {waterWords} from './water.js'
import {reflection} from './reflection.js'
import {atmosphere,lanternLight} from './air.js'

import {circuit,browsing,stop,center} from './circuit.js'
import {stories} from './stories.js'
import {ending,endWalk} from './ending.js'
import {rotunda,threshold,endWalk as gaze} from './rotunda.js'
export {endWalk}
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
const ease=v=>v<.5?4*v**3:1-(-2*v+2)**3/2
const icon=name=>'<img alt="" class="gy-icon" src="assets/guanyin/ui-'+name+'.svg">'
const back=icon('back'), next=icon('next'), close=icon('close'), grid=icon('catalog')

export function gallery(renderer,d,caisson){
 const root=document.getElementById('muiPre')
 root.insertAdjacentHTML('beforeend',`
 <div id="curtain"></div>
 <section id="gallery" hidden aria-label="壁画长廊">
   <div id="route">
     <div class="hud">
       <button id="toHall">${back}回到阁内</button>
       <button id="indexOpen">${grid}画目</button>
     </div>
     <div class="foot">
       <div class="track" role="group" aria-label="前往长廊位置">${Array.from({length:8},(_,i)=>
         '<button data-bay="'+i+'" aria-label="前往'+nameOf(i+1)+'与'+nameOf(9+i)+'"><i></i></button>').join('')}</div>
       <button id="contemplate" hidden>${icon('expand')}静观</button>
       <button id="viewPair" hidden>近观胁侍</button>
       <div class="gallery-instruction"><i></i></div>
       <button id="nearest">观画${next}</button>
     </div>
     <div class="gallery-cursor" hidden></div>
   </div>
   <div id="attendantStudy" hidden>
     <div class="hud"><button id="leavePair">${back}仰观主像</button></div>
     <div class="foot" role="group" aria-label="胁侍菩萨视角">
       <button data-side="-1">西胁侍</button><button data-side="0">合观</button><button data-side="1">东胁侍</button>
     </div>
   </div>
   <div id="study" hidden>
     <div class="hud"><div class="focus-name"><span></span><small>原始图版</small></div>
       <button id="release">返回长廊${close}</button></div>
     <div class="foot">
       <button id="previous" aria-label="上一铺">${back}<span class="wide">上一铺</span></button>
       <div class="compare">
         <button id="less" class="zoom" aria-label="缩小">−</button>
         <button id="more" class="zoom" aria-label="放大">＋</button>
       </div>
       <button id="next" aria-label="下一铺"><span class="wide">下一铺</span>${next}</button>
     </div>
     <div class="hint-zoom">滚轮缩放　拖动细看</div>
   </div>
   <div class="catalog" hidden role="dialog" aria-modal="true" aria-label="十六罗汉画目">
     <div class="head"><h2>十六罗汉 · 画目</h2><button id="indexClose" aria-label="关闭画目">${close}</button></div>
     <div class="tiles"></div>
   </div>
 </section>`)
 const get=id=>document.getElementById(id)
 const hud=get('gallery'),route=get('route'),study=get('study'),curtain=get('curtain')
 const cursor=hud.querySelector('.gallery-cursor'), catalogue=hud.querySelector('.catalog')
 const canvas=renderer.domElement
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 const scene=new T.Scene(),camera=new T.Camera(60,1,.04,70)
 const clock={value:0}
 let finale,hall,openDoors,scroll,reflect,air,words,shown=false,blend=0,focus=null,closing=false,k=0,hover=null
 let zoom=1,desired=1,panX=0,panY=0,touchYaw=0,drag
 let lastIndex=-1,prevDraw=0,mouse=null,lastPos=-1,oldAngle=0,transition=1
 const orbit=circuit(), fingers=new Map()
 let roomId=0,pinch=0
 const inRoom=()=>browsing(d.dolly)
 const title=id=>stories[id-1].title
 function namePlate(id){
   study.querySelector('.focus-name span').textContent=roomId?title(id):nameOf(id)
   study.querySelector('.focus-name small').textContent=roomId?stories[id-1].wall+' · '+nameOf(id):'原始图版'
   get('release').innerHTML=(roomId?'返回圆厅':'返回长廊')+close
   study.classList.toggle('round-view',!!roomId)
   for(const [button,word] of [['previous',roomId?'向左看':'上一铺'],['next',roomId?'向右看':'下一铺']]){
     get(button).querySelector('.wide').textContent=word
     get(button).setAttribute('aria-label',word)
   }
 }
 // A voluntary detour from the final upward gaze. Leave the main scroll path intact.
 const viewPair=get('viewPair'),pairStudy=get('attendantStudy')
 let studyPair=false,pairMix=0,side=0,sideStart=0,sideGoal=0,turn=1,closeUp=0,startClose=0
 let previewPair=new URLSearchParams(location.search).get('view')==='attendants'
 function selectSide(value){
   sideStart=side;startClose=closeUp;sideGoal=value;turn=0
   for(const button of pairStudy.querySelectorAll('[data-side]')){
     button.setAttribute('aria-pressed',String(Number(button.dataset.side)===value))
   }
 }
 function visitPair(open){
   previewPair=false
   studyPair=open;pairStudy.hidden=!open
   if(open){
     wake()
     d.target=d.dolly=gaze;d.guided=false
     side=closeUp=0;selectSide(0)
     route.hidden=true
     get('leavePair').focus({preventScroll:true})
   }else{
     route.hidden=false
     viewPair.focus({preventScroll:true})
   }
 }
 viewPair.onclick=()=>visitPair(true)
 get('leavePair').onclick=()=>visitPair(false)
 for(const el of pairStudy.querySelectorAll('[data-side]'))el.onclick=()=>selectSide(+el.dataset.side)
 function framePair(dt){
   pairMix=clamp(pairMix+(studyPair?1:-1)*dt/(reduced?.01:1.28))
   if(!pairMix)return
   turn=clamp(turn+dt/(reduced?.01:1.03))
   const phase=T.math.smoothstep(turn,0,1)
   side=T.math.lerp(sideStart,sideGoal,phase)
   closeUp=T.math.lerp(startClose,Math.abs(sideGoal),phase)
   const t=T.math.smoothstep(pairMix,0,1),single=closeUp
   const lerp=T.math.lerp,aspect=camera.aspect
   const dist=lerp(10.6,5.72,single)
   const span=lerp(Math.max(5.02,7.83/aspect),Math.max(4.57,2.06/aspect),single)
   const lift=lerp(.051+.364*(1-T.math.smoothstep(aspect,.47,1.07)),.108,single)
   camera.position.x=lerp(camera.position.x,1.56*side,t)
   camera.position.y=lerp(camera.position.y,2.04,t)
   camera.position.z=lerp(camera.position.z,center+dist,t)
   camera.rotation.y=lerp(camera.rotation.y,(side>0?-.178:-.224)*side,t)
   camera.rotation.x=lerp(camera.rotation.x,lift,t)
   camera.fov=lerp(camera.fov,Math.min(104,360/Math.PI*Math.atan(span/(2*(dist-1.57)))),t)
 }
 const quiet=get('contemplate')
 let wakeTimer
 function wake(){
   clearTimeout(wakeTimer)
   hud.classList.remove('contemplating')
 }
 quiet.onclick=()=>{
   hud.classList.add('contemplating')
   clearTimeout(wakeTimer)
   wakeTimer=setTimeout(wake,3000)
 }
 for(const event of ['keydown','pointerdown','wheel'])addEventListener(event,()=>{
   if(hud.classList.contains('contemplating'))wake()
 },{capture:true,passive:true})
 const track=route.querySelector('.track')
 track.onclick=e=>{
   const target=e.target.closest('button[data-bay]')
   if(!target)return
   // Stand one bay before the chosen pair, facing along the central aisle.
   const bayIndex=Number(target.dataset.bay)
   travel(1+(threshold-1)*(bayIndex+.5)*bay/(length+.94))
 }
 const oldPos=new T.Vec3(),goal=new T.Vec3(),ray=new T.Vec3()
 function prepare(){
   if (scroll)return
   openDoors=architecture(scene,clock,caisson)
   scroll=originals(scene,clock)
   const atlas=wallScroll(clock,reduced)
   hall=rotunda(scene,clock,renderer,atlas,reduced)
   finale=ending(root,renderer,atlas,d,reduced,travel)
   air=atmosphere(scene,clock)
   words=waterWords(scene,clock,reduced,d.sound)
   lanternLight(scene,clock,bay)
   reflect=reflection(scene,renderer)
 }
 function setHover(id){
   if(hover===id)return
   hover=id
   document.body.dataset.hovered=id??'none'
   cursor.hidden=!id
   cursor.classList.toggle('round-name',!!id&&inRoom())
   cursor.textContent=id?(inRoom()?title(id):nameOf(id)):''
   canvas.style.cursor=id?'none':focus?'grab':'default'
   root.style.cursor=canvas.style.cursor
 }
 function hit(x,y){
   if(!shown||focus||roomId||finale?.active||!catalogue.hidden)return null
   ray.set(x/innerWidth*2-1,1-2*y/innerHeight,.5).unproject(camera).sub(camera.position).normalize()
   if(d.dolly>threshold)return inRoom()?orbit.hit(camera.position,ray):null
   if(Math.abs(ray.x)<.001)return null
   const side=Math.sign(ray.x)
   const distance=(halfWidth*side-camera.position.x)/ray.x
   const z=camera.position.z+ray.z*distance
   const h=camera.position.y+ray.y*distance
   if(h<base||h>base+height||z>=0||z<=-length||distance>17)return null
   const index=Math.floor(-z/bay)
   return side===1?index+1:index+9
 }
 function index(open){
   if (open&&!catalogue.querySelector('.tiles [data-art]')){
     hud.querySelector('.tiles').innerHTML=scroll.panels.map(({id})=>
       '<button data-art="'+id+'"><img alt="" src="'+wallURL(id)+'">'+nameOf(id)+'</button>').join('')
   }
   catalogue.hidden=!open
   route.inert=open
   if(open){
     d.target=d.dolly
     setHover(null)
     get('indexClose').focus({preventScroll:true})
   }
 }
 function resetDetail(){desired=1;panX=panY=0}
 function select(id){
   if(!shown||closing)return
   index(false)
   setHover(null)
   if(inRoom()){
     if(roomId)d.sound.play('leaf',id>roomId?1:-1)
     else{k=0;d.target=d.dolly;d.guided=false}
     orbit.select(id,!roomId)
     roomId=id;hall.sharpen(id)
     zoom=1;resetDetail();namePlate(id)
     document.body.dataset.view='painting'
     route.hidden=true;study.hidden=false;root.style.cursor='grab'
     return
   }
   if(focus){
     d.sound.play('leaf',id>focus.id?1:-1)
     oldPos.copy(camera.position);oldAngle=camera.rotation.y
     transition=0
   }else{
     d.target=d.dolly
     k=0
   }
   scroll.detail(id)
   focus=scroll.panels[id-1]
   resetDetail()
   document.body.dataset.view='painting'
   route.hidden=true
   study.hidden=false
   namePlate(id)
   root.style.cursor='grab'
 }
 function release(){
   if((!focus&&!roomId)||closing)return
   closing=true;study.hidden=true
   resetDetail()
   root.style.cursor=''
   document.body.dataset.view='route'
 }
 function cycle(direction){
   if(roomId&&!closing&&k===1){select(orbit.adjacent(roomId,direction));return}
   if(focus&&!closing)select(1+(focus.id-1+direction+16)%16)
 }
 function adjust(scale){
   desired=clamp(desired*scale,1,4.8)
   if(desired===1)panX=panY=0
 }
 get('release').onclick=release
 get('less').onclick=()=>adjust(1/1.45)
 get('more').onclick=()=>adjust(1.45)
 get('previous').onclick=()=>cycle(-1)
 get('next').onclick=()=>cycle(1)
 get('indexOpen').onclick=()=>d.dolly>threshold?travel(stop):index(true)
 get('indexClose').onclick=()=>index(false)
 function travel(to){
   d.guided=true
   d.target=to
   touchYaw=0
 }
 get('toHall').onclick=()=>{
   if(d.dolly>threshold){travel(4.48);return}
   d.target=.88;d.dolly=1;touchYaw=0}
 hud.querySelector('.tiles').onclick=e=>{
   const b=e.target.closest('button')
   if(b)select(+b.dataset.art)
 }
 get('nearest').onclick=()=>{
   if(d.dolly>threshold-.15){
     travel(d.dolly>=gaze-.01?endWalk:d.dolly<6.13?stop:gaze)
     return
   }
   select(hover??(touchYaw>.15?lastIndex+9:lastIndex+1))
 }
 function key(e){
   if(finale?.active)return finale.key(e)
   if(!shown)return false
   if(!catalogue.hidden){
     if(e.key==='Escape')index(false)
     return !['Tab','Enter',' '].includes(e.key)
   }
   if(studyPair){
     if(e.key==='Escape')visitPair(false)
     if(e.key==='ArrowLeft'||e.key==='ArrowRight')selectSide(clamp(sideGoal+(e.key==='ArrowLeft'?-1:1),-1,1))
     return !['Tab','Enter',' '].includes(e.key)
   }
   if(roomId||focus){
     if(e.key==='Escape')release()
     if(e.key==='ArrowLeft')cycle(-1)
     if(e.key==='ArrowRight')cycle(1)
     if(e.key==='+'||e.key==='ArrowUp')adjust(1.35)
     if(e.key==='-'||e.key==='ArrowDown')adjust(1/1.35)
     return !['Tab','Enter',' '].includes(e.key)
   }
   if(d.dolly>threshold){
     if(e.key==='Escape'){travel(4.48);return true}
     if(inRoom()){
       const look={ArrowLeft:[.32,0],ArrowRight:[-.32,0],ArrowUp:[0,.15],ArrowDown:[0,-.15]}
       if(look[e.key]){orbit.look(...look[e.key]);d.target=d.dolly;return true}
       if(e.key==='Enter' || e.key===' '){
         const id=hit(innerWidth/2,innerHeight/2)
         if(id)select(id)
         else travel(gaze)
         return true
       }
     }
     return false
   }
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
     select(e.key==='ArrowLeft'?lastIndex+9:lastIndex+1)
     return true
   }
   return false
 }
 function wheel(px){
   if(finale?.active)return finale.wheel(px)
   if(!shown)return false
   if(!catalogue.hidden){catalogue.scrollTop+=px;return true}
   if(studyPair)return true
   if(!focus&&!roomId)return false
   adjust(Math.exp(-px*.0016))
   return true
 }
 root.addEventListener('pointerdown',e=>{
   if(!shown||finale?.active||e.target.closest('button,.catalog'))return
   if(d.dolly>threshold&&!inRoom())return
   if(inRoom()){
     d.target=d.dolly;d.guided=false
     fingers.set(e.pointerId,[e.clientX,e.clientY])
     if(fingers.size>1){drag=null;pinch=spread();return}
   }
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0}
 })
 function spread(){
   const [[x,y],[a,b]]=[...fingers.values()]
   return Math.max(1,Math.hypot(x-a,y-b))
 }
 function lift(e){fingers.delete(e.pointerId);if(fingers.size<2)pinch=0}
 addEventListener('pointermove',e=>{
   if(!shown)return
   if(fingers.has(e.pointerId)){
     fingers.set(e.pointerId,[e.clientX,e.clientY])
     if(fingers.size>1){
       const next=spread()
       if(roomId&&pinch)adjust(next/pinch)
       pinch=next;return
     }
   }
   if(drag&&drag.id!==e.pointerId)return
   if(drag){
     const dx=e.clientX-drag.x,dy=e.clientY-drag.y
     if(roomId){
       const {span,x,y}=orbit.offset(camera.aspect,zoom)
       panX=clamp(panX-dx*span/innerHeight,-x,x)
       panY=clamp(panY+dy*span/innerHeight,-y,y)
     }else if(inRoom()){
       orbit.look(dx/innerWidth*3.45,dy/innerHeight*1.67)
     }else if(focus){
       panX-=dx*height/(innerHeight*.8*zoom)
       panY+=dy*height/(innerHeight*.8*zoom)
       panX=clamp(panX,-bay*.5*(1-1/zoom),bay*.5*(1-1/zoom))
       panY=clamp(panY,-height*.5*(1-1/zoom),height*.5*(1-1/zoom))
       root.style.cursor='grabbing'
     }else if(Math.abs(dx)>Math.abs(dy)){
       touchYaw=clamp(touchYaw+dx/innerWidth*1.6,-1,1)
     }
     drag.x=e.clientX;drag.y=e.clientY;drag.dx+=Math.abs(dx);drag.dy+=Math.abs(dy)
   }
   if(e.pointerType==='touch')return
   mouse=e.target.closest('button,.catalog')?null:[e.clientX,e.clientY]
   const inset=inRoom()?72:45
   cursor.style.transform='translate('+(clamp(e.clientX,inset,innerWidth-inset)-36)+'px,'+(clamp(e.clientY,45,innerHeight-inset)-36)+'px)'
 },{passive:true})
 document.addEventListener('pointerleave',()=>{mouse=null;setHover(null)})
 addEventListener('pointercancel',e=>{lift(e);drag=null})
 addEventListener('blur',()=>{fingers.clear();pinch=0;drag=null})
 addEventListener('pointerup',e=>{
   lift(e)
   if(!drag||drag.id!==e.pointerId)return
   const tap=drag.dx+drag.dy<8
   drag=null
   if(focus||roomId){
     root.style.cursor='grab'
     if(tap && k>.94 && desired===1){
       d.sound.play('return')
       release()
     }
   }else if(tap){
     const id=hit(e.clientX,e.clientY)
     if(id){
       d.sound.play('focus',e.clientX/innerWidth*2-1)
       select(id)
     }
   }
 })
 function draw(now,dt){
   const p=clamp((d.dolly-1)/(threshold-1))
   if(now-prevDraw<32 && d.dolly===lastPos && (!focus||k===1)&&!closing&&transition===1)return
   dt=Math.min(.1,(now-prevDraw)*.001);prevDraw=now;lastPos=d.dolly
   clock.value=reduced?0:now*.001
   const aspect=innerWidth/innerHeight
   const covered=finale.render(dt)
   if(studyPair&&(d.dolly<gaze-.01||finale.active))visitPair(false)
   route.hidden=!!focus||!!roomId||finale.active||studyPair
   if(finale.active&&hud.classList.contains('contemplating'))wake()
   if(covered)return
   const z=4.04-p*(length+.94)
   const idx=clamp(Math.floor((4.04-z)/bay),0,7)
   const stage=d.dolly>=gaze-.01?4:d.dolly>6.65?5:d.dolly>=6.13?3:d.dolly>threshold?2:d.dolly>threshold-.15?1:0
   viewPair.hidden=stage!==4||!hall.hasPair()
   if(previewPair&&!viewPair.hidden&&!finale.active&&d.target===gaze)visitPair(true)
   if(idx!==lastIndex||stage!==Number(route.dataset.stage)){
     lastIndex=idx
     route.dataset.stage=stage
     track.querySelectorAll('button').forEach((el,i)=>{
       el.classList.toggle('now',i===idx)
       el.setAttribute('aria-current',i===idx?'step':'false')
     })
     quiet.hidden=stage<3
     if(stage<3)wake()
     route.querySelector('.track').hidden=stage>1
     get('indexOpen').hidden=stage>1&&stage!==4
     get('indexOpen').innerHTML=stage===4?icon('eye')+'环观壁画':grid+'画目'
     get('toHall').innerHTML=back+(stage>1?'返回长廊':'回到阁内')
     get('nearest').innerHTML=[icon('eye')+'观画','步入圆厅','步入圆厅','凝聚观音','展开画卷','抬头仰望'][stage]+(stage?next:'')
     route.querySelector('.gallery-instruction').innerHTML=['<i></i>','十六罗汉 · 卷终','继续前行','拖动环顾　·　点选壁画','',''][stage]
   }
   if(stage>1)touchYaw=0
   if(focus||roomId){
     k=clamp(k+(closing?-1:1)*dt/(reduced ? .05 : closing ? 1.05 : 1.52))
     if(!k&&closing){
       closing=false;focus=null;roomId=0;route.hidden=false
       zoom=1;transition=1
     }
   }
   const mix=roomId?T.math.smoothstep(k,0,1):ease(k)
   camera.aspect=aspect
   camera.fov=aspect<1?78:61
   camera.position.set(0,1.92+.14*(1-T.math.smoothstep(p,0,.16)),z)
   const align=T.math.smoothstep(d.dolly,4.12,4.82)
   let yaw=(-d.yaw*.14+touchYaw)*(1-align)
   let pitch=.042-d.pitch*.055*(1-align)+align*.051
   if(focus){
     const {side,z}=focus
     const distance=4.45
     zoom=T.math.damp(zoom,desired,8,dt)
     const u=focus.uniforms
     const img=u.art.value.image
     const width=img?height*img.width/img.height:bay
     const framed=Math.max(height/.795,width/(.90*aspect))
     const fov=2*Math.atan(framed/(2*distance*zoom))*180/Math.PI
     const extent=1-1/zoom
     const horizontal=clamp(panX,-bay/2*extent,bay/2*extent)
     const vertical=clamp(panY,-height/2*extent,height/2*extent)
     goal.set(side*(halfWidth-distance),base+height/2+vertical,z+side*horizontal)
     transition=clamp(transition+dt/(reduced ? .05 : 1.12))
     const turn=ease(transition)
     goal.lerp(oldPos,1-turn)
     camera.position.lerp(goal,mix)
     yaw=T.math.lerp(yaw,T.math.lerp(oldAngle,-side*Math.PI/2,turn),mix)
     pitch*=1-mix
     camera.fov=T.math.lerp(camera.fov,fov,mix)
   }
   camera.rotation.set(pitch,yaw,0,'YXZ')
   // Fit each actual image without stretching its proportions on inspection.
   if(focus){
     const u=focus.uniforms
     const img=u.art.value.image
     if(img)camera.aspect/=T.math.lerp(1,(img.width/img.height)*height/bay,mix)
   }
   openDoors(T.math.smoothstep(d.dolly,4.85,5.56),d.dolly)
   hall(Math.min(gaze,d.dolly),camera,d,!!focus,roomId,mix,hover,dt)
   if(d.dolly>threshold){
     zoom=T.math.damp(zoom,desired,9,dt)
     orbit.frame(camera,d.dolly,dt,roomId?mix:0,zoom,panX,panY,reduced)
   }
   if(studyPair||pairMix>0){
     if(d.dolly>=gaze-.01&&!finale.active)framePair(dt)
     else pairMix=0
   }
   // Keep the octagon framed until the three rotating registers have aligned.
   if(aspect<.8&&!focus){
     const hold=align*(1-T.math.smoothstep(d.dolly,5.2,5.69))
     const fit=2*Math.atan(2.18/(Math.max(3.65,camera.position.z+23.43)*aspect))*180/Math.PI
     camera.fov+=Math.max(0,Math.min(108,fit)-camera.fov)*hold
   }
   camera.updateProjectionMatrix()
   camera.updateMatrixWorld()
   setHover(mouse&&!drag?hit(...mouse):null)
   scroll.tick(z,d.dolly<=threshold?hover:null,focus?.id,focus?mix:0,dt)
   air(p,mix,aspect)
   words(p,mix,aspect,camera)
   route.querySelector('.gallery-instruction').style.opacity=stage===3&&!drag?'1':(p>.094&&p<.947)||stage>=2?'0':'1'
   reflect(camera,now)
   renderer.render(scene,camera)
 }
 function render(now,dt){
   if(d.dolly>.14)prepare()
   const forward=d.dolly>=1
   if(d.fromHistory){blend=.5;d.fromHistory=false}
   if(forward||blend>0){
     blend=clamp(blend+(forward?1:-1)*dt/(reduced ? .07 : 1.2))
     if(d.direct){
       blend=1
       d.direct=false
       // The direct preview bypasses the construction counter and entrance walk.
       root.classList.add('direct-visit')
     }
     curtain.style.opacity=String(1-Math.abs(2*blend-1))
     if(shown!==(blend>=.5)){
       shown=blend>=.5
       root.classList.toggle('gallery-on',shown)
       hud.hidden=!shown
       document.body.dataset.view=shown?'route':'entrance'
       if(!shown){
         wake()
         root.classList.remove('direct-visit')
         setHover(null);touchYaw=0;mouse=null
         root.style.cursor=''
       }
     }
   }
   if(shown)draw(now,dt)
   return shown
 }
 return {key,wheel,render,get orbiting(){return shown&&inRoom()},get locked(){return studyPair||!!roomId||!!focus||!catalogue.hidden||finale?.locked},get catalog(){return !catalogue.hidden}}
}
