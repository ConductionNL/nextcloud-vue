/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `layout: "full"`: the canvas fills the page and floats (CnFlowDetail
 * `floating`), there is no palette column and no panel toggle, the inspector
 * appears only while something is open, Check and Test move into the More
 * menu, the switch sits next to the title, and an issued webhook key is shown
 * in its trigger's panel.
 *
 * @spec openspec/changes/flow-full-canvas/specs/flow-board/spec.md
 */
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(() => Promise.resolve({ data: { flows: [{ name: 'Confirm receipt' }] } })), post: jest.fn() },
}))
jest.mock('../../src/utils/downloadJson.js', () => ({ downloadJson: jest.fn() }))

const { mount } = require('@vue/test-utils')
const CnFlowBoard = require('../../src/components/CnFlowsPage/CnFlowBoard.vue').default
const { downloadJson } = require('../../src/utils/downloadJson.js')

const DetailStub = {
	name: 'CnFlowDetail',
	props: { id: String, floating: Boolean, addStep: Boolean },
	template: '<div class="detail"><slot name="toolbar-end" /></div>',
}
const stubs = { CnFlowDetail: DetailStub, CnFlowSidebar: true, CnFlowSharePanel: { name: 'CnFlowSharePanel', template: '<div class="share" />' }, CnBuildiqEditButton: true, CnFlowRunSummary: true, NcNoteCard: { template: '<div class="note"><slot /></div>' } }

const FLOW = { id: 'f1', name: 'Confirm receipt', enabled: true, nodes: [{ id: 'hook', type: 'openregister.trigger-webhook', name: 'Webhook', config: {} }, { id: 'n2', type: 'openregister.write', name: 'Post', config: {} }], edges: [] }

/**
 * @param {object} props Extra props.
 * @return {Promise<object>} The wrapper.
 */
async function mountFull(props = {}) {
	const w = mount(CnFlowBoard, { props: { id: 'f1', layout: 'full', palette: 'column', ...props }, global: { stubs } })
	Object.assign(w.vm.store, { nodeCatalog: [], flow: JSON.parse(JSON.stringify(FLOW)) })
	await w.vm.$nextTick()
	return w
}

const inspector = (w) => w.find('[data-testid="flow-board-inspector"]')

describe('CnFlowBoard — layout full', () => {
	it('lays the page out as a full, floating canvas', async () => {
		const w = await mountFull()

		expect(w.classes()).toEqual(expect.arrayContaining(['cn-flow-board--full', 'cn-flow-board--canvas']))
		expect(w.findComponent({ name: 'CnFlowDetail' }).props('floating')).toBe(true)
	})

	it('draws no palette column and no panel toggle', async () => {
		const w = await mountFull()

		expect(w.find('[data-testid="flow-board-palette"]').exists()).toBe(false)
		expect(w.find('[data-testid="flow-board-panel-toggle"]').exists()).toBe(false)
	})

	it('shows the inspector only while a step is selected', async () => {
		const w = await mountFull()
		expect(inspector(w).exists()).toBe(false)

		w.vm.store.selectedNodeId = 'n2'
		await w.vm.$nextTick()
		expect(inspector(w).exists()).toBe(true)

		w.vm.closePanel()
		await w.vm.$nextTick()
		expect(inspector(w).exists()).toBe(false)
	})

	it('moves Check and Test out of the header and puts the switch next to the title', async () => {
		const w = await mountFull()

		expect(w.find('[data-testid="flow-board-check"]').exists()).toBe(false)
		expect(w.find('[data-testid="flow-board-test"]').exists()).toBe(false)
		expect(w.find('.cn-flow-board__heading [data-testid="flow-board-enabled-switch"]').exists()).toBe(true)
		expect(w.find('.cn-flow-board__actions [data-testid="flow-board-enabled-switch"]').exists()).toBe(false)
	})

	it('keeps the card layout as it was', async () => {
		const w = await mountFull({ layout: 'cards' })

		expect(w.findComponent({ name: 'CnFlowDetail' }).props('floating')).toBe(false)
		expect(w.find('[data-testid="flow-board-check"]').exists()).toBe(true)
		expect(w.find('.cn-flow-board__actions [data-testid="flow-board-enabled-switch"]').exists()).toBe(true)
	})

	it('opens the share panel in the inspector', async () => {
		const w = await mountFull()

		w.vm.openShare()
		await w.vm.$nextTick()

		expect(inspector(w).find('.share').exists()).toBe(true)
	})

	it('shows an issued webhook key in its trigger\'s panel, not over the page', async () => {
		const w = await mountFull()

		w.vm.store.issuedWebhookSecrets = { hook: { address: 'https://x/hook', secret: 's3cr3t' } }
		await w.vm.$nextTick()
		await w.vm.$nextTick()

		expect(w.vm.store.selectedNodeId).toBe('hook')
		expect(inspector(w).find('[data-testid="flow-board-webhook-secret"]').text()).toBe('s3cr3t')
		expect(w.findAll('[data-testid="flow-board-webhook-secrets"]')).toHaveLength(1)
	})

	it('downloads the export API\'s document', async () => {
		const w = await mountFull()

		await w.vm.exportJson()

		expect(downloadJson).toHaveBeenCalledWith({ flows: [{ name: 'Confirm receipt' }] }, expect.any(String))
		expect(w.vm.exporting).toBe(false)
	})
})
