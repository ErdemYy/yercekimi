import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Crosshair, Copy, Trash2, X, Telescope, ChevronRight, Settings2, Orbit, WandSparkles } from 'lucide-react'
import * as T from 'three'
import { presets, type PresetId } from '../engine/factory.ts'
import { EARTH_RADIUS, G, KM_S, density, length, sub, surfaceGravity, type Body, type Look, type Vec } from '../engine/model.ts'
import { BodyArt } from '../render/objects.ts'

export type Translate=(tr:string,en:string)=>string
export type Tool='select'|'add'|'orbit'|'launch'|'move'|'studio'|'belt'
export type Icon=typeof Orbit
export function IconButton({icon:I,label,onClick,active=false,disabled=false,children}:{
  icon:Icon;label:string;onClick:()=>void;active?:boolean;disabled?:boolean;children?:ReactNode
}){
  return <button type="button" className={'icon-button'+(active?' active':'')} title={label} aria-label={label} disabled={disabled} onClick={onClick}><I size={18} strokeWidth={1.65}/>{children}</button>
}
export function Toggle({label,checked,change,detail}:{label:string;checked:boolean;change:(checked:boolean)=>void;detail?:string}){
  return <label className="toggle"><span>{label}{detail&&<small>{detail}</small>}</span><input type="checkbox" checked={checked} onChange={e=>change(e.target.checked)}/><i aria-hidden/></label>
}
export function NumberField({label,value,change,min,max,step=1,unit}:{label:string;value:number;change:(v:number)=>void;min?:number;max?:number;step?:number;unit?:string}){
  return <label className="input-label"><span>{label}</span><div className="number-input"><input type="number" step={step} min={min} max={max} value={value} onChange={e=>{
    const v=e.currentTarget.valueAsNumber
    if(Number.isFinite(v))change(v)
  }}/>{unit&&<small>{unit}</small>}</div></label>
}
export function SelectField<T extends string>({label,value,change,items}:{label:string;value:T;change:(v:T)=>void;items:readonly (readonly [T,string])[]}){
  return <label className="input-label"><span>{label}</span><select value={value} onChange={e=>change(e.target.value as T)}>{items.map(([key,title])=><option key={key} value={key}>{title}</option>)}</select></label>
}
export function Modal({title,subtitle,close,children,wide=false}:{title:string;subtitle?:string;close:()=>void;children:ReactNode;wide?:boolean}){
  const box=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const previous=document.activeElement as HTMLElement|null
    box.current?.focus()
    return ()=>previous?.focus()
  },[])
  return <div className="scrim" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}>
    <section className={'dialog glass'+(wide?' wide':'')} role="dialog" aria-modal="true" aria-labelledby="dialog-title" tabIndex={-1} ref={box}
      onKeyDown={e=>{
        if(e.key==='Escape'){e.stopPropagation();close()}
        if(e.key==='Tab'){
          const list=Array.from(box.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href]')??[])
          const first=list[0],last=list.at(-1)
          if(e.shiftKey&&(document.activeElement===first||document.activeElement===box.current)){e.preventDefault();last?.focus()}
          else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}
        }
      }}>
      <header className="dialog-heading"><div><h2 id="dialog-title">{title}</h2>{subtitle&&<p>{subtitle}</p>}</div><IconButton icon={X} label="Esc" onClick={close}/></header>
      {children}
    </section>
  </div>
}
export const thumbnail=(b:Body)=> b.kind==='blackhole'?'hole':b.kind==='star'?'sun':
  b.kind==='moon'?(b.look.surface==='ice'?'frozen':'moon'):b.kind==='asteroid'?'asteroid':b.kind==='comet'?'comet':
  b.look.surface==='neptune'?(b.look.color==='#277887'?'uranus':'neptune'):b.look.surface
export function PlanetThumb({name,className=''}:{name:string;className?:string}){
  return <img draggable="false" aria-hidden="true" className={'planet-thumb '+className} src={'/previews/'+name+'.webp'} alt=""/>
}
export const kindName=(kind:Body['kind'],t:Translate)=>({
  star:t('Yıldız','Star'),rock:t('Kayalık gezegen','Rocky planet'),gas:t('Gaz devi','Gas giant'),ice:t('Buzlu gezegen','Ice world'),
  moon:t('Uydu','Moon'),asteroid:t('Asteroit','Asteroid'),comet:t('Kuyruklu yıldız','Comet'),blackhole:t('Kara delik','Black hole')
}[kind])

export function Inspector({body:b,center,t,locale,focus,edit,copy,remove,close,launch,move}:{
  body:Body;center?:Body;t:Translate;locale:string;focus:()=>void;edit:()=>void;copy:()=>void;remove:()=>void;close:()=>void;launch:()=>void;move:()=>void
}){
  const [tab,setTab]=useState<'overview'|'orbit'|'look'>('overview')
  const fmt=(v:number,n=2)=>Math.abs(v)>0&&Math.abs(v)<10**(-n)?v.toExponential(2):v.toLocaleString(locale,{maximumFractionDigits:n})
  const r=center?length(sub(b.p,center.p)):0,v=center?length(sub(b.v,center.v)):0
  const mu=center?G*(b.mass+center.mass):0,e=r>0?v*v/2-mu/r:0
  const major=e<0?-mu/(2*e):0
  const period=major>0?2*Math.PI*Math.sqrt(major**3/mu):0
  const metrics=tab==='overview'?[
    [t('Kütle','Mass'),fmt(b.mass), 'M⊕'],[t('Yarıçap','Radius'),fmt(b.radius*EARTH_RADIUS,0),'km'],
    [t('Yoğunluk','Density'),fmt(density(b),3),'g/cm³'],[t('Hız','Speed'),fmt(length(b.v)*KM_S),'km/s'],
    [t('Yüzey çekimi','Surface gravity'),b.kind==='blackhole'?'—':fmt(surfaceGravity(b)),b.kind==='blackhole'?'':'m/s²']
  ]:tab==='orbit'?[
    [t('Merkez','Primary'),center?.name??'—',''],[t('Uzaklık','Distance'),center?fmt(r,4):'—',center?'AU':''],
    [t('Göreli hız','Relative speed'),center?fmt(v*KM_S):'—',center?'km/s':''],
    [t('Yaklaşık periyot','Estimated period'),period?fmt(period,1):'—',period?t('gün','d'):''],
    ['X / Y / Z',b.p.map(x=>fmt(x,3)).join(' / '),'AU']
  ]:[
    [t('Dönüş süresi','Rotation period'),fmt(Math.abs(b.rotation),1),t('sa','h')],[t('Eksen eğikliği','Axial tilt'),fmt(b.tilt,2),'°'],
    [t('Sıcaklık','Temperature'),b.temperature?fmt(b.temperature,0):'—',b.temperature?'K':''],
    [t('Atmosfer','Atmosphere'),b.look.atmosphere>0?t('Etkin','Enabled'):t('Yok','None'),''],
    [t('Halkalar','Rings'),b.look.rings?t('Var','Present'):t('Yok','None'),'']
  ]
  return <aside className="inspector glass" aria-label={t('Gök cismi inceleme','Body inspection')}>
    <div className="inspector-title"><span><Crosshair size={15}/>{t('İNCELEME','INSPECTOR')}</span><IconButton icon={X} label={t('Paneli kapat','Close panel')} onClick={close}/></div>
    <div className="object-hero"><PlanetThumb name={thumbnail(b)}/><div><h2>{b.name}</h2><p><i style={{background:b.look.accent}}/>{kindName(b.kind,t)}</p></div></div>
    <div className="tabs" role="tablist" aria-label={t('İnceleme sekmeleri','Inspector tabs')}>
      <button role="tab" aria-selected={tab==='overview'} onClick={()=>setTab('overview')}>{t('Genel','Overview')}</button>
      <button role="tab" aria-selected={tab==='orbit'} onClick={()=>setTab('orbit')}>{t('Yörünge','Orbit')}</button>
      <button role="tab" aria-selected={tab==='look'} onClick={()=>setTab('look')}>{t('Görünüm','Appearance')}</button>
    </div>
    <div className="metric-list">{metrics.map(([name,value,unit])=><div key={name}><span>{name}</span><strong>{value} <small>{unit}</small></strong></div>)}</div>
    {b.kind==='blackhole'&&<p className="inline-note">{t('Olay ufku ve merceklenme yaklaşık modellerdir.', 'Event horizon and lensing are approximate models.')}</p>}
    <div className="inspector-actions">
      <button className="primary subtle full" onClick={focus}><Crosshair size={16}/>{t('Odaklan','Focus')}<kbd>F</kbd></button>
      <div className="mini-actions"><button className="plain" onClick={edit}><Settings2 size={15}/>{t('Düzenle','Edit')}</button>
        <IconButton icon={Copy} label={t('Çoğalt','Duplicate')} onClick={copy}/><IconButton icon={Trash2} label={t('Sil','Delete')} onClick={remove}/></div>
    </div>
    {tab==='orbit'&&<div className="inspector-extra"><button className="plain" onClick={launch}>{t('Hız vektörünü ayarla','Set velocity vector')}<ChevronRight size={14}/></button><button className="plain" onClick={move}>{t('Konumu değiştir','Change position')}<ChevronRight size={14}/></button></div>}
  </aside>
}
export function BodyPreview({body}:{body:Body}){
  const ref=useRef<HTMLDivElement>(null),current=useRef(body),[failed,setFailed]=useState(false)
  current.current=body
  useEffect(()=>{
    const el=ref.current
    if(!el)return
    let renderer:T.WebGLRenderer
    try{renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'})}catch{setFailed(true);return}
    renderer.setPixelRatio(Math.min(1.4,devicePixelRatio));renderer.toneMapping=T.ACESFilmicToneMapping
    renderer.toneMappingExposure=1.24;el.append(renderer.domElement)
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.05,100),center=new T.Vector3()
    const lights=[{p:new T.Vector3(-4,3,4),c:new T.Color(1.45,1.29,1.11)}]
    let frame=0,art:BodyArt|undefined,stamp=0
    const resize=new ResizeObserver(()=>{
      const w=el.clientWidth,h=el.clientHeight
      if(w&&h){camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h)}
    })
    resize.observe(el)
    const draw=(now:number)=>{
      frame=requestAnimationFrame(draw)
      if(now-stamp<32||document.hidden)return
      stamp=now
      const b=current.current,key=JSON.stringify([b.kind,b.look,'high',false])
      if(!art||art.key!==key){art?.dispose();art=new BodyArt(b,'high');scene.add(art.group)}
      const s=b.look.rings||b.kind==='blackhole'?1.85:1
      camera.position.set(.83*s,1.55*s,4.25*s);camera.lookAt(center)
      art.update(b,center,1,matchMedia('(prefers-reduced-motion: reduce)').matches?0:now*.000012,now/1000,camera,lights,false)
      renderer.render(scene,camera)
    }
    frame=requestAnimationFrame(draw)
    return ()=>{cancelAnimationFrame(frame);resize.disconnect();art?.dispose();renderer.dispose();renderer.domElement.remove()}
  },[])
  return <div className="body-preview" ref={ref}>{failed&&<PlanetThumb name={thumbnail(body)}/>}</div>
}

export function EditControls({body:b,t,change,full,locale}:{body:Body;t:Translate;change:(b:Body)=>void;full:boolean;locale:string}){
  const set=(p:Partial<Body>)=>change({...b,...p})
  const setLook=(p:Partial<Look>)=>set({look:{...b.look,...p}})
  const inputColor=(name:string,key:'color'|'accent'|'airColor')=><label className="color-input"><span>{name}</span><input type="color" value={b.look[key]} onChange={e=>setLook({[key]:e.target.value})}/></label>
  const range=(name:string,key:'water'|'clouds'|'atmosphere'|'ice'|'craters')=><label className="range"><span>{name}<b>{Math.round(100*b.look[key])}%</b></span><input type="range" min={0} max={1} step={.01} value={b.look[key]} onChange={e=>setLook({[key]:+e.target.value})}/></label>
  const vector=(key:'p'|'v',i:number,value:number)=>{const d=[...b[key]] as Vec;d[i]=key==='v'?value/KM_S:value;set({[key]:d})}
  return <div className="edit-controls">
    <label className="input-label"><span>{t('Gök cismi adı','Body name')}</span><input maxLength={64} value={b.name} onChange={e=>set({name:e.target.value})}/></label>
    <div className="form-grid"><NumberField label={t('Kütle','Mass')} value={b.mass} change={mass=>set({mass})} min={1e-12} max={1e13} step={.01} unit="M⊕"/>
      <NumberField label={t('Yarıçap','Radius')} value={b.radius} change={radius=>set({radius})} min={1e-7} max={2e7} step={.01} unit="R⊕"/>
      <NumberField label={t('Dönüş süresi','Rotation period')} value={b.rotation} change={rotation=>set({rotation})} step={.5} unit={t('sa','h')}/>
      <NumberField label={t('Eksen eğikliği','Axial tilt')} value={b.tilt} change={tilt=>set({tilt})} min={-360} max={360} step={.5} unit="°"/></div>
    <p className="inline-note">{t('Yoğunluk, kütle ve yarıçaptan hesaplanır','Density is calculated from mass and radius')} <strong>{density(b).toLocaleString(locale,{maximumFractionDigits:3})} g/cm³</strong></p>
    {full&&<><div className="form-heading">{t('Konum (AU)','Position (AU)')}</div><div className="form-grid three">{[0,1,2].map((i)=><NumberField key={i} label={'XYZ'[i]} value={b.p[i]} change={x=>vector('p',i,x)} step={.01}/>)}</div>
      <div className="form-heading">{t('Hız (km/s)','Velocity (km/s)')}</div><div className="form-grid three">{[0,1,2].map(i=><NumberField key={i} label={'XYZ'[i]} value={+(b.v[i]*KM_S).toFixed(6)} change={v=>vector('v',i,v)} step={.5}/>)}</div></>}
    <div className="form-heading"><WandSparkles size={15}/>{t('Materyal','Material')}</div>
    {b.kind!=='star'&&b.kind!=='blackhole'&&<SelectField label={t('Yüzey','Surface')} value={b.look.surface} change={surface=>setLook({surface})}
      items={(Object.keys(presets) as PresetId[]).filter(k=>k===presets[k][3]||k==='neptune').filter(k=>!['sun','hole'].includes(k)).map(k=>[presets[k][3],t(presets[k][0],presets[k][1])])}/>}
    <div className="form-grid">{inputColor(t('Yüzey rengi','Surface tint'),'color')}{inputColor(t('İkincil renk','Accent tint'),'accent')}</div>
    {b.kind!=='star'&&b.kind!=='blackhole'&&<>{inputColor(t('Atmosfer rengi','Atmosphere tint'),'airColor')}
      {range(t('Atmosfer kalınlığı','Atmosphere thickness'),'atmosphere')}{range(t('Bulut yoğunluğu','Cloud coverage'),'clouds')}
      {['earth','ocean'].includes(b.look.surface)&&range(t('Su oranı','Water coverage'),'water')}
      {range(t('Buz bölgeleri','Ice caps'),'ice')}{range(t('Krater yoğunluğu','Crater density'),'craters')}
      <Toggle label={t('Gezegen halkaları','Planetary rings')} checked={b.look.rings} change={rings=>setLook({rings})}/></>}
  </div>
}
export function FocusTip({t}:{t:Translate}){
  return <span className="focus-tip"><Telescope size={14}/>{t('Sürükle: döndür · Kaydır: yakınlaş','Drag to orbit · Scroll to zoom')}</span>
}
