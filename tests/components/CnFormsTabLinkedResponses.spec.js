/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnFormsTab counts the responses OpenRegister's FormLinkService nests under
 * their form (`submissions[]`), including a response linked without its form
 * (a synthetic parent with id null). The tab read only `submissionCount`,
 * which that endpoint never sends, so a linked response never showed.
 */
const { flushPromises, mount } = require('@vue/test-utils')
const CnFormsTab = require('../../src/integrations/builtin/forms/CnFormsTab.vue').default

const ROWS = [
	{ id: 7, formId: 3, formHash: 'abc', title: 'Intake', submissions: [{ id: 8, formId: 3, submissionId: 41 }, { id: 9, formId: 3, submissionId: 42 }] },
	{ id: null, formId: 5, title: null, synthetic: true, submissions: [{ id: 10, formId: 5, submissionId: 50 }] },
	{ id: 11, formId: 6, formHash: 'def', title: 'Survey', submissions: [] },
]

beforeEach(() => {
	global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve(ROWS) }))
})

afterEach(() => {
	delete global.fetch
})

describe('CnFormsTab linked responses', () => {
	it('counts the responses nested under each form, a synthetic parent included', async () => {
		const wrapper = mount(CnFormsTab, { props: { objectId: 'c1', register: 'dossiq', schema: 'case' } })
		await flushPromises()
		const forms = wrapper.vm.forms
		expect(forms.map((form) => wrapper.vm.submissionCount(form))).toEqual([2, 1, 0])
		expect(forms[1].id).toBe(5)
	})
})
