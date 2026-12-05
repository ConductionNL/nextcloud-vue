/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/notes-leaf-rich-text-lock-export/specs/object-interactions/spec.md
 */
import { mount } from '@vue/test-utils'
import CnNoteBody from '../../src/components/CnNoteBody/CnNoteBody.vue'
import { parseInline, parseNoteBlocks } from '../../src/utils/noteBody.js'

const record = { apiBase: '/apps/openregister/api', register: 'tasks', schema: 'task', objectId: 'T1' }
const own = '/index.php/apps/openregister/api/objects/tasks/task/T1/files/42/download'

describe('parseNoteBlocks', () => {
	it('reads headings, lists and paragraphs', () => {
		const blocks = parseNoteBlocks('# Contact\nGebeld.\n\n- een\n- twee\n1. eerst\n2. dan', record)
		expect(blocks.map((b) => b.type)).toEqual(['heading', 'paragraph', 'list', 'list'])
		expect(blocks[0]).toMatchObject({ level: 1, pieces: [{ type: 'text', value: 'Contact' }] })
		expect(blocks[2]).toMatchObject({ ordered: false })
		expect(blocks[2].items).toHaveLength(2)
		expect(blocks[3]).toMatchObject({ ordered: true })
	})

	it('keeps raw HTML as text', () => {
		const blocks = parseNoteBlocks('<script>x()</script>', record)
		expect(blocks).toEqual([{ type: 'paragraph', pieces: [{ type: 'text', value: '<script>x()</script>' }] }])
	})

	it('a fourth-level heading is a paragraph', () => {
		expect(parseNoteBlocks('#### te diep', record)[0].type).toBe('paragraph')
	})
})

describe('parseInline', () => {
	it('reads strong, emphasis and links beside mentions and images', () => {
		const pieces = parseInline(`**let op** *nu* [site](https://example.org) @jan ![s](${own})`, record)
		expect(pieces.map((p) => p.type)).toEqual(['strong', 'text', 'em', 'text', 'link', 'text', 'mention', 'text', 'image'])
		expect(pieces[4]).toEqual({ type: 'link', text: 'site', href: 'https://example.org' })
	})

	it('an unsafe link stays text', () => {
		expect(parseInline('[klik](javascript:alert(1))', record)[0].type).toBe('text')
	})

	it('a multiplication is not emphasis', () => {
		expect(parseInline('2 * 3 * 4', record).every((p) => p.type === 'text')).toBe(true)
	})
})

describe('CnNoteBody markdown', () => {
	it('renders a heading as a heading and a script tag as text', () => {
		const w = mount(CnNoteBody, { props: { message: '# Contact\n<script>x()</script>', record, markdown: true } })
		expect(w.get('[data-testid="cn-note-heading"]').text()).toBe('Contact')
		expect(w.find('script').exists()).toBe(false)
		expect(w.text()).toContain('<script>x()</script>')
	})

	it('renders lists, strong and emphasis', () => {
		const w = mount(CnNoteBody, { props: { message: '- **een**\n- *twee*', record, markdown: true } })
		expect(w.findAll('ul li')).toHaveLength(2)
		expect(w.get('strong').text()).toBe('een')
		expect(w.get('em').text()).toBe('twee')
	})

	it('keeps mention chips and record images', () => {
		const w = mount(CnNoteBody, { props: { message: `@jan zie ![s](${own})`, record, names: { jan: 'Jan de Vries' }, markdown: true } })
		expect(w.get('[data-testid="cn-note-user-chip"]').text()).toBe('Jan de Vries')
		expect(w.get('img').attributes('src')).toBe(own)
	})

	it('without markdown a heading stays its text', () => {
		const w = mount(CnNoteBody, { props: { message: '# Contact', record } })
		expect(w.find('[data-testid="cn-note-heading"]').exists()).toBe(false)
		expect(w.text()).toBe('# Contact')
	})
})
