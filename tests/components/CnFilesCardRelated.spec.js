/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnFilesCard `related`: the files of related records listed after the
 * object's own (an expense claim's receipt images).
 *
 * @spec openspec/changes/files-card-lists-related-records-files/specs/files-browser/spec.md
 */

import { shallowMount } from '@vue/test-utils'
import CnFilesCard from '../../src/components/CnFilesCard/CnFilesCard.vue'

/**
 * Answer each files read from a map of `schema/id` to rows; a missing key answers 500.
 *
 * @param {object} byRecord The rows per `schema/id`.
 */
function respond(byRecord) {
	global.fetch = jest.fn().mockImplementation(async (url) => {
		const match = String(url).match(/objects\/[^/]+\/([^/]+)\/([^/?]+)\/files/)
		const key = match ? `${match[1]}/${decodeURIComponent(match[2])}` : ''
		if (!(key in byRecord)) {
			return { ok: false, json: async () => ({}) }
		}
		return { ok: true, json: async () => ({ results: byRecord[key] }) }
	})
}

async function flush() {
	for (let i = 0; i < 4; i++) {
		await new Promise((resolve) => setTimeout(resolve, 0))
	}
}

async function mountCard(props = {}) {
	const wrapper = shallowMount(CnFilesCard, {
		propsData: { register: 'shillinq', schema: 'ExpenseClaimEntry', objectId: 'claim-1', maxDisplay: 10, ...props },
		stubs: { CnDetailCard: { template: '<div><slot /><slot name="footer" /></div>' }, CnFilePreview: true },
	})
	await flush()
	return wrapper
}

function names(wrapper) {
	return wrapper.findAll('.cn-files-card__open').map((button) => button.text())
}

describe('CnFilesCard related', () => {
	afterEach(() => {
		jest.restoreAllMocks()
		delete global.fetch
	})

	it('lists the related records\' files after the object\'s own', async () => {
		respond({
			'ExpenseClaimEntry/claim-1': [{ id: 1, name: 'claim.pdf' }],
			'Receipt/r1': [{ id: 11, name: 'receipt-1.png' }],
			'Receipt/r2': [{ id: 12, name: 'receipt-2.png' }],
		})
		const wrapper = await mountCard({ related: { schema: 'Receipt', ids: ['r1', 'r2'] } })
		expect(names(wrapper)).toEqual(['claim.pdf', 'receipt-1.png', 'receipt-2.png'])
		expect(global.fetch).toHaveBeenCalledTimes(3)
		wrapper.unmount()
	})

	it('lists a file once when two records answer it', async () => {
		respond({
			'ExpenseClaimEntry/claim-1': [{ id: 11, name: 'receipt-1.png' }],
			'Receipt/r1': [{ id: 11, name: 'receipt-1.png' }],
		})
		const wrapper = await mountCard({ related: { schema: 'Receipt', ids: ['r1', 'r1', ''] } })
		expect(names(wrapper)).toEqual(['receipt-1.png'])
		expect(global.fetch).toHaveBeenCalledTimes(2)
		wrapper.unmount()
	})

	it('takes a single id as well as a list', async () => {
		respond({ 'ExpenseClaimEntry/claim-1': [], 'Receipt/r1': [{ id: 11, name: 'receipt-1.png' }] })
		const wrapper = await mountCard({ related: { schema: 'Receipt', ids: 'r1' } })
		expect(names(wrapper)).toEqual(['receipt-1.png'])
		wrapper.unmount()
	})

	it('reads only the object when there are no related ids', async () => {
		respond({ 'ExpenseClaimEntry/claim-1': [{ id: 1, name: 'claim.pdf' }] })
		const wrapper = await mountCard({ related: { schema: 'Receipt', ids: [] } })
		expect(names(wrapper)).toEqual(['claim.pdf'])
		expect(global.fetch).toHaveBeenCalledTimes(1)
		wrapper.unmount()
	})

	it('keeps the other files when one related read fails', async () => {
		respond({ 'ExpenseClaimEntry/claim-1': [{ id: 1, name: 'claim.pdf' }], 'Receipt/r2': [{ id: 12, name: 'receipt-2.png' }] })
		jest.spyOn(console, 'error').mockImplementation(() => {})
		const wrapper = await mountCard({ related: { schema: 'Receipt', ids: ['r1', 'r2'] } })
		expect(names(wrapper)).toEqual(['claim.pdf', 'receipt-2.png'])
		wrapper.unmount()
	})

	it('opens a related file at the view path of its own record', async () => {
		respond({ 'ExpenseClaimEntry/claim-1': [], 'Receipt/r1': [{ id: 11, name: 'receipt-1.png' }] })
		const open = jest.spyOn(window, 'open').mockImplementation(() => null)
		const wrapper = await mountCard({
			related: { schema: 'Receipt', ids: ['r1'] },
			viewUrl: '/apps/shillinq/view/{schema}/{objectId}/{fileId}',
		})
		await wrapper.find('.cn-files-card__open').trigger('click')
		expect(open).toHaveBeenCalledWith(expect.stringMatching(/\/apps\/shillinq\/view\/Receipt\/r1\/11$/), '_blank', 'noopener,noreferrer')
		wrapper.unmount()
	})

	it('reads again when the related ids change', async () => {
		respond({ 'ExpenseClaimEntry/claim-1': [], 'Receipt/r1': [{ id: 11, name: 'receipt-1.png' }], 'Receipt/r2': [{ id: 12, name: 'receipt-2.png' }] })
		const wrapper = await mountCard({ related: { schema: 'Receipt', ids: ['r1'] } })
		await wrapper.setProps({ related: { schema: 'Receipt', ids: ['r1', 'r2'] } })
		await flush()
		expect(names(wrapper)).toEqual(['receipt-1.png', 'receipt-2.png'])
		wrapper.unmount()
	})
})
