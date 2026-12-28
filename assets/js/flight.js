import * as T from './entrance-core.js'

const ease=(t,a,b)=>T.math.smoothstep(t,a,b)
const mix=T.math.lerp

// Match the atlas carousel in screen space, then move the same sixteen
// wall textures through the pavilion in world space. No second image load.
export function flight(scene,cards,panels,selected){
  const geometry=new T.Plane(1,1.385)
  // Hold the atlas colours behind the moving leaves while the doorway emerges.
  const backdrop=new T.Mesh(geometry,new T.Shader({
    transparent:true,depthTest:false,depthWrite:false,
    uniforms:{fade:{value:1}},
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=vec4(uv*2.-1.,0.,1.);}`,
    fragmentShader:`varying vec2 v; uniform float fade;
      void main(){
        float r=length((v-.5)*vec2(1.1,1.));
        vec3 c=mix(vec3(.22,.19,.13),vec3(.05,.11,.11),smoothstep(.03,.43,r));
        gl_FragColor=vec4(c,fade);
      }`
  }))
  backdrop.frustumCulled=false
  backdrop.renderOrder=70
  scene.add(backdrop)
  const W=innerWidth,H=innerHeight
  const shelf=cards[0].parentElement.getBoundingClientRect()
  const origin=(shelf.y+shelf.height/2)/H
  const leaves=cards.map((card,i)=>{
    const slot=(i-selected+24)%16-8
    const side=slot<0?-1:1,rank=slot<0?-slot-1:slot
    const style=getComputedStyle(card)
    const matrix=new DOMMatrixReadOnly(card.hidden||style.transform==='none'?undefined:style.transform)
    const width=card.hidden?Math.min(W*.55,H*.353):parseFloat(style.width)
    const start={
      x:card.hidden?side*.72:(matrix.m41+width*.5)/W,
      width:width/W,depth:card.hidden?-.44:matrix.m43/1150,
      yaw:card.hidden?-side*1.25:Math.atan2(matrix.m31,matrix.m11),
      opacity:card.hidden?0:Number(style.opacity),
      shade:card.hidden?.8:Number(style.getPropertyValue('--shade'))
    }
    const material=new T.Shader({
      transparent:true,depthWrite:false,side:2,
      uniforms:{art:panels[i].uniforms.selfMap,alpha:{value:0},shade:{value:0}},
      vertexShader:`varying vec2 v;
        void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform sampler2D art;uniform float alpha,shade;varying vec2 v;
        void main(){
          vec2 b=min(v,1.-v)*vec2(1.,1.385);
          float edge=min(b.x,b.y);
          vec3 col=texture2D(art,v).rgb*(1.-shade);
          col*=.76+.24*smoothstep(.0,.14,edge);
          float rim=1.-smoothstep(.003,.006+fwidth(edge),edge);
          col=mix(col,vec3(.96,.79,.49),rim*.85);
          gl_FragColor=vec4(col,alpha);
        }`
    })
    const mesh=new T.Mesh(geometry,material)
    mesh.visible=false
    scene.add(mesh)
    return {start,side,rank,mesh}
  })
  function place(t,camera,entry){
    backdrop.material.uniforms.fade.value=.71*(1-ease(t,.95,2.86))+.27*(1-ease(t,3.5,6.15))
    const aspect=camera.aspect,portrait=aspect<1.05
    const rows=portrait?4:2,columns=8/rows
    const distance=entry-7.135
    const viewH=2*distance*Math.tan(camera.fov*Math.PI/360)
    const viewW=viewH*aspect
    const size=Math.min(viewW*.329/columns,viewH*.46/rows)
    for(const {start,side,rank,mesh} of leaves){
      // Paired rows split about the vertical axis, nearest leaves first.
      const row=rank%rows,col=Math.floor(rank/rows)
      const delay=.048*rank
      const gather=ease(t,.36+delay,1.98+delay)
      const release=2.40+.31*rank+(side>0?.14:0)
      const turn=ease(t,release-.48,release+.52)
      const fly=ease(t,release,release+1.84)
      const alpha=mix(start.opacity,1,gather)*(1-ease(fly,.84,1))
      mesh.visible=alpha>.002&&!!mesh.material.uniforms.art.value.image
      if(!mesh.visible)continue
      const u=mesh.material.uniforms
      u.alpha.value=alpha
      u.shade.value=mix(start.shade,.035,gather)+.19*fly
      const spread=(col+.5)*1.13*size+Math.min(1.05,viewW*.102)
      const y=(.5*(rows-1)-row)*1.53*size+.08*size*Math.cos(rank*.8)
      const baseD=distance*.43
      const depth=mix(baseD*(1-start.depth),baseD,gather)
      const pathY=y-.22*size+.31*size*Math.sin(Math.PI*turn)
      const x=mix(start.x*viewW*.43,side*spread*.43,gather)
      const lift=Math.sin(gather*Math.PI)*size*.36*(row%2?-1:1)
      const y0=mix((.5-origin)*viewH*.43,pathY*.43,gather)+lift
      const arc=Math.sin(Math.PI*fly)
      const sink=ease(fly,0,.76)
      const z=mix(entry-depth,3.1,fly)
      mesh.position.set(mix(x,side*.21,sink),mix(camera.position.y+y0,3.12,sink)+arc*.24,z)
      mesh.rotation.y=mix(start.yaw,-side*(.08+col*.035),gather)-side*.78*arc
      mesh.rotation.z=side*(.045*arc+.055*Math.sin(Math.PI*gather))
      const width=mix(start.width*viewW*.43,size*.43,gather)
      mesh.scale.setScalar(mix(width,Math.min(.54,width*.84),fly))
      mesh.renderOrder=100+Math.round(z*100)
    }
  }
  function dispose(){
    for(const {mesh} of leaves){scene.remove(mesh);mesh.material.dispose()}
    scene.remove(backdrop);backdrop.material.dispose()
    geometry.dispose()
  }
  return {place,dispose,get ready(){return panels.every(p=>p.uniforms.selfMap.value.image)}}
}
