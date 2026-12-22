/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A metric tile's `link` inside the workspace opens in the same tab; only an
 * address on another origin opens a new one, unless the tile says otherwise
 * (`content.openInNewTab`). Launchpad round 6: every KPI card opened its
 * in-workspace list in a new browser tab.
 */

import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import CnStatWidget from '@/components/CnStatWidget/CnStatWidget.vue'
import { widgetLinkOpensNewTab } from '@/mixins/widgetLink.js'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: jest.fn((p) => `/nc${p}`) }))

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

/**
 * @param {object} content tile content (merged over a counted tile)
 * @param {string} url unique endpoint url
 * @return {Promise<object>} wrapper
 */
async function tile(content, url) {
	const w = mount(CnStatWidget, {
		propsData: { content: { label: 'Issues', valueField: 'n', endpointSource: { url }, ...content } },
		stubs: { NcLoadingIcon: { template: '<span />' } },
		global: { provide: { cnWorkspaceContext: {} } },
	})
	await flush()
	await flush()
	return w
}

describe('widgetLinkOpensNewTab', () => {
	it('keeps an address inside the workspace in the same tab', () => {
		expect(widgetLinkOpensNewTab('/index.php/apps/dossiq/cases?isFinalStatus=false')).toBe(false)
		expect(widgetLinkOpensNewTab('../apps/stackiq/omgevingen')).toBe(false)
		expect(widgetLinkOpensNewTab(window.location.origin + '/index.php/apps/pipelinq/leads')).toBe(false)
	})

	it('opens another origin in a new tab', () => {
		expect(widgetLinkOpensNewTab('https://status.example.org/')).toBe(true)
	})

	it('follows the tile\'s own openInNewTab both ways', () => {
		expect(widgetLinkOpensNewTab('/index.php/apps/dossiq', true)).toBe(true)
		expect(widgetLinkOpensNewTab('https://status.example.org/', false)).toBe(false)
	})
})

describe('CnStatWidget link target', () => {
	beforeEach(() => {
		jest.clearAllMocks()
		axios.get.mockResolvedValue({ data: { n: 5 } })
	})

	it('renders an in-workspace link without a target', async () => {
		const w = await tile({ link: '/index.php/apps/dossiq/cases' }, '/apps/x/api/same-tab-1')
		const a = w.find('a')
		expect(a.exists()).toBe(true)
		expect(a.attributes('href')).toBe('/index.php/apps/dossiq/cases')
		expect(a.attributes('target')).toBeUndefined()
	})

	it('renders an external link in a new tab, with noopener', async () => {
		const w = await tile({ link: 'https://status.example.org/' }, '/apps/x/api/same-tab-2')
		const a = w.find('a')
		expect(a.attributes('target')).toBe('_blank')
		expect(a.attributes('rel')).toBe('noopener noreferrer')
	})
})
