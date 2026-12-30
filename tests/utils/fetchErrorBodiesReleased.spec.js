/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * A fetch() answer the library walks away from on !response.ok must be
 * released (discardResponseBody, #573): an unread body keeps the request in
 * flight for the life of the page, holding an HTTP/1.1 connection and keeping
 * the page from ever going quiet. A dashboard's KPI figure counted through
 * fetchListTotal left three such requests open on a board whose source app
 * was missing.
 */

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fetchFirstRecord, fetchListTotal, fetchListTotals } from '../../src/utils/fetchFilterCounts.js'

/**
 * A failed answer whose body records whether it was cancelled.
 *
 * @param {number} status The status.
 * @return {object}
 */
function failedResponse(status) {
	const body = { cancel: jest.fn(() => Promise.resolve()) }
	return { ok: false, status, statusText: 'Not Found', bodyUsed: false, body, json: jest.fn() }
}

describe('fetch answers the library does not read are released', () => {
	const realFetch = global.fetch

	afterEach(() => {
		global.fetch = realFetch
	})

	it('fetchListTotal cancels the body of a failed count', async () => {
		const response = failedResponse(404)
		global.fetch = jest.fn(() => Promise.resolve(response))
		await expect(fetchListTotal('dossiq', 'case', { assignee: 'sanne' })).rejects.toThrow('list returned 404')
		expect(response.body.cancel).toHaveBeenCalledTimes(1)
		expect(response.json).not.toHaveBeenCalled()
	})

	it('fetchFirstRecord cancels the body of a failed list read', async () => {
		const response = failedResponse(404)
		global.fetch = jest.fn(() => Promise.resolve(response))
		await expect(fetchFirstRecord('shillinq', 'breach', { supplier: 's-1' }, { field: 'date' })).rejects.toThrow('list returned 404')
		expect(response.body.cancel).toHaveBeenCalledTimes(1)
		expect(response.json).not.toHaveBeenCalled()
	})

	it('a failed batch count is released before each list is counted on its own', async () => {
		const batch = failedResponse(500)
		const lists = [failedResponse(404), failedResponse(404)]
		global.fetch = jest.fn()
			.mockImplementationOnce(() => Promise.resolve(batch))
			.mockImplementationOnce(() => Promise.resolve(lists[0]))
			.mockImplementationOnce(() => Promise.resolve(lists[1]))
		await fetchListTotals([
			{ register: 'dossiq', schema: 'case', filter: {} },
			{ register: 'pipelinq', schema: 'ticket', filter: {} },
		]).catch(() => null)
		expect(batch.body.cancel).toHaveBeenCalledTimes(1)
		for (const list of lists) {
			expect(list.body.cancel).toHaveBeenCalledTimes(1)
		}
	})

	it('no early exit on !response.ok in src leaves a fetch body unread', () => {
		const root = join(__dirname, '..', '..', 'src')
		const files = []
		const walk = (dir) => {
			for (const name of readdirSync(dir)) {
				const path = join(dir, name)
				if (statSync(path).isDirectory()) {
					walk(path)
				} else if (/\.(js|vue)$/.test(name) && name !== 'discardResponseBody.js') {
					files.push(path)
				}
			}
		}
		walk(root)
		const unreleased = []
		for (const file of files) {
			const lines = readFileSync(file, 'utf8').split('\n')
			lines.forEach((line, index) => {
				const match = /^(\s*)if \(!(\w+)\.ok\) \{\s*$/.exec(line)
				if (!match) {
					return
				}
				const [, indent, name] = match
				const before = lines.slice(Math.max(0, index - 40), index).join('\n')
				// Only answers of fetch itself (or the library's tracked fetch).
				if (!new RegExp(`\\b${name}\\s*=\\s*await\\s+(fetch|trackedFetch)\\(|\\.then\\(\\(${name}\\)\\s*=>`).test(before)) {
					return
				}
				if (new RegExp(`\\b${name}\\.(json|text|blob|arrayBuffer)\\(`).test(lines.slice(Math.max(0, index - 12), index).join('\n'))) {
					return
				}
				let end = index + 1
				while (end < lines.length && !lines[end].startsWith(`${indent}}`)) {
					end++
				}
				const block = lines.slice(index + 1, end).join('\n')
				if (!new RegExp(`discardResponseBody\\(${name}\\)|\\b${name}\\.(json|text|blob|arrayBuffer)\\(|parseResponseError\\(\\s*${name}\\b`).test(block)) {
					unreleased.push(`${relative(root, file)}:${index + 1}`)
				}
			})
		}
		expect(unreleased).toEqual([])
	})
})
