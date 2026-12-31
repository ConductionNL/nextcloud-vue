/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A related-records widget with `inlineCreate` shows a row that creates a
 * record linked to the page record, and reloads the related records after.
 *
 * @spec openspec/changes/computed-fields-and-buckets/specs/computed-fields/spec.md#requirement-the-related-records-widget-can-create-inline
 */
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(() => Promise.reject(new Error('404'))), request: jest.fn() } }))
jest.mock('@nextcloud/event-bus', () => ({ emit: jest.fn(), subscribe: jest.fn(), unsubscribe: jest.fn() }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (tpl, params = {}) => tpl.replace(/\{(\w+)\}/g, (_, k) => params[k] ?? `{${k}}`) }))

import { mount } from '@vue/test-utils'
import CnRelatedObjectsWidget from '../../src/components/CnRelatedObjectsWidget/CnRelatedObjectsWidget.vue'
import { integrations } from '../../src/integrations/registry.js'

const stubs = {
	CnWidgetWrapper: { template: '<div class="cn-widget-wrapper-stub"><slot /><slot name="footer" /></div>' },
	CnIcon: true,
	NcButton: { template: '<button v-bind="$attrs"><slot /></button>' },
	RouterLink: { props: ['to'], template: '<a><slot /></a>' },
}

const SELF = { id: 'proj-1', '@self': { register: 'planninq', schema: 'project', id: 'proj-1' } }

const INLINE = {
	register: 'planninq',
	schema: 'task',
	linkField: 'project',
	fields: [{ key: 'title', label: 'Title', required: true }, { key: 'owner', label: 'Owner' }],
}

/**
 * Mount the widget and let its reads settle.
 *
 * @param {object} props Extra props.
 * @param {boolean} [postOk] Whether the create request succeeds.
 * @return {Promise<object>} The wrapper.
 */
async function mountWidget(props, postOk = true) {
	global.fetch = jest.fn((url, init) => Promise.resolve({
		ok: init && init.method === 'POST' ? postOk : true,
		status: postOk ? 200 : 500,
		json: () => Promise.resolve({ results: [], total: 0 }),
	}))
	const w = mount(CnRelatedObjectsWidget, { props: { objectData: SELF, ...props }, global: { stubs, mocks: { $router: { push: jest.fn() } } } })
	for (let i = 0; i < 8; i++) {
		await new Promise((resolve) => setTimeout(resolve, 0))
	}
	return w
}

/**
 * The create requests the widget sent.
 *
 * @return {Array<Array>} The fetch calls that POST to the task collection.
 */
function posts() {
	return global.fetch.mock.calls.filter(([, init]) => init && init.method === 'POST')
}

beforeEach(() => {
	integrations.__resetForTests()
})

afterEach(() => {
	delete global.fetch
})

describe('CnRelatedObjectsWidget: inlineCreate', () => {
	it('shows no row without the prop', async () => {
		const w = await mountWidget({})
		expect(w.find('[data-testid="cn-related-inline-create"]').exists()).toBe(false)
	})

	it('shows one input per field', async () => {
		const w = await mountWidget({ inlineCreate: INLINE })
		expect(w.findAll('[data-testid="cn-related-inline-create"] input')).toHaveLength(2)
	})

	it('posts the typed values with the link to the page record, then emits and reloads', async () => {
		const w = await mountWidget({ inlineCreate: INLINE })
		const inputs = w.findAll('[data-testid="cn-related-inline-create"] input')
		await inputs[0].setValue('  Write the report ')
		await w.find('[data-testid="cn-related-inline-create"]').trigger('submit')
		for (let i = 0; i < 4; i++) {
			await new Promise((resolve) => setTimeout(resolve, 0))
		}
		const sent = posts()
		expect(sent).toHaveLength(1)
		expect(String(sent[0][0])).toContain('/apps/openregister/api/objects/planninq/task')
		expect(JSON.parse(sent[0][1].body)).toEqual({ title: 'Write the report', project: 'proj-1' })
		expect(w.emitted('inline-created')[0][0]).toEqual({ title: 'Write the report', project: 'proj-1' })
	})

	it('sends nothing while a required field is empty', async () => {
		const w = await mountWidget({ inlineCreate: INLINE })
		await w.find('[data-testid="cn-related-inline-create"]').trigger('submit')
		expect(posts()).toHaveLength(0)
		expect(w.find('.cn-related-objects-widget__add-error').exists()).toBe(true)
	})

	it('shows an error and emits nothing when the create fails', async () => {
		const w = await mountWidget({ inlineCreate: INLINE }, false)
		await w.findAll('[data-testid="cn-related-inline-create"] input')[0].setValue('Task')
		await w.find('[data-testid="cn-related-inline-create"]').trigger('submit')
		for (let i = 0; i < 4; i++) {
			await new Promise((resolve) => setTimeout(resolve, 0))
		}
		expect(w.emitted('inline-created')).toBeUndefined()
		expect(w.find('.cn-related-objects-widget__add-error').exists()).toBe(true)
	})
})
