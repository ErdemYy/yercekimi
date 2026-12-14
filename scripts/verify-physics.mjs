import assert from 'node:assert/strict'
import { makeBody, makeUniverse, placeOrbit } from '../src/engine/factory.ts'
import { GravityEngine, STEP, accelerations, energy } from '../src/engine/gravity.ts'
import { G, add, contactRadius, length, mul, sub, zero } from '../src/engine/model.ts'

const momentum=bs=>bs.reduce((v,b)=>add(v,mul(b.v,b.mass)),zero())
const empty=()=>makeUniverse('empty')
const orbit=empty(),a=makeBody('sun'),b=makeBody('earth')
placeOrbit(b,a,1)
orbit.bodies=[a,b]
const engine=new GravityEngine(orbit), e0=energy(orbit.bodies),p0=momentum(orbit.bodies)
const initial=sub(b.p,a.p),period=2*Math.PI/Math.sqrt(G*(a.mass+b.mass))
const initialForces=accelerations(orbit.bodies)
assert(initialForces[0]>0&&initialForces[3]<0,'gravitational force points inward')
let maxEnergy=0,maxRadius=0
const steps=Math.ceil(period*5/STEP)
for(let i=0;i<steps;i++){
  assert(engine.step(STEP))
  if(i%24===0){
    maxEnergy=Math.max(maxEnergy,Math.abs((energy(orbit.bodies)-e0)/e0))
    maxRadius=Math.max(maxRadius,Math.abs(length(sub(b.p,a.p))-1))
  }
}
const phase=Math.atan2(b.p[2]-a.p[2],b.p[0]-a.p[0])-Math.sqrt(G*(a.mass+b.mass))*(orbit.days-5*period)
const momentumError=length(sub(momentum(orbit.bodies),p0))
assert(maxEnergy<1e-6&&maxRadius<1e-5&&Math.abs(phase)<1e-5&&momentumError<1e-9)
assert(length(initial)===1)

function collision(fragment,hole=false) {
  const u=empty(),a=makeBody(hole?'hole':'earth'),b=makeBody('mars')
  const r=contactRadius(a)+contactRadius(b)
  a.p=[-3*r,0,0];b.p=[3*r,0,0]
  a.v=[.021,0,0];b.v=[-.023,0,0]
  if(hole){a.radius=.001;b.p=[1.10*r,0,0];a.p=[0,0,0]}
  u.bodies=[a,b]
  const e=new GravityEngine(u);e.fragment=fragment
  const m0=a.mass+b.mass,p0=momentum(u.bodies)
  assert(e.step(hole?1e-5:STEP))
  assert.equal(e.events.length,1,'swept contact was detected')
  const massError=Math.abs(u.bodies.reduce((s,b)=>s+b.mass,0)-m0)
  const momentumError=length(sub(momentum(u.bodies),p0))
  assert(massError<1e-8&&momentumError<1e-7)
  if(hole)assert(e.events[0].hole&&u.bodies.length===1)
  else assert(fragment?u.bodies.length>1:u.bodies.length===1)
  return {massError,momentumError,bodyCount:u.bodies.length}
}

const solar=makeUniverse('solar'),solarEngine=new GravityEngine(solar)
for(let day=0;day<365;day++){
  for(let n=0;n<48;n++)assert(solarEngine.step(STEP))
}
assert.equal(solar.bodies.length,10)

const many=empty()
const star=makeBody('sun');many.bodies.push(star)
for(let i=1;i<64;i++)many.bodies.push(placeOrbit(makeBody('asteroid'),star,.55+i*.21,i*2.43,0,false,false))
const crowded=new GravityEngine(many)
const time=performance.now()
for(let i=0;i<300;i++)assert(crowded.step(STEP))
assert.equal(many.bodies.length,64)

console.log(JSON.stringify({
  orbit:{days:orbit.days,steps,maxEnergyRelativeError:maxEnergy,maxRadiusErrorAU:maxRadius,phaseErrorRadians:phase,momentumError},
  merge:collision(false),fragment:collision(true),blackhole:collision(false,true),
  solar:{days:solar.days,bodyCount:solar.bodies.length},
  load64:{steps:300,milliseconds:+(performance.now()-time).toFixed(2),bodyCount:many.bodies.length}
},null,2))
