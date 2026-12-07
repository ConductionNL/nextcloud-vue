<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<!-- REQ-SWG-009: the widget itself, drawn by its own renderer with its
	     sample content and scaled down. The frame is decoration: hidden from
	     assistive technology, inert, no focus or clicks of its own; the
	     card's title and line say what it is. -->
	<div
		ref="frame"
		class="cn-widget-miniature"
		:class="{ 'cn-widget-miniature--fallback': showFallback }"
		aria-hidden="true"
		inert
		:data-testid="`cn-widget-miniature-${card.type || 'widget'}`"
		:data-state="state">
		<!-- @slot miniature Replaces the drawn miniature, for a card that is no registry type. -->
		<!-- @binding {object} card The picker card. -->
		<slot name="miniature" :card="card">
			<div v-if="renderer && !showFallback" class="cn-widget-miniature__card">
				<div class="cn-widget-miniature__stage">
					<component
						:is="renderer"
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
import { getWidgetTypeEntry } from '../CnWidgetGrid/dashboardWidgetRegistry.js'
import { loadLazyComponent } from '../../utils/lazyComponent.js'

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

	components: { CnWidgetIcon },

	props: {
		/**
		 * The picker card: `miniature` names the registry type to draw, `icon` is the fallback.
		 *
		 * @type {{type: string, miniature: string, icon: string}}
		 */
		card: { type: Object, required: true },
		/** Sample content in place of the type's own `sampleContent`. */
		content: { type: Object, default: null },
	},

	data() {
		return { visible: false, renderer: null, failed: false, observer: null }
	},

	computed: {
		entry() {
			return this.card.miniature ? getWidgetTypeEntry(this.card.miniature) : null
		},

		sample() {
			return this.content || (this.entry && this.entry.sampleContent) || null
		},

		samplePlacement() {
			return { id: 0, widgetId: this.card.miniature, content: this.sample, showTitle: 0 }
		},

		showFallback() {
			return Boolean(this.$slots.miniature) === false && (this.failed || !this.sample || !this.entry || !this.entry.renderer)
		},

		state() {
			if (this.showFallback) {
				return 'fallback'
			}
			return this.renderer ? 'ready' : 'loading'
		},
	},

	mounted() {
		if (this.showFallback || this.$slots.miniature) {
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
					loadLazyComponent(this.entry.renderer),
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

.cn-widget-miniature__icon {
	display: flex;
	align-items: center;
	justify-content: center;
	width: 100%;
	height: 100%;
	color: var(--color-text-maxcontrast);
}
</style>
