/**
 * Tests for CnFormPage's `action` mode: the form posts to its endpoint,
 * writes no record itself and shows the answer in a declared result panel.
 *
 * Spec: openspec/changes/form-page-action-mode
 */

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: {
		post: jest.fn(),
		put: jest.fn(),
		patch: jest.fn(),
	},
}))

import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import CnFormPage from '@/components/CnFormPage/CnFormPage.vue'

const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0))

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

async function submit(wrapper) {
	await wrapper.find('form').trigger('submit')
	await flushPromises()
	await wrapper.vm.$nextTick()
}

describe('CnFormPage action mode', () => {
	beforeEach(() => {
		jest.clearAllMocks()
	})

	it('posts the values, writes no record and lists the answer as fields', async () => {
		axios.post.mockResolvedValue({ data: { summary: { total: 12, label: 'Done' } } })
		const wrapper = mountForm({
			register: 'reg',
			schema: 'sch',
			result: { type: 'fields', path: 'summary', fields: [{ key: 'total', label: 'Total' }, 'label'] },
		})
		await wrapper.find('.nc-textfield-stub').setValue('2026')
		await submit(wrapper)

		expect(axios.post).toHaveBeenCalledTimes(1)
		expect(axios.post.mock.calls[0][0]).toBe('/api/compute')
		expect(axios.post.mock.calls[0][1]).toEqual({ year: '2026' })
		expect(axios.put).not.toHaveBeenCalled()
		expect(wrapper.find('[data-testid="cn-form-page-result-total"]').text()).toBe('12')
		expect(wrapper.find('[data-testid="cn-form-page-result-label"]').text()).toBe('Done')
		// The form stays open for the next action; the thank-you banner is not shown.
		expect(wrapper.find('form').exists()).toBe(true)
		expect(wrapper.find('.cn-form-page__success').exists()).toBe(false)
	})

	it('shows a list answer as a table with the declared columns', async () => {
		axios.post.mockResolvedValue({ data: { rows: [{ name: 'A', count: 1 }, { name: 'B', count: 2 }] } })
		const wrapper = mountForm({ result: { type: 'table', path: 'rows', columns: ['name', { key: 'count', label: 'Count' }] } })
		await submit(wrapper)

		const table = wrapper.find('[data-testid="cn-form-page-result-table"]')
		expect(table.findAll('th').map((th) => th.text())).toEqual(['name', 'Count'])
		expect(table.findAll('tbody tr').map((tr) => tr.findAll('td').map((td) => td.text()))).toEqual([['A', '1'], ['B', '2']])
	})

	it('shows a download link from the answer', async () => {
		axios.post.mockResolvedValue({ data: { file: { href: '/download/export.csv' } } })
		const wrapper = mountForm({ result: { type: 'download', urlKey: 'file.href', label: 'Get the export' } })
		await submit(wrapper)

		const link = wrapper.find('[data-testid="cn-form-page-result-download"]')
		expect(link.attributes('href')).toBe('/download/export.csv')
		expect(link.text()).toBe('Get the export')
	})

	it('draws no download link for an address that is not a web address', async () => {
		axios.post.mockResolvedValue({ data: { url: 'javascript:alert(1)' } })
		const wrapper = mountForm({ result: { type: 'download' } })
		await submit(wrapper)

		expect(wrapper.find('[data-testid="cn-form-page-result-download"]').exists()).toBe(false)
	})

	it('lists the answer\'s own keys when no result is declared', async () => {
		axios.post.mockResolvedValue({ data: { imported: 3 } })
		const wrapper = mountForm({})
		await submit(wrapper)

		expect(wrapper.find('[data-testid="cn-form-page-result-imported"]').text()).toBe('3')
	})

	it('refuses to save a record when an action form has no endpoint', async () => {
		const wrapper = mountForm({ submitEndpoint: '', register: 'reg', schema: 'sch' })
		await submit(wrapper)

		expect(axios.post).not.toHaveBeenCalled()
		expect(axios.put).not.toHaveBeenCalled()
		expect(wrapper.emitted('error')).toBeTruthy()
		expect(wrapper.find('[data-testid="cn-form-page-result"]').exists()).toBe(false)
	})

	it('keeps the form open and marks the field a 422 answer names', async () => {
		const refusal = Object.assign(new Error('Request failed with status code 422'), {
			response: { status: 422, data: { message: 'The year is not allowed.', findings: [{ field: 'year', message: 'Pick a year after 2000.' }] } },
		})
		axios.post.mockRejectedValue(refusal)
		const wrapper = mountForm({ result: { type: 'fields', fields: ['total'] } })
		await wrapper.find('.nc-textfield-stub').setValue('1990')
		await submit(wrapper)

		expect(wrapper.vm.fieldErrors.year).toBe('Pick a year after 2000.')
		expect(wrapper.find('form').exists()).toBe(true)
		expect(wrapper.find('[data-testid="cn-form-page-result"]').exists()).toBe(false)
		expect(wrapper.emitted('error')).toBeTruthy()
	})

	it('uploads a picked file as multipart', async () => {
		axios.post.mockResolvedValue({ data: { imported: 3 } })
		const wrapper = mountForm({ fields: [{ key: 'file', type: 'file', label: 'File' }, ...fields] })
		wrapper.vm.formData = { file: 'data:text/plain;base64,aGVsbG8=', year: '2026' }
		await wrapper.vm.$nextTick()
		await submit(wrapper)

		expect(axios.post).toHaveBeenCalledTimes(1)
		const body = axios.post.mock.calls[0][1]
		expect(body).toBeInstanceOf(FormData)
		expect(body.get('file').size).toBe(5)
		expect(body.get('year')).toBe('2026')
	})
})
