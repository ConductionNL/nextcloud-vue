<!--
  CnFilesCard — compact files widget for the integration registry.

  Surface-aware shell around the `files` integration: fetches the
  object's attached files and renders the most recent N in a
  CnDetailCard. Wraps the same REST endpoint that CnFilesTab uses,
  but for dashboard/detail-page surfaces where the full tab is too
  much chrome.

  Per umbrella change `pluggable-integration-registry` AD-19 (surface
  fallback), one component handles `user-dashboard`, `app-dashboard`,
  `detail-page`, and `single-entity` — the `surface` prop is forwarded
  so the component can branch internally if needed.
-->
<template>
	<CnDetailCard :title="resolvedTitle" :icon="Paperclip" :collapsible="collapsible">
		<template v-if="$slots.actions || addable" #actions>
			<!--
				@slot actions Header actions of the card, e.g. an Add button. Scope:
				`{ refresh }`, which reads the files again after the host added one.
			-->
			<slot name="actions" :refresh="fetchFiles" />
			<template v-if="addable">
				<NcButton
					class="cn-button--tonal"
					variant="tertiary"
					:disabled="uploading"
					data-testid="cn-files-card-add"
					@click="$refs.picker.click()">
					<template #icon>
						<Plus :size="16" />
					</template>
					{{ addLabel }}
				</NcButton>
				<input
					ref="picker"
					type="file"
					multiple
					class="cn-files-card__picker"
					tabindex="-1"
					:aria-label="addLabel"
					data-testid="cn-files-card-input"
					@change="onPick">
			</template>
		</template>
		<NcLoadingIcon v-if="loading" />
		<p v-else-if="uploadError" class="cn-files-card__error" role="alert">
			{{ uploadError }}
		</p>
		<div v-else-if="files.length === 0" class="cn-files-card__empty">
			{{ noFilesLabel }}
		</div>
		<ul v-else class="cn-files-card__list">
			<li
				v-for="file in displayedFiles"
				:key="file.id"
				class="cn-files-card__row">
				<FileOutline :size="18" class="cn-files-card__icon" />
				<button
					type="button"
					class="cn-files-card__name cn-files-card__open"
					:aria-label="file.name || file.title || String(file.id)"
					@click="openFile(file)">
					{{ file.name || file.title || file.id }}
				</button>
				<span class="cn-files-card__size">
					{{ formatFileSize(file.size) }}
				</span>
			</li>
		</ul>
		<template v-if="files.length > maxDisplay" #footer>
			<button class="cn-files-card__show-all" @click="$emit('show-all')">
				{{ showAllLabel }} ({{ files.length }})
			</button>
		</template>
		<CnFilePreview v-if="previewFile" :file="previewFile" @close="previewFile = null" />
	</CnDetailCard>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcLoadingIcon } from '@nextcloud/vue'
import { markRaw } from 'vue'
import FileOutline from 'vue-material-design-icons/FileOutline.vue'
import Paperclip from 'vue-material-design-icons/Paperclip.vue'
import Plus from 'vue-material-design-icons/Plus.vue'
import CnDetailCard from '../CnDetailCard/CnDetailCard.vue'
import CnFilePreview from '../CnFilePreview/CnFilePreview.vue'
import { useFileOpener } from '../../composables/useFileOpener.js'
import { cnFetchJson } from '../../utils/cnFetch.js'
import { discardResponseBody } from '../../utils/discardResponseBody.js'
import { fileViewUrl } from '../../utils/fileViewUrl.js'
import { buildHeaders, prefixUrl } from '../../utils/index.js'

/**
 * CnFilesCard — compact files widget rendered by the integration
 * registry on dashboard and detail surfaces.
 *
 * Basic usage
 * ```vue
 * <CnFilesCard
 *   :register="registerId"
 *   :schema="schemaId"
 *   :object-id="objectId"
 *   surface="detail-page" />
 * ```
 */
export default {
	name: 'CnFilesCard',

	components: { CnDetailCard, CnFilePreview, NcButton, NcLoadingIcon, FileOutline, Plus },

	props: {
		/** OpenRegister register id (slug or uuid). */
		register: { type: String, required: true },
		/** OpenRegister schema id (slug or uuid). */
		schema: { type: String, required: true },
		/** Parent object id. */
		objectId: { type: String, required: true },
		/** Rendering surface — passed for AD-19 surface fallback consumers. */
		surface: { // eslint-disable-line vue/no-unused-properties -- AD-19 hands every integration widget the same `surface`; this one does not branch on it yet
			type: String,
			default: 'detail-page',
			validator: (value) => ['user-dashboard', 'app-dashboard', 'detail-page', 'single-entity'].includes(value),
		},

		/** Base API URL. */
		apiBase: { type: String, default: '/apps/openregister/api' },
		/** Maximum rows to render. */
		maxDisplay: { type: Number, default: 5 },
		/** Whether the card collapses. */
		collapsible: { type: Boolean, default: false },
		/** Override the card title (defaults to the translated label). */
		title: { type: String, default: '' },
		/** Pre-translated empty label. */
		noFilesLabel: { type: String, default: () => t('nextcloud-vue', 'No files attached') },
		/** Pre-translated overflow label. */
		showAllLabel: { type: String, default: () => t('nextcloud-vue', 'Show all') },
		/** Show an add button in the card header that attaches picked files to the object. */
		addable: { type: Boolean, default: false },
		/** Pre-translated label of the add button. */
		addLabel: { type: String, default: () => t('nextcloud-vue', 'Add file') },
		/**
		 * The host app's own view path for a file, with `{register}`, `{schema}`,
		 * `{objectId}` and `{fileId}` placeholders. When set, a file opens only
		 * there, in a new tab, instead of in the Viewer or the in-page preview, so
		 * the host sees every opening (an audit, a watermark).
		 */
		viewUrl: { type: String, default: '' },
		/**
		 * Related records whose files the card lists after the object's own:
		 * `{ schema, ids }`, the records of `schema` (same register) named by
		 * `ids` (an array or one id). A manifest writes it as `props.related`,
		 * `ids` usually a token such as `@object.receiptIds`. Add still
		 * attaches to the object itself.
		 *
		 * @spec openspec/changes/files-card-lists-related-records-files/specs/files-browser/spec.md#requirement-the-files-card-can-list-the-files-of-related-records
		 */
		related: { type: Object, default: null },
	},

	emits: ['show-all', 'uploaded'],

	data() {
		return {
			// markRaw: `data()` is deeply reactive and would proxy the component.
			Paperclip: markRaw(Paperclip),
			files: [],
			previewFile: null,
			loading: false,
			uploading: false,
			uploadError: '',
		}
	},

	computed: {
		resolvedTitle() {
			return this.title || t('nextcloud-vue', 'Files')
		},

		displayedFiles() {
			return this.files.slice(0, this.maxDisplay)
		},

		/**
		 * The related records to read: schema plus the non-empty ids.
		 *
		 * @return {{schema: string, ids: string[]}|null} The records, or null when there are none.
		 * @spec openspec/changes/files-card-lists-related-records-files/specs/files-browser/spec.md#requirement-the-files-card-can-list-the-files-of-related-records
		 */
		relatedRecords() {
			const schema = String(this.related?.schema || '')
			const raw = this.related?.ids
			const list = Array.isArray(raw) ? raw : (raw === undefined || raw === null ? [] : [raw])
			const ids = [...new Set(list.map((id) => String(id ?? '').trim()).filter((id) => id !== ''))]
			return schema !== '' && ids.length > 0 ? { schema, ids } : null
		},

		/** @return {string} A key that changes when the related records change. */
		relatedKey() {
			return this.relatedRecords ? `${this.relatedRecords.schema}:${this.relatedRecords.ids.join(',')}` : ''
		},
	},

	watch: {
		objectId: {
			immediate: true,
			handler(id) {
				if (id) {
					this.fetchFiles()
				}
			},
		},

		relatedKey(next, previous) {
			if (next !== previous && this.objectId) {
				this.fetchFiles()
			}
		},
	},

	methods: {
		/**
		 * Show a file in the in-page preview.
		 *
		 * @param {object} file The file to preview.
		 */
		showPreview(file) {
			this.previewFile = file
		},

		/**
		 * Open a file through the shared opener (Viewer, preview, browser, Files),
		 * or through the host's view path when it names one.
		 *
		 * @param {object} file The file row.
		 * @spec openspec/changes/files-open-through-the-hosts-view-path/specs/files-browser/spec.md#requirement-a-host-can-name-the-only-path-a-file-opens-through
		 */
		openFile(file) {
			const source = file.cnSource || { schema: this.schema, objectId: this.objectId }
			const hostUrl = fileViewUrl(this.viewUrl, { register: this.register, schema: source.schema, objectId: source.objectId }, file)
			if (hostUrl !== '') {
				window.open(hostUrl, '_blank', 'noopener,noreferrer')
				return
			}
			useFileOpener({ onPreview: this.showPreview }).open(file)
		},

		/**
		 * Bubble the footer button's click up so parents can open the
		 * host app's full files view.
		 */
		emitShowAll() {
			/**
			 * User clicked the "show all" footer button — emitted with
			 * no payload. Parents typically open the host app's full
			 * files view in response.
			 *
			 * @event show-all
			 */
			this.$emit('show-all')
		},

		/**
		 * Read the object's files and, with `related`, the related records' files.
		 *
		 * @spec openspec/changes/files-card-lists-related-records-files/specs/files-browser/spec.md#requirement-the-files-card-can-list-the-files-of-related-records
		 */
		async fetchFiles() {
			if (!this.register || !this.schema || !this.objectId) {
				return
			}
			this.loading = true
			try {
				const own = await this.readFiles(this.schema, this.objectId)
				const rows = own === null ? [] : own
				const related = this.relatedRecords
				if (related !== null) {
					const lists = await Promise.all(related.ids.map((id) => this.readFiles(related.schema, id)))
					lists.forEach((list, index) => {
						for (const file of list || []) {
							rows.push({ ...file, cnSource: { schema: related.schema, objectId: related.ids[index] } })
						}
					})
				}
				const seen = new Set()
				this.files = rows.filter((file) => {
					const key = file?.id === undefined || file?.id === null ? null : String(file.id)
					if (key === null) {
						return true
					}
					if (seen.has(key)) {
						return false
					}
					seen.add(key)
					return true
				})
			} finally {
				this.loading = false
			}
		},

		/**
		 * The files of one record.
		 *
		 * @param {string} schema The record's schema.
		 * @param {string} id The record's id.
		 * @return {Promise<object[]|null>} The rows, or null when the read failed.
		 * @spec openspec/changes/files-card-lists-related-records-files/specs/files-browser/spec.md#requirement-the-files-card-can-list-the-files-of-related-records
		 */
		async readFiles(schema, id) {
			try {
				const params = new URLSearchParams({ limit: String(this.maxDisplay), _page: '1' })
				const response = await fetch(
					prefixUrl(`${this.apiBase}/objects/${this.register}/${schema}/${id}/files?${params.toString()}`),
					{ headers: buildHeaders() },
				)
				if (!response.ok) {
					discardResponseBody(response)
					return null
				}
				const data = await response.json()
				const rows = data.results || data || []
				return Array.isArray(rows) ? rows : []
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('[CnFilesCard] failed to fetch files', err)
				return null
			}
		},

		/**
		 * Attach the picked files to the object, then read the files again.
		 *
		 * @param {Event} event The file input's change event.
		 */
		async onPick(event) {
			const picked = [...(event.target.files || [])]
			event.target.value = ''
			if (picked.length === 0) {
				return
			}
			this.uploading = true
			this.uploadError = ''
			try {
				const endpoint = `${this.apiBase}/objects/${this.register}/${this.schema}/${this.objectId}/files`
				for (const file of picked) {
					const content = await this.readAsDataUrl(file)
					await cnFetchJson(endpoint, { method: 'POST', body: JSON.stringify({ name: file.name, content }) })
				}
				/**
				 * Files were attached to the object. Payload: their names.
				 *
				 * @event uploaded
				 */
				this.$emit('uploaded', picked.map((file) => file.name))
				await this.fetchFiles()
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('[CnFilesCard] failed to attach a file', err)
				this.uploadError = t('nextcloud-vue', 'The file could not be added. Try again.')
			} finally {
				this.uploading = false
			}
		},

		/**
		 * @param {File} file A picked file.
		 * @return {Promise<string>} Its content as a data URL.
		 */
		readAsDataUrl(file) {
			return new Promise((resolve, reject) => {
				const reader = new FileReader()
				reader.onload = () => resolve(String(reader.result))
				reader.onerror = () => reject(reader.error)
				reader.readAsDataURL(file)
			})
		},

		formatFileSize(bytes) {
			if (typeof bytes !== 'number' || bytes < 0) {
				return ''
			}
			if (bytes < 1024) {
				return `${bytes} B`
			}
			if (bytes < 1024 * 1024) {
				return `${(bytes / 1024).toFixed(1)} KB`
			}
			if (bytes < 1024 * 1024 * 1024) {
				return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
			}
			return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`
		},
	},
}
</script>

<style scoped>
.cn-files-card__picker {
	display: none;
}

.cn-files-card__error {
	margin: 0;
	color: var(--color-error-text, var(--color-error));
}

.cn-files-card__list {
	list-style: none;
	margin: 0;
	padding: 0;
}

.cn-files-card__row {
	display: flex;
	align-items: center;
	gap: 8px;
	padding: 6px 0;
	border-bottom: 1px solid var(--color-border);
}

.cn-files-card__row:last-child {
	border-bottom: none;
}

.cn-files-card__icon {
	color: var(--color-text-maxcontrast);
	flex-shrink: 0;
}

.cn-files-card__name {
	flex: 1;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	color: var(--color-main-text);
	text-decoration: none;
}

button.cn-files-card__open {
	background: none;
	border: 0;
	padding: 0;
	font: inherit;
	text-align: start;
	cursor: pointer;
}

button.cn-files-card__open:hover {
	text-decoration: underline;
}

.cn-files-card__size {
	color: var(--color-text-maxcontrast);
	font-size: 0.85em;
	flex-shrink: 0;
}

.cn-files-card__empty {
	color: var(--color-text-maxcontrast);
	text-align: center;
	padding: 12px 0;
}

.cn-files-card__show-all {
	background: none;
	border: none;
	color: var(--color-primary-element);
	cursor: pointer;
	padding: 4px 0;
	font: inherit;
}

.cn-files-card__show-all:hover {
	text-decoration: underline;
}
</style>
