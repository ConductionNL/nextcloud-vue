/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnActionDialog opened from a record list's row (openregister#4048: release a
 * legal hold from the Archiving page's list): the row is the record and names
 * its id, and a DELETE act sends its reason as the request body.
 *
 * @spec openspec/specs/action-dialog/spec.md#requirement-each-act-posts-to-its-own-endpoint
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnActionDialog from '../../src/components/CnActionDialog/CnActionDialog.vue'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), delete: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: (p) => `/nc${p}`, generateOcsUrl: (p) => p }))
jest.mock('@nextcloud/event-bus', () => ({ emit: jest.fn(), subscribe: jest.fn(), unsubscribe: jest.fn() }))

const RELEASE = {
	title: 'Release legal hold',
	summary: { title: '{title}', meta: '{reason}' },
	reason: { label: 'Reason' },
	confirm: { label: 'Release', request: { method: 'DELETE', url: '/apps/openregister/api/v1/archival/legal-holds/@objectId' } },
	doneText: 'The legal hold is released.',
}

const ROW = { uuid: 'obj-7', title: 'Dossier Lindelaan', reason: 'Bezwaarprocedure' }

const stubs = {
	CnDialog: { template: '<div><slot /><slot name="actions" /></div>' },
	NcTextArea: { props: ['modelValue'], emits: ['update:modelValue'], template: '<textarea data-testid="reason" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />' },
	CnIcon: true,
}

describe('CnActionDialog opened from a list row', () => {
	beforeEach(() => {
		axios.get.mockReset()
		axios.post.mockReset()
		axios.delete.mockReset()
	})

	it('takes the row as its record and the row uuid as the record id', async () => {
		const w = mount(CnActionDialog, { props: { config: RELEASE, row: ROW }, global: { stubs } })
		await flushPromises()
		expect(w.find('[data-testid="cn-action-dialog-summary"]').text()).toContain('Dossier Lindelaan')
		await w.find('textarea').setValue('Procedure afgerond')
		axios.delete.mockResolvedValue({ data: {} })
		await w.find('[data-testid="cn-action-dialog-confirm"]').trigger('click')
		await flushPromises()
		expect(axios.delete).toHaveBeenCalledWith('/nc/apps/openregister/api/v1/archival/legal-holds/obj-7', { data: { reason: 'Procedure afgerond' } })
		expect(axios.post).not.toHaveBeenCalled()
		expect(w.find('[data-testid="cn-action-dialog-done"]').text()).toBe('The legal hold is released.')
	})

	it('falls back to the row id, and an objectId the opener gives still wins', async () => {
		axios.post.mockResolvedValue({ data: {} })
		const config = { ...RELEASE, confirm: { label: 'Go', request: { url: '/apps/x/api/@objectId/go' } } }
		const byId = mount(CnActionDialog, { props: { config, row: { id: 12, title: 'Twelve' } }, global: { stubs } })
		await byId.find('textarea').setValue('r')
		await byId.find('[data-testid="cn-action-dialog-confirm"]').trigger('click')
		await flushPromises()
		expect(axios.post).toHaveBeenLastCalledWith('/nc/apps/x/api/12/go', { reason: 'r' })
		const given = mount(CnActionDialog, { props: { config, row: ROW, objectId: 'given-1' }, global: { stubs } })
		await given.find('textarea').setValue('r')
		await given.find('[data-testid="cn-action-dialog-confirm"]').trigger('click')
		await flushPromises()
		expect(axios.post).toHaveBeenLastCalledWith('/nc/apps/x/api/given-1/go', { reason: 'r' })
	})
})
