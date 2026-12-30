/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The board notice carries several links (`noticeLink` plus `noticeLinks`,
 * dossiq#6035), each drawn as a link (dossiq#6034).
 */
jest.mock('../../src/utils/roadmapIssues.js', () => ({
	...jest.requireActual('../../src/utils/roadmapIssues.js'),
	fetchRoadmapIssues: jest.fn(() => Promise.resolve({ items: [], degraded: null })),
}))

const { mount } = require('@vue/test-utils')
const CnFeaturesBoard = require('../../src/components/CnFeaturesBoard/CnFeaturesBoard.vue').default

const segments = (ctx) => CnFeaturesBoard.computed.noticeSegments.call({ tr: (k) => k, noticeLink: null, noticeLinks: [], ...ctx })
const NOTICE = 'Compare on conduction.nl. Missing something? Suggest a feature.'

describe('board notice links', () => {
	it('splits the notice around every link, in reading order', () => {
		expect(segments({
			notice: NOTICE,
			noticeLink: { text: 'conduction.nl', href: 'https://dossiq.conduction.nl/compare' },
			noticeLinks: [{ text: 'Suggest a feature', href: 'https://github.com/x/issues/new' }],
		})).toEqual([
			{ text: 'Compare on ' },
			{ text: 'conduction.nl', href: 'https://dossiq.conduction.nl/compare' },
			{ text: '. Missing something? ' },
			{ text: 'Suggest a feature', href: 'https://github.com/x/issues/new' },
			{ text: '.' },
		])
	})

	it('leaves a link with an unsafe href or no match as text', () => {
		expect(segments({ notice: NOTICE, noticeLinks: [{ text: 'Suggest a feature', href: 'javascript:alert(1)' }, { text: 'absent', href: '/x' }] }))
			.toEqual([{ text: NOTICE }])
	})

	it('draws each link with the link class', () => {
		const wrapper = mount(CnFeaturesBoard, {
			propsData: {
				features: [],
				categories: {},
				next: 0,
				notice: NOTICE,
				noticeLinks: [{ text: 'conduction.nl', href: 'https://dossiq.conduction.nl/compare' }, { text: 'Suggest a feature', href: '/apps/dossiq/suggest' }],
			},
			stubs: { CnBuildiqEditButton: true, CnRoadmapTab: true, NcActions: true, NcButton: true, NcNoteCard: { template: '<div><slot /></div>' } },
		})
		const links = wrapper.findAll('[data-testid="cn-features-board-notice-link"]')
		expect(links).toHaveLength(2)
		expect(links.every((a) => a.classes().includes('cn-features-board__notice-link'))).toBe(true)
		expect(links[1].attributes('href')).toBe('/apps/dossiq/suggest')
	})
})
