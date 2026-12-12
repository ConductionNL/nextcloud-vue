/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Saved views and the search source: the sidebar shows Descending for a chosen
 * option sorted the other way (#2203), search results carry row actions
 * (#2193), the exports card's empty line follows the runs it draws (#2197),
 * and a detail page without register/schema is not the target of every
 * unbound index (#2192).
 */
import { mount } from '@vue/test-utils'
import CnExportsWidget from '../../src/components/CnExportsWidget/CnExportsWidget.vue'
import CnIndexSidebar from '../../src/components/CnIndexSidebar/CnIndexSidebar.vue'
import CnPageRenderer from '../../src/components/CnPageRenderer/CnPageRenderer.vue'
import { indexSources } from '../../src/composables/indexSources.js'

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(() => Promise.resolve({ data: { results: [] } })) },
}))

describe('sidebar sort direction for a chosen option (#2203)', () => {
	const options = [
		{ value: 'title', label: 'Title', keys: [{ key: 'title', order: 'asc' }] },
		{ value: 'deadline', label: 'Deadline', keys: [{ key: 'deadline', order: 'asc' }] },
	]
	function mountSidebar(props) {
		return mount(CnIndexSidebar, {
			props: { open: true, sortOptions: options, ...props },
			global: {
				stubs: {
					NcAppSidebar: { template: '<div><slot /></div>' },
					NcAppSidebarTab: { template: '<div><slot /></div>' },
					NcSelect: true,
					NcCheckboxRadioSwitch: true,
				},
			},
		})
	}

	it('reads Descending when the chosen option is sorted reversed', () => {
		const w = mountSidebar({ currentSortValue: 'deadline', currentSort: [{ key: 'deadline', order: 'desc' }] })
		expect(w.vm.sortDirection).toBe('desc')
		expect(w.vm.sortSelected.value).toBe('deadline')
	})

	it('reads Ascending when the chosen option is sorted as declared', () => {
		const w = mountSidebar({ currentSortValue: 'deadline', currentSort: [{ key: 'deadline', order: 'asc' }] })
		expect(w.vm.sortDirection).toBe('asc')
	})
})

describe('search source row actions (#2193)', () => {
	it('offers Open, Open in new tab and Copy link on a row with a link only', () => {
		const source = indexSources.search({ kinds: [] }, {})
		const ids = source.rowActions.map((a) => a.id)
		expect(ids).toEqual(['open', 'open-new-tab', 'copy-link'])
		const row = { href: '/index.php/apps/dossiq/cases/1' }
		expect(source.rowActions.every((a) => a.visible(row))).toBe(true)
		expect(source.rowActions.some((a) => a.visible({}))).toBe(false)
		const newTab = source.rowActions[1]
		expect(newTab.href(row)).toBe(row.href)
		expect(newTab.linkTarget).toBe('_blank')
	})
})

describe('exports card empty line (#2197)', () => {
	it('says there are no exports when every run is file-less', async () => {
		const w = mount(CnExportsWidget, { props: { content: {} } })
		w.vm.runs = [{ filename: 'a.csv', fileId: null, status: 'done' }]
		w.vm.loading = false
		await w.vm.$nextTick()
		expect(w.find('[data-testid="cn-exports-empty"]').exists()).toBe(true)
		expect(w.find('.cn-exports-widget__list').exists()).toBe(false)
	})
})

describe('detail pages by register and schema (#2192)', () => {
	it('leaves out a detail page bound to no register/schema', () => {
		const pages = [
			{ id: 'mail-detail', type: 'detail', config: {} },
			{ id: 'case-detail', type: 'detail', config: { register: 'r', schema: 'case' } },
		]
		const map = CnPageRenderer.computed.detailPageByRegisterSchema.call({ effectiveManifest: { pages } })
		expect(map.has('undefined undefined')).toBe(false)
		expect(map.get('r case').id).toBe('case-detail')
	})
})
