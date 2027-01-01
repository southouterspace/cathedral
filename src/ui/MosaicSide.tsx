import { useEffect, useRef, useState } from 'react'
import { MosaicPanel, type Placement } from '../mosaic'
import { Panel } from './kit'
import type { Viewer } from '../view/viewer'

/** The panel of the mosaics, joined to the building: choosing a place brings the eye to it, and a click in the model chooses the place. */
export default function MosaicSide({ viewer, value, onChange, at }: { viewer: Viewer; value: Placement[]; onChange: (v: Placement[]) => void; at?: string }) {
  const [, again] = useState(0), last = useRef<string | null>(null)
  useEffect(() => { viewer.onTiles = viewer.onBuilt = () => again(n => n + 1); return () => { viewer.onTiles = viewer.onBuilt = undefined } }, [viewer])
  const tiles = viewer.tiles
  if (!tiles?.all.length) return <Panel title="Mosaic"><p className="fact">Measuring the vaults, walls and floors.</p></Panel>
  return <MosaicPanel surfaces={tiles.all} value={value} onChange={onChange} at={at} onPoint={id => {
    viewer.tiles?.point(id); if (!id) return
    // The eye stays where it is for the place first shown, and for one that was clicked, since that is already in view.
    if (last.current && last.current !== id && id !== at) viewer.seek(id)
    last.current = id
  }} />
}
