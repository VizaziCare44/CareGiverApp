import { test, expect, type Route } from '@playwright/test'

// On 2026-12-14 the backend was paused and Log In answered "Email or password incorrect." to everyone, which sent
// people after their passwords. When the sign-in was never judged, the screen must say so instead. The sign-in call
// is intercepted here, so no account is needed and nothing reaches the backend.

const UNAVAILABLE = "We can't reach Vizazi Care right now. Try again in a few minutes."
const GENERIC = 'Email or password incorrect.'
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }

const CASES: [string, (route: Route) => Promise<void>, string][] = [
  ['the backend cannot be reached', (route) => route.abort('namenotresolved'), UNAVAILABLE],
  ['the backend answers 503', (route) => route.fulfill({ status: 503, headers: CORS, json: { message: 'unavailable' } }), UNAVAILABLE],
  ['the backend answers 500', (route) => route.fulfill({ status: 500, headers: CORS, json: { message: 'error' } }), UNAVAILABLE],
  [
    'the backend refuses the credentials',
    (route) => route.fulfill({ status: 400, headers: CORS, json: { error_code: 'invalid_credentials', msg: 'Invalid login credentials' } }),
    GENERIC,
  ],
]

test.describe('Log In — what the error says', () => {
  for (const [name, answer, message] of CASES) {
    test(`when ${name}`, async ({ page }) => {
      await page.route('**/auth/v1/token**', (route) =>
        route.request().method() === 'OPTIONS' ? route.fulfill({ status: 204, headers: CORS }) : answer(route),
      )
      await page.goto('/log-in')
      await page.getByLabel('Email', { exact: true }).fill('someone@vizazi-qa.test')
      await page.getByLabel('Password', { exact: true }).fill('not-a-real-password')
      await page.getByRole('button', { name: 'Log in' }).click()

      await expect(page.getByRole('alert').filter({ hasText: /./ })).toHaveText(message, { timeout: 45_000 })
      await expect(page.getByRole('button', { name: 'Log in' })).toBeEnabled()
      await expect(page).toHaveURL(/log-in/)
    })
  }
})
