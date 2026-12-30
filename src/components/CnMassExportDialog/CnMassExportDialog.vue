<template>
	<CnDialog
		:look="look"
		:width="width"
		defaultWidth="form"
		:eyebrow="eyebrow"
		:subtitle="subtitle"
		:name="dialogTitle"
		size="small"
		:noClose="loading"
		@closing="$emit('close')">
		<!-- Result phase -->
		<div v-if="result !== null"
			class="cn-mass-export__result"
			data-testid="cn-modal"
			data-testid-modal="cn-mass-export-dialog"
			data-testid-phase="result">
			<NcNoteCard v-if="result.success" type="success">
				{{ successText }}
			</NcNoteCard>
			<NcNoteCard v-if="result.error" type="error">
				{{ result.error }}
			</NcNoteCard>
		</div>

		<!-- Form phase -->
		<div v-else
			class="cn-mass-export__form"
			data-testid="cn-modal"
			data-testid-modal="cn-mass-export-dialog"
			data-testid-phase="form">
			<p v-if="description" class="cn-mass-export__description">
				{{ description }}
			</p>
			<p v-if="scopeText" class="cn-mass-export__scope" data-testid="cn-mass-export-scope">
				{{ scopeText }}
			</p>

			<div v-if="entities.length > 0" class="cn-mass-export__field">
				<label for="cn-mass-export-entity">{{ entityLabel }}</label>
				<NcSelect
					inputId="cn-mass-export-entity"
					:labelOutside="true"
					:options="entities"
					:modelValue="selectedEntity"
					:clearable="false"
					@update:modelValue="selectedEntity = $event" />
			</div>

			<div class="cn-mass-export__field">
				<label for="cn-mass-export-format">{{ formatLabel }}</label>
				<NcSelect
					inputId="cn-mass-export-format"
					:labelOutside="true"
					:options="formats"
					:modelValue="selectedFormat"
					:clearable="false"
					@update:modelValue="selectedFormat = $event" />
			</div>

			<NcCheckboxRadioSwitch
				v-if="personalDataOption"
				:modelValue="excludePersonal"
				type="switch"
				data-testid="cn-mass-export-exclude-personal"
				@update:modelValue="excludePersonal = $event">
				{{ excludePersonalLabel }}
				<template #helper>
					{{ excludePersonalDescription }}
				</template>
			</NcCheckboxRadioSwitch>
		</div>

		<template #actions>
			<NcButton @click="$emit('close')">
				{{ result !== null ? closeLabel : cancelLabel }}
			</NcButton>
			<NcButton
				v-if="result === null"
				variant="primary"
				:disabled="loading"
				@click="executeExport">
				<template #icon>
					<NcLoadingIcon v-if="loading" :size="20" />
					<ExportIcon v-else :size="20" />
				</template>
				{{ confirmLabel }}
			</NcButton>
		</template>
	</CnDialog>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcCheckboxRadioSwitch, NcLoadingIcon, NcNoteCard, NcSelect } from '@nextcloud/vue'
import ExportIcon from 'vue-material-design-icons/Export.vue'
import CnDialog from '../CnDialog/CnDialog.vue'
import { dialogBoardMixin } from '../../mixins/dialogBoard.js'

/**
 * CnMassExportDialog — Export dialog with format selection.
 *
 * Allows users to select an export format and triggers the export.
 * The parent handles the actual download. Based on the OpenRegister
 * ExportRegister pattern.
 *
 * ```vue
 * <CnMassExportDialog
 *   v-if="showExportDialog"
 *   ref="exportDialog"
 *   description="Export 42 objects from Cases"
 *   @confirm="onExportConfirm"
 *   @close="showExportDialog = false" />
 * ```
 *
 * // In methods:
 * async onExportConfirm({ format }) {
 *   try {
 *     const response = await axios({
 *       url: `/api/objects/export`,
 *       method: 'GET',
 *       params: { type: format },
 *       responseType: 'blob',
 *     })
 *     // Trigger download...
 *     this.$refs.exportDialog.setResult({ success: true })
 *   } catch (e) {
 *     this.$refs.exportDialog.setResult({ error: e.message })
 *   }
 * }
 */
export default {
	name: 'CnMassExportDialog',

	components: {
		CnDialog,
		NcButton,
		NcCheckboxRadioSwitch,
		NcNoteCard,
		NcLoadingIcon,
		NcSelect,
		ExportIcon,
	},

	mixins: [dialogBoardMixin],

	props: {
		/** Dialog title */
		dialogTitle: {
			type: String,
			default: () => t('nextcloud-vue', 'Export objects'),
		},

		/** Which rows will be exported, with the count (e.g. "Export 12 selected rows"). Empty hides the line. */
		scopeText: {
			type: String,
			default: '',
		},

		/** Description text shown above the format selector */
		description: {
			type: String,
			default: '',
		},

		/** Available export formats */
		formats: {
			type: Array,
			default: () => [
				{ id: 'excel', label: 'Excel (.xlsx)' },
				{ id: 'csv', label: 'CSV (.csv)' },
			],
		},

		/** Default selected format ID */
		defaultFormat: {
			type: String,
			default: 'excel',
		},

		/**
		 * Optional selectable entity types (`[{ id, label }]`) rendered as an
		 * extra picker above the format selector — the export-launcher case
		 * ("which dataset am I exporting?"). Empty (the default) hides the
		 * picker and keeps the pre-existing format-only dialog. When set, the
		 * `confirm` payload carries the chosen `entity` id.
		 *
		 * @type {Array<{id: string, label: string}>}
		 */
		entities: {
			type: Array,
			default: () => [],
		},

		/**
		 * Optional default selected entity ID (first entity when unset).
		 */
		defaultEntity: {
			type: String,
			default: '',
		},

		/** Label for the entity selector. */
		entityLabel: { type: String, default: () => t('nextcloud-vue', 'Entity') },

		/** Success message */
		successText: {
			type: String,
			default: () => t('nextcloud-vue', 'Export completed successfully.'),
		},

		/** Label for the export format selector */
		formatLabel: { type: String, default: () => t('nextcloud-vue', 'Export format') },
		/** Label for the cancel button */
		cancelLabel: { type: String, default: () => t('nextcloud-vue', 'Cancel') },
		/** Label for the close button */
		closeLabel: { type: String, default: () => t('nextcloud-vue', 'Close') },
		/** Label for the confirm / primary action button */
		confirmLabel: { type: String, default: () => t('nextcloud-vue', 'Export') },
		/**
		 * Offer a switch that leaves out the fields the schema declares personal
		 * data (`x-openregister-personal: true`). When set, the confirm payload
		 * carries `excludePersonal`.
		 */
		personalDataOption: { type: Boolean, default: false },
		/** Label for the leave-out-personal-data switch */
		excludePersonalLabel: { type: String, default: () => t('nextcloud-vue', 'Leave out personal data') },
		/** Helper text under the leave-out-personal-data switch */
		excludePersonalDescription: { type: String, default: () => t('nextcloud-vue', 'Fields marked as personal data are not written to the file.') },
	},

	emits: ['close', 'confirm'],

	data() {
		const defaultOption = this.formats.find((f) => f.id === this.defaultFormat) || this.formats[0]
		const defaultEntityOption = this.entities.find((e) => e.id === this.defaultEntity) || this.entities[0] || null
		return {
			selectedFormat: defaultOption,
			selectedEntity: defaultEntityOption,
			excludePersonal: false,
			loading: false,
			result: null,
			closeTimeout: null,
		}
	},

	beforeUnmount() {
		if (this.closeTimeout) {
			clearTimeout(this.closeTimeout)
		}
	},

	methods: {
		executeExport() {
			this.loading = true
			/**
			 * @event confirm Emitted when the primary Export button is clicked.
			 * @type {{ format: string, entity?: string, excludePersonal?: boolean }} `entity` is present only when the `entities` picker is configured; `excludePersonal` only with `personalDataOption`.
			 */
			this.$emit('confirm', {
				format: this.selectedFormat.id,
				...(this.selectedEntity ? { entity: this.selectedEntity.id } : {}),
				...(this.personalDataOption ? { excludePersonal: this.excludePersonal } : {}),
			})
		},

		/**
		 * Set the result of the export operation.
		 *
		 * @param {{ success?: boolean, error?: string }} resultData - Result data to pass to the dialog
		 * @public
		 */
		setResult(resultData) {
			this.loading = false
			this.result = resultData
			if (resultData.success) {
				this.closeTimeout = setTimeout(() => {
					this.$emit('close')
				}, 2000)
			}
		},
	},
}
</script>

<style scoped>
.cn-mass-export__description {
	margin-bottom: 16px;
	color: var(--color-text-maxcontrast);
}

.cn-mass-export__field {
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.cn-mass-export__field label {
	font-weight: 600;
}
</style>
