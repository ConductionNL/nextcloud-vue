/**
 * Every string CnWalkthrough translates is in the English and the Dutch
 * catalog. The dialog's accessible title "Step {n} of {total}: …" had no
 * entry, so a Dutch tour announced "Step 1 of 8: Welkom bij Pipelinq"
 * (pipelinq pixel pass, 7 Dec 2026).
 */
const fs = require('fs')
const path = require('path')

const source = fs.readFileSync(path.join(__dirname, '../../src/components/CnWalkthrough/CnWalkthrough.vue'), 'utf8')
const KEYS = [...new Set([...source.matchAll(/\bt\('nextcloud-vue', '((?:[^'\\]|\\.)*)'/g)].map((m) => m[1].replace(/\\'/g, "'")))]

describe('CnWalkthrough strings', () => {
	it('finds the strings it checks', () => {
		expect(KEYS).toContain('Step {n} of {total}')
	})

	it.each(KEYS)('%s is in the English and the Dutch catalog', (key) => {
		const en = require('../../l10n/en.json').translations
		const nl = require('../../l10n/nl.json').translations
		expect(en[key]).toBe(key)
		expect(typeof nl[key]).toBe('string')
		for (const placeholder of key.match(/\{\w+\}/g) ?? []) {
			expect(nl[key]).toContain(placeholder)
		}
	})
})
