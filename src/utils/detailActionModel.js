/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * detailActionModel: the rules behind a detail page's four action levels and
 * the case surfaces that read the record's stage.
 *
 *   1. the next step: one primary button, chosen by the record's stage,
 *   2. quick actions: at most three always visible buttons,
 *   3. the overflow menu: the rest, in named groups,
 *   4. admin actions: the last group, for admins only.
 *
 * Pure functions, no Vue and no fetch, so CnDetailPage, the widgets and the
 * tests all read one implementation.
 *
 * @module utils/detailActionModel
 */

import { variantForColor } from './headerFieldChips.js'
import { isObjectRowsSpec, objectRowsOf } from './objectRows.js'
import { readPath } from './readPath.js'
import { evaluateVisibleWhenLocal } from './visibleWhen.js'

/** The most quick actions a page shows. Later entries are dropped. */
export const MAX_QUICK_ACTIONS = 3

/**
 * The record's stage, as the string a stage map is keyed on.
 *
 * @param {object|null} object The record.
 * @param {string} [stageField] Dot-path to the stage. Defaults to `status`.
 * @return {string} The stage, or '' when the record has none.
 * @spec openspec/changes/detail-action-model-and-case-surfaces/specs/detail-action-model/spec.md#requirement-primary-action-follows-the-stage
 */
export function stageOf(object, stageField = 'status') {
	if (!object || typeof object !== 'object') {
		return ''
	}
	const value = readPath(object, stageField || 'status')
	if (value === null || value === undefined || typeof value === 'object') {
		return ''
	}
	return String(value)
}

/**
 * Look a stage up in a stage-keyed map. An exact key wins; otherwise the
 * match ignores case, because a status is stored as `in_behandeling` in one
 * register and `In_Behandeling` in the next.
 *
 * @param {object|null} map The stage-keyed map.
 * @param {string} stage The stage.
 * @return {unknown} The entry, or undefined.
 * @spec openspec/changes/detail-action-model-and-case-surfaces/specs/detail-action-model/spec.md#requirement-primary-action-follows-the-stage
 */
export function stageEntry(map, stage) {
	if (!map || typeof map !== 'object' || Array.isArray(map) || stage === '') {
		return undefined
	}
	if (Object.hasOwn(map, stage)) {
		return map[stage]
	}
	const wanted = stage.toLowerCase()
	const key = Object.keys(map).find((candidate) => candidate.toLowerCase() === wanted)
	return key === undefined ? undefined : map[key]
}

/**
 * Turn a pinned action entry into a descriptor the page can dispatch.
 *
 * An entry is the id of a declared header action, or an action object of its
 * own. An object without an id gets `fallbackId`, since every dispatched
 * action is addressed by id. `{ id, tabs?, notTabs? }` without a label names
 * a declared action and says beside which body tabs it shows (see `onTab`).
 *
 * @param {string|object|null} entry The entry.
 * @param {string} fallbackId Id for an inline action that names none.
 * @return {{id: string, inline: object|null, tabs?: Array<string>, notTabs?: Array<string>}|null} The id, plus the inline definition when the entry carried one.
 * @spec openspec/changes/detail-action-model-and-case-surfaces/specs/detail-action-model/spec.md#requirement-quick-actions
 * @spec openspec/changes/detail-actions-per-tab/specs/detail-page/spec.md#requirement-quick-actions-and-the-next-step-card-can-follow-the-open-tab
 */
export function normalisePinnedAction(entry, fallbackId) {
	if (typeof entry === 'string') {
		return entry === '' ? null : { id: entry, inline: null }
	}
	if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
		return null
	}
	const scoped = Array.isArray(entry.tabs) || Array.isArray(entry.notTabs)
	if (typeof entry.label !== 'string' || entry.label === '') {
		if (!scoped || typeof entry.id !== 'string' || entry.id === '') {
			return null
		}
		return { id: entry.id, inline: null, tabs: entry.tabs, notTabs: entry.notTabs }
	}
	const id = typeof entry.id === 'string' && entry.id !== '' ? entry.id : fallbackId
	const { tabs, notTabs, ...action } = entry
	const pinned = { id, inline: { ...action, id } }
	return scoped ? { ...pinned, tabs, notTabs } : pinned
}

/**
 * Whether an entry belongs beside the open body tab: one with `tabs` shows
 * only while one of them is open, one with `notTabs` stands aside while one
 * of those is open, one with neither shows beside every tab.
 *
 * @param {object|null} entry The entry, carrying `tabs` / `notTabs`.
 * @param {string} activeTab The open body tab's id.
 * @return {boolean}
 * @spec openspec/changes/detail-actions-per-tab/specs/detail-page/spec.md#requirement-quick-actions-and-the-next-step-card-can-follow-the-open-tab
 */
export function onTab(entry, activeTab) {
	if (!entry) {
		return true
	}
	if (Array.isArray(entry.notTabs) && entry.notTabs.map((id) => String(id)).includes(activeTab)) {
		return false
	}
	if (!Array.isArray(entry.tabs) || entry.tabs.length === 0) {
		return true
	}
	return entry.tabs.map((id) => String(id)).includes(activeTab)
}

/**
 * Split menu entries into the groups the overflow menu draws.
 *
 * Ungrouped entries come first, under no caption. Named groups follow in the
 * order they first appear. Admin only entries are dropped for everyone else
 * and form the last group for admins, whatever `group` they also name.
 *
 * `adminOnly` hides a control. It is never an authorization decision: the
 * endpoint behind the action decides who may call it.
 *
 * @param {Array<object>} entries Menu-ready entries, each with an `id`.
 * @param {object} actionsById The declared actions by id, carrying `group` / `adminOnly`.
 * @param {{isAdmin?: boolean, adminLabel?: string}} [options] Who is looking, and what the admin group is called.
 * @return {Array<{key: string, label: string, entries: Array<object>}>} The non-empty groups, in render order.
 * @spec openspec/changes/detail-action-model-and-case-surfaces/specs/detail-action-model/spec.md#requirement-grouped-and-admin-only-menu-actions
 */
export function groupMenuEntries(entries, actionsById = {}, options = {}) {
	const isAdmin = options.isAdmin === true
	const plain = { key: '', label: '', entries: [] }
	const named = []
	const admin = { key: 'cn-admin', label: options.adminLabel || '', entries: [] }
	for (const entry of Array.isArray(entries) ? entries : []) {
		const declared = (entry && actionsById[entry.id]) || {}
		if (declared.adminOnly === true) {
			if (isAdmin) {
				admin.entries.push(entry)
			}
			continue
		}
		const label = typeof declared.group === 'string' ? declared.group.trim() : ''
		if (label === '') {
			plain.entries.push(entry)
			continue
		}
		let group = named.find((candidate) => candidate.label === label)
		if (!group) {
			group = { key: `cn-group-${named.length}`, label, entries: [] }
			named.push(group)
		}
		group.entries.push(entry)
	}
	return [plain, ...named, admin].filter((group) => group.entries.length > 0)
}

/**
 * Whether one checklist item is done for this record.
 *
 * `done` (a literal) wins, then `doneWhen` (a local visibleWhen condition),
 * then `doneField` (truthy, and for a list: not empty).
 *
 * @param {object} item The checklist item.
 * @param {object|null} object The record.
 * @return {boolean} True when the item is done.
 * @spec openspec/changes/detail-action-model-and-case-surfaces/specs/detail-action-model/spec.md#requirement-next-step-card
 */
export function isChecklistItemDone(item, object) {
	if (!item || typeof item !== 'object') {
		return false
	}
	if (typeof item.done === 'boolean') {
		return item.done
	}
	const data = object && typeof object === 'object' ? object : {}
	if (item.doneWhen && typeof item.doneWhen === 'object') {
		return evaluateVisibleWhenLocal(item.doneWhen, data)
	}
	if (typeof item.doneField === 'string' && item.doneField !== '') {
		const value = readPath(data, item.doneField)
		return Array.isArray(value) ? value.length > 0 : Boolean(value)
	}
	return false
}

/**
 * A text or its candidates: a string, or a list of strings to fill in order.
 *
 * @param {unknown} value The configured value.
 * @return {string|string[]|null} The text or the candidates, or null.
 */
function templateOf(value) {
	if (typeof value === 'string' && value !== '') {
		return value
	}
	if (Array.isArray(value)) {
		const list = value.filter((item) => typeof item === 'string' && item !== '')
		return list.length > 0 ? list : null
	}
	return null
}

/**
 * Resolve the "what now" card for the record's stage.
 *
 * The title and `after` may name record fields as `{path}` tokens, and may be
 * a list of candidates: the page fills the first whose fields all have a value
 * (`["What now? Step 2: {statusPublicLabel|lower}", "What now? Handle the case"]`).
 *
 * A checklist item's `label` and `hint` take the same tokens and candidates
 * (`["{@source.submissions} bids received", "The bids are in"]`); the host
 * fills them. A host that read the stage's `source` passes the record with
 * the answer under `@source`, so tokens and `doneWhen` can read it.
 *
 * @param {{stages?: object, title?: (string|string[])}|null} config The `nextStep` config.
 * @param {object|null} object The record.
 * @param {string} [stageField] Dot-path to the stage.
 * @return {{stage: string, title: (string|string[]), items: Array<{label: (string|string[]), done: boolean, hint: (string|string[])}>, after: (string|string[])}|null} The card, or null when this stage declares no checklist.
 * @spec openspec/changes/detail-action-model-and-case-surfaces/specs/detail-action-model/spec.md#requirement-next-step-card
 */
export function resolveNextStep(config, object, stageField = 'status') {
	if (!config || typeof config !== 'object') {
		return null
	}
	const stage = stageOf(object, config.field || stageField)
	const declared = stageEntry(config.stages, stage)
	if (!declared || typeof declared !== 'object' || !Array.isArray(declared.checklist)) {
		return null
	}
	const items = declared.checklist
		.filter((item) => item && typeof item === 'object' && templateOf(item.label) !== null)
		.map((item) => ({
			label: templateOf(item.label),
			done: isChecklistItemDone(item, object),
			hint: templateOf(item.hint) || '',
		}))
	if (items.length === 0) {
		return null
	}
	return {
		stage,
		title: templateOf(declared.title) || templateOf(config.title) || '',
		items,
		after: templateOf(declared.after) || '',
		afterTitle: templateOf(declared.afterTitle) || '',
	}
}

/**
 * The endpoint a "what now" stage reads its counts from: the stage's own
 * `source`, else the card's. Same shape as a widget's `endpointSource`
 * (`{ url, method?, params?, responsePath? }`); `url` and `params` take
 * `@objectId` and `@object.<field>`.
 *
 * @param {{source?: object, stages?: object, field?: string}|null} config The `nextStep` config.
 * @param {object|null} object The record.
 * @param {string} [stageField] Dot-path to the stage.
 * @return {object|null} The source, or null when the stage reads none.
 * @spec openspec/changes/next-step-checklist-tokens/specs/next-step-checklist-tokens/spec.md#requirement-a-what-now-stage-can-read-its-counts-from-an-endpoint
 */
export function nextStepSourceOf(config, object, stageField = 'status') {
	if (!config || typeof config !== 'object') {
		return null
	}
	const declared = stageEntry(config.stages, stageOf(object, config.field || stageField))
	const source = declared && typeof declared === 'object' && declared.source ? declared.source : config.source
	if (!source || typeof source !== 'object' || typeof source.url !== 'string' || source.url === '') {
		return null
	}
	return source
}

/**
 * Resolve a header pill from the record.
 *
 * A pill with `field` reads it off the record; one without `field` and with
 * `text` is a constant. A count pill (`countFrom`) is resolved by
 * {@link resolveCountPill} once its count is known. `values` limits a field
 * pill to those raw values: a priority pill drawn only for high and urgent.
 *
 * @param {{field?: string, text?: string, colorMap?: object, labels?: object, variant?: string, values?: Array<string>}|null} config The pill config.
 * @param {object|null} object The record.
 * @return {{label: string, colorKey: string, colorMap: object|null, variant: string}|null} What CnStatusBadge needs, or null when the field is empty.
 * @spec openspec/changes/detail-action-model-and-case-surfaces/specs/detail-action-model/spec.md#requirement-header-pills
 */
export function resolvePill(config, object) {
	if (!config || typeof config !== 'object') {
		return null
	}
	// A constant pill (`text`): "Inwoner", "Klant" (screens-relation-pages).
	if ((typeof config.field !== 'string' || config.field === '') && typeof config.text === 'string' && config.text !== '') {
		return {
			label: config.text,
			colorKey: config.text,
			colorMap: config.colorMap && typeof config.colorMap === 'object' ? config.colorMap : null,
			variant: typeof config.variant === 'string' && config.variant !== '' ? config.variant : 'default',
		}
	}
	if (typeof config.field !== 'string' || config.field === '') {
		return null
	}
	const raw = stageOf(object, config.field)
	if (raw === '') {
		return null
	}
	if (Array.isArray(config.values) && !config.values.map(String).includes(raw)) {
		return null
	}
	const mapped = stageEntry(config.labels, raw)
	return {
		label: typeof mapped === 'string' && mapped !== '' ? mapped : raw,
		colorKey: raw,
		colorMap: config.colorMap && typeof config.colorMap === 'object' ? config.colorMap : null,
		variant: typeof config.variant === 'string' && config.variant !== '' ? config.variant : 'default',
	}
}

/**
 * What a pill takes from the record its `resolve` points at
 * (`resolve.colorField`, `resolve.iconField`): the tone its colour name maps
 * onto (an NL Design System hue or a badge role, see `variantForColor`), which
 * replaces the pill's own `variant` and `colorMap`, and an icon name. An empty
 * colour or icon leaves the pill as declared.
 *
 * @param {{color?: string|null, icon?: string|null}|null|undefined} look The names read off the record.
 * @return {{variant?: string, colorMap?: null, icon?: string}} The keys to lay over the pill.
 * @spec openspec/changes/pill-color-field/specs/pill-color-field/spec.md#requirement-a-pill-takes-its-tone-and-icon-from-the-referenced-record
 */
export function pillLook(look) {
	const out = {}
	if (!look || typeof look !== 'object') {
		return out
	}
	if (typeof look.color === 'string' && look.color !== '') {
		out.variant = variantForColor(look.color)
		out.colorMap = null
	}
	if (typeof look.icon === 'string' && look.icon !== '') {
		out.icon = look.icon
	}
	return out
}

/**
 * Resolve a tab's count.
 *
 * `count` (a number) wins. Otherwise `countField` is read off the record: a
 * list counts its items, a number is taken as is. A tab that declares neither
 * takes what is new on it from `@self.unreadCounts[<unreadKey>]` (the key
 * defaults to the tab's `id`, else its `widgetId`) when that is above 0;
 * absent or 0 is no count.
 *
 * @param {{count?: number, countField?: string, unreadKey?: string, id?: string, widgetId?: string}|null} tab The tab declaration.
 * @param {object|null} object The record.
 * @return {number|null} The count, or null when the tab declares none.
 * @spec openspec/changes/detail-action-model-and-case-surfaces/specs/detail-action-model/spec.md#requirement-tab-counts-and-overflow
 * @spec openspec/changes/record-list-object-rows/specs/record-list/spec.md#requirement-a-tab-can-count-the-rows-its-record-holds
 */
export function resolveTabCount(tab, object) {
	if (!tab || typeof tab !== 'object') {
		return null
	}
	if (typeof tab.count === 'number' && Number.isFinite(tab.count)) {
		return tab.count
	}
	// `countObjectRows`: the rows the record holds where it points, as a record list's `objectRows`.
	if (isObjectRowsSpec(tab.countObjectRows)) {
		return objectRowsOf(object, tab.countObjectRows).length
	}
	if (typeof tab.countField !== 'string' || tab.countField === '') {
		const counts = object && typeof object === 'object' && object['@self'] && object['@self'].unreadCounts
		const key = tab.unreadKey || tab.id || tab.widgetId
		const unread = counts && typeof counts === 'object' && typeof key === 'string' ? Number(counts[key]) : 0
		return Number.isFinite(unread) && unread > 0 ? unread : null
	}
	const value = readPath(object && typeof object === 'object' ? object : {}, tab.countField)
	if (Array.isArray(value)) {
		return value.length
	}
	if (value === null || value === undefined || value === '') {
		return 0
	}
	const number = Number(value)
	return Number.isFinite(number) ? number : null
}

/**
 * The list a count pill counts (`countFrom`), or null for any other pill.
 *
 * @param {object|null} config The pill config.
 * @return {{register: string, schema: string, filter: object}|null} The list.
 * @spec openspec/changes/screens-relation-pages/specs/relation-pages/spec.md#requirement-a-header-pill-can-be-a-constant-or-a-count
 */
export function pillCountSource(config) {
	const from = config && typeof config === 'object' && !config.field ? config.countFrom : null
	if (!from || typeof from !== 'object' || typeof from.register !== 'string' || from.register === '' || typeof from.schema !== 'string' || from.schema === '') {
		return null
	}
	const filter = from.filter && typeof from.filter === 'object' && !Array.isArray(from.filter) ? from.filter : {}
	return { register: from.register, schema: from.schema, filter }
}

/**
 * A count pill once its count is known: "1 lopende zaak", "2 lopende zaken".
 * Nothing for a count of 0, an unknown count or a failed one.
 *
 * @param {{countLabel?: {one?: string, other?: string}, colorMap?: object, variant?: string}|null} config The pill config.
 * @param {number|null|undefined} count The count.
 * @param {(text: string) => string} [translate] Applied to the label before `{count}` is filled.
 * @return {{label: string, colorKey: string, colorMap: object|null, variant: string}|null} What CnStatusBadge needs, or null.
 * @spec openspec/changes/screens-relation-pages/specs/relation-pages/spec.md#requirement-a-header-pill-can-be-a-constant-or-a-count
 */
export function resolveCountPill(config, count, translate = (text) => text) {
	if (!pillCountSource(config) || typeof count !== 'number' || !Number.isFinite(count) || count <= 0) {
		return null
	}
	const labels = config.countLabel && typeof config.countLabel === 'object' ? config.countLabel : {}
	const template = (count === 1 ? labels.one : labels.other) || labels.other || labels.one || '{count}'
	const label = translate(template).replace(/\{count\}/g, String(count))
	return {
		label,
		colorKey: '',
		colorMap: config.colorMap && typeof config.colorMap === 'object' ? config.colorMap : null,
		variant: typeof config.variant === 'string' && config.variant !== '' ? config.variant : 'default',
	}
}

/**
 * The endpoint an endpoint pill reads (`endpointSource`), or null for any
 * other pill. A pill with `field`, `text` or `countFrom` is not one.
 *
 * @param {object|null} config The pill config.
 * @return {{url: string, method?: string, params?: object, responsePath?: string}|null} The endpointSource block.
 * @spec openspec/changes/detail-pill-from-endpoint/specs/detail-page/spec.md#requirement-a-header-pill-can-read-a-value-from-an-endpoint
 */
export function pillEndpointSource(config) {
	if (!config || typeof config !== 'object' || config.field || config.text || config.countFrom) {
		return null
	}
	const source = config.endpointSource
	if (!source || typeof source !== 'object' || typeof source.url !== 'string' || source.url === '') {
		return null
	}
	return source
}

/**
 * An endpoint pill once its value is read: the raw value (at the source's
 * `responsePath`) shown through `labels` and keyed into `colorMap`, as a field
 * pill. Nothing while the value is unknown, empty, not a scalar or outside
 * `values`.
 *
 * @param {object|null} config The pill config.
 * @param {unknown} value The value the endpoint answered.
 * @return {{label: string, colorKey: string, colorMap: object|null, variant: string}|null} What CnStatusBadge needs, or null.
 * @spec openspec/changes/detail-pill-from-endpoint/specs/detail-page/spec.md#requirement-a-header-pill-can-read-a-value-from-an-endpoint
 */
export function resolveEndpointPill(config, value) {
	if (!pillEndpointSource(config) || (typeof value !== 'string' && typeof value !== 'number')) {
		return null
	}
	return resolvePill({ ...config, field: 'value', text: undefined }, { value })
}
