/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * An `object-op` header action on a detail page acts on the page's own
 * record: Delete (after its confirm) removes the record and leaves for
 * `onSuccessRoute`; a patch refreshes the page. Before, the surface gave the
 * dispatcher no store, source or row, so a declared Delete did nothing.
 */

import { showError, showSuccess } from '@nextcloud/dialogs'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import CnActionButtons from '../../src/components/CnActionButtons/CnActionButtons.vue'
import { useObjectStore } from '../../src/store/useObjectStore.js'
import { dispatchAction } from '../../src/utils/actionsDispatcher.js'

jest.mock('../../src/utils/actionsDispatcher.js', () => {
	const actual = jest.requireActual('../../src/utils/actionsDispatcher.js')
	return {
		...actual,
		__esModule: true,
		dispatchAction: jest.fn(() => Promise.resolve(true)),
	}
})
jest.mock('../../src/utils/visibleWhen.js', () => ({
	__esModule: true,
	evaluateVisibleWhen: jest.fn(() => Promise.resolve(true)),
}))
jest.mock('../../src/store/useObjectStore.js', () => ({
	__esModule: true,
	useObjectStore: jest.fn(),
}))
jest.mock('@nextcloud/dialogs', () => ({
	__esModule: true,
	showSuccess: jest.fn(),
	showError: jest.fn(),
}))
jest.mock('@nextcloud/event-bus', () => ({
	__esModule: true,
	emit: jest.fn(),
	subscribe: jest.fn(),
	unsubscribe: jest.fn(),
}))

const store = { saveObject: jest.fn(), deleteObject: jest.fn(), objectTypeRegistry: {} }

const deleteQuote = {
	id: 'delete-quote',
	type: 'object-op',
	op: 'delete',
	label: 'Delete',
	confirm: true,
	onSuccessRoute: 'quotes-index',
}

/**
 * Mount the bar inside a detail page's object context.
 *
 * @param {Array<object>} actions The declared actions.
 * @param {object|null} context The provided cnObjectContext value.
 * @return {object} The wrapper and the router stub.
 */
function mountOnRecord(actions, context = { objectId: 'q-1', object: { id: 'q-1', status: 'draft' }, register: 'pipelinq', schema: 'salesQuote' }) {
	const router = { push: jest.fn(() => Promise.resolve()), back: jest.fn() }
	const wrapper = mount(CnActionButtons, {
		props: { actions, display: 'menu' },
		global: {
			provide: context ? { cnObjectContext: ref(context) } : {},
			mocks: { $router: router },
			stubs: { CnConfirmDialog: { template: '<div />', methods: { setResult() {} } } },
		},
	})
	return { wrapper, router }
}

describe('CnActionButtons object-op on the page record', () => {
	beforeEach(() => {
		dispatchAction.mockReset()
		dispatchAction.mockResolvedValue(true)
		useObjectStore.mockReturnValue(store)
		showError.mockClear()
		showSuccess.mockClear()
	})

	it('hands the dispatcher the store, the record source and the record as row', async () => {
		const { wrapper } = mountOnRecord([deleteQuote])
		await wrapper.vm.runAction(deleteQuote)

		const context = dispatchAction.mock.calls[0][1]
		expect(context.objectStore).toBe(store)
		expect(context.source).toEqual({ register: 'pipelinq', schema: 'salesQuote' })
		expect(context.row).toEqual({ id: 'q-1', status: 'draft' })
	})

	it('leaves for onSuccessRoute after the delete, with a toast', async () => {
		const { wrapper, router } = mountOnRecord([deleteQuote])
		const outcome = await wrapper.vm.runAction(deleteQuote)

		expect(outcome).toEqual({ ok: true })
		expect(router.push).toHaveBeenCalledWith({ name: 'quotes-index', params: {} })
		expect(showSuccess).toHaveBeenCalledWith('Deleted')
	})

	it('goes back when a delete names no onSuccessRoute', async () => {
		const action = { ...deleteQuote, onSuccessRoute: undefined }
		const { wrapper, router } = mountOnRecord([action])
		await wrapper.vm.runAction(action)

		expect(router.back).toHaveBeenCalled()
		expect(router.push).not.toHaveBeenCalled()
	})

	it('stays and reports the error when the store refuses the delete', async () => {
		dispatchAction.mockResolvedValue(false)
		const { wrapper, router } = mountOnRecord([deleteQuote])
		const outcome = await wrapper.vm.runAction(deleteQuote)

		expect(outcome).toEqual({ ok: false })
		expect(showError).toHaveBeenCalledWith('Action failed.')
		expect(router.push).not.toHaveBeenCalled()
		expect(router.back).not.toHaveBeenCalled()
	})

	it('refreshes the page after a patch instead of leaving', async () => {
		const close = { id: 'close', type: 'object-op', op: 'patch', label: 'Close', values: { status: 'closed' } }
		const { wrapper, router } = mountOnRecord([close])
		await wrapper.vm.runAction(close)

		expect(wrapper.emitted('created')).toHaveLength(1)
		expect(router.push).not.toHaveBeenCalled()
	})

	it('adds nothing outside a detail page', async () => {
		const { wrapper } = mountOnRecord([deleteQuote], null)
		await wrapper.vm.runAction(deleteQuote)

		const context = dispatchAction.mock.calls[0][1]
		expect(context.objectStore).toBeUndefined()
		expect(context.row).toBeUndefined()
	})
})
