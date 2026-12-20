/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/feature-toggle-surface/specs/apphost-settings-plane/spec.md (openregister)
 */
import { flushPromises, mount } from '@vue/test-utils'
import { featureEnabled, setFeatureFlags } from '../../src/utils/featureFlags.js'

const mockGet = jest.fn()
const mockPut = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a), put: (...a) => mockPut(...a) } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (u, p) => u.replace('{appId}', p.appId) }))

const CnFeatureToggles = require('../../src/components/CnFeatureToggles/CnFeatureToggles.vue').default

const declarations = [
	{ key: 'ai-summary', label: 'AI summary', description: 'Summaries of long records', default: true },
	{ key: 'map', label: 'Records on a map', default: false },
]

/**
 * Mount over a settings answer.
 *
 * @param {object} answer The GET answer.
 * @return {Promise<object>} The wrapper.
 */
async function mountOver(answer) {
	mockGet.mockResolvedValue({ data: answer })
	const wrapper = mount(CnFeatureToggles, {
		props: { appId: 'myapp' },
		global: { stubs: { NcCheckboxRadioSwitch: { inheritAttrs: false, props: ['modelValue'], emits: ['update:modelValue'], template: '<input type="checkbox" :checked="modelValue" @change="$emit(\'update:modelValue\', $event.target.checked)">' } } },
	})
	await flushPromises()
	return wrapper
}

describe('CnFeatureToggles', () => {
	beforeEach(() => {
		mockGet.mockReset()
		mockPut.mockReset()
		setFeatureFlags({})
	})

	it('shows one switch per declared toggle, set to the merged value', async () => {
		const wrapper = await mountOver({ featureDeclarations: declarations, features: { 'ai-summary': false, map: false } })

		expect(mockGet).toHaveBeenCalledWith('/apps/myapp/api/settings')
		expect(wrapper.get('[data-testid="cn-feature-toggle-ai-summary"]').text()).toContain('AI summary')
		expect(wrapper.get('[data-testid="cn-feature-toggle-ai-summary"]').text()).toContain('Summaries of long records')
		expect(wrapper.get('[data-testid="cn-feature-toggle-ai-summary"] input').element.checked).toBe(false)
		expect(wrapper.get('[data-testid="cn-feature-toggles-save"]').attributes('disabled')).toBeDefined()
	})

	it('renders nothing for an app that declares no toggles', async () => {
		const wrapper = await mountOver({ isAdmin: true })

		expect(wrapper.find('[data-testid="cn-feature-toggles"]').exists()).toBe(false)
	})

	it('saves the switches together and the page flags follow', async () => {
		const wrapper = await mountOver({ featureDeclarations: declarations, features: { 'ai-summary': true, map: false } })
		mockPut.mockResolvedValue({ data: { featureDeclarations: declarations, features: { 'ai-summary': false, map: true } } })

		await wrapper.get('[data-testid="cn-feature-toggle-ai-summary"] input').setValue(false)
		await wrapper.get('[data-testid="cn-feature-toggle-map"] input').setValue(true)
		await wrapper.get('[data-testid="cn-feature-toggles-save"]').trigger('click')
		await flushPromises()

		expect(mockPut).toHaveBeenCalledWith('/apps/myapp/api/settings', { features: { 'ai-summary': false, map: true } })
		expect(wrapper.emitted('saved')[0][0]).toEqual({ 'ai-summary': false, map: true })
		expect(featureEnabled('map')).toBe(true)
		expect(featureEnabled('ai-summary')).toBe(false)
	})

	it('shows the server\'s refusal and keeps the draft', async () => {
		const wrapper = await mountOver({ featureDeclarations: declarations, features: { 'ai-summary': true, map: false } })
		mockPut.mockRejectedValue({ response: { status: 422, data: { message: 'Feature "map" is not declared' } } })

		await wrapper.get('[data-testid="cn-feature-toggle-map"] input').setValue(true)
		await wrapper.get('[data-testid="cn-feature-toggles-save"]').trigger('click')
		await flushPromises()

		expect(wrapper.get('[data-testid="cn-feature-toggles-error"]').text()).toContain('not declared')
		expect(wrapper.get('[data-testid="cn-feature-toggle-map"] input').element.checked).toBe(true)
	})
})

describe('CnFeatureToggles without a settings plane', () => {
	it('renders nothing when the settings endpoint is not there', async () => {
		mockGet.mockRejectedValue({ response: { status: 404 } })
		const wrapper = mount(CnFeatureToggles, { props: { appId: 'plain' } })
		await flushPromises()

		expect(wrapper.find('[data-testid="cn-feature-toggles"]').exists()).toBe(false)
	})
})
