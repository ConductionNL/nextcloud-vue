<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<div
		class="cn-note-composer"
		:class="{ 'cn-note-composer--dragging': dragging }"
		data-testid="cn-note-composer"
		@dragover.prevent="dragging = canUpload"
		@dragleave="dragging = false"
		@drop.prevent="onDrop">
		<!-- A template offered by `templateSource`; it fills an empty note only. -->
		<CnTemplateSelect
			v-if="templateUrl"
			class="cn-note-composer__template"
			:url="templateUrl"
			:params="templateParams"
			:mapOption="contentTemplateOption"
			:inputLabel="templateSource.label || t('nextcloud-vue', 'Start from a template')"
			:placeholder="templateSource.placeholder || ''"
			data-testid="cn-note-composer-template"
			@apply="applyTemplate" />
		<!-- The Text app's editor, when Text is on the page (`textEditor`). -->
		<div v-if="textMode"
			ref="textHost"
			class="cn-note-composer__input cn-note-composer__text"
			data-testid="cn-note-composer-text"
			@keydown.enter.ctrl.prevent="$emit('submit')"
			@keydown.enter.meta.prevent="$emit('submit')" />
		<component
			:is="richEditor"
			v-else-if="richEditor"
			class="cn-note-composer__input"
			:modelValue="modelValue"
			:autoComplete="fetchMentionSuggestions"
			:placeholder="placeholder"
			multiline
			@update:modelValue="$emit('update:modelValue', $event)"
			@paste="onPaste"
			@keydown.enter.ctrl.prevent="$emit('submit')"
			@keydown.enter.meta.prevent="$emit('submit')" />
		<div v-else
			class="cn-note-composer__input cn-note-composer__input--loading"
			aria-busy="true"
			data-testid="cn-note-composer-loading" />
		<p v-if="uploading"
			class="cn-note-composer__status"
			role="status"
			data-testid="cn-note-composer-uploading">
			{{ t('nextcloud-vue', 'Uploading image…') }}
		</p>
		<p v-if="error"
			class="cn-note-composer__error"
			role="alert"
			data-testid="cn-note-composer-error">
			{{ error }}
		</p>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { markRaw } from 'vue'
import { contentTemplateOption, noteAfterTemplate, templateSourceParams } from '../../utils/contentTemplate.js'
import { discardResponseBody } from '../../utils/discardResponseBody.js'
import { buildHeaders, prefixUrl } from '../../utils/index.js'
import { lazyComponent } from '../../utils/lazyComponent.js'
import { imageMarkdown, isRecordFileUrl } from '../../utils/noteBody.js'
import { fromTextMentions, textEditorFactory, toTextMentions } from '../../utils/noteTextEditor.js'
import { searchNextcloudGroups, searchNextcloudUsers } from '../../utils/userAutocomplete.js'

// Loaded only when a template source is set, so a plain composer carries no select.
const CnTemplateSelect = lazyComponent(() => import('../CnTemplateSelect/CnTemplateSelect.vue'), 'CnTemplateSelect')

/**
 * CnNoteComposer — the shared input for writing a note: `@` suggestions for
 * users AND groups, and pasted or dropped images.
 *
 * A group is offered beside users and stored as `@"group/<gid>"`. An image
 * (`image/*` only) pasted or dropped into the box is uploaded to the record's
 * files (`POST .../{id}/filesMultipart`) and its markdown, `![name](url)`, is
 * added to the note. Without a record (no `register`, `schema` and `objectId`)
 * images are not taken and paste does nothing new. Used by `CnNotesTab` and
 * `CnNotesCard`.
 *
 * When the Text app is on the page (`OCA.Text`), the note is written in Text's
 * own editor (headings, lists, emphasis, as Markdown), and the plain box is the
 * fallback without it. `@` suggestions stay users and groups and are still
 * stored as `@"<id>"`. Set `textEditor` to false to keep the plain box.
 *
 * With `templateSource` (`{ url, params?, label?, placeholder? }`) a template
 * select sits above the box: the app's templates for notes, read from `url`
 * with `params` (`@objectId` is the record's id). A picked template fills the
 * note only while it is empty; the select hides itself when there are none.
 *
 * Example:
 * ```vue
 * <CnNoteComposer v-model="text" register="crm" schema="lead" objectId="L1" @submit="save" />
 * ```
 */
export default {
	name: 'CnNoteComposer',

	components: { CnTemplateSelect },

	props: {
		/** The note text (v-model). */
		modelValue: {
			type: String,
			default: '',
		},

		/** Placeholder shown while the box is empty. */
		placeholder: {
			type: String,
			default: () => t('nextcloud-vue', 'Write a note…'),
		},

		/** Accessible name of the note box; not shown. */
		label: {
			type: String,
			default: () => t('nextcloud-vue', 'Note'),
		},

		/** Register slug of the record the note belongs to, for image upload. */
		register: {
			type: String,
			default: '',
		},

		/** Schema slug of the record. */
		schema: {
			type: String,
			default: '',
		},

		/** Id of the record. */
		objectId: {
			type: String,
			default: '',
		},

		/** Base URL of the OpenRegister API. */
		apiBase: {
			type: String,
			default: '/apps/openregister/api',
		},

		/**
		 * Where note templates come from: `{ url, params?, label?, placeholder? }`.
		 * `url` answers a list of `{ id, name, body }` (`results`, `items` or a bare
		 * array); `@objectId` in `params` is the record's id. Null offers none.
		 *
		 * @type {{url: string, params?: object, label?: string, placeholder?: string}|null}
		 */
		templateSource: {
			type: Object,
			default: null,
		},

		/**
		 * Write in the Text app's editor when Text is on the page; the plain
		 * box is used without it, or when this is false.
		 */
		textEditor: {
			type: Boolean,
			default: true,
		},
	},

	emits: [
		/** Emitted when the note text changes; payload is the new text (v-model). */
		'update:modelValue',
		/** Emitted when the user submits the note (button or Ctrl/Cmd+Enter). */
		'submit',
		/** Emitted when an image upload finishes; payload is the uploaded file. */
		'uploaded',
	],

	data() {
		return { uploading: false, error: '', dragging: false, richEditor: null, textMode: false, textEmitted: null }
	},

	computed: {
		/** @return {boolean} Whether an image can be taken: the record is known. */
		canUpload() {
			return !!(this.register && this.schema && this.objectId)
		},

		record() {
			return { apiBase: this.apiBase, register: this.register, schema: this.schema, objectId: this.objectId }
		},

		/** @return {string} The template list's url, '' when none is offered. */
		templateUrl() {
			return this.templateSource && typeof this.templateSource.url === 'string' ? this.templateSource.url : ''
		},

		/** @return {object} The template list's query, `@objectId` resolved. */
		templateParams() {
			return templateSourceParams(this.templateSource, this.objectId)
		},
	},

	watch: {
		label() {
			this.nameInput()
		},

		modelValue(value) {
			// A change from outside (cleared after submit, a template, an image) goes into Text's editor.
			if (this.textInstance && value !== this.textEmitted) {
				this.textEmitted = value
				this.textInstance.setContent(toTextMentions(value))
			}
		},
	},

	mounted() {
		this.loadEditor()
	},

	beforeUnmount() {
		if (this.textInstance) {
			this.textInstance.destroy()
			this.textInstance = null
		}
	},

	methods: {
		t,
		contentTemplateOption,

		/**
		 * Fill an empty note with the picked template's text.
		 *
		 * @param {object|null} option The picked template.
		 */
		applyTemplate(option) {
			const next = noteAfterTemplate(this.modelValue, option)
			if (next !== this.modelValue) {
				this.$emit('update:modelValue', next)
			}
		},

		/**
		 * Load the rich text box on demand. NcRichContenteditable brings
		 * tributejs and the whole emoji-mart data set (~850 kB minified), and
		 * the composer sits inside dashboard widgets that every app registers
		 * on boot (CnTimelineWidget, CnNotesCard), so a static import put
		 * that weight in every app's first bundle. It is fetched once the
		 * composer mounts, and the box is named as soon as it renders.
		 *
		 * @spec PERF-HANDOFF.md: nc-vue barrel eager bytes (helper-larpinq-1, 29 Nov 2026)
		 * @return {Promise<void>}
		 */
		async loadEditor() {
			if (this.textEditor && await this.mountTextEditor()) {
				return
			}
			const module = await import('@nextcloud/vue/components/NcRichContenteditable')
			this.richEditor = markRaw(module.default)
			await this.$nextTick()
			this.nameInput()
		},

		/**
		 * Mount the Text app's editor in the composer. Text's mentions are links
		 * (`mention://user/<id>`); they are stored as `@"<id>"` like the plain box's.
		 *
		 * @return {Promise<boolean>} Whether Text's editor is mounted.
		 */
		async mountTextEditor() {
			const create = textEditorFactory(typeof window !== 'undefined' ? window : null)
			if (!create) {
				return false
			}
			this.textMode = true
			await this.$nextTick()
			try {
				this.textEmitted = this.modelValue
				this.textInstance = await create({
					el: this.$refs.textHost,
					content: toTextMentions(this.modelValue),
					autofocus: false,
					onLoaded: () => this.nameInput(),
					onUpdate: ({ markdown }) => {
						const text = fromTextMentions(markdown)
						if (text !== this.textEmitted) {
							this.textEmitted = text
							this.$emit('update:modelValue', text)
						}
					},
					onMentionSearch: (query) => this.textMentionSuggestions(query),
				})
				return true
			} catch {
				// Text could not mount here; the plain box takes its place.
				this.textMode = false
				this.textInstance = null
				return false
			}
		},

		/**
		 * `@` suggestions in Text's shape: a map of id to name, users then groups.
		 *
		 * @param {string} query The partial name typed after `@`.
		 * @return {Promise<object>} Id to display name.
		 */
		textMentionSuggestions(query) {
			return new Promise((resolve) => {
				this.fetchMentionSuggestions(query, (suggestions) => {
					resolve(Object.fromEntries(suggestions.map((s) => [s.id, s.label])))
				})
			})
		},

		/**
		 * Name the contenteditable box. NcRichContenteditable only names it
		 * through its visible `label`, so the name is set on the element.
		 */
		nameInput() {
			const input = this.$el?.querySelector?.('[contenteditable]')
			if (input) {
				input.setAttribute('aria-label', this.label)
			}
		},

		/**
		 * `@` suggestions for NcRichContenteditable: users, then groups. A group's
		 * id carries the `group/` prefix so it is stored as `@"group/<gid>"`.
		 *
		 * @param {string} search The partial name typed after `@`.
		 * @param {(suggestions: Array<object>) => void} callback Receives the suggestions.
		 */
		async fetchMentionSuggestions(search, callback) {
			const [users, groups] = await Promise.all([
				searchNextcloudUsers(search, { includeCurrentUser: false }),
				searchNextcloudGroups(search),
			])
			callback([
				...users.map((user) => ({ id: user.id, label: user.label, subline: user.subline, icon: 'icon-user', source: 'users' })),
				...groups.map((group) => ({ id: `group/${group.id}`, label: group.label, subline: t('nextcloud-vue', 'Group'), icon: 'icon-group', source: 'groups' })),
			])
		},

		/**
		 * The image files in a clipboard or drop transfer.
		 *
		 * @param {DataTransfer|null} transfer The transfer.
		 * @return {File[]} Files whose type is `image/*`.
		 */
		imagesIn(transfer) {
			return [...((transfer && transfer.files) || [])].filter((file) => /^image\//.test(file.type || ''))
		},

		onPaste(event) {
			const images = this.canUpload ? this.imagesIn(event && event.clipboardData) : []
			if (images.length === 0) {
				return
			}
			if (event.preventDefault) {
				event.preventDefault()
			}
			this.uploadImages(images)
		},

		onDrop(event) {
			this.dragging = false
			const images = this.canUpload ? this.imagesIn(event.dataTransfer) : []
			if (images.length > 0) {
				this.uploadImages(images)
			}
		},

		/**
		 * Upload images to the record's files and add their markdown to the note.
		 *
		 * @param {File[]} files The images.
		 * @return {Promise<void>}
		 */
		async uploadImages(files) {
			this.uploading = true
			this.error = ''
			let text = this.modelValue
			try {
				for (const file of files) {
					const url = await this.uploadOne(file)
					text = `${text}${text === '' || text.endsWith('\n') ? '' : '\n'}${imageMarkdown(file.name || 'image', url)}`
					this.$emit('update:modelValue', text)
					/**
					 * @event uploaded Emitted after an image was uploaded to the record's files. Payload: the file name and the URL inserted.
					 * @type {{name: string, url: string}}
					 */
					this.$emit('uploaded', { name: file.name, url })
				}
			} catch {
				this.error = t('nextcloud-vue', 'The image could not be added.')
			} finally {
				this.uploading = false
			}
		},

		/**
		 * @param {File} file The image.
		 * @return {Promise<string>} The URL of the stored file, a file of this record.
		 */
		async uploadOne(file) {
			const base = `${this.apiBase}/objects/${this.register}/${this.schema}/${this.objectId}/files`
			const body = new FormData()
			body.append('files[]', file)
			const headers = buildHeaders()
			delete headers['Content-Type']
			const response = await fetch(prefixUrl(`${base}Multipart`), { method: 'POST', headers, body })
			if (!response.ok) {
				discardResponseBody(response)
				throw new Error(`upload failed (${response.status})`)
			}
			const data = await response.json()
			const stored = (data && ((Array.isArray(data.results) && data.results[0]) || (Array.isArray(data.files) && data.files[0]))) || data || {}
			const offered = stored.downloadUrl || stored.accessUrl || stored.url
			const url = typeof offered === 'string' && isRecordFileUrl(offered, this.record)
				? offered
				: prefixUrl(`${base}/${encodeURIComponent(stored.id)}/download`)
			if (stored.id === undefined && typeof offered !== 'string') {
				throw new Error('upload answered no file')
			}
			return url
		},
	},
}
</script>

<style scoped>
.cn-note-composer--dragging {
	outline: 2px dashed var(--color-primary-element);
	outline-offset: 2px;
}

.cn-note-composer__template {
	margin-bottom: 8px;
}

/* The Text app's editor: framed like the plain box. */
.cn-note-composer__text {
	min-height: calc(var(--default-clickable-area, 34px) * 2);
	border: 2px solid var(--color-border-maxcontrast);
	border-radius: var(--border-radius-large);
	overflow: hidden;
}

/* Holds the box's place while the rich text box loads, so nothing jumps. */
.cn-note-composer__input--loading {
	min-height: var(--default-clickable-area, 34px);
	border: 2px solid var(--color-border-maxcontrast);
	border-radius: var(--border-radius-large);
}

.cn-note-composer__status {
	margin: 4px 0 0;
	color: var(--color-text-maxcontrast);
}

.cn-note-composer__error {
	margin: 4px 0 0;
	color: var(--color-error-text);
}
</style>
