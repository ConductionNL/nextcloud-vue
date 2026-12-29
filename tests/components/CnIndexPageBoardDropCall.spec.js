/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * board-drop-actions: a board view's `onDrop` api-call is what a drop runs on
 * an index page, in place of the PATCH; a named moveHandler still wins.
 *
 * @spec openspec/changes/board-drop-actions/specs/board-view/spec.md#requirement-a-drop-can-call-an-endpoint
 */
var mockRefs = jest.fn()
var mockPatch = jest.fn()
var mockDropCall = jest.fn()

jest.mock('../../src/utils/boardReferenceColumns.js', () => ({
	__esModule: true,
	...jest.requireActual('../../src/utils/boardReferenceColumns.js'),
	fetchReferenceObjects: (...args) => mockRefs(...args),
}))

jest.mock('../../src/utils/objectWrite.js', () => ({
	__esModule: true,
	...jest.requireActual('../../src/utils/objectWrite.js'),
	patchObject: (...args) => mockPatch(...args),
}))

jest.mock('../../src/utils/boardDropCall.js', () => ({
	__esModule: true,
	...jest.requireActual('../../src/utils/boardDropCall.js'),
	runBoardDropCall: (...args) => mockDropCall(...args),
}))

import { flushPromises, mount } from '@vue/test-utils'
import CnBoardView from '../../src/components/CnBoardView/CnBoardView.vue'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'

const SCHEMA = {
	title: 'Case',
	slug: 'case',
	properties: {
		title: { type: 'string' },
		status: { type: 'string', $ref: 'statusType' },
		caseType: { type: 'string', $ref: 'caseType', title: 'Case type' },
		assignee: { type: 'string' },
	},
}
const STATUSES = [
	{ id: 's1', name: 'Ontvangen', order: 1, caseType: 'woo' },
	{ id: 's2', name: 'In behandeling', order: 2, caseType: 'woo' },
	{ id: 'b1', name: 'Ontvangen', order: 1, caseType: 'bez' },
	{ id: 'b4', name: 'Hoorzitting', order: 4, caseType: 'bez' },
]
const TYPES = [{ id: 'woo', title: 'Woo-verzoek' }, { id: 'bez', title: 'Bezwaar' }]
const ROWS = [
	{ id: 'c1', title: 'Rapport A16', status: 's1', caseType: 'woo', assignee: 'pieter' },
	{ id: 'c2', title: 'Parkeren', status: 's2', caseType: 'woo', assignee: '' },
	{ id: 'c3', title: 'Bezwaar boete', status: 'b1', caseType: 'bez', assignee: 'anouk' },
]
const BOARD = {
	statusField: 'status',
	cardFields: ['title'],
	hint: 'Een kolom per waarde.',
	columnSwitchLabel: 'Kolommen',
	narrow: { field: 'caseType', label: 'Zaaktype', allLabel: 'Alle zaaktypen', source: { schema: 'caseType', labelField: 'title' } },
	columnFields: [
		{ field: 'status', label: 'status', source: { schema: 'statusType', labelField: 'name', orderField: 'order', mergeBy: 'name', narrowBy: { field: 'caseType', rowField: 'caseType' } } },
		{ field: 'caseType', label: 'type', source: { schema: 'caseType', labelField: 'title' }, readOnly: true },
		{ field: 'assignee', label: 'behandelaar', kind: 'values', emptyLabel: 'Niemand' },
	],
}

async function mountPage(extra = {}, registry = {}) {
	const w = mount(CnIndexPage, {
		attachTo: document.body,
		propsData: {
			title: 'Alle zaken',
			register: 'dossiq',
			schema: SCHEMA,
			objects: ROWS,
			viewMode: 'board',
			viewModes: ['table', 'board'],
			pagination: { page: 1, pages: 1, total: 3, limit: 20 },
			board: BOARD,
			...extra,
		},
		global: {
			provide: { cnLook: 'board', cnRegistry: registry },
			mocks: { $router: { push: jest.fn() }, $route: { query: {}, params: {}, name: 'Cases' } },
			stubs: { CnDataTable: true, CnCardGrid: true, CnPagination: true, CnContextMenu: true, CnRowActions: true, CnIndexSidebar: true, CnSavedViewsControl: true, CnBuildiqEditButton: true },
		},
	})
	await flushPromises()
	return w
}

const board = (w) => w.findComponent(CnBoardView)
const ON_DROP = { type: 'api-call', url: '/apps/dossiq/api/cases/@row.id/status', payload: { to: '@column' } }

describe('CnIndexPage board: a drop can call an endpoint', () => {
	beforeEach(() => {
		mockRefs.mockReset()
		mockRefs.mockImplementation(async ({ schema }) => (schema === 'statusType' ? STATUSES : TYPES))
		mockPatch.mockReset()
		mockPatch.mockResolvedValue({})
		mockDropCall.mockReset()
		mockDropCall.mockResolvedValue({ id: 'c2' })
	})

	it('sends the declared call with the referenced value, and no PATCH', async () => {
		const w = await mountPage({ board: { ...BOARD, onDrop: ON_DROP } })
		await board(w).props('runTransition')({ card: ROWS[1], toKey: 'Ontvangen' })
		expect(mockDropCall).toHaveBeenCalledWith(ON_DROP, { card: ROWS[1], toKey: 'Ontvangen', value: 's1', values: null })
		expect(mockPatch).not.toHaveBeenCalled()
		w.unmount()
	})

	it('a refused call is a rejected move, so the board returns the card', async () => {
		mockDropCall.mockRejectedValue(new Error('Not while the decision is open.'))
		const w = await mountPage({ board: { ...BOARD, onDrop: ON_DROP } })
		await expect(board(w).props('runTransition')({ card: ROWS[1], toKey: 'Ontvangen' })).rejects.toThrow('Not while the decision is open.')
		expect(mockPatch).not.toHaveBeenCalled()
		w.unmount()
	})

	it('a column field declares its own call', async () => {
		const own = { type: 'api-call', url: '/apps/dossiq/api/cases/@row.id/assign', payload: { user: '@column' } }
		const columnFields = BOARD.columnFields.map((entry) => (entry.field === 'assignee' ? { ...entry, onDrop: own } : entry))
		const w = await mountPage({ board: { ...BOARD, columnFields } })
		await w.find('[data-testid="cn-board-column-switch-select"]').setValue('assignee')
		await flushPromises()
		await board(w).props('runTransition')({ card: ROWS[1], toKey: 'anouk' })
		expect(mockDropCall).toHaveBeenCalledWith(own, expect.objectContaining({ card: ROWS[1], toKey: 'anouk', value: 'anouk' }))
		expect(mockPatch).not.toHaveBeenCalled()
		w.unmount()
	})

	it('the board call is for the status field; another column field keeps its PATCH', async () => {
		const w = await mountPage({ board: { ...BOARD, onDrop: ON_DROP } })
		await w.find('[data-testid="cn-board-column-switch-select"]').setValue('assignee')
		await flushPromises()
		await board(w).props('runTransition')({ card: ROWS[1], toKey: 'anouk' })
		expect(mockDropCall).not.toHaveBeenCalled()
		expect(mockPatch.mock.calls.map((c) => c[1])).toEqual([{ assignee: 'anouk' }])
		w.unmount()
	})

	it('a drop with a form asks it first and sends its answers along', async () => {
		const dialog = { title: 'Why was it lost?', schema: { type: 'object', properties: { reason: { type: 'string' } } } }
		const w = await mountPage({ board: { ...BOARD, onDrop: { ...ON_DROP, dialog } } })
		const moving = board(w).props('runTransition')({ card: ROWS[1], toKey: 'Ontvangen' })
		await flushPromises()
		const form = w.findComponent('[data-testid="cn-board-drop-form"]')
		expect(form.exists()).toBe(true)
		expect(mockDropCall).not.toHaveBeenCalled()
		form.vm.$emit('confirm', { reason: 'price' })
		await moving
		expect(mockDropCall).toHaveBeenCalledWith(expect.objectContaining({ dialog }), { card: ROWS[1], toKey: 'Ontvangen', value: 's1', values: { reason: 'price' } })
		expect(w.findComponent('[data-testid="cn-board-drop-form"]').exists()).toBe(false)
		w.unmount()
	})

	it('closing the form puts the card back without a call', async () => {
		const dialog = { schema: { type: 'object', properties: { reason: { type: 'string' } } } }
		const w = await mountPage({ board: { ...BOARD, onDrop: { ...ON_DROP, dialog } } })
		const moving = board(w).props('runTransition')({ card: ROWS[1], toKey: 'Ontvangen' })
		await flushPromises()
		w.findComponent('[data-testid="cn-board-drop-form"]').vm.$emit('close')
		await expect(moving).rejects.toThrow('The move was cancelled.')
		expect(mockDropCall).not.toHaveBeenCalled()
		expect(mockPatch).not.toHaveBeenCalled()
		w.unmount()
	})

	it('a keyboard user moving a card from its Move menu sends the same call', async () => {
		const w = await mountPage({ board: { ...BOARD, onDrop: ON_DROP } })
		await w.find('[data-testid="cn-board-card-menu"][data-card-id="c2"]').trigger('click')
		await w.find('[data-testid="cn-board-menu-move"][data-target="Ontvangen"]').trigger('click')
		await flushPromises()
		expect(mockDropCall).toHaveBeenCalledWith(ON_DROP, expect.objectContaining({ card: expect.objectContaining({ id: 'c2' }), toKey: 'Ontvangen', value: 's1' }))
		expect(mockPatch).not.toHaveBeenCalled()
		w.unmount()
	})

	it('a named moveHandler still makes the move', async () => {
		const handler = jest.fn().mockResolvedValue({ id: 'c2' })
		const w = await mountPage({ board: { ...BOARD, onDrop: ON_DROP, moveHandler: 'caseStatusMove' } }, { caseStatusMove: handler })
		await board(w).props('runTransition')({ card: ROWS[1], toKey: 'Ontvangen' })
		expect(handler).toHaveBeenCalled()
		expect(mockDropCall).not.toHaveBeenCalled()
		w.unmount()
	})
})

describe('CnIndexPage board: swimlanes follow a declared sort', () => {
	beforeEach(() => {
		mockRefs.mockReset()
		mockRefs.mockImplementation(async ({ schema }) => (schema === 'statusType' ? STATUSES : TYPES))
	})

	const DUE = [
		{ id: 'd1', title: 'Late', status: 's1', caseType: 'woo', assignee: 'pieter', due: '2027-03-01' },
		{ id: 'd2', title: 'Soon', status: 's1', caseType: 'woo', assignee: 'pieter', due: '2027-01-10' },
		{ id: 'd3', title: 'Other', status: 's1', caseType: 'woo', assignee: 'anouk', due: '2027-02-01' },
		{ id: 'd4', title: 'First', status: 's1', caseType: 'woo', assignee: 'pieter', due: '2027-01-02' },
	]
	const cardsIn = (w, lane) => w.find(`[data-testid="cn-board-lane"][data-lane="${lane}"]`)
		.findAll('[data-testid="cn-board-card"]').map((c) => c.attributes('data-card-id'))

	it('puts every card in its lane, earliest due date first', async () => {
		const w = await mountPage({ objects: DUE, board: { ...BOARD, swimlaneField: 'assignee', sort: { field: 'due', order: 'asc' } } })
		expect(cardsIn(w, 'pieter')).toEqual(['d4', 'd2', 'd1'])
		expect(cardsIn(w, 'anouk')).toEqual(['d3'])
		w.unmount()
	})

	it('keeps the list order without a sort', async () => {
		const w = await mountPage({ objects: DUE, board: { ...BOARD, swimlaneField: 'assignee' } })
		expect(cardsIn(w, 'pieter')).toEqual(['d1', 'd2', 'd4'])
		w.unmount()
	})
})
