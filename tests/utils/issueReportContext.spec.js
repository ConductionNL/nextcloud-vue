/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-offers-page-environment-and-app-data
 */

import axios from '@nextcloud/axios'
import {
	describeBrowser,
	detectTokenSet,
	fetchSupportDiagnostics,
	fetchSupportLog,
	isDarkMode,
} from '../../src/utils/issueReportContext.js'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))

describe('describeBrowser', () => {
	it.each([
		['Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0', 'Firefox 133 on Linux'],
		['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', 'Chrome 131 on Windows'],
		['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0', 'Edge 131 on Windows'],
		['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15', 'Safari 18 on macOS'],
		['', ''],
	])('names %s', (ua, expected) => {
		expect(describeBrowser(ua)).toBe(expected)
	})
})

describe('detectTokenSet and isDarkMode', () => {
	afterEach(() => {
		document.head.innerHTML = ''
		document.body.removeAttribute('data-themes')
	})

	it('reads the thematiq token set from its stylesheet link', () => {
		document.head.innerHTML = '<link rel="stylesheet" href="/apps/nldesign/css/tokens/rijkshuisstijl.css?v=3">'
		expect(detectTokenSet(document)).toBe('rijkshuisstijl')
	})

	it('answers an empty string without a token stylesheet', () => {
		expect(detectTokenSet(document)).toBe('')
	})

	it('reads dark mode from data-themes', () => {
		document.body.setAttribute('data-themes', 'dark')
		expect(isDarkMode(document, window)).toBe(true)
		document.body.setAttribute('data-themes', 'light')
		expect(isDarkMode(document, window)).toBe(false)
	})
})

describe('support endpoints', () => {
	beforeEach(() => {
		axios.get.mockReset()
	})

	it('answers the diagnostics', async () => {
		axios.get.mockResolvedValue({ data: { nextcloud: { version: '31.0.2' }, apps: [{ id: 'pipelinq', name: 'Pipelinq', version: '1.4.0' }], isAdmin: false } })
		await expect(fetchSupportDiagnostics()).resolves.toEqual({ nextcloud: { version: '31.0.2' }, apps: [{ id: 'pipelinq', name: 'Pipelinq', version: '1.4.0' }], isAdmin: false })
		expect(axios.get.mock.calls[0][0]).toContain('/apps/openregister/api/support/diagnostics')
	})

	it.each([404, 403])('answers null when the diagnostics endpoint answers %s', async (status) => {
		axios.get.mockRejectedValue({ response: { status } })
		await expect(fetchSupportDiagnostics()).resolves.toBeNull()
	})

	it('answers null for an unexpected shape', async () => {
		axios.get.mockResolvedValue({ data: '<html>' })
		await expect(fetchSupportDiagnostics()).resolves.toBeNull()
	})

	it('asks the log for the request ids and answers its lines', async () => {
		axios.get.mockResolvedValue({ data: { lines: [{ reqId: 'a' }] } })
		await expect(fetchSupportLog(['a', 'b'])).resolves.toEqual([{ reqId: 'a' }])
		expect(axios.get.mock.calls[0][1]).toEqual({ params: { requestIds: 'a,b', minutes: 15, limit: 50 } })
	})

	it('does not ask the log without request ids, and answers null on 403', async () => {
		await expect(fetchSupportLog([])).resolves.toEqual([])
		expect(axios.get).not.toHaveBeenCalled()
		axios.get.mockRejectedValue({ response: { status: 403 } })
		await expect(fetchSupportLog(['a'])).resolves.toBeNull()
	})
})
