/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A record declares its transition actions: `transitionActionsFrom` reads a
 * list off the record (a case type's `transitionActions`) and adds each entry
 * as a header action of type `transition`, which `quickActionsFrom` and
 * `primaryActionFrom` can then name. Nothing else the data says becomes an
 * action, and an id the page declares keeps the page's action.
 *
 * @spec openspec/changes/transition-header-action/specs/transition-header-action/spec.md#requirement-a-record-can-declare-its-transition-actions
 */
import { flushPromises, shallowMount } from '@vue/test-utils'

const mockFetchJson = jest.fn()
jest.mock('../../src/utils/cnFetch.js', () => {
	const actual = jest.requireActual('../../src/utils/cnFetch.js')
	return { ...actual, cnFetchJson: (...a) => mockFetchJson(...a) }
})

import CnDetailPage from '../../src/components/CnDetailPage/CnDetailPage.vue'
import { validateManifestV2 } from '../../src/utils/validateManifest.js'

const CASE_TYPES = {
	'ct-kvk': {
		id: 'ct-kvk',
		headerActions: ['ask-more', 'refuse'],
		primaryAction: 'confirm',
		transitionActions: [
			{ id: 'ask-more', label: 'Aanvulling vragen', to: 'waiting', reason: true },
			{ id: 'refuse', label: 'Weigeren', to: 'refused', reason: { required: true }, variant: 'error-outline' },
			{ id: 'confirm', label: 'Inschrijving bevestigen', transition: 'register', icon: 'Check', variant: '' },
			{ id: 'message', label: 'Shadow', to: 'x' },
			{ id: 'no-move', label: 'Nothing' },
			{ id: 'api', label: 'Sneaky', type: 'api-call', url: '/x', to: 'done' },
		],
	},
	'ct-plain': { id: 'ct-plain' },
}

const HEADER_ACTIONS = [
	{ id: 'message', type: 'open-modal', label: 'Message', target: 'MessageDialog' },
]

/**
 * @param {string} caseType The case type id on the record.
 * @return {object} The page.
 */
function mountPage(caseType) {
	return shallowMount(CnDetailPage, {
		props: {
			title: 'Case',
			register: 'dossiq',
			schema: 'case',
			objectId: 'case-1',
			objectStore: {
				objects: { 'dossiq-case': { 'case-1': { id: 'case-1', caseType, status: 'new' } } },
				schemas: {},
				objectTypeRegistry: {},
				registerObjectType: jest.fn(),
				fetchObject: jest.fn(async () => null),
				fetchSchema: jest.fn(async () => null),
			},
			headerActions: HEADER_ACTIONS,
			quickActions: ['message'],
			quickActionsFrom: '@context.caseType.headerActions',
			primaryActionFrom: '@context.caseType.primaryAction',
			transitionActionsFrom: '@context.caseType.transitionActions',
			visibilityContext: { caseType: { field: 'caseType', register: 'dossiq', schema: 'caseType' } },
		},
		global: {
			mocks: { t: (_a, s) => s, $route: { params: {}, query: {}, name: 'case' }, $router: { push: jest.fn(), replace: jest.fn() } },
		},
	})
}

beforeEach(() => {
	mockFetchJson.mockReset()
	mockFetchJson.mockImplementation(async (url) => {
		const row = CASE_TYPES[url.split('/').pop()]
		if (!row) {
			throw new Error('404')
		}
		return row
	})
})

describe('CnDetailPage: a record declares its transition actions', () => {
	it('adds the declared moves as transition header actions, and nothing else', async () => {
		const w = mountPage('ct-kvk')
		await flushPromises()
		expect(w.vm.recordTransitionActions).toEqual([
			{ id: 'ask-more', type: 'transition', label: 'Aanvulling vragen', to: 'waiting', reason: true },
			{ id: 'refuse', type: 'transition', label: 'Weigeren', to: 'refused', reason: { required: true }, variant: 'error-outline' },
			{ id: 'confirm', type: 'transition', label: 'Inschrijving bevestigen', transition: 'register', icon: 'Check' },
			{ id: 'api', type: 'transition', label: 'Sneaky', to: 'done' },
		])
		expect(w.vm.effectiveHeaderActions.find((action) => action.id === 'message').type).toBe('open-modal')
	})

	it('lets the case type pin them and name one as the primary button', async () => {
		const w = mountPage('ct-kvk')
		await flushPromises()
		expect(w.vm.pinnedQuickActions.map((entry) => entry.id)).toEqual(['ask-more', 'refuse'])
		expect(w.vm.recordPrimary).toEqual({ id: 'confirm', inline: null })
	})

	it('adds nothing for a record that declares none', async () => {
		const w = mountPage('ct-plain')
		await flushPromises()
		expect(w.vm.recordTransitionActions).toEqual([])
		expect(w.vm.pinnedQuickActions.map((entry) => entry.id)).toEqual(['message'])
	})

	it('is accepted by the manifest schema, as is a declared transition action', () => {
		const result = validateManifestV2({
			$schema: 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json',
			version: '2.0.0',
			menu: [],
			pages: [{
				id: 'Case',
				route: '/cases/:id',
				type: 'detail',
				title: 'Case',
				config: {
					register: 'r',
					schema: 's',
					transitionActionsFrom: '@context.caseType.transitionActions',
					headerActions: [{ id: 'close', type: 'transition', label: 'Close', to: 'closed', reason: { required: true } }],
				},
			}],
		})
		expect(result.errors).toEqual([])
	})
})
