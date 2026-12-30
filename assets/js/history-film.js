// A continuous, seekable film. The entrance and the film share geometry and a WebGL context.
import * as T from './entrance-core.js'
import {L as Texture} from './module-core-2.js'
import {texture} from './gallery/timber.js'
import {download} from './resources.js'
import {plate} from './gallery/plates.js'
import {muralURL} from './gallery/murals.js'

const smooth=T.math.smoothstep

function timberModel(model){
  const scene=new T.Scene(),camera=new T.Camera(31,1,.1,180)
  const hall=model.getObjectByName('Hall').clone(true)
  hall.getObjectByName('DoorLeft').rotation.y=-1.09987
  hall.getObjectByName('DoorRight').rotation.y=.75
  scene.add(hall)
  const growth={value:0}
  const stages={Platform:0,Pillars:.05,Timber:.13,Brackets:.23,Staircase:.25,
    Walls:.31,Screens:.36,DoorLeft:.39,DoorRight:.39,Rails:.43,Caisson:.46,
    RoofLower:.425,RoofUpper:.495,PlaqueUpper:.51,PlaqueLower:.48}
  const pieces=hall.children.map(group=>{
    const name=group.name
    const tint=name.startsWith('Roof')?[.26,.41,.38]:name==='Platform'?[.48,.43,.34]:
      name==='Walls'?[.84,.60,.37]:name.startsWith('Plaque')?[.14,.17,.14]:
      name==='Brackets'?[.84,.48,.19]:[.62,.26,.10]
    const material=new T.Shader({
      uniforms:{growth,tint:{value:new T.Vec3(...tint)}},
      side:T.twoSides,
      vertexShader:`
        varying vec3 n,w; varying vec2 surface;
        void main(){
          surface=uv;
          n=normalize(mat3(modelMatrix)*normal);
          w=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
        }`,
      fragmentShader:`
        varying vec3 n,w; varying vec2 surface;
        uniform vec3 tint; uniform sampler2D paint;
        uniform float growth;
        void main(){
          vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
          vec3 eye=normalize(cameraPosition-w);
          float side=dot(N,normalize(vec3(-.85,.55,.2)));
          float rim=1.-abs(dot(eye,N));
          float level=growth-w.y-abs(w.x)*.21;
          if(level<0.)discard;
          float brush=sin(w.y*94.+cos(w.x*.6)*3.+sin(w.z*5.));
          vec3 wood=tint*(.32+.86*max(0.,side)+.04*brush);
          #ifdef PAINTED
          wood*=.53+.89*sqrt(texture2D(paint,surface).rgb);
          #endif
          wood+=vec3(1.,.73,.35)*(.33*pow(rim,3.)+.19*max(N.y,0.));
          wood+=vec3(1.,.66,.25)*(.94*exp(-level*2.)+.25*exp(-level*.32));
          wood*=.66+.34*smoothstep(.1,6.,w.y);
          gl_FragColor=vec4(wood,1.);
        }`
    })
    // Preserve the actual transoms, screens, roof finish and carved inscriptions.
    group.traverse(m=>{
      if(!m.isMesh)return
      const id=m.material.name.slice(0,3)
      const lacquer=id==='M17'||id==='M22'
      const gilded=name.startsWith('Plaque')||id==='M04'
      const finish=m.material.map&&!lacquer&&!gilded?m.material.map:null
      const coat=material.clone()
      coat.uniforms.growth=growth
      coat.uniforms.paint={value:finish}
      if(finish)coat.defines={PAINTED:1}
      if(m.material.name.startsWith('Survey'))coat.uniforms.tint.value.copy(m.material.color).multiplyScalar(2.05)
      if(lacquer)coat.uniforms.tint.value.set(.045,.118,.109)
      if(gilded)coat.uniforms.tint.value.set(1.6,1.16,.52)
      if(id==='M15'){coat.transparent=true;coat.depthWrite=false;coat.uniforms.tint.value.set(.09,.11,.1)}
      m.material=coat
      m.visible=true
      m.castShadow=m.receiveShadow=false
      // The entrance offsets its meshes while the counter runs.
      m.position.y=m.userData.restY??m.position.y
    })
    return {group,start:stages[name]??.25,y:group.position.y}
  })
  const target=new T.Target(1,1,{samples:window.exhibitBoot.phone?0:2})
  return {target,dispose(){
    target.dispose()
    hall.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.uniforms.paint.value?.dispose();m.material.dispose()}})
  },render(renderer,t,aspect,portrait){
    const u=smooth(t,0,.79)
    growth.value=5+30*smooth(t,-.1,.78)
    for(const {group,start,y} of pieces){
      const v=smooth(t,start-.09,start+.22)
      group.visible=v>0
      group.position.y=y+5.6*(1-v)**2
    }
    const angle=-.72+.72*u
    const dist=Math.max(70-4*u,(portrait?70:115)/aspect)
    camera.aspect=aspect
    camera.position.set(dist*Math.sin(angle),26-15*u,dist*Math.cos(angle))
    camera.lookAt(0,9.5,0)
    camera.updateProjectionMatrix()
    camera.projectionMatrix.elements[8]=portrait?0:-.32
    camera.projectionMatrix.elements[9]=portrait?-.28:.025
    target.setSize(renderer.domElement.width,renderer.domElement.height)
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
  }}
}

const film=`
varying vec2 st;
uniform sampler2D building,plan,front,mural;
uniform float time,aspect,portrait;
uniform vec2 cropStart,cropSize;
float hash(vec2 p){
  vec3 q=fract(p.xyx*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
    mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float wash(vec2 p){
  float v=0.,a=.51;
  for(int i=0;i<5;i++){
    v+=a*noise(p);p=mat2(1.6,-1.26,1.26,1.6)*p+7.3;a*=.51;
  }
  return v;
}
vec3 amber=vec3(1.,.69,.32);
float dust(vec2 p,float speed){
  p.y+=time*speed;p.x+=.4*sin(time*2.+p.y*.15);
  vec2 cell=floor(p);
  vec2 d=fract(p)-.15-.7*vec2(hash(cell),hash(cell+21.));
  return exp(-dot(d,d)*380.)*smoothstep(.65,1.,hash(cell+17.))*(.5+.5*cos(time*4.+hash(cell)*60.));
}
void main(){
  vec2 uv=vec2(st.x,1.-st.y);
  vec2 q=(uv-mix(vec2(.66,.51),vec2(.5,.36),portrait))*vec2(aspect,1.);
  vec2 p=q/max(.001,mix(min(1.,aspect/1.6),min(.64,aspect*.87),portrait));
  float grain=hash(gl_FragCoord.xy)-.5;
  float cloud=wash(q*3.+vec2(time*.12,0.));
  float fibre=wash(q*48.)-.5;
  float fleck=cloud-.5+fibre*.48+grain*.12;
  float lamp=exp(-1.6*length(q+vec2(.07,.1)));
  vec3 ground=vec3(.029,.046,.047)+vec3(.19,.17,.104)*cloud+
      vec3(.46,.32,.14)*lamp*(.45+cloud)+vec3(.045,.072,.07)*fibre;
  vec3 c=ground;
  // Soft, uneven transitions like pigment soaking through a sheet.
  float a=smoothstep(.86,1.115,time+fleck*.24);
  float b=smoothstep(1.87,2.12,time+fleck*.27);
  float e=smoothstep(2.87,3.12,time+fleck*.28);
  if(time<1.3){
    vec4 model=texture2D(building,st);
    float mist=wash(q*vec2(4.,16.)-vec2(time*.45,0.))*smoothstep(.19,.49,p.y);
    c=ground*(1.-model.a)+model.rgb;
    c=mix(c,ground*.88,mist);
  }
  if(a>0.&&b<1.){
    float t=smoothstep(.97,2.1,time);
    vec2 m=p*(.57+.19*t);
    m.x+=m.y*.055;
    m/=1.-m.y*.32;
    m*=vec2(1.373,1.);
    m+=vec2(.623,.64-.12*t);
    float ink=1.-texture2D(plan,vec2(m.x,1.-m.y)).r;
    ink*=smoothstep(.2,.25,m.x)*(1.-smoothstep(.876,.93,m.x))*
      smoothstep(.144,.185,m.y)*(1.-smoothstep(.8,.837,m.y));
    float s=smoothstep(.98,1.76,time);
    float axis=abs(m.x-.623);
    float path=smoothstep(.778,.79,m.y+.24*s)*(1.-smoothstep(.79,.80,m.y));
    float point=length((m-vec2(.623,.55))*vec2(.73,1.));
    vec3 lines=vec3(1.,.84,.54)*pow(max(0.,ink),.68)*(.63+.48*path);
    lines+=amber*(exp(-axis*600.)*.68+exp(-axis*50.)*.24)*path;
    lines+=amber*exp(-length((m-vec2(.623,.785-.24*s))*vec2(.73,1.))*97.)*1.32;
    lines+=vec3(1.,.44,.12)*smoothstep(1.39,1.6,time)*
       (.96*exp(-abs(point-.082)*630.)+.34*exp(-point*13.));
    vec3 mapBg=ground*vec3(.42,.68,.72);
    c=mix(c,mapBg+lines*smoothstep(.06,.29,.73-length(p)+fleck*.18)*(1.-smoothstep(.36,.54,-p.y)),a);
  }
  if(b>0.&&e<1.){
    // Project the section directly from the supplied 4284 x 3768 plate.
    // Coordinates are in the original sheet, measured from its top left.
    float t=smoothstep(1.99,2.9,time);
    float height=mix(min(.765,.547*aspect),min(.394,aspect*.969),portrait);
    vec2 centre=mix(vec2(.687,.491),vec2(.5,.34),portrait);
    vec2 f=(uv-centre)*vec2(aspect,1.)/(height*(.956+.044*t));
    vec2 paper=vec2(.403,.538)+f*vec2(3768./4284.,1.)*.787;
    vec2 tc=vec2(paper.x,1.-paper.y);
    // Compare the ink with the nearby paper at a coarser mip level.
    // Keep fine pencil strokes visible as the projected plate recedes.
    float light=texture2D(front,tc).r;
    float field=textureLod(front,tc,5.32).r;
    field=max(field,textureLod(front,tc,6.78).r);
    float x=paper.x,y=paper.y;
    float dx=abs(x-.403);
    float statue=1.-smoothstep(.046,.079,dx);
    float ink=smoothstep(.019,.325-.127*statue,field-light);
    // Follow the roof pitch above the ridge, and clear the outer marginalia.
    float roof=.184+.808*dx-.824*dx*dx;
    roof=mix(.161,roof,smoothstep(.006,.01,dx));
    float mask=smoothstep(roof-.013,roof-.005,y);
    mask*=1.-smoothstep(.334,.346,dx);
    mask*=1.-smoothstep(.93,.941,y);
    float lowerRoof=.614+.245*max(0.,dx-.21);
    float bay=smoothstep(.384,.389,y)*(1.-smoothstep(lowerRoof-.006,lowerRoof,y));
    mask*=1.-bay*smoothstep(.248,.256,dx);
    mask*=1.-smoothstep(.232,.245,dx)*smoothstep(.537,.552,y)*bay;
    mask*=1.-smoothstep(.206,.221,dx)*smoothstep(.421,.429,y)*(1.-smoothstep(.479,.49,y));
    mask*=1.-smoothstep(.64,.65,x)*smoothstep(.6,.61,y)*(1.-smoothstep(.625,.629,y));
    mask*=1.-smoothstep(.288,.328,dx)*smoothstep(.865,.89,y);
    float sweep=(time-1.965)*2.32-(.932-y)-.23*abs(x-.403)+fleck*.09;
    float trace=smoothstep(-.068,.058,sweep);
    float level=exp(-pow(abs(y-.688)*26.,2.));
    float reveal=smoothstep(2.37,2.59,time)*(1.-smoothstep(2.72,2.93,time));
    float glint=level*reveal*(1.-smoothstep(.235,.314,dx));
    vec3 glow=vec3(1.,.57,.16)*(glint*.177+.074*exp(-abs(sweep)*24.));
    vec3 lines=mix(vec3(1.10,.975,.774),vec3(1.52,.86,.24),glint);
    lines*=1.+.52*exp(-abs(sweep)*23.);
    vec3 desk=ground*vec3(.42,.46,.49);
    c=mix(c,desk+glow*mask+lines*ink*trace*mask,b);
  }
  if(e>0.){
    float t=smoothstep(2.9,4.,time);
    vec2 v=p/(1.49+.50*t)+vec2(.46,.31-.08*t);
    v.x*=1.34;v.x-=.157;
    vec2 tc=cropStart+clamp(v,0.,1.)*cropSize;
    vec3 paint=texture2D(mural,vec2(tc.x,1.-tc.y)).rgb;
    float crack=wash(v*vec2(9.,12.))-.5+fibre*.52+.074*grain;
    float border=length((v-vec2(.45,.229))*vec2(.79,1.));
    float edge=smoothstep(2.99,3.91,time)*.81-.037-border+crack*.41;
    float margin=min(min(v.x,1.-v.x),min(v.y,1.-v.y));
    float pigment=smoothstep(-.012,.014,edge)*smoothstep(.002,.104,margin);
    vec3 chalk=vec3(.46,.39,.29)*(.65+cloud*.37+fibre*.55+crack*.32+grain*.14);
    vec3 wall=mix(chalk,paint*vec3(1.045,1.,.94),pigment)+amber*.31*exp(-abs(edge)*70.);
    wall*=.35+.70*exp(-1.7*border);
    c=mix(c,wall,e);
  }
  c+=amber*(dust(q*12.,1.6)*.63+dust(q*27.,2.5)*.78);
  c+=grain*.044;
  gl_FragColor=vec4(c,1.);
}`

export function historyFilm(renderer,model){
  const scene=new T.Scene(),camera=new T.Ortho(-1,1,1,-1,0,1)
  const loader=new T.TextureLoader()
  let timber=model?timberModel(model):null
  const uniforms={
    time:{value:0},aspect:{value:1},portrait:{value:0},
    building:{value:timber?.target.texture??null},front:{value:new Texture()},
    plan:{value:texture('assets/misc/temple-plan.png')},mural:{value:new Texture()},
    cropStart:{value:new T.Vec2()},cropSize:{value:new T.Vec2(1,1)}
  }
  // Keep the plate at its original resolution on disk. Bound GPU memory
  // separately from the full-size pavilion used in the first chapter.
  let waitingForSection=true
  async function loadSection(){
    const data=await download('assets/misc/liang-section.jpg',null)
    const url=URL.createObjectURL(new Blob([data],{type:'image/jpeg'}))
    try{
      const source=await loader.loadAsync(url)
      const sheet=document.createElement('canvas')
      sheet.width=Math.min(source.width,window.exhibitBoot.phone?2048:3072,renderer.capabilities.maxTextureSize)
      sheet.height=Math.round(source.height*sheet.width/source.width)
      const ctx=sheet.getContext('2d')
      ctx.imageSmoothingQuality='high'
      ctx.drawImage(source,0,0,sheet.width,sheet.height)
      uniforms.front.value.image=sheet
      uniforms.front.value.needsUpdate=true
    }finally{URL.revokeObjectURL(url)}
  }
  loadSection().catch(err=>console.warn('观音阁剖面图未能载入',err))
    .finally(()=>{waitingForSection=false})
  loader.load(muralURL(1,'source/'),image=>{
    const [x,y,r,b]=plate(1).crop
    uniforms.cropStart.value.set(x/image.width,y/image.height)
    uniforms.cropSize.value.set((r-x)/image.width,(b-y)/image.height)
    uniforms.mural.value.image=image
    uniforms.mural.value.needsUpdate=true
  })
  const screen=new T.Mesh(new T.Plane(2,2),new T.Shader({uniforms,
    vertexShader:'varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:film,depthTest:false,depthWrite:false}))
  scene.add(screen)
  return {
    get waitingForSection(){return waitingForSection},
    attach(full){
      timber=timberModel(full)
      uniforms.building.value=timber.target.texture
    },
    draw(time){
      const aspect=innerWidth/innerHeight, portrait=aspect<=1
      if(time<1.3&&timber)timber.render(renderer,time,aspect,portrait)
      if(time<1.3&&!timber)time=2+Math.min(time,.89)
      uniforms.time.value=time
      uniforms.aspect.value=aspect
      uniforms.portrait.value=Number(portrait)
      renderer.render(scene,camera)
    },
    release(){
      if(!model){timber?.dispose();timber=null;uniforms.building.value=null}
      else timber.target.setSize(1,1)
    }
  }
}
