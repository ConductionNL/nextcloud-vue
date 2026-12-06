/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A people placement can leave out a new colleague's start label
 * (`showFields.starts: false`); board LpToday draws none, LpIntranet does.
 *
 * @spec openspec/changes/people-starts-label-optional/specs/people-widget/spec.md#requirement-a-people-placement-can-leave-out-the-start-label
 */
import { flushPromises, mount } from '@vue/test-utils'
import CnPeopleWidget from '@/components/CnPeopleWidget/CnPeopleWidget.vue'

jest.mock('@nextcloud/l10n', () => ({
	getLanguage: () => 'en',
	translate: (app, text, vars = {}) => text.replace(/\{(\w+)\}/g, (_, key) => (key in vars ? String(vars[key]) : `{${key}}`)),
}))

const answer = {
	configured: true,
	users: [
		{ id: 'yasmina', displayName: 'Yasmina El Amrani', role: 'Permits adviser', organisation: 'Permits team', startDate: '2026-10-15', starts: true },
	],
}

/**
 * Mount a New colleagues list over the answer and let it land.
 *
 * @param {object} content The extra widget content.
 * @return {Promise<object>} The wrapper.
 */
async function mountNew(content) {
	const source = { fetchPeople: jest.fn(), fetchNewPeople: jest.fn(() => Promise.resolve(answer)) }
	const w = mount(CnPeopleWidget, { props: { content: { selectionMode: 'new', layout: 'list', showSearch: false, ...content }, dataSource: source } })
	await flushPromises()
	return w
}

describe('CnPeopleWidget start label can be switched off', () => {
	it('leaves the start label out on its own line', async () => {
		const w = await mountNew({ showFields: { role: true, organisation: true, starts: false } })
		const row = w.find('.cn-people-widget__item')
		expect(row.text()).toContain('Permits adviser')
		expect(row.find('[data-testid="cn-people-starts"]').exists()).toBe(false)
		expect(row.text()).not.toContain('Starts')
	})

	it('leaves the start label out of the joined line', async () => {
		const w = await mountNew({ fieldsOnOneLine: true, showFields: { role: true, organisation: true, starts: false } })
		expect(w.find('[data-testid="cn-people-one-line"]').text()).toBe('Permits adviser · Permits team')
	})

	it('keeps the start label when showFields does not mention it', async () => {
		const w = await mountNew({ fieldsOnOneLine: true, showFields: { role: true, organisation: true } })
		expect(w.find('[data-testid="cn-people-one-line"]').text()).toBe('Permits adviser · Permits team · Starts Thursday')
	})

	it('keeps the start label without showFields', async () => {
		const w = await mountNew({})
		expect(w.find('[data-testid="cn-people-starts"]').text()).toBe('Starts Thursday')
	})
})
