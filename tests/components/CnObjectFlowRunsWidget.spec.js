/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnObjectFlowRunsWidget: the runs that changed the object, linked when kept,
 * marked when pruned, absent when there are none, and registered under
 * `object-flow-runs`.
 *
 * @spec openspec/specs/object-flow-runs-widget/spec.md#requirement-a-detail-page-lists-the-flow-runs-that-changed-its-object
 */

import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import CnObjectFlowRunsWidget from '../../src/components/CnObjectFlowRunsWidget/CnObjectFlowRunsWidget.vue'
import { getWidgetTypeEntry } from '../../src/components/CnWidgetGrid/dashboardWidgetRegistry.js'

import '../../src/components/CnObjectFlowRunsWidget/dashboardRegistration.js'

jest.mock('@nextcloud/l10n', () => ({
	translate: (app, text, vars = {}) => text.replace(/{(\w+)}/g, (m, key) => (key in vars ? vars[key] : m)),
	getCanonicalLocale: () => 'en-GB',
}))
jest.mock('@nextcloud/router', () => ({
	generateUrl: (path) => `/index.php${path}`,
}))
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn() },
}))

const AUDIT_URL = '/index.php/apps/openregister/api/objects/reg/sch/obj-1/audit-trails?limit=500&_sort[created]=DESC'

/**
 * Answer the API the way a server would for the given audit rows, runs and flows.
 *
 * @param {Array<object>} rows The object's audit rows.
 * @param {object} runs Run records by uuid; a missing one answers 404.
 * @param {object} flows Flow records by id.
 * @return {void}
 */
function serve(rows, runs = {}, flows = {}) {
	axios.get.mockImplementation(async (url) => {
		if (url === AUDIT_URL) {
			return { data: { results: rows } }
		}
		const run = url.match(/flow-runs\/(.+)$/)
		if (run && runs[run[1]]) {
			return { data: runs[run[1]] }
		}
		const flow = url.match(/flows\/(.+)$/)
		if (flow && flows[flow[1]]) {
			return { data: flows[flow[1]] }
		}
		throw new Error('404')
	})
}

/**
 * Mount the section inside a detail page's section context.
 *
 * @return {Promise<object>} The wrapper, after its reads settled.
 */
async function mountSection() {
	const wrapper = mount(CnObjectFlowRunsWidget, {
		global: {
			provide: { cnSectionContext: ref({ objectId: 'obj-1', register: 'reg', schema: 'sch' }) },
			stubs: { CnStatusBadge: { props: ['label', 'variant'], template: '<span class="badge">{{ label }}</span>' } },
		},
	})
	await flushPromises()
	return wrapper
}

describe('CnObjectFlowRunsWidget', () => {
	beforeEach(() => {
		axios.get.mockReset()
	})

	it('lists the runs newest first with flow, status, step and time, linking to the run', async () => {
		serve(
			[
				{ flowRun: 'aaaaaaaa-old', flowNode: 'create', flowStep: 1, created: '2026-11-01T10:00:00Z' },
				{ flowRun: 'bbbbbbbb-new', flowNode: 'update', flowStep: 2, created: '2026-11-03T10:00:00Z' },
			],
			{
				'aaaaaaaa-old': { flowId: '7', status: 'completed' },
				'bbbbbbbb-new': { flowId: '7', status: 'failed' },
			},
			{ 7: { name: 'Jira sync' } },
		)

		const wrapper = await mountSection()
		const items = wrapper.findAll('li')

		expect(wrapper.find('[data-testid="cn-object-flow-runs"]').exists()).toBe(true)
		expect(items).toHaveLength(2)
		const link = items[0].find('[data-testid="cn-object-flow-run-link"]')
		expect(link.attributes('href')).toBe('/index.php/apps/openregister/flow-runs/bbbbbbbb-new')
		expect(link.text()).toBe('Run bbbbbbbb')
		expect(items[0].find('.cn-object-flow-runs__flow').text()).toBe('Jira sync')
		expect(items[0].find('.badge').text()).toBe('Failed')
		expect(items[0].find('.cn-object-flow-runs__nodes').text()).toBe('update')
		expect(items[0].find('.cn-object-flow-runs__when').text()).not.toBe('')
		expect(items[1].find('.badge').text()).toBe('Succeeded')
	})

	it('shows a pruned run with its node and time, without a link', async () => {
		serve([{ flowRun: 'cccccccc-gone', flowNode: 'enrich', flowStep: 1, created: '2026-10-01T10:00:00Z' }])

		const wrapper = await mountSection()
		const item = wrapper.find('li')

		expect(item.find('[data-testid="cn-object-flow-run-link"]').exists()).toBe(false)
		expect(item.text()).toContain('Run cccccccc')
		expect(item.find('[data-testid="cn-object-flow-run-pruned"]').text()).toBe('No longer kept')
		expect(item.find('.cn-object-flow-runs__nodes').text()).toBe('enrich')
		expect(item.find('.cn-object-flow-runs__when').text()).not.toBe('')
	})

	it('renders nothing for an object no flow touched', async () => {
		serve([{ action: 'update', created: '2026-11-01T10:00:00Z' }])

		const wrapper = await mountSection()

		expect(wrapper.find('[data-testid="cn-object-flow-runs"]').exists()).toBe(false)
		expect(wrapper.text()).toBe('')
	})

	it('is registered as the object-flow-runs detail-page widget', () => {
		const entry = getWidgetTypeEntry('object-flow-runs')
		expect(entry).toBeTruthy()
		expect(entry.surfaces).toEqual(['detail-page'])
	})
})
