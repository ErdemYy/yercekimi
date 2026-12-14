import { existsSync } from 'node:fs'
import { chromium } from 'playwright-core'

export async function browser() {
  const executablePath = [
    process.env.YERCEKIMI_BROWSER,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
  ].find(p => p && existsSync(p))
  if (!executablePath) throw new Error('Set YERCEKIMI_BROWSER to a local Chromium executable.')
  return chromium.launch({
    executablePath,
    headless: true,
    args: [...(process.env.YERCEKIMI_USE_GPU ? [] : ['--use-angle=swiftshader','--enable-unsafe-swiftshader']), '--disable-background-timer-throttling']
  })
}
export const appURL = process.env.YERCEKIMI_URL || 'http://127.0.0.1:1420'
