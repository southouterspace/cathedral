import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { flag } from './flags'
import { moving } from './move/carry'
import './ui/style.css'
import './ui/kit/kit.css'
import './ui/kit/quiet'

const App = lazy(() => import('./ui/App')), Move = lazy(() => import('./move/Move'))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {moving() ? <Suspense><Move /></Suspense> : flag('bay') ? <Suspense fallback={<p className="hush">Laying out the bay…</p>}><App /></Suspense> : <p className="hush">Cathedral is being built.</p>}
  </StrictMode>,
)
