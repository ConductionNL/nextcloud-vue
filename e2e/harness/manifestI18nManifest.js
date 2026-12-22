/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The manifest of ?manifesti18n=1: labels written in Dutch, translated to
 * English in `i18n.labels.en`. "Status" and the row action "Intrekken" have no
 * translation on purpose, so the per-label fallback (and its `lang="nl"`)
 * shows next to translated labels.
 */
export const MANIFEST = {
	version: '1.0.0',
	dependencies: [],
	i18n: {
		sourceLanguage: 'nl',
		languages: ['en'],
		labels: {
			en: {
				Vergunningen: 'Permits',
				Aanvragen: 'Applications',
				Aanvraag: 'Application',
				'Nieuwe aanvraag': 'New application',
				Titel: 'Title',
				Omschrijving: 'Description',
				'Kort, zoals op de brief': 'Short, as on the letter',
				Soort: 'Kind',
				Kapvergunning: 'Tree felling permit',
				Evenementenvergunning: 'Event permit',
				Indienen: 'Submit',
				Goedkeuren: 'Approve',
				'Bedankt, je aanvraag is ontvangen.': 'Thank you, your application has been received.',
			},
		},
	},
	menu: [
		{ id: 'aanvragen', label: 'Aanvragen', route: 'aanvragen', order: 10 },
		{ id: 'nieuw', label: 'Nieuwe aanvraag', route: 'nieuw', order: 20 },
	],
	pages: [
		{
			id: 'aanvragen',
			route: '/',
			type: 'index',
			title: 'Aanvragen',
			config: {
				register: 'vergunningen',
				schema: 'aanvraag',
				columns: [
					{ key: 'titel', label: 'Titel' },
					{ key: 'status', label: 'Status' },
				],
				actions: [
					{ id: 'goedkeuren', label: 'Goedkeuren' },
					{ id: 'intrekken', label: 'Intrekken' },
				],
			},
		},
		{
			id: 'aanvraag-detail',
			route: '/aanvragen/:id',
			type: 'detail',
			title: 'Aanvraag',
			config: { register: 'vergunningen', schema: 'aanvraag' },
		},
		{
			id: 'nieuw',
			route: '/nieuw',
			type: 'form',
			title: 'Nieuwe aanvraag',
			config: {
				fields: [
					{ key: 'titel', label: 'Omschrijving', type: 'string', help: 'Kort, zoals op de brief' },
					{ key: 'soort', label: 'Soort', type: 'enum', enum: ['Kapvergunning', 'Evenementenvergunning'] },
				],
				submitEndpoint: '/api/aanvragen',
				submitMethod: 'POST',
				submitLabel: 'Indienen',
				successMessage: 'Bedankt, je aanvraag is ontvangen.',
			},
		},
	],
}
