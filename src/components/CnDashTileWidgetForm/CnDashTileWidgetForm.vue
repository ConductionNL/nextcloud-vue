<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div class="cn-dash-tile-form">
		<CnTranslatableTextField
			:modelValue="title"
			:label="t('nextcloud-vue', 'Title')"
			:placeholder="t('nextcloud-vue', 'Tile title')"
			required
			@update:modelValue="updateField('title', $event)" />

		<CnIconBrowser
			:value="icon"
			:label="t('nextcloud-vue', 'Icon')"
			allowUrl
			@input="onIconChange($event)" />

		<NcSelect
			:modelValue="iconType"
			:options="iconTypeOptions"
			:inputLabel="t('nextcloud-vue', 'Icon type')"
			:clearable="false"
			@update:modelValue="updateField('iconType', $event)" />

		<div class="cn-dash-tile-form__color-row">
			<label class="cn-dash-tile-form__color-label">
				{{ t('nextcloud-vue', 'Background color') }}
				<CnColorPicker
					:value="backgroundColor"
					clearable
					@input="updateField('backgroundColor', $event.hex)"
					@clear="updateField('backgroundColor', '')" />
			</label>

			<label class="cn-dash-tile-form__color-label">
				{{ t('nextcloud-vue', 'Text color') }}
				<CnColorPicker
					:value="textColor"
					clearable
					@input="updateField('textColor', $event.hex)"
					@clear="updateField('textColor', '')" />
			</label>
		</div>

		<NcSelect
			:modelValue="linkType"
			:options="linkTypeOptions"
			:inputLabel="t('nextcloud-vue', 'Link type')"
			:clearable="false"
			@update:modelValue="updateField('linkType', $event)" />

		<NcTextField
			:modelValue="linkValue"
			:label="linkValueLabel"
			:placeholder="linkValuePlaceholder"
			required
			@update:modelValue="updateField('linkValue', $event)" />
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcSelect, NcTextField } from '@nextcloud/vue'
import CnColorPicker from '../CnColorPicker/CnColorPicker.vue'
import CnIconBrowser from '../CnIconBrowser/CnIconBrowser.vue'
import CnTranslatableTextField from '../CnTranslatableTextField/CnTranslatableTextField.vue'
import { isSvgPath } from '../../utils/iconUtils.js'
import { hasWidgetText } from '../../utils/widgetText.js'
import { isCustomIconUrl } from '../CnWidgetGrid/widgetIcons.js'

const DEFAULT_CONTENT = Object.freeze({
	title: '',
	icon: '',
	iconType: 'class',
	// Empty so an untouched colour picker stores nothing and the tile follows
	// the instance theme — see the registry entry in CnDashTileWidget/index.js.
	backgroundColor: '',
	textColor: '',
	linkType: 'app',
	linkValue: '',
})

/**
 * CnDashTileWidgetForm — sub-form for creating or editing a `tile` widget
 * placement. Collects the six tile fields (title, icon + iconType, background
 * and text colours, linkType, linkValue) and emits them via `update:content`.
 *
 * The icon control is a `CnIconBrowser` — a searchable visual picker over the
 * `@mdi/js` set with an optional custom image-URL tab. A URL value sets
 * `iconType` to `url`, an SVG path to `svg`, otherwise `class`. The `iconType`
 * select stays visible so authors can override (e.g. to `emoji`).
 *
 * @spec openspec/changes/cn-widget-library/specs/cn-widget-library/spec.md
 */
export default {
	name: 'CnDashTileWidgetForm',

	components: {
		CnTranslatableTextField,
		NcTextField,
		NcSelect,
		CnIconBrowser,
		CnColorPicker,
	},

	props: {
		/** The placement being edited, or `null` in create mode. */
		editingWidget: {
			type: Object,
			default: null,
		},

		/** Initial content values (registry defaults when not editing). */
		value: {
			type: Object,
			default: () => ({ ...DEFAULT_CONTENT }),
		},
	},

	emits: [
		/**
		 * Emitted on every change with the assembled content payload.
		 *
		 * @type {object}
		 */
		'update:content',
	],

	data() {
		// Preset/legacy tile placements store their config in flat `tile*`
		// columns (tileTitle, tileIcon, …) rather than in `content`, so reading
		// `content` alone left the form blank when editing one — the required
		// title/link fields came up empty and Save stayed disabled. Read the
		// flat columns as a fallback, mirroring CnDashTileWidget's dual-shape
		// read. Precedence: inline content > flat tile* columns > provided
		// value > registry default.
		const w = this.editingWidget || {}
		const c = w.content || {}
		const v = this.value || {}
		return {
			title: c.title ?? w.tileTitle ?? v.title ?? DEFAULT_CONTENT.title,
			icon: c.icon ?? w.tileIcon ?? v.icon ?? DEFAULT_CONTENT.icon,
			iconType: c.iconType ?? w.tileIconType ?? v.iconType ?? DEFAULT_CONTENT.iconType,
			backgroundColor: c.backgroundColor ?? w.tileBackgroundColor ?? v.backgroundColor ?? DEFAULT_CONTENT.backgroundColor,
			textColor: c.textColor ?? w.tileTextColor ?? v.textColor ?? DEFAULT_CONTENT.textColor,
			linkType: c.linkType ?? w.tileLinkType ?? v.linkType ?? DEFAULT_CONTENT.linkType,
			linkValue: c.linkValue ?? w.tileLinkValue ?? v.linkValue ?? DEFAULT_CONTENT.linkValue,
		}
	},

	computed: {
		/**
		 * The icon-type dropdown options.
		 *
		 * @return {string[]} the icon-type values.
		 */
		iconTypeOptions() {
			return ['class', 'url', 'emoji', 'svg']
		},

		/**
		 * The link-type dropdown options.
		 *
		 * @return {string[]} the link-type values.
		 */
		linkTypeOptions() {
			return ['app', 'url']
		},

		/**
		 * The localised label for the link-value input.
		 *
		 * @return {string} the label.
		 */
		linkValueLabel() {
			return this.linkType === 'app'
				? t('nextcloud-vue', 'App route')
				: t('nextcloud-vue', 'URL')
		},

		/**
		 * The placeholder for the link-value input.
		 *
		 * @return {string} the placeholder.
		 */
		linkValuePlaceholder() {
			return this.linkType === 'app'
				? '/apps/files'
				: 'https://example.com'
		},

		/**
		 * The assembled `content` payload emitted to the parent.
		 *
		 * @return {object} the content blob.
		 */
		assembledContent() {
			return {
				title: this.title,
				icon: this.icon,
				iconType: this.iconType,
				backgroundColor: this.backgroundColor,
				textColor: this.textColor,
				linkType: this.linkType,
				linkValue: this.linkValue,
			}
		},
	},

	methods: {
		/**
		 * Set a field and emit `update:content`.
		 *
		 * @param {string} field the field name.
		 * @param {unknown} value the new value.
		 * @return {void}
		 */
		updateField(field, value) {
			this[field] = value
			this.$emit('update:content', this.assembledContent)
		},

		/**
		 * Icon change handler — derives `iconType` from whether the value is a
		 * URL, then emits.
		 *
		 * @param {string} value the new icon value.
		 * @return {void}
		 */
		onIconChange(value) {
			this.icon = value || ''
			if (isCustomIconUrl(this.icon)) {
				this.iconType = 'url'
			} else if (isSvgPath(this.icon)) {
				// SVG path string (e.g. from CnIconBrowser's @mdi/js catalogue).
				this.iconType = 'svg'
			} else {
				this.iconType = 'class'
			}
			this.$emit('update:content', this.assembledContent)
		},

		/**
		 * Validate the form — title and link target are required.
		 *
		 * @return {string[]} the validation errors (empty when valid).
		 */
		validate() {
			const errors = []
			if (!hasWidgetText(this.title)) {
				errors.push(t('nextcloud-vue', 'Tile title is required'))
			}
			if (typeof this.linkValue !== 'string' || this.linkValue.trim() === '') {
				errors.push(t('nextcloud-vue', 'Tile link target is required'))
			}
			return errors
		},
	},
}
</script>

<style scoped>
.cn-dash-tile-form {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.cn-dash-tile-form__color-row {
	display: flex;
	gap: 12px;
}

.cn-dash-tile-form__color-label {
	flex: 1;
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	font-size: 14px;
}

.cn-dash-tile-form__color {
	width: 48px;
	height: 32px;
	padding: 0;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius);
	cursor: pointer;
	background: transparent;
}
</style>
