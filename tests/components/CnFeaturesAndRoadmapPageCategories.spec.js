/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * How the manifest page resolves the feature categories: the manifest
 * `config.categories`, then the `features_roadmap_categories` initial state the
 * server provisions, then an empty object (ungrouped).
 */

import { mount } from '@vue/test-utils'
import CnFeaturesAndRoadmapPage from '../../src/components/CnFeaturesAndRoadmapPage/CnFeaturesAndRoadmapPage.vue'

const provisioned = {}

jest.mock('@nextcloud/initial-state', () => ({
	loadState: (app, key, fallback) => (key in provisioned ? provisioned[key] : fallback),
}))

const stubs = {
	CnFeaturesAndRoadmapView: {
		name: 'CnFeaturesAndRoadmapView',
		props: ['categories'],
		template: '<div class="view" />',
	},
}

/**
 * Mount the page and read the categories it handed the view.
 *
 * @param {object} [propsData] Props for the page.
 * @return {object} The `categories` the view received.
 */
function handedToView(propsData = {}) {
	const wrapper = mount(CnFeaturesAndRoadmapPage, {
		stubs,
		propsData: { appId: 'pipelinq', ...propsData },
	})
	return wrapper.findComponent({ name: 'CnFeaturesAndRoadmapView' }).props('categories')
}

describe('CnFeaturesAndRoadmapPage and the feature categories', () => {
	afterEach(() => {
		for (const key of Object.keys(provisioned)) {
			delete provisioned[key]
		}
	})

	it('hands the view an empty object when nothing sets categories', () => {
		expect(handedToView()).toStrictEqual({})
	})

	it('reads the categories from the provisioned initial state', () => {
		provisioned.features_roadmap_categories = { sales: 'Sales', service: 'Service' }
		expect(handedToView()).toStrictEqual({ sales: 'Sales', service: 'Service' })
	})

	it('lets the manifest config win over the provisioned state', () => {
		provisioned.features_roadmap_categories = { sales: 'Sales' }
		expect(handedToView({ categories: { crm: 'CRM' } })).toStrictEqual({ crm: 'CRM' })
	})

	it('ignores a provisioned value that is not a plain object', () => {
		provisioned.features_roadmap_categories = ['sales']
		expect(handedToView()).toStrictEqual({})
	})
})
