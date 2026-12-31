/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The eyebrow can name a value an endpoint answers (eyebrow-source-tasks-today):
 * Dossiq's Mijn zaken reads "Dossiq · Dienstverlening", the reader's team from
 * the same `headerMetaSource` answer the header note uses.
 *
 * @spec openspec/changes/eyebrow-source-tasks-today/specs/page-header/spec.md#requirement-the-eyebrow-can-name-a-value-an-endpoint-answers
 */
const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default

const { eyebrowText } = CnIndexPage.computed

/**
 * A stand-in for the component's `this`.
 *
 * @param {object} over Fields to set.
 * @return {object} The context.
 */
function ctx(over = {}) {
	return {
		presentation: { eyebrow: 'Dossiq · {source}' },
		presented(key) { return this.presentation[key] },
		cnTranslate: (s) => s,
		headerMetaSourceValue: null,
		...over,
	}
}

describe('CnIndexPage eyebrow from an endpoint', () => {
	it('names the reader\'s team', () => {
		expect(eyebrowText.call(ctx({ headerMetaSourceValue: 'Dienstverlening' }))).toBe('Dossiq · Dienstverlening')
	})

	it('leaves an optional part out while the team is unknown', () => {
		const c = ctx({ presentation: { eyebrow: 'Dossiq[ · {source}]' } })
		expect(eyebrowText.call(c)).toBe('Dossiq')
		c.headerMetaSourceValue = 'Dienstverlening'
		expect(eyebrowText.call(c)).toBe('Dossiq · Dienstverlening')
	})

	it('drops a bare token and its separator without a value', () => {
		expect(eyebrowText.call(ctx())).toBe('Dossiq')
		expect(eyebrowText.call(ctx({ headerMetaSourceValue: '' }))).toBe('Dossiq')
		expect(eyebrowText.call(ctx({ headerMetaSourceValue: { team: 'x' } }))).toBe('Dossiq')
	})

	it('translates before it fills', () => {
		const c = ctx({ headerMetaSourceValue: 'Dienstverlening', cnTranslate: (s) => s.replace('Dossiq', 'Zaken') })
		expect(eyebrowText.call(c)).toBe('Zaken · Dienstverlening')
	})

	it('passes an eyebrow without the token on unchanged', () => {
		expect(eyebrowText.call(ctx({ presentation: { eyebrow: 'Dossiq' } }))).toBe('Dossiq')
		expect(eyebrowText.call(ctx({ presentation: { eyebrow: '' } }))).toBe('')
		expect(eyebrowText.call(ctx({ presentation: {} }))).toBe(undefined)
	})
})
