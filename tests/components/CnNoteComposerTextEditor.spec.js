/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * With the Text app on the page the note is written in Text's editor; without
 * it the plain box stays. A mention keeps the note's `@"<id>"` spelling in
 * both, because that is what the notes leaf notifies on.
 */
import { flushPromises, mount } from '@vue/test-utils'
import CnNoteComposer from '../../src/components/CnNoteComposer/CnNoteComposer.vue'
import { fromTextMentions, textEditorFactory, toTextMentions } from '../../src/utils/noteTextEditor.js'

const RichStub = {
	name: 'NcRichContenteditable',
	props: ['modelValue', 'placeholder', 'autoComplete', 'multiline'],
	template: '<div class="rich-contenteditable"><div contenteditable="plaintext-only" role="textbox" /></div>',
}

/** A stand-in for Text's editor factory that records what it was given. */
function fakeText() {
	const calls = { options: null, setContent: [], destroyed: 0 }
	const create = jest.fn(async (options) => {
		calls.options = options
		options.el.innerHTML = '<div class="ProseMirror" contenteditable="true"></div>'
		options.onLoaded()
		return {
			setContent: (content) => calls.setContent.push(content),
			destroy: () => { calls.destroyed++ },
		}
	})
	return { create, calls }
}

describe('CnNoteComposer: the Text app editor', () => {
	afterEach(() => {
		delete window.OCA
	})

	it('mounts Text\'s editor when Text is on the page', async () => {
		const { create, calls } = fakeText()
		window.OCA = { Text: { createMarkdownContentEditor: create } }
		const w = mount(CnNoteComposer, { propsData: { modelValue: '# Besluit' }, stubs: { NcRichContenteditable: RichStub } })
		await flushPromises()

		expect(create).toHaveBeenCalledTimes(1)
		expect(calls.options.content).toBe('# Besluit')
		expect(w.find('[data-testid="cn-note-composer-text"]').exists()).toBe(true)
		expect(w.findComponent(RichStub).exists()).toBe(false)
		expect(w.find('[contenteditable]').attributes('aria-label')).toBe('Note')
		w.unmount()
		expect(calls.destroyed).toBe(1)
	})

	it('keeps the plain box without Text', async () => {
		const w = mount(CnNoteComposer, { stubs: { NcRichContenteditable: RichStub } })
		await flushPromises()
		expect(w.find('[data-testid="cn-note-composer-text"]').exists()).toBe(false)
		expect(w.findComponent(RichStub).exists()).toBe(true)
	})

	it('keeps the plain box when textEditor is false', async () => {
		const { create } = fakeText()
		window.OCA = { Text: { createMarkdownContentEditor: create } }
		const w = mount(CnNoteComposer, { propsData: { textEditor: false }, stubs: { NcRichContenteditable: RichStub } })
		await flushPromises()
		expect(create).not.toHaveBeenCalled()
		expect(w.findComponent(RichStub).exists()).toBe(true)
	})

	it('falls back to the plain box when Text cannot mount', async () => {
		const failing = jest.fn(async () => {
			throw new Error('no')
		})
		window.OCA = { Text: { createMarkdownContentEditor: failing } }
		const w = mount(CnNoteComposer, { stubs: { NcRichContenteditable: RichStub } })
		await flushPromises()
		expect(w.find('[data-testid="cn-note-composer-text"]').exists()).toBe(false)
		expect(w.findComponent(RichStub).exists()).toBe(true)
	})

	it('emits Text\'s Markdown with mentions spelled as the note stores them', async () => {
		const { create, calls } = fakeText()
		window.OCA = { Text: { createMarkdownContentEditor: create } }
		const w = mount(CnNoteComposer, { stubs: { NcRichContenteditable: RichStub } })
		await flushPromises()

		calls.options.onUpdate({ markdown: 'Vraag aan @[Jan](mention://user/jan) en @[Team](mention://user/group%2Fteam)' })
		expect(w.emitted('update:modelValue').at(-1)).toEqual(['Vraag aan @"jan" en @"group/team"'])
	})

	it('puts a change from outside into the editor, and not its own echo', async () => {
		const { create, calls } = fakeText()
		window.OCA = { Text: { createMarkdownContentEditor: create } }
		const w = mount(CnNoteComposer, { propsData: { modelValue: '' }, stubs: { NcRichContenteditable: RichStub } })
		await flushPromises()

		calls.options.onUpdate({ markdown: 'typed' })
		await w.setProps({ modelValue: 'typed' })
		expect(calls.setContent).toEqual([])

		await w.setProps({ modelValue: '' })
		expect(calls.setContent).toEqual([''])
	})

	it('submits on Ctrl+Enter in Text\'s editor', async () => {
		const { create } = fakeText()
		window.OCA = { Text: { createMarkdownContentEditor: create } }
		const w = mount(CnNoteComposer, { stubs: { NcRichContenteditable: RichStub } })
		await flushPromises()
		await w.find('[data-testid="cn-note-composer-text"]').trigger('keydown.enter', { ctrlKey: true })
		expect(w.emitted('submit')).toHaveLength(1)
	})
})

describe('noteTextEditor', () => {
	it('prefers the Markdown content editor over the deprecated createEditor', () => {
		const md = () => {}
		const legacy = () => {}
		expect(textEditorFactory({ OCA: { Text: { createMarkdownContentEditor: md, createEditor: legacy } } })).toBe(md)
		expect(textEditorFactory({ OCA: { Text: { createEditor: legacy } } })).toBe(legacy)
		expect(textEditorFactory({ OCA: {} })).toBeNull()
		expect(textEditorFactory(null)).toBeNull()
	})

	it('round-trips a user and a group mention', () => {
		const note = 'Zie @"jan" en @"group/team"'
		expect(toTextMentions(note)).toBe('Zie @[jan](mention://user/jan) en @[group/team](mention://user/group%2Fteam)')
		expect(fromTextMentions(toTextMentions(note))).toBe(note)
	})
})
