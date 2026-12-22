import { expect, type Page } from '@playwright/test'

/**
 * Chooses in the app's SearchPicker the way a person does: click its button, then an option —
 * the one with this exact text, the first one once the list has loaded, or the first real one
 * after a "none" row ("No division").
 */
export async function pick(page: Page, id: string, choice: string | { first: true } | { afterNone: true }) {
  const button = page.locator(`button#${id}`)
  // The panel before it may still be sliding out, with a picker of the same id.
  await expect(button).toHaveCount(1)
  await expect(button).toBeEnabled()
  await button.click()
  const list = page.locator(`#${await button.getAttribute('aria-controls')}`)
  const option =
    typeof choice === 'string'
      ? list.getByRole('option', { name: choice, exact: true })
      : list.getByRole('option').nth('afterNone' in choice ? 1 : 0)
  await expect(option).toBeVisible()
  await option.click()
}
