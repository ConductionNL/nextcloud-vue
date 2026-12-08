/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Search source remainder (NCVUE-FIXES batch 6): a named source's download is
 * named after the title as shown (#2198), a create hook can call a create off
 * without an error (#2206), and the duplicate warning's record link reads as
 * a link and opens in a new tab (#2207). The refused term (#2194) is in
 * tests/composables/indexSourcesSearchRefusedTerm.spec.js.
 */
import { mount } from '@vue/test-utils'
import CnDuplicateWarning from '../../src/components/CnDuplicateWarning/CnDuplicateWarning.vue'
import CnFormDialog from '../../src/components/CnFormDialog/CnFormDialog.vue'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'

jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: (p) => `/nc${p}`, generateOcsUrl: (p) => `/ocs/${p}` }))

describe('named source download name (#2198)', () => {
	const name = (ctx) => CnIndexPage.methods.namedDownloadName.call({ cnTranslate: (k) => k, entitySource: 'search', ...ctx })

	it('uses the title as shown, with the term filled in, not the raw template', () => {
		expect(name({ shownTitle: 'Zoeken: Lindelaan' })).toBe('zoeken-lindelaan')
	})

	it('translates the shown title and keeps accented letters as their base letter', () => {
		expect(name({ shownTitle: 'Search', cnTranslate: (k) => (k === 'Search' ? 'Resultaten Café' : k) })).toBe('resultaten-cafe')
	})

	it('falls back to the source name, then export', () => {
		expect(name({ shownTitle: '' })).toBe('search')
		expect(name({ shownTitle: '', entitySource: '' })).toBe('export')
	})
})

describe('a create hook calls the create off (#2206)', () => {
	it('the index page passes the cancel on and emits no create', async () => {
		const results = []
		const ctx = {
			editItem: null,
			createOverride: async () => ({ cancelled: true }),
			register: 'r',
			schema: 's',
			objectType: 'r-s',
			effectiveSchema: {},
			setFormResult: (r) => results.push(r),
			$emit: jest.fn(),
			list: { refresh: jest.fn() },
		}
		await CnIndexPage.methods.onFormConfirm.call(ctx, { title: 'x' })
		expect(results).toEqual([{ cancelled: true }])
		expect(ctx.$emit).not.toHaveBeenCalled()
		expect(ctx.list.refresh).not.toHaveBeenCalled()
	})

	it('the form dialog stops loading and shows no result', () => {
		const ctx = { loading: true, result: null, applyResult: jest.fn() }
		CnFormDialog.methods.setResult.call(ctx, { cancelled: true })
		expect(ctx.loading).toBe(false)
		expect(ctx.result).toBe(null)
		expect(ctx.applyResult).not.toHaveBeenCalled()
	})
})

describe('duplicate warning record link (#2207)', () => {
	const STUBS = {
		CnDialog: { template: '<div><slot /><slot name="actions" /></div>' },
		NcButton: { template: '<button><slot /></button>' },
		CnIcon: { props: ['name'], template: '<i :data-icon="name" />' },
		NcTextField: true,
		NcNoteCard: { template: '<div><slot /></div>' },
	}

	it('opens the record in a new tab, says so in its name and is styled as a link', () => {
		const w = mount(CnDuplicateWarning, {
			props: { matches: [{ uuid: 'c-1', score: 0.9, matchedOn: [] }], records: [{ id: 'c-1', title: 'Lindelaan' }], recordUrl: '/apps/dossiq/cases/{uuid}' },
			global: { stubs: STUBS },
		})
		const link = w.find('[data-testid="cn-duplicate-warning-match"] a')
		expect(link.attributes('href')).toBe('/nc/apps/dossiq/cases/c-1')
		expect(link.attributes('target')).toBe('_blank')
		expect(link.attributes('rel')).toContain('noopener')
		expect(link.attributes('aria-label')).toBe('Lindelaan (opens in a new tab)')
		expect(link.classes()).toContain('cn-duplicate-warning__link')
		expect(link.find('[data-icon="OpenInNew"]').exists()).toBe(true)
	})
})
