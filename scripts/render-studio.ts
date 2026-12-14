import * as T from 'three'
import { makeBody, type PresetId } from '../src/engine/factory.ts'
import { BodyArt } from '../src/render/objects.ts'

const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.18
renderer.setClearColor(0,0)
document.body.append(renderer.domElement)

Object.assign(window,{renderYercekimi:(preset:PresetId,icon=false)=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(icon?37:36,1,.02,100)
  const body=makeBody(preset)
  body.look.seed=159
  if(icon){
    body.look.airColor='#75afff';body.look.atmosphere=.85;body.look.clouds=.57
    body.tilt=26;body.look.color='#4b5843';body.look.accent='#2269a7'
  }
  const radius=icon?6.2:body.look.rings?8.1:body.kind==='blackhole'?7.2:body.kind==='star'?5.9:4.3
  camera.position.set(.38,1.22,radius)
  camera.lookAt(0,0,0)
  const art=new BodyArt(body,'ultra',icon)
  scene.add(art.group)
  renderer.setSize(icon?1024:240,icon?1024:240)
  const illumination=[
    {p:new T.Vector3(-4,3,4),c:new T.Color(1.68,1.35,.99)},
    {p:new T.Vector3(3,-1,-3),c:new T.Color(.12,.23,.46)}
  ]
  art.update(body,new T.Vector3(),1,.077,6,camera,illumination,false)
  renderer.render(scene,camera)
  const data=renderer.domElement.toDataURL('image/png')
  art.dispose()
  return data
}})
