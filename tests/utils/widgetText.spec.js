/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/translatable-widget-text-fields/specs/translatable-widget-text-fields/spec.md
 */
import { registerDashboardWidget } from '../../src/components/CnWidgetGrid/dashboardWidgetRegistry.js'
import {
	baseLanguage,
	countWidgetTexts,
	getTranslatablePaths,
	readWidgetReaderLanguage,
	resolveWidgetContent,
	resolveWidgetText,
	setWidgetText,
	widgetTextIn,
	widgetTextLeaves,
} from '../../src/utils/widgetText.js'

describe('resolveWidgetText (REQ-TWT-001, REQ-TWT-005)', () => {
	it('returns a plain string as it is', () => {
		expect(resolveWidgetText('Welkom', 'en', 'nl')).toBe('Welkom')
	})

	it('picks the reader language from a map', () => {
		expect(resolveWidgetText({ nl: 'Welkom', en: 'Welcome' }, 'en', 'nl')).toBe('Welcome')
	})

	it('normalises region codes on both sides', () => {
		expect(resolveWidgetText({ nl_NL: 'Welkom', 'en-GB': 'Welcome' }, 'en_US', 'nl')).toBe('Welcome')
		expect(baseLanguage('nl-BE')).toBe('nl')
	})

	it('falls back to the primary for a missing or empty entry', () => {
		expect(resolveWidgetText({ nl: 'Welkom', en: '' }, 'en', 'nl')).toBe('Welkom')
		expect(resolveWidgetText({ nl: 'Welkom', en: '' }, 'de', 'nl')).toBe('Welkom')
	})

	it('falls back to the first filled entry without a primary', () => {
		expect(resolveWidgetText({ fr: '', de: 'Willkommen' }, 'en', '')).toBe('Willkommen')
		expect(resolveWidgetText(null, 'en', 'nl')).toBe('')
	})
})

describe('setWidgetText (REQ-TWT-004)', () => {
	it('keeps a plain string for the primary language', () => {
		expect(setWidgetText('Welkom', 'nl', 'nl', 'Hallo')).toBe('Hallo')
	})

	it('turns a plain string into a map when a second language is written', () => {
		expect(setWidgetText('Welkom', 'en', 'nl', 'Welcome')).toEqual({ nl: 'Welkom', en: 'Welcome' })
	})

	it('returns to a plain string when the last other language is emptied', () => {
		expect(setWidgetText({ nl: 'Welkom', en: 'Welcome' }, 'en', 'nl', '')).toBe('Welkom')
	})

	it('writes the primary inside an existing map', () => {
		expect(setWidgetText({ nl: 'Welkom', en: 'Welcome' }, 'nl', 'nl', 'Hoi')).toEqual({ nl: 'Hoi', en: 'Welcome' })
	})

	it('reads one language without fallback', () => {
		expect(widgetTextIn('Welkom', 'en', 'nl')).toBe('')
		expect(widgetTextIn('Welkom', 'nl', 'nl')).toBe('Welkom')
		expect(widgetTextIn({ nl: 'Welkom', en: 'Welcome' }, 'en', 'nl')).toBe('Welcome')
	})
})

describe('resolveWidgetContent (REQ-TWT-005)', () => {
	const paths = ['title', 'cta.label', 'links[].label', 'sections[].links[].label']

	it('resolves every declared path, nested and in arrays', () => {
		const content = {
			title: { nl: 'Welkom', en: 'Welcome' },
			cta: { label: { nl: 'Lees meer', en: 'Read more' }, url: 'https://example.org' },
			links: [{ label: { nl: 'Een', en: 'One' }, url: '/a' }, { label: 'Twee', url: '/b' }],
			sections: [{ links: [{ label: { nl: 'Diep', en: 'Deep' } }] }],
		}
		const resolved = resolveWidgetContent(content, paths, 'en', 'nl')
		expect(resolved).toEqual({
			title: 'Welcome',
			cta: { label: 'Read more', url: 'https://example.org' },
			links: [{ label: 'One', url: '/a' }, { label: 'Twee', url: '/b' }],
			sections: [{ links: [{ label: 'Deep' }] }],
		})
		expect(content.title).toEqual({ nl: 'Welkom', en: 'Welcome' })
	})

	it('leaves an undeclared path alone', () => {
		const content = { title: 'Hoi', url: { nl: 'x' } }
		expect(resolveWidgetContent(content, ['title'], 'en', 'nl')).toBe(content)
	})

	it('keeps a singular/plural text as two forms, each in the reader\'s language', () => {
		const content = {
			caption: {
				singular: { nl: 'ingeleverd stuk', en: 'handed-in piece' },
				plural: { nl: 'ingeleverde stukken', en: 'handed-in pieces' },
			},
		}
		expect(resolveWidgetContent(content, ['caption'], 'en', 'nl')).toEqual({
			caption: { singular: 'handed-in piece', plural: 'handed-in pieces' },
		})
		expect(resolveWidgetContent({ caption: { singular: 'les', plural: 'lessen' } }, ['caption'], 'en', 'nl')).toEqual({
			caption: { singular: 'les', plural: 'lessen' },
		})
	})

	it('gives the same object back for the same input', () => {
		const content = { title: { nl: 'Welkom', en: 'Welcome' } }
		expect(resolveWidgetContent(content, ['title'], 'en', 'nl')).toBe(resolveWidgetContent(content, ['title'], 'en', 'nl'))
	})
})

describe('getTranslatablePaths (REQ-TWT-002)', () => {
	it('returns the declared paths and customTitle', () => {
		registerDashboardWidget('twt-header', { renderer: {}, form: {}, defaultContent: {}, translatable: ['title', 'subtitle', 'cta.label'] })
		expect(getTranslatablePaths('twt-header')).toEqual(['title', 'subtitle', 'cta.label', 'customTitle'])
	})

	it('leaves customTitle out for a type without chrome', () => {
		registerDashboardWidget('twt-divider', { renderer: {}, form: {}, defaultContent: {}, noChrome: true, translatable: ['headingText'] })
		expect(getTranslatablePaths('twt-divider')).toEqual(['headingText'])
	})

	it('declares the built-in paths of REQ-TWT-006', () => {
		require('../../src/components/CnWidgetGrid/registerDashboardWidgets.js')
		expect(getTranslatablePaths('header')).toEqual(['title', 'subtitle', 'cta.label', 'figures[].label', 'figures[].caption', 'customTitle'])
		expect(getTranslatablePaths('link')).toContain('links[].label')
		expect(getTranslatablePaths('menu')).toContain('items[].children[].label')
		expect(getTranslatablePaths('divider')).toEqual(['headingText'])
		expect(getTranslatablePaths('nc-widget')).toEqual(['title', 'headerLink.label', 'customTitle'])
		expect(getTranslatablePaths('calendar')).toEqual(['title', 'headerLink.label', 'customTitle'])
		expect(getTranslatablePaths('chart')).toEqual(['props.categories[]', 'props.labels[]', 'props.series[].name', 'customTitle'])
	})

	it('resolves the object list title, link, button, empty text and column labels for the reader', () => {
		require('../../src/components/CnWidgetGrid/registerDashboardWidgets.js')
		const paths = ['title', 'headerLink.label', 'addLabel', 'emptyText', 'columns[].label', 'customTitle']
		expect(getTranslatablePaths('object-list')).toEqual(['title', 'headerLink.label', 'addLabel', 'emptyText', 'columns[].label', 'footerSum.text', 'customTitle'])
		expect(getTranslatablePaths('table')).toEqual(paths)
		const list = {
			title: { en: 'My cases', nl: 'Mijn zaken' },
			headerLink: { label: { en: 'All cases', nl: 'Alle zaken' }, href: '/apps/dossiq/' },
			addLabel: { en: 'New case', nl: 'Nieuwe zaak' },
			emptyText: { en: 'No cases.', nl: 'Geen zaken.' },
			columns: [{ key: 'identifier', label: { en: 'Number', nl: 'Nummer' } }, { key: 'status', label: 'Status' }],
		}
		expect(resolveWidgetContent(list, getTranslatablePaths('object-list'), 'nl', 'en')).toEqual({
			title: 'Mijn zaken',
			headerLink: { label: 'Alle zaken', href: '/apps/dossiq/' },
			addLabel: 'Nieuwe zaak',
			emptyText: 'Geen zaken.',
			columns: [{ key: 'identifier', label: 'Nummer' }, { key: 'status', label: 'Status' }],
		})
	})

	it('resolves the header link label and the chart labels for the reader', () => {
		require('../../src/components/CnWidgetGrid/registerDashboardWidgets.js')
		const calendar = { headerLink: { label: { nl: 'Open agenda', en: 'Open calendar' }, href: '/apps/calendar/' } }
		expect(resolveWidgetContent(calendar, getTranslatablePaths('calendar'), 'en', 'nl').headerLink).toEqual({ label: 'Open calendar', href: '/apps/calendar/' })
		const chart = {
			props: {
				categories: [{ nl: 'Bezwaar', en: 'Objection' }, 'Woo'],
				series: [{ name: { nl: 'Zaken', en: 'Cases' }, data: [3, 4] }],
			},
		}
		const resolved = resolveWidgetContent(chart, getTranslatablePaths('chart'), 'nl', 'nl').props
		expect(resolved.categories).toEqual(['Bezwaar', 'Woo'])
		expect(resolved.series).toEqual([{ name: 'Zaken', data: [3, 4] }])
	})
})

describe('countWidgetTexts (REQ-TWT-003)', () => {
	it('counts the filled texts of a language out of the texts with a value', () => {
		const leaves = widgetTextLeaves({ title: { nl: 'Wachttijd KCC', en: 'KCC waiting time' }, unit: 'minuten', caption: '' }, ['title', 'unit', 'caption'])
		expect(countWidgetTexts(leaves, 'en', 'nl')).toEqual({ filled: 1, total: 2 })
	})
})

describe('readWidgetReaderLanguage', () => {
	it('reads an object, a function or a ref', () => {
		expect(readWidgetReaderLanguage({ language: 'de', primary: 'nl' })).toEqual({ language: 'de', primary: 'nl' })
		expect(readWidgetReaderLanguage(() => ({ language: 'en', primary: 'nl' }))).toEqual({ language: 'en', primary: 'nl' })
		expect(readWidgetReaderLanguage({ value: { language: 'fr', primary: 'nl' } })).toEqual({ language: 'fr', primary: 'nl' })
	})

	it('defaults to the session language', () => {
		expect(readWidgetReaderLanguage(null).primary).toBe('')
		expect(typeof readWidgetReaderLanguage(null).language).toBe('string')
	})
})
