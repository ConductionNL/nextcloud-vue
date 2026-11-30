/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * An endpoint that answers an object of label: value pairs (`entries: true`),
 * such as pipelinq's channel distribution `{ telefoon: 1203, email: 487 }`,
 * draws one category per key (board DqRapportages "Contact volume per
 * channel").
 *
 * @spec openspec/changes/reports-page-widgets-section/specs/reports-page/spec.md#requirement-a-chart-reads-an-object-of-label-value-pairs
 */
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn() },
}))
jest.mock('@nextcloud/router', () => ({
	__esModule: true,
	generateUrl: jest.fn((p) => `/nc${p}`),
}))

import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import CnChartWidget from '../../src/components/CnChartWidget/CnChartWidget.vue'
import { invalidateEndpointSourceCache } from '../../src/composables/useEndpointSource.js'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

function rowsOf(w) {
	return w.findAll('[data-testid="cn-chart-widget-bar-row"]').map((row) => [
		row.find('.cn-chart-widget__bar-label').text(),
		row.find('.cn-chart-widget__bar-value').text(),
	])
}

describe('CnChartWidget entries', () => {
	beforeEach(() => {
		invalidateEndpointSourceCache()
		axios.get.mockReset()
	})

	it('draws one bar per key of an object answer, named through entryLabels', async () => {
		axios.get.mockResolvedValue({ data: { distribution: { telefoon: 1203, email: 487, onbekend: 3 } } })
		const w = mount(CnChartWidget, {
			props: {
				type: 'bar-list',
				endpointSource: { url: '/apps/pipelinq/api/rapportage/channels', responsePath: 'distribution', entries: true, entriesName: 'Contacts', entryLabels: { telefoon: 'Phone', email: 'Email' } },
			},
			global: { provide: { cnWorkspaceContext: {} } },
		})
		await flush()
		await flush()
		expect(rowsOf(w)).toEqual([['Phone', '1,203'], ['Email', '487'], ['onbekend', '3']])
	})

	it('draws nothing from an answer that is not an object', async () => {
		axios.get.mockResolvedValue({ data: { distribution: [] } })
		const w = mount(CnChartWidget, {
			props: { type: 'bar-list', endpointSource: { url: '/apps/pipelinq/api/rapportage/channels', responsePath: 'distribution', entries: true } },
			global: { provide: { cnWorkspaceContext: {} } },
		})
		await flush()
		await flush()
		expect(rowsOf(w)).toEqual([])
	})
})
