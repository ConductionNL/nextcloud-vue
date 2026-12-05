/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A loading stat tile is as tall as the loaded one: the spinner sits in a box
 * of the number's line height and an invisible line holds the place of the
 * stacked caption and of the note, so the KPI row does not grow (and move
 * the grid under it) when the number arrives.
 *
 * @spec openspec/changes/dashboard-cells-keep-their-height/specs/dashboard-grid/spec.md#requirement-a-stat-tile-is-as-tall-loading-as-loaded
 */
import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import CnStatWidget from '../../src/components/CnStatWidget/CnStatWidget.vue'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: jest.fn((p) => `/nc${p}`) }))

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const stubs = { NcLoadingIcon: { name: 'NcLoadingIcon', template: '<span class="loading" />' } }
const PLACEHOLDER = '.cn-stat-widget__line--placeholder'

function mountTile(content, url) {
	let answer
	axios.get.mockReturnValue(new Promise((resolve) => {
		answer = () => resolve({ data: { n: 14 } })
	}))
	const wrapper = mount(CnStatWidget, {
		propsData: { content: { label: 'Open cases', valueField: 'n', endpointSource: { url }, ...content } },
		stubs,
		provide: { cnWorkspaceContext: {} },
	})
	return { wrapper, answer: () => answer() }
}

describe('CnStatWidget: as tall loading as loaded', () => {
	beforeEach(() => jest.clearAllMocks())

	it('shows a bone the shape of the number, not a spinner, in a box of the number\'s line height while loading', async () => {
		const { wrapper, answer } = mountTile({}, '/apps/dossiq/api/kpi-loading-a')
		await flush()
		const box = wrapper.find('.cn-kpi-card__value-row .cn-stat-widget__loading')
		expect(box.exists()).toBe(true)
		expect(box.classes()).toContain('cn-kpi-card__value')
		expect(box.find('.cn-stat-widget__bone--value').exists()).toBe(true)
		expect(box.find('.loading').exists()).toBe(false)
		expect(wrapper.find('.cn-stat-widget__value').exists()).toBe(false)
		answer()
		await flush()
		await flush()
		expect(wrapper.find('.cn-stat-widget__loading').exists()).toBe(false)
		expect(wrapper.find('.cn-stat-widget__value').text()).toBe('14')
	})

	it('draws a caption bone beside the number while loading, then the caption', async () => {
		const { wrapper, answer } = mountTile({ caption: 'zaken op mijn naam' }, '/apps/dossiq/api/kpi-loading-c')
		await flush()
		const bone = wrapper.find('.cn-kpi-card__value-row .cn-stat-widget__bone--caption')
		expect(bone.exists()).toBe(true)
		expect(bone.attributes('aria-hidden')).toBe('true')
		answer()
		await flush()
		await flush()
		expect(wrapper.find('.cn-stat-widget__bone').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-stat-widget-caption"]').text()).toBe('zaken op mijn naam')
	})

	it('holds the place of a stacked caption and of the note while loading, then shows them', async () => {
		const { wrapper, answer } = mountTile({ layout: 'stacked', caption: '+1 today', note: 'all teams' }, '/apps/dossiq/api/kpi-loading-b')
		await flush()
		const held = wrapper.findAll(PLACEHOLDER)
		expect(held).toHaveLength(2)
		for (const line of held) {
			expect(line.classes()).toContain('cn-kpi-card__caption-line')
			expect(line.attributes('aria-hidden')).toBe('true')
		}
		expect(held[0].find('.cn-stat-widget__bone--caption').exists()).toBe(true)
		expect(wrapper.find('[data-testid="cn-stat-widget-caption"]').exists()).toBe(false)
		answer()
		await flush()
		await flush()
		expect(wrapper.findAll(PLACEHOLDER)).toHaveLength(0)
		expect(wrapper.find('[data-testid="cn-stat-widget-caption"]').text()).toBe('+1 today')
		expect(wrapper.find('[data-testid="cn-stat-widget-note"]').text()).toBe('all teams')
	})

	it('holds no caption line for a tile without a caption, nor beside the number', async () => {
		const stacked = mountTile({ layout: 'stacked' }, '/apps/dossiq/api/kpi-loading-c')
		await flush()
		expect(stacked.wrapper.findAll(PLACEHOLDER)).toHaveLength(0)
		const horizontal = mountTile({ caption: '+1 today' }, '/apps/dossiq/api/kpi-loading-d')
		await flush()
		expect(horizontal.wrapper.findAll(PLACEHOLDER)).toHaveLength(0)
	})
})
