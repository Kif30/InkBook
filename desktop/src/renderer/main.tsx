import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './ui/App'
import StickyNote from './ui/StickyNote'
import './ui/styles.css'
import './ui/upgrade.css'
import './ui/page-layout.css'
import './ui/fonts.css'

function Root() {
  return new URLSearchParams(window.location.search).has('sticky') ? <StickyNote/> : <App/>
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><Root/></React.StrictMode>)
