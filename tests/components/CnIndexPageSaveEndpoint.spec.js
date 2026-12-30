/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnIndexPage `saveEndpoint`: the built-in form saves through the app's own
 * endpoint (create POST, update PATCH with the id), and a refused save keeps the
 * form open with the message on the field it names. pipelinq change
 * segment-form-dialog-as-manifest-config, task 1.2.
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
const { cnFetchJson, CnHttpError } = require('../../src/utils/cnFetch.js')
const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default
const { endpointSaveRequest, endpointSaveErrors } = require('../../src/utils/endpointSave.js')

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
const tree = { type: 'AND', children: [{ field: 'place', operator: 'equals', value: 'Zuiddrecht' }] }

function mountIt(props = {}) {
	return mount(CnIndexPage, {
		props: { title: 'Segments', register: 'pipelinq', schema: 'segment', saveEndpoint, ...props },
		global: { stubs, mocks: { $route: { params: {}, query: {} }, $router: { push: jest.fn() } } },
	})
}

describe('endpointSaveRequest / endpointSaveErrors', () => {
	it('builds create and update requests', () => {
		expect(endpointSaveRequest(saveEndpoint, { name: 'A', rules: tree, '@self': {} }, null))
			.toEqual({ url: '/apps/pipelinq/api/segments', method: 'POST', body: { name: 'A', rules: tree } })
		expect(endpointSaveRequest({ ...saveEndpoint, update: '/x/:id', updateMethod: 'put' }, { name: 'A' }, { '@self': { id: 'a b' } }))
			.toEqual({ url: '/x/a%20b', method: 'PUT', body: { name: 'A' } })
		expect(endpointSaveRequest({ create: '/c' }, { a: 1 }, { id: 'x' })).toBeNull()
		expect(endpointSaveRequest(null, {}, null)).toBeNull()
	})
	it('reads field errors, an error on errorField, or a form message', () => {
		expect(endpointSaveErrors({ body: { errors: { name: 'Taken' }, error: 'Invalid' } }, saveEndpoint)).toEqual({ fields: { name: 'Taken' }, message: 'Invalid' })
		expect(endpointSaveErrors({ body: { error: 'Tree too deep' } }, saveEndpoint)).toEqual({ fields: { rules: 'Tree too deep' }, message: '' })
		expect(endpointSaveErrors({ body: { error: 'Nope' } }, {})).toEqual({ fields: {}, message: 'Nope' })
		expect(endpointSaveErrors({ message: 'offline' }, {})).toEqual({ fields: {}, message: 'offline' })
	})
})

describe('CnIndexPage saveEndpoint', () => {
	beforeEach(() => {
		cnFetchJson.mockReset()
		mockStore.saveObject.mockClear()
	})

	it('posts a create to the endpoint instead of the store and emits create', async () => {
		cnFetchJson.mockResolvedValue({ id: 'seg-1', name: 'A' })
		const w = mountIt()
		await new Promise((r) => setTimeout(r))
		cnFetchJson.mockClear()
		cnFetchJson.mockResolvedValue({ id: 'seg-1', name: 'A' })
		const result = jest.spyOn(w.vm, 'setFormResult')
		await w.vm.onFormConfirm({ name: 'A', rules: tree, extra: 1 })
		expect(cnFetchJson).toHaveBeenCalledWith('/apps/pipelinq/api/segments', { method: 'POST', body: JSON.stringify({ name: 'A', rules: tree }) })
		expect(mockStore.saveObject).not.toHaveBeenCalled()
		expect(result).toHaveBeenCalledWith({ success: true })
		expect(w.emitted('create')[0][0]).toEqual({ id: 'seg-1', name: 'A' })
	})

	it('patches an edit to the update url with the object id', async () => {
		const w = mountIt()
		await new Promise((r) => setTimeout(r))
		cnFetchJson.mockClear()
		cnFetchJson.mockResolvedValue({ id: 'seg-1', name: 'B' })
		w.vm.editItem = { id: 'seg-1', name: 'A' }
		await w.vm.onFormConfirm({ name: 'B', rules: tree })
		expect(cnFetchJson).toHaveBeenCalledWith('/apps/pipelinq/api/segments/seg-1', { method: 'PATCH', body: JSON.stringify({ name: 'B', rules: tree }) })
		expect(w.emitted('edit')[0][0]).toEqual({ id: 'seg-1', name: 'B' })
	})

	it('keeps the form open on a 400 with the message on errorField', async () => {
		const w = mountIt()
		await new Promise((r) => setTimeout(r))
		cnFetchJson.mockClear()
		cnFetchJson.mockRejectedValue(new CnHttpError('refused', 400, { error: 'The sixth group is too deep' }, '/x'))
		const validation = jest.spyOn(w.vm, 'setFormValidationErrors')
		const result = jest.spyOn(w.vm, 'setFormResult')
		await w.vm.onFormConfirm({ name: 'A', rules: tree })
		expect(validation).toHaveBeenCalledWith({ rules: 'The sixth group is too deep' }, null)
		expect(result).not.toHaveBeenCalled()
		expect(w.emitted('create')).toBeUndefined()
	})

	it('reports a 403 as a failed save', async () => {
		const w = mountIt()
		await new Promise((r) => setTimeout(r))
		cnFetchJson.mockClear()
		cnFetchJson.mockRejectedValue(new CnHttpError('refused', 403, { error: 'Not allowed' }, '/x'))
		const result = jest.spyOn(w.vm, 'setFormResult')
		await w.vm.onFormConfirm({ name: 'A', rules: tree })
		expect(result).toHaveBeenCalledWith({ error: 'Not allowed' })
	})

	it('leaves the store path alone without saveEndpoint', async () => {
		const w = mountIt({ saveEndpoint: null, store: mockStore, objectType: 'pipelinq-segment' })
		await new Promise((r) => setTimeout(r))
		cnFetchJson.mockClear()
		await w.vm.onFormConfirm({ name: 'A' })
		expect(mockStore.saveObject).toHaveBeenCalled()
		expect(cnFetchJson).not.toHaveBeenCalled()
	})
})
