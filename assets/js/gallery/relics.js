import * as T from '../entrance-core.js'
import {Z as Geometry,W as Attribute,qa as Points} from '../module-core-2.js'
import {lite} from '../resources.js'
import {arrivalFront} from './figure.js'
import {layout,movement} from './layers.js'

// South entrance, increasing towards east. Caption order follows the surveyed walls.
export const bays=[[1,2,3,4,5],[6,7,8],[16,15,14],[13,12,11,10,9]]
// One south portal, then a full bay for each distinct painting.
export const bayCount=bays.flat().length+1, bayAngle=2*Math.PI/bayCount
export const stations=bays.flat().map((_,i)=>(i+1)*bayAngle)
export const pictureWidth=4.78,pictureHeight=id=>pictureWidth*layout(id).height/300
export const wallRadius=15.53,wallY=3.735,wallWidth=2*wallRadius*Math.tan(bayAngle/2),wallHeight=7
const common=`
 uniform sampler2D paint;
 uniform vec2 size;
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
 const count=lite?3000:innerWidth<650?4063:7813
 const restingCount=lite?1152:2880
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
       uniform float artId,motion;
       uniform vec4 halo;
       ${movement}
       void main(){
         vec2 uv=(v-.5)/size+.5;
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
         // Pigmented mounting occupies the small differences in plate aspect.
         float silk=.72+.16*cos(85.*rim)+.12*sin(v.y*3.);
         vec3 under=vec3(.17,.087,.045)*silk+line*vec3(.48,.29,.123);
         under*=1.-.49*formation-.23*(inspect-nearby);
         c=mix(c,under,1.-smoothstep(-.003,.001,rim));
         gl_FragColor=vec4(c,1.);
       }`
   })))
   const grains=new Geometry(),positions=new Float32Array(count*3)
   for(let i=0;i<positions.length;i++)positions[i]=random()
   grains.setAttribute('position',new Attribute(positions,3))
   grains.setAttribute('destination',new Attribute(new Float32Array(count*3),3))
   grains.setAttribute('surfaceNormal',new Attribute(new Float32Array(count*3),3))
   grains.setAttribute('wallGrain',new Attribute(new Float32Array(count).fill(1,0,restingCount),1))
   grains.setDrawRange(0,restingCount)
   const gold=new Points(grains,new T.Shader({
     uniforms:params,transparent:true,blending:T.additive,depthWrite:false,
     vertexShader:common+`
       ${arrivalFront}
       attribute vec3 destination,surfaceNormal;
       attribute float wallGrain;
       varying vec3 tint;
       varying vec2 trail;
       varying float alpha;
       uniform float density,motion;
       float value(vec2 p){return dot(texture2D(paint,p).rgb,vec3(.34,.53,.13));}
       void main(){
         v=position.xy;
         float n=position.z;
         float lane=floor(n*3.);
         float scatter=fract(n*3.)-.5;
         float wave=sin(phase*3.+1.83*lane);
         float pulse=.5+.5*sin(n*137.+phase+clock*(.72+v.x*.94));
         // Weave several narrow, staggered currents. Their arrival time follows
         // surface height, while speed and lift vary from one wall to the next.
         float landing=front(destination)+.045*wave+.13*scatter+.05*(v.x-.5);
         float duration=.368+.026*cos(phase+lane*2.4)+.048*(v.y-.5);
         float leave=max(.0,landing-duration);
         float t=smoothstep(leave,landing,flow);
         float arch=4.*t*(1.-t);
         float detail=0.;
         if(t<.95){
           detail=abs(value(v+vec2(.009,0.))-value(v-vec2(.009,0.)))+
                  abs(value(v+vec2(0.,.007))-value(v-vec2(0.,.007)));
         }
         vec3 local=vec3((v-.5)*size*vec2(${wallWidth},${wallHeight.toFixed(2)}),.035+.04*pulse);
         vec3 start=(modelMatrix*vec4(local,1.)).xyz;
         vec3 axis=vec3(0.,0.,-42.6);
         vec3 dest=axis+destination+vec3(0.,.86,0.);
         float sparkle=smoothstep(.978,1.,v.x);
         dest+=surfaceNormal*(.009+sparkle*(.04+.12*pulse));
         vec3 point=mix(start,dest,t);
         float bank=sin(phase);
         float winding=.58*sin(phase*3.)+.32*bank;
         float a=phase+motion*(winding*t+.071*sin(6.283*t+phase));
         vec3 radial=vec3(sin(a),0.,cos(a));
         vec3 tangent=vec3(cos(a),0.,-sin(a));
         // Narrow along a moving path, keeping the radial speed continuous.
         // Each current rises with the advancing edge of the figure.
         float crest=smoothstep(.33,.93,flow);
         float rise=.55+.85*sin(phase*4.)+.32*wave;
         vec3 stream=axis+radial*(${wallRadius}*(1.-t))+tangent*(.31*wave+.17*scatter);
         stream.y=mix(${wallY}+.68*sin(phase*6.),2.5+12.4*crest,t*t);
         stream.y+=motion*arch*(rise+1.6*crest)+.125*sin(7.*t+v.y*6.+clock*.56)+.18*scatter;
         float braid=smoothstep(.0,.31,t)*(1.-smoothstep(.63,1.,t));
         point=mix(point,stream,(.962+.033*v.x)*braid);
         point.y+=motion*.61*arch;
         float rim=smoothstep(.06,.37,detail);
         float idle=(.025+rim)*(.06+.42*pulse*pulse)*arrival(v)*(1.-.91*inspect);
         float airborne=(.043+.38*pulse*pulse)*(.26+.74*rim);
         // Let fine pigment catch light just before it leaves the wall.
         float lift=smoothstep(leave-.055,leave+.012,flow)*smoothstep(0.,.13,flow);
         airborne*=.27+.73*smoothstep(.13,.48,braid);
         float f=clamp(dot(surfaceNormal,vec3(-.5,.7,.55)),0.,1.);
         float finalLight=(.17+.83*pulse)*(.081+.225*f)+sparkle*.43*pulse;
         // Ease the last sparkles off the eyes and the hands as the gold sets.
         float face=smoothstep(11.43,11.85,destination.y)*(1.-smoothstep(13.08,13.34,destination.y));
         float hand=smoothstep(1.42,1.93,destination.z)*(1.-smoothstep(10.31,10.6,destination.y));
         finalLight*=1.-max(.79*face,.55*hand);
         float settle=smoothstep(.78,1.,t);
         float linger=1.-smoothstep(.01,.145,flow-landing);
         alpha=mix(idle*max(wallGrain,.37*lift),airborne,smoothstep(.0,.18,t));
         alpha=mix(alpha,finalLight+linger*(.056+.18*pulse),settle);
         tint=mix(vec3(1.,.62,.21),vec3(1.,.9,.6),.29+.5*n+.2*settle);
         vec4 mv=viewMatrix*vec4(point,1.);
         gl_Position=projectionMatrix*mv;
         float grainSize=mix(2.+pulse*2.4,.86+n*1.85+sparkle*2.2,settle);
         vec3 direction=mat3(viewMatrix)*(dest-start+tangent*(winding*7.));
         vec2 screen=direction.xy+mv.xy*direction.z/max(1.,-mv.z);
         trail=vec2(screen.x,-screen.y)/max(.01,length(screen))*(arch*motion);
         gl_PointSize=clamp(density*(grainSize+.82*arch)/max(3.,-mv.z),1.,4.5);
       }`,
     fragmentShader:`varying float alpha;varying vec3 tint;varying vec2 trail;
       void main(){
         vec2 p=gl_PointCoord-.5;
         float crosswise=dot(p,vec2(-trail.y,trail.x));
         float r=sqrt(dot(p,p)+1.35*crosswise*crosswise);
         gl_FragColor=vec4(tint,alpha*(1.-smoothstep(.01,.5,r)));}`
   }))
   gold.frustumCulled=false;gold.renderOrder=2
   wall.add(gold)
   walls.push({id,params,grains})
 }
 return {
   sampleCount:count*walls.length,
   bind(surface,stride=1){
     const {position,normal}=surface.attributes
     // Stride across the seeded sample so each surface vertex is used exactly once.
     for(const [index,{grains}] of walls.entries()){
       const dest=grains.attributes.destination,dir=grains.attributes.surfaceNormal
       for(let i=0;i<count;i++){
         const slot=i*walls.length+index
         if(slot%stride)continue
         const k=slot/stride
         dest.setXYZ(i,position.getX(k),position.getY(k),position.getZ(k))
         dir.setXYZ(i,normal.getX(k),normal.getY(k),normal.getZ(k))
       }
       dest.needsUpdate=dir.needsUpdate=true
     }
     surface.dispose()
   },
   tick(id,mix,hover,dt,d){
     for(const w of walls){
       w.grains.setDrawRange(0,uniforms.flow.value>0?count:restingCount)
       const p=w.params
       p.lit.value=T.math.damp(p.lit.value,w.id===hover?1:0,9,dt)
       p.nearby.value=w.id===id?mix:0
       atlas.layers.update(w.id,p,w.id===id?'close':'wall',d)
     }
   }
 }
}
