// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

/*
 * CnObjectDataWidget — an extended (inlined) relation shows its name.
 *
 * A page that reads its object with `_extend[]=client` gets the client object
 * where the uuid would be. The widget used that object as the id: the name
 * read went to `.../[object Object]`, failed, cached the object as its own
 * label, and the field printed the client as JSON (pipelinq contact page).
 */

import { shallowMount, flushPromises } from '@vue/test-utils'
import axios from '@nextcloud/axios'
import CnObjectDataWidget from '../../src/components/CnObjectDataWidget/CnObjectDataWidget.vue'

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(() => Promise.reject(new Error('no read expected'))), put: jest.fn(), patch: jest.fn() },
}))

const schema = {
	properties: {
		name: { type: 'string', title: 'Name' },
		client: { type: 'string', format: 'uuid', $ref: 42, title: 'Client' },
	},
}

const client = {
	id: '4343e0c4-80c0-4539-a918-c7c3dd9623fa',
	name: 'Sportclub Zuiddrecht 1958',
	type: 'organization',
	'@self': { id: '4343e0c4-80c0-4539-a918-c7c3dd9623fa', name: 'Sportclub Zuiddrecht 1958' },
}

function mountWith(objectData) {
	return shallowMount(CnObjectDataWidget, {
		propsData: { schema, objectData },
		mocks: { t: (app, s) => s },
		provide: { cnObjectContext: { register: 'pipelinq', schema: 'contact' } },
	})
}

describe('CnObjectDataWidget — extended relation', () => {
	beforeEach(() => axios.get.mockClear())

	it('shows the inlined object\'s name, not the object', async () => {
		const w = mountWith({ name: 'Joke Smit', client })
		await flushPromises()
		expect(w.vm.displayValues.client).toBe('Sportclub Zuiddrecht 1958')
		expect(w.vm.isRelationPending({ key: 'client' })).toBe(false)
		expect(w.text()).not.toContain('"organization"')
	})

	it('reads nothing for an inlined object and keys its label by id', async () => {
		const w = mountWith({ name: 'Joke Smit', client })
		await flushPromises()
		expect(axios.get).not.toHaveBeenCalled()
		expect(w.vm.relatedLabels[client.id]).toBe('Sportclub Zuiddrecht 1958')
		expect(Object.keys(w.vm.relatedLabels)).not.toContain('[object Object]')
	})

	it('selects the inlined object by its id in the inline picker', async () => {
		const w = mountWith({ name: 'Joke Smit', client })
		await flushPromises()
		w.vm.editData = { client }
		expect(w.vm.relationSelectedOption({ key: 'client' })).toEqual({ id: client.id, label: 'Sportclub Zuiddrecht 1958' })
	})

	it('still reads a plain uuid relation by id', async () => {
		axios.get.mockImplementationOnce(() => Promise.resolve({ data: { name: 'Bakkerij De Graaf' } }))
		const w = mountWith({ name: 'Kees Bakker', client: 'uuid-1' })
		await flushPromises()
		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(w.vm.displayValues.client).toBe('Bakkerij De Graaf')
	})
})
