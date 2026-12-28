import * as T from '../entrance-core.js'
import {sa as CanvasTexture} from '../module-core-2.js'

// The mask follows the chapter camera in plate coordinates. Neither JPEG is edited.
export function brush(scene,base){
 const c=document.createElement('canvas')
 c.width=512;c.height=704
 const ctx=c.getContext('2d')
 const mask=new CanvasTexture(c)
 const uniforms={mask:{value:mask},art:{value:null}}
 const reveal=new T.Mesh(base.geometry,new T.Shader({
   uniforms,depthWrite:false,transparent:true,
   vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`
    varying vec2 v;
    uniform sampler2D mask,art;
    void main(){
      vec3 image=texture2D(art,v).rgb;
      float a=texture2D(mask,v).a;
      float grit=fract(sin(dot(floor(v*840.),vec2(8.94,71.1)))*3897.);
      float flow=smoothstep(.07,.85,a+.24*(grit-.5));
      float edge=4.*flow*(1.-flow);
      gl_FragColor=vec4(image+vec3(.54,.31,.05)*edge*grit,flow);
    }`
 }))
 reveal.visible=false
 scene.add(reveal)
 let last=null
 function reset(){
   reveal.visible=false
   ctx.clearRect(0,0,c.width,c.height)
   last=null
 }
 function stroke(e,start){
   const w=base.scale.x,h=base.scale.y
   const x=c.width*(.5+(e.clientX-base.position.x)/w)
   const y=c.height*(.5+(e.clientY-innerHeight+base.position.y)/h)
   if(start)last=null
   if(x<0||x>c.width||y<0||y>c.height){last=null;return false}
   const radius=Math.min(106,Math.max(24,Math.min(innerWidth,innerHeight)*.132*c.width/w))
   const from=last||{x,y}
   const n=Math.max(1,Math.ceil(Math.hypot(x-from.x,y-from.y)/(.25*radius)))
   for(let i=1;i<=n;i++){
     const u=from.x+(x-from.x)*i/n,v=from.y+(y-from.y)*i/n
     const fade=ctx.createRadialGradient(u,v,radius*.56,u,v,radius)
     fade.addColorStop(0,'white');fade.addColorStop(1,'transparent')
     ctx.fillStyle=fade
     ctx.fillRect(u-radius,v-radius,2*radius,2*radius)
   }
   last={x,y}
   mask.needsUpdate=true;reveal.visible=true
   return true
 }
 function update(map){
   if(!reveal.visible)return
   uniforms.art.value=map
   reveal.position.copy(base.position);reveal.position.z=1
   reveal.scale.copy(base.scale)
 }
 return {stroke,reset,update}
}
