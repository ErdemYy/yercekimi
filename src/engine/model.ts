export type Vec = [number, number, number]
export const AU = 149_597_870.7
export const EARTH_RADIUS = 6371
export const SOLAR_MASS = 332946
export const G = 0.0002959122083 / SOLAR_MASS
export const KM_S = AU / 86400
export const MAX_BODIES = 64
export type Kind = 'star' | 'rock' | 'gas' | 'ice' | 'moon' | 'asteroid' | 'comet' | 'blackhole'
export type Surface = 'earth' | 'mars' | 'desert' | 'volcanic' | 'ocean' | 'stone' | 'jupiter' | 'saturn' | 'hotgas' | 'ice' | 'neptune' | 'star' | 'hole'
export interface Look {
  surface: Surface
  color: string
  accent: string
  airColor: string
  atmosphere: number
  clouds: number
  water: number
  ice: number
  craters: number
  rings: boolean
  seed: number
}
export interface Body {
  id: string
  name: string
  kind: Kind
  mass: number
  radius: number
  p: Vec
  v: Vec
  a: Vec
  rotation: number
  tilt: number
  temperature: number
  look: Look
  parent?: string
  status: 'stable' | 'merged'
}
export interface Belt { id: string; parent: string; radius: number; width: number; count: number }
export interface Universe { version: 1; id: string; name: string; scene: string; created: string; updated: string; seed: number; days: number; bodies: Body[]; belts: Belt[]; camera?: { eye: Vec; target: Vec; origin?: Vec }; view?: { paths: boolean; field: boolean; trueScale: boolean; camera: string; rate: number; autoSlow?: boolean } }
export const uid = () => crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), x=>x.toString(16).padStart(2,'0')).join('')
export const zero = (): Vec => [0, 0, 0]
export const add = (a: Vec, b: Vec): Vec => [a[0]+b[0], a[1]+b[1], a[2]+b[2]]
export const sub = (a: Vec, b: Vec): Vec => [a[0]-b[0], a[1]-b[1], a[2]-b[2]]
export const mul = (a: Vec, s: number): Vec => [a[0]*s, a[1]*s, a[2]*s]
export const dot = (a: Vec, b: Vec) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2]
export const length = (a: Vec) => Math.hypot(...a)
export const lerp = (a: Vec, b: Vec, t: number) => add(a, mul(sub(b, a), t))
export const bound = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
export const holeRadius = (mass: number) => 2.95325 * mass / SOLAR_MASS / EARTH_RADIUS
export const contactRadius = (b: Body) => (b.kind === 'blackhole' ? Math.max(holeRadius(b.mass)*3, b.radius) : b.radius) * EARTH_RADIUS / AU
export const density = (b: Body) => 5.5134 * b.mass / b.radius ** 3
export const surfaceGravity = (b: Body) => 9.8203 * b.mass / b.radius ** 2
export function rng(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}
