import {model as loadModel} from './resources.js'
import {endWalk} from './gallery/gallery.js'
import {historyFilm} from './history-film.js'
import {math} from './entrance-core.js'

// As in interlude.js, one floating playhead drives the shot, date, caption and segment bars.
const shots=[
  ['984','辽 · 统和二年','重建观音阁','木柱立起，斗栱层层托住出檐。','今天的观音阁与山门，都留自这次重建。'],
  ['1753','清 · 乾隆十八年','古寺重修','沿山门向北，穿过庭院，便是观音阁。','这一年寺院大修，阁内壁画隐入灰层之下。'],
  ['1932','民国二十一年','丈量古阁','梁思成等人来到蓟县，测绘观音阁与山门。','从阁外看是两层，重檐之间还藏着一层。'],
  ['1972','蓟县 · 观音阁','壁画重光','整修观音阁时，灰层下露出了衣纹与云气。','东、北、西三壁，十六位罗汉重回人间。']
]
const smooth=math.smoothstep
const duration=9.4
const years=shots.map(s=>s[0])
export function chronicle(renderer,model,d){
  const root=document.getElementById('muiPre')
  const node=document.createElement('section')
  node.id='chronicle'
  node.hidden=true
  node.setAttribute('aria-label','独乐寺修建史')
  node.innerHTML=`
    <div class="history-light"></div>
    <div class="history-year" aria-hidden="true"></div>
    <div class="history-copy" aria-live="polite"></div>
    <footer>
      <nav aria-label="修建史章节">${shots.map(([year,,name])=>
        '<button aria-label="'+year+'年，'+name+'">'+year+'<i></i></button>').join('')}</nav>
      <div class="film-actions">
        <button class="film-pause"></button>
        <button class="film-skip">跳过<svg viewBox="0 0 36 16" aria-hidden="true"><path d="M1 8H34L26 2M34 8L26 14"/></svg></button>
      </div>
    </footer>
    <div class="film-fade"></div>`
  root.append(node)
  const find=s=>node.querySelector(s)
  const year=find('.history-year'),copy=find('.history-copy'),veil=find('.film-fade')
  const pause=find('.film-pause'),nav=[...node.querySelectorAll('nav button')]
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const query=new URLSearchParams(location.search)
  let firstShot=query.get('scene')==='history'?Math.max(0,years.indexOf(query.get('year'))):0
  let film,active=false,armed=true,playing=true,shot=-1,t=0,target=0,elapsed=0,exit=0
  let lastTime=-1,lastW,lastH,lastFrame=0,seekUntil=0
  function playback(play){
    playing=play
    pause.textContent=play?'暂停':'继续'
    pause.classList.toggle('paused',!play)
    pause.setAttribute('aria-label',play?'暂停':'继续')
  }
  // Mobile keeps its small exterior. Only the film needs the full SKP.
  const phone=window.exhibitBoot.phone
  let detailed,loading=false,prepared=!phone,generation=0
  const prepare=()=>{
    if(!phone||loading||prepared||detailed)return
    loading=true
    const id=generation
    loadModel('history').then(full=>{
      if(id===generation)detailed=full
    }).catch(err=>{
      if(id!==generation)return
      console.warn('完整阁体下载失败，切换横剖面图',err)
      detailed=false
    }).finally(()=>{if(id===generation)loading=false})
  }
  function reset(){
    active=false
    armed=true
    node.hidden=true
    root.classList.remove('history-on')
    if(document.body.dataset.view==='history')document.body.dataset.view='entrance'
    film?.release()
    generation++;prepared=!phone;detailed=null;loading=false
  }
  function finish(to=1){
    if(exit)return
    exit=to
    elapsed=0
  }
  function start(){
    active=true
    armed=false
    d.guided=false
    d.dolly=d.target=1
    elapsed=exit=seekUntil=0
    t=target=firstShot
    firstShot=0
    shot=lastTime=-1
    playback(true)
    node.hidden=false
    document.body.dataset.view='history'
    node.style.setProperty('--show',0)
    veil.style.opacity=0
    film??=historyFilm(renderer,phone?null:model)
    if(t<1.3&&detailed!==false)prepare()
  }
  function jump(i){
    if(i>=shots.length)return finish()
    if(i<0)return finish(-1)
    seekUntil=0
    t=target=i
    playback(true)
  }
  function seek(by){
    if(exit||elapsed<.68)return
    const next=target+by*2.6
    if(next>shots.length)return finish()
    if(next<0)return finish(-1)
    seekUntil=performance.now()+170
    target=next
  }
  function key(e){
    if(e.key==='Tab'||(['Enter',' '].includes(e.key)&&e.target.matches('button')))return false
    const action={
      ArrowUp:()=>seek(-.062),ArrowDown:()=>seek(.062),
      ArrowRight:()=>jump(shot+1),ArrowLeft:()=>jump(shot-1),
      PageDown:()=>jump(shot+1),PageUp:()=>jump(shot-1),
      ' ':()=>playback(!playing),Enter:()=>playback(!playing),
      Escape:()=>finish(),Home:()=>finish(-2),End:()=>finish(2),r:d.rewind
    }[e.key]
    if(typeof action==='function'&&(!e.repeat||e.key.startsWith('Arrow')))action()
    return !!action
  }
  nav.forEach((el,i)=>el.onclick=()=>jump(i))
  find('.film-skip').onclick=()=>finish()
  pause.onclick=()=>playback(!playing)
  function caption(){
    const i=Math.min(shots.length-1,Math.floor(t)),u=t-i
    if(shot!==i){
      shot=i
      node.dataset.chapter=years[i]
      const [date,era,title,...lines]=shots[i]
      year.textContent=date
      copy.innerHTML='<small><i></i>'+era+'</small><h2>'+title+'</h2>'+
        lines.map(line=>'<p>'+line+'</p>').join('')+
        (i===2?'<div class="history-credit">观音阁横剖面图 · 梁思成绘</div>':'')
      nav.forEach((el,n)=>el.setAttribute('aria-current',n===i?'step':'false'))
    }
    const out=reduced?1:1-smooth(u,.89,1)
    year.style.opacity=out*(reduced?1:smooth(u,0,.12))
    for(const [n,el] of [...copy.children].entries()){
      const v=reduced?1:smooth(u,n*.086,.14+n*.086)
      el.style.opacity=v*out
      el.style.transform='translateY('+(1-v)*.62+'em)'
      el.style.filter=v<1?'blur('+(1-v)*5+'px)':'none'
    }
    nav.forEach((el,n)=>el.style.setProperty('--bar',Math.max(0,Math.min(1,t-n))))
  }
  function render(now,dt){
    if(!active){
      if(d.dolly<.9)armed=true
      if(armed&&!d.direct&&d.dolly>.02&&d.dolly<1&&detailed!==false)prepare()
      if(d.direct||d.target>=endWalk)armed=false
      if(!armed||d.dolly<1)return false
      start()
    }
    const delta=dt>=.1?Math.min(.3,(now-lastFrame)*.001):dt
    lastFrame=now
    elapsed+=dt
    const fade=reduced ? .06 : .46
    if(exit){
      veil.style.opacity=smooth(elapsed,0,fade)
      if(elapsed<fade)return true
      reset()
      armed=false
      if(exit>0){
        d.fromHistory=true
        d.target=exit===2?endWalk:1
      }else{
        d.dolly=.89
        d.target=exit===-2?0:.83
      }
      return false
    }
    veil.style.opacity=elapsed<fade?smooth(elapsed,0,fade):1-smooth(elapsed,fade,fade*2.55)
    if(elapsed<fade)return true
    root.classList.add('history-on')
    node.style.setProperty('--show',smooth(elapsed,fade,fade*2))
    if(!prepared&&Math.min(t,target)<1.3){
      if(detailed!==false)prepare()
      if(detailed){
        film.attach(detailed)
        detailed=null
        prepared=true
        lastTime=-1
      }else if(detailed===false){
        // A failed download must not block the rest of the exhibition.
        prepared=true
        // The film uses the section when there is no full geometry.
      }else{
        film.draw(1.5)
        if(copy.textContent!=='正在载入观音阁')copy.textContent='正在载入观音阁'
        year.textContent=''
        shot=-1
        return true
      }
    }
    // Keep the voice and the sweep of the drawing together on a slow link.
    if(film.waitingForSection&&target>=1.91&&target<3){
      if(copy.textContent!=='正在载入观音阁'){
        copy.textContent='正在载入观音阁'
        year.textContent=''
        shot=-1
      }
      film.draw(2.6)
      lastTime=-1
      return true
    }
    if(playing)target=Math.min(shots.length,target+delta/duration)
    t+=(target-t)*(1-Math.exp(-dt*9))
    if(Math.abs(t-target)<.001)t=target
    const frame=reduced?Math.floor(Math.min(t,3.99))+.78:t
    if(frame!==lastTime||lastW!==innerWidth||lastH!==innerHeight){
      film.draw(frame)
      lastTime=frame;lastW=innerWidth;lastH=innerHeight
    }
    if(playing||lastCaption!==t){caption();lastCaption=t}
    if(t>=shots.length-.002)finish()
    return true
  }
  let lastCaption=-1
  return {
    get active(){return active},get chapter(){return shot},get paused(){return !playing},
    get voiceOffset(){
      if(!active||!playing||exit||shot<0||performance.now()<seekUntil||Math.abs(target-t)>.035)return null
      return (t-shot)*duration
    },
    key,seek,render,reset
  }
}
