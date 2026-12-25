/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

/**
 * Vue-free loader markers for registry descriptors.
 *
 * A built-in integration descriptor names its sidebar tab and widget as
 * {@link lazyLoader} markers instead of components. The marker is a plain
 * frozen object, so a bundle that only registers descriptors (OpenRegister's
 * every-page global script) never evaluates the Vue runtime. The descriptor's
 * component keys become getters ({@link withLazyComponents}): in a bundle that
 * imports `lazyComponent.js` (every bundle that renders components) a read
 * returns the same memoised `lazyComponent` wrapper as before; in a bundle
 * without it a read returns the marker itself, which only stands in as the
 * "this provider has a tab/widget" value. Lib-owned registry entries are
 * rendered from the rendering bundle's own descriptors (useIntegrationRegistry,
 * ADR-019), never from the stored value.
 *
 * @module utils/lazyLoader
 */

const LOADER = '__cnLoader'

let materializer = null
const materialized = new WeakMap()

/**
 * A Vue-free stand-in for `lazyComponent(loader, name)`.
 *
 * @param {() => Promise<object>} loader Returns the module (its `default` is used) or the component.
 * @param {string} [name] Name of the loaded component.
 * @return {object} A frozen marker.
 */
export function lazyLoader(loader, name = 'Component') {
	return Object.freeze({ [LOADER]: loader, __cnName: name })
}

/**
 * Whether a value is a {@link lazyLoader} marker.
 *
 * @param {unknown} value Any value.
 * @return {boolean} true for a marker.
 */
export function isLazyLoader(value) {
	return Boolean(value) && typeof value === 'object' && typeof value[LOADER] === 'function'
}

/**
 * Install the function that turns a marker into a component. Called once by
 * `lazyComponent.js` when it is evaluated.
 *
 * @param {(loader: () => Promise<object>, name: string) => object} fn Usually `lazyComponent`.
 * @return {void}
 */
export function setLazyMaterializer(fn) {
	materializer = typeof fn === 'function' ? fn : null
}

/**
 * The component behind a marker (memoised, one wrapper per marker), the marker
 * itself while no materializer is installed, and any other value unchanged.
 *
 * @param {unknown} value A marker, a component or anything else.
 * @return {unknown} The component to use.
 */
export function materializeLazyLoader(value) {
	if (!isLazyLoader(value) || materializer === null) {
		return value
	}
	let component = materialized.get(value)
	if (!component) {
		component = materializer(value[LOADER], value.__cnName)
		materialized.set(value, component)
	}
	return component
}

const COMPONENT_KEYS = ['tab', 'widget', 'widgetCompact', 'widgetExpanded', 'widgetEntity']

/**
 * Turn the marker-valued component keys of a descriptor into enumerable
 * getters that materialise on read. Spreading the descriptor reads them.
 *
 * @param {object} descriptor An integration descriptor.
 * @return {object} The same descriptor.
 */
export function withLazyComponents(descriptor) {
	for (const key of COMPONENT_KEYS) {
		const value = descriptor[key]
		if (isLazyLoader(value)) {
			Object.defineProperty(descriptor, key, {
				enumerable: true,
				configurable: true,
				get: () => materializeLazyLoader(value),
			})
		}
	}
	return descriptor
}
