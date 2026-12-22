/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * dossiq#5299: "Completed this month" read "days on average" without its
 * number. `captionEmptyText` replaces a caption whose field token has no
 * value; without it the token still reads as nothing, as before.
 */
import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import CnStatWidget from '../../src/components/CnStatWidget/CnStatWidget.vue'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: jest.fn((p) => `/nc${p}`) }))

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const stubs = { NcLoadingIcon: { name: 'NcLoadingIcon', template: '<span class="loading" />' } }

let call = 0

async function caption(content, data) {
	call += 1
	axios.get.mockResolvedValue({ data })
	const w = mount(CnStatWidget, {
		propsData: { content: { layout: 'stacked', endpointSource: { url: `/apps/dossiq/api/overview-${call}` }, valueField: 'completed', ...content } },
		stubs,
		provide: { cnWorkspaceContext: {}, cnTranslate: (k) => ({ 'No average yet': 'Nog geen gemiddelde' })[k] ?? k },
	})
	await flush()
	await flush()
	const node = w.find('[data-testid="cn-stat-widget-caption"]')
	return node.exists() ? node.text() : null
}

describe('CnStatWidget captionEmptyText (dossiq#5299)', () => {
	beforeEach(() => axios.get.mockReset())

	it('shows the caption with its number when the field has one', async () => {
		expect(await caption({ caption: '{avgProcessingDays} days on average', captionEmptyText: '' }, { completed: 4, avgProcessingDays: 12 })).toBe('12 days on average')
	})

	it('shows no caption when the number is missing and captionEmptyText is empty', async () => {
		const text = await caption({ caption: '{avgProcessingDays} days on average', captionEmptyText: '' }, { completed: 0, avgProcessingDays: null })
		expect(text === null || text === '').toBe(true)
	})

	it('shows the translated captionEmptyText when the number is missing', async () => {
		expect(await caption({ caption: '{avgProcessingDays} days on average', captionEmptyText: 'No average yet' }, { completed: 0 })).toBe('Nog geen gemiddelde')
	})

	it('without captionEmptyText the token still reads as nothing', async () => {
		expect(await caption({ caption: '{avgProcessingDays} days on average' }, { completed: 0 })).toBe('days on average')
	})
})
