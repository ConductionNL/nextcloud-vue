import { computed, isRef, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useObjectStore } from '../store/index.js'
import { facetFilterParams } from '../utils/facets.js'
import { loadMyTeam } from '../utils/myTeam.js'
import { MY_TEAM_TOKEN } from '../utils/resolveFilterTokens.js'

/**
 * Composable for managing list view state with full objectStore integration.
 *
 * When called with an `objectType` string, connects to the objectStore and handles
 * schema loading, collection fetching, sidebar wiring, and all event handlers
 * automatically. Everything a `CnIndexPage`-based list view needs is returned
 * directly — no additional computed properties or methods required in the component.
 *
 * Backward-compatible: existing `useListView(options)` and `useListView()` calls
 * continue to work without modification.
 *
 * @param {string|Function|object} [objectTypeOrOptions] Object type slug (new API), a getter or ref returning one (the list follows it when it changes), or a legacy options object
 * @param {object} [options] Options (new API only)
 * @param {object|null} [options.objectStore] Custom object store instance (from createObjectStore). When provided, uses this store instead of the default useObjectStore(). Required when the app uses createObjectStore with a custom store ID.
 * @param {object|null} [options.sidebarState] Sidebar state object from `inject('sidebarState')`. When provided, the composable wires and unwires the sidebar automatically on mount/unmount.
 * @param {number} [options.defaultPageSize] Default `_limit` sent to the API
 * @param {number} [options.debounceMs] Search debounce in milliseconds
 * @param {object} [options.defaultSort] Default sort applied on mount e.g. `{ key: 'createdAt', order: 'desc' }`
 * @param {() => ({key: string, order?: string}|null)} [options.fallbackOrder] Getter returning `{ key, order }` (or null). Sent as `_order` while no sort is chosen, so a ranked list is ordered by the server across pages.
 * @param {Array<{key: string, order: 'asc'|'desc'}>} [options.defaultSortKeys] Default MULTI-column sort applied on mount (ordered priority list). Takes precedence over `defaultSort` when both are given; used e.g. to restore a sort persisted in the route query.
 * @param {Array<string>|null} [options.defaultVisibleColumns] Initial visible-column key set. Seeds the sidebar's Columns tab with the curated default (e.g. a manifest `columns` list) so toggles add/remove from it. Omit (or `null`) for schema-driven tables where every column starts visible.
 * @param {object} [options.defaultActiveFilters] Initial facet-filter map, e.g. to restore filters persisted in the route query on mount.
 * @param {string} [options.defaultSearchTerm] Initial search term, e.g. to restore `_search` from the route query on mount.
 * @param {() => string[]} [options.localFilterKeys] Filter keys the page narrows by itself; they stay out of the fetch query. Default none.
 * @param {object|(() => object)} [options.fixedFilters] A filter map (or getter returning one) merged into every fetch AFTER the user's facet filters, so the fixed entries always win. Used e.g. by `CnIndexPage` to apply a route-param-scoped `pages[].config.filter`. Default `{}` — omitting it is behaviourally identical to before.
 * @param {Array<string>|(() => Array<string>)} [options.extend] OpenRegister `_extend[]` values (or a getter returning them) forwarded on every fetch, e.g. `['calculations']` so a schema's `materialise: false` calculations are evaluated and can be shown as columns. Default `[]` — omitting it sends no `_extend` at all, exactly as before.
 * @param {(term: string) => (SearchReading|null|Promise<SearchReading|null>)} [options.searchInterpreter] Reads a typed search before it is sent, e.g. a phone number becomes a filter on a normalised field. Its answer `{ search?, filters?, note? }` replaces `_search` with `search` (none when empty), adds `filters` and gives the page `searchNote`; `null` (or a throw) sends the term as typed.
 * @return {object} Reactive state and event handlers
 *
 * @example
 * // New API — minimal
 * const { schema, objects, loading, pagination,
 *         onSearch, onSort, onFilterChange, onPageChange, refresh } = useListView('client')
 *
 * @example
 * // New API — with sidebar wiring
 * const list = useListView('client', {
 *   sidebarState: inject('sidebarState', null),
 * })
 *
 * @example
 * // Legacy API — still works
 * const { searchTerm, filters, onSearchInput, toggleSort } = useListView({
 *   objectType: 'client',
 *   fetchFn: (type, params) => objectStore.fetchCollection(type, params),
 * })
 */
export function useListView(objectTypeOrOptions, options) {
	// Backward compat: if first arg is an object or absent, delegate to legacy implementation
	if (!objectTypeOrOptions || (typeof objectTypeOrOptions === 'object' && !isRef(objectTypeOrOptions))) {
		return useLegacyListView(objectTypeOrOptions || {})
	}

	// ── New API ──────────────────────────────────────────────────────────
	// A string, a ref or a getter: a getter lets the page switch object type
	// (a folder carrying its own schema) without re-creating the list.
	const typeSource = objectTypeOrOptions
	const isDynamicType = typeof typeSource !== 'string'
	const getType = () => (isRef(typeSource) ? typeSource.value : (typeof typeSource === 'function' ? typeSource() : typeSource))
	const opts = options || {}
	const sidebarState = opts.sidebarState || null

	const objectStore = opts.objectStore || useObjectStore()

	// ── State refs ───────────────────────────────────────────────────────
	const schema = ref(null)
	const searchTerm = ref(opts.defaultSearchTerm || '')
	// `sortKeys` is the source of truth (ordered multi-column priority list);
	// `sortKey`/`sortOrder` are kept as a primary-entry mirror so every
	// existing reader of the pre-multi-sort refs keeps working unchanged.
	const initialSortKeys = Array.isArray(opts.defaultSortKeys) && opts.defaultSortKeys.length > 0
		? opts.defaultSortKeys
		: (opts.defaultSort?.key ? [{ key: opts.defaultSort.key, order: opts.defaultSort.order || 'asc' }] : [])
	const sortKeys = ref(initialSortKeys)
	const sortKey = ref(initialSortKeys[0]?.key || null)
	const sortOrder = ref(initialSortKeys[0]?.order || 'asc')
	const activeFilters = ref((opts.defaultActiveFilters && typeof opts.defaultActiveFilters === 'object') ? opts.defaultActiveFilters : {})
	// Seed the visible-column set to the configured columns so the sidebar's
	// Columns tab reflects the curated default and toggles add/remove from it.
	// `null` (no seed) means "all columns visible" (schema-driven tables).
	const visibleColumns = ref(opts.defaultVisibleColumns ?? null)
	const pageSize = ref(opts.defaultPageSize || 20)

	// ── Computed refs from the store ─────────────────────────────────────
	const objects = computed(() => objectStore.collections[getType()] || [])
	// True from creation until the mount sequence below has issued its first
	// fetch. The store's own flag only goes up once `fetchCollection` runs, and
	// `onMounted` awaits `fetchSchema()` first — so for the length of that round
	// trip the list was "not loading" with zero rows, and every consumer
	// rendered its empty state ("No log entries to show") before any data had
	// been asked for. Folded into `loading` rather than exposed separately so
	// existing consumers get the fix without touching their templates.
	const bootstrapping = ref(true)
	const loading = computed(() => bootstrapping.value || objectStore.loading[getType()] || false)
	const pagination = computed(() => objectStore.pagination[getType()] || { total: 0, page: 1, pages: 1, limit: 20 })
	// Facets are computed by the platform over the whole query rather than the
	// loaded page, so anything that needs the complete set of values for a
	// field (a folder pane grouping by it, say) reads them here rather than
	// deriving them from `objects`, which is only the current page.
	const facets = computed(() => objectStore.facets[getType()] || {})
	// Personal-lens reports of the latest response (`{ recent: { available, reason } }`).
	// @spec openspec/specs/personal-lens-availability/spec.md#requirement-a-list-response-carries-the-report-of-the-lenses-it-was-asked-for
	const lenses = computed(() => (objectStore.lenses && objectStore.lenses[getType()]) || {})
	// Outcome of the latest `refresh()`: the store's error for it, or null once
	// it succeeded or a later fetch stored new rows. The store keeps the previous
	// rows on a failed fetch, so this is how a consumer tells stale rows from
	// current ones.
	const error = ref(null)
	let refreshSeq = 0
	// The mount's schema request, and whether it is still in flight.
	let schemaLoading = null
	let schemaPending = false
	let pendingRefreshes = 0

	// Whether this register/schema's schema asks for facets, as the last visit
	// found: the store adds `_facets` only once it holds the schema, so with
	// this hint the mount's first page can go out beside the schema request.
	function facetableHintKey() {
		const config = objectStore.objectTypeRegistry && objectStore.objectTypeRegistry[getType()]
		return config && config.register && config.schema ? `cn-list-facetable:${config.register}/${config.schema}` : null
	}
	function readFacetableHint() {
		try {
			const key = facetableHintKey()
			const value = key ? window.localStorage.getItem(key) : null
			return value === '1' ? true : (value === '0' ? false : null)
		} catch {
			return null
		}
	}
	function writeFacetableHint(facetable) {
		try {
			const key = facetableHintKey()
			if (key) {
				window.localStorage.setItem(key, facetable ? '1' : '0')
			}
		} catch {
			// Storage unavailable (private mode, quota): the next mount waits for the schema.
		}
	}

	let searchTimeout = null

	// The interpreter's answer for the last term it read: `{ term, reading }`.
	const searchReading = ref(null)
	let pendingReading = null

	// ── Param construction ───────────────────────────────────────────────

	/**
	 * Resolve `opts.fixedFilters` to a plain map. Accepts a plain object OR a
	 * function/getter returning one (so callers can derive it from reactive
	 * sources — e.g. route params — and have it re-read on every fetch).
	 *
	 * @return {object} The fixed-filter map (may be empty).
	 */
	function resolveFixedFilters() {
		const f = typeof opts.fixedFilters === 'function' ? opts.fixedFilters() : opts.fixedFilters
		return (f && typeof f === 'object') ? f : {}
	}

	/**
	 * Resolve `opts.extend` to a list of non-empty strings.
	 *
	 * Accepts an array or a getter returning one, so a caller can re-scope it
	 * between fetches the way `fixedFilters` allows.
	 *
	 * @return {Array<string>} The `_extend[]` values, possibly empty.
	 */
	function resolveExtend() {
		const e = typeof opts.extend === 'function' ? opts.extend() : opts.extend
		if (!Array.isArray(e)) {
			return []
		}
		return e.filter((v) => typeof v === 'string' && v !== '')
	}

	/**
	 * Build API fetch params from current reactive state.
	 *
	 * @param {number} page Page number to request
	 * @return {object} Params object ready to pass to fetchCollection
	 */
	function buildParams(page) {
		const params = { _limit: pageSize.value, _page: page }
		const reading = currentReading()

		if (reading) {
			if (typeof reading.search === 'string' && reading.search !== '') {
				params._search = reading.search
			}
		} else if (searchTerm.value) {
			params._search = searchTerm.value
		}

		if (sortKeys.value.length > 0) {
			// Object key insertion order = sort priority order, matching
			// OpenRegister's `_order` format exactly (`ObjectsController::
			// normalizeOrderParameter` / `MagicMapper`'s ordering loop). A
			// single active key produces byte-identical output to before.
			params._order = Object.fromEntries(sortKeys.value.map((k) => [k.key, k.order]))
		} else {
			const fallback = typeof opts.fallbackOrder === 'function' ? opts.fallbackOrder() : null
			if (fallback && fallback.key) {
				params._order = { [fallback.key]: fallback.order || 'asc' }
			}
		}

		const localOnly = typeof opts.localFilterKeys === 'function' ? opts.localFilterKeys() : []
		for (const [key, values] of Object.entries(activeFilters.value)) {
			// A key the page narrows by itself (facets from their own endpoint) never goes to the server.
			if (Array.isArray(localOnly) && localOnly.includes(key)) {
				continue
			}
			// Single-value arrays are unwrapped to scalar params; the
			// missing-value option becomes `<key>_isnull=true`.
			Object.assign(params, facetFilterParams(key, values))
		}

		// Fixed filters (e.g. a route-param-scoped `pages[].config.filter`) are
		// merged LAST so they always win over a colliding facet `activeFilter`.
		// Repeated `_extend[]`, serialized by the shared query builder. Set
		// before the fixed filters so an explicit `_extend` in a filter map
		// still wins, matching every other key's precedence here.
		const extend = resolveExtend()
		if (extend.length > 0) {
			params._extend = extend
		}

		if (reading && reading.filters && typeof reading.filters === 'object') {
			Object.assign(params, reading.filters)
		}

		for (const [key, value] of Object.entries(resolveFixedFilters())) {
			if (value !== undefined && value !== null && value !== '') {
				params[key] = value
			}
		}

		return params
	}

	/**
	 * The interpreter's reading of the current term, or null when there is
	 * none, it is for another term, or the term goes as typed.
	 *
	 * @return {SearchReading|null} The reading.
	 */
	function currentReading() {
		const held = searchReading.value
		if (!held || !searchTerm.value || held.term !== searchTerm.value) {
			return null
		}
		return held.reading
	}

	/**
	 * Ask `opts.searchInterpreter` about the current term once per term.
	 *
	 * @return {Promise<void>}
	 */
	async function interpretSearch() {
		const term = searchTerm.value
		if (typeof opts.searchInterpreter !== 'function' || !term) {
			searchReading.value = null
			return
		}
		if (searchReading.value && searchReading.value.term === term) {
			return
		}
		// Fetches started while the term is being read wait for the same answer.
		if (!pendingReading || pendingReading.term !== term) {
			const promise = (async () => {
				try {
					return await opts.searchInterpreter(term)
				} catch {
					return null
				}
			})()
			pendingReading = { term, promise }
		}
		const reading = await pendingReading.promise
		if (searchTerm.value === term) {
			searchReading.value = { term, reading: (reading && typeof reading === 'object') ? reading : null }
		}
	}

	// ── Fetch ────────────────────────────────────────────────────────────

	/**
	 * Fetch the collection using current state params and update sidebar facet data.
	 * Only the most recently started refresh sets `error`, so an older response
	 * settling late cannot override a newer one's outcome.
	 *
	 * @param {number} [page] Page to fetch
	 * @return {Promise<void>}
	 * @spec openspec/specs/list-waits-for-its-schema/spec.md#requirement-a-list-fetch-waits-for-the-schema-the-mount-is-loading
	 */
	async function refresh(page = 1) {
		return runRefresh(page, null)
	}

	/**
	 * `refresh()`, or with `facets` (true/false) the mount's first page sent
	 * before the schema is in, asking for facets as the last visit found.
	 *
	 * @param {number} page Page to fetch
	 * @param {boolean|null} facets The facetable hint, or null to wait for the schema
	 * @return {Promise<void>}
	 * @spec openspec/specs/list-waits-for-its-schema/spec.md#requirement-a-list-fetch-waits-for-the-schema-the-mount-is-loading
	 */
	async function runRefresh(page, facets) {
		// The store asks for facets only once it holds the schema, so a refresh
		// that starts while the mount is still loading it (a watcher applying
		// default filters, say) waits for it.
		if (facets === null && schemaPending) {
			await schemaLoading.catch(() => null)
		}
		const seq = ++refreshSeq
		// Only a page with an interpreter waits; every other fetch starts in
		// the same tick as before.
		if (typeof opts.searchInterpreter === 'function') {
			await interpretSearch()
		}
		// This call's own result. `errors[getType()]` is shared by every call
		// for the type and is not cleared on success, so it cannot say which
		// request failed; it is only the fallback for a store that ignores
		// `options.outcome`.
		const outcome = {}
		pendingRefreshes++
		try {
			// A `@myTeam` filter read before the team is in would go out as the
			// literal token: wait for the team and build the params again.
			let params = buildParams(page)
			if (Object.values(params).some((value) => value === MY_TEAM_TOKEN || (Array.isArray(value) && value.includes(MY_TEAM_TOKEN)))) {
				await loadMyTeam()
				params = buildParams(page)
			}
			const schemaNow = objectStore.schemas && objectStore.schemas[getType()]
			const wantsFacets = facets === null
				? Boolean(schemaNow && schemaNow.properties && Object.values(schemaNow.properties).some((property) => property && property.facetable))
				: facets
			if (wantsFacets && !params._facets) {
				params._facets = 'extend'
			}
			// Named here rather than left to the store, so a read sent before the
			// schema was in and one sent after it are the same query, which the
			// store shares while it is in flight.
			await objectStore.fetchCollection(getType(), params, { outcome })
		} catch (e) {
			if (seq === refreshSeq) {
				error.value = e
			}
			throw e
		} finally {
			pendingRefreshes--
		}
		if (seq === refreshSeq) {
			error.value = ('error' in outcome) ? outcome.error : (objectStore.errors?.[getType()] || null)
		}
	}

	// A fetch outside `refresh()` (e.g. the live-updates refetch) that stores
	// new rows recovers the list from an earlier failure. Rows written while
	// a refresh is pending are left to that refresh, which decides `error`.
	watch(
		() => objectStore.collections[getType()],
		() => {
			if (pendingRefreshes === 0) {
				error.value = null
			}
		},
		{ flush: 'sync' },
	)

	// ── Event handlers ───────────────────────────────────────────────────

	/**
	 * Handle search input. Debounced by `options.debounceMs` (default 300 ms).
	 *
	 * @param {string} value New search string
	 */
	function onSearch(value) {
		searchTerm.value = value
		clearTimeout(searchTimeout)
		searchTimeout = setTimeout(() => refresh(1), opts.debounceMs || 300)
	}

	/**
	 * Handle sort change. Updates sort state and triggers refresh.
	 *
	 * Accepts CnDataTable's extended `sort` event payload: `keys` (the full
	 * ordered multi-column list) is used when present; a legacy caller
	 * passing only `{ key, order }` (no `keys`) still works exactly as
	 * before — it's normalised to a single-entry `sortKeys` list.
	 *
	 * @param {{key: string|null, order: string|null, keys?: Array<{key: string, order: string}>}} sort New sort definition.
	 */
	function onSort({ key, order, keys }) {
		const nextKeys = Array.isArray(keys) ? keys : (key ? [{ key, order: order || 'asc' }] : [])
		sortKeys.value = nextKeys
		sortKey.value = nextKeys[0]?.key ?? null
		sortOrder.value = nextKeys[0]?.order ?? 'asc'
		refresh(1)
	}

	/**
	 * Handle filter change for a single key. Empty arrays remove the key.
	 *
	 * @param {string} key Filter key (maps to API param name)
	 * @param {Array} values Selected filter values
	 */
	function onFilterChange(key, values) {
		if (!values || values.length === 0) {
			const updated = { ...activeFilters.value }
			delete updated[key]
			activeFilters.value = updated
		} else {
			activeFilters.value = { ...activeFilters.value, [key]: values }
		}
		refresh(1)
	}

	/**
	 * Handle page navigation.
	 *
	 * @param {number} page Page number to navigate to
	 */
	function onPageChange(page) {
		refresh(page)
	}

	/**
	 * Add the next page after the rows already loaded, for a view that shows
	 * every row at once (the board). Does nothing on the last page. A refresh
	 * started while the page is in flight drops it.
	 *
	 * @return {Promise<void>}
	 */
	async function loadMore() {
		const current = pagination.value
		const next = Number(current.page || 1) + 1
		if (next > Number(current.pages || 1)) {
			return
		}
		const seq = refreshSeq
		await objectStore.fetchCollection(getType(), buildParams(next), {
			append: true,
			isCurrent: () => seq === refreshSeq,
		})
	}

	/**
	 * Handle page-size change. Resets to page 1.
	 *
	 * @param {number} size New page size
	 */
	function onPageSizeChange(size) {
		pageSize.value = size
		refresh(1)
	}

	// ── Sidebar wiring ───────────────────────────────────────────────────

	function setupSidebar() {
		if (!sidebarState) {
			return
		}
		sidebarState.active = true
		sidebarState.schema = schema.value
		sidebarState.searchValue = searchTerm.value
		sidebarState.activeFilters = {}
		sidebarState.onSearch = onSearch
		sidebarState.onColumnsChange = (cols) => {
			visibleColumns.value = cols
		}
		sidebarState.onFilterChange = ({ key, values }) => onFilterChange(key, values)
	}

	function teardownSidebar() {
		if (!sidebarState) {
			return
		}
		sidebarState.active = false
		sidebarState.schema = null
		sidebarState.activeFilters = {}
		sidebarState.facetData = {}
		sidebarState.onSearch = null
		sidebarState.onColumnsChange = null
		sidebarState.onFilterChange = null
	}

	// Push facet data to sidebar after each store update
	if (sidebarState) {
		watch(
			() => objectStore.facets[getType()],
			(facets) => {
				sidebarState.facetData = facets || {}
			},
		)
	}

	// A dynamic object type that changes starts that type's list from page 1
	// with its own schema.
	if (isDynamicType) {
		watch(getType, async (next, prev) => {
			if (!next || next === prev) {
				return
			}
			schema.value = null
			schema.value = await objectStore.fetchSchema(next)
			await refresh(1)
		})
	}

	// ── Lifecycle ────────────────────────────────────────────────────────

	onMounted(async () => {
		try {
			// The first page goes out beside the schema request: with facets when
			// the schema the store already holds, or the last visit, says the
			// schema asks for them; else, when the register and schema are known,
			// without. A guess the schema contradicts reads the page again, with
			// facets. An unknown pair with nothing known about it waits for the schema.
			const held = objectStore.schemas && objectStore.schemas[getType()]
			const known = facetableHintKey() !== null
			const hint = held
				? Boolean(held.properties && Object.values(held.properties).some((property) => property && property.facetable))
				: (readFacetableHint() ?? (known ? false : null))
			schemaPending = true
			schemaLoading = Promise.resolve(objectStore.fetchSchema(getType()))
			const early = hint === null ? null : runRefresh(1, hint).then(() => true, () => false)
			try {
				schema.value = await schemaLoading
			} finally {
				schemaPending = false
			}
			if (sidebarState) {
				setupSidebar()
			}
			const facetable = Boolean(schema.value && schema.value.properties
				&& Object.values(schema.value.properties).some((property) => property && property.facetable))
			if (schema.value) {
				writeFacetableHint(facetable)
			}
			if (!early || facetable !== hint || !(await early)) {
				await refresh(1)
			}
		} finally {
			// Hand the loading state back to the store either way: a schema
			// fetch that rejects must not leave the list spinning forever.
			bootstrapping.value = false
		}
	})

	onBeforeUnmount(() => {
		clearTimeout(searchTimeout)
		teardownSidebar()
	})

	// ── Return value ─────────────────────────────────────────────────────

	return {
		// Store-derived
		schema,
		objects,
		loading,
		pagination,
		facets,
		lenses,
		error,
		// Local state
		searchTerm,
		sortKey,
		sortOrder,
		sortKeys,
		activeFilters,
		visibleColumns,
		pageSize,
		// Event handlers
		onSearch,
		onSort,
		onFilterChange,
		onPageChange,
		onPageSizeChange,
		// Explicit fetch
		refresh,
		loadMore,
		// The query the list sends (search, sort, facet filters, fixed filters),
		// built from the current state, for an export that must follow the list.
		buildParams,
		// What the search interpreter says about the term, e.g. "Searching by
		// phone number"; '' when it read nothing.
		searchNote: computed(() => {
			const note = currentReading()?.note
			return typeof note === 'string' ? note : ''
		}),
	}
}

/**
 * @typedef {object} SearchReading
 * @property {string} [search] The text sent as `_search`; empty or absent sends none.
 * @property {object} [filters] Query parameters added to the fetch.
 * @property {string} [note] A line the page shows while this reading applies.
 */

// ── Legacy implementation ─────────────────────────────────────────────────────

/**
 * Legacy `useListView(options)` implementation.
 * Preserved verbatim for backward compatibility.
 *
 * @param {object} options Legacy options object
 * @param {string} [options.objectType] The registered object type slug
 * @param {(type: string, params: object) => Promise<Array<object>>} [options.fetchFn] Function to call: (type, params) => Promise<Array>
 * @param {number} [options.debounceMs] Search debounce in milliseconds
 * @param {number} [options.pageSize] Default page size
 * @param {object} [options.defaultSort] Default sort: { key: string, order: 'asc'|'desc' }
 * @return {object} Reactive state and methods
 */
function useLegacyListView(options) {
	const searchTerm = ref('')
	const filters = ref({})
	const sortKey = ref(options.defaultSort?.key || null)
	const sortOrder = ref(options.defaultSort?.order || 'asc')
	const currentPage = ref(1)
	const pageSize = ref(options.pageSize || 20)

	let searchTimeout = null

	function buildFetchParams() {
		const params = {
			_limit: pageSize.value,
			_page: currentPage.value,
		}

		if (searchTerm.value) {
			params._search = searchTerm.value
		}

		if (sortKey.value) {
			params._order = { [sortKey.value]: sortOrder.value }
		}

		for (const [key, value] of Object.entries(filters.value)) {
			if (value !== null && value !== '' && value !== false) {
				params[key] = value
			}
		}

		return params
	}

	async function fetchData(page) {
		if (page !== undefined) {
			currentPage.value = page
		}
		const params = buildFetchParams()
		if (options.fetchFn) {
			return options.fetchFn(options.objectType, params)
		}
	}

	function onSearchInput(value) {
		searchTerm.value = value
		clearTimeout(searchTimeout)
		searchTimeout = setTimeout(() => fetchData(1), options.debounceMs || 300)
	}

	function toggleSort(key) {
		if (sortKey.value === key) {
			if (sortOrder.value === 'asc') {
				sortOrder.value = 'desc'
			} else {
				sortKey.value = null
				sortOrder.value = 'asc'
			}
		} else {
			sortKey.value = key
			sortOrder.value = 'asc'
		}
		fetchData(1)
	}

	function setFilter(key, value) {
		filters.value = { ...filters.value, [key]: value }
		fetchData(1)
	}

	function clearAllFilters() {
		searchTerm.value = ''
		filters.value = {}
		sortKey.value = options.defaultSort?.key || null
		sortOrder.value = options.defaultSort?.order || 'asc'
		fetchData(1)
	}

	function goToPage(page) {
		currentPage.value = page
		fetchData()
	}

	onBeforeUnmount(() => clearTimeout(searchTimeout))

	return {
		searchTerm,
		filters,
		sortKey,
		sortOrder,
		currentPage,
		pageSize,
		onSearchInput,
		toggleSort,
		setFilter,
		clearAllFilters,
		goToPage,
		fetch: fetchData,
		buildFetchParams,
	}
}
