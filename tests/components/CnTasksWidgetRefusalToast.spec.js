/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A refused task verb toasts the app's own sentence (ADR-050 notice, then
 * message), not its machine code: dossiq's refused cancel answers 409 with
 * error 'cancel_refused' and a notice saying why.
 *
 * @spec openspec/specs/tasks-widget-cancel-url/spec.md#requirement-cancel-posts-to-the-app-route-when-one-is-set
 */
var mockRefetch = jest.fn(() => Promise.resolve())
var mockState = { data: null, loading: false, error: '' }
var mockPost = jest.fn(() => Promise.resolve({ data: {} }))

jest.mock('../../src/composables/useEndpointSource.js', () => {
	const { computed } = require('vue')
	return {
		useEndpointSource: () => ({
			data: computed(() => mockState.data),
			loading: computed(() => mockState.loading),
			error: computed(() => mockState.error),
			refetch: mockRefetch,
		}),
	}
})

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(() => Promise.resolve({ data: {} })), post: (...args) => mockPost(...args) },
}))

jest.mock('@nextcloud/auth', () => ({ __esModule: true, getCurrentUser: () => ({ uid: 'pieter' }) }))

import { showError } from '@nextcloud/dialogs'
import { flushPromises, mount } from '@vue/test-utils'

const CnTasksWidget = require('../../src/components/CnTasksWidget/CnTasksWidget.vue').default

const ROWS = [{ uuid: 'open-1', displayTitle: 'Documenten beoordelen', state: 'active', isTerminal: false, assignee: 'pieter' }]
const CONTENT = { variant: 'table', objectUuid: '@objectId', completeAny: true, cancel: true, cancelInline: true, cancelUrl: '/apps/dossiq/api/case-tasks/{id}/cancel' }

/**
 * Click Cancel on a row whose cancel is refused with the given body.
 *
 * @param {object} data The refusal's response body.
 * @return {Promise<void>}
 */
async function refuseWith(data) {
	mockPost.mockImplementationOnce(() => Promise.reject({ response: { status: 409, data } }))
	const w = mount(CnTasksWidget, {
		props: { content: CONTENT, objectId: 'case-1' },
		global: { stubs: { NcAvatar: true, NcActions: { template: '<div><slot /></div>' }, NcActionButton: { template: '<button @click="$emit(\'click\')"><slot /></button>' } } },
	})
	await w.find('[data-testid="cn-tasks-widget-cancel-open-1"]').trigger('click')
	await flushPromises()
}

beforeEach(() => {
	mockState.data = { results: ROWS, total: 1 }
	mockPost.mockClear()
	showError.mockClear()
})

describe('CnTasksWidget: a refused verb toasts the app\'s sentence', () => {
	it('shows the notice title and text, not the error code', async () => {
		await refuseWith({ error: 'cancel_refused', message: 'Annuleren geweigerd voor Documenten beoordelen:', notice: { title: 'Annuleren geweigerd voor Documenten beoordelen:', text: 'de stap is al afgerond' } })
		expect(showError).toHaveBeenCalledWith('Annuleren geweigerd voor Documenten beoordelen: de stap is al afgerond')
	})

	it('falls back to message when there is no notice', async () => {
		await refuseWith({ error: 'cancel_refused', message: 'Annuleren geweigerd' })
		expect(showError).toHaveBeenCalledWith('Annuleren geweigerd')
	})

	it('shows error only when nothing readable came back', async () => {
		await refuseWith({ error: 'Task is not yours' })
		expect(showError).toHaveBeenCalledWith('Task is not yours')
	})

	it('shows the generic sentence for an empty body', async () => {
		await refuseWith({})
		expect(showError).toHaveBeenCalledWith('The task action was refused')
	})
})
