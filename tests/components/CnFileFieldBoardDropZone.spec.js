/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Only a drop zone is dashed (screens-empty-state-parity task 3): in the board
 * look a field that takes dropped files draws one resting drop zone (icon, line,
 * sentence, then the buttons) in place of the "Or drop files here." hint; the
 * Nextcloud look and a single-file field are unchanged.
 *
 * @spec openspec/changes/screens-empty-state-parity/specs/empty-state/spec.md#requirement-only-a-drop-zone-is-dashed
 */
import { mount } from '@vue/test-utils'
import CnFileField from '../../src/components/CnFileField/CnFileField.vue'

const stubs = { NcButton: { template: '<button><slot /></button>' } }

/**
 * @param {object} props Props.
 * @param {string} look The page's look.
 * @return {import('@vue/test-utils').VueWrapper} The field.
 */
function mountField(props = {}, look = 'board') {
	return mount(CnFileField, {
		props: { label: 'Photos', multiple: true, modelValue: [], ...props },
		global: { stubs, provide: { cnLook: look } },
	})
}

describe('CnFileField board-look drop zone', () => {
	it('draws the zone with its line and sentence around the buttons, and drops the hint', () => {
		const w = mountField()
		const zone = w.find('[data-testid="cn-file-field-zone"]')
		expect(zone.exists()).toBe(true)
		expect(zone.classes()).toContain('cn-file-field__zone')
		expect(zone.find('.cn-file-field__zone-line').text()).toBe('Drop files here')
		expect(zone.find('.cn-file-field__zone-hint').text()).toBe('Or use the button below.')
		expect(zone.find('[data-testid="cn-file-field-choose"]').exists()).toBe(true)
		expect(w.find('.cn-file-field__hint').exists()).toBe(false)
		// The label stays outside the dashed block.
		expect(zone.find('.cn-file-field__label').exists()).toBe(false)
	})

	it('keeps the hint and no zone in the Nextcloud look', () => {
		const w = mountField({}, 'nextcloud')
		expect(w.find('[data-testid="cn-file-field-zone"]').exists()).toBe(false)
		expect(w.find('.cn-file-field__zone').exists()).toBe(false)
		expect(w.find('.cn-file-field__hint').exists()).toBe(true)
	})

	it('draws no zone on a field that takes no dropped files', () => {
		expect(mountField({ multiple: false, modelValue: null }).find('.cn-file-field__zone').exists()).toBe(false)
		expect(mountField({ disabled: true }).find('.cn-file-field__zone').exists()).toBe(false)
	})
})
