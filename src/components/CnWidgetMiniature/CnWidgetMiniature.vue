<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div
		ref="frame"
		class="cn-widget-miniature"
		:class="{ 'cn-widget-miniature--fallback': showFallback }"
		aria-hidden="true"
		inert
		:data-testid="`cn-widget-miniature-${card.type || 'widget'}`"
		:data-state="state">
		<!-- REQ-SWG-009: the widget itself, drawn by its own renderer with its
		     sample content and scaled down. The frame is decoration: hidden
		     from assistive technology, inert, no focus or clicks of its own. -->
		<!-- @slot miniature Replaces the drawn miniature, for a card that is no registry type. -->
		<!-- @binding {object} card The picker card. -->
		<slot name="miniature" :card="card">
			<!-- A Nextcloud dashboard widget of another app: its icon and title
			     over the placeholder shape it declares (rows when it declares none). -->
			<div
				v-if="ncWidget"
				class="cn-widget-miniature__nc"
				data-testid="cn-widget-miniature-nc">
				<div class="cn-widget-miniature__nc-head">
					<img
						v-if="ncWidget.iconUrl"
						:src="ncWidget.iconUrl"
						alt=""
						class="cn-widget-miniature__nc-icon">
					<span
						v-else-if="ncWidget.iconClass"
						:class="ncWidget.iconClass"
						class="cn-widget-miniature__nc-icon" />
					<span class="cn-widget-miniature__nc-title">{{ ncWidget.title }}</span>
				</div>
				<CnWidgetPlaceholder
					class="cn-widget-miniature__nc-body"
					:shape="ncPlaceholder.shape"
					:count="ncPlaceholder.count || null" />
			</div>
			<div v-else-if="renderer && !showFallback" class="cn-widget-miniature__card">
				<div class="cn-widget-miniature__stage">
					<component
						:is="renderer"
						v-bind="rendererProps"
						:content="sample"
						:placement="samplePlacement"
						:preview="true"
						:editMode="false" />
				</div>
			</div>
			<span v-else class="cn-widget-miniature__icon" data-testid="cn-widget-miniature-icon">
				<CnWidgetIcon :name="card.icon || 'Widgets'" :size="32" />
			</span>
		</slot>
	</div>
</template>

<script>
import { markRaw } from 'vue'
import CnWidgetIcon from '../CnWidgetGrid/CnWidgetIcon.vue'
import CnWidgetPlaceholder from '../CnWidgetPlaceholder/CnWidgetPlaceholder.vue'
import { loadLazyComponent } from '../../utils/lazyComponent.js'
import { resolveWidgetPlaceholder } from '../../utils/resolveWidgetPlaceholder.js'
import { getWidgetTypeEntry } from '../CnWidgetGrid/dashboardWidgetRegistry.js'

/** A renderer chunk that has not loaded after this long shows the icon. */
const LOAD_TIMEOUT = 10000

/**
 * CnWidgetMiniature — a `CnWidgetPicker` card's miniature: the widget itself,
 * scaled down (shared-widget-gallery REQ-SWG-009, board LpChooseWidget).
 *
 * For a card whose `miniature` names a registry type, it mounts that entry's
 * `renderer` with its `sampleContent` and `preview: true` (no request, poll
 * or record) once the card scrolls into view, inside a fixed frame. A type
 * without `sampleContent`, or a renderer that fails or throws, shows the
 * card's icon. A host may draw its own miniature through `#miniature`.
 *
 * ```vue
 * <CnWidgetMiniature :card="{ type: 'markdown', miniature: 'markdown', icon: 'TextBox' }" />
 * ```
 *
 * @spec openspec/changes/shared-widget-gallery/specs/widget-picker/spec.md#requirement-a-cards-miniature-is-the-widget-scaled-down-req-swg-009
 */
export default {
	name: 'CnWidgetMiniature',

	components: { CnWidgetIcon, CnWidgetPlaceholder },

	props: {
		/**
		 * The picker card: `miniature` names the registry type to draw, `icon` is the fallback.
		 *
		 * @type {{type: string, miniature: string, icon: string}}
		 */
		card: { type: Object, required: true },
		/** Sample content in place of the type's own `sampleContent`. */
		content: { type: Object, default: null },
		/**
		 * The registry entry to draw, in place of the shared registry's entry for `card.miniature`
		 * (a host that overlays its own renderer on a shared type passes its entry).
		 *
		 * @type {{renderer: object, sampleContent: object}}
		 */
		entry: { type: Object, default: null },
		/**
		 * Props besides the content the renderer needs to draw its sample without a request,
		 * e.g. a sample `dataSource` or a fixed `now`; ignored when `content` is given.
		 */
		sampleProps: { type: Object, default: null },
		/**
		 * A Nextcloud dashboard widget of another app: draws its frame (icon, title and its
		 * declared placeholder shape) in place of a renderer.
		 *
		 * @type {{iconUrl: string, iconClass: string, title: string, placeholder: (string|object)}}
		 */
		ncWidget: { type: Object, default: null },
	},

	data() {
		return { visible: false, renderer: null, failed: false, observer: null }
	},

	computed: {
		resolvedEntry() {
			if (this.entry) {
				return this.entry
			}
			return this.card.miniature ? getWidgetTypeEntry(this.card.miniature) : null
		},

		rendererProps() {
			return (!this.content && this.sampleProps) || {}
		},

		ncPlaceholder() {
			return resolveWidgetPlaceholder({}, undefined, this.ncWidget || undefined)
		},

		sample() {
			return this.content || (this.resolvedEntry && this.resolvedEntry.sampleContent) || null
		},

		samplePlacement() {
			return { id: 0, widgetId: this.card.miniature, content: this.sample, showTitle: 0 }
		},

		showFallback() {
			return Boolean(this.$slots.miniature) === false && !this.ncWidget
				&& (this.failed || !this.sample || !this.resolvedEntry || !this.resolvedEntry.renderer)
		},

		state() {
			if (this.ncWidget) {
				return 'ready'
			}
			if (this.showFallback) {
				return 'fallback'
			}
			return this.renderer ? 'ready' : 'loading'
		},
	},

	mounted() {
		if (this.showFallback || this.ncWidget || this.$slots.miniature) {
			return
		}
		if (typeof IntersectionObserver !== 'function') {
			this.show()
			return
		}
		this.observer = new IntersectionObserver((entries) => {
			if (entries.some((entry) => entry.isIntersecting)) {
				this.show()
			}
		})
		this.observer.observe(this.$refs.frame)
	},

	beforeUnmount() {
		if (this.observer) {
			this.observer.disconnect()
		}
	},

	// A renderer that throws while drawing its sample shows the icon instead.
	errorCaptured() {
		this.failed = true
		return false
	},

	methods: {
		// In view: load the renderer and draw it; one that does not load in time shows the icon.
		async show() {
			if (this.visible) {
				return
			}
			this.visible = true
			if (this.observer) {
				this.observer.disconnect()
			}
			try {
				const renderer = await Promise.race([
					loadLazyComponent(this.resolvedEntry.renderer),
					new Promise((resolve) => setTimeout(() => resolve(null), LOAD_TIMEOUT)),
				])
				if (!renderer) {
					this.failed = true
					return
				}
				this.renderer = markRaw(renderer)
			} catch {
				this.failed = true
			}
		},
	},
}
</script>

<style scoped>
.cn-widget-miniature {
	position: relative;
	box-sizing: border-box;
	width: 100%;
	min-width: 0;
	aspect-ratio: 200 / 112;
	overflow: hidden;
	/* The frame's size comes from the card alone, never from what it draws. */
	contain: size layout paint;
	padding: 10px 12px;
	border-radius: 0;
	background: var(--color-background-hover);
	pointer-events: none;
	user-select: none;
}

/* Board LpChooseWidget: the widget sits as a small white card on the grey band,
   drawn at twice that size and scaled down. */
.cn-widget-miniature__card {
	position: relative;
	width: 100%;
	height: 100%;
	overflow: hidden;
	border: 1px solid var(--color-border);
	border-radius: 0;
	background: var(--color-main-background);
}

.cn-widget-miniature__stage {
	position: absolute;
	inset: 0 auto auto 0;
	box-sizing: border-box;
	width: 200%;
	height: 200%;
	padding: 8px;
	transform: scale(0.5);
	transform-origin: top left;
}

.cn-widget-miniature__nc {
	display: flex;
	flex-direction: column;
	gap: 8px;
	box-sizing: border-box;
	height: 100%;
	overflow: hidden;
	padding: 10px 12px;
	border: 1px solid var(--color-border);
	border-radius: 0;
	background: var(--color-main-background);
}

.cn-widget-miniature__nc-head {
	display: flex;
	align-items: center;
	gap: 8px;
	min-width: 0;
}

.cn-widget-miniature__nc-icon {
	display: inline-block;
	flex-shrink: 0;
	width: 18px;
	height: 18px;
	background-size: contain;
	filter: var(--background-invert-if-dark);
}

.cn-widget-miniature__nc-title {
	min-width: 0;
	overflow: hidden;
	color: var(--color-main-text);
	font-size: 11px;
	font-weight: 700;
	white-space: nowrap;
	text-overflow: ellipsis;
}

.cn-widget-miniature__nc-body {
	flex: 1;
	min-height: 0;
	overflow: hidden;
}

.cn-widget-miniature__icon {
	display: flex;
	align-items: center;
	justify-content: center;
	width: 100%;
	height: 100%;
	color: var(--color-text-maxcontrast);
}
</style>
