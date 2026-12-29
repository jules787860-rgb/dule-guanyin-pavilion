import {lite} from '../resources.js'
import * as T from '../entrance-core.js'
import {vertex,texture,length} from './timber.js'

// Reflect the real walls and beams, then roughen the reflected image in stone space.
export function reflection(scene,renderer) {
 const scale=lite ? .29 : .45
 const target=new T.Target(4,4)
 const mirror=new T.Camera(60,1,.04,70)
 const tile=texture('assets/murals/stone.jpg')
 tile.wrapS=tile.wrapT=T.Repeat
 const resolution=new T.Vec2()
 const floor=new T.Mesh(new T.Plane(50,length+59),new T.Shader({
   uniforms:{reflection:{value:target.texture},tile:{value:tile},resolution:{value:resolution}},
   vertexShader:vertex,fragmentShader:`
   uniform sampler2D reflection,tile;
   uniform vec2 resolution;

   varying vec3 world;
   void main(){
     vec2 uv=gl_FragCoord.xy/resolution;
     uv.y=1.-uv.y;
     vec2 q=world.xz;
     // Stagger the pavers and sample inside the photographed stones, clear
     // of the source grout. The distortion stays fixed to the stone.
     vec2 grid=vec2(q.x/1.34+.5,q.y/.934);
     grid.x+=.5*mod(floor(grid.y),2.);
     vec2 id=floor(grid),cell=fract(grid);
     float seed=fract(sin(dot(id,vec2(39.46,71.28)))*3567.9);
     vec2 index=vec2(floor(seed*3.),floor(fract(seed*7.)*3.));
     vec2 uvStone=(index+.044+.9*cell)/3.;
     float body=texture2D(tile,uvStone).r;
     float grain=texture2D(tile,q*.51).r;
     float dull=clamp(.5+(body-.62)*2.9+(seed-.5)*.36,.12,.96);
     vec2 pt=uv+(vec2(body,grain)-.64)*vec2(.026,.052);
     float view=abs(normalize(world-cameraPosition).y);
     float rough=.004+.005*dull+.009*view;
     vec3 r=texture2D(reflection,pt).rgb*.25;
     for(int i=0;i<6;i++){
       float a=float(i)*2.4;
       r+=texture2D(reflection,pt+vec2(cos(a)*.56,sin(a))*sqrt(float(i)+.5)*rough).rgb*.125;
     }
     float hall=1.-smoothstep(-29.,-23.66,q.y);
     float radius=length(q-vec2(0.,-42.6));
     vec2 joint=min(cell,1.-cell)*vec2(1.34,.934);
     float edge=min(joint.x,joint.y),aa=min(.021,fwidth(edge));
     float seam=1.-smoothstep(.002,.004+aa,edge);
     float bevel=exp(-edge*94.)*(1.-seam);
     float wall=smoothstep(2.25,3.16,abs(q.x))*(1.-hall);
     float shine=.135+.29*pow(1.-view,2.)+.095*(1.-dull);
     shine+=smoothstep(.34,.83,r.r)*.26;
     vec3 c=vec3(.142,.142,.135)*(.22+.48*body+.28*dull+.056*seed);
     c+=vec3(1.,.58,.23)*.043*exp(-.84*pow(abs(mod(q.y+3.93,5.24)-2.62),2.))*smoothstep(.4,2.4,abs(q.x))*(1.-hall);
     c=mix(c,r*vec3(1.,.94,.86),shine*(1.-.47*hall));
     c*=1.-.34*seam+.23*bevel;
     c*=1.-.62*wall;
     c*=1.-hall*.72*(1.-smoothstep(4.2,5.4,radius));
     float path=abs(abs(q.x)-1.64);
     float along=abs(mod(q.y+1.31,2.62)-1.31);
     float diamond=abs(path+along-.094);
     float band=mix(min(abs(path-.023),diamond),abs(mod(radius,2.8)-1.4),hall);
     float inlay=1.-smoothstep(.001,.005+min(.025,fwidth(band)),band);
     c+=vec3(.32,.217,.093)*(.24+.61*dull)*inlay*(1.-.65*seam);
     gl_FragColor=vec4(c,1.);
   }`}))
 floor.rotation.x=-Math.PI/2
 floor.position.z=-length/2-18
 scene.add(floor)
 let last='',time=0
 return (camera,now)=>{
   renderer.getDrawingBufferSize(resolution)
   const key=[...camera.position.toArray(),...camera.quaternion.toArray(),camera.fov,resolution.x,resolution.y].map(v=>v.toFixed(4)).join(',')
   if((last===key&&now-time<65)||(lite&&last&&now-time<40))return
   last=key;time=now
   target.setSize(Math.ceil(resolution.x*scale),Math.ceil(resolution.y*scale))
   mirror.copy(camera)
   mirror.position.y*=-1
   mirror.rotation.order='YXZ'
   mirror.rotation.x=-camera.rotation.x
   mirror.rotation.z=-camera.rotation.z
   floor.visible=false
   renderer.setRenderTarget(target)
   renderer.render(scene,mirror)
   renderer.setRenderTarget(null)
   floor.visible=true
 }
}
