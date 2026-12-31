/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A manifest `data` widget whose content sets `showExtendsFormFields` gets
 * the fields its schema's `x-openregister-extends-form` declarations add.
 *
 * The data widget grew the prop (dossiq#10404), and dossiq's case page set it
 * in the widget's content, but the host that mounts a manifest `data` widget
 * passed every other content key and not this one. So the case page asked for
 * the case type's fields and the widget never heard it: no definitions were
 * loaded and no rows were drawn.
 */

import { mount } from '@vue/test-utils'
import CnDetailWidgetHost from '../../src/components/CnDetailWidgetHost/CnDetailWidgetHost.vue'
import CnObjectDataWidget from '../../src/components/CnObjectDataWidget/CnObjectDataWidget.vue'

const SCHEMA = {
	title: 'Case',
	properties: {
		title: { type: 'string', title: 'Title' },
	},
}

function mountHost(content) {
	return mount(CnDetailWidgetHost, {
		propsData: {
			widget: { id: 'case-core', type: 'data', title: 'Core case data', content },
			objectId: 'o1',
			object: { id: 'o1', title: 'A case' },
			objectType: 'case',
			schemaObject: SCHEMA,
			register: 'dossiq',
			schema: 'case',
		},
	})
}

describe('CnDetailWidgetHost — the fields an extends-form declaration adds', () => {
	it('passes showExtendsFormFields from the widget content to the data widget', () => {
		const data = mountHost({ showExtendsFormFields: true }).findComponent(CnObjectDataWidget)
		expect(data.exists()).toBe(true)
		expect(data.props('showExtendsFormFields')).toBe(true)
	})

	it('leaves it off when the content does not ask for it', () => {
		const data = mountHost({}).findComponent(CnObjectDataWidget)
		expect(data.props('showExtendsFormFields')).toBe(false)
	})

	it('reads only a real true, not a truthy string', () => {
		const data = mountHost({ showExtendsFormFields: 'yes' }).findComponent(CnObjectDataWidget)
		expect(data.props('showExtendsFormFields')).toBe(false)
	})
})
