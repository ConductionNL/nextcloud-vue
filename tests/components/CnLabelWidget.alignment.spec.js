/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A label sits where its Alignment field says (#3757 in Launchpad).
 */
import { mount } from '@vue/test-utils'
import CnLabelWidget from '../../src/components/CnLabelWidget/CnLabelWidget.vue'

jest.mock('@nextcloud/l10n', () => ({ translate: (app, text) => text }))

describe('CnLabelWidget alignment', () => {
	it.each([
		['left', 'flex-start'],
		['center', 'center'],
		['right', 'flex-end'],
		[undefined, 'center'],
	])('textAlign %s puts the text at %s', (textAlign, expected) => {
		const wrapper = mount(CnLabelWidget, { props: { content: { text: 'Afdeling', textAlign } } })
		expect(wrapper.get('.cn-label-widget').attributes('style')).toContain(`justify-content: ${expected}`)
	})
})
