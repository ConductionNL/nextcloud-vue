import { defineStore, getActivePinia } from 'pinia'
import { toRaw } from 'vue'
import { reportDiagnosticOnce, trackedFetch } from '../utils/diagnostics.js'
import { discardResponseBody } from '../utils/discardResponseBody.js'
import { genericError, networkError, parseResponseError } from '../utils/errors.js'
import { normalizeFacets } from '../utils/facets.js'
import { buildHeaders, buildQueryString, capitalize, prefixUrl } from '../utils/headers.js'
import { extractId } from '../utils/id.js'
import { readLensReports } from '../utils/lensAvailability.js'
import { forgetRelatedReads, offerRelatedRead, runningRelatedRead } from '../utils/readRelatedOnce.js'
import { dispatchObjectCreated } from '../utils/walkthroughSignals.js'
import { mergePluginActions, mergePluginGetters, mergePluginState } from './pluginMerge.js'
import { liveUpdatesPlugin } from './plugins/liveUpdates.js'

/**
 * Generic Pinia store for OpenRegister object CRUD operations.
 *
 * Provides a unified interface for managing objects across registers and schemas.
 * Apps register their object types with schema/register IDs, then use type slugs
 * for all operations. Supports plugins for sub-resources (files, audit trails, etc.).
 *
 * @example
 * // Basic usage (CRUD only)
 * import { useObjectStore } from '@conduction/nextcloud-vue'
 * const store = useObjectStore()
 *
 * @example
 * // With plugins
 * import { createObjectStore, filesPlugin, auditTrailsPlugin } from '@conduction/nextcloud-vue'
 * const useMyStore = createObjectStore('object', {
 *   plugins: [filesPlugin(), auditTrailsPlugin()],
 * })
 */

const DEFAULT_STORE_ID = 'conduction-objects'
const DEFAULT_BASE_URL = '/apps/openregister/api/objects'

// Coalesces concurrent identical fetch-by-id requests into a single network
// call: callers asking for an object already in flight share the pending
// promise instead of firing a duplicate request. The entry clears once the
// request settles. Module-scoped (not reactive state) so it never triggers
// re-renders.
//
// The key is `${storeId}::${type}::${id}`, NOT the URL alone: the resolved
// store write target is `objects[type][id]` on a specific store instance, and
// each `_requestObject` writes only its own store. Coalescing across different
// stores (e.g. the library default store vs an app's own createObjectStore)
// or different type slugs would let one caller's request satisfy another whose
// cache then never gets written — leaving that store's `objects[type][id]`
// empty. Keying by (store, type, id) dedupes only truly-identical operations.
const _inflightObjectFetches = new Map()

// Schema reads shared across store instances for a few seconds. An app's own
// store and the library's list view both read the page's schema at boot, one
// right after the other; the second takes the first's answer. Each store
// still writes its own `schemas[type]`. Short-lived on purpose: re-registering
// a type clears `schemas[type]` to read the schema afresh after an edit.
// Scoped to the pinia instance: the stores of one app share, nothing else.
const SCHEMA_SHARE_MS = 5000
const _sharedSchemaReads = new WeakMap()
const _sharedSchemaReadsWithoutPinia = new Map()

// Whole rows an options read already fetched, by object id, shared by the
// stores of one pinia: a label/colour lookup of the same objects reads them
// here instead of asking again (dossiq Cases read its status types in its own
// store, then again through the library's store). Not reactive, kept
// briefly, and dropped on any write through one of those stores.
const KNOWN_ROW_MS = 120000
const KNOWN_ROW_CAP = 5000
const _knownRows = new WeakMap()

/**
 * The remembered rows of a store's pinia (or of the store itself, outside one).
 *
 * @param {object} store The store.
 * @return {Map<string, {row: object, at: number}>} Rows by id.
 */
function knownRowsOf(store) {
	const scope = store._p || getActivePinia() || store
	let rows = _knownRows.get(scope)
	if (!rows) {
		rows = new Map()
		_knownRows.set(scope, rows)
	}
	return rows
}

// Options reads still running, per pinia: a lookup that misses the known
// rows waits for them before it asks the server itself.
const _optionsReadsInFlight = new WeakMap()
// The longest a lookup waits for those reads.
const KNOWN_ROWS_WAIT_MS = 2000

/**
 * The running options reads of a store's pinia (or of the store itself, outside one).
 *
 * @param {object} store The store.
 * @return {Set<Promise<void>>} The reads.
 */
function optionsReadsOf(store) {
	const scope = store._p || getActivePinia() || store
	let reads = _optionsReadsInFlight.get(scope)
	if (!reads) {
		reads = new Set()
		_optionsReadsInFlight.set(scope, reads)
	}
	return reads
}

/**
 * The shared schema reads of the active pinia.
 *
 * @return {Map<string, {promise: Promise<object|null>, settledAt: number|null}>}
 */
function sharedSchemaReads() {
	const pinia = getActivePinia()
	if (!pinia) {
		return _sharedSchemaReadsWithoutPinia
	}
	let reads = _sharedSchemaReads.get(pinia)
	if (!reads) {
		reads = new Map()
		_sharedSchemaReads.set(pinia, reads)
	}
	return reads
}

/**
 * Read a schema through the store's shared schema reads, for a component that
 * reads it outside a store (CnObjectListWidget): a read in flight for the same
 * register and schema is reused, and this read is shared with the store's own
 * `fetchSchema` (pipelinq's Sales dashboard read schemas/ticket once from a
 * list widget and again from a form widget). The caller gets its read's own
 * answer or rejection; the store sees null for a failed read, which is not kept.
 *
 * @spec openspec/specs/object-store/spec.md#requirement-a-schema-read-outside-the-store-is-shared-with-it
 * @param {string} register The register slug ('' when none).
 * @param {string} schema The schema slug.
 * @param {function(): Promise<object|null>} read Reads the schema.
 * @return {Promise<object|null>} The schema (or the read's rejection).
 */
export function readSchemaShared(register, schema, read) {
	const reads = sharedSchemaReads()
	const key = `${schema}|${register || ''}|`
	const shared = reads.get(key)
	if (shared && shared.settledAt === null) {
		return shared.raw || shared.promise
	}
	const entry = { promise: null, settledAt: null, raw: null }
	entry.raw = Promise.resolve().then(read)
	entry.promise = entry.raw
		.catch(() => null)
		.then((answer) => {
			entry.settledAt = Date.now()
			const found = answer && typeof answer === 'object' ? answer : null
			if (!found && reads.get(key) === entry) {
				reads.delete(key)
			}
			return found
		})
	reads.set(key, entry)
	return entry.raw
}

// Whole-row options reads in flight, per pinia, by type config and params:
// two components asking the same list at once share one request.
const _optionsReadsShared = new WeakMap()

/**
 * The shared options reads of a store's pinia (or of the store itself, outside one).
 *
 * @param {object} store The store.
 * @return {Map<string, Promise<Array>>} Reads by key.
 */
function sharedOptionsReadsOf(store) {
	const scope = store._p || getActivePinia() || store
	let reads = _optionsReadsShared.get(scope)
	if (!reads) {
		reads = new Map()
		_optionsReadsShared.set(scope, reads)
	}
	return reads
}

// ── Base state ──────────────────────────────────────────────────────────

function baseState(baseUrl = DEFAULT_BASE_URL) {
	// Prefix here, at the ONE place every store instance passes through, rather
	// than at the factory: `createObjectStore({ baseUrl })` used to hand a
	// consumer-supplied path straight through unprefixed, so an app that
	// pointed the store at its own API (`/apps/portaliq/api/objects`) got the
	// bare form and 404'd on an instance without pretty URLs — while the
	// library default was prefixed and worked. prefixUrl is idempotent, so the
	// already-prefixed default survives unchanged.
	const prefixedBaseUrl = prefixUrl(baseUrl)
	return {
		/** @type {{string: {schema: string, register: string}}} */
		objectTypeRegistry: {},
		/** @type {{string: Array}} */
		collections: {},
		/** @type {{string: {string: object}}} */
		objects: {},
		/** @type {{string: boolean}} */
		loading: {},
		/** @type {{string: import('../utils/errors.js').ApiError|null}} */
		errors: {},
		/** @type {{string: {total: number, page: number, pages: number, limit: number}}} */
		pagination: {},
		/** @type {{string: string}} */
		searchTerms: {},
		/** @type {{string: object|null}} */
		schemas: {},
		/** @type {{string: object|null}} */
		registers: {},
		/**
		 * Facet data per type for CnIndexSidebar:
		 * `{ fieldName: { values: [{ value, count?, label? }] } }`. `count` and
		 * `label` are omitted when the bucket did not carry them.
		 *
		 * @type {{string: object}}
		 */
		facets: {},
		/**
		 * Personal-lens reports of the latest collection response per type:
		 * the body's `@self.lenses` (`{ recent: { available, reason } }`),
		 * `{}` when it carried none. Written with the rows, so it always
		 * describes the page on screen.
		 *
		 * @type {{string: object}}
		 * @spec openspec/specs/personal-lens-availability/spec.md#requirement-a-list-response-carries-the-report-of-the-lenses-it-was-asked-for
		 */
		lenses: {},
		/** @type {{baseUrl: string, organisationUuidGetter: (() => string|null)|null, languageGetter: (() => string|null)|null, targetLanguageGetter: (() => string|null)|null}} */
		_options: {
			baseUrl: prefixedBaseUrl,
			organisationUuidGetter: null,
			languageGetter: null,
			targetLanguageGetter: null,
		},
		/**
		 * Active tenant UUID — written by `setActiveTenantOrganisation()`
		 * and read by `_resolveOrganisationUuid()` when no
		 * `organisationUuidGetter` was passed to the factory.
		 * `null` means "no tenant header on outgoing requests".
		 *
		 * @type {string|null}
		 */
		activeTenantOrganisationUuid: null,
	}
}

// ── Base getters ────────────────────────────────────────────────────────

const baseGetters = {
	/**
	 * Get all registered object type slugs.
	 *
	 * @param {object} state Pinia state
	 * @return {string[]}
	 */
	objectTypes: (state) => Object.keys(state.objectTypeRegistry),

	/**
	 * Get the collection array for a type.
	 *
	 * @param {object} state Pinia state
	 * @return {(type: string) => Array}
	 */
	getCollection: (state) => (type) => state.collections[type] || [],

	/**
	 * Get a single cached object by type and ID.
	 *
	 * @param {object} state Pinia state
	 * @return {(type: string, id: string) => object|null}
	 */
	getObject: (state) => (type, id) => state.objects[type]?.[id] || null,

	/**
	 * Alias for getObject — check cache without fetching.
	 *
	 * @param {object} state Pinia state
	 * @return {(type: string, id: string) => object|null}
	 */
	getCachedObject: (state) => (type, id) => state.objects[type]?.[id] || null,

	/**
	 * Check if a type is currently loading.
	 *
	 * @param {object} state Pinia state
	 * @return {(type: string) => boolean}
	 */
	isLoading: (state) => (type) => state.loading[type] || false,

	/**
	 * Get the current error for a type.
	 *
	 * @param {object} state Pinia state
	 * @return {(type: string) => ApiError|null}
	 */
	getError: (state) => (type) => state.errors[type] || null,

	/**
	 * Get pagination state for a type.
	 *
	 * @param {object} state Pinia state
	 * @return {(type: string) => {total, page, pages, limit}}
	 */
	getPagination: (state) => (type) => state.pagination[type] || { total: 0, page: 1, pages: 1, limit: 20 },

	/**
	 * Get the current search term for a type.
	 *
	 * @param {object} state Pinia state
	 * @return {(type: string) => string}
	 */
	getSearchTerm: (state) => (type) => state.searchTerms[type] || '',

	/**
	 * Get a cached schema for a type.
	 *
	 * @param {object} state Pinia state
	 * @return {(type: string) => object|null}
	 */
	getSchema: (state) => (type) => state.schemas[type] || null,

	/**
	 * Get a cached register for a type.
	 *
	 * @param {object} state Pinia state
	 * @return {(type: string) => object|null}
	 */
	getRegister: (state) => (type) => state.registers[type] || null,

	/**
	 * Get facet data for a type (CnIndexSidebar-compatible format).
	 *
	 * @param {object} state Pinia state
	 * @return {(type: string) => object}
	 */
	getFacets: (state) => (type) => state.facets[type] || {},
	getLenses: (state) => (type) => state.lenses[type] || {},
}

// ── Base actions ────────────────────────────────────────────────────────

const baseActions = {
	/**
	 * Configure the store with custom options.
	 * Call once before using the store if you need a custom base URL.
	 *
	 * @param {object} options Configuration options
	 * @param {string} [options.baseUrl] Custom base URL for API calls
	 */
	configure(options) {
		Object.assign(this._options, options)
	},

	/**
	 * Create a standard object type slug.
	 *
	 * takes a unspecified number of props and joins them from first to left with a `-`.
	 * However it is recommended to give it 1 register and 1 schema in that order.
	 *
	 * @param {unknown} params - unspecified number of props
	 * @return {string}
	 */
	createObjectTypeSlug(...params) {
		const contentIds = params.map((x) => extractId(x))

		return contentIds.join('-')
	},

	/**
	 * Register an object type for CRUD operations.
	 *
	 * The optional fourth argument allows callers to supply canonical OR slugs
	 * at registration time, avoiding a lazy fetch on first `subscribe()` call.
	 * Omitting it is fully back-compatible — slugs default to `null` and are
	 * lazily resolved by liveUpdatesPlugin when needed.
	 *
	 * @param {string} slug Short name for the type (e.g. 'client', 'case')
	 * @param {string} schemaId OpenRegister schema ID
	 * @param {string} registerId OpenRegister register ID
	 * @param {object} [slugs] Optional slug hints for live-updates transport
	 * @param {string|null} [slugs.registerSlug] Canonical register slug (e.g. 'zaken')
	 * @param {string|null} [slugs.schemaSlug]   Canonical schema slug (e.g. 'meldingen')
	 * @param {string} [slugs.collectionUrl] Endpoint `fetchCollection` lists from instead of `/register/schema`; every other call keeps the pair URL
	 */
	registerObjectType(slug, schemaId, registerId, slugs = {}) {
		const { registerSlug = null, schemaSlug = null, collectionUrl = null } = slugs
		// Vue 3 tracks a key added to a reactive object, so each map gets the
		// key in place. Copying every map per registration was quadratic: an
		// app registering ~70 types at boot spent ~15 ms of main thread here.
		this.objectTypeRegistry[slug] = {
			schema: schemaId,
			register: registerId,
			registerSlug,
			schemaSlug,
			...(collectionUrl ? { collectionUrl } : {}),
		}
		this.collections[slug] = []
		this.objects[slug] = {}
		this.loading[slug] = false
		this.errors[slug] = null
		this.pagination[slug] = { total: 0, page: 1, pages: 1, limit: 20 }
		this.searchTerms[slug] = ''
		this.schemas[slug] = null
		this.registers[slug] = null
		this.facets[slug] = {}
		this.lenses[slug] = {}
	},

	/**
	 * Give a registered type a second schema path segment to try once when
	 * its own answers 404 (see `_fetchWithSchemaFallback`). Set by
	 * `resolveObjectOpType` for a schema title it kebab-cased, with the
	 * title as written. A type that is not registered is left alone.
	 *
	 * @spec openspec/specs/zuiddrecht-pixel-gaps-2/spec.md#requirement-a-schema-title-falls-back-to-its-written-form
	 * @param {string} slug The type slug
	 * @param {string} schema The fallback schema path segment
	 */
	setSchemaFallback(slug, schema) {
		const config = this.objectTypeRegistry[slug]
		if (!config || typeof schema !== 'string' || schema === '') {
			return
		}
		this.objectTypeRegistry = {
			...this.objectTypeRegistry,
			[slug]: { ...config, schemaFallback: schema },
		}
	},

	/**
	 * Unregister an object type and clean up all its state.
	 *
	 * @param {string} slug The type slug to unregister
	 */
	unregisterObjectType(slug) {
		const omit = (obj, key) => {
			const { [key]: _, ...rest } = obj
			return rest
		}
		this.objectTypeRegistry = omit(this.objectTypeRegistry, slug)
		this.collections = omit(this.collections, slug)
		this.objects = omit(this.objects, slug)
		this.loading = omit(this.loading, slug)
		this.errors = omit(this.errors, slug)
		this.pagination = omit(this.pagination, slug)
		this.searchTerms = omit(this.searchTerms, slug)
		this.schemas = omit(this.schemas, slug)
		this.registers = omit(this.registers, slug)
		this.facets = omit(this.facets, slug)
		this.lenses = omit(this.lenses, slug)
	},

	/**
	 * Get the type config or throw if not registered.
	 *
	 * @param {string} type The type slug
	 * @return {{schema: string, register: string}} Type configuration
	 * @throws {Error} If the type is not registered
	 */
	_getTypeConfig(type) {
		const config = this.objectTypeRegistry[type]
		if (!config) {
			throw new Error(`Object type "${type}" is not registered in the store. Call registerObjectType('${type}', schemaId, registerId) first.`)
		}
		return config
	},

	/**
	 * Resolve the active organisation UUID for the next outgoing request.
	 *
	 * Resolution order (multi-tenancy-context):
	 *   1. `_options.organisationUuidGetter()` — when set at store init.
	 *   2. `activeTenantOrganisationUuid` — written by `setActiveTenantOrganisation`.
	 *   3. `null` — no tenant header is stamped.
	 *
	 * Errors thrown by a custom getter are caught and downgraded to
	 * `null` so a buggy getter never breaks an outbound request.
	 *
	 * @return {string|null}
	 */
	_resolveOrganisationUuid() {
		const getter = this._options.organisationUuidGetter
		if (typeof getter === 'function') {
			try {
				const v = getter()
				return typeof v === 'string' && v.length > 0 ? v : null
			} catch {
				return null
			}
		}
		return this.activeTenantOrganisationUuid || null
	},

	/**
	 * Resolve the active read-side language for the next outgoing request.
	 *
	 * Wired via `createObjectStore(id, { languageGetter })`. When set, the
	 * resolved value is appended to read URLs as `?_lang=<value>` so OR's
	 * `i18n-api-language-negotiation` contract returns the localised
	 * projection. A null/empty getter return — or a throwing getter — is
	 * downgraded to `null` and the query parameter is skipped.
	 *
	 * @return {string|null}
	 */
	_resolveLanguage() {
		const getter = this._options.languageGetter
		if (typeof getter !== 'function') {
			return null
		}
		try {
			const v = getter()
			return typeof v === 'string' && v.length > 0 ? v : null
		} catch {
			return null
		}
	},

	/**
	 * Resolve the active write-side target language for the next outgoing
	 * request.
	 *
	 * Wired via `createObjectStore(id, { targetLanguageGetter })`. When set,
	 * the resolved value is stamped on writes as
	 * `X-Translation-Target-Language: <value>` so OR's `i18n-source-of-truth`
	 * contract authors the payload into `_translations[<value>]` instead
	 * of overwriting the canonical source row. A null/empty return — or a
	 * throwing getter — is downgraded to `null` and the header is skipped.
	 *
	 * @return {string|null}
	 */
	_resolveTargetLanguage() {
		const getter = this._options.targetLanguageGetter
		if (typeof getter !== 'function') {
			return null
		}
		try {
			const v = getter()
			return typeof v === 'string' && v.length > 0 ? v : null
		} catch {
			return null
		}
	},

	/**
	 * Build outbound headers stamped with the active tenant UUID, if any,
	 * and the active write-side target language, if any.
	 * Plugins MUST call this helper (not the bare `buildHeaders()` import)
	 * so a single store instance stamps the same UUID + target language on
	 * every request.
	 *
	 * @param {string} [contentType] Content-Type header value
	 * @return {object} Headers object for use with fetch()
	 */
	_buildHeaders(contentType = 'application/json') {
		return buildHeaders({
			contentType,
			organisationUuid: this._resolveOrganisationUuid() || undefined,
			targetLanguage: this._resolveTargetLanguage() || undefined,
		})
	},

	/**
	 * Set the active tenant organisation. Stamps `X-OpenRegister-Organisation`
	 * on every subsequent outgoing request and clears the in-memory
	 * `collections` + `objects` caches so a re-fetch hits the new tenant.
	 *
	 * No-op when the new UUID equals the currently-active one.
	 *
	 * @param {string|null} uuid The new tenant UUID
	 */
	setActiveTenantOrganisation(uuid) {
		const next = (typeof uuid === 'string' && uuid.length > 0) ? uuid : null
		if (this.activeTenantOrganisationUuid === next) {
			return
		}

		this.activeTenantOrganisationUuid = next

		// Cache reset — by tenant the same object slug can refer to a
		// completely different row set, so old cache entries are wrong.
		this.collections = {}
		this.objects = {}
		this.facets = {}
		this.lenses = {}
		this.pagination = {}
		// Errors + loading flags are per-fetch and don't need a reset.
	},

	/**
	 * Build the API URL for a type and optional object ID.
	 *
	 * When a `languageGetter` is wired and returns a non-empty string the
	 * URL stamps `?_lang=<value>` so OR returns the localised projection
	 * per the `i18n-api-language-negotiation` contract. Callers that
	 * subsequently append their own `buildQueryString(params)` MUST use
	 * `_buildUrlWithParams(type, params, id)` instead so the two query
	 * strings reconcile cleanly.
	 *
	 * @param {string} type The type slug
	 * @param {string|null} [id] Optional object ID
	 * @param {string|null} [schema] Schema path segment to use instead of the type's own
	 * @return {string} Full API URL path
	 */
	_buildUrl(type, id = null, schema = null) {
		const config = this._getTypeConfig(type)
		let url = `${this._options.baseUrl}/${config.register}/${schema ?? config.schema}`
		if (id) {
			url += `/${id}`
		}
		const lang = this._resolveLanguage()
		if (lang) {
			url += buildQueryString({ _lang: lang })
		}
		return url
	},

	/**
	 * Build the API URL for a type, an optional object ID, and an extra
	 * params object that's already destined for `buildQueryString`. The
	 * helper merges the active `languageGetter` value (when set) into the
	 * params bag so the two query strings produce a single, well-formed
	 * URL (instead of duplicating `?_lang=`).
	 *
	 * @param {string} type The type slug
	 * @param {object} [params] Extra query parameters
	 * @param {string|null} [id] Optional object ID
	 * @param {string|null} [schema] Schema path segment to use instead of the type's own
	 * @return {string} Full API URL path including query string
	 */
	_buildUrlWithParams(type, params = {}, id = null, schema = null) {
		const config = this._getTypeConfig(type)
		let url = `${this._options.baseUrl}/${config.register}/${schema ?? config.schema}`
		if (id) {
			url += `/${id}`
		}
		const lang = this._resolveLanguage()
		const merged = lang ? { ...params, _lang: lang } : params
		url += buildQueryString(merged)
		return url
	},

	/**
	 * Build the list URL for a type registered with a `collectionUrl`. `_order`
	 * goes in the bracket form (`_order[key]=dir`) every PHP endpoint parses.
	 *
	 * @param {object} config The type config
	 * @param {object} [params] Query parameters
	 * @return {string} Full URL including query string
	 */
	_buildCollectionUrl(config, params = {}) {
		const { _order: order, ...rest } = params
		const merged = { ...rest }
		if (order && typeof order === 'object') {
			for (const [key, dir] of Object.entries(order)) {
				merged[`_order[${key}]`] = dir
			}
		}
		const lang = this._resolveLanguage()
		if (lang) {
			merged._lang = lang
		}
		const url = prefixUrl(config.collectionUrl)
		const query = buildQueryString(merged)
		return query && url.includes('?') ? url + '&' + query.slice(1) : url + query
	},

	/**
	 * Fetch for a type, retrying ONCE with its `schemaFallback` when the
	 * schema path segment answers 404. A type without a fallback (every type
	 * not registered by `resolveObjectOpType` for a kebab-cased title) makes
	 * exactly the one request it always made. When the retry succeeds the
	 * fallback becomes the type's schema, so later calls go straight to it;
	 * when it does not, the first answer is returned and nothing changes.
	 *
	 * @spec openspec/specs/zuiddrecht-pixel-gaps-2/spec.md#requirement-a-schema-title-falls-back-to-its-written-form
	 * @param {string} type The type slug
	 * @param {function((string|null)): string} makeUrl Builds the URL; called with
	 *   null for the type's own schema, or with the fallback segment.
	 * @param {object} init The fetch options.
	 * @return {Promise<Response>} The response to use.
	 */
	async _fetchWithSchemaFallback(type, makeUrl, init) {
		// `makeUrl` wraps `_buildUrl` / `_buildUrlWithParams`, so `url` is built
		// from the prefixed `_options.baseUrl` like every other request here.
		let url = makeUrl(null)
		const response = await trackedFetch(url, init)
		if (!response || response.status !== 404) {
			return response
		}
		const config = this.objectTypeRegistry[type]
		const fallback = config && config.schemaFallback
		if (!fallback || String(fallback) === String(config.schema)) {
			return response
		}
		let retry
		try {
			url = makeUrl(fallback)
			retry = await trackedFetch(url, init)
		} catch {
			return response
		}
		if (!retry || !retry.ok) {
			discardResponseBody(retry)
			return response
		}
		discardResponseBody(response)
		const { schemaFallback: _, ...rest } = config
		this.objectTypeRegistry = {
			...this.objectTypeRegistry,
			[type]: { ...rest, schema: fallback },
		}
		return retry
	},

	/**
	 * Clear the error state for a type.
	 *
	 * @param {string} type The type slug
	 */
	clearError(type) {
		this.errors = { ...this.errors, [type]: null }
	},

	/**
	 * Set the search term for a type.
	 *
	 * @param {string} type The type slug
	 * @param {string} term The search term
	 */
	setSearchTerm(type, term) {
		this.searchTerms = { ...this.searchTerms, [type]: term }
	},

	/**
	 * Clear the search term for a type.
	 *
	 * @param {string} type The type slug
	 */
	clearSearchTerm(type) {
		this.searchTerms = { ...this.searchTerms, [type]: '' }
	},

	/**
	 * Fetch the schema definition for a registered type.
	 * Uses cache — only fetches once per type per session.
	 *
	 * @spec openspec/specs/zuiddrecht-pixel-gaps-2/spec.md#requirement-a-schema-title-falls-back-to-its-written-form
	 * @param {string} type The registered type slug
	 * @return {Promise<object|null>} The schema object or null on error
	 */
	async fetchSchema(type) {
		const config = this._getTypeConfig(type)

		if (this.schemas[type]) {
			return this.schemas[type]
		}

		const reads = sharedSchemaReads()
		const key = `${config.schema}|${config.register || ''}|${config.schemaFallback || ''}`
		const shared = reads.get(key)
		let read
		if (shared && (shared.settledAt === null || Date.now() - shared.settledAt < SCHEMA_SHARE_MS)) {
			read = shared.promise
		} else {
			const entry = { promise: null, settledAt: null }
			entry.promise = this._readSchema(type, config).then((schema) => {
				entry.settledAt = Date.now()
				// A failed read is not shared: the next caller asks again.
				if (!schema && reads.get(key) === entry) {
					reads.delete(key)
				}
				return schema
			})
			reads.set(key, entry)
			read = entry.promise
		}

		const schema = await read
		if (schema) {
			this.schemas = { ...this.schemas, [type]: schema }
		}
		return schema
	},

	/**
	 * Read a type's schema from the API; null on any failure.
	 *
	 * @spec openspec/specs/zuiddrecht-pixel-gaps-2/spec.md#requirement-a-schema-title-falls-back-to-its-written-form
	 * @param {string} type The registered type slug
	 * @param {object} config The type's registry entry
	 * @return {Promise<object|null>} The schema object or null
	 */
	async _readSchema(type, config) {
		try {
			// A slug is NOT a namespace: the same schema slug can exist in
			// several registers on one instance, and the bare endpoint resolves
			// it instance-wide — a colliding slug then silently serves another
			// app's schema into this app's forms. Scope the lookup to the
			// page's own register whenever one is configured; a backend that
			// does not yet know the parameter ignores it (today's behaviour).
			const registerScope = config.register
				? `?register=${encodeURIComponent(config.register)}`
				: ''
			// Through the schema fallback like every objects-API call: a type
			// resolveObjectOpType registered from a title (`APInvoice` ->
			// `ap-invoice`) retries once with the title as written on a 404.
			const response = await this._fetchWithSchemaFallback(
				type,
				(schema) => prefixUrl(`/apps/openregister/api/schemas/${schema ?? config.schema}${registerScope}`),
				{ method: 'GET', headers: this._buildHeaders() },
			)

			if (!response.ok) {
				// #573: a schema 404 is routine (the app registered a type with
				// no schema behind it), but returning here without touching the
				// body leaves the request in flight for the life of the page and
				// `networkidle` never arrives.
				discardResponseBody(response)
				if (response.status === 404) {
					reportDiagnosticOnce(`binding|missing-schema|${type}`, { kind: 'binding', problem: 'missing-schema', register: String(config.register || ''), schema: String(config.schema || ''), property: null, where: null })
				}
				return null
			}

			return await response.json()
		} catch {
			return null
		}
	},

	/**
	 * Fetch the register definition for a registered type.
	 * Uses cache — only fetches once per type per session.
	 *
	 * @param {string} type The registered type slug
	 * @return {Promise<object|null>} The register object or null on error
	 */
	async fetchRegister(type) {
		const config = this._getTypeConfig(type)

		if (this.registers[type]) {
			return this.registers[type]
		}

		try {
			const response = await trackedFetch(
				prefixUrl(`/apps/openregister/api/registers/${config.register}`),
				{ method: 'GET', headers: this._buildHeaders() },
			)

			if (!response.ok) {
				// Same leak as fetchSchema above (#573) — same shape, same fix.
				discardResponseBody(response)
				if (response.status === 404) {
					reportDiagnosticOnce(`binding|missing-register|${type}`, { kind: 'binding', problem: 'missing-register', register: String(config.register || ''), schema: String(config.schema || ''), property: null, where: null })
				}
				return null
			}

			const register = await response.json()
			this.registers = { ...this.registers, [type]: register }
			return register
		} catch {
			return null
		}
	},

	/**
	 * Fetch a collection of objects for a registered type.
	 *
	 * @param {string} type The registered type slug
	 * @param {object} [params] Query parameters (_limit, _page, _search, _order, filters)
	 * @param {object} [options] Call options
	 * @param {{error?: object|null}} [options.outcome] Opt-in sink for THIS call's own result: `error` is set to the error it records on `errors[type]`, or `null` on success. Unlike `errors[type]`, which every call for the type shares, a later call cannot overwrite it.
	 * @param {boolean} [options.append] Add the fetched page after the rows already stored instead of replacing them. Dropped when the stored rows are no longer the page before it, or when `options.isCurrent()` returns false (the query changed meanwhile).
	 * @param {() => boolean} [options.isCurrent] With `append`: asked once the page arrives; false drops it.
	 * @return {Promise<Array>} The fetched collection (also stored in state, unless a newer non-append fetch for the type started meanwhile)
	 * @spec openspec/specs/list-keeps-its-newest-query/spec.md#requirement-the-newest-list-query-decides-what-the-list-shows
	 */
	async fetchCollection(type, params = {}, options = {}) {
		const outcome = (options && typeof options.outcome === 'object' && options.outcome) || null
		const append = options?.append === true
		// Responses can arrive out of order; only the newest query for the
		// type may write the list. An append page belongs to the query before it.
		const currentQuery = this.__currentCollectionQuery || (this.__currentCollectionQuery = {})
		if (!append) {
			currentQuery[type] = JSON.stringify(params)
		}
		const query = currentQuery[type]
		const superseded = () => currentQuery[type] !== query
		this.loading = { ...this.loading, [type]: true }
		this.errors = { ...this.errors, [type]: null }

		try {
			// Auto-include _facets=extend when schema has facetable properties
			const fetchParams = { ...params }
			if (!fetchParams._facets) {
				const schema = this.schemas[type]
				const hasFacetable = schema
					&& schema.properties
					&& Object.values(schema.properties).some((p) => p.facetable)
				if (hasFacetable) {
					fetchParams._facets = 'extend'
				}
			}

			const config = this._getTypeConfig(type)
			const init = { method: 'GET', headers: this._buildHeaders() }
			// The facets cost the list read most of its time (OpenRegister counts every
			// facetable property), so the rows go out on their own and the facets
			// beside them in a one-row read: the table draws when its rows are in.
			const facetsApart = Boolean(fetchParams._facets) && !config.collectionUrl
			const { _facets: facetsAsked, ...withoutFacets } = fetchParams
			const rowParams = facetsApart ? withoutFacets : fetchParams
			// A next page of the same query keeps the facets it has: it reads its rows only.
			const facetsRead = facetsApart && !append
				? this._readFacets(type, { ...withoutFacets, _facets: facetsAsked, _limit: 1, _page: 1 }, init)
				: null
			const response = config.collectionUrl
				? await trackedFetch(this._buildCollectionUrl(config, rowParams), init)
				: await this._fetchWithSchemaFallback(
						type,
						(schema) => this._buildUrlWithParams(type, rowParams, null, schema),
						init,
					)

			if (!response.ok) {
				const failure = await parseResponseError(response, type)
				if (outcome) {
					outcome.error = failure
				}
				if (superseded()) {
					return []
				}
				this.errors = { ...this.errors, [type]: failure }
				// eslint-disable-next-line no-console -- diagnostic for a failure this code already degrades from
				console.error(`Error fetching ${type} collection:`, failure)
				return []
			}

			const data = await response.json()
			const results = data.results || data

			if (superseded()) {
				if (outcome) {
					outcome.error = null
				}
				return append ? [] : results
			}
			const stale = append && (
				Number(this.pagination[type]?.page || 1) !== Number(params._page || 1) - 1
				|| (typeof options.isCurrent === 'function' && !options.isCurrent())
			)
			if (stale) {
				return []
			}

			this.collections = {
				...this.collections,
				[type]: append ? [...(this.collections[type] || []), ...results] : results,
			}
			// Why a personal lens came back empty, if it says (openregister#4514).
			this.lenses = { ...this.lenses, [type]: readLensReports(data) }
			this.pagination = {
				...this.pagination,
				[type]: {
					total: data.total || (append ? this.collections[type].length : results.length),
					page: data.page || 1,
					pages: data.pages || 1,
					limit: params._limit || 20,
				},
			}

			// Parse facet data from API response and transform to CnIndexSidebar format
			if (data.facets) {
				const transformed = normalizeFacets(data.facets)
				this.facets = { ...this.facets, [type]: transformed }
			}

			if (outcome) {
				outcome.error = null
			}
			if (facetsRead) {
				// The rows are shown now; the facets follow when their read is in.
				this.loading = { ...this.loading, [type]: false }
				const facets = await facetsRead
				if (facets && !superseded()) {
					this.facets = { ...this.facets, [type]: normalizeFacets(facets) }
				}
			}
			return results
		} catch (error) {
			const failure = error.name === 'TypeError'
				? networkError(error)
				: genericError(error)
			if (outcome) {
				outcome.error = failure
			}
			if (superseded()) {
				return []
			}
			this.errors = { ...this.errors, [type]: failure }
			// eslint-disable-next-line no-console -- diagnostic for a failure this code already degrades from
			console.error(`Error fetching ${type} collection:`, error)
			return []
		} finally {
			if (!superseded()) {
				this.loading = { ...this.loading, [type]: false }
			}
		}
	},

	/**
	 * Read only the facets of a collection query: the same query as one row, so
	 * OpenRegister counts the facets over the whole filtered set. Null when the
	 * read fails or carries no facets; the rows are not affected either way.
	 *
	 * @param {string} type The registered type slug
	 * @param {object} params The collection query, with `_facets` and `_limit: 1`
	 * @param {object} init The fetch init (method and headers)
	 * @return {Promise<object|null>} The raw `facets` of the response, or null
	 */
	async _readFacets(type, params, init) {
		try {
			const response = await this._fetchWithSchemaFallback(
				type,
				(schema) => this._buildUrlWithParams(type, params, null, schema),
				init,
			)
			if (!response.ok) {
				discardResponseBody(response)
				return null
			}
			const data = await response.json()
			return (data && data.facets) || null
		} catch {
			return null
		}
	},

	/**
	 * Fetch a collection of objects WITHOUT touching `collections[type]` /
	 * `pagination[type]` / `loading[type]` / `errors[type]`.
	 *
	 * `fetchCollection` and this method share a `type` slug keyed only by
	 * register+schema, not by query — so a caller fetching the SAME type
	 * with different params (e.g. a reference-field picker loading option
	 * results, unfiltered and unpaged) would otherwise clobber the state a
	 * self-fetch `CnIndexPage` for that exact type is reactively bound to.
	 * That collision is real whenever a schema references itself (a case's
	 * "Parent case" field pointing back at `case`): opening the create
	 * dialog silently overwrote the open list's rows and count with the
	 * picker's own result set. Use this for any lookup whose results are
	 * not meant to drive a list view.
	 *
	 * @param {string} type The registered type slug
	 * @param {object} [params] Query parameters (_limit, _page, _search, _order, filters)
	 * @return {Promise<Array>} The fetched results, never written to store state
	 */
	async fetchCollectionForOptions(type, params = {}) {
		// The same list asked again while it runs shares that request.
		let shareKey = null
		try {
			const config = this._getTypeConfig(type)
			shareKey = `${this.baseUrl || ''}|${config.register || ''}|${config.schema || ''}|${config.schemaFallback || ''}|${JSON.stringify(params || {})}`
		} catch {
			shareKey = null
		}
		if (shareKey) {
			const shared = sharedOptionsReadsOf(this)
			const running = shared.get(shareKey)
			if (running) {
				return running.then((rows) => (Array.isArray(rows) ? [...rows] : rows))
			}
			const read = this._readCollectionForOptions(type, params)
			shared.set(shareKey, read)
			read.finally(() => {
				if (shared.get(shareKey) === read) {
					shared.delete(shareKey)
				}
			})
			return read.then((rows) => (Array.isArray(rows) ? [...rows] : rows))
		}
		return this._readCollectionForOptions(type, params)
	},

	/**
	 * `fetchCollectionForOptions` without the sharing: the request itself.
	 *
	 * @param {string} type The registered type slug
	 * @param {object} [params] Query parameters
	 * @return {Promise<Array>} The fetched results
	 */
	async _readCollectionForOptions(type, params = {}) {
		// A whole-row read is announced while it runs (see knownRowsSettled).
		let settle = null
		if (!params || !params._fields) {
			const reads = optionsReadsOf(this)
			const read = new Promise((resolve) => {
				settle = () => {
					reads.delete(read)
					resolve()
				}
			})
			reads.add(read)
		}
		try {
			const response = await this._fetchWithSchemaFallback(
				type,
				(schema) => this._buildUrlWithParams(type, params, null, schema),
				{
					method: 'GET',
					headers: this._buildHeaders(),
				},
			)

			if (!response.ok) {
				discardResponseBody(response)
				return []
			}

			const data = await response.json()
			const rows = data.results || data
			// Rows cut down by `_fields` are not whole, so they are not remembered.
			if (!params || !params._fields) {
				this.rememberRows(rows)
			}
			return rows
		} catch {
			return []
		} finally {
			if (settle) {
				settle()
			}
		}
	},

	/**
	 * Settles once the whole-row options reads running now (in this store's
	 * pinia) have finished, at once when none runs. A lookup that misses the
	 * remembered rows waits for this, then looks again.
	 *
	 * @return {Promise<boolean>} True when a read was running.
	 */
	knownRowsSettled() {
		const reads = [...optionsReadsOf(this)]
		if (reads.length === 0) {
			return Promise.resolve(false)
		}
		// A stalled read must not hold the lookups: past the cap they ask themselves.
		let timer = null
		const cap = new Promise((resolve) => {
			timer = setTimeout(() => resolve(true), KNOWN_ROWS_WAIT_MS)
		})
		return Promise.race([Promise.all(reads).then(() => true), cap]).finally(() => clearTimeout(timer))
	},

	/**
	 * Announce a whole-row read made outside this store (a single-object GET)
	 * while it runs, and remember the row(s) it answers, so a label or colour
	 * lookup of the same object waits for it instead of asking again (a
	 * detail page read its case type whole, then again for the type's title).
	 *
	 * @spec openspec/specs/object-store/spec.md#requirement-a-label-lookup-reuses-a-whole-row-read-in-flight
	 * @param {Promise<object|Array<object>|null>} read The read, answering a row or rows.
	 * @return {Promise<object|Array<object>|null>} The same read.
	 */
	trackWholeRowRead(read) {
		const reads = optionsReadsOf(this)
		const tracked = Promise.resolve(read)
			.then((answer) => {
				const rows = Array.isArray(answer) ? answer : (answer && typeof answer === 'object' ? [answer] : [])
				this.rememberRows(rows)
			})
			.catch(() => {})
			.finally(() => {
				reads.delete(tracked)
			})
		reads.add(tracked)
		return read
	},

	/**
	 * Remember whole rows by object id for a short while, so a label or
	 * colour lookup of the same objects needs no request of its own.
	 *
	 * @param {Array<object>} rows The rows.
	 */
	rememberRows(rows) {
		if (!Array.isArray(rows)) {
			return
		}
		const known = knownRowsOf(this)
		const at = Date.now()
		for (const row of rows) {
			const id = row && (row.id ?? row.uuid ?? (row['@self'] && row['@self'].id))
			if (id !== undefined && id !== null && id !== '') {
				known.delete(String(id))
				known.set(String(id), { row, at })
			}
		}
		while (known.size > KNOWN_ROW_CAP) {
			known.delete(known.keys().next().value)
		}
	},

	/**
	 * A whole row an options read fetched recently, by object id.
	 *
	 * @param {string} id The object id.
	 * @return {object|null} The row, or null when none is remembered.
	 */
	knownRow(id) {
		const known = knownRowsOf(this)
		const entry = known.get(String(id))
		if (!entry) {
			return null
		}
		if (Date.now() - entry.at > KNOWN_ROW_MS) {
			known.delete(String(id))
			return null
		}
		return entry.row
	},

	/**
	 * Forget every remembered row of this store's pinia, and the page's shared
	 * related-record reads (after a write).
	 */
	forgetKnownRows() {
		knownRowsOf(this).clear()
		forgetRelatedReads()
	},

	/**
	 * Fetch a single object by type and ID.
	 *
	 * @param {string} type The registered type slug
	 * @param {string} id The object ID or UUID
	 * @param {object} [options] Read options
	 * @param {string[]} [options.extend] Values for `_extend[]` (e.g. `['@self.can']`), for markers OpenRegister returns only on request
	 * @return {Promise<object|null>} The fetched object (also cached in state)
	 */
	async fetchObject(type, id, options = {}) {
		const extend = Array.isArray(options && options.extend) ? options.extend.filter((e) => typeof e === 'string' && e !== '') : []
		const url = extend.length > 0
			? this._buildUrlWithParams(type, { _extend: extend }, id)
			: this._buildUrl(type, id)
		// Share a single in-flight request across concurrent callers asking
		// for the same object on this store, instead of firing a duplicate
		// network call. Scoped to (store, type, id) so it never starves a
		// different store's cache — see `_inflightObjectFetches` above.
		const key = `${this.$id}::${type}::${id}${extend.length > 0 ? '::' + extend.join(',') : ''}`
		const existing = _inflightObjectFetches.get(key)
		if (existing) {
			return existing
		}
		const request = extend.length > 0
			? this._requestObject(type, id, url, extend)
			: this._joinOrRequestObject(type, id, url)
		_inflightObjectFetches.set(key, request)
		try {
			return await request
		} finally {
			_inflightObjectFetches.delete(key)
		}
	},

	/**
	 * Fetch-by-id without `_extend`, shared with the page's related-record
	 * reads (utils/readRelatedOnce): a data card reading the same record by
	 * UUID while this runs joins it, and this joins a card's read that is
	 * still running. A joined read that fails or answers nothing falls back
	 * to this store's own request.
	 *
	 * @param {string} type The registered type slug
	 * @param {string} id The object id
	 * @param {string} url The pre-built request URL
	 * @return {Promise<object|null>} The object or null on error
	 * @spec openspec/specs/data-widget/spec.md#requirement-a-related-record-is-read-once-per-page-open
	 */
	async _joinOrRequestObject(type, id, url) {
		const running = runningRelatedRead(String(id))
		if (running) {
			const body = await running.catch(() => null)
			const data = body && typeof body === 'object' && !Array.isArray(body) && !Array.isArray(body.results) ? body : null
			if (data !== null) {
				this.objects = {
					...this.objects,
					[type]: { ...(this.objects[type] || {}), [id]: data },
				}
				return data
			}
			return this._requestObject(type, id, url)
		}
		const request = this._requestObject(type, id, url)
		offerRelatedRead(String(id), request.then((data) => {
			if (data === null || data === undefined) {
				throw new Error('no record')
			}
			return data
		}))
		return request
	},

	/**
	 * Perform the actual fetch-by-id network request and cache the result.
	 * Wrapped by `fetchObject`, which de-duplicates concurrent calls.
	 *
	 * @param {string} type The registered type slug
	 * @param {string} id The object id
	 * @param {string} url The pre-built request URL
	 * @param {string[]} [extend] The `_extend[]` values the URL carries (kept on a schema-fallback retry)
	 * @return {Promise<object|null>} The object or null on error
	 */
	async _requestObject(type, id, url, extend = []) {
		this.loading = { ...this.loading, [type]: true }
		this.errors = { ...this.errors, [type]: null }

		try {
			const response = await this._fetchWithSchemaFallback(
				type,
				(schema) => (schema === null
					? url
					: (extend.length > 0 ? this._buildUrlWithParams(type, { _extend: extend }, id, schema) : this._buildUrl(type, id, schema))),
				{
					method: 'GET',
					headers: this._buildHeaders(),
				},
			)

			if (!response.ok) {
				this.errors = { ...this.errors, [type]: await parseResponseError(response, type) }
				// A 404 on a fetch-by-id is an EXPECTED answer, not a fault:
				// asking whether an object exists is how a consumer finds out
				// that it does not. scholiq's credential-verification page is
				// built on exactly that question, so an unknown or revoked id is
				// the designed path — and the page renders the invalid state
				// correctly while this line failed its "no fatal JS errors" e2e
				// check, which the app has no way to suppress (#612).
				//
				// The outcome is already recorded in `this.errors[type]` for the
				// component to render, so the console write adds nothing the
				// consumer can act on. The same guard is on the sub-resource
				// path in createSubResourcePlugin / useSubResource; this is the
				// single-object path it missed, and it is the one that shipped
				// the message scholiq actually sees.
				//
				// Genuine faults (5xx, 403, …) still surface, and now say WHAT
				// went wrong: `parseResponseError` returns a reactive proxy,
				// which the console renders as an unreadable `Proxy(Object)`.
				if (response.status !== 404) {
					// eslint-disable-next-line no-console -- diagnostic for a failure this code already degrades from
					console.error(
						`Error fetching ${type}/${id}: ${response.status} ${response.statusText}`,
						toRaw(this.errors[type]),
					)
				}
				return null
			}

			const data = await response.json()

			this.objects = {
				...this.objects,
				[type]: { ...(this.objects[type] || {}), [id]: data },
			}

			return data
		} catch (error) {
			this.errors = {
				...this.errors,
				[type]: error.name === 'TypeError'
					? networkError(error)
					: genericError(error),
			}
			// eslint-disable-next-line no-console -- diagnostic for a failure this code already degrades from
			console.error(`Error fetching ${type}/${id}:`, error)
			return null
		} finally {
			this.loading = { ...this.loading, [type]: false }
		}
	},

	/**
	 * Update only some keys of an object: a PATCH carrying `changes`, so every
	 * key the caller did not send keeps its stored value. The saved object
	 * replaces the cached one.
	 *
	 * @param {string} type The registered type slug
	 * @param {string} id The object id
	 * @param {object} changes The keys to write, with their new values
	 * @return {Promise<object|null>} The saved object or null on error
	 * @spec openspec/specs/object-store/spec.md#requirement-an-edit-writes-only-the-keys-it-changed
	 */
	async patchObject(type, id, changes) {
		this.forgetKnownRows()
		this.loading = { ...this.loading, [type]: true }
		this.errors = { ...this.errors, [type]: null }

		try {
			const response = await this._fetchWithSchemaFallback(
				type,
				(schema) => this._buildUrl(type, id, schema),
				{
					method: 'PATCH',
					headers: this._buildHeaders(),
					body: JSON.stringify(changes || {}),
				},
			)

			if (!response.ok) {
				this.errors = { ...this.errors, [type]: await parseResponseError(response, type) }
				// eslint-disable-next-line no-console -- diagnostic for a failure this code already degrades from
				console.error(`Error saving ${type}:`, this.errors[type])
				return null
			}

			const data = await response.json()
			const savedId = data.id || id
			this.objects = {
				...this.objects,
				[type]: { ...(this.objects[type] || {}), [savedId]: data },
			}
			return data
		} catch (error) {
			this.errors = {
				...this.errors,
				[type]: error.name === 'TypeError'
					? networkError(error)
					: genericError(error),
			}
			// eslint-disable-next-line no-console -- diagnostic for a failure this code already degrades from
			console.error(`Error saving ${type}:`, error)
			return null
		} finally {
			this.loading = { ...this.loading, [type]: false }
		}
	},

	/**
	 * Create or update an object. Uses POST for new objects, PUT for updates.
	 *
	 * @param {string} type The registered type slug
	 * @param {object} objectData The object data (include `id` for updates)
	 * @return {Promise<object|null>} The saved object or null on error
	 */
	async saveObject(type, objectData) {
		this.forgetKnownRows()
		this.loading = { ...this.loading, [type]: true }
		this.errors = { ...this.errors, [type]: null }

		try {
			const isUpdate = !!objectData.id
			const method = isUpdate ? 'PUT' : 'POST'

			const response = await this._fetchWithSchemaFallback(
				type,
				(schema) => (isUpdate
					? this._buildUrl(type, objectData.id, schema)
					: this._buildUrl(type, null, schema)),
				{
					method,
					headers: this._buildHeaders(),
					body: JSON.stringify(objectData),
				},
			)

			if (!response.ok) {
				this.errors = { ...this.errors, [type]: await parseResponseError(response, type) }
				// eslint-disable-next-line no-console -- diagnostic for a failure this code already degrades from
				console.error(`Error saving ${type}:`, this.errors[type])
				return null
			}

			const data = await response.json()
			const savedId = data.id || objectData.id

			this.objects = {
				...this.objects,
				[type]: { ...(this.objects[type] || {}), [savedId]: data },
			}

			// Every create through the store lets an `advanceOn:
			// object-created` walkthrough step advance, whichever form made it.
			if (!isUpdate) {
				const config = this.objectTypeRegistry[type] || {}
				dispatchObjectCreated({ register: config.registerSlug || config.register, schema: config.schemaSlug || config.schema, object: data })
			}

			return data
		} catch (error) {
			this.errors = {
				...this.errors,
				[type]: error.name === 'TypeError'
					? networkError(error)
					: genericError(error),
			}
			// eslint-disable-next-line no-console -- diagnostic for a failure this code already degrades from
			console.error(`Error saving ${type}:`, error)
			return null
		} finally {
			this.loading = { ...this.loading, [type]: false }
		}
	},

	/**
	 * Delete an object by type and ID.
	 *
	 * @param {string} type The registered type slug
	 * @param {string} id The object ID
	 * @return {Promise<boolean>} True if deleted successfully
	 */
	async deleteObject(type, id) {
		this.forgetKnownRows()
		this.loading = { ...this.loading, [type]: true }
		this.errors = { ...this.errors, [type]: null }

		try {
			const response = await this._fetchWithSchemaFallback(
				type,
				(schema) => this._buildUrl(type, id, schema),
				{
					method: 'DELETE',
					headers: this._buildHeaders(),
				},
			)

			if (!response.ok) {
				this.errors = { ...this.errors, [type]: await parseResponseError(response, type) }
				// eslint-disable-next-line no-console -- diagnostic for a failure this code already degrades from
				console.error(`Error deleting ${type}/${id}:`, this.errors[type])
				return false
			}

			// A successful DELETE's body is never read either (#573) — same
			// in-flight request, just on the happy path.
			discardResponseBody(response)

			if (this.objects[type]) {
				const { [id]: _, ...remaining } = this.objects[type]
				this.objects = { ...this.objects, [type]: remaining }
			}
			if (this.collections[type]) {
				this.collections = {
					...this.collections,
					[type]: this.collections[type].filter((obj) => obj.id !== id),
				}
			}

			return true
		} catch (error) {
			this.errors = {
				...this.errors,
				[type]: error.name === 'TypeError'
					? networkError(error)
					: genericError(error),
			}
			// eslint-disable-next-line no-console -- diagnostic for a failure this code already degrades from
			console.error(`Error deleting ${type}/${id}:`, error)
			return false
		} finally {
			this.loading = { ...this.loading, [type]: false }
		}
	},

	/**
	 * Delete multiple objects by type and IDs in parallel.
	 * Each delete is run via Promise.all; partial success is reported so the UI can show which succeeded or failed.
	 *
	 * @param {string} type The registered type slug
	 * @param {string[]} ids Array of object IDs to delete
	 * @return {Promise<{ successfulIds: string[], failedIds: string[] }>} Result with successful and failed IDs
	 */
	async deleteObjects(type, ids) {
		this.forgetKnownRows()
		const result = { successfulIds: [], failedIds: [] }
		if (!ids?.length) {
			return result
		}

		this.loading = { ...this.loading, [type]: true }
		this.errors = { ...this.errors, [type]: null }

		try {
			const runOne = async (id) => {
				try {
					const url = this._buildUrl(type, id)
					const response = await trackedFetch(url, {
						method: 'DELETE',
						headers: this._buildHeaders(),
					})
					// Only the status is used, so nothing ever reads the body
					// (#573). A bulk delete of N objects would otherwise leave N
					// requests in flight.
					discardResponseBody(response)
					return { id, success: response.ok }
				} catch (error) {
					// eslint-disable-next-line no-console -- diagnostic for a failure this code already degrades from
					console.error(`Error deleting ${type}/${id}:`, error)
					return { id, success: false }
				}
			}

			const outcomes = await Promise.all(ids.map(runOne))
			for (const { id, success } of outcomes) {
				if (success) {
					result.successfulIds.push(id)
				} else {
					result.failedIds.push(id)
				}
			}

			if (result.successfulIds.length > 0) {
				const successSet = new Set(result.successfulIds)
				if (this.objects[type]) {
					const remaining = {}
					for (const [k, v] of Object.entries(this.objects[type])) {
						if (!successSet.has(k)) {
							remaining[k] = v
						}
					}
					this.objects = { ...this.objects, [type]: remaining }
				}
				if (this.collections[type]) {
					this.collections = {
						...this.collections,
						[type]: this.collections[type].filter((obj) => !successSet.has(obj.id)),
					}
				}
			}

			if (result.failedIds.length > 0) {
				this.errors = {
					...this.errors,
					[type]: genericError(new Error(`Failed to delete ${result.failedIds.length} item(s)`)),
				}
			}

			return result
		} finally {
			this.loading = { ...this.loading, [type]: false }
		}
	},

	/**
	 * Batch-resolve references by fetching multiple objects by their IDs.
	 * Uses the cache first, only fetches uncached objects.
	 *
	 * @param {string} type The registered type slug
	 * @param {string[]} ids Array of object IDs to resolve
	 * @return {Promise<{[key: string]: object}>} Map of id -> object
	 */
	async resolveReferences(type, ids) {
		if (!ids || ids.length === 0) {
			return {}
		}

		const uniqueIds = [...new Set(ids.filter(Boolean))]
		const result = {}
		const toFetch = []

		for (const id of uniqueIds) {
			const cached = this.objects[type]?.[id]
			if (cached) {
				result[id] = cached
			} else {
				toFetch.push(id)
			}
		}

		if (toFetch.length > 0) {
			const fetches = toFetch.map(async (id) => {
				try {
					const url = this._buildUrl(type, id)
					const response = await trackedFetch(url, {
						method: 'GET',
						headers: this._buildHeaders(),
					})
					if (response.ok) {
						const data = await response.json()
						this.objects = {
							...this.objects,
							[type]: { ...(this.objects[type] || {}), [id]: data },
						}
						result[id] = data
					}
				} catch {
					// Non-blocking — leave unresolved
				}
			})
			await Promise.all(fetches)
		}

		return result
	},
}

// ── Store factory ───────────────────────────────────────────────────────

/**
 * Create the object store definition with a given store ID and optional plugins.
 *
 * Plugins are merged into the store at definition time. Each plugin provides
 * additional state, getters, and actions (e.g. for sub-resources like files,
 * audit trails, relations).
 *
 * @param {string} storeId Pinia store identifier
 * @param {Array} [plugins] Array of plugin definitions
 * @param {string} [baseUrl] Base API URL override
 * @param {object} [extraOptions] Factory-level getters (organisationUuidGetter, languageGetter, targetLanguageGetter)
 * @return {() => object} Pinia store composable
 */
function defineObjectStore(storeId, plugins = [], baseUrl = DEFAULT_BASE_URL, extraOptions = {}) {
	const pluginState = mergePluginState(plugins)
	const pluginGetters = mergePluginGetters(plugins)
	const pluginActions = mergePluginActions(plugins)
	const setupPlugins = plugins.filter((p) => typeof p.setup === 'function')
	const initialized = new WeakSet()
	const factoryOrganisationUuidGetter = typeof extraOptions.organisationUuidGetter === 'function'
		? extraOptions.organisationUuidGetter
		: null
	const factoryLanguageGetter = typeof extraOptions.languageGetter === 'function'
		? extraOptions.languageGetter
		: null
	const factoryTargetLanguageGetter = typeof extraOptions.targetLanguageGetter === 'function'
		? extraOptions.targetLanguageGetter
		: null

	const useStore = defineStore(storeId, {
		state: () => {
			const base = baseState(baseUrl)
			if (factoryOrganisationUuidGetter) {
				base._options.organisationUuidGetter = factoryOrganisationUuidGetter
			}
			if (factoryLanguageGetter) {
				base._options.languageGetter = factoryLanguageGetter
			}
			if (factoryTargetLanguageGetter) {
				base._options.targetLanguageGetter = factoryTargetLanguageGetter
			}
			return {
				...base,
				...pluginState,
			}
		},

		getters: {
			...baseGetters,
			...pluginGetters,
		},

		actions: {
			...baseActions,
			...pluginActions,

			/**
			 * Clear all sub-resource data from active plugins.
			 * Calls each plugin's clear method (e.g. clearFiles, clearAuditTrails).
			 */
			clearAllSubResources() {
				for (const plugin of plugins) {
					const clearFn = `clear${capitalize(plugin.name)}`
					if (typeof this[clearFn] === 'function') {
						this[clearFn]()
					}
				}
			},
		},
	})

	if (setupPlugins.length === 0) {
		return useStore
	}

	return function useObjectStoreWithSetup(pinia) {
		const store = useStore(pinia)
		if (!initialized.has(store)) {
			initialized.add(store)
			for (const plugin of setupPlugins) {
				plugin.setup(store)
			}
		}
		return store
	}
}

/**
 * Default object store instance with ID 'conduction-objects'.
 *
 * Ships with `liveUpdatesPlugin` installed (manifest-live-updates): the
 * library's manifest-driven pages (CnIndexPage self-fetch, CnDetailPage
 * schema-driven, CnPageRenderer) all resolve THIS store, so it needs the
 * `subscribe`/`unsubscribe` actions for their auto-subscriptions to engage —
 * mirroring `createObjectStore`'s default-on behaviour (live-updates-default-on).
 * The plugin is fully inert until the first `subscribe()` call: no notify_push
 * probe, no websocket, no polling timers, no fetch-dedup wrapping.
 *
 * @example
 * import { useObjectStore } from '@conduction/nextcloud-vue'
 * const store = useObjectStore()
 */
export const useObjectStore = defineObjectStore(DEFAULT_STORE_ID, [liveUpdatesPlugin()], prefixUrl(DEFAULT_BASE_URL))

/**
 * Factory function to create an object store with a custom Pinia store ID
 * and optional plugins for sub-resources.
 *
 * @param {string} storeId Custom Pinia store identifier
 * @param {object} [options] Configuration options
 * @param {Array} [options.plugins] Array of sub-resource plugins
 * @param {string} [options.baseUrl] Base API URL override
 * @param {boolean|object} [options.liveUpdates] Live-updates plugin control. The
 *   `liveUpdatesPlugin` is installed BY DEFAULT on every store created via this
 *   factory. It is fully inert until the first `store.subscribe()` call: no
 *   websocket connection attempt, no polling timers, and no request-dedup
 *   wrapping happen before that. Pass `false` to opt out entirely (the store
 *   then has no `subscribe`/`unsubscribe` actions and no `liveStatus` state).
 *   Pass an options object (e.g. `{ pollIntervalCollection: 15000 }`) to
 *   configure the default-installed plugin. When `options.plugins` already
 *   contains a `liveUpdatesPlugin(...)` instance, that explicit instance wins
 *   and no second copy is installed (dedupe by plugin name `'liveUpdates'`).
 *   The default instance is installed BEFORE `options.plugins`, so on name
 *   collisions (a consumer plugin defining `subscribe`, `unsubscribe`, or
 *   live state keys) the consumer plugin keeps priority.
 *   See the `live-updates-default-on` change.
 * @param {() => string|null} [options.organisationUuidGetter] When set, every
 *   request stamps `X-OpenRegister-Organisation: <uuid>` for multi-tenancy.
 *   See the `multi-tenancy-context` change.
 * @param {() => string|null} [options.languageGetter] When set, every read URL
 *   stamps `?_lang=<bcp47>` so OR returns the localised projection per the
 *   `i18n-api-language-negotiation` contract. Returning `null` or an empty
 *   string skips the parameter. A throwing getter is downgraded to `null`.
 *   See the `i18n-language-negotiation-getters` change.
 * @param {() => string|null} [options.targetLanguageGetter] When set, every
 *   write request stamps `X-Translation-Target-Language: <bcp47>` so OR
 *   authors the payload into `_translations[<bcp47>]` instead of overwriting
 *   the canonical source row, per the `i18n-source-of-truth` contract.
 *   Returning `null` or an empty string skips the header. A throwing getter
 *   is downgraded to `null`.
 *   See the `i18n-language-negotiation-getters` change.
 * @return {() => object} Pinia store composable
 *
 * @example
 * // Basic (backwards compatible)
 * const useMyStore = createObjectStore('object')
 *
 * @example
 * // With plugins
 * import { filesPlugin, auditTrailsPlugin } from '@conduction/nextcloud-vue'
 * const useMyStore = createObjectStore('object', {
 *   plugins: [filesPlugin(), auditTrailsPlugin()],
 * })
 *
 * @example
 * // With custom baseUrl
 * const useMyStore = createObjectStore('object', {
 *   baseUrl: '/apps/myapp/api/objects',
 * })
 *
 * @example
 * // With i18n language negotiation (i18n-language-negotiation-getters)
 * import { useUserLanguage } from './composables/useUserLanguage.js'
 * const userLang = useUserLanguage()
 * const useMyStore = createObjectStore('object', {
 *   languageGetter:       () => userLang.value, // read stamps ?_lang=
 *   targetLanguageGetter: () => userLang.value, // write stamps X-Translation-Target-Language
 * })
 */
export function createObjectStore(storeId, options = {}) {
	const plugins = [...(options.plugins || [])]

	// Default-on live updates (live-updates-default-on):
	// install liveUpdatesPlugin unless the consumer opted out with
	// `liveUpdates: false`, or already passed their own instance (dedupe
	// by plugin name so explicit usage keeps working without a double
	// install). The plugin is inert until the first subscribe() call.
	//
	// The default instance is UNSHIFTED before options.plugins: plugin
	// merge order is later-wins (Object.assign), so consumer plugins keep
	// collision priority — a consumer plugin that defines its own
	// `subscribe`/`unsubscribe` action or `liveStatus` state overrides
	// the default install instead of being silently overridden by it.
	const hasExplicitLiveUpdates = plugins.some((p) => p && p.name === 'liveUpdates')
	if (options.liveUpdates !== false && !hasExplicitLiveUpdates) {
		const liveOpts = (typeof options.liveUpdates === 'object' && options.liveUpdates !== null)
			? options.liveUpdates
			: {}
		plugins.unshift(liveUpdatesPlugin(liveOpts))
	}

	return defineObjectStore(
		storeId,
		plugins,
		options.baseUrl || prefixUrl(DEFAULT_BASE_URL),
		{
			organisationUuidGetter: options.organisationUuidGetter || null,
			languageGetter: options.languageGetter || null,
			targetLanguageGetter: options.targetLanguageGetter || null,
		},
	)
}
