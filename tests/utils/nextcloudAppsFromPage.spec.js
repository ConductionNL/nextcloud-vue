/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The navigation comes from the page's initial state on a signed-in page
 * (navigation-apps-from-the-page).
 */

jest.mock('@nextcloud/router', () => ({ __esModule: true, generateOcsUrl: (path) => `/ocs/v2.php/${path}` }))

const state = { apps: null }
jest.mock('@nextcloud/initial-state', () => ({
	__esModule: true,
	loadState: (app, key, fallback) => (app === 'core' && key === 'apps' && state.apps !== null ? state.apps : fallback),
}))

const { navigationApps, appDisplayNames, clearAppDisplayNames, pageNavigationEntries } = require('../../src/utils/nextcloudApps.js')

const PAGE = [
	{ id: 'files', app: 'files', name: 'Files', href: '/apps/files/', icon: '/apps/files/img/app.svg' },
	{ id: 'launchpad', app: 'launchpad', name: 'Launchpad', href: '/apps/launchpad/', icon: '' },
]
const OCS = [{ id: 'mail', app: 'mail', name: 'Mail', href: '/apps/mail/', icon: '' }]

let axios
beforeEach(() => {
	clearAppDisplayNames()
	state.apps = null
	document.body.id = ''
	axios = { get: jest.fn().mockResolvedValue({ data: { ocs: { data: OCS } } }) }
})

describe('navigation from the page', () => {
	it('reads the signed-in page\'s core/apps without a request', async () => {
		document.body.id = 'body-user'
		state.apps = PAGE
		await expect(navigationApps(axios)).resolves.toEqual([
			{ id: 'files', label: 'Files', href: '/apps/files/', icon: '/apps/files/img/app.svg' },
			{ id: 'launchpad', label: 'Launchpad', href: '/apps/launchpad/', icon: '' },
		])
		await expect(appDisplayNames(axios)).resolves.toEqual({ files: 'Files', launchpad: 'Launchpad' })
		expect(axios.get).not.toHaveBeenCalled()
	})

	it('reads OCS on a public page, whose core/apps holds only the current app', async () => {
		document.body.id = 'body-public'
		state.apps = [PAGE[1]]
		expect(pageNavigationEntries()).toBeNull()
		await expect(navigationApps(axios)).resolves.toEqual([{ id: 'mail', label: 'Mail', href: '/apps/mail/', icon: '' }])
		expect(axios.get).toHaveBeenCalledTimes(1)
	})

	it('reads OCS once when the signed-in page carries no navigation', async () => {
		document.body.id = 'body-user'
		state.apps = []
		await navigationApps(axios)
		await appDisplayNames(axios)
		expect(axios.get).toHaveBeenCalledTimes(1)
	})
})
