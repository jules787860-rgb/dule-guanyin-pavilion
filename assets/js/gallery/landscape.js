import {sa as CanvasTexture} from '../module-core-2.js'
import {Repeat} from '../entrance-core.js'
import {layout} from './layers.js'
import {lite} from '../resources.js'

// One turn is one painting. X=0 is the entrance, X=2048 is north.
// Use the same coordinates for the distant mountains and near cloud bank.
const W=4096,H=256
function surface(){
 const canvas=document.createElement('canvas')
 canvas.width=lite?2048:W;canvas.height=canvas.width/16
 const g=canvas.getContext('2d')
 g.scale(canvas.width/W,canvas.width/W)
 g.lineJoin='round';g.lineCap='round'
 const map=new CanvasTexture(canvas)
 map.wrapS=Repeat;map.anisotropy=lite?2:4
 return {map,g}
}
function gradient(g,y0,y1,...colors){
 const ramp=g.createLinearGradient(0,y0,0,y1)
 colors.forEach((c,i)=>ramp.addColorStop(i/(colors.length-1),c))
 return ramp
}
function ink(g,path,fill,stroke='#dba96c',weight=1){
 if(fill){g.fillStyle=fill;g.fill(path)}
 g.strokeStyle=stroke;g.lineWidth=weight;g.stroke(path)
}
function disc(g,x,y,r,fill){
 g.fillStyle=fill;g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill()
}
function haze(g,x,y,r,color){
 const light=g.createRadialGradient(x,y,0,x,y,r)
 light.addColorStop(0,color);light.addColorStop(1,'rgba(209,145,79,0)')
 disc(g,x,y,r,light)
}
export function panorama(){
 const {map,g}=surface(),clouds=surface()
 let seed=1079
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 g.fillStyle=gradient(g,0,H,'#112936','#315056','#ac7e55','#664938','#433529')
 g.fillRect(0,0,W,H)
 for(const [x,y,r] of [[486,91,240],[1706,98,300],[2354,78,185],[3330,133,300]])haze(g,x,y,r,'#efae62c4')
 // A single ochre sun, slowly revealed from behind the rock spur.
 disc(g,1706,98,34,'#e9b764')
 disc(g,1706,98,32,'#c56b3c')
 disc(g,1706,98,29,'#ec9957')
 for(let i=0;i<900;i++){
   const x=rand()*W,y=rand()*H,w=4+rand()*88
   g.fillStyle=rand()>.38?'#eed4a217':'#304a4616';g.fillRect(x,y,w,rand()*1.5)
 }
 // Unequal groups of blue-green ridges, each with its own skyline and slope.
 const ranges=[
   [[0,118],[154,90],[286,124],[433,69],[716,138],[963,65],[1266,142],[1433,83],[1730,145],[1958,61],[2230,123],[2360,51],[2625,133],[2890,99],[3011,130],[3262,60],[3475,124],[3820,67],[4096,118]],
   [[0,184],[204,93],[369,156],[680,125],[810,47],[910,98],[1220,180],[1360,149],[1544,54],[1766,168],[1900,119],[2048,164],[2220,62],[2290,98],[2520,177],[2870,82],[3130,164],[3240,124],[3490,187],[3630,67],[3790,95],[4096,184]],
   [[0,202],[235,168],[457,75],[535,140],[750,184],[1070,97],[1170,144],[1333,188],[1475,103],[1590,136],[1820,200],[2024,118],[2202,181],[2444,104],[2590,171],[2800,198],[3120,89],[3360,201],[3720,155],[3879,82],[4096,202]]
 ]
 ranges.forEach((knots,j)=>{
   const sky=new Path2D(),points=[]
   for(let k=1;k<knots.length;k++){
     const [x0,y0]=knots[k-1],[x1,y1]=knots[k]
     for(let x=x0;x<x1;x+=3){
       const p=(x-x0)/(x1-x0)
       const y=y0+(y1-y0)*p+Math.sin(Math.PI*p)*(13*Math.sin(x*.049+j)+6*Math.sin(x*.148)+rand()*8)
       points.push([x,y]);sky.lineTo(x,y)
     }
   }
   sky.lineTo(W,knots[0][1]);sky.lineTo(W,H+2);sky.lineTo(0,H+2);sky.closePath()
   const tones=[['#8b8665','#425c58','#91704c'],['#297379','#204c50','#706649'],['#42756a','#1b4f4c','#172e33']][j]
   ink(g,sky,gradient(g,45,232,...tones),j?'#deae74':'#dbc595',1.65)
   g.save();g.clip(sky)
   for(let k=0;k<points.length;k+=2){
     const [x,y]=points[k],bend=36*Math.sin(x*.026+j),drop=35+85*rand()
     const stroke=new Path2D()
     stroke.moveTo(x,y+3)
     stroke.bezierCurveTo(x+bend*.44,y+16,x+bend*.16,y+drop*.78,x+bend,y+drop)
     ink(g,stroke,null,k%8?'#162f3659':'#e0b27381',.6+rand()*1.8)
   }
   for(let k=0;k<points.length;k+=11){
     const [x,y]=points[k]
     for(let n=0;n<9;n++)disc(g,x+rand()*21,y+rand()*23,rand()*1.6,'#f2cd8b7a')
   }
   g.restore()
 })
 // Small pines in silhouette at the water's edge.
 for(const [x,y,h] of [[118,205,67],[166,209,41],[652,182,61],[716,195,100],[1237,187,54],[1876,194,62],[1920,210,95],[2158,167,37],[2582,206,92],[2634,207,46],[3043,181,44],[3506,202,90],[3561,201,76],[4028,194,48]]){
   g.save();g.translate(x,y);g.scale(h/80,h/80)
   ink(g,new Path2D('M-6 6Q4 -20 -6 -39Q-8 -56 3 -83Q-1 -56 1 -41Q11 -17 6 6'),'#172f30','#976643',1.35)
   for(let k=0;k<7;k++){
     const dx=(k%2?-1:1)*(k?20+rand()*21:0),dy=-83+k*8
     ink(g,new Path2D('M0 '+(dy+11)+' Q'+dx+' '+(dy+8)+' '+dx+' '+dy),null,'#1c302b',3)
     for(let n=0;n<13;n++)disc(g,dx+(rand()-.5)*34,dy-rand()*8,4+rand()*6,'#153937')
     for(let n=0;n<26;n++)disc(g,dx+(rand()-.5)*39,dy-7-rand()*6,1.2,'#84a282')
   }
   g.restore()
 }
 const motifs=Array.from({length:16},(_,i)=>layout(i+1)).flatMap(l=>l.parts.filter(p=>p.kind==='cloud'&&!p.stroke))
 function mist(x,y,width,height,i,front){
   const ctx=front?clouds.g:g
   const c=motifs[i%motifs.length]
   const base=['#84523d','#456763','#8a7851','#466961','#934e38'][i%5]
   ctx.save();ctx.translate(x,y)
   ctx.scale((i%2?1:-1)*width/c.w,height/c.h)
   ctx.translate(-c.x-c.w/2,-c.y-c.h/2)
   ink(ctx,c.shape,base,'#ecc88e',1.6)
   ctx.translate(c.x+c.w/2,c.y+c.h/2);ctx.scale(.86,.82);ctx.translate(-c.x-c.w/2,-c.y-c.h/2)
   ink(ctx,c.shape,null,'#e9b261',.72)
   ctx.restore()
 }
 for(let j=0;j<2;j++){
   const ctx=j?clouds.g:g
   for(let i=0;i<6;i++){
     const band=new Path2D()
     for(let x=0;x<=W;x+=4){
       const a=Math.PI*x/2048
       band.lineTo(x,(j?193:63)+i*2+18*Math.cos(7*a+.03*i)+19*Math.sin(4*a+j)+6*Math.cos(16*a+.08*i))
     }
     ink(ctx,band,null,i===2?'#974332':i===5?'#dfa653':'#e1b779a3',i===2?6:.95)
   }
 }
 for(let n=0;n<39;n++){
   const x=55+n*103,y=177+31*Math.sin(n*1.14)
   const width=92+118*rand(),height=40+41*rand()
   mist(x,y,width,height,n,true)
   if(x<width/2)mist(x+W,y,width,height,n,true)
   if(x>W-width/2)mist(x-W,y,width,height,n,true)
 }
 for(const [n,x,y,w,h] of [[9,407,63,197,59],[11,990,58,184,47],[12,1450,96,150,60],[7,1816,88,126,40],[20,2318,76,210,74],[15,2840,115,185,56],[1,3590,69,215,75],[6,3810,104,135,54]])mist(x,y,w,h,n,false)
 const birds=layout(13).parts.filter(p=>p.kind==='bird')
 for(const [n,x,y,w] of [[0,638,88,62],[2,586,67,41],[3,1170,112,58],[1,1770,79,41],[0,2079,86,80],[3,2138,74,46],[2,2462,64,49],[0,3159,75,65],[1,3376,95,75],[3,3450,78,35]]){
   const b=birds[n];if(!b)continue
   g.save();g.translate(x,y);g.scale(w/b.w,w/b.w)
   g.translate(-b.x-b.w*.5,-b.y-b.h*.5)
   ink(g,b.shape,'#223836','#f2ca80',1.35);g.restore()
 }
 return {mountains:map,mist:clouds.map}
}
