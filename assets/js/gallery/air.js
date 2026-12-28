import * as T from '../entrance-core.js'
import {Z as Geometry,W as Attribute,qa as Points,sa as CanvasTexture} from '../module-core-2.js'

export function atmosphere(scene,clock){
 const canvas=document.createElement('canvas')
 canvas.width=1536;canvas.height=500
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#fff6df'
 ctx.textAlign='center'
 ctx.font='400 231px "Songti SC",STSong,SimSun,serif'
 ;[...'十六罗汉'].forEach((c,i)=>ctx.fillText(c,309+i*306,314))
 const dissolve={value:0},alpha={value:1}
 const title=new T.Mesh(new T.Plane(4.5,4.5*500/1536),new T.Shader({
   transparent:true,depthWrite:false,
   uniforms:{map:{value:new CanvasTexture(canvas)},dissolve,alpha},
   vertexShader:`varying vec2 v;
   void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 v;
   uniform sampler2D map;
   uniform float dissolve,alpha;
   void main(){
     float seed=fract(sin(dot(floor(v*vec2(550.,170.)),vec2(23.4,45.8)))*3582.);
     float edge=length(v-.5)+.39*seed;
     float a=texture2D(map,v).a*alpha*(1.-smoothstep(.89,1.12,edge+dissolve));
     gl_FragColor=vec4(1.,.95,.84,a);
   }`
 }))
 title.position.set(0,2.29,-1.45)
 title.renderOrder=3
 scene.add(title)
 const positions=[],seeds=[]
 const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data
 for(let y=8;y<canvas.height;y+=7)for(let x=10;x<canvas.width;x+=7){
   if(pixels[(y*canvas.width+x)*4+3]<110)continue
   positions.push((x-768)*4.5/1536,2.29+(250-y)*4.5/1536,-1.45)
   seeds.push(Math.random(),Math.random(),1)
 }
 for(let i=0;i<760;i++){
   positions.push(Math.random()*6-3,Math.random()*5,Math.random()*26-23)
   seeds.push(Math.random(),Math.random(),0)
 }
 const geo=new Geometry()
 geo.setAttribute('position',new Attribute(new Float32Array(positions),3))
 geo.setAttribute('seed',new Attribute(new Float32Array(seeds),3))
 const motes=new Points(geo,new T.Shader({
   uniforms:{clock,dissolve,alpha},transparent:true,depthWrite:false,blending:T.additive,
   vertexShader:`
     attribute vec3 seed;
     uniform float clock,dissolve,alpha;
     varying float opacity;
     void main(){
       vec3 p=position;
       float t=seed.x*31.+clock*.41;
       float k=dissolve;
       if(seed.z>.5){
         p+=vec3((seed.x-.5)*3.4,(seed.y-.32)*2.3,seed.x)*k*k;
         opacity=sin(k*3.14159)*.88*alpha;
       }else{
         p.x+=sin(t)*.14;p.y+=cos(seed.y*28.+clock*.35)*.16;
         float glow=exp(-.46*pow(abs(mod(position.z+3.93,5.24)-2.62),2.));
         opacity=(.09+.4*pow(sin(t)*.5+.5,3.))*(.38+glow);
       }
       vec4 mv=modelViewMatrix*vec4(p,1.);
       gl_Position=projectionMatrix*mv;
       gl_PointSize=clamp((6.+seed.y*8.)/max(.2,-mv.z),1.,4.);
     }`,
   fragmentShader:`
     varying float opacity;
     void main(){gl_FragColor=vec4(1.,.76,.39,opacity*(1.-smoothstep(.05,.5,length(gl_PointCoord-.5))));}`
 }))
 motes.frustumCulled=false
 scene.add(motes)
 return(p,k,aspect)=>{
   dissolve.value=T.math.smoothstep(p,.003,.119)
   alpha.value=1-T.math.smoothstep(k,0,.33)
   title.visible=dissolve.value<.999 && alpha.value>.001
   title.scale.setScalar(Math.min(1,aspect*1.55))
 }
}

// Soft falloff around each silk shade, facing the viewer and occluded by timber.
export function lanternLight(scene,clock,bay){
 const positions=[]
 for(const side of [-1,1])for(let i=0;i<8;i+=2){
   positions.push(side*2.03,4.145,-(i+.5)*bay)
 }
 const geo=new Geometry()
 geo.setAttribute('position',new Attribute(new Float32Array(positions),3))
 const glow=new Points(geo,new T.Shader({
   uniforms:{clock},transparent:true,depthWrite:false,blending:T.additive,
   vertexShader:`
    uniform float clock;
    varying float strength;
    void main(){
     vec4 mv=modelViewMatrix*vec4(position,1.);
     mv.z+=.27;
     gl_Position=projectionMatrix*mv;
     gl_PointSize=min(384.,1640./max(1.,-mv.z));
     strength=.94+.06*sin(clock*2.+position.z);
    }`,
   fragmentShader:`
    varying float strength;
    void main(){
     float d=length(gl_PointCoord-.5);
     float power=pow(max(0.,1.-2.*d),3.)*.39+exp(-d*35.)*.24;
     gl_FragColor=vec4(1.,.51,.12,strength*power);
    }`
 }))
 scene.add(glow)
 const cones=new T.Group()
 const veil=new T.Shader({
   uniforms:{clock},transparent:true,depthWrite:false,side:T.twoSides,blending:T.additive,
   vertexShader:`varying vec2 v;varying float phase;
     void main(){v=uv;phase=modelMatrix[3].z;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`
     varying vec2 v;varying float phase;uniform float clock;
     void main(){
       float t=1.-v.y;
       float a=abs(v.x-.5)/(.098+t*.39);
       float beam=(1.-smoothstep(.05,1.,a))*(1.-smoothstep(0.,1.,t));
       float streak=.73+.12*sin(11.*a+phase+clock*.23)+.07*cos(25.*a-clock*.11);
       gl_FragColor=vec4(1.,.59,.235,beam*streak*.105*smoothstep(0.,.045,t));
     }`
 })
 const field=new T.Plane(2.56,3.68)
 for(let i=0;i<positions.length;i+=3){
   const curtain=new T.Mesh(field,veil)
   curtain.position.set(positions[i],2.09,positions[i+2])
   curtain.renderOrder=1
   cones.add(curtain)
 }
 scene.add(cones)
}
