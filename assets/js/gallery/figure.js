import {model as loadModel} from '../resources.js'
import * as T from '../entrance-core.js'
import {Z as Geometry,W as Attribute} from '../module-core-2.js'

// Uniform samples on the triangulated surface, with extra density on the face.
// Deterministic sampling keeps the same gold grains when walking backwards.
function sample(g,count){
 const pos=g.attributes.position,n=g.attributes.normal,ix=g.index.array
 const a=new T.Vec3(),b=a.clone(),c=a.clone()
 const area=new Float32Array(ix.length/3)
 let sum=0,seed=984
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let i=0;i<ix.length;i+=3){
   a.fromBufferAttribute(pos,ix[i]);b.fromBufferAttribute(pos,ix[i+1]);c.fromBufferAttribute(pos,ix[i+2])
   // R03 is measured from the lotus base. Sample the main face and smaller crown faces separately.
   const weight=a.z<-.7 ? .14 : a.y>13.15&&a.z>.42 ? 3.4 : a.y>11.53&&a.z>.94 ? 3 : 1
   sum+=b.sub(a).cross(c.sub(a)).length()*weight
   area[i/3]=sum
 }
 const points=new Float32Array(count*3),normal=new Float32Array(count*3)
 for(let i=0;i<count;i++){
   const pick=rand()*sum
   let lo=0,hi=area.length-1
   while(lo<hi){const m=(lo+hi)>>1;if(pick>area[m])lo=m+1;else hi=m}
   const k=lo*3,u=Math.sqrt(rand()),v=rand()*u
   for(const attr of [pos,n]){
     a.fromBufferAttribute(attr,ix[k]).multiplyScalar(1-u)
     b.fromBufferAttribute(attr,ix[k+1]).multiplyScalar(u-v)
     c.fromBufferAttribute(attr,ix[k+2]).multiplyScalar(v)
     a.add(b).add(c).toArray(attr===pos?points:normal,3*i)
   }
 }
 const geo=new Geometry()
 geo.setAttribute('position',new Attribute(points,3))
 geo.setAttribute('normal',new Attribute(normal,3))
 return geo
}
// A common arrival front for the airborne grains and the gold under them.
// The front follows the low hem first, then the folds, hands and crown.
export const arrivalFront=`
 float front(vec3 p){
   float h=clamp(p.y/15.2912,0.,1.);
   return .397+.388*h+.016*sin(2.4*p.y+1.35*p.x)+.012*cos(2.*p.z-1.44*p.x);
 }`
const shared=`
 uniform float formation,flow;
 ${arrivalFront}
 float seed(vec3 p){
   p=fract(p*vec3(.1031,.1030,.0973));
   p+=dot(p,p.yzx+33.33);
   return fract((p.x+p.y)*p.z);
 }

`
// 1-1 section, A-sec2 / etqbx, outlines 67B and 67D–67F.
// Horizontal profile midpoints move south by about 1.1 m from the skirt
// at 1.5 m to the head at 12.6 m. R03 already includes part of that lean.
// Add only the residual in depth, keeping the 5-5 elevation and lotus fixed.
export function inclination(y){
 const t=Math.min(1,Math.max(0,(y-1.1)/6.7))
 const u=Math.min(1,Math.max(0,(y-11.7)/3.6))
 return .47*t*t*(3-2*t)+.105*u*u*(3-2*u)
}
export async function figure(room,uniforms,count){
 const scene=await loadModel('guanyin')
 scene.updateMatrixWorld(true)
 let model
 scene.traverse(m=>{if(m.isMesh)model=m})
 const g=model.geometry
 // Decode the quantized source into metres before evaluating the lighting.
 const positions=new Float32Array(g.attributes.position.count*3),normals=new Float32Array(positions.length)
 const v=new T.Vec3()
 for(let i=0;i<positions.length/3;i++){
   v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(model.matrixWorld).toArray(positions,3*i)
   v.fromBufferAttribute(g.attributes.normal,i).transformDirection(model.matrixWorld).toArray(normals,3*i)
 }
 for(let i=0;i<positions.length;i+=3){
   const y=positions[i+1],slope=(inclination(y+.005)-inclination(y-.005))/.01
   positions[i+2]+=inclination(y)
   v.fromArray(normals,i)
   v.y-=slope*v.z
   v.normalize().toArray(normals,i)
 }
 g.setAttribute('position',new Attribute(positions,3))
 g.setAttribute('normal',new Attribute(normals,3))
 g.computeBoundingSphere()
 const body=new T.Mesh(g,new T.Shader({
   uniforms,side:T.twoSides,
   vertexShader:`
    attribute vec4 color;
    varying vec3 p,n,eye;
    varying float ao;
    void main(){
      p=position;n=normal;ao=color.r;
      eye=cameraPosition-(modelMatrix*vec4(p,1.)).xyz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
   fragmentShader:shared+`
    varying vec3 p,n,eye;
    varying float ao;
    void main(){
      float grain=seed(floor(p*245.));
      float stage=flow-front(p);
      if(stage<.025+.12*grain)discard;
      vec3 N=normalize(n),V=normalize(eye);
      if(!gl_FrontFacing)N=-N;
      vec3 L=normalize(vec3(-.58,.89,.62));
      float key=max(0.,dot(L,N));
      float rim=pow(1.-clamp(dot(N,V),0.,1.),2.7);
      float sheen=pow(max(0.,dot(N,normalize(L+V))),32.);
      float fill=max(0.,dot(normalize(vec3(.83,.32,-.22)),N));
      float shade=.25+.75*sqrt(ao);
      vec3 c=vec3(.186,.084,.041)+vec3(.835,.617,.329)*key+vec3(.395,.226,.097)*fill;
      // Soft reflected light from below keeps the eyes visible as the camera tilts.
      float head=smoothstep(10.95,11.65,p.y);
      float reflected=max(0.,dot(N,normalize(vec3(.28,-.45,1.))));
      c+=vec3(.26,.182,.103)*reflected*head*(1.-key);
      c*=shade*mix(.90+.17*grain,.96+.07*grain,head);
      c+=vec3(1.,.82,.44)*((.435-.165*head)*sheen*shade+.49*rim);
      float rear=max(0.,dot(N,normalize(vec3(-p.x,13.5-p.y,-3.8))));
      c+=vec3(1.,.561,.154)*(.52*rear+.085)*rim*smoothstep(.45,.95,formation);
      c+=vec3(.78,.42,.13)*(.14+.86*grain)*(1.-smoothstep(.025,.155,stage));
      gl_FragColor=vec4(c,1.);
    }`
 }))
 body.position.y=.86
 room.add(body)
 // Keep the same vertices from their wall of origin to their permanent resting place.
 return sample(g,count)
}
