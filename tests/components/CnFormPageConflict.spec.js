/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/form-page-field-logic/specs/manifest-form-logic/spec.md#requirement-a-conflict-on-submit-can-be-overridden
 */
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn() },
}))

import axios from '@nextcloud/axios'
import { flush, mountForm } from '../support/formPageHarness.js'

const fields = [{ key: 'title', type: 'string', label: 'Title' }]
/**
 * A 409 answer as axios rejects it.
 *
 * @return {Error}
 */
function conflict() {
	return Object.assign(new Error('Request failed with status code 409'), {
		response: { status: 409, data: { message: 'Someone else changed this record.' } },
	})
}

describe('CnFormPage onConflict', () => {
	beforeEach(() => axios.post.mockReset())

	it('shows the conflict and resends with the override flag', async () => {
		axios.post.mockRejectedValueOnce(conflict()).mockResolvedValueOnce({ data: {} })
		const w = mountForm({ fields, submitHandler: '', submitEndpoint: '/api/things', onConflict: 'confirm-override', initialValue: { title: 'A' } })
		await w.find('form').trigger('submit')
		await flush()
		const note = w.get('[data-testid="cn-form-page-conflict"]')
		expect(note.text()).toContain('Someone else changed this record.')
		expect(w.emitted('conflict')).toHaveLength(1)
		expect(w.find('.cn-form-page__error').exists()).toBe(false)

		await w.get('[data-testid="cn-form-page-conflict-resend"]').trigger('click')
		await flush()
		expect(axios.post).toHaveBeenLastCalledWith('/api/things', { title: 'A', override: true })
		expect(w.find('[data-testid="cn-form-page-conflict"]').exists()).toBe(false)
		expect(w.emitted('submit')[0][0]).toEqual({ title: 'A' })
	})

	it('without onConflict a 409 is an ordinary error', async () => {
		axios.post.mockRejectedValueOnce(conflict())
		const w = mountForm({ fields, submitHandler: '', submitEndpoint: '/api/things', initialValue: { title: 'A' } })
		await w.find('form').trigger('submit')
		await flush()
		expect(w.find('[data-testid="cn-form-page-conflict"]').exists()).toBe(false)
		expect(w.get('.cn-form-page__error').text()).toContain('Someone else changed this record.')
	})

	it('the override key can be renamed', async () => {
		axios.post.mockRejectedValueOnce(conflict()).mockResolvedValueOnce({ data: {} })
		const w = mountForm({ fields, submitHandler: '', submitEndpoint: '/api/things', onConflict: 'confirm-override', conflictOverrideKey: 'force', initialValue: { title: 'A' } })
		await w.find('form').trigger('submit')
		await flush()
		await w.get('[data-testid="cn-form-page-conflict-resend"]').trigger('click')
		await flush()
		expect(axios.post).toHaveBeenLastCalledWith('/api/things', { title: 'A', force: true })
	})
})
