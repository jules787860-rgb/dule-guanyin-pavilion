// A continuous, seekable film. The entrance and the film share geometry and a WebGL context.
import * as T from './entrance-core.js'
import {sa as CanvasTexture,L as Texture} from './module-core-2.js'
import {texture} from './gallery/timber.js'
import {plate} from './gallery/plates.js'
import {muralURL} from './gallery/murals.js'

const smooth=T.math.smoothstep

// Draw the SKP's projected linework once at print resolution. Rulers indicate bays,
// not surveyed dimensions. No historical drawing is substituted for the model.
function elevation(buffer){
  const paper=document.createElement('canvas')
  paper.width=2400
  paper.height=1840
  const c=paper.getContext('2d')
  c.translate(1200,1640)
  c.scale(65,-65)
  const points=new Float32Array(buffer), paths=[new Path2D(),new Path2D()]
  for(let i=0;i<points.length;i+=6){
    const x=points[i],y=points[i+1],u=points[i+3],v=points[i+4]
    if((y<7||y>10) && Math.abs(x-u)>.45 && Math.abs(y-v)>.45)continue
    const p=paths[+(Math.hypot(x-u,y-v)>.68)]
    p.moveTo(x,y);p.lineTo(u,v)
  }
  paths.forEach((p,i)=>{
    c.strokeStyle=i?'#fff6d8':'#f5d7a3'
    c.lineWidth=i?.032:.013
    c.stroke(p)
  })
  c.strokeStyle='#edac6c'
  c.lineWidth=.025
  c.beginPath()
  for(const y of [0,1.35,7.5,10,15.8,18.2,23.16]){
    c.moveTo(-16.3,y);c.lineTo(16.3,y)
    c.moveTo(15.6,y-.22);c.lineTo(16.05,y+.22)
  }
  c.moveTo(15.82,-.4);c.lineTo(15.82,23.55)
  c.moveTo(0,-1);c.lineTo(0,24.5)
  c.stroke()
  c.scale(1,-1)
  c.font='.62px "Songti SC",serif'
  c.textAlign='center'
  c.fillStyle='#ffdfa4'
  c.fillText('观  音  阁    ·    正  立  面  示  意',0,1.42)
  return new CanvasTexture(paper)
}

function timberModel(model){
  const scene=new T.Scene(),camera=new T.Camera(31,1,.1,180)
  const hall=model.getObjectByName('Hall').clone(true)
  scene.add(hall)
  const growth={value:0}
  const stages={Platform:0,Pillars:.05,Timber:.13,Brackets:.23,Staircase:.25,
    Walls:.31,Screens:.36,DoorLeft:.39,DoorRight:.39,Rails:.43,Caisson:.46,
    RoofLower:.51,RoofUpper:.60,PlaqueUpper:.65,PlaqueLower:.65}
  const pieces=hall.children.map(group=>{
    const name=group.name
    const tint=name.startsWith('Roof')?[.26,.41,.38]:name==='Platform'?[.48,.43,.34]:
      name==='Walls'?[.84,.60,.37]:name.startsWith('Plaque')?[.14,.17,.14]:
      name==='Brackets'?[.84,.48,.19]:[.62,.26,.10]
    const material=new T.Shader({
      uniforms:{growth,tint:{value:new T.Vec3(...tint)}},
      side:T.twoSides,
      vertexShader:`
        varying vec3 n,w;
        void main(){
          n=normalize(mat3(modelMatrix)*normal);
          w=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
        }`,
      fragmentShader:`
        varying vec3 n,w;
        uniform vec3 tint;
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
          wood+=vec3(1.,.73,.35)*(.33*pow(rim,3.)+.19*max(N.y,0.));
          wood+=vec3(1.,.66,.25)*(.94*exp(-level*2.)+.25*exp(-level*.32));
          wood*=.66+.34*smoothstep(.1,6.,w.y);
          gl_FragColor=vec4(wood,1.);
        }`
    })
    group.traverse(m=>{
      if(!m.isMesh)return
      m.material=material
      m.visible=true
      m.castShadow=m.receiveShadow=false
      // The entrance offsets its meshes while the counter runs.
      m.position.y=0
    })
    return {group,start:stages[name]??.25,y:group.position.y}
  })
  const target=new T.Target(1,1,{samples:2})
  return {target,render(renderer,t,aspect,portrait){
    const u=smooth(t,0,.94)
    growth.value=5+30*smooth(t,-.1,.84)
    for(const {group,start,y} of pieces){
      const v=smooth(t,start-.09,start+.22)
      group.visible=v>0
      group.position.y=y+5.6*(1-v)**2
    }
    const angle=-.81+.64*u
    const dist=Math.max(70-4*u,(portrait?70:115)/aspect)
    camera.aspect=aspect
    camera.position.set(dist*Math.sin(angle),28-17*u,dist*Math.cos(angle))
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
    float t=smoothstep(1.91,3.13,time);
    vec2 f=p/(.73+.20*t)+vec2(0.,-.066+.065*t);
    vec2 tc=f*vec2(1840./2400.,1.)+.5;
    vec3 lines=texture2D(front,vec2(tc.x,1.-tc.y)).rgb;
    float draw=2.13*(time-1.93)-abs(f.x)-.43*(.46-f.y);
    float trace=smoothstep(-.18,.08,draw+fleck*.32);
    vec2 grid=abs(fract(f*18.+.5)-.5);
    float graph=1.-smoothstep(.003,.022,min(grid.x,grid.y));
    vec3 survey=ground*vec3(.36,.58,.66)+graph*.04;
    // Trace the concealed level between the eaves as the second line is read.
    float reveal=smoothstep(2.37,2.82,time);
    float level=1.-smoothstep(.031,.058,abs(tc.y-.576));
    float width=1.-smoothstep(.0,.034,abs(tc.x-.5)+.033-.37*reveal);
    survey+=vec3(.49,.196,.054)*level*width*(.44+.56*lines.r);
    survey+=lines*trace*vec3(.85,.76,.63)*(.87+exp(-abs(draw)*14.));
    c=mix(c,survey,b);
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

export function historyFilm(renderer,model,edges){
  const scene=new T.Scene(),camera=new T.Ortho(-1,1,1,-1,0,1)
  const loader=new T.TextureLoader()
  const timber=timberModel(model)
  const uniforms={
    time:{value:0},aspect:{value:1},portrait:{value:0},
    building:{value:timber.target.texture},front:{value:elevation(edges)},
    plan:{value:texture('assets/misc/temple-plan.png')},mural:{value:new Texture()},
    cropStart:{value:new T.Vec2()},cropSize:{value:new T.Vec2(1,1)}
  }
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
    draw(time){
      const aspect=innerWidth/innerHeight, portrait=aspect<=1
      if(time<1.3)timber.render(renderer,time,aspect,portrait)
      uniforms.time.value=time
      uniforms.aspect.value=aspect
      uniforms.portrait.value=Number(portrait)
      renderer.render(scene,camera)
    },
    release(){timber.target.setSize(1,1)}
  }
}
