import gsap from 'gsap'

/**
 * Master timeline (~24 s) — continuous unbroken red-rose choreography:
 *
 *   0.2–9.8s   stem + calyx + 3 green leaves (spawning strictly after stem passes each node) + red bud + 5 red->green sepals finish collecting & cooling glow
 *   9.8–12.6s  seamlessly as collection finishes at the top, all 5 green sepals drop...
 *   9.9–19.8s  ...with red rose petals unfolding right behind (0.1s offset) in continuous silky flow
 *
 * Camera maintains steady zoomed-out side-view framing with ONLY continuous pause-free 360° rotation
 * (no camera angle changes).
 */
export const DURATION = 24

export function createGrowthTimeline(u, cam, { onComplete } = {}) {
  const set = {
    uGrow: 0.06, uAssemble: 0, uBudScale: 0.24, uBloom: 0, uLeaf: 0, uLeafOpen: 0, uSepal: 0, uSepalOpen: 0, uSway: 0, uDust: 0,
  }
  for (const [k, v] of Object.entries(set)) u[k].value = v
  Object.assign(cam, { radius: 13.4, az: 24, el: 15, follow: 0, ty: 3.55 })

  const tl = gsap.timeline({ defaults: { lazy: false }, onComplete })
  tl.to(u.uDust, { value: 1, duration: 3.0, ease: 'sine.out' }, 0)
    .to(u.uGrow, { value: 1, duration: 9.2, ease: 'none' }, 0)
    .to(u.uBudScale, { value: 1, duration: 9.2, ease: 'none' }, 0)
    .to(u.uAssemble, { value: 1, duration: 9.2, ease: 'none' }, 0)
    .to(u.uLeaf, { value: 1, duration: 6.8, ease: 'none' }, 2.2)
    .to(u.uLeafOpen, { value: 1, duration: 6.2, ease: 'sine.inOut' }, 3.4)
    .to(u.uSepal, { value: 1, duration: 8.4, ease: 'none' }, 0.4)
    .to(u.uSepalOpen, { value: 1, duration: 3.0, ease: 'power1.out' }, 8.4)
    .to(u.uBloom, { value: 1, duration: 10.4, ease: 'power1.out' }, 8.5)
    .to(u.uSway, { value: 1, duration: 5.0, ease: 'sine.inOut' }, 15.0)
  return tl
}

/**
 * Continuous collection & bloom when returning from any blasted text back to the flower:
 * blasted letter particles collect into the swirling bottom pool (`uTextCarry`) with zero disappearance
 * and stream upward from the bottom through stem, leaves, calyx, sepals, and blooming petals.
 */
export function appendBlastToFlowerFlow(tl, u) {
  const reset = {
    uGrow: 0.06, uAssemble: 0, uBudScale: 0.24, uBloom: 0, uLeaf: 0, uLeafOpen: 0, uSepal: 0, uSepalOpen: 0, uSway: 0,
  }
  for (const [k, v] of Object.entries(reset)) u[k].value = v
  u.uDust.value = 1
  u.uTextCarry.value = 1

  tl.to(u.uGrow, { value: 1, duration: 8.8, ease: 'none' }, 0.42)
    .to(u.uBudScale, { value: 1, duration: 8.8, ease: 'none' }, 0.42)
    .to(u.uAssemble, { value: 1, duration: 8.8, ease: 'none' }, 0.42)
    .to(u.uSepal, { value: 1, duration: 8.2, ease: 'none' }, 0.78)
    .to(u.uLeaf, { value: 1, duration: 6.5, ease: 'none' }, 2.5)
    .to(u.uLeafOpen, { value: 1, duration: 5.8, ease: 'sine.inOut' }, 3.6)
    .to(u.uTextCarry, { value: 0, duration: 1.2, ease: 'sine.out' }, 8.9)
    .to(u.uSepalOpen, { value: 1, duration: 2.8, ease: 'power1.out' }, 8.5)
    .to(u.uBloom, { value: 1, duration: 10.0, ease: 'power1.out' }, 8.6)
    .to(u.uSway, { value: 1, duration: 4.8, ease: 'sine.inOut' }, 14.8)
}
