import {download} from './resources.js'
// All sounds are local. Keep the same mixer when WebGL scenes trade places.
import {threshold,endWalk as gaze} from './gallery/rotunda.js'

const files={
  garden:'assets/audio/garden.wav',
  courtyard:'assets/audio/courtyard.wav',corridor:'assets/audio/corridor.wav',
  sanctuary:'assets/audio/sanctuary.wav',folio:'assets/audio/folio.wav',
  year984:'assets/audio/adam-984.wav',year1753:'assets/audio/adam-1753.wav',
  year1932:'assets/audio/adam-1932.wav',year1972:'assets/audio/adam-1972.wav',
  handbell:'assets/audio/handbell.wav',chime:'assets/audio/chime.wav',bowl:'assets/audio/bowl.wav',
  gate:'assets/audio/gate.wav',scroll:'assets/audio/scroll.wav',bell:'assets/audio/bell.wav'
}
const clamp=x=>Math.max(0,Math.min(1,x))
const fade=(x,a,b)=>clamp((x-a)/(b-a))
const narration=['year984','year1753','year1932','year1972']

// Short room reflections, with a softer, longer tail for the rotunda.
function reflections(ctx,output){
  const reverb=ctx.createConvolver()
  const impulse=ctx.createBuffer(2,Math.floor(ctx.sampleRate*2.7),ctx.sampleRate)
  for(let ch=0;ch<2;ch++){
    const data=impulse.getChannelData(ch)
    let sample=0
    for(let i=Math.floor(.027*ctx.sampleRate);i<data.length;i++){
      sample=.81*sample+.19*(2*Math.random()-1)
      data[i]=sample*(1-i/data.length)**3
    }
  }
  reverb.buffer=impulse
  const wet=ctx.createGain()
  wet.gain.value=.25
  reverb.connect(wet).connect(output)
  return {reverb,wet}
}

export function soundscape(d){
  const button=document.getElementById('sound')
  const label=button.querySelector('span')
  const Audio=window.AudioContext||window.webkitAudioContext
  if(!Audio){
    button.hidden=true
    window.exhibitBoot.fail('浏览器不支持声音播放，请换用系统浏览器或查看静态图鉴')
    throw Error('Web Audio unavailable')
  }
  let ctx,master,scene,room,outside,music,voice
  let muted=!!window.exhibitBoot.muted,ready=false,paused=false,needsGesture=true
  let lastX=null,lastChapter=-1,lastIntro=-1,lastView='',lastOffset=null
  const bank={},recent=new Map(),voices=new Set(),levels=new WeakMap()
  function refresh(){
    const waiting=!muted&&(needsGesture||ctx?.state!=='running')
    const on=!muted&&!waiting
    const caption=waiting?'轻点启声':on?'关闭声音':'开启声音'
    button.toggleAttribute('data-waiting',waiting)
    button.setAttribute('aria-pressed',String(!!on))
    button.setAttribute('aria-label',caption)
    button.title=caption+' (M)'
    label.textContent=caption
  }
  function ramp(param,value,speed=.22){
    if(!param||levels.get(param)===value)return
    levels.set(param,value)
    param.setTargetAtTime(value,ctx.currentTime,speed)
  }
  function loop(name,rate=1,cutoff=0){
    if(!bank[name])return
    const source=ctx.createBufferSource(),level=ctx.createGain()
    source.buffer=bank[name]
    source.loop=true
    source.playbackRate.value=rate
    level.gain.value=0
    if(cutoff){
      const filter=ctx.createBiquadFilter()
      filter.frequency.value=cutoff
      filter.Q.value=.1
      source.connect(filter).connect(level)
    }else source.connect(level)
    level.connect(scene)
    source.start()
    source.onended=()=>level.disconnect()
    return {name,source,gain:level.gain}
  }
  function score(name,volume){
    if(music?.name!==name&&bank[name]){
      if(music){
        ramp(music.gain,0,.39)
        music.source.stop(ctx.currentTime+2.8)
      }
      music=loop(name)
    }
    ramp(music?.gain,volume,volume<.2 ? .17 : .56)
  }
  function load(){
    ctx=window.exhibitBoot?.audio||new Audio({latencyHint:'interactive'})
    needsGesture=ctx.state!=='running'&&!window.exhibitBoot.audio
    ctx.onstatechange=refresh
    master=ctx.createGain()
    master.gain.value=0
    const limiter=ctx.createDynamicsCompressor()
    limiter.threshold.value=-12
    limiter.knee.value=8
    limiter.ratio.value=5
    master.connect(limiter).connect(ctx.destination)
    scene=ctx.createGain()
    scene.connect(master)
    room=reflections(ctx,scene)
  }
  // All entry points use the same audio bank. Limit concurrent downloads
  // and decodes, and retry only the missing clip on a transient failure.
  async function preload(){
    const pending=Object.keys(files)
    async function worker(){
      while(pending.length){
        const name=pending.shift()
        for(let attempt=1;attempt<=3;attempt++){
          try{
            const bytes=await download(files[name])
            const buffer=await ctx.decodeAudioData(bytes)
            if(!buffer.length)throw Error('Empty audio buffer')
            bank[name]=buffer
            break
          }catch(error){
            if(attempt===3){
              pending.length=0
              window.exhibitBoot.fail('展览资源载入失败，请重新加载')
              throw error
            }
            await new Promise(resolve=>setTimeout(resolve,attempt*450))
          }
        }
      }
    }
    await Promise.all([worker(),worker(),worker()])
  }
  function start(){
    needsGesture=ctx.state!=='running'
    outside=loop('garden',.89,2300)?.gain
    ready=true
    refresh()
    if(!muted)ramp(master.gain,.86,.09)
  }
  function enable(){
    if(!ctx||document.hidden||muted)return
    needsGesture=false
    if(ctx.state!=='running')ctx.resume().catch(refresh)
    if(ready)ramp(master.gain,.86,.055)
    refresh()
  }
  function stopVoice(){
    if(!voice)return
    ramp(voice.gain,0,.006)
    voice.source.stop(ctx.currentTime+.035)
    voice=null
  }
  function narrate(chapter,offset){
    if(offset===null)return stopVoice()
    const buffer=bank[narration[chapter]]
    if(!buffer||offset>=buffer.duration)return stopVoice()
    const now=ctx.currentTime
    // Keep the current take through frame jitter. Re-cue only on a seek or drift.
    if(voice?.chapter===chapter&&Math.abs(now-voice.start-offset)<.22)return
    stopVoice()
    const source=ctx.createBufferSource(),level=ctx.createGain()
    source.buffer=buffer
    level.gain.value=0
    source.connect(level).connect(scene)
    source.onended=()=>level.disconnect()
    source.start(now,offset)
    ramp(level.gain,1,.009)
    voice={chapter,source,start:now-offset,gain:level.gain}
  }
  function toggle(wasOn=button.getAttribute('aria-pressed')==='true'){
    muted=wasOn
    if(muted){
      if(ready)ramp(master.gain,0,.018)
      stopVoice()
      for(const source of voices)source.stop(ctx.currentTime+.09)
    }else{
      enable()
      if(ready)strike('bowl',.27,1,0,1.6,0,master)
    }
    refresh()
  }
  function interact(e){
    if(button.contains(e.target)||muted||e.metaKey||e.altKey||e.ctrlKey)return
    if(needsGesture||ctx?.state!=='running')enable()
  }
  // A touch can unlock the AudioContext before the synthesized click. Use
  // the button state the visitor saw at contact, not the later context state.
  let press
  function remember(){
    press=button.getAttribute('aria-pressed')==='true'
    if(!press)enable()
  }
  button.addEventListener(window.PointerEvent?'pointerdown':'touchstart',remember,{passive:true})
  button.addEventListener('pointercancel',()=>{press=undefined})
  button.addEventListener('touchend',()=>{if(press===false)enable()},{passive:true})
  button.onclick=e=>{
    toggle(press)
    press=undefined
    if(e.detail)button.blur()
  }
  addEventListener('pointerdown',interact,true)
  addEventListener('touchend',interact,{capture:true,passive:true})
  addEventListener('click',interact,true)
  addEventListener('pageshow',e=>{if(e.persisted)enable()})
  // Button tones bypass the film fader so the pause control still responds.
  function touch(kind,pan=0){
    if(!ready||muted||document.hidden||ctx.state!=='running')return
    if(kind==='enter')strike('handbell',.15,.86,0,1.6,pan,master)
    else if(kind==='back')strike('bowl',.24,.84,0,1.7,pan,master)
    else if(kind==='move')strike('chime',.068,.63,0,.53,pan,master)
    else strike('chime',.14,.83,0,.88,pan,master)
  }
  addEventListener('click',e=>{
    const el=e.target.closest('button')
    if(!el||el===button||el.disabled)return
    const entry=el.matches('#enter,#nearest,#readArt,#readCurrent,.folio,.tiles button,#advance,#skipVerse,#chronicle nav button')
    const back=el.matches('#release,#toHall,#toAtlas,#toGaze,#fromStart,.film-skip,#indexClose,#replay,.sources button')
    touch(entry?'enter':back?'back':'tap',e.detail?(e.clientX/innerWidth-.5)*.54:0)
  },true)
  addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||e.ctrlKey||e.repeat)return
    if(e.key.toLowerCase()==='m'){
      e.preventDefault()
      toggle()
      return
    }
    interact(e)
    if(['Enter',' '].includes(e.key)&&e.target.closest('button'))return
    if(['Escape','r','Home'].includes(e.key))touch('back')
    if(['Enter',' ','End'].includes(e.key))touch('enter')
    if(/^(Arrow|Page)|^[+-]$/.test(e.key))touch('tap')
  },true)
  let lastGesture=-Infinity,lastTone=-Infinity,drag
  function motion(){
    const now=performance.now()
    if((now-lastGesture>180&&now-lastTone>230)||now-lastTone>940){
      touch('move')
      lastTone=now
    }
    lastGesture=now
  }
  addEventListener('wheel',e=>{
    if(!e.ctrlKey&&(e.deltaY||e.deltaX))motion()
  },{passive:true,capture:true})
  addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY]},true)
  addEventListener('pointermove',e=>{
    if(!drag||Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<12)return
    drag=[e.clientX,e.clientY]
    motion()
  },true)
  for(const event of ['pointerup','pointercancel','blur'])addEventListener(event,()=>{drag=null},true)
  document.addEventListener('visibilitychange',()=>{
    if(!ctx)return
    if(document.hidden)ctx.suspend().catch(()=>{})
    else if(!muted)enable()
  })
  try{load()}catch(error){
    window.exhibitBoot.fail('无法启动声音，请换用系统浏览器或查看静态图鉴')
    throw error
  }
  refresh()

  function strike(name,volume,rate,start=0,length=Infinity,pan=0,bus=scene,delay=0,endPan=pan){
    if(!bank[name])return
    const sound=ctx.createBufferSource(),gain=ctx.createGain(),stereo=ctx.createStereoPanner()
    sound.buffer=bank[name]
    sound.playbackRate.value=rate
    const at=ctx.currentTime+delay
    const span=Math.min(length,sound.buffer.duration-start)
    const end=at+span/rate
    stereo.pan.setValueAtTime(pan,at)
    if(endPan!==pan)stereo.pan.linearRampToValueAtTime(endPan,end)
    gain.gain.setValueAtTime(0,at)
    gain.gain.linearRampToValueAtTime(volume,at+.012)
    gain.gain.setValueAtTime(volume,end-Math.min(.24,span/rate*.32))
    gain.gain.linearRampToValueAtTime(0,end)
    sound.connect(gain).connect(stereo)
    stereo.connect(bus)
    if(bus===scene)stereo.connect(room.reverb)
    sound.start(at,start,span)
    voices.add(sound)
    sound.onended=()=>{voices.delete(sound);stereo.disconnect()}
  }
  function play(event,side=0){
    if(!ready||muted||document.hidden||ctx.state!=='running'||paused)return
    const now=ctx.currentTime
    const cooldown={bronze:9,distant:12,door:3,shut:2,unroll:1,sweep:.36,fold:.36,leaf:.24,ink:.38,reveal:1.25}[event]??.56
    if(now-(recent.get(event)??-Infinity)<cooldown)return
    recent.set(event,now)
    switch(event){
      // Follow the two banks of paintings towards the centre of the doorway.
      case 'fold':strike('scroll',.094,side<0 ? .81 : .94,.06,.64,side*.19,scene,0,side*.61);break
      case 'arrayBell':strike('handbell',.093,.89,0,1.55);break
      case 'sweep':{
        const width=Math.abs(side)
        strike('scroll',.092*width,1.26-.32*width,side<0 ? .92 : 1.05,.77,side*.68,scene,0,0)
        break
      }
      case 'hinge':strike('gate',.22,.72,0,1.20,-.21,scene,0,.09);break
      // The wooden impact is 0.29 s into this cut. It lands at 8.03 s.
      case 'latch':strike('gate',.205,.88,1.64,1.02);break
      case 'eaves':strike('chime',.082,.72,0,1.56,.21);break
      case 'horizon':strike('bell',.25,.78);break
      case 'distant':strike('bell',.14,.83);break
      case 'joint':strike('gate',.08,.85,.1,.48,.14);break
      case 'bronze':strike('bell',.24,.71);break
      case 'door':strike('gate',.24,.71,0,1.52,-.18);break
      case 'shut':strike('gate',.15,.88,1.64,.94,.12);break
      case 'screen':strike('gate',.17,.59,.67,1.95,-.25);break
      case 'timber':strike('gate',.11,.84,0,.58,-.24);strike('gate',.09,.67,.84,.55,.22,scene,.75);break
      case 'unroll':strike('scroll',d.history.active ? .06 : .125,.83);break
      case 'leaf':strike('scroll',.095,.96+Math.random()*.16,.12,.52,side*.32);break
      case 'ink':strike('scroll',.085,.75,.64,.51,side*.38);break
      case 'reveal':strike('bowl',.19,.94,0,3.2,side*.39);break
      case 'focus':touch('enter',side*.25);break
      case 'return':touch('back');break
      case 'glow':strike('handbell',.13,.68,0,1.9,side*.21);break
    }
  }
  function update(){
    if(!ready||muted||document.hidden)return
    const x=d.dolly,history=d.history.active,view=document.body.dataset.view
    if(ctx.state!=='running')return
    const chapter=history?d.history.chapter:-1
    const offset=d.history.voiceOffset
    const old=lastX,oldChapter=lastChapter,oldView=lastView
    lastX=x;lastChapter=chapter;lastView=view
    paused=history&&d.history.paused
    ramp(scene.gain,paused?0:1,.036)
    const hall=fade(x,threshold,threshold+.9)*(1-fade(x,gaze,gaze+1))
    const quiet=view==='painting'||view==='story'
    ramp(outside,view==='departure' ? .082 : (1-fade(x,.08,.74))*.06,.32)
    ramp(room.wet.gain,.16+.38*hall,.43)
    // Leave space for speech. Lift the strings slightly in the longer pauses between scenes.
    if(view==='departure')score('courtyard',.205)
    else if(history)score('courtyard',offset!==null&&offset>[7.98,7.43,7.56,8.6][chapter] ? .195 : .12)
    else if(x<1)score('courtyard',.46)
    else if(x<threshold)score('corridor',quiet ? .31 : .48)
    else if(x<gaze+.32)score('sanctuary',.44+hall*.09)
    else score('folio',quiet ? .37 : .54)
    narrate(chapter,offset)
    if(offset!==null&&lastOffset!==null&&chapter===oldChapter&&offset-lastOffset<.35){
      const crossed=t=>lastOffset<t&&offset>=t
      if(chapter===0&&crossed(4.03))play('joint')
      if(chapter===2&&crossed(3.98))play('ink',-.6)
      if(chapter===3&&crossed(8.69))play('distant')
    }
    if(!paused)lastOffset=offset
    if(old===null&&x<.08)play('distant')
    if(!history&&x===0&&d.pp<.96){
      const beat=Math.floor(d.pp*4)
      if(beat!==lastIntro){lastIntro=beat;play('ink',beat%2?1:-1)}
    }
    if(chapter!==oldChapter&&chapter>=0)play(['timber','unroll','ink','leaf'][chapter])
    if(view!==oldView&&(view==='painting'||view==='story'))play('unroll')
    if(old===null||history||Math.abs(x-old)>.4)return
    const passed=p=>old<p&&x>=p
    const reversed=p=>old>p&&x<=p
    if(passed(.11))play('door')
    if(passed(.57)||reversed(.1))play('shut')
    if(passed(threshold)||reversed(5.47))play('screen')
    if(passed(5.11)||reversed(5.26))play('joint')
    if(passed(5.26)||reversed(5.11))play('latch')
    if(passed(5.54))play('bronze')
    if(passed(7.48))play('glow')
    if(passed(gaze+.88))play('unroll')
  }
  return {play,update,start,preload}
}
