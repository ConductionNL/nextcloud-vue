/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A section's `visibleWhen` reads the records the detail page loads beside
 * the record (`@context.<name>`), as a tab's does: dossiq's Decisions tab
 * shows its decision-table advice only where the case type names a table.
 *
 * @spec openspec/specs/sections-child-visible-when/spec.md#requirement-a-section-on-a-detail-page-follows-its-widgets-condition
 */
import { mount } from '@vue/test-utils'
import CnSectionsWidget from '../../src/components/CnSectionsWidget/CnSectionsWidget.vue'

const WIDGETS = [
	{ id: 'decisions', type: 'banner', content: { text: 'A' } },
	{ id: 'advice', type: 'banner', visibleWhen: { field: '@context.caseType.adviceDecisionTable', op: 'notEmpty' }, content: { text: 'B' } },
	{ id: 'lhs', type: 'banner', visibleWhen: { field: '@context.caseType.category', op: 'in', value: ['Toezicht en handhaving'] }, content: { text: 'C' } },
]

function keys(provide) {
	const wrapper = mount(CnSectionsWidget, {
		props: {
			content: { sections: WIDGETS.map((w) => ({ title: w.id, widgetId: w.id })) },
			availableWidgets: WIDGETS,
			objectData: { id: '1', caseType: 'ct-1' },
		},
		global: {
			provide,
			stubs: { CnDetailWidgetHost: { props: ['widget'], template: '<p>{{ widget.id }}</p>' } },
		},
	})
	return wrapper.findAll('section').map((s) => s.attributes('data-testid'))
}

describe('CnSectionsWidget visibleWhen on @context', () => {
	it('keeps the sections whose condition on the case type holds', () => {
		const rows = { value: { caseType: { adviceDecisionTable: 'dossiq.lhs-intervention', category: 'Toezicht en handhaving' } } }
		expect(keys({ cnDetailVisibilityRows: rows })).toEqual(['cn-section-decisions', 'cn-section-advice', 'cn-section-lhs'])
	})

	it('drops the sections whose condition on the case type does not hold', () => {
		const rows = { value: { caseType: { adviceDecisionTable: null, category: 'Informatieverzoeken' } } }
		expect(keys({ cnDetailVisibilityRows: rows })).toEqual(['cn-section-decisions'])
	})

	it('reads the context as empty while the page is still loading it', () => {
		expect(keys({ cnDetailVisibilityRows: { value: null } })).toEqual(['cn-section-decisions'])
	})
})
