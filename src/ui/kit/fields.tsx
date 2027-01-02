import { Field, FieldLabel } from '@ui-sdk/react/field'
import { NumberInput, NumberInputControl, NumberInputGroup } from '@ui-sdk/react/number-input'
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from '@ui-sdk/react/segmented-control'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@ui-sdk/react/select'
import { Slider as Track, SliderControl, SliderIndicator, SliderThumb, SliderTrack } from '@ui-sdk/react/slider'
import { Switch } from '@ui-sdk/react/switch'
import { Fragment, useEffect, useId, useState, type ComponentProps, type ReactNode } from 'react'
import { Hint } from './Button'
import { Icon } from './Icon'
import { quiet } from './quiet'

/** A name, its explanation, and the control it belongs to. Every control in a panel stands in one. */
export function Row({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return <div className="k-row turn"><span className="k-label">{label}{quiet && hint && <Hint about={label}>{hint}</Hint>}</span>{children}{!quiet && hint && <p className="fact">{hint}</p>}</div>
}

export interface Choice<T extends string> { value: T; label: string }
/** Up to five short choices, all in sight. For more, use Pick. */
export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly Choice<T>[]; onChange: (v: T) => void }) {
  return <SegmentedControl value={value} onValueChange={v => v && onChange(v as T)} aria-label={label}><SegmentedControlIndicator />{options.map(o => <SegmentedControlItem key={o.value} value={o.value}>{o.label}</SegmentedControlItem>)}</SegmentedControl>
}

export interface PickOption<T extends string> extends Choice<T> { note?: string; image?: string; group?: string }
/** One choice out of many, in a menu. */
export function Pick<T extends string>({ label, value, options, onChange, placeholder, className }: { label: string; value: T | null; options: readonly PickOption<T>[]; onChange: (v: T) => void; placeholder?: string; className?: string }) {
  return <Select items={options as PickOption<T>[]} value={value} onValueChange={v => v !== null && onChange(v as T)}>
    <SelectTrigger aria-label={label}><SelectValue placeholder={placeholder} /><Icon name="down" /></SelectTrigger>
    <SelectContent className={className}>{options.map((o, i) => <Fragment key={o.value}>{o.group && o.group !== options[i - 1]?.group && <div className="k-group" role="presentation">{o.group}</div>}<SelectItem value={o.value}>{o.image && <img src={o.image} alt="" width={86} height={70} loading="lazy" />}{o.note ? <><b>{o.label}</b><small>{o.note}</small></> : o.label}</SelectItem></Fragment>)}</SelectContent>
  </Select>
}

/** Something that is either there or not. */
export function SwitchRow({ label, hint, checked, onChange }: { label: string; hint?: ReactNode; checked: boolean; onChange: (on: boolean) => void }) {
  const id = useId()
  if (!quiet) return <label className="k-switch way"><Switch checked={checked} onCheckedChange={onChange} /><span><b>{label}</b>{hint && <small>{hint}</small>}</span></label>
  return <div className="k-switch"><span className="k-label"><label htmlFor={id}>{label}</label>{hint && <Hint about={label}>{hint}</Hint>}</span><Switch id={id} checked={checked} onCheckedChange={onChange} /></div>
}

/** A number to type, past the range of its slider if need be. It is taken when the field is left or Enter is pressed. */
export function NumberField({ label, value, step = 0.01, min, max, unit, beyond, bare, onCommit }: { label: string; value: number; step?: number; min?: number; max?: number; unit?: ReactNode; /** Said when the value lies outside what is usual. */ beyond?: string; /** Only the box, where a table already names it. */ bare?: boolean; onCommit: (v: number) => void }) {
  return <Field><NumberInput value={value} step={step} min={min} max={max} onValueCommit={v => { if (v !== null && Math.abs(v - value) > 1e-9) onCommit(v) }}>
    <FieldLabel className={bare ? 'k-unseen' : undefined}>{label}</FieldLabel><NumberInputGroup><NumberInputControl /></NumberInputGroup>{!bare && <span className="unit">{unit}{beyond && <em title={beyond}>beyond the usual</em>}</span>}
  </NumberInput></Field>
}

/** One number on a track. The sliders of a selected part are DialKit's, through Dials; this is for those that stand alone. */
export function Slider({ label, value, min, max, step, show, onChange }: { label: string; value: number; min: number; max: number; step: number; show?: string; onChange: (v: number) => void }) {
  return <Track className="k-slider" value={value} min={min} max={max} step={step} onValueChange={v => onChange(v as number)}><span className="k-label">{label}{show && <b>{show}</b>}</span><SliderControl><SliderTrack><SliderIndicator /><SliderThumb aria-label={label} /></SliderTrack></SliderControl></Track>
}

/** A colour, picked from the system's own palette. */
export function Colour({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return <label className="k-colour"><span className="k-label">{label}</span><input type="color" value={value} onChange={e => onChange(e.target.value)} /></label>
}

/** Words to type. They are taken when the field is left or Enter is pressed. */
export function TextField({ label, value, bare, onCommit, ...rest }: { label: string; value: string; /** Only the box, where a table already names it. */ bare?: boolean; onCommit: (v: string) => void } & Omit<ComponentProps<'input'>, 'value' | 'onChange'>) {
  const [text, setText] = useState(value); useEffect(() => setText(value), [value])
  return <label className="k-text"><span className={bare ? 'k-unseen' : 'k-label'}>{label}</span><input {...rest} value={text} onChange={e => setText(e.target.value)} onBlur={() => { if (text.trim() !== value) onCommit(text.trim()) }} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} /></label>
}

type Act = Omit<ComponentProps<'button'>, 'value' | 'className' | 'children'>
/** Small choices that may wrap onto a second line. `act` adds what pointing at one does. */
export function Chips<T extends string>({ label, value, options, even, onChange, act }: { label: string; value: T | null; options: readonly (Choice<T> & { title?: string; note?: string })[]; /** All of one width, in one row. */ even?: boolean; onChange?: (v: T) => void; act?: (v: T) => Act }) {
  return <div className="k-chips" data-even={even} role="group" aria-label={label}>{options.map(o => <button type="button" key={o.value} aria-pressed={o.value === value} title={o.title} aria-label={even ? o.title : undefined} onClick={() => onChange?.(o.value)} {...act?.(o.value)}>{o.label}{o.note && <small>{o.note}</small>}</button>)}</div>
}
