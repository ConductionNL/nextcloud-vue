/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A link with `?new=1` opens an index page's create dialog: the registry
 * `createModal` when the page has one, else the built-in form dialog. The
 * address is cleaned afterwards, and a user who may not add sees the plain list.
 */

const { mount } = require('@vue/test-utils')
const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default

const baseProps = {
	title: 'Tickets',
	schema: { title: 'Ticket', properties: { title: { type: 'string' } } },
	objects: [],
	loading: false,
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
	CnFormDialog: true,
	CnAdvancedFormDialog: true,
	NcLoadingIcon: true,
	NcEmptyContent: true,
}

/**
 * @param {object} query The route query of the page.
 * @param {object} extraProps Props merged over the base set.
 * @param {object} provide Injections (`cnOpenModal`).
 * @return {{wrapper: object, replace: Function}} Mounted page and the router.replace spy.
 */
function mountWithQuery(query, extraProps = {}, provide = {}) {
	const replace = jest.fn(() => Promise.resolve())
	const wrapper = mount(CnIndexPage, {
		props: { ...baseProps, ...extraProps },
		global: {
			stubs,
			provide,
			mocks: { $route: { params: {}, query }, $router: { push: jest.fn(), replace } },
		},
	})
	return { wrapper, replace }
}

describe('CnIndexPage — ?new=1 create link', () => {
	it('opens the createModal once, through cnOpenModal', () => {
		const cnOpenModal = jest.fn()
		mountWithQuery({ new: '1' }, { createModal: 'RequestCreateDialog' }, { cnOpenModal })

		expect(cnOpenModal).toHaveBeenCalledTimes(1)
		expect(cnOpenModal).toHaveBeenCalledWith('RequestCreateDialog')
	})

	it('removes `new` from the address and keeps the other parameters', () => {
		const { replace } = mountWithQuery(
			{ new: '1', status: 'open' },
			{ createModal: 'RequestCreateDialog' },
			{ cnOpenModal: jest.fn() },
		)

		expect(replace).toHaveBeenCalledTimes(1)
		expect(replace).toHaveBeenCalledWith({ query: { status: 'open' } })
	})

	it('opens no modal when the user may not add, and still removes `new`', () => {
		const cnOpenModal = jest.fn()
		const { wrapper, replace } = mountWithQuery(
			{ new: '1' },
			{ createModal: 'RequestCreateDialog', showAdd: false },
			{ cnOpenModal },
		)

		expect(cnOpenModal).not.toHaveBeenCalled()
		expect(wrapper.vm.showFormDialogVisible).toBeFalsy()
		expect(replace).toHaveBeenCalledWith({ query: {} })
	})

	it('opens the built-in form dialog on a page without createModal', () => {
		const { wrapper, replace } = mountWithQuery({ new: '1' })

		expect(wrapper.vm.showFormDialogVisible).toBe(true)
		expect(replace).toHaveBeenCalledWith({ query: {} })
	})

	it('does nothing without the parameter', () => {
		const cnOpenModal = jest.fn()
		const { wrapper, replace } = mountWithQuery({ status: 'open' }, { createModal: 'X' }, { cnOpenModal })

		expect(cnOpenModal).not.toHaveBeenCalled()
		expect(wrapper.vm.showFormDialogVisible).toBeFalsy()
		expect(replace).not.toHaveBeenCalled()
	})
})
