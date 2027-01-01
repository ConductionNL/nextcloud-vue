/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An answer that says it was cut short makes the widget warn that not every item is shown.
 *
 * @spec openspec/changes/grouped-cards-detail-download/specs/grouped-cards-widget/spec.md
 */
import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import { invalidateEndpointSourceCache } from '../../src/composables/useEndpointSource.js'

const CnGroupedCardsWidget = require('../../src/components/CnGroupedCardsWidget/CnGroupedCardsWidget.vue').default

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: jest.fn((p) => `/nc${p}`) }))

/** @return {Promise<void>} */
async function flush() {
	for (let i = 0; i < 6; i++) {
		await new Promise((resolve) => setTimeout(resolve, 0))
	}
}

const GROUPS = [{ id: 'g1', name: 'Plate', items: [{ id: 'i1', title: 'Component' }] }]
const CONTENT = {
	endpointSource: { url: '/apps/stackiq/api/gemma' },
	groupTitle: '{name}',
	itemTitle: '{title}',
}

/**
 * Mount the widget over an answer.
 *
 * @param {object} payload The endpoint's answer.
 * @param {object} content Extra widget config.
 * @return {Promise<object>} The mounted wrapper, after the read.
 */
async function mountWith(payload, content = {}) {
	axios.get.mockResolvedValue({ data: payload })
	const w = mount(CnGroupedCardsWidget, { props: { content: { ...CONTENT, ...content } } })
	await flush()
	return w
}

beforeEach(() => {
	axios.get.mockReset()
	invalidateEndpointSourceCache()
})

describe('CnGroupedCardsWidget truncation warning', () => {
	it('warns that not every item is shown when the answer says it was truncated', async () => {
		const w = await mountWith({ groups: GROUPS, truncated: true })
		expect(w.find('[data-testid="cn-grouped-cards-truncated"]').text()).toBe('Not every item is shown: the list was cut short.')
		expect(w.findAll('[data-testid="cn-grouped-cards-group"]')).toHaveLength(1)
	})

	it('shows no warning for a complete answer', async () => {
		const w = await mountWith({ groups: GROUPS, truncated: false })
		expect(w.find('[data-testid="cn-grouped-cards-truncated"]').exists()).toBe(false)
	})

	it('reads the flag at truncatedPath and the text from truncatedText', async () => {
		const w = await mountWith(
			{ groups: GROUPS, meta: { cut: true } },
			{ truncatedPath: 'meta.cut', truncatedText: 'Only the first 500 are shown' },
		)
		expect(w.find('[data-testid="cn-grouped-cards-truncated"]').text()).toBe('Only the first 500 are shown')
	})

	it('treats a truthy string as not truncated', async () => {
		const w = await mountWith({ groups: GROUPS, truncated: 'yes' })
		expect(w.find('[data-testid="cn-grouped-cards-truncated"]').exists()).toBe(false)
	})
})
