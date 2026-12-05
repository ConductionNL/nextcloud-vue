/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * workspaceDefaults: the workspace values a page's filters will hold, known
 * before any widget mounts.
 *
 * A workspace filter writes its `default` (or the value in the address) when
 * it is created. It is a lazy component, and a filter gated by `visibleWhen`
 * mounts only once its condition holds, so the widgets that read the key had
 * already fetched with it empty and fetched again once it arrived: pipelinq My
 * work sent its worklists, week figures and team read twice. The dashboard
 * page seeds these values from its configuration first, so the widgets' first
 * read is already the right one. The filter then finds its value in the
 * workspace and writes nothing.
 *
 * A filter seeds when its value is a plain choice (`chips`, `radio`, `select`
 * and alike; not an input or a multiple choice) with a scalar `default`, or an
 * address value under its `urlKey` that names one of its configured options.
 * A switch (`style: "toggle"`) seeds what it writes when it is created: the
 * address value when it is its on or off value, else its `default`, else its
 * off value. With an address value it cannot check (options read
 * from a source) it does not seed: the filter decides, as before. A filter gated by
 * `visibleWhen` seeds only with `seedDefault: true`: while it is hidden its
 * key otherwise stays empty, and only the app knows whether its default is
 * also right then.
 *
 * @module utils/workspaceDefaults
 * @spec openspec/changes/workspace-defaults-before-widgets/specs/dashboard-page/spec.md#requirement-a-pages-workspace-filters-hold-their-values-before-its-widgets-read
 */

const KEY_PREFIX = /^@(workspace|page)\./

/**
 * The workspace key a filter writes.
 *
 * @param {unknown} writes The filter's `writes`.
 * @return {string} The key, or '' when it writes none.
 */
function keyOf(writes) {
	return typeof writes === 'string' ? writes.replace(KEY_PREFIX, '') : ''
}

/**
 * The value a switch starts with, as CnWorkspaceFilterWidget's `created()`
 * writes it: the address value when it is the on or off value, else the
 * scalar `default`, else the off value (`false` unless `offValue` says).
 *
 * @param {object} control The switch control.
 * @param {object} query The address query.
 * @return {string|number|boolean|undefined} The value.
 * @spec openspec/changes/workspace-toggle-seeds-before-widgets/specs/dashboard-page/spec.md#requirement-a-pages-workspace-switch-holds-its-value-before-its-widgets-read
 */
function toggleSeedOf(control, query) {
	const scalar = (value) => typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
	const onValue = control.onValue !== undefined ? control.onValue : true
	const offValue = control.offValue !== undefined ? control.offValue : false
	const fromAddress = typeof control.urlKey === 'string' && control.urlKey !== '' ? query[control.urlKey] : undefined
	if (fromAddress !== undefined) {
		const named = [onValue, offValue].find((value) => String(value) === String(fromAddress))
		if (named !== undefined) {
			return scalar(named) ? named : undefined
		}
	}
	if (control.default !== undefined) {
		return scalar(control.default) ? control.default : undefined
	}
	return scalar(offValue) ? offValue : undefined
}

/**
 * The value one filter control starts with, or undefined when it does not seed.
 *
 * @param {object} control The control (a filter widget's content, or one control of its bar).
 * @param {object} query The address query.
 * @return {string|number|undefined} The value.
 */
function seedOf(control, query) {
	if (!control || typeof control !== 'object' || !keyOf(control.writes)) {
		return undefined
	}
	if (control.style === 'toggle') {
		return toggleSeedOf(control, query)
	}
	if (control.style === 'input' || control.multiple === true) {
		return undefined
	}
	const fromAddress = typeof control.urlKey === 'string' && control.urlKey !== '' ? query[control.urlKey] : undefined
	if (typeof fromAddress === 'string' && fromAddress !== '') {
		// The filter takes an address value only when it names an option; that
		// is known here only for options written in the configuration. Other
		// address values are left to the filter, as before.
		const options = Array.isArray(control.options) && !control.source && !control.endpointSource && !control.objectSource ? control.options : null
		const named = options !== null && options.some((option) => {
			const value = option && typeof option === 'object' ? (option.value ?? option.id ?? option.key) : option
			return String(value) === fromAddress
		})
		return named ? fromAddress : undefined
	}
	const value = control.default
	return (typeof value === 'string' && value !== '' && value !== 'previous') || typeof value === 'number' ? value : undefined
}

/**
 * The workspace values a page's workspace filters start with.
 *
 * @param {Array<object>} widgets The page's widget definitions (`{ type, content, visibleWhen? }`).
 * @param {object} [query] The address query (`$route.query`).
 * @return {object} Key -> value; empty when no filter seeds.
 */
export function workspaceDefaults(widgets, query = {}) {
	const seeded = {}
	const q = query && typeof query === 'object' ? query : {}
	for (const widget of Array.isArray(widgets) ? widgets : []) {
		if (!widget || widget.type !== 'workspace-filter' || !widget.content || typeof widget.content !== 'object') {
			continue
		}
		const content = widget.content
		if (widget.visibleWhen !== undefined && widget.visibleWhen !== null && content.seedDefault !== true) {
			continue
		}
		const controls = content.layout === 'bar' && Array.isArray(content.controls) ? content.controls : [content]
		for (const control of controls) {
			const value = seedOf(control, q)
			const key = keyOf(control && control.writes)
			if (value !== undefined && !(key in seeded)) {
				seeded[key] = value
			}
		}
	}
	return seeded
}
