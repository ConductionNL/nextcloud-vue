<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div class="cn-links-form">
		<!-- Sections editor -->
		<div class="cn-links-form__sections">
			<div
				v-for="(section, sIdx) in sections"
				:key="sIdx"
				class="cn-links-form__section">
				<div class="cn-links-form__section-header">
					<CnTranslatableTextField
						as="input"
						class="cn-links-form__section-title"
						:modelValue="section.title"
						:label="t('nextcloud-vue', 'Section title')"
						:placeholder="t('nextcloud-vue', 'Section title')"
						@update:modelValue="updateSectionTitle(sIdx, $event)" />
					<div class="cn-links-form__section-actions">
						<button
							type="button"
							class="cn-links-form__btn cn-links-form__btn--small"
							:disabled="sIdx === 0"
							:title="t('nextcloud-vue', 'Move up')"
							@click="moveSection(sIdx, -1)">
							↑
						</button>
						<button
							type="button"
							class="cn-links-form__btn cn-links-form__btn--small"
							:disabled="sIdx === sections.length - 1"
							:title="t('nextcloud-vue', 'Move down')"
							@click="moveSection(sIdx, 1)">
							↓
						</button>
						<button
							type="button"
							class="cn-links-form__btn cn-links-form__btn--danger"
							:title="t('nextcloud-vue', 'Delete section')"
							@click="deleteSection(sIdx)">
							×
						</button>
					</div>
				</div>

				<div class="cn-links-form__links">
					<div
						v-for="(link, lIdx) in section.links"
						:key="lIdx"
						class="cn-links-form__link-row"
						:class="{ 'cn-links-form__link-row--invalid': linkErrors[sIdx] && linkErrors[sIdx][lIdx] }">
						<CnTranslatableTextField
							as="input"
							class="cn-links-form__input"
							:modelValue="link.label"
							:label="t('nextcloud-vue', 'Label')"
							:placeholder="t('nextcloud-vue', 'Label')"
							@update:modelValue="updateLink(sIdx, lIdx, 'label', $event)" />
						<NcTextField
							class="cn-links-form__url"
							:modelValue="link.url"
							:label="t('nextcloud-vue', 'URL')"
							@update:modelValue="updateLink(sIdx, lIdx, 'url', $event)" />
						<CnIconBrowser
							class="cn-links-form__icon"
							:value="link.icon"
							allowUrl
							@input="updateLink(sIdx, lIdx, 'icon', $event)" />
						<CnTranslatableTextField
							v-if="showLinkDescriptions"
							as="input"
							class="cn-links-form__input"
							:modelValue="link.description"
							:label="t('nextcloud-vue', 'Description (optional)')"
							:placeholder="t('nextcloud-vue', 'Description (optional)')"
							@update:modelValue="updateLink(sIdx, lIdx, 'description', $event)" />
						<CnTranslatableTextField
							as="input"
							class="cn-links-form__input"
							:modelValue="link.badge || ''"
							:label="t('nextcloud-vue', 'Badge (optional)')"
							:placeholder="t('nextcloud-vue', 'Badge (optional)')"
							@update:modelValue="updateLink(sIdx, lIdx, 'badge', $event)" />
						<button
							type="button"
							class="cn-links-form__btn cn-links-form__btn--small"
							:disabled="lIdx === 0"
							:title="t('nextcloud-vue', 'Move up')"
							@click="moveLink(sIdx, lIdx, -1)">
							↑
						</button>
						<button
							type="button"
							class="cn-links-form__btn cn-links-form__btn--small"
							:disabled="lIdx === section.links.length - 1"
							:title="t('nextcloud-vue', 'Move down')"
							@click="moveLink(sIdx, lIdx, 1)">
							↓
						</button>
						<button
							type="button"
							class="cn-links-form__btn cn-links-form__btn--danger"
							:title="t('nextcloud-vue', 'Delete link')"
							@click="deleteLink(sIdx, lIdx)">
							×
						</button>
					</div>
					<button
						type="button"
						class="cn-links-form__btn cn-links-form__btn--ghost"
						@click="addLink(sIdx)">
						+ {{ t('nextcloud-vue', 'Add link') }}
					</button>
				</div>
			</div>
			<button
				type="button"
				class="cn-links-form__btn cn-links-form__btn--ghost"
				@click="addSection">
				+ {{ t('nextcloud-vue', 'Add section') }}
			</button>
		</div>

		<!-- Layout options panel -->
		<div class="cn-links-form__options">
			<NcTextField
				:key="columnsFieldKey"
				type="number"
				min="1"
				max="6"
				class="cn-links-form__option"
				:label="t('nextcloud-vue', 'Columns')"
				:modelValue="String(columns)"
				@update:modelValue="onColumnsInput($event)" />
			<p
				v-if="columnsNotice"
				class="cn-links-form__notice"
				role="alert">
				{{ columnsNotice }}
			</p>

			<NcSelect
				class="cn-links-form__option"
				:modelValue="linkLayout"
				:options="layoutOptions"
				:inputLabel="t('nextcloud-vue', 'Layout')"
				:reduce="(option) => option.value"
				label="label"
				:clearable="false"
				@update:modelValue="updateOption('linkLayout', $event)" />

			<NcSelect
				class="cn-links-form__option"
				:modelValue="iconSize"
				:options="iconSizeOptions"
				:inputLabel="t('nextcloud-vue', 'Icon size')"
				:reduce="(option) => option.value"
				label="label"
				:clearable="false"
				@update:modelValue="updateOption('iconSize', $event)" />

			<NcCheckboxRadioSwitch
				:modelValue="openInNewTab"
				@update:modelValue="updateOption('openInNewTab', $event)">
				{{ t('nextcloud-vue', 'Open in new tab') }}
			</NcCheckboxRadioSwitch>

			<NcCheckboxRadioSwitch
				:modelValue="showSectionTitles"
				@update:modelValue="updateOption('showSectionTitles', $event)">
				{{ t('nextcloud-vue', 'Show section titles') }}
			</NcCheckboxRadioSwitch>

			<NcCheckboxRadioSwitch
				:modelValue="showLinkDescriptions"
				:disabled="linkLayout !== 'card'"
				@update:modelValue="updateOption('showLinkDescriptions', $event)">
				{{ t('nextcloud-vue', 'Show descriptions') }}
			</NcCheckboxRadioSwitch>
		</div>

		<p v-if="firstError" class="cn-links-form__error">
			{{ firstError }}
		</p>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcCheckboxRadioSwitch, NcSelect, NcTextField } from '@nextcloud/vue'
import CnIconBrowser from '../CnIconBrowser/CnIconBrowser.vue'
import CnTranslatableTextField from '../CnTranslatableTextField/CnTranslatableTextField.vue'
import { asWidgetText, hasWidgetText } from '../../utils/widgetText.js'
import { isSafeRelativePath } from '../../utils/widgetUrl.js'

const VALID_LAYOUTS = Object.freeze(['card', 'card-row', 'text-card', 'tile', 'inline', 'icon-only'])
const VALID_SIZES = Object.freeze(['small', 'medium', 'large'])

const DEFAULT_CONTENT = Object.freeze({
	sections: [],
	columns: 3,
	linkLayout: 'card',
	iconSize: 'medium',
	openInNewTab: true,
	showSectionTitles: true,
	showLinkDescriptions: true,
})

/**
 * Build an empty link row.
 *
 * @return {{label: string, url: string, icon: string, description: string}} the empty link.
 */
function makeEmptyLink() {
	return { label: '', url: '', icon: '', description: '' }
}

/**
 * Build an empty section with no links; the user adds rows with Add link.
 *
 * @return {{title: string, links: object[]}} the empty section.
 */
function makeEmptySection() {
	return { title: '', links: [] }
}

/**
 * URL sanitiser — accepts http(s) URLs and safe relative paths: root-relative
 * without `..`, or a single leading `../` step.
 *
 * @param {string} url the candidate URL.
 * @return {string|null} an error message, or `null` when valid.
 */
function validateUrl(url) {
	if (typeof url !== 'string' || url.trim() === '') {
		return t('nextcloud-vue', 'Link URL is required')
	}
	const trimmed = url.trim()
	if (isSafeRelativePath(trimmed)) {
		return null
	}
	if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
		return null
	}
	return t('nextcloud-vue', 'Invalid URL. Use HTTP(S) or relative paths.')
}

/**
 * CnLinksWidgetForm — sub-form for creating or editing a `links` placement.
 *
 * Edits sections + links inline plus the global layout options (columns,
 * linkLayout, iconSize, openInNewTab, showSectionTitles, showLinkDescriptions).
 * `validate()` runs URL sanitisation and returns a non-empty error array when
 * any link URL is empty or unsafe. Uses up/down arrow buttons for reorder
 * (keyboard-accessible by default).
 *
 * @spec openspec/specs/cn-widget-library/spec.md
 */
export default {
	name: 'CnLinksWidgetForm',

	components: {
		CnTranslatableTextField,
		CnIconBrowser,
		NcCheckboxRadioSwitch,
		NcSelect,
		NcTextField,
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
		const initial = this.editingWidget?.content || this.value || {}
		return {
			sections: Array.isArray(initial.sections) && initial.sections.length > 0
				? this.cloneSections(initial.sections)
				: [],

			columns: this.clampColumns(initial.columns ?? DEFAULT_CONTENT.columns),
			linkLayout: VALID_LAYOUTS.includes(initial.linkLayout)
				? initial.linkLayout
				: DEFAULT_CONTENT.linkLayout,

			iconSize: VALID_SIZES.includes(initial.iconSize)
				? initial.iconSize
				: DEFAULT_CONTENT.iconSize,

			openInNewTab: initial.openInNewTab === undefined ? DEFAULT_CONTENT.openInNewTab : Boolean(initial.openInNewTab),
			showSectionTitles: initial.showSectionTitles === undefined ? DEFAULT_CONTENT.showSectionTitles : Boolean(initial.showSectionTitles),
			showLinkDescriptions: initial.showLinkDescriptions === undefined ? DEFAULT_CONTENT.showLinkDescriptions : Boolean(initial.showLinkDescriptions),
			linkErrors: [],
			firstError: '',
			columnsNotice: '',
			columnsFieldKey: 0,
		}
	},

	computed: {
		/**
		 * The Layout choices.
		 *
		 * @return {Array<{value: string, label: string}>}
		 */
		layoutOptions() {
			return [
				{ value: 'card', label: t('nextcloud-vue', 'Card') },
				{ value: 'card-row', label: t('nextcloud-vue', 'Card with address') },
				{ value: 'text-card', label: t('nextcloud-vue', 'Text card with arrow') },
				{ value: 'tile', label: t('nextcloud-vue', 'Tile') },
				{ value: 'inline', label: t('nextcloud-vue', 'Inline') },
				{ value: 'icon-only', label: t('nextcloud-vue', 'Icon only') },
			]
		},

		/**
		 * The Icon size choices.
		 *
		 * @return {Array<{value: string, label: string}>}
		 */
		iconSizeOptions() {
			return [
				{ value: 'small', label: t('nextcloud-vue', 'Small (24 px)') },
				{ value: 'medium', label: t('nextcloud-vue', 'Medium (40 px)') },
				{ value: 'large', label: t('nextcloud-vue', 'Large (64 px)') },
			]
		},

		/**
		 * The assembled `content` payload emitted to the parent.
		 *
		 * @return {object} the content blob.
		 */
		assembledContent() {
			return {
				sections: this.cloneSections(this.sections),
				columns: this.columns,
				linkLayout: this.linkLayout,
				iconSize: this.iconSize,
				openInNewTab: this.openInNewTab,
				showSectionTitles: this.showSectionTitles,
				showLinkDescriptions: this.showLinkDescriptions,
			}
		},
	},

	methods: {
		/**
		 * Deep-clone the sections into a normalised shape.
		 *
		 * @param {object[]} sections the sections to clone.
		 * @return {Array<{title: string, links: object[]}>} the cloned sections.
		 */
		cloneSections(sections) {
			return sections.map((section) => ({
				title: asWidgetText(section?.title),
				links: Array.isArray(section?.links)
					? section.links.map((link) => ({
							label: asWidgetText(link?.label),
							url: typeof link?.url === 'string' ? link.url : '',
							icon: typeof link?.icon === 'string' ? link.icon : '',
							description: asWidgetText(link?.description),
							...(link?.badge !== undefined ? { badge: asWidgetText(link.badge) } : {}),
						}))
					: [],
			}))
		},

		/**
		 * Clamp the column count to 1–6.
		 *
		 * @param {unknown} value the candidate column count.
		 * @return {number} the clamped column count.
		 */
		clampColumns(value) {
			const num = Number(value)
			if (!Number.isFinite(num)) {
				return DEFAULT_CONTENT.columns
			}
			return Math.max(1, Math.min(6, Math.round(num)))
		},

		/**
		 * Columns input handler: an out-of-range number is clamped to 1–6, the
		 * field shows the clamped value and a notice says what changed. An
		 * empty field waits for the user to type a number.
		 *
		 * @param {string|InputEvent} value the typed value (or its input event).
		 * @return {void}
		 */
		onColumnsInput(value) {
			const raw = String((value && value.target ? value.target.value : value) ?? '').trim()
			if (raw === '') {
				return
			}
			const clamped = this.clampColumns(raw)
			if (Number(raw) === clamped) {
				this.columnsNotice = ''
			} else {
				this.columnsNotice = t('nextcloud-vue', 'Columns run from 1 to 6, so {typed} became {clamped}.', { typed: raw, clamped })
				if (value && value.target) {
					value.target.value = String(clamped)
				}
				// Redraw the field so it shows the clamped number even when
				// `columns` already held it.
				this.columnsFieldKey++
			}
			this.updateOption('columns', clamped)
		},

		/**
		 * Emit `update:content` with the current assembled payload.
		 *
		 * @return {void}
		 */
		emitUpdate() {
			this.$emit('update:content', this.assembledContent)
		},

		/**
		 * Append a new section, then emit.
		 *
		 * @return {void}
		 */
		addSection() {
			this.sections.push(makeEmptySection())
			this.emitUpdate()
		},

		/**
		 * Delete a section, then emit.
		 *
		 * @param {number} index the section index.
		 * @return {void}
		 */
		deleteSection(index) {
			this.sections.splice(index, 1)
			this.emitUpdate()
		},

		/**
		 * Move a section up or down, then emit.
		 *
		 * @param {number} index the section index.
		 * @param {number} delta `-1` or `+1`.
		 * @return {void}
		 */
		moveSection(index, delta) {
			const target = index + delta
			if (target < 0 || target >= this.sections.length) {
				return
			}
			const [removed] = this.sections.splice(index, 1)
			this.sections.splice(target, 0, removed)
			this.emitUpdate()
		},

		/**
		 * Update a section title, then emit.
		 *
		 * @param {number} index the section index.
		 * @param {string} title the new title.
		 * @return {void}
		 */
		updateSectionTitle(index, title) {
			if (this.sections[index]) {
				this.sections[index].title = title
				this.emitUpdate()
			}
		},

		/**
		 * Append a link to a section, then emit.
		 *
		 * @param {number} sectionIndex the section index.
		 * @return {void}
		 */
		addLink(sectionIndex) {
			const section = this.sections[sectionIndex]
			if (section) {
				section.links.push(makeEmptyLink())
				this.emitUpdate()
			}
		},

		/**
		 * Delete a link from a section, then emit.
		 *
		 * @param {number} sectionIndex the section index.
		 * @param {number} linkIndex the link index.
		 * @return {void}
		 */
		deleteLink(sectionIndex, linkIndex) {
			const section = this.sections[sectionIndex]
			if (section && section.links[linkIndex] !== undefined) {
				section.links.splice(linkIndex, 1)
				this.emitUpdate()
			}
		},

		/**
		 * Move a link up or down within its section, then emit.
		 *
		 * @param {number} sectionIndex the section index.
		 * @param {number} linkIndex the link index.
		 * @param {number} delta `-1` or `+1`.
		 * @return {void}
		 */
		moveLink(sectionIndex, linkIndex, delta) {
			const section = this.sections[sectionIndex]
			if (!section) {
				return
			}
			const target = linkIndex + delta
			if (target < 0 || target >= section.links.length) {
				return
			}
			const [removed] = section.links.splice(linkIndex, 1)
			section.links.splice(target, 0, removed)
			this.emitUpdate()
		},

		/**
		 * Update one field of one link, then emit.
		 *
		 * @param {number} sectionIndex the section index.
		 * @param {number} linkIndex the link index.
		 * @param {string} field the link field.
		 * @param {string} value the new value.
		 * @return {void}
		 */
		updateLink(sectionIndex, linkIndex, field, value) {
			const section = this.sections[sectionIndex]
			if (!section) {
				return
			}
			const link = section.links[linkIndex]
			// Compared inline because CodeQL does not follow an imported guard.
			if (!link || field === '__proto__' || field === 'constructor' || field === 'prototype') {
				return
			}
			link[field] = value
			this.emitUpdate()
		},

		/**
		 * Update a global layout option, then emit.
		 *
		 * @param {string} field the option field.
		 * @param {unknown} value the new value.
		 * @return {void}
		 */
		updateOption(field, value) {
			if (field === 'linkLayout' && !VALID_LAYOUTS.includes(value)) {
				return
			}
			if (field === 'iconSize' && !VALID_SIZES.includes(value)) {
				return
			}
			this[field] = value
			this.emitUpdate()
		},

		/**
		 * Validate every link URL across every section. Empty sections are
		 * skipped (the renderer hides them anyway).
		 *
		 * @return {string[]} the validation errors (empty when valid).
		 */
		validate() {
			const errors = []
			const linkErrors = []
			this.sections.forEach((section, sIdx) => {
				const sectionErrors = []
				if (!Array.isArray(section.links)) {
					linkErrors[sIdx] = sectionErrors
					return
				}
				section.links.forEach((link, lIdx) => {
					if (!hasWidgetText(link.label)) {
						const msg = t('nextcloud-vue', 'Link label is required')
						sectionErrors[lIdx] = msg
						errors.push(msg)
					}
					const urlError = validateUrl(link.url)
					if (urlError) {
						sectionErrors[lIdx] = urlError
						errors.push(urlError)
					}
				})
				linkErrors[sIdx] = sectionErrors
			})
			this.linkErrors = linkErrors
			this.firstError = errors.length > 0 ? errors[0] : ''
			return errors
		},
	},
}
</script>

<style scoped>
.cn-links-form {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.cn-links-form__notice {
	margin: 0;
	color: var(--color-warning-text, var(--color-main-text));
	font-size: 13px;
}

.cn-links-form__sections {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.cn-links-form__section {
	display: flex;
	flex-direction: column;
	gap: 8px;
	padding: 12px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius, 4px);
	background-color: var(--color-background-hover);
}

.cn-links-form__section-header {
	display: flex;
	gap: 8px;
	align-items: center;
}

.cn-links-form__section-title {
	flex: 1;
	font-weight: 600;
	font-size: 14px;
	padding: 6px 10px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius);
	background-color: var(--color-main-background);
	color: var(--color-main-text);
}

.cn-links-form__section-actions {
	display: flex;
	gap: 4px;
}

.cn-links-form__links {
	display: flex;
	flex-direction: column;
	gap: 6px;
	padding-left: 8px;
}

.cn-links-form__link-row {
	display: flex;
	gap: 6px;
	align-items: center;
	flex-wrap: wrap;
}

.cn-links-form__url {
	flex: 1;
	min-width: 80px;
}

.cn-links-form__input {
	flex: 1;
	min-width: 80px;
	padding: 6px 10px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius);
	background-color: var(--color-main-background);
	color: var(--color-main-text);
	font-size: 13px;
}

.cn-links-form__link-row--invalid .cn-links-form__input {
	border-color: var(--color-element-error, var(--color-error));
}

.cn-links-form__btn {
	padding: 4px 10px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius);
	background-color: var(--color-main-background);
	color: var(--color-main-text);
	cursor: pointer;
	font-size: 13px;
}

.cn-links-form__btn--small {
	padding: 2px 6px;
	font-size: 12px;
}

.cn-links-form__btn--ghost {
	border-style: dashed;
	background-color: transparent;
	align-self: flex-start;
}

.cn-links-form__btn--danger {
	border-color: var(--color-element-error, var(--color-error));
	color: var(--color-error-text, var(--color-error));
}

.cn-links-form__btn:disabled {
	opacity: 0.4;
	cursor: not-allowed;
}

.cn-links-form__options {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
	gap: 12px;
	padding-top: 12px;
	border-top: 1px solid var(--color-border);
}

.cn-links-form__option {
	display: flex;
	flex-direction: column;
	gap: 4px;
	font-size: 13px;
}

.cn-links-form__error {
	margin: 0;
	color: var(--color-error-text, var(--color-error));
	font-size: 13px;
}
</style>
