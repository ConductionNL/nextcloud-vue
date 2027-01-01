/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A dashboard description can name the instance's school: the `{school}`
 * token is filled from `config.descriptionSchool` when its schema holds
 * exactly one object.
 */
import { mount } from '@vue/test-utils'
import CnDashboardPage from '@/components/CnDashboardPage/CnDashboardPage.vue'
import { fetchSharedResponse } from '@/composables/useEndpointSource.js'
jest.mock('gridstack', () => ({ GridStack: { init: jest.fn() } }), { virtual: true })
jest.mock('gridstack/dist/gridstack.min.css', () => ({}), { virtual: true })
jest.mock('@/composables/useEndpointSource.js', () => ({
	...jest.requireActual('@/composables/useEndpointSource.js'),
	fetchSharedResponse: jest.fn(),
}))

const stubs = {
	CnDashboardGrid: { template: '<div />', props: ['layout'] },
	CnWidgetWrapper: { template: '<div />' },
	NcButton: { template: '<button><slot /></button>' },
	NcEmptyContent: { template: '<div />' },
	NcLoadingIcon: { template: '<div />' },
}

const props = {
	title: 'Today',
	widgets: [],
	layout: [],
	descriptionByRole: { hr: 'HR employee · all locations of {school}' },
	descriptionSchool: { register: 'learniq', schema: 'school', without: { hr: 'HR employee · all locations' } },
}

/**
 * Mount a page for an HR reader whose school read answers `answer`.
 *
 * @param {Function} answer What the school read does.
 * @param {object} extra Props that replace the defaults.
 * @return {Promise<object>} The wrapper, once the read settled.
 */
async function mountWith(answer, extra = {}) {
	fetchSharedResponse.mockImplementation(answer)
	const wrapper = mount(CnDashboardPage, {
		propsData: { ...props, ...extra },
		provide: { cnManifest: { runtime: { user: { primaryRole: 'hr' } } } },
		stubs,
	})
	await new Promise((resolve) => setTimeout(resolve, 0))
	return wrapper
}

describe('CnDashboardPage: the {school} token', () => {
	beforeEach(() => fetchSharedResponse.mockReset())

	it('is replaced by the name of the one school', async () => {
		const wrapper = await mountWith(async () => ({ results: [{ name: 'De Rijn' }] }))
		expect(wrapper.vm.subtitleText).toBe('HR employee · all locations of De Rijn')
		expect(fetchSharedResponse.mock.calls[0][0].url).toBe('/apps/openregister/api/objects/learniq/school')
	})

	it('shows the line without the school when there are several', async () => {
		const wrapper = await mountWith(async () => ({ results: [{ name: 'A' }, { name: 'B' }] }))
		expect(wrapper.vm.subtitleText).toBe('HR employee · all locations')
	})

	it('shows the line without the school when there is none', async () => {
		const wrapper = await mountWith(async () => ({ results: [] }))
		expect(wrapper.vm.subtitleText).toBe('HR employee · all locations')
	})

	it('shows the line without the school when the read fails', async () => {
		const wrapper = await mountWith(async () => {
			throw new Error('offline')
		})
		expect(wrapper.vm.subtitleText).toBe('HR employee · all locations')
	})

	it('drops the token and the space before it when the role has no plain line', async () => {
		const wrapper = await mountWith(async () => ({ results: [] }), {
			descriptionSchool: { register: 'learniq', schema: 'school' },
		})
		expect(wrapper.vm.subtitleText).toBe('HR employee · all locations of')
	})

	it('reads nothing and behaves as before without descriptionSchool', async () => {
		const wrapper = await mountWith(async () => ({ results: [] }), { descriptionSchool: null, descriptionByRole: { hr: 'HR employee' } })
		expect(wrapper.vm.subtitleText).toBe('HR employee')
		expect(fetchSharedResponse).not.toHaveBeenCalled()
	})
})
