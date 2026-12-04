/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The record's primary act (`primaryActionFrom`) beside a "what now" card:
 * the card keeps the stage's own action and the record's act closes the header
 * row, as the boards draw both (DqKlachten, DqSubsidie, DqAanbesteding).
 * Without a card the record's act stays the page's primary button.
 *
 * @spec openspec/changes/record-primary-beside-the-next-step-card/specs/detail-page/spec.md#requirement-the-records-primary-stays-in-the-header-beside-a-next-step-card
 */
import { flushPromises, shallowMount } from '@vue/test-utils'

const mockFetchJson = jest.fn()
jest.mock('../../src/utils/cnFetch.js', () => {
	const actual = jest.requireActual('../../src/utils/cnFetch.js')
	return { ...actual, cnFetchJson: (...a) => mockFetchJson(...a) }
})

import CnDetailPage from '../../src/components/CnDetailPage/CnDetailPage.vue'

const CASE_TYPES = {
	'ct-complaint': { id: 'ct-complaint', headerActions: ['schedule-hearing'], primaryAction: 'record-finding' },
	'ct-takes-on': { id: 'ct-takes-on', primaryAction: 'take-on' },
}

const HEADER_ACTIONS = [
	{ id: 'schedule-hearing', type: 'open-modal', label: 'Schedule hearing', target: 'HearingDialog' },
	{ id: 'record-finding', type: 'open-modal', label: 'Record finding', target: 'FindingDialog' },
	{ id: 'take-on', type: 'open-modal', label: 'Take on', target: 'TakeOnDialog' },
]

const NEXT_STEP = {
	stages: {
		new: { title: 'What now? Step 3: hearing', checklist: [{ label: 'Record the minutes', doneField: 'minutesAt' }] },
	},
}

/**
 * @param {string} caseType The case type id on the record.
 * @param {boolean} withCard Whether the page declares a "what now" card.
 * @return {object} The page.
 */
function mountPage(caseType, withCard = true) {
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
			quickActionsFrom: ['@context.caseType.headerActions'],
			primaryActionFrom: '@context.caseType.primaryAction',
			primaryActionByStage: { new: 'take-on' },
			...(withCard ? { nextStep: NEXT_STEP } : {}),
			visibilityContext: { caseType: { field: 'caseType', register: 'dossiq', schema: 'caseType' } },
		},
		global: {
			mocks: { t: (_a, s) => s, $route: { params: {}, query: {}, name: 'case' }, $router: { push: jest.fn(), replace: jest.fn() } },
		},
	})
}

const visible = (ids) => ids.map((id) => ({ id, label: HEADER_ACTIONS.find((a) => a.id === id).label, run: jest.fn() }))

/**
 * Mount, then let CnActionButtons' menu list the given actions.
 *
 * @param {string} caseType The case type id.
 * @param {Array<string>} shown The ids whose visibleWhen shows them.
 * @param {boolean} withCard Whether the page has a card.
 * @return {Promise<object>} The page.
 */
async function pageWith(caseType, shown, withCard = true) {
	const w = mountPage(caseType, withCard)
	await flushPromises()
	w.vm.menuHeaderActions = visible(shown)
	await flushPromises()
	return w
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

describe('CnDetailPage: the record primary beside a "what now" card', () => {
	it('keeps the stage action in the card and closes the header row with the record act', async () => {
		const w = await pageWith('ct-complaint', HEADER_ACTIONS.map((a) => a.id))

		expect(w.vm.showsNextStepCard).toBe(true)
		expect(w.vm.stagePrimary.id).toBe('take-on')
		expect(w.vm.effectivePrimaryLabel).toBe('Take on')
		expect(w.vm.headerRecordPrimaryEntry.id).toBe('record-finding')
		const button = w.find('[data-testid="cn-detail-page-record-primary"]')
		expect(button.exists()).toBe(true)
		expect(button.text()).toBe('Record finding')
	})

	it('draws the record act once: not a quick action, not in the Actions menu', async () => {
		const w = await pageWith('ct-complaint', HEADER_ACTIONS.map((a) => a.id))

		expect(w.vm.pinnedQuickActions.map((entry) => entry.id)).toEqual(['schedule-hearing'])
		const inMenu = w.vm.headerMenuEntries.map((entry) => entry.id)
		expect(inMenu).not.toContain('record-finding')
		expect(inMenu).not.toContain('take-on')
	})

	it('runs the act and tells the host when the header button is pressed', async () => {
		const w = await pageWith('ct-complaint', HEADER_ACTIONS.map((a) => a.id))
		const entry = w.vm.headerRecordPrimaryEntry

		w.vm.onRecordPrimaryClick()

		expect(entry.run).toHaveBeenCalledTimes(1)
		expect(w.emitted('primary-action')[0][0].id).toBe('record-finding')
	})

	it('leaves the record act as the page primary button without a card', async () => {
		const w = await pageWith('ct-complaint', HEADER_ACTIONS.map((a) => a.id), false)

		expect(w.vm.showsNextStepCard).toBe(false)
		expect(w.vm.stagePrimary.id).toBe('record-finding')
		expect(w.vm.headerRecordPrimaryEntry).toBeNull()
		expect(w.find('[data-testid="cn-detail-page-record-primary"]').exists()).toBe(false)
	})

	it('draws nothing extra while the record act is hidden by its own visibleWhen', async () => {
		const w = await pageWith('ct-complaint', ['schedule-hearing', 'take-on'])

		expect(w.vm.headerRecordPrimaryEntry).toBeNull()
		expect(w.vm.stagePrimary.id).toBe('take-on')
	})

	it('a greyed record act says why, and an open one carries no title', async () => {
		const w = await pageWith('ct-complaint', HEADER_ACTIONS.map((a) => a.id))
		w.vm.menuHeaderActions = w.vm.menuHeaderActions.map((entry) => (entry.id === 'record-finding'
			? { ...entry, disabled: true, disabledReason: 'Claim this case first: only its handler acts on it.' }
			: entry))
		await flushPromises()

		const button = w.find('[data-testid="cn-detail-page-record-primary"]')
		expect(button.attributes('disabled')).toBeDefined()
		expect(button.attributes('title')).toBe('Claim this case first: only its handler acts on it.')

		const open = await pageWith('ct-complaint', HEADER_ACTIONS.map((a) => a.id))
		expect(open.find('[data-testid="cn-detail-page-record-primary"]').attributes('title')).toBeUndefined()
	})

	it('draws the act once when the stage names the same act', async () => {
		const w = await pageWith('ct-takes-on', HEADER_ACTIONS.map((a) => a.id))

		expect(w.vm.stagePrimary.id).toBe('take-on')
		expect(w.vm.headerRecordPrimaryEntry).toBeNull()
	})
})
