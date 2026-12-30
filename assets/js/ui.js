import {endWalk} from './gallery/gallery.js'
// Adapted from the Monet entrance counter and preloader in ui.monet.js.
const root = document.getElementById('muiPre')
const hero = root.querySelector('.mui-hero')
const replay = document.getElementById('replay')
const digits = document.getElementById('muiLoadNum')
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp = x => Math.max(0, Math.min(1, x))
const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x))
const years = [2026, 1926, 1724, 1534, 1368, 1271, 1100, 984]
digits.innerHTML = '<span class="mui-load__d mui-load__d--s">' +
  '<span class="mui-col"><span class="mui-strip"></span></span>'.repeat(4) + '</span>'
const strips = [...digits.querySelectorAll('.mui-strip')]

function showYear(value, instant = false) {
  const year = String(value).padStart(4, ' ')
  digits.classList.toggle('short', value < 1000)
  strips.forEach((s,index) => {
    const next = year[index], prev = s.dataset.value
    if (prev === next) return
    s.dataset.value = next
    s.parentElement.classList.toggle('is-empty', next === ' ')
    s._a?.cancel()
    const finish = () => {
      s.innerHTML = '<i>'+next+'</i>'
      s._a?.cancel()
      s._a = null
    }
    if (!prev || instant || reduced) return finish()
    s.innerHTML = '<i>'+prev+'</i><i>'+next+'</i>'
    s._a = s.animate([{transform:'translateY(0)'},{transform:'translateY(-1.4em)'}],
      {duration:800,easing:'cubic-bezier(.55,0,.2,1)',fill:'forwards'})
    s._a.onfinish = finish
  })
}
showYear(2026, true)

export function entranceUI() {
  const d = {ready:false, pp:0, dolly:0, target:0, yaw:0, pitch:0, ty:0, tp:0}
  let time = 0, done = false, auto = null, startY, startX, active = false, lastWalk = -1
  const scene=new URLSearchParams(location.search).get('scene')
  const preview={history:1,gallery:1,hall:4.84,guanyin:6.32,ending:endWalk-1.52,scroll:endWalk,departure:endWalk}[scene]
  d.direct=typeof preview==='number'||location.hash==='#gallery'
  addEventListener('hashchange',()=>{
    if(!d.gallery?.locked && location.hash==='#gallery'){auto=null;d.history?.reset();d.direct=true}
  })
  let last = performance.now(), count = 0, lastStep = 0, load = 0
  function rewind() {
    auto = null
    d.history?.reset()
    d.guided = false
    root.classList.remove('is-done','mui-show-ui')
    hero.inert = true
    replay.hidden = true
    lastWalk = -1
    time = count = load = lastStep = d.target = d.dolly = d.pp = 0
    active = done = false
    showYear(2026, true)
  }
  function finishIntro() {
    load = d.pp = 1
    showYear(984, true)
    root.classList.add('is-done','mui-show-ui')
    active = done = true
    hero.inert = false
  }
  function move(by) {
    if(d.history?.active)return d.history.seek(by)
    if (!d.ready || d.gallery.locked) return
    if (!done) {
      if (by > 0) finishIntro()
      return
    }
    auto = null
    if(d.guided){
      d.guided=false
      d.target=d.dolly
    }
    const next=Math.min(endWalk,Math.max(0,d.target+by))
    // Catch a long swipe at the viewing position. A fresh wheel gesture can continue.
    d.target=by>0&&by<1&&d.dolly<6.13&&next>6.32?6.32:next
  }
  function enter() {
    if (!d.ready || d.gallery.locked) return
    if (!done) return finishIntro()
    if(d.dolly>=1){move(.19);return}
    if (auto) { auto = null; d.target = d.dolly; return }
    auto = {at:performance.now(), from:d.dolly}
  }
  addEventListener('wheel', event => {
    if(d.farewell?.active)return
    if (event.ctrlKey || !(event.deltaY||event.deltaX)) return
    event.preventDefault()
    const px = (d.gallery?.locked&&Math.abs(event.deltaX)>Math.abs(event.deltaY)?event.deltaX:event.deltaY) * (event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? innerHeight : 1)
    if(!d.history?.active&&d.gallery?.wheel(px))return
    move(Math.sign(px) * Math.min(180, Math.abs(px)) / 1900)
  }, {passive:false})
  addEventListener('touchstart', e => {startX=e.touches[0].clientX;startY=e.touches[0].clientY}, {passive:true})
  addEventListener('touchmove', e => {
    if(d.farewell?.active)return
    if (d.gallery?.catalog || e.touches.length !== 1) return
    e.preventDefault()
    const {clientX:x,clientY:y}=e.touches[0]
    const turn=d.gallery?.orbiting
    startX=x
    if(turn){startY=y;return}
    if (Math.abs(y-startY) < 2) return
    move((startY-y) / (innerHeight*1.45))
    startY = y
  }, {passive:false})
  addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    if(d.farewell?.active){d.farewell.key(e);return}
    if(e.target.id==='sound'&&(e.key===' '||e.key==='Enter'))return
    if(d.history?.active){
      if(d.history.key(e))e.preventDefault()
      return
    }
    if (e.target.matches('button') && (e.key === 'Enter' || e.key === ' ')) return
    if(d.gallery?.key(e)){e.preventDefault();return}
    if(d.gallery?.locked)return
    const fn = {ArrowDown:()=>move(.06), ArrowUp:()=>move(-.06),
      PageDown:()=>move(.18),PageUp:()=>move(-.18),Enter:enter,' ':enter,
      Home:()=>move(-endWalk), End:()=>move(endWalk), Escape:()=>move(-endWalk), r:rewind}[e.key]
    if (typeof fn === 'function' && (!e.repeat || e.key.startsWith('Arrow'))) { e.preventDefault(); fn() }
  })
  addEventListener('pointermove', e=>{
    if (e.pointerType === 'touch' || reduced) return
    d.ty = e.clientX / innerWidth * 2 - 1
    d.tp = e.clientY / innerHeight * 2 - 1
  }, {passive:true})
  document.getElementById('enter').onclick = enter
  replay.onclick = rewind
  d.enter = enter
  d.rewind = rewind
  d.tick = now => {
    const dt = Math.max(0,Math.min(.1,(now-last)/1000))
    last = now
    if (!d.ready || document.hidden) return 0
    if(d.farewell.active||d.history.active)return dt
    if(d.direct){
      finishIntro();d.dolly=d.target=location.hash==='#gallery'?1:preview||1
      if(scene==='history'&&location.hash!=='#gallery')d.direct=false
    }
    const follow = 1-Math.exp(-dt*3)
    d.yaw += (d.ty-d.yaw)*follow
    d.pitch += (d.tp-d.pitch)*follow
    time += dt * 1000
    if (!active) {
      if (reduced) finishIntro()
      else {
        // Same eight counter beats, 800 ms strip animation and damped geometry progress.
        load += (clamp(time/6500)-load)*(1-Math.exp(-dt*5))
        d.pp += (load-d.pp)*(1-Math.exp(-dt*1.6))
        if (count < 7 && load >= [0,.12,.27,.41,.58,.73,.89,.995][count+1] && time-lastStep >= 825) {
          showYear(years[++count])
          lastStep = time
        }
        if (count === 7 && time-lastStep >= 1250) {
          done = true
          root.classList.add('is-done')
          if (time-lastStep >= 2070 || d.target > 0) {
            root.classList.add('mui-show-ui')
            active = true
          }
        }
      }
    } else d.pp = 1
    if (auto) {
      d.target = d.dolly = clamp(auto.from+(now-auto.at)/(reduced ? 800 : 5600))
      if (d.dolly >= 1) auto = null
    } else {
      const delta=(d.target-d.dolly)*(1-Math.exp(-dt*6.4))
      // Let the mural grains travel for longer, ramping in and out of the
      // slower section without a speed change at either end of the room.
      const gathering=smooth((d.dolly-6.62)/.3)*(1-smooth((d.dolly-7.9)/.31))
      const limit=dt*(reduced?3:.47-.107*gathering)
      d.dolly += Math.max(-limit, Math.min(limit,delta))
      if (Math.abs(d.target-d.dolly) < .0003) {
        d.dolly = d.target
        d.guided=false
      }
    }
    const p = Math.min(1,d.dolly)
    if (lastWalk !== p || hero.inert !== (!active || p>.11)) {
      lastWalk = p
      hero.inert = !active || p>.11
      root.style.setProperty('--ui',1-smooth(p/.14))
      root.style.setProperty('--walk',smooth(p))
      replay.hidden = true
    }
    root.style.setProperty('--p',d.pp.toFixed(4))
    window.__houseDolly = p
    return dt
  }
  return d
}
