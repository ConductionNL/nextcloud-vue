import { isRowActionVisible } from '../../src/utils/rowActionItem.js'
/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A row action whose `visibleWhen` asks an endpoint is decided once for the
 * page: the endpoint part is asked on load and after a refresh, the row part
 * stays for each row, and while the answer is out, or when it fails, the
 * action is hidden on every row.
 *
 * @spec openspec/changes/row-action-endpoint-visibility/specs/index-page/spec.md#requirement-a-row-action-can-be-hidden-on-an-endpoints-answer
 */
import { splitRowVisibleWhen } from '../../src/utils/visibleWhen.js'

jest.mock('../../src/utils/visibleWhen.js', () => {
	const actual = jest.requireActual('../../src/utils/visibleWhen.js')
	return { ...actual, evaluateVisibleWhen: jest.fn() }
})

const { evaluateVisibleWhen } = require('../../src/utils/visibleWhen.js')
const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default

const STATUS = { endpoint: '/apps/x/api/fields/status', field: 'available', op: 'eq', value: true }
const FILE = { field: 'file', op: 'notEmpty' }
const FILL = { id: 'fill', label: 'Fill fields', type: 'open-modal', target: 'X', visibleWhen: { all: [STATUS, FILE] } }

/**
 * Run the page's row-action verdict methods on a bare page state.
 *
 * @param {Array<object>} actions The declared row actions.
 * @return {object} The page state.
 */
function page(actions) {
	const state = { actions, effectiveAppConfig: {}, rowActionPageVisibility: {} }
	state.evaluateRowActionPageVisibility = CnIndexPage.methods.evaluateRowActionPageVisibility.bind(state)
	state.withRowActionPageVerdict = CnIndexPage.methods.withRowActionPageVerdict.bind(state)
	return state
}

describe('splitRowVisibleWhen', () => {
	it('keeps a condition the row decides as the row part', () => {
		expect(splitRowVisibleWhen(FILE)).toEqual({ local: FILE, page: null })
	})

	it('asks an endpoint condition once for the page', () => {
		expect(splitRowVisibleWhen(STATUS)).toEqual({ local: null, page: STATUS })
	})

	it('splits an all list entry by entry', () => {
		expect(splitRowVisibleWhen({ all: [STATUS, FILE, { field: 'x', op: 'empty' }] })).toEqual({
			local: { all: [FILE, { field: 'x', op: 'empty' }] },
			page: STATUS,
		})
	})

	it('asks a mixed any list as a whole for the page', () => {
		const mixed = { any: [STATUS, FILE] }
		expect(splitRowVisibleWhen(mixed)).toEqual({ local: null, page: mixed })
	})

	it('has nothing to split without a condition', () => {
		expect(splitRowVisibleWhen(undefined)).toEqual({ local: null, page: null })
	})
})

describe('a row action hidden on an endpoint\'s answer', () => {
	beforeEach(() => jest.clearAllMocks())

	it('is hidden on every row until the answer is in', () => {
		const state = page([FILL])
		const drawn = state.withRowActionPageVerdict(FILL)
		expect(isRowActionVisible(drawn, { file: 7 })).toBe(false)
	})

	it('asks the endpoint once and then shows on the rows its row part allows', async () => {
		evaluateVisibleWhen.mockResolvedValue(true)
		const state = page([FILL])
		await state.evaluateRowActionPageVisibility()
		expect(evaluateVisibleWhen).toHaveBeenCalledTimes(1)
		expect(evaluateVisibleWhen).toHaveBeenCalledWith(STATUS, { config: {} })
		const drawn = state.withRowActionPageVerdict(FILL)
		expect(drawn.visibleWhen).toEqual(FILE)
		expect(isRowActionVisible(drawn, { file: 7 })).toBe(true)
		expect(isRowActionVisible(drawn, { file: null })).toBe(false)
	})

	it('stays hidden when the answer does not hold or the request fails', async () => {
		evaluateVisibleWhen.mockResolvedValueOnce(false)
		const state = page([FILL])
		await state.evaluateRowActionPageVisibility()
		expect(isRowActionVisible(state.withRowActionPageVerdict(FILL), { file: 7 })).toBe(false)
		evaluateVisibleWhen.mockRejectedValueOnce(new Error('down'))
		await state.evaluateRowActionPageVisibility()
		expect(isRowActionVisible(state.withRowActionPageVerdict(FILL), { file: 7 })).toBe(false)
	})

	it('asks nothing for actions the rows decide alone', async () => {
		const local = { id: 'notes', label: 'Notes', visibleWhen: FILE }
		const state = page([local, { id: 'plain', label: 'Plain' }])
		await state.evaluateRowActionPageVisibility()
		expect(evaluateVisibleWhen).not.toHaveBeenCalled()
		expect(state.withRowActionPageVerdict(local)).toBe(local)
	})

	it('keeps the action\'s own visible predicate next to the verdict', async () => {
		evaluateVisibleWhen.mockResolvedValue(true)
		const gated = { ...FILL, visible: (row) => row.mine === true }
		const state = page([gated])
		await state.evaluateRowActionPageVisibility()
		const drawn = state.withRowActionPageVerdict(gated)
		expect(isRowActionVisible(drawn, { file: 7, mine: true })).toBe(true)
		expect(isRowActionVisible(drawn, { file: 7, mine: false })).toBe(false)
	})
})
