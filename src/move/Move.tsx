import { useEffect, useState } from 'react'
import { Button } from '../ui/kit'
import { NEW, OLD, pack, unpack } from './carry'

export default function Move() { return location.origin === OLD ? <Send /> : <Receive /> }

function Send() {
  const [told, tell] = useState('')
  const go = () => {
    const w = window.open(`${NEW}/?move`)
    if (!w) return tell('The browser blocked the new window. Allow it for this page and press again.')
    tell('Sign in there if it asks. The designs follow by themselves.')
    const hear = (e: MessageEvent) => {
      if (e.origin !== NEW || e.source !== w) return
      if (e.data === 'ready') w.postMessage(pack(localStorage), NEW)
      if (e.data === 'done') { removeEventListener('message', hear); tell('Your designs are at the new address. They are still here too.') }
    }
    addEventListener('message', hear)
  }
  return <div className="hush"><p>Cathedral has a new address. This copies your designs there and leaves them here as well.</p><Button variant="primary" onClick={go}>Copy my designs</Button>{told && <p role="status">{told}</p>}</div>
}

function Receive() {
  const [told, tell] = useState('Waiting for your designs…')
  useEffect(() => {
    const from = window.opener as Window | null
    if (!from) return tell('Open this from the old address, so that it can send your designs. If you just signed in, press the button there again.')
    const hear = (e: MessageEvent) => {
      if (e.origin !== OLD || e.source !== from) return
      try { const n = unpack(e.data, localStorage, Date.now()); tell(n ? `${n} ${n === 1 ? 'design' : 'designs'} arrived.` : 'Nothing new to bring: every design is already here.'); from.postMessage('done', OLD) } catch { tell('This browser would not store the designs. Nothing was lost at the old address.') }
    }
    addEventListener('message', hear); from.postMessage('ready', OLD)
    return () => removeEventListener('message', hear)
  }, [])
  return <div className="hush"><p role="status">{told}</p><Button onClick={() => location.assign('/')}>Open Cathedral</Button></div>
}
