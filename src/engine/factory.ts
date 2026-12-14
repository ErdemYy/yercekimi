import { G, SOLAR_MASS, add, holeRadius, mul, uid, zero, type Body, type Kind, type Look, type Surface, type Universe, type Vec } from './model.ts'

type Preset = [tr: string, en: string, kind: Kind, surface: Surface, mass: number, radius: number, color: string, accent: string, atmosphere: number, clouds: number, temp: number, rings?: boolean]
export const presets = {
  earth: ['Dünya benzeri', 'Earthlike', 'rock','earth',1,1,'#394d24','#145790',.80,.55,288],
  mars: ['Mars benzeri','Marslike','rock','mars',.107,.532,'#a0452d','#dfa87b',.24,0,210],
  desert: ['Çöl gezegeni','Desert planet','rock','desert',.75,.92,'#995b31','#dfb383',.34,.05,320],
  volcanic: ['Volkanik gezegen','Volcanic planet','rock','volcanic',1.4,1.13,'#242b34','#ff6221',.2,.1,720],
  ocean: ['Okyanus gezegeni','Ocean planet','rock','ocean',1.3,1.1,'#325d39','#126eac',.85,.63,294],
  stone: ['Çıplak kaya','Barren rock','rock','stone',.055,.383,'#5b5654','#a99c93',0,0,440],
  jupiter: ['Jüpiter benzeri','Jupiterlike','gas','jupiter',317.8,10.97,'#794e30','#e9cc9d',.46,.53,165],
  saturn: ['Satürn benzeri','Saturnlike','gas','saturn',95.16,9.14,'#846347','#ecce9e',.44,.34,134,true],
  hotgas: ['Sıcak gaz devi','Hot giant','gas','hotgas',410,12.6,'#864749','#edb785',.66,.65,1460],
  ringed: ['Halkalı gaz devi','Ringed giant','gas','jupiter',196,9.8,'#706c87','#d6c2bb',.5,.43,180,true],
  ice: ['Buz gezegeni','Ice planet','ice','ice',2.2,1.5,'#47667b','#c8deee',.43,.2,91],
  frozen: ['Donmuş uydu','Frozen moon','moon','ice',.008,.241,'#62798b','#d8dad0',.08,0,102],
  iceRock: ['Buzlu asteroit','Icy asteroid','asteroid','ice',.00004,.07,'#456276','#b3d3e3',0,0,82],
  uranus: ['Uranüs benzeri','Uranuslike','ice','neptune',14.54,3.98,'#277887','#afe1db',.76,.38,76],
  neptune: ['Neptün benzeri','Neptunelike','ice','neptune',17.15,3.86,'#183475','#739ad6',.75,.45,72],
  sun: ['Sarı yıldız','Yellow star','star','star',SOLAR_MASS,109.2,'#f99137','#fff3c5',0,0,5772],
  red: ['Kırmızı cüce','Red dwarf','star','star',SOLAR_MASS*.22,27,'#e84224','#ffd08b',0,0,3200],
  blue: ['Mavi yıldız','Blue star','star','star',SOLAR_MASS*7,340,'#6aafff','#e4f4ff',0,0,18700],
  white: ['Beyaz cüce','White dwarf','star','star',SOLAR_MASS*.62,1.3,'#95baff','#ffffff',0,0,10500],
  giant: ['Kırmızı dev','Red giant','star','star',SOLAR_MASS*1.6,4300,'#ed562b','#ffcf89',0,0,3700],
  moon: ['Kayalık uydu','Rocky moon','moon','stone',.0123,.2727,'#5b5d62','#aba9a9',0,0,250],
  asteroid: ['Asteroit','Asteroid','asteroid','stone',.00002,.05,'#51494a','#8f7a6b',0,0,160],
  comet: ['Kuyruklu yıldız','Comet','comet','ice',.0000003,.016,'#395068','#a4bbc9',0,0,135],
  hole: ['Kara delik','Black hole','blackhole','hole',SOLAR_MASS*12,holeRadius(SOLAR_MASS*12),'#f36b29','#fff1c8',0,0,0]
} satisfies Record<string, Preset>
export type PresetId = keyof typeof presets

export function makeBody(key: PresetId, name?: string): Body {
  const preset: Preset = presets[key]
  const [tr, , kind, surface, mass, radius, color, accent, atmosphere, clouds, temperature, rings = false] = preset
  const look: Look = {
    surface, color, accent, atmosphere, clouds, rings,
    airColor: surface === 'earth' || surface === 'ocean' ? '#569bff' : surface === 'mars' ? '#e69c79' : accent,
    water: surface === 'ocean' ? .84 : .66, ice: .48, craters: kind === 'moon' || kind === 'asteroid' ? .85 : .29,
    seed: Math.random() * 1000
  }
  return {
    id: uid(), name: name ?? tr, kind, mass, radius, p: zero(), v: zero(), a: zero(),
    rotation: kind === 'gas' ? 10.6 : kind === 'star' ? 609 : 24,
    tilt: key === 'saturn' ? 26.73 : key === 'earth' ? 23.44 : key === 'uranus' ? 97.77 : 10,
    temperature, look, status: 'stable'
  }
}

export function placeOrbit(body: Body, center: Body, distance: number, angle = 0, tilt = 0, reverse = false, react = true) {
  const v = Math.sqrt(G * (center.mass + body.mass) / distance) * (reverse ? -1 : 1)
  const x = Math.cos(angle), z = Math.sin(angle), y = Math.sin(tilt), plane = Math.cos(tilt)
  const tangent: Vec = [-z*v, x*v*y, x*v*plane]
  body.p = add(center.p, [distance*x, distance*z*y, distance*z*plane])
  body.v = add(center.v, mul(tangent, react ? center.mass/(center.mass+body.mass) : 1))
  if (react) center.v = add(center.v, mul(tangent, -body.mass/(center.mass+body.mass)))
  body.parent = center.id
  return body
}

export const scenes = {
  solar: ['Güneş Sistemi', 'Solar System', 'Sekiz gezegen, bir yıldız ve Ay.', 'Eight planets, one star and the Moon.', 'saturn'],
  binary: ['Çift Yıldız', 'Binary Stars', 'İki yıldız ve paylaşılan çekim alanı.', 'Two stars sharing a gravity field.', 'blue'],
  impact: ['Gezegen Çarpışması', 'Planetary Collision', 'İki kayalık dünyanın yakın karşılaşması.', 'A close encounter between two rocky worlds.', 'mars'],
  blackhole: ['Kara Delik', 'Black Hole', 'Yığılma diski ve güçlü çekim.', 'An accretion disk and intense gravity.', 'hole'],
  rings: ['Halkaların Dünyası', 'World of Rings', 'Bir gaz devi ve uydu ailesi.', 'A gas giant and its family of moons.', 'ringed'],
  triple: ['Üç Cisim Problemi', 'Three-Body Problem', 'Birbirini etkileyen üç yıldız.', 'Three stars in mutual interaction.', 'red'],
  moons: ['Ay Sistemi', 'Moon System', 'Farklı düzlemlerde dört uydu.', 'Four moons in inclined orbits.', 'earth'],
  empty: ['Boş Evren', 'Empty Universe', 'Kendi sistemini sıfırdan kur.', 'Build your own system from scratch.', 'stone']
} satisfies Record<string, [string, string, string, string, PresetId]>
export type SceneId = keyof typeof scenes

export function makeUniverse(key: SceneId, english = false): Universe {
  const bodies: Body[] = []
  const body = (preset: PresetId, name?: string) => {
    const result = makeBody(preset, name ?? presets[preset][english ? 1 : 0])
    bodies.push(result)
    return result
  }
  if (key === 'solar') {
    const sun = body('sun', english ? 'Sun' : 'Güneş')
    const configurations = [
      ['stone','Merkür','Mercury',.387,2.42,7], ['desert','Venüs','Venus',.723,2.0,3.4],
      ['earth','Dünya','Earth',1,.46,0], ['mars','Mars','Mars',1.524,4.6,1.85],
      ['jupiter','Jüpiter','Jupiter',5.203,3.0,1.3], ['saturn','Satürn','Saturn',9.537,.88,2.49],
      ['uranus','Uranüs','Uranus',19.19,3.7,.77], ['neptune','Neptün','Neptune',30.07,5.1,1.77]
    ] as const
    let earth = sun
    for (const [preset, tr, en, distance, angle, tilt] of configurations) {
      const p = body(preset, english ? en : tr)
      if (preset === 'desert') Object.assign(p, { mass: .815, radius: .9499, temperature: 737, rotation: -5832, tilt: 177.4 })
      if (preset === 'earth') earth = p
      if (preset === 'saturn') p.look.seed = 159
      placeOrbit(p, sun, distance, angle, tilt*Math.PI/180, false, false)
    }
    placeOrbit(body('moon', english ? 'Moon' : 'Ay'), earth, .00257, 1.7, .09, false, false)
  }
  if (key === 'binary') {
    const primary = body('sun', 'Helios A')
    const second = placeOrbit(body('blue', 'Helios B'), primary, 1.6, .5, .04)
    placeOrbit(body('earth', 'Aster'), primary, .19, 1.7)
    placeOrbit(body('hotgas', 'Cinder'), second, .42, 2.2, .12)
  }
  if (key === 'impact') {
    body('sun', 'Helios').p = [-2.5,0,-3]
    const a = body('mars','Ares'), b = body('earth','Gaia')
    a.p = [-.004,0,0]; b.p = [.004,0,0]
    a.v = [.0016,0,0]; b.v = [-.0014,0,0]
  }
  if (key === 'blackhole') {
    const hole = body('hole','Nyx')
    placeOrbit(body('sun','Icarus'), hole, 2.5, 3.1, .1)
    placeOrbit(body('frozen','Erebus'), hole, .28, .6, .35)
    const comet = body('comet','Dione')
    comet.p = [.45,0,-.32]; comet.v = [-.055,0,.038]
  }
  if (key === 'rings') {
    const sun = body('sun','Solara')
    const ring = placeOrbit(body('ringed','Aurelia'), sun, 7.1, .51)
    for (const [i, name] of ['Rhea','Tethys','Dione','Enceladus'].entries()) {
      placeOrbit(body(i%2 ? 'frozen' : 'moon', name), ring, .0024 + .0014*i, i*1.7, .15*i)
    }
  }
  if (key === 'triple') {
    const center = body('sun','Altair')
    placeOrbit(body('red','Vega'), center, 1.2, 2.7, .2)
    const third = placeOrbit(body('sun','Deneb'), center, 1.6, -.2, .7, true)
    third.v = mul(third.v, .62)
  }
  if (key === 'moons') {
    const sun = body('sun','Helios')
    const planet = placeOrbit(body('earth','Gaia'), sun, 1.15, .6)
    for (const [i, name] of ['Luna','Selene','Artemis','Phoebe'].entries()) {
      placeOrbit(body(i%2 ? 'frozen' : 'moon',name), planet, .0026+.0022*i, i*1.5, .6*i)
    }
  }
  const total = bodies.reduce((sum,b) => sum+b.mass,0)
  if (total > 0) {
    const drift = bodies.reduce<Vec>((v,b) => add(v,mul(b.v,b.mass/total)),zero())
    for (const b of bodies) b.v = add(b.v,mul(drift,-1))
  }
  const stamp = new Date().toISOString()
  return { version: 1, id: uid(), name: scenes[key][english ? 1 : 0], scene: key, created: stamp, updated: stamp,
    seed: Math.floor(Math.random()*2147483647), days: 0, bodies, belts: [] }
}
