/** Sharpness steps, as a share of full resolution. Few of them, so that the picture seldom changes size. */
export const STEPS = [1, 0.85, 0.72, 0.6, 0.5]
/** The longest a frame may take, in milliseconds, for a steady 60 a second with something to spare. */
const BUDGET = 13
const REST = 180, SETTLE = 350

/** Keeps movement smooth: gives up a little sharpness while moving if the graphics card needs it, and takes it back at rest. */
export class Pace {
  /** When the view last moved. */
  moved = -1e9
  /** Light probes to gather in each frame. */
  probes = 48
  /** Frames handed to the graphics card and not yet finished. */
  waiting = 0
  private step = 0
  private mean = 0
  private seen = 0
  private changed = 0
  private free = 0

  moving(now: number) { return now - this.moved < REST }
  scale(now: number) { return this.moving(now) ? STEPS[this.step] : 1 }

  time(queue: { onSubmittedWorkDone(): Promise<unknown> }, baking: boolean) {
    const sent = performance.now(), moving = this.moving(sent)
    this.waiting++
    const done = () => {
      this.waiting--
      // A frame that waited for the one before it is charged only for its own time.
      const now = performance.now(), took = now - Math.max(sent, this.free)
      this.free = now; this.note(took, moving, baking, now)
    }
    queue.onSubmittedWorkDone().then(done, done)
  }

  note(took: number, moving: boolean, baking: boolean, now: number) {
    if (baking) {
      const limit = moving ? BUDGET : BUDGET * 3
      this.probes = Math.round(Math.min(240, Math.max(12, took > limit ? this.probes * 0.6 : took < limit * 0.6 ? this.probes * 1.3 : this.probes)))
      return
    }
    if (!moving) { this.seen = 0; return }
    this.mean = this.seen++ ? this.mean + (took - this.mean) * 0.25 : took
    // A badly late frame is acted on sooner than one that is only a little over.
    if (this.seen < (this.mean > BUDGET * 2 ? 3 : 6) || now - this.changed < SETTLE) return
    const at = (i: number) => this.mean * (STEPS[i] / STEPS[this.step]) ** 2
    let next = this.step
    if (this.mean > BUDGET) while (next < STEPS.length - 1 && at(next) > BUDGET) next++
    // Sharpen only if the larger picture should still fit, so that it does not swing to and fro.
    else if (next > 0 && at(next - 1) < BUDGET * 0.8) next--
    if (next === this.step) return
    this.step = next; this.seen = 0; this.changed = now
  }
}
