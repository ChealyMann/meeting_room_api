// A pop-up its page removes with v-if (the action pop-up after Mark ready, Assign, Approve…):
// Vue drops it in one frame, so a CSS leave transition never plays. This puts its last frame back
// for a short fade (animation review, 7 Dec 2026), the way panelMotion.ts slides a removed panel
// out. The copy cannot be clicked or read, and it is gone after the fade.

const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)' // --ease-out-quint

export function fadeOutRemoved(el: HTMLElement | null, duration = 150) {
  // Still in the page (a page kept it), or no Web Animations (tests): nothing to do.
  if (!el || el.isConnected || typeof el.animate !== 'function') return
  el.setAttribute('inert', '')
  el.setAttribute('aria-hidden', 'true')
  el.style.pointerEvents = 'none'
  document.body.append(el)
  // Opacity only: no movement, so it stays on with reduced motion too (less motion, not none).
  el.animate([{ opacity: 1 }, { opacity: 0 }], { duration, easing: EASE_OUT, fill: 'forwards' }).onfinish = () => el.remove()
}
