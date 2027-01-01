/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnIndexPage `form`: a page without an OpenRegister schema, such as a list
 * over an app's own endpoint, takes its form fields from the manifest
 * `form.fields` (nextcloud-vue#3765, endpoint-source-crud).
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
	saveObject: jest.fn().mockResolvedValue({ id: 'store-1' }),
}
jest.mock('../../src/store/index.js', () => ({
	__esModule: true,
	useObjectStore: () => mockStore,
	createObjectStore: () => () => mockStore,
}))
jest.mock('../../src/utils/cnFetch.js', () => {
	const actual = jest.requireActual('../../src/utils/cnFetch.js')
	return { __esModule: true, ...actual, cnFetchJson: jest.fn() }
})

const { mount } = require('@vue/test-utils')
const { cnFetchJson } = require('../../src/utils/cnFetch.js')
const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default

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
	CnFormDialog: true,
	CnAdvancedFormDialog: true,
	NcLoadingIcon: true,
	NcEmptyContent: true,
	CnIcon: true,
}
const saveEndpoint = {
	create: '/apps/pipelinq/api/segments',
	update: '/apps/pipelinq/api/segments/{id}',
	fields: ['name', 'rules'],
	errorField: 'rules',
}
const form = { fields: [{ key: 'name', label: 'Name', required: true }, { key: 'rules', type: 'object' }] }

function mountIt(props = {}) {
	return mount(CnIndexPage, {
		props: { title: 'Segments', saveEndpoint, form, ...props },
		global: { stubs, mocks: { $route: { params: {}, query: {} }, $router: { push: jest.fn() } } },
	})
}

describe('CnIndexPage form fields from the manifest', () => {
	it('gives the form the declared fields when the page has no schema', () => {
		const wrapper = mountIt()

		expect(wrapper.vm.formSchema).toEqual({
			type: 'object',
			properties: {
				name: { type: 'string', title: 'Name', order: 0 },
				rules: { type: 'object', title: 'rules', order: 1 },
			},
			required: ['name'],
		})
	})

	it('keeps the page schema when there is one', () => {
		const schema = { title: 'Segment', properties: { title: { type: 'string' } } }
		const wrapper = mountIt({ schema })

		expect(wrapper.vm.formSchema).toEqual(schema)
	})

	it('has no form schema without a schema or fields', () => {
		const wrapper = mountIt({ form: null })

		expect(wrapper.vm.formSchema).toBeNull()
	})

	it('posts a create from the declared fields to saveEndpoint.create', async () => {
		cnFetchJson.mockResolvedValueOnce({ id: 'seg-1' })
		const wrapper = mountIt()

		await wrapper.vm.saveThroughEndpoint({ name: 'Zuiddrecht', rules: { type: 'AND' } })

		expect(cnFetchJson).toHaveBeenCalledWith('/apps/pipelinq/api/segments', expect.objectContaining({ method: 'POST' }))
	})
})
