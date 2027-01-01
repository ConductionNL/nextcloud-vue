/**
 * A public form page (`public: true`) inside a Nextcloud app: when the visitor
 * confirms, the call goes to the public endpoint with the route token as the
 * bearer credential, put there by the shell, not by the form.
 *
 * @spec openspec/changes/public-and-chromeless-pages/specs/app-root/spec.md
 */

var mockSent = []
var mockRequestInterceptors = []

jest.mock('@nextcloud/axios', () => {
	const run = (config) => mockRequestInterceptors.filter(Boolean).reduce((c, fn) => fn(c), config)
	return {
		__esModule: true,
		default: {
			interceptors: {
				request: {
					use: (fn) => mockRequestInterceptors.push(fn) - 1,
					eject: (id) => { mockRequestInterceptors[id] = null },
				},
				response: { use: () => 0, eject: () => {} },
			},
			post: (url, data, config = {}) => {
				mockSent.push({ url, config: run({ ...config, headers: { ...(config.headers || {}) } }) })
				return Promise.resolve({ data: {} })
			},
			get: () => Promise.resolve({ data: {} }),
		},
	}
})
jest.mock('@nextcloud/capabilities', () => ({ getCapabilities: jest.fn(() => ({})) }))

import { mount } from '@vue/test-utils'
import { h } from 'vue'
import CnFormPage from '@/components/CnFormPage/CnFormPage.vue'

const CnAppRoot = require('../../src/components/CnAppRoot/CnAppRoot.vue').default

/**
 * Mount the shell on the routed page and a form page beside it.
 *
 * @param {object} page Extra keys for the routed page.
 * @return {{root: object, form: object}} The two wrappers.
 */
function mountShellAndForm(page) {
	const manifest = {
		id: 'testapp',
		name: 'Test App',
		menu: [],
		pages: [{ id: 'Confirm', type: 'form', route: '/public/booking/:token', ...page }],
	}
	const mocks = { $route: { name: 'Confirm', params: { token: 'secret-token' } }, $router: { push: jest.fn() } }
	const root = mount({
		render() {
			return h(CnAppRoot, { manifest, appId: 'testapp', translate: (k) => k, requiresApps: [] })
		},
	}, { mocks, stubs: { 'router-view': { template: '<div />' } } })
	const form = mount(CnFormPage, {
		propsData: { fields: [{ key: 'answer', type: 'string', label: 'Answer' }], submitEndpoint: '/apps/testapp/api/public/booking/accept' },
		stubs: { CnPageHeader: true, NcLoadingIcon: true },
		mocks,
		provide: { cnCustomComponents: {} },
	})
	return { root, form }
}

beforeEach(() => {
	mockSent = []
	mockRequestInterceptors = []
})

describe('a public form page', () => {
	it('sends the confirm call to the public endpoint with the token as bearer', async () => {
		const { root, form } = mountShellAndForm({ public: true })

		await form.vm.submit()

		expect(mockSent).toHaveLength(1)
		expect(mockSent[0].url).toBe('/apps/testapp/api/public/booking/accept')
		expect(mockSent[0].url).not.toContain('secret-token')
		expect(mockSent[0].config.headers.Authorization).toBe('Bearer secret-token')
		root.unmount()
	})

	it('sends no bearer from a form page that is not public', async () => {
		const { root, form } = mountShellAndForm({})

		await form.vm.submit()

		expect(mockSent[0].config.headers.Authorization).toBeUndefined()
		root.unmount()
	})
})
