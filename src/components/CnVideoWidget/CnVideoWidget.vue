<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div
		class="cn-video-widget"
		:style="wrapperStyle">
		<div
			v-if="preview"
			class="cn-video-widget__media cn-video-widget__still"
			:style="mediaStyle">
			<PlayCircleIcon :size="48" :fillColor="placeholderColor" />
			<span v-if="sampleTitle" class="cn-video-widget__still-title">{{ sampleTitle }}</span>
		</div>
		<div v-else-if="!hasSource" class="cn-video-widget__placeholder">
			<VideoIcon :size="48" :fillColor="placeholderColor" />
			<span class="cn-video-widget__placeholder-label">{{ t('nextcloud-vue', 'No video URL configured') }}</span>
			<span class="cn-video-widget__placeholder-help">{{ t('nextcloud-vue', 'Edit the widget to add a video') }}</span>
			<button
				v-if="canEdit"
				type="button"
				class="cn-video-widget__configure"
				@click="$emit('edit')">
				{{ t('nextcloud-vue', 'Configure now') }}
			</button>
		</div>
		<div v-else-if="hasError" class="cn-video-widget__placeholder">
			<VideoIcon :size="48" :fillColor="placeholderColor" />
			<span class="cn-video-widget__placeholder-label">{{ errorMessage }}</span>
		</div>
		<div
			v-else
			class="cn-video-widget__media"
			:style="mediaStyle">
			<iframe
				v-if="isIframeSource"
				class="cn-video-widget__iframe"
				:src="embedUrl"
				sandbox="allow-scripts allow-same-origin allow-presentation"
				referrerpolicy="strict-origin-when-cross-origin"
				allowfullscreen
				frameborder="0" />
			<video
				v-else-if="isFileSource"
				class="cn-video-widget__video"
				:src="fileStreamingUrl"
				:poster="posterUrl && !posterFailed ? posterUrl : null"
				:autoplay="effectiveAutoplay"
				:muted="effectiveMuted"
				:loop="loop"
				:controls="controls"
				@play="playing = true"
				@error="onVideoError" />
			<span
				v-if="showPosterFallback"
				class="cn-video-widget__poster-fallback"
				aria-hidden="true">
				<VideoIcon :size="48" :fillColor="placeholderColor" />
			</span>
		</div>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import PlayCircleIcon from 'vue-material-design-icons/PlayCircle.vue'
import VideoIcon from 'vue-material-design-icons/Video.vue'

const VALID_SOURCE_TYPES = ['youtube', 'vimeo', 'peertube', 'nc-file']
const VALID_ASPECT_RATIOS = ['16:9', '4:3', '1:1', '9:16']
const DEFAULT_ASPECT_RATIO = '16:9'

/**
 * CnVideoWidget renders an embedded video inside a dashboard cell. It
 * dispatches on `content.sourceType` to one of three render branches:
 *
 *   - `youtube` / `vimeo` / `peertube` → sandboxed `<iframe>` whose `src` is
 *     the canonical embed URL stored in `content.videoUrl`.
 *   - `nc-file` → HTML5 `<video>` whose `src` is `content.fileStreamingUrl`
 *     (resolved upstream).
 *   - anything else / missing source / render error → a centered placeholder.
 *
 * Autoplay forces muted=true because browsers block autoplay of unmuted media.
 * Aspect ratio uses the CSS `aspect-ratio` property; `16:9`, `4:3`, `1:1`, and
 * `9:16` are supported and unknown values fall back to `16:9`.
 *
 * The iframe sets `referrerpolicy="strict-origin-when-cross-origin"` because
 * Nextcloud's own default security headers send `Referrer-Policy: no-referrer`
 * — without an explicit override the iframe inherits that and YouTube's
 * player rejects the request with "Error 153: Video player configuration
 * error" (it requires a referrer to validate the embed).
 *
 * @spec openspec/specs/cn-widget-library/spec.md
 */
export default {
	name: 'CnVideoWidget',

	components: {
		PlayCircleIcon,
		VideoIcon,
	},

	props: {
		/**
		 * Persisted content blob `{sourceType, videoUrl, fileId,
		 * fileStreamingUrl, autoplay, muted, loop, controls, aspectRatio,
		 * posterUrl, error}`. `videoUrl` is the canonical embed URL;
		 * `error` (when set) triggers the error placeholder.
		 *
		 * @type {object}
		 */
		content: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Whether the viewer may edit this placement (the host's edit mode).
		 * The empty state then offers "Configure now", which emits `edit`.
		 *
		 * @type {boolean}
		 */
		canEdit: {
			type: Boolean,
			default: false,
		},

		/**
		 * A miniature in a widget picker: draws a still frame with
		 * `content.sampleTitle` and loads no embed or file.
		 *
		 * @type {boolean}
		 */
		preview: {
			type: Boolean,
			default: false,
		},

		/* eslint-disable vue/no-unused-properties -- part of the widget contract: CnContainerChild and the dashboard pages bind :placement on every widget, so declaring it keeps it out of $attrs */
		/** The placement record (reserved — kept to match the renderer contract). */
		placement: {
			type: Object,
			default: null,
		},
		/* eslint-enable vue/no-unused-properties */
	},

	emits: [
		/**
		 * "Configure now" was chosen in the empty state, so the host can open
		 * the widget settings.
		 *
		 * @event edit
		 */
		'edit',
	],

	data() {
		return {
			// Set when the HTML5 <video> fires an error so subsequent renders
			// show the error placeholder rather than a broken element.
			videoLoadFailed: false,
			// The widget's own size, so a portrait ratio in a landscape cell
			// is fitted by its height instead of overflowing it.
			box: { width: 0, height: 0 },
			// Set when `posterUrl` does not load; a video icon then stands in
			// for the poster until the video plays.
			posterFailed: false,
			playing: false,
		}
	},

	computed: {
		/**
		 * The validated source type, or `null` when unrecognised.
		 *
		 * @return {string|null} one of the supported source types.
		 */
		sourceType() {
			const raw = this.content && this.content.sourceType
			return VALID_SOURCE_TYPES.includes(raw) ? raw : null
		},

		/**
		 * The canonical embed URL string.
		 *
		 * @return {string} the embed URL, or `''`.
		 */
		videoUrl() {
			const value = this.content && this.content.videoUrl
			return typeof value === 'string' ? value : ''
		},

		/**
		 * The resolved streaming URL for `nc-file` sources.
		 *
		 * @return {string} the streaming URL, or `''`.
		 */
		fileStreamingUrl() {
			const value = this.content && this.content.fileStreamingUrl
			return typeof value === 'string' ? value : ''
		},

		/**
		 * The Nextcloud file id for `nc-file` sources.
		 *
		 * @return {number|null} the file id, or `null`.
		 */
		fileId() {
			const value = this.content && this.content.fileId
			return typeof value === 'number' && Number.isFinite(value) ? value : null
		},

		/**
		 * Whether autoplay is requested.
		 *
		 * @return {boolean} the autoplay flag.
		 */
		autoplay() {
			return Boolean(this.content && this.content.autoplay)
		},

		/**
		 * Whether the video is muted (defaults to true).
		 *
		 * @return {boolean} the muted flag.
		 */
		muted() {
			if (this.content && typeof this.content.muted === 'boolean') {
				return this.content.muted
			}
			return true
		},

		/**
		 * Whether the video loops.
		 *
		 * @return {boolean} the loop flag.
		 */
		loop() {
			return Boolean(this.content && this.content.loop)
		},

		/**
		 * Whether native controls are shown (defaults to true).
		 *
		 * @return {boolean} the controls flag.
		 */
		controls() {
			if (this.content && typeof this.content.controls === 'boolean') {
				return this.content.controls
			}
			return true
		},

		/**
		 * The validated aspect ratio (defaults to `16:9`).
		 *
		 * @return {string} one of the supported aspect ratios.
		 */
		aspectRatio() {
			const raw = this.content && this.content.aspectRatio
			if (typeof raw === 'string' && VALID_ASPECT_RATIOS.includes(raw)) {
				return raw
			}
			return DEFAULT_ASPECT_RATIO
		},

		/**
		 * The poster image URL for HTML5 video.
		 *
		 * @return {string} the poster URL, or `''`.
		 */
		posterUrl() {
			const value = this.content && this.content.posterUrl
			return typeof value === 'string' && value.trim() !== '' ? value : ''
		},

		/**
		 * Effective muted value — autoplay forces muted=true (browsers block
		 * autoplay of unmuted media).
		 *
		 * @return {boolean} the muted value passed to the media element.
		 */
		effectiveMuted() {
			return this.autoplay ? true : this.muted
		},

		/**
		 * Effective autoplay value — never autoplay when no source resolved.
		 *
		 * @return {boolean} the autoplay value passed to the media element.
		 */
		effectiveAutoplay() {
			return this.autoplay && this.hasSource
		},

		/**
		 * Whether a usable source is configured.
		 *
		 * @return {boolean} true when the widget has something to render.
		 */
		hasSource() {
			if (this.sourceType === null) {
				return false
			}
			if (this.sourceType === 'nc-file') {
				return this.fileId !== null
			}
			return this.videoUrl.trim() !== ''
		},

		/**
		 * Whether the current source renders in an iframe.
		 *
		 * @return {boolean} true for youtube/vimeo/peertube.
		 */
		isIframeSource() {
			return ['youtube', 'vimeo', 'peertube'].includes(this.sourceType)
		},

		/**
		 * Whether the current source renders in an HTML5 video element.
		 *
		 * @return {boolean} true for nc-file.
		 */
		isFileSource() {
			return this.sourceType === 'nc-file'
		},

		/**
		 * Whether the widget is in an error state.
		 *
		 * @return {boolean} true when an error placeholder should show.
		 */
		hasError() {
			if (this.content && typeof this.content.error === 'string' && this.content.error.trim() !== '') {
				return true
			}
			if (this.isFileSource && this.fileId !== null && this.fileStreamingUrl === '') {
				return true
			}
			return this.videoLoadFailed
		},

		/**
		 * The localised error message for the error placeholder.
		 *
		 * @return {string} the error message.
		 */
		errorMessage() {
			const raw = this.content && this.content.error
			if (typeof raw === 'string' && raw.trim() !== '') {
				return raw
			}
			if (this.isFileSource && this.fileId !== null && this.fileStreamingUrl === '') {
				return t('nextcloud-vue', 'Video not accessible')
			}
			if (this.videoLoadFailed) {
				return t('nextcloud-vue', 'Video failed to load')
			}
			return t('nextcloud-vue', 'Invalid video URL or domain not allowed.')
		},

		/**
		 * The iframe `src` with playback query params appended.
		 *
		 * @return {string} the iframe URL, or `''`.
		 */
		embedUrl() {
			if (!this.isIframeSource || this.videoUrl === '') {
				return ''
			}
			const params = []
			if (this.autoplay) {
				params.push('autoplay=1')
				params.push('mute=1')
			} else if (this.muted) {
				params.push('mute=1')
			}
			if (this.loop) {
				params.push('loop=1')
				// YouTube loops a single video only as a one-item playlist.
				const id = this.sourceType === 'youtube' ? this.youtubeVideoId : ''
				if (id) {
					params.push(`playlist=${encodeURIComponent(id)}`)
				}
			}
			if (params.length === 0) {
				return this.videoUrl
			}
			const separator = this.videoUrl.includes('?') ? '&' : '?'
			return this.videoUrl + separator + params.join('&')
		},

		/**
		 * The video id in a canonical YouTube embed URL (`/embed/<id>`).
		 *
		 * @return {string} the id, or `''`.
		 */
		youtubeVideoId() {
			const match = this.videoUrl.match(/\/embed\/([^/?#&]+)/)
			return match ? decodeURIComponent(match[1]) : ''
		},

		/**
		 * The caption a miniature draws on its still frame.
		 *
		 * @return {string} `content.sampleTitle`, or `''`.
		 */
		sampleTitle() {
			const value = this.content && this.content.sampleTitle
			return typeof value === 'string' ? value : ''
		},

		/**
		 * The placeholder icon colour (a theme variable).
		 *
		 * @return {string} the CSS colour.
		 */
		placeholderColor() {
			return 'var(--color-text-maxcontrast)'
		},

		/**
		 * Inline style for the widget wrapper.
		 *
		 * @return {object} the wrapper style.
		 */
		wrapperStyle() {
			return {
				width: '100%',
				height: '100%',
				overflow: 'hidden',
				position: 'relative',
				display: 'flex',
				'align-items': 'center',
				'justify-content': 'center',
			}
		},

		/**
		 * Whether a video icon stands in for a poster that did not load.
		 *
		 * @return {boolean} true while the poster is broken and nothing plays.
		 */
		showPosterFallback() {
			return this.isFileSource && this.posterFailed && !this.playing
		},

		/**
		 * Inline style for the media wrapper, enforcing the aspect ratio.
		 *
		 * @return {object} the media style.
		 */
		mediaStyle() {
			const [w, h] = this.aspectRatio.split(':')
			const ratio = Number(w) / Number(h)
			// A cell wider than the ratio fits the video by its height.
			const { width, height } = this.box
			const fitsByHeight = height > 0 && width / height > ratio
			return {
				width: fitsByHeight ? `${Math.floor(height * ratio)}px` : '100%',
				'max-width': '100%',
				'aspect-ratio': `${w} / ${h}`,
				display: 'flex',
				'align-items': 'center',
				'justify-content': 'center',
				background: 'var(--color-background-dark)',
			}
		},
	},

	watch: {
		posterUrl: {
			immediate: true,
			handler(url) {
				this.posterFailed = false
				this.probePoster(url)
			},
		},

		// Re-arm the failure flag when the source changes so a previously
		// failed file does not permanently lock the cell.
		fileStreamingUrl() {
			this.videoLoadFailed = false
		},

		videoUrl() {
			this.videoLoadFailed = false
		},
	},

	mounted() {
		if (typeof ResizeObserver === 'undefined') {
			return
		}
		this.resizeObserver = new ResizeObserver((entries) => {
			const rect = entries[0] && entries[0].contentRect
			if (rect) {
				this.box = { width: rect.width, height: rect.height }
			}
		})
		this.resizeObserver.observe(this.$el)
	},

	beforeUnmount() {
		if (this.resizeObserver) {
			this.resizeObserver.disconnect()
		}
	},

	methods: {
		/**
		 * HTML5 `<video>` error handler — swaps to the error placeholder. The
		 * event is swallowed so no exception bubbles into the grid layer.
		 *
		 * @return {void}
		 */
		onVideoError() {
			this.videoLoadFailed = true
		},

		/**
		 * Load the poster image on its own, since `<video>` reports no error
		 * for a broken poster; a failure sets `posterFailed`.
		 *
		 * @param {string} url the poster URL.
		 * @return {void}
		 */
		probePoster(url) {
			if (!url || typeof Image === 'undefined') {
				return
			}
			const probe = new Image()
			probe.onerror = () => {
				if (this.posterUrl === url) {
					this.posterFailed = true
				}
			}
			probe.src = url
		},
	},
}
</script>

<style scoped>
.cn-video-widget {
	width: 100%;
	height: 100%;
	overflow: hidden;
}

.cn-video-widget__media {
	position: relative;
}

.cn-video-widget__still {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 4px;
	background: var(--color-background-dark);
	border-radius: var(--border-radius);
}

.cn-video-widget__still-title {
	color: var(--color-text-maxcontrast);
	font-size: 0.85em;
	text-align: center;
}

.cn-video-widget__poster-fallback {
	position: absolute;
	inset: 0;
	display: flex;
	align-items: center;
	justify-content: center;
	pointer-events: none;
}

.cn-video-widget__iframe,
.cn-video-widget__video {
	width: 100%;
	height: 100%;
	border: 0;
	display: block;
	background: var(--color-background-dark);
}

.cn-video-widget__placeholder {
	width: 100%;
	height: 100%;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 8px;
	color: var(--color-text-maxcontrast);
	padding: 16px;
	text-align: center;
}

.cn-video-widget__placeholder-label {
	font-size: 13px;
}

.cn-video-widget__placeholder-help {
	font-size: 12px;
}

.cn-video-widget__configure {
	padding: 4px 12px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius);
	background: transparent;
	color: var(--color-main-text);
	cursor: pointer;
}
</style>
