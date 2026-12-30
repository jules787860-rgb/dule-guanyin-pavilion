import {math} from '../entrance-core.js'
import {bays,stations,wallRadius,wallY,wallWidth,wallHeight,pictureWidth,pictureHeight} from './relics.js'

export const center=-42.6, stop=6.32
export const browsing=x=>x>=6.13&&x<=6.65
const ids=bays.flat()
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const clamp=(x,b)=>Math.max(-b,Math.min(b,x))
const smooth=math.smoothstep
// Camera, picking and page order all use the azimuth of the physical wall.
export function circuit(){
 let height=4.4,exitArc=null,yaw=0,pitch=0,aim=0,tilt=0,angle=0,from=0,to=0,turn=1
 function hit(eye,ray){
   for(let i=0;i<stations.length;i++){
     const a=stations[i],s=Math.sin(a),c=Math.cos(a)
     const dot=s*ray.x+c*ray.z
     if(dot<=0)continue
     const distance=(wallRadius-s*eye.x-c*(eye.z-center))/dot
     if(distance<=0||Math.abs(eye.y+distance*ray.y-wallY)>wallHeight*.5)continue
     const x=eye.x+distance*ray.x,z=eye.z-center+distance*ray.z
     if(Math.abs(c*x-s*z)<wallWidth*.5-.22)return ids[i]
   }
   return null
 }
 return {
   hit,
   look(dx,dy){aim+=dx;tilt=clamp(tilt+dy,.83);tilt=Math.max(-.39,tilt)},
   offset(aspect,zoom){
     const span=Math.max(height/.76,pictureWidth/(aspect*.86))/zoom
     return {span,x:Math.max(0,(pictureWidth-aspect*span)*.5),y:Math.max(0,(height-span)*.5)}
   },
   adjacent(id,step){return ids[(ids.indexOf(id)-step+ids.length)%ids.length]},
   select(id,first){
     exitArc=null; height=pictureHeight(id)
     const a=wrap(stations[ids.indexOf(id)])
     if(first){angle=from=to=a;turn=1}
     else{from=angle;to=angle+wrap(a-angle);turn=0}
   },
   frame(camera,walk,dt,mix,zoom,panX,panY,reduced){
     const free=smooth(walk,5.78,6.13)*(1-smooth(walk,6.65,7.18))
     if(!free)aim=tilt=yaw=pitch=0
     yaw=math.damp(yaw,aim,15,dt);pitch=math.damp(pitch,tilt,15,dt)
     if(!mix&&Math.abs(yaw)>Math.PI){
       const delta=yaw-wrap(yaw);yaw-=delta;aim-=delta
     }
     const head=wrap(yaw)*free
     camera.rotation.y+=head
     camera.rotation.x+=pitch*free
     if(!mix)return
     turn=Math.min(1,turn+dt/(reduced?.04:Math.min(2,.85+Math.abs(to-from)*.54)))
     angle=math.lerp(from,to,smooth(turn,0,1))
     // From the south, walk round the plinth, looking towards the selected bay.
     // Resolve the approach on the short arc; keep the return on the same side.
     if(mix===1)exitArc=wrap(angle)
     const t=mix, orbit=(exitArc===null?wrap(angle):exitArc+wrap(angle-exitArc))*t
     const dist=6.94,r=math.lerp(camera.position.z-center,wallRadius-dist,t)
     const s=Math.sin(angle),c=Math.cos(angle)
     const size=Math.max(height/.76,pictureWidth/(camera.aspect*.86))
     const offset=clamp(panX,Math.max(0,(pictureWidth-size*camera.aspect/zoom)*.5))*t
     const rise=clamp(panY,Math.max(0,(height-size/zoom)*.5))*t
     const radius=r-2.55*Math.sin(Math.PI*t)*Math.abs(Math.sin(angle*.5))
     const x=radius*Math.sin(orbit),z=radius*Math.cos(orbit)
     camera.position.set(x-c*offset,math.lerp(camera.position.y,wallY,t)+rise,center+z+s*offset)
     const look=Math.atan2(x-wallRadius*s,z-wallRadius*c)
     camera.rotation.y+=wrap(look-camera.rotation.y)*smooth(t,0,.75)
     camera.rotation.x*=1-t
     camera.fov=math.lerp(camera.fov,360/Math.PI*Math.atan(size/(2*dist*zoom)),t)
   }
 }
}
