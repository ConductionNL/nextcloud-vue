/**
 * Tests for CnDataTable's `parentField`: a child row is shown under its
 * parent, indented, and a parent folds its children away. Combined with
 * `rowGroups`, the nesting stays inside each section.
 */

jest.mock('@nextcloud/router', () => ({
	generateUrl: (p) => `/index.php${p}`,
}))
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn() },
}))

const { mount } = require('@vue/test-utils')
const CnDataTable = require('../../src/components/CnDataTable/CnDataTable.vue').default

const columns = [{ key: 'name', label: 'Name' }]
const rows = [
	{ id: 'p1', name: 'Alpha', parent: null, portfolio: 'one' },
	{ id: 'c1', name: 'Alpha child', parent: 'p1', portfolio: 'one' },
	{ id: 'p2', name: 'Beta', parent: null, portfolio: 'two' },
	{ id: 'c2', name: 'Beta child', parent: 'p2', portfolio: 'two' },
	{ id: 'p3', name: 'Loose', parent: null, portfolio: null },
]

/**
 * @param {object} extra Extra props.
 * @return {object} The wrapper.
 */
function mountTable(extra = {}) {
	return mount(CnDataTable, {
		propsData: { rows, columns, rowKey: 'id', ...extra },
		stubs: { CnCellRenderer: { props: ['value'], template: '<span class="cell">{{ value }}</span>' } },
	})
}

const all = (wrapper, selector) => Array.from(wrapper.findAll(selector))
const rowIds = (wrapper) => all(wrapper, '[data-testid="cn-object-row"]').map((row) => row.attributes('data-testid-row-id'))

describe('CnDataTable parentField', () => {
	it('shows each child directly under its parent', () => {
		const wrapper = mountTable({ parentField: 'parent' })

		expect(rowIds(wrapper)).toEqual(['p1', 'c1', 'p2', 'c2', 'p3'])
	})

	it('gives only a parent a fold toggle, and indents the child', () => {
		const wrapper = mountTable({ parentField: 'parent' })

		expect(all(wrapper, '[data-testid="cn-row-fold"]')).toHaveLength(2)
		const nests = all(wrapper, '[data-testid="cn-row-nest"]')
		expect(nests[0].attributes('style')).toContain('padding-inline-start: 0px')
		expect(nests[1].attributes('style')).toContain('padding-inline-start: 20px')
	})

	it('folds and unfolds the children of one parent', async () => {
		const wrapper = mountTable({ parentField: 'parent' })
		const toggle = all(wrapper, '[data-testid="cn-row-fold"]')[0]

		expect(toggle.attributes('aria-expanded')).toBe('true')
		await toggle.trigger('click')
		expect(rowIds(wrapper)).toEqual(['p1', 'p2', 'c2', 'p3'])
		expect(all(wrapper, '[data-testid="cn-row-fold"]')[0].attributes('aria-expanded')).toBe('false')

		await all(wrapper, '[data-testid="cn-row-fold"]')[0].trigger('click')
		expect(rowIds(wrapper)).toEqual(['p1', 'c1', 'p2', 'c2', 'p3'])
	})

	it('does not open the row when the toggle is clicked', async () => {
		const wrapper = mountTable({ parentField: 'parent' })

		await all(wrapper, '[data-testid="cn-row-fold"]')[0].trigger('click')

		expect(wrapper.emitted('row-click')).toBeUndefined()
		// Control: a click on the row itself does open it, so the assertion above can fail.
		await all(wrapper, '[data-testid="cn-object-row"]')[0].trigger('click')
		expect(wrapper.emitted('row-click')).toHaveLength(1)
	})

	it('does not select the row when the toggle is clicked', async () => {
		const wrapper = mountTable({ parentField: 'parent', selectable: true })

		await all(wrapper, '[data-testid="cn-row-fold"]')[0].trigger('click')

		expect(wrapper.emitted('select')).toBeUndefined()
		expect(wrapper.emitted('row-click')).toBeUndefined()
	})

	it('lists the rows plainly without parentField', () => {
		const wrapper = mountTable()

		expect(rowIds(wrapper)).toEqual(['p1', 'c1', 'p2', 'c2', 'p3'])
		expect(wrapper.find('[data-testid="cn-row-fold"]').exists()).toBe(false)
	})

	it('nests inside each rowGroups section and keeps the section counts', async () => {
		const wrapper = mountTable({
			parentField: 'parent',
			rowGroups: { field: 'portfolio', ungroupedTitle: 'No portfolio', metaTemplate: '{count} rows' },
		})

		expect(rowIds(wrapper)).toEqual(['p1', 'c1', 'p2', 'c2', 'p3'])
		const heads = all(wrapper, '[data-testid="cn-table-group"]')
		expect(heads).toHaveLength(3)
		expect(all(wrapper, '[data-testid="cn-table-group-meta"]')[0].text()).toBe('2 rows')

		await all(wrapper, '[data-testid="cn-row-fold"]')[0].trigger('click')

		expect(rowIds(wrapper)).toEqual(['p1', 'p2', 'c2', 'p3'])
		expect(all(wrapper, '[data-testid="cn-table-group"]')).toHaveLength(3)
		expect(all(wrapper, '[data-testid="cn-table-group-meta"]')[0].text()).toBe('2 rows')
	})
})
