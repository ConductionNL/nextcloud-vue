/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnFactsWidget: a list fact writes each entry from `itemTemplate`
 * (organisation-page-template).
 */
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn() },
}))

jest.mock('@nextcloud/router', () => ({
	__esModule: true,
	generateUrl: (url) => `/index.php${url}`,
}))

import { mount } from '@vue/test-utils'

const CnFactsWidget = require('../../src/components/CnFactsWidget/CnFactsWidget.vue').default

/**
 * Mount the facts over an object.
 *
 * @param {object} objectData The object.
 * @param {Array<object>} fields The fields.
 * @return {object} The wrapper.
 */
function mountFacts(objectData, fields) {
	return mount(CnFactsWidget, {
		propsData: { objectData, content: { fields } },
		provide: { cnTranslate: (key) => key },
		stubs: { NcLoadingIcon: true },
	})
}

describe('CnFactsWidget itemTemplate', () => {
	const company = {
		activityCodes: [
			{ code: '81301', description: 'Hoveniers', main: true },
			{ code: '43999', description: 'Gespecialiseerde bouw' },
		],
	}

	it('writes every entry of a list from the template', () => {
		const w = mountFacts(company, [{ path: 'activityCodes', label: 'Activities', itemTemplate: '{code} {description}' }])
		expect(w.find('.cn-facts-widget__row dd').text()).toBe('81301 Hoveniers, 43999 Gespecialiseerde bouw')
	})

	it('still reads one field of each entry with itemPath', () => {
		const w = mountFacts(company, [{ path: 'activityCodes', label: 'Codes', itemPath: 'code' }])
		expect(w.find('.cn-facts-widget__row dd').text()).toBe('81301, 43999')
	})
})
