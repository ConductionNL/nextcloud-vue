<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div class="cn-header-widget-form">
		<CnTranslatableTextField
			:modelValue="title"
			:label="t('nextcloud-vue', 'Title')"
			:placeholder="t('nextcloud-vue', 'Header title')"
			required
			@update:modelValue="updateField('title', $event)" />

		<CnTranslatableTextField
			:modelValue="subtitle"
			:label="t('nextcloud-vue', 'Subtitle (optional)')"
			:placeholder="t('nextcloud-vue', 'Optional subtitle')"
			@update:modelValue="updateField('subtitle', $event)" />

		<NcCheckboxRadioSwitch
			:modelValue="greeting"
			@update:modelValue="updateField('greeting', $event)">
			{{ t('nextcloud-vue', 'Greet the user by name instead of showing the title') }}
		</NcCheckboxRadioSwitch>
		<NcCheckboxRadioSwitch
			:modelValue="showDate"
			@update:modelValue="updateField('showDate', $event)">
			{{ t('nextcloud-vue', 'Show the date of today above the heading') }}
		</NcCheckboxRadioSwitch>
		<NcCheckboxRadioSwitch
			:modelValue="plain"
			@update:modelValue="updateField('plain', $event)">
			{{ t('nextcloud-vue', 'Plain header without a coloured background') }}
		</NcCheckboxRadioSwitch>

		<!-- Pick a background image. Selection does NOT upload — the file is held
		     and only uploaded when the host modal calls commit() on submit, so
		     re-picking or cancelling writes nothing. Uploads are the reliable
		     path: external image URLs are often blocked by the Nextcloud
		     Content-Security-Policy, so only the background colour would show. -->
		<div class="cn-header-widget-form__upload-row">
			<label class="cn-header-widget-form__upload-label">
				<input
					ref="fileInput"
					type="file"
					accept="image/*"
					class="cn-header-widget-form__file-input"
					:disabled="uploading"
					@change="handleFileSelect">
				<span class="cn-header-widget-form__upload-button">
					{{ pendingFile ? t('nextcloud-vue', 'Change background image') : t('nextcloud-vue', 'Choose background image') }}
				</span>
			</label>
			<NcButton
				v-if="pendingFile"
				variant="tertiary"
				:disabled="uploading"
				@click="clearPendingFile">
				{{ t('nextcloud-vue', 'Remove') }}
			</NcButton>
		</div>
		<p v-if="pendingFile" class="cn-header-widget-form__pending">
			{{ t('nextcloud-vue', 'Ready to upload on save: {name}', { name: pendingFile.name }) }}
		</p>
		<p v-if="uploadError" class="cn-header-widget-form__error" role="alert">
			{{ uploadError }}
		</p>

		<NcTextField
			:modelValue="backgroundImageUrl"
			:label="t('nextcloud-vue', 'Background image URL')"
			placeholder="https://example.com/banner.jpg"
			:disabled="!!pendingFile"
			@update:modelValue="updateField('backgroundImageUrl', $event)" />

		<label class="cn-header-widget-form__color-label">
			{{ t('nextcloud-vue', 'Background color') }}
			<CnColorPicker
				:value="backgroundColor"
				clearable
				@input="updateField('backgroundColor', $event.hex)"
				@clear="updateField('backgroundColor', '')" />
		</label>

		<NcSelect
			:modelValue="effectiveOverlayMode"
			:options="overlayModeOptions"
			:inputLabel="t('nextcloud-vue', 'Overlay mode')"
			:reduce="(option) => option.value"
			label="label"
			:clearable="false"
			@update:modelValue="updateField('overlayMode', $event)" />

		<label v-if="effectiveOverlayMode !== 'none'" class="cn-header-widget-form__color-label">
			{{ t('nextcloud-vue', 'Overlay color') }}
			<CnColorPicker
				:value="overlayColor"
				clearable
				@input="updateField('overlayColor', $event.hex)"
				@clear="updateField('overlayColor', '')" />
		</label>

		<label v-if="effectiveOverlayMode === 'tint'" class="cn-header-widget-form__field">
			<span class="cn-header-widget-form__label">
				{{ t('nextcloud-vue', 'Overlay opacity') }} ({{ overlayOpacity.toFixed(2) }})
			</span>
			<input
				type="range"
				min="0"
				max="1"
				step="0.05"
				:value="overlayOpacity"
				class="cn-header-widget-form__range"
				@input="updateField('overlayOpacity', parseFloat($event.target.value))">
		</label>

		<label class="cn-header-widget-form__color-label">
			{{ t('nextcloud-vue', 'Text color') }}
			<CnColorPicker
				:value="textColor"
				clearable
				@input="updateField('textColor', $event.hex)"
				@clear="updateField('textColor', '')" />
		</label>

		<NcSelect
			:modelValue="textAlign"
			:options="textAlignOptions"
			:inputLabel="t('nextcloud-vue', 'Text alignment')"
			:reduce="(option) => option.value"
			label="label"
			:clearable="false"
			@update:modelValue="updateField('textAlign', $event)" />

		<NcSelect
			:modelValue="verticalAlign"
			:options="verticalAlignOptions"
			:inputLabel="t('nextcloud-vue', 'Vertical alignment')"
			:reduce="(option) => option.value"
			label="label"
			:clearable="false"
			@update:modelValue="updateField('verticalAlign', $event)" />

		<!-- The banner fills its grid cell, so the preset only sets the
		     starting height of a new header; afterwards it is resized on the
		     grid, and the control is not offered when editing. -->
		<NcSelect
			v-if="!editingWidget"
			:modelValue="height"
			:options="heightOptions"
			:inputLabel="t('nextcloud-vue', 'Height')"
			:reduce="(option) => option.value"
			label="label"
			:clearable="false"
			@update:modelValue="updateField('height', $event)" />
		<p v-if="!editingWidget" class="cn-header-widget-form__hint">
			{{ t('nextcloud-vue', 'The starting height. Resize the header on the dashboard afterwards.') }}
		</p>

		<fieldset class="cn-header-widget-form__fieldset">
			<legend class="cn-header-widget-form__legend">
				{{ t('nextcloud-vue', 'Call-to-action button (optional)') }}
			</legend>

			<CnTranslatableTextField
				:modelValue="ctaLabel"
				:label="t('nextcloud-vue', 'Button text')"
				:placeholder="t('nextcloud-vue', 'Sign up')"
				@update:modelValue="updateCta('label', $event)" />

			<NcTextField
				:modelValue="ctaUrl"
				:label="t('nextcloud-vue', 'Target URL')"
				placeholder="https://..."
				@update:modelValue="updateCta('url', $event)" />

			<NcSelect
				:modelValue="ctaStyle"
				:options="ctaStyleOptions"
				:inputLabel="t('nextcloud-vue', 'Button style')"
				:reduce="(option) => option.value"
				label="label"
				:clearable="false"
				@update:modelValue="updateCta('style', $event)" />
		</fieldset>

		<!-- The texts of the figures beside the greeting (`content.figures`);
		     their sources are set in the stored content, not here. -->
		<fieldset v-if="figures.length > 0" class="cn-header-widget-form__fieldset">
			<legend class="cn-header-widget-form__legend">
				{{ t('nextcloud-vue', 'Figures beside the greeting') }}
			</legend>

			<template v-for="(figure, index) in figures" :key="index">
				<CnTranslatableTextField
					:modelValue="figureText(figure.caption)"
					:label="t('nextcloud-vue', 'Figure {number}: caption', { number: index + 1 })"
					@update:modelValue="updateFigure(index, 'caption', $event)" />
				<CnTranslatableTextField
					:modelValue="figureText(figure.label)"
					:label="t('nextcloud-vue', 'Figure {number}: label (optional)', { number: index + 1 })"
					@update:modelValue="updateFigure(index, 'label', $event)" />
			</template>
		</fieldset>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcCheckboxRadioSwitch, NcSelect, NcTextField } from '@nextcloud/vue'
import CnColorPicker from '../CnColorPicker/CnColorPicker.vue'
import CnTranslatableTextField from '../CnTranslatableTextField/CnTranslatableTextField.vue'
import { asWidgetText, hasWidgetText, trimWidgetText } from '../../utils/widgetText.js'
import { embedAsDataUrl, extractTransportUrl, readFileAsDataUrl, warnUploadFnDeprecated } from '../../utils/widgetUpload.js'

const ALLOWED_OVERLAY_MODES = ['none', 'tint', 'gradient-bottom']
const ALLOWED_HEIGHTS = ['small', 'medium', 'large', 'xlarge']
const ALLOWED_TEXT_ALIGN = ['left', 'center', 'right']
const ALLOWED_VERTICAL_ALIGN = ['top', 'middle', 'bottom']
const ALLOWED_CTA_STYLES = ['primary', 'secondary', 'ghost']

const DEFAULT_CONTENT = Object.freeze({
	title: '',
	subtitle: '',
	backgroundImageUrl: '',
	backgroundImageFileId: null,
	backgroundColor: '',
	overlayColor: '',
	overlayOpacity: 0.4,
	textColor: '',
	textAlign: 'center',
	verticalAlign: 'middle',
	height: 'medium',
	cta: null,
})

/**
 * The content keys this form edits. Every other key of the stored content
 * (a renderer option the form has no field for, such as `banner`,
 * `showWeek`, `greetingLine`, `kicker` or `emblem`) is kept as it was, so
 * editing a header never turns it back into a plain one.
 */
const FORM_KEYS = Object.freeze([...Object.keys(DEFAULT_CONTENT), 'greeting', 'showDate', 'plain', 'overlayMode', 'figures'])

/**
 * The stored content keys the form has no field for.
 *
 * @param {object} content The stored content blob.
 * @return {object} The keys outside `FORM_KEYS`, unchanged.
 * @spec openspec/changes/workplace-dashboard-primitives/specs/workplace-dashboard-primitives/spec.md#requirement-greeting-header
 */
function keptContent(content) {
	if (!content || typeof content !== 'object' || Array.isArray(content)) {
		return {}
	}
	return Object.fromEntries(Object.entries(content).filter(([key]) => !FORM_KEYS.includes(key)))
}

/**
 * CnHeaderWidgetForm — the `CnAddWidgetModal` sub-form for creating or editing
 * a `header` widget placement (renderer: `CnHeaderWidget`).
 *
 * Controls cover every persisted field: title, subtitle, background image URL,
 * background colour, overlay mode/colour/opacity, text colour/alignment/
 * vertical alignment, height preset, and an optional call-to-action with
 * label, URL, and style. `validate()` requires `title`, requires any provided
 * `backgroundImageUrl` to be http(s), and flags a half-filled CTA (label XOR
 * url). Emits `update:content` with the assembled blob on change.
 */
export default {
	name: 'CnHeaderWidgetForm',

	components: {
		CnTranslatableTextField,
		NcTextField,
		NcSelect,
		NcButton,
		NcCheckboxRadioSwitch,
		CnColorPicker,
	},

	props: {
		/**
		 * The placement being edited, or `null` in create mode.
		 *
		 * @type {{content: object}|null}
		 */
		editingWidget: {
			type: Object,
			default: null,
		},

		/**
		 * Initial content values — used when not editing and the parent
		 * supplies registry defaults.
		 *
		 * @type {object}
		 */
		value: {
			type: Object,
			default: () => ({ ...DEFAULT_CONTENT }),
		},

		/**
		 * Optional raw-file upload transport: `async (file: File) => ({ url })`.
		 * Named `fileUploadFn` (not `uploadFn`) to match `CnAddWidgetModal`'s
		 * File-typed sub-form transport. Called by `commit()` on submit (never on
		 * file selection) with the raw picked `File`; the returned hosted URL is
		 * stored as `backgroundImageUrl`. When omitted, the file is embedded as a
		 * data URL on commit instead (same-origin, so it isn't blocked by the CSP
		 * the way external http(s) URLs are) — but only when the raw file is ≤ 1 MB
		 * (~1.37 MB once base64-encoded and stored) so a huge inline blob can't
		 * freeze the tab. Wire a transport for anything larger.
		 *
		 * @type {((file: File) => Promise<{ url: string }>)|null}
		 */
		fileUploadFn: {
			type: Function,
			default: null,
		},

		/**
		 * Legacy base64 upload transport, superseded by `fileUploadFn`.
		 *
		 * @deprecated Use `fileUploadFn` instead. Legacy base64 transport
		 * `async (dataUrl: string) => ({ url })`, kept for backward compatibility.
		 * When `fileUploadFn` is not set but this is, `commit()` reads the file to
		 * a data URL and hands that to this function (emitting a one-time
		 * console.warn). `fileUploadFn` takes precedence when both are provided.
		 *
		 * @type {((dataUrl: string) => Promise<{ url: string }>)|null}
		 */
		uploadFn: {
			type: Function,
			default: null,
		},
	},

	emits: [
		/**
		 * Emitted with the assembled content blob on every field change.
		 *
		 * @event update:content
		 * @type {object}
		 */
		'update:content',
	],

	data() {
		const initial = (this.editingWidget && this.editingWidget.content) || this.value || {}
		const cta = (initial.cta && typeof initial.cta === 'object') ? initial.cta : null
		return {
			title: asWidgetText(initial.title, DEFAULT_CONTENT.title),
			subtitle: asWidgetText(initial.subtitle, DEFAULT_CONTENT.subtitle),
			greeting: initial.greeting === true || initial.greeting === 'full' || initial.greeting === 'first',
			// `"full"` (whole display name) is a manifest choice; kept as written.
			greetingMode: initial.greeting === 'full' ? 'full' : true,
			showDate: initial.showDate === true,
			plain: initial.plain === true,
			backgroundImageUrl: typeof initial.backgroundImageUrl === 'string'
				? initial.backgroundImageUrl
				: DEFAULT_CONTENT.backgroundImageUrl,

			backgroundImageFileId: (typeof initial.backgroundImageFileId === 'number')
				? initial.backgroundImageFileId
				: DEFAULT_CONTENT.backgroundImageFileId,

			backgroundColor: typeof initial.backgroundColor === 'string'
				? initial.backgroundColor
				: DEFAULT_CONTENT.backgroundColor,

			// Empty until chosen: an unset mode is stored as no value, so the
			// renderer keeps its default (`tint` over an image, else `none`).
			overlayMode: ALLOWED_OVERLAY_MODES.includes(initial.overlayMode)
				? initial.overlayMode
				: '',

			overlayColor: typeof initial.overlayColor === 'string'
				? initial.overlayColor
				: DEFAULT_CONTENT.overlayColor,

			overlayOpacity: typeof initial.overlayOpacity === 'number'
				? initial.overlayOpacity
				: DEFAULT_CONTENT.overlayOpacity,

			textColor: typeof initial.textColor === 'string'
				? initial.textColor
				: DEFAULT_CONTENT.textColor,

			textAlign: ALLOWED_TEXT_ALIGN.includes(initial.textAlign)
				? initial.textAlign
				: DEFAULT_CONTENT.textAlign,

			verticalAlign: ALLOWED_VERTICAL_ALIGN.includes(initial.verticalAlign)
				? initial.verticalAlign
				: DEFAULT_CONTENT.verticalAlign,

			height: ALLOWED_HEIGHTS.includes(initial.height)
				? initial.height
				: DEFAULT_CONTENT.height,

			ctaLabel: cta ? asWidgetText(cta.label) : '',
			ctaUrl: cta && typeof cta.url === 'string' ? cta.url : '',
			ctaStyle: (cta && ALLOWED_CTA_STYLES.includes(cta.style)) ? cta.style : 'primary',
			uploading: false,
			uploadError: '',
			// The picked-but-not-yet-uploaded file. Upload is deferred to commit()
			// so nothing is written on selection.
			pendingFile: null,
			// Stored keys the form has no field for, written back unchanged.
			keptContent: keptContent(initial),
			// Stored figures, edited for their texts only; non-objects stay as written.
			figures: Array.isArray(initial.figures) ? initial.figures.map((figure) => (figure && typeof figure === 'object' && !Array.isArray(figure) ? { ...figure } : figure)) : [],
		}
	},

	computed: {
		/**
		 * The overlay mode the select shows and the overlay fields follow: the
		 * chosen one, else the renderer's default (`tint` over an image).
		 *
		 * @return {string} `none`, `tint` or `gradient-bottom`.
		 */
		effectiveOverlayMode() {
			if (this.overlayMode) {
				return this.overlayMode
			}
			return this.backgroundImageUrl || this.backgroundImageFileId !== null || this.pendingFile ? 'tint' : 'none'
		},

		/** Overlay-mode select options. */
		overlayModeOptions() {
			return [
				{ value: 'none', label: t('nextcloud-vue', 'None') },
				{ value: 'tint', label: t('nextcloud-vue', 'Tinted overlay') },
				{ value: 'gradient-bottom', label: t('nextcloud-vue', 'Gradient bottom') },
			]
		},

		/** Text-alignment select options. */
		textAlignOptions() {
			return [
				{ value: 'left', label: t('nextcloud-vue', 'Left') },
				{ value: 'center', label: t('nextcloud-vue', 'Center') },
				{ value: 'right', label: t('nextcloud-vue', 'Right') },
			]
		},

		/** Vertical-alignment select options. */
		verticalAlignOptions() {
			return [
				{ value: 'top', label: t('nextcloud-vue', 'Top') },
				{ value: 'middle', label: t('nextcloud-vue', 'Middle') },
				{ value: 'bottom', label: t('nextcloud-vue', 'Bottom') },
			]
		},

		/** Height-preset select options. */
		heightOptions() {
			return [
				{ value: 'small', label: t('nextcloud-vue', 'Small (120px)') },
				{ value: 'medium', label: t('nextcloud-vue', 'Medium (200px)') },
				{ value: 'large', label: t('nextcloud-vue', 'Large (320px)') },
				{ value: 'xlarge', label: t('nextcloud-vue', 'Extra large (480px)') },
			]
		},

		/** CTA-style select options. */
		ctaStyleOptions() {
			return [
				{ value: 'primary', label: t('nextcloud-vue', 'Primary') },
				{ value: 'secondary', label: t('nextcloud-vue', 'Secondary') },
				{ value: 'ghost', label: t('nextcloud-vue', 'Ghost') },
			]
		},

		/** The assembled CTA object, or null when both fields are empty. */
		ctaPayload() {
			const label = trimWidgetText(this.ctaLabel)
			const url = typeof this.ctaUrl === 'string' ? this.ctaUrl.trim() : ''
			if (label === '' && url === '') {
				return null
			}
			return {
				label,
				url,
				style: this.ctaStyle,
			}
		},

		/**
		 * The greeting keys, written only when they are on, so a header that
		 * never used them keeps the content blob it always had.
		 *
		 * @return {object}
		 * @spec openspec/changes/workplace-dashboard-primitives/specs/workplace-dashboard-primitives/spec.md#requirement-greeting-header
		 */
		greetingContent() {
			const content = {}
			if (this.greeting) {
				content.greeting = this.greetingMode
			}
			if (this.showDate) {
				content.showDate = true
			}
			if (this.plain) {
				content.plain = true
			}
			return content
		},

		/**
		 * The full content blob assembled from the current field values, on
		 * top of the stored keys the form has no field for (`keptContent`).
		 *
		 * @spec openspec/changes/workplace-dashboard-primitives/specs/workplace-dashboard-primitives/spec.md#requirement-greeting-header
		 */
		assembledContent() {
			return {
				...this.keptContent,
				...this.greetingContent,
				title: this.title,
				subtitle: this.subtitle,
				backgroundImageUrl: this.backgroundImageUrl,
				backgroundImageFileId: this.backgroundImageFileId,
				backgroundColor: this.backgroundColor,
				...(this.overlayMode ? { overlayMode: this.overlayMode } : {}),
				overlayColor: this.overlayColor,
				overlayOpacity: this.overlayOpacity,
				textColor: this.textColor,
				textAlign: this.textAlign,
				verticalAlign: this.verticalAlign,
				height: this.height,
				cta: this.ctaPayload,
				...(this.figures.length > 0 ? { figures: this.figures } : {}),
			}
		},
	},

	methods: {
		t,

		/**
		 * Set a top-level field and re-emit the assembled payload.
		 *
		 * @param {string} field one of the top-level content keys.
		 * @param {unknown} value the new value.
		 * @return {void}
		 */
		updateField(field, value) {
			this[field] = value
			this.$emit('update:content', this.assembledContent)
		},

		/**
		 * Hold the picked file for a deferred upload. Does NOT upload — that
		 * happens in commit() when the host modal submits, so re-picking or
		 * cancelling writes nothing.
		 *
		 * @param {Event} event the file-input change event.
		 * @return {void}
		 *
		 * @spec openspec/changes/cn-widget-library/specs/cn-widget-library/spec.md
		 */
		handleFileSelect(event) {
			const file = event.target.files && event.target.files[0]
			if (!file) {
				return
			}
			this.uploadError = ''
			this.pendingFile = file
			this.resetFileInput()
		},

		/**
		 * Upload the pending file (if any) and store it as backgroundImageUrl.
		 * Called by the host modal on submit. A no-op when no file is pending, so
		 * editing without changing the image keeps the existing value.
		 *
		 * @return {Promise<void>} resolves once the URL is set.
		 * @throws {Error} when the upload fails, so the modal can block submit.
		 *
		 * @spec openspec/changes/cn-widget-library/specs/cn-widget-library/spec.md
		 */
		async commit() {
			if (this.pendingFile === null) {
				return
			}
			this.uploadError = ''
			this.uploading = true
			try {
				let resolvedUrl
				if (typeof this.fileUploadFn === 'function') {
					resolvedUrl = extractTransportUrl(await this.fileUploadFn(this.pendingFile))
				} else if (typeof this.uploadFn === 'function') {
					// Deprecated path: the legacy uploadFn expects a base64 data URL.
					warnUploadFnDeprecated('CnHeaderWidgetForm')
					const dataUrl = await readFileAsDataUrl(this.pendingFile)
					resolvedUrl = extractTransportUrl(await this.uploadFn(dataUrl))
				} else {
					resolvedUrl = await embedAsDataUrl(this.pendingFile)
				}
				this.pendingFile = null
				this.updateField('backgroundImageUrl', resolvedUrl)
			} catch (err) {
				this.uploadError = (err && err.message) || t('nextcloud-vue', 'Failed to upload image')
				// eslint-disable-next-line no-console
				console.error('Header image upload failed:', err)
				throw err
			} finally {
				this.uploading = false
			}
		},

		/**
		 * Discard the pending file, re-enabling the URL field. Called by the
		 * Remove button.
		 *
		 * @return {void}
		 *
		 * @spec openspec/changes/cn-widget-library/specs/cn-widget-library/spec.md
		 */
		clearPendingFile() {
			this.pendingFile = null
			this.uploadError = ''
			this.resetFileInput()
		},

		/**
		 * Clear the native file input so re-selecting the same file re-fires.
		 *
		 * @return {void}
		 */
		resetFileInput() {
			if (this.$refs.fileInput) {
				this.$refs.fileInput.value = ''
			}
		},

		/**
		 * The text a figure field edits: a stored text or language map, else empty.
		 *
		 * @param {unknown} value The stored caption or label.
		 * @return {string|object}
		 */
		figureText(value) {
			return asWidgetText(value)
		},

		/**
		 * Set a figure's caption or label and re-emit.
		 *
		 * @param {number} index The figure's position.
		 * @param {string} field `caption` or `label`.
		 * @param {string|object} value The new text.
		 * @return {void}
		 */
		updateFigure(index, field, value) {
			const figure = this.figures[index]
			if (!figure || typeof figure !== 'object') {
				return
			}
			this.figures.splice(index, 1, { ...figure, [field]: value })
			this.$emit('update:content', this.assembledContent)
		},

		/**
		 * Set a CTA sub-field (label, url, style) and re-emit.
		 *
		 * @param {string} field one of: label, url, style.
		 * @param {string} value the new value.
		 * @return {void}
		 */
		updateCta(field, value) {
			if (field === 'label') {
				this.ctaLabel = value
			} else if (field === 'url') {
				this.ctaUrl = value
			} else if (field === 'style') {
				this.ctaStyle = value
			}
			this.$emit('update:content', this.assembledContent)
		},

		/**
		 * Validate the form; an empty array means valid. Requires a title,
		 * an http(s) background image URL when provided, and a complete CTA
		 * when either CTA field is filled.
		 *
		 * @return {string[]} the validation errors.
		 * @spec openspec/changes/workplace-dashboard-primitives/specs/workplace-dashboard-primitives/spec.md#requirement-greeting-header
		 */
		validate() {
			const errors = []
			// A greeting is the heading, so a greeting header needs no title.
			if (!this.greeting && !hasWidgetText(this.title)) {
				errors.push(t('nextcloud-vue', 'Title is required'))
			}
			if (typeof this.backgroundImageUrl === 'string'
				&& this.backgroundImageUrl.trim() !== ''
				&& /^(https?:\/\/|data:|blob:|\/)/i.test(this.backgroundImageUrl.trim()) === false) {
				errors.push(t('nextcloud-vue', 'Background image must be a URL or an uploaded image'))
			}
			const labelEmpty = !hasWidgetText(this.ctaLabel)
			const urlEmpty = typeof this.ctaUrl !== 'string' || this.ctaUrl.trim() === ''
			if (labelEmpty !== urlEmpty) {
				errors.push(t('nextcloud-vue', 'Call-to-action requires both label and URL'))
			}
			return errors
		},
	},
}
</script>

<style scoped>
.cn-header-widget-form {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.cn-header-widget-form__field {
	display: flex;
	flex-direction: column;
	gap: 4px;
	font-size: 14px;
}

.cn-header-widget-form__label {
	font-weight: 500;
}

.cn-header-widget-form__color-label {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	font-size: 14px;
}

.cn-header-widget-form__upload-row {
	display: flex;
	align-items: center;
	gap: 8px;
}

.cn-header-widget-form__upload-label {
	display: inline-flex;
	cursor: pointer;
}

.cn-header-widget-form__pending {
	margin: 0;
	font-size: 12px;
	color: var(--color-text-maxcontrast);
}

.cn-header-widget-form__file-input {
	display: none;
}

.cn-header-widget-form__upload-button {
	padding: 8px 12px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius);
	background-color: var(--color-background-hover);
	font-size: 14px;
}

.cn-header-widget-form__upload-label:hover .cn-header-widget-form__upload-button {
	background-color: var(--color-background-dark);
}

.cn-header-widget-form__error {
	margin: 0;
	font-size: 12px;
	color: var(--color-error);
}

.cn-header-widget-form__color {
	width: 48px;
	height: 32px;
	padding: 0;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius);
	cursor: pointer;
	background: transparent;
}

.cn-header-widget-form__range {
	width: 100%;
}

.cn-header-widget-form__hint {
	margin: -4px 0 0;
	font-size: 13px;
	color: var(--color-text-maxcontrast);
}

.cn-header-widget-form__fieldset {
	display: flex;
	flex-direction: column;
	gap: 8px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius);
	padding: 12px;
}

.cn-header-widget-form__legend {
	font-size: 13px;
	font-weight: 600;
	padding: 0 4px;
}
</style>
