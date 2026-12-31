import {procession,bayCount,bayAngle,wallHeight} from './relics.js'
import * as T from '../entrance-core.js'
import {va as Cylinder,ta as Box} from '../module-core-2.js'
import {a as merge} from '../module-core-1.js'
import {Z as Geometry,W as Attribute,qa as Points} from '../module-core-2.js'
import {figure} from './figure.js'
import {ornament,texture} from './timber.js'

import {center} from './circuit.js'
import {sky,cast} from './firmament.js'
export const threshold=4.9, endWalk=8.25
const tau=Math.PI*2
const smooth=T.math.smoothstep

// Layered galleries of vermilion columns, bronze mouldings and pierced windows.
function chamber(room,uniforms){
 const {clock}=uniforms
 const groups=new Map(),fires=[]
 function add(id,g,x,y,z,angle=0){
   g.rotateY(angle);g.translate(x,y,z)
   if(!groups.has(id))groups.set(id,[])
   groups.get(id).push(g)
 }
 const ring=(id,r,y,h)=>add(id,new Cylinder(r,r,h,96),0,y,0)
 const column=(id,x,y,z,r,h)=>add(id,new Cylinder(r,r,h,12),x,y,z)
 const span=r=>2*r*Math.tan(bayAngle/2)
 const low=wallHeight+.28,upper=12.87
 for(let i=0;i<bayCount;i++){
   const t=bayAngle*(i+.5),s=Math.sin(t),c=Math.cos(t)
   const mid=t+bayAngle*.5
   const panel=(id,r,y,w,h,d)=>add(id,new Box(w,h,d),r*s,y,r*c,t)
   const cross=(id,r,y,w,h,d)=>add(id,new Box(w,h,d),r*Math.sin(mid),y,r*Math.cos(mid),mid)
   if(i===bayCount-1){
     // Bridge the last corridor beam to the reveal between the two south posts.
     for(const sign of [-1,1]){
       add('red',new Box(.28,low,4.15),sign*2.94,low/2,17.18)
       add('bronze',new Box(.31,.12,4.15),sign*2.94,5.19,17.18)
       add('red',new Box(.28,5.3,.34),sign*3.04,2.65,19.08)
     }
     cross('dark',19.2,13.5,span(19.2)+.08,17,.26)
     cross('red',17.28,5.22,5.75,.18,3.64)
     for(const z of [16.3,17.43,18.56])cross('teal',z,5.07,5.75,.13,.2)
     cross('red',15.52,6.17,span(15.52),2.18,.34)
     cross('vine',15.3,6.11,5.42,.76,.09)
     for(const y of [5.15,5.68,6.54])cross('bronze',15.29,y,5.62,.075,.17)
   }else{
     cross('dark',19.2,11,span(19.2)+.08,22,.25)
     cross('red',15.48,.13,span(15.48),.26,.32)
     cross('gold',15.47,.225,span(15.47),.022,.38)
   }
   if(c<.8&&i%2===0){
     for(let j=-2;j<=2;j++){
       const a=t+j*.044,r=6.25+.19*Math.abs(j),xx=r*Math.sin(a),zz=r*Math.cos(a)
       const h=.3+.16*(2-Math.abs(j))
       column('bronze',xx,h*.5,zz,.051,h)
       column('gold',xx,h,zz,.139,.045)
       column('bronze',xx,.08,zz,.15,.16)
       column('lamp',xx,h+.07,zz,.034,.11)
       fires.push(xx,h+.11,zz)
     }
   }
   const x=15.3*s,z=15.3*c
   column('red',x,10,z,.26,20)
   add('arm',cast('arms',[.69,.58,-.61]),x,low-.51,z,t)
   add('arm',cast('arms',[.69,.56,-.6]),x,upper-.49,z,t)
   for(const y of [low,upper]){
     add('rail',cast('rail',[.854*span(15.28)/4.02,.82,-1]),15.28*Math.sin(mid),y+1.13,15.28*Math.cos(mid),mid)
   }
   for(const y of [.3,low-.54,upper-.55,18.5]){
     column('bronze',x,y,z,.43,.19)
     column('gold',x,y+.12,z,.44,.045)
   }
   for(const y of [low,upper,18.85]){
     if(y>18){
       panel('bronze',15.28,y-.37,.91,.16,.93)
       panel('red',15.28,y-.21,1.3,.19,1.15)
       panel('teal',15.2,y,1.7,.4,1.6)
       for(const sign of [-1,1]){
         const a=t+sign*.054
         add('red',new Box(.32,.16,1.88),15.15*Math.sin(a),y+.23,15.15*Math.cos(a),a)
         add('gold',new Box(.33,.056,1.94),15.15*Math.sin(a),y+.14,15.15*Math.cos(a),a)
       }
       panel('red',15.2,y+.27,2.4,.2,2.1)
       panel('bronze',15.2,y+.43,3.2,.13,2.5)
       panel('gold',15.2,y+.51,3.24,.03,2.54)
     }
     for(const [key,h,dy] of [['red',.52,.84],['gold',.06,.54],['teal',.22,1.19]]){
       cross(key,15.6,y+dy,span(16.3),h,1.4)
     }
     cross('vine',14.86,y+.843,span(14.86)-.2,.465,.09)
     // Keep the face of each mural clear. Only alternate lower posts carry lamps.
     if(y!==low||i%2||i===(bayCount-1)/2)continue
     const lx=s*14.78,lz=c*14.78
     column('bronze',lx,y-.52,lz,.028,1.04)
     column('lamp',lx,y-1.45,lz,.19,.92)
     for(const dy of [-.33,.33])column('bronze',lx,y-1.45+dy,lz,.198,.028)
     fires.push(lx,y-1.45,lz)
     for(let k of [-.49,.49])column('gold',lx,y-1.45+k,lz,.22,.08)
     column('red',lx,y-2.24,lz,.045,.53)
   }
 }
 for(let i=0;i<5;i++){
   const r=20-2.25*i
   add(i%2?'teal':'red',new Cylinder(r-2.25,r,1,48,1,true),0,20.5+i,0)
   add('bronze',new Cylinder(r,r,.24,48,1,true),0,20+i,0)
   for(let k=0;k<32;k++){
     const a=tau*k/32
     const rib=new Box(.155,.16,2.47)
     rib.rotateX(.4182)
     add('bronze',rib,(r-1.125)*Math.sin(a),20.44+i,(r-1.125)*Math.cos(a),a)
   }
   add('gold',new Cylinder(r+.02,r+.02,.055,48,1,true),0,19.9+i,0)
 }
 for(const [id,r,y,h] of [['dark',4.42,.14,.28],['gold',4.44,.29,.04],['red',3.95,.42,.22],['gold',3.96,.54,.04],['bronze',3.46,.69,.29],['altar',3.47,.85,.04]])ring(id,r,y,h)
 for(let i=0;i<40;i++){
   const a=i*tau/40
   add('bronze',new Cylinder(.18,.31,.47,8),Math.sin(a)*3.46,.61,Math.cos(a)*3.46,a)
 }
 const wood=texture('assets/murals/timber.jpg')
 wood.wrapS=wood.wrapT=T.Repeat
 sky(room,uniforms,wood,bayCount,low,upper)
 const colors={altar:[.27,.12,.047],arm:[.33,.147,.064],rail:[.36,.146,.063],vine:[1,1,1],dark:[.035,.045,.05],red:[.235,.084,.047],bronze:[.52,.28,.09],teal:[.044,.19,.18],gold:[.87,.59,.237],lamp:[1,.75,.29]}
 for(const [id,batch] of groups){
   const mat=new T.Shader({side:T.twoSides,uniforms:{...uniforms,wood:{value:wood},scrollwork:{value:ornament('scrollwork')},rosette:{value:ornament('lotus')},tone:{value:new T.Vec3(...colors[id])},clock},
    vertexShader:`varying vec3 p,n; varying vec2 st;
    void main(){p=position;n=normal;st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`uniform vec3 tone; uniform sampler2D wood,scrollwork,rosette;uniform float clock,formation,inspect,flow;
    varying vec3 p,n; varying vec2 st;
    void main(){
     vec2 uv=vec2(p.x+p.z,p.y)*.4;
     float base=texture2D(wood,uv).r;
     float radius=length(p.xz);
     float glow=pow(max(.0,cos((p.y-${low-1.45})*.966)),3.);
     float sector=atan(p.x,p.z)*${bayCount}.;
     float lightPool=pow(.5-.5*cos(sector),3.)*glow;
     vec3 c=tone*(.3+.95*base)*(.5+.24*glow+.45*abs(n.x)+.32*n.y);
     c*=.83+.23*max(0.,dot(n,normalize(vec3(-p.x,3.,-p.z))));
     c+=vec3(.21,.093,.033)*lightPool*base;
     ${id==='vine'?`
       vec3 vines=texture2D(scrollwork,st).rgb;
       c=vines*(.37+.19*base);
     `:''}
     ${id==='arm'||id==='rail'?`
       c*=1.38+.35*abs(n.z);
       c+=vec3(.175,.092,.038)*max(n.y,0.);
     `:''}
     if(radius>7.&&p.y>19.89){
       float row=floor(p.y-20.);
       float h=fract(p.y-20.);
       float angle=atan(p.z,p.x)/6.2831853;
       float u=abs(fract(angle*32.+.5*mod(row,2.))-.5);
       float petal=.46*(1.-pow(abs(2.*h-1.),1.46));
       float vein=exp(-abs(u-.15*sin(3.14159*h))*125.);
       float veins=exp(-abs(u-petal)*52.)+.65*exp(-abs(u-.78*petal)*67.);
       c*=.56+.14*cos((p.y-20.1)*6.283);
       c+=vec3(.24,.135,.047)*(veins+.39*vein)*(.56+.44*formation);
       c+=vec3(.025,.068,.063)*(1.-smoothstep(petal-.02,petal+.02,u));
     }
     if(radius<4.55){
       float falloff=exp(-pow((radius-3.15)*1.72,2.));
       c+=vec3(.46,.22,.062)*falloff*max(n.y,.0);
       c*=.76+.24*sin(40.*atan(p.z,p.x))*max(0.,1.-abs(n.y));
     }
     ${id==='lamp'?`c=vec3(.91,.416,.124)+vec3(.33,.393,.34)*sin(st.y*3.14);c*=.97+.03*sin(clock*2.+p.x);c*=1.-.095*step(.89,fract(st.y*8.));`:''}
     ${id==='gold'?`c+=tone*.245;`:''}
     ${id==='altar'?`
       vec4 flower=texture2D(rosette,p.xz/6.96+.5);
       c=mix(vec3(.106,.066,.042)+.12*base,flower.rgb*.9,flower.a);
       c+=vec3(.47,.24,.065)*(.39+.58*formation)*exp(-radius*radius*.48);
       c+=vec3(.65,.38,.13)*exp(-abs(radius-3.405)*25.);
       // Twin contact shadows meet each pair of feet as the grains settle.
       vec2 delta=vec2(abs(p.x)-2.63,p.z-1.10);
       float yaw=p.x>0. ? .413 : .43;
       vec2 local=mat2(cos(yaw),-sin(yaw),sin(yaw),cos(yaw))*delta;
       vec2 pad=vec2(abs(local.x)-.187,local.y-.026)/vec2(.196,.293);
       float contact=exp(-dot(pad,pad))+.25*exp(-dot(delta,delta)*5.);
       c*=1.-.79*smoothstep(.416,.522,flow)*min(1.,contact);
     `:''}
     c=mix(c,vec3(.042,.067,.073),.34*smoothstep(4.,19.,radius));
     c*=1.-.36*smoothstep(7.,13.,p.y)+.13*smoothstep(17.,23.,p.y);
     c*=1.-.31*formation*smoothstep(6.,14.,radius)-.16*inspect;
     ${id==='lamp'?`c*=.84-.65*inspect;`:''}
     gl_FragColor=vec4(c,1.);
    }`})
   room.add(new T.Mesh(merge(batch),mat))
   for(const g of batch)g.dispose()
 }
 const ceiling=new T.Mesh(new T.Plane(18,18),new T.Shader({
   uniforms:{...uniforms,map:{value:ornament('lotus')},well:{value:ornament('well')}},
   vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec2 v;uniform sampler2D map,well;uniform float formation;
     void main(){
       vec4 paint=texture2D(map,v);
       vec2 q=v-.5;
       float r=length(q);
       vec4 frame=texture2D(well,v);
       vec3 c=mix(vec3(.09,.155,.15),frame.rgb,frame.a);
       c=mix(c,paint.rgb,paint.a*(1.-smoothstep(.29,.44,r)));
       c*=.34+.28*formation;
       c+=vec3(1.,.735,.35)*(.18+.26*formation)*exp(-r*r*57.);
       gl_FragColor=vec4(c,1.);
     }`
 }))
 ceiling.rotation.x=Math.PI/2;ceiling.position.y=24.98
 room.add(ceiling)
 const lights=new Geometry()
 lights.setAttribute('position',new Attribute(new Float32Array(fires),3))
 const flames=new Points(lights,new T.Shader({
   uniforms,transparent:true,blending:T.additive,depthWrite:false,
   vertexShader:`
     uniform float clock,inspect,formation;
     varying float power;
     void main(){
       vec4 mv=modelViewMatrix*vec4(position,1.);
       float k=position.y>3.?1.:.48;
       mv.z+=.23*k;
       gl_Position=projectionMatrix*mv;
       gl_PointSize=clamp(2300.*k/max(1.,-mv.z),2.,286.);
       power=(.34+.045*sin(clock*4.6+position.x*21.)+.04*cos(clock*8.7+position.z))*(1.-.89*inspect-.42*formation);
     }`,
   fragmentShader:`
     varying float power;
     void main(){
       vec2 xy=gl_PointCoord-.5;
       float r=length(xy);
       float f=exp(-r*10.)+.59*exp(-r*32.);
       gl_FragColor=vec4(1.,.53,.12,power*f*(1.-smoothstep(.35,.5,r)));
     }`
 }))
 flames.renderOrder=3
 room.add(flames)
}

// A wash of light remains fixed in the hall, with no disc attached to the head.
function backlight(room,uniforms){
 const plane=`varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
 const screen=new T.Mesh(new T.Plane(27,24),new T.Shader({
   uniforms,transparent:true,depthWrite:false,blending:T.additive,vertexShader:plane,
   fragmentShader:`uniform float clock,formation,invitation;
    varying vec2 p;
    void main(){
      float height=p.y+12.;
      float k=clamp(height/20.,0.,1.);
      float u=p.x/(3.9+3.1*k);
      float strand=.56+.24*cos(13.*u+sin(6.*u+.16*clock))+.15*sin(29.*u-clock*.09);
      float curtain=exp(-u*u*1.45)*(.074+.15*strand)*smoothstep(0.,3.,height);
      float light=exp(-.72*abs(p.x)-.05*height)*.41*(1.-formation);
      float foot=exp(-.095*p.x*p.x-.42*pow(abs(height-1.55),2.));
      float fall=1.-smoothstep(17.,23.95,height);
      float veil=exp(-.12*p.x*p.x-.036*(height-13.)*(height-13.));
      float power=(curtain+light+.34*foot+.27*veil*formation)*fall;
      gl_FragColor=vec4(1.,.537,.169,power*invitation*(.28+.72*formation));
    }`
 }))
 screen.position.set(0,12,-3.3)
 room.add(screen)

}

// Seeded motes rise through the shaft before the first surface grains settle.
function incense(room,uniforms){
 let seed=984
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const specs=[]
 for(let i=0;i<2400;i++)specs.push(random(),random(),random())
 const g=new Geometry()
 g.setAttribute('position',new Attribute(new Float32Array(specs),3))
 const sparks=new Points(g,new T.Shader({
   uniforms,transparent:true,depthWrite:false,blending:T.additive,
   vertexShader:`
     uniform float clock,formation,invitation,density;
     varying float v;
     void main(){
       float u=fract(position.y+clock*(.007+.018*position.x));
       float angle=position.z*6.283+clock*.086+u*1.6;
       float radius=(1.1+7.*position.x)*(.52+.48*formation);
       float y=.868+u*(6.4+12.6*formation);
       vec3 p=vec3(cos(angle)*radius,y,sin(angle)*radius*.47);
       vec4 eye=modelViewMatrix*vec4(p,1.);
       gl_Position=projectionMatrix*eye;
       float pulse=.5+.5*cos(position.y*136.+clock*(.76+position.z));
       v=invitation*(.19+.58*pulse*pulse)*smoothstep(.0,.11,u)*(1.-smoothstep(.59,.99,u));
       v*=1.-.52*formation;
       gl_PointSize=clamp(density*(1.3+2.95*position.z)/max(6.,-eye.z),1.,3.8);
     }`,
   fragmentShader:`varying float v;
     void main(){gl_FragColor=vec4(1.,.73,.32,v*(1.-smoothstep(.06,.48,length(gl_PointCoord-.5))));}`
 }))
 sparks.frustumCulled=false
 sparks.renderOrder=3
 room.add(sparks)
}

export function rotunda(scene,clock,renderer,atlas,reduced){
 const room=new T.Group()
 room.position.z=center
 room.visible=false
 scene.add(room)
 const uniforms={clock,flow:{value:0},inspect:{value:0},formation:{value:0},density:{value:10},invitation:{value:0}}
 chamber(room,uniforms)
 const murals=procession(room,atlas,uniforms,reduced)
 backlight(room,uniforms)
 incense(room,uniforms)
 // Reserve a dispersed share of the existing grains for both attendants.
 // The main image can finish independently on a slow connection.
 const stride=13
 let pairSurface=null,pairReady=false,pairLoading=false,pairRetry=0
 function bindPair(){
   if(!ready||!pairSurface)return
   murals.bind(pairSurface,stride)
   pairSurface=null;pairReady=true
 }
 let ready=false,loading=false,retryAt=0,attempts=0
 function frame(walk,camera,d,focus,id,mix,hover,dt){
   if(walk>1.45&&!loading&&!ready&&attempts<3&&performance.now()>retryAt){
     attempts++
     loading=true
     figure(room,uniforms,murals.sampleCount).then(surface=>{murals.bind(surface);ready=true;bindPair()}).catch(err=>{
       console.warn('造像加载失败',err)
       retryAt=performance.now()+15000
       loading=false
     })
   }
   if(walk>1.45&&!pairLoading&&performance.now()>pairRetry){
     pairLoading=true
     figure(room,uniforms,Math.ceil(murals.sampleCount/stride),true).then(surface=>{
       pairSurface=surface;bindPair()
     }).catch(error=>{
       console.warn('胁侍载入失败',error)
       pairLoading=false;pairRetry=performance.now()+15000
     })
   }
   room.visible=walk>4.85&&!focus
   uniforms.invitation.value=smooth(walk,5.03,6.03)
   if(!room.visible||walk<=threshold){
     uniforms.flow.value=uniforms.formation.value=0
     return
   }
   const u=(walk-threshold)/(endWalk-threshold)
   const lift=smooth(u,.72,1),tilt=smooth(walk,7.28,8.23)
   const mobile=camera.aspect<.85
   const approach=smooth(walk,5.27,6.13)
   const distance=T.math.lerp(24.74-7.18*(walk-threshold),10.64,approach)-1.98*smooth(walk,6.76,8.25)
   camera.position.set(-.04*lift,1.92+.37*approach+.78*lift,center+distance)
   const sight=2.77+.46*approach+6.54*tilt+.78*lift
   const aim=Math.atan2(sight-camera.position.y,distance-2.11)
   camera.rotation.x=T.math.lerp(camera.rotation.x,aim,smooth(u,.04,.34))-d.pitch*.018*tilt
   camera.rotation.y*=1-smooth(u,0,.26)
   camera.fov=T.math.lerp(camera.fov,mobile?81:65,approach)
   camera.fov=T.math.lerp(camera.fov,mobile?74:46,tilt)
   // Keep both raised palms within a narrow viewport during the lower reveal.
   const lower=smooth(walk,6.62,7.42)*(1-smooth(walk,7.6,8.16))
   const fit=360/Math.PI*Math.atan(3.71/(camera.aspect*(distance-1.74)))
   camera.fov+=Math.max(0,Math.min(107,fit)-camera.fov)*lower
   uniforms.inspect.value=id?mix:0
   // A near-linear middle avoids the speed surge from nesting smoothsteps.
   // Ease only the ends and limit catch-up after a slow model download.
   const x=Math.min(1,Math.max(0,(walk-6.65)/1.54))
   const target=ready?x*(.85+.15*x*(3-2*x)):0
   const previous=uniforms.flow.value
   uniforms.flow.value=reduced||x===0?target:Math.min(target,previous+dt*.54)
   uniforms.formation.value=smooth(uniforms.flow.value,.24,.95)
   uniforms.density.value=renderer.domElement.height/85
   murals.tick(id,mix,hover,dt,d)
 }
 frame.hasPair=()=>pairReady&&uniforms.flow.value>.72
 frame.sharpen=atlas.sharpen
 return frame
}
