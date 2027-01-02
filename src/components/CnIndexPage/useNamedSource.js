/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 */

import { subscribe, unsubscribe } from '@nextcloud/event-bus'
import { computed, getCurrentInstance, inject, onMounted, onUnmounted, watch } from 'vue'
import { resolveIndexSource } from '../../composables/indexSources.js'
import { withPersonalLenses } from '../../utils/personalLenses.js'
import { resolveFilterTokens } from '../../utils/resolveFilterTokens.js'
import { narrowRangesWithinLens, searchFieldParams } from '../../utils/searchFieldParams.js'

/**
 * The URL query keys a named source reads (`queryParams`), as loader
 * arguments. A link into the page (a report's "3 overdue" opening the task
 * inbox with `?flow=&node=&overdue=true`) narrows the list it lands on. Only
 * the declared keys are read, so an unrelated query key never reaches the wire.
 *
 * @param {object} source The named source.
 * @param {object|null} query The route query, or null to read `window.location.search`.
 * @return {object} The declared keys present in the query, `{ key: value }`.
 * @spec openspec/changes/tasks-progress-report/tasks.md#task-4-2
 */
export function routeQueryParams(source, query) {
	const keys = source && Array.isArray(source.queryParams) ? source.queryParams : []
	if (keys.length === 0) {
		return {}
	}
	let read = query
	if (!read || typeof read !== 'object') {
		read = {}
		if (typeof window !== 'undefined' && window.location) {
			for (const [key, value] of new URLSearchParams(window.location.search)) {
				read[key] = value
			}
		}
	}
	const params = {}
	for (const key of keys) {
		const raw = Array.isArray(read[key]) ? read[key][0] : read[key]
		if (raw !== undefined && raw !== null && raw !== '') {
			params[key] = String(raw)
		}
	}
	return params
}

/**
 * The field filters' parameters a lens leaves standing.
 *
 * A field narrows within the lens and wins a colliding key, because it is what
 * the person chose. A field still holding the page's DEFAULT is not a choice,
 * though: a page that opens on "due this month" would otherwise turn every
 * "this week" lens back into the month, while the lens counts the week
 * (dossiq#5393). So a parameter the lens also sets is dropped while its value
 * is the one the page's `defaultFilters` produce; a value the person picked
 * stays and narrows as before.
 *
 * @param {object} fieldParams The field filters' parameters.
 * @param {object} lensFilter The active lens's filter.
 * @param {object} defaultParams The parameters the page's default filters produce.
 * @return {object} The field parameters to merge over the lens.
 * @spec openspec/specs/index-page/spec.md
 */
export function fieldParamsUnderLens(fieldParams, lensFilter, defaultParams) {
	const lens = lensFilter || {}
	const defaults = defaultParams || {}
	const out = {}
	for (const [key, value] of Object.entries(fieldParams || {})) {
		const lensSetsIt = Object.hasOwn(lens, key)
		const stillDefault = Object.hasOwn(defaults, key) && JSON.stringify(defaults[key]) === JSON.stringify(value)
		if (lensSetsIt && stillDefault) {
			continue
		}
		out[key] = value
	}
	return out
}

/**
 * The filters a named source turns into its arguments: the source's own
 * declaration, else the page's `sourceConfig.searchFields`, so an endpoint
 * source can say which filters it takes (a board's narrow select on `pipeline`
 * sent as `?pipeline=`).
 *
 * @param {object} source The named source.
 * @param {object} [configSearchFields] The page's `sourceConfig.searchFields`.
 * @return {object|null} The declaration.
 * @spec openspec/specs/pl4-board-card-actions/spec.md#requirement-an-endpoint-source-takes-declared-filters
 */
export function declaredSearchFields(source, configSearchFields) {
	if (source && source.searchFields) {
		return source.searchFields
	}
	return configSearchFields && typeof configSearchFields === 'object' ? configSearchFields : null
}

/**
 * The page's register and schema, for an endpoint source whose url names them
 * as path tokens (`/api/objects/duplicates/{register}/{schema}`). Only the
 * tokens the url names are given, so no other endpoint gains a parameter;
 * a `sourceConfig` key of the same name wins.
 *
 * @param {object} props The page's props.
 * @return {object} `{ register?, schema? }`.
 * @spec openspec/changes/index-endpoint-path-tokens/specs/index-page/spec.md#requirement-an-endpoint-source-fills-the-path-tokens-of-its-url
 */
export function pagePathValues(props) {
	const url = props.entitySource === 'endpoint' && props.sourceConfig ? props.sourceConfig.url : null
	if (typeof url !== 'string') {
		return {}
	}
	const schema = typeof props.schema === 'string' ? props.schema : ((props.schema && props.schema.slug) || '')
	const values = {}
	if (url.includes('{register}') && props.register) {
		values.register = String(props.register)
	}
	if (url.includes('{schema}') && schema) {
		values.schema = schema
	}
	return values
}

/**
 * Whether a tab (a quick-filter entry) names a source of its own.
 *
 * @param {object|null|undefined} tab The tab.
 * @return {boolean} True when the tab carries a non-empty `entitySource`.
 * @spec openspec/changes/multi-source-index-timeline/specs/index-sources/spec.md#requirement-an-index-tab-can-read-its-own-app-endpoint
 */
export function tabHasSource(tab) {
	return !!tab && typeof tab === 'object' && typeof tab.entitySource === 'string' && tab.entitySource !== ''
}

/**
 * A source that answers as the active tab's: every read goes to the source of
 * the tab that is active now when it names one, else to the page's. Reading
 * the active index inside each access keeps computed values that call it
 * reactive to a tab switch. `tabColumns` answers the active tab's own
 * `columns`, so those win over the page's.
 *
 * @param {Array<object>} tabs The tabs.
 * @param {Array<object|null>} tabSourceList The source of each tab, null for a tab without one.
 * @param {object|null} pageSource The page's own source, or null.
 * @param {() => number} activeTabIndex The active tab's index, -1 for none.
 * @return {object} The switching source.
 * @spec openspec/changes/multi-source-index-timeline/specs/index-sources/spec.md#requirement-an-index-tab-can-read-its-own-app-endpoint
 */
export function tabSwitchingSource(tabs, tabSourceList, pageSource, activeTabIndex) {
	const current = () => {
		const index = activeTabIndex()
		return (index >= 0 && tabSourceList[index]) || pageSource || tabSourceList.find(Boolean) || {}
	}
	const tabColumns = () => {
		const tab = tabs[activeTabIndex()]
		return tabHasSource(tab) && Array.isArray(tab.columns) && tab.columns.length > 0 ? tab.columns : null
	}
	return new Proxy({}, {
		get(target, key) {
			if (key === 'tabColumns') {
				return tabColumns()
			}
			const found = current()[key]
			return typeof found === 'function' ? found.bind(current()) : found
		},
		has(target, key) {
			return key === 'tabColumns' || key in current()
		},
	})
}

/**
 * Third data mode for CnIndexPage: a NAMED source.
 *
 * The page already knew two ways to get rows — fetch OpenRegister objects from
 * `register` + `schema`, or accept them as `:objects`. Neither reaches a list
 * that is not an OpenRegister object and not already in a parent's hands, so
 * those lists became `type: "custom"` pages whose only real job was loading
 * rows from somewhere else.
 *
 * `source` closes that: the manifest names a source and the index loads it.
 *
 * Precedence is deliberate and narrow. NON-EMPTY `:objects` still wins, so a
 * parent that hands rows down is never overridden by a source it did not ask
 * for; and a source wins over `register`/`schema`, because naming both is a
 * contradiction and silently self-fetching would render the WRONG list rather
 * than an obviously empty one.
 *
 * Note the test is "has rows", not "was the prop passed" — `useSelfFetchList`
 * uses the latter. The difference only shows for `:objects="[]"` alongside a
 * source, where the source wins; that is the useful reading of an empty array
 * next to an explicit source name.
 *
 * Quick filters (cn-tasks-entity-source): a source may supply its own tabs
 * (`quickFilters`, same `{ label, filter, default? }` shape the manifest
 * uses). A manifest that declares `config.quickFilters` still wins. The
 * active tab's filter is merged OVER `sourceConfig` into every load, tab
 * winning on a colliding key, the same precedence self-fetch gives its tabs.
 * The default tab is seeded BEFORE the watcher registers, so mounting issues
 * exactly one request. Single mode only: `quickFilterMultiple` unions filter
 * maps for an OpenRegister query, which a source loader has no grammar for.
 *
 * 🔑 TOKENS RESOLVE HERE TOO. A tab filter is a filter, and a manifest author
 * writing `{ dueBefore: '@today+7d' }` has no way of knowing that the page
 * behind the label happens to be a named source rather than a self-fetch.
 * Without this the literal string `@today+7d` went over the wire, and a
 * source's server either rejected it or, worse, quietly answered the wrong
 * window: dossiq's "Due this week" lens is exactly that shape. Self-fetch
 * resolved tokens from the first day; this closes the gap rather than
 * teaching manifests which pages may use them.
 *
 * @param {object} props The CnIndexPage props.
 * @param {object} [options] Wiring handed down by CnIndexPage's setup.
 * @param {import('vue').Ref<number|null>} [options.activeQuickFilterIndex]
 *   The shared tab-index ref `useSelfFetchList` owns (it exists even when
 *   self-fetch is off); this composable seeds and watches it.
 * @param {import('vue').Ref<object>} [options.activeFilters] The sidebar's
 *   chosen values, `{ fieldKey: values }`. Mapped through the source's
 *   `searchFields` declaration into loader arguments and merged into every
 *   load, so a manifest page's sidebar narrows the SERVER's query.
 * @param {import('vue').Ref<string>} [options.searchTerm] The page's search
 *   term. A source that names a `searchParam` gets it as that argument, so the
 *   server searches; a new term reloads from the first page.
 *
 * @return {object} { isNamedSource, namedSource, namedRows, namedLoading, namedQuickFilters, namedReload, namedFirstLoad }
 */
export function useNamedSource(props, options = {}) {
	const objectsProvided = !!(props.objects && props.objects.length > 0)
	const declaredTabs = withPersonalLenses(props.quickFilters, props.personalLenses)
	const hasTabSources = Array.isArray(declaredTabs) && declaredTabs.some(tabHasSource)
	// A copy on a page whose tabs read their own sources: it is refreshed in
	// place when `quickFilters` change (below), and a prop is never mutated.
	const ownTabs = hasTabSources ? [...declaredTabs] : declaredTabs
	const isNamedSource = (!!props.entitySource || hasTabSources) && !objectsProvided
	// A MIXED page names its own register and schema and no page source: its
	// plain tabs keep listing the register's objects, and only a tab that names
	// an `entitySource` reads that source.
	const mixed = hasTabSources && !props.entitySource && !!(props.register && props.schema)

	if (!isNamedSource) {
		return {
			isNamedSource: false,
			namedSource: null,
			namedRows: computed(() => []),
			namedLoading: computed(() => false),
			namedQuickFilters: null,
			namedReload: () => {},
			namedFirstLoad: Promise.resolve(),
		}
	}

	const cnTranslate = inject('cnTranslate', null)
	const translate = (text) => (typeof cnTranslate === 'function' ? cnTranslate(text) : text)
	const pageSource = props.entitySource ? resolveIndexSource(props.entitySource, props.sourceConfig, { translate }) : null
	// A tab that names its own `entitySource` reads its own source, resolved
	// once; the others read the page's.
	const resolveTabSources = (list) => list.map((tab) => (tabHasSource(tab) ? resolveIndexSource(tab.entitySource, tab.sourceConfig || {}, { translate }) : null))
	const tabSourceList = hasTabSources ? resolveTabSources(ownTabs) : []
	const activeIndexRef = options.activeQuickFilterIndex || null
	const activeTabIndex = () => (activeIndexRef && activeIndexRef.value !== null && activeIndexRef.value !== undefined ? activeIndexRef.value : -1)
	// On a mixed page the source answers only while a tab that names one is active.
	const activeTabReads = () => tabHasSource((withPersonalLenses(props.quickFilters, props.personalLenses) || [])[activeTabIndex()])
	const namedActive = mixed ? computed(activeTabReads) : true
	const source = hasTabSources
		? tabSwitchingSource(ownTabs, tabSourceList, pageSource, activeTabIndex)
		: pageSource

	// An unknown source name resolves to null and was already warned about.
	// The page then behaves as an empty index rather than throwing.
	if (!source) {
		return {
			isNamedSource: namedActive,
			namedSource: null,
			namedRows: computed(() => []),
			namedLoading: computed(() => false),
			namedQuickFilters: null,
			namedReload: () => {},
			namedFirstLoad: Promise.resolve(),
		}
	}

	// Effective tabs: the manifest's own strip wins, the source's is the
	// default. Both flow into the SAME load-merge below, so a manifest tab
	// can steer a source loader too.
	const manifestTabs = (Array.isArray(ownTabs) && ownTabs.length > 0)
		? ownTabs
		: null
	const sourceTabs = (Array.isArray(source.quickFilters) && source.quickFilters.length > 0)
		? source.quickFilters
		: null
	const tabs = manifestTabs || sourceTabs
	const activeIndex = options.activeQuickFilterIndex || null
	const activeFilters = options.activeFilters || null
	// On a page whose tabs read their own sources, `source` switches with the
	// tab, so these options are wired when ANY of its sources has them and are
	// read off the active source on every load.
	const allSources = hasTabSources ? [pageSource, ...tabSourceList].filter(Boolean) : [source]
	const searches = (s) => typeof s.searchParam === 'string' && s.searchParam !== ''
	const pages = (s) => s.pages === true
	const sorts = (s) => typeof s.sortParam === 'function'
	const searchTerm = allSources.some(searches) ? (options.searchTerm || null) : null
	// A source that pages (`pages: true`) gets the page as `limit` and
	// `offset`, from the pager the page draws for it.
	const paging = allSources.some(pages) ? (options.paging || null) : null
	// A source that sorts on the server (`sortParam`) gets the header's order
	// as request parameters.
	const sort = allSources.some(sorts) ? (options.sort || null) : null
	// The route, when the host has a router: its query is read on every load
	// and a new query reloads. Without one, `window.location.search` is read.
	const vm = getCurrentInstance()?.proxy
	const routeQuery = () => (vm && vm.$route ? vm.$route.query : null)

	// Seed the default tab before the watcher below registers: the mount load
	// already carries this tab's filter, so the seed must not fire a second
	// request. `useSelfFetchList` resolved the index from the PROP only, so
	// source-supplied tabs arrive with the ref still null.
	if (tabs && activeIndex && activeIndex.value === null) {
		const di = tabs.findIndex((tab) => tab && tab.default === true)
		activeIndex.value = di >= 0 ? di : 0
	}

	// A tab that reads its own source pages at its own `sourceConfig.limit`;
	// seeded before the paging watcher registers, so the mount load uses it.
	const tabPageSize = () => {
		const tab = ownTabs[activeTabIndex()]
		const limit = Number(tabHasSource(tab) ? tab.sourceConfig && tab.sourceConfig.limit : props.sourceConfig && props.sourceConfig.limit)
		return limit > 0 ? limit : 20
	}
	if (paging && hasTabSources && paging.value.limit !== tabPageSize()) {
		paging.value = { ...paging.value, limit: tabPageSize() }
	}

	// The same three bags `useSelfFetchList` injects, so a token means the
	// same thing on both kinds of page. They default to null/absent, so a
	// host that provides none is unaffected and `@today` still works: that
	// one needs no context at all.
	const objectCtxRaw = inject('cnObjectContext', null)
	const workspaceCtxRaw = inject('cnWorkspaceContext', null)
	const appConfigRaw = inject('cnAppConfig', null)
	const unwrapCtx = (v) => ((v && typeof v === 'object' && 'value' in v) ? v.value : v)

	/**
	 * Build the token-resolution ctx from the injected bags, unwrapping refs.
	 *
	 * @return {object} The ctx `{ objectId?, object?, workspace, config }`.
	 */
	const tokenCtx = () => {
		const objCtx = unwrapCtx(objectCtxRaw)
		const base = (objCtx && typeof objCtx === 'object') ? { ...objCtx } : {}
		base.workspace = unwrapCtx(workspaceCtxRaw) || {}
		base.config = unwrapCtx(appConfigRaw) || {}
		return base
	}

	/**
	 * Load the source with the active tab's filter merged over the page's
	 * `sourceConfig` (tab wins on a colliding key), tokens resolved.
	 *
	 * The ctx is rebuilt on every load rather than captured once, the same
	 * way `useSelfFetchList` does it: `@today` has to mean today at the
	 * moment of the fetch, not at the moment the page mounted, and a tab
	 * left open across midnight would otherwise keep asking for yesterday.
	 *
	 * @return {Promise<void>} Resolves when the load settles.
	 */
	const loadActive = async () => {
		// A plain tab of a mixed page lists the register's objects: no source read.
		if (mixed && !activeTabReads()) {
			return
		}
		const idx = activeIndex ? activeIndex.value : null
		const tab = (tabs && idx !== null && idx !== undefined) ? tabs[idx] : null
		// 🔑 THE FIELD NARROWS WITHIN THE LENS, SO IT IS MERGED LAST. A lens
		// sets the question ("unclaimed work"); a field narrows the answer
		// ("on this case"). On the rare colliding key the field wins, because
		// it is the thing the person just chose and can see selected, unless
		// the field still holds the page's default (fieldParamsUnderLens). Both
		// reach the SERVER: nothing here reduces a fetched page.
		// A declared range is the exception: where the lens and the field
		// both set a bound, the field narrows WITHIN the lens's window, so a
		// default "Due by" month cannot widen "Due this week" (dossiq#5393).
		const tabConfig = tabHasSource(tab) ? (tab.sourceConfig || {}) : null
		const { searchFields: configSearchFields, ...sourceConfig } = tabConfig || { ...pagePathValues(props), ...(props.sourceConfig || {}) }
		const ctx = tokenCtx()
		const declared = declaredSearchFields(source, configSearchFields)
		const lensFilter = (tab && tab.filter) || {}
		const lens = resolveFilterTokens({ ...lensFilter }, ctx)
		const defaults = props.defaultFilters && typeof props.defaultFilters === 'object'
			? searchFieldParams(declared, resolveFilterTokens(props.defaultFilters, ctx), props.entitySource)
			: {}
		const fields = narrowRangesWithinLens(
			lens,
			resolveFilterTokens(
				fieldParamsUnderLens(
					searchFieldParams(declared, activeFilters ? activeFilters.value : null, props.entitySource),
					lensFilter,
					defaults,
				),
				ctx,
			),
			declared,
		)
		const config = resolveFilterTokens(
			{
				...sourceConfig,
				...lens,
				...fields,
				...(searchTerm && searchTerm.value && searches(source) ? { [source.searchParam]: searchTerm.value } : {}),
				...(paging && pages(source) ? { limit: paging.value.limit, offset: (paging.value.page - 1) * paging.value.limit } : {}),
				...((sort && sort.value && sort.value.key && sorts(source)) ? (source.sortParam(sort.value.key, sort.value.order) || {}) : {}),
				// A link's narrowing holds while it is in the address: merged
				// last, over the tab, so `?scope=all&flow=` is not undone by
				// the default "Assigned to me" tab.
				...routeQueryParams(source, routeQuery()),
			},
			ctx,
		)
		try {
			await source.load(config)
		} catch (error) {
			// Surfaced, not swallowed: a failed load and an empty source look
			// identical in the table, and only one of them is a problem.
			// eslint-disable-next-line no-console
			console.error(`[CnIndexPage] entitySource "${(tabHasSource(tab) && tab.entitySource) || props.entitySource}" failed to load`, error)
		}
	}

	// Settles when the mount's load has: the tab counts wait for it, so the
	// rows are not read beside one count request per tab.
	let firstLoadSettled
	const firstLoad = new Promise((resolve) => {
		firstLoadSettled = resolve
	})
	onMounted(() => loadActive().finally(firstLoadSettled))

	// A dialog that acted on a row (CnActionDialog, CnAssignDialog) signals
	// `cn:page:refresh`; the rows it changed are read again.
	const onPageRefresh = () => loadActive()
	onMounted(() => subscribe('cn:page:refresh', onPageRefresh))
	onUnmounted(() => unsubscribe('cn:page:refresh', onPageRefresh))

	// Registered AFTER the seed above, so only a person switching tabs
	// reloads. Without tabs there is nothing to watch.
	/**
	 * Reload for a new query: on a paging source back to page 1, which
	 * reloads through the paging watcher below.
	 *
	 * @return {void}
	 */
	function reloadFromFirstPage() {
		if (paging && pages(source) && paging.value.page !== 1) {
			paging.value = { ...paging.value, page: 1 }
			return
		}
		loadActive()
	}

	if (tabs && activeIndex) {
		watch(activeIndex, () => {
			// A paging tab starts on page 1 at its own page size; the paging
			// watcher then reloads.
			if (paging && hasTabSources && pages(source) && (paging.value.page !== 1 || paging.value.limit !== tabPageSize())) {
				paging.value = { ...paging.value, page: 1, limit: tabPageSize() }
				return
			}
			reloadFromFirstPage()
		})
	}

	// Tabs that change after mount: each tab's source is resolved again, in
	// the same arrays the tab-switching source reads, and the active tab reloads.
	if (hasTabSources) {
		watch(() => withPersonalLenses(props.quickFilters, props.personalLenses), (next) => {
			const list = Array.isArray(next) ? next : []
			ownTabs.splice(0, ownTabs.length, ...list)
			tabSourceList.splice(0, tabSourceList.length, ...resolveTabSources(list))
			reloadFromFirstPage()
		})
	}

	// A sidebar choice is a new QUERY, not a new view of the page already
	// fetched, so it reloads. `deep` because the map is rewritten key by key
	// and a shallow watch misses a second value added to the same field.
	if (activeFilters) {
		watch(activeFilters, reloadFromFirstPage, { deep: true })
	}

	// A source can start the search box with a term of its own (the search
	// source's `?q=`); seeded before the watcher, so the mount load carries it.
	if (searchTerm && searchTerm.value === '' && typeof source.initialSearch === 'function') {
		searchTerm.value = String(source.initialSearch() || '')
	}

	if (searchTerm) {
		watch(searchTerm, () => (searches(source) ? reloadFromFirstPage() : undefined))
	}

	// A new address query on the same page (a second report link) is a new query.
	if (vm && vm.$route && Array.isArray(source.queryParams) && source.queryParams.length > 0) {
		watch(() => JSON.stringify(routeQueryParams(source, routeQuery())), reloadFromFirstPage)
	}

	// A new register or schema chosen for an endpoint whose url names them is a new query.
	watch(() => JSON.stringify(pagePathValues(props)), reloadFromFirstPage)

	// A new order is a new query: back to page 1.
	if (sort) {
		watch(sort, () => (sorts(source) ? reloadFromFirstPage() : undefined), { deep: true })
	}

	// A new page, or a new page size, is a new request. A new tab or filter
	// first returns to page 1, which reloads through here.
	if (paging) {
		watch(paging, () => (pages(source) ? loadActive() : undefined), { deep: true })
	}

	// No manual invalidation tick here on purpose. The adapters read from a
	// reactive store, so a computed that calls into them tracks it the ordinary
	// way. A hand-cranked counter would REPLACE that reactivity rather than add
	// to it, and would then miss every update that did not go through load() —
	// a flow renamed in the editor, for instance.
	return {
		// A ref on a mixed page, true while a tab that names a source is active.
		isNamedSource: namedActive,
		namedSource: source,
		namedRows: computed(() => source.rows() || []),
		namedLoading: computed(() => source.loading()),
		namedFirstLoad: firstLoad,
		// The tabs the page should RENDER: the manifest's when it declared
		// any (the strip then also drives self-authored filters), else the
		// source's own. Null when neither exists.
		namedQuickFilters: tabs,
		// Read the active tab again (the header's Refresh).
		namedReload: loadActive,
	}
}
