<!--
  CnFilesPage — File-browser / document surface.

  v1: lists the contents of `folder` via the WebDAV listing returned
  by Nextcloud's Files API. The component renders a CnDataTable with
  columns for name, size, mtime, and type, with optional MIME-type
  filtering via `allowedTypes`.

  Heads-up — the Nextcloud Files webview is NOT directly embeddable
  in another app's route; the public path is `/apps/files`, mounted
  by the Files app itself. This component therefore renders a
  lightweight listing that scopes to `folder` and provides a "Open in
  Files" link as the bridge to the full Files UI. Consumers wanting
  the full file-picker UX should use the `#files-view` slot to drop
  in their own component (e.g. `OC.dialogs.filepicker` or a custom
  WebDAV-backed listing).
-->
<template>
	<div class="cn-files-page" data-testid="cn-files-page">
		<!-- Header — overridable via #header slot. CnPageHeader renders whenever
		     there is a title: `visuallyHidden` keeps the <h1> in the
		     accessibility tree (and out of the visual layout) when showTitle is
		     false, so <main> is never left with no heading at all
		     (WCAG 2.4.6 / 1.3.1). -->
		<slot
			name="header"
			:title="title"
			:description="description"
			:icon="icon">
			<CnPageHeader
				v-if="title"
				:title="title"
				:description="description"
				:icon="icon"
				:visuallyHidden="!showTitle" />
		</slot>

		<!-- Actions slot -->
		<div v-if="$slots.actions || $slots.actions" class="cn-files-page__actions">
			<slot name="actions">
				<NcButton variant="secondary" :href="openInFilesUrl">
					<template #icon>
						<OpenInNew :size="20" />
					</template>
					{{ openInFilesLabel }}
				</NcButton>
			</slot>
		</div>

		<!-- Files view — overridable via #files-view slot. Default is a
		     simple data-table listing of the folder contents. The
		     scoped slot exposes `{ folder, allowedTypes, files,
		     loading, error, refresh }` so a consumer-supplied file
		     browser can wire to the same state. -->
		<slot
			name="files-view"
			:folder="folder"
			:allowedTypes="allowedTypes"
			:files="shownRows"
			:loading="isLoading"
			:error="shownError"
			:refresh="refresh">
			<div class="cn-files-page__body">
				<CnFilterBar
					v-if="source && (filters.length > 0 || searchParam)"
					class="cn-files-page__filters"
					:filters="shownFilters"
					:showSearch="Boolean(searchParam)"
					:searchValue="searchTerm"
					@search="onSearch"
					@filterChange="onFilterChange"
					@clearAll="clearFilters" />
				<div v-if="isLoading" class="cn-files-page__loading">
					<NcLoadingIcon :size="32" />
				</div>
				<div v-else-if="shownError" class="cn-files-page__error">
					<slot name="error" :error="shownError">
						<NcEmptyContent :name="errorText">
							<template #icon>
								<AlertCircleOutline :size="64" />
							</template>
						</NcEmptyContent>
					</slot>
				</div>
				<div v-else-if="shownRows.length === 0" class="cn-files-page__empty">
					<slot name="empty">
						<NcEmptyContent :name="emptyText">
							<template #icon>
								<FolderOutline :size="64" />
							</template>
						</NcEmptyContent>
					</slot>
				</div>
				<CnDataTable
					v-else
					:columns="tableColumns"
					:rows="shownRows"
					:rowKey="source ? 'id' : 'path'"
					:emptyText="emptyText">
					<template v-if="rowActions.length > 0" #row-actions="{ row }">
						<span class="cn-files-page__row-actions">
							<NcButton
								v-for="action in actionsFor(row)"
								:key="action.id"
								variant="tertiary"
								:disabled="busyRow === row.id"
								:data-testid="'cn-files-page-action-' + action.id"
								@click="runAction(action, row)">
								{{ action.label }}
							</NcButton>
						</span>
					</template>
				</CnDataTable>
			</div>
		</slot>

		<NcDialog
			v-if="shownField"
			:name="shownField.label"
			data-testid="cn-files-page-field-dialog"
			@closing="shownField = null">
			<pre class="cn-files-page__field-text">{{ shownField.text }}</pre>
		</NcDialog>
	</div>
</template>

<script>
import axios from '@nextcloud/axios'
import { translate as t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import {
	NcButton,
	NcDialog,
	NcEmptyContent,
	NcLoadingIcon,
} from '@nextcloud/vue'
import AlertCircleOutline from 'vue-material-design-icons/AlertCircleOutline.vue'
import FolderOutline from 'vue-material-design-icons/FolderOutline.vue'
import OpenInNew from 'vue-material-design-icons/OpenInNew.vue'
import { CnDataTable } from '../CnDataTable/index.js'
import { CnFilterBar } from '../CnFilterBar/index.js'
import { CnPageHeader } from '../CnPageHeader/index.js'

/**
 * CnFilesPage — File-browser / document surface.
 *
 * Lists the contents of `folder` and provides a quick action to
 * open the same folder in the Nextcloud Files app. The default
 * listing is a simple table; the `#files-view` slot fully replaces
 * the default so consumers can drop in their own file picker /
 * WebDAV component.
 *
 * Limitations (v1) — see the change's "Custom fallbacks" report:
 *  - The component does NOT bundle a full WebDAV client. The
 *    `files` array is populated from the consumer-supplied `files`
 *    prop OR from the `#files-view` slot's own data; if neither is
 *    set, the component falls back to its empty-state. This keeps
 *    the library zero-dep on `webdav` while still letting consumers
 *    wire a richer listing.
 *  - No upload, no rename, no delete. Use the "Open in Files" link
 *    or fill the `#files-view` slot to provide those actions.
 *
 * Slots:
 *  - `#header` — Replaces the CnPageHeader.
 *  - `#actions` — Right-aligned actions area; defaults to an "Open
 *    in Files" button.
 *  - `#files-view` — Replaces the entire default listing. Scope:
 *    `{ folder, allowedTypes, files, loading, error, refresh }`.
 *  - `#empty` — Replaces the empty-state.
 *  - `#error` — Replaces the error state. Scope: `{ error }`.
 */
export default {
	name: 'CnFilesPage',

	components: {
		NcButton,
		NcDialog,
		NcEmptyContent,
		NcLoadingIcon,
		OpenInNew,
		FolderOutline,
		AlertCircleOutline,
		CnDataTable,
		CnFilterBar,
		CnPageHeader,
	},

	inject: {
		cnOpenModal: { default: null },
	},

	props: {
		/** Page title. */
		title: {
			type: String,
			default: () => t('nextcloud-vue', 'Files'),
		},

		/** Description shown under the title when `showTitle` is set. */
		description: {
			type: String,
			default: '',
		},

		/**
		 * Whether to render the inline page header VISIBLY. When false the
		 * `<h1>` is still rendered visually-hidden, so the `<main>` landmark
		 * always has an accessible heading (WCAG 2.4.6 / 1.3.1).
		 */
		showTitle: {
			type: Boolean,
			default: false,
		},

		/** MDI icon name for the header. */
		icon: {
			type: String,
			default: '',
		},

		/**
		 * Folder path within the user's Nextcloud filesystem. Required
		 * for the "Open in Files" link to work; the spec marks this
		 * field required at the manifest level.
		 */
		folder: {
			type: String,
			required: true,
		},

		/**
		 * MIME types to filter on. Each entry is matched literally OR
		 * as a wildcard with a trailing `/*`. Examples:
		 * `['application/pdf']` keeps only PDFs;
		 * `['image/*']` keeps every image MIME.
		 *
		 * @type {string[]}
		 */
		allowedTypes: {
			type: Array,
			default: () => [],
		},

		/**
		 * Pre-loaded file listing — used when the consumer wants to
		 * provide their own data fetch (e.g. via the consuming app's
		 * existing FilesPlugin). Each entry: `{ name, path, size,
		 * mtime, mime }`. When empty, the component falls back to the
		 * `#files-view` slot or the empty-state.
		 *
		 * @type {Array<object>}
		 */
		files: {
			type: Array,
			default: () => [],
		},

		/** Whether a fetch is in progress (rendered as a spinner). */
		loading: {
			type: Boolean,
			default: false,
		},

		/** Error object/message — when truthy the error state shows. */
		error: {
			type: [Error, String, Object],
			default: null,
		},

		/** Empty-state text. */
		emptyText: {
			type: String,
			default: () => t('nextcloud-vue', 'No files in this folder'),
		},

		/** Error-state text. */
		errorText: {
			type: String,
			default: () => t('nextcloud-vue', 'Could not load folder contents'),
		},

		/** Label for the "Open in Files" button. */
		openInFilesLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Open in Files'),
		},

		/**
		 * Optional refresh callback wired to the slot scope. The library
		 * cannot trigger a re-fetch on its own (no built-in WebDAV
		 * client), so consumers pass their own re-fetch function in.
		 *
		 * @type {(() => void|Promise<void>)|null}
		 */
		onRefresh: {
			type: Function,
			default: null,
		},

		/**
		 * Where the page reads its rows itself, so a manifest page can list
		 * records the app serves (for example extracted files) without a
		 * consumer passing `files`. `url` is app-relative and goes through
		 * `generateUrl`; `params` are sent as the query. The answer is a list,
		 * or an object with a `results` list. When set, `files` and
		 * `allowedTypes` are not used, and rows are keyed on their `id`.
		 *
		 * @type {{url: string, params?: object}|null}
		 */
		source: {
			type: Object,
			default: null,
		},

		/**
		 * Column definitions as CnDataTable takes them. When empty, the
		 * folder listing's name, size, modified and type columns are shown.
		 *
		 * @type {Array<{key: string, label: string, sortable?: boolean}>}
		 */
		columns: {
			type: Array,
			default: () => [],
		},

		/**
		 * Actions offered on each row. `url` is app-relative and takes
		 * `{id}` from the row; `method` defaults to `post`. `when` shows the
		 * action only on rows whose fields equal the given values, for
		 * example `{ status: 'failed' }` for a retry. After an action the
		 * page reads its `source` again. Rights are checked by the server
		 * route the action calls. An action with `show` instead of `url`
		 * opens the named field of the row in a dialog, for example
		 * `show: 'extractionError'` for a "View error". An action with
		 * `dialog` instead opens the `kind: 'modal'` registry entry of that
		 * name through CnAppRoot, with the row as the prop named by
		 * `dialogProp` (default `row`). `whenPresent` lists row fields that must be filled
		 * for the action to show.
		 *
		 * @type {Array<{id: string, label: string, url?: string, show?: string, dialog?: string, dialogProp?: string, whenPresent?: string[], method?: string, when?: object}>}
		 */
		rowActions: {
			type: Array,
			default: () => [],
		},

		/**
		 * Filters drawn above the table when a `source` is set, as CnFilterBar
		 * takes them (without `value`). A chosen value is sent to the source as
		 * the query parameter named by the filter's `key`.
		 *
		 * @type {Array<{key: string, label: string, type: 'select'|'text'|'checkbox', options?: Array}>}
		 */
		filters: {
			type: Array,
			default: () => [],
		},

		/**
		 * The query parameter the search text is sent as when a `source` is
		 * set, for example `search`. Empty draws no search field.
		 */
		searchParam: {
			type: String,
			default: '',
		},
	},

	emits: ['action-done', 'action-failed'],

	data() {
		return {
			sourceRows: [],
			sourceLoading: false,
			sourceError: null,
			busyRow: null,
			filterValues: {},
			searchTerm: '',
			searchTimer: null,
			sourceRequest: 0,
			shownField: null,
		}
	},

	computed: {
		/** The declared columns, or the folder listing's default columns. */
		tableColumns() {
			if (this.columns.length > 0) {
				return this.columns
			}
			return [
				{ key: 'name', label: t('nextcloud-vue', 'Name'), sortable: true },
				{ key: 'size', label: t('nextcloud-vue', 'Size') },
				{ key: 'mtime', label: t('nextcloud-vue', 'Modified'), sortable: true },
				{ key: 'mime', label: t('nextcloud-vue', 'Type') },
			]
		},

		/**
		 * Files-app URL for the configured folder. The shape
		 * (`/apps/files/files?dir=…`) is stable on Nextcloud 26+; for older
		 * releases the consumer can override the button via `#actions`.
		 *
		 * @return {string}
		 */
		openInFilesUrl() {
			return generateUrl('/apps/files/files?dir={dir}', { dir: this.folder })
		},

		/** The declared filters with the values chosen so far. */
		shownFilters() {
			return this.filters.map((filter) => ({ ...filter, value: this.filterValues[filter.key] ?? null }))
		},

		/** The source's query: its own params, the chosen filters and the search text. */
		sourceQuery() {
			const query = { ...(this.source?.params || {}) }
			for (const [key, value] of Object.entries(this.filterValues)) {
				if (value !== null && value !== '' && value !== false && value !== undefined) {
					query[key] = value
				}
			}
			if (this.searchParam && this.searchTerm !== '') {
				query[this.searchParam] = this.searchTerm
			}
			return query
		},

		/** The rows the table shows: the source's rows, or the filtered files. */
		shownRows() {
			return this.source ? this.sourceRows : this.filteredFiles
		},

		/** Whether the consumer or the source fetch is loading. */
		isLoading() {
			return this.loading || this.sourceLoading
		},

		/** The consumer's error, else the source fetch's error. */
		shownError() {
			return this.error || this.sourceError
		},

		/** Files filtered by `allowedTypes`. */
		filteredFiles() {
			if (!this.allowedTypes || this.allowedTypes.length === 0) {
				return this.files
			}
			return this.files.filter((f) => this.matchesAllowedTypes(f.mime))
		},
	},

	watch: {
		source: {
			handler() {
				this.loadSource()
			},

			deep: true,
			immediate: true,
		},
	},

	beforeUnmount() {
		clearTimeout(this.searchTimer)
	},

	methods: {
		/**
		 * Read the rows from `source`. Does nothing without a source. An answer
		 * that arrives after a newer request was sent is dropped.
		 *
		 * @return {Promise<void>}
		 */
		async loadSource() {
			if (!this.source || !this.source.url) {
				return
			}
			const request = ++this.sourceRequest
			this.sourceLoading = true
			this.sourceError = null
			try {
				const response = await axios.get(generateUrl(this.source.url), { params: this.sourceQuery })
				if (request !== this.sourceRequest) {
					return
				}
				const data = response.data
				this.sourceRows = Array.isArray(data) ? data : (Array.isArray(data?.results) ? data.results : [])
			} catch (e) {
				if (request !== this.sourceRequest) {
					return
				}
				this.sourceError = e
				this.sourceRows = []
			} finally {
				if (request === this.sourceRequest) {
					this.sourceLoading = false
				}
			}
		},

		/**
		 * The row actions whose `when` matches the row.
		 *
		 * @param {object} row The row.
		 * @return {Array<object>} The actions to show.
		 */
		actionsFor(row) {
			return this.rowActions.filter((action) => Object.entries(action.when || {})
				.every(([field, value]) => row[field] === value)
				&& (action.whenPresent || []).every((field) => Boolean(row[field])))
		},

		/**
		 * Run one row action, then read the source again.
		 *
		 * @param {object} action The action.
		 * @param {object} row The row it runs on.
		 * @return {Promise<void>}
		 */
		async runAction(action, row) {
			if (action.dialog) {
				if (typeof this.cnOpenModal === 'function') {
					this.cnOpenModal(action.dialog, { [action.dialogProp || 'row']: row })
				} else {
					// eslint-disable-next-line no-console
					console.warn('[CnFilesPage] the "' + action.dialog + '" dialog action needs CnAppRoot, which provides cnOpenModal')
				}
				return
			}
			if (action.show) {
				this.shownField = { label: action.label, text: String(row[action.show] ?? '') }
				return
			}
			this.busyRow = row.id
			try {
				const method = (action.method || 'post').toLowerCase()
				await axios({ method, url: generateUrl(action.url, { id: row.id }) })
				/**
				 * @event action-done Emitted after a row action succeeded.
				 * @type {{action: string, row: object}}
				 */
				this.$emit('action-done', { action: action.id, row })
				await this.loadSource()
			} catch (e) {
				/**
				 * @event action-failed Emitted when a row action failed; the row stays as it was.
				 * @type {{action: string, row: object, error: Error}}
				 */
				this.$emit('action-failed', { action: action.id, row, error: e })
			} finally {
				this.busyRow = null
			}
		},

		/**
		 * Keep a filter's chosen value and read the source again. A select
		 * option object is reduced to its `value`.
		 *
		 * @param {{key: string, value: unknown}} change The filter and its value.
		 * @return {Promise<void>}
		 */
		onFilterChange({ key, value }) {
			const plain = (value && typeof value === 'object' && 'value' in value) ? value.value : value
			this.filterValues = { ...this.filterValues, [key]: plain }
			return this.loadSource()
		},

		/**
		 * Keep the search text and read the source again once typing pauses.
		 *
		 * @param {string} term The search text.
		 */
		onSearch(term) {
			this.searchTerm = term || ''
			clearTimeout(this.searchTimer)
			this.searchTimer = setTimeout(() => this.loadSource(), 300)
		},

		/**
		 * Clear every filter and the search text, and read the source again.
		 *
		 * @return {Promise<void>}
		 */
		clearFilters() {
			clearTimeout(this.searchTimer)
			this.filterValues = {}
			this.searchTerm = ''
			return this.loadSource()
		},

		matchesAllowedTypes(mime) {
			if (!mime) {
				return false
			}
			for (const pattern of this.allowedTypes) {
				if (pattern === mime) {
					return true
				}
				if (pattern.endsWith('/*')) {
					const prefix = pattern.slice(0, -1) // keep trailing slash
					if (mime.startsWith(prefix)) {
						return true
					}
				}
			}
			return false
		},

		/**
		 * Programmatic refresh — calls the consumer-supplied
		 * `onRefresh` when present.
		 *
		 * @public
		 */
		refresh() {
			if (this.source) {
				return this.loadSource()
			}
			if (typeof this.onRefresh === 'function') {
				this.onRefresh()
			}
		},
	},
}
</script>

<style scoped>
.cn-files-page {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.cn-files-page__actions {
	display: flex;
	justify-content: flex-end;
	gap: 8px;
}

.cn-files-page__field-text {
	white-space: pre-wrap;
	overflow-wrap: anywhere;
}

.cn-files-page__filters {
	margin-bottom: 8px;
}

.cn-files-page__row-actions {
	display: inline-flex;
	gap: 4px;
}

.cn-files-page__loading,
.cn-files-page__empty,
.cn-files-page__error {
	display: flex;
	align-items: center;
	justify-content: center;
	min-height: 240px;
}
</style>
