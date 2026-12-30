import * as T from '../entrance-core.js'
import {Z as Geometry,W as Attribute,sa as CanvasTexture,va as Cylinder} from '../module-core-2.js'
import {panorama} from './landscape.js'
import {ornament} from './timber.js'
import {joinery} from './joinery.js'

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

// The window tracery is behind the column line. Bead swags hang in front
// of it and shift relative to the fretwork as the visitor changes position.
function tracery(){
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=512
 const g=canvas.getContext('2d')
 for(let i=0;i<3;i++){
   g.save()
   g.scale(2/3,1);g.translate(i*512+256,0)
   g.fillStyle='#281d19';g.fillRect(-258,0,516,512)
   // Three kinds of timber transom share a lower sill.
   const head=[
     'V152H-178V108H-129V74H129V108H178V152H209',
     'V142Q-141 142 -141 74H141Q141 142 209 142',
     'V172Q-198 124 -150 125Q-150 70 -90 70H90Q150 70 150 125Q198 124 209 172'
   ][i]
   const portal=new Path2D('M-209 443'+head+'V443Z')
   g.strokeStyle='#976542';g.lineWidth=21;g.stroke(portal)
   g.strokeStyle='#362820';g.lineWidth=14;g.stroke(portal)
   g.strokeStyle='#d39e59';g.lineWidth=6;g.stroke(portal)
   g.clip(portal)
   g.fillStyle='#fff';g.fillRect(-230,0,460,485)
   g.lineWidth=4;g.strokeStyle='#232122'
   for(let j=-6;j<=6;j++){
     const x=j*48
     g.beginPath();g.moveTo(x,0);g.lineTo(x,512);g.stroke()
   }
   for(let y=64;y<451;y+=48)for(let x=-240;x<221;x+=48){
     if(i===1&&Math.abs(x+24)<76&&y>150&&y<364)continue
     if(i===2&&y>157&&y<348)continue
     g.beginPath();g.moveTo(x,y);g.lineTo(x+24,y+24);g.lineTo(x+48,y);g.lineTo(x+24,y-24);g.closePath();g.stroke()
   }
   for(const y of [140,155,364,377,440,449]){
     g.beginPath();g.moveTo(-240,y);g.lineTo(240,y);g.stroke()
   }
   g.restore()
 }
 const map=new CanvasTexture(canvas);map.wrapS=T.Repeat
 return map
}
function garlands(){
 const canvas=document.createElement('canvas')
 canvas.width=2048;canvas.height=512
 const g=canvas.getContext('2d')
 const jewel=(x,y,r)=>{
   g.fillStyle='#c69656';g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()
   g.fillStyle='#ffdea0';g.beginPath();g.arc(x-1,y-1,r*.54,0,Math.PI*2);g.fill()
 }
 for(let k=0;k<4;k++){
   const h=[122,175,136,96][k]
   g.save();g.translate(k*512,0)
   for(let j=0;j<2;j++){
     const y=t=>46+4*t*(1-t)*(h+j*35)
     g.beginPath();g.moveTo(0,46);g.quadraticCurveTo(256,46+2*(h+j*35),512,46)
     g.lineWidth=4;g.strokeStyle='#bc8241';g.stroke()
     for(let a=0;a<48;a++)jewel(a*512/48,y(a/48),j?3.4:2.5)
   }
   for(let i=-1;i<=1;i++){
     const t=.5+i*.3,top=81+h-(h+35)*i*i*.36
     g.save();g.translate(512*t,top)
     if(i)g.scale(.46,.46)
     g.fillStyle='#ae7534';g.fillRect(-1.7,-3,3.4,50)
     jewel(0,2,9);jewel(0,30,5)
     const bud=new Path2D('M0 38Q6 63 28 67Q27 90 0 103Q-27 90 -28 67Q-6 63 0 38Z')
     g.fillStyle='#793a23';g.fill(bud);g.lineWidth=3;g.strokeStyle='#efc57b';g.stroke(bud)
     g.stroke(new Path2D('M0 46Q-22 76 0 100Q22 76 0 46'))
     jewel(0,76,6)
     for(let n=1;n<8;n++)jewel(0,103+n*9,n===7?6:3.3)
     g.restore()
   }
   g.restore()
 }
 const map=new CanvasTexture(canvas);map.wrapS=T.Repeat
 return map
}

export function sky(room,uniforms,wood,bayCount,low,upper){
 const {mountains,mist}=panorama()
 const screen=(r,h,y,textures,fragment,veil=false)=>{
   const mat=new T.Shader({side:T.twoSides,uniforms:{...uniforms,wood:{value:wood},...textures},
     transparent:veil,depthWrite:!veil,
     vertexShader:`varying vec2 v;void main(){
       v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
     fragmentShader:`varying vec2 v;uniform sampler2D wood;uniform float clock,flow,formation,inspect;
     ${fragment}`})
   const ring=new T.Mesh(new Cylinder(r,r,h,bayCount*8,1,true,-Math.PI/bayCount),mat)
   ring.position.y=y;room.add(ring)
 }
 screen(16.85,upper-low-.52,(upper+low)/2+.52,{mountains:{value:mountains},mist:{value:mist}},`
   uniform sampler2D mountains,mist;
   void main(){
     float y=v.y,az=v.x*6.2831853;
     vec3 c=texture2D(mountains,v).rgb;
     vec2 drift=vec2(.00032*clock+.0045*flow,.017*sin(az*9.+clock*.12)+.095*flow);
     vec4 cloud=texture2D(mist,v-drift);
     c=mix(c,cloud.rgb,cloud.a*.92);
     float grain=texture2D(wood,vec2(v.x*19.,y)).r;
     float light=.61+.24*sin(az*3.-.5)+.13*cos(az*7.);
     float shade=.39+.61*smoothstep(.0,.4,min(y,1.-y));
     c*=shade*(.76+.37*grain)*(.75+.26*light)*(.96+.09*flow-.66*formation-.17*inspect);
     gl_FragColor=vec4(c,1.);
   }`)
 screen(17.4,19.635-upper-.875,(19.635+upper+.875)/2,{lattice:{value:tracery()},cloud:{value:ornament('cloud-line',512)}},`
   uniform sampler2D lattice,cloud;
   void main(){
     float y=v.y,az=v.x*6.2831853;
     vec2 q=vec2(v.x*${bayCount}./3.,y);
     vec3 fret=texture2D(lattice,q).rgb;
     vec2 wind=vec2(fract(v.x*7.+.001*clock),y+.14*sin(az*5.)-.23*flow);
     float line=texture2D(cloud,wind).a;
     float light=.54+.32*cos(az*5.+.45)+.14*cos(az*9.-.6);
     float sun=exp(-5.*(1.-cos(az-2.64))-.5*(y-.6)*(y-.6));
     vec3 sky=mix(vec3(.033,.098,.128),vec3(.26,.51,.54),smoothstep(.08,.8,y));
     sky+=vec3(.63,.31,.085)*sun*(.35+.65*y);
     sky+=vec3(.13,.16,.15)*line;
     vec3 c=fret*sky*(.55+.62*light)+fret*vec3(.13,.069,.025)*(1.-fret.g);
     c*=.5+.5*smoothstep(.03,.25,min(y,1.-y));
     gl_FragColor=vec4(c*(1.-.56*formation-.21*inspect),1.);
   }`)
 screen(14.81,3.96,17.12,{strands:{value:garlands()}},`
   uniform sampler2D strands;
   void main(){
     float a=v.x*6.2831853;
     float sway=(1.-v.y)*.0014*sin(clock*.62+a*7.);
     vec4 c=texture2D(strands,vec2(v.x*${bayCount}./4.+sway,v.y));
     c.rgb*=.92+.15*cos(a*3.)+.18*flow-.36*formation;
     gl_FragColor=c;
   }`,true)

 // Shafts taper as they reach the dark upper balustrade.
 const shafts=new T.Mesh(new Cylinder(10,16.5,10.9,96,1,true),new T.Shader({
   side:T.twoSides,uniforms,transparent:true,depthWrite:false,blending:T.additive,
   vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 v;uniform float clock,formation;
    void main(){
      float x=${bayCount*2*Math.PI}*v.x+.31*v.y+.08*sin(clock*.21+v.x*12.566);
      float rays=pow(.5+.5*cos(x),6.)*(.61+.39*cos(7.*x+.13*clock));
      float f=smoothstep(0.,.94,v.y)*(1.-smoothstep(.82,1.,v.y));
      gl_FragColor=vec4(.76,.81,.74,(.135+.038*formation)*f*(.18+rays)*(.7+.46*cos(31.416*v.x+.45)));
    }`
 }))
 shafts.position.y=16.7;room.add(shafts)
}
