/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The note box is a contenteditable textbox. A placeholder is not a name, so
 * without one a screen reader announces an unnamed edit field (axe
 * aria-input-field-name, WCAG 4.1.2). The composer names it, without a
 * visible label, so the look does not change.
 */
import { flushPromises, mount } from '@vue/test-utils'
import CnNoteComposer from '../../src/components/CnNoteComposer/CnNoteComposer.vue'

const RichStub = {
	name: 'NcRichContenteditable',
	props: ['modelValue', 'placeholder', 'autoComplete', 'multiline'],
	template: '<div class="rich-contenteditable"><div class="rich-contenteditable__input" contenteditable="plaintext-only" role="textbox" :aria-placeholder="placeholder" /></div>',
}

async function mountComposer(props = {}) {
	const w = mount(CnNoteComposer, {
		propsData: props,
		stubs: { NcRichContenteditable: RichStub },
	})
	// The rich text box is loaded on demand; wait until it rendered.
	await flushPromises()
	return w
}

describe('CnNoteComposer — accessible name', () => {
	it('names the editable box "Note" by default', async () => {
		const w = await mountComposer()
		expect(w.find('[contenteditable]').attributes('aria-label')).toBe('Note')
	})

	it('takes the name from the label prop', async () => {
		const w = await mountComposer({ label: 'Reply to the requester' })
		expect(w.find('[contenteditable]').attributes('aria-label')).toBe('Reply to the requester')
	})

	it('follows a changed label', async () => {
		const w = await mountComposer({ label: 'Note' })
		await w.setProps({ label: 'Internal note' })
		expect(w.find('[contenteditable]').attributes('aria-label')).toBe('Internal note')
	})
})

describe('CnNoteComposer — the rich text box loads on demand', () => {
	it('holds its place while the box loads, then shows the box', async () => {
		const w = mount(CnNoteComposer, { stubs: { NcRichContenteditable: RichStub } })
		expect(w.find('[data-testid="cn-note-composer-loading"]').exists()).toBe(true)
		expect(w.find('[contenteditable]').exists()).toBe(false)
		await flushPromises()
		expect(w.find('[data-testid="cn-note-composer-loading"]').exists()).toBe(false)
		expect(w.find('[contenteditable]').exists()).toBe(true)
	})

	it('names a box that renders after a slow load', async () => {
		const w = mount(CnNoteComposer, { propsData: { label: 'Internal note' }, stubs: { NcRichContenteditable: RichStub } })
		await flushPromises()
		expect(w.find('[contenteditable]').attributes('aria-label')).toBe('Internal note')
	})

	it('does not import NcRichContenteditable statically', () => {
		const { readFileSync } = require('node:fs')
		const { join } = require('node:path')
		const source = readFileSync(join(__dirname, '../../src/components/CnNoteComposer/CnNoteComposer.vue'), 'utf8')
		expect(source).not.toMatch(/^import[^\n]*NcRichContenteditable/m)
		expect(source).toMatch(/import\('@nextcloud\/vue\/components\/NcRichContenteditable'\)/)
	})
})
