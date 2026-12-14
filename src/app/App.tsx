import { useCallback, useEffect, useRef, useState } from 'react'
import { Activity, Camera, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Expand, Focus, FolderOpen, Gauge, Grid2X2, Layers3, Maximize, MousePointer2, Move, Orbit, Pause, Play, Plus, Redo2, RotateCcw, Save, Settings2, SkipForward, Telescope, Undo2, Volume2, VolumeX, WandSparkles, X } from 'lucide-react'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { GravityEngine } from '../engine/gravity.ts'
import { makeUniverse, placeOrbit, type SceneId } from '../engine/factory.ts'
import { MAX_BODIES, add, contactRadius, uid, type Belt, type Body, type Universe, type Vec } from '../engine/model.ts'
import { SpaceStage, type CameraMode } from '../render/stage.ts'
import { BeltDialog, BuildDialog, cameraNames, HelpDialog, LibraryDialog, Preferences, Scenarios } from './dialogs.tsx'
import { FocusTip, IconButton, Inspector, kindName, Modal, NumberField, PlanetThumb, Toggle, thumbnail, type Icon, type Tool, type Translate } from './controls.tsx'
import { defaults, emptyLibrary, exportBlob, fullscreen, importJSON, parseUniverse, persist, readLibrary, setTop, SpaceAudio, type Library, type Settings } from './services.ts'

type Mode='studio'|'observe'|'cinematic'|'physics'|'experiment'
type Dialog='scenes'|'library'|'settings'|'view'|'help'|'build'|'belt'|'rate'
const rateValues=[1/1440,1/24,1,7,30,365]
const selectedFor=(u:Universe)=>u.scene==='solar'?u.bodies.find(b=>b.look.surface==='saturn')?.id:u.scene==='rings'?u.bodies.find(b=>b.look.rings)?.id:u.scene==='impact'?u.bodies.find(b=>b.kind==='rock')?.id:
  u.scene==='blackhole'?u.bodies.find(b=>b.kind==='blackhole')?.id:u.scene==='moons'?u.bodies.find(b=>b.look.surface==='earth')?.id:u.bodies[0]?.id

export default function App(){
  const initial=useRef<Universe>(undefined)
  if(!initial.current)initial.current=makeUniverse('solar')
  const engine=useRef(new GravityEngine(initial.current))
  const settingsRef=useRef({...defaults}),library=useRef<Library>(emptyLibrary()),baseline=useRef(structuredClone(initial.current))
  const past=useRef<Universe[]>([]),future=useRef<Universe[]>([]),audio=useRef(new SpaceAudio()),snapshot=useRef<Universe|undefined>(undefined)
  const [settings,setSettings]=useState(settingsRef.current),[saves,setSaves]=useState<Universe[]>([])
  const [selected,setSelected]=useState<string|undefined>(selectedFor(initial.current))
  const [mode,setMode]=useState<Mode>('studio'),[tool,setTool]=useState<Tool>('select'),[dialog,setDialog]=useState<Dialog>()
  const [editing,setEditing]=useState<Body>(),[hud,setHud]=useState(true),[paused,setPaused]=useState(false),[dragging,setDragging]=useState(false)
  const [rate,setRate]=useState(1),[customRate,setCustomRate]=useState(1),[toast,setToast]=useState(''),[error,setError]=useState(false)
  const [catalog,setCatalog]=useState(true),[boot,setBoot]=useState(false),[panel,setPanel]=useState(true)
  const [,refresh]=useState(0)
  const toastTimer=useRef(0),host=useRef<HTMLDivElement>(null),labels=useRef<HTMLDivElement>(null),cards=useRef<HTMLDivElement>(null)
  const stage=useRef<SpaceStage>(undefined)
  const t:Translate=(tr,en)=>settings.language==='en'?en:tr
  const tRef=useRef(t);tRef.current=t
  const clean=!hud||mode==='cinematic'
  const u=engine.current.universe,b=u.bodies.find(x=>x.id===selected),locale=t('tr-TR','en-GB')
  const fmt=(x:number,places=2)=>x.toLocaleString(locale,{maximumFractionDigits:places})
  const trCamera=(camera:CameraMode)=>cameraNames(t).find(([id])=>id===camera)?.[1]??camera
  const update=()=>refresh(i=>i+1)

  const signal=useCallback((message:string)=>{
    setToast(message);clearTimeout(toastTimer.current);toastTimer.current=window.setTimeout(()=>setToast(''),3700)
  },[])
  const choose=useCallback((id?:string)=>{
    setSelected(id);setPanel(true);audio.current.cue('ui')
  },[])
  function change(patch:Partial<Settings>){
    const next={...settingsRef.current,...patch}
    settingsRef.current=next;setSettings(next)
    audio.current.configure(next)
    if(patch.top!==undefined)void setTop(next.top).catch(()=>signal(t('Pencere ayarı uygulanamadı.','Could not apply window preference.')))
    if(patch.trueScale!==undefined && b){
      if(stage.current)stage.current.options={...stage.current.options,trueScale:next.trueScale}
      stage.current?.focusBody(b.id)
    }
  }
  function captureState(){
    const data=structuredClone(engine.current.universe)
    data.camera=stage.current?.cameraState()??data.camera
    data.updated=new Date().toISOString()
    const s=settingsRef.current
    data.view={paths:s.paths,field:s.field,trueScale:s.trueScale,camera:s.camera,rate:stage.current?.rate??rate,autoSlow:s.autoSlow}
    return data
  }
  function write(silent=false){
    library.current.settings=settingsRef.current
    if(settingsRef.current.autosave){library.current.active=captureState();library.current.baseline=baseline.current}
    return persist(library.current).catch(()=>{
      if(!silent)signal(tRef.current('Arşiv diske yazılamadı.','Could not write the library to disk.'))
      return Promise.reject(new Error('Persist'))
    })
  }
  const latestWrite=useRef(write);latestWrite.current=write

  useEffect(()=>{
    const h=host.current,l=labels.current
    if(!h||!l)return
    try{
      const s=new SpaceStage(h,l,engine.current,{...defaults})
      stage.current=s
      s.onError=setError;s.onSelect=choose
      return ()=>{s.dispose();stage.current=undefined}
    }catch{setError(true)}
  },[choose])

  useEffect(()=>{
    let alive=true
    void readLibrary().then(data=>{
      if(!alive)return
      library.current=data;setSaves(data.saves)
      settingsRef.current=data.settings;setSettings(data.settings);audio.current.configure(data.settings)
      void setTop(data.settings.top).catch(()=>{})
      if(data.active){
        const active=data.active
        engine.current=new GravityEngine(active);stage.current?.setEngine(engine.current)
        setRate(active.view?.rate??1);setSelected(selectedFor(active));baseline.current=data.baseline??structuredClone(active)
      }else if(data.settings.language==='en'){
        const solar=makeUniverse('solar',true)
        engine.current=new GravityEngine(solar);baseline.current=structuredClone(solar)
        stage.current?.setEngine(engine.current);setSelected(selectedFor(solar))
      }
    }).catch(()=>{if(alive)signal(tRef.current('Yerel arşiv okunamadı.','Could not load the local library.'))})
      .finally(()=>{if(alive)setBoot(true)})
    const interval=window.setInterval(()=>{if(!document.hidden)refresh(n=>n+1)},240)
    const off=isTauri()?[
      listen('pause-simulation',()=>setPaused(true)),
      listen('persist-before-close',()=>void latestWrite.current().catch(()=>{}).finally(()=>invoke('finish_close')))
    ]:[]
    return ()=>{alive=false;clearInterval(interval);off.forEach(p=>void p.then(fn=>fn()));clearTimeout(toastTimer.current)}
  },[signal])
  useEffect(()=>{
    if(!boot)return
    const interval=window.setInterval(()=>{if(settingsRef.current.autosave)void latestWrite.current(true).catch(()=>{})},25000)
    const store=()=>{void latestWrite.current(true).catch(()=>{})}
    const visibility=()=>{if(document.hidden&&settingsRef.current.autosave)store()}
    document.addEventListener('visibilitychange',visibility)
    window.addEventListener('pagehide',store)
    return ()=>{clearInterval(interval);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',store)}
  },[boot])
  useEffect(()=>{
    document.documentElement.lang=settings.language
    if(boot)void latestWrite.current().catch(()=>{})
  },[settings,boot])
  useEffect(()=>{
    const s=stage.current
    const e=engine.current
    e.autoSlow=settings.autoSlow;e.fragment=settings.fragment
    if(!s)return
    s.options={...settings,clean,paths:settings.paths||mode==='physics',field:settings.field||mode==='physics',
      vectors:settings.vectors||mode==='physics',camera:mode==='cinematic'?'cinematic':settings.camera}
    s.selected=selected;s.paused=!boot||paused||dragging;s.rate=rate
    s.move(tool==='move'&&dialog===undefined?selected:undefined)
    s.onDrag=setDragging
    s.onImpact=impact=>{
      audio.current.cue('impact')
      setSelected(id=>id===impact.absorbed?impact.survivor:id)
      signal((impact.hole?tRef.current('Yutulma','Accretion'):tRef.current('Çarpışma','Collision'))+' · '+impact.name)
      update()
    }
  },[settings,clean,mode,selected,paused,dragging,rate,tool,dialog,boot,signal])
  useEffect(()=>{
    if(!settings.background)return
    let before=performance.now()
    const timer=window.setInterval(()=>{
      const now=performance.now(),dt=Math.min(.15,(now-before)/1000);before=now
      if(document.hidden)engine.current.tick(dt,rate,paused||dragging||!boot)
    },80)
    return ()=>clearInterval(timer)
  },[rate,paused,dragging,boot,settings.background])

  function openUniverse(data:Universe,resetBaseline=true,restore=true){
    const next=structuredClone(data)
    engine.current=new GravityEngine(next)
    engine.current.autoSlow=settingsRef.current.autoSlow;engine.current.fragment=settingsRef.current.fragment
    stage.current?.setEngine(engine.current,restore)
    setSelected(selectedFor(next));setPanel(true);setTool('select');setDialog(undefined);setEditing(undefined)
    setPaused(false);setMode('studio');setHud(true)
    if(resetBaseline){baseline.current=structuredClone(next);past.current=[];future.current=[];snapshot.current=undefined}
    const view=next.view
    const speed=view?.rate??(next.scene==='impact'?.42:next.scene==='moons'?.38:1)
    setRate(speed)
    if(stage.current)stage.current.rate=speed
    if(view)change({paths:view.paths,field:view.field,trueScale:view.trueScale,camera:view.camera as CameraMode,autoSlow:view.autoSlow??settingsRef.current.autoSlow})
    update()
    void write(true).catch(()=>{})
  }
  function scenario(id:SceneId){
    const next=makeUniverse(id,settings.language==='en')
    if(id==='rings')next.belts.push({id:uid(),parent:next.bodies[1].id,radius:.031,width:.009,count:620})
    openUniverse(next)
  }
  function record(){
    past.current.push(captureState());if(past.current.length>30)past.current.shift()
    future.current=[]
  }
  function history(redo=false){
    const from=redo?future.current:past.current,to=redo?past.current:future.current
    const value=from.pop()
    if(!value)return
    to.push(captureState())
    openUniverse(value,false)
    setPaused(true)
    signal(redo?t('Düzenleme yinelendi.','Edit redone.'):t('Düzenleme geri alındı.','Edit undone.'))
  }
  function edited(){
    engine.current.resetInterpolation()
    update()
    void write(true).catch(()=>{})
  }
  const moveCommit=useRef<(id:string,from:Vec,to:Vec)=>void>(()=>{})
  moveCommit.current=(id,from,to)=>{
    if(from.every((x,i)=>Math.abs(x-to[i])<1e-11)||!to.every(x=>Math.abs(x)<=1e7))return
    const body=engine.current.bodies.find(x=>x.id===id)
    if(!body)return
    record();body.p=to;engine.current.history.delete(id);edited()
  }
  useEffect(()=>{if(stage.current)stage.current.onMove=(...args)=>moveCommit.current(...args)},[boot])
  const close=()=>{setDialog(undefined);setEditing(undefined);if(tool!=='move')setTool('select')}
  function chooseTool(which:Tool){
    audio.current.start();audio.current.cue('ui')
    if(which==='move'){
      if(!b){signal(t('Önce bir gök cismi seç.','Select a celestial body first.'));return}
      setTool(tool==='move'?'select':'move');setDialog(undefined);return
    }
    setEditing(undefined);setTool(which)
    setDialog(which==='select'?undefined:which==='belt'?'belt':'build')
  }
  function commit(body:Body,placement?:{center:string;radius:number;tilt:number;angle:number;reverse:boolean}){
    const bodies=engine.current.bodies,index=bodies.findIndex(x=>x.id===body.id)
    if(index<0&&bodies.length>=MAX_BODIES){signal(t('Evren 64 gök cismi sınırına ulaştı.','The universe has reached its 64-body limit.'));return}
    const center=placement&&bodies.find(b=>b.id===placement.center)
    if(placement&&(!center||center.id===body.id||placement.radius>1e5||placement.radius<=contactRadius(center)+contactRadius(body)))return
    if(body.p.some(v=>Math.abs(v)>1e7)){signal(t('Konum simülasyon aralığı dışında.','Position exceeds the simulation range.'));return}
    record()
    if(index>=0){
      const previous=bodies[index]
      if(editing){
        if(editing.p.every((v,i)=>v===body.p[i]))body.p=previous.p
        if(editing.v.every((v,i)=>v===body.v[i]))body.v=previous.v
        body.a=previous.a
      }
      bodies[index]=body
    }else{
      if(placement&&center)placeOrbit(body,center,placement.radius,placement.angle,placement.tilt,placement.reverse)
      else if(bodies.some(x=>x.p.every((v,i)=>v===body.p[i])))body.p=add(body.p,[Math.max(.022,contactRadius(body)*2),0,0])
      bodies.push(body)
    }
    engine.current.history.delete(body.id)
    setSelected(body.id);setPanel(true);close();edited()
    audio.current.cue(index<0?'create':'ui')
    signal(index<0?t('Gök cismi evrene eklendi.','Celestial body added.'):t('Gök cismi güncellendi.','Celestial body updated.'))
    if(index<0)stage.current?.focusBody(body.id)
  }
  function removeBody(){
    if(!b)return
    record();const u=engine.current.universe
    u.bodies=u.bodies.filter(x=>x.id!==b.id)
    for(const body of u.bodies)if(body.parent===b.id)body.parent=undefined
    u.belts=u.belts.filter(x=>x.parent!==b.id);engine.current.history.delete(b.id)
    setSelected(undefined);setTool('select');edited()
    signal(t('Gök cismi kaldırıldı. Ctrl+Z ile geri alabilirsin.','Body removed. Use Ctrl+Z to undo.'))
  }
  function duplicateBody(){
    if(!b)return
    const clone=structuredClone(b);clone.id=uid();clone.name=(b.name+t(' kopyası',' copy')).slice(0,64);clone.p=add(b.p,[Math.max(.025,contactRadius(b)*4),0,0])
    commit(clone)
  }
  async function save(name?:string,copy=false){
    const current=engine.current.universe
    if(name){current.name=name.trim().slice(0,64);if(copy){current.id=uid();current.created=new Date().toISOString()}}
    const state=captureState()
    library.current.saves=[state,...library.current.saves.filter(x=>x.id!==state.id)].slice(0,48);setSaves(library.current.saves)
    try{await write();signal(t('Evren kaydedildi.','Universe saved.'))}catch{}
  }
  function republish(list:Universe[]){
    library.current.saves=list;setSaves(list)
    void write().catch(()=>{})
  }
  async function importUniverse(){
    try{const raw=await importJSON();if(raw)openUniverse(parseUniverse(JSON.parse(raw)))}
    catch{signal(t('Evren dosyası geçersiz veya okunamıyor.','The universe file is invalid or unreadable.'))}
  }
  async function exportUniverse(){
    try{
      if(await exportBlob(new Blob([JSON.stringify(captureState(),null,2)],{type:'application/json'}),u.name,'json'))signal(t('Evren dosyası dışa aktarıldı.','Universe file exported.'))
    }catch{signal(t('Evren dosyası dışa aktarılamadı.','Universe export failed.'))}
  }
  async function png(size:number){
    const s=stage.current
    if(!s)return
    try{if(await exportBlob(await s.capture(size),u.name,'png'))signal(t('PNG kaydedildi.','PNG saved.'))}
    catch{signal(t('Görüntü dışa aktarılamadı.','Image export failed.'))}
  }
  function setExperience(which:Mode){
    setMode(which);setHud(true);setTool('select');setDialog(undefined)
    if(which==='experiment')setPaused(true)
  }
  const full=()=>void fullscreen().catch(()=>signal(t('Tam ekran açılamadı.','Fullscreen is unavailable.')))
  const focus=()=>{if(b)stage.current?.focusBody(b.id)}
  const quick=(code:string,shift:boolean,ctrl:boolean)=>{
    if(ctrl&&code==='KeyS'){void save();return true}
    if(ctrl&&code==='KeyZ'){history(shift);return true}
    if(ctrl)return false
    switch(code){
      case 'Space':setPaused(p=>!p);break
      case 'F11':full();break
      case 'Escape':if(dialog)close();else if(clean)setExperience('studio');else if(tool==='move')setTool('select');else setSelected(undefined);break
      case 'KeyH':if(mode==='cinematic')setExperience('studio');else setHud(h=>!h);break
      case 'KeyR':stage.current?.resetCamera();break
      case 'KeyF':focus();break
      case 'KeyG':change({field:!settings.field});break
      case 'KeyO':change({paths:!settings.paths});break
      case 'Delete':removeBody();break
      default:return false
    }
    return true
  }
  const shortcuts=useRef(quick);shortcuts.current=quick
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      const el=e.target as HTMLElement
      if(e.repeat||el?.closest('input,textarea,select,[contenteditable]')||(e.code==='Space'&&el?.closest('button')))return
      if(shortcuts.current(e.code,e.shiftKey,e.ctrlKey||e.metaKey))e.preventDefault()
    }
    document.addEventListener('keydown',key)
    return ()=>document.removeEventListener('keydown',key)
  },[])

  const elapsed=u.days>=365?fmt(u.days/365.25,3)+' '+t('yıl','yr'):fmt(u.days,2)+' '+t('gün','d')
  const rateLabel=(r:number)=>r===1/1440?t('1 dak / sn','1 min / s'):r===1/24?t('1 sa / sn','1 h / s'):r===365?t('1 yıl / sn','1 yr / s'):fmt(r,3)+' '+t('gün / sn','d / s')
  const modes:[Mode,string][]=[['studio',t('Stüdyo','Studio')],['observe',t('Gözlem','Observe')],['physics',t('Fizik','Physics')],['experiment',t('Deney','Experiment')],['cinematic',t('Sinematik','Cinematic')]]
  const tools:[Tool,Icon,string][]=[
    ['select',MousePointer2,t('Seç','Select')],['add',Plus,t('Gök cismi ekle','Add body')],['orbit',Orbit,t('Yörüngeye yerleştir','Place in orbit')],
    ['launch',Focus,t('Fırlat','Launch')],['move',Move,t('Taşı','Move')],['studio',WandSparkles,t('Gezegen Stüdyosu','Planet Studio')],['belt',Layers3,t('Asteroit kuşağı','Asteroid belt')]
  ]
  const center=b&&u.bodies.find(x=>x.id===b.parent)
  const viewScale=settings.trueScale?t('Gerçek ölçek','True scale'):t('Sinematik ölçek','Cinematic scale')
  const advance=()=>{setPaused(true);engine.current.single();update()}
  const saveSnap=()=>{snapshot.current=captureState();update();signal(t('Anlık görüntü alındı.','Snapshot captured.'))}

  return <main className={'workspace'+(clean?' clean':'')+(mode==='observe'?' observe':'')} onPointerDownCapture={()=>{if(!settings.mute)audio.current.start()}}>
    <div ref={host} className="stage" aria-label={t('Etkileşimli üç boyutlu uzay sahnesi','Interactive three-dimensional space scene')}/>
    <div ref={labels} className="scene-labels"/>
    <div className="vignette"/>
    {error&&<div className="render-error glass"><h2>{t('WebGL2 bağlamı kullanılamıyor','WebGL2 context unavailable')}</h2><p>{t('Bu bilgisayarda grafik hızlandırmayı etkinleştirip uygulamayı yeniden aç. Yerel kayıtlar arşivden erişilebilir.','Enable graphics acceleration and reopen the app. Local saves are available in the library.')}</p><button className="primary" onClick={()=>location.reload()}><RotateCcw size={16}/>{t('Yeniden başlat','Reload')}</button></div>}
    {!clean&&<>
      <header className="topbar">
        <div className="brand"><img src="/brand.svg" alt=""/><div><strong>Yerçekimi</strong><small>Create Your Own Universe</small></div></div>
        <div className="top-telemetry" aria-label={t('Simülasyon telemetrisi','Simulation telemetry')}>
          <div><i className={paused?'status-dot stopped':'status-dot'}/><span>{engine.current.fault?t('Durduruldu','Stopped'):paused?t('Duraklatıldı','Paused'):t('Simülasyon aktif','Simulation active')}</span></div>
          <div><span>{t('Zaman','Time')}</span><b>{elapsed}</b></div><div><span>{t('Cisimler','Bodies')}</span><b>{String(u.bodies.length).padStart(2,'0')}</b></div>
        </div>
        <div className="top-actions">
          <IconButton icon={settings.mute?VolumeX:Volume2} label={settings.mute?t('Sesi aç','Unmute'):t('Sesi kapat','Mute')} active={!settings.mute} onClick={()=>{audio.current.start();change({mute:!settings.mute})}}/>
          <IconButton icon={Grid2X2} label={t('Görselleştirme','Visualizations')} onClick={()=>setDialog('view')}/>
          <IconButton icon={Maximize} label={t('Tam ekran','Fullscreen')} onClick={full}/>
          <IconButton icon={Settings2} label={t('Ayarlar','Preferences')} onClick={()=>setDialog('settings')}/>
        </div>
      </header>
      <section className="universe-heading">
        <span className="eyebrow"><span className="little-orbit"><Orbit size={15}/></span>{t('EVREN STÜDYOSU','UNIVERSE STUDIO')}</span>
        <h1>{u.name}</h1>
        <div className="universe-meta"><span><i className="status-dot"/>{viewScale}</span><span className="mode-control"><select aria-label={t('Çalışma modu','Workspace mode')} value={mode} onChange={e=>setExperience(e.target.value as Mode)}>{modes.map(([key,name])=><option value={key} key={key}>{name}</option>)}</select><ChevronDown size={13}/></span></div>
      </section>
      {mode!=='observe'&&<nav className="tool-rail glass" aria-label={t('Sahne araçları','Scene tools')}>
        {tools.slice(0,5).map(([id,icon,label])=><IconButton key={id} icon={icon} label={label} active={id===tool} onClick={()=>chooseTool(id)}/>)}
        <hr/><IconButton icon={Grid2X2} label={t('Kütleçekimi alanı (G)','Gravity field (G)')} active={settings.field||mode==='physics'} onClick={()=>change({field:!settings.field})}/>
        {tools.slice(5).map(([id,icon,label])=><IconButton key={id} icon={icon} label={label} active={id===tool} onClick={()=>chooseTool(id)}/>)}
      </nav>}
      {!u.bodies.length&&<div className="empty-stage"><Orbit size={34}/><h2>{t('Evren henüz boş','Your universe is empty')}</h2><button className="primary" onClick={()=>chooseTool('add')}><Plus size={17}/>{t('İlk gök cismini ekle','Add your first body')}</button></div>}
      {b&&panel&&mode!=='observe'&&<Inspector key={b.id} body={b} center={center} t={t} locale={locale} focus={focus} edit={()=>{setEditing(structuredClone(b));setTool('studio');setDialog('build')}}
        copy={duplicateBody} remove={removeBody} close={()=>setPanel(false)} launch={()=>chooseTool('launch')} move={()=>chooseTool('move')}/>}
      <div className="scene-hints"><FocusTip t={t}/>{tool==='move'&&<span>{t('Ekseni sürükle · Escape ile çık','Drag an axis · Escape to exit')}</span>}{(settings.field||mode==='physics')&&<span>{t('Newton potansiyeli · yaklaşık alan','Newtonian potential · approximate field')}</span>}</div>
      {mode==='experiment'&&<div className="experiment glass"><button className="plain" onClick={()=>openUniverse(baseline.current,false)}><RotateCcw size={15}/>{t('Başa dön','Reset')}</button><button className="plain" onClick={saveSnap}><Camera size={15}/>{t('Anlık görüntü','Snapshot')}</button><button className="plain" disabled={!snapshot.current} onClick={()=>{if(snapshot.current)openUniverse(snapshot.current,false)}}>{t('Görüntüyü aç','Restore snapshot')}</button><button className="plain" disabled={!saves.length} onClick={()=>{const last=saves.find(x=>x.id===u.id)??saves[0];if(last)openUniverse(last)}}>{t('Son kaydı aç','Restore last save')}</button></div>}
      {mode!=='observe'&&catalog&&<section className="catalog glass" aria-label={t('Gök cisimleri kataloğu','Celestial body catalog')}>
        <div className="catalog-heading"><span><Layers3 size={16}/>{t('Gök cisimleri','Celestial bodies')} <b>{String(u.bodies.length).padStart(2,'0')}</b></span><div><IconButton icon={ChevronLeft} label={t('Sola kaydır','Scroll left')} onClick={()=>cards.current?.scrollBy({left:-250,behavior:settings.reduced?'instant':'smooth'})}/>
          <IconButton icon={ChevronRight} label={t('Sağa kaydır','Scroll right')} onClick={()=>cards.current?.scrollBy({left:250,behavior:settings.reduced?'instant':'smooth'})}/><IconButton icon={ChevronDown} label={t('Kataloğu daralt','Collapse catalog')} onClick={()=>setCatalog(false)}/></div></div>
        <div className="catalog-items" ref={cards}>{u.bodies.map(obj=><button key={obj.id} title={obj.name+' · '+kindName(obj.kind,t)} aria-pressed={obj.id===selected}
          className={'object-tile'+(obj.id===selected?' active':'')} onClick={()=>{choose(obj.id);if(['orbit','follow','surface'].includes(settings.camera))stage.current?.focusBody(obj.id)}} onDoubleClick={()=>stage.current?.focusBody(obj.id)}>
          <PlanetThumb name={thumbnail(obj)}/><span>{obj.name}</span>
        </button>)}<button className="object-tile add-tile" onClick={()=>chooseTool('add')} title={t('Gök cismi ekle','Add body')}><Plus size={22}/><span>{t('Cisim ekle','Add body')}</span></button></div>
      </section>}
      <footer className="bottom-dock">
        <div className="bottom-left">
          {mode!=='observe'&&<><button className="plain save-button" onClick={()=>void save()} title="Ctrl+S"><Save size={17}/><span>{t('Kaydet','Save')}</span></button>
            <IconButton icon={FolderOpen} label={t('Evren arşivi','Universe library')} onClick={()=>setDialog('library')}/>
            <button className="plain scenarios-button" onClick={()=>setDialog('scenes')}><Layers3 size={16}/><span>{t('Senaryolar','Scenarios')}</span></button></>}
        </div>
        <div className="transport glass" aria-label={t('Simülasyon kontrolleri','Simulation controls')}>
          <button className="play" onClick={()=>setPaused(!paused)} aria-label={paused?t('Devam et','Resume'):t('Duraklat','Pause')} title="Space">{paused?<Play size={19} fill="currentColor"/>:<Pause size={19} fill="currentColor"/>}</button>
          <IconButton icon={SkipForward} label={t('Bir fizik adımı','Single physics step')} onClick={advance}/>
          <span className="divider"/><button className="rate-button" onClick={()=>{setCustomRate(rate);setDialog('rate')}} title={t('Zaman hızı','Time rate')}><Gauge size={16}/><b>{rateLabel(rate)}</b><ChevronDown size={13}/></button>
          <span className="divider"/><label className="camera-select" title={t('Kamera modu','Camera mode')}><Telescope size={16}/><select value={settings.camera} aria-label={t('Kamera modu','Camera mode')} onChange={e=>change({camera:e.target.value as CameraMode})}>{cameraNames(t).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select><ChevronDown size={13}/></label>
          <IconButton icon={Orbit} label={t('Yörünge izleri (O)','Orbit paths (O)')} active={settings.paths} onClick={()=>change({paths:!settings.paths})}/>
          <IconButton icon={Expand} label={t('Sinematik görünüm','Cinematic view')} onClick={()=>setExperience('cinematic')}/>
        </div>
        <div className="bottom-right">
          {mode!=='observe'&&<><IconButton icon={Undo2} label={t('Geri al (Ctrl+Z)','Undo (Ctrl+Z)')} onClick={()=>history()} disabled={!past.current.length}/><IconButton icon={Redo2} label={t('Yinele (Ctrl+Shift+Z)','Redo (Ctrl+Shift+Z)')} onClick={()=>history(true)} disabled={!future.current.length}/></>}
          {!catalog&&mode!=='observe'&&<IconButton icon={Layers3} label={t('Kataloğu göster','Show catalog')} onClick={()=>setCatalog(true)}/>}
          <IconButton icon={CircleHelp} label={t('Hakkında ve kısayollar','About and shortcuts')} onClick={()=>setDialog('help')}/>
        </div>
      </footer>
      <div className="status-strip"><div><Activity size={13}/><span>{engine.current.fault?t('Sayısal sınır · simülasyon durdu','Numerical limit · simulation stopped'):engine.current.lag?t('Alt adım sınırı','Substep limit'):t('Newton fiziği','Newtonian physics')}</span>
        <b>{t('Velocity Verlet','Velocity Verlet')}</b>{engine.current.lag&&<b>{t('Ulaşılan','Reached')} {rateLabel(engine.current.reached)}</b>}</div><div><span>{trCamera(settings.camera)}</span><b>{Math.round(stage.current?.fps??0)} FPS</b></div></div>
    </>}
    {clean&&<button className="exit-cinematic glass" onClick={()=>setExperience('studio')}><X size={16}/>{t('Stüdyoya dön','Return to studio')} <kbd>Esc</kbd></button>}
    {toast&&<div className="toast glass" role="status"><i className="status-dot"/>{toast}</div>}
    {dialog==='scenes'&&<Scenarios t={t} open={scenario} close={close}/>}
    {dialog==='library'&&<LibraryDialog current={u.name} saves={saves} t={t} close={close} open={openUniverse} saveAs={name=>void save(name,true)}
      rename={name=>void save(name)} copy={copy=>republish([{...structuredClone(copy),id:uid(),name:(copy.name+t(' kopyası',' copy')).slice(0,64),created:new Date().toISOString(),updated:new Date().toISOString()},...saves].slice(0,48))}
      remove={item=>republish(saves.filter(x=>x.id!==item.id))} exportJSON={()=>void exportUniverse()} importJSON={()=>void importUniverse()}/>}
    {dialog==='settings'&&<Preferences settings={settings} change={change} t={t} close={close} exportPng={size=>void png(size)}/>}
    {dialog==='help'&&<HelpDialog t={t} close={close}/>}
    {dialog==='build'&&<BuildDialog tool={tool} edit={editing} t={t} locale={locale} bodies={u.bodies} selected={selected} stage={stage.current} close={close} commit={commit}
      launch={(id,velocity)=>{const body=engine.current.bodies.find(b=>b.id===id);if(!body)return;record();body.v=velocity;setSelected(id);close();edited()}}/>}
    {dialog==='belt'&&<BeltDialog bodies={u.bodies} selected={selected} belts={u.belts} close={close} t={t}
      add={(belt:Omit<Belt,'id'>)=>{record();u.belts.push({...belt,id:uid()});edited();close()}}
      remove={id=>{record();u.belts=u.belts.filter(b=>b.id!==id);edited()}}/>}
    {dialog==='view'&&<Modal title={t('Görselleştirme','Visualizations')} close={close}>
      <div className="dialog-content preference">
        <Toggle label={t('Yörünge izleri','Orbit paths')} checked={settings.paths} change={paths=>change({paths})} detail={t('Geçmiş izler ve yaklaşık iki cisim tahmini.','History and approximate two-body prediction.')}/>
        <Toggle label={t('Kütleçekimi alanı','Gravity field')} checked={settings.field} change={field=>change({field})} detail={t('Newton potansiyeline göre eğilen referans düzlemi.','Reference plane shaped by the Newtonian potential.')}/>
        <Toggle label={t('Hız ve kuvvet vektörleri','Velocity and force vectors')} checked={settings.vectors} change={vectors=>change({vectors})}/>
        <Toggle label={t('Gerçek ölçek','True scale')} checked={settings.trueScale} change={trueScale=>change({trueScale})}/>
      </div><footer className="dialog-footer"><button className="plain" onClick={()=>{stage.current?.resetCamera();close()}}><RotateCcw size={15}/>{t('Kamerayı sıfırla','Reset camera')}</button><button className="primary" onClick={()=>{close();void png(1)}}><Camera size={16}/>{t('PNG yakala','Capture PNG')}</button></footer>
    </Modal>}
    {dialog==='rate'&&<Modal title={t('Zaman hızı','Time rate')} close={close}>
      <div className="dialog-content edit-controls"><div className="rate-grid">{rateValues.map(v=><button key={v} className={'plain'+(rate===v?' active':'')} onClick={()=>{setRate(v);stage.current&&(stage.current.rate=v);close();void write(true).catch(()=>{})}}>{rateLabel(v)}</button>)}</div>
        <NumberField label={t('Özel hız','Custom rate')} value={customRate} change={setCustomRate} min={1e-7} max={10000} step={.1} unit={t('gün / sn','d / s')}/>
        <Toggle label={t('Çarpışmada otomatik yavaşlat','Auto-slow on impact')} checked={settings.autoSlow} change={autoSlow=>change({autoSlow})}/>
      </div><footer className="dialog-footer"><button className="primary" disabled={customRate<=0||customRate>10000} onClick={()=>{setRate(customRate);if(stage.current)stage.current.rate=customRate;close();void write(true).catch(()=>{})}}>{t('Hızı uygula','Apply rate')}</button></footer>
    </Modal>}
  </main>
}
