/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Admin settings: a placeholder with `<` survives translation (#2201), and the
 * register mapping's selects wrap instead of overflowing (#2199).
 */
import { readFileSync } from 'fs'
import { join } from 'path'
import CnSettingsFieldsSection from '../../src/components/CnSettingsFieldsSection/CnSettingsFieldsSection.vue'

describe('CnSettingsFieldsSection placeholder (#2201)', () => {
	const trAttribute = (translate, value) => CnSettingsFieldsSection.methods.trAttribute.call({
		tr: (v) => (typeof v === 'string' && v !== '' ? translate(v) : (v || '')),
	}, value)

	it('undoes the entities translation adds', () => {
		expect(trAttribute((v) => v.replace(/</g, '&lt;'), 'Max < 1000')).toBe('Max < 1000')
	})

	it('keeps the declared text when translation dropped a <name>', () => {
		expect(trAttribute(() => 'https://host/', 'https://<host>/')).toBe('https://<host>/')
	})

	it('passes a plain placeholder through as translated', () => {
		expect(trAttribute((v) => `NL ${v}`, 'Name')).toBe('NL Name')
	})
})

describe('CnRegisterMapping select grid (#2199)', () => {
	it('wraps its columns at the selects\' own width', () => {
		const sfc = readFileSync(join(__dirname, '../../src/components/CnRegisterMapping/CnRegisterMapping.vue'), 'utf8')
		expect(sfc).toMatch(/grid-template-columns: repeat\(auto-fill, minmax\(min\(100%, max\(260px,/)
	})
})
