import {plate} from './plates.js'
import * as T from '../entrance-core.js'
import {halfWidth,base,height,bay} from './timber.js'

// Project labels from artwork coordinates, not from viewport percentages.
export function annotations(study,visit) {
 const controls=study.querySelector('.hud')
 controls.insertAdjacentHTML('beforeend','<button id="showTags" aria-pressed="true">隐去标注</button>')
 const toggle=controls.querySelector('#showTags')
 study.insertAdjacentHTML('beforeend',`
 <div id="details" hidden></div>
 <button id="detailNote" hidden title="回到整幅" aria-live="polite"><b></b><span></span><i>×</i></button>`)
 const points=study.querySelector('#details'), note=study.querySelector('#detailNote')
 let revealAt=0
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 let enabled=true,zoomed=false,active=null,art=null
 const projected=new T.Vec3()
 function clear(){
   active=null;note.hidden=true;points.hidden=true
 }
 function open(index){
   clear()
   active=index
   const [name,x,y,text]=plate(art.id).tags[index]
   note.querySelector('b').textContent=name
   note.querySelector('span').textContent=text
   note.hidden=false
   visit(x,y,2.2)
 }
 function reset(){
   clear()
   visit(50,50,1)
 }
 note.onclick=reset
 toggle.onclick=()=>{
   if(active!==null||zoomed){reset();return}
   revealAt=0
   enabled=!enabled
   toggle.setAttribute('aria-pressed',String(enabled))
   if(!enabled)points.hidden=true
 }
 function select(item){
   clear()
   revealAt=null
   art=item
   const data=plate(item.id)
   points.replaceChildren()
   for(const [i,[name,x,y]] of data.tags.entries()){
     const b=document.createElement('button')
     b.innerHTML='<i></i><span>'+name+'</span>'
     b.className='annotation '+(x<50?'left':'right')
     b.setAttribute('aria-label','细看'+name)
     b.onclick=()=>open(i)
     points.append(b)
   }
 }
 function update(camera,visible,source,zoom){
   const wide=innerWidth>850
   zoomed=zoom>1.04
   toggle.hidden=(source&&!zoomed)||!visible
   toggle.textContent=active!==null||zoomed?'看全图':enabled?'隐去标注':'显示标注'
   if(visible&&revealAt===null)revealAt=performance.now()+(reduced?0:1250)
   points.hidden=performance.now()<revealAt||!visible||!enabled||source||active!==null||zoom>1.04
   if(points.hidden)return
   const data=plate(art.id)
   for(const [i,[name,x,y]] of data.tags.entries()){
     projected.set(art.side*halfWidth,base+(1-y*.01)*height,art.z+art.side*(x*.01-.5)*bay).project(camera)
     const sx=(projected.x+1)*innerWidth*.5,sy=(1-projected.y)*innerHeight*.5
     const button=points.children[i]
     const left=x<50
     button.style.transform='translate('+sx+'px,'+sy+'px)'
     const margin=left?sx:innerWidth-sx
     const distance=wide?Math.max(38,margin-innerWidth*.235):21
     button.style.setProperty('--leader',distance+'px')
     button.classList.toggle('inward',!wide && margin<95)
   }
 }
 return {select,update,clear,reset,get active(){return active!==null}}
}
