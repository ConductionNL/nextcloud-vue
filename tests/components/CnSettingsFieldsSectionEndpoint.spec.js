/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A settings section with `endpoint: { load, save }` reads and saves through
 * that endpoint, and a `reveal: "once"` action shows the secret it returns once,
 * with a copy button, and holds it nowhere else.
 *
 * @spec openspec/changes/settings-endpoint-sections/specs/settings-endpoint-sections/spec.md
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnSettingsFieldsSection from '../../src/components/CnSettingsFieldsSection/CnSettingsFieldsSection.vue'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), request: jest.fn() } }))

const TEXT = { props: ['modelValue', 'label'], emits: ['update:modelValue'], template: '<label class="text">{{ label }}<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)"></label>' }
const STUBS = {
	NcTextField: TEXT,
	NcSettingsSection: { props: ['name'], template: '<section><h2>{{ name }}</h2><slot /></section>' },
	NcNoteCard: { props: ['type'], template: '<div class="note" :data-type="type"><slot /></div>' },
	NcButton: { props: ['disabled', 'type', 'variant'], template: '<button class="button" :type="type || \'button\'" :disabled="disabled"><slot /></button>' },
}

/**
 * @param {object} props Extra props.
 * @return {Promise<object>}
 */
async function mountSection(props = {}) {
	const wrapper = mount(CnSettingsFieldsSection, {
		props: { appId: 'myapp', name: 'Booking', ...props },
		global: { stubs: STUBS },
	})
	await flushPromises()
	return wrapper
}

describe('CnSettingsFieldsSection endpoint', () => {
	beforeEach(() => {
		axios.get.mockReset()
		axios.request.mockReset()
		axios.get.mockResolvedValue({ data: { slug: 'ruben' } })
		axios.request.mockResolvedValue({ data: {} })
	})

	it('loads from and saves to the declared endpoint', async () => {
		const wrapper = await mountSection({
			endpoint: { load: '/apps/myapp/api/booking', save: '/apps/myapp/api/booking/save' },
			fields: [{ key: 'slug', label: 'Link name' }],
		})
		expect(axios.get.mock.calls[0][0]).toContain('/apps/myapp/api/booking')
		const input = wrapper.find('[data-testid="cn-settings-field-slug"] input')
		expect(input.element.value).toBe('ruben')
		await input.setValue('ruben2')
		await wrapper.find('form').trigger('submit')
		await flushPromises()
		expect(axios.request.mock.calls[0][0].url).toContain('/apps/myapp/api/booking/save')
	})

	it('shows a revealed secret once, with a copy button, and keeps it out of the form', async () => {
		axios.request.mockResolvedValue({ data: { secret: 'sk-live-123' } })
		const wrapper = await mountSection({
			endpoint: { load: '/apps/myapp/api/booking' },
			fields: [{ key: 'slug', label: 'Link name' }, { key: 'reveal', type: 'action', label: 'Show key', url: '/apps/myapp/api/key', reveal: 'once' }],
		})
		await wrapper.find('[data-testid="cn-settings-field-action-reveal"]').trigger('click')
		await flushPromises()
		expect(wrapper.find('[data-testid="cn-settings-field-secret-reveal"]').text()).toBe('sk-live-123')
		expect(wrapper.find('[data-testid="cn-settings-field-secret-copy-reveal"]').exists()).toBe(true)
		await wrapper.find('[data-testid="cn-settings-field-secret-hide-reveal"]').trigger('click')
		await flushPromises()
		expect(wrapper.find('[data-testid="cn-settings-field-secret-reveal"]').exists()).toBe(false)
		expect(wrapper.html()).not.toContain('sk-live-123')
	})
})

describe('CnSettingsFieldsSection switch', () => {
	it('POSTs a switch and emits the scope event', async () => {
		axios.get.mockReset()
		axios.request.mockReset()
		axios.get.mockResolvedValue({ data: { office: 'a' } })
		axios.request.mockResolvedValue({ data: {} })
		const heard = jest.fn()
		window.addEventListener('cn:scope-change', heard)
		const wrapper = await mountSection({
			fields: [{ key: 'office', label: 'Office', onChange: 'switch', url: '/apps/myapp/api/switch' }],
		})
		wrapper.findComponent({ name: 'CnSettingsField' }).vm.$emit('update:modelValue', 'b')
		await flushPromises()
		expect(axios.request.mock.calls[0][0].data).toEqual({ office: 'b' })
		expect(axios.request.mock.calls[0][0].url).toContain('/apps/myapp/api/switch')
		expect(heard).toHaveBeenCalledTimes(1)
		expect(heard.mock.calls[0][0].detail).toEqual({ key: 'office', value: 'b' })
		expect(wrapper.emitted('scope-change')).toHaveLength(1)
		window.removeEventListener('cn:scope-change', heard)
	})
})
