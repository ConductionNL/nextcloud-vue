/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * dossiq#5363: the credentials service tiles showed only a first letter, so
 * many looked the same. A provider's `icon` (the library catalogue, the app's
 * providerMeta or OpenRegister's provider listing) draws in the tile, as an
 * MDI name the icon registry resolves or as a raw SVG path; a provider
 * without one keeps its initial.
 */

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() } }))
jest.mock('@nextcloud/dialogs', () => ({ showSuccess: jest.fn(), showError: jest.fn() }))
jest.mock('@nextcloud/router', () => ({ generateUrl: jest.fn((url) => url) }))
jest.mock('@nextcloud/l10n', () => ({
	translate: jest.fn((app, text, params = {}) => text.replace(/\{(\w+)\}/g, (_, k) => params[k] ?? `{${k}}`)),
}))

const { shallowMount } = require('@vue/test-utils')
const axios = require('@nextcloud/axios').default
const CnCredentials = require('../../src/components/CnCredentials/CnCredentials.vue').default

const PATH = 'M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2Z'

function mountPane(propsData = {}) {
	return shallowMount(CnCredentials, { propsData: { appId: 'buildiq', appName: 'Buildiq', ...propsData } })
}

describe('CnCredentials provider icons', () => {
	beforeEach(() => {
		jest.clearAllMocks()
		axios.get.mockResolvedValue({ data: { results: [] } })
		global.window.OC = { appswebroots: {} }
	})

	afterEach(() => {
		delete global.window.OC
	})

	it('draws an SVG path icon from the provider listing', () => {
		const w = mountPane()
		w.vm.providers = [{ identifier: 'mollie', title: 'Mollie', icon: PATH }]
		expect(w.vm.providerIconPath('mollie')).toBe(PATH)
		expect(w.vm.providerIconComponent('mollie')).toBe(null)
	})

	it('resolves an icon name through the icon registry, the app override first', () => {
		const w = mountPane({ providerMeta: { kvk: { icon: 'LockOutline' } } })
		w.vm.providers = [{ identifier: 'kvk', title: 'KvK', icon: 'NoSuchIconAnywhere' }]
		expect(w.vm.providerIconComponent('kvk')).toBeTruthy()
		expect(w.vm.providerIconPath('kvk')).toBe('')
	})

	it('keeps the initial for a provider without an icon, or with one nothing resolves', () => {
		const w = mountPane()
		w.vm.providers = [{ identifier: 'ccv', title: 'CCV' }, { identifier: 'x', title: 'X', icon: 'NoSuchIconAnywhere' }]
		expect(w.vm.providerIconComponent('ccv')).toBe(null)
		expect(w.vm.providerIconPath('ccv')).toBe('')
		expect(w.vm.providerIconComponent('x')).toBe(null)
		expect(w.vm.providerInitial('ccv')).toBe('C')
	})

	it('draws the icon in the tile instead of the letter', async () => {
		const w = mountPane({ scope: 'personal', appCredentials: [{ provider: 'mollie' }] })
		w.vm.providers = [{ identifier: 'mollie', title: 'Mollie', icon: PATH }]
		await w.vm.$nextTick()
		const dot = w.find('.cn-credentials__tile-dot')
		expect(dot.find('svg path').attributes('d')).toBe(PATH)
		expect(dot.text()).toBe('')
	})
})
