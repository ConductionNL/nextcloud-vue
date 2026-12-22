/**
 * CnIndexPage's register folder pane takes the rows of a read of the same
 * register/schema that is already on its way (folderRowsInFlight) instead of
 * sending its own request, and shares its own read the same way.
 *
 * @spec openspec/specs/index-page/spec.md
 */
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn() },
}))
jest.mock('@nextcloud/router', () => ({
	generateUrl: jest.fn((path, vars) => `/index.php${path.replace('{register}', vars.register).replace('{schema}', vars.schema)}`),
}))

const axios = require('@nextcloud/axios').default
const { shallowMount } = require('@vue/test-utils')
const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default
const { folderRowsInFlight, shareFolderRows } = require('../../src/utils/folderRowsInFlight.js')

async function flush() {
	for (let i = 0; i < 8; i++) {
		await new Promise((resolve) => setTimeout(resolve, 0))
	}
}

function mountPage(register) {
	return shallowMount(CnIndexPage, {
		propsData: {
			objects: [],
			schema: { title: 'Case', properties: {} },
			folderSidebar: { source: 'register', register, schema: 'caseType', idField: '@self.id', nameField: 'title', filterField: 'caseType' },
		},
		stubs: { CnFolderSidebar: { name: 'CnFolderSidebar', template: '<div />', props: ['folders', 'source', 'selectedId'] } },
	})
}

const ROWS = [
	{ title: 'Objection', '@self': { id: 'ct-2' } },
	{ title: 'Appeal', '@self': { id: 'ct-1' } },
]

describe('CnIndexPage — register folder rows shared', () => {
	beforeEach(() => {
		axios.get.mockReset()
	})

	it('lists the rows of a read already on its way and sends no request', async () => {
		let resolve
		shareFolderRows('shared-reg', 'caseType', new Promise((r) => {
			resolve = r
		}))
		const wrapper = mountPage('shared-reg')
		resolve(ROWS)
		await flush()
		expect(axios.get).not.toHaveBeenCalled()
		expect(wrapper.vm.folderSidebarFolders).toEqual([
			{ id: 'ct-1', name: 'Appeal' },
			{ id: 'ct-2', name: 'Objection' },
		])
	})

	it('reads its own rows when the shared read failed', async () => {
		shareFolderRows('failed-reg', 'caseType', Promise.reject(new Error('down')))
		axios.get.mockResolvedValue({ data: { results: ROWS } })
		const wrapper = mountPage('failed-reg')
		await flush()
		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(wrapper.vm.folderSidebarFolders).toHaveLength(2)
	})

	it('reads its own rows when none are on their way, and shares that read while it runs', async () => {
		let resolve
		axios.get.mockReturnValue(new Promise((r) => {
			resolve = r
		}))
		mountPage('own-reg')
		await flush()
		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(axios.get.mock.calls[0][0]).toBe('/index.php/apps/openregister/api/objects/own-reg/caseType')
		const taken = folderRowsInFlight('own-reg', 'caseType')
		expect(taken).toBeDefined()
		resolve({ data: { results: ROWS } })
		await expect(taken).resolves.toEqual(ROWS)
	})
})
