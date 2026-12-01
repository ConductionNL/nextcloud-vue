/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A whole-row read made outside the store (a detail page's single-object GET)
 * is announced while it runs and its row remembered, so a label lookup of the
 * same object waits for it instead of asking the server again.
 *
 * @spec openspec/changes/detail-ref-label-from-row/specs/object-store/spec.md#requirement-a-label-lookup-reuses-a-whole-row-read-in-flight
 */
import { createPinia, setActivePinia } from 'pinia'
import { createRefLabelResolver } from '../../src/composables/useRefLabels.js'
import { createObjectStore } from '../../src/store/useObjectStore.js'
import { fetchVisibilityRows, visibilityContextRefs } from '../../src/utils/detailWidgetVisibility.js'
import { forgetRelatedReads } from '../../src/utils/readRelatedOnce.js'

const mockFetchJson = jest.fn()
jest.mock('../../src/utils/cnFetch.js', () => ({
	__esModule: true,
	cnFetchJson: (...a) => mockFetchJson(...a),
}))

const CASE_TYPE = { id: 'ct-1', '@self': { id: 'ct-1' }, title: 'Omgevingsvergunning', category: 'Fysiek' }

/**
 * A store with the caseType type registered.
 *
 * @return {object} The store.
 */
function store() {
	const s = createObjectStore('track-rows')()
	s.registerObjectType('caseType', 'dossiq', 'caseType')
	return s
}

describe('useObjectStore.trackWholeRowRead', () => {
	beforeEach(() => {
		setActivePinia(createPinia())
		global.fetch = jest.fn()
		mockFetchJson.mockReset()
		forgetRelatedReads()
	})

	afterEach(() => {
		delete global.fetch
	})

	it('remembers the row once the read answers, and answers what the read answers', async () => {
		const s = store()
		expect(await s.trackWholeRowRead(Promise.resolve(CASE_TYPE))).toEqual(CASE_TYPE)
		await s.knownRowsSettled()
		expect(s.knownRow('ct-1')).toEqual(CASE_TYPE)
	})

	it('makes a lookup wait for it while it runs', async () => {
		const s = store()
		let answer
		s.trackWholeRowRead(new Promise((resolve) => {
			answer = resolve
		}))
		let settled = false
		s.knownRowsSettled().then(() => {
			settled = true
		})
		await Promise.resolve()
		expect(settled).toBe(false)
		answer([CASE_TYPE])
		await new Promise((resolve) => setTimeout(resolve, 0))
		expect(settled).toBe(true)
		expect(s.knownRow('ct-1')).toEqual(CASE_TYPE)
	})

	it('a failed read is forgotten and remembers nothing', async () => {
		const s = store()
		const read = s.trackWholeRowRead(Promise.reject(new Error('404')))
		expect(await s.knownRowsSettled()).toBe(true)
		await expect(read).rejects.toThrow('404')
		expect(s.knownRow('ct-1')).toBeNull()
		expect(await s.knownRowsSettled()).toBe(false)
	})

	it('a detail page\'s visibility read answers the label lookup of the same record: one request, not two', async () => {
		const s = store()
		let answer
		mockFetchJson.mockReturnValue(new Promise((resolve) => {
			answer = resolve
		}))
		const refs = visibilityContextRefs({ caseType: { field: 'caseType', register: 'dossiq', schema: 'caseType' } }, { caseType: 'ct-1' })
		const rows = fetchVisibilityRows(refs, new Map(), (read) => s.trackWholeRowRead(read))
		const label = createRefLabelResolver(() => s).resolve('dossiq', 'caseType', ['ct-1'], 'title')
		await Promise.resolve()
		answer(CASE_TYPE)
		expect(await label).toEqual({ 'ct-1': 'Omgevingsvergunning' })
		expect((await rows).caseType).toEqual(CASE_TYPE)
		expect(mockFetchJson).toHaveBeenCalledTimes(1)
		expect(global.fetch).not.toHaveBeenCalled()
	})
})
