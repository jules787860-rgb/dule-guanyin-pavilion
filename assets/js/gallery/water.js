import * as T from '../entrance-core.js'
import {ornament} from './timber.js'
import {sa as CanvasTexture} from '../module-core-2.js'

// Adapted from the word planes and reveal/dissolve shader in module-166.js.
const ink=`uniform sampler2D map,decoration;
  uniform vec2 emblemSize;
  uniform float bird,flip;uniform float opacity;uniform float dissolve;uniform float time;uniform float wobble;uniform vec3 light;uniform float aspect;uniform float stirW;uniform float reveal;varying vec2 vUv;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
  float fb(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p=p*2.02+vec2(1.7,9.2);a*=.5;}return v;}
  void main(){vec2 uv=vUv;uv.x+=sin(uv.y*38.+time*1.7)*.004*wobble;uv.y+=sin(uv.x*22.+time*1.3)*.006*wobble;
   {vec2 d=(uv-light.xy)*vec2(aspect,1.);float r=length(d);float lens=exp(-r*r*9.)*light.z;uv-=d/vec2(aspect,1.)*lens*.07;uv.y+=sin(uv.x*aspect*9.-time*3.)*.004*lens;}
   vec4 c=texture2D(map,uv);float grain=n(vUv*vec2(46.,12.))*.65+n(vUv*vec2(140.,36.))*.35;
   float edge=dissolve*1.25-.12;float keep=smoothstep(edge,edge+.025,grain);float rim=(1.-smoothstep(edge+.02,edge+.16,grain))*step(.001,dissolve);
   float burn=step(.001,dissolve);float dz=grain-edge;
   vec3 col=mix(vec3(1.,.95,.82),vec3(1.35,1.02,.38)*1.25,burn*max(1.-smoothstep(.15,.75,dz),smoothstep(.0,.12,dissolve)));
   col=mix(col,vec3(.55,.29,.10),burn*max(1.-smoothstep(.0,.5,dz),smoothstep(.12,.45,dissolve)));
   col+=vec3(1.,.42,.1)*2.2*burn*(1.-smoothstep(0.,.03,dz));
   float rv=fb(vUv*vec2(aspect*1.3,2.)*1.4+3.)*.55+(1.-length((vUv-vec2(.5,.55))*vec2(1.,1.5)))*.45;float th=1.-reveal*1.12;float keepR=smoothstep(th,th+.05,rv);float rimR=(1.-smoothstep(th+.005,th+.09,rv))*keepR*step(reveal,.995);col+=vec3(1.,.9,.72)*rimR*1.4;
   // Give the caption a small, separate ornament in the negative space.
   // It remains attached to the word plane, including its floor reflection.
   float motion=sin(time*6.2831853/14.)*wobble;
   vec2 anchor=vec2(mix(.091,.909,flip)+motion*.028,.635+motion*.035);
   vec2 ornamentUV=(vUv-anchor)/emblemSize+.5;
   vec4 motif=texture2D(decoration,ornamentUV);
   float trim=motif.a*.88*smoothstep(.24,.88,reveal)*(1.-smoothstep(.02,.55,dissolve));
   col=mix(col,mix(motif.rgb,vec3(1.,.81,.47),.41+bird*.32),trim);
   float a=max(c.a*keep*keepR,trim)*opacity;if(a<.004)discard;gl_FragColor=vec4(col,a);}`
const poems=[
  [.198,'三壁成卷','十六罗汉分绘于阁内东、北、西三壁'],
  [.393,'云山相接','流云穿过山峦，也绕过罗汉的肩头'],
  [.612,'众生入画','供养人、童子与飞禽走兽相伴其间'],
  [.832,'岁月留痕','斑驳的色层间，仍看得见细密的衣纹']
]
function lettering(big,small){
  const canvas=document.createElement('canvas')
  canvas.width=1280;canvas.height=512
  const ctx=canvas.getContext('2d')
  ctx.textAlign='center'
  ctx.fillStyle='#fff'
  ctx.font='400 208px MaShanZheng,"Kaiti SC",KaiTi,serif'
  ;[...big].forEach((char,i)=>ctx.fillText(char,295+230*i,278))
  ctx.font='400 54px "Songti SC",STSong,SimSun,serif'
  ;[...small].forEach((char,i)=>ctx.fillText(char,640+(i-(small.length-1)/2)*65,410))
  const map=new CanvasTexture(canvas)
  map.anisotropy=4
  return map
}
const smooth=(x,a,b)=>T.math.smoothstep(x,a,b)
export function waterWords(scene,clock,reduced,sound){
  const symbols=['mark','cloud','bird','cloud-line']
  const fields=poems.map(([center,big,small],i)=>{
    const u={map:{value:lettering(big,small)},opacity:{value:1},dissolve:{value:0},time:clock,
      reveal:{value:0},wobble:{value:reduced?0:.28},light:{value:new T.Vec3(0,0,0)},aspect:{value:2.5}}
    u.decoration={value:ornament(symbols[i],512)}
    u.emblemSize={value:new T.Vec2([.074,.166,.12,.166][i],[.185,.18,.229,.18][i])}
    u.flip={value:i%2}
    u.bird={value:i===2?1:0}
    const mesh=new T.Mesh(new T.Plane(4.76,1.904),new T.Shader({
      transparent:true,depthWrite:false,toneMapped:false,uniforms:u,
      vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:ink
    }))
    mesh.renderOrder=2
    scene.add(mesh)
    return {center,mesh,u}
  })
  // Direct visits may paint the canvases before the local font has decoded.
  if(!document.fonts.check('208px MaShanZheng','三壁成卷')){
    document.fonts.load('208px MaShanZheng','三壁成卷').then(()=>{
      fields.forEach(({u},i)=>{
        u.map.value.dispose()
        u.map.value=lettering(...poems[i].slice(1))
      })
    }).catch(()=>{})
  }
  let last=null
  return (p,focus,aspect,camera)=>{
    for (const {center,mesh,u} of fields){
      const offset=p-center
      if(last!==null&&!focus&&Math.abs(p-last)<.08&&
        ((last<center-.07&&offset>=-.07)||(last>center+.07&&offset<=.07))){
        sound.play('reveal',center<.3||center>.55&&center<.7?-1:1)
      }
      const rise=smooth(offset,-.108,-.018)
      const fade=smooth(offset,.018,.103)
      mesh.visible=rise>.002&&fade<.999&&focus<.9
      if(!mesh.visible)continue
      u.reveal.value=rise
      u.dissolve.value=fade
      u.opacity.value=Math.min(1,rise*6)*(1-fade*.38)*(1-smooth(focus,0,.65))
      const scale=Math.min(1,aspect*1.78)
      mesh.scale.setScalar(scale)
      mesh.position.set(0,reduced ? .85:-.18+rise*1.04, camera.position.z-6.1+(reduced?0:offset*13))
      mesh.rotation.y=camera.rotation.y*.52
    }
    last=p
  }
}
