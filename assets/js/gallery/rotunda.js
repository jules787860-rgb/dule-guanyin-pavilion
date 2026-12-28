import * as T from '../entrance-core.js'
import {va as Cylinder,ta as Box} from '../module-core-2.js'
import {a as merge} from '../module-core-1.js'
import {Z as Geometry,W as Attribute,qa as Points} from '../module-core-2.js'
import {figure} from './figure.js'
import {ornament,texture} from './timber.js'

export const threshold=4.9, endWalk=8.25
const center=-42.6
const tau=Math.PI*2
const smooth=T.math.smoothstep

// Layered galleries of vermilion columns, bronze mouldings and pierced windows.
function chamber(room,clock){
 const groups=new Map(),fires=[]
 function add(id,g,x,y,z,angle=0){
   g.rotateY(angle);g.translate(x,y,z)
   if(!groups.has(id))groups.set(id,[])
   groups.get(id).push(g)
 }
 const ring=(id,r,y,h)=>add(id,new Cylinder(r,r,h,96),0,y,0)
 const column=(id,x,y,z,r,h)=>add(id,new Cylinder(r,r,h,12),x,y,z)
 for(let i=0;i<24;i++){
   const t=tau*(i+.5)/24,s=Math.sin(t),c=Math.cos(t)
   const panel=(id,r,y,w,h,d)=>add(id,new Box(w,h,d),r*s,y,r*c,t)
   if(c<.93){
     panel('dark',19.2,11,5.2,22,.25)
     for(let j=0;j<3;j++){
       const y=3.2+6.45*j
       panel('window',19.,y,4.6,5.8,.12)
       for(const dy of [-2.1,1.85])panel('bronze',18.88,y+dy,4.64,.074,.24)
       panel('red',18.88,y,.1,5.84,.19)
     }
   }
   if(c<.8){
     for(let j=-2;j<=2;j++){
       const a=t+j*.044,r=10.3+.22*Math.abs(j),xx=r*Math.sin(a),zz=r*Math.cos(a)
       const h=.54+.31*(2-Math.abs(j))
       column('bronze',xx,h*.5,zz,.051,h)
       column('gold',xx,h,zz,.139,.045)
       column('bronze',xx,.08,zz,.15,.16)
       column('lamp',xx,h+.07,zz,.034,.11)
       fires.push(xx,h+.11,zz)
     }
   }
   const x=15.3*s,z=15.3*c
   column('red',x,10,z,.33,20)
   for(const y of [.48,5.5,6.45,12,12.95,18.5,19.5]){
     column('bronze',x,y,z,.43,.19)
     column('gold',x,y+.12,z,.44,.045)
   }
   for(const y of [5.85,12.35,18.85]){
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
     const arc=t+tau/48
     for(const [key,h,dy] of [['red',.52,.84],['gold',.06,.54],['teal',.22,1.19]]){
       add(key,new Box(4.22,h,1.4),15.6*Math.sin(arc),y+dy,15.6*Math.cos(arc),arc)
     }
     add('vine',new Box(3.8,.465,.09),14.86*Math.sin(arc),y+.843,14.86*Math.cos(arc),arc)
     // Hanging silk lights along each inner balcony
     const lx=s*14.2,lz=c*14.2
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
 for(const [id,r,y,h] of [['dark',4.42,.14,.28],['gold',4.44,.29,.04],['red',3.95,.42,.22],['gold',3.96,.54,.04],['bronze',3.46,.69,.29],['gold',3.47,.85,.04]])ring(id,r,y,h)
 for(let i=0;i<40;i++){
   const a=i*tau/40
   add('bronze',new Cylinder(.18,.31,.47,8),Math.sin(a)*3.46,.61,Math.cos(a)*3.46,a)
 }
 const wood=texture('assets/murals/timber.jpg')
 wood.wrapS=wood.wrapT=T.Repeat
 const colors={vine:[1,1,1],dark:[.035,.045,.05],red:[.33,.099,.051],bronze:[.52,.28,.09],teal:[.044,.19,.18],gold:[.87,.59,.237],window:[.23,.18,.103],lamp:[1,.75,.29]}
 for(const [id,batch] of groups){
   const mat=new T.Shader({side:T.twoSides,uniforms:{wood:{value:wood},scrollwork:{value:ornament('scrollwork')},tone:{value:new T.Vec3(...colors[id])},clock},
    vertexShader:`varying vec3 p,n; varying vec2 st;
    void main(){p=position;n=normal;st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`uniform vec3 tone; uniform sampler2D wood,scrollwork;uniform float clock;
    varying vec3 p,n; varying vec2 st;
    void main(){
     vec2 uv=vec2(p.x+p.z,p.y)*.4;
     float base=texture2D(wood,uv).r;
     float radius=length(p.xz);
     float glow=pow(max(.0,cos((p.y-4.4)*.966)),3.);
     float sector=atan(p.z,p.x)*24.;
     float lightPool=pow(.5-.5*cos(sector),3.)*glow;
     vec3 c=tone*(.3+.95*base)*(.5+.24*glow+.45*abs(n.x)+.32*n.y);
     c*=.83+.23*max(0.,dot(n,normalize(vec3(-p.x,3.,-p.z))));
     c+=vec3(.21,.093,.033)*lightPool*base;
     ${id==='vine'?`
       vec3 vines=texture2D(scrollwork,st).rgb;
       c=vines*(.37+.19*base);
     `:''}
     ${id==='window'?`
       vec2 grid=abs(fract(st*vec2(9.,12.))-.5);
       float width=max(grid.x,grid.y);
       float border=smoothstep(.435,.48,width);
       float fret=1.-smoothstep(.019,.063,abs(grid.x+grid.y-.5));
       float cold=.28+.72*smoothstep(1.8,20.,p.y);
       float light=smoothstep(.0,.5,min(st.x,1.-st.x))*.24+.74;
       vec3 paper=vec3(.042,.182,.197)*cold+vec3(.175,.085,.024)*lightPool;
       c=mix(paper*light,vec3(.044,.042,.034),max(border,.75*fret));
     `:''}
     if(radius>7.&&p.y>19.89){
       c*=.61+.12*cos((p.y-20.1)*6.283);
     }
     if(radius<4.55){
       float falloff=exp(-pow((radius-3.15)*1.72,2.));
       c+=vec3(.46,.22,.062)*falloff*max(n.y,.0);
       c*=.76+.24*sin(40.*atan(p.z,p.x))*max(0.,1.-abs(n.y));
     }
     ${id==='lamp'?`c=vec3(.91,.416,.124)+vec3(.33,.393,.34)*sin(st.y*3.14);c*=.97+.03*sin(clock*2.+p.x);c*=1.-.095*step(.89,fract(st.y*8.));`:''}
     ${id==='gold'?`c+=tone*.245;`:''}
     c=mix(c,vec3(.042,.067,.073),.55*smoothstep(4.,19.,radius));
     gl_FragColor=vec4(c,1.);
    }`})
   room.add(new T.Mesh(merge(batch),mat))
   for(const g of batch)g.dispose()
 }
 const ceiling=new T.Mesh(new T.Plane(18,18),new T.Shader({
   uniforms:{map:{value:ornament('lotus')}},
   vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec2 v;uniform sampler2D map;
     void main(){
       vec4 paint=texture2D(map,v);
       vec3 c=mix(vec3(.09,.155,.15),paint.rgb,paint.a)*.22;
       gl_FragColor=vec4(c,1.);
     }`
 }))
 ceiling.rotation.x=Math.PI/2;ceiling.position.y=24.98
 room.add(ceiling)
 const lights=new Geometry()
 lights.setAttribute('position',new Attribute(new Float32Array(fires),3))
 const flames=new Points(lights,new T.Shader({
   uniforms:{clock},transparent:true,blending:T.additive,depthWrite:false,
   vertexShader:`
     uniform float clock;
     varying float power;
     void main(){
       vec4 mv=modelViewMatrix*vec4(position,1.);
       float k=position.y>3.?1.:.48;
       mv.z+=.23*k;
       gl_Position=projectionMatrix*mv;
       gl_PointSize=clamp(2300.*k/max(1.,-mv.z),2.,286.);
       power=.53+.075*sin(clock*4.6+position.x*21.)+.04*cos(clock*8.7+position.z);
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

// Both fields are depth tested behind the statue. The broad light is rooted
// at the dais. The smaller disc follows the projected position of the head.
function aureole(room,uniforms){
 const plane=`varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
 const disc=new T.Mesh(new T.Plane(30,30),new T.Shader({
   uniforms:{...uniforms,haloMap:{value:ornament('halo',1536)}},transparent:true,depthWrite:false,blending:T.additive,
   vertexShader:plane,
   fragmentShader:`
    uniform float clock,formation;
    uniform sampler2D haloMap;
    varying vec2 p;
    float line(float r,float w){return 1.-smoothstep(w,w+max(.001,fwidth(r)),abs(r));}
    void main(){
      float r=length(p),a=atan(p.y,p.x);
      float on=smoothstep(.35,.96,formation);
      float pulse=sin(clock*.545);
      float radius=3.91+.045*pulse;
      float edge=r-radius;
      vec4 halo=texture2D(haloMap,p/(radius*2.83)+.5);
      float ray=sin(17.*a+.36*sin(9.*a+clock*.13));
      float lace=sin(41.*a+ray*.73+clock*.09);
      float fine=sin(113.*a+.31*cos(21.*a-clock*.18));
      float rays=(.082*ray+.037*lace+.022*fine);
      float aperture=smoothstep(.3,2.9,r)*(1.-smoothstep(5.,11.6,r));
      float aura=.50*exp(-r*r*.032)+.105*exp(-r*r*.008);
      float nimbus=.26*exp(-abs(edge)*1.86)+.082*exp(-abs(edge)*8.);
      float sweep=.5+.5*cos(a*2.+clock*.22);
      float contour=.34*line(edge,.010)+.21*line(edge+.18,.007)
         +.095*line(edge-.94,.009);
      // Fine lotus leaves read in transmitted gold, with a deeper outer glaze.
      float leaf=pow(.5+.5*cos(a*18.-1.57),.55);
      float petal=abs(edge-.21-1.01*leaf);
      float field=smoothstep(-.1,.18,edge)*(1.-smoothstep(.11,1.18,edge-.72*leaf));
      float filigree=.074*exp(-petal*32.)+.057*field;
      vec3 c=vec3(1.,.562,.184)*(aura+nimbus+rays*aperture);
      c+=vec3(1.,.81,.413)*(contour+filigree);
      c+=halo.rgb*halo.a*(.245+.22*sweep);
      c+=vec3(.23,.195,.132)*exp(-r*r*.124);
      gl_FragColor=vec4(c,on*(1.-smoothstep(9.,14.9,r)));
    }`
 }))
 disc.position.set(0,14.14,-2.49)
 disc.renderOrder=1
 room.add(disc)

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
      float arch=length(vec2(p.x*.16,(height-9.8)*.096));
      float edge=.075*exp(-abs(arch-1.)*9.)*smoothstep(1.2,5.,height);
      float fall=1.-smoothstep(17.,23.95,height);
      float power=(curtain+light+.34*foot+edge*formation)*fall;
      gl_FragColor=vec4(1.,.537,.169,power*invitation);
    }`
 }))
 screen.position.set(0,12,-3.3)
 room.add(screen)
 return disc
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

export function rotunda(scene,clock,renderer){
 const room=new T.Group()
 room.position.z=center
 room.visible=false
 scene.add(room)
 const uniforms={clock,formation:{value:0},density:{value:10},invitation:{value:0}}
 chamber(room,clock)
 const halo=aureole(room,uniforms)
 incense(room,uniforms)
 let ready=false,loading=false,retryAt=0,attempts=0
 return (walk,camera,d,focus)=>{
   if(walk>1.45&&!loading&&!ready&&attempts<3&&performance.now()>retryAt){
     attempts++
     loading=true
     figure(room,uniforms).then(()=>{ready=true}).catch(err=>{
       console.warn('造像加载失败',err)
       retryAt=performance.now()+15000
       loading=false
     })
   }
   room.visible=walk>4.85&&!focus
   uniforms.invitation.value=smooth(walk,4.86,5.18)
   if(!room.visible||walk<=threshold){
     uniforms.formation.value=0
     return
   }
   const u=Math.max(0,(walk-threshold)/(endWalk-threshold))
   const tilt=smooth(u,.135,.411)
   const lift=smooth(u,.72,1)
   const framing=smooth(u,.4,.99)
   const mobile=camera.aspect<.85
   // Continue the incoming dolly at the same speed, then ease to rest below the figure.
   const distance=u<.5 ? 24.74-19.52*u-1.44*Math.sin(u*Math.PI) : 8.66+4.88*(2-2*u)**2
   camera.position.z=center+distance
   camera.position.y=1.92+.37*tilt+.78*lift
   camera.position.x=-.04*lift+d.yaw*(.22-.17*lift)*tilt
   const sight=2.77+4.33*tilt+2.67*smooth(u,.44,.88)+.78*lift
   // Keep the glow behind the head along the visitor's sightline as the angle steepens.
   const headY=13.53,headZ=1.26,headX=-.24
   const slope=(headY-camera.position.y)/(distance-headZ)
   halo.position.y=headY+(headZ-halo.position.z)*slope
   halo.position.x=headX+(headX-camera.position.x)*(headZ-halo.position.z)/(distance-headZ)
   halo.rotation.x=Math.atan(slope)
   halo.scale.setScalar(.84)
   const aim=Math.atan2(sight-camera.position.y,distance-1.74)
   camera.rotation.x=T.math.lerp(camera.rotation.x,aim,smooth(u,.04,.34))-d.pitch*.018*tilt
   camera.rotation.y*=1-smooth(u,0,.26)
   camera.fov=T.math.lerp(camera.fov,mobile?74:46,framing)
   uniforms.formation.value=ready?smooth(u,.0,.429):0
   uniforms.density.value=renderer.domElement.height/85
 }
}
