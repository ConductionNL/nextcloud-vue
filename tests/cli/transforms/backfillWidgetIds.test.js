/**
 * Unit tests for the backfillWidgetIds transform
 * (manifest-delta-merge-and-flex-columns 7.3).
 */

import { runConvergence } from '../../../src/cli/convergence.js'
import { backfillWidgetIds } from '../../../src/cli/transforms/backfillWidgetIds.js'
import { mergeManifestDelta } from '../../../src/utils/mergeManifestDelta.js'

const entry = (widgetKey, extra = {}) => ({ widgetKey, slot: 'body', gridX: 0, gridY: 0, gridWidth: 6, gridHeight: 4, ...extra })

describe('backfillWidgetIds', () => {
	it('gives an id-less entry its widget key in kebab case', () => {
		const { page, count, ids } = backfillWidgetIds({ id: 'p', widgets: [entry('objectList')] })
		expect(count).toBe(1)
		expect(ids).toEqual(['object-list'])
		expect(page.widgets[0].id).toBe('object-list')
		expect(Object.keys(page.widgets[0])[0]).toBe('id')
	})

	it('puts a slot other than body in front of the key', () => {
		const { page } = backfillWidgetIds({
			id: 'p',
			widgets: [entry('files', { slot: 'sidebar' }), entry('form', { slot: 'tab:general' })],
		})
		expect(page.widgets.map((w) => w.id)).toEqual(['sidebar-files', 'tab-general-form'])
	})

	it('suffixes -2, -3 when the id is taken on the page, also by an existing id', () => {
		const { page } = backfillWidgetIds({
			id: 'p',
			widgets: [entry('chart'), { ...entry('kpi'), id: 'chart-2' }, entry('chart'), entry('chart')],
		})
		expect(page.widgets.map((w) => w.id)).toEqual(['chart', 'chart-2', 'chart-3', 'chart-4'])
	})

	it('never changes an existing id and is idempotent', () => {
		const first = backfillWidgetIds({ id: 'p', widgets: [{ ...entry('kpi'), id: 'Keep_Me' }, entry('kpi')] })
		expect(first.page.widgets.map((w) => w.id)).toEqual(['Keep_Me', 'kpi'])
		const second = backfillWidgetIds(first.page)
		expect(second.count).toBe(0)
		expect(second.page).toBe(first.page)
	})

	it('falls back to "widget" when the key has nothing usable', () => {
		const { page } = backfillWidgetIds({ id: 'p', widgets: [entry('***')] })
		expect(page.widgets[0].id).toBe('widget')
	})

	it('leaves a page without widgets alone and does not mutate its input', () => {
		const noWidgets = { id: 'p' }
		expect(backfillWidgetIds(noWidgets)).toEqual({ page: noWidgets, count: 0, ids: [] })
		const input = { id: 'p', widgets: [entry('chart')] }
		const copy = JSON.parse(JSON.stringify(input))
		backfillWidgetIds(input)
		expect(input).toEqual(copy)
	})

	it('makes a widget targetable by a delta', () => {
		const base = { pages: [backfillWidgetIds({ id: 'home', widgets: [entry('chart'), entry('kpi')] }).page] }
		const delta = { pages: [{ id: 'home', widgets: [{ id: 'kpi', gridWidth: 12 }] }] }
		const { manifest } = mergeManifestDelta(base, delta)
		expect(manifest.pages[0].widgets.find((w) => w.id === 'kpi').gridWidth).toBe(12)
		expect(manifest.pages[0].widgets.find((w) => w.id === 'chart').gridWidth).toBe(6)
	})
})

describe('runConvergence backfillWidgetIds option', () => {
	const manifest = { version: '1.0.0', pages: [{ id: 'home', type: 'dashboard', widgets: [entry('chart')] }] }

	it('is off by default: a canonical manifest stays unchanged', () => {
		const result = runConvergence(manifest)
		expect(result.changed).toBe(false)
		expect(result.transformed.pages[0].widgets[0].id).toBeUndefined()
	})

	it('adds ids and reports them when asked', () => {
		const result = runConvergence(manifest, { backfillWidgetIds: true })
		expect(result.changed).toBe(true)
		expect(result.transformed.pages[0].widgets[0].id).toBe('chart')
		expect(result.reportItems.some((i) => i.kind === 'backfill-widget-ids' && i.pageId === 'home')).toBe(true)
		expect(result.report).toContain('chart')
		expect(runConvergence(result.transformed, { backfillWidgetIds: true }).changed).toBe(false)
	})
})
