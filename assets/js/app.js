// Guanyin Pavilion adaptation of the entrance (oi) in app.monet.js.
// The bundled Three renderer, loaders, line shaders, wind and zoom shaders are in entrance-core.
import * as T from './entrance-core.js'
import {model as loadModel,outlines,lite} from './resources.js'
import {interiorLight} from './interior-light.js'
import {primeRotunda} from './gallery/murals.js'
import {gallery} from './gallery/gallery.js'
import {entranceUI} from './ui.js'
import {chronicle} from './history.js'
import {farewell} from './farewell.js'
import {eveningAir} from './evening.js'
import {soundscape} from './sound.js'

const clamp = x => Math.min(1,Math.max(0,x))
const smooth = x => clamp(x)**2*(3-2*clamp(x))
const lerp = T.math.lerp
const d = window.__house = entranceUI()
const boot=window.exhibitBoot

// Prioritize long creases in the opening camera's projection. Lines on different
// tiles or rafters often coincide here even though they are metres apart in 3D.
function outlineGroups(buffer) {
  const points = new Float32Array(buffer)
  const groups = Array.from({length:6},()=>[[],[]])
  const candidates=[]
  for (let i=0; i<points.length; i+=6) {
    const [x,y,z,u,v,w] = points.subarray(i,i+6)
    const h=(y+v)/2
    if(h<1.3 && Math.abs(x-u)>1 && Math.abs(w-z)>1)continue
    if (h<7 && Math.abs(x-u)>.45 && Math.abs(y-v)>.45) continue
    if (Math.abs(x)<1.5 && h>14.3 && h<16 && Math.abs(x-u)>.4 && Math.abs(y-v)>.35) continue
    if (h>18 && Math.abs(x-u)>2 && Math.abs(y-v)>.42)continue
    const stage = h<1.3?0:h<7.6?1:h<10?2:h<15.9?3:h<18.2?4:5
    const a=53/(53-z),b=53/(53-w)
    const x0=x*a,y0=(y-8)*a,dx=u*b-x0,dy=(v-8)*b-y0
    const span=Math.hypot(dx,dy)
    if(span<.15)continue
    candidates.push({i,stage,x0,y0,dx,dy,span})
  }
  const used=new Set()
  const cells=[]
  for(const {i,stage,x0,y0,dx,dy,span} of candidates.sort((a,b)=>b.span-a.span)){
    const steps=Math.ceil(span/.055)
    const direction=(Math.round(Math.atan2(dy,dx)*6/Math.PI)+6)%6
    let overlap=0
    cells.length=0
    for(let j=0;j<=steps;j++){
      const col=Math.round((x0+dx*j/steps)/.055)
      const row=Math.round((y0+dy*j/steps)/.055)
      const cell=(direction*1024+row)*1024+col
      cells.push(cell)
      if(used.has(cell))overlap++
    }
    if(overlap>cells.length*.37)continue
    for(const cell of cells){
      for(let r=-1;r<=1;r++)for(let c=-1;c<=1;c++)used.add(cell+r*1024+c)
    }
    groups[stage][+(span>1.12)].push(...points.subarray(i,i+6))
  }
  // The upper hip is made of tiny tile edges. Keep one continuous profile per
  // side using the outer ridge points of this model instead of drawing each tile.
  for(const sign of [-1,1]){
    const offset=sign>0 ? .047 : 0
    const hip=[[7.856,23.374,.26],[8.29,22.62,.26],[8.38,21.41,.38],[8.21,20.75,1.72],
      [8.21,19.71,3.42],[8.211,19.097,5.65],[10.52,18.09,7.96],[10.52,17.8,7.96],
      [11.54,17.37,8.98],[13.31,16.957,10.75]].map(([x,y,z])=>[x-offset,y,z])
    for(let j=1;j<hip.length;j++){
      const [x,y,z]=hip[j-1], [u,v,w]=hip[j]
      groups[5][1].push(sign*x,y,z,sign*u,v,w)
    }
  }
  return groups
}

function linework(buffer, scene) {
  const groups=outlineGroups(buffer)
  const lines=[]
  groups.forEach((levels,stage)=>levels.forEach((vertices,major)=>{
    if (!vertices.length) return
    const material=new T.LineMaterial({color:major?0xfff4d6:0xcbb898,linewidth:major?1.08:.68,
      transparent:true,opacity:0,depthWrite:false,depthTest:false,
      dashed:true,dashSize:0,gapSize:1e4,dashScale:1})
    const geo=new T.Segments().setPositions(vertices)
    const line=new T.Lines(geo,material)
    line.computeLineDistances()
    const {instanceDistanceStart:start,instanceDistanceEnd:end}=geo.attributes
    for(let i=0;i<vertices.length;i+=6){
      const len=Math.hypot(vertices[i]-vertices[i+3],vertices[i+1]-vertices[i+4])
      const offset=3*Math.abs(vertices[i])/15+2*((i*.618)%1)
      start.setX(i/6,offset)
      end.setX(i/6,offset+Math.min(10,len+1.6))
    }
    line.renderOrder=10
    scene.add(line)
    lines.push({line,material,stage,major})
  }))
  return progress=>{
    for (const {line,material,stage,major} of lines) {
      const t=(progress-.039*stage)/.19
      const fade=smooth((progress-.3-stage*.095)/.19)
      material.dashSize=Math.pow(smooth(t),1.3)*16
      material.opacity=smooth(t*2.5)*(major ? .80 : .38)*(1-fade*.92)*(1-smooth((progress-.90)/.08))
      line.visible=material.opacity>.002
    }
  }
}

// The source doors have unequal initial rotations. Both nodes already pivot at the jamb.
function pavilion(model,scene) {
  scene.add(model)
  const left=model.getObjectByName('DoorLeft'), right=model.getObjectByName('DoorRight')
  const parts=[]
  const order={Platform:0, Pillars:1, Walls:1, Staircase:1, Timber:2, Screens:2, DoorLeft:2, DoorRight:2,
    Rails:3, Brackets:3, Caisson:3, RoofLower:4, RoofUpper:5, PlaqueLower:5, PlaqueUpper:5}
  model.getObjectByName('Hall').children.forEach(group=>{
    const name=group.name
    group.traverse(mesh=>{
      if(!mesh.isMesh) return
      const mat=mesh.material=mesh.material.clone()
      mesh.userData.restY=mesh.position.y
      const opacity=mat.opacity
      const glass=opacity<.5
      if (glass) mat.depthWrite=false
      mat.transparent=true
      mat.roughness=.9
      mat.metalness=0
      // Tone down the saturated digital lacquer and blue plaques of the SKP.
      if(name==='Walls')mat.color.set(0xdb9770)
      if(mat.name.startsWith('M17')||mat.name.startsWith('M22')){mat.map=null;mat.color.set(0x14332e);mat.emissive.set(0x12241f)}
      if(name.startsWith('Plaque') || (name==='Timber' && mat.name.startsWith('M04'))){mat.map=null;mat.emissive.set(0xbe904a);mat.color.set(0xffdc75)}
      if(name.startsWith('Roof') && !mat.name.startsWith('Survey'))mat.color.set(0xa9a69b)
      if(name==='Platform')mat.color.set(0xa6927a)
      if(mat.map)mat.map.anisotropy=4
      mesh.receiveShadow=true
      mesh.castShadow=!glass
      const stage=order[name]??2
      parts.push({mesh,mat,glass,opacity,stage,y0:mesh.position.y,offset:(parts.length*.618)%1})
    })
  })
  return (p,walk)=>{
    const t=clamp(walk/.6)
    const open=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2
    left.rotation.y=-1.09987+open*1.60
    right.rotation.y=.75-open*1.60
    for(const {mesh,mat,glass,opacity,stage,y0,offset} of parts){
      const start=.30+stage*.095+offset*.035
      const v=smooth((p-start)/.13)
      mesh.visible=v>.001
      mat.opacity=v*opacity
      mat.depthWrite=v>.6&&!glass
      const transparent=v<1||glass
      if(mat.transparent!==transparent){mat.transparent=transparent;mat.needsUpdate=true}
      mesh.position.y=y0-(1-v)*(1-v)*.55
    }
  }
}

function courtyard(scene) {
  const mat=new T.Standard({color:0x817363,roughness:1,transparent:true})
  const floor=new T.Mesh(new T.Plane(160,150),mat)
  floor.position.set(0,-.04,10)
  floor.rotation.x=-Math.PI/2
  floor.receiveShadow=true
  scene.add(floor)
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 gW;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',
      '#include <worldpos_vertex>\ngW=(modelMatrix*vec4(transformed,1.)).xyz;')
    shader.fragmentShader='varying vec3 gW;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 tile=gW.xz*vec2(.75,1.45);
      tile.x+=mod(floor(tile.y),2.)*.5;
      vec2 edge=abs(fract(tile)-.5);
      float seam=smoothstep(.48,.5,max(edge.x,edge.y));
      float stone=fract(sin(dot(floor(tile),vec2(12.9898,78.233)))*43758.5453);
      outgoingLight*=.75+stone*.17-seam*.26;
      outgoingLight*=.40+.6*smoothstep(0.,6.,length(max(abs(gW.xz-vec2(0.,2.))-vec2(14.,9.),0.)));
      diffuseColor.a*=1.-smoothstep(19.,55.,length(gW.xz-vec2(0.,7.)));
      #include <opaque_fragment>`)
  }
  return p=>{mat.opacity=smooth((p-.22)/.28);floor.visible=mat.opacity>.001}
}

async function oi(container){
  const canvas=document.createElement('canvas')
  canvas.className='mui-g mui-house'
  container.appendChild(canvas)
  let renderer,lost=false
  try{
    renderer=new T.Renderer({canvas,antialias:!lite,alpha:true,powerPreference:lite?'default':'high-performance'})
  }catch(err){
    boot.fail('无法启动 WebGL 2，请换用系统浏览器或查看静态图鉴')
    throw err
  }
  canvas.addEventListener('webglcontextlost',()=>{
    lost=true
    boot.fail('三维画面已中断，请重新加载或查看静态图鉴')
  })
  d.sound=soundscape(d)
  const low=lite
  let pixelRatio=Math.min(devicePixelRatio,low?1:1.25)
  renderer.setClearColor(0,0)
  renderer.outputColorSpace=T.sRGB
  renderer.toneMapping=T.ToneMap
  renderer.toneMappingExposure=1.04
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.SoftShadow
  renderer.shadowMap.autoUpdate=false
  const scene=new T.Scene(), camera=new T.Camera(32,1,.05,220)
  const sky=new T.Hemisphere(0xffe7c6,0x948777,1.08)
  scene.add(sky)
  const sun=new T.Sun(0xffe2b1,2.55)
  sun.position.set(-20,32,26)
  sun.target.position.set(0,8,0)
  sun.castShadow=true
  sun.shadow.mapSize.set(low?1024:2048,low?1024:2048)
  Object.assign(sun.shadow.camera,{left:-21,right:21,top:21,bottom:-21,near:1,far:85})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-.00025
  sun.shadow.normalBias=.035
  scene.add(sun,sun.target)
  const light=new T.Lamp(0xffbd71,85,18,2)
  light.position.set(-1,5.6,.8)
  scene.add(light)
  const leaves=T.frameLeaves(container,canvas,renderer,camera)
  const {ne,Ye,Je,ft}=T.zoomEffect()
  const drawing=new T.Vec2()
  const target=new T.Vec3()
  const ground=courtyard(scene)
  const haze=interiorLight(scene)
  // A warm shaft attached to the entrance sill, occluded by the moving leaves.
  const thresholdGlow=new T.Mesh(new T.Plane(2.65,3.38),new T.Shader({
    depthWrite:false,transparent:true,blending:T.additive,
    uniforms:{progress:{value:0}},
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float progress;
      void main(){
       float edge=abs(v.x-.5);
       float veil=smoothstep(0.,.18,v.y)*(1.-smoothstep(.74,1.,v.y));
       float width=.015+.29*smoothstep(.06,.43,progress);
       float glow=.42*exp(-edge/width)+.21*exp(-edge/(width*.22));
       float fade=smoothstep(.0,.14,progress)*(1.-smoothstep(.28,.65,progress));
       gl_FragColor=vec4(1.,.74,.41,glow*veil*fade);
      }`
  }))
  thresholdGlow.visible=false
  thresholdGlow.position.set(-.014,3.04,7.135)
  scene.add(thresholdGlow)
  boot.phase('正在载入观音阁')
  const startup=Promise.all([loadModel('pavilion'),outlines(),d.sound.preload()])
  const previews=primeRotunda()
  const [model,outline]=await startup
  if(previews)await Promise.race([previews,new Promise(done=>setTimeout(done,5000))])
  const trace=linework(outline,scene)
  const assemble=pavilion(model,scene)
  window.__houseScene=model
  window.__houseCam=camera
  window.__houseR=renderer
  let far,dirty=true
  function resize(){
    const W=container.clientWidth,H=container.clientHeight
    const budget=low?1100000:3300000
    renderer.setPixelRatio(Math.min(pixelRatio,Math.sqrt(budget/Math.max(1,W*H))))
    renderer.setSize(W,H,false)
    camera.aspect=W/H
    camera.fov=camera.aspect>1?32:46
    // Fit the pitched roof and the outer eaves, with some breathing room for the vines.
    far=Math.max(50, 16.9/(Math.tan(camera.fov*Math.PI/360)*camera.aspect)+10)
    camera.updateProjectionMatrix()
    leaves.resize()
    dirty=true
  }
  resize()
  addEventListener('resize',resize)
  camera.position.set(0,8,far)
  camera.lookAt(0,10,0)
  renderer.shadowMap.needsUpdate=true
  assemble(1,0)
  trace(.28)
  await renderer.compileAsync(scene,camera)
  renderer.compile(Je,ft)
  const aim=new T.Vec3(0,3.9,10.5), look=new T.Vec3(0,2.75,0)
  const sway=new T.Vec3()
  const leafCamera=new T.Camera(camera.fov,camera.aspect,.05,50)
  let continueEntrance=true
  let lastP=-1,lastWalk=-1,prev=0,slow=0,lastPose='',lastDust=0,lastLeaves=0
  d.gallery=gallery(renderer,d,model.getObjectByName('Caisson'))
  d.history=chronicle(renderer,model,d)
  const home=document.getElementById('muiPre')
  d.farewell=farewell(d,home,scene)
  let returning=false,dawnAir
  d.ready=true
  canvas.classList.add('is-ready')
  d.sound.start()
  boot.update(1,1)
  boot.finish()
  function frame(now){
    if(lost)return
    requestAnimationFrame(frame)
    const dt=d.tick(now)
    if (!dt) return
    if(d.farewell.active){
      const {retreat,door,time}=d.farewell.tick(dt)
      d.sound.update(dt)
      if(returning&&retreat===1&&!dirty&&lastPose==='dawn')return
      returning=true
      // All sixteen leaves cross the threshold before the actual door pivots close.
      const tan=Math.tan(camera.fov*Math.PI/360)
      const entry=7.135+Math.max(3.87,1.7/camera.aspect)/tan
      const end=Math.max(far,14.65/tan)
      const dist=entry*Math.pow(end/entry,retreat)
      const rise=smooth((retreat-.10)/.90)
      camera.position.set(0,lerp(3.69,8.25,rise),dist)
      camera.lookAt(0,lerp(3.69,10.8,rise),0)
      d.farewell.place(time,camera,entry)
      sky.intensity=1.19
      light.intensity=65+door*56;renderer.toneMappingExposure=1.09
      const walk=.6*door
      if(dirty||lastPose!=='leaving'||lastWalk!==walk){
        assemble(1,walk);trace(1);ground(1)
        renderer.shadowMap.needsUpdate=true
      }
      thresholdGlow.visible=door>0
      thresholdGlow.material.uniforms.progress.value=.22*door
      dawnAir??=eveningAir(scene)
      dawnAir(now,1,0,true)
      haze(now,door*.72)
      renderer.render(scene,camera)
      lastP=1;lastWalk=walk;lastPose=retreat===1?'dawn':'leaving';dirty=false
      return
    }
    if(returning){
      // Restore V11 before another scene uses this renderer.
      returning=false
      thresholdGlow.visible=false
      dawnAir(now,0,0,true)
      light.intensity=65;renderer.toneMappingExposure=1.09
      resize();lastPose='';lastP=lastWalk=-1
      renderer.shadowMap.needsUpdate=true
    }
    const filming=d.history.render(now,dt)
    d.sound.update(dt)
    if(filming){dirty=true;continueEntrance=false;return}
    if(d.gallery.render(now,dt)){dirty=true;continueEntrance=false;return}
    if(!continueEntrance){prev=1;continueEntrance=true}
    const p=d.pp,walk=Math.min(1,d.dolly)
    const le=clamp((walk-.06)/.94)
    const cubic=le<.5?4*le**3:1-Math.pow(-2*le+2,3)/2
    const he=lerp(cubic,walk,.14)
    const settle=1-Math.pow(1-p,3)
    // Keep the original cubic dolly. Spend the final part of the path crossing the threshold.
    const dist=lerp(lerp(far*1.32,far,settle),4.55,he)
    const yaw=d.yaw*.035*(1-he),pitch=-d.pitch*.012*(1-he)
    const height=lerp(8.25,2.86,smooth(he*1.5))
    camera.position.set(Math.sin(yaw)*dist,height+Math.sin(pitch)*dist*.4,Math.cos(yaw)*dist)
    target.set(0,lerp(10.8,2.97,smooth(he*1.3)),lerp(0,-5,he))
    camera.lookAt(target)
    window.__houseCamD=dist
    const vine=smooth((p-.78)/.22)*(1-smooth(he/.17))
    if (leaves.S.ok()&&vine>.001) {
      if (now-lastLeaves>32 || dirty || lastWalk!==walk) {
        lastLeaves=now
        leafCamera.aspect=camera.aspect
        leafCamera.fov=camera.fov
        leafCamera.updateProjectionMatrix()
        leafCamera.position.copy(aim).add(sway.set(d.yaw*.035,d.pitch*.018,-he*10))
        leafCamera.lookAt(look)
        for (const m of leaves.S) {
          m.m.position.copy(m.base)
          m.m.quaternion.copy(m.q0)
          m.m.rotateY(d.yaw*.12)
          m.m.rotateX(-d.pitch*.07)
          const u=m.m.material.uniforms
          u.uLight.value.set(d.yaw*1.6,-d.pitch*1.3+.35,.55)
          u.uT.value=now*.001
          u.uOp.value=vine
        }
        leaves.draw(leafCamera)
      }
    } else if(lastP!==p||lastWalk!==walk) leaves.clear()
    const speed=Math.abs(he-prev)/Math.max(dt,.001)
    prev=he
    const blur=Math.min(.065,speed*.038)
    const pose=[p,walk,camera.position.x,camera.position.y,blur].map(n=>n.toFixed(5)).join(',')
    const inside=smooth((walk-.5)/.28)
    if(!dirty&&pose===lastPose && (inside===0||now-lastDust<40))return
    lastDust=now
    haze(now,inside)
    thresholdGlow.visible=walk>0&&walk<.65
    thresholdGlow.material.uniforms.progress.value=walk
    sky.intensity=1.19-inside*.61
    light.intensity=65-inside*28
    renderer.toneMappingExposure=1.09-inside*.18
    lastPose=pose
    if(dt>.037 && p>.35 && pixelRatio>.8)slow++
    else slow=Math.max(0,slow-1)
    if(slow>=12){pixelRatio=Math.max(.78,pixelRatio-.25);slow=0;resize()}
    if(dirty||p!==lastP||walk!==lastWalk){
      trace(p)
      assemble(p,walk)
      ground(p)
      if(dirty || (p>.84&&lastP<=.84) || (p>=.95&&lastP<.95) ||
        (walk!==lastWalk && (walk<.61||lastWalk<.61))) renderer.shadowMap.needsUpdate=true
      lastP=p
      lastWalk=walk
      dirty=false
    }
    if(blur>.003){
      renderer.getDrawingBufferSize(drawing)
      ne.setSize(Math.ceil(drawing.x*.66),Math.ceil(drawing.y*.66))
      Ye.material.uniforms.amt.value=blur
      renderer.setRenderTarget(ne)
      renderer.render(scene,camera)
      renderer.setRenderTarget(null)
      renderer.render(Je,ft)
    }else renderer.render(scene,camera)
  }
  requestAnimationFrame(frame)
}
oi(document.getElementById('muiGarden')).catch(err=>{
  console.error(err)
  boot.fail(err.name==='AbortError'?'网络长时间没有响应，请重新加载':'观音阁载入失败，请检查网络或使用静态图鉴')
})
