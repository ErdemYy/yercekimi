import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { TransformControls } from 'three/addons/controls/TransformControls.js'
import { GravityEngine, orbitPoints } from '../engine/gravity.ts'
import { G, bound, length, rng, sub, type Body, type Vec } from '../engine/model.ts'
import type { Impact } from '../engine/collisions.ts'
import { BodyArt, displayRadius, qualities, type Quality } from './objects.ts'
import { Effects, buildSky, buildStars, dispose } from './effects.ts'

export type CameraMode = 'free' | 'orbit' | 'follow' | 'surface' | 'cinematic'
export interface StageOptions {
  paths: boolean; field: boolean; vectors: boolean; trueScale: boolean; reduced: boolean; clean: boolean
  quality: Quality; fps: number; camera: CameraMode; background: boolean
}
export const defaultStage: StageOptions={paths:true,field:false,vectors:false,trueScale:false,reduced:false,clean:false,quality:'balanced',fps:60,camera:'free',background:false}
const vector=(p: Vec)=>new T.Vector3(...p)
const tuple=(v: T.Vector3): Vec=>[v.x,v.y,v.z]

export class SpaceStage {
  readonly renderer: T.WebGLRenderer
  readonly scene=new T.Scene()
  readonly camera=new T.PerspectiveCamera(39,1,.000000012,1000)
  readonly controls: OrbitControls
  readonly transform: TransformControls
  private readonly sky=buildSky()
  private readonly stars=buildStars()
  private readonly origin=new T.Vector3()
  private readonly ray=new T.Raycaster()
  private readonly arts=new Map<string,BodyArt>()
  private readonly labels=new Map<string,HTMLButtonElement>()
  private readonly points=new Map<string,T.Vector3>()
  private readonly effects=new Effects(this.scene)
  private readonly attractors=new T.Group()
  private readonly proxy=new T.Object3D()
  private readonly velocity=new T.ArrowHelper(new T.Vector3(1,0,0),new T.Vector3(),1,0x83d3fb)
  private readonly resizeObserver: ResizeObserver
  private readonly pointer=new T.Vector2()
  private readonly keys=new Set<string>()
  private readonly previewLine=new T.Line(new T.BufferGeometry(),new T.LineDashedMaterial({color:0x90ccff,transparent:true,opacity:.8,dashSize:.04,gapSize:.025,depthWrite:false}))
  private focus?: { target:T.Vector3; eye:T.Vector3 }
  private lastTarget?: T.Vector3
  private cameraMode?: CameraMode
  private raf=0
  private lastFrame=0
  private lastDraw=0
  private lastPaths=0
  private lastField=0
  private lastCinematic=-100
  private dpr=0
  private width=1
  private height=1
  private moveId?: string
  private moveFrom?: Vec
  preview?: { center: string; radius: number; tilt: number; direction?: Vec }
  selected?: string
  rate=1
  paused=false
  fps=0
  onSelect?: (id?: string)=>void
  onImpact?: (impact: Impact)=>void
  onMove?: (id: string, from: Vec, to: Vec)=>void
  onDrag?: (dragging: boolean)=>void
  onError?: (lost: boolean)=>void

  constructor(private host: HTMLElement, private labelHost: HTMLElement, public engine: GravityEngine, public options: StageOptions) {
    this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
    this.renderer.setClearColor(0x04060d)
    this.renderer.toneMapping=T.ACESFilmicToneMapping
    this.renderer.toneMappingExposure=1.13
    this.host.append(this.renderer.domElement)
    this.controls=new OrbitControls(this.camera,this.renderer.domElement)
    this.controls.enableDamping=true
    this.controls.dampingFactor=.092
    this.controls.maxDistance=170
    this.controls.minDistance=.00000009
    this.controls.zoomToCursor=true
    this.controls.rotateSpeed=.56
    this.transform=new TransformControls(this.camera,this.renderer.domElement)
    this.transform.setSize(.70)
    this.transform.addEventListener('dragging-changed',e=>{
      const dragging=Boolean(e.value)
      this.controls.enabled=!dragging
      const b=this.engine.bodies.find(x=>x.id===this.moveId)
      if(dragging && b) this.moveFrom=[...b.p]
      else if(b && this.moveFrom){
        this.onMove?.(b.id,this.moveFrom,tuple(this.proxy.position.clone().add(this.origin)))
        this.moveFrom=undefined
      }
      this.onDrag?.(dragging)
    })
    this.scene.add(this.sky,this.stars,this.attractors,this.velocity,this.previewLine,this.transform.getHelper(),this.proxy)
    this.resizeObserver=new ResizeObserver(()=>this.resize())
    this.resizeObserver.observe(host)
    this.renderer.domElement.addEventListener('pointerdown',this.pointerDown)
    this.renderer.domElement.addEventListener('pointerup',this.pointerUp)
    this.renderer.domElement.addEventListener('webglcontextlost',this.contextLost)
    this.renderer.domElement.addEventListener('webglcontextrestored',this.contextRestored)
    window.addEventListener('keydown',this.keyDown)
    window.addEventListener('keyup',this.keyUp)
    window.addEventListener('blur',this.clearKeys)
    this.resetCamera()
    this.resize()
    this.raf=requestAnimationFrame(this.frame)
  }
  private keyDown=(e:KeyboardEvent)=>{
    if(!(e.target as HTMLElement)?.closest('input, textarea, select, button, [contenteditable]') && !e.ctrlKey && !e.metaKey && !e.altKey) this.keys.add(e.code)
  }
  private keyUp=(e:KeyboardEvent)=>this.keys.delete(e.code)
  private clearKeys=()=>this.keys.clear()
  private contextLost=(e: Event)=>{e.preventDefault();this.onError?.(true)}
  private contextRestored=()=>this.onError?.(false)
  private pointerDown=(e:PointerEvent)=>{this.pointer.set(e.clientX,e.clientY);if(this.controls.enabled)this.focus=undefined}
  private pointerUp=(e:PointerEvent)=>{
    if(e.button!==0 || this.transform.dragging || this.transform.axis || this.pointer.distanceTo(new T.Vector2(e.clientX,e.clientY))>5) return
    const r=this.host.getBoundingClientRect()
    this.ray.setFromCamera(new T.Vector2((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height),this.camera)
    const [hit]=this.ray.intersectObjects([...this.arts.values()].map(a=>a.sphere),false)
    if(hit)this.onSelect?.(hit.object.userData.id)
  }
  private resize(){
    this.width=Math.max(1,this.host.clientWidth);this.height=Math.max(1,this.host.clientHeight)
    this.dpr=Math.min(window.devicePixelRatio*qualities[this.options.quality].dpi,2.25)
    this.camera.aspect=this.width/this.height;this.camera.updateProjectionMatrix()
    this.renderer.setPixelRatio(this.dpr);this.renderer.setSize(this.width,this.height)
    this.stars.material.uniforms.dpi.value=this.dpr
  }
  setEngine(engine: GravityEngine, restore=true){
    this.engine=engine;this.selected=undefined;this.preview=undefined
    this.move(undefined);this.effects.clear();this.clearBodies()
    this.lastPaths=this.lastField=0
    this.resetCamera()
    const state=engine.universe.camera
    if(restore&&state){
      this.origin.copy(vector(state.origin??[0,0,0]))
      this.camera.position.copy(vector(state.eye));this.controls.target.copy(vector(state.target));this.controls.update()
    }
  }
  cameraState(){return {eye:tuple(this.camera.position),target:tuple(this.controls.target),origin:tuple(this.origin)}}
  resetCamera(){
    this.origin.set(0,0,0);this.focus=undefined;this.lastTarget=undefined;this.lastCinematic=-100
    const {scene,bodies}=this.engine.universe
    const hero=scene==='solar'?bodies.find(b=>b.look.surface==='saturn'):scene==='rings'?bodies.find(b=>b.look.rings):scene==='moons'?bodies.find(b=>b.look.surface==='earth'):undefined
    if(hero && !this.options.trueScale){
      const r=displayRadius(hero,false,scene)
      this.camera.position.set(hero.p[0]+1.22*r,hero.p[1]+2.84*r,hero.p[2]+8.19*r)
      this.controls.target.set(hero.p[0]-.04*r,hero.p[1]-.33*r,hero.p[2]-.13*r)
    }else if(scene==='impact'){
      this.camera.position.set(.002,.006,.020);this.controls.target.set(0,0,0)
    }else{
      const span=scene==='solar'?25:scene==='blackhole'?1.08:3.15
      this.camera.position.set(span*.47,span*.72,span*1.72);this.controls.target.set(0,0,0)
    }
    this.controls.update()
  }
  move(id?: string){
    this.moveId=id
    const b=this.engine.bodies.find(b=>b.id===id)
    if(!b){this.transform.detach();return}
    this.proxy.position.copy(vector(b.p).sub(this.origin));this.transform.attach(this.proxy)
  }
  focusBody(id: string, mode: CameraMode=this.options.camera){
    const b=this.engine.bodies.find(x=>x.id===id)
    if(!b)return
    const target=(this.points.get(id)??vector(b.p).sub(this.origin)).clone()
    const r=displayRadius(b,this.options.trueScale,this.engine.universe.scene)
    const direction=(mode==='surface'?new T.Vector3(.48,.36,1):new T.Vector3(.32,.52,1)).normalize()
    this.focus={target,eye:target.clone().addScaledVector(direction,r*(mode==='surface'?1.37:b.look.rings?7.1:4.65))}
    this.lastTarget=target.clone()
  }
  private cameraTick(dt:number,time:number){
    const b=this.engine.bodies.find(x=>x.id===this.selected), mode=this.options.camera
    const point=b&&this.points.get(b.id)
    const tracking=['orbit','follow','surface'].includes(mode)
    if(mode!==this.cameraMode){if(b && tracking)this.focusBody(b.id,mode);this.cameraMode=mode}
    if(mode==='cinematic' && !this.options.reduced && time-this.lastCinematic>18){
      const list=this.engine.bodies.filter(x=>x.kind!=='asteroid'&&x.kind!=='moon')
      const target=this.lastCinematic<0&&b?b:list[Math.floor(time/18)%list.length]
      if(target)this.focusBody(target.id,mode)
      this.lastCinematic=time
    }
    if(point&&tracking){
      if(this.lastTarget){
        const dp=point.clone().sub(this.lastTarget)
        this.camera.position.add(dp);this.controls.target.add(dp)
        if(this.focus){this.focus.target.add(dp);this.focus.eye.add(dp)}
      }
      this.lastTarget=point.clone()
    }
    if(this.focus){
      const a=this.options.reduced?1:1-Math.exp(-dt*(mode==='cinematic'?1.34:5.8))
      this.camera.position.lerp(this.focus.eye,a);this.controls.target.lerp(this.focus.target,a)
      if(this.camera.position.distanceTo(this.focus.eye)<this.focus.eye.distanceTo(this.focus.target)*.003)this.focus=undefined
    }
    const dist=this.camera.position.distanceTo(this.controls.target)
    if(mode==='free'&&this.keys.size&&!this.transform.dragging){
      const d=new T.Vector3(+this.keys.has('KeyD')-+this.keys.has('KeyA'),+this.keys.has('KeyE')-+this.keys.has('KeyQ'),+this.keys.has('KeyS')-+this.keys.has('KeyW'))
      if(d.lengthSq()){
        d.normalize().applyQuaternion(this.camera.quaternion).multiplyScalar(dist*dt*(this.keys.has('ShiftLeft')?1.8:.65))
        this.camera.position.add(d);this.controls.target.add(d);this.focus=undefined
      }
    }
    this.controls.autoRotate=mode==='cinematic'&&!this.options.reduced&&!this.focus
    this.controls.autoRotateSpeed=.14
    this.controls.enablePan=mode==='free'||mode==='follow'
    this.controls.minDistance=b&&tracking?displayRadius(b,this.options.trueScale,this.engine.universe.scene)*1.09:.00000009
    this.camera.near=bound(dist*.000037,.000000003,.14);this.camera.updateProjectionMatrix()
    this.controls.update(dt)
    if(!this.transform.dragging&&this.controls.target.length()>Math.max(.0004,dist*.65)){
      const offset=this.controls.target.clone()
      this.origin.add(offset);this.camera.position.sub(offset);this.controls.target.sub(offset)
      for(const p of this.points.values())p.sub(offset)
      if(this.focus){this.focus.target.sub(offset);this.focus.eye.sub(offset)}
      this.lastTarget?.sub(offset)
      this.lastField=this.lastPaths=0
      this.controls.update()
    }
    this.sky.position.copy(this.camera.position);this.stars.position.copy(this.camera.position)
  }
  private positions(){
    this.points.clear()
    const e=this.engine
    for(const b of e.bodies)this.points.set(b.id,vector(this.paused?b.p:e.interpolate(b)).sub(this.origin))
    if(!this.options.trueScale && e.universe.scene!=='impact'){
      for(const b of e.bodies){
        const center=e.bodies.find(x=>x.id===b.parent)
        const p=this.points.get(b.id),q=center&&this.points.get(center.id)
        if(!p||!q||!center||b.kind!=='moon')continue
        const d=p.clone().sub(q)
        const scale=displayRadius(center,false,e.universe.scene)*(center.look.rings?2.15:1.48)
        const gap=scale*(.62+.61*Math.sqrt(Math.max(1e-6,d.length())/.00257))
        p.copy(q).add(d.normalize().multiplyScalar(gap))
      }
    }
    if(this.moveId&&this.transform.dragging)this.points.get(this.moveId)?.copy(this.proxy.position)
  }
  private drawLabel(b:Body,p:T.Vector3,r:number){
    let label=this.labels.get(b.id)
    if(!label){
      label=document.createElement('button');label.type='button';label.className='scene-label'
      label.addEventListener('click',()=>this.onSelect?.(b.id))
      this.labels.set(b.id,label);this.labelHost.append(label)
    }
    if(label.textContent!==b.name)label.textContent=b.name
    const chosen=b.id===this.selected, distance=this.camera.position.distanceTo(p)
    const up=new T.Vector3(0,1,0).applyQuaternion(this.camera.quaternion)
    const projected=p.clone().addScaledVector(up,Math.min(r*1.13,distance*.19)).project(this.camera)
    const x=(projected.x*.5+.5)*this.width,y=(.5-projected.y*.5)*this.height
    const visible=!this.options.clean&&b.kind!=='asteroid'&&projected.z<1&&projected.z>-1&&x>90&&x<this.width-140&&y>98&&y<this.height-154&&(chosen||distance<19&&r/distance>.011)
    label.hidden=!visible;label.classList.toggle('chosen',chosen)
    if(visible)label.style.transform='translate('+Math.round(x)+'px,'+Math.round(y)+'px) translate(-50%,-100%)'
  }
  private drawBodies(time:number){
    const {bodies,universe}=this.engine,q=this.options.quality,{trueScale,reduced}=this.options
    const stars=bodies.filter(b=>b.kind==='star').map(b=>({b,p:this.points.get(b.id)!}))
    const ids=new Set(bodies.map(b=>b.id))
    for(const [id,art] of this.arts)if(!ids.has(id)){art.dispose();this.arts.delete(id);this.labels.get(id)?.remove();this.labels.delete(id)}
    for(const b of bodies){
      const radius=displayRadius(b,trueScale,universe.scene), p=this.points.get(b.id)!
      let art=this.arts.get(b.id)
      if(!art||art.key!==JSON.stringify([b.kind,b.look,q,false])){
        art?.dispose();art=new BodyArt(b,q);this.arts.set(b.id,art);this.scene.add(art.group)
      }
      const light=stars.filter(x=>x.b.id!==b.id).sort((a,c)=>a.p.distanceToSquared(p)-c.p.distanceToSquared(p)).slice(0,3).map(({b:star,p:source})=>{
        const power=bound((star.radius/109)**.25*1.77/(1+Math.sqrt(p.distanceTo(source))*.15),.62,2.1)
        return {p:source,c:new T.Color(star.look.accent).lerp(new T.Color('#f2f5ff'),.60).multiplyScalar(power)}
      })
      if(!light.length&&!stars.length)light.push({p:p.clone().add(new T.Vector3(-3,4,-3)),c:new T.Color(.50,.55,.65)})
      art.update(b,p,radius,universe.days,time,this.camera,light,reduced);this.drawLabel(b,p,radius)
      if(this.moveId===b.id&&!this.transform.dragging)this.proxy.position.copy(vector(b.p).sub(this.origin))
    }
    const b=bodies.find(b=>b.id===this.selected)
    this.velocity.visible=!!b&&this.options.vectors&&!this.options.clean
    if(b&&this.velocity.visible){
      const center=bodies.find(x=>x.id===b.parent), v=center?sub(b.v,center.v):b.v, r=displayRadius(b,trueScale,universe.scene)
      this.velocity.visible=length(v)>1e-11
      if(this.velocity.visible){
        this.velocity.position.copy(this.points.get(b.id)!)
        this.velocity.setDirection(vector(v).normalize())
        this.velocity.setLength(r*1.95+bound(length(v)*13,.00005,1),r*.32,r*.15)
      }
    }
  }
  private overlays(now:number){
    const opt=this.options
    this.attractors.visible=opt.paths&&!opt.clean
    if(this.attractors.visible&&now-this.lastPaths>540){
      this.lastPaths=now
      for(const line of [...this.attractors.children])dispose(line as T.Line)
      for(const b of this.engine.bodies){
        const center=this.engine.bodies.find(x=>x.id===b.parent), chosen=b.id===this.selected
        if(center&&(b.kind!=='asteroid'||chosen)){
          let points=orbitPoints(b,center,120).map(vector)
          if(b.kind==='moon'&&!opt.trueScale){
            const c=this.points.get(center.id)!,p=this.points.get(b.id)!
            const actual=Math.max(1e-9,length(sub(b.p,center.p))), physical=vector(center.p)
            points=points.map(x=>x.sub(physical).multiplyScalar(p.distanceTo(c)/actual).add(c))
          }else points.forEach(x=>x.sub(this.origin))
          if(points.length)this.attractors.add(new T.Line(new T.BufferGeometry().setFromPoints(points),
            new T.LineBasicMaterial({color:chosen?0x7faadc:0x6586a8,transparent:true,opacity:chosen?.50:.20,depthWrite:false})))
          if(chosen&&opt.vectors&&points.length){
            const primary=this.points.get(center.id)!, position=this.points.get(b.id)!
            const extremes=points.slice().sort((a,c)=>a.distanceToSquared(primary)-c.distanceToSquared(primary))
            const marks=[extremes[0]]
            if(points[0].distanceTo(points.at(-1)!)<1e-6)marks.push(extremes.at(-1)!)
            this.attractors.add(new T.Points(new T.BufferGeometry().setFromPoints(marks),
              new T.PointsMaterial({color:0xabcfff,size:3.1,sizeAttenuation:false,transparent:true,opacity:.78})))
            this.attractors.add(new T.Line(new T.BufferGeometry().setFromPoints([position,primary]),
              new T.LineBasicMaterial({color:0x8fadc9,transparent:true,opacity:.23,depthWrite:false})))
          }
        }
        const history=this.engine.history.get(b.id)
        if((chosen||opt.vectors)&&history && history.length>2 && (b.kind!=='moon'||opt.trueScale)){
          this.attractors.add(new T.Line(new T.BufferGeometry().setFromPoints(history.map(p=>vector(p).sub(this.origin))),
            new T.LineBasicMaterial({color:0x589edc,transparent:true,opacity:.49,depthWrite:false})))
        }
      }
    }
    const p=this.preview,c=p&&this.points.get(p.center)
    this.previewLine.visible=!!(p&&c&&!opt.clean)
    if(p&&c&&this.previewLine.visible){
      const pts=p.direction?[c,c.clone().add(vector(p.direction))]:Array.from({length:97},(_,i)=>{
        const a=i*Math.PI/48;return c.clone().add(new T.Vector3(Math.cos(a),Math.sin(a)*Math.sin(p.tilt),Math.sin(a)*Math.cos(p.tilt)).multiplyScalar(p.radius))
      })
      this.previewLine.geometry.dispose();this.previewLine.geometry=new T.BufferGeometry().setFromPoints(pts);this.previewLine.computeLineDistances()
    }
    this.effects.field.visible=opt.field&&!opt.clean
    if(this.effects.field.visible&&now-this.lastField>235){
      this.lastField=now
      this.effects.grid(this.engine.bodies,this.origin,this.controls.target,this.camera.position.distanceTo(this.controls.target),opt.quality,opt.vectors)
    }
  }
  private frame=(now:number)=>{
    this.raf=requestAnimationFrame(this.frame)
    const delta=this.lastFrame?(now-this.lastFrame)/1000:0
    this.lastFrame=now
    if(!document.hidden)this.engine.tick(delta,this.rate,this.paused)
    if(document.hidden||this.renderer.getContext().isContextLost())return
    if(this.options.fps&&now-this.lastDraw<1000/this.options.fps-2.3)return
    const drawInterval=this.lastDraw?(now-this.lastDraw)/1000:delta
    const dt=Math.min(.1,drawInterval)
    this.lastDraw=now;this.fps=drawInterval>0?this.fps*.90+.10/drawInterval:this.fps
    const time=now/1000
    if(Math.min(window.devicePixelRatio*qualities[this.options.quality].dpi,2.25)!==this.dpr)this.resize()
    this.stars.geometry.setDrawRange(0,qualities[this.options.quality].stars)
    this.positions();this.cameraTick(dt,time);this.drawBodies(time);this.overlays(now)
    this.effects.drawBelts(this.engine.universe,this.points,this.options.quality)
    for(const impact of this.engine.events.splice(0)){
      const b=this.engine.bodies.find(x=>x.id===impact.survivor)
      this.effects.impact(impact,b?displayRadius(b,this.options.trueScale,this.engine.universe.scene):.045,this.options.quality,this.options.reduced)
      this.onImpact?.(impact)
    }
    this.effects.tick(dt,this.origin,this.options.reduced)
    this.renderer.render(this.scene,this.camera)
  }
  capture(multiplier:number){
    const objs=[this.attractors,this.effects.field,this.velocity,this.previewLine,this.transform.getHelper()]
    const visible=objs.map(x=>x.visible), output=document.createElement('canvas')
    objs.forEach(x=>{x.visible=false})
    try{
      this.renderer.setPixelRatio(Math.min(multiplier===1?window.devicePixelRatio:this.dpr*multiplier,4096/Math.max(this.width,this.height)))
      this.renderer.setSize(this.width,this.height,false);this.renderer.render(this.scene,this.camera)
      output.width=this.renderer.domElement.width;output.height=this.renderer.domElement.height
      output.getContext('2d')!.drawImage(this.renderer.domElement,0,0)
    }finally{objs.forEach((x,i)=>{x.visible=visible[i]});this.resize()}
    return new Promise<Blob>((resolve,reject)=>output.toBlob(blob=>blob?resolve(blob):reject(new Error('PNG')),'image/png'))
  }
  private clearBodies(){
    for(const art of this.arts.values())art.dispose()
    for(const label of this.labels.values())label.remove()
      for(const line of [...this.attractors.children])dispose(line as T.Line|T.Points)
    this.arts.clear();this.labels.clear();this.points.clear()
  }
  dispose(){
    cancelAnimationFrame(this.raf);this.resizeObserver.disconnect()
    this.controls.dispose();this.transform.dispose()
    window.removeEventListener('keydown',this.keyDown);window.removeEventListener('keyup',this.keyUp);window.removeEventListener('blur',this.clearKeys)
    this.clearBodies();this.effects.dispose();this.velocity.dispose()
    dispose(this.sky);dispose(this.stars);dispose(this.previewLine)
    this.renderer.dispose();this.renderer.domElement.remove()
  }
}
