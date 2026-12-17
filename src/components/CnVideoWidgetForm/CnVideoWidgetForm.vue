<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div class="cn-video-form">
		<NcTextField
			:modelValue="videoUrl"
			:label="t('nextcloud-vue', 'Video URL')"
			placeholder="https://www.youtube.com/watch?v=..."
			required
			@update:modelValue="onUrlInput" />

		<!-- A video in Nextcloud Files is chosen, not typed as a file id (#3251). -->
		<div class="cn-video-form__files">
			<NcButton data-testid="cn-video-form-choose-file" @click="chooseFile">
				{{ t('nextcloud-vue', 'Choose a video from Files') }}
			</NcButton>
			<span v-if="pickedName" class="cn-video-form__hint">{{ pickedName }}</span>
		</div>
		<div v-if="pickError" class="cn-video-form__error" role="alert">
			{{ pickError }}
		</div>

		<div v-if="urlError && hasUrl" class="cn-video-form__error" role="alert">
			{{ urlError }}
		</div>
		<div v-else-if="detectedSource" class="cn-video-form__hint">
			{{ detectedSourceLabel }}
		</div>
		<div v-else-if="hasUrl" class="cn-video-form__error" role="alert">
			{{ t('nextcloud-vue', 'Invalid video URL or domain not allowed.') }}
		</div>

		<NcSelect
			:modelValue="aspectRatio"
			:options="aspectRatioOptions"
			:inputLabel="t('nextcloud-vue', 'Aspect ratio')"
			:reduce="(option) => option.value"
			label="label"
			:clearable="false"
			@update:modelValue="updateField('aspectRatio', $event)" />

		<NcCheckboxRadioSwitch
			:modelValue="autoplay"
			@update:modelValue="onAutoplayToggle">
			{{ t('nextcloud-vue', 'Autoplay') }}
		</NcCheckboxRadioSwitch>
		<div v-if="autoplay" class="cn-video-form__hint">
			{{ t('nextcloud-vue', 'Autoplay requires muting') }}
		</div>

		<NcCheckboxRadioSwitch
			:modelValue="muted"
			:disabled="autoplay"
			@update:modelValue="updateField('muted', $event)">
			{{ t('nextcloud-vue', 'Muted') }}
		</NcCheckboxRadioSwitch>

		<NcCheckboxRadioSwitch
			:modelValue="loop"
			@update:modelValue="updateField('loop', $event)">
			{{ t('nextcloud-vue', 'Loop') }}
		</NcCheckboxRadioSwitch>

		<NcCheckboxRadioSwitch
			:modelValue="controls"
			@update:modelValue="updateField('controls', $event)">
			{{ t('nextcloud-vue', 'Show controls') }}
		</NcCheckboxRadioSwitch>

		<NcTextField
			:modelValue="posterUrl"
			:label="t('nextcloud-vue', 'Poster image URL (optional)')"
			placeholder="https://example.com/poster.jpg"
			@update:modelValue="updateField('posterUrl', $event)" />
	</div>
</template>

<script>
import { FilePickerClosed, getFilePickerBuilder } from '@nextcloud/dialogs'
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcCheckboxRadioSwitch, NcSelect, NcTextField } from '@nextcloud/vue'
import { detectVideoSource, isSameFilesLink, ncFileIdFromUrl, normalizeEmbedUrl } from '../CnVideoWidget/videoUrlParser.js'

/** The kinds of file the picker offers. */
const VIDEO_MIME_TYPES = ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime', 'video/x-matroska']

const VALID_ASPECT_RATIOS = ['16:9', '4:3', '1:1', '9:16']

const DEFAULT_CONTENT = Object.freeze({
	sourceType: null,
	videoUrl: '',
	fileId: null,
	autoplay: false,
	muted: true,
	loop: false,
	controls: true,
	aspectRatio: '16:9',
	posterUrl: '',
})

/**
 * CnVideoWidgetForm — sub-form mounted inside the add-widget modal when the
 * user is creating or editing a `video` placement.
 *
 * Detects the platform (YouTube, Vimeo, PeerTube, Nextcloud Files) from the
 * URL and pre-computes the canonical embed URL. `validate()` returns errors
 * when the URL is empty or does not parse to a known source.
 *
 * @spec openspec/specs/cn-widget-library/spec.md
 */
export default {
	name: 'CnVideoWidgetForm',

	components: {
		NcButton,
		NcTextField,
		NcSelect,
		NcCheckboxRadioSwitch,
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

		/**
		 * An error the host found for the current URL (its server-side parse,
		 * say). Shown under the URL field in place of the form's own message,
		 * and returned by `validate()`, so the dialog cannot save. Empty when
		 * the host has no objection.
		 */
		urlError: {
			type: String,
			default: '',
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
		const initial = (this.editingWidget && this.editingWidget.content) || this.value || {}
		return {
			videoUrl: typeof initial.videoUrl === 'string' ? initial.videoUrl : DEFAULT_CONTENT.videoUrl,
			sourceType: typeof initial.sourceType === 'string' ? initial.sourceType : DEFAULT_CONTENT.sourceType,
			fileId: typeof initial.fileId === 'number' ? initial.fileId : (ncFileIdFromUrl(initial.videoUrl) ?? DEFAULT_CONTENT.fileId),
			/** The Files link and id the form opened with; only that link keeps an id it does not name. */
			stored: { videoUrl: initial.videoUrl, fileId: initial.fileId },
			/** The name of the video just chosen in Files, shown beside the button. */
			pickedName: '',
			/** Why the file picker could not open, '' when it could. */
			pickError: '',
			autoplay: typeof initial.autoplay === 'boolean' ? initial.autoplay : DEFAULT_CONTENT.autoplay,
			muted: typeof initial.muted === 'boolean' ? initial.muted : DEFAULT_CONTENT.muted,
			loop: typeof initial.loop === 'boolean' ? initial.loop : DEFAULT_CONTENT.loop,
			controls: typeof initial.controls === 'boolean' ? initial.controls : DEFAULT_CONTENT.controls,
			aspectRatio: VALID_ASPECT_RATIOS.includes(initial.aspectRatio)
				? initial.aspectRatio
				: DEFAULT_CONTENT.aspectRatio,

			posterUrl: typeof initial.posterUrl === 'string' ? initial.posterUrl : DEFAULT_CONTENT.posterUrl,
		}
	},

	computed: {
		/**
		 * Whether a non-empty URL has been entered.
		 *
		 * @return {boolean} true when `videoUrl` is non-empty.
		 */
		hasUrl() {
			return typeof this.videoUrl === 'string' && this.videoUrl.trim() !== ''
		},

		/**
		 * The detected source type for the current URL.
		 *
		 * @return {string|null} the detected source, or `null`.
		 */
		detectedSource() {
			if (!this.hasUrl) {
				return null
			}
			return detectVideoSource(this.videoUrl)
		},

		/**
		 * The localised "Detected: X" hint label.
		 *
		 * @return {string} the detection hint.
		 */
		detectedSourceLabel() {
			switch (this.detectedSource) {
				case 'youtube':
					return t('nextcloud-vue', 'Detected: YouTube')
				case 'vimeo':
					return t('nextcloud-vue', 'Detected: Vimeo')
				case 'peertube':
					return t('nextcloud-vue', 'Detected: PeerTube')
				case 'nc-file':
					return t('nextcloud-vue', 'Detected: Nextcloud file')
				default:
					return ''
			}
		},

		/**
		 * The aspect-ratio dropdown options.
		 *
		 * @return {Array<{value: string, label: string}>} the options.
		 */
		aspectRatioOptions() {
			return [
				{ value: '16:9', label: '16:9' },
				{ value: '4:3', label: '4:3' },
				{ value: '1:1', label: '1:1' },
				{ value: '9:16', label: '9:16' },
			]
		},

		/**
		 * The assembled `content` payload emitted to the parent.
		 *
		 * @return {object} the content blob.
		 */
		assembledContent() {
			return {
				sourceType: this.sourceType,
				videoUrl: this.normalizedVideoUrl,
				fileId: this.fileId,
				autoplay: this.autoplay,
				// Autoplay forces muted.
				muted: this.autoplay ? true : this.muted,
				loop: this.loop,
				controls: this.controls,
				aspectRatio: this.aspectRatio,
				posterUrl: this.posterUrl,
			}
		},

		/**
		 * The canonical embed URL emitted upward (raw for nc-file inputs).
		 *
		 * @return {string} the embed URL.
		 */
		normalizedVideoUrl() {
			if (!this.detectedSource || this.detectedSource === 'nc-file') {
				return this.videoUrl
			}
			return normalizeEmbedUrl(this.videoUrl, this.detectedSource) || this.videoUrl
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
		 * URL change handler — drives source-type detection and emits.
		 *
		 * @param {string} value the new URL.
		 * @return {void}
		 */
		onUrlInput(value) {
			this.videoUrl = value
			const detected = detectVideoSource(value)
			this.sourceType = detected
			this.fileId = detected === 'nc-file' ? (ncFileIdFromUrl(value) ?? this.storedFileIdFor(value)) : null
			this.pickedName = ''
			this.$emit('update:content', this.assembledContent)
		},

		/**
		 * The stored file id, when the URL is still the stored Files link and
		 * that link never named a file itself. Any other link without an id
		 * names no file, so the form asks for one (#3251).
		 *
		 * @param {string} url the URL in the field.
		 * @return {number|null} the stored file id, or `null`.
		 *
		 * @spec openspec/specs/cn-widget-library/spec.md
		 */
		storedFileIdFor(url) {
			const { videoUrl, fileId } = this.stored
			if (typeof fileId !== 'number' || ncFileIdFromUrl(videoUrl) !== null) {
				return null
			}
			return isSameFilesLink(url, videoUrl) ? fileId : null
		},

		/**
		 * Open the Nextcloud file picker on videos; the chosen one becomes the
		 * widget's video (#3251). Closing the picker changes nothing.
		 *
		 * @return {Promise<void>}
		 */
		async chooseFile() {
			this.pickError = ''
			try {
				const nodes = await getFilePickerBuilder(t('nextcloud-vue', 'Choose a video'))
					.setMultiSelect(false)
					.allowDirectories(false)
					.setMimeTypeFilter(VIDEO_MIME_TYPES)
					.addButton({ label: t('nextcloud-vue', 'Choose'), type: 'primary', callback: () => {} })
					.build()
					.pickNodes()
				const node = Array.isArray(nodes) ? nodes[0] : nodes
				if (!node || node.fileid === undefined || node.fileid === null) {
					return
				}
				this.pickFile(node)
			} catch (e) {
				if (e instanceof FilePickerClosed) {
					return
				}
				this.pickError = t('nextcloud-vue', 'The file picker could not be opened.')
			}
		},

		/**
		 * Use a picked Files node: its id and its `/f/<id>` link as the video.
		 *
		 * @param {{fileid: number, basename?: string, path?: string}} node The picked node.
		 * @return {void}
		 */
		pickFile(node) {
			const id = Number(node.fileid)
			this.fileId = Number.isFinite(id) ? id : null
			this.videoUrl = `/f/${node.fileid}`
			this.sourceType = 'nc-file'
			this.pickedName = node.basename || (typeof node.path === 'string' ? node.path.split('/').pop() : '')
			this.$emit('update:content', this.assembledContent)
		},

		/**
		 * Autoplay toggle handler — coerces muted=true while autoplay is on.
		 *
		 * @param {boolean} checked the autoplay checkbox value.
		 * @return {void}
		 */
		onAutoplayToggle(checked) {
			this.autoplay = checked
			if (checked) {
				this.muted = true
			}
			this.$emit('update:content', this.assembledContent)
		},

		/**
		 * Validate the form. Requires a URL plus a recognised source.
		 *
		 * @return {string[]} the validation errors (empty when valid).
		 */
		validate() {
			const errors = []
			if (!this.hasUrl) {
				errors.push(t('nextcloud-vue', 'Video URL is required'))
				return errors
			}
			if (this.urlError) {
				errors.push(this.urlError)
				return errors
			}
			if (this.detectedSource === null) {
				errors.push(t('nextcloud-vue', 'Invalid video URL or domain not allowed.'))
				return errors
			}
			if (this.detectedSource === 'nc-file' && this.fileId === null) {
				errors.push(t('nextcloud-vue', 'This Files link names no file. Paste the link of the video itself, or choose it from Files.'))
			}
			return errors
		},
	},
}
</script>

<style scoped>
.cn-video-form__files {
	display: flex;
	align-items: center;
	gap: 12px;
	flex-wrap: wrap;
}

.cn-video-form {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.cn-video-form__hint {
	font-size: 12px;
	color: var(--color-text-maxcontrast);
}

.cn-video-form__error {
	color: var(--color-error-text, var(--color-error));
	font-size: 13px;
}
</style>
