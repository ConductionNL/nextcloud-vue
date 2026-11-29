/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnFactsWidget: a source read by register, schema and id shares the read the
 * page's data cards and visibility rows make of that record.
 *
 * Measured live on the dossiq case page (29 Nov 2026): the case type was read
 * twice on open, once by the detail page's visibility rows and once by the
 * facts tile whose `source` names the same case type by id.
 *
 * @spec openspec/changes/related-record-read-once/specs/data-widget/spec.md#requirement-a-related-record-is-read-once-per-page-open
 */
var mockGet = jest.fn()

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: (...args) => mockGet(...args), post: jest.fn() },
}))

jest.mock('@nextcloud/router', () => ({
	__esModule: true,
	generateUrl: (url) => `/index.php${url}`,
}))

jest.mock('@nextcloud/auth', () => ({
	__esModule: true,
	getCurrentUser: () => ({ uid: 'pieter', isAdmin: false }),
	getRequestToken: () => 'token',
}))

import { emit } from '@nextcloud/event-bus'
import { mount } from '@vue/test-utils'
import { forgetRelatedReads, readRelatedOnce } from '../../src/utils/readRelatedOnce.js'

import '../../src/components/CnFactsWidget/index.js'

const CnFactsWidget = require('../../src/components/CnFactsWidget/CnFactsWidget.vue').default

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const CASE_TYPE_URL = '/index.php/apps/openregister/api/objects/dossiq/caseType/type-1'

/**
 * Mount a facts card over the case type, read by id.
 *
 * @return {object} The wrapper.
 */
function mountTypeTile() {
	return mount(CnFactsWidget, {
		propsData: {
			content: {
				source: { register: 'dossiq', schema: 'caseType', id: 'type-1' },
				fields: [{ path: 'title', label: 'Case type' }],
			},
		},
		stubs: { NcLoadingIcon: true, CnActionButtons: true },
	})
}

/**
 * The GETs of the case type sent so far.
 *
 * @return {Array<Array>}
 */
function caseTypeReads() {
	return mockGet.mock.calls.filter(([url]) => url === CASE_TYPE_URL)
}

beforeEach(() => {
	mockGet.mockReset()
	mockGet.mockImplementation(async () => ({ data: { id: 'type-1', title: 'Woo-verzoek' } }))
	forgetRelatedReads()
})

describe('CnFactsWidget: a source read by id shares the related read', () => {
	it('takes the case type the visibility rows already read, and sends no second GET', async () => {
		// The detail page's visibility rows (detailWidgetVisibility.js) read it first.
		await readRelatedOnce('dossiq/caseType/type-1', async () => (await mockGet(CASE_TYPE_URL)).data)
		const tile = mountTypeTile()
		await flush()
		await flush()
		expect(caseTypeReads()).toHaveLength(1)
		expect(tile.text()).toContain('Woo-verzoek')
		tile.unmount()
	})

	it('reads the case type once for two tiles that open together', async () => {
		const tiles = [mountTypeTile(), mountTypeTile()]
		await flush()
		await flush()
		expect(caseTypeReads()).toHaveLength(1)
		for (const tile of tiles) {
			expect(tile.text()).toContain('Woo-verzoek')
			tile.unmount()
		}
	})

	it('reads it again on a page refresh, past the shared read', async () => {
		const tile = mountTypeTile()
		await flush()
		await flush()
		mockGet.mockImplementation(async () => ({ data: { id: 'type-1', title: 'Woo-verzoek (gewijzigd)' } }))
		emit('cn:page:refresh', {})
		await flush()
		await flush()
		expect(caseTypeReads()).toHaveLength(2)
		expect(tile.text()).toContain('Woo-verzoek (gewijzigd)')
		tile.unmount()
	})

	it('reads it again for the next tile after a failed read', async () => {
		mockGet.mockRejectedValueOnce(new Error('503'))
		const first = mountTypeTile()
		await flush()
		await flush()
		const second = mountTypeTile()
		await flush()
		await flush()
		expect(caseTypeReads()).toHaveLength(2)
		expect(second.text()).toContain('Woo-verzoek')
		first.unmount()
		second.unmount()
	})

	it('keeps a query source (filter, no id) on its own read', async () => {
		mockGet.mockImplementation(async () => ({ data: { results: [{ title: 'Eerste' }] } }))
		const w = mount(CnFactsWidget, {
			propsData: {
				content: {
					source: { register: 'dossiq', schema: 'caseType', filter: { active: true } },
					fields: [{ path: 'title', label: 'Case type' }],
				},
			},
			stubs: { NcLoadingIcon: true, CnActionButtons: true },
		})
		await flush()
		await flush()
		const [url, options] = mockGet.mock.calls[0]
		expect(url).toBe('/index.php/apps/openregister/api/objects/dossiq/caseType')
		expect(options.params._limit).toBe(1)
		w.unmount()
	})
})
