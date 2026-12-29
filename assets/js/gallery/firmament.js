import * as T from '../entrance-core.js'
import {Z as Geometry,W as Attribute,sa as CanvasTexture,va as Cylinder} from '../module-core-2.js'
import {layout} from './layers.js'
import {ornament} from './timber.js'
import {joinery} from './joinery.js'
import {lite} from '../resources.js'

// Scaled casts from one south upper bracket and the measured central railing.
export function cast(key,scale){
 const [points,indices]=joinery[key],xyz=new Float32Array(indices.length*3)
 for(let i=0;i<indices.length;i++)for(let j=0;j<3;j++)xyz[i*3+j]=points[indices[i]*3+j]*scale[j]/1000
 const g=new Geometry()
 g.setAttribute('position',new Attribute(xyz,3))
 g.setAttribute('uv',new Attribute(new Float32Array(indices.length*2),2))
 g.computeVertexNormals()
 return g
}

// Build a seamless, four-bay painted register. The artist's cloud contours
// come from the same traced paths as the primary figures and the reader.
function brocade(){
 const canvas=document.createElement('canvas')
 canvas.width=lite?1024:2048;canvas.height=canvas.width/4
 const g=canvas.getContext('2d')
 g.scale(canvas.width/2048,canvas.height/512)
 const wash=g.createLinearGradient(0,0,0,512)
 ;['#12282e','#315254','#345552','#1a3739'].forEach((c,i)=>wash.addColorStop(i/3,c))
 g.fillStyle=wash;g.fillRect(0,0,2048,512)
 const clouds=[1,3,5,7,9,10,13,16].flatMap(id=>layout(id).parts.filter(p=>p.kind==='cloud'&&!p.stroke))
 function fill(path,color,edge,line){
   g.fillStyle=color;g.fill(path);g.lineWidth=line;g.strokeStyle=edge;g.stroke(path)
 }
 for(let j=0;j<4;j++){
   // Long strands connect selected contours across bay divisions.
   for(let i=0;i<10;i++){
     g.beginPath()
     for(let x=-4;x<2056;x+=4){
       const a=x*Math.PI/1024
       g.lineTo(x,102+j*98+i*2+59*Math.sin(2*a+j+.014*i)+18*Math.cos(5*a-j+.037*i))
     }
     g.lineWidth=i===3?6:1.2
     g.strokeStyle=i===3?['#823f2d','#2e7069','#964c30','#3f796c'][j]:i===0||i===9?'#d0a86a':'#a38b58'
     g.stroke()
   }
   for(let i=-1;i<9;i++){
     const k=(i+8)%8,c=clouds[(k+j*7)%clouds.length]
     const w=158+66*Math.cos(2*k+j),h=92+19*Math.sin(k-j)
     g.save();g.translate(i*256+97+39*Math.sin(j*5+k),85+j*107+47*Math.cos(2*k+j))
     g.scale((k%2?-1:1)*w/c.w,h/c.h);g.translate(-c.x-c.w/2,-c.y-c.h/2)
     const color=['#284745','#3f645b','#75533d','#6b785d','#294e51'][(k+2*j)%5]
     fill(c.shape,color,'#d0aa6d',1.45)
     g.translate(c.x+c.w*.5,c.y+c.h*.5);g.scale(.86,.85);g.translate(-c.x-c.w*.5,-c.y-c.h*.5)
     fill(c.shape,color,'#c9985c',.6)
     g.restore()
   }
 }
 for(let y of [27,486]){
   g.fillStyle='#793e2c';g.fillRect(0,y-14,2048,28)
   for(let i=0;i<64;i++){
     const x=i*32
     g.strokeStyle='#dbac68';g.lineWidth=1.8;g.strokeRect(x,y-10,32,20)
     g.beginPath();g.moveTo(x,y);g.lineTo(x+16,y-9);g.lineTo(x+32,y);g.lineTo(x+16,y+9);g.closePath();g.stroke()
   }
 }
 const map=new CanvasTexture(canvas)
 map.wrapS=T.Repeat
 return map
}

export function sky(room,uniforms,wood){
 const strip=brocade(),cloud=ornament('cloud-line',768),lotus=ornament('lotus'),bird=ornament('bird',512)
 const ring=new T.Mesh(new Cylinder(16.85,16.85,5.98,120,1,true),new T.Shader({
   side:T.twoSides,uniforms:{...uniforms,strip:{value:strip},wood:{value:wood},cloud:{value:cloud},bird:{value:bird},lotus:{value:lotus}},
   vertexShader:`varying vec2 v;
    void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`
    uniform sampler2D strip,wood,cloud,bird,lotus;
    uniform float clock,flow,formation;
    varying vec2 v;
    void main(){
      float x=v.x*24.+.5,y=v.y;
      vec2 q=vec2(x*.25+.003*sin(clock*.11+y*4.),y);
      vec3 c=texture2D(strip,q).rgb;
      vec2 a=vec2(fract(x*.5+.0017*clock+.04*flow),.5+(y-.53-.06*flow)*1.65);
      vec4 wind=texture2D(cloud,a);
      c=mix(c,vec3(.93,.75,.41),wind.a*.56);
      vec2 icon=vec2((fract(x)-.5)*1.63,(y-.55)*2.25)+.5;
      vec4 mark=mod(floor(x),3.)==0.?texture2D(lotus,icon):texture2D(bird,icon);
      float edge=length(icon-.5);
      c=mix(c,vec3(.13,.225,.21),.85*(1.-smoothstep(.43,.48,edge)));
      c+=vec3(.65,.46,.24)*exp(-abs(edge-.444)*105.);
      c=mix(c,mark.rgb,mark.a*(1.-smoothstep(.4,.45,edge)));
      c*=.66+.41*texture2D(wood,vec2(x*.75,y)).r;
      float wash=.35+.59*pow(sin(y*3.14159),2.);
      c*=wash*(.72+.16*flow-.48*formation)*(.81+.19*cos(x*6.283));
      gl_FragColor=vec4(c,1.);
    }`
 }))
 ring.position.y=9.62;room.add(ring)
 // Shafts taper as they reach the dark upper balustrade.
 const shafts=new T.Mesh(new Cylinder(10,16.5,10.9,96,1,true),new T.Shader({
   side:T.twoSides,uniforms,transparent:true,depthWrite:false,blending:T.additive,
   vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 v;uniform float clock,formation;
    void main(){
      float x=150.79645*v.x+.35*v.y;
      float rays=pow(.5+.5*cos(x),6.)*(.61+.39*cos(7.*x+.13*clock));
      float f=smoothstep(0.,.94,v.y)*(1.-smoothstep(.82,1.,v.y));
      gl_FragColor=vec4(.76,.81,.74,(.12+.075*formation)*f*(.2+rays));
    }`
 }))
 shafts.position.y=16.7;room.add(shafts)
}
