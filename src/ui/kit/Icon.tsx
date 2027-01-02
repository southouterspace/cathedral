const PATHS = {
  info: 'M10 9.2v4.3M10 6.6v.1M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
  down: 'M6 8l4 4 4-4', right: 'M8 6l4 4-4 4', left: 'M12 6l-4 4 4 4', check: 'M5 10.5l3.2 3.2L15 7', close: 'M5.5 5.5l9 9M14.5 5.5l-9 9',
  undo: 'M7.5 5L4 8.5 7.5 12M4 8.5h7.5a4 4 0 0 1 0 8H9', redo: 'M12.5 5L16 8.5 12.5 12M16 8.5H8.5a4 4 0 0 0 0 8H11',
  play: 'M7 5l8 5-8 5z', stop: 'M6 6h8v8H6z', more: 'M5 10h.01M10 10h.01M15 10h.01', plus: 'M10 4.5v11M4.5 10h11', eye: 'M2.5 10S5.5 5 10 5s7.5 5 7.5 5-3 5-7.5 5-7.5-5-7.5-5M10 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4',
  flip: 'M6.5 4L3.5 7l3 3M3.5 7H16M13.5 10l3 3-3 3M16.5 13H4', bin: 'M4 6h12M8 6V4h4v2M5.5 6l.8 10h7.4l.8-10M8.5 9v4.5M11.5 9v4.5',
  circle: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0', square: 'M3.5 3.5h13v13h-13z', triangle: 'M10 3l7.5 13.5h-15z',
} as const
export type IconName = keyof typeof PATHS
/** One set of line icons, drawn on a grid of 20. Always beside a name or inside a button that has one. */
export const Icon = ({ name, size = 16 }: { name: IconName; size?: number }) => <svg className="k-icon" data-icon={name} viewBox="0 0 20 20" width={size} height={size} aria-hidden><path d={PATHS[name]} /></svg>
