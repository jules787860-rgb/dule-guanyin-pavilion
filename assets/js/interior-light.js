// A low-density layer between the timber posts. Each sheet has a different
// depth, so the sunlit dust moves in perspective as the eye clears the door.
import {Plane,Mesh,Shader,additive} from './entrance-core.js'
export function interiorLight(scene) {
  const sheets=[]
  const plane=new Plane(13,8)
  for(const z of [1.5,-.75,-3.3]) {
    const material=new Shader({
      depthWrite:false,transparent:true,blending:additive,
      uniforms:{time:{value:0},strength:{value:0},layer:{value:z}},
      vertexShader:`
        varying vec2 v;
        void main(){
          v=position.xy;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 v;
        uniform float time, strength, layer;
        float hash(vec2 p) {
          return fract(sin(dot(p,vec2(23.4,77.8)))*438.573);
        }
        void main(){
          float x=v.x-.68*v.y+.17*layer-.5;
          float falloff=smoothstep(-4.,-.5,v.y)*(1.-smoothstep(2.,4.,v.y));
          float light=exp(-x*x*.52)*(.5+.2*cos(x*2.2)+.15*sin(x*7.)+.08*cos(x*11.));
          vec2 q=v*vec2(3.2,3.4)+layer+vec2(sin(time*.43+layer)*.1,time*.107);
          vec2 id=floor(q);
          float seed=hash(id);
          vec2 cell=fract(q)-.5+.29*sin(vec2(seed*31.+time*.33,seed*45.+time*.2));
          float speck=1.-smoothstep(0.,.012+fwidth(q.x)*1.6,length(cell));
          float dust=speck*step(.64,seed)*(.52+.36*sin(time*1.38+seed*20.));
          float intensity=(.085*light+dust*(light+.11))*falloff*strength;
          gl_FragColor=vec4(1.,.81,.5,intensity);
        }`
    })
    const sheet=new Mesh(plane,material)
    sheet.position.set(0,4.55,z)
    sheet.renderOrder=4
    sheets.push(sheet)
    scene.add(sheet)
  }
  return (now,amount)=>{
    for(const sheet of sheets){
      sheet.visible=amount>.001
      sheet.material.uniforms.time.value=now/1000
      sheet.material.uniforms.strength.value=amount
    }
  }
}
