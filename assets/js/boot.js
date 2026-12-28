// Runs before the Three.js module graph, so even a failed import has a way out.
;(function(){
  var box=document.getElementById('boot'), label=document.getElementById('phase')
  var bar=document.getElementById('progress'), number=document.getElementById('percent')
  var help=document.getElementById('bootActions'), timer, failed=false
  document.body.classList.add('preparing')
  var params=new URLSearchParams(location.search), quality=params.get('quality')
  var low=quality==='lite'||(quality!=='full'&&(
    (navigator.hardwareConcurrency||8)<=4||(navigator.deviceMemory||8)<=4||
    (navigator.connection&&(navigator.connection.saveData||/2g|3g/.test(navigator.connection.effectiveType)))||
    (matchMedia('(pointer: coarse)').matches&&Math.min(innerWidth,innerHeight)<720)))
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
  window.exhibitBoot={phase:phase,update:update,fail:fail,finish:finish,low:!!low}
  help.hidden=true
  phase('正在准备展览')
  document.getElementById('entryModule').onerror=function(){fail('展览程序载入失败，请检查网络或更换浏览器')}
})()
