import { createRoot } from 'react-dom/client'
import '@fontsource-variable/manrope'
import '@fontsource-variable/jetbrains-mono'
import App from './app/App.tsx'
import './style.css'

createRoot(document.getElementById('root')!).render(<App/>)
