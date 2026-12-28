import {flight} from './flight.js'

const ease=(x,a,b)=>{const v=Math.min(1,Math.max(0,(x-a)/(b-a)));return v*v*(3-2*v)}
// Seconds on the animation clock. Let the final bell ring over the inscription.
const cues=[
 [.62,'fold',-1],[1.26,'fold',1],[1.88,'arrayBell'],
 [2.44,'ink',-.65],[2.95,'sweep',.68],[3.61,'sweep',-.8],
 [4.26,'sweep',.9],[4.91,'sweep',-1],[5.56,'sweep',.82],
 [6.46,'hinge'],[7.70,'latch'],[8.93,'eaves'],[10.96,'horizon']
]
const verses=[
 '千年以前，有人执笔于壁。',
 '千年以后，我们与他们相遇。',
 '云仍在流，灯仍未灭。',
 '独乐寺，见天地，见众生。'
]

export function farewell(d,root,scene){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 const stage=document.createElement('section')
 stage.id='farewell'
 stage.hidden=true
 stage.setAttribute('aria-label','辞阁')
 stage.innerHTML=`
   <div class="dusk"></div>
   <button id="passDawn">跳过尾声</button>
   <div class="inscription"></div>
   <nav aria-label="展览尾声"><button id="again">重游观音阁</button><button id="returnArt">壁画图鉴</button><button id="notes">展览后记</button></nav>
   <dialog id="afterword" aria-labelledby="endNote">
    <button id="closeNote" aria-label="关闭后记">收起</button>
    <h2 id="endNote">展览后记</h2>
    <p>从卷首到卷尾，红色包裹在不同的人手中出现了两次。如今十六铺壁画又回到了观音阁。走出阁门，你还记得哪一个人的目光？</p>
    <h3>从三壁到长廊</h3>
    <p>画中人物原本分布在阁内三面墙上。为便于近看，展览将十六铺移入一条虚拟长廊。长廊尽头的藻井门取形于观音阁模型，圆厅与光相为艺术演绎。</p>
    <h3>如何读画</h3>
    <p>从一粒念珠、一折衣纹看起，再退远些，看看人物的手势与目光如何相接。点开「局部对看」，细看书影和修复图里的线条与设色。点开「全幅赏析」，再把这些细节连成一个故事。</p>
    <h3>仰望观音</h3>
    <p>圆厅中的十一面观音依照测绘剖面的尺度塑成。从莲座向上，金色微粒沿着衣褶聚拢，勾出手指、眉眼和层层宝冠。</p>
   </dialog>`
 root.append(stage)
 const $=s=>stage.querySelector(s)
 const nav=$('nav'),skip=$('#passDawn'),note=$('dialog')
 const letters=[]
 let at=11.1
 for(const line of verses){
   const p=document.createElement('p')
   p.setAttribute('aria-label',line)
   for(const character of line){
     const span=document.createElement('span')
     span.textContent=character
     span.setAttribute('aria-hidden','true')
     p.append(span)
     letters.push({span,at})
     at+=character==='，'?.26:.116
   }
   at+=.65
   $('.inscription').append(p)
 }
 const navAt=letters[letters.length-1].at+1.14
 const finish=navAt+1.2
 let elapsed=0,done=false,restart,art,atlas,loading=0
 function show(replay,cards,panels,index){
   if(!stage.hidden)return
   restart=replay
   atlas=document.querySelector('#epilogue')
   if(!reduced)art=flight(scene,cards,panels,index)
   elapsed=reduced?finish:0;done=false;loading=0
   stage.hidden=false;skip.hidden=false;nav.hidden=true
   stage.style.setProperty('--veil','0')
   for(const {span} of letters)span.style.opacity='0'
   root.classList.add('leaving')
   document.body.dataset.view='departure'
   atlas.inert=true
   if(document.fonts)document.fonts.load('32px FarewellInk',verses.join('')).catch(()=>{})
   if(!reduced)d.sound.play('leaf')
   skip.focus({preventScroll:true})
 }
 function release(){
   art?.dispose()
   art=null
 }
 function close(replay){
   release()
   if(note.open)note.close()
   stage.hidden=true
   atlas.style.removeProperty('opacity')
   atlas.style.removeProperty('visibility')
   root.classList.remove('leaving')
   atlas.inert=false
   document.body.dataset.view='atlas'
   if(replay)restart()
   else document.querySelector('#depart').focus({preventScroll:true})
 }
 skip.onclick=()=>{elapsed=finish}
 $('#returnArt').onclick=()=>close(false)
 $('#again').onclick=()=>close(true)
 $('#notes').onclick=()=>{note.showModal();note.scrollTop=0}
 $('#closeNote').onclick=()=>note.close()
 function key(e){
   if(note.open)return
   if(e.key==='Escape')close(false)
   if(e.key==='End'&&!done)skip.click()
 }
 function tick(dt){
   const last=elapsed
   if(!elapsed&&art&&!art.ready&&loading<2){loading+=dt;dt=0}
   const t=elapsed=Math.min(finish,elapsed+dt)
   if(!done){
     for(const [cue,event,side] of cues){
       if(last<cue&&t>=cue)d.sound.play(event,side)
     }
     atlas.style.opacity=1-ease(t,.12,.78)
     if(t>=.78)atlas.style.visibility='hidden'
     if(t>=6.56)release()
     stage.style.setProperty('--veil',ease(t,9.98,12.2))
     for(const {span,at} of letters){
       if(t<at)break
       if(last>at+.9&&last!==finish)continue
       const f=ease(t,at,at+.9)
       span.style.opacity=f
       span.style.transform=f===1?'none':'translateY('+((1-f)*.42)+'em)'
     }
     if(t>=navAt){
       nav.hidden=false;nav.style.opacity=ease(t,navAt,finish)
       if(skip===document.activeElement)$('#again').focus({preventScroll:true})
       skip.hidden=true
     }
     if(t>=finish){
       done=true
       if(last===finish)d.sound.play('horizon')
     }
   }
   return {time:t,door:1-ease(t,6.46,8.03),retreat:.065*ease(t,5.82,8.62)+.935*ease(t,7.36,11.56)}
 }
 return {show,tick,key,place:(...args)=>art?.place(...args),get active(){return !stage.hidden}}
}
