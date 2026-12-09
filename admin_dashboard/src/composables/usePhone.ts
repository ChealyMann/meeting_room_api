// A phone, everywhere in the app: 760px wide or less (the width where the rail becomes a drawer).
// CSS writes the same width as `@media (max-width: 760px)`; DESIGN.md "Phone" has the rules.
import { useMediaQuery } from './useMediaQuery'

export const PHONE_QUERY = '(max-width: 760px)'

/** Whether the screen is a phone's now; follows it as the window changes. */
export function usePhone() {
  return useMediaQuery(PHONE_QUERY)
}

/** Whether the screen is a phone's at this moment (for code that runs once, not a template). */
export function isPhone() {
  return typeof window.matchMedia === 'function' && window.matchMedia(PHONE_QUERY).matches
}
