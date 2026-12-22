/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * #2200: with `saveInline`, a status, note or heading before the first
 * control sits above the row, so the Save button lines up with the field
 * instead of with the notice.
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnSettingsFieldsSection from '../../src/components/CnSettingsFieldsSection/CnSettingsFieldsSection.vue'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), request: jest.fn() } }))

const TEXT = { props: ['modelValue', 'label', 'error'], emits: ['update:modelValue'], template: '<label class="text">{{ label }}<input :value="modelValue"></label>' }
const STUBS = {
	NcTextField: TEXT,
	NcTextArea: TEXT,
	NcSettingsSection: { props: ['name'], template: '<section><h2>{{ name }}</h2><slot /></section>' },
	NcNoteCard: { props: ['type'], template: '<div class="note"><slot /></div>' },
	NcButton: { props: ['disabled', 'type'], template: '<button :type="type || \'button\'" :disabled="disabled"><slot /></button>' },
}

async function mountSection(props) {
	const wrapper = mount(CnSettingsFieldsSection, { props: { appId: 'myapp', name: 'Section', ...props }, global: { stubs: STUBS } })
	await flushPromises()
	return wrapper
}

describe('saveInline with a leading notice (#2200)', () => {
	beforeEach(() => {
		axios.get.mockReset()
		axios.get.mockResolvedValue({ data: { userId: 'svc-dossiq' } })
	})

	it('draws the note above the row and keeps the control beside Save', async () => {
		const wrapper = await mountSection({
			fields: [{ key: 'intro', type: 'note', text: 'The account the app acts as.' }, { key: 'userId', label: 'User name' }],
			saveInline: true,
		})
		const lead = wrapper.find('[data-testid="cn-settings-fields-inline-lead"]')
		const row = wrapper.find('[data-testid="cn-settings-fields-inline-row"]')
		expect(lead.exists()).toBe(true)
		expect(lead.find('[data-testid="cn-settings-field-intro"]').exists()).toBe(true)
		expect(row.find('[data-testid="cn-settings-field-intro"]').exists()).toBe(false)
		expect(row.find('[data-testid="cn-settings-field-userId"]').exists()).toBe(true)
		expect(row.find('[data-testid="cn-settings-fields-save"]').exists()).toBe(true)
	})

	it('has no lead block when the first field is a control', async () => {
		const wrapper = await mountSection({ fields: [{ key: 'userId', label: 'User name' }], saveInline: true })
		expect(wrapper.find('[data-testid="cn-settings-fields-inline-lead"]').exists()).toBe(false)
	})
})
