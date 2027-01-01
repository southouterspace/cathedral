import { Tooltip, TooltipContent, TooltipTrigger } from '@ui-sdk/react/tooltip'
import type { ComponentProps, ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

type Native = ComponentProps<'button'>
export interface ButtonProps extends Native { /** One primary button at most on a screen. */ variant?: 'plain' | 'primary' | 'ghost'; icon?: IconName }
export function Button({ variant = 'plain', icon, className = '', children, ...rest }: ButtonProps) {
  return <button type="button" {...rest} data-variant={variant} className={`k-button ${variant === 'primary' ? 'primary ' : ''}${className}`.trim()}>{icon && <Icon name={icon} />}{children}</button>
}
/** A button that is only an icon. Its name is read aloud, and shown when it is pointed at. */
export function IconButton({ icon, label, className = '', ...rest }: Omit<Native, 'aria-label' | 'children' | 'value' | 'defaultValue' | 'onChange'> & { icon: IconName; label: string }) {
  return <Tooltip delay={400}><TooltipTrigger {...rest} aria-label={label} className={`k-button k-iconbutton ${className}`.trim()}><Icon name={icon} /></TooltipTrigger><TooltipContent className="k-tip">{label}</TooltipContent></Tooltip>
}
/** The explanation of something, kept behind an (i) beside its name: on hover, on focus, or at a press. Plain text only. */
export function Hint({ about, children }: { /** What it explains, for those who cannot see where it stands. */ about: string; children: ReactNode }) {
  return <Tooltip toggleable delay={150}><TooltipTrigger className="k-hint" aria-label={`About ${about}`}><Icon name="info" size={14} /></TooltipTrigger><TooltipContent className="k-tip k-tip-long" side="left" sideOffset={8} collisionPadding={10}>{children}</TooltipContent></Tooltip>
}
