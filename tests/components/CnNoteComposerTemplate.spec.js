/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The note composer offers the app's note templates when the host gives a
 * template source; a picked template fills an empty note only.
 */
import { flushPromises, mount } from '@vue/test-utils'
import CnNoteComposer from '../../src/components/CnNoteComposer/CnNoteComposer.vue'

const RichStub = {
	name: 'NcRichContenteditable',
	props: ['modelValue'],
	template: '<div contenteditable="true" />',
}

const SelectStub = {
	name: 'CnTemplateSelect',
	props: ['url', 'params', 'mapOption', 'inputLabel', 'placeholder'],
	template: '<div class="template-select" />',
}

async function mountComposer(props = {}) {
	const w = mount(CnNoteComposer, {
		props: { objectId: 'case-1', ...props },
		global: { stubs: { NcRichContenteditable: RichStub, LazyCnTemplateSelect: SelectStub, CnTemplateSelect: SelectStub } },
	})
	await flushPromises()
	return w
}

describe('CnNoteComposer — templates', () => {
	it('offers no template without a source', async () => {
		const w = await mountComposer()
		expect(w.find('[data-testid="cn-note-composer-template"]').exists()).toBe(false)
	})

	it('reads the source with @objectId as the record', async () => {
		const w = await mountComposer({ templateSource: { url: '/apps/dossiq/api/content-templates/note', params: { case: '@objectId' }, label: 'Notitiesjabloon' } })
		const select = w.findComponent('[data-testid="cn-note-composer-template"]')
		expect(select.exists()).toBe(true)
		expect(select.props('url')).toBe('/apps/dossiq/api/content-templates/note')
		expect(select.props('params')).toEqual({ case: 'case-1' })
		expect(select.props('inputLabel')).toBe('Notitiesjabloon')
	})

	it('fills an empty note with the picked template', async () => {
		const w = await mountComposer({ templateSource: { url: '/x' } })
		w.findComponent('[data-testid="cn-note-composer-template"]').vm.$emit('apply', { id: 't', name: 'Kort', body: 'Gebeld met aanvrager.', presets: {} })
		expect(w.emitted('update:modelValue').at(-1)).toEqual(['Gebeld met aanvrager.'])
	})

	it('never writes over a typed note', async () => {
		const w = await mountComposer({ modelValue: 'Eigen tekst', templateSource: { url: '/x' } })
		w.findComponent('[data-testid="cn-note-composer-template"]').vm.$emit('apply', { id: 't', name: 'Kort', body: 'Gebeld.', presets: {} })
		expect(w.emitted('update:modelValue')).toBeUndefined()
	})
})
