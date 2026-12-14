import * as T from 'three'
import { G, bound, rng, type Belt, type Body, type Universe, type Vec } from '../engine/model.ts'
import type { Impact } from '../engine/collisions.ts'
import { qualities, type Quality } from './objects.ts'
import { skyFragment, sphereVertex, starFrag, starVert } from './shaders.ts'

type Drawable = T.Mesh | T.Line | T.Points
export function dispose(mesh:Drawable){
  mesh.removeFromParent();mesh.geometry.dispose()
  if(mesh instanceof T.InstancedMesh)mesh.dispose()
  if(Array.isArray(mesh.material))mesh.material.forEach(m=>m.dispose());else mesh.material.dispose()
}
export function buildSky(){
  const sky=new T.Mesh(new T.SphereGeometry(390,36,21),new T.ShaderMaterial({
    vertexShader:sphereVertex,fragmentShader:skyFragment.replace('vec4(c,1.)','vec4(c*.32,1.)'),
    uniforms:{seed:{value:21}},side:T.BackSide,depthWrite:false
  }))
  sky.renderOrder=-20;sky.frustumCulled=false
  return sky
}
export function buildStars(){
  const n=18500,points=new Float32Array(n*3),shade=new Float32Array(n*3),size=new Float32Array(n),power=new Float32Array(n)
  const random=rng(27181),palette=[[.70,.81,.99],[.85,.90,.99],[1,.94,.84],[.59,.74,1],[1,.75,.56]]
  for(let i=0;i<n;i++){
    const angle=random()*Math.PI*2,u=random()*2-1
    const y=i%4===0?Math.sin(angle+.4)*.36+u**3*.27:u,r=Math.sqrt(1-y*y)*380
    points.set([r*Math.cos(angle),y*380,r*Math.sin(angle)],i*3)
    shade.set(palette[Math.floor(random()*5)],i*3)
    const bright=random()**8
    size[i]=.78+bright*2.85;power[i]=.24+bright*.73
  }
  const geo=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(points,3)).setAttribute('shade',new T.BufferAttribute(shade,3))
    .setAttribute('size',new T.BufferAttribute(size,1)).setAttribute('power',new T.BufferAttribute(power,1))
  const object=new T.Points(geo,new T.ShaderMaterial({vertexShader:starVert,fragmentShader:starFrag,uniforms:{dpi:{value:1}},
    transparent:true,depthWrite:false,depthTest:true,blending:T.AdditiveBlending}))
  object.renderOrder=-19;object.frustumCulled=false
  return object
}
function glowTexture(){
  const c=document.createElement('canvas');c.width=c.height=128
  const ctx=c.getContext('2d')!,g=ctx.createRadialGradient(64,64,0,64,64,64)
  g.addColorStop(0,'rgba(255,248,224,1)');g.addColorStop(.14,'rgba(255,196,121,.91)')
  g.addColorStop(.39,'rgba(246,122,41,.32)');g.addColorStop(1,'rgba(230,74,32,0)')
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;return texture
}
type Cloud=T.InstancedMesh<T.IcosahedronGeometry,T.MeshBasicMaterial>
type BeltArt={spec:string; cloud:Cloud; data:Float32Array}
type Flash={elapsed:number; start:Vec; cloud:Cloud; debris:Cloud; speed:T.Vector3[]; size:number; flare:T.Sprite; wave:T.Mesh<T.RingGeometry,T.MeshBasicMaterial>}
const dummy=new T.Object3D()

export class Effects {
  readonly field=new T.Group()
  private readonly contour=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.58,depthWrite:false}))
  private readonly arrows=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0x83bada,transparent:true,opacity:.52,depthWrite:false}))
  private readonly bary=new T.AxesHelper(.22)
  private readonly texture=glowTexture()
  private readonly belts=new Map<string,BeltArt>()
  private readonly flashes:Flash[]=[]
  constructor(private scene:T.Scene){this.field.add(this.contour,this.arrows,this.bary);scene.add(this.field)}
  grid(bodies:Body[],origin:T.Vector3,center:T.Vector3,distance:number,quality:Quality,vectors:boolean){
    const n=qualities[quality].field,size=bound(distance*1.2,.014,52),step=size*2/(n-1)
    const nodes:T.Vector3[]=[],potential:number[]=[],lines:number[]=[],colors:number[]=[],arrows:number[]=[]
    const c1=new T.Color('#285d88'),c2=new T.Color('#e2a772')
    for(let i=0;i<n;i++)for(let j=0;j<n;j++){
      const x=center.x-size+i*step,z=center.z-size+j*step
      let p=0,ax=0,az=0
      for(const b of bodies){
        const dx=b.p[0]-origin.x-x,dz=b.p[2]-origin.z-z,r=Math.hypot(dx,b.p[1]-origin.y,dz,step*.51)
        const g=G*b.mass/r
        p+=g;ax+=g*dx/r**2;az+=g*dz/r**2
      }
      const w=bound(Math.log1p(p*size*730)/3.25,0,1),y=-size*.29*w
      nodes.push(new T.Vector3(x,y,z));potential.push(w)
      if(vectors&&i%4===2&&j%4===2&&Math.hypot(ax,az)>1e-11){
        const d=new T.Vector3(ax,0,az).normalize().multiplyScalar(step*.66),e=new T.Vector3(x+d.x,y,z+d.z),w=new T.Vector3(-d.z,0,d.x).multiplyScalar(.27)
        arrows.push(x,y,z,...e.toArray(),...e.toArray(),...e.clone().addScaledVector(d,-.34).add(w).toArray(),
          ...e.toArray(),...e.clone().addScaledVector(d,-.34).sub(w).toArray())
      }
    }
    const segment=(a:number,b:number)=>{
      for(const index of [a,b]){lines.push(...nodes[index].toArray());colors.push(...c1.clone().lerp(c2,potential[index]).toArray())}
    }
    for(let i=0;i<n;i++)for(let j=0;j<n;j++){
      const k=i*n+j;if(i<n-1)segment(k,k+n);if(j<n-1)segment(k,k+1)
    }
    this.contour.geometry.dispose();this.arrows.geometry.dispose()
    this.contour.geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(lines,3)).setAttribute('color',new T.Float32BufferAttribute(colors,3))
    this.arrows.geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(arrows,3))
    this.bary.position.set(0,0,0);this.bary.scale.setScalar(size*.24);this.bary.visible=bodies.length>0
    const total=bodies.reduce((sum,b)=>sum+b.mass,0)
    for(const b of bodies)this.bary.position.addScaledVector(new T.Vector3(...b.p).sub(origin),b.mass/total)
  }
  private beltArt(belt:Belt,quality:Quality):BeltArt{
    const random=rng(Math.round(belt.radius*19271)+belt.count),count=Math.min(belt.count,qualities[quality].pieces)
    const cloud=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({color:0xadb2b1,transparent:true,opacity:.77}),count)
    cloud.frustumCulled=false
    const data=new Float32Array(count*4)
    for(let i=0;i<count;i++){
      data.set([random()*Math.PI*2,(random()+random()-1)*belt.width,(random()-.5)*belt.width*.24,random()**3],i*4)
      cloud.setColorAt(i,new T.Color().setScalar(.37+random()*.63))
    }
    this.scene.add(cloud);return {spec:JSON.stringify([belt,quality]),cloud,data}
  }
  drawBelts(u:Universe,points:Map<string,T.Vector3>,quality:Quality){
    const live=new Set(u.belts.map(b=>b.id))
    for(const [id,b] of this.belts)if(!live.has(id)){dispose(b.cloud);this.belts.delete(id)}
    for(const b of u.belts){
      const p=points.get(b.parent),parent=u.bodies.find(x=>x.id===b.parent)
      if(!p||!parent)continue
      let art=this.belts.get(b.id)
      if(!art||art.spec!==JSON.stringify([b,quality])){
        if(art)dispose(art.cloud)
        art=this.beltArt(b,quality);this.belts.set(b.id,art)
      }
      for(let i=0;i<art.cloud.count;i++){
        const offset=i*4,r=Math.max(.0000001,b.radius+art.data[offset+1]),a=art.data[offset]+u.days*Math.sqrt(G*parent.mass/r**3)
        dummy.position.set(p.x+Math.cos(a)*r,p.y+art.data[offset+2],p.z+Math.sin(a)*r)
        dummy.scale.setScalar(r*(.00055+art.data[offset+3]*.003))
        dummy.rotation.set(a*.26,a*.17,i*.45);dummy.updateMatrix();art.cloud.setMatrixAt(i,dummy.matrix)
      }
      art.cloud.instanceMatrix.needsUpdate=true
    }
  }
  impact(event:Impact,radius:number,quality:Quality,reduced:boolean){
    const count=reduced?24:Math.min(380,qualities[quality].pieces),random=rng(Math.floor(event.energy*1e8)+425)
    const geo=new T.IcosahedronGeometry(1,0)
    const cloud=new T.InstancedMesh(geo,new T.MeshBasicMaterial({color:0xffa664,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),count)
    const debris=new T.InstancedMesh(geo.clone(),new T.MeshBasicMaterial({color:0x89919a,transparent:true,depthWrite:false}),Math.floor(count/4))
    const palette=[0xffc483,0xef6e36,0xffd49d,0xffe5b6,0x8e4e36]
    const speed=Array.from({length:count},(_,i)=>{
      cloud.setColorAt(i,new T.Color(palette[i%palette.length]))
      return new T.Vector3(random()-.5,(random()-.5)*.59,random()-.5).normalize().multiplyScalar(.18+random()**1.25*2.35)
    })
    cloud.frustumCulled=debris.frustumCulled=false
    const flare=new T.Sprite(new T.SpriteMaterial({map:this.texture,blending:T.AdditiveBlending,transparent:true,depthWrite:false}))
    const wave=new T.Mesh(new T.RingGeometry(.93,1,85),new T.MeshBasicMaterial({color:0xffbe86,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
    wave.rotation.x=-Math.PI/2
    this.scene.add(cloud,debris,flare,wave);this.flashes.push({elapsed:0,start:event.p,cloud,debris,speed,size:radius,flare,wave})
  }
  tick(dt:number,origin:T.Vector3,reduced:boolean){
    for(let j=this.flashes.length-1;j>=0;j--){
      const f=this.flashes[j],t=f.elapsed+=dt
      if(t>4.5){this.removeFlash(f);this.flashes.splice(j,1);continue}
      const p=new T.Vector3(...f.start).sub(origin),r=f.size,phase=t+.09
      f.flare.position.copy(p);f.flare.scale.setScalar(r*(3+t*2));f.flare.material.opacity=Math.exp(-t*4.4)*(reduced?.18:.85)
      f.wave.position.copy(p);f.wave.scale.setScalar(r*(.40+phase*5.4));f.wave.material.opacity=Math.exp(-t*3.15)*(reduced?.13:.44)
      for(const [cloud,solid] of [[f.cloud,false],[f.debris,true]] as const){
        for(let i=0;i<cloud.count;i++){
          dummy.position.copy(p).addScaledVector(f.speed[i],phase*r*(solid?1.05:1.8))
          dummy.scale.setScalar(r*(solid?.027:.012)*(1+i%7*.23))
          dummy.rotation.set(i+t*1.6,i*.4+t,i*.16);dummy.updateMatrix();cloud.setMatrixAt(i,dummy.matrix)
        }
        cloud.instanceMatrix.needsUpdate=true;cloud.material.opacity=Math.exp(-t*(solid?.49:1.18))*(reduced?.4:1)
      }
    }
  }
  private removeFlash(f:Flash){dispose(f.cloud);dispose(f.debris);dispose(f.wave);f.flare.removeFromParent();f.flare.material.dispose()}
  clear(){
    for(const b of this.belts.values())dispose(b.cloud)
    for(const f of this.flashes)this.removeFlash(f)
    this.belts.clear();this.flashes.length=0
  }
  dispose(){this.clear();dispose(this.contour);dispose(this.arrows);this.bary.dispose();this.texture.dispose();this.field.removeFromParent()}
}
