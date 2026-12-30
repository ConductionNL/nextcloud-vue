/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A list after an index list chooses the record the cards beside it show
 * (board DqContracts: Leverancierslijst, Kwalificatie: <supplier>, Prestaties: <supplier>).
 *
 * @spec openspec/changes/archive/2026-12-05-list-chooses-the-record-beside-it/specs/record-list/spec.md#requirement-a-record-list-can-choose-the-record-the-cards-beside-it-show
 * @spec openspec/changes/archive/2026-12-05-list-chooses-the-record-beside-it/specs/index-page/spec.md#requirement-a-card-after-the-list-can-show-the-record-a-list-beside-it-chose
 * @spec openspec/changes/archive/2026-12-05-list-chooses-the-record-beside-it/specs/index-page/spec.md#requirement-the-cards-after-the-list-can-form-a-headed-section-of-columns
 */
import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import CnIndexPageWidgets from '../../src/components/CnIndexPage/CnIndexPageWidgets.vue'
import CnRecordListWidget from '../../src/components/CnRecordListWidget/CnRecordListWidget.vue'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (path, vars) => path.replace(/\{(\w+)\}/g, (_, k) => vars[k]) }))

const SUPPLIERS = [
	{ id: 's-1', legalName: 'Aannemer Visser B.V.', status: 'active' },
	{ id: 's-2', legalName: 'Groenwerk Zuiddrecht', status: 'active' },
]

async function flush() {
	for (let i = 0; i < 8; i++) {
		await new Promise((resolve) => setTimeout(resolve, 0))
		await nextTick()
	}
}

/** A card that shows the record it is given, as a detail-page widget would. */
const Shows = {
	name: 'Shows',
	props: {
		content: { type: Object, default: () => ({}) },
		objectId: { type: String, default: null },
		objectData: { type: Object, default: null },
	},
	template: '<p class="shows" :data-id="objectId">{{ objectData && objectData.legalName }}</p>',
}

const stubs = { CnIcon: true, NcLoadingIcon: true }

function mountSection(widgets, section = null) {
	return mount(CnIndexPageWidgets, {
		props: { variant: 'after-list', section, widgets },
		global: { provide: { cnRegistry: { shows: Shows } }, stubs },
	})
}

beforeEach(() => {
	axios.get.mockReset()
	axios.get.mockResolvedValue({ data: { results: SUPPLIERS, total: 2 } })
})

describe('a list chooses the record the cards beside it show', () => {
	it('chooses the first row once read, and a click chooses another', async () => {
		const w = mount(CnRecordListWidget, {
			props: { content: { register: 'r', schema: 'supplier', title: '{legalName}', presentation: 'rows', selects: true } },
			global: { stubs },
		})
		await flush()
		expect(w.emitted('select')[0][0].id).toBe('s-1')
		const rows = w.findAll('[data-testid="cn-record-list-select"]')
		expect(rows).toHaveLength(2)
		expect(rows[0].element.tagName).toBe('BUTTON')
		expect(rows[0].attributes('aria-pressed')).toBe('true')
		expect(rows[0].find('.cn-record-list__chevron').exists()).toBe(false)
		await rows[1].trigger('click')
		expect(w.emitted('select').at(-1)[0].id).toBe('s-2')
		expect(w.findAll('[data-testid="cn-record-list-select"]')[1].attributes('aria-pressed')).toBe('true')
	})

	it('chooses nothing and stays a plain list without selects', async () => {
		const w = mount(CnRecordListWidget, {
			props: { content: { register: 'r', schema: 'supplier', title: '{legalName}', presentation: 'rows' } },
			global: { stubs },
		})
		await flush()
		expect(w.emitted('select')).toBeUndefined()
		expect(w.find('[data-testid="cn-record-list-select"]').exists()).toBe(false)
	})

	it('answers null when the list is empty', async () => {
		axios.get.mockResolvedValue({ data: { results: [], total: 0 } })
		const w = mount(CnRecordListWidget, {
			props: { content: { register: 'r', schema: 'supplier', presentation: 'rows', selects: true } },
			global: { stubs },
		})
		await flush()
		expect(w.emitted('select')[0][0]).toBeNull()
	})

	it('a selectionFrom card shows the chosen record, its title filled, and waits for a choice', async () => {
		const w = mountSection([
			{ id: 'suppliers', type: 'record-list', title: 'Leverancierslijst', content: { register: 'r', schema: 'supplier', title: '{legalName}', presentation: 'rows', selects: true } },
			{ id: 'qualification', type: 'shows', title: 'Kwalificatie: {legalName}', selectionFrom: 'suppliers', content: {} },
		], { title: 'Leveranciers', subtitle: 'Het register van leveranciers', columns: 'auto' })
		await flush()
		const card = w.find('[data-testid="cn-index-page-widget-qualification"]')
		expect(card.exists()).toBe(true)
		expect(card.text()).toContain('Kwalificatie: Aannemer Visser B.V.')
		expect(card.find('.shows').attributes('data-id')).toBe('s-1')
		expect(card.find('.shows').text()).toBe('Aannemer Visser B.V.')
		await w.findAll('[data-testid="cn-record-list-select"]')[1].trigger('click')
		await flush()
		const after = w.find('[data-testid="cn-index-page-widget-qualification"]')
		expect(after.text()).toContain('Kwalificatie: Groenwerk Zuiddrecht')
		expect(after.find('.shows').attributes('data-id')).toBe('s-2')
		expect(w.find('[data-testid="cn-index-page-widgets-head"]').text()).toContain('Leveranciers')
		expect(w.find('[data-testid="cn-index-page-widgets-head"]').text()).toContain('Het register van leveranciers')
		expect(w.find('[data-testid="cn-index-page-after-list"]').classes()).toContain('cn-index-page-widgets--columns')
	})

	it('draws no selectionFrom card while the list has chosen nothing', async () => {
		axios.get.mockResolvedValue({ data: { results: [], total: 0 } })
		const w = mountSection([
			{ id: 'suppliers', type: 'record-list', content: { register: 'r', schema: 'supplier', presentation: 'rows', selects: true } },
			{ id: 'qualification', type: 'shows', title: 'Kwalificatie: {legalName}', selectionFrom: 'suppliers', content: {} },
		])
		await flush()
		expect(w.find('[data-testid="cn-index-page-widget-suppliers"]').exists()).toBe(true)
		expect(w.find('[data-testid="cn-index-page-widget-qualification"]').exists()).toBe(false)
		expect(w.find('[data-testid="cn-index-page-widgets-head"]').exists()).toBe(false)
		expect(w.find('[data-testid="cn-index-page-after-list"]').classes()).not.toContain('cn-index-page-widgets--columns')
	})
})
