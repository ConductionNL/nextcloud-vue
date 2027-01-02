/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 *
 * An endpoint index whose url names the active administration requests that
 * administration's path, and reloads from page 1 when the switcher writes another.
 *
 * @spec openspec/changes/endpoint-index-period-select/specs/index-page/spec.md#requirement-an-endpoint-path-reads-the-active-administration
 */

var mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a) } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (url, params) => `/index.php${url.replace(/\{(\w+)\}/g, (m, k) => (params && params[k] !== undefined ? params[k] : m))}`, generateOcsUrl: (url) => url }))

import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
const { useNamedSource } = require('../../src/components/CnIndexPage/useNamedSource.js')

beforeEach(() => mockGet.mockReset())

describe('endpoint path from the active administration', () => {
	it('requests the active administration\'s path and reloads when it changes', async () => {
		mockGet.mockResolvedValue({ data: { results: [] } })
		const workspace = ref({ activeAdministrationId: 'a1' })
		const Child = {
			template: '<div />',
			setup() {
				return { named: useNamedSource({ entitySource: 'endpoint', objects: [], quickFilters: null, sourceConfig: { url: '/apps/x/api/administrations/{administrationId}/report' } }, { activeQuickFilterIndex: ref(null), searchTerm: ref('') }) }
			},
		}
		mount({ template: '<Child />', components: { Child }, provide: { cnWorkspaceContext: workspace } })
		await flushPromises()
		expect(mockGet).toHaveBeenCalledTimes(1)
		expect(mockGet.mock.calls[0][0]).toBe('/index.php/apps/x/api/administrations/a1/report')

		workspace.value = { activeAdministrationId: 'a2' }
		await flushPromises()
		expect(mockGet).toHaveBeenCalledTimes(2)
		expect(mockGet.mock.calls[1][0]).toBe('/index.php/apps/x/api/administrations/a2/report')
	})
})
