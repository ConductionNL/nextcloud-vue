<template>
	<CnDialog
		:look="look"
		:width="width"
		defaultWidth="wizard"
		:eyebrow="eyebrow"
		:subtitle="subtitle"
		:name="dialogTitle"
		size="large"
		:noClose="loading"
		@closing="$emit('close')">
		<!-- Success/error messages -->
		<NcNoteCard v-if="result && result.dryRun && !result.error" type="info" data-testid="cn-mass-import-checked">
			{{ checkedText }}
		</NcNoteCard>
		<NcNoteCard v-if="result && result.success && !result.dryRun && !hasErrors" type="success">
			{{ successText }}
		</NcNoteCard>
		<NcNoteCard v-if="result && result.success && !result.dryRun && hasErrors" type="warning">
			{{ partialSuccessText }}
		</NcNoteCard>
		<NcNoteCard v-if="result && result.error" type="error">
			{{ result.error }}
		</NcNoteCard>

		<!-- Results summary table -->
		<div v-if="result && result.summary"
			class="cn-mass-import__results"
			data-testid="cn-modal"
			data-testid-modal="cn-mass-import-dialog"
			data-testid-phase="result">
			<h3>{{ summaryTitle }}</h3>
			<table class="cn-mass-import__summary-table">
				<thead>
					<tr>
						<th>{{ sheetLabel }}</th>
						<th>{{ foundLabel }}</th>
						<th>{{ createdLabel }}</th>
						<th>{{ updatedLabel }}</th>
						<th>{{ unchangedLabel }}</th>
						<th>{{ errorsLabel }}</th>
					</tr>
				</thead>
				<tbody>
					<template v-for="(sheet, key) in result.summary" :key="key">
						<tr>
							<td class="cn-mass-import__sheet-name">
								{{ key }}
							</td>
							<td class="cn-mass-import__stat cn-mass-import__stat--found">
								{{ sheet.found || 0 }}
							</td>
							<td class="cn-mass-import__stat cn-mass-import__stat--created">
								{{ getCount(sheet.created) }}
							</td>
							<td class="cn-mass-import__stat cn-mass-import__stat--updated">
								{{ getCount(sheet.updated) }}
							</td>
							<td class="cn-mass-import__stat cn-mass-import__stat--unchanged">
								{{ getCount(sheet.unchanged) }}
							</td>
							<td class="cn-mass-import__stat cn-mass-import__stat--errors">
								<span>{{ getCount(sheet.errors) }}</span>
								<button
									v-if="getCount(sheet.errors) > 0"
									class="cn-mass-import__expand"
									:class="{ 'cn-mass-import__expand--open': expandedErrors[key] }"
									@click="toggleErrors(key)">
									<ChevronDown :size="16" />
								</button>
							</td>
						</tr>
						<!-- Error details row -->
						<tr
							v-if="expandedErrors[key] && sheet.errors && sheet.errors.length"
							:key="`${key}-errors`"
							class="cn-mass-import__error-row">
							<td colspan="6">
								<table class="cn-mass-import__error-table">
									<thead>
										<tr>
											<th>Row</th>
											<th>Type</th>
											<th>Message</th>
										</tr>
									</thead>
									<tbody>
										<tr v-for="(err, idx) in sheet.errors" :key="idx">
											<td>{{ err.row || '—' }}</td>
											<td>{{ err.type || 'Unknown' }}</td>
											<td>{{ err.error || err.message || '—' }}</td>
										</tr>
									</tbody>
								</table>
							</td>
						</tr>
					</template>
				</tbody>
			</table>
		</div>

		<!-- Upload form -->
		<div v-if="!result"
			class="cn-mass-import__form"
			data-testid="cn-modal"
			data-testid-modal="cn-mass-import-dialog"
			data-testid-phase="form">
			<input
				ref="fileInput"
				type="file"
				:accept="acceptedTypes"
				style="display: none"
				@change="handleFileSelect">

			<div class="cn-mass-import__file-row">
				<NcButton @click="$refs.fileInput.click()">
					<template #icon>
						<Upload :size="20" />
					</template>
					{{ selectFileLabel }}
				</NcButton>
				<div v-if="selectedFile" class="cn-mass-import__file-info">
					<span class="cn-mass-import__file-name">{{ selectedFile.name }}</span>
					<span v-if="fileColumns" class="cn-mass-import__file-size" data-testid="cn-mass-import-file-summary">{{ fileSummary }}</span>
					<span v-else class="cn-mass-import__file-size">({{ formatFileSize(selectedFile.size) }})</span>
				</div>
				<NcButton
					v-if="templateUrl"
					variant="tertiary"
					:href="templateUrl"
					data-testid="cn-mass-import-template">
					<template #icon>
						<Download :size="20" />
					</template>
					{{ templateLabel }}
				</NcButton>
			</div>

			<!-- Column mapping: each column of the file to a field, or not used -->
			<div v-if="showMapping" class="cn-mass-import__mapping" data-testid="cn-mass-import-mapping">
				<h3 class="cn-mass-import__mapping-title">
					{{ mappingTitle }}
				</h3>
				<table class="cn-mass-import__mapping-table">
					<thead>
						<tr>
							<th>{{ columnLabel }}</th>
							<th>{{ fieldLabel }}</th>
						</tr>
					</thead>
					<tbody>
						<tr v-for="column in fileColumns" :key="column">
							<td>{{ column }}</td>
							<td>
								<select
									:value="mapping[column]"
									:aria-label="mappingAriaLabel(column)"
									class="cn-mass-import__mapping-select"
									@change="setMapping(column, $event.target.value)">
									<option value="">
										{{ notUsedLabel }}
									</option>
									<option v-for="field in fields" :key="field.key" :value="field.key">
										{{ field.label || field.key }}
									</option>
								</select>
							</td>
						</tr>
					</tbody>
				</table>
			</div>

			<!-- Additional fields slot (e.g., register/schema selectors) -->
			<slot name="fields" :file="selectedFile" />

			<!-- File type help text -->
			<div v-if="fileTypeHelp" class="cn-mass-import__help">
				<p><strong>{{ supportedFormatsLabel }}</strong></p>
				<ul>
					<li v-for="(help, idx) in fileTypeHelp" :key="idx">
						<strong>{{ help.label }}</strong> — {{ help.description }}
					</li>
				</ul>
			</div>

			<!-- Import options -->
			<div v-if="options.length > 0 || checkFirst" class="cn-mass-import__options">
				<NcCheckboxRadioSwitch
					v-if="checkFirst"
					:modelValue="dryRun"
					type="switch"
					data-testid="cn-mass-import-check-first"
					@update:modelValue="dryRun = $event">
					{{ checkFirstLabel }}
					<template #helper>
						{{ checkFirstDescription }}
					</template>
				</NcCheckboxRadioSwitch>
				<NcCheckboxRadioSwitch
					v-for="opt in options"
					:key="opt.key"
					:modelValue="optionValues[opt.key]"
					type="switch"
					@update:modelValue="setOption(opt.key, $event)">
					{{ opt.label }}
					<template v-if="opt.description" #helper>
						{{ opt.description }}
					</template>
				</NcCheckboxRadioSwitch>
			</div>
		</div>

		<!-- Loading indicator -->
		<NcNoteCard v-if="loading" type="info">
			{{ loadingText }}
		</NcNoteCard>

		<template #actions>
			<NcButton @click="$emit('close')">
				{{ result ? closeLabel : cancelLabel }}
			</NcButton>
			<NcButton
				v-if="result && result.dryRun && !result.error"
				variant="primary"
				:disabled="loading"
				data-testid="cn-mass-import-run"
				@click="importAfterCheck">
				<template #icon>
					<NcLoadingIcon v-if="loading" :size="20" />
					<ImportIcon v-else :size="20" />
				</template>
				{{ confirmLabel }}
			</NcButton>
			<NcButton
				v-if="!result"
				variant="primary"
				:disabled="loading || !selectedFile || !canSubmit"
				@click="executeImport">
				<template #icon>
					<NcLoadingIcon v-if="loading" :size="20" />
					<ImportIcon v-else :size="20" />
				</template>
				{{ confirmLabel }}
			</NcButton>
		</template>
	</CnDialog>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcCheckboxRadioSwitch, NcLoadingIcon, NcNoteCard } from '@nextcloud/vue'
import ChevronDown from 'vue-material-design-icons/ChevronDown.vue'
import Download from 'vue-material-design-icons/Download.vue'
import ImportIcon from 'vue-material-design-icons/Import.vue'
import Upload from 'vue-material-design-icons/Upload.vue'
import CnDialog from '../CnDialog/CnDialog.vue'
import { dialogBoardMixin } from '../../mixins/dialogBoard.js'
import { applyColumnMapping, autoMapColumns, mappingChangesFile, readImportColumns } from '../../utils/importFile.js'

/**
 * CnMassImportDialog — File import dialog with options and results summary.
 *
 * Supports file upload (JSON, Excel, CSV), configurable import options via
 * toggle switches, and a results summary table showing created/updated/error
 * counts per sheet. Based on the OpenRegister ImportRegister pattern.
 *
 * The dialog does NOT perform the import itself — it emits a `confirm` event
 * with the file and options. The parent handles the API call and calls
 * `setResult()` via a ref.
 *
 * ```vue
 * <CnMassImportDialog
 *   v-if="showImportDialog"
 *   ref="importDialog"
 *   :options="importOptions"
 *   @confirm="onImportConfirm"
 *   @close="showImportDialog = false">
 *   <template #fields="{ file }">
 *     <NcSelect v-if="file" :options="schemas" @update:model-value="selectedSchema = $event" />
 *   </template>
 * </CnMassImportDialog>
 * ```
 *
 * // In data:
 * importOptions: [
 *   { key: 'validation', label: 'Enable validation', description: 'Validate against schema', default: true },
 *   { key: 'publish', label: 'Auto-publish', description: 'Set published date', default: false },
 * ]
 *
 * // In methods:
 * async onImportConfirm({ file, options }) {
 *   try {
 *     const formData = new FormData()
 *     formData.append('file', file)
 *     const result = await axios.post('/api/import', formData, { params: options })
 *     this.$refs.importDialog.setResult({ success: true, summary: result.data.summary })
 *   } catch (e) {
 *     this.$refs.importDialog.setResult({ error: e.message })
 *   }
 * }
 *
 * @event confirm Emitted when the user clicks the import button. Payload: `{ file: File, options: Record<string, boolean> }`.
 * @event close Emitted when the dialog should be closed (cancel, close button, or auto-close after success).
 * @slot fields Custom form fields rendered between the file picker and the options list. Receives `{ file }` as the slot scope so the parent can react to file selection.
 */
export default {
	name: 'CnMassImportDialog',

	components: {
		CnDialog,
		NcButton,
		NcNoteCard,
		NcLoadingIcon,
		NcCheckboxRadioSwitch,
		Upload,
		ImportIcon,
		ChevronDown,
		Download,
	},

	mixins: [dialogBoardMixin],

	props: {
		/** Dialog title */
		dialogTitle: {
			type: String,
			default: () => t('nextcloud-vue', 'Import data'),
		},

		/** Accepted file types (input accept attribute) */
		acceptedTypes: {
			type: String,
			default: '.json,.xlsx,.xls,.csv',
		},

		/** Import option definitions */
		options: {
			type: Array,
			default: () => [],
		},

		/** File type help entries */
		fileTypeHelp: {
			type: Array,
			default: () => [
				{ label: 'JSON', description: 'Configuration and objects.' },
				{ label: 'Excel (.xlsx, .xls)', description: 'Tabular objects data with multiple sheets.' },
				{ label: 'CSV', description: 'Single table of objects data.' },
			],
		},

		/** Whether the form is ready to submit (parent can control via slot logic) */
		canSubmit: {
			type: Boolean,
			default: true,
		},

		/** Success text when all rows imported without errors */
		successText: {
			type: String,
			default: () => t('nextcloud-vue', 'Import completed successfully!'),
		},

		/** Text when import partially succeeded */
		partialSuccessText: {
			type: String,
			default: () => t('nextcloud-vue', 'Import completed with errors. Check the details below.'),
		},

		/** Text shown while importing */
		loadingText: {
			type: String,
			default: () => t('nextcloud-vue', 'Importing data. This may take a moment for large files…'),
		},

		/** Heading rendered above the per-sheet results table. */
		summaryTitle: { type: String, default: () => t('nextcloud-vue', 'Import summary') },
		/** Label for the "Supported file types" intro line. */
		supportedFormatsLabel: { type: String, default: () => t('nextcloud-vue', 'Supported file types:') },
		/** Label for the file-picker trigger button. */
		selectFileLabel: { type: String, default: () => t('nextcloud-vue', 'Select file') },
		/** Label for the cancel button (visible before the import runs). */
		cancelLabel: { type: String, default: () => t('nextcloud-vue', 'Cancel') },
		/** Label for the close button (visible after import completes). */
		closeLabel: { type: String, default: () => t('nextcloud-vue', 'Close') },
		/** Label for the primary confirm button that triggers the import. */
		confirmLabel: { type: String, default: () => t('nextcloud-vue', 'Import') },
		/** Column header for the per-sheet results row label. */
		sheetLabel: { type: String, default: () => t('nextcloud-vue', 'Sheet') },
		/** Column header for the "rows found" summary count. */
		foundLabel: { type: String, default: () => t('nextcloud-vue', 'Found') },
		/** Column header for the "rows created" summary count. */
		createdLabel: { type: String, default: () => t('nextcloud-vue', 'Created') },
		/** Column header for the "rows updated" summary count. */
		updatedLabel: { type: String, default: () => t('nextcloud-vue', 'Updated') },
		/** Column header for the "rows unchanged" summary count. */
		unchangedLabel: { type: String, default: () => t('nextcloud-vue', 'Unchanged') },
		/** Column header / collapsible toggle for the per-sheet errors list. */
		errorsLabel: { type: String, default: () => t('nextcloud-vue', 'Errors') },

		/** Address of an empty file with the right columns; shows a download button when set. */
		templateUrl: { type: String, default: '' },
		/** Label of the template download button. */
		templateLabel: { type: String, default: () => t('nextcloud-vue', 'Download template') },
		/**
		 * The fields a row can fill, `[{ key, label }]`. With fields, a CSV or JSON
		 * file shows a table that maps each of its columns to a field or leaves it
		 * out; the file is uploaded with its columns renamed to the chosen fields.
		 */
		fields: { type: Array, default: () => [] },
		/** Heading of the column mapping table. */
		mappingTitle: { type: String, default: () => t('nextcloud-vue', 'How the columns are read') },
		/** Header of the file column. */
		columnLabel: { type: String, default: () => t('nextcloud-vue', 'Column in the file') },
		/** Header of the field column. */
		fieldLabel: { type: String, default: () => t('nextcloud-vue', 'Field') },
		/** The choice that leaves a column out. */
		notUsedLabel: { type: String, default: () => t('nextcloud-vue', 'Not used') },
		/** Offer a switch that checks the file first and imports nothing (`dryRun` in the confirm options). */
		checkFirst: { type: Boolean, default: false },
		/** Label of the check-first switch. */
		checkFirstLabel: { type: String, default: () => t('nextcloud-vue', 'Check first, import nothing yet') },
		/** Helper line of the check-first switch. */
		checkFirstDescription: { type: String, default: () => t('nextcloud-vue', 'Shows which rows would fail and why.') },
		/** Note shown after a check. */
		checkedText: { type: String, default: () => t('nextcloud-vue', 'Checked. Nothing is imported yet.') },
	},

	emits: ['close', 'confirm'],

	data() {
		const optionValues = {}
		this.options.forEach((opt) => {
			optionValues[opt.key] = opt.default !== undefined ? opt.default : false
		})
		return {
			selectedFile: null,
			loading: false,
			result: null,
			optionValues,
			expandedErrors: {},
			fileText: '',
			fileExt: '',
			fileColumns: null,
			fileRows: 0,
			mapping: {},
			dryRun: false,
		}
	},

	computed: {
		showMapping() {
			return Array.isArray(this.fileColumns) && this.fileColumns.length > 0 && this.fields.length > 0
		},

		fileSummary() {
			return t('nextcloud-vue', '{rows} rows · {columns} columns · {size}', {
				rows: this.fileRows,
				columns: this.fileColumns.length,
				size: this.formatFileSize(this.selectedFile.size),
			})
		},

		hasErrors() {
			if (!this.result || !this.result.summary) {
				return false
			}
			return Object.values(this.result.summary).some((sheet) => sheet.errors && sheet.errors.length > 0)
		},
	},

	methods: {
		async handleFileSelect(event) {
			const file = event.target.files[0]
			this.selectedFile = file || null
			this.fileText = ''
			this.fileColumns = null
			this.fileRows = 0
			this.mapping = {}
			if (!file) {
				return
			}
			const ext = (file.name.split('.').pop() || '').toLowerCase()
			if (ext !== 'csv' && ext !== 'json') {
				return
			}
			const text = typeof file.text === 'function' ? await file.text() : ''
			const read = readImportColumns(text, ext)
			if (!read) {
				return
			}
			this.fileText = text
			this.fileExt = ext
			this.fileColumns = read.columns
			this.fileRows = read.rows
			this.mapping = autoMapColumns(read.columns, this.fields)
		},

		setMapping(column, key) {
			this.mapping = { ...this.mapping, [column]: key }
		},

		mappingAriaLabel(column) {
			return t('nextcloud-vue', 'Field for column {column}', { column })
		},

		/**
		 * The file to upload: renamed to the chosen fields when the mapping
		 * changes a column, else the picked file itself.
		 *
		 * @return {File|Blob} The upload.
		 */
		uploadFile() {
			if (!this.showMapping || !mappingChangesFile(this.mapping)) {
				return this.selectedFile
			}
			const text = applyColumnMapping(this.fileText, this.fileExt, this.mapping)
			const type = this.fileExt === 'json' ? 'application/json' : 'text/csv'
			return new File([text], this.selectedFile.name, { type })
		},

		setOption(key, value) {
			this.optionValues[key] = value
		},

		formatFileSize(bytes) {
			if (bytes === 0) {
				return '0 B'
			}
			const k = 1024
			const sizes = ['B', 'KB', 'MB', 'GB']
			const i = Math.floor(Math.log(bytes) / Math.log(k))
			return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
		},

		getCount(val) {
			if (Array.isArray(val)) {
				return val.length
			}
			if (typeof val === 'number') {
				return val
			}
			return 0
		},

		toggleErrors(key) {
			this.expandedErrors[key] = !this.expandedErrors[key]
		},

		executeImport() {
			this.loading = true
			const options = { ...this.optionValues }
			if (this.checkFirst && this.dryRun) {
				options.dryRun = true
			}
			this.$emit('confirm', {
				file: this.uploadFile(),
				options,
				mapping: this.showMapping ? { ...this.mapping } : null,
			})
		},

		/** After a check: import the same file for real. */
		importAfterCheck() {
			this.dryRun = false
			this.result = null
			this.executeImport()
		},

		/**
		 * Set the result of the import operation.
		 *
		 * @param {{ success?: boolean, error?: string, summary?: object }} resultData - Result data to pass to the dialog
		 * @public
		 */
		setResult(resultData) {
			this.loading = false
			this.result = resultData
		},
	},
}
</script>

<style scoped>
.cn-mass-import__form {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.cn-mass-import__file-row {
	display: flex;
	align-items: center;
	gap: 12px;
}

.cn-mass-import__file-info {
	display: flex;
	align-items: center;
	gap: 6px;
}

.cn-mass-import__file-name {
	font-weight: 500;
}

.cn-mass-import__file-size {
	color: var(--color-text-maxcontrast);
	font-size: 0.9em;
}

.cn-mass-import__help {
	padding: 12px;
	background: var(--color-background-hover);
	border-radius: var(--border-radius);
}

.cn-mass-import__help p {
	margin: 0 0 8px;
}

.cn-mass-import__help ul {
	margin: 0;
	padding-left: 20px;
}

.cn-mass-import__mapping-title {
	margin: 0 0 8px;
	font-size: 1em;
}

.cn-mass-import__mapping-table {
	width: 100%;
	border-collapse: collapse;
}

.cn-mass-import__mapping-table th,
.cn-mass-import__mapping-table td {
	padding: 6px 8px;
	border-bottom: 1px solid var(--color-border);
	text-align: start;
}

.cn-mass-import__mapping-select {
	width: 100%;
}

.cn-mass-import__options {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

/* Summary table */
.cn-mass-import__results h3 {
	margin: 0 0 12px;
	font-size: 1.1rem;
}

.cn-mass-import__summary-table {
	width: 100%;
	border-collapse: collapse;
	border-radius: var(--border-radius);
	overflow: hidden;
	box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.cn-mass-import__summary-table th,
.cn-mass-import__summary-table td {
	padding: 8px 12px;
	text-align: left;
	border-bottom: 1px solid var(--color-border);
}

.cn-mass-import__summary-table th {
	background: var(--color-background-dark);
	font-weight: 600;
	font-size: 0.85rem;
	text-transform: uppercase;
}

.cn-mass-import__sheet-name {
	font-weight: 600;
}

.cn-mass-import__stat {
	text-align: center;
	font-weight: 600;
}

.cn-mass-import__stat--found { color: var(--color-primary-element); }

.cn-mass-import__stat--created { color: var(--color-success); }

.cn-mass-import__stat--updated { color: var(--color-warning); }

.cn-mass-import__stat--unchanged { color: var(--color-text-maxcontrast); }

.cn-mass-import__stat--errors { color: var(--color-error-text, var(--color-error)); }

.cn-mass-import__expand {
	background: none;
	border: none;
	cursor: pointer;
	padding: 2px;
	border-radius: var(--border-radius-small, 4px);
	color: var(--color-error-text, var(--color-error));
	transition: transform 0.2s ease;
	vertical-align: middle;
	margin-left: 4px;
}

.cn-mass-import__expand:hover {
	background: var(--color-background-hover);
}

.cn-mass-import__expand--open {
	transform: rotate(180deg);
}

/* Error details */
.cn-mass-import__error-row td {
	padding: 8px 12px;
	background: var(--color-background-hover);
}

.cn-mass-import__error-table {
	width: 100%;
	border-collapse: collapse;
	font-size: 0.9em;
}

.cn-mass-import__error-table th,
.cn-mass-import__error-table td {
	padding: 6px 10px;
	text-align: left;
	border-bottom: 1px solid var(--color-border);
}

.cn-mass-import__error-table th {
	background: var(--color-background-dark);
	font-weight: 600;
	font-size: 0.85rem;
}
</style>
