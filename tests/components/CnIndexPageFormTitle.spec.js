/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnIndexPage `formTitle` / `formConfirmLabel`: the built-in form's title and
 * confirm button, one string or per mode, through the host translate.
 */
const mockStore = {
	collections: {},
	loading: {},
	pagination: {},
	facets: {},
	registerObjectType: jest.fn(),
	fetchCollection: jest.fn().mockResolvedValue([]),
	fetchSchema: jest.fn().mockResolvedValue({ title: 'Segment', properties: {} }),
	getSchema: jest.fn(() => ({ title: 'Segment', properties: {} })),
	getError: jest.fn(() => null),
	saveObject: jest.fn(),
}
jest.mock('../../src/store/index.js', () => ({
	__esModule: true,
	useObjectStore: () => mockStore,
	createObjectStore: () => () => mockStore,
}))

const { mount } = require('@vue/test-utils')
const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default

const FormStub = { name: 'CnFormDialog', props: ['dialogTitle', 'confirmLabel', 'eyebrow'], template: '<div class="form-stub" />' }
const stubs = {
	CnDataTable: true,
	CnCardGrid: true,
	CnPagination: true,
	CnActionsBar: true,
	CnContextMenu: true,
	CnRowActions: true,
	CnIndexSidebar: true,
	CnPageHeader: true,
	CnMassDeleteDialog: true,
	CnMassCopyDialog: true,
	CnMassExportDialog: true,
	CnMassImportDialog: true,
	CnDeleteDialog: true,
	CnCopyDialog: true,
	CnFormDialog: FormStub,
	CnAdvancedFormDialog: true,
	NcLoadingIcon: true,
	NcEmptyContent: true,
	CnIcon: true,
}
function mountIt(props) {
	return mount(CnIndexPage, {
		props: { title: 'Segments', register: 'pipelinq', schema: { title: 'Segment', properties: {} }, ...props },
		global: { stubs, mocks: { $route: { params: {}, query: {} }, $router: { push: jest.fn() } } },
	})
}

describe('CnIndexPage formTitle / formConfirmLabel', () => {
	it('names the create and the edit form per mode', async () => {
		const w = mountIt({ formTitle: { create: 'New segment', edit: 'Edit segment' }, formConfirmLabel: { create: 'Create segment', edit: 'Save changes' } })
		w.vm.openFormDialog(null)
		await w.vm.$nextTick()
		let form = w.findComponent({ name: 'CnFormDialog' })
		expect(form.props('dialogTitle')).toBe('New segment')
		expect(form.props('confirmLabel')).toBe('Create segment')
		w.vm.closeFormDialog()
		w.vm.openFormDialog({ id: 's1', name: 'A' })
		await w.vm.$nextTick()
		form = w.findComponent({ name: 'CnFormDialog' })
		expect(form.props('dialogTitle')).toBe('Edit segment')
		expect(form.props('confirmLabel')).toBe('Save changes')
	})

	it('leaves the dialog its own defaults without them', async () => {
		const w = mountIt({})
		w.vm.openFormDialog(null)
		await w.vm.$nextTick()
		const form = w.findComponent({ name: 'CnFormDialog' })
		expect(form.props('dialogTitle')).toBe('')
		expect(form.props('confirmLabel')).toBe('')
	})
})
