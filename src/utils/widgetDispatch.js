/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * widgetDispatch — how a detail-page widget definition picks its renderer.
 *
 * These predicates used to live as methods on `CnDetailPage`, each one calling
 * `findWidget(item)` first. That was fine while the detail grid was the only
 * surface rendering a widget definition. `CnTabsWidget` is a second one: it
 * renders the SAME definitions with no card chrome, because the tab strip owns
 * the title and the Actions menu instead.
 *
 * Two copies of "is this a card widget?" is exactly the kind of thing that
 * drifts. One copy grows a type, the other does not, and the symptom is a
 * widget that renders correctly on the page and blank inside a tab, with
 * nothing in the console either way. So the decisions live here as pure
 * functions over a widget DEFINITION, and both surfaces import them.
 *
 * The functions take the resolved definition, not a layout item. Resolving an
 * item to a definition needs the surface's own widget list, which is the one
 * part that genuinely differs between the two.
 *
 * @module utils/widgetDispatch
 */

import { BUILT_IN_WIDGETS } from '../components/CnWidgetGrid/builtInWidgets.js'
import { getWidgetTypeEntry } from '../components/CnWidgetGrid/dashboardWidgetRegistry.js'
import { canonicalWidgetType } from './widgetTypeAliases.js'

/**
 * Content-only catalog widgets: bare renderers with no chrome of their own.
 * On a card surface they need the titled wrapper; inside a tab panel the strip
 * already supplies the title, so they render bare.
 *
 * `flow-runs` belongs here for the same reason the lists do: it renders a bare
 * row list, so without the wrapper it appeared on the detail page as loose text
 * with no title and no card, which ADR-062 rule 5 forbids ("every body widget
 * has card chrome and its manifest title"). It is NOT in the Add-action list,
 * because a run is started by a flow, never by a person clicking Add.
 * `tasks` follows for the same two reasons: a bare row list, and a task is
 * created by a flow, never by a person clicking Add.
 * `facts` is a bare list of label/value rows about one object: on a side
 * card it needs the same titled wrapper, and there is nothing to Add.
 * `field-list` draws rows of one object field and carries its own add form,
 * so it takes the titled wrapper and not the catalog Add action.
 * `record-list` draws bare rows of another schema's objects; the card and its
 * header (link, note) come from the host, and it has no Add.
 * `parties` draws a record's parties by role and `map` a bare Leaflet map:
 * on a card surface both need the titled wrapper, and neither has an Add.
 * `object-translations` is a bare per-language editor that takes the titled
 * wrapper and has no Add.
 * `row-mark-list` draws bare rows with their marks and one Save; the card and
 * its title come from the host, and it has no Add.
 * `slot-grid` draws a bare table with its own add buttons per cell; the card
 * and its title come from the host, and the catalog Add does not apply.
 * `handoff` is one action on one record; the card and title come from the host.
 * `macros` lists a record's macros with their buttons; the card and title come from the host.
 * `record-notes` edits a text field of the record in view, with no card of its own.
 * `field-groups` draws several list fields of the record as label and value pairs, and
 * `object-links` the record's links to other records; both take the titled wrapper
 * and report their own Add for its title row, so the catalog Add does not apply.
 * `grouped-cards` draws groups of cards (DqZaaktype "Fasen en taken") with no card of
 * its own; the card, title and subtitle come from the host, and it has no Add.
 * `kb-search` draws a bare search field and its results; on a side card it
 * needs the titled wrapper (PqKlant "Kennisbank"), and it has no Add.
 * `stat-grid` draws its figures flat, with no card of its own; on a detail page the
 * card, title and subtitle come from the host (DqTenant "Facturatie"), and it has no Add.
 * `mark-grid` draws a bare week-by-weekday grid of marked days with its legend; the card
 * and its title come from the host (vaartveld/LqDetail "Aanwezigheid dit schooljaar"), and it has no Add.
 *
 * @type {string[]}
 */
export const CONTENT_ONLY_TYPES = Object.freeze(['object-list', 'table', 'files', 'flow-runs', 'tasks', 'events', 'facts', 'linked', 'field-list', 'record-list', 'parties', 'map', 'settings-form', 'switch-rows', 'radio-cards', 'chips-field', 'toggle-table', 'choice-picker', 'checklist', 'object-translations', 'row-mark-list', 'slot-grid', 'handoff', 'macros', 'ai-chat', 'grouped-cards', 'plan', 'record-notes', 'field-groups', 'object-links', 'kb-search', 'share-list', 'task-form', 'stat-grid', 'mark-grid', 'data-matrix'])

/**
 * The stored content/config blob for a widget definition.
 *
 * @param {object} def The widget definition.
 * @return {object} The definition's `content`, or an empty object.
 */
export function widgetContentOf(def) {
	return (def && def.content && typeof def.content === 'object') ? def.content : {}
}

/**
 * Whether the definition is the schema-driven `data` widget.
 *
 * @param {object} def The widget definition.
 * @return {boolean} true for `type: 'data'`.
 */
export function isDataWidgetDef(def) {
	return Boolean(def) && def.type === 'data'
}

/**
 * Whether the definition is the schema-driven `related` widget.
 *
 * @param {object} def The widget definition.
 * @return {boolean} true for `type: 'related'`.
 */
export function isRelatedWidgetDef(def) {
	return Boolean(def) && def.type === 'related'
}

/**
 * Whether the definition is the `object-geo` widget.
 *
 * @param {object} def The widget definition.
 * @return {boolean} true for `type: 'object-geo'`.
 */
export function isGeoWidgetDef(def) {
	return Boolean(def) && def.type === 'object-geo'
}

/**
 * Whether the definition names a registered integration leaf.
 *
 * @param {object} def The widget definition.
 * @return {boolean} true for `type: 'integration'` with an `integrationId`.
 */
export function isIntegrationWidgetDef(def) {
	return Boolean(def) && def.type === 'integration' && typeof def.integrationId === 'string'
}

/**
 * Whether the definition is a content-only catalog widget.
 *
 * @param {object} def The widget definition.
 * @return {boolean} true when the type is in {@link CONTENT_ONLY_TYPES}.
 */
export function isContentOnlyWidgetDef(def) {
	return Boolean(def) && CONTENT_ONLY_TYPES.includes(def.type)
}

/**
 * Whether the definition is a registry "card" widget: a self-contained KPI,
 * gauge or delta tile that headlines itself (registry entry `card: true`).
 *
 * @param {object} def The widget definition.
 * @return {boolean} true when the registry entry declares `card`.
 */
export function isCardWidgetDef(def) {
	if (!def || !def.type) {
		return false
	}
	const entry = getWidgetTypeEntry(def.type)
	return Boolean(entry && entry.card === true)
}

/**
 * Whether a definition reads an endpoint (`endpointSource`). Only the type as
 * written reads one: on a detail page an `object-table` with an `endpointSource`
 * resolved through its alias to `table` and loaded nothing (#1281).
 *
 * @param {object} def The widget definition.
 * @return {boolean} true when the definition carries its own source.
 */
function readsAnEndpoint(def) {
	const bags = [def, def.content, def.props]
	return bags.some((bag) => Boolean(bag) && typeof bag === 'object'
		&& Boolean(bag.endpointSource) && typeof bag.endpointSource === 'object')
}

/**
 * Resolve the registered RENDERER for a content-driven catalog widget type.
 *
 * Integration widgets resolve separately, and `data` needs object context the
 * caller supplies, so both are excluded from this generic fallback.
 *
 * Resolution order is consumer registry, then the dashboard catalog, then
 * `BUILT_IN_WIDGETS`. Those last two were near-disjoint vocabularies until they
 * were unified here: the dashboard catalog held chart / map / object-list /
 * related / stats-block / table, `BUILT_IN_WIDGETS` held audit-trail / banner /
 * card-grid / data / divider / form-renderer / header / integration /
 * map-viewer / metadata / nav-card-grid / object-geo / related / text, and only
 * `related` was in both. A widget authored against one was invisible to the
 * other, and the surface rendered nothing while saying nothing about why. On
 * hrmq that was 101 of 236 detail widgets.
 *
 * With `typeAsWritten`, a type registered in its own right wins over its
 * alias, as on CnDashboardPage: there `object-table` is the host adapter that
 * reads `content.source`, not the `table` widget its alias names. A detail
 * page keeps the alias first, as its manifests were written against it.
 *
 * @param {object} def The widget definition.
 * @param {object} [cnRegistry] The consumer's component registry, if any.
 * @param {{typeAsWritten?: boolean}} [options] Resolution options.
 * @return {object|null} The renderer component, or null.
 */
export function resolveRegistryRenderer(def, cnRegistry = {}, options = {}) {
	if (!def || !def.type || def.type === 'integration' || def.type === 'data') {
		return null
	}
	// Consumer registry FIRST — the order REQ-MVR-005 mandates ("Custom widget
	// overrides built-in"), and the order CnWidgetGrid already uses.
	const consumer = (cnRegistry || {})[def.type]
	if (consumer) {
		return consumer.component ?? consumer
	}
	const asWritten = options.typeAsWritten === true || readsAnEndpoint(def)
	const entry = (asWritten && getWidgetTypeEntry(def.type)) || getWidgetTypeEntry(canonicalWidgetType(def.type))
	if (entry && entry.renderer) {
		return entry.renderer
	}
	return BUILT_IN_WIDGETS[canonicalWidgetType(def.type)] || BUILT_IN_WIDGETS[def.type] || null
}

/**
 * The effective title for a widget definition.
 *
 * A title-owning type (registry `ownsTitle`, e.g. `related`) keeps its editable
 * title in `content.title`, and that MUST win over the chrome `def.title`.
 * Otherwise a non-empty seed title permanently shadows the user's edit and the
 * title can never be changed. Without a `content.title` it falls back to
 * `def.title`. Every other type reads `def.title` first.
 *
 * @param {object} def The widget definition.
 * @return {string|undefined} The title, or undefined to let the widget default.
 */
export function widgetTitleOf(def) {
	if (!def) {
		return undefined
	}
	const content = widgetContentOf(def)
	const entry = getWidgetTypeEntry(def.type)
	if (entry && entry.ownsTitle) {
		// A manifest that never set content.title keeps its def.title.
		if (typeof content.title !== 'string') {
			return def.title || undefined
		}
		return content.title || undefined
	}
	return def.title || content.title || undefined
}
