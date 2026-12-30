/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * CnAppRoot provides the app config the server provisions as `app_config`
 * initial state on `cnAppConfig`, so an index page resolves its
 * `@config.<key>` tokens without the app wrapping the page.
 */

import { mount } from '@vue/test-utils'
import { h, inject } from 'vue'

const provisioned = {}

jest.mock('@nextcloud/capabilities', () => ({ getCapabilities: jest.fn(() => ({})) }))
jest.mock('@nextcloud/initial-state', () => ({
	loadState: (app, key, fallback) => {
		const slot = `${app}/${key}`
		return slot in provisioned ? provisioned[slot] : fallback
	},
}))

const { __resetAppStatusCacheForTests } = require('../../src/composables/useAppStatus.js')
const CnAppRoot = require('../../src/components/CnAppRoot/CnAppRoot.vue').default

/**
 * Mount CnAppRoot with a child in its router view that reads `cnAppConfig`.
 *
 * @return {object} What the child injected.
 */
function injectedConfig() {
	let seen
	const Probe = {
		setup() {
			seen = inject('cnAppConfig', 'not provided')
			return () => h('div')
		},
	}
	const manifest = {
		version: '1.0.0',
		dependencies: [],
		menu: [{ id: 'home', label: 'Home', route: 'home' }],
		pages: [{ id: 'home', route: '/', type: 'index', title: 'Home' }],
	}
	mount({
		render: () => h(CnAppRoot, { manifest, appId: 'pipelinq', isLoading: false, translate: (k) => k, requiresApps: [] }),
	}, {
		global: {
			mocks: { $route: { name: 'home' } },
			stubs: { 'router-view': Probe, RouterView: Probe },
		},
	})
	return seen
}

describe('CnAppRoot and the provisioned app config', () => {
	beforeEach(() => {
		__resetAppStatusCacheForTests()
		global.OC = global.OC || {}
		global.OC.appswebroots = {}
	})

	afterEach(() => {
		for (const key of Object.keys(provisioned)) {
			delete provisioned[key]
		}
	})

	it('provides the app_config initial state of its own app', () => {
		provisioned['pipelinq/app_config'] = { defaultPipeline: '12', lead_stale_threshold_days: 14 }
		provisioned['other/app_config'] = { defaultPipeline: 'wrong' }
		expect(injectedConfig()).toStrictEqual({ defaultPipeline: '12', lead_stale_threshold_days: 14 })
	})

	it('provides an empty config when the server provisions none', () => {
		expect(injectedConfig()).toStrictEqual({})
	})

	it('provides an empty config for a value that is not a plain object', () => {
		provisioned['pipelinq/app_config'] = ['defaultPipeline']
		expect(injectedConfig()).toStrictEqual({})
	})
})
