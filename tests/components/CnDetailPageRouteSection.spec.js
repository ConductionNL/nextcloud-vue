import { mount } from '@vue/test-utils'
/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnDetailPage opens on the widget `?section=` names, follows a second link to
 * the same record, and stops looking when the page is left.
 *
 * Refs ConductionNL/nextcloud-vue#3877
 */
import { reactive } from 'vue'
import CnDetailPage from '../../src/components/CnDetailPage/CnDetailPage.vue'
import * as pageSection from '../../src/utils/pageSection.js'

jest.mock('../../src/utils/pageSection.js', () => ({
	...jest.requireActual('../../src/utils/pageSection.js'),
	scrollToSection: jest.fn(),
}))

const props = {
	title: 'Publication',
	register: 'reg',
	schema: 'pub',
	objectId: 'id-1',
	objectStore: {
		objects: { 'reg-pub': { 'id-1': { name: 'Publication one' } } },
		schemas: {},
		objectTypeRegistry: {},
		registerObjectType: jest.fn(),
		fetchObject: jest.fn(async () => null),
		fetchSchema: jest.fn(async () => null),
	},
}

function mountAt(query) {
	const route = reactive({ query })
	const wrapper = mount(CnDetailPage, { propsData: props, global: { mocks: { $route: route } } })
	return { wrapper, route }
}

describe('CnDetailPage ?section= link', () => {
	let looks

	beforeEach(() => {
		looks = []
		pageSection.scrollToSection.mockReset()
		pageSection.scrollToSection.mockImplementation(() => {
			const look = Promise.resolve(true)
			look.cancel = jest.fn()
			looks.push(look)
			return look
		})
	})

	it('looks for the named section when it mounts', () => {
		mountAt({ section: 'pub-tables' })
		expect(pageSection.scrollToSection).toHaveBeenCalledTimes(1)
	})

	it('does nothing without a section', () => {
		mountAt({})
		expect(pageSection.scrollToSection).not.toHaveBeenCalled()
	})

	it('follows a second link to the same record and drops the earlier look', async () => {
		const { wrapper, route } = mountAt({ section: 'pub-tables' })
		route.query.section = 'pub-files'
		await wrapper.vm.$nextTick()
		expect(pageSection.scrollToSection).toHaveBeenCalledTimes(2)
		expect(looks[0].cancel).toHaveBeenCalledTimes(1)
		expect(looks[1].cancel).not.toHaveBeenCalled()
	})

	it('stops looking when the page is left', () => {
		const { wrapper } = mountAt({ section: 'pub-tables' })
		wrapper.unmount()
		expect(looks[0].cancel).toHaveBeenCalledTimes(1)
	})
})
