import {L as Texture} from '../module-core-2.js'
// Built in metres with the same Three bundle as the entrance.
import {ta as Box,va as Cylinder,sa as CanvasTexture} from '../module-core-2.js'
import {a as merge} from '../module-core-1.js'
import * as T from '../entrance-core.js'

export const halfWidth=3.1, bay=2.62, height=3.56, base=.48, length=bay*8
export const vertex=`
varying vec3 world;
varying vec2 st;
varying vec3 normalW;
void main(){
 st=uv;
 world=(modelMatrix*vec4(position,1.)).xyz;
 normalW=mat3(modelMatrix)*normal;
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
export const light=`
varying vec3 world;
varying vec2 st;
varying vec3 normalW;
uniform float clock;
// Eight lamps are centred on alternate bays. Use the closest lamp on each side.
float lampZ(){
 return clamp(floor((world.z+1.31)/5.24+.5)*5.24-1.31,-17.03,-1.31);
}
float flame(float z){
 return .986+.01*sin(2.3*clock+z)+.006*sin(5.4*clock-z*3.);
}
float lamp(){
 float z=world.z-lampZ();
 return exp(-.54*z*z)*flame(lampZ());
}
vec3 mist(vec3 c){
 float d=length(world-cameraPosition);
 float veil=1.-exp(-.00135*d*d);
 return mix(c,vec3(.18,.142,.104),veil*.66);
}
`
export function texture(url) {
 const map=new Texture()
 new T.TextureLoader().load(url,img=>{map.image=img;map.needsUpdate=true})
 map.anisotropy=4
 return map
}
// The same source artwork is used on the joinery, door leaves and aureole.
// Rasterise once at the intended size so even fine gold lines have mipmaps.
const ornaments=new Map()
export function ornament(name,size=1024){
 if(ornaments.has(name))return ornaments.get(name)
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=size
 const map=new CanvasTexture(canvas)
 map.anisotropy=4
 const artwork=new Image()
 artwork.onload=()=>{
   canvas.getContext('2d').drawImage(artwork,0,0,size,size)
   map.needsUpdate=true
 }
 artwork.src='assets/guanyin/'+name+'.svg'
 ornaments.set(name,map)
 return map
}
// The two leaves share the pavilion's actual eight-sided caisson mesh. Rotate
// its underside towards the visitor and compress the depth to a door relief.
function caissonScreen(scene,caisson,back,wood,clock){
 let geometry
 caisson.traverse(m=>{if(m.isMesh)geometry=m.geometry})
 geometry.computeBoundingBox()
 const bounds=geometry.boundingBox,center=bounds.getCenter(new T.Vec3())
 const size=bounds.getSize(new T.Vec3())
 const radius=1.76
 const half=size.x*.5
 const leaves=[]
 const emblem={value:ornament('well')},opening={value:0},approach={value:0}
 const corner={value:ornament('spandrel',512)}
 for(const side of [-1,1]){
   const leaf=new T.Group()
   leaf.position.set(0,2.52,back)
   scene.add(leaf)
   leaves.push(leaf)
   const uniforms={wood:{value:wood},clock,emblem,opening,approach,corner,side:{value:side},origin:{value:center},halfSpan:{value:half}}
   const panel=new T.Mesh(new T.Plane(2.49,4.98),new T.Shader({
     uniforms,vertexShader:vertex,fragmentShader:light+`
       uniform sampler2D wood,corner;
       uniform float side,opening,approach;
       float trim(float d,float r,float w){return 1.-smoothstep(w,w+fwidth(d),abs(d-r));}
       void main(){
         vec2 p=vec2(st.x*2.49+(side-1.)*1.245,st.y*4.98-2.65);
         vec2 a=abs(p);
         float r=max(max(a.x,a.y),dot(a,vec2(.707107)));
         float grain=texture2D(wood,p*vec2(.86,.27)).r;
         float groove=abs(fract(p.x*2.5+.5)-.5);
         float recess=1.-smoothstep(.006,.015,groove);
         vec3 c=vec3(.316,.114,.067)*(.42+grain*1.14)*(.92-.14*recess);
         vec3 gold=vec3(.702,.503,.265)*(.49+grain);
         c=mix(c,vec3(.038,.15,.136)*(.44+grain),1.-smoothstep(1.84,1.85,r));
         vec2 uv=(vec2(1.975,1.995)-a)/1.275;
         vec4 inlay=texture2D(corner,vec2(uv.x,1.-uv.y));
         c=mix(c,inlay.rgb*(.5+.74*grain),inlay.a*.9);
         float frame=max(a.x,a.y-.02);
         float bead=abs(mod(max(abs(p.x),abs(p.y))>1.91?min(a.x,a.y):0.,.245)-.1225);
         float pin=length(vec2(frame-1.946,bead));
         float glint=max(.0,1.-pin/.028);
         c*=1.-.45*exp(-max(.0,r-1.74)*14.);
         c=mix(c,gold,clamp(trim(r,1.784,.013)+.65*trim(r,1.83,.005)
            +.88*trim(frame,1.93,.005)+trim(frame,1.98,.009)+.48*trim(frame,1.89,.003),0.,1.));
         c+=gold*glint*(1.+approach*.6);
         c*=.49+.51*smoothstep(.0,.023,a.x);
         c*=.77+.31*smoothstep(-2.,1.,p.y);
         c+=vec3(1.,.64,.24)*exp(-a.x*45.)*(.025+sin(opening*3.14159));
         gl_FragColor=vec4(mist(c),1.);
       }`
   }))
   panel.position.set(side*1.245,-.16,0)
   leaf.add(panel)
   const relief=new T.Mesh(geometry,new T.Shader({
     side:T.twoSides,uniforms,
     vertexShader:`
       uniform vec3 origin;
       uniform float halfSpan;
       varying vec3 world,face,local;
       void main(){
         local=(position-origin)/halfSpan;
         face=normalize(vec3(normal.x,normal.z,-normal.y));
         world=(modelMatrix*vec4(position,1.)).xyz;
         gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
       }`,
     fragmentShader:light+`
       uniform float side;
       uniform sampler2D wood,emblem;
       uniform float opening,approach;
       varying vec3 local,face;
       void main(){
         if(local.x*side<0. || abs(world.x)>2.01)discard;
         vec2 p=local.xz, a=abs(p);
         float r=max(max(a.x,a.y),dot(a,vec2(.707107)));
         float beam=abs(min(a.x,a.y)-.414214*max(a.x,a.y));
         float cut=1.-smoothstep(.007,.019,beam);
         vec3 n=normalize(face);
         vec3 lampDir=normalize(vec3(-.48,.65,.66));
         float facing=abs(n.z),lit=max(0.,dot(n,lampDir));
         float grain=texture2D(wood,p*vec2(2.,2.)).r;
         // The normalised eight-sided boundary has apothem 1.
         // Use local coordinates so the painted halves travel with their hinges.
         vec4 enamel=texture2D(emblem,vec2(p.x,-p.y)*.454+.5);
         float nearDoor=1.-smoothstep(4.,13.,length(world-cameraPosition));
         float gild=smoothstep(.5,.86,enamel.r);
         float settle=smoothstep(-.1,.26,approach*1.36-r);
         float trace=exp(-abs(r-approach*1.22)*16.)*smoothstep(.0,.2,approach);
         float ridge=abs(r-.91);
         float ledge=abs(r-.692);
         vec3 woodcut=mix(vec3(.088,.22,.217),vec3(.47,.276,.112),cut);
         vec3 base=mix(woodcut,enamel.rgb,enamel.a*.93);
         float occlusion=.48+.36*facing+.24*lit;
         occlusion*=1.-.28*exp(-min(ridge,ledge)*39.);
         occlusion*=1.-.21*exp(-beam*54.)*smoothstep(.48,.67,r);
         vec3 c=base*(.66+.58*grain)*occlusion;
         c+=vec3(.32,.219,.11)*gild*(.22+settle*.71+trace*1.36);
         c+=vec3(.61,.342,.095)*exp(-abs(r-.707)*56.)*(.26+.41*approach);
         c+=vec3(.53,.311,.09)*cut*smoothstep(.71,.74,r)*approach;
         float wave=.94+.06*sin(clock*1.55-r*8.);
         c*=.35+.65*smoothstep(.001,.009,a.x);
         c+=vec3(1.,.645,.246)*wave*(.19+.29*approach)*exp(-r*r*21.);
         c+=vec3(.96,.66,.31)*(.15+.24*nearDoor)*exp(-r*6.);
         c+=vec3(1.,.75,.42)*exp(-abs(p.x)*106.)*(.035+.86*sin(opening*3.14159));
         gl_FragColor=vec4(mist(c),1.);
       }`
   }))
   relief.scale.set(radius/half,.30/size.y,radius/half)
   relief.rotation.x=-Math.PI/2
   relief.position.set(-center.x*relief.scale.x,-center.z*relief.scale.z,.32+bounds.min.y*relief.scale.y)
   leaf.add(relief)
 }
 // Localised spill catches the centre seam and widens with the receding panels.
 const spill=new T.Mesh(new T.Plane(5.64,5.3),new T.Shader({
   transparent:true,depthWrite:false,blending:T.additive,uniforms:{clock,opening,approach},
   vertexShader:`varying vec2 p;void main(){
     p=position.xy;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
   fragmentShader:`varying vec2 p;uniform float opening,clock,approach;
    void main(){
      float pulse=.935+.065*sin(clock*1.69);
      float r=length(p);
      float split=sin(opening*3.14159);
      float seam=abs(abs(p.x)-opening*2.1);
      float ember=exp(-r*r*1.7)*(.065+.3*approach)*pulse*(1.-smoothstep(.0,.42,opening));
      float ray=exp(-seam*4.-p.y*p.y*.29)*.36+exp(-seam*34.)*.35;
      float veil=split*exp(-r*r*.32)*.24;
      float fade=1.-smoothstep(1.86,2.51,max(abs(p.x),abs(p.y)));
      gl_FragColor=vec4(1.,.605,.215,(ember+ray*split+veil)*fade);
    }`
 }))
 spill.position.set(0,2.52,back+.38)
 spill.renderOrder=3
 scene.add(spill)
 return (amount,distance)=>{
   approach.value=T.math.smoothstep(distance,3.62,4.83)
   spill.visible=amount<.995
   opening.value=amount
   leaves.forEach((leaf,i)=>{leaf.position.x=(i?1:-1)*amount*2.1})
 }
}
export function architecture(scene,clock,caisson){
 const wood=texture('assets/murals/timber.jpg')
 wood.wrapS=wood.wrapT=T.Repeat
 const coffer=ornament('lotus'), scrollwork=ornament('scrollwork')
 const batch=new Map()
 function add(key,geo,x,y,z,angle=0){
   geo.rotateY(angle);geo.translate(x,y,z)
   if(!batch.has(key))batch.set(key,[])
   batch.get(key).push(geo)
 }
 const box=(key,x,y,z,w,h,d,angle)=>add(key,new Box(w,h,d),x,y,z,angle)
 const round=(key,x,y,z,r,t,h,s=12)=>add(key,new Cylinder(t,r,h,s),x,y,z)
 const back=-length-2.7,run=6.5-back,mid=(6.5+back)/2
 box('dark',0,5.69,mid,7.5,.15,run)
 for(let i=-1;i<=8;i++){
   const z=-i*bay
   for(let k=-1;k<=1;k++){
     box(k===0&&i%2===0?'lotus':'green',k*2.1,5.58,z-bay/2,2.09,.06,bay)
     // Recess the ceiling fields behind narrow lacquer battens.
     const cx=k*2.1
     for(const side of [-1,1]){
       box('rail',cx+side*.97,5.516,z-bay/2,.075,.065,bay-.19)
       box('bronze',cx+side*.924,5.501,z-bay/2,.016,.014,bay-.30)
       box('rail',cx,5.51,z-bay/2+side*1.12,1.9,.07,.088)
       box('bronze',cx,5.501,z-bay/2+side*1.055,1.86,.014,.02)
     }
     box('rail',cx,5.37,z,2.1,.22,.26)
     box('vine',cx,5.36,z+.134,2.09,.192,.012)
     box('gold',k*2.1,5.24,z,2.1,.032,.25)
   }
   box('red',0,5.12,z,6.52,.23,.22)
   box('gold',0,5.021,z,6.52,.018,.235)
   for(let b=-1;b<=1;b++){
     box('painted',b*1.46,4.903,z,1.452,.018,.266)
   }
   box('rail',0,4.97,z,6.49,.12,.27)
   for(const side of [-1,1]){
     // Alternating projecting arms, crosswise blocks and bearing pads.
     for(let j=0;j<3;j++){
       const x=side*(2.83-.21*j),y=4.365+.195*j,w=.46+.27*j
       box('red',x,y,z,w,.125,.258)
       box('bronze',x,y-.069,z,w+.018,.017,.268)
       box('green',x,y+.089,z,.25,.076,.56+.27*j)
       for(const dir of [-1,1]){
         const foot=x-side*(w*.5-.09)
         box('green',foot,y-.036,z+dir*.008,.155,.11,.27)
         box('gold',foot-side*.081,y-.037,z,.013,.048,.18)
         box('red',x,y+.143,z+dir*(.24+j*.12),.215,.062,.16)
       }
     }
     box('green',side*2.78,4.95,z,.42,.175,1.26)
     box('bronze',side*2.78,4.856,z,.44,.02,1.25)
   }
 }
 for(const side of [-1,1]){
   const x=side*halfWidth
   box('rail',side*1.05,5.43,mid,.14,.24,run)
   box('dark',x+side*.12,2.3,mid,.2,4.8,run)
   for(const [key,y,h,b] of [['rail',.19,.38,.09],['gold',.351,.018,.11],['red',.405,.094,.134],['gold',.461,.024,.126],['gold',4.056,.026,.092],['red',4.13,.12,.135],['green',4.32,.23,.137],['gold',4.448,.035,.15],['rail',4.7,.48,.13]]){
     box(key,x-side*b*.45,y,mid,b,h,run)
   }
   for(let i=-1;i<=8;i++){
     const z=-(i+.5)*bay
     for(const dir of [-1,1]){
       box('vine',x-side*.15,4.324,z+dir*bay/4,bay/2,.212,.02,side*Math.PI/2)
       box('rail',x-side*.106,.167,z+dir*bay/4,.05,.202,bay/2-.08)
       box('bronze',x-side*.14,.277,z+dir*bay/4,.017,.014,bay/2-.045)
     }
     box('bronze',x-side*.153,.044,z,.064,.088,bay)
     // Fill the reveals beyond both ends of the painted plaster.
     if(i===-1||i===8){
       box('lattice',x-side*.035,2.26,z,bay-.1,3.47,.058,side*Math.PI/2)
       for(const edge of [-1,1]){
         box('red',x-side*.102,2.265,z+edge*1.13,.17,3.61,.14)
         box('bronze',x-side*.106,2.26+edge*1.36,z,.16,.054,bay-.28)
       }
       box('rail',x-side*.11,2.26,z,.155,3.52,.066)
     }
     if(i%2!==0)continue
     // Suspended eight-sided silk lanterns, lacquer caps, ribs and a tassel.
     const lx=side*2.03
     round('bronze',lx,4.99,z,.014,.014,1.07)
     round('bronze',lx,4.718,z,.034,.034,.045,8)
     round('gold',lx,4.56,z,.075,.033,.15)
     round('rail',lx,4.435,z,.215,.103,.13,8)
     round('gold',lx,4.36,z,.221,.221,.034,8)
     round('silk',lx,4.145,z,.175,.202,.42,8)
     round('bronze',lx,4.301,z,.205,.205,.012,8)
     round('bronze',lx,3.988,z,.184,.184,.011,8)
     round('gold',lx,3.933,z,.193,.193,.036,8)
     round('rail',lx,3.865,z,.086,.19,.104,8)
     round('gold',lx,3.79,z,.04,.046,.062)
     for(let k=0;k<8;k++){
       const a=k*Math.PI/4
       round('bronze',lx+.19*Math.sin(a),4.14,z+.19*Math.cos(a),.009,.009,.43,5)
       round('red',lx+.018*Math.sin(a),3.645,z+.018*Math.cos(a),.007,.004,.24,4)
     }
   }
   for(const z of [back+.4,-length-.22,.32,4.9]){
     round('red',side*2.87,2.45,z,.172,.16,4.9,24)
     round('rail',side*2.87,.115,z,.256,.238,.23,16)
     round('gold',side*2.87,.265,z,.209,.21,.022,24)
     for(const y of [.15,.34,4.36,4.51])round('bronze',side*2.87,y,z,.21,.21,.105,20)
   }
 }
 box('rail',0,5.25,back-.12,6.5,.86,.21)
 for(const k of [-1,0,1])box('vine',k*1.88,5.12,back+.037,1.88,.32,.12)
 for(const y of [4.92,5.31])box('bronze',0,y,back+.071,6.28,.055,.21)
 const openScreen=caissonScreen(scene,caisson,back,wood,clock)
 for(const side of [-1,1])box('rail',side*2.65,2.4,back-.17,1.3,4.88,.21)
 for(const s of [-1,1]){
   for(let i=0;i<7;i++)box('red',s*(2.15+i*.141),2.38,back+.09,.056,4.82,.12)
   round('red',s*2.22,2.4,back+.23,.15,.15,4.8,24)
   for(const y of [.49,.635,4.45,4.66]){
     round('bronze',s*2.22,y,back+.23,.178,.178,.118,24)
     round('gold',s*2.22,y+.066,back+.23,.182,.182,.014,24)
   }
   for(const y of [1.21,3.88])box('rail',s*2.63,y,back+.17,.74,.11,.092)
   box('green',s*2.665,4.767,back+.23,.75,.17,.25)
   box('gold',s*2.02,2.38,back+.06,.018,4.82,.084)
 }
 for(const [y,h] of [[.085,.17],[.237,.108],[.335,.09]]){
   box('step',0,y,back+.42,6.2,h,2.75-y*5)
   box('bronze',0,y+h/2,back+.42,6.2,.015,2.76-y*5)
 }
 const colours={vine:[1,1,1],painted:[1,1,1],lattice:[1,1,1],step:[.285,.269,.245],rail:[.32,.195,.146],dark:[.078,.093,.089],red:[.51,.165,.096],gold:[.73,.537,.305],green:[.085,.238,.215],bronze:[.53,.339,.184],lotus:[1,1,1],silk:[1,.79,.42]}
 for(const [key,pieces] of batch){
   const material=new T.Shader({
     uniforms:{map:{value:wood},decor:{value:key==='lotus'?coffer:scrollwork},clock,
        pigment:{value:new T.Vec3(...colours[key])}},
     vertexShader:vertex,fragmentShader:light+`
     uniform sampler2D map,decor;
     uniform vec3 pigment;
     void main(){
       vec3 N=normalize(normalW),n=abs(N),V=normalize(cameraPosition-world);
       vec3 delta=vec3(sign(world.x)*2.03,4.145,lampZ())-world;
       vec3 L=normalize(delta);
       float ndl=max(dot(N,L),0.);
       float reach=flame(lampZ())/(1.+dot(delta,delta)*.58);
       float front=max(0.,N.z);
       float overhead=smoothstep(4.03,5.9,world.y);
       float portal=smoothstep(19.,23.,-world.z);
       float shade=.465+.07*front+.18*N.y-.126*overhead;
       shade+=.115*dot(N,normalize(vec3(-sign(world.x),.65,.58)));
       float closeWall=smoothstep(2.64,3.09,abs(world.x));
       vec3 bounce=vec3(.68,.81,.87)*shade+vec3(1.,.67,.38)*(.21+.12*portal);
       vec3 lighting=bounce+vec3(1.,.664,.302)*reach*(.34+1.10*ndl);
       float sheen=pow(max(0.,dot(N,normalize(L+V))),14.);
       float rim=pow(max(0.,1.-abs(dot(N,V))),3.);
       vec2 uv=n.y>.6?world.zx:n.x>.6?world.zy:world.xy;
       if(n.y<.6&&world.y>4.02)uv=uv.yx;
       float fiber=texture2D(map,uv*vec2(.68,.21)).r;
       float patina=texture2D(map,uv.yx*.28+.36).g;
       float grain=.405+1.02*fiber+.28*patina;
       lighting*=1.-.28*closeWall*overhead;
       lighting*=1.-.34*exp(-max(world.y-.36,0.)*3.7)*portal;
       lighting*=1.-.21*exp(-pow(abs(world.y-4.19)*7.,2.))*closeWall;
       vec3 c=pigment*grain*lighting;
       c*=.76+.24*abs(dot(V,N));
       c+=vec3(.93,.56,.24)*(reach*(.16*sheen+.045*rim)+.04*rim);
       ${key==='lotus'||key==='vine'||key==='painted'?`
         vec2 coord=st;
         vec4 paint=texture2D(decor,coord);
         vec3 paintColor=mix(vec3(.06,.169,.164),paint.rgb,paint.a*.95);
         c=paintColor*grain*lighting*${key==='lotus'?'.79':'.95'};
       `:''}
       ${key==='gold'||key==='bronze'?`
         float glint=pow(max(dot(N,normalize(V+vec3(.35,.75,.56))),.0),9.);
         c=c*vec3(.85,.85,.8)+vec3(1.,.73,.4)*(.48*glint+.19*rim+.67*sheen*reach)*grain;
       `:''}
       ${key==='lattice'?`
         vec2 cell=fract(st*vec2(8.,10.))-.5;
         float crossbar=max(abs(cell.x),abs(cell.y)),diagonal=abs(abs(cell.x)+abs(cell.y)-.5);
         float bar=max(smoothstep(.433,.466,crossbar),1.-smoothstep(.024,.05,diagonal));
         float panelShade=pow(max(0.,16.*st.x*st.y*(1.-st.x)*(1.-st.y)),.61);
         vec3 paper=mix(vec3(.131,.077,.042),vec3(.56,.317,.136),panelShade)*(.72+.53*patina);
         c=mix(paper,vec3(.12,.065,.036)*grain,bar);
       `:''}
       ${key==='silk'?`
         float wide=sin(st.y*3.14159);
         vec2 lattice=abs(fract(st*vec2(16.,2.)+.5)-.5);
         float crest=smoothstep(.06,.08,abs(lattice.x+lattice.y*.85-.445));
         float pattern=(1.-crest)*(1.-smoothstep(.1,.24,min(st.y,1.-st.y)));
         vec3 silk=mix(vec3(.90,.416,.138),vec3(1.2,.843,.491),wide);
         c=silk*(.955+.06*fiber-.32*pattern)*flame(world.z);
       `:''}
       ${key==='step'?`
         float join=abs(fract(world.x/1.31+.5)-.5);
         c=pigment*(.8+.50*patina)*lighting*(.89+.14*n.y)*(.78+.22*smoothstep(.0,.01,.5-join));
         c+=vec3(.18,.09,.03)*exp(-abs(world.x)*1.9)*n.y;
       `:''}
       gl_FragColor=vec4(mist(c),1.);
     }`})
   const geometry=merge(pieces)
   scene.add(new T.Mesh(geometry,material))
   for(const piece of pieces)piece.dispose()
 }
 return openScreen
}
