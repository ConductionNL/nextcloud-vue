/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A form page's choice field with `optionsEndpoint` reads its options from an
 * app endpoint when the page opens. A failed or empty answer leaves the field
 * without options and says so, and the form still renders.
 *
 * @spec openspec/changes/form-field-options-from-endpoint/specs/manifest-form-page-type/spec.md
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

const ORG_FIELD = {
	key: 'organisation',
	label: 'Organisation',
	type: 'enum',
	optionsEndpoint: '/apps/hermiq/api/guardrail-policies/organisations',
	optionsPath: 'organisations',
	optionValue: 'id',
	optionLabel: 'label',
}

/**
 * Mount a form with the organisation choice.
 *
 * @param {object} field The choice field.
 * @return {object} The wrapper.
 */
function mountForm(field = ORG_FIELD) {
	return mount(CnFormPage, {
		props: {
			fields: [{ key: 'name', label: 'Name', type: 'string' }, field],
			title: 'Policy',
			submitEndpoint: '/apps/hermiq/api/guardrail-policies',
		},
		global: {
			stubs: { CnPageHeader: true },
			mocks: { $route: { params: {} }, $router: { push: jest.fn() } },
		},
	})
}

/**
 * The NcSelect options the page passes for the organisation field.
 *
 * @param {object} wrapper The wrapper.
 * @return {Array<{label: string, value: unknown}>} The options.
 */
function renderedOptions(wrapper) {
	return wrapper.vm.resolveFieldRender(wrapper.vm.fields[1]).props.options
}

describe('CnFormPage: choice options from an app endpoint', () => {
	beforeEach(() => {
		jest.clearAllMocks()
	})

	it('reads the endpoint once and lists one option per entry, label shown and value submitted', async () => {
		axios.get.mockResolvedValue({ data: { organisations: [{ id: 'o-1', label: 'Zuiddrecht' }, { id: 'o-2', label: 'Noordwijk' }] } })
		axios.post.mockResolvedValue({ data: {} })
		const wrapper = mountForm()
		await flushPromises()

		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(axios.get).toHaveBeenCalledWith('/index.php/apps/hermiq/api/guardrail-policies/organisations')
		expect(renderedOptions(wrapper)).toEqual([
			{ label: 'Zuiddrecht', value: 'o-1' },
			{ label: 'Noordwijk', value: 'o-2' },
		])
		expect(wrapper.vm.enumValues(wrapper.vm.fields[1])).toEqual(['o-1', 'o-2'])
		expect(wrapper.find('[data-testid="cn-form-page-no-options"]').exists()).toBe(false)

		wrapper.vm.updateField('name', 'Strict')
		wrapper.vm.updateField('organisation', 'o-2')
		await wrapper.find('form').trigger('submit')
		await flushPromises()
		expect(axios.post).toHaveBeenCalledWith('/apps/hermiq/api/guardrail-policies', expect.objectContaining({ organisation: 'o-2' }))
	})

	it('falls back to the value as label, and value and label keys by default', async () => {
		axios.get.mockResolvedValue({ data: [{ value: 'a' }, { value: 'b', label: 'Bee' }, { label: 'no value' }, 'c'] })
		const wrapper = mountForm({ key: 'organisation', label: 'Organisation', type: 'enum', optionsEndpoint: '/apps/demo/api/choices' })
		await flushPromises()

		expect(renderedOptions(wrapper)).toEqual([
			{ label: 'a', value: 'a' },
			{ label: 'Bee', value: 'b' },
			{ label: 'c', value: 'c' },
		])
	})

	it('says there is nothing to choose when the endpoint answers an empty list, and still renders the form', async () => {
		axios.get.mockResolvedValue({ data: { organisations: [] } })
		const wrapper = mountForm()
		await flushPromises()

		expect(wrapper.find('form').exists()).toBe(true)
		expect(renderedOptions(wrapper)).toEqual([])
		expect(wrapper.find('[data-testid="cn-form-page-no-options"]').text()).toBe('There is nothing to choose from.')
	})

	it('says there is nothing to choose when the endpoint fails, and still renders the form', async () => {
		axios.get.mockRejectedValue({ response: { status: 500 } })
		const wrapper = mountForm()
		await flushPromises()

		expect(wrapper.find('form').exists()).toBe(true)
		expect(renderedOptions(wrapper)).toEqual([])
		expect(wrapper.find('[data-testid="cn-form-page-no-options"]').exists()).toBe(true)
	})

	it('shows no note before the endpoint has answered', () => {
		axios.get.mockReturnValue(new Promise(() => {}))
		const wrapper = mountForm()

		expect(wrapper.find('[data-testid="cn-form-page-no-options"]').exists()).toBe(false)
	})

	it('leaves a field with static options alone', async () => {
		const wrapper = mountForm({ key: 'organisation', label: 'Organisation', type: 'enum', enum: ['x', 'y'] })
		await flushPromises()

		expect(axios.get).not.toHaveBeenCalled()
		expect(renderedOptions(wrapper).map((o) => o.value)).toEqual(['x', 'y'])
		expect(wrapper.find('[data-testid="cn-form-page-no-options"]').exists()).toBe(false)
	})
})
