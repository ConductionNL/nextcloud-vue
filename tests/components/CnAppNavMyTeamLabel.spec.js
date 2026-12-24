/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A menu label holding `{myTeam}` names the reader's team.
 *
 * @spec openspec/specs/layout-components/spec.md#requirement-a-menu-label-can-name-the-readers-team
 */
import { flushPromises, mount } from '@vue/test-utils'
import CnAppNav from '../../src/components/CnAppNav/CnAppNav.vue'
import { registerMyTeamNameSource } from '../../src/utils/myTeam.js'

jest.mock('@nextcloud/capabilities', () => ({
	getCapabilities: jest.fn(() => ({})),
}))

const DICTIONARY = { Cases: 'Zaken' }
const translate = (key) => DICTIONARY[key] ?? key

const menu = [
	{ id: 'team', type: 'caption', label: '{myTeam}', order: 1 },
	{ id: 'optional', label: 'Team[ {myTeam}]', route: 'Team', order: 2 },
	{ id: 'plain', label: 'Cases', route: 'Cases', order: 3 },
]

/**
 * @return {object} The mounted nav.
 */
function mountMenu() {
	return mount(CnAppNav, {
		global: {
			provide: { cnManifest: { version: '1.0.0', pages: [], menu }, cnTranslate: translate },
			mocks: { $route: { name: 'none', path: '/none', query: {}, params: {} } },
		},
	})
}

/**
 * @param {object} wrapper The mounted nav.
 * @param {string} testId The entry's data-testid.
 * @return {string|undefined} The label the entry was given.
 */
function nameOf(wrapper, testId) {
	const entry = wrapper.find(`[data-testid="${testId}"]`)
	expect(entry.exists()).toBe(true)
	return entry.attributes('name')
}

afterEach(() => registerMyTeamNameSource(null))

describe('CnAppNav {myTeam} in a label', () => {
	it('names the reader\'s team in a caption', async () => {
		registerMyTeamNameSource(() => Promise.resolve('Dienstverlening'))
		const wrapper = mountMenu()
		await flushPromises()
		expect(nameOf(wrapper, 'cn-nav-caption-team')).toBe('Dienstverlening')
		expect(nameOf(wrapper, 'cn-nav-entry-optional')).toBe('Team Dienstverlening')
	})

	it('leaves the bracketed part out without a team', async () => {
		registerMyTeamNameSource(() => Promise.resolve(null))
		const wrapper = mountMenu()
		await flushPromises()
		expect(nameOf(wrapper, 'cn-nav-entry-optional')).toBe('Team')
	})

	it('translates other labels as before', async () => {
		registerMyTeamNameSource(() => Promise.resolve('Dienstverlening'))
		const wrapper = mountMenu()
		await flushPromises()
		expect(nameOf(wrapper, 'cn-nav-entry-plain')).toBe('Zaken')
	})
})
