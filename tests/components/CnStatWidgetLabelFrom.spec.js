/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `labelFrom` names a tile from its payload (board DqTenant: the billing tile
 * reads "Oktober", the month it shows), with `label` standing until the
 * payload is read and when the path holds no text.
 *
 * @spec openspec/specs/tile-widget/spec.md
 */

import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import CnStatWidget from '@/components/CnStatWidget/CnStatWidget.vue'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: jest.fn((p) => `/nc${p}`) }))

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

/**
 * @param {string} url A url of its own, so no two tiles share a cached read.
 * @param {object} extra Content beside the label and the source.
 * @return {object} The wrapper.
 */
function tile(url, extra = {}) {
	return mount(CnStatWidget, {
		propsData: { content: { label: 'Latest month', valueField: 'month.amount', endpointSource: { url }, ...extra } },
		stubs: { NcLoadingIcon: { template: '<span />' } },
		global: { provide: { cnWorkspaceContext: {} } },
	})
}

/**
 * @param {object} w The wrapper.
 * @return {string} The label as shown.
 */
const label = (w) => w.find('.cn-kpi-card__title-text').text()

describe('CnStatWidget: a label taken from the payload', () => {
	it('names the tile from the payload once read', async () => {
		axios.get.mockResolvedValue({ data: { month: { amount: 450, label: 'Oktober' } } })
		const w = tile('/apps/x/label-from-read', { labelFrom: 'month.label' })
		await flush()
		expect(label(w)).toBe('Oktober')
	})

	it('keeps the fixed label while the payload is not read', () => {
		axios.get.mockReturnValue(new Promise(() => {}))
		const w = tile('/apps/x/label-from-pending', { labelFrom: 'month.label' })
		expect(label(w)).toBe('Latest month')
	})

	it('keeps the fixed label when the path holds no text', async () => {
		axios.get.mockResolvedValue({ data: { month: { amount: 0, label: '' } } })
		const w = tile('/apps/x/label-from-empty', { labelFrom: 'month.label' })
		await flush()
		expect(label(w)).toBe('Latest month')
	})

	it('changes nothing for a tile without it', async () => {
		axios.get.mockResolvedValue({ data: { month: { amount: 450, label: 'Oktober' } } })
		const w = tile('/apps/x/label-from-none')
		await flush()
		expect(label(w)).toBe('Latest month')
	})
})
