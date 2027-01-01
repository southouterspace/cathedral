import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { flag } from './flags'
import './ui/style.css'
import './ui/kit/kit.css'
import './ui/kit/quiet'

const App = lazy(() => import('./ui/App'))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {flag('bay') ? <Suspense fallback={<p className="hush">Laying out the bay…</p>}><App /></Suspense> : <p className="hush">Cathedral is being built.</p>}
  </StrictMode>,
)
