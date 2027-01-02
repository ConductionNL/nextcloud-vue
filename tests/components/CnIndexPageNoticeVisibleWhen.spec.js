/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An index page notice (`notice.visibleWhen`) and its Add button
 * (`addVisibleWhen`) show only for readers the condition holds for.
 *
 * @spec openspec/changes/index-conditional-notice/specs/index-page/spec.md
 */
const mockEvaluate = jest.fn()
jest.mock('../../src/utils/visibleWhen.js', () => {
	const actual = jest.requireActual('../../src/utils/visibleWhen.js')
	return { ...actual, evaluateVisibleWhen: (...a) => mockEvaluate(...a) }
})

const { flushPromises, shallowMount } = require('@vue/test-utils')
const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default

const NOT_ADMIN = { endpoint: '/apps/x/api/me', field: 'isAdmin', op: 'eq', value: false }
const NOTICE = { text: 'This page is read-only.', visibleWhen: NOT_ADMIN }

describe('CnIndexPage notice visibleWhen', () => {
	beforeEach(() => mockEvaluate.mockReset())

	it('shows the notice once the condition holds for the reader', async () => {
		mockEvaluate.mockResolvedValue(true)
		const w = shallowMount(CnIndexPage, { props: { objects: [], notice: NOTICE } })
		await flushPromises()
		expect(w.vm.noticeShown).toBe(true)
		expect(mockEvaluate.mock.calls[0][0]).toEqual(NOT_ADMIN)
	})

	it('hides the notice from a reader the condition does not hold for', async () => {
		mockEvaluate.mockResolvedValue(false)
		const w = shallowMount(CnIndexPage, { props: { objects: [], notice: NOTICE } })
		await flushPromises()
		expect(w.vm.noticeShown).toBe(false)
	})

	it('keeps the notice hidden while the answer is pending and when the request fails', async () => {
		mockEvaluate.mockReturnValueOnce(new Promise(() => {}))
		const pending = shallowMount(CnIndexPage, { props: { objects: [], notice: NOTICE } })
		await flushPromises()
		expect(pending.vm.noticeShown).toBe(false)
		mockEvaluate.mockRejectedValueOnce(new Error('500'))
		const failed = shallowMount(CnIndexPage, { props: { objects: [], notice: NOTICE } })
		await flushPromises()
		expect(failed.vm.noticeShown).toBe(false)
	})

	it('shows a notice without a condition at once', () => {
		const w = shallowMount(CnIndexPage, { props: { objects: [], notice: { text: 'Hello' } } })
		expect(w.vm.noticeShown).toBe(true)
		expect(mockEvaluate).not.toHaveBeenCalled()
	})
})

describe('CnIndexPage addVisibleWhen', () => {
	beforeEach(() => mockEvaluate.mockReset())

	it('shows the Add button only when the condition holds', async () => {
		mockEvaluate.mockResolvedValue(false)
		const no = shallowMount(CnIndexPage, { props: { objects: [], addVisibleWhen: { readerGroups: ['admin'] } } })
		await flushPromises()
		expect(no.vm.effectiveShowAdd).toBe(false)
		mockEvaluate.mockResolvedValue(true)
		const yes = shallowMount(CnIndexPage, { props: { objects: [], addVisibleWhen: { readerGroups: ['admin'] } } })
		await flushPromises()
		expect(yes.vm.effectiveShowAdd).toBe(true)
	})

	it('leaves the Add button alone without a condition', () => {
		const w = shallowMount(CnIndexPage, { props: { objects: [] } })
		expect(w.vm.effectiveShowAdd).toBe(true)
	})
})
