/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnCompareWidget — two records side by side with what differs marked.
 */
import { mount } from '@vue/test-utils'
import CnCompareWidget from '../../src/components/CnCompareWidget/CnCompareWidget.vue'
import { cnFetchJson } from '../../src/utils/cnFetch.js'
import { compareValues } from '../../src/utils/compareValues.js'

jest.mock('../../src/utils/cnFetch.js', () => ({ cnFetchJson: jest.fn() }))

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('compareValues', () => {
	it('marks lists per item, not as one changed blob', () => {
		const diff = compareValues(['a', 'b'], ['a', 'c'])
		expect(diff.kind).toBe('list')
		expect(diff.children.map((c) => c.diff.kind)).toEqual(['same', 'changed'])
	})

	it('marks objects per key and reports equal ones as same', () => {
		expect(compareValues({ x: 1 }, { x: 1 }).kind).toBe('same')
		expect(compareValues({ x: 1, y: 2 }, { x: 1, y: 3 }).children.find((c) => c.key === 'y').diff.kind).toBe('changed')
	})
})

describe('CnCompareWidget', () => {
	beforeEach(() => cnFetchJson.mockReset())

	it('shows the declared fields in two columns and marks differing values', async () => {
		cnFetchJson.mockImplementation(async (url) => (url.endsWith('/1') ? { status: 'ok', total: 5 } : { status: 'ok', total: 7 }))
		const wrapper = mount(CnCompareWidget, {
			propsData: { content: { fields: ['status', { key: 'total', label: 'Total' }], left: { register: 'r', schema: 's', id: '1' }, right: { register: 'r', schema: 's', id: '2' } } },
		})
		await flush()
		expect(wrapper.find('[data-testid="cn-compare-row-status"]').attributes('data-differs')).toBe('false')
		const total = wrapper.find('[data-testid="cn-compare-row-total"]')
		expect(total.attributes('data-differs')).toBe('true')
		expect(Array.from(total.findAll('td')).map((td) => td.text())).toEqual(['5', '7'])
	})

	it('reads the ids from route params', async () => {
		cnFetchJson.mockResolvedValue({ status: 'ok' })
		mount(CnCompareWidget, {
			propsData: { content: { fields: ['status'], left: { register: 'r', schema: 's', idParam: 'a' }, right: { register: 'r', schema: 's', idParam: 'b' } } },
			mocks: { $route: { params: { a: 'x1', b: 'y2' } } },
		})
		await flush()
		expect(cnFetchJson).toHaveBeenCalledWith('/apps/openregister/api/objects/r/s/x1')
		expect(cnFetchJson).toHaveBeenCalledWith('/apps/openregister/api/objects/r/s/y2')
	})

	it('reads a side id off the detail page record, taking the first of a list', async () => {
		cnFetchJson.mockResolvedValue({ status: 'ok' })
		mount(CnCompareWidget, {
			propsData: { content: { fields: ['status'], left: { register: 'r', schema: 's', id: '@object.poIds' }, right: { register: 'r', schema: 's', id: '@objectId' } } },
			provide: { cnObjectContext: { objectId: 'm9', object: { poIds: ['po1', 'po2'] } } },
		})
		await flush()
		expect(cnFetchJson).toHaveBeenCalledWith('/apps/openregister/api/objects/r/s/po1')
		expect(cnFetchJson).toHaveBeenCalledWith('/apps/openregister/api/objects/r/s/m9')
	})

	it('leaves a side empty while its token does not resolve', async () => {
		cnFetchJson.mockResolvedValue({ status: 'ok' })
		mount(CnCompareWidget, {
			propsData: { content: { fields: ['status'], left: { register: 'r', schema: 's', id: '@object.poIds' } } },
			provide: { cnObjectContext: { objectId: 'm9', object: {} } },
		})
		await flush()
		expect(cnFetchJson).not.toHaveBeenCalled()
	})

	it('reloads a side when another record is picked', async () => {
		cnFetchJson.mockResolvedValue({ status: 'ok' })
		const wrapper = mount(CnCompareWidget, {
			propsData: { content: { fields: ['status'], pick: true, options: [{ id: '1', label: 'One' }, { id: '2', label: 'Two' }], left: { register: 'r', schema: 's', id: '1' }, right: { register: 'r', schema: 's', id: '1' } } },
		})
		await flush()
		cnFetchJson.mockClear()
		wrapper.find('[data-testid="cn-compare-pick-right"]').setValue('2')
		await flush()
		expect(cnFetchJson).toHaveBeenCalledTimes(1)
		expect(cnFetchJson).toHaveBeenCalledWith('/apps/openregister/api/objects/r/s/2')
	})

	it('shows the difference per item for nested values', async () => {
		const wrapper = mount(CnCompareWidget, {
			propsData: { content: { fields: ['tags'], left: { record: { tags: ['a', 'b'] } }, right: { record: { tags: ['a', 'c'] } } } },
		})
		await flush()
		expect(wrapper.find('[data-testid="cn-compare-row-tags.0"]').attributes('data-differs')).toBe('false')
		expect(wrapper.find('[data-testid="cn-compare-row-tags.1"]').attributes('data-differs')).toBe('true')
	})
	it('fills an endpoint placeholder from the route params, then the query', async () => {
		cnFetchJson.mockResolvedValue({ status: 'ok' })
		mount(CnCompareWidget, {
			propsData: { content: { fields: ['status'], left: { endpoint: '/apps/x/api/runs/{left}' }, right: { endpoint: '/apps/x/api/runs/{right}?k={left}' } } },
			mocks: { $route: { params: { right: 'r 2' }, query: { left: 'a/1' } } },
		})
		await flush()
		expect(cnFetchJson).toHaveBeenCalledWith('/apps/x/api/runs/a%2F1')
		expect(cnFetchJson).toHaveBeenCalledWith('/apps/x/api/runs/r%202?k=a%2F1')
	})

	it('leaves a side empty when an endpoint placeholder has no value', async () => {
		const wrapper = mount(CnCompareWidget, {
			propsData: { content: { fields: ['status'], left: { endpoint: '/apps/x/api/runs/{left}' }, right: { record: { status: 'ok' } } } },
			mocks: { $route: { params: {}, query: {} } },
		})
		await flush()
		expect(cnFetchJson).not.toHaveBeenCalled()
		expect(wrapper.find('[data-testid="cn-compare-row-status"]').attributes('data-differs')).toBe('true')
	})

	describe('choices read from endpoints', () => {
		const content = {
			fields: ['status'],
			pick: true,
			flowSource: '/apps/x/api/flows',
			optionsSource: '/apps/x/api/flows/{flow}/runs',
			left: { register: 'r', schema: 's', idParam: 'left' },
			right: { register: 'r', schema: 's', idParam: 'right' },
		}

		it('offers the flows, then the records of the chosen flow on each side', async () => {
			cnFetchJson.mockImplementation(async (url) => {
				if (url === '/apps/x/api/flows') {
					return [{ id: 'f1', name: 'Flow one' }]
				}
				if (url === '/apps/x/api/flows/f1/runs') {
					return { results: [{ id: 'r1', label: 'Run 1' }, { id: 'r2', title: 'Run 2' }] }
				}
				return { status: 'ok' }
			})
			const wrapper = mount(CnCompareWidget, { propsData: { content } })
			await flush()
			const flowPick = wrapper.find('[data-testid="cn-compare-flow-pick"]')
			expect(flowPick.findAll('option').map((o) => o.text())).toEqual(['Choose a flow', 'Flow one'])
			expect(wrapper.find('[data-testid="cn-compare-pick-left"]').findAll('option').length).toBe(0)

			flowPick.element.value = 'f1'
			await flowPick.trigger('change')
			await flush()
			expect(cnFetchJson).toHaveBeenCalledWith('/apps/x/api/flows/f1/runs')
			for (const side of ['left', 'right']) {
				const options = wrapper.find('[data-testid="cn-compare-pick-' + side + '"]').findAll('option')
				expect(options.map((o) => o.text())).toEqual(['Run 1', 'Run 2'])
			}
		})

		it('keeps a static options array working as before', async () => {
			const wrapper = mount(CnCompareWidget, {
				propsData: { content: { fields: ['status'], pick: true, options: [{ id: 'a', label: 'A' }], left: { record: {} }, right: { record: {} } } },
			})
			await flush()
			expect(wrapper.find('[data-testid="cn-compare-flow-pick"]').exists()).toBe(false)
			expect(wrapper.find('[data-testid="cn-compare-pick-left"]').findAll('option').length).toBe(1)
		})

		it('keeps the choices error when a side loads again', async () => {
			cnFetchJson.mockRejectedValue(new Error('boom'))
			const wrapper = mount(CnCompareWidget, { propsData: { content } })
			await flush()
			await wrapper.vm.loadBoth()
			expect(wrapper.find('[data-testid="cn-compare-error"]').exists()).toBe(true)
		})

		it('shows the error and keeps the sides empty when the list endpoint fails', async () => {
			cnFetchJson.mockRejectedValue(new Error('boom'))
			const wrapper = mount(CnCompareWidget, { propsData: { content } })
			await flush()
			expect(wrapper.find('[data-testid="cn-compare-error"]').exists()).toBe(true)
			expect(wrapper.find('table').exists()).toBe(false)
		})
	})
})
