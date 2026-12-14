import { mkdir, writeFile } from 'node:fs/promises'
import { browser, appURL } from './browser.mjs'
import { presets } from '../src/engine/factory.ts'

const chromium = await browser()
try {
  const page=await chromium.newPage()
  const errors=[]
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto(appURL+'/studio.html')
  await page.waitForFunction(()=>typeof window.renderYercekimi==='function')
  await page.evaluate(()=>window.renderYercekimi('earth'))
  await page.waitForTimeout(650)
  await mkdir('src-tauri/icons',{recursive:true})
  const image=async(preset,icon=false)=>Buffer.from((await page.evaluate(([key,brand])=>window.renderYercekimi(key,brand),[preset,icon])).split(',')[1],'base64')
  await writeFile('src-tauri/icons/studio-planet.png',await image('earth',true))
  await mkdir('public/previews',{recursive:true})
  for(const preset of Object.keys(presets))await writeFile('public/previews/'+preset+'.png',await image(preset))
  if(errors.length)throw new Error(errors.join('\n'))
}finally{await chromium.close()}
