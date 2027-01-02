/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A page choice narrows the cards of a grouped-cards widget without a new request,
 * and a picker value in the endpoint params is sent as a query parameter on a re-read.
 *
 * @spec openspec/changes/widget-endpoint-pickers/specs/grouped-cards-widget/spec.md
 */
import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import CnGroupedCardsWidget from '../../src/components/CnGroupedCardsWidget/CnGroupedCardsWidget.vue'
import { invalidateEndpointSourceCache } from '../../src/composables/useEndpointSource.js'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: jest.fn((p) => `/nc${p}`) }))

async function flush() {
	for (let i = 0; i < 6; i++) {
		await new Promise((resolve) => setTimeout(resolve, 0))
	}
}

const PAYLOAD = {
	groups: [{
		id: 'g1',
		name: 'Plate',
		items: [
			{ id: 'a', title: 'Register', state: 'covered' },
			{ id: 'b', title: 'Portal', state: 'gap' },
			{ id: 'c', title: 'Archive', state: ['gap', 'overlap'] },
		],
	}],
}

const CONTENT = {
	endpointSource: { url: '/apps/stackiq/api/gemma', params: { view: '@workspace.view?' } },
	groupTitle: '{name}',
	itemTitle: '{title}',
	itemFilter: { value: '@workspace.state', path: 'state' },
}

function titles(w) {
	return w.findAll('.cn-grouped-cards__item-title').map((t) => t.text())
}

async function mountWith(workspace, content = CONTENT) {
	const state = ref(workspace)
	const w = mount(CnGroupedCardsWidget, { props: { content }, global: { provide: { cnWorkspaceContext: state } } })
	await flush()
	return { w, state }
}

beforeEach(() => {
	axios.get.mockReset()
	invalidateEndpointSourceCache()
	axios.get.mockResolvedValue({ data: PAYLOAD })
})

describe('CnGroupedCardsWidget item filter', () => {
	it('shows only the cards that match the page choice, a list field matching when it holds it', async () => {
		const { w } = await mountWith({ state: 'gap' })
		expect(titles(w)).toEqual(['Portal', 'Archive'])
	})

	it('shows every card for an empty choice or the all value', async () => {
		expect(titles((await mountWith({})).w)).toHaveLength(3)
		expect(titles((await mountWith({ state: 'all' })).w)).toHaveLength(3)
	})

	it('changes the cards without a new request when the choice changes', async () => {
		const { w, state } = await mountWith({ state: 'covered' })
		expect(titles(w)).toEqual(['Register'])
		const calls = axios.get.mock.calls.length
		state.value = { state: 'overlap' }
		await flush()
		expect(titles(w)).toEqual(['Archive'])
		expect(axios.get.mock.calls.length).toBe(calls)
	})

	it('matches any of several comma-joined choices', async () => {
		const { w } = await mountWith({ state: 'covered,overlap' })
		expect(titles(w)).toEqual(['Register', 'Archive'])
	})

	it('draws every card when no itemFilter is declared', async () => {
		const { itemFilter, ...plain } = CONTENT
		const { w } = await mountWith({ state: 'gap' }, plain)
		expect(itemFilter).toBeDefined()
		expect(titles(w)).toHaveLength(3)
	})
})

describe('CnGroupedCardsWidget picker parameter', () => {
	it('sends the picked value as a query parameter and reads again when it changes', async () => {
		const { state } = await mountWith({ view: 'v1' })
		expect(axios.get.mock.calls[0][1].params).toEqual({ view: 'v1' })
		state.value = { view: 'v2' }
		await flush()
		expect(axios.get.mock.calls.at(-1)[1].params).toEqual({ view: 'v2' })
	})
})
