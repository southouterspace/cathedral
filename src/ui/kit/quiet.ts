import { flag } from '../../flags'

/** Whether explanations wait behind a small (i) until they are asked for. With the flag off they are printed where they always were. */
export const quiet = flag('quiet')
if (typeof document !== 'undefined' && quiet) document.documentElement.dataset.ui = 'quiet'
