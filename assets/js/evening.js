import * as T from './entrance-core.js'
import {Z as Geometry,W as Attribute,qa as Points} from './module-core-2.js'

// World-space haze and pollen in front of the eaves, behind the leaves.
export function eveningAir(scene){
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches
 const time={value:0},power={value:0},day={value:0}
 const mist=new T.Mesh(new T.Plane(91,15),new T.Shader({
   uniforms:{time,power,day},transparent:true,depthWrite:false,
   vertexShader:`varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 v; uniform float time,power,day;
   float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.00583))));}
   float n(vec2 p){
     vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);
     return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
   }
   void main(){
     vec2 q=v*vec2(6.,7.)-vec2(.044*time,0.);
     float m=.6*n(q)+.27*n(q*2.31+.035*time)+.13*n(q*5.);
     float b=exp(-pow(abs((v.y-.34)*4.+m-.44),2.))*(.09+.38*abs(v.x-.5));
     gl_FragColor=vec4(mix(vec3(.68,.80,.84),vec3(1.,.79,.52),day),power*b*m*1.75);
   }`
 }))
 mist.position.set(0,2.65,12.5);mist.renderOrder=7;scene.add(mist)
 const points=[]
 for(let i=1;i<=460;i++)points.push(47*((i*.61803)%1-.5),22*((i*.31517)%1),11+13*((i*.83721)%1))
 const g=new Geometry()
 g.setAttribute('position',new Attribute(new Float32Array(points),3))
 const motes=new Points(g,new T.Shader({uniforms:{time,power},transparent:true,depthWrite:false,blending:T.additive,
   vertexShader:`uniform float time,power;varying float k;void main(){
     vec3 p=position;float t=time*.46+p.z;
     p.xy+=vec2(.61*sin(t*.5+p.x),.48*cos(.67*t+p.y));
     vec4 mv=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*mv;
     gl_PointSize=clamp(110./max(1.,-mv.z),1.,5.);
     k=power*(.045+.56*pow(.5+.5*sin(t+p.x*6.),5.));
   }`,
   fragmentShader:`varying float k;void main(){gl_FragColor=vec4(1.,.74,.33,k*(1.-smoothstep(.04,.48,length(gl_PointCoord-.5))));}`
 }))
 scene.add(motes)
 return (now,p,w,back)=>{
   day.value=Number(back)
   power.value=T.math.smoothstep(p,.09,.63)*(1-T.math.smoothstep(w,.21,.54))
   time.value=still||back?0:now*.001
   mist.visible=motes.visible=power.value>.005
 }
}
