/**
 * Tests for CnCredentials — the credential pane's three claims about text and
 * links: the GitHub help says what a token must be able to do, an app may
 * override that help, the vault link points at the vault app this instance
 * actually runs, and a manifest reason reaches the reader translated.
 *
 * Each test was watched failing against the code before the fix:
 *  - the GitHub help read "read-only access", so a token made from it could
 *    not publish (main now defers to the app's own listed permissions);
 *  - PROVIDER_META was read directly, so `providerMeta` changed nothing;
 *  - the vault link was a hardcoded /apps/doriath, a 404 on every instance
 *    running the app under its new id;
 *  - the reason was interpolated raw, so a Dutch reader read English.
 */

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() } }))
jest.mock('@nextcloud/dialogs', () => ({ showSuccess: jest.fn(), showError: jest.fn() }))
jest.mock('@nextcloud/router', () => ({ generateUrl: jest.fn((url) => url) }))
jest.mock('@nextcloud/l10n', () => ({
	translate: jest.fn((app, text, params = {}) => text.replace(/\{(\w+)\}/g, (_, k) => params[k] ?? `{${k}}`)),
}))

const { shallowMount } = require('@vue/test-utils')
const axios = require('@nextcloud/axios').default
const { translate } = require('@nextcloud/l10n')
const CnCredentials = require('../../src/components/CnCredentials/CnCredentials.vue').default

function mountPane(propsData = {}) {
	return shallowMount(CnCredentials, {
		propsData: { appId: 'buildiq', appName: 'Buildiq', ...propsData },
	})
}

describe('CnCredentials', () => {
	beforeEach(() => {
		jest.clearAllMocks()
		axios.get.mockResolvedValue({ data: { results: [] } })
		global.window.OC = { appswebroots: {} }
	})

	afterEach(() => {
		delete global.window.OC
	})

	it('does not tell the reader a GitHub token only needs read access', () => {
		const wrapper = mountPane()
		wrapper.vm.form.provider = 'github'

		const help = wrapper.vm.activeMeta.setupHelp
		expect(help).toContain('permissions listed above')
		expect(help).not.toContain('read-only access to the repositories')
	})

	it('lets an app override the provider help it needs', () => {
		const wrapper = mountPane({
			providerMeta: { github: { setupHelp: 'Give the token Contents read and write.' } },
		})
		wrapper.vm.form.provider = 'github'

		expect(wrapper.vm.activeMeta.setupHelp).toBe('Give the token Contents read and write.')
		// Keys the app did not override keep the catalogue value.
		expect(wrapper.vm.activeMeta.secretLabel).toBe('Personal access token')
	})

	it('links to the vault app this instance runs', () => {
		global.window.OC = { appswebroots: { keepiq: '/custom_apps/keepiq' } }
		const wrapper = mountPane()

		expect(wrapper.vm.resolvedVaultUrl).toBe('/apps/keepiq')
	})

	it('links to the older vault app id when that is the one installed', () => {
		global.window.OC = { appswebroots: { doriath: '/custom_apps/doriath' } }
		const wrapper = mountPane()

		expect(wrapper.vm.resolvedVaultUrl).toBe('/apps/doriath')
	})

	it('offers no vault link when no vault app is installed', () => {
		const wrapper = mountPane()

		expect(wrapper.vm.resolvedVaultUrl).toBe('')
	})

	it('keeps an explicit vaultUrl and an explicit empty one', () => {
		global.window.OC = { appswebroots: { keepiq: '/custom_apps/keepiq' } }

		expect(mountPane({ vaultUrl: '/apps/elsewhere' }).vm.resolvedVaultUrl).toBe('/apps/elsewhere')
		expect(mountPane({ vaultUrl: '' }).vm.resolvedVaultUrl).toBe('')
	})

	it('says a credential is held in an outside vault, with its path and last read time', async () => {
		axios.get.mockResolvedValue({
			data: {
				results: [{
					id: 'c1',
					name: 'Registry token',
					provider: 'github',
					allowedApps: ['buildiq'],
					custody: 'outside',
					vaultRef: { connection: 'bao', path: 'kv/data/registry' },
					lastReadAt: '2026-12-05T10:00:00Z',
				}],
			},
		})
		const wrapper = mountPane()
		await new Promise((resolve) => setTimeout(resolve, 0))

		const custody = wrapper.find('[data-testid="credential-custody"]')
		expect(custody.exists()).toBe(true)
		expect(custody.text()).toContain('Held in an outside vault')
		expect(custody.text()).toContain('Path: kv/data/registry')
		expect(custody.text()).toContain('Last read ' + new Date('2026-12-05T10:00:00Z').toLocaleString())
	})

	it('says an outside credential was not read yet, and shows nothing for a stored one', async () => {
		axios.get.mockResolvedValue({
			data: {
				results: [
					{ id: 'c1', name: 'Outside', provider: 'github', custody: 'outside', vaultRef: { path: 'kv/x' } },
					{ id: 'c2', name: 'Stored', provider: 'github' },
				],
			},
		})
		const wrapper = mountPane()
		await new Promise((resolve) => setTimeout(resolve, 0))

		const rows = wrapper.findAll('[data-testid="credential-custody"]')
		expect(rows.length).toBe(1)
		expect(rows.at(0).text()).toContain('Not read yet')
	})

	it('lets a personal wallet outside any app choose which apps may use a credential (openregister#4517)', async () => {
		axios.get.mockResolvedValue({ data: { results: [{ id: 'c1', name: 'GitHub', provider: 'github', allowedApps: [] }] } })
		const wrapper = mountPane({ appId: '', appName: '' })
		await new Promise((resolve) => setTimeout(resolve, 0))

		expect(wrapper.vm.picksApps).toBe(true)
		expect(wrapper.find('.cn-credentials__item-apps').exists()).toBe(true)
		expect(wrapper.find('.cn-credentials__item-toggle').exists()).toBe(false)

		axios.put.mockResolvedValue({ data: {} })
		await wrapper.vm.onAllowedAppsChange(wrapper.vm.credentials[0], ['openconnector'])
		expect(axios.put).toHaveBeenCalledWith('/apps/openregister/api/credentials/c1', { allowedApps: ['openconnector'] })
	})

	it('sends the chosen apps when a personal wallet outside any app creates a credential', async () => {
		const wrapper = mountPane({ appId: '', appName: '' })
		await new Promise((resolve) => setTimeout(resolve, 0))
		axios.post.mockResolvedValue({ data: {} })

		wrapper.vm.form = { name: 'github-publiccode', provider: 'github', secret: 'token', allowedApps: ['openconnector'] }
		await wrapper.vm.onCreate()

		const body = axios.post.mock.calls[0][1]
		expect(body.allowedApps).toEqual(['openconnector'])
		expect(body.scope).toBeUndefined()
	})

	it('keeps the this-app switch, and grants that app on create, inside an app', async () => {
		axios.get.mockResolvedValue({ data: { results: [{ id: 'c1', name: 'GitHub', provider: 'github', allowedApps: [] }] } })
		const wrapper = mountPane()
		await new Promise((resolve) => setTimeout(resolve, 0))

		expect(wrapper.vm.picksApps).toBe(false)
		expect(wrapper.find('.cn-credentials__item-toggle').exists()).toBe(true)
		expect(wrapper.find('.cn-credentials__item-apps').exists()).toBe(false)

		axios.post.mockResolvedValue({ data: {} })
		wrapper.vm.form = { name: 'gh', provider: 'github', secret: 'token', allowedApps: ['other'] }
		await wrapper.vm.onCreate()
		expect(axios.post.mock.calls[0][1].allowedApps).toEqual(['buildiq'])
	})

	it('translates a manifest reason in the consuming app bundle', () => {
		translate.mockImplementation((app, text) => (
			app === 'buildiq' && text === 'Publish your app to GitHub'
				? 'Publiceer je app op GitHub'
				: text
		))
		const wrapper = mountPane({
			appCredentials: [{ provider: 'github', reason: 'Publish your app to GitHub' }],
		})

		expect(wrapper.vm.reasonText('Publish your app to GitHub')).toBe('Publiceer je app op GitHub')
		expect(wrapper.vm.reasonText('')).toBe('')
	})
	it('shows the reason and the apps when a delete is refused because the credential is in use', () => {
		const wrapper = mountPane()
		const refusal = wrapper.vm.deleteRefusal({
			response: {
				status: 409,
				data: { message: 'Still in use.', references: [{ app: 'hermiq', location: 'config:a' }, { app: 'hermiq', location: 'config:b' }, { app: 'dossiq' }] },
			},
		})

		expect(refusal).toBe('Still in use. (hermiq, dossiq)')
	})

	it('keeps the generic message for any other failed delete', () => {
		const wrapper = mountPane()

		expect(wrapper.vm.deleteRefusal({ response: { status: 500, data: { message: 'boom' } } })).toBeNull()
		expect(wrapper.vm.deleteRefusal(new Error('network'))).toBeNull()
	})
})
