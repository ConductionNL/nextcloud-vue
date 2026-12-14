/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A quick filter with `visibleWhen` puts its Active-line chip up only for a
 * reader the condition holds for (dossiq#5306: "Including work you cover"
 * for a reader who covers nobody did nothing when removed).
 *
 * @spec openspec/specs/active-filter-line-board-look/spec.md#requirement-a-quick-filter-with-an-active-label-joins-the-active-line
 */
import { flushPromises, mount } from '@vue/test-utils'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'

jest.mock('@nextcloud/router', () => ({ generateUrl: (u) => u, generateOcsUrl: (u) => u, imagePath: (a, p) => p }))

const BarStub = {
	name: 'CnActionsBar',
	props: ['activeFilterChips'],
	template: '<div class="bar"><span v-for="c in activeFilterChips" :key="c.key" class="chip">{{ c.label }}</span></div>',
}

/**
 * The covering lens, asking its own endpoint (the condition's answer is
 * cached per url for the page's life, so each case gets its own).
 *
 * @param {string} endpoint The endpoint.
 * @return {object} The quick filter.
 */
function covering(endpoint) {
	return {
		label: 'Including work you cover',
		activeLabel: 'Including work you cover',
		filter: { isDraft: false },
		default: true,
		visibleWhen: { endpoint, field: 'cases', op: 'notEmpty' },
	}
}

/**
 * Answer every fetch with this body (or fail it).
 *
 * @param {object|null} body The JSON body, or null for a failed request.
 * @return {void}
 */
function answer(body) {
	global.fetch = jest.fn(async () => (body === null
		? { ok: false, status: 500, body: null, text: async () => '' }
		: { ok: true, status: 200, json: async () => body }))
}

function mountPage(endpoint) {
	return mount(CnIndexPage, {
		propsData: {
			title: 'Assigned to me',
			schema: { title: 'Case', properties: {} },
			objects: [],
			pagination: { page: 1, pages: 1, total: 0, limit: 20 },
			quickFilters: [covering(endpoint)],
			quickFilterPlacement: 'active',
		},
		global: {
			provide: { cnLook: 'board', cnTranslate: (key) => key },
			mocks: { $router: { push: jest.fn() }, $route: { query: {}, name: 'Cases' } },
			stubs: { CnActionsBar: BarStub, CnDataTable: true, CnCardGrid: true, CnPagination: true, CnContextMenu: true, CnRowActions: true, CnIndexSidebar: true, CnSavedViewsControl: true, CnBuildiqEditButton: true, CnQuickFilterBar: true },
		},
	})
}

describe('a quick filter with visibleWhen', () => {
	it('shows its chip for a reader the condition holds for', async () => {
		answer({ cases: [{ id: 'c1' }], tasks: [] })
		const w = mountPage('/apps/dossiq/api/substitutions/work?a')
		await flushPromises()
		expect(w.vm.activeQuickFilterIndex).toBe(0)
		expect(w.vm.activeFilterChips.map((c) => c.label)).toEqual(['Including work you cover'])
	})

	it('hides its chip for a reader it does not hold for, and while the answer is out', async () => {
		answer({ cases: [], tasks: [] })
		const w = mountPage('/apps/dossiq/api/substitutions/work?b')
		expect(w.vm.activeFilterChips).toEqual([])
		await flushPromises()
		expect(w.vm.activeQuickFilterIndex).toBe(0)
		expect(w.vm.activeFilterChips).toEqual([])
	})

	it('hides its chip when the condition cannot be asked', async () => {
		answer(null)
		const w = mountPage('/apps/dossiq/api/substitutions/work?c')
		await flushPromises()
		expect(w.vm.activeFilterChips).toEqual([])
	})
})
