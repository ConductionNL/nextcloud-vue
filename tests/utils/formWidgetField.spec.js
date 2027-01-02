/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */
import { isOutOfPayload, isWidgetField, resolveWidgetComponent } from '../../src/utils/formWidgetField.js'

describe('formWidgetField', () => {
	const Comp = { name: 'Comp', template: '<div />' }

	it('tells a widget field from other fields', () => {
		expect(isWidgetField({ key: 'a', type: 'widget' })).toBe(true)
		expect(isWidgetField({ key: 'a', type: 'lines' })).toBe(false)
		expect(isWidgetField(null)).toBe(false)
	})

	it('keeps a widget out of the payload only when payload is false', () => {
		expect(isOutOfPayload({ type: 'widget', payload: false })).toBe(true)
		expect(isOutOfPayload({ type: 'widget' })).toBe(false)
		expect(isOutOfPayload({ type: 'string', payload: false })).toBe(false)
	})

	it('resolves a bare component and one carried under `component`', () => {
		expect(resolveWidgetComponent({ component: 'Comp' }, { Comp })).toBe(Comp)
		expect(resolveWidgetComponent({ component: 'Comp' }, { Comp: { kind: 'widget', component: Comp } })).toBe(Comp)
	})

	it('resolves an unknown or non-component entry to null and warns once per name', () => {
		const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
		expect(resolveWidgetComponent({ key: 'x', component: 'Missing' }, {})).toBeNull()
		expect(resolveWidgetComponent({ key: 'x', component: 'Missing' }, {})).toBeNull()
		expect(resolveWidgetComponent({ key: 'y', component: 'Text' }, { Text: 'not a component' })).toBeNull()
		expect(warn).toHaveBeenCalledTimes(2)
		warn.mockRestore()
	})
})
