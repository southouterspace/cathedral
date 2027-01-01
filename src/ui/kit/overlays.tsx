import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@ui-sdk/react/dialog'
import { Menu as Root, MenuContent, MenuItem, MenuTrigger } from '@ui-sdk/react/menu'
import { Popover as Pop, PopoverContent, PopoverTrigger } from '@ui-sdk/react/popover'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import { Fragment, type ReactNode } from 'react'
import { Icon } from './Icon'

export function Modal({ title, about, open, onOpen, children }: { title: string; about?: string; open: boolean; onOpen: (open: boolean) => void; children: ReactNode }) {
  return <Dialog open={open} onOpenChange={onOpen}><DialogBackdrop /><DialogContent><DialogTitle>{title}</DialogTitle>{about && <DialogDescription>{about}</DialogDescription>}{children}<DialogClose className="k-button">Close</DialogClose></DialogContent></Dialog>
}
/** A whole screen with its pages listed at the side, for work that needs the room. */
export function Screen<T extends string>({ title, open, onOpen, pages, page, onPage, tools, foot, className = '' }: { title: string; open: boolean; onOpen: (open: boolean) => void; /** Pages of one `group` stand under its name. */ pages: readonly { id: T; name: string; group?: string; show: ReactNode }[]; page: T; onPage: (p: T) => void; tools?: ReactNode; foot?: ReactNode; className?: string }) {
  return <Dialog open={open} onOpenChange={onOpen} closeOnOutsidePress={false}><DialogContent className={`k-screen ${className}`.trim()}>
    <header><DialogTitle>{title}</DialogTitle><div className="k-tools">{tools}<DialogClose className="k-button k-iconbutton" aria-label="Close"><Icon name="close" /></DialogClose></div></header>
    <Tabs orientation="vertical" value={page} onValueChange={v => v && onPage(v as T)}><TabsList aria-label={title}>{pages.map((p, i) => <Fragment key={p.id}>{p.group && p.group !== pages[i - 1]?.group && <div className="k-group" role="presentation">{p.group}</div>}<TabsTab value={p.id}>{p.name}</TabsTab></Fragment>)}</TabsList>{pages.map(p => <TabsPanel key={p.id} value={p.id}>{p.show}</TabsPanel>)}</Tabs>
    {foot && <footer>{foot}</footer>}
  </DialogContent></Dialog>
}
/** Things to do that need not stand in sight. */
export function Menu({ label, items }: { label: string; items: readonly { id: string; label: string; disabled?: boolean; act: () => void }[] }) {
  return <Root onAction={id => items.find(i => i.id === id)?.act()}><MenuTrigger className="k-button">{label}<Icon name="down" /></MenuTrigger><MenuContent align="end" sideOffset={6}>{items.map(i => <MenuItem key={i.id} value={i.id} disabled={i.disabled}>{i.label}</MenuItem>)}</MenuContent></Root>
}
/** Settings that are changed now and then. */
export function Popover({ label, children }: { label: string; children: ReactNode }) {
  return <Pop><PopoverTrigger className="k-button">{label}<Icon name="down" /></PopoverTrigger><PopoverContent aria-label={label} align="end" sideOffset={6}>{children}</PopoverContent></Pop>
}
