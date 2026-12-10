/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * OpenRegister answers SQL's NULL for a sum over no rows. A sum tile reads
 * that as 0 (board PqProduct: "Waarde op deals € 0" for a product on no
 * deal); an average of nothing stays empty, and so does a failed read.
 *
 * @spec openspec/specs/stat-widget/spec.md
 */
import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import CnStatWidget from '../../src/components/CnStatWidget/CnStatWidget.vue'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: jest.fn((p, params = {}) => `/nc${p.replace(/\{(\w+)\}/g, (m, k) => params[k])}`) }))

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const stubs = { NcLoadingIcon: { name: 'NcLoadingIcon', template: '<span class="loading" />' } }

async function mountTile(metric, answer) {
	axios.get.mockImplementation(async () => {
		if (answer instanceof Error) {
			throw answer
		}
		return { data: { value: answer } }
	})
	const content = { label: 'Value on deals', source: { register: 'pipelinq', schema: 'leadProduct', metric, field: 'total', filter: { product: 'p-1' } } }
	const wrapper = mount(CnStatWidget, { propsData: { content }, stubs, provide: { cnWorkspaceContext: {} } })
	await flush()
	await flush()
	await flush()
	return wrapper
}

describe('CnStatWidget: the sum of nothing', () => {
	beforeEach(() => jest.clearAllMocks())

	it('reads a null sum as 0', async () => {
		const w = await mountTile('sum', null)
		expect(w.vm.value).toBe(0)
	})

	it('keeps a sum that has a value', async () => {
		const w = await mountTile('sum', 72000)
		expect(w.vm.value).toBe(72000)
	})

	it('leaves an average of nothing empty', async () => {
		const w = await mountTile('avg', null)
		expect(w.vm.value).toBeNull()
	})

	it('does not show 0 when the sum cannot be read', async () => {
		const w = await mountTile('sum', new Error('boom'))
		expect(w.vm.value).not.toBe(0)
	})
})
