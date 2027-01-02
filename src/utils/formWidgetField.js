/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * formWidgetField — a form page field of `type: "widget"` mounts a component
 * the app registered in its custom-components registry, named by
 * `field.component`. The widget sees the form's live answers and may write a
 * value under the field's key; `payload: false` keeps that key out of what
 * submit sends.
 *
 * @module utils/formWidgetField
 */

const warned = new Set()

/**
 * Whether `field` is a widget field.
 *
 * @param {object} field The formField shape.
 * @return {boolean} True for `type: "widget"`.
 */
export function isWidgetField(field) {
	return !!(field && typeof field === 'object' && field.type === 'widget')
}

/**
 * Whether a widget field's value is left out of the submit payload.
 *
 * @param {object} field The formField shape.
 * @return {boolean} True for a widget field with `payload: false`.
 */
export function isOutOfPayload(field) {
	return isWidgetField(field) && field.payload === false
}

/**
 * The component a widget field mounts, from the registry.
 *
 * A registry entry is either the component itself or an object carrying it
 * under `component` (the `{ kind, component }` shape apps use for pages).
 * An unknown name warns once and resolves to null, so the field renders
 * nothing and the rest of the form keeps working.
 *
 * @param {object} field The widget field.
 * @param {object} registry The custom-components registry.
 * @return {object|null} The component, or null.
 */
export function resolveWidgetComponent(field, registry) {
	const name = field && typeof field.component === 'string' ? field.component : ''
	const entry = name && registry && typeof registry === 'object' ? registry[name] : undefined
	const component = entry && typeof entry === 'object' && entry.component ? entry.component : entry
	if (component && (typeof component === 'object' || typeof component === 'function')) {
		return component
	}
	if (!warned.has(name)) {
		warned.add(name)
		// eslint-disable-next-line no-console
		console.warn(`[CnFormPage] widget field "${field && field.key}" names component "${name}", which is not in customComponents. Did you register it?`)
	}
	return null
}
