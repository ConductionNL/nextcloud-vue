/**
 * Unit tests for the convergeTypedWidgets transform (audit items 11/25).
 */

import { convergeTypedWidgets } from '../../../src/cli/transforms/convergeTypedWidgets.js'

describe('convergeTypedWidgets', () => {
	it('folds config.widgets + config.layout into canonical top-level widgets[]', () => {
		const page = {
			id: 'ExampleDetail',
			type: 'detail',
			config: {
				register: 'petstore',
				schema: 'pet',
				widgets: [
					{ id: 'w1', type: 'data', title: 'Details', content: { columns: 2 } },
					{ id: 'w2', type: 'related', title: 'Related' },
				],
				layout: [
					{ id: '1', widgetId: 'w1', gridX: 0, gridY: 0, gridWidth: 8, gridHeight: 4 },
					{ id: '2', widgetId: 'w2', gridX: 8, gridY: 0, gridWidth: 4, gridHeight: 4 },
				],
			},
		}
		const { page: out, count } = convergeTypedWidgets(page)
		expect(count).toBe(2)
		expect(out.config.widgets).toBeUndefined()
		expect(out.config.layout).toBeUndefined()
		expect(out.config.register).toBe('petstore')
		expect(out.widgets).toHaveLength(2)
		expect(out.widgets[0]).toMatchObject({
			widgetKey: 'data',
			slot: 'body',
			gridX: 0,
			gridY: 0,
			gridWidth: 8,
			gridHeight: 4,
		})
		expect(out.widgets[0].props).toEqual({ title: 'Details', content: { columns: 2 } })
		expect(out.widgets[1].widgetKey).toBe('related')
		expect(out.widgets[1].gridX).toBe(8)
	})

	it('folds top-level dialect-B widgets:[{id,type}] + config.layout (spec scenario, terse x/y/w/h)', () => {
		const page = {
			id: 'dash',
			type: 'dashboard',
			widgets: [{ id: 'w1', type: 'stat', title: 'Open' }],
			config: { layout: [{ i: 'w1', x: 0, y: 0, w: 3, h: 2 }] },
		}
		const { page: out } = convergeTypedWidgets(page)
		expect(out.widgets).toEqual([
			{ id: 'w1', widgetKey: 'stat', slot: 'body', gridX: 0, gridY: 0, gridWidth: 3, gridHeight: 2, props: { title: 'Open' } },
		])
		expect(out.config.layout).toBeUndefined()
	})

	it('preserves already-canonical top-level entries and keeps dataSource at entry level', () => {
		const page = {
			id: 'p',
			type: 'index',
			widgets: [{ widgetKey: 'object-table', slot: 'body', gridX: 0, gridY: 0, gridWidth: 12, gridHeight: 3 }],
			config: {
				widgets: [{ id: 'w1', type: 'chart', dataSource: 'orders' }],
				layout: [{ widgetId: 'w1', gridX: 0, gridY: 3, gridWidth: 6, gridHeight: 4 }],
			},
		}
		const { page: out } = convergeTypedWidgets(page)
		expect(out.widgets).toHaveLength(2)
		expect(out.widgets[0].widgetKey).toBe('object-table') // canonical entry kept first
		expect(out.widgets[1].widgetKey).toBe('chart')
		expect(out.widgets[1].dataSource).toBe('orders')
	})

	it('auto-places widgets that have no matching layout entry', () => {
		const page = {
			id: 'p',
			type: 'detail',
			config: { widgets: [{ id: 'a', type: 'data' }, { id: 'b', type: 'related' }], layout: [] },
		}
		const { page: out } = convergeTypedWidgets(page)
		expect(out.widgets[0]).toMatchObject({ gridX: 0, gridY: 0, gridWidth: 2, gridHeight: 2 })
		expect(out.widgets[1].gridY).toBe(2) // stacked below the first (auto-row advanced)
	})

	it('merges the def\'s own props instead of nesting them under props.props', () => {
		const page = {
			id: 'dash',
			type: 'dashboard',
			config: {
				widgets: [{ id: 'kpi-failed', type: 'stats-block', title: 'Failed', props: { route: { name: 'Runs' } } }],
				layout: [{ widgetId: 'kpi-failed', gridX: 0, gridY: 0, gridWidth: 3, gridHeight: 2 }],
			},
		}
		const { page: out } = convergeTypedWidgets(page)
		expect(out.widgets[0].props).toEqual({ title: 'Failed', route: { name: 'Runs' } })
		expect(out.widgets[0].props.props).toBeUndefined()
	})

	it('keeps widgetEntry keys (id, visibleWhen, _note) on the entry, not in props', () => {
		const visibleWhen = { field: 'targets', operator: 'notEmpty' }
		const page = {
			id: 'p',
			type: 'detail',
			config: {
				widgets: [{ id: 'ep-target-split', type: 'chart', title: 'Calls', icon: 'Chart', _note: 'why', visibleWhen }],
				layout: [{ widgetId: 'ep-target-split', gridX: 0, gridY: 0, gridWidth: 6, gridHeight: 5 }],
			},
		}
		const { page: out } = convergeTypedWidgets(page)
		expect(out.widgets[0]).toMatchObject({ id: 'ep-target-split', _note: 'why', visibleWhen })
		expect(out.widgets[0].props).toEqual({ title: 'Calls', icon: 'Chart' })
	})

	it('keeps the entry-level keys of a layout entry on the converted entry', () => {
		const page = {
			id: 'dash',
			type: 'dashboard',
			config: {
				widgets: [{ id: 'w1', type: 'stat', title: 'Open' }, { id: 'w2', type: 'chart', sameHeight: 'rowA' }],
				layout: [
					{ widgetId: 'w1', gridX: 0, gridY: 0, gridWidth: 3, gridHeight: 2, sizeToContent: true, roles: ['admin'] },
					{ widgetId: 'w2', gridX: 3, gridY: 0, gridWidth: 3, gridHeight: 2, sameHeight: 'rowB', showTitle: false },
				],
			},
		}
		const { page: out } = convergeTypedWidgets(page)
		expect(out.widgets[0].sizeToContent).toBe(true)
		expect(out.widgets[0].roles).toEqual(['admin'])
		expect(out.widgets[0].props).toEqual({ title: 'Open' })
		// A key the def sets itself wins over the layout entry's.
		expect(out.widgets[1].sameHeight).toBe('rowA')
		// A presentation flag of the layout stays a prop, not an entry-level key.
		expect(out.widgets[1].props.showTitle).toBe(false)
		expect(out.widgets[1].showTitle).toBeUndefined()
	})

	it('drops an id the v2 schema would refuse instead of emitting an invalid entry', () => {
		const page = {
			id: 'p',
			type: 'detail',
			config: { widgets: [{ id: 'Not_Kebab', type: 'data' }], layout: [{ widgetId: 'Not_Kebab', gridX: 0, gridY: 0, gridWidth: 8, gridHeight: 4 }] },
		}
		const { page: out } = convergeTypedWidgets(page)
		expect(out.widgets[0].id).toBeUndefined()
		expect(out.widgets[0].gridWidth).toBe(8)
	})

	it('maps an integration def\'s integrationId to the CnIntegrationWidget `only` prop', () => {
		const page = {
			id: 'p',
			type: 'detail',
			config: { widgets: [{ id: 'src-deck', type: 'integration', integrationId: 'deck', title: 'Follow-ups' }], layout: [] },
		}
		const { page: out } = convergeTypedWidgets(page)
		expect(out.widgets[0].props).toEqual({ title: 'Follow-ups', only: 'deck' })
	})

	// --- Idempotence ---
	it('is a byte-identical no-op on canonical input (returns same reference)', () => {
		const page = {
			id: 'p',
			type: 'detail',
			widgets: [{ widgetKey: 'data', slot: 'body', gridX: 0, gridY: 0, gridWidth: 8, gridHeight: 4 }],
			config: { register: 'x', schema: 'y' },
		}
		const { page: out, count } = convergeTypedWidgets(page)
		expect(out).toBe(page)
		expect(count).toBe(0)
	})

	it('re-run on converted output is byte-identical', () => {
		const page = {
			id: 'p',
			type: 'detail',
			config: { widgets: [{ id: 'w1', type: 'data' }], layout: [{ widgetId: 'w1', gridX: 0, gridY: 0, gridWidth: 8, gridHeight: 4 }] },
		}
		const first = convergeTypedWidgets(page).page
		const second = convergeTypedWidgets(first).page
		expect(JSON.stringify(second)).toBe(JSON.stringify(first))
	})

	it('marks a widget that a tabs widget hosts, and only when it had no layout cell', () => {
		const page = {
			id: 'CustomerDetail',
			type: 'detail',
			config: {
				widgets: [
					{ id: 'main-tabs', type: 'tabs', tabs: [{ widgetId: 'notes' }, { widgetIds: ['files', 'placed'] }] },
					{ id: 'notes', type: 'data' },
					{ id: 'files', type: 'related' },
					{ id: 'placed', type: 'data' },
					{ id: 'aside', type: 'data' },
				],
				layout: [
					{ widgetId: 'main-tabs', gridX: 0, gridY: 0, gridWidth: 12, gridHeight: 6 },
					{ widgetId: 'placed', gridX: 0, gridY: 6, gridWidth: 12, gridHeight: 2 },
				],
			},
		}
		const { page: out } = convergeTypedWidgets(page)
		const byId = Object.fromEntries(out.widgets.map((w) => [w.id, w]))
		expect(byId.notes.hostedBy).toBe('main-tabs')
		expect(byId.files.hostedBy).toBe('main-tabs')
		expect(byId.placed.hostedBy).toBeUndefined()
		expect(byId.aside.hostedBy).toBeUndefined()
		expect(byId['main-tabs'].hostedBy).toBeUndefined()
	})
	it('reads the hosted ids from content.tabs, the shape the old detail dialect writes', () => {
		const page = {
			id: 'ARAging',
			type: 'dashboard',
			config: {
				widgets: [
					{ id: 'receivables-tabs', type: 'tabs', content: { tabs: [{ widgetId: 'open-invoices', label: 'Open balance' }, { widgetIds: ['reminder-runs', 'payment-request-table'] }] } },
					{ id: 'open-invoices', type: 'object-table' },
					{ id: 'reminder-runs', type: 'object-table' },
					{ id: 'payment-request-table', type: 'object-table' },
					{ id: 'payment-requests', type: 'object-table' },
				],
				layout: [
					{ widgetId: 'receivables-tabs', gridX: 0, gridY: 0, gridWidth: 12, gridHeight: 6 },
					{ widgetId: 'payment-requests', gridX: 0, gridY: 6, gridWidth: 6, gridHeight: 4 },
				],
			},
		}
		const { page: out } = convergeTypedWidgets(page)
		const byId = Object.fromEntries(out.widgets.map((w) => [w.id, w]))
		expect(byId['open-invoices'].hostedBy).toBe('receivables-tabs')
		expect(byId['reminder-runs'].hostedBy).toBe('receivables-tabs')
		expect(byId['payment-request-table'].hostedBy).toBe('receivables-tabs')
		expect(byId['payment-requests'].hostedBy).toBeUndefined()
		expect(byId['receivables-tabs'].props.content.tabs).toHaveLength(2)
	})

	it('gives a custom widget the component its page slot names', () => {
		const page = {
			id: 'p',
			type: 'dashboard',
			slots: { 'widget-billing': 'BillingCategoryWidget', 'header-actions': 'HeaderButtons' },
			config: {
				widgets: [
					{ id: 'billing', type: 'custom', title: 'Hours by billing category' },
					{ id: 'loose', type: 'custom', title: 'No slot' },
				],
				layout: [{ widgetId: 'billing', gridX: 0, gridY: 0, gridWidth: 6, gridHeight: 4 }],
			},
		}
		const { page: out } = convergeTypedWidgets(page)
		expect(out.widgets[0].widgetKey).toBe('BillingCategoryWidget')
		expect(out.widgets[0].props.title).toBe('Hours by billing category')
		expect(out.widgets[1].widgetKey).toBe('loose')
		expect(out.slots).toEqual({ 'header-actions': 'HeaderButtons' })
		expect(page.slots['widget-billing']).toBe('BillingCategoryWidget')
	})

	it('drops the slots map once every slot went to a widget', () => {
		const page = {
			id: 'p',
			type: 'dashboard',
			slots: { 'widget-a': 'AWidget' },
			config: { widgets: [{ id: 'a', type: 'custom' }] },
		}
		const { page: out } = convergeTypedWidgets(page)
		expect(out.widgets[0].widgetKey).toBe('AWidget')
		expect(out.slots).toBeUndefined()
	})

	describe('config.kpiRow widgets', () => {
		const kpiPage = () => ({
			id: 'ARAging',
			type: 'dashboard',
			config: {
				kpiRow: ['aging-current', 'aging-30'],
				widgets: [
					{ id: 'aging-current', type: 'stat', title: 'Current' },
					{ id: 'aging-30', type: 'stat', title: '30 days' },
					{ id: 'aging-table', type: 'table', title: 'Invoices' },
				],
				layout: [{ widgetId: 'aging-table', gridX: 0, gridY: 0, gridWidth: 12, gridHeight: 4 }],
			},
		})

		it('gives a widget the KPI row names and no layout cell places no body cell', () => {
			const { page: out, count } = convergeTypedWidgets(kpiPage())
			expect(count).toBe(1)
			expect(out.widgets).toHaveLength(1)
			expect(out.widgets[0].widgetKey).toBe('table')
			expect(out.config.layout).toBeUndefined()
		})

		it('keeps the KPI row widgets defined, so the row still draws them', () => {
			const { page: out } = convergeTypedWidgets(kpiPage())
			expect(out.config.kpiRow).toEqual(['aging-current', 'aging-30'])
			expect(out.config.widgets.map((w) => w.id)).toEqual(['aging-current', 'aging-30'])
		})

		it('still places a KPI row widget that a layout cell places', () => {
			const page = kpiPage()
			page.config.layout.push({ widgetId: 'aging-30', gridX: 0, gridY: 4, gridWidth: 3, gridHeight: 2 })
			const { page: out } = convergeTypedWidgets(page)
			expect(out.widgets.map((w) => w.widgetKey).sort()).toEqual(['stat', 'table'])
			expect(out.config.widgets.map((w) => w.id)).toEqual(['aging-current'])
		})

		it('is idempotent on the converted page', () => {
			const { page: once } = convergeTypedWidgets(kpiPage())
			const { page: twice, count } = convergeTypedWidgets(once)
			expect(count).toBe(0)
			expect(twice).toBe(once)
		})
	})

	describe('config.sideColumn widgets', () => {
		const sidePage = () => ({
			id: 'TaskDetail',
			type: 'detail',
			config: {
				sideColumn: ['task-status', { id: 'task-own', type: 'note' }, 'task-dates'],
				widgets: [
					{ id: 'task-status', type: 'stat', title: 'Status' },
					{ id: 'task-dates', type: 'data', title: 'Dates' },
					{ id: 'task-data', type: 'data', title: 'Task' },
				],
				layout: [{ widgetId: 'task-data', gridX: 0, gridY: 0, gridWidth: 12, gridHeight: 4 }],
			},
		})

		it('gives a widget the side column names and no layout cell places no body cell', () => {
			const { page: out, count } = convergeTypedWidgets(sidePage())
			expect(count).toBe(1)
			expect(out.widgets.map((w) => w.id)).toEqual(['task-data'])
			expect(out.config.layout).toBeUndefined()
		})

		it('keeps the side column widgets defined, so the side column still finds them', () => {
			const { page: out } = convergeTypedWidgets(sidePage())
			expect(out.config.sideColumn).toEqual(['task-status', { id: 'task-own', type: 'note' }, 'task-dates'])
			expect(out.config.widgets.map((w) => w.id)).toEqual(['task-status', 'task-dates'])
		})

		it('still places a side column widget that a layout cell places', () => {
			const page = sidePage()
			page.config.layout.push({ widgetId: 'task-dates', gridX: 0, gridY: 4, gridWidth: 6, gridHeight: 2 })
			const { page: out } = convergeTypedWidgets(page)
			expect(out.widgets.map((w) => w.id)).toEqual(['task-dates', 'task-data'])
			expect(out.config.widgets.map((w) => w.id)).toEqual(['task-status'])
		})

		it('is idempotent on the converted page', () => {
			const { page: once } = convergeTypedWidgets(sidePage())
			const { page: twice, count } = convergeTypedWidgets(once)
			expect(count).toBe(0)
			expect(twice).toBe(once)
		})
	})

	it('keeps entry-level flags of the layout entry on the converted widget', () => {
		const page = {
			id: 'p',
			type: 'dashboard',
			config: {
				widgets: [{ id: 'w1', type: 'stat', sameHeight: false }, { id: 'w2', type: 'chart' }],
				layout: [
					{ widgetId: 'w1', gridX: 0, gridY: 0, gridWidth: 4, gridHeight: 2, sizeToContent: true, sameHeight: true },
					{ widgetId: 'w2', gridX: 4, gridY: 0, gridWidth: 4, gridHeight: 2, sizeToContent: true },
				],
			},
		}
		const { page: out } = convergeTypedWidgets(page)
		expect(out.widgets[0].sizeToContent).toBe(true)
		expect(out.widgets[0].sameHeight).toBe(false)
		expect(out.widgets[1].sizeToContent).toBe(true)
		expect(out.widgets[1].props).toBeUndefined()
	})

	it('looks a custom def up by its id, because `custom` is no widget type', () => {
		const page = {
			id: 'p',
			type: 'dashboard',
			config: {
				widgets: [{ id: 'sla-gauge', type: 'custom' }, { id: 'w2', type: 'stat' }],
				layout: [],
			},
		}
		const { page: out } = convergeTypedWidgets(page)
		expect(out.widgets[0].widgetKey).toBe('sla-gauge')
		expect(out.widgets[1].widgetKey).toBe('stat')
	})
})
