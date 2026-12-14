import * as T from 'three'
import { EARTH_RADIUS, AU, bound, rng, type Body, type Surface } from '../engine/model.ts'
import { atmosphereFragment, cloudFragment, glowFragment, lensFragment, ringFragment, sphereVertex, spriteVertex, surfaceFragment } from './shaders.ts'

export const surfaces: Surface[] = ['earth','mars','desert','volcanic','ocean','stone','jupiter','saturn','hotgas','ice','neptune','star','star','hole']
export const color = (value: string) => new T.Color(value)
const uniforms = (values: Record<string,unknown>) => Object.fromEntries(Object.entries(values).map(([key,value])=>[key,{value}]))
const lights = () => ({
  lightPos: [new T.Vector3(-12,5,-5),new T.Vector3(1,1,1),new T.Vector3(1,1,1)],
  lightColor: [new T.Color(.93,.82,.69),new T.Color(0,0,0),new T.Color(0,0,0)]
})
const makeShader = (fragmentShader: string, values: Record<string,unknown>, options: T.ShaderMaterialParameters = {}) =>
  new T.ShaderMaterial({ vertexShader: sphereVertex, fragmentShader, uniforms: uniforms(values), ...options })

let grain: T.Texture | undefined
let trail: T.Texture | undefined
function grainTexture() {
  if (!grain) {
    grain = new T.TextureLoader().load('/textures/regolith-grain.png')
    grain.wrapS=grain.wrapT=T.RepeatWrapping
    grain.anisotropy=4
  }
  return grain
}
function trailTexture(){
  if(!trail){
    const c=document.createElement('canvas')
    c.width=c.height=64
    const ctx=c.getContext('2d')!
    const radial=ctx.createRadialGradient(32,32,0,32,32,32)
    radial.addColorStop(0,'#fff')
    radial.addColorStop(.28,'rgba(255,255,255,.74)')
    radial.addColorStop(1,'rgba(255,255,255,0)')
    ctx.fillStyle=radial;ctx.fillRect(0,0,64,64)
    trail=new T.CanvasTexture(c)
  }
  return trail
}
function irregular(seed: number, detail: number) {
  const geo = new T.IcosahedronGeometry(1,detail)
  const p = geo.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const f=.92+.14*Math.sin(x*7.+z*5.+seed)*Math.cos(y*6.-z*3.)+.083*Math.sin(y*11.+x*12.+seed)
    p.setXYZ(i,x*f,y*f*.74,z*f*.86)
  }
  geo.computeVertexNormals()
  return geo
}
export type Quality = 'eco' | 'balanced' | 'high' | 'ultra'
export const qualities = {
  eco:{dpi:.78,detail:32,shader:.45,stars:4800,field:17,pieces:185},
  balanced:{dpi:1.07,detail:52,shader:.76,stars:8900,field:25,pieces:430},
  high:{dpi:1.48,detail:72,shader:1.08,stars:14000,field:31,pieces:650},
  ultra:{dpi:1.85,detail:96,shader:1.38,stars:18500,field:41,pieces:880}
}
export function displayRadius(body: Body, trueScale: boolean, scene: string) {
  if(trueScale) return body.radius * EARTH_RADIUS/AU
  if(body.kind==='star') return bound(.77 * (body.radius/109.2)**.34,.23,2.05)
  if(body.kind==='blackhole') return bound(.28*(body.mass/3995352)**.29,.095,1.58)
  if(scene==='impact' && body.kind==='rock') return body.radius*.00156
  if(body.kind==='moon') return .069*body.radius**.36
  if(body.kind==='asteroid' || body.kind==='comet') return .044*body.radius**.40
  return .27*body.radius**.55
}

export class BodyArt {
  readonly group = new T.Group()
  readonly axis = new T.Group()
  readonly sphere: T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  private air?: T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  private clouds?: T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  private ring?: T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  private glow?: T.Mesh<T.PlaneGeometry,T.ShaderMaterial>
  private tail?: T.Points<T.BufferGeometry,T.PointsMaterial>
  readonly key: string

  constructor(b: Body, quality: Quality, studio = false) {
    this.key = JSON.stringify([b.kind,b.look,quality,studio])
    const spec = qualities[quality]
    const l=b.look, hole=b.kind==='blackhole', star=b.kind==='star'
    const rocky=b.kind==='asteroid' || b.kind==='comet'
    const segments = star || studio || b.kind==='gas' || b.kind==='rock' ? spec.detail : Math.floor(spec.detail*.68)
    const geometry = rocky ? irregular(l.seed,quality==='eco'?4:8) : new T.SphereGeometry(1,segments,Math.floor(segments*.7))
    const material = makeShader(surfaceFragment,{
      time:0, seed:l.seed, surface:surfaces.indexOf(l.surface)+(star?1:0),
      tint:color(l.color),accent:color(l.accent),water:l.water,ice:l.ice,craters:l.craters,
      quality:spec.shader,center:new T.Vector3(),grainTex:grainTexture(),...lights()
    })
    this.sphere=new T.Mesh(geometry,material)
    this.sphere.userData.id=b.id
    this.axis.add(this.sphere)
    this.group.add(this.axis)
    if(l.atmosphere>.001 && !hole && !star){
      const air = makeShader(atmosphereFragment,{air:color(l.airColor),amount:l.atmosphere,quality:spec.shader,...lights()},{
        transparent:true,depthWrite:false,blending:T.AdditiveBlending
      })
      this.air=new T.Mesh(geometry,air)
      this.air.scale.setScalar(1.0035+l.atmosphere*.026)
      this.air.renderOrder=6
      this.axis.add(this.air)
    }
    if(l.clouds>.001 && !star && !hole && (quality!=='eco' || b.kind==='rock')){
      const cloud = makeShader(cloudFragment,{time:0,amount:l.clouds,seed:l.seed,gas:Number(b.kind==='gas'),...lights()},
        {transparent:true,depthWrite:false})
      this.clouds=new T.Mesh(geometry,cloud)
      this.clouds.scale.setScalar(1.004+l.clouds*.011)
      this.clouds.renderOrder=5
      this.axis.add(this.clouds)
    }
    if(l.rings || hole || studio){
      const ring = makeShader(ringFragment,{
        tint:color(hole?l.color:studio?'#3c5c96':l.color),
        accent:color(hole?l.accent:studio?'#eab784':l.accent),
        radius:1,time:0,hole:Number(hole),center:new T.Vector3(),...lights()
      },{side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true})
      this.ring=new T.Mesh(new T.RingGeometry(studio?1.24:1.24,studio?2.02:2.66,spec.detail*2,1),ring)
      this.ring.rotation.x=-Math.PI/2
      this.ring.renderOrder=4
      this.axis.add(this.ring)
    }
    if(star || hole){
      this.glow=new T.Mesh(new T.PlaneGeometry(1,1),makeShader(hole?lensFragment:glowFragment,{
        tint:color(l.color),time:0,strength:.67
      },{vertexShader:spriteVertex,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
      this.glow.scale.setScalar(hole?5.65:6.3)
      this.glow.renderOrder=hole?7:3
      this.group.add(this.glow)
    }
    if(b.kind==='comet'){
      const random=rng(l.seed*10000), points=[]
      for(let i=0;i<650;i++){
        const d=random(), w=.05+d*.42
        points.push((random()-.5)*w*4,(random()-.5)*w*4,7*d*(.24+random()*.76))
      }
      const geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(points,3))
      this.tail=new T.Points(geometry,new T.PointsMaterial({map:trailTexture(),color:l.accent,size:.036,transparent:true,opacity:.31,depthWrite:false,blending:T.AdditiveBlending}))
      this.group.add(this.tail)
    }
  }
  update(b: Body, position: T.Vector3, radius: number, days: number, time: number, camera: T.Camera,
    illumination: { p: T.Vector3; c: T.Color }[], reduced: boolean) {
    this.group.position.copy(position)
    this.group.scale.setScalar(radius)
    this.axis.rotation.z=-b.tilt*Math.PI/180
    this.axis.scale.y=b.kind==='gas'?.932:1
    const spin=(days*24/b.rotation%1)*Math.PI*2
    this.sphere.rotation.y=spin
    if(this.clouds) this.clouds.rotation.y=spin+(reduced?0:time*.017)
    const materials=[this.sphere.material,this.air?.material,this.clouds?.material,this.ring?.material]
    for(const m of materials){
      if(!m) continue
      const u=m.uniforms
      if(u.time) u.time.value=reduced?0:time
      if(u.center) u.center.value.copy(position)
      if(u.radius) u.radius.value=radius
      for(let i=0;i<3;i++){
        u.lightPos.value[i].copy(illumination[i]?.p ?? new T.Vector3(1,1,1))
        u.lightColor.value[i].copy(illumination[i]?.c ?? new T.Color(0,0,0))
      }
    }
    if(this.glow){
      this.glow.quaternion.copy(camera.quaternion)
      this.glow.material.uniforms.time.value=reduced?0:time
    }
    if(this.tail){
      const source=illumination[0]?.p
      const delta=source?position.clone().sub(source):new T.Vector3(1,0,0)
      this.tail.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),delta.clone().normalize())
      this.tail.scale.z=bound(10/Math.sqrt(delta.length()+.08),.8,14)
      this.tail.material.opacity=bound(.19/Math.sqrt(delta.length()+.02),.025,.38)
    }
  }
  dispose() {
    this.group.removeFromParent()
    const geometries=new Set<T.BufferGeometry>(), materials=new Set<T.Material>()
    this.group.traverse(o=>{
      if(o instanceof T.Mesh || o instanceof T.Points){
        geometries.add(o.geometry); materials.add(o.material)
      }
    })
    geometries.forEach(x=>x.dispose()); materials.forEach(x=>x.dispose())
  }
}
