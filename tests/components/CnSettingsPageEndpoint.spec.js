/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A manifest settings page renders a section that declares `endpoint` as a
 * fields section that loads from and saves to that endpoint, and the manifest
 * validator accepts the endpoint keys and the action, select and secret types.
 *
 * @spec openspec/changes/settings-endpoint-sections/specs/settings-endpoint-sections/spec.md
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnSettingsPage from '../../src/components/CnSettingsPage/CnSettingsPage.vue'
import { validateManifest } from '../../src/utils/validateManifest.js'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), request: jest.fn(), put: jest.fn() } }))

const TEXT = { props: ['modelValue', 'label'], emits: ['update:modelValue'], template: '<label class="text">{{ label }}<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)"></label>' }
const STUBS = {
	NcTextField: TEXT,
	NcSettingsSection: { props: ['name'], template: '<section><h2>{{ name }}</h2><slot /></section>' },
	NcNoteCard: { props: ['type'], template: '<div class="note" :data-type="type"><slot /></div>' },
	NcButton: { props: ['disabled', 'type', 'variant'], template: '<button class="button" :type="type || \'button\'" :disabled="disabled"><slot /></button>' },
}

const SECTION = {
	title: 'Booking link',
	endpoint: { load: '/apps/myapp/api/booking', save: '/apps/myapp/api/booking' },
	fields: [{ key: 'slug', label: 'Link name', type: 'string' }],
}

describe('CnSettingsPage endpoint sections', () => {
	beforeEach(() => {
		axios.get.mockReset()
		axios.request.mockReset()
		axios.get.mockResolvedValue({ data: { slug: 'ruben' } })
		axios.request.mockResolvedValue({ data: {} })
	})

	it('loads a section that declares an endpoint from that endpoint', async () => {
		const wrapper = mount(CnSettingsPage, {
			props: { title: 'Settings', sections: [SECTION] },
			global: { stubs: STUBS },
		})
		await flushPromises()
		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(String(axios.get.mock.calls[0][0])).toContain('/apps/myapp/api/booking')
		expect(wrapper.find('[data-testid="cn-settings-fields-section"]').exists()).toBe(true)
		expect(wrapper.find('input').element.value).toBe('ruben')
	})

	it('keeps rendering a section without an endpoint as plain fields', async () => {
		const wrapper = mount(CnSettingsPage, {
			props: { title: 'Settings', sections: [{ title: 'Plain', fields: SECTION.fields }] },
			global: { stubs: STUBS },
		})
		await flushPromises()
		expect(wrapper.find('[data-testid="cn-settings-fields-section"]').exists()).toBe(false)
	})

	it('validates the endpoint keys and the action, select and secret field types', () => {
		const manifest = (section) => ({
			version: '1.0.0',
			menu: [],
			pages: [{ id: 'settings', route: '/settings', type: 'settings', title: 't', config: { sections: [section] } }],
		})
		const good = manifest({
			...SECTION,
			fields: [
				{ key: 'link', label: 'Link', type: 'action', url: '/a', reveal: 'once' },
				{ key: 'scope', label: 'Scope', type: 'select', onChange: 'switch', url: '/s', options: ['a'] },
				{ key: 'token', label: 'Token', type: 'secret' },
			],
		})
		expect(validateManifest(good).errors.filter((e) => /endpoint|fields/.test(e))).toEqual([])
		const bad = validateManifest(manifest({ ...SECTION, endpoint: 'nope' }))
		expect(bad.valid).toBe(false)
		expect(bad.errors.join('\n')).toContain('/endpoint')
		const withoutEndpoint = validateManifest(manifest({ title: 'x', fields: [{ key: 'k', label: 'K', type: 'action' }] }))
		expect(withoutEndpoint.errors.join('\n')).toContain('type')
	})
})
