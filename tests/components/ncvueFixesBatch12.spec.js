/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * NCVUE-FIXES batch 12: the spend widget names itself once (#3224), the
 * Markdown widget keeps list bullets and link styling (#3239), and the
 * Markdown editor's toolbar buttons have translated names a screen reader
 * reads (#3253).
 */
import { mount } from '@vue/test-utils'
import fs from 'fs'
import path from 'path'
import CnMarkdownEditor from '@/components/CnMarkdownEditor/CnMarkdownEditor.vue'
import CnSpendAnalyticsWidget from '@/components/CnSpendAnalyticsWidget/CnSpendAnalyticsWidget.vue'

jest.mock('@/composables/cnRenderMarkdown.js', () => ({
	cnRenderMarkdown: (s) => `<p>${s}</p>`,
}))

describe('CnSpendAnalyticsWidget names itself once (#3224)', () => {
	it('has no title of its own inside the card, only the period', () => {
		const wrapper = mount(CnSpendAnalyticsWidget, { propsData: { content: {} } })
		expect(wrapper.find('.cn-spend-analytics-widget__title').exists()).toBe(false)
		expect(wrapper.find('.cn-spend-analytics-widget__header select').exists()).toBe(true)
	})
})

describe('CnMarkdownWidget prose (#3239)', () => {
	it('keeps bullets, numbers and link styling', () => {
		const source = fs.readFileSync(path.join(__dirname, '../../src/components/CnMarkdownWidget/CnMarkdownWidget.vue'), 'utf8')
		expect(source).toMatch(/\.cn-markdown-widget :deep\(ul\) \{\s*list-style: disc;/)
		expect(source).toMatch(/\.cn-markdown-widget :deep\(ol\) \{\s*list-style: decimal;/)
		expect(source).toMatch(/\.cn-markdown-widget :deep\(a\) \{\s*color: var\(--color-primary-element\);\s*text-decoration: underline;/)
	})
})

describe('CnMarkdownEditor toolbar names (#3253)', () => {
	it('gives every built-in tool a name it is read and hovered by', () => {
		const wrapper = mount(CnMarkdownEditor)
		const code = wrapper.find('[data-testid="tool-code"]')
		expect(code.attributes('aria-label')).toBe('Inline code')
		expect(code.attributes('title')).toBe('Inline code')
		expect(code.text()).toBe('</>')
		expect(code.find('span').attributes('aria-hidden')).toBe('true')
		const list = wrapper.find('[data-testid="tool-list"]')
		expect(list.attributes('aria-label')).toBe('List')
		expect(list.find('.cn-markdown-editor__tool-icon').exists()).toBe(true)
		expect(list.text()).not.toContain('•')
		expect(wrapper.find('[data-testid="tool-bold"]').attributes('aria-label')).toBe('Bold (Ctrl+B)')
	})

	it('keeps a host tool\'s own tooltip or label', () => {
		const { toolName } = CnMarkdownEditor.methods
		expect(toolName({ id: 'custom', tooltip: 'Insert signature', label: 'Sig' })).toBe('Insert signature')
		expect(toolName({ id: 'custom', label: 'Sig' })).toBe('Sig')
	})
})
