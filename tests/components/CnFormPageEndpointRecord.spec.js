/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A form page with `loadEndpoint` reads the record it edits from an app
 * endpoint and saves it back there: PUT to the record's id, or POST when the
 * endpoint answered no record. A refused load shows a message and no form.
 *
 * @spec openspec/changes/form-page-endpoint-record/specs/manifest-form-page-type/spec.md
 */

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn() },
}))

jest.mock('@nextcloud/router', () => ({
	generateUrl: (p) => `/index.php${p}`,
}))

import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnFormPage from '@/components/CnFormPage/CnFormPage.vue'

const FIELDS = [
	{ key: 'name', label: 'Name', type: 'string' },
	{ key: 'enabled', label: 'Enabled', type: 'boolean' },
]

/**
 * Mount the policy form.
 *
 * @param {object} props Props over the defaults.
 * @return {object} The wrapper.
 */
function mountForm(props = {}) {
	return mount(CnFormPage, {
		props: {
			fields: FIELDS,
			title: 'Policy',
			loadEndpoint: '/apps/demo/api/policies/effective',
			recordPath: 'policy',
			submitEndpoint: '/apps/demo/api/policies/{id}',
			...props,
		},
		global: {
			stubs: { CnPageHeader: true },
			mocks: { $route: { params: {} }, $router: { push: jest.fn() } },
		},
	})
}

describe('CnFormPage: a record read from and saved to an app endpoint', () => {
	beforeEach(() => {
		jest.clearAllMocks()
	})

	it('shows a loading state, then fills the fields from the record at recordPath', async () => {
		let answer
		axios.get.mockReturnValue(new Promise((resolve) => {
			answer = resolve
		}))
		const wrapper = mountForm()

		expect(axios.get).toHaveBeenCalledWith('/index.php/apps/demo/api/policies/effective')
		expect(wrapper.find('[data-testid="cn-form-page-record-loading"]').exists()).toBe(true)
		expect(wrapper.find('form').exists()).toBe(false)

		answer({ data: { policy: { id: 'p-1', name: 'Strict', enabled: true } } })
		await flushPromises()

		expect(wrapper.find('[data-testid="cn-form-page-record-loading"]').exists()).toBe(false)
		expect(wrapper.find('form').exists()).toBe(true)
		expect(wrapper.vm.formData).toMatchObject({ name: 'Strict', enabled: true })
	})

	it('PUTs the values to the loaded record\'s id', async () => {
		axios.get.mockResolvedValue({ data: { policy: { id: 'p-1', name: 'Strict', enabled: true } } })
		axios.put.mockResolvedValue({ data: {} })
		const wrapper = mountForm()
		await flushPromises()

		await wrapper.find('form').trigger('submit')
		await flushPromises()

		expect(axios.put).toHaveBeenCalledTimes(1)
		expect(axios.put.mock.calls[0][0]).toBe('/index.php/apps/demo/api/policies/p-1')
		expect(axios.put.mock.calls[0][1]).toMatchObject({ name: 'Strict', enabled: true })
		expect(axios.post).not.toHaveBeenCalled()
	})

	it('POSTs when there is no record yet, and edits the created record from then on', async () => {
		axios.get.mockResolvedValue({ data: { policy: null } })
		axios.post.mockResolvedValue({ data: { id: 'p-9', name: 'New' } })
		axios.put.mockResolvedValue({ data: {} })
		const wrapper = mountForm()
		await flushPromises()

		await wrapper.find('form').trigger('submit')
		await flushPromises()

		expect(axios.post).toHaveBeenCalledTimes(1)
		expect(axios.post.mock.calls[0][0]).toBe('/index.php/apps/demo/api/policies')
		expect(axios.put).not.toHaveBeenCalled()
		expect(wrapper.vm.loadedRecord).toEqual({ id: 'p-9', name: 'New' })

		await wrapper.vm.submitLoadedRecord()
		expect(axios.put.mock.calls[0][0]).toBe('/index.php/apps/demo/api/policies/p-9')
	})

	it('POSTs to createEndpoint when one is declared', async () => {
		axios.get.mockResolvedValue({ data: {} })
		axios.post.mockResolvedValue({ data: {} })
		const wrapper = mountForm({ recordPath: '', createEndpoint: '/apps/demo/api/policies/new' })
		await flushPromises()

		await wrapper.vm.submitLoadedRecord()

		expect(axios.post.mock.calls[0][0]).toBe('/index.php/apps/demo/api/policies/new')
	})

	it('shows the endpoint\'s message and no form when the load is refused', async () => {
		axios.get.mockRejectedValue({ response: { status: 403, data: { message: 'Organisation admins only' } } })
		const wrapper = mountForm()
		await flushPromises()

		expect(wrapper.find('[data-testid="cn-form-page-record-refused"]').text()).toBe('Organisation admins only')
		expect(wrapper.find('form').exists()).toBe(false)
	})

	it('shows refusedText when a refusal carries no message, and a plain sentence for any other failure', async () => {
		axios.get.mockRejectedValueOnce({ response: { status: 403, data: {} } })
		const refused = mountForm({ refusedText: 'Only admins edit the policy.' })
		await flushPromises()
		expect(refused.find('[data-testid="cn-form-page-record-refused"]').text()).toBe('Only admins edit the policy.')

		axios.get.mockRejectedValueOnce(new Error('Network Error'))
		const failed = mountForm()
		await flushPromises()
		expect(failed.find('[data-testid="cn-form-page-record-refused"]').text()).toBe('The record could not be loaded.')
	})

	it('loads nothing without loadEndpoint', () => {
		mountForm({ loadEndpoint: '' })
		expect(axios.get).not.toHaveBeenCalled()
	})
})
