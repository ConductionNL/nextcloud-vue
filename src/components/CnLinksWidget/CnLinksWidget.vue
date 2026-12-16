<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div class="cn-links-widget" :class="layoutClass" :style="rootStyle">
		<CnWidgetEmptyState
			v-if="!hasVisibleSections"
			class="cn-links-widget__empty"
			:name="emptyStateText"
			:icon="emptyIcon"
			compact>
			<template v-if="isInEditMode" #action>
				<NcButton
					variant="secondary"
					data-testid="cn-links-widget-empty-add"
					@click="$emit('edit')">
					{{ t('nextcloud-vue', 'Add links') }}
				</NcButton>
			</template>
		</CnWidgetEmptyState>
		<template v-else>
			<section
				v-for="(section, sIdx) in visibleSections"
				:key="sIdx"
				class="cn-links-widget__section">
				<h3
					v-if="showSectionTitles && section.title"
					class="cn-links-widget__section-title">
					{{ section.title }}
				</h3>
				<div class="cn-links-widget__items">
					<a
						v-for="(link, lIdx) in section.links"
						:key="lIdx"
						class="cn-links-widget__link"
						:class="`cn-links-widget__link--${linkLayout}`"
						:href="safeHref(link.url)"
						:target="openInNewTab ? '_blank' : '_self'"
						:rel="relAttr(link.url)"
						:title="linkLayout === 'icon-only' ? link.label : null"
						@click="onLinkClick($event, link.url)">
						<span
							v-if="linkLayout !== 'text-card' && (linkLayout !== 'inline-no-icon' || resolveIconType(link.icon) !== null)"
							class="cn-links-widget__icon-wrap"
							:style="iconWrapStyle">
							<img
								v-if="resolveIconType(link.icon) === 'img'"
								:src="link.icon"
								:width="iconPx"
								:height="iconPx"
								:alt="link.label || ''">
							<CnWidgetIcon
								v-else
								:name="link.icon || ''"
								fallback="LinkVariant"
								:size="iconPx" />
						</span>
						<span v-if="linkLayout === 'card-row'" class="cn-links-widget__text">
							<span class="cn-links-widget__label">{{ link.label }}</span>
							<span class="cn-links-widget__description">{{ link.description || shortUrl(link.url) }}</span>
						</span>
						<template v-else-if="linkLayout === 'text-card'">
							<span class="cn-links-widget__text">
								<span class="cn-links-widget__label">{{ link.label }}</span>
								<span v-if="link.description" class="cn-links-widget__description">{{ link.description }}</span>
							</span>
							<span v-if="link.badge" class="cn-links-widget__badge">{{ link.badge }}</span>
							<svg
								class="cn-links-widget__chevron"
								width="18"
								height="18"
								viewBox="0 0 24 24"
								aria-hidden="true"><path d="M8.59,16.58L13.17,12L8.59,7.41L10,6L16,12L10,18L8.59,16.58Z" /></svg>
						</template>
						<span v-else-if="linkLayout !== 'icon-only'" class="cn-links-widget__label">
							{{ link.label }}
						</span>
						<span
							v-if="linkLayout === 'card' && showLinkDescriptions && link.description"
							class="cn-links-widget__description">
							{{ link.description }}
						</span>
					</a>
				</div>
			</section>
		</template>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton } from '@nextcloud/vue'
import LinkVariant from 'vue-material-design-icons/LinkVariant.vue'
import CnWidgetEmptyState from '../CnWidgetEmptyState/CnWidgetEmptyState.vue'
import CnWidgetIcon from '../CnWidgetGrid/CnWidgetIcon.vue'
import { stripTrailingSlashes } from '../../utils/trailingSlashes.js'
import { isSafeRelativePath } from '../../utils/widgetUrl.js'
import { isCustomIconUrl } from '../CnWidgetGrid/widgetIcons.js'

const VALID_LAYOUTS = Object.freeze(['card', 'card-row', 'text-card', 'tile', 'inline', 'icon-only'])
const VALID_SIZES = Object.freeze(['small', 'medium', 'large'])
const ICON_PX = Object.freeze({ small: 24, medium: 40, large: 64 })

/**
 * CnLinksWidget — multi-column grid of curated link cards organised into named
 * sections. Renders five layout modes (`card`, `card-row`, `text-card`,
 * `inline`, `icon-only`). `card-row` is a card with the icon in a tinted square
 * beside the label and one muted line under it: the description, else the
 * address. `text-card` is a plain card without icon: the label, the
 * description under it, an optional `badge` pill and a chevron.
 *
 * Empty sections are filtered at render time but retained in config. Icon
 * resolution: URL-shaped icons render as `<img>`, otherwise registry names
 * route through {@link CnWidgetIcon}, and an empty or unknown icon draws the
 * link glyph. The grid column count is clamped 1–8 (default 3). In a new tab,
 * external URLs use `rel="noopener noreferrer"` and internal ones
 * `rel="opener"`; edit-mode clicks are suppressed.
 *
 * @spec openspec/specs/cn-widget-library/spec.md
 */
export default {
	name: 'CnLinksWidget',

	components: {
		CnWidgetEmptyState,
		CnWidgetIcon,
		NcButton,
	},

	props: {
		/**
		 * Persisted widget content `{sections, columns, linkLayout, iconSize,
		 * openInNewTab, showSectionTitles, showLinkDescriptions}`.
		 *
		 * @type {object}
		 */
		content: {
			type: Object,
			default: () => ({}),
		},

		/** Whether the current user is an admin (pairs with `canEdit`). */
		isAdmin: {
			type: Boolean,
			default: false,
		},

		/** Whether the surrounding dashboard shell is in edit mode. */
		canEdit: {
			type: Boolean,
			default: false,
		},
	},

	emits: [
		/**
		 * Emitted when the empty state's Add links is clicked (edit mode only),
		 * so the host can open the widget's settings.
		 *
		 * @event edit
		 */
		'edit',
	],

	computed: {
		/**
		 * The empty state's icon.
		 *
		 * @return {object}
		 */
		emptyIcon() {
			return LinkVariant
		},

		/**
		 * The configured sections.
		 *
		 * @return {object[]} the sections array.
		 */
		sections() {
			const raw = this.content?.sections
			return Array.isArray(raw) ? raw : []
		},

		/**
		 * The grid column count, clamped to 1–8 (default 3).
		 *
		 * @return {number} the column count.
		 */
		columns() {
			const raw = Number(this.content?.columns)
			if (!Number.isFinite(raw)) {
				return 3
			}
			return Math.max(1, Math.min(8, Math.round(raw)))
		},

		/**
		 * The validated link layout (default `card`).
		 *
		 * @return {string} one of card/card-row/text-card/tile/inline/icon-only.
		 */
		linkLayout() {
			const declared = this.content?.linkLayout
			return VALID_LAYOUTS.includes(declared) ? declared : 'card'
		},

		/**
		 * The layout CSS modifier class.
		 *
		 * @return {string} the layout class.
		 */
		layoutClass() {
			return `cn-links-widget--${this.linkLayout}`
		},

		/**
		 * The validated icon size token (default `medium`).
		 *
		 * @return {string} one of small/medium/large.
		 */
		iconSize() {
			const declared = this.content?.iconSize
			return VALID_SIZES.includes(declared) ? declared : 'medium'
		},

		/**
		 * The pixel size for the current icon-size token.
		 *
		 * @return {number} the icon pixel size.
		 */
		iconPx() {
			return ICON_PX[this.iconSize]
		},

		/**
		 * Whether links open in a new tab (default true).
		 *
		 * @return {boolean} the openInNewTab flag.
		 */
		openInNewTab() {
			const value = this.content?.openInNewTab
			return value === undefined ? true : Boolean(value)
		},

		/**
		 * Whether section titles render (default true).
		 *
		 * @return {boolean} the showSectionTitles flag.
		 */
		showSectionTitles() {
			const value = this.content?.showSectionTitles
			return value === undefined ? true : Boolean(value)
		},

		/**
		 * Whether link descriptions render (default true).
		 *
		 * @return {boolean} the showLinkDescriptions flag.
		 */
		showLinkDescriptions() {
			const value = this.content?.showLinkDescriptions
			return value === undefined ? true : Boolean(value)
		},

		/**
		 * The sections that have at least one valid link (hidden when empty).
		 *
		 * @return {Array<{title: string, links: object[]}>} the visible sections.
		 */
		visibleSections() {
			return this.sections
				.filter((section) => Array.isArray(section?.links) && section.links.length > 0)
				.map((section) => ({
					title: typeof section.title === 'string' ? section.title : '',
					links: section.links.filter((l) => l && typeof l.url === 'string' && l.url !== ''),
				}))
				.filter((section) => section.links.length > 0)
		},

		/**
		 * Whether any visible sections exist.
		 *
		 * @return {boolean} true when there is something to render.
		 */
		hasVisibleSections() {
			return this.visibleSections.length > 0
		},

		/**
		 * Inline style exposing the column count as a CSS variable.
		 *
		 * @return {object} the root style.
		 */
		rootStyle() {
			return {
				'--cn-links-widget-cols': this.columns,
			}
		},

		/**
		 * Inline style for the icon wrapper.
		 *
		 * @return {object} the icon-wrap style.
		 */
		iconWrapStyle() {
			return {
				width: `${this.iconPx}px`,
				height: `${this.iconPx}px`,
			}
		},

		/**
		 * The localised empty-state text.
		 *
		 * @return {string} the empty-state message.
		 */
		emptyStateText() {
			return t('nextcloud-vue', 'No links yet')
		},

		/**
		 * Whether the widget is in edit mode (clicks suppressed).
		 *
		 * @return {boolean} true when admin + canEdit.
		 */
		isInEditMode() {
			return this.isAdmin === true && this.canEdit === true
		},
	},

	methods: {
		/**
		 * Icon resolution discriminator — `'img'` for URL icons, else `null`
		 * (template falls through to {@link CnWidgetIcon}).
		 *
		 * @param {string} icon the raw icon field.
		 * @return {string|null} `'img'` or `null`.
		 */
		resolveIconType(icon) {
			return isCustomIconUrl(icon) ? 'img' : null
		},

		/**
		 * A link's address as a short line: without the scheme, `www.` and a
		 * trailing slash (`https://www.example.nl/a/` reads `example.nl/a`).
		 *
		 * @param {string} url the raw URL.
		 * @return {string} the short address.
		 */
		shortUrl(url) {
			return typeof url === 'string'
				? stripTrailingSlashes(url.replace(/^[a-z]+:\/\//i, '').replace(/^www\./i, ''))
				: ''
		},

		/**
		 * Sanitise a link URL — only http(s) URLs and safe relative paths
		 * (root-relative, or one leading `../` step) reach the rendered
		 * `href`; everything else yields `'#'`.
		 *
		 * @param {string} url the raw URL.
		 * @return {string} the sanitised URL, or `'#'`.
		 */
		safeHref(url) {
			if (typeof url !== 'string' || url === '') {
				return '#'
			}
			if (isSafeRelativePath(url)) {
				return url
			}
			if (url.startsWith('http://') || url.startsWith('https://')) {
				return url
			}
			return '#'
		},

		/**
		 * Compute the anchor rel attribute for a new-tab link — external URLs
		 * get `noopener noreferrer`; internal URLs get `opener`, because
		 * browsers imply `noopener` for every `target="_blank"` and an
		 * internal page may need `window.opener`.
		 *
		 * @param {string} url the raw URL.
		 * @return {string|null} the rel value, or `null` to omit.
		 */
		relAttr(url) {
			if (!this.openInNewTab) {
				return null
			}
			if (typeof url === 'string' && (url.startsWith('http://') || url.startsWith('https://'))) {
				return 'noopener noreferrer'
			}
			return 'opener'
		},

		/**
		 * Suppress navigation in edit mode and on inert (sanitised) links.
		 *
		 * @param {MouseEvent} event the click event.
		 * @param {string} url the raw URL.
		 * @return {void}
		 */
		onLinkClick(event, url) {
			if (this.isInEditMode) {
				event.preventDefault()
				return
			}
			if (this.safeHref(url) === '#') {
				event.preventDefault()
			}
		},
	},
}
</script>

<style scoped>
.cn-links-widget {
	width: 100%;
	height: 100%;
	overflow: auto;
	padding: 12px;
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.cn-links-widget__empty {
	margin: auto;
}

.cn-links-widget__section {
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.cn-links-widget__section-title {
	margin: 0;
	font-size: 14px;
	font-weight: 600;
	color: var(--color-text-light, var(--color-main-text));
}

.cn-links-widget__items {
	display: grid;
	grid-template-columns: repeat(var(--cn-links-widget-cols, 3), 1fr);
	gap: 8px;
}

.cn-links-widget--icon-only .cn-links-widget__items {
	grid-template-columns: repeat(var(--cn-links-widget-cols, 3), minmax(0, 1fr));
	gap: 12px;
	justify-items: center;
}

.cn-links-widget__link {
	display: flex;
	align-items: center;
	gap: 8px;
	color: var(--color-main-text);
	border-radius: var(--border-radius, 4px);
	padding: 6px 8px;
	transition: background-color 0.12s ease;
	/* Kept against a theme that underlines every link with !important. */
	text-decoration: none !important;
}

.cn-links-widget__link:hover,
.cn-links-widget__link:focus-visible {
	background-color: var(--color-background-hover);
	text-decoration: none;
}

.cn-links-widget__link--card {
	flex-direction: column;
	align-items: flex-start;
	padding: 12px;
	border: 1px solid var(--color-border);
	background-color: var(--color-main-background);
}

/* `card-row`: the icon in a 32px tinted square beside the label and its
   line, on a light card (LpDemoKcc "Kennisbank"). */
.cn-links-widget__link--card-row {
	align-items: flex-start;
	gap: 10px;
	padding: 10px 12px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large, 8px);
	background-color: var(--color-background-hover);
}

.cn-links-widget__link--card-row .cn-links-widget__icon-wrap {
	width: 32px !important;
	height: 32px !important;
	border-radius: 8px;
	color: var(--color-primary-element-light-text, var(--color-primary-element));
	background: var(--color-primary-element-light, color-mix(in srgb, var(--color-primary-element) 12%, transparent));
}

.cn-links-widget__link--card-row .cn-links-widget__icon-wrap :is(svg, img) {
	width: 18px;
	height: 18px;
}

/* `tile`: a plain card with the icon centred over the label, all tiles of a
   row equally tall (kvk/LpStart "Snel naar"). */
.cn-links-widget--tile .cn-links-widget__items {
	gap: var(--cn-links-widget-tile-gap, 12px);
}

.cn-links-widget__link--tile {
	flex-direction: column;
	/* flex-start puts the icon at the tile's top padding, whatever the row height. */
	justify-content: var(--cn-links-widget-tile-justify, center);
	gap: 10px;
	padding: 18px 12px 16px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large, 8px);
	background-color: var(--color-main-background);
	text-align: center;
}

.cn-links-widget__link--tile:hover,
.cn-links-widget__link--tile:focus-visible {
	border-color: var(--cn-links-widget-tile-hover-border, var(--color-primary-element));
	background-color: var(--color-main-background);
}

.cn-links-widget__link--tile .cn-links-widget__icon-wrap {
	width: var(--cn-links-widget-tile-icon-size, 30px) !important;
	height: var(--cn-links-widget-tile-icon-size, 30px) !important;
	color: var(--cn-links-widget-tile-icon-color, var(--color-primary-element));
}

.cn-links-widget__link--tile .cn-links-widget__icon-wrap :is(svg, img) {
	width: var(--cn-links-widget-tile-icon-size, 30px);
	height: var(--cn-links-widget-tile-icon-size, 30px);
}

.cn-links-widget__link--tile .cn-links-widget__label {
	white-space: normal;
	color: var(--cn-links-widget-tile-label-color, inherit);
}

/* `text-card`: a plain card without icon, label and description stacked,
   an optional badge pill and a chevron (kvk/LpStart "Werkinstructies"). */
.cn-links-widget--text-card .cn-links-widget__items {
	gap: var(--cn-links-widget-text-card-gap, 10px);
}

.cn-links-widget__link--text-card {
	gap: 12px;
	padding: 14px 16px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large, 8px);
	background-color: var(--color-main-background);
}

.cn-links-widget__link--text-card .cn-links-widget__text {
	flex: 1;
	line-height: var(--cn-links-widget-text-card-line-height, inherit);
}

/* Set on the label itself, so a theme that colours every link with
   !important does not reach it through inheritance. */
.cn-links-widget__link--text-card .cn-links-widget__label {
	font-size: 15px;
	font-weight: 500;
	color: var(--cn-links-widget-text-card-label-color, inherit);
}

.cn-links-widget__link--text-card .cn-links-widget__description {
	color: var(--color-text-maxcontrast);
	font-size: 13px;
	line-height: var(--cn-links-widget-text-card-description-line-height, 1.4);
}

.cn-links-widget__badge {
	flex: none;
	padding: var(--cn-links-widget-badge-padding, 2px 8px);
	border-radius: var(--cn-links-widget-badge-radius, 10px);
	line-height: var(--cn-links-widget-badge-line-height, inherit);
	background: var(--cn-links-widget-badge-background, var(--color-warning));
	color: var(--cn-links-widget-badge-color, var(--color-main-text));
	font-size: 12px;
	font-weight: 700;
}

.cn-links-widget__chevron {
	flex: none;
	fill: var(--cn-links-widget-chevron-color, var(--color-primary-element));
}

.cn-links-widget__text {
	display: flex;
	flex-direction: column;
	gap: 2px;
	min-width: 0;
}

.cn-links-widget__link--card-row .cn-links-widget__label {
	font-weight: 700;
}

.cn-links-widget__link--card-row .cn-links-widget__description {
	overflow: hidden;
	font-size: 13px;
	line-height: 1.2;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.cn-links-widget__link--icon-only {
	justify-content: center;
	padding: 8px;
}

.cn-links-widget__icon-wrap {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	flex-shrink: 0;
}

.cn-links-widget__label {
	font-size: 14px;
	font-weight: 500;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	max-width: 100%;
}

.cn-links-widget__link--card .cn-links-widget__label {
	white-space: normal;
}

.cn-links-widget__description {
	font-size: 12px;
	color: var(--color-text-maxcontrast);
	line-height: 1.4;
}

@media (max-width: 600px) {
	.cn-links-widget__items {
		grid-template-columns: 1fr;
	}
}
</style>
