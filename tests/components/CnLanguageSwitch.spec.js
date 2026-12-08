/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The language switch of the widget window, reusable for every form whose
 * texts are per language (launchpad announcement-texts-per-language task 4).
 *
 * @spec openspec/changes/translatable-widget-text-fields/specs/translatable-widget-text-fields/spec.md#requirement-the-widget-window-has-a-language-switch-for-the-texts-req-twt-003
 */
import { mount } from '@vue/test-utils'
import fs from 'fs'
import path from 'path'
import CnLanguageSwitch from '../../src/components/CnLanguageSwitch/CnLanguageSwitch.vue'

const OPTIONS = [
	{ code: 'nl', name: 'Nederlands', meta: 'primary language' },
	{ code: 'en', name: 'English', meta: '1 of 2' },
]

/**
 * Mount the switch.
 *
 * @param {object} props Extra props.
 * @return {object} The wrapper.
 */
function mountSwitch(props = {}) {
	return mount(CnLanguageSwitch, {
		props: { options: OPTIONS, modelValue: 'nl', primary: 'nl', ...props },
		global: {
			stubs: {
				NcActions: { template: '<div class="nc-actions"><slot /></div>' },
				NcActionButton: { template: '<button class="nc-action" @click="$emit(\'click\')"><slot /></button>', emits: ['click'] },
			},
		},
	})
}

describe('CnLanguageSwitch', () => {
	it('presses the active language and marks the others with their meta', () => {
		const wrapper = mountSwitch()
		const nl = wrapper.find('[data-testid="cn-language-switch-language-nl"]')
		const en = wrapper.find('[data-testid="cn-language-switch-language-en"]')
		expect(nl.attributes('aria-pressed')).toBe('true')
		expect(en.attributes('aria-pressed')).toBe('false')
		expect(en.text()).toContain('1 of 2')
		expect(wrapper.find('[role="group"]').attributes('aria-labelledby')).toBe(wrapper.find('.cn-language-switch__label').attributes('id'))
	})

	it('emits the chosen language, also from the arrow keys', async () => {
		const wrapper = mountSwitch()
		await wrapper.find('[data-testid="cn-language-switch-language-en"]').trigger('click')
		expect(wrapper.emitted('update:modelValue').at(-1)).toEqual(['en'])
		await wrapper.find('[role="group"]').trigger('keydown', { key: 'End' })
		expect(wrapper.emitted('update:modelValue').at(-1)).toEqual(['en'])
		await wrapper.find('[role="group"]').trigger('keydown', { key: 'ArrowLeft' })
		expect(wrapper.emitted('update:modelValue').at(-1)).toEqual(['en'])
	})

	it('offers no menus by default', () => {
		const wrapper = mountSwitch({ modelValue: 'en' })
		expect(wrapper.find('[data-testid="cn-language-switch-language-menu"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-language-switch-add-language"]').exists()).toBe(false)
	})

	it('offers Make primary and Remove language for an active non-primary language', async () => {
		expect(mountSwitch({ manageable: true }).find('[data-testid="cn-language-switch-language-menu"]').exists()).toBe(false)
		const wrapper = mountSwitch({ manageable: true, modelValue: 'en' })
		await wrapper.find('[data-testid="cn-language-switch-make-primary"]').trigger('click')
		await wrapper.find('[data-testid="cn-language-switch-remove-language"]').trigger('click')
		expect(wrapper.emitted('make-primary')).toEqual([['en']])
		expect(wrapper.emitted('remove')).toEqual([['en']])
	})

	it('adds a language from the list it is given', async () => {
		const wrapper = mountSwitch({ addableLanguages: [{ code: 'de', name: 'Deutsch' }] })
		await wrapper.find('[data-testid="cn-language-switch-add-de"]').trigger('click')
		expect(wrapper.emitted('add')).toEqual([['de']])
	})

	it('uses the test id prefix it is given', () => {
		const wrapper = mountSwitch({ testIdPrefix: 'cn-add-widget-modal' })
		expect(wrapper.find('[data-testid="cn-add-widget-modal-languages"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="cn-add-widget-modal-language-en"]').exists()).toBe(true)
	})

	it('zeroes the language buttons\' margin with a selector that outranks core\'s button rule', () => {
		// Core's button:not(...):not(...) margin of 3px made the row 44px instead of 38px (board LpEditAnnouncement).
		const sfc = fs.readFileSync(path.join(__dirname, '../../src/components/CnLanguageSwitch/CnLanguageSwitch.vue'), 'utf8')
		const body = sfc.match(/\n\.cn-language-switch__buttons \.cn-language-switch__language \{([^}]*)\}/)
		expect(body).not.toBeNull()
		expect(body[1]).toMatch(/\bmargin: 0;/)
	})
})
