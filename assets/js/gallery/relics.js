import * as T from '../entrance-core.js'
import {Z as Geometry,W as Attribute,qa as Points} from '../module-core-2.js'
import {lite} from '../resources.js'

// Azimuth starts at the southern entrance, positive towards the east.
// Each side runs from south to north and turns towards the rear doorway.
// Numbers are the caption IDs. The atlas resolves the swapped first two files.
export const bays=[
  [1,2,3,4,5], [6,7,8], [16,15,14], [13,12,11,10,9]
]
const at=[4,5,6,7,8,9,10,11,13,14,15,16,17,18,19,20]
const common=`
 uniform sampler2D paint;
 uniform float clock,formation,invitation,phase;
 varying vec2 v;
 float breathe(vec2 uv){
   return .5+.5*sin(clock*.53+phase+uv.x*1.6-uv.y*2.);
 }
 float arrival(vec2 uv){
   return smoothstep(-.23,.15,invitation*1.28-uv.y-.12*sin(uv.x*3.+phase));
 }
`
export function procession(room,maps,uniforms){
 const plane=new T.Plane(4.03,5.57)
 const grains=new Geometry()
 const positions=new Float32Array((lite?1820:4800)*3)
 let seed=984
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let i=0;i<positions.length;i++)positions[i]=random()
 grains.setAttribute('position',new Attribute(positions,3))
 for(const [index,id] of bays.flat().entries()){
   const angle=at[index]*Math.PI/12
   const wall=new T.Group()
   wall.name='Arhat-'+id
   wall.position.set(15.26*Math.sin(angle),3.02,15.26*Math.cos(angle))
   wall.rotation.y=angle+Math.PI
   room.add(wall)
   const params={...uniforms,paint:{value:maps[id-1]},phase:{value:angle*3.}}
   const fresco=new T.Mesh(plane,new T.Shader({
     uniforms:params,
     vertexShader:`varying vec2 v;
       void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
     fragmentShader:common+`
       float luminance(vec2 p){return dot(texture2D(paint,p).rgb,vec3(.3,.56,.14));}
       void main(){
         vec3 raw=texture2D(paint,v).rgb;
         vec2 side=min(v,1.-v);
         float edge=min(side.x,side.y*1.38);
         float light=.42+.58*smoothstep(.0,.20,edge);
         float beam=exp(-3.1*pow(abs(v.y-.71),2.));
         float grain=length(vec2(luminance(v+vec2(.007,0.))-luminance(v-vec2(.007,0.)),
                                 luminance(v+vec2(0.,.006))-luminance(v-vec2(0.,.006))));
         float l=dot(raw,vec3(.31,.58,.11));
         vec3 c=mix(raw,vec3(l)*vec3(1.,.81,.51),.29)*vec3(.84,.755,.65);
         c*=light*(.59+.315*beam)*(.62+.38*arrival(v));
         c+=vec3(.06,.073,.063)*(1.-l);
         c+=vec3(.53,.30,.066)*grain*(.18+.64*breathe(v))*light;
         float fillet=1.-smoothstep(.002,.005+fwidth(edge),abs(edge-.018));
         c=mix(c,vec3(.51,.335,.147),fillet*.79);
         gl_FragColor=vec4(c,1.);
       }`
   }))
   wall.add(fresco)
   // Grains originate on the painted contours, then loosen into the air.
   // Both the star field and the statue share the same formation playhead.
   const gold=new Points(grains,new T.Shader({
     uniforms:params,transparent:true,blending:T.additive,depthWrite:false,
     vertexShader:common+`
       varying float alpha;
       uniform float density;
       float value(vec2 p){return dot(texture2D(paint,p).rgb,vec3(.34,.53,.13));}
       void main(){
         v=position.xy;
         float n=position.z;
         float detail=abs(value(v+vec2(.009,0.))-value(v-vec2(.009,0.)))+
                      abs(value(v+vec2(0.,.007))-value(v-vec2(0.,.007)));
         float t=fract(n*16.+clock*.063);
         float lift=smoothstep(.81,.995,n)*t*t;
         float spark=.5+.5*sin(n*144.+phase+clock*(.9+1.7*n));
         vec3 p=vec3((v-.5)*vec2(4.03,5.57),.025+.055*spark);
         p+=vec3(.29*sin(4.*t+n*35.),1.4+1.8*t,1.+2.2*formation)*lift;
         alpha=.71*(.035+smoothstep(.08,.48,detail))*(.11+.85*spark*spark)*arrival(v);
         alpha*=(1.-smoothstep(.76,1.,t)*step(.81,n))*(.65+.35*breathe(v));
         vec4 mv=modelViewMatrix*vec4(p,1.);
         gl_Position=projectionMatrix*mv;
         gl_PointSize=clamp(density*(2.8+spark*4.1+3.*lift)/max(4.,-mv.z),1.25,4.2);
       }`,
     fragmentShader:`varying float alpha;
       void main(){
         float r=length(gl_PointCoord-.5);
         gl_FragColor=vec4(1.,.723,.286,alpha*(1.-smoothstep(.01,.5,r)));
       }`
   }))
   gold.frustumCulled=false
   gold.renderOrder=2
   wall.add(gold)
 }
}
