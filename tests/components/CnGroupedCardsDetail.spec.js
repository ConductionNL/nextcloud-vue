/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A card opens a side panel with the fields its declared `detail` block reads from the
 * item's own endpoint, and closing it returns focus to the card.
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

const LIST = { groups: [{ id: 'g1', name: 'Plate', items: [{ id: 'a b', title: 'Register' }, { id: 'c2', title: 'Portal' }] }] }
const CONTENT = {
	endpointSource: { url: '/apps/stackiq/api/gemma' },
	groupTitle: '{name}',
	itemTitle: '{title}',
	detail: {
		url: '/apps/stackiq/api/components/@item.id',
		title: '{name}',
		fields: [{ label: 'Owner', value: '{owner}' }, { label: 'Note', value: '{note}' }],
	},
}

beforeEach(() => {
	axios.get.mockReset()
	invalidateEndpointSourceCache()
	axios.get.mockImplementation((url) => Promise.resolve({
		data: url.includes('/components/') ? { name: 'Register 1', owner: 'Team A', note: '' } : LIST,
	}))
})

describe('CnGroupedCardsWidget detail panel', () => {
	it('opens the panel with the declared fields from the item endpoint, the id URL-encoded', async () => {
		const w = mount(CnGroupedCardsWidget, { props: { content: CONTENT }, attachTo: document.body })
		await flush()
		await w.findAll('[data-testid="cn-grouped-cards-item-open"]')[0].trigger('click')
		await flush()
		expect(axios.get).toHaveBeenCalledWith('/nc/apps/stackiq/api/components/a%20b', expect.anything())
		const panel = w.find('[data-testid="cn-grouped-cards-detail"]')
		expect(panel.find('h3').text()).toBe('Register 1')
		expect(w.findAll('[data-testid="cn-grouped-cards-detail-field"]').map((f) => f.text())).toEqual(['Team A'])
		w.unmount()
	})

	it('closing the panel returns focus to the card that opened it', async () => {
		const w = mount(CnGroupedCardsWidget, { props: { content: CONTENT }, attachTo: document.body })
		await flush()
		const card = w.findAll('[data-testid="cn-grouped-cards-item-open"]')[1]
		await card.trigger('click')
		await flush()
		await w.find('[data-testid="cn-grouped-cards-detail-close"]').trigger('click')
		await flush()
		expect(w.find('[data-testid="cn-grouped-cards-detail"]').exists()).toBe(false)
		expect(document.activeElement).toBe(card.element)
		w.unmount()
	})

	it('draws plain titles, no buttons, without a detail block', async () => {
		const { detail, ...plain } = CONTENT
		const w = mount(CnGroupedCardsWidget, { props: { content: plain } })
		await flush()
		expect(detail).toBeDefined()
		expect(w.find('[data-testid="cn-grouped-cards-item-open"]').exists()).toBe(false)
		expect(w.findAll('[data-testid="cn-grouped-cards-item"]')).toHaveLength(2)
	})

	it('shows the error text when the item endpoint fails', async () => {
		const w = mount(CnGroupedCardsWidget, { props: { content: CONTENT } })
		await flush()
		axios.get.mockRejectedValue(new Error('boom'))
		await w.findAll('[data-testid="cn-grouped-cards-item-open"]')[0].trigger('click')
		await flush()
		expect(w.find('[data-testid="cn-grouped-cards-detail-error"]').exists()).toBe(true)
	})
})

describe('CnGroupedCardsWidget download', () => {
	const DOWNLOAD = { label: 'Export', fileName: 'gemma-plate', columns: [{ header: 'Group', value: '{group}' }, { header: 'Component', value: '{title}' }] }

	it('downloads a CSV of the shown cards under the declared file name', async () => {
		let blob = null
		const named = []
		const click = jest.fn()
		URL.createObjectURL = jest.fn((made) => {
			blob = made
			return 'blob:x'
		})
		URL.revokeObjectURL = jest.fn()
		const real = document.createElement.bind(document)
		jest.spyOn(document, 'createElement').mockImplementation((tag) => {
			const el = real(tag)
			if (tag === 'a') {
				el.click = () => {
					named.push(el.download)
					click()
				}
			}
			return el
		})
		const w = mount(CnGroupedCardsWidget, { props: { content: { ...CONTENT, detail: undefined, download: DOWNLOAD } } })
		await flush()
		expect(w.find('[data-testid="cn-grouped-cards-download"]').text()).toBe('Export')
		await w.find('[data-testid="cn-grouped-cards-download"]').trigger('click')
		expect(click).toHaveBeenCalledTimes(1)
		expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x')
		const text = await new Promise((resolve) => {
			const reader = new FileReader()
			reader.onload = () => resolve(reader.result)
			reader.readAsText(blob)
		})
		expect(text).toBe('Group,Component\nPlate,Register\nPlate,Portal\n')
		expect(named).toEqual(['gemma-plate.csv'])
		document.createElement.mockRestore()
	})

	it('builds the lines with quoting and a formula-leading cell written as text', async () => {
		axios.get.mockImplementation(() => Promise.resolve({ data: { groups: [{ id: 'g', name: 'A, B', items: [{ id: '1', title: '=SUM(A1)' }] }] } }))
		const w = mount(CnGroupedCardsWidget, { props: { content: { ...CONTENT, detail: undefined, download: DOWNLOAD } } })
		await flush()
		expect(w.vm.csvOfShownItems()).toBe('Group,Component\n"A, B",\'=SUM(A1)\n')
	})

	it('draws no button without a download block', async () => {
		const w = mount(CnGroupedCardsWidget, { props: { content: { ...CONTENT, detail: undefined } } })
		await flush()
		expect(w.find('[data-testid="cn-grouped-cards-download"]').exists()).toBe(false)
	})
})
