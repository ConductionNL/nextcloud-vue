<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<div class="cn-file-pair" data-testid="cn-file-pair">
		<NcLoadingIcon v-if="loading" :size="24" />
		<NcNoteCard v-else-if="loadError" type="error">
			{{ loadError }}
		</NcNoteCard>
		<template v-else>
			<div
				v-if="files.length > 1"
				class="cn-file-pair__switch"
				role="group"
				:aria-label="text('switchLabel', t('nextcloud-vue', 'Version'))">
				<NcButton
					v-for="file in files"
					:key="file.key"
					:variant="file.key === shownKey ? 'primary' : 'secondary'"
					:aria-pressed="file.key === shownKey ? 'true' : 'false'"
					:data-testid="'cn-file-pair-switch-' + file.key"
					@click="shownKey = file.key">
					{{ shown(file.label) }}
				</NcButton>
			</div>
			<figure v-if="shownFile && shownFile.fileId" class="cn-file-pair__file">
				<img
					class="cn-file-pair__preview"
					:src="previewUrl(shownFile.fileId)"
					:alt="shown(shownFile.label)">
				<figcaption>
					<a :href="viewerUrl(shownFile.fileId)" target="_blank" rel="noopener noreferrer">
						{{ text('openLabel', t('nextcloud-vue', 'Open in the viewer')) }}
					</a>
				</figcaption>
			</figure>
			<p v-else class="cn-file-pair__none" data-testid="cn-file-pair-none">
				{{ text('noFileText', t('nextcloud-vue', 'There is no file for this version yet.')) }}
			</p>
			<section v-if="content.findings" class="cn-file-pair__findings" data-testid="cn-file-pair-findings">
				<h3 class="cn-file-pair__findings-title">
					{{ text('findingsTitle', t('nextcloud-vue', 'Findings')) }}
					<small data-testid="cn-file-pair-counts">{{ countsLine }}</small>
				</h3>
				<NcNoteCard v-if="findingsError" type="error">
					{{ findingsError }}
				</NcNoteCard>
				<ol v-if="findings.length > 0" class="cn-file-pair__rows">
					<li v-for="(row, index) in findings" :key="row.key || index" class="cn-file-pair__row">
						<span>{{ row.label }}</span>
						<small v-if="row.status">{{ row.status }}</small>
						<a v-if="row.href" :href="row.href">{{ text('findingLinkLabel', t('nextcloud-vue', 'Open')) }}</a>
					</li>
				</ol>
			</section>
		</template>
	</div>
</template>

<script>
import axios from '@nextcloud/axios'
import { translate as t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { NcButton, NcLoadingIcon, NcNoteCard } from '@nextcloud/vue'
import { readPath } from '../../utils/readPath.js'

/**
 * A file id is a positive whole number, as a number or a string.
 *
 * @param {unknown} value The value read from the record.
 * @return {boolean} Whether it names a file.
 */
function isFileId(value) {
	return /^[1-9]\d*$/.test(String(value ?? ''))
}

/**
 * CnFilePair — two (or more) files of one record, one shown at a time, with
 * the findings of one of them (registered widget type `file-pair`).
 *
 * Made for reviewing a redacted document: switch between the redacted copy
 * and the original, open either in the viewer, and see what was found in the
 * redacted copy with its kept and rejected counts. It names no procedure: the
 * record, the file fields and the findings endpoint come from `content`.
 *
 * On a detail page the widget reads the page's loaded object (`objectData`),
 * so `content` only names the file fields and the findings:
 *
 * ```json
 * { "type": "file-pair", "content": {
 *   "files": [
 *     { "key": "redacted", "label": "Redacted version", "path": "anonymizedDocument" },
 *     { "key": "original", "label": "Original", "path": "document" }
 *   ],
 *   "findings": { "url": "/apps/openregister/api/entity-relations", "file": "redacted",
 *     "labelField": "entityName", "statusField": "status",
 *     "keptValues": ["confirmed"], "rejectedValues": ["rejected"],
 *     "link": "/apps/openregister/entities/{entityId}" }
 * } }
 * ```
 */
export default {
	name: 'CnFilePair',
	components: { NcButton, NcLoadingIcon, NcNoteCard },
	inject: {
		/** Host translate function provided by CnAppRoot: `(text, vars) => string`. */
		cnTranslate: { default: null },
	},

	props: {
		/**
		 * The widget configuration.
		 *
		 * - `record` — the record itself, when the host has it.
		 * - `load` — `{ url, params? }`: GET of the record. Without `record` and `load`
		 *   the widget uses `objectData`.
		 * - `files` — `[{ key, label, path }]`: the file ids of the record, by dot-path. The first is shown first.
		 * - `findings` — `{ url, file?, param?, rowsPath?, labelField?, statusField?, keptValues?,
		 *   rejectedValues?, link? }`: GET with the shown-first (or `file`) file id as `param`
		 *   (default `fileId`); rows at `rowsPath` (default `results`); `link` fills `{path}` from a row.
		 * - Texts: `switchLabel`, `openLabel`, `noFileText`, `findingsTitle`, `countsText`
		 *   (`{kept}` and `{rejected}`), `findingLinkLabel`, `loadErrorText`, `findingsErrorText`.
		 *
		 * @type {object}
		 */
		content: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * The object a detail page loaded, passed in by the widget grid. Used as
		 * the record when `content` names neither `record` nor `load`.
		 *
		 * @type {object|null}
		 */
		objectData: {
			type: Object,
			default: null,
		},
	},

	data() {
		return {
			loading: false,
			loadError: '',
			record: null,
			shownKey: '',
			findingRows: [],
			findingsError: '',
		}
	},

	computed: {
		/** @return {Array<{key: string, label: string, fileId: string}>} The files of the record. */
		files() {
			const list = Array.isArray(this.content.files) ? this.content.files : []
			return list
				.filter((file) => file && file.key)
				.map((file) => {
					const value = this.record ? readPath(this.record, file.path || file.key) : undefined
					return { key: file.key, label: file.label || file.key, fileId: isFileId(value) ? String(value) : '' }
				})
		},

		/** @return {object|null} The file shown now. */
		shownFile() {
			return this.files.find((file) => file.key === this.shownKey) || this.files[0] || null
		},

		/** @return {Array<{key: string, label: string, status: string, href: string}>} The findings as rows. */
		findings() {
			const config = this.content.findings || {}
			return this.findingRows.map((row) => ({
				key: String(row.id ?? ''),
				label: String(readPath(row, config.labelField || 'name') ?? ''),
				status: String(readPath(row, config.statusField || 'status') ?? ''),
				href: config.link ? this.fill(config.link, row) : '',
			}))
		},

		/** @return {{kept: number, rejected: number}} The kept and rejected counts. */
		counts() {
			const config = this.content.findings || {}
			const kept = Array.isArray(config.keptValues) ? config.keptValues : []
			const rejected = Array.isArray(config.rejectedValues) ? config.rejectedValues : []
			return {
				kept: this.findings.filter((row) => kept.includes(row.status)).length,
				rejected: this.findings.filter((row) => rejected.includes(row.status)).length,
			}
		},

		/** @return {string} The counts line. */
		countsLine() {
			const template = this.content.countsText ? this.shown(this.content.countsText) : t('nextcloud-vue', '{kept} kept · {rejected} rejected')
			return template.replace('{kept}', String(this.counts.kept)).replace('{rejected}', String(this.counts.rejected))
		},
	},

	watch: {
		content: {
			handler() {
				this.load()
			},

			deep: true,
		},

		objectData() {
			if (!this.content.record && !(this.content.load && this.content.load.url)) {
				this.load()
			}
		},
	},

	mounted() {
		this.load()
	},

	methods: {
		t,

		/**
		 * A label through the host translation, or as written.
		 *
		 * @param {string} value The label.
		 * @return {string} The label to show.
		 */
		shown(value) {
			return typeof this.cnTranslate === 'function' && typeof value === 'string' && value !== '' ? this.cnTranslate(value) : value
		},

		/**
		 * A configured text, or the fallback.
		 *
		 * @param {string} key The `content` key.
		 * @param {string} fallback The library's own text.
		 * @return {string} The text.
		 */
		text(key, fallback) {
			return this.content[key] ? this.shown(this.content[key]) : fallback
		},

		/**
		 * Fill every `{path}` of a template from a row; an empty value gives ''.
		 *
		 * @param {string} template The template.
		 * @param {object} row The row.
		 * @return {string} The filled URL, under the Nextcloud root, or ''.
		 */
		fill(template, row) {
			let missing = false
			const filled = String(template).replace(/\{([\w.@]+)\}/g, (match, path) => {
				const value = readPath(row, path)
				if (value === undefined || value === null || value === '') {
					missing = true
				}
				return encodeURIComponent(String(value ?? ''))
			})
			return missing ? '' : generateUrl(filled)
		},

		/**
		 * @param {string} fileId The file id.
		 * @return {string} The preview URL.
		 */
		previewUrl(fileId) {
			return generateUrl('/core/preview?fileId={fileId}&x=1024&y=1024&a=1', { fileId })
		},

		/**
		 * @param {string} fileId The file id.
		 * @return {string} The viewer URL.
		 */
		viewerUrl(fileId) {
			return generateUrl('/f/{fileId}', { fileId })
		},

		/**
		 * Load the record (unless passed in), then the findings.
		 *
		 * @return {Promise<void>}
		 */
		async load() {
			this.loadError = ''
			if (this.content.record && typeof this.content.record === 'object') {
				this.record = this.content.record
			} else if (this.content.load && this.content.load.url) {
				this.loading = true
				try {
					const response = await axios.get(generateUrl(this.content.load.url), { params: { ...(this.content.load.params || {}) } })
					this.record = response.data || null
				} catch {
					this.record = null
					this.loadError = this.text('loadErrorText', t('nextcloud-vue', 'The files could not be loaded.'))
				} finally {
					this.loading = false
				}
			} else if (this.objectData && typeof this.objectData === 'object') {
				this.record = this.objectData
			}
			if (!this.shownKey && this.files[0]) {
				this.shownKey = this.files[0].key
			}
			await this.loadFindings()
		},

		/**
		 * Load the findings of the configured file.
		 *
		 * @return {Promise<void>}
		 */
		async loadFindings() {
			this.findingRows = []
			this.findingsError = ''
			const config = this.content.findings
			if (!config || !config.url) {
				return
			}
			const file = (config.file && this.files.find((entry) => entry.key === config.file)) || this.files[0]
			if (!file || !file.fileId) {
				return
			}
			try {
				const response = await axios.get(generateUrl(config.url), { params: { [config.param || 'fileId']: file.fileId } })
				const rows = readPath(response.data || {}, config.rowsPath || 'results')
				this.findingRows = Array.isArray(rows) ? rows : []
			} catch {
				this.findingsError = this.text('findingsErrorText', t('nextcloud-vue', 'The findings could not be loaded.'))
			}
		},
	},
}
</script>

<style scoped>
.cn-file-pair {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.cn-file-pair__switch {
	display: flex;
	gap: 8px;
}

.cn-file-pair__preview {
	max-width: 100%;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius);
}

.cn-file-pair__none {
	color: var(--color-text-maxcontrast);
}

.cn-file-pair__findings-title {
	display: flex;
	gap: 8px;
	align-items: baseline;
	margin: 0;
	font-size: 1em;
}

.cn-file-pair__rows {
	margin: 0;
	padding-inline-start: 20px;
}

.cn-file-pair__row {
	display: flex;
	gap: 8px;
	align-items: baseline;
}
</style>
