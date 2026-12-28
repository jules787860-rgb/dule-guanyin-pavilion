// Runs before the Three.js module graph, so even a failed import has a way out.
;(function(){
  var box=document.getElementById('boot'), label=document.getElementById('phase')
  var bar=document.getElementById('progress'), number=document.getElementById('percent')
  var help=document.getElementById('bootActions'), timer, failed=false
  document.body.classList.add('preparing')
  var params=new URLSearchParams(location.search), quality=params.get('quality')
  // Keep geometry selection independent of bandwidth, core count and window size.
  var phone=!!(navigator.userAgentData&&navigator.userAgentData.mobile)||
    /iPhone|iPod|Android.*Mobile|Windows Phone|IEMobile|Opera Mini/i.test(navigator.userAgent)||
    (matchMedia('(pointer: coarse)').matches&&navigator.maxTouchPoints>0&&
     Math.min(screen.width,screen.height)<720&&!/Windows NT|iPad/.test(navigator.userAgent))
  var low=phone||quality==='lite'
  params.set('quality','lite')
  document.getElementById('lightMode').href='?'+params.toString()+location.hash
  document.getElementById('lightMode').hidden=!!low
  document.getElementById('retryBoot').onclick=function(){location.reload()}
  function phase(message){
    if(failed)return
    label.textContent=message
    if(bar.getAttribute('aria-valuenow')==='100'){
      bar.removeAttribute('aria-valuenow')
      bar.firstElementChild.style.removeProperty('transform')
      number.textContent=''
    }
    clearTimeout(timer)
    timer=setTimeout(function(){help.hidden=false},12000)
  }
  function update(received,total){
    if(failed)return
    if(total>0){
      var percent=Math.min(100,Math.floor(100*received/total))
      if(bar.getAttribute('aria-valuenow')===String(percent))return
      bar.setAttribute('aria-valuenow',percent)
      bar.firstElementChild.style.transform='scaleX('+(percent/100)+')'
      number.textContent=percent+'%'
    }else{
      bar.removeAttribute('aria-valuenow')
      bar.firstElementChild.style.removeProperty('transform')
      number.textContent=received?(received/1048576).toFixed(1)+' MB':''
    }
  }
  function fail(message){
    if(failed)return
    failed=true
    clearTimeout(timer)
    label.textContent=message
    box.classList.add('error')
    box.hidden=help.hidden=false
  }
  function finish(){
    if(failed)return
    clearTimeout(timer)
    document.body.classList.remove('preparing')
    box.hidden=true
  }
  window.exhibitBoot={phase:phase,update:update,fail:fail,finish:finish,low:!!low,phone:phone}
  // Handle an explicit sound tap even while the module dependencies download.
  var sound=document.getElementById('sound')
  sound.onclick=function(){
    var Audio=window.AudioContext||window.webkitAudioContext
    if(!Audio)return
    if(sound.getAttribute('aria-pressed')==='true'){
      window.exhibitBoot.muted=true
      sound.setAttribute('aria-pressed','false')
      sound.setAttribute('aria-label','开启声音')
      sound.querySelector('span').textContent='开启声音'
      return
    }
    window.exhibitBoot.muted=false
    var ctx=window.exhibitBoot.audio||(window.exhibitBoot.audio=new Audio({latencyHint:'interactive'}))
    ctx.resume().then(function(){
      if(sound.onclick!==earlyTap)return
      sound.setAttribute('aria-pressed','true')
      sound.setAttribute('aria-label','关闭声音')
      sound.querySelector('span').textContent='关闭声音'
    }).catch(function(){})
  }
  var earlyTap=sound.onclick
  help.hidden=true
  phase('正在准备展览')
  document.getElementById('entryModule').onerror=function(){fail('展览程序载入失败，请检查网络或更换浏览器')}
})()
