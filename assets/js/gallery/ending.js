import {math} from '../entrance-core.js'
import {nameOf,muralURL} from './murals.js'
import {endWalk as gaze} from './rotunda.js'
import {stories} from './stories.js'
import {reader,livePlate} from './reader.js'

export const endWalk=gaze+1.52
const smooth=math.smoothstep
const wrap=n=>(n%16+16)%16
const pad=i=>String(i).padStart(2,'0')
const icon=name=>'<img class="seal" alt="" src="assets/guanyin/'+name+'.svg">'
const arrow=icon('ui-next'),back=icon('ui-back'),flower=icon('mark')
const flourish=icon('cloud-line')
export function ending(root,renderer,scroll,d,reduced,travel){
 const node=document.createElement('section')
 node.id='epilogue';node.hidden=true
 node.setAttribute('aria-label','十六罗汉壁画解读')
 node.innerHTML=`
 <div class="afterglow"></div>
 <div id="verse">
   <p>从观音像前回望，三壁连成一卷。</p>
   <p>循一只手、一缕云，走近十六位罗汉。</p>
   <p>再低下目光，看看他们身旁的众生。</p>
 </div>
 <div id="atlas">
   <div class="pigment"></div>
   <header class="atlas-heading"><div>独乐寺观音阁</div><h2>十六罗汉图</h2></header>
   <div class="shelf" aria-label="选择壁画"></div>
   <div class="atlas-legend">
    <div id="plateName" aria-live="polite"></div>
    <div class="choose"><button class="prev" aria-label="上一铺">${back}</button>
      <button id="readCurrent"><span></span><strong></strong></button>
      <button class="next" aria-label="下一铺">${arrow}</button></div>
    <button id="readArt">${flower}入画解读</button>
   </div>
   <nav class="scrub" aria-label="画卷位置"><span>01</span><div></div><span>16</span></nav>
 </div>
 <div class="atlas-nav"><button id="toGaze">${back}返回圆厅</button>
 <button id="skipVerse">展开画卷${arrow}</button><button id="depart" hidden>辞阁</button></div>
 <article id="reading" hidden>
   <div class="dust"></div>
   <div class="spot-map"></div>
   <div class="dust-guide" aria-hidden="true"><i></i>拖动画笔，拂尘显色</div>
   <div class="chapter-heading"><small></small><h2></h2><p></p>${flourish}</div>
   <aside class="commentary">
     <div class="script">
       <div class="chapter-name"></div>
       <div class="manuscript" aria-live="polite">
         <h3></h3><div class="ink-line">${flourish}</div><p></p>
       </div>
       <div class="chapter-actions">
         <nav class="passages" aria-label="选择画中细节"></nav>
         <button id="advance"></button>
       </div>
     </div>
   </aside>
   <header class="read-nav">
     <button id="toAtlas">${back}返回画卷</button>
     <div><button id="overview"></button><button id="book"></button></div>
   </header>
   <footer>
     <span class="version">AI 修复图</span><button id="clearDust" hidden>清除显色</button>
     <button id="inspect">局部对看</button><button id="quiz">画中一问</button><button id="reference">全幅赏析</button>
   </footer>
   <dialog class="sources" aria-labelledby="panel-title">
     <button id="dismiss" aria-label="回到画中">${icon('ui-close')}</button>
     <div class="panel-id"></div>
     <h3 id="panel-title"></h3>
     <div class="evidence" hidden>
       <p></p>
     </div>
     <div class="pair" hidden>
       <div class="lenses"><figure><canvas width="640" height="460"></canvas><figcaption>书影原图</figcaption></figure>
       <figure><canvas width="640" height="460"></canvas><figcaption>AI 修复图</figcaption></figure></div>
       <button id="lens" aria-pressed="false"></button><p role="status"></p>
     </div>
     <div class="riddle" hidden>
       <p></p><div><button></button><button></button></div>
       <p class="reply" role="status"></p><button id="clue" hidden>去画中找线索</button>
     </div>
     <button id="resume">回到画中${arrow}</button>
   </dialog>
 </article>`
 root.append(node)
 const $=s=>node.querySelector(s)
 const atlas=$('#atlas'),shelf=$('.shelf'),nav=$('.atlas-nav'),chapter=$('#reading'),verse=$('#verse')
 const scrim=$('.afterglow'),sources=$('.sources')
 const preview=livePlate(renderer,scroll,reduced)
 const {draw:paint,wipe}=reader(renderer,scroll,reduced)
 const data={number:1,step:0,original:false,whole:false,zoom:false,age:0}
 const args=new URLSearchParams(location.search)
 const initial=args.get('scene')==='scroll'?Number(args.get('plate')):0
 let depart=args.get('scene')==='departure'
 let direct=Number.isInteger(initial)&&initial>=1&&initial<=16&&args.get('read')==='1'
 let pos=Number.isInteger(initial)&&initial>=1&&initial<=16?initial-1:0,target=pos,index=-1,reading=false,browsing=false,loaded=false
 let lastLayout=null
 let drag=null,ignoreUntil=0,request=0,delta=0,lastWheel=0,lastStep=0
 const cards=[],marks=[],spots=[],steps=[]
 const setTarget=i=>{target=i}
 function select(i){setTarget(target+wrap(i-target+8)-8)}
 function load(){
   if(loaded)return
   loaded=true
   for(const [i,{title}] of stories.entries()){
     const name=nameOf(i+1)+' · '+title
     const card=document.createElement('button')
     card.className='folio'
     card.setAttribute('aria-label','入画解读 '+name)
     card.innerHTML='<img draggable="false" alt="" src="'+muralURL(i+1,'thumb/')+'"><i></i>'
     card.onclick=()=>enter(i)
     shelf.append(card);cards.push(card)
     const mark=document.createElement('button')
     mark.setAttribute('aria-label',name)
     mark.onclick=()=>select(i);mark.title=name
     $('.scrub div').append(mark);marks.push(mark)
   }
 }
 // Adapted from works-cat.js. Keep the perspective, nonlinear yaw, foreshortening
 // and interpolated placement of the Monet stack, folding its ends into a loop.
 function layout(dt){
   load()
   pos=reduced?target:math.damp(pos,target,7.4,dt)
   if(Math.abs(pos-target)<.001)pos=target
   const W=innerWidth,H=innerHeight
   const layoutKey=[pos,W,H].join('/')
   if(lastLayout===layoutKey)return
   lastLayout=layoutKey
   const width=Math.min(W*.55,H*.353),height=width*1.385
   const yaw=x=>Math.min(72,Math.min(x,1)*50+Math.max(0,x-1)*3)
   const depth=x=>-width*(Math.min(x,1)*.5+Math.max(0,x-1)*.2)
   const scale=x=>1150/(1150-depth(x))
   const half=x=>.5*width*Math.cos(yaw(x)*Math.PI/180)*scale(x)
   const offsets=[0]
   for(let i=1;i<=8;i++)offsets[i]=offsets[i-1]+(half(i-1)+half(i))*(i===1?1:.56)+(i===1?.096:0)*width
   const anchor=n=>Math.sign(n)*offsets[Math.abs(n)]
   const active=wrap(Math.round(pos))
   if(active!==index){
     if(index>=0&&browsing&&!reading)d.sound.play('leaf',wrap(active-index)<8?1:-1)
     index=active
     scroll.sharpen(index+1)
     for(const i of [wrap(index-1),index,wrap(index+1)]){
       cards[i].querySelector('img').src=muralURL(i+1)
     }
     $('#readCurrent span').textContent=nameOf(index+1)
     $('#readCurrent strong').textContent=stories[index].title
     $('#plateName').textContent=stories[index].wall+'　·　'+stories[index].name+'尊者' 
     $('.pigment').style.backgroundImage='url("'+muralURL(index+1,'thumb/')+'")'
   }
   for(const [i,card] of cards.entries()){
     const diff=wrap(i-pos+8)-8,k=Math.floor(diff),a=Math.abs(diff)
     const x=math.lerp(anchor(k),anchor(k+1),smooth(diff-k,0,1))
     const z=depth(a)
     card.hidden=a>=6.2
     const selected=index===i
     marks[i].setAttribute('aria-current',String(selected))
     card.tabIndex=selected?0:-1
     if(card.hidden)continue
     card.style.width=width+'px';card.style.height=height+'px'
     card.style.transform='translate3d('+x+'px,0,'+z+'px) translate(-50%,-50%) rotateY('+(-Math.sign(diff)*yaw(a))+'deg)'
     card.style.opacity=1-smooth(a,4.7,6.2)
     card.style.zIndex=String(1000-Math.round(a*100))
     card.style.setProperty('--shade',Math.min(.84,Math.max(0,a-.24)*.29))
     card.toggleAttribute('data-center',selected)
   }
 }
 function sync(){
   const {number,step,original,whole,zoom}=data
   if(!original)clear()
   const {title,scenes,wall,name,intro}=stories[number-1]
   const point=scenes[step]
   chapter.classList.toggle('whole',whole)
   chapter.classList.toggle('reverse',point.ai[0]>=66&&!whole)
   chapter.classList.toggle('close-up',zoom)
   chapter.classList.toggle('raw',original)
   $('.chapter-name').textContent=nameOf(number)+'　·　'+title+(original?'　/　书影':'')
   $('.chapter-heading small').textContent=wall+'　·　'+nameOf(number)+'　'+name+'尊者'
   $('.chapter-heading h2').textContent=title
   $('.chapter-heading p').textContent=intro
   $('.manuscript h3').textContent=point.label
   $('.manuscript p').textContent=original?point.raw:point.text
   $('.version').textContent=original?(innerWidth<620?'书影 · 拂尘':'书影原图 · 拖动拂尘显色'):'AI 修复图'
   $('#overview').innerHTML=icon('ui-expand')+(whole?'继续解读':'看全幅')
   $('#book').innerHTML=icon('ui-book')+(original?'查看修复图':'查看原图')
   $('#advance').innerHTML=(step<2?'继续读画':number===16?'辞阁':'下一铺')+arrow
   $('#inspect').hidden=whole
   $('#clearDust').setAttribute('aria-label','清除显色')
   $('#quiz').classList.toggle('invited',step===2)
   $('.commentary').inert=whole
   for(let i=0;i<3;i++){
     for(const b of [spots[i],steps[i]]){
       b.setAttribute('aria-current',String(i===step))
       b.setAttribute('aria-label',scenes[i].label+(b===spots[i]&&!whole&&i===step?(zoom?'，还原':'，放大'):''))
       b.dataset.label=b===spots[i]&&i===step&&!whole?(zoom?'还原局部':'放大细节'):scenes[i].label
     }
   }
 }
 function clear(){
   wipe.reset()
   $('#clearDust').hidden=true
   $('.version').textContent=innerWidth<620?'书影 · 拂尘':'书影原图 · 拖动拂尘显色'
 }
 $('#clearDust').onclick=clear
 function begin(){
   request++
   if(sources.open)sources.close()
   data.original=data.whole=data.zoom=false
   data.step=0;data.age=reduced?4:0
   chapter.classList.toggle('opening',!reduced)
   sync()
 }
 function enter(i){
   if(!browsing||reading)return
   if(!reduced){
     // Carry the selected plate across the cut into the three-dimensional scene.
     const card=cards[i],r=card.getBoundingClientRect()
     const leaf=card.querySelector('img').cloneNode()
     leaf.className='fly-in'
     Object.assign(leaf.style,{left:r.x+'px',top:r.y+'px',width:r.width+'px',height:r.height+'px'})
     node.append(leaf)
     const distance=innerWidth*.5-r.x-r.width/2
     const anim=leaf.animate([
       {transform:'translateX(0) scale(1)',opacity:1},
       {transform:'translateX('+distance+'px) scale(1.32)',opacity:.84,offset:.43},
       {transform:'translateX('+distance+'px) scale(3.2)',opacity:0}
     ],{duration:865,easing:'cubic-bezier(.35,.06,.28,1)'})
     anim.onfinish=()=>leaf.remove()
   }
   scroll.sharpen(i+1)
   reading=true;data.number=i+1
   select(i);pos=target
   atlas.hidden=nav.hidden=true;chapter.hidden=false
   begin()
   document.body.dataset.view='story'
   $('#toAtlas').focus({preventScroll:true})
 }
 function exit(){
   reading=false;request++;wipe.reset();drag=null
   chapter.hidden=true
   atlas.hidden=nav.hidden=false
   layout(0)
   document.body.dataset.view='atlas'
   $('#readCurrent').focus({preventScroll:true})
 }
 function jump(i){
   d.sound.play('ink',i>data.step?1:-1)
   if(!data.original)request++
   data.age=4;data.whole=data.zoom=false
   if(data.original)clear()
   if(i<0||i>2){
     data.number=wrap(data.number-1+(i<0?-1:1))+1
     select(data.number-1);pos=target
     begin()
     if(i<0)data.step=2
   }else data.step=i
   if(!reduced)$('.manuscript').animate([{opacity:0,transform:'translateY(18px)'},{opacity:1,transform:'none'}],{duration:720,easing:'ease-out'})
   sync()
 }
 for(let i=0;i<3;i++){
   const spot=document.createElement('button'),step=document.createElement('button')
   spot.innerHTML='<i class="lead"></i>'+flower;step.innerHTML='<i></i>'+pad(i+1)
   spot.onclick=()=>{
     if(data.whole||i!==data.step)jump(i)
     else{data.zoom=!data.zoom;sync()}
   }
   step.onclick=()=>jump(i)
   $('.passages').append(step);steps.push(step)
   $('.spot-map').append(spot);spots.push(spot)
 }
 $('#book').onclick=async()=>{
   d.sound.play('leaf')
   const token=++request
   if(data.original){data.original=false;sync();return}
   $('#book').textContent='载入中…'
   try{
     await scroll.original(data.number)
     if(token===request){
       data.original=true;data.age=4;sync()
       if(!reduced)$('.dust-guide').animate([{opacity:0},{opacity:1,offset:.15},{opacity:1,offset:.74},{opacity:0}],{duration:2800})
     }
   }catch{if(token===request)$('#book').textContent='重试原图'}
 }
 $('#advance').onclick=()=>{
   if(data.number===16&&data.step===2){exit();departGallery();return}
   jump(data.step+1)
 }
 $('#overview').onclick=()=>{if(data.original)clear();data.whole=!data.whole;data.zoom=false;data.age=4;sync()}
 // Each pair is centred independently. These are views of the existing textures.
 const pair=$('.pair'),evidence=$('.evidence'),riddle=$('.riddle')
 // Keep long references scrollable in landscape without moving the stage.
 sources.addEventListener('touchmove',event=>event.stopPropagation(),{passive:true})
 function inspect(img,point,canvas,zoom){
   const width=img.width*(zoom?.18:.355),height=width*canvas.height/canvas.width
   const x=math.clamp(point[0]*img.width/100-width/2,0,img.width-width)
   const y=math.clamp(point[1]*img.height/100-height/2,0,img.height-height)
   canvas.getContext('2d').drawImage(img,x,y,width,height,0,0,canvas.width,canvas.height)
 }
 function panel(part){
   const item=stories[data.number-1],point=item.scenes[data.step]
   data.age=4
   drag=null
   for(const el of [pair,evidence,riddle])el.hidden=el!==part
   $('.panel-id').textContent=item.wall+'　·　'+nameOf(data.number)+'　'+item.title
   $('#panel-title').textContent=part===pair?point.label:part===riddle?'画中一问':'全幅赏析'
   if(part===evidence){
     $('.evidence p').textContent=item.note
   }else if(part===riddle){
     const {question,choices,answer,clue}=item.quiz
     $('#clue').hidden=true
     $('#clue').onclick=()=>{sources.close();data.original=false;jump(clue)}
     $('.riddle p').textContent=question
     $('.reply').textContent=''
     riddle.querySelectorAll(':scope > div > button').forEach((button,i)=>{
       button.textContent=choices[i]
       button.removeAttribute('aria-pressed')
       button.onclick=()=>{
         const hit=answer===i
         d.sound.play(hit?'reveal':'leaf')
         for(const b of riddle.querySelectorAll(':scope > div > button'))b.setAttribute('aria-pressed',String(b===button))
         riddle.dataset.correct=String(hit)
         $('.reply').textContent=hit?'答对了。'+item.quiz.response:'再看看「'+item.scenes[clue].label+'」里的细节。'
         $('#clue').hidden=false
         $('#clue').textContent=hit?'细看「'+item.scenes[clue].label+'」':'去画中找线索'
       }
     })
   }
   sources.showModal()
   $('#dismiss').focus({preventScroll:true})
   sources.scrollTop=0
 }
 $('#inspect').onclick=async()=>{
   if(!data.original)$('#book').innerHTML=icon('ui-book')+'查看原图'
   panel(pair)
   const token=++request,point=stories[data.number-1].scenes[data.step]
   const u=scroll.panels[data.number-1].uniforms
   $('.lenses').style.visibility='hidden'
   $('#lens').hidden=true
   $('.pair p').textContent='正在展开图版…'
   try{
     await Promise.all([scroll.original(data.number),scroll.sharpen(data.number)])
     if(token!==request||!sources.open)return
     const panes=pair.querySelectorAll('canvas')
     const lens=$('#lens')
     lens.hidden=false
     function show(zoom){
       inspect(u.original.value.image,point.source,panes[0],zoom)
       inspect(u.selfMap.value.image,point.ai,panes[1],zoom)
       lens.setAttribute('aria-pressed',String(zoom))
       lens.textContent=zoom?'还原比例':'同步放大'
       if(!reduced)for(const pane of panes)pane.animate([{opacity:.55},{opacity:1}],{duration:310})
     }
     lens.onclick=()=>show(lens.getAttribute('aria-pressed')!=='true')
     show(false)
     $('.lenses').style.visibility='visible'
     $('.pair p').textContent=point.raw
   }catch{if(token===request)$('.pair p').textContent='图版未能载入，请关闭后重试。'}
 }
 $('#reference').onclick=()=>panel(evidence)
 $('#quiz').onclick=()=>panel(riddle)
 $('#dismiss').onclick=$('#resume').onclick=()=>sources.close()
 sources.onclick=e=>{
   if(e.target!==sources)return
   const r=sources.getBoundingClientRect()
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)sources.close()
 }
 $('#toAtlas').onclick=exit
 $('#toGaze').onclick=()=>travel(gaze)
 $('#skipVerse').onclick=()=>travel(endWalk)
 $('#depart').onclick=departGallery
 function departGallery(){
   drag=null
   d.farewell.show(replay,cards,scroll.panels,index)
 }
 function replay(){
   node.hidden=true;browsing=false
   target=pos=0;lastLayout=null
   d.rewind()
 }
 $('.prev').onclick=()=>setTarget(target-1)
 $('.next').onclick=()=>setTarget(target+1)
 $('#readCurrent').onclick=$('#readArt').onclick=()=>enter(index)
 function navigate(dir){
   if(reading){
     if(sources.open)return
     if(data.whole){data.number=wrap(data.number-1+dir)+1;select(data.number-1);pos=target;begin();data.whole=true;data.age=4;sync()}
     else jump(data.step+dir)
   }else setTarget(target+dir)
 }
 function wheel(px){
   if(!browsing)return false
   if(sources.open){sources.scrollTop+=px;return true}
   const now=performance.now()
   if(now-lastWheel>190||Math.sign(px)!==Math.sign(delta))delta=0
   lastWheel=now
   if(now-lastStep<(reading?850:255))return true
   delta+=px
   if(Math.abs(delta)>=(reading?76:48)){
     if(!reading&&target===0&&delta<0)travel(gaze)
     else navigate(Math.sign(delta))
     delta=0;lastStep=now
   }
   return true
 }
 function key(e){
   if(node.hidden)return false
   if(e.key==='Escape'){
     if(sources.open)sources.close()
     else if(reading){
       if(data.whole||data.zoom){data.whole=data.zoom=false;sync()}
       else exit()
     }else travel(gaze)
     return true
   }
   if(sources.open)return false
   if(!browsing)return false
   if(['ArrowRight','ArrowDown','PageDown'].includes(e.key)){navigate(1);return true}
   if(['ArrowLeft','ArrowUp','PageUp'].includes(e.key)){navigate(-1);return true}
   if((e.key==='Enter'||e.key===' ')&&!e.target.closest('button')){
     if(reading)$('#advance').click();else enter(index)
     return true
   }
   if(!reading&&['Home','End'].includes(e.key)){select(e.key==='Home'?0:15);return true}
   return false
 }
 node.addEventListener('pointerdown',e=>{
   if(!browsing||sources.open||e.button!==0)return
   if(e.target.closest('button:not(.folio):not(.scrub button)'))return
   if(reading&&data.original&&!e.target.closest('.commentary,.sources')){
     if(wipe.stroke(e,true)){
       $('.dust-guide').getAnimations().forEach(a=>a.cancel())
       d.sound.play('ink',e.clientX/innerWidth*2-1)
       drag={brush:true}
       node.setPointerCapture(e.pointerId)
       $('#clearDust').hidden=false
       $('.version').textContent=innerWidth<620?'叠合':'书影与 AI 修复图叠合'
     }
     return
   }
   drag={x:e.clientX,y:e.clientY,from:target,scrub:!!e.target.closest('.scrub'),slid:false}
 })
 node.addEventListener('pointermove',e=>{
   if(!drag)return
   if(drag.brush){wipe.stroke(e,false);return}
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y
   if(Math.hypot(dx,dy)<8&&!drag.slid)return
   drag.slid=true
   node.setPointerCapture(e.pointerId)
   if(reading)return
   if(drag.scrub){
     const rect=$('.scrub div').getBoundingClientRect()
     select(Math.min(15,Math.max(0,Math.floor(16*(e.clientX-rect.left)/rect.width))))
   }else{
     const move=Math.abs(dx)>Math.abs(dy)?-dx:-dy
     target=drag.from+Math.round(move/Math.min(160,innerWidth*.25))
   }
 })
 node.addEventListener('pointerup',e=>{
   if(drag?.slid&&!drag.brush){
     ignoreUntil=performance.now()+200
     const dx=e.clientX-drag.x,dy=e.clientY-drag.y
     const dist=Math.abs(dx)>Math.abs(dy)?dx:dy
     if(Math.abs(dist)>34){
       if(reading)navigate(-Math.sign(dist))
       else if(!drag.scrub&&target===drag.from)navigate(-Math.sign(dist))
     }
   }
   drag=null
 })
 node.addEventListener('pointercancel',()=>drag=null)
 node.addEventListener('click',e=>{if(performance.now()<ignoreUntil){e.preventDefault();e.stopPropagation()}},true)
 function render(dt){
   const progress=(d.dolly-gaze)/(endWalk-gaze)
   if(progress<=0){
     if(!node.hidden){node.hidden=true;browsing=false;document.body.dataset.view='route'}
     return false
   }
   node.hidden=false
   const show=smooth(progress,.58,1)
   if(!reading){
     browsing=progress>.887
     if(browsing&&d.target>=d.dolly)d.target=endWalk
     document.body.dataset.view=browsing?'atlas':'verse'
     atlas.inert=!browsing
     $('#skipVerse').hidden=browsing
     $('#depart').hidden=!browsing
     scrim.style.opacity=smooth(progress,0,.67)
     nav.style.opacity=smooth(progress,0,.20)
     verse.hidden=progress>.84
     if(!verse.hidden)Array.from(verse.children).forEach((p,i)=>{
       const rise=smooth(progress,.02+i*.118,.27+i*.118)
       const fall=smooth(progress,.49+i*.05,.716+i*.05)
       p.style.opacity=rise*(1-fall)
       p.style.transform='translateY('+(reduced?0:((1-rise)*19-fall*14))+'vh)'
     })
     atlas.style.opacity=show
     atlas.style.transform='translateY('+(reduced?0:(1-show)*23)+'vh)'
     if(show>0)layout(dt)
     if(browsing&&Math.abs(pos-target)<.52)preview(cards[index],index+1,d)
     if(browsing&&depart){depart=false;departGallery()}
     if(browsing&&direct){direct=false;enter(index)}
   }else{
     data.age+=dt
     chapter.classList.toggle('opening',data.age<1.68)
     paint(data,dt,d,spots)
   }
   scrim.hidden=reading
   return reading||progress>=.67
 }
 return {wheel,key,render,get active(){return !node.hidden},get locked(){return browsing}}
}
