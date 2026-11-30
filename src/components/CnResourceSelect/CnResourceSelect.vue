<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<NcNoteCard
		v-if="scopeFailed"
		type="warning"
		data-testid="cn-resource-select-failed">
		{{ failedText || t('nextcloud-vue', 'The choices could not be read.') }}
	</NcNoteCard>
	<NcSelect
		v-else
		:inputId="inputId"
		:inputLabel="inputLabel"
		:modelValue="selectedOption"
		:options="displayOptions"
		:loading="loading"
		:clearable="clearable"
		:disabled="disabled"
		:placeholder="placeholder"
		:filterable="isScoped"
		:multiple="multiple"
		:keepOpen="multiple"
		label="label"
		@search="onSearch"
		@update:modelValue="onInput">
		<template #option="{ label: optLabel, __create }">
			<span v-if="__create" class="cn-resource-select__create">
				<Plus :size="16" />
				{{ createLabelFor(optLabel) }}
			</span>
			<span v-else>{{ optLabel }}</span>
		</template>
	</NcSelect>
</template>

<script>
import axios from '@nextcloud/axios'
import { translate as t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { NcNoteCard, NcSelect } from '@nextcloud/vue'
import Plus from 'vue-material-design-icons/Plus.vue'
import { useObjectStore } from '../../store/index.js'

/**
 * CnResourceSelect — an OpenRegister object picker that can CREATE from the
 * search term.
 *
 * Searches a `register` + `schema` for objects matching the typed text and
 * renders them as options. When the typed term matches no existing object, a
 * synthetic **"Create '<term>'"** option appears at the bottom; choosing it
 * persists a new object (via `useObjectStore().saveObject`, writing the term to
 * `labelField`) and selects it — so an agent who can't find a client just types
 * the name and makes one inline, never hitting a dead "no results" end.
 *
 * Emits `update:modelValue` (the selected object's id) and `create` (the
 * freshly-created object). The label of each option comes from `labelField`
 * (default `name`), the value from the object's id.
 *
 * Backwards-compatible, self-contained: it owns its own search + create flow,
 * so a consumer only needs to pass `register` + `schema` and bind `modelValue`.
 *
 * Three opt-in props cover the cases a plain object picker cannot:
 *
 *  - `filters` SCOPES the options to a parent selection, which is what makes a
 *    cascading pair work (pick a client, then only that client's contacts are
 *    offered). Changing the scope clears a now-invalid selection.
 *  - `preload` fetches a first page on mount so the field can be BROWSED, not
 *    only searched — the behaviour a user expects from a select.
 *  - `createHandler` replaces the built-in save. Creating from a bare term only
 *    works while the term is enough to satisfy the schema; the moment a
 *    required field must come from somewhere else (a server-minted key, a value
 *    worth collecting in a full dialog) the consumer owns the create and
 *    resolves the finished object back.
 *
 * `scope` offers a vocabulary scoped to an owner plus the rows every owner
 * shares: `{ field, value, includeUnscoped, dedupeOn }` reads the whole list
 * once (up to 200 rows), puts the rows whose `field` equals `value` first,
 * then (with `includeUnscoped`) the rows that name no owner, dropping an
 * unscoped row whose `dedupeOn` key an owned row already claims. An empty
 * `value` offers every row. The list is searched in place, nothing is
 * created, and a list that could not be read says so (`failedText`) instead
 * of drawing an empty picker, which would read as "there are none".
 *
 * Example:
 * ```vue
 * <CnResourceSelect
 *   register="pipelinq"
 *   schema="client"
 *   label-field="name"
 *   :model-value="clientId"
 *   :input-label="t('pipelinq', 'Client')"
 *   @update:modelValue="clientId = $event"
 *   @create="onClientCreated" />
 * ```
 */
export default {
	name: 'CnResourceSelect',

	components: { NcNoteCard, NcSelect, Plus },

	props: {
		/** OpenRegister register slug to search/create in. */
		register: {
			type: String,
			required: true,
		},

		/** OpenRegister schema slug to search/create in. */
		schema: {
			type: String,
			required: true,
		},

		/** Currently-selected object id (v-model), or an array of ids when `multiple`. */
		modelValue: {
			type: [String, Number, Array],
			default: '',
		},

		/**
		 * Pick several objects. `modelValue` is then an array of ids, and a
		 * create adds the new object to the selection.
		 */
		multiple: {
			type: Boolean,
			default: false,
		},

		/** Object field used as the option label AND written on create. */
		labelField: {
			type: String,
			default: 'name',
		},

		/** Accessible input label for the underlying NcSelect. */
		inputLabel: {
			type: String,
			default: '',
		},

		/**
		 * DOM id for the input (a11y association). Left undefined, NcSelect
		 * generates a unique id so its label stays tied to the input; an
		 * empty string would render id="" and a label for="" that names nothing.
		 */
		inputId: {
			type: String,
			default: undefined,
		},

		/** Whether the selection can be cleared. */
		clearable: {
			type: Boolean,
			default: true,
		},

		/** Minimum characters before searching / offering create. */
		minChars: {
			type: Number,
			default: 2,
		},

		/**
		 * Whether to offer the inline "Create '<term>'" option when the search
		 * yields no exact match. Off → behaves like a plain async object select.
		 */
		allowCreate: {
			type: Boolean,
			default: true,
		},

		/**
		 * Extra fields merged into the payload when creating a new object (e.g.
		 * a fixed `type` or `status`). The `labelField` is always set to the term.
		 *
		 * @type {object}
		 */
		createDefaults: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Field filters merged into the search query, so the option list can be
		 * SCOPED to a parent selection — the cascading-select case (pick a
		 * client, then only that client's contacts are offered). Changing this
		 * reloads the options and clears a selection that no longer belongs to
		 * the new scope.
		 *
		 * Example: `:filters="{ client: form.client }"`.
		 *
		 * @type {object}
		 */
		filters: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Field values the candidates must match (`{ lifecycle: 'active' }`),
		 * merged into the list query like `filters`. Use it for a fixed
		 * narrowing; `filters` is for a scope that follows another field.
		 *
		 * @type {object}
		 */
		filter: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Ids to leave out of the options, for example the record a transition
		 * runs on when it must not be picked as its own target.
		 *
		 * @type {Array<string>}
		 */
		exclude: {
			type: Array,
			default: () => [],
		},

		/**
		 * Load a first page of options on mount (and whenever `filters`
		 * change) instead of waiting for `minChars` of typing. Lets the field
		 * be BROWSED like a plain select while still searching server-side once
		 * the user types. Off by default so existing consumers keep their
		 * search-only behaviour and issue no extra request.
		 */
		preload: {
			type: Boolean,
			default: false,
		},

		/**
		 * Disable the input — e.g. a dependent select waiting on its parent.
		 */
		disabled: {
			type: Boolean,
			default: false,
		},

		/** Placeholder text for the underlying NcSelect. */
		placeholder: {
			type: String,
			default: '',
		},

		/**
		 * Override how a new object is created from the typed term. Receives
		 * `(term, payload)` and MUST resolve to the created object (or a falsy
		 * value to abort, e.g. the user cancelled a dialog).
		 *
		 * Without it the component posts `payload` straight to
		 * `objectStore.saveObject`, which is wrong whenever the schema requires
		 * a field the term cannot supply — a server-minted foreign key, say, or
		 * anything the consumer would rather collect in a full create dialog.
		 *
		 * @type {((term: string, payload: object) => Promise<object|null>)|null}
		 */
		createHandler: {
			type: Function,
			default: null,
		},

		/**
		 * Scope the options to one owner plus the shared rows:
		 * `{ field, value, includeUnscoped?, dedupeOn? }` (see above).
		 *
		 * @type {{field: string, value: string, includeUnscoped: boolean, dedupeOn: string}|null}
		 */
		scope: {
			type: Object,
			default: null,
		},

		/** With `scope`: the sentence shown when the list could not be read. */
		failedText: {
			type: String,
			default: '',
		},
	},

	emits: ['update:modelValue', 'create'],

	data() {
		return {
			search: '',
			loading: false,
			options: [],
			// The selected option object kept locally so the label shows even
			// before/without a matching search result (e.g. a pre-set modelValue).
			localSelected: null,
			// Options seen so far, keyed by value, so a multiple selection
			// keeps its labels when the search results move on.
			known: {},
			// Scope mode: whether reading the vocabulary failed.
			scopeFailed: false,
		}
	},

	computed: {
		/** Pinia object store handle (resolved lazily so a Pinia-less test still mounts). */
		objectStore() {
			try {
				return useObjectStore()
			} catch {
				return null
			}
		},

		/**
		 * The selected ids as strings (multiple mode).
		 *
		 * @return {string[]}
		 */
		selectedIds() {
			const value = this.modelValue
			if (Array.isArray(value)) {
				return value.filter((v) => v !== null && v !== undefined && v !== '').map((v) => String(v))
			}
			return value ? [String(value)] : []
		},

		/** @return {boolean} Whether the options come from a `scope`. */
		isScoped() {
			return !!(this.scope && this.scope.field)
		},

		/** @return {string} A stable identity of the scope. */
		scopeKey() {
			return this.isScoped ? JSON.stringify(this.scope) : ''
		},

		/** The `${register}-${schema}` object-type slug used by the store. */
		typeSlug() {
			return `${this.register}-${this.schema}`
		},

		/** The currently-selected option, for NcSelect's model-value. */
		selectedOption() {
			if (this.multiple) {
				return this.selectedIds.map((id) => this.known[id]
					|| this.options.find((o) => o.value === id)
					|| { value: id, label: id })
			}
			if (this.localSelected && this.localSelected.value === this.modelValue) {
				return this.localSelected
			}
			return this.options.find((o) => o.value === this.modelValue) || null
		},

		/**
		 * The option list shown in the dropdown — the search results, plus a
		 * synthetic "Create '<term>'" entry when create is allowed and the term
		 * is long enough and matches no existing option label exactly.
		 *
		 * @return {Array<object>}
		 */
		displayOptions() {
			if (this.isScoped) {
				return this.options
			}
			const skip = new Set((this.exclude || []).map(String))
			const opts = this.options.filter((o) => !skip.has(String(o.value)))
			const term = this.search.trim()
			if (this.allowCreate && term.length >= this.minChars) {
				const exact = opts.some((o) => (o.label || '').toLowerCase() === term.toLowerCase())
				if (!exact) {
					opts.push({ value: '__create__', label: term, __create: true })
				}
			}
			return opts
		},

		/**
		 * Stable string identity for `filters`. Watching the object itself
		 * would re-fire on every parent re-render (a fresh object literal is a
		 * new identity even when the values are unchanged), reloading options
		 * and clobbering the selection in a loop.
		 *
		 * @return {string}
		 */
		filtersKey() {
			return JSON.stringify({ ...(this.filters || {}), ...(this.filter || {}) })
		},

		/**
		 * `filters` with empty entries dropped. A parent that has not been
		 * chosen yet holds `null`, and forwarding `client=` as a query param
		 * asks the API for objects whose client is the empty string — which
		 * matches nothing and reads as "no results" rather than "not scoped".
		 *
		 * @return {object}
		 */
		activeFilters() {
			const out = {}
			for (const [key, value] of Object.entries({ ...(this.filters || {}), ...(this.filter || {}) })) {
				if (value !== null && value !== undefined && value !== '') {
					out[key] = value
				}
			}
			return out
		},
	},

	watch: {
		modelValue: {
			immediate: true,
			handler() {
				this.ensureSelectedLoaded()
			},
		},

		scopeKey(next, prev) {
			if (next !== prev && next !== '') {
				this.loadScopedOptions()
			}
		},

		filtersKey(next, prev) {
			if (next === prev) {
				return
			}
			// The scope moved, so anything already selected may no longer be
			// in it. Drop the stale options + selection, then re-seed.
			this.options = []
			if (this.selectedIds.length > 0) {
				this.localSelected = null
				this.$emit('update:modelValue', this.multiple ? [] : '')
			}
			if (this.search.trim().length >= this.minChars) {
				this.onSearch(this.search)
			} else {
				this.loadInitialOptions()
			}
		},
	},

	created() {
		if (this.isScoped) {
			this.loadScopedOptions()
			return
		}
		this.loadInitialOptions()
	},

	methods: {
		t,

		/**
		 * Scope mode: read every row once and order them, owned first.
		 *
		 * @return {Promise<void>}
		 */
		async loadScopedOptions() {
			this.loading = true
			this.scopeFailed = false
			try {
				const url = generateUrl(`/apps/openregister/api/objects/${encodeURIComponent(this.register)}/${encodeURIComponent(this.schema)}`)
				const { data } = await axios.get(url, { params: { ...this.activeFilters, _limit: 200 } })
				const rows = Array.isArray(data?.results) ? data.results : (Array.isArray(data) ? data : null)
				if (rows === null) {
					throw new Error('Not a list')
				}
				this.options = this.remember(this.scopedOptions(rows))
			} catch {
				this.options = []
				this.scopeFailed = true
			} finally {
				this.loading = false
			}
		},

		/**
		 * The owner a row is scoped to, '' when it names none.
		 *
		 * @param {object} row A row.
		 * @return {string} The owner id.
		 */
		ownerOf(row) {
			const value = row ? row[this.scope.field] : null
			if (value && typeof value === 'object') {
				return String(value.id || (value['@self'] && value['@self'].id) || '')
			}
			return String(value || '').trim()
		},

		/**
		 * The rows offered under the scope, in order: the owner's own rows,
		 * then the unscoped ones whose `dedupeOn` key no own row claims.
		 *
		 * @param {Array<object>} rows Every row read.
		 * @return {Array<object>} The options.
		 */
		scopedOptions(rows) {
			const all = rows.filter((row) => row && this.toOption(row).value !== '')
			const wanted = String(this.scope.value || '').trim()
			if (wanted === '' || wanted.startsWith('@')) {
				return all.map((row) => this.toOption(row))
			}
			const own = all.filter((row) => this.ownerOf(row) === wanted)
			const key = this.scope.dedupeOn
			const claimed = new Set(key ? own.map((row) => String(row[key] || '').trim()).filter(Boolean) : [])
			const shared = this.scope.includeUnscoped
				? all.filter((row) => this.ownerOf(row) === '' && !(key && claimed.has(String(row[key] || '').trim())))
				: []
			return [...own, ...shared].map((row) => this.toOption(row))
		},

		/**
		 * Seed the dropdown with a first page of options so the field can be
		 * browsed without typing. No-op unless `preload` is set.
		 *
		 * @return {Promise<void>}
		 */
		async loadInitialOptions() {
			if (!this.preload || !this.objectStore) {
				return
			}
			this.loading = true
			try {
				this.ensureRegistered()
				const collection = await this.objectStore.fetchCollectionForOptions(this.typeSlug, {
					...this.activeFilters,
					_limit: 20,
				})
				const items = Array.isArray(collection)
					? collection
					: (this.objectStore.collections[this.typeSlug] || [])
				this.options = this.remember(items.map((o) => this.toOption(o)))
			} catch {
				this.options = []
			} finally {
				this.loading = false
			}
		},

		/**
		 * The translated "Create 'X'" label for the synthetic option.
		 *
		 * @param {string} term The typed term.
		 * @return {string}
		 */
		createLabelFor(term) {
			return t('nextcloud-vue', 'Create "{term}"', { term })
		},

		/**
		 * Run an object search (debounced via NcSelect's own throttling) for the
		 * typed term. Failures degrade to an empty option list.
		 *
		 * @param {string} term The search term from NcSelect.
		 * @return {Promise<void>}
		 */
		async onSearch(term) {
			this.search = term || ''
			if (this.isScoped) {
				return
			}
			if (!this.objectStore || this.search.trim().length < this.minChars) {
				// Below the search threshold: fall back to the browsable first
				// page when preloading, rather than blanking the list.
				this.options = []
				this.loadInitialOptions()
				return
			}
			this.loading = true
			try {
				this.ensureRegistered()
				const collection = await this.objectStore.fetchCollectionForOptions(this.typeSlug, {
					...this.activeFilters,
					_search: this.search.trim(),
					_limit: 20,
				})
				const items = Array.isArray(collection)
					? collection
					: (this.objectStore.collections[this.typeSlug] || [])
				this.options = this.remember(items.map((o) => this.toOption(o)))
			} catch {
				this.options = []
			} finally {
				this.loading = false
			}
		},

		/**
		 * Handle a selection. A real option emits its id; the synthetic create
		 * option triggers object creation.
		 *
		 * @param {object|null} option The chosen option (or null on clear).
		 * @return {Promise<void>}
		 */
		async onInput(option) {
			if (this.multiple) {
				await this.onMultipleInput(Array.isArray(option) ? option : (option ? [option] : []))
				return
			}
			if (!option) {
				this.localSelected = null
				/**
				 * @event update:modelValue The selected (or newly-created) object id, or '' when cleared.
				 * @type {string}
				 */
				this.$emit('update:modelValue', '')
				return
			}
			if (option.__create) {
				await this.createFromTerm(option.label)
				return
			}
			this.localSelected = option
			this.$emit('update:modelValue', option.value)
		},

		/**
		 * Handle a change of a multiple selection. A synthetic create option
		 * creates the object and adds it; the rest emit their ids.
		 *
		 * @param {Array<object>} chosen The selected options.
		 * @return {Promise<void>}
		 */
		async onMultipleInput(chosen) {
			const createOption = chosen.find((o) => o && o.__create)
			const ids = chosen.filter((o) => o && !o.__create).map((o) => String(o.value))
			this.remember(chosen.filter((o) => o && !o.__create))
			if (!createOption) {
				this.$emit('update:modelValue', ids)
				return
			}
			const created = await this.createFromTerm(createOption.label, ids)
			if (!created) {
				this.$emit('update:modelValue', ids)
			}
		},

		/**
		 * Cache options by value so their labels survive a new search.
		 *
		 * @param {Array<object>} options Options to remember.
		 * @return {Array<object>} The same options.
		 */
		remember(options) {
			const next = { ...this.known }
			for (const o of options) {
				if (o && o.value) {
					next[o.value] = o
				}
			}
			this.known = next
			return options
		},

		/**
		 * Create a new object from the typed term and select it.
		 *
		 * @param {string} term The term to write to `labelField`.
		 * @param {string[]} [keep] Multiple mode: the ids already selected, which the new id joins.
		 * @return {Promise<object|null>} The created object, or null.
		 */
		async createFromTerm(term, keep = []) {
			if (!this.objectStore && !this.createHandler) {
				return null
			}
			const name = (term || '').trim()
			if (!name) {
				return null
			}
			this.loading = true
			try {
				// The active scope is part of the new object's identity: a
				// contact created while the list is filtered to one client
				// belongs to that client. An explicit createDefaults entry
				// still wins.
				const payload = { ...this.activeFilters, ...this.createDefaults, [this.labelField]: name }
				let created
				if (this.createHandler) {
					// A falsy resolve means the consumer aborted (cancelled
					// dialog) — leave the selection untouched.
					created = await this.createHandler(name, payload)
				} else {
					this.ensureRegistered()
					created = await this.objectStore.saveObject(this.typeSlug, payload)
				}
				if (!created) {
					return null
				}
				const option = this.toOption(created)
				this.remember([option])
				this.options = [option, ...this.options.filter((o) => o.value !== option.value)]
				this.localSelected = option
				this.search = ''
				this.$emit('update:modelValue', this.multiple
					? [...keep.filter((id) => id !== option.value), option.value]
					: option.value)
				/**
				 * @event create A new object was created from the search term.
				 * @type {object} The created OpenRegister object.
				 */
				this.$emit('create', created)
				return created
			} catch (e) {
				// eslint-disable-next-line no-console
				console.warn('[CnResourceSelect] create failed', e)
				return null
			} finally {
				this.loading = false
			}
		},

		/**
		 * Map an OpenRegister object to an option `{ value, label }`.
		 *
		 * @param {object} obj The object.
		 * @return {{value: string, label: string}}
		 */
		toOption(obj) {
			const id = String(obj.id || (obj['@self'] && obj['@self'].id) || '')
			const label = obj[this.labelField] || obj.name || obj.title || id
			return { value: id, label }
		},

		/**
		 * Register the object type with the store (idempotent) so search/create
		 * route to the right register+schema.
		 */
		ensureRegistered() {
			if (this.objectStore && typeof this.objectStore.registerObjectType === 'function') {
				try {
					this.objectStore.registerObjectType(this.typeSlug, this.schema, this.register)
				} catch {
					// Already registered or store not ready — non-fatal.
				}
			}
		},

		/**
		 * When a `modelValue` is set but no matching option is loaded, fetch the
		 * single object so its label renders (e.g. a pre-filled client id).
		 *
		 * @return {Promise<void>}
		 */
		async ensureSelectedLoaded() {
			if (this.multiple) {
				await this.ensureManyLoaded()
				return
			}
			if (!this.modelValue || this.selectedOption || !this.objectStore || this.isScoped) {
				return
			}
			try {
				this.ensureRegistered()
				if (typeof this.objectStore.fetchObject !== 'function') {
					return
				}
				const obj = await this.objectStore.fetchObject(this.typeSlug, String(this.modelValue))
				if (obj) {
					this.localSelected = this.toOption(obj)
				}
			} catch {
				// Leave the id un-labelled rather than crash.
			}
		},

		/**
		 * Multiple mode: fetch each selected id whose label is not known yet.
		 *
		 * @return {Promise<void>}
		 */
		async ensureManyLoaded() {
			if (!this.objectStore || typeof this.objectStore.fetchObject !== 'function') {
				return
			}
			const missing = this.selectedIds.filter((id) => !this.known[id] && !this.options.some((o) => o.value === id))
			if (missing.length === 0) {
				return
			}
			this.ensureRegistered()
			for (const id of missing) {
				try {
					const obj = await this.objectStore.fetchObject(this.typeSlug, id)
					if (obj) {
						this.remember([this.toOption(obj)])
					}
				} catch {
					// Leave the id un-labelled rather than crash.
				}
			}
		},
	},
}
</script>

<style scoped>
.cn-resource-select__create {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	color: var(--color-primary-element);
	font-weight: 600;
}
</style>
