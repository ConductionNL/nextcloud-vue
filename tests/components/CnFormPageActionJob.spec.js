/**
 * Tests for CnFormPage's `action` mode with a long job: an endpoint that answers
 * 202 with a job url has the page draw the job's progress until it ends, then
 * show the finished answer in the result panel.
 *
 * Spec: openspec/changes/form-page-action-mode
 */

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: {
		post: jest.fn(),
		put: jest.fn(),
		patch: jest.fn(),
		get: jest.fn(),
	},
}))

import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import CnFormPage from '@/components/CnFormPage/CnFormPage.vue'

const stubs = {
	CnPageHeader: { template: '<div />', props: ['title', 'description', 'icon'] },
	NcButton: {
		template: '<button class="nc-button-stub" :disabled="disabled" @click="$emit(\'click\')"><slot /></button>',
		props: ['type', 'nativeType', 'disabled'],
	},
	NcLoadingIcon: { template: '<span />' },
	Send: { template: '<span />' },
	NcTextField: {
		template: '<input class="nc-textfield-stub" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
		props: ['label', 'type', 'modelValue', 'error', 'helperText'],
	},
}

const fields = [{ key: 'year', type: 'string', label: 'Year' }]

function mountForm(props) {
	return mount(CnFormPage, {
		propsData: { fields, mode: 'action', submitEndpoint: '/api/compute', ...props },
		stubs,
		mocks: { $route: { params: {} }, $router: { push: jest.fn() } },
		provide: { cnCustomComponents: {} },
	})
}

describe('CnFormPage action mode with a job', () => {
	beforeEach(() => {
		jest.clearAllMocks()
		jest.useFakeTimers()
	})

	afterEach(() => {
		jest.useRealTimers()
	})

	const tick = async (ms) => {
		jest.advanceTimersByTime(ms)
		for (let i = 0; i < 5; i++) {
			await Promise.resolve()
		}
	}

	it('draws the job until it completes, then shows its result', async () => {
		axios.post.mockResolvedValue({ status: 202, data: { jobUrl: '/api/jobs/7' } })
		axios.get
			.mockResolvedValueOnce({ data: { id: 7, state: 'running', processed: 2, total: 10, counts: {} } })
			.mockResolvedValueOnce({ data: { id: 7, state: 'completed', processed: 10, total: 10, counts: {}, result: { imported: 10 } } })
		const wrapper = mountForm({ result: { type: 'fields', fields: ['imported'] } })
		await wrapper.find('form').trigger('submit')
		await tick(0)
		await wrapper.vm.$nextTick()

		expect(axios.get).toHaveBeenCalledWith('/api/jobs/7')
		expect(wrapper.find('[data-testid="cn-form-page-job"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="cn-form-page-result"]').exists()).toBe(false)

		await tick(2000)
		await wrapper.vm.$nextTick()

		expect(axios.get).toHaveBeenCalledTimes(2)
		expect(wrapper.find('[data-testid="cn-form-page-job"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-form-page-result-imported"]').text()).toBe('10')
	})

	it('takes the job url from the Location header when the body names none', async () => {
		axios.post.mockResolvedValue({ status: 202, data: {}, headers: { location: '/api/jobs/9' } })
		axios.get.mockResolvedValue({ data: { state: 'completed', result: { done: true } } })
		const wrapper = mountForm({})
		await wrapper.find('form').trigger('submit')
		await tick(0)
		await wrapper.vm.$nextTick()

		expect(axios.get).toHaveBeenCalledWith('/api/jobs/9')
		expect(wrapper.find('[data-testid="cn-form-page-result-done"]').exists()).toBe(true)
	})

	it.each([
		['an absolute url', 'https://elsewhere.example/api/jobs/7'],
		['a protocol-relative url', '//elsewhere.example/api/jobs/7'],
	])('never reads a job url on another origin (%s), and shows the answer instead', async (_name, jobUrl) => {
		axios.post.mockResolvedValue({ status: 202, data: { jobUrl, queued: 1 } })
		const wrapper = mountForm({})
		await wrapper.find('form').trigger('submit')
		await tick(2000)
		await wrapper.vm.$nextTick()

		expect(axios.get).not.toHaveBeenCalled()
		expect(wrapper.find('[data-testid="cn-form-page-job"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-form-page-result-queued"]').text()).toBe('1')
	})

	it('shows a 200 answer at once without reading any job', async () => {
		axios.post.mockResolvedValue({ status: 200, data: { imported: 3 } })
		const wrapper = mountForm({})
		await wrapper.find('form').trigger('submit')
		await tick(0)
		await wrapper.vm.$nextTick()

		expect(axios.get).not.toHaveBeenCalled()
		expect(wrapper.find('[data-testid="cn-form-page-result-imported"]').text()).toBe('3')
	})

	it('stops reading and reports the error when the job cannot be read', async () => {
		axios.post.mockResolvedValue({ status: 202, data: { jobUrl: '/api/jobs/7' } })
		axios.get.mockRejectedValue(new Error('Network down'))
		const wrapper = mountForm({})
		await wrapper.find('form').trigger('submit')
		await tick(0)
		await wrapper.vm.$nextTick()

		expect(wrapper.vm.lastError).toBeTruthy()
		await tick(4000)
		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(wrapper.find('[data-testid="cn-form-page-result"]').exists()).toBe(false)
	})

	it('stops polling when the page unmounts while a job read is in flight', async () => {
		axios.post.mockResolvedValue({ status: 202, data: { jobUrl: '/api/jobs/7' } })
		let release
		axios.get.mockImplementationOnce(() => new Promise((resolve) => {
			release = resolve
		}))
		axios.get.mockResolvedValue({ data: { id: 7, state: 'running', processed: 1, total: 10, counts: {} } })
		const wrapper = mountForm({})
		await wrapper.find('form').trigger('submit')
		await tick(0)
		expect(axios.get).toHaveBeenCalledTimes(1)

		wrapper.unmount()
		release({ data: { id: 7, state: 'running', processed: 1, total: 10, counts: {} } })
		await tick(0)
		await tick(10000)

		expect(axios.get).toHaveBeenCalledTimes(1)
	})

	it('clears the previous result on a new submit, so the new job is drawn', async () => {
		axios.post
			.mockResolvedValueOnce({ status: 200, data: { imported: 3 } })
			.mockResolvedValueOnce({ status: 202, data: { jobUrl: '/api/jobs/8' } })
		axios.get.mockResolvedValue({ data: { id: 8, state: 'running', processed: 1, total: 10, counts: {} } })
		const wrapper = mountForm({})
		await wrapper.find('form').trigger('submit')
		await tick(0)
		await wrapper.vm.$nextTick()
		expect(wrapper.find('[data-testid="cn-form-page-result-imported"]').exists()).toBe(true)

		await wrapper.find('form').trigger('submit')
		await tick(0)
		await wrapper.vm.$nextTick()

		expect(wrapper.find('[data-testid="cn-form-page-result"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-form-page-job"]').exists()).toBe(true)
	})
})
