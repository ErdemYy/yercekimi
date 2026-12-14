import { useEffect, useState } from 'react'
import { ArrowDownToLine, Atom, Camera, CircleHelp, Copy, FolderOpen, Layers3, Orbit, Plus, Save, Trash2 } from 'lucide-react'
import { makeBody, presets, scenes, type PresetId, type SceneId } from '../engine/factory.ts'
import { bound, contactRadius, G, KM_S, length, type Belt, type Body, type Universe, type Vec } from '../engine/model.ts'
import type { CameraMode, SpaceStage } from '../render/stage.ts'
import { BodyPreview, EditControls, IconButton, Modal, NumberField, PlanetThumb, SelectField, Toggle, type Tool, type Translate } from './controls.tsx'
import type { Settings } from './services.ts'

export const cameraNames=(t:Translate):[CameraMode,string][]=>[
  ['free',t('Serbest','Free')],['orbit',t('Yörünge','Orbit')],['follow',t('Takip','Follow')],['surface',t('Yüzeye yakın','Near surface')],['cinematic',t('Sinematik','Cinematic')]
]
export function Scenarios({t,open,close}:{t:Translate;open:(id:SceneId)=>void;close:()=>void}){
  return <Modal title={t('Hazır senaryolar','Scenarios')} subtitle={t('Kendi sistemine bir başlangıç koşulu seç.','Choose a starting point for your simulation.')} close={close} wide>
    <div className="scenario-grid">{(Object.keys(scenes) as SceneId[]).map(id=>{
      const [tr,en,desc,summary,asset]=scenes[id]
      return <button className="scenario" key={id} onClick={()=>open(id)}>{id==='empty'?<div className="scenario-empty"><Plus size={32}/></div>:<PlanetThumb name={asset}/>}
        <span><strong>{t(tr,en)}</strong><small>{t(desc,summary)}</small></span></button>
    })}</div>
  </Modal>
}
export function Preferences({settings:s,change,t,close,exportPng}:{settings:Settings;change:(p:Partial<Settings>)=>void;t:Translate;close:()=>void;exportPng:(size:number)=>void}){
  const [tab,setTab]=useState<'graphics'|'audio'|'app'>('graphics')
  const volume=(name:string,key:'master'|'ambient'|'effects'|'interfaceVolume')=><label className="range"><span>{name}<b>{Math.round(s[key]*100)}%</b></span><input type="range" min={0} max={1} step={.01} value={s[key]} onChange={e=>change({[key]:+e.target.value})}/></label>
  return <Modal title={t('Ayarlar','Preferences')} close={close}>
    <div className="tabs dialog-tabs">{([['graphics',t('Görüntü','Graphics')],['audio',t('Ses','Audio')],['app',t('Uygulama','Application')]] as const).map(([key,title])=>
      <button key={key} aria-selected={tab===key} onClick={()=>setTab(key)}>{title}</button>)}</div>
    <div className="dialog-content preference">
    {tab==='graphics'&&<>
      <div className="form-grid"><SelectField label={t('Grafik kalitesi','Graphics quality')} value={s.quality} change={quality=>change({quality})}
        items={ [['eco',t('Ekonomi','Economy')],['balanced',t('Dengeli','Balanced')],['high',t('Yüksek','High')],['ultra','Ultra']] }/>
      <SelectField label={t('Kare hızı sınırı','Frame rate limit')} value={String(s.fps)} change={fps=>change({fps:+fps})}
        items={ [['30','30 FPS'],['60','60 FPS'],['0',t('Sınırsız','Uncapped')]] }/></div>
      <Toggle label={t('Gerçek ölçek','True scale')} checked={s.trueScale} change={trueScale=>change({trueScale})} detail={t('Fiziksel yarıçap ve uzaklık oranları.','Show physical radius and distance ratios.')}/>
      <Toggle label={t('Azaltılmış hareket','Reduced motion')} checked={s.reduced} change={reduced=>change({reduced})}/>
      <div className="row-actions"><button className="plain" onClick={()=>exportPng(1)}><Camera size={16}/>{t('PNG yakala','Capture PNG')}</button><button className="plain" onClick={()=>exportPng(2)}><Camera size={16}/>{t('Yüksek çözünürlük','High resolution')}</button></div>
    </>}
    {tab==='audio'&&<><p className="inline-note">{t('Ortam sesleri ve çarpışma efektleri sanatsal sonifikasyondur.', 'Ambience and impact effects are artistic sonification.')}</p>
      <Toggle label={t('Sessiz','Mute')} checked={s.mute} change={mute=>change({mute})}/>
      {volume(t('Ana ses','Master'),'master')}{volume(t('Ambiyans','Ambience'),'ambient')}{volume(t('Efektler','Effects'),'effects')}{volume(t('Arayüz','Interface'),'interfaceVolume')}</>}
    {tab==='app'&&<>
      <SelectField label={t('Dil','Language')} value={s.language} change={language=>change({language})} items={ [['tr','Türkçe'],['en','English']] }/>
      <Toggle label={t('Otomatik kayıt','Autosave')} checked={s.autosave} change={autosave=>change({autosave})}/>
      <Toggle label={t('Arka plan simülasyonu','Background simulation')} checked={s.background} change={background=>change({background})}/>
      <Toggle label={t('Her zaman üstte','Always on top')} checked={s.top} change={top=>change({top})}/>
      <Toggle label={t('Yüksek enerjide parçalanma','High-energy fragmentation')} checked={s.fragment} change={fragment=>change({fragment})}/>
      <Toggle label={t('Yakın temasta otomatik yavaşlat','Auto-slow near contact')} checked={s.autoSlow} change={autoSlow=>change({autoSlow})}/>
    </>}
    </div>
  </Modal>
}
export function BuildDialog({tool,edit,t,locale,bodies,selected,stage,close,commit,launch}:{
  tool:Tool; edit?:Body;t:Translate;locale:string;bodies:Body[];selected?:string;stage?:SpaceStage;close:()=>void;
  commit:(b:Body,placement?:{center:string;radius:number;tilt:number;angle:number;reverse:boolean})=>void;launch:(id:string,v:Vec)=>void
}){
  const [preset,setPreset]=useState<PresetId>('earth')
  const [draft,setDraft]=useState(()=>edit?structuredClone(edit):makeBody('earth',t(...presets.earth.slice(0,2) as [string,string])))
  const [center,setCenter]=useState(selected??bodies[0]?.id??'')
  const [distance,setDistance]=useState(()=>Math.max(.5,(bodies.find(b=>b.id===selected)?.radius??1)*.00019))
  const [plane,setPlane]=useState(0)
  const [angle,setAngle]=useState(0)
  const [reverse,setReverse]=useState(false)
  const [direction,setDirection]=useState<Vec>([1,0,0])
  const [speed,setSpeed]=useState(20)
  const [x,setX]=useState(0),[y,setY]=useState(0),[z,setZ]=useState(0)
  const [fromOrbit,setFromOrbit]=useState(tool==='orbit')
  const launching=tool==='launch',editing=!!edit
  const central=bodies.find(b=>b.id===center)
  const orbital=!!central&&distance<=1e5&&distance>contactRadius(central)+contactRadius(draft)
  const safeLimits= draft.mass>=1e-12&&draft.mass<=1e13&&draft.radius>=1e-7&&draft.radius<=2e7&&Math.abs(draft.rotation)>=.01&&Math.abs(draft.rotation)<=1e7&&Math.abs(draft.tilt)<=360&&draft.p.every(v=>Math.abs(v)<=1e7)&&draft.v.every(v=>Math.abs(v)<=1e5)
  useEffect(()=>{
    if(stage)stage.preview=launching&&center?{center,radius:0,tilt:0,direction:direction.map(v=>v/Math.max(length(direction),1e-9)*speed*.06) as Vec}:
      fromOrbit&&orbital?{center,radius:distance,tilt:plane*Math.PI/180}:undefined
    return ()=>{if(stage)stage.preview=undefined}
  },[stage,launching,fromOrbit,orbital,center,distance,plane,direction,speed])
  const keys=Object.keys(presets) as PresetId[]
  const board=editing?t('Gök cismini düzenle','Edit celestial body'):launching?t('Gök cismini fırlat','Launch celestial body'):tool==='studio'?t('Gezegen Stüdyosu','Planet Studio'):fromOrbit?t('Yörüngeye yerleştir','Place in orbit'):t('Gök cismi ekle','Add celestial body')
  const submit=()=>{
    if(launching){if(central&&speed>=0&&speed<=KM_S*1e5&&length(direction)>0)launch(center,direction.map(v=>v/length(direction)*speed/KM_S) as Vec);return}
    if(!draft.name.trim()||!safeLimits)return
    if(fromOrbit&&!orbital)return
    const b=structuredClone(draft);b.name=b.name.trim()
    if(!editing && !fromOrbit && tool!=='studio')b.p=[x,y,z]
    commit(b,fromOrbit?{center,radius:distance,tilt:plane*Math.PI/180,angle:angle*Math.PI/180,reverse}:undefined)
  }
  return <Modal title={board} subtitle={launching?t('Başlangıç hızı ve yönü seçili cisme uygulanır.','Apply a new velocity and direction to the selected body.'):undefined} close={close} wide={!launching}>
    <div className={launching?'dialog-content edit-controls':'builder-grid'}>
    {!launching&&<div className="studio-side"><BodyPreview body={draft}/><div><span className="eyebrow"><Orbit size={13}/>{t('CANLI ÖNİZLEME','LIVE PREVIEW')}</span><h3>{draft.name||t('İsimsiz','Untitled')}</h3>{!editing&&
      <SelectField label={t('Cisim şablonu','Body preset')} value={preset} items={keys.map(k=>[k,t(presets[k][0],presets[k][1])])} change={key=>{
        setPreset(key);setDraft(makeBody(key,t(presets[key][0],presets[key][1])))
      }}/>}</div></div>}
    <div className={launching?'edit-controls':'studio-fields'}>
    {!launching&&<EditControls body={draft} change={setDraft} t={t} locale={locale} full={editing||tool==='studio'}/>}
    {!launching&&!editing&&<Toggle label={t('Yörüngeye yerleştir','Place in orbit')} checked={fromOrbit} change={setFromOrbit}/>}
    {!launching&&!editing&&!fromOrbit&&tool!=='studio'&&<div className="form-grid three">
      <NumberField label="X (AU)" value={x} change={setX} step={.1}/><NumberField label="Y (AU)" value={y} change={setY} step={.1}/><NumberField label="Z (AU)" value={z} change={setZ} step={.1}/>
    </div>}
    {(fromOrbit||launching)&&<SelectField label={launching?t('Gök cismi','Body'):t('Merkezi gök cismi','Primary body')} value={center} change={setCenter}
      items={[[ '', t('Cisim seç','Select body')],...bodies.map(b=>[b.id,b.name] as [string,string])]}/>}
    {fromOrbit&&<><div className="form-grid"><NumberField label={t('Yörünge yarıçapı','Orbital radius')} value={distance} change={setDistance} min={.00000001} max={1e5} step={.01} unit="AU"/>
      <NumberField label={t('Düzlem eğikliği','Inclination')} value={plane} change={setPlane} step={1} unit="°"/>
      <NumberField label={t('Başlangıç açısı','Starting angle')} value={angle} change={setAngle} step={1} unit="°"/></div>
      <Toggle label={t('Ters yön','Retrograde')} checked={reverse} change={setReverse}/>
      <p className="inline-note">{orbital&&central?t('İki cisim için yaklaşık dairesel hız','Estimated two-body circular speed')+' · '+(Math.sqrt(G*(central.mass+draft.mass)/distance)*KM_S).toFixed(2)+' km/s':t('Temas yarıçaplarının toplamından büyük bir mesafe seç.','Choose a distance greater than the combined contact radii.')}</p></>}
    {launching&&<><NumberField label={t('Hız','Speed')} value={speed} change={setSpeed} min={0} step={1} unit="km/s"/>
      <div className="form-grid three">{[0,1,2].map(i=><NumberField key={i} label={'XYZ'[i]} value={direction[i]} change={v=>setDirection(d=>d.map((x,j)=>i===j?v:x) as Vec)} step={.1}/>)}</div></>}
    </div>
    </div>
    <footer className="dialog-footer"><button className="plain" onClick={close}>{t('Vazgeç','Cancel')}</button><button className="primary" onClick={submit} disabled={launching?(!central||speed<0||length(direction)===0):(!draft.name.trim()||!safeLimits||(fromOrbit&&!orbital))}>
      {launching?<Orbit size={16}/>:editing?<Save size={16}/>:<Plus size={16}/>}
      {launching?t('Hızı uygula','Apply velocity'):editing?t('Değişiklikleri uygula','Apply changes'):t('Evrene ekle','Add to universe')}</button></footer>
  </Modal>
}
export function BeltDialog({bodies,selected,belts,add,remove,close,t}:{bodies:Body[];selected?:string;belts:Belt[];add:(b:Omit<Belt,'id'>)=>void;remove:(id:string)=>void;close:()=>void;t:Translate}){
  const [parent,setParent]=useState(selected??bodies[0]?.id??''),[radius,setRadius]=useState(2.7),[width,setWidth]=useState(.36),[count,setCount]=useState(400)
  return <Modal title={t('Asteroit kuşağı','Asteroid belt')} subtitle={t('Merkezi cismin etrafında Kepler hareketi yapan görsel parçacıklar.','Visual particles in Keplerian motion around a primary body.')} close={close}>
    <div className="dialog-content edit-controls">
      <SelectField label={t('Merkezi gök cismi','Primary body')} value={parent} change={setParent} items={bodies.map(b=>[b.id,b.name])}/>
      <div className="form-grid"><NumberField label={t('Yarıçap','Radius')} value={radius} change={setRadius} min={.00001} step={.05} unit="AU"/>
        <NumberField label={t('Kuşak genişliği','Belt width')} value={width} change={setWidth} min={.00001} step={.05} unit="AU"/>
        <NumberField label={t('Görsel yoğunluk','Visual density')} value={count} change={setCount} min={1} max={880} step={20}/></div>
      {belts.map(b=><div className="saved-item" key={b.id}><span><strong>{bodies.find(p=>p.id===b.parent)?.name}</strong><small>{b.radius} AU · {b.count}</small></span>
        <IconButton icon={Trash2} label={t('Kuşağı kaldır','Remove belt')} onClick={()=>remove(b.id)}/></div>)}
    </div>
    <footer className="dialog-footer"><button className="primary" disabled={!parent||radius<=0||radius>100000||width<=0||width>=radius||belts.length>=18} onClick={()=>add({parent,radius,width,count:Math.round(bound(count,1,880))})}><Plus size={16}/>{t('Kuşak ekle','Add belt')}</button></footer>
  </Modal>
}
export function LibraryDialog({saves,current,t,close,open,saveAs,rename,copy,remove,exportJSON,importJSON}:{saves:Universe[];current:string;t:Translate;close:()=>void;
  open:(u:Universe)=>void;saveAs:(name:string)=>void;rename:(name:string)=>void;copy:(u:Universe)=>void;remove:(u:Universe)=>void;exportJSON:()=>void;importJSON:()=>void}){
  const [name,setName]=useState(current),[confirm,setConfirm]=useState('')
  return <Modal title={t('Evren arşivi','Universe library')} subtitle={t('Kayıtlar bu bilgisayarda saklanır.','Saves are stored on this computer.')} close={close}>
    <div className="dialog-content edit-controls">
      <label className="input-label"><span>{t('Evren adı','Universe name')}</span><input value={name} maxLength={64} onChange={e=>setName(e.target.value)}/></label>
      <div className="row-actions"><button className="plain" disabled={!name.trim()} onClick={()=>rename(name)}>{t('Yeniden adlandır','Rename')}</button><button className="primary" disabled={!name.trim()} onClick={()=>saveAs(name)}><Save size={15}/>{t('Farklı kaydet','Save as')}</button></div>
      <div className="form-heading"><Layers3 size={15}/>{t('Yerel kayıtlar','Local saves')}</div>
      {!saves.length&&<p className="inline-note">{t('Henüz kayıt yok.','Your library is empty.')}</p>}
      <div className="saved-list">{saves.map(u=><div className="saved-item" key={u.id}><span><strong>{u.name}</strong><small>{new Date(u.updated).toLocaleString(t('tr-TR','en-GB'))} · {u.bodies.length} {t('cisim','bodies')}</small></span>
        {confirm===u.id?<button className="plain danger" onClick={()=>{remove(u);setConfirm('')}}>{t('Silmeyi onayla','Confirm delete')}</button>:
         <><IconButton icon={FolderOpen} label={t('Kaydı aç','Open save')} onClick={()=>open(u)}/><IconButton icon={Copy} label={t('Kaydı çoğalt','Duplicate save')} onClick={()=>copy(u)}/><IconButton icon={Trash2} label={t('Kaydı sil','Delete save')} onClick={()=>setConfirm(u.id)}/></>}
      </div>)}</div>
      <div className="row-actions"><button className="plain" onClick={importJSON}><FolderOpen size={16}/>{t('JSON içe aktar','Import JSON')}</button><button className="plain" onClick={exportJSON}><ArrowDownToLine size={16}/>{t('JSON dışa aktar','Export JSON')}</button></div>
    </div>
  </Modal>
}
export function HelpDialog({t,close}:{t:Translate;close:()=>void}){
  const keys=[['Space',t('Duraklat / devam et','Pause / resume')],['F11',t('Tam ekran','Fullscreen')],['H',t('Arayüzü gizle','Hide interface')],['R',t('Kamerayı sıfırla','Reset camera')],['F',t('Seçili cisme odaklan','Focus selected body')],['G',t('Kütleçekimi alanı','Gravity field')],['O',t('Yörünge çizgileri','Orbit lines')],['Ctrl + S',t('Kaydet','Save')],['Ctrl + Z / ⇧ Z',t('Geri al / yinele','Undo / redo')],['Delete',t('Seçili cismi kaldır','Remove selected body')],['W A S D · Q E',t('Serbest kamera hareketi','Free camera movement')]]
  return <Modal title={t('Yerçekimi hakkında','About Yerçekimi')} close={close}>
    <div className="dialog-content"><div className="about-mark"><img src="/previews/app-icon.png" alt="Yerçekimi"/><div><h3>Yerçekimi <small>1.0</small></h3><p>Create Your Own Universe</p></div></div>
      <p className="inline-note"><Atom size={15}/>{t('Newton tabanlı simülasyon. Merceklenme ve alan ızgarası yaklaşık görselleştirmelerdir. Düzenleme adımları geri alınabilir. Çarpışma öncesine dönmek için anlık görüntü kullan.','Newtonian simulation. Lensing and field grid are visual approximations. Edits can be undone. Use a snapshot to revisit a state before a collision.')}</p>
      <div className="form-heading"><CircleHelp size={15}/>{t('Klavye kısayolları','Keyboard shortcuts')}</div>
      <div className="shortcut-list">{keys.map(([key,label])=><div key={key}><span>{label}</span><kbd>{key}</kbd></div>)}</div>
    </div>
  </Modal>
}
