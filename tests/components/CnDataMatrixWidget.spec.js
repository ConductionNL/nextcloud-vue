/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnDataMatrixWidget — the `data-matrix` widget (data-matrix-page-widget).
 *
 * Guarded: registered content-only; rows, columns and cells read from three
 * schemas with page tokens resolved; an edited cell PATCHes its record or
 * creates a missing one; a refused save puts the cell back with the server's
 * words; `save` writes through an app endpoint; the column picker keeps its
 * choice in the address; a tri-state cell cycles yes, no and unknown.
 */
var mockGet = jest.fn()
var mockPatch = jest.fn()
var mockPost = jest.fn()

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: {
		get: (...args) => mockGet(...args),
		patch: (...args) => mockPatch(...args),
		post: (...args) => mockPost(...args),
	},
}))

jest.mock('@nextcloud/router', () => ({
	__esModule: true,
	generateUrl: (url) => `/index.php${url}`,
}))

import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import { getWidgetTypeEntry } from '../../src/components/CnWidgetGrid/dashboardWidgetRegistry.js'
import { isContentOnlyWidgetDef } from '../../src/utils/widgetDispatch.js'

import '../../src/components/CnDataMatrixWidget/index.js'

const CnDataMatrixWidget = require('../../src/components/CnDataMatrixWidget/CnDataMatrixWidget.vue').default

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const BASE = '/index.php/apps/openregister/api/objects/learniq'

const STUDENTS = [{ id: 's1', name: 'Anna' }, { id: 's2', name: 'Bram' }]
const TESTS = [{ id: 't1', name: 'Toets 1' }, { id: 't2', name: 'Toets 2' }]
const GRADES = [{ id: 'g1', student: 's1', test: 't1', grade: 7, course: 'c-1' }]

const CONTENT = {
	rowHeader: 'Student',
	rowSource: { register: 'learniq', schema: 'student', filter: { course: '@object.id' } },
	columnSource: { register: 'learniq', schema: 'test', filter: { course: '@object.id' } },
	cellType: 'number',
	cells: { register: 'learniq', schema: 'grade', filter: { course: '@object.id' }, rowField: 'student', columnField: 'test', valueField: 'grade' },
}

/**
 * Answer the three lists by the schema in the url.
 *
 * @param {string} url The asked url.
 * @return {Promise<object>}
 */
function answer(url) {
	if (url.endsWith('/student')) {
		return Promise.resolve({ data: { results: STUDENTS } })
	}
	if (url.endsWith('/test')) {
		return Promise.resolve({ data: { results: TESTS } })
	}
	return Promise.resolve({ data: { results: GRADES } })
}

function make(props = {}, mocks = {}) {
	return mount(CnDataMatrixWidget, {
		props: { objectData: { id: 'c-1' }, objectId: 'c-1', ...props },
		global: {
			stubs: {
				NcNoteCard: { template: '<div class="note"><slot /></div>' },
				NcActions: { template: '<div class="actions"><slot /></div>' },
				NcActionButton: { emits: ['click'], template: '<button type="button" @click="$emit(\'click\')"><slot /></button>' },
			},
			mocks,
		},
	})
}

const cell = (wrapper, rowId, colKey) => wrapper.find(`td[data-row-id="${rowId}"][data-col-key="${colKey}"] .cn-data-matrix__cell-value`)

/**
 * Edit a cell through its input and commit it with Enter.
 *
 * @param {object} wrapper Mounted widget.
 * @param {string} rowId Row id.
 * @param {string} colKey Column key.
 * @param {string} value The typed value.
 * @return {Promise<void>}
 */
async function edit(wrapper, rowId, colKey, value) {
	await cell(wrapper, rowId, colKey).trigger('click')
	const input = wrapper.find(`td[data-row-id="${rowId}"][data-col-key="${colKey}"] input`)
	await input.setValue(value)
	await input.trigger('keydown', { key: 'Enter' })
	await input.trigger('blur')
	await flush()
}

describe('CnDataMatrixWidget', () => {
	beforeEach(() => {
		mockGet.mockReset()
		mockPatch.mockReset()
		mockPost.mockReset()
		mockGet.mockImplementation(answer)
	})

	test('is registered as a content-only widget', () => {
		expect(getWidgetTypeEntry('data-matrix')).toBeTruthy()
		expect(isContentOnlyWidgetDef({ type: 'data-matrix' })).toBe(true)
	})

	test('rows, columns and cells come from three schemas, tokens resolved', async () => {
		const wrapper = make({ content: CONTENT })
		await flush()
		expect(mockGet).toHaveBeenCalledWith(`${BASE}/student`, { params: { _limit: 1000, course: 'c-1' } })
		expect(wrapper.findAll('thead th').map((th) => th.text())).toEqual(['Student', 'Toets 1', 'Toets 2'])
		expect(wrapper.findAll('tbody th').map((th) => th.text())).toEqual(['Anna', 'Bram'])
		expect(cell(wrapper, 's1', 't1').text()).toBe('7')
		expect(cell(wrapper, 's2', 't1').text()).toBe('')
	})

	test('lists nothing while a filter token is unresolved', async () => {
		make({ content: CONTENT, objectData: {}, objectId: '' })
		await flush()
		expect(mockGet).not.toHaveBeenCalled()
	})

	test('an edit PATCHes the cell record', async () => {
		mockPatch.mockImplementation((url, body) => Promise.resolve({ data: { ...GRADES[0], ...body } }))
		const wrapper = make({ content: CONTENT })
		await flush()
		await edit(wrapper, 's1', 't1', '8')
		expect(mockPatch).toHaveBeenCalledTimes(1)
		expect(mockPatch).toHaveBeenCalledWith(`${BASE}/grade/g1`, { grade: 8 })
		expect(cell(wrapper, 's1', 't1').text()).toBe('8')
		expect(wrapper.emitted('saved')[0][0]).toEqual({ rowId: 's1', colKey: 't1', value: 8 })
	})

	test('an edit of an empty cell creates its record with the filter fields', async () => {
		mockPost.mockImplementation((url, body) => Promise.resolve({ data: { id: 'g2', ...body } }))
		const wrapper = make({ content: CONTENT })
		await flush()
		await edit(wrapper, 's2', 't2', '6')
		expect(mockPost).toHaveBeenCalledWith(`${BASE}/grade`, { course: 'c-1', student: 's2', test: 't2', grade: 6 })
		expect(cell(wrapper, 's2', 't2').text()).toBe('6')
	})

	test('a refused save puts the cell back and shows the server words', async () => {
		mockPatch.mockRejectedValue({ response: { status: 403, data: { message: 'Not allowed' } } })
		const wrapper = make({ content: CONTENT })
		await flush()
		await edit(wrapper, 's1', 't1', '3')
		expect(cell(wrapper, 's1', 't1').text()).toBe('7')
		expect(wrapper.find('[data-testid="cn-data-matrix-widget-notice"]').exists()).toBe(true)
	})

	test('with save the edit goes to the app endpoint', async () => {
		mockPost.mockResolvedValue({ data: {} })
		const content = { ...CONTENT, save: { url: '/apps/learniq/api/grades/{object.row}/{object.column}', method: 'POST', payload: { grade: '{value}' } } }
		const wrapper = make({ content })
		await flush()
		await edit(wrapper, 's1', 't2', '9')
		expect(mockPost).toHaveBeenCalledWith('/index.php/apps/learniq/api/grades/s1/t2', { grade: 9 })
		expect(mockPatch).not.toHaveBeenCalled()
		expect(cell(wrapper, 's1', 't2').text()).toBe('9')
	})

	test('a read-only matrix saves nothing', async () => {
		const wrapper = make({ content: { ...CONTENT, readOnly: true } })
		await flush()
		await cell(wrapper, 's1', 't1').trigger('click')
		expect(wrapper.find('td input').exists()).toBe(false)
	})

	describe('column picker', () => {
		test('only the chosen columns show and the choice goes into the address', async () => {
			const replace = jest.fn(() => Promise.resolve())
			const route = { query: {} }
			const wrapper = make({ content: { ...CONTENT, columnsPicker: true } }, { $route: route, $router: { replace } })
			await flush()
			await wrapper.find('[data-testid="cn-data-matrix-widget-pick-t1"]').setValue(false)
			expect(replace).toHaveBeenCalledWith({ query: { columns: 't2' } })
		})

		test('the address chooses the shown columns', async () => {
			const wrapper = make({ content: { ...CONTENT, columnsPicker: true } }, { $route: { query: { columns: 't2' } }, $router: { replace: jest.fn() } })
			await flush()
			expect(wrapper.findAll('thead th').map((th) => th.text())).toEqual(['Student', 'Toets 2'])
			expect(wrapper.find('[data-testid="cn-data-matrix-widget-pick-t1"]').element.checked).toBe(false)
		})

		test('without a router the choice is kept in the widget', async () => {
			const wrapper = make({ content: { ...CONTENT, columnsPicker: true } })
			await flush()
			await wrapper.find('[data-testid="cn-data-matrix-widget-pick-t2"]').setValue(false)
			expect(wrapper.findAll('thead th').map((th) => th.text())).toEqual(['Student', 'Toets 1'])
		})
	})

	test('a tri-state cell cycles yes, no and unknown, each saved', async () => {
		mockGet.mockImplementation((url) => (url.endsWith('/grade')
			? Promise.resolve({ data: { results: [{ id: 'g1', student: 's1', test: 't1', grade: true }] } })
			: answer(url)))
		mockPatch.mockImplementation((url, body) => Promise.resolve({ data: { id: 'g1', ...body } }))
		const wrapper = make({ content: { ...CONTENT, cellType: 'tristate' } })
		await flush()
		expect(cell(wrapper, 's1', 't1').text()).toBe('Yes')
		await cell(wrapper, 's1', 't1').trigger('click')
		await flush()
		expect(mockPatch).toHaveBeenLastCalledWith(`${BASE}/grade/g1`, { grade: false })
		expect(cell(wrapper, 's1', 't1').text()).toBe('No')
		await cell(wrapper, 's1', 't1').trigger('click')
		await flush()
		expect(mockPatch).toHaveBeenLastCalledWith(`${BASE}/grade/g1`, { grade: null })
		expect(cell(wrapper, 's1', 't1').text()).toBe('Unknown')
		await cell(wrapper, 's1', 't1').trigger('click')
		await flush()
		expect(mockPatch).toHaveBeenLastCalledWith(`${BASE}/grade/g1`, { grade: true })
		expect(cell(wrapper, 's1', 't1').text()).toBe('Yes')
	})

	describe('row and column actions', () => {
		const ACTIONS = {
			...CONTENT,
			rowActions: [{ id: 'report', label: 'Report', action: { type: 'navigate', to: '/students/@row' } }],
			columnActions: [{ id: 'close', label: 'Close test', action: { type: 'handler', handler: 'closeTest' } }],
		}

		test('a row action dispatches through the page dispatcher with the row', async () => {
			const dispatch = jest.fn()
			const wrapper = mount(CnDataMatrixWidget, {
				props: { objectData: { id: 'c-1' }, objectId: 'c-1', content: ACTIONS },
				global: {
					provide: { cnDispatchAction: dispatch },
					stubs: {
						NcNoteCard: true,
						NcActions: { template: '<div class="actions"><slot /></div>' },
						NcActionButton: { emits: ['click'], template: '<button type="button" @click="$emit(\'click\')"><slot /></button>' },
					},
				},
			})
			await flush()
			await wrapper.find('[data-testid="cn-data-matrix-widget-row-actions-s2"] [data-testid="cn-data-matrix-widget-row-action-report"]').trigger('click')
			expect(dispatch).toHaveBeenCalledWith(ACTIONS.rowActions[0].action, { row: expect.objectContaining({ id: 's2', label: 'Bram' }) })
			await wrapper.find('[data-testid="cn-data-matrix-widget-column-actions-t1"] [data-testid="cn-data-matrix-widget-column-action-close"]').trigger('click')
			expect(dispatch).toHaveBeenLastCalledWith(ACTIONS.columnActions[0].action, { column: expect.objectContaining({ key: 't1', label: 'Toets 1' }) })
		})

		test('without actions no menu is drawn', async () => {
			const wrapper = make({ content: CONTENT })
			await flush()
			expect(wrapper.find('[data-testid^="cn-data-matrix-widget-row-actions"]').exists()).toBe(false)
			expect(wrapper.find('[data-testid^="cn-data-matrix-widget-column-actions"]').exists()).toBe(false)
		})
	})

	describe('source endpoint', () => {
		const BODY = {
			rows: [
				{ id: 'g1', label: 'Read a text', group: 'Reading' },
				{ id: 'g2', label: 'Write a text', group: 'Writing' },
			],
			columns: [{ key: 'y1', label: 'Year 1' }, { key: 'y2', label: 'Year 2' }],
			cells: { g1: { y1: 'Planned', y2: 'Both' }, g2: { y1: 'Neither' } },
		}
		const SOURCE = { rowHeader: 'Goal', readOnly: true, source: { url: '/apps/learniq/api/coverage', params: { framework: '@object.id' } } }

		it('reads rows, columns and cells from the endpoint with the page tokens filled', async () => {
			mockGet.mockImplementation(() => Promise.resolve({ data: BODY }))
			const wrapper = make({ content: SOURCE })
			await flush()
			expect(mockGet).toHaveBeenCalledWith('/index.php/apps/learniq/api/coverage', { params: { framework: 'c-1' } })
			expect(cell(wrapper, 'g1', 'y2').text()).toBe('Both')
			expect(cell(wrapper, 'g2', 'y1').text()).toBe('Neither')
			expect(cell(wrapper, 'g2', 'y2').text()).toBe('')
		})

		it('shows a heading row for each group of rows', async () => {
			mockGet.mockImplementation(() => Promise.resolve({ data: BODY }))
			const wrapper = make({ content: SOURCE })
			await flush()
			const headings = wrapper.findAll('.cn-data-matrix__group-header').map((h) => h.text())
			expect(headings).toEqual(['Reading', 'Writing'])
		})

		it('writes nothing when a cell is clicked in read-only mode', async () => {
			mockGet.mockImplementation(() => Promise.resolve({ data: BODY }))
			const wrapper = make({ content: SOURCE })
			await flush()
			await cell(wrapper, 'g1', 'y1').trigger('click')
			expect(wrapper.find('td[data-row-id="g1"][data-col-key="y1"] input').exists()).toBe(false)
			expect(mockPatch).not.toHaveBeenCalled()
			expect(mockPost).not.toHaveBeenCalled()
		})

		it('reads the source again with the picker choice when a workspace value changes', async () => {
			mockGet.mockImplementation(() => Promise.resolve({ data: BODY }))
			const workspace = ref({ subject: '' })
			mount(CnDataMatrixWidget, {
				props: {
					objectData: { id: 'c-1' },
					objectId: 'c-1',
					content: { ...SOURCE, source: { url: '/apps/learniq/api/coverage', params: { framework: '@object.id', subject: '@workspace.subject' } } },
				},
				global: { provide: { cnWorkspaceContext: workspace } },
			})
			await flush()
			expect(mockGet).toHaveBeenLastCalledWith('/index.php/apps/learniq/api/coverage', { params: { framework: 'c-1' } })
			workspace.value = { subject: 'maths' }
			await flush()
			expect(mockGet).toHaveBeenLastCalledWith('/index.php/apps/learniq/api/coverage', { params: { framework: 'c-1', subject: 'maths' } })
			workspace.value = { subject: ['maths', 'dutch'] }
			await flush()
			expect(mockGet).toHaveBeenLastCalledWith('/index.php/apps/learniq/api/coverage', { params: { framework: 'c-1', subject: 'maths,dutch' } })
		})

		it('waits while a page token in the params is unresolved', async () => {
			mockGet.mockImplementation(() => Promise.resolve({ data: BODY }))
			make({ content: SOURCE, objectData: null, objectId: '' })
			await flush()
			expect(mockGet).not.toHaveBeenCalled()
		})
	})
})

describe('CnDataMatrixWidget, cells embedded in the row record', () => {
	const CARDS = [
		{ id: 'r1', name: 'Anna', subjectGrades: [
			{ curriculumPlanId: 'nl', periodAverage: 7, comment: 'good' },
			{ curriculumPlanId: 'en', periodAverage: 6, comment: '' },
		] },
		{ id: 'r2', name: 'Bram', subjectGrades: [{ curriculumPlanId: 'nl', periodAverage: 5, comment: 'weak' }] },
	]
	const EMBEDDED = {
		cellType: 'number',
		rowSource: { register: 'learniq', schema: 'reportCard' },
		cells: { embedded: { field: 'subjectGrades', columnField: 'curriculumPlanId', valueField: 'periodAverage' } },
	}

	beforeEach(() => {
		mockGet.mockReset()
		mockPatch.mockReset()
		mockGet.mockImplementation(() => Promise.resolve({ data: { results: CARDS } }))
	})

	test('one column per distinct columnField, a missing entry shows a dash', async () => {
		const wrapper = make({ content: EMBEDDED })
		await flush()
		expect(wrapper.findAll('thead th').map((th) => th.text())).toEqual(['nl', 'en'])
		expect(cell(wrapper, 'r1', 'nl').text()).toBe('7')
		expect(cell(wrapper, 'r2', 'en').text()).toBe('\u2013')
	})

	test('editing the value keeps the other entries in the saved array', async () => {
		mockPatch.mockResolvedValue({})
		const wrapper = make({ content: EMBEDDED })
		await flush()
		await edit(wrapper, 'r1', 'nl', '9')
		expect(mockPatch).toHaveBeenCalledWith(`${BASE}/reportCard/r1`, {
			subjectGrades: [
				{ curriculumPlanId: 'nl', periodAverage: 9, comment: 'good' },
				{ curriculumPlanId: 'en', periodAverage: 6, comment: '' },
			],
		})
		expect(cell(wrapper, 'r1', 'nl').text()).toBe('9')
	})

	test('editing another field of an entry changes only that entry', async () => {
		mockPatch.mockResolvedValue({})
		const wrapper = make({ content: EMBEDDED })
		await flush()
		await wrapper.vm.saveEmbeddedField('r1', 'en', 'comment', 'better')
		expect(mockPatch.mock.calls[0][1].subjectGrades).toEqual([
			{ curriculumPlanId: 'nl', periodAverage: 7, comment: 'good' },
			{ curriculumPlanId: 'en', periodAverage: 6, comment: 'better' },
		])
	})

	test('a refused save restores the cell and shows a notice', async () => {
		mockPatch.mockRejectedValue({ response: { status: 403, data: { message: 'Not allowed' } } })
		const wrapper = make({ content: EMBEDDED })
		await flush()
		await edit(wrapper, 'r1', 'nl', '9')
		expect(cell(wrapper, 'r1', 'nl').text()).toBe('7')
		expect(wrapper.find('.note').exists()).toBe(true)
	})
})

describe('CnDataMatrixWidget, row columns, conditional row actions and read-only rows', () => {
	const CARDS = [
		{ id: 'r1', name: 'Anna', lifecycle: 'draft', mentorComment: 'good', grades: [{ plan: 'nl', avg: 7 }] },
		{ id: 'r2', name: 'Bram', lifecycle: 'finalised', mentorComment: 'weak', grades: [{ plan: 'nl', avg: 5 }] },
	]
	const CONTENT = {
		rowHeader: 'Student',
		cellType: 'number',
		rowSource: { register: 'learniq', schema: 'reportCard' },
		cells: { embedded: { field: 'grades', columnField: 'plan', valueField: 'avg' } },
		rowColumns: [{ field: 'mentorComment', label: 'Mentor comment' }, { field: 'lifecycle', label: 'Lifecycle' }],
		rowActions: [
			{ id: 'finalise', label: 'Finalise', when: { field: 'lifecycle', op: 'neq', value: 'finalised' }, action: { type: 'handler', handler: 'finalise' } },
			{ id: 'reopen', label: 'Reopen', when: { field: 'lifecycle', value: 'finalised' }, action: { type: 'handler', handler: 'reopen' } },
			{ id: 'open', label: 'Open', action: { type: 'handler', handler: 'open' } },
		],
		readOnlyWhen: [{ field: 'lifecycle', op: 'neq', value: 'draft' }, { field: 'lifecycle', op: 'neq', value: 'review' }],
	}

	beforeEach(() => {
		mockGet.mockReset()
		mockPatch.mockReset()
		mockGet.mockImplementation(() => Promise.resolve({ data: { results: CARDS } }))
	})

	test('row columns show after the cell columns with each record value', async () => {
		const wrapper = make({ content: CONTENT })
		await flush()
		expect(wrapper.findAll('thead th').map((th) => th.text())).toEqual(['Student', 'nl', 'Mentor comment', 'Lifecycle'])
		expect(wrapper.find('td[data-row-id="r1"][data-col-key="__row:mentorComment"]').text()).toBe('good')
		expect(wrapper.find('td[data-row-id="r2"][data-col-key="__row:lifecycle"]').text()).toBe('finalised')
	})

	test('only the row actions whose condition holds are offered, and they dispatch', async () => {
		const dispatch = jest.fn()
		const wrapper = mount(CnDataMatrixWidget, {
			props: { objectData: { id: 'c-1' }, objectId: 'c-1', content: CONTENT },
			global: {
				provide: { cnDispatchAction: dispatch },
				stubs: {
					NcNoteCard: true,
					NcActions: { template: '<div class="actions"><slot /></div>' },
					NcActionButton: { emits: ['click'], template: '<button type="button" @click="$emit(\'click\')"><slot /></button>' },
				},
			},
		})
		await flush()
		const offered = (rowId) => wrapper.findAll(`[data-testid="cn-data-matrix-widget-row-actions-${rowId}"] button`).map((b) => b.text())
		expect(offered('r1')).toEqual(['Finalise', 'Open'])
		expect(offered('r2')).toEqual(['Reopen', 'Open'])
		await wrapper.find('[data-testid="cn-data-matrix-widget-row-actions-r2"] [data-testid="cn-data-matrix-widget-row-action-reopen"]').trigger('click')
		expect(dispatch).toHaveBeenCalledWith(CONTENT.rowActions[1].action, { row: expect.objectContaining({ id: 'r2' }) })
	})

	test('a row whose actions all fail their condition shows no menu', async () => {
		const wrapper = make({ content: { ...CONTENT, rowActions: [CONTENT.rowActions[1]] } })
		await flush()
		expect(wrapper.find('[data-testid="cn-data-matrix-widget-row-actions-r1"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-data-matrix-widget-row-actions-r2"]').exists()).toBe(true)
	})

	test('a row that is not editable has read only cells and saves nothing', async () => {
		mockPatch.mockResolvedValue({})
		const wrapper = make({ content: CONTENT })
		await flush()
		expect(wrapper.find('td[data-row-id="r1"][data-col-key="nl"]').classes()).not.toContain('cn-data-matrix__cell--read-only')
		expect(wrapper.find('td[data-row-id="r2"][data-col-key="nl"]').classes()).toContain('cn-data-matrix__cell--read-only')
		await cell(wrapper, 'r2', 'nl').trigger('click')
		expect(wrapper.find('td[data-row-id="r2"][data-col-key="nl"] input').exists()).toBe(false)
		await wrapper.vm.onCellEdit({ rowId: 'r2', colKey: 'nl', value: 9 })
		expect(mockPatch).not.toHaveBeenCalled()
		await edit(wrapper, 'r1', 'nl', '8')
		expect(mockPatch).toHaveBeenCalledTimes(1)
	})

	test('the row columns are read only even on an editable row', async () => {
		const wrapper = make({ content: CONTENT })
		await flush()
		expect(wrapper.find('td[data-row-id="r1"][data-col-key="__row:mentorComment"]').classes()).toContain('cn-data-matrix__cell--read-only')
	})
})
