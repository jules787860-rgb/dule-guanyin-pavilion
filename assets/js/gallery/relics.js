import * as T from '../entrance-core.js'
import {Z as Geometry,W as Attribute,qa as Points} from '../module-core-2.js'
import {lite} from '../resources.js'
import {layout,movement} from './layers.js'

// South entrance, increasing towards east. Caption order follows the surveyed walls.
export const bays=[[1,2,3,4,5],[6,7,8],[16,15,14],[13,12,11,10,9]]
export const stations=[4,5,6,7,8,9,10,11,13,14,15,16,17,18,19,20].map(x=>x*Math.PI/12)
export const pictureWidth=3.13,pictureHeight=id=>pictureWidth*layout(id).height/300
export const wallRadius=15.53,wallY=3.02,wallWidth=4.10,wallHeight=5.57
const common=`
 uniform sampler2D paint;
 uniform float clock,formation,invitation,phase,lit,nearby,inspect,flow;
 varying vec2 v;
 float arrival(vec2 uv){
   return smoothstep(-.23,.15,invitation*1.38-uv.y-.09*sin(uv.x*3.+phase)-.09*cos(phase));
 }
`
export function procession(room,atlas,uniforms,reduced){
 const plane=new T.Plane(wallWidth,wallHeight), walls=[]
 let seed=984
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const count=lite?1152:2880
 for(const [index,id] of bays.flat().entries()){
   const angle=stations[index],wall=new T.Group()
   wall.name='Arhat-'+id
   wall.position.set(wallRadius*Math.sin(angle),wallY,wallRadius*Math.cos(angle))
   wall.rotation.y=angle+Math.PI
   room.add(wall)
   const layer=atlas.panels[id-1].uniforms
   const params={...uniforms,paint:{value:atlas.maps[id-1]},phase:{value:angle},
     cut:layer.cut,pose:layer.pose,bounds:layer.bounds,artId:layer.artId,halo:layer.halo,
     size:{value:new T.Vec2(pictureWidth/wallWidth,pictureHeight(id)/wallHeight)},lit:{value:0},nearby:{value:0},motion:{value:reduced?0:1}}
   wall.add(new T.Mesh(plane,new T.Shader({
     uniforms:params,
     vertexShader:`varying vec2 v;
       void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
     fragmentShader:common+`
       uniform float artId,motion;uniform vec2 size;
       uniform vec4 halo;
       ${movement}
       void main(){
         vec2 uv=(v-.5)/mix(vec2(1.),size,smoothstep(.08,.84,inspect))+.5;
         vec2 edge=min(uv,1.-uv),p=vec2(uv.x,1.-uv.y);
         float fall=smoothstep(.0,.095,min(edge.x,edge.y));
         vec3 shift=displacement(p)*motion*fall*(.6+.32*lit+.34*nearby);
         vec3 raw=texture2D(paint,uv+vec2(-shift.x,shift.y)).rgb;
         raw*=1.+shift.z*vec3(1.,.87,.58);
         float light=.46+.54*fall, wash=.78+.19*sin(v.y*2.9);
         vec3 c=raw*vec3(.95,.87,.765)*wash*light*(.18+.82*arrival(v));
         c+=vec3(.025,.04,.038)*(1.-raw.r);
         c*=1.+.21*lit-.56*formation-.33*(inspect-nearby);
         c=mix(c,raw*vec3(1.025,1.,.96),nearby);
         vec2 h=(p-halo.xy)/halo.zw;
         float glint=exp(-abs(length(h)-.96)*21.)*pow(.5+.5*cos(atan(h.y,h.x)-clock*.47),4.);
         c+=vec3(.23,.131,.037)*glint*(.45+.53*lit+.56*flow);
         float rim=min(edge.x,edge.y);
         float line=exp(-abs(rim+.007)*500.)+.6*exp(-abs(rim+.016)*700.);
         vec3 under=vec3(.078,.055,.036)+line*vec3(.48,.29,.123);
         c=mix(c,under,inspect*(1.-smoothstep(-.003,.001,rim)));
         gl_FragColor=vec4(c,1.);
       }`
   })))
   const grains=new Geometry(),positions=new Float32Array(count*3)
   for(let i=0;i<positions.length;i++)positions[i]=random()
   grains.setAttribute('position',new Attribute(positions,3))
   grains.setAttribute('destination',new Attribute(new Float32Array(count*3),3))
   const gold=new Points(grains,new T.Shader({
     uniforms:params,transparent:true,blending:T.additive,depthWrite:false,
     vertexShader:common+`
       attribute vec3 destination;
       varying float alpha;
       uniform float density;
       float value(vec2 p){return dot(texture2D(paint,p).rgb,vec3(.34,.53,.13));}
       void main(){
         v=position.xy;
         float n=position.z;
         float detail=abs(value(v+vec2(.009,0.))-value(v-vec2(.009,0.)))+
                      abs(value(v+vec2(0.,.007))-value(v-vec2(0.,.007)));
         float spark=.5+.5*sin(n*144.+phase+clock*(.7+1.3*n));
         vec3 p=vec3((v-.5)*vec2(4.1,5.57),.035+.04*spark);
         float start=.224*n+.28*destination.y/16.+.06*(1.+sin(phase*3.));
         float t=smoothstep(max(.0,start),start+.41,flow);
         float arch=4.*t*(1.-t);
         vec3 origin=(modelMatrix*vec4(p,1.)).xyz;
         vec3 dest=destination+vec3(0.,.86,-42.6);
         vec3 point=mix(origin,dest,t);
         float bend=2.3+1.4*sin(phase*4.+n*.78)+.45*sin(8.*t+n);
         vec3 spine=vec3(8.1*sin(phase)+bend*cos(phase),5.+sin(phase*3.)*.97+1.33*n,-42.6+8.1*cos(phase)-bend*sin(phase));
         point=mix(point,spine,.87*arch);
         point.y+=arch*(.64+.17*sin(v.y*17.+phase));
         point.x+=arch*.3*sin(n*9.+t*4.);
         alpha=(.025+smoothstep(.10,.5,detail))*(.056+.46*spark*spark)*arrival(v);
         alpha=alpha*(1.-.8*inspect)*(1.-t)+arch*(.09+.59*spark*spark)*(.24+.76*smoothstep(.04,.32,detail));
         alpha*=1.-.94*smoothstep(.86,1.,flow);
         vec4 mv=viewMatrix*vec4(point,1.);
         gl_Position=projectionMatrix*mv;
         gl_PointSize=clamp(density*(2.+spark*3.+3.*arch)/max(4.,-mv.z),1.,4.);
       }`,
     fragmentShader:`varying float alpha;
       void main(){float r=length(gl_PointCoord-.5);
         gl_FragColor=vec4(1.,.745,.38,alpha*(1.-smoothstep(.01,.5,r)));}`
   }))
   gold.frustumCulled=false;gold.renderOrder=2
   wall.add(gold)
   walls.push({id,params,grains})
 }
 return {
   bind(surface){
     for(const {grains} of walls){
       const dest=grains.attributes.destination
       for(let i=0;i<count;i++){
         const k=Math.floor(random()*surface.count)
         dest.setXYZ(i,surface.getX(k),surface.getY(k),surface.getZ(k))
       }
       dest.needsUpdate=true
     }
   },
   tick(id,mix,hover,dt,d){
     for(const w of walls){
       const p=w.params
       p.lit.value=T.math.damp(p.lit.value,w.id===hover?1:0,9,dt)
       p.nearby.value=w.id===id?mix:0
       atlas.layers.update(w.id,p,w.id===id?'close':'wall',d)
     }
   }
 }
}
