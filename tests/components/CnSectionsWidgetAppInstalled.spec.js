/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A section whose widget needs an app that is not installed is left out, so
 * an integration leaf of a missing app does not say "not available" under
 * the record's own data (Zuiddrecht: "Decidiq niet beschikbaar" under the
 * decision dossiq recorded itself).
 *
 * @spec openspec/changes/sections-child-visible-when/specs/sections-child-visible-when/spec.md#requirement-a-section-whose-widget-needs-a-missing-app-is-not-drawn
 */
import { mount } from '@vue/test-utils'
import CnSectionsWidget from '../../src/components/CnSectionsWidget/CnSectionsWidget.vue'
import { __resetAppInstalledCacheForTests } from '../../src/utils/appInstalled.js'

const WIDGETS = [
	{ id: 'recorded', type: 'object-list', content: {} },
	{ id: 'decidiq', type: 'integration', integrationId: 'decidesk-decisions', visibleWhen: { appInstalled: 'decidiq' } },
]

function keys(objectData) {
	const wrapper = mount(CnSectionsWidget, {
		props: {
			content: { sections: [{ title: 'Decision', widgetId: 'recorded' }, { title: 'Decisions', widgetId: 'decidiq' }] },
			availableWidgets: WIDGETS,
			objectData,
		},
		global: { stubs: { CnDetailWidgetHost: { props: ['widget'], template: '<p>{{ widget.id }}</p>' } } },
	})
	return wrapper.findAll('section').map((s) => s.attributes('data-testid'))
}

describe('CnSectionsWidget appInstalled', () => {
	const original = globalThis.OC

	afterEach(() => {
		globalThis.OC = original
		__resetAppInstalledCacheForTests()
	})

	it('leaves out the section of an app that is not installed, with and without a record', () => {
		globalThis.OC = { appswebroots: { dossiq: '/apps/dossiq' } }
		__resetAppInstalledCacheForTests()

		expect(keys({ id: 'case-1' })).toEqual(['cn-section-recorded'])
		expect(keys(null)).toEqual(['cn-section-recorded'])
	})

	it('draws the section when the app is there', () => {
		globalThis.OC = { appswebroots: { dossiq: '/apps/dossiq', decidiq: '/apps/decidiq' } }
		__resetAppInstalledCacheForTests()

		expect(keys({ id: 'case-1' })).toEqual(['cn-section-recorded', 'cn-section-decidiq'])
	})
})
