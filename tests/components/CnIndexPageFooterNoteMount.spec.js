/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnIndexPage mounts its footer (CnPagination) for a non-empty one-page list
 * that has a footer note, so the default look can show the note alone
 * (integriq's Data feeds page, found live: the note never rendered because
 * the footer was only mounted for a paged list or the board look).
 *
 * @spec openspec/changes/footer-note-in-the-default-look/specs/index-list-board-look/spec.md#requirement-the-default-look-shows-its-footer-note
 */
const { mount } = require('@vue/test-utils')
const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default

const note = 'A feed is declared by its app in lib/Settings/feeds.json.'

const baseProps = {
	title: 'Data feeds',
	schema: { title: 'Endpoint', properties: { name: { type: 'string' } } },
	objects: [],
	loading: false,
	pagination: { page: 1, pages: 1, limit: 20, total: 4 },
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

function mountIndex(extraProps = {}) {
	return mount(CnIndexPage, {
		props: { ...baseProps, ...extraProps },
		global: {
			stubs,
			mocks: { $route: { params: {}, query: {} }, $router: { push: jest.fn() } },
		},
	})
}

describe('CnIndexPage: the footer is mounted for a one-page list with a note', () => {
	it('mounts the footer with the note on a non-empty one-page list', () => {
		const wrapper = mountIndex({ footerNote: note })
		const footer = wrapper.findComponent({ name: 'CnPagination' })
		expect(footer.exists()).toBe(true)
		expect(footer.props('footerNote')).toBe(note)
		expect(footer.props('variant')).toBe('')
	})

	it('leaves the footer out of a one-page list without a note, as before', () => {
		const wrapper = mountIndex()
		expect(wrapper.findComponent({ name: 'CnPagination' }).exists()).toBe(false)
	})

	it('leaves the footer out of an empty list, note or not', () => {
		const wrapper = mountIndex({ footerNote: note, pagination: { page: 1, pages: 0, limit: 20, total: 0 } })
		expect(wrapper.findComponent({ name: 'CnPagination' }).exists()).toBe(false)
	})

	it('still mounts the footer for a paged list without a note', () => {
		const wrapper = mountIndex({ pagination: { page: 1, pages: 3, limit: 20, total: 55 } })
		expect(wrapper.findComponent({ name: 'CnPagination' }).exists()).toBe(true)
	})
})
