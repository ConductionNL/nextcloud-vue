/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `pages[].referencePreview: true` (case-page-and-list-as-a-place REQ-CPL-03):
 * a reference on the page shows a summary of the record it points at without
 * leaving. CnPageRenderer provides `cnReferencePreview` for the page; a record
 * list whose rows open a detail page then draws each row's title as a
 * CnReferencePreview of that row's record, and opens it on activation.
 *
 * @spec openspec/specs/reference-preview-from-page/spec.md#requirement-a-page-can-turn-on-reference-previews
 */
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(() => new Promise(() => {})) } }))

import { mount } from '@vue/test-utils'
import CnPageRenderer from '../../src/components/CnPageRenderer/CnPageRenderer.vue'
import CnRecordListWidget from '../../src/components/CnRecordListWidget/CnRecordListWidget.vue'

const PAGES = [
	{ id: 'CaseDetail', type: 'detail', referencePreview: true, config: { register: 'dossiq', schema: 'case' } },
	{ id: 'TaskDetail', type: 'detail', config: { register: 'dossiq', schema: 'task' } },
]

describe('reference previews from a page declaration', () => {
	it('CnPageRenderer provides the switch and the target of a detail route', () => {
		const provided = CnPageRenderer.provide.call({ currentPage: PAGES[0], pageById: new Map(PAGES.map((p) => [p.id, p])), resolvedLook: 'board', pageSidebarVisible: {}, pageSidebarComponent: {}, detailObjectContext: {} })
		expect(provided.cnReferencePreview.enabled).toBe(true)
		expect(provided.cnReferencePreview.targetFor('CaseDetail')).toEqual({ register: 'dossiq', schema: 'case' })
		expect(provided.cnReferencePreview.targetFor('Nope')).toBeNull()
	})

	it('a record list draws a row\'s title as a preview of the row\'s record, and opens it', async () => {
		const push = jest.fn(() => Promise.resolve())
		const w = mount(CnRecordListWidget, {
			props: { content: { register: 'r', schema: 'relation', rowRoute: 'CaseDetail', rowIdField: 'caseId', title: '{title}' } },
			global: {
				provide: { cnReferencePreview: { enabled: true, targetFor: (name) => (name === 'CaseDetail' ? { register: 'dossiq', schema: 'case' } : null) } },
				mocks: { $router: { push, resolve: () => ({ href: '#' }) } },
				stubs: { CnIcon: true, NcLoadingIcon: true, NcPopover: { template: '<span><slot name="trigger" /><slot /></span>' } },
			},
		})
		w.vm.rows = [{ id: 'rel-1', caseId: 'c-9', title: 'Kapvergunning Molenweg 4' }]
		await w.vm.$nextTick()
		const trigger = w.find('[data-testid="cn-reference-preview-trigger"]')
		expect(trigger.exists()).toBe(true)
		expect(trigger.text()).toBe('Kapvergunning Molenweg 4')
		await trigger.trigger('click')
		expect(push).toHaveBeenCalledWith({ name: 'CaseDetail', params: { id: 'c-9' } })
	})

	it('keeps the row a plain link without the page switch', async () => {
		const w = mount(CnRecordListWidget, {
			props: { content: { register: 'r', schema: 'relation', rowRoute: 'CaseDetail', rowIdField: 'caseId', title: '{title}' } },
			global: { mocks: { $router: { push: jest.fn(), resolve: () => ({ href: '#' }) } }, stubs: { CnIcon: true, NcLoadingIcon: true, RouterLink: { template: '<a><slot /></a>' } } },
		})
		w.vm.rows = [{ id: 'rel-1', caseId: 'c-9', title: 'Kapvergunning Molenweg 4' }]
		await w.vm.$nextTick()
		expect(w.find('[data-testid="cn-reference-preview-trigger"]').exists()).toBe(false)
	})
})

describe('reference previews in an object list', () => {
	const target = { enabled: true, targetFor: (name) => (name === 'CaseDetail' ? { register: 'dossiq', schema: 'case' } : null) }
	const columns = [{ key: 'title', label: 'Title' }, { key: 'status', label: 'Status' }]

	const mountList = async (content, provide) => {
		const { default: CnObjectListWidget } = await import('../../src/components/CnObjectListWidget/CnObjectListWidget.vue')
		const push = jest.fn(() => Promise.resolve())
		const w = mount(CnObjectListWidget, {
			props: { content: { register: 'dossiq', schema: 'case', columns, ...content }, presetRows: [{ id: 'c-2', title: 'Deelzaak kap', status: 'open' }] },
			global: {
				provide,
				mocks: { $router: { push, resolve: () => ({ href: '#' }) } },
				stubs: { CnIcon: true, NcLoadingIcon: true, NcPopover: { template: '<span><slot name="trigger" /><slot /></span>' } },
			},
		})
		await w.vm.$nextTick()
		return { w, push }
	}

	it('draws the title cell of a row that opens a detail page as a preview, and opens it', async () => {
		const { w, push } = await mountList({ rowRoute: 'CaseDetail' }, { cnReferencePreview: target })
		expect(w.vm.previewColumn).toEqual({ key: 'title', register: 'dossiq', schema: 'case' })
		const trigger = w.find('[data-testid="cn-reference-preview-trigger"]')
		expect(trigger.exists()).toBe(true)
		expect(trigger.text()).toBe('Deelzaak kap')
		await trigger.trigger('click')
		expect(push).toHaveBeenCalledWith({ name: 'CaseDetail', params: { id: 'c-2' } })
	})

	it('writes a date column\'s value as a date, not the stored timestamp', async () => {
		const { w } = await mountList({ rowRoute: 'CaseDetail', columns: [{ key: 'title', label: 'Title', format: 'date-time' }] }, { cnReferencePreview: target })
		expect(w.vm.previewColumn.format).toBe('date-time')
		const label = w.vm.previewLabelOf('2026-03-04T09:15:00+00:00', 'date-time')
		expect(label).not.toContain('2026-03-04T')
		expect(label).toMatch(/2026/)
		expect(w.vm.previewLabelOf('2026-03-04T09:15:00+00:00')).toBe('2026-03-04T09:15:00+00:00')
		expect(w.vm.previewLabelOf('not a date', 'date')).toBe('not a date')
	})

	it('reads the record id from rowIdField', async () => {
		const { w } = await mountList({ rowRoute: 'CaseDetail', rowIdField: 'caseId' }, { cnReferencePreview: target })
		expect(w.vm.previewIdOf({ id: 'link-1', caseId: 'c-9' })).toBe('c-9')
	})

	it('offers no preview without the page switch, for another route, or over a widget column', async () => {
		expect((await mountList({ rowRoute: 'CaseDetail' }, {})).w.vm.previewColumn).toBeNull()
		expect((await mountList({ rowRoute: 'TaskDetail' }, { cnReferencePreview: target })).w.vm.previewColumn).toBeNull()
		expect((await mountList({ rowRoute: 'CaseDetail', rowRouteField: 'kind' }, { cnReferencePreview: target })).w.vm.previewColumn).toBeNull()
		const widgetFirst = await mountList({ rowRoute: 'CaseDetail', columns: [{ key: 'status', widget: 'badge' }, ...columns] }, { cnReferencePreview: target })
		expect(widgetFirst.w.vm.previewColumn).toBeNull()
		expect(widgetFirst.w.find('[data-testid="cn-reference-preview-trigger"]').exists()).toBe(false)
	})
})

describe('fetchObjectRecord', () => {
	it('answers null for a reference it cannot load, and for a refused read', async () => {
		const { fetchObjectRecord } = await import('../../src/components/CnReferencePreview/fetchObjectRecord.js')
		expect(await fetchObjectRecord({ recordId: '', register: 'r', schema: 's' })).toBeNull()
		const { default: axios } = await import('@nextcloud/axios')
		axios.get.mockImplementationOnce(() => Promise.reject(new Error('403')))
		expect(await fetchObjectRecord({ recordId: 'x', register: 'r', schema: 's' })).toBeNull()
		axios.get.mockImplementationOnce(() => Promise.resolve({ data: { id: 'x', title: 'T' } }))
		expect(await fetchObjectRecord({ recordId: 'x', register: 'r', schema: 's' })).toEqual({ id: 'x', title: 'T' })
	})
})
