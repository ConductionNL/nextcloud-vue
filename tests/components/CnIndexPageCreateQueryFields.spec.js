/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `createQueryFields` lets a link such as
 * `/cases?action=create&caseTypeIdentifier=conduction-issue` open the
 * built-in create dialog with that field already set.
 */

jest.mock('@nextcloud/auth', () => ({
	getCurrentUser: jest.fn(() => ({ uid: 'alice' })),
}))

const { mount } = require('@vue/test-utils')

const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default
const { lazyStub } = require('../support/lazyStub.js')
const CnFormDialogComponent = require('../../src/components/CnFormDialog/CnFormDialog.vue').default
const CnAdvancedFormDialogComponent = require('../../src/components/CnAdvancedFormDialog/CnAdvancedFormDialog.vue').default

const SCHEMA = {
	title: 'Case',
	properties: {
		title: { type: 'string' },
		caseTypeIdentifier: { type: 'string', enum: ['conduction-issue', 'complaint'] },
	},
}

const stubs = {
	CnDataTable: true,
	CnCardGrid: true,
	CnPagination: true,
	CnContextMenu: true,
	CnRowActions: true,
	CnIndexSidebar: true,
	CnMassDeleteDialog: true,
	CnMassCopyDialog: true,
	CnMassExportDialog: true,
	CnMassImportDialog: true,
	CnDeleteDialog: true,
	CnCopyDialog: true,
	CnAdvancedFormDialog: lazyStub(CnAdvancedFormDialogComponent),
	NcLoadingIcon: true,
	NcEmptyContent: true,
	CnPageHeader: true,
	CnActionButtons: true,
	CnWidgetGrid: true,
	CnObjectSidebar: true,
	CnTabs: true,
	CnFormDialog: lazyStub(CnFormDialogComponent),
}

/**
 * @param {object} query The route query the page is opened with.
 * @param {object} extra Props merged over the base set.
 * @return {{wrapper: object, replace: jest.Mock}} The mounted page and the router's replace.
 */
function mountAt(query, extra = {}) {
	const replace = jest.fn(() => Promise.resolve())
	const wrapper = mount(CnIndexPage, {
		props: { title: 'Cases', schema: SCHEMA, objects: [], loading: false, createQueryFields: ['caseTypeIdentifier'], ...extra },
		global: { stubs, mocks: { $route: { params: {}, query }, $router: { push: jest.fn(), replace } } },
	})
	return { wrapper, replace }
}

describe('CnIndexPage createQueryFields', () => {
	it('opens the create dialog with the field the address names', async () => {
		const { wrapper, replace } = mountAt({ action: 'create', caseTypeIdentifier: 'conduction-issue' })
		await wrapper.vm.$nextTick()

		expect(wrapper.vm.showFormDialogVisible).toBe(true)
		expect(wrapper.vm.resolvedCreateDefaults).toEqual({ caseTypeIdentifier: 'conduction-issue' })
		expect(replace).toHaveBeenCalledWith({ query: {} })
	})

	it('leaves the field empty for a value the enum does not list', async () => {
		const { wrapper } = mountAt({ action: 'create', caseTypeIdentifier: 'nonsense' })
		await wrapper.vm.$nextTick()

		expect(wrapper.vm.showFormDialogVisible).toBe(true)
		expect(wrapper.vm.resolvedCreateDefaults).toBeNull()
	})

	it('seeds nothing when the address names no field', async () => {
		const { wrapper } = mountAt({ action: 'create' })
		await wrapper.vm.$nextTick()

		expect(wrapper.vm.resolvedCreateDefaults).toBeNull()
	})

	it('ignores a key the page did not declare and keeps it in the address', async () => {
		const { wrapper, replace } = mountAt({ action: 'create', title: 'x' })
		await wrapper.vm.$nextTick()

		expect(wrapper.vm.resolvedCreateDefaults).toBeNull()
		expect(replace).toHaveBeenCalledWith({ query: { title: 'x' } })
	})

	it('drops the seed when the dialog closes, and keeps createDefaults beneath it', async () => {
		const { wrapper } = mountAt(
			{ action: 'create', caseTypeIdentifier: 'complaint' },
			{ createDefaults: { title: 'New', caseTypeIdentifier: 'conduction-issue' } },
		)
		await wrapper.vm.$nextTick()

		expect(wrapper.vm.resolvedCreateDefaults).toEqual({ title: 'New', caseTypeIdentifier: 'complaint' })
		wrapper.vm.closeFormDialog()
		expect(wrapper.vm.resolvedCreateDefaults).toEqual({ title: 'New', caseTypeIdentifier: 'conduction-issue' })
	})
})
