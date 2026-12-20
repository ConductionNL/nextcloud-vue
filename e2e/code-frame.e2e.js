// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// @spec openspec/specs/code-frame/spec.md#requirement-the-page-checks-every-message-from-a-frame
//
// A real sandboxed frame, served the way a host must serve it: a strict
// policy and the built frame runtime inlined before the maker's code
// (dist/code-frame/frame-runtime.js; run `npm run build` first). A fetch from
// the frame fails, a setField on a record the reader may only read shows the
// refusal and the record stays, and a frame that navigates itself is stopped.

import { expect, test } from '@playwright/test'
import fs from 'fs'
import path from 'path'

const dir = __dirname
const runtimePath = path.resolve(dir, '../dist/code-frame/frame-runtime.js')
const fixtures = path.resolve(dir, 'fixtures/code-frame')

// No connect-src: the frame cannot reach anything, inline script only.
const POLICY = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'"

test.beforeEach(async ({ page }) => {
	expect(fs.existsSync(runtimePath), 'run `npm run build` first: the spec inlines dist/code-frame/frame-runtime.js').toBe(true)
	const runtime = fs.readFileSync(runtimePath, 'utf8')
	// CnCodeFrame creates a frame only for a signed-in user; @nextcloud/auth
	// reads head[data-user] once, so set it before any module runs.
	await page.addInitScript(() => {
		document.addEventListener('readystatechange', () => {
			if (document.readyState === 'interactive' && document.head) {
				document.head.setAttribute('data-user', 'harness')
				document.head.setAttribute('data-user-displayname', 'Harness User')
			}
		})
	})
	await page.route('**/code-frame/*.html', async (route) => {
		const name = path.basename(new URL(route.request().url()).pathname)
		const file = path.join(fixtures, name)
		if (!fs.existsSync(file)) {
			return route.fulfill({ status: 404, body: '' })
		}
		const body = fs.readFileSync(file, 'utf8').replace('<!-- cn-frame-runtime -->', `<script>${runtime}</script>`)
		return route.fulfill({ status: 200, contentType: 'text/html', headers: { 'content-security-policy': POLICY }, body })
	})
})

test('the frame is sandboxed with allow-scripts only, and its fetch fails', async ({ page }) => {
	await page.goto('/?codeframe=fetch')
	const frame = page.locator('[data-testid="code-frame-harness"] iframe')
	await expect(frame).toHaveAttribute('sandbox', 'allow-scripts')
	expect(await frame.getAttribute('allow')).toBeNull()
	await expect(page.getByTestId('code-frame-requests')).toHaveText('notice')
	// The notice shows as a toast and in the harness's request log.
	await expect(page.getByText('fetch failed', { exact: true })).toBeVisible()
	await expect(page.getByText('fetch ok')).toHaveCount(0)
})

test('a setField on a record the reader may only read shows the refusal and the record stays', async ({ page }) => {
	await page.goto('/?codeframe=setfield')
	await expect(page.getByTestId('code-frame-requests')).toHaveText('setField,setField')
	await expect(page.getByText('You cannot change this record.', { exact: true })).toBeVisible()
	// The readOnly `status` never reached a write; only `title` was tried, on the page's own record.
	await expect(page.getByTestId('code-frame-saves')).toHaveText('title')
	await expect(page.getByTestId('code-frame-title')).toHaveText('Floor plan')
})

test('a frame that navigates itself is stopped', async ({ page }) => {
	await page.goto('/?codeframe=navigate')
	await expect(page.getByTestId('code-frame-stopped')).toBeVisible()
	await expect(page.getByText('This part stopped because it tried to open another page.')).toBeVisible()
	await expect(page.locator('[data-testid="code-frame-harness"] iframe')).toHaveCount(0)
})
