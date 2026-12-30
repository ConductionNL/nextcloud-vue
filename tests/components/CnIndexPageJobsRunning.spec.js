/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A bulk job whose dialog closed keeps writing; the page names it ("1 job
 * running", a link to `jobsHref`) until it stops, then re-reads its list.
 *
 * @spec openspec/specs/index-page/spec.md#requirement-a-bulk-act-is-previewed-and-committed-as-one-openregister-job
 */
const mockStore = {
	collections: {},
	loading: {},
	pagination: {},
	facets: {},
	registerObjectType: jest.fn(),
	fetchCollection: jest.fn().mockResolvedValue([]),
	fetchSchema: jest.fn().mockResolvedValue({ title: 'Contract', properties: {} }),
	getSchema: jest.fn(() => ({ title: 'Contract', properties: {} })),
}

jest.mock('../../src/store/index.js', () => ({
	__esModule: true,
	useObjectStore: () => mockStore,
	createObjectStore: () => () => mockStore,
}))

jest.mock('../../src/utils/bulkJobApi.js', () => {
	const actual = jest.requireActual('../../src/utils/bulkJobApi.js')
	return { ...actual, fetchBulkJob: jest.fn() }
})

const { mount } = require('@vue/test-utils')
const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default
const { fetchBulkJob } = require('../../src/utils/bulkJobApi.js')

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

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

function mountPage(propsData = {}) {
	return mount(CnIndexPage, {
		propsData: { title: 'Contracts', register: 'stackiq', schema: 'contract', ...propsData },
		stubs,
		mocks: { $route: { params: {}, query: {} }, $router: { push: jest.fn(), replace: jest.fn() } },
	})
}

describe('CnIndexPage names a bulk job that keeps running', () => {
	beforeEach(() => {
		fetchBulkJob.mockReset()
	})

	it('shows nothing while no job runs', async () => {
		const wrapper = mountPage({ jobsHref: '/apps/openregister/operations' })
		await tick()
		expect(wrapper.find('[data-testid="cn-index-jobs-running"]').exists()).toBe(false)
		wrapper.unmount()
	})

	it('links "1 job running" to the jobs page, counts a second job once', async () => {
		const wrapper = mountPage({ jobsHref: '/apps/openregister/operations' })
		await tick()
		wrapper.vm.onBulkJobRunning({ id: 7, state: 'running' })
		wrapper.vm.onBulkJobRunning({ id: 7, state: 'running' })
		await tick()
		const link = wrapper.get('[data-testid="cn-index-jobs-running-link"]')
		expect(link.attributes('href')).toBe('/apps/openregister/operations')
		expect(link.text()).toBe('1 job running')

		wrapper.vm.onBulkJobRunning({ id: 8, state: 'running' })
		await tick()
		expect(wrapper.get('[data-testid="cn-index-jobs-running"]').text()).toBe('2 jobs running')
		wrapper.unmount()
	})

	it('says it as plain text without a jobs page', async () => {
		const wrapper = mountPage()
		await tick()
		wrapper.vm.onBulkJobRunning({ id: 7, state: 'running' })
		await tick()
		expect(wrapper.find('[data-testid="cn-index-jobs-running-link"]').exists()).toBe(false)
		expect(wrapper.get('[data-testid="cn-index-jobs-running"]').text()).toBe('1 job running')
		wrapper.unmount()
	})

	it('drops a job once it stops, stops re-reading and tells the page', async () => {
		const wrapper = mountPage({ jobsHref: '/apps/openregister/operations' })
		await tick()
		wrapper.vm.onBulkJobRunning({ id: 7, state: 'running' })
		wrapper.vm.onBulkJobRunning({ id: 8, state: 'running' })
		fetchBulkJob.mockImplementation(async (id) => ({ id, state: id === 7 ? 'completed' : 'running' }))
		await wrapper.vm.pollRunningBulkJobs()
		await tick()
		expect(wrapper.get('[data-testid="cn-index-jobs-running"]').text()).toBe('1 job running')
		expect(wrapper.emitted('bulk-edit-done')).toEqual([[{ id: 7, state: 'completed' }]])
		expect(wrapper.vm.runningBulkJobsTimer).not.toBeNull()

		fetchBulkJob.mockImplementation(async (id) => ({ id, state: 'cancelled' }))
		await wrapper.vm.pollRunningBulkJobs()
		await tick()
		expect(wrapper.find('[data-testid="cn-index-jobs-running"]').exists()).toBe(false)
		expect(wrapper.vm.runningBulkJobsTimer).toBeNull()
		wrapper.unmount()
	})

	it('keeps a job it could not read', async () => {
		const wrapper = mountPage()
		await tick()
		wrapper.vm.onBulkJobRunning({ id: 7, state: 'running' })
		fetchBulkJob.mockRejectedValue(new Error('offline'))
		await wrapper.vm.pollRunningBulkJobs()
		await tick()
		expect(wrapper.get('[data-testid="cn-index-jobs-running"]').text()).toBe('1 job running')
		wrapper.unmount()
	})
})
