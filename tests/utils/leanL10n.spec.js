import * as l10n from '@nextcloud/l10n'
/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The lean translate gives exactly @nextcloud/l10n's answer (real l10n, real
 * DOMPurify), and runs DOMPurify only when the answer holds markup.
 */
import DOMPurify from 'dompurify'
import * as lean from '@/utils/leanL10n.js'

const APP = 'lean-test'

beforeAll(() => {
	globalThis._oc_l10n_registry_translations = {
		[APP]: {
			Save: 'Opslaan',
			'Hello {name}': 'Hallo {name}',
			'Read <strong>this</strong>': 'Lees <strong>dit</strong><img src=x onerror=alert(1)>',
			'_{n} case_::_{n} cases_': ['{n} zaak', '{n} zaken'],
			'_%n file_::_%n files_': ['%n bestand <b>x</b>', '%n bestanden <b>x</b>'],
		},
	}
	globalThis._oc_l10n_registry_plural_functions = { [APP]: (n) => (n === 1 ? 0 : 1) }
})

const CASES = [
	['Save'],
	['Not in the catalog'],
	[''],
	['Hello {name}', { name: 'Ann' }],
	['Hello {name}', { name: '<script>alert(1)</script>' }],
	['Hello {name}', { name: '<b>x</b>' }, undefined, { escape: false }],
	['Hello {name}', { name: { value: '<i>y</i>', escape: false } }],
	['Read <strong>this</strong>'],
	['Untranslated <em>markup</em> <img src=x onerror=alert(1)>'],
	['Count %n', 3],
	['Count %n', undefined, 4],
	['Hello {name}', { name: 'Ann' }, { escape: false }],
	['Hello {name}', { name: '<u>z</u>' }, { sanitize: false, escape: false }],
	['Save', undefined, undefined, { bundle: { translations: { Save: 'Bewaar' } } }],
	['Save', undefined, { bundle: { translations: { Save: 'Bewaar' } } }],
]

describe('leanL10n translate', () => {
	it.each(CASES.map((c, i) => [i, c]))('case %i gives l10n\'s answer', (i, args) => {
		expect(lean.translate(APP, ...args)).toBe(l10n.translate(APP, ...args))
		expect(lean.t(APP, ...args)).toBe(l10n.t(APP, ...args))
	})

	it('runs DOMPurify only for an answer with markup', () => {
		const spy = jest.spyOn(DOMPurify, 'sanitize')
		lean.translate(APP, 'Save')
		lean.translate(APP, 'Hello {name}', { name: 'Ann' })
		expect(spy).not.toHaveBeenCalled()
		lean.translate(APP, 'Read <strong>this</strong>')
		expect(spy).toHaveBeenCalledTimes(1)
		spy.mockRestore()
	})
})

describe('leanL10n translatePlural', () => {
	const PLURALS = [
		['{n} case', '{n} cases', 1, { n: 1 }],
		['{n} case', '{n} cases', 5, { n: 5 }],
		['{n} case', '{n} cases', 2, { n: '<x>' }],
		['%n file', '%n files', 2],
		['nothing', 'nothings', 3],
		['nothing <b>', 'nothings <b>', 3, undefined, { escape: false }],
	]
	it.each(PLURALS.map((c, i) => [i, c]))('case %i gives l10n\'s answer', (i, args) => {
		expect(lean.translatePlural(APP, ...args)).toBe(l10n.translatePlural(APP, ...args))
		expect(lean.n(APP, ...args)).toBe(l10n.n(APP, ...args))
	})
})

describe('leanL10n re-exports', () => {
	it('passes every other export through unchanged', () => {
		for (const name of Object.keys(l10n)) {
			if (!['translate', 'translatePlural', 't', 'n', 'default', '__esModule'].includes(name)) {
				expect(lean[name]).toBe(l10n[name])
			}
		}
	})
})
