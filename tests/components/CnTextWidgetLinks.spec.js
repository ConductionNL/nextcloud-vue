/**
 * #3239 (link half): a link in a text widget's content reads as a link,
 * not body-coloured text without an underline.
 */
import fs from 'fs'
import path from 'path'

describe('CnTextWidget content links (#3239)', () => {
	it('draws links in the primary colour, underlined', () => {
		const source = fs.readFileSync(path.join(__dirname, '../../src/components/CnTextWidget/CnTextWidget.vue'), 'utf8')
		expect(source).toMatch(/\.cn-text-widget__content :deep\(a\) \{\s*color: var\(--color-primary-element\);\s*text-decoration: underline;/)
	})
})
