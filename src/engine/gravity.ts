import { G, MAX_BODIES, add, bound, contactRadius, length, lerp, mul, sub, type Body, type Universe, type Vec } from './model.ts'
import { resolveContacts, type Impact } from './collisions.ts'

export const STEP = 1/48
const SOFTENING = 1e-9

export function accelerations(bodies: Body[]) {
  const a = new Float64Array(bodies.length * 3)
  for (let i=0; i<bodies.length; i++) for (let j=i+1; j<bodies.length; j++) {
    const p = bodies[i], q = bodies[j]
    const x = q.p[0]-p.p[0], y = q.p[1]-p.p[1], z = q.p[2]-p.p[2]
    const r2 = x*x+y*y+z*z+SOFTENING**2
    const f = G/(r2*Math.sqrt(r2))
    const fromQ = f*q.mass, fromP = f*p.mass, l = i*3, r = j*3
    a[l]+=x*fromQ; a[l+1]+=y*fromQ; a[l+2]+=z*fromQ
    a[r]-=x*fromP; a[r+1]-=y*fromP; a[r+2]-=z*fromP
  }
  return a
}

export class GravityEngine {
  universe: Universe
  previous = new Map<string,Vec>()
  events: Impact[] = []
  history = new Map<string,Vec[]>()
  accumulator = 0
  lag = false
  fault = false
  reached = 0
  fragment = true
  autoSlow = true
  private historyClock = 0
  private lastStep = STEP
  private ready = false

  constructor(universe: Universe) { this.universe = universe }
  get bodies() { return this.universe.bodies }
  private forces() {
    const next = accelerations(this.bodies)
    for (const [i,b] of this.bodies.entries()) b.a = [next[3*i],next[3*i+1],next[3*i+2]]
    this.ready = true
  }
  resetInterpolation() {
    this.ready = false
    this.fault = false
    this.previous.clear()
    this.accumulator = 0
  }
  private safeStep() {
    let step = STEP
    const bs = this.bodies
    for (let i=0; i<bs.length; i++) for (let j=i+1;j<bs.length;j++) {
      const a=bs[i], b=bs[j]
      const r = Math.max(length(sub(a.p,b.p)), contactRadius(a)+contactRadius(b), SOFTENING)
      const orbital = .036*Math.sqrt(r**3/(G*(a.mass+b.mass)))
      const crossing = .24*r/Math.max(1e-16,length(sub(a.v,b.v)))
      step = Math.min(step,orbital,crossing)
    }
    return Math.max(1e-9, STEP/2**Math.ceil(Math.log2(STEP/step)))
  }
  interpolate(b: Body): Vec {
    const from = this.previous.get(b.id)
    return from ? lerp(from,b.p,bound(this.accumulator/this.lastStep,0,1)) : b.p
  }
  tick(realSeconds: number, daysPerSecond: number, paused: boolean) {
    if (paused || this.fault) { this.reached=0; return }
    const requested = Math.min(realSeconds,.15)*daysPerSecond
    this.accumulator += requested
    let elapsed = 0, iterations = 0
    const eventCount = this.events.length
    const maxSubsteps = this.bodies.length <= 16 ? 360 : 128
    const deadline = performance.now()+7
    while (iterations<maxSubsteps && this.accumulator >= (this.lastStep = this.safeStep())) {
      const dt = this.lastStep
      if (!this.step(dt)) break
      this.accumulator -= dt
      elapsed += dt
      iterations++
      if (this.autoSlow && this.events.length > eventCount) {
        this.accumulator = 0
        break
      }
      if (iterations % 12 === 0 && performance.now() >= deadline) break
    }
    this.lag = this.accumulator>=this.lastStep || realSeconds>.15
    if (this.accumulator>=this.lastStep) this.accumulator %= this.lastStep
    this.reached = elapsed/Math.max(realSeconds,1e-6)
  }
  single() { this.accumulator = 0; this.step(this.safeStep()); this.previous.clear() }
  step(dt: number) {
    if (!this.ready) this.forces()
    const prior = this.bodies.map(b => ({ b, p:b.p, v:b.v,a:b.a }))
    this.previous.clear()
    for (const b of this.bodies) {
      this.previous.set(b.id,b.p)
      b.v = add(b.v,mul(b.a,dt*.5))
      b.p = add(b.p,mul(b.v,dt))
    }
    const prevForCollisions = new Map(this.previous)
    const oldEventCount = this.events.length
    resolveContacts(this.bodies,prevForCollisions,this.fragment,this.events)
    this.forces()
    for (const b of this.bodies) b.v = add(b.v,mul(b.a,dt*.5))
    if (this.bodies.some(b => [...b.p,...b.v,...b.a].some(n=>!Number.isFinite(n) || Math.abs(n)>1e12))) {
      this.universe.bodies = prior.map(({b,p,v,a})=>({...b,p,v,a}))
      this.previous.clear()
      this.events.length = oldEventCount
      this.fault = true
      return false
    }
    for (const event of this.events.slice(oldEventCount)) {
      this.previous.delete(event.survivor)
      this.previous.delete(event.absorbed)
      this.history.delete(event.absorbed)
      this.universe.belts = this.universe.belts.filter(b => b.parent !== event.absorbed)
    }
    this.universe.days += dt
    this.historyClock += dt
    if (this.historyClock >= .05 && this.bodies.length<=MAX_BODIES) {
      this.historyClock = 0
      for (const b of this.bodies) {
        const track = this.history.get(b.id) ?? []
        track.push(b.p)
        if (track.length>180) track.shift()
        this.history.set(b.id,track)
      }
    }
    return true
  }
}
export function energy(bodies: Body[]) {
  let e = bodies.reduce((sum,b)=>sum+.5*b.mass*length(b.v)**2,0)
  for (let i=0;i<bodies.length;i++) for (let j=i+1;j<bodies.length;j++) {
    const a = bodies[i], b = bodies[j]
    e -= G*a.mass*b.mass/Math.hypot(length(sub(a.p,b.p)),SOFTENING)
  }
  return e
}
export function orbitPoints(body: Body, center: Body, count=150): Vec[] {
  const r = sub(body.p,center.p), v = sub(body.v,center.v), radius = length(r)
  if (radius<1e-10) return []
  const mu = G*(body.mass+center.mass)
  const h: Vec = [r[1]*v[2]-r[2]*v[1],r[2]*v[0]-r[0]*v[2],r[0]*v[1]-r[1]*v[0]]
  const e: Vec = sub(mul([v[1]*h[2]-v[2]*h[1],v[2]*h[0]-v[0]*h[2],v[0]*h[1]-v[1]*h[0]],1/mu),mul(r,1/radius))
  const ecc=length(e), momentum=length(h), semiLatus=momentum**2/mu
  if (momentum<1e-12) return []
  const u = ecc>1e-5 ? mul(e,1/ecc) : mul(r,1/radius)
  const n = mul(h,1/momentum)
  const w: Vec = [n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]]
  const arc = ecc<.999 ? Math.PI : Math.acos(-1/Math.max(ecc,1))*.88
  return Array.from({length:count+1},(_,i)=>{
    const angle = (2*i/count-1)*arc
    const distance = Math.min(radius*18,semiLatus/(1+ecc*Math.cos(angle)))
    return add(center.p,mul(add(mul(u,Math.cos(angle)),mul(w,Math.sin(angle))),distance))
  })
}
