/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An expression column takes its values from the page's evaluator; a failed
 * or timed-out cell renders empty with the marker.
 *
 * @spec openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-expressions-run-in-one-sandboxed-frame-per-page
 */
import { mount } from '@vue/test-utils'
import CnDataTable from '../../src/components/CnDataTable/CnDataTable.vue'

jest.mock('@nextcloud/auth', () => ({ getCurrentUser: jest.fn(() => ({ uid: 'koper', displayName: 'Kim Koper' })) }))

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const rows = [
	{ id: 'o1', title: 'Bestelling 1', aantal: 3, prijs: 12.5 },
	{ id: 'o2', title: 'Bestelling 2', aantal: 1, prijs: 4 },
]
const columns = [
	{ key: 'title', label: 'Title' },
	{ key: 'totaal', label: 'Total', expression: 'row.aantal * row.prijs' },
]

/**
 * An evaluator stub that answers like the frame would, or fails one row.
 *
 * @param {object} [options] Options.
 * @param {string|null} [options.fail] The row id whose cell errors.
 * @return {object} The stub.
 */
function stubEvaluator({ fail = null } = {}) {
	return {
		batches: [],
		evaluate: jest.fn(function(items) {
			this.batches.push(items)
			return Promise.resolve(Object.fromEntries(items.map((item) => [
				item.key,
				item.scope.row.id === fail ? { error: 'timeout' } : { value: item.scope.row.aantal * item.scope.row.prijs },
			])))
		}),
	}
}

describe('CnDataTable expression columns', () => {
	it('shows the computed total from one batch over row, user and route', async () => {
		const evaluator = stubEvaluator()
		const wrapper = mount(CnDataTable, { propsData: { rows, columns }, provide: { cnExpressionEvaluator: evaluator } })
		await flush()
		await wrapper.vm.$nextTick()
		expect(evaluator.evaluate).toHaveBeenCalledTimes(1)
		const items = evaluator.batches[0]
		expect(items).toHaveLength(2)
		expect(items[0]).toMatchObject({ expression: 'row.aantal * row.prijs', scope: { row: { id: 'o1' }, user: { uid: 'koper', displayName: 'Kim Koper' }, route: {} } })
		expect(wrapper.text()).toContain('37.5')
		expect(wrapper.find('[data-testid="cn-cell-expression-error"]').exists()).toBe(false)
	})

	it('renders a failed cell empty with the marker, the other cells with their values', async () => {
		const wrapper = mount(CnDataTable, { propsData: { rows, columns }, provide: { cnExpressionEvaluator: stubEvaluator({ fail: 'o2' }) } })
		await flush()
		await wrapper.vm.$nextTick()
		const markers = wrapper.findAll('[data-testid="cn-cell-expression-error"]')
		expect(markers).toHaveLength(1)
		expect(markers.at(0).attributes('title')).toBe('Could not compute this value')
		expect(markers.at(0).text()).toBe('Could not compute this value')
		expect(wrapper.text()).toContain('37.5')
		expect(wrapper.text()).toContain('Bestelling 2')
	})

	it('without an evaluator every expression cell shows the marker and nothing runs in the page', async () => {
		const wrapper = mount(CnDataTable, { propsData: { rows, columns } })
		await flush()
		await wrapper.vm.$nextTick()
		expect(wrapper.findAll('[data-testid="cn-cell-expression-error"]')).toHaveLength(2)
		expect(wrapper.text()).not.toContain('37.5')
	})

	it('a table without expression columns sends nothing to the evaluator', async () => {
		const evaluator = stubEvaluator()
		mount(CnDataTable, { propsData: { rows, columns: [{ key: 'title', label: 'Title' }] }, provide: { cnExpressionEvaluator: evaluator } })
		await flush()
		expect(evaluator.evaluate).not.toHaveBeenCalled()
	})
})
