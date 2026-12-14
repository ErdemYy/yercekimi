import { MAX_BODIES, add, bound, contactRadius, dot, holeRadius, length, lerp, mul, rng, sub, type Body, type Vec } from './model.ts'
import { makeBody } from './factory.ts'

export interface Impact { p: Vec; radius: number; energy: number; name: string; survivor: string; absorbed: string; hole: boolean }

function timeOfContact(a: Body, b: Body, startA: Vec, startB: Vec) {
  const from = sub(startA,startB), to = sub(a.p,b.p), delta = sub(to,from)
  const radius = contactRadius(a)+contactRadius(b)
  const c = dot(from,from)-radius*radius
  if (c <= 0) return 0
  const q = dot(delta,delta), half = dot(from,delta)
  if (half >= 0 || q === 0) return Infinity
  const d = half*half-q*c
  if (d < 0) return Infinity
  const t = c/(-half+Math.sqrt(d))
  return t <= 1 ? t : Infinity
}
export function resolveContacts(bodies: Body[], prev: Map<string,Vec>, fragment: boolean, events: Impact[]) {
  for (let pass=0; pass<MAX_BODIES; pass++) {
    let best = Infinity, first = -1, second = -1
    for (let i=0; i<bodies.length; i++) {
      const a = bodies[i], from = prev.get(a.id)
      if (!from) continue
      for (let j=i+1; j<bodies.length; j++) {
        const b = bodies[j], start = prev.get(b.id)
        if (!start) continue
        const hit = timeOfContact(a,b,from,start)
        if (hit < best) { best = hit; first = i; second = j }
      }
    }
    if (first < 0) break
    let a = bodies[first], b = bodies[second]
    if (b.kind === 'blackhole' || (a.kind !== 'blackhole' && b.mass>a.mass)) [a,b] = [b,a]
    const hole = a.kind === 'blackhole'
    const mass = a.mass+b.mass, ma = a.mass/mass, mb = b.mass/mass
    const speed = length(sub(a.v,b.v))
    const v = add(mul(a.v,ma),mul(b.v,mb))
    const p = add(mul(lerp(prev.get(a.id)!,a.p,best),ma),mul(lerp(prev.get(b.id)!,b.p,best),mb))
    const end = add(mul(a.p,ma),mul(b.p,mb))
    const radius = Math.cbrt(a.radius**3+b.radius**3)
    const energy = speed*speed*ma*mb
    const count = fragment && !hole && a.kind !== 'star' && energy > .000008 ? Math.min(5, MAX_BODIES-bodies.length+1) : 0
    const lost = count ? bound(energy*8000,.035,.16) : 0
    const debrisMomentum: Vec = [0,0,0], debrisOffset: Vec = [0,0,0]
    const random = rng(Math.round((a.look.seed+b.look.seed)*1000))
    const span = (contactRadius(a)+contactRadius(b))*1.65
    bodies.splice(bodies.indexOf(b),1)
    for (let i=0; i<count; i++) {
      const f = makeBody('asteroid', a.name+' · '+(i+1))
      const angle = i/count*Math.PI*2
      const ray: Vec = [Math.cos(angle), (random()-.5)*.3, Math.sin(angle)]
      const offset = mul(ray,span), velocity = mul(ray,speed*(.44+random()*.46))
      f.mass = mass*lost/count
      f.radius = radius*Math.cbrt(lost/count)
      f.p = add(end,offset); f.v = add(v,velocity)
      for (let k=0;k<3;k++) {
        debrisMomentum[k] += f.mass*velocity[k]
        debrisOffset[k] += f.mass*offset[k]
      }
      bodies.push(f)
    }
    a.mass = mass*(1-lost); a.radius = hole ? holeRadius(a.mass) : radius*Math.cbrt(1-lost)
    a.v = sub(v,mul(debrisMomentum,1/a.mass)); a.p = sub(end,mul(debrisOffset,1/a.mass))
    a.status = 'merged'
    if (a.parent===b.id) a.parent=b.parent===a.id ? undefined : b.parent
    for (const peer of bodies) if (peer.parent===b.id) peer.parent=a.id
    events.push({ p, radius: Math.max(a.radius,b.radius), energy, name: a.name+' + '+b.name, survivor: a.id, absorbed: b.id, hole })
    prev.delete(a.id)
    prev.delete(b.id)
  }
}