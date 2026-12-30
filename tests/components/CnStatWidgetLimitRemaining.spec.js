/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `limitStyle: "remaining"` draws what is left of the limit ("32 / 8": hours
 * booked this week over hours still to book), and a static `limit` is the
 * fallback of a `limitSource` that counts nothing.
 *
 * @spec openspec/changes/stat-limit-remaining/specs/stat-widget/spec.md#requirement-a-stat-tile-can-show-what-is-left-of-its-limit
 */
import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import CnStatWidget from '../../src/components/CnStatWidget/CnStatWidget.vue'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: jest.fn((p, params = {}) => `/nc${p.replace(/\{(\w+)\}/g, (m, k) => params[k])}`) }))

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const stubs = { NcLoadingIcon: { name: 'NcLoadingIcon', template: '<span class="loading" />' } }

const base = {
	label: 'Booked this week',
	source: { register: 'humaniq', schema: 'TimeEntry', metric: 'sum', field: 'hours', filter: { userId: 'u1' } },
	limitSource: { schema: 'EmploymentContract', metric: 'sum', field: 'hoursPerWeek', filter: { userId: 'u1' } },
	limitStyle: 'remaining',
}

async function mountTile(content, { booked = 32, contract = 40 } = {}) {
	axios.get.mockImplementation(async (url) => {
		if (url.includes('/EmploymentContract/')) {
			if (contract instanceof Error) {
				throw contract
			}
			return { data: { value: contract } }
		}
		return { data: { value: booked } }
	})
	const wrapper = mount(CnStatWidget, { propsData: { content }, stubs, provide: { cnWorkspaceContext: {} } })
	await flush()
	await flush()
	await flush()
	return wrapper
}

const limitText = (w) => w.find('[data-testid="cn-stat-widget-limit"]')

describe('CnStatWidget: what is left of the limit', () => {
	beforeEach(() => jest.clearAllMocks())

	it('draws "32 / 8" and no capacity tint', async () => {
		const w = await mountTile(base)
		expect(w.find('.cn-stat-widget__value').text()).toBe('32')
		expect(limitText(w).text()).toBe('/ 8')
		expect(w.vm.atLimit).toBe(false)
	})

	it('never goes below 0', async () => {
		const w = await mountTile(base, { booked: 44 })
		expect(limitText(w).text()).toBe('/ 0')
		expect(w.vm.atLimit).toBe(false)
	})

	it('falls back to the static limit when the count is 0', async () => {
		const w = await mountTile({ ...base, limit: 40 }, { contract: 0 })
		expect(limitText(w).text()).toBe('/ 8')
	})

	it('falls back to the static limit when the count fails', async () => {
		const w = await mountTile({ ...base, limit: 36 }, { contract: new Error('boom') })
		expect(limitText(w).text()).toBe('/ 4')
	})

	it('a real count wins over the static limit', async () => {
		const w = await mountTile({ ...base, limit: 40 }, { contract: 24 })
		expect(limitText(w).text()).toBe('/ 0')
	})

	it('without a static limit an empty count leaves the limit out', async () => {
		const w = await mountTile(base, { contract: new Error('boom') })
		expect(limitText(w).exists()).toBe(false)
	})

	it('without limitStyle "remaining" the limit is the whole target', async () => {
		const { limitStyle, ...plain } = base
		const w = await mountTile(plain)
		expect(limitText(w).text()).toBe('/ 40')
	})
})
