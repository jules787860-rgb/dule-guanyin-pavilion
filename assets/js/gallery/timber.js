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
// Eight radial shutters retract behind a fixed octagonal timber surround.
// The original caisson is the outer relief. Its inner two painted registers
// counter-rotate to the next set of 45-degree joints before the aperture opens.
function caissonScreen(scene,caisson,back,wood,clock){
 const frame=new T.Group()
 frame.position.set(0,2.52,back)
 scene.add(frame)
 const uniforms={wood:{value:wood},clock,emblem:{value:ornament('well',1536)},
   opening:{value:0},approach:{value:0},corner:{value:ornament('spandrel',512)}}
 const common=light+`
   uniform sampler2D wood,corner,emblem;
   uniform float approach,opening;
   float oct(vec2 p){p=abs(p);return max(max(p.x,p.y),.707107*(p.x+p.y));}
   float trim(float d,float r,float w){return 1.-smoothstep(w,w+max(.0001,fwidth(d)),abs(d-r));}
   mat2 spin(float t){return mat2(cos(t),sin(t),-sin(t),cos(t));}
   vec3 gold=vec3(.95,.662,.28);
 `
 function plane(w,h,z,frag,extra={}){
   const mesh=new T.Mesh(new T.Plane(w,h),new T.Shader({
     vertexShader:vertex,fragmentShader:common+frag,uniforms:{...uniforms,...extra}
   }))
   mesh.position.z=z;frame.add(mesh)
   return mesh
 }
 const frameBoard=plane(4.16,4.98,0,`
   void main(){
     vec2 p=vec2(world.x,world.y-2.52),a=abs(p);
     float r=oct(p);
     if(r<1.765)discard;
     float g=texture2D(wood,p*vec2(.86,.27)).r;
     vec3 c=mix(vec3(.267,.086,.041),vec3(.043,.145,.136),1.-smoothstep(1.835,1.85,r));
     vec4 v=texture2D(corner,vec2(1.,-1.)*(1.99-a)/1.28+vec2(0.,1.));
     c=mix(c,v.rgb,v.a*.89)*(.48+g);
     float edge=max(a.x,a.y-.02);
     float stud=length(vec2(edge-1.946,abs(mod(min(a.x,a.y),.245)-.1225)));
     c+=gold*(.8*trim(r,1.78,.009)+.46*trim(r,1.83,.005)+.44*trim(edge,1.921,.006)
       +.62*trim(edge,1.98,.008)+.95*(1.-smoothstep(.0,.028,stud)));
     gl_FragColor=vec4(mist(c),1.);
   }`)
 frameBoard.position.y=-.16
 let g
 caisson.traverse(m=>{if(m.isMesh)g=m.geometry})
 g.computeBoundingBox()
 const center=g.boundingBox.getCenter(new T.Vec3()),size=g.boundingBox.getSize(new T.Vec3())
 const surround=new T.Mesh(g,new T.Shader({side:T.twoSides,uniforms,
   vertexShader:vertex,fragmentShader:common+`
   void main(){
     vec2 p=vec2(world.x,world.y-2.52)/1.76;
     float r=oct(p);
     if(r<.885||r>1.)discard;
     vec4 enamel=texture2D(emblem,p*.454+.5);
     float side=abs(dot(normalize(normalW),normalize(vec3(-.48,.65,.66))));
     vec3 c=mix(vec3(.104,.18,.15),enamel.rgb,enamel.a)*(.58+side*.66);
     c+=gold*(.53*trim(r,.981,.004)+.58*trim(r,.889,.005)+.24*trim(r,.924,.003));
     gl_FragColor=vec4(mist(c),1.);
   }`}))
 surround.rotation.x=-Math.PI/2
 surround.scale.set(3.52/size.x,.20/size.y,3.52/size.z)
 surround.position.set(-center.x*surround.scale.x,-center.z*surround.scale.z,.25+g.boundingBox.min.y*surround.scale.y)
 frame.add(surround)
 // Each blade has a separate local pivot and carries a continuous eighth of the pattern.
 const blades=[]
 for(let i=0;i<8;i++){
   const angle=i*Math.PI/4
   const blade=plane(1.69,1.46,.047,`
     uniform float angle;
     void main(){
       vec2 p=vec2(world.x,world.y-2.52)/1.76;
       if(oct(p)>1.)discard;
       vec2 q=(st-.5)*vec2(1.69,1.46)+vec2(.84,0.);
       float seam=q.x*.414214-abs(q.y);
       if(seam<-.001)discard;
       vec2 local=spin(angle)*q/1.76;
       float r=oct(local),a=atan(local.y,local.x);
       float outer=smoothstep(.015,.47,opening),inner=smoothstep(.115,.54,opening);
       float turn=r>.65?outer*.785398:r>.327?-inner*1.570796:outer*2.356194;
       // Project between two octagons so turning the bands never uncovers a corner.
       vec2 tile=spin(turn)*local;
       tile*=r/max(.00001,oct(tile));
       vec4 pigment=texture2D(emblem,tile*.454+.5);
       float g=texture2D(wood,local*2.).r;
       vec3 c=mix(vec3(.060,.165,.149),pigment.rgb,pigment.a)*(.65+.71*g);
       float gild=smoothstep(.43,.88,pigment.r);
       float track=abs(min(abs(r-.65),abs(r-.327)));
       float key=cos(32.*(a+turn));
       float tooth=smoothstep(.12,.3,key)*trim(track,.017,.012);
       float sweep=pow(.5+.5*cos(a+turn-3.*opening-clock*.21),5.);
       c*=1.-.48*exp(-track*48.);
       c+=gold*(gild*(.24+.54*approach+.63*sweep)+.48*tooth+.69*trim(track,.0,.005));
       float joint=1.-smoothstep(.0,.008,seam);
       c=mix(c,vec3(.058,.022,.009),.56*joint);
       c+=gold*exp(-abs(seam)*112.)*(.13+.93*sin(3.141593*opening));
       c+=gold*exp(-r*r*22.)*(.18+.43*approach);
       gl_FragColor=vec4(mist(c),1.);
     }`,{angle:{value:angle}})
   blades.push({blade,angle})
 }
 const spill=plane(4.3,4.3,.29,`
   void main(){
     vec2 p=vec2(world.x,world.y-2.52);
     float r=oct(p),a=atan(p.y,p.x);
     float u=smoothstep(.39,1.,opening),peak=sin(3.141593*opening);
     float edge=abs(r-1.57*u);
     float gleam=.22+.78*pow(.5+.5*cos(8.*a+opening*6.28),3.);
     float glow=(.27*approach+.045)*exp(-r*r*1.65)*(1.-u);
     glow+=peak*gleam*(.52*exp(-edge*6.)+.41*exp(-edge*39.));
     glow+=.29*exp(-abs(r-1.556)*19.)*approach;
     gl_FragColor=vec4(1.,.652,.244,glow);
   }`)
 Object.assign(spill.material,{transparent:true,depthWrite:false,blending:T.additive})
 spill.renderOrder=3
 return (amount,distance)=>{
   frame.visible=distance<5.91
   uniforms.approach.value=T.math.smoothstep(distance,3.62,4.83)
   uniforms.opening.value=amount
   const u=T.math.smoothstep(amount,.39,1)
   for(const {blade,angle} of blades){
     const turn=angle+.54*u
     blade.visible=u<.9999
     blade.rotation.z=turn
     const r=.84+2.03*u
     blade.position.set(Math.cos(turn)*r,Math.sin(turn)*r,.054-.046*u)
   }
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
