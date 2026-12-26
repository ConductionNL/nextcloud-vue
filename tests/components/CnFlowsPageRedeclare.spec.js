/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * "Take over declaration" as a bulk action on the flow list: the selected
 * flows go to the server in one call and the answer is shown per flow, taken
 * over or refused with the reason.
 */
import { mount } from '@vue/test-utils'

jest.mock('@nextcloud/auth', () => ({ getCurrentUser: () => ({ uid: 'ruben' }) }))

jest.mock('../../src/composables/useFlowStore.js', () => {
	const s = { flows: [], loading: false, load: jest.fn(), redeclareRunAs: jest.fn() }
	return { useFlowStore: () => s, __store: s }
})

const { __store: store } = require('../../src/composables/useFlowStore.js')
const CnFlowsPage = require('../../src/components/CnFlowsPage/CnFlowsPage.vue').default

const IndexStub = {
	name: 'CnIndexPage',
	props: ['selectable', 'bulkActions', 'showMassCopy', 'showMassDelete'],
	template: '<div class="index-stub"><slot name="header-actions" /></div>',
}
const DialogStub = {
	name: 'CnFlowRedeclareResultDialog',
	props: ['results', 'flows'],
	template: '<div class="result-stub" />',
}

/**
 * @return {object} The mounted list.
 */
function mountList() {
	return mount(CnFlowsPage, {
		propsData: { app: 'openregister' },
		stubs: { CnIndexPage: IndexStub, CnFlowRedeclareResultDialog: DialogStub, NcButton: { template: '<button><slot /></button>' } },
		mocks: { $router: { push: jest.fn() } },
	})
}

describe('CnFlowsPage take over declaration', () => {
	beforeEach(() => {
		store.flows = [
			{ id: 'a', uuid: 'a', name: 'Nightly import' },
			{ id: 'b', uuid: 'b', name: 'Weekly report' },
			{ id: 'c', uuid: 'c', name: 'Hourly sync' },
		]
		store.redeclareRunAs.mockReset()
	})

	it('offers the action on the selection strip, without copy or delete', () => {
		const index = mountList().findComponent(IndexStub)

		expect(index.props('selectable')).toBe(true)
		expect(index.props('showMassCopy')).toBe(false)
		expect(index.props('showMassDelete')).toBe(false)
		expect(index.props('bulkActions').map((action) => action.id)).toEqual(['redeclare-runas'])
	})

	it('sends the selected flows in one call and shows a result per flow', async () => {
		const results = [
			{ flow: 'a', status: 'ok', reason: null, detail: null },
			{ flow: 'b', status: 'ok', reason: null, detail: null },
			{ flow: 'c', status: 'refused', reason: 'no-grant', detail: 'ruben holds no grant to act as svc.' },
		]
		store.redeclareRunAs.mockResolvedValueOnce(results)
		const wrapper = mountList()
		const [action] = wrapper.findComponent(IndexStub).props('bulkActions')

		await action.handler({ actionId: action.id, selectedIds: ['a', 'b', 'c'], count: 3 })
		await wrapper.vm.$nextTick()

		expect(store.redeclareRunAs).toHaveBeenCalledWith(['a', 'b', 'c'], 'ruben')
		const dialog = wrapper.findComponent(DialogStub)
		expect(dialog.exists()).toBe(true)
		expect(dialog.props('results')).toEqual(results)
	})
})
