import { invoke, isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { presets, scenes } from '../engine/factory.ts'
import { MAX_BODIES, type Body, type Universe, type Vec } from '../engine/model.ts'
import { defaultStage, type StageOptions } from '../render/stage.ts'

const number=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max
const text=(v:unknown,max:number):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=max
const vec=(v:unknown,max:number):v is Vec=>Array.isArray(v)&&v.length===3&&v.every(x=>number(x,-max,max))
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)
const modeNames=['free','orbit','follow','surface','cinematic']
const kinds=Object.values(presets).map(p=>p[2])
const surfaces=Object.values(presets).map(p=>p[3])
const color=(v:unknown)=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v)
const stamp=(v:unknown)=>text(v,64)&&Number.isFinite(Date.parse(v))
function validBody(b:unknown):b is Body{
  if(!object(b)||!object(b.look))return false
  const l=b.look
  return text(b.id,80)&&text(b.name,64)&&typeof b.kind==='string'&&kinds.some(k=>k===b.kind)&&
    number(b.mass,1e-12,1e13)&&number(b.radius,1e-7,2e7)&&vec(b.p,1e7)&&vec(b.v,1e5)&&vec(b.a,1e12)&&
    number(b.rotation,-1e7,1e7)&&Math.abs(b.rotation)>=.01&&number(b.tilt,-360,360)&&number(b.temperature,0,1e7)&&
    ['stable','merged'].includes(String(b.status))&&(b.parent===undefined||text(b.parent,80))&&
    surfaces.some(s=>s===l.surface)&&color(l.color)&&color(l.accent)&&color(l.airColor)&&typeof l.rings==='boolean'&&
    number(l.seed,0,1e5)&&[l.atmosphere,l.clouds,l.water,l.ice,l.craters].every(x=>number(x,0,1))
}
export function parseUniverse(value:unknown):Universe{
  if(!object(value)||value.version!==1||!text(value.id,80)||!text(value.name,64)||typeof value.scene!=='string'||!Object.hasOwn(scenes,value.scene)||
    !stamp(value.created)||!stamp(value.updated)||!number(value.seed,0,2**32)||!number(value.days,0,1e12)||
    !Array.isArray(value.bodies)||value.bodies.length>MAX_BODIES||!value.bodies.every(validBody)||!Array.isArray(value.belts)||value.belts.length>18)throw new Error('Invalid universe')
  const ids=new Set(value.bodies.map(b=>b.id))
  if(ids.size!==value.bodies.length||value.bodies.some(b=>b.parent&&(!ids.has(b.parent)||b.id===b.parent)))throw new Error('Invalid body reference')
  const beltIds=new Set()
  for(const b of value.belts){
    if(!object(b)||!text(b.id,80)||beltIds.has(b.id)||!text(b.parent,80)||!ids.has(b.parent)||!number(b.radius,1e-8,1e5)||
      !number(b.width,1e-9,b.radius)||!number(b.count||0,1,4000)||!Number.isInteger(b.count))throw new Error('Invalid belt')
    beltIds.add(b.id)
  }
  const c=value.camera,v=value.view
  if(c!==undefined&&(!object(c)||!vec(c.eye,1e8)||!vec(c.target,1e8)||(c.origin!==undefined&&!vec(c.origin,1e8))))throw new Error('Invalid camera')
  if(v!==undefined&&(!object(v)||typeof v.paths!=='boolean'||typeof v.field!=='boolean'||typeof v.trueScale!=='boolean'||
    !modeNames.includes(String(v.camera))||!number(v.rate,0,10000)||(v.autoSlow!==undefined&&typeof v.autoSlow!=='boolean')))throw new Error('Invalid view')
  return structuredClone(value) as unknown as Universe
}

export interface Settings extends StageOptions {
  language:'tr'|'en'; mute:boolean; master:number; ambient:number; effects:number; interfaceVolume:number
  autosave:boolean; top:boolean; fragment:boolean; autoSlow:boolean
}
export const defaults:Settings={
  ...defaultStage,language:'tr',mute:false,master:.23,ambient:.46,effects:.65,interfaceVolume:.28,
  autosave:true,top:false,fragment:true,autoSlow:true,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches
}
export interface Library{version:1;saves:Universe[];active?:Universe;baseline?:Universe;settings:Settings}
export const emptyLibrary=():Library=>({version:1,saves:[],settings:{...defaults}})
export async function readLibrary():Promise<Library>{
  const raw=isTauri()?await invoke<string|null>('read_library'):localStorage.getItem('yercekimi-library')
  if(!raw)return emptyLibrary()
  const value=JSON.parse(raw)
  if(!object(value)||value.version!==1||!Array.isArray(value.saves))throw new Error('Invalid library')
  const s=object(value.settings)?value.settings:{}
  const settings={...defaults}
  for(const key of ['mute','autosave','top','fragment','autoSlow','paths','field','vectors','trueScale','reduced','background'] as const)
    if(typeof s[key]==='boolean')settings[key]=s[key]
  for(const key of ['master','ambient','effects','interfaceVolume'] as const)if(number(s[key],0,1))settings[key]=s[key]
  if(s.language==='en')settings.language='en'
  if(['eco','balanced','high','ultra'].includes(String(s.quality)))settings.quality=s.quality as Settings['quality']
  if([0,30,60].includes(Number(s.fps)))settings.fps=Number(s.fps)
  if(modeNames.includes(String(s.camera)))settings.camera=s.camera as Settings['camera']
  const safe=(x:unknown)=>{try{return parseUniverse(x)}catch{return undefined}}
  return {version:1,saves:value.saves.slice(0,48).flatMap(x=>safe(x)??[]),active:safe(value.active),baseline:safe(value.baseline),settings}
}
let pending=Promise.resolve()
export function persist(state:Library){
  const data=JSON.stringify(state)
  pending=pending.catch(()=>{}).then(async()=>{
    if(isTauri())await invoke('write_library',{data})
    else localStorage.setItem('yercekimi-library',data)
  })
  return pending
}
export async function importJSON(){
  if(isTauri())return invoke<string|null>('import_universe')
  const input=document.createElement('input');input.type='file';input.accept='.json,application/json'
  return new Promise<string|null>((resolve,reject)=>{
    input.addEventListener('cancel',()=>resolve(null),{once:true})
    input.addEventListener('change',async()=>{
      try{
        const f=input.files?.[0]
        if(f&&f.size>8*1024*1024)throw new Error('File size')
        resolve(f?await f.text():null)
      }catch(e){reject(e)}
    },{once:true})
    input.click()
  })
}
export async function exportBlob(blob:Blob,name:string,format:'png'|'json'){
  const clean=name.replace(/[<>:"/\\|?*\u0000-\u001f]/g,'-').trim().slice(0,76)||'Yerçekimi'
  if(isTauri()){
    const bytes=Array.from(new Uint8Array(await blob.arrayBuffer()))
    return invoke<boolean>('export_file',{bytes,name:clean+'.'+format,format})
  }
  const url=URL.createObjectURL(blob), a=document.createElement('a')
  a.href=url;a.download=clean+'.'+format;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return true
}
export async function fullscreen(){
  if(isTauri()){
    const w=getCurrentWindow();await w.setFullscreen(!await w.isFullscreen())
  }else if(document.fullscreenElement)await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
}
export function setTop(top:boolean){if(isTauri())return getCurrentWindow().setAlwaysOnTop(top);return Promise.resolve()}

export class SpaceAudio{
  private context?:AudioContext
  private bed?:HTMLAudioElement
  private master?:GainNode
  private tone?:GainNode
  private settings=defaults
  configure(settings:Settings){
    this.settings=settings
    const gain=settings.mute?0:settings.master
    if(this.master&&this.context)this.master.gain.setTargetAtTime(gain,this.context.currentTime,.12)
    if(this.tone&&this.context)this.tone.gain.setTargetAtTime(settings.ambient,this.context.currentTime,.15)
  }
  start(){
    if(!this.context){
      this.context=new AudioContext()
      this.master=this.context.createGain()
      this.tone=this.context.createGain()
      this.bed=new Audio('/audio/orbital-bed.wav');this.bed.loop=true
      this.context.createMediaElementSource(this.bed).connect(this.tone)
      this.tone.connect(this.master);this.master.connect(this.context.destination)
      this.master.gain.value=this.settings.mute?0:this.settings.master
      this.tone.gain.value=this.settings.ambient
    }
    void this.context.resume().catch(()=>{})
    if(this.bed?.paused)void this.bed.play().catch(()=>{})
  }
  cue(kind:'ui'|'create'|'impact'){
    if(!this.context||!this.master||this.settings.mute)return
    const c=this.context, oscillator=c.createOscillator(), gain=c.createGain(), t=c.currentTime
    const hit=kind==='impact',create=kind==='create'
    oscillator.type=hit?'triangle':'sine'
    oscillator.frequency.setValueAtTime(hit?113:create?291:540,t)
    oscillator.frequency.exponentialRampToValueAtTime(hit?26:create?538:390,t+(hit?.62:.15))
    gain.gain.value=.0001
    gain.gain.exponentialRampToValueAtTime(.0002+(hit?.55:create?.12:.055)*(kind==='ui'?this.settings.interfaceVolume:this.settings.effects),t+.024)
    gain.gain.exponentialRampToValueAtTime(.0001,t+(hit?.87:.19))
    oscillator.connect(gain);gain.connect(this.master);oscillator.start();oscillator.stop(t+(hit?.9:.2))
  }
}
