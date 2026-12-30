<!-- SPDX-License-Identifier: EUPL-1.2 -->
<!-- SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl> -->
<template>
	<div v-if="active"
		class="cn-walkthrough"
		:class="{ 'cn-walkthrough--board': isBoard }"
		:style="{ zIndex }"
		role="dialog"
		aria-modal="false"
		:aria-label="dialogLabel">
		<!-- Not modal: the spotlit part stays clickable and focusable through
		     the cutout, so assistive tech must be able to reach the page. -->
		<!-- aria-live announcement of the current step -->
		<div class="cn-walkthrough__live" aria-live="polite">
			{{ liveText }}
		</div>

		<!-- Dimmer: a centered step uses one full overlay; an anchored step uses
		     four strips that frame the target rect, leaving a real interactive hole.
		     An ANCHORED step that lost its anchor (target present but not laid
		     out, e.g. inside a closed settings foldout) falls back to the full
		     overlay too — but there it must let clicks THROUGH: the step's own
		     task tells the user to click something in the app underneath, and an
		     interactive backdrop would swallow exactly that click, leaving only
		     Back/Finish usable. The trade-off is deliberate: a passthrough dim
		     cannot be clicked to dismiss the tour, so on such a step the exits
		     are ESC, the coachmark's close button and Back/Finish — a click on
		     the greyed-out area reaches the app, which is the point. A centered
		     step spotlights nothing, so its backdrop stays interactive and
		     dismisses the tour. -->
		<!-- Quiet: an app dialog is open, or the step's target belongs to
		     another page. No dim and no cutout, so the overlay never sits on
		     top of the dialog and never invites a click on the wrong page.
		     Only the docked coachmark stays. -->
		<template v-if="quiet" />
		<template v-else-if="isCentered || !rect">
			<div v-if="isCentered"
				class="cn-walkthrough__dim cn-walkthrough__dim--full"
				@click.self="onBackdrop" />
			<!-- No dismiss handler on a passthrough dim: `pointer-events: none`
			     means a browser never delivers the click here anyway, and
			     leaving the listener attached would make the SAME gesture
			     dismiss the tour in any environment that ignores
			     pointer-events (jsdom, a forced-colors mode) while reaching the
			     app in a browser. One behaviour, not two. -->
			<div v-else
				class="cn-walkthrough__dim cn-walkthrough__dim--full cn-walkthrough__dim--passthrough"
				aria-hidden="true" />
		</template>
		<template v-else>
			<div class="cn-walkthrough__dim" :style="strip.top" @click.self="onBackdrop" />
			<div class="cn-walkthrough__dim" :style="strip.bottom" @click.self="onBackdrop" />
			<div class="cn-walkthrough__dim" :style="strip.left" @click.self="onBackdrop" />
			<div class="cn-walkthrough__dim" :style="strip.right" @click.self="onBackdrop" />
			<div class="cn-walkthrough__ring" :style="ringStyle" aria-hidden="true" />
		</template>

		<!-- Coachmark card -->
		<div ref="card"
			class="cn-walkthrough__card"
			:class="[
				`cn-walkthrough__card--${cardPlacement}`,
				{ 'cn-walkthrough__card--docked': quiet, 'cn-walkthrough__card--centered': isCentered && !quiet },
			]"
			:style="cardStyle">
			<NcButton class="cn-walkthrough__close"
				variant="tertiary"
				:aria-label="closeLabel"
				:title="closeLabel"
				@click="close">
				<template #icon>
					<Close :size="20" />
				</template>
			</NcButton>
			<!-- @slot coachmark Override the whole coachmark body. Scope: { step, index, total, next, back, skip, skipLabel }.
			     The default body has no Skip control unless the host asks for
			     one with `showSkip` (ADR-062 gives that job to the corner close
			     button); `skipLabel` also reaches a host-supplied coachmark. -->
			<slot name="coachmark"
				:step="step"
				:index="index"
				:total="total"
				:next="advance"
				:back="back"
				:skip="skip"
				:skipLabel="skipLabel">
				<div class="cn-walkthrough__counter">
					{{ counterText }}
				</div>
				<h3 v-if="stepTitle" class="cn-walkthrough__title">
					{{ stepTitle }}
				</h3>
				<p v-if="stepBody" class="cn-walkthrough__body">
					{{ stepBody }}
				</p>
				<p v-if="stepTask" class="cn-walkthrough__task">
					<ChevronRight v-if="isBoard" :size="16" class="cn-walkthrough__task-icon" />
					<span v-else class="cn-walkthrough__task-icon" aria-hidden="true">👉</span> {{ stepTask }}
				</p>
				<p v-if="stepKeys.length" class="cn-walkthrough__keys" data-testid="cn-walkthrough-keys">
					<!-- The spaces around each part keep the line readable as text;
					     a flex item drops them from the layout. -->
					<template v-for="(part, i) in stepKeys">
						<kbd v-if="part.key" :key="'key-' + i" class="cn-walkthrough__key">{{ ' ' + part.text + ' ' }}</kbd>
						<span v-else :key="'text-' + i">{{ ' ' + part.text + ' ' }}</span>
					</template>
				</p>
				<div class="cn-walkthrough__actions">
					<div v-if="isBoard"
						class="cn-walkthrough__dots"
						aria-hidden="true"
						data-testid="cn-walkthrough-dots">
						<span v-for="dot in total"
							:key="dot"
							class="cn-walkthrough__dot"
							:class="{ 'cn-walkthrough__dot--current': dot === index + 1 }" />
					</div>
					<NcButton v-if="!isFirst" variant="secondary" @click="back">
						<template #icon>
							<ChevronLeft :size="20" />
						</template>
						{{ backLabel }}
					</NcButton>
					<!-- An opt-in Skip that ends the tour for good, for a host whose
					     spec asks every stop to offer Skip (`showSkip`). -->
					<NcButton v-if="showSkip && !isLast"
						variant="tertiary"
						data-testid="cn-walkthrough-skip"
						@click="skip">
						{{ skipLabel }}
					</NcButton>
					<span class="cn-walkthrough__spacer" />
					<NcButton v-if="isHandoff"
						ref="firstBtn"
						variant="primary"
						alignment="center-reverse"
						@click="doHandoff">
						<template #icon>
							<ChevronRight :size="20" />
						</template>
						{{ handoffLabel }}
					</NcButton>
					<NcButton v-else-if="showNext"
						ref="firstBtn"
						variant="primary"
						alignment="center-reverse"
						@click="advance">
						<template #icon>
							<ChevronRight :size="20" />
						</template>
						{{ isLast ? finishLabel : nextLabel }}
					</NcButton>
				</div>
			</slot>
		</div>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton } from '@nextcloud/vue'
import ChevronLeft from 'vue-material-design-icons/ChevronLeft.vue'
import ChevronRight from 'vue-material-design-icons/ChevronRight.vue'
import Close from 'vue-material-design-icons/Close.vue'
import { useLook } from '../../composables/useLook.js'
import { useWalkthrough } from '../../composables/useWalkthrough.js'

/**
 * CnWalkthrough — abstract, manifest-driven product walkthrough (ADR-043).
 *
 * Renders a `manifest.walkthrough` tour as a gray dimmer with a spotlight cutout
 * around one real, interactive element, plus an auto-positioned coachmark card.
 * It never promotes the target's `z-index` — the dimmer is four strips framing
 * the target rect, so the element stays clickable in place regardless of its
 * stacking context. When a target is hidden inside a collapsed `NcAppNavigation`
 * group (children rendered but `display:none`, so unmeasurable), the engine
 * best-effort expands the group to reveal the item before spotlighting it, rather
 * than falling back to a centered coachmark. Step advancement is declarative: the component sources
 * signals (route change via `$router`, a `cn-walkthrough:object-created` window
 * event, an appearing element via `MutationObserver`, a click on the target, or a
 * delay) and feeds them to {@link useWalkthrough}, which captures route params /
 * object ids into a context bag interpolated into later steps.
 *
 * Mount it gated by `CnAppRoot` over the live shell, or standalone with an
 * explicit `tour-id`.
 *
 * ```vue
 * <CnWalkthrough :app-id="'pipelinq'" :manifest="manifest" :seen-version="seen"
 *   @complete="onComplete" />
 * ```
 */
export default {
	name: 'CnWalkthrough',

	components: { NcButton, Close, ChevronLeft, ChevronRight },

	props: {
		/** The Nextcloud app id (walkthrough machine cache key). */
		appId: { type: String, required: true },
		/** The app manifest; `manifest.walkthrough` + `manifest.version` are read. */
		manifest: { type: Object, default: null },
		/** The user's last-seen app version (drives "what's new" composition). */
		seenVersion: { type: String, default: '' },
		/** Force a specific tour id; when empty the auto-start tour is used. */
		tourId: { type: String, default: '' },
		/** Optional resume token `{ tourId, stepId }` (refresh / cross-app hand-off). */
		resume: { type: Object, default: null },
		/**
		 * Whether a first-visit tour may start on its own. The host turns it
		 * off while the user's tour is paused, so a paused tour stays hidden
		 * across page loads until the user picks "Continue".
		 */
		autoStart: { type: Boolean, default: true },
		/** Stacking order of the overlay. */
		zIndex: { type: Number, default: 10000 },
		/** Next button label. */
		nextLabel: { type: String, default: () => t('nextcloud-vue', 'Next') },
		/** Back button label. */
		backLabel: { type: String, default: () => t('nextcloud-vue', 'Back') },
		/** Skip button label. */
		skipLabel: { type: String, default: () => t('nextcloud-vue', 'Skip') },
		/**
		 * Draw a Skip button on every stop but the last, which ends the tour
		 * for good (`dismiss` + `complete`). Off by default: the corner
		 * close button pauses the tour instead (ADR-062).
		 */
		showSkip: { type: Boolean, default: false },
		/** Final-step button label. */
		finishLabel: { type: String, default: () => t('nextcloud-vue', 'Finish') },
		/** Accessible label for the corner close button that ends the tour. */
		closeLabel: { type: String, default: () => t('nextcloud-vue', 'Close tour') },
		/** Optional translate function applied to step title/body/task i18n keys. */
		translate: { type: Function, default: null },
		/** `board` draws the board coachmark; unset, the look comes from `cnLook`. */
		look: { type: String, default: undefined },
	},

	emits: ['complete', 'dismiss', 'pause', 'progress', 'step-change', 'advance', 'handoff'],

	/** @spec openspec/specs/walkthrough-board-coachmark/spec.md#requirement-the-walkthrough-follows-the-board-look */
	setup(props) {
		const wt = useWalkthrough(props.appId, props.manifest, {
			seenVersion: props.seenVersion,
			resume: props.resume,
			onComplete: undefined,
		})
		const { isBoard } = useLook(props)
		return { wt, isBoard }
	},

	data() {
		return {
			rect: null, // target bounding rect (viewport coords)
			cardPos: { top: 0, left: 0 },
			cardPlacement: 'bottom',
			targetEl: null,
			anchorRect: null,
			// An app dialog (NcModal / NcDialog) is open over the page.
			appModalOpen: false,
			// The step's target was found on another page than the current one.
			offPage: false,
		}
	},

	computed: {
		active() {
			return this.wt.running.value && !!this.step
		},

		step() {
			return this.wt.currentStep.value
		},

		index() {
			return this.wt.activeTour.value ? this.wt.activeTour.value.steps.findIndex((s) => s.id === (this.step && this.step.id)) : 0
		},

		total() {
			return this.wt.totalSteps.value
		},

		isFirst() {
			return this.wt.isFirst.value
		},

		isLast() {
			return this.wt.isLast.value
		},

		/**
		 * Whether the overlay steps back: no dim, no cutout, a docked card.
		 * True while an app dialog is open or the step's target is on
		 * another page.
		 *
		 * @spec openspec/specs/cn-walkthrough/spec.md
		 * @return {boolean}
		 */
		quiet() {
			return this.appModalOpen || this.offPage
		},

		/**
		 * The step counter: in words under the board look.
		 *
		 * @return {string} The counter.
		 * @spec openspec/specs/walkthrough-board-coachmark/spec.md#requirement-the-walkthrough-follows-the-board-look
		 */
		counterText() {
			const current = this.index + 1
			return this.isBoard
				? t('nextcloud-vue', 'Step {current} of {total}', { current, total: this.total })
				: `${current} / ${this.total}`
		},

		isCentered() {
			return this.step && this.step.placement === 'center'
		},

		/**
		 * Whether the Next control is shown. Hidden on an enforced action step
		 * (a task + a non-manual advanceOn) unless `allowManualNext` is set.
		 *
		 * @return {boolean} True when Next should render.
		 */
		showNext() {
			if (!this.step) {
				return false
			}
			const enforced = !!this.step.task && this.step.advanceOn && this.step.advanceOn.type !== 'manual'
			return !enforced || this.step.allowManualNext === true
		},

		/**
		 * Whether the active step is a cross-app hand-off (declares `handoff.url`).
		 *
		 * @return {boolean} True when the coachmark offers "Continue in {app}".
		 */
		isHandoff() {
			return !!(this.step && this.step.handoff && this.step.handoff.url)
		},

		handoffLabel() {
			const app = this.step && this.step.handoff && this.step.handoff.app
			return app ? t('nextcloud-vue', 'Continue in {app}', { app }) : t('nextcloud-vue', 'Continue')
		},

		stepTitle() {
			return this.tr(this.step && this.step.title)
		},

		stepBody() {
			return this.tr(this.step && this.step.body)
		},

		/**
		 * The task line, through the same `translate` prop as title/body — a
		 * raw `step.task` shipped English even in fully translated locales.
		 *
		 * @return {string} The translated task, or `''` when the step has none.
		 */
		stepTask() {
			return this.tr(this.step && this.step.task)
		},

		/**
		 * The step's keyboard line: `step.keys` is a list of `{ key }` (drawn
		 * as a key cap) and `{ text }` (drawn as plain text) parts, each
		 * through the `translate` prop.
		 *
		 * @return {Array<{key: boolean, text: string}>} The parts, or `[]`.
		 */
		stepKeys() {
			const keys = this.step && Array.isArray(this.step.keys) ? this.step.keys : []
			return keys
				.map((part) => {
					if (part && typeof part.key === 'string' && part.key !== '') {
						return { key: true, text: this.tr(part.key) }
					}
					if (part && typeof part.text === 'string' && part.text !== '') {
						return { key: false, text: this.tr(part.text) }
					}
					return null
				})
				.filter((part) => part !== null && part.text !== '')
		},

		dialogLabel() {
			return this.stepTitle || t('nextcloud-vue', 'Walkthrough')
		},

		liveText() {
			if (!this.step) {
				return ''
			}
			return t('nextcloud-vue', 'Step {n} of {total}', { n: this.index + 1, total: this.total }) + ': ' + (this.stepTitle || '')
		},

		ringStyle() {
			if (!this.rect) {
				return {}
			}
			const pad = 6
			return {
				top: (this.rect.top - pad) + 'px',
				left: (this.rect.left - pad) + 'px',
				width: (this.rect.width + pad * 2) + 'px',
				height: (this.rect.height + pad * 2) + 'px',
			}
		},

		strip() {
			const r = this.rect
			if (!r) {
				return {}
			}
			const pad = 6
			const top = Math.max(0, r.top - pad)
			const bottom = r.top + r.height + pad
			const left = Math.max(0, r.left - pad)
			const right = r.left + r.width + pad
			return {
				top: { top: 0, left: 0, width: '100%', height: top + 'px' },
				bottom: { top: bottom + 'px', left: 0, width: '100%', bottom: 0 },
				left: { top: top + 'px', left: 0, width: left + 'px', height: (bottom - top) + 'px' },
				right: { top: top + 'px', left: right + 'px', right: 0, height: (bottom - top) + 'px' },
			}
		},

		/** @spec openspec/specs/walkthrough-board-coachmark/spec.md#requirement-the-walkthrough-follows-the-board-look */
		cardStyle() {
			if (this.quiet) {
				return {}
			}
			if (this.isCentered && this.isBoard) {
				return { top: '88px', left: '50%', transform: 'translateX(-50%)' }
			}
			if (this.isCentered || !this.rect) {
				return { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }
			}
			return { top: this.cardPos.top + 'px', left: this.cardPos.left + 'px' }
		},
	},

	watch: {
		step(newStep, oldStep) {
			if (!newStep) {
				return
			}
			if (!oldStep || newStep.id !== oldStep.id) {
				/**
				 * @event step-change Emitted when the active step changes.
				 * @type {{ stepId: string, index: number }}
				 */
				this.$emit('step-change', { stepId: newStep.id, index: this.index })
				/**
				 * @event progress Emitted on every step change so the host can remember where the user is.
				 * @type {{ tourId: string, stepId: string, index: number }}
				 */
				this.$emit('progress', {
					tourId: (this.wt.activeTour.value && this.wt.activeTour.value.id) || '',
					stepId: newStep.id,
					index: this.index,
				})
				// A new step finds its own page again.
				this._homeRoute = null
				this.offPage = false
				this.$nextTick(() => this.locateTarget())
			}
		},

		active(now) {
			if (now) {
				this.watchAppModals()
				this.$nextTick(() => this.locateTarget())
			} else {
				this.unwatchAppModals()
				this.teardownStep()
			}
		},
	},

	/**
	 * Initialise non-reactive instance state (event handler refs, DOM observer
	 * handles). These use the `_` prefix convention and are set here rather than
	 * in `data()` to avoid Vue's reserved-key warning for `_`-prefixed fields.
	 *
	 * @spec openspec/specs/cn-walkthrough/spec.md
	 */
	created() {
		// Non-reactive instance state: event handlers and DOM watchers.
		// Not in data() to avoid triggering Vue's reserved-key warning (_prefix).
		this._revealAttempted = false
		this._groupOpenAttempted = false
		this._observer = null
		this._resizeObs = null
		this._delayTimer = null
		this._onScroll = null
		this._onKey = null
		this._onObjectCreated = null
		this._routeUnhook = null
		// Layout watchers for the ACTIVE step's target (see trackTargetLayout).
		this._layoutObs = null
		this._bodyResizeObs = null
		this._remeasureRaf = null
		// A qualifying auto-start tour whose first-step page is NOT the current
		// route — held here until the user navigates to that page (see hookRouter).
		this._pendingAutoTour = null
		// The route the active step's target was first found on (see locateTarget).
		this._homeRoute = null
		this._modalObs = null
	},

	mounted() {
		// Auto-start a qualifying tour unless one is already running.
		this.maybeAutoStart()
		this._onScroll = () => this.computeRect()
		window.addEventListener('scroll', this._onScroll, true)
		window.addEventListener('resize', this._onScroll)
		this._onKey = (e) => {
			if (e.key !== 'Escape' || !this.active) {
				return
			}
			// ESC while an app dialog is open belongs to that dialog. It used
			// to dismiss the tour too, so closing a create form ended it.
			if (this.isAppModalOpen()) {
				return
			}
			this.onBackdrop()
		}
		window.addEventListener('keydown', this._onKey)
		this._onObjectCreated = (e) => {
			const d = (e && e.detail) || {}
			this.signal({
				kind: 'object-created',
				register: d.register,
				schema: d.schema,
				object: d.object && typeof d.object === 'object' ? d.object : d,
			})
		}
		if (this.active) {
			this.watchAppModals()
		}
		window.addEventListener('cn-walkthrough:object-created', this._onObjectCreated)
		this.hookRouter()
		if (this.active) {
			this.$nextTick(() => this.locateTarget())
		}
	},

	beforeUnmount() {
		window.removeEventListener('scroll', this._onScroll, true)
		window.removeEventListener('resize', this._onScroll)
		window.removeEventListener('keydown', this._onKey)
		window.removeEventListener('cn-walkthrough:object-created', this._onObjectCreated)
		this.unwatchAppModals()
		if (typeof this._routeUnhook === 'function') {
			this._routeUnhook()
		}
		this.teardownStep()
	},

	methods: {
		/**
		 * Whether an app dialog (NcModal / NcDialog, or any other modal
		 * dialog that is not this overlay) is open. A mask that is in the DOM
		 * but hidden (NcModal keeps a closed modal's mask with display:none)
		 * does not count.
		 *
		 * @spec openspec/specs/cn-walkthrough/spec.md
		 * @return {boolean}
		 */
		isAppModalOpen() {
			if (typeof document === 'undefined') {
				return false
			}
			const own = this.$el
			const nodes = document.querySelectorAll('.modal-mask, [role="dialog"][aria-modal="true"]')
			for (const node of nodes) {
				if (own && typeof own.contains === 'function' && (own === node || own.contains(node))) {
					continue
				}
				if (this.isHiddenNode(node)) {
					continue
				}
				return true
			}
			return false
		},

		/**
		 * Whether the node or one of its ancestors is hidden with
		 * `display: none`, `visibility: hidden` or the `hidden` attribute.
		 *
		 * @param {Element} node The node.
		 * @return {boolean}
		 */
		isHiddenNode(node) {
			for (let el = node; el && el.nodeType === 1; el = el.parentElement) {
				if (el.hasAttribute('hidden')) {
					return true
				}
				const style = window.getComputedStyle(el)
				if (style.display === 'none' || (el === node && style.visibility === 'hidden')) {
					return true
				}
			}
			return false
		},

		/**
		 * Follow app dialogs opening and closing, so the overlay steps back
		 * while one is open and comes back after.
		 *
		 * @return {void}
		 */
		watchAppModals() {
			if (this._modalObs) {
				return
			}
			const update = () => {
				const open = this.isAppModalOpen()
				if (open !== this.appModalOpen) {
					this.appModalOpen = open
					if (!open && this.active) {
						this.$nextTick(() => this.locateTarget())
					}
				}
			}
			update()
			if (typeof window !== 'undefined' && window.MutationObserver) {
				this._modalObs = new MutationObserver(update)
				this._modalObs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'hidden'] })
			}
		},

		/**
		 * Stop following app dialogs. Every style change on the page ran the
		 * dialog check, which reads computed styles; with no tour on screen
		 * there is nothing to step back for.
		 *
		 * @return {void}
		 */
		unwatchAppModals() {
			if (this._modalObs) {
				this._modalObs.disconnect()
				this._modalObs = null
			}
			this.appModalOpen = false
		},

		/**
		 * Translate an i18n key/text via the `translate` prop when given.
		 *
		 * @param {string} value The key or literal.
		 * @return {string} The resolved string.
		 */
		tr(value) {
			if (!value) {
				return ''
			}
			return typeof this.translate === 'function' ? this.translate(value) : value
		},

		/**
		 * Hook `$router.afterEach` (when a router is present) to feed route signals.
		 *
		 * @return {void}
		 */
		hookRouter() {
			const router = this.$router
			if (!router || typeof router.afterEach !== 'function') {
				return
			}
			this._routeUnhook = router.afterEach((to) => {
				this.signal({ kind: 'route', route: to.name, params: to.params || {} })
				// A first-visit tour deferred because the user deep-linked onto a
				// different page starts once they reach its first-step page.
				if (this._pendingAutoTour && !this.wt.running.value
					&& this.routeMatchesTour(this._pendingAutoTour, to.name)) {
					const tour = this._pendingAutoTour
					this._pendingAutoTour = null
					this.wt.start(tour.id)
				}
				this.$nextTick(() => this.locateTarget())
			})
		},

		/**
		 * Start a qualifying auto-start tour — but a `first-visit` tour whose
		 * first step SPOTLIGHTS something on a specific page only opens when the
		 * user is ON that page. A centered welcome step spotlights nothing and
		 * therefore starts anywhere. Deep-linking onto an unrelated route (e.g. a shared detail-page
		 * URL) defers the tour via `_pendingAutoTour` instead of popping it over
		 * the wrong screen (ADR-062). A forced `tourId` always starts; a tour
		 * whose first step is not page-anchored keeps the prior any-route
		 * behaviour; without a router there is nothing to match, so it starts.
		 *
		 * @return {void}
		 */
		maybeAutoStart() {
			if (this.wt.running.value) {
				return
			}
			if (this.tourId) {
				this.wt.start(this.tourId)
				return
			}
			if (!this.autoStart) {
				return
			}
			const auto = this.wt.autoStartTour.value
			if (!auto) {
				return
			}
			if (!this.$router) {
				this.wt.start(auto.id)
				return
			}
			const routeName = this.$route && this.$route.name
			if (this.routeMatchesTour(auto, routeName)) {
				this.wt.start(auto.id)
			} else {
				this._pendingAutoTour = auto
			}
		},

		/**
		 * The route name a tour's FIRST step is anchored to, or null when the
		 * first step is not page-anchored (a centered welcome step, or a
		 * non-page target). Used to gate auto-start to the right screen.
		 *
		 * A `placement: "center"` first step returns NULL however it is
		 * anchored. This is the whole point: a centered step spotlights
		 * nothing — it is a welcome card floating in the middle of the screen —
		 * so there is no element for the user to be "on the right page" for,
		 * and gating its auto-open on a route only decides whether the tour
		 * opens at all.
		 *
		 * That is what it did. This docblock already CLAIMED a centered welcome
		 * step returned null; the code never checked `placement`, so any app
		 * whose welcome step happened to carry a page/nav anchor other than its
		 * landing route parked the tour in `_pendingAutoTour` and never opened
		 * it — no error, no log, just no walkthrough. Measured on one instance
		 * with an empty seen-state: opencatalogi (welcome anchored to
		 * `Catalogs`) and pipelinq (anchored to `Products`) both showed nothing
		 * at `#/` and the full tour at the anchored route, while dossiq
		 * (anchored to its landing `Dashboard`) worked — the control that shows
		 * the anchor, not the tour, was the variable. 19 of 20 fleet manifests
		 * declare a walkthrough, so this is a class, not two instances.
		 *
		 * A step that genuinely spotlights an element keeps the ADR-062
		 * behaviour, which is what it was built for: it still waits for its
		 * page rather than popping over a deep-linked detail screen.
		 *
		 * @param {object} tour The tour definition.
		 * @return {string|null} The first-step page/nav route name, or null.
		 */
		firstStepPage(tour) {
			const steps = (tour && tour.steps) || []
			const first = steps[0]
			// A CENTERED first step is not page-anchored, whatever it targets.
			//
			// The doc comment above has always said so; the code did not check.
			// `placement: 'center'` renders a card in the middle of the screen
			// and spotlights NOTHING — `locateTarget()` returns early on
			// `isCentered` and never resolves the target at all. So gating
			// auto-start on being on that step's route asks the user to be
			// somewhere the step will not point at.
			//
			// Consequence measured 2026-08-27 on one running instance, same
			// user, empty seen-state:
			//
			//   opencatalogi  welcome anchored to `Catalogs` -> `/` shows nothing,
			//                 `#/catalogi` shows "1 / 8 Welcome to OpenCatalogi"
			//   pipelinq      welcome anchored to `Products` -> `/` shows nothing,
			//                 `#/products` shows "1 / 11 Welcome to Pipelinq"
			//   dossiq        welcome anchored to `Dashboard` -> works (control)
			//
			// The tour was parked in `_pendingAutoTour` and opened only if the
			// user happened to navigate to that page — so the getting-started
			// tour never appeared on the landing page, silently, with nothing
			// logged. 19 of 20 fleet manifests declare a walkthrough, so this
			// is not two apps; it is however many anchored their welcome step
			// somewhere other than their landing route.
			//
			// ADR-062's intent is preserved exactly: a first step that really
			// does spotlight an element still gates on that element's route, so
			// a tour never pops over a deep-linked detail page.
			if (!first) {
				return null
			}
			if (first.placement === 'center') {
				return null
			}
			const tgt = first.target
			if (tgt && (tgt.kind === 'page' || tgt.kind === 'nav-item') && tgt.ref) {
				return String(tgt.ref)
			}
			return null
		},

		/**
		 * Whether a tour may auto-open on the given route. True when the tour's
		 * first step is not page-anchored — which includes every `center`-placed
		 * welcome step, since it spotlights nothing (see firstStepPage) — so the
		 * tour starts wherever the user lands. Otherwise the route name must
		 * equal the first-step page.
		 *
		 * This is the ONLY consumer of firstStepPage, and both auto-start paths
		 * (maybeAutoStart on mount, and the router afterEach that resumes a
		 * deferred tour) go through here — so a centered step cannot be
		 * swallowed by either.
		 *
		 * A tour that declares `startOn` opens only on one of those route
		 * names, whatever its first step looks like.
		 *
		 * @param {object} tour The tour definition.
		 * @param {string} [routeName] The current route name.
		 * @return {boolean} True when the tour may open on this route.
		 * @spec openspec/specs/walkthrough/spec.md
		 */
		routeMatchesTour(tour, routeName) {
			// A tour that names where it starts (`startOn`) opens only there.
			// It wins over the centered-step rule below: a welcome card floats
			// in the middle of the screen, but a user who opens a case from a
			// mail link lands on that case, and the card then blocks the page
			// they came for. Measured 13 October on dossiq: a staff user's first
			// visit was a deep link to a Woo request, and "Welcome to Dossiq"
			// opened over it. The tour waits in `_pendingAutoTour` and opens when
			// the user reaches a named route.
			const startOn = Array.isArray(tour && tour.startOn) ? tour.startOn.map(String) : []
			if (startOn.length > 0) {
				return !!routeName && startOn.includes(String(routeName))
			}
			const page = this.firstStepPage(tour)
			if (!page) {
				return true
			}
			return !!routeName && String(routeName) === page
		},

		/**
		 * Resolve, scroll to, and measure the active step's target, then install
		 * the step's advance watcher.
		 *
		 * @return {void}
		 */
		locateTarget() {
			this.teardownStep()
			if (!this.step || this.isCentered) {
				this.rect = null
				this.focusCard()
				this.armDelay()
				return
			}
			const el = this.resolveTarget(this.step)
			// A step's target belongs to the page it was first found on. The
			// same `index-add` button exists on every list page, and a step
			// left half-done on Products used to spotlight the Clients page's
			// button too, inviting a click that belonged to another step.
			const kind = (this.step.target && this.step.target.kind) || ''
			const routeName = this.$route ? this.$route.name : null
			if (el && kind !== 'page' && kind !== 'nav-item' && routeName) {
				if (this._homeRoute === null) {
					this._homeRoute = routeName
				} else if (this._homeRoute !== routeName) {
					this.offPage = true
					this.targetEl = null
					this.rect = null
					return
				}
			}
			this.offPage = false
			this.targetEl = el
			if (!el) {
				// CnAppNav builds the Settings foldout's entries when it first
				// opens: open it, then look again once they have rendered.
				if ((kind === 'nav-item' || kind === 'page') && this.openUnbuiltSettings()) {
					this.rect = null
					this.$nextTick(() => this.locateTarget())
					return
				}
				// CnAppNav builds a closed group's entries only when it opens:
				// open the group that holds the ref, then look again.
				if (kind === 'nav-item' && this.openUnbuiltGroup(this.step.target.ref)) {
					this.rect = null
					this.$nextTick(() => this.locateTarget())
					return
				}
				// Optional step whose target is absent → skip; else wait for it.
				if (this.step.optional) {
					this.skipAbsentStep()
					return
				}
				// Genuinely not in the DOM (nothing to reveal) — wait for it to
				// appear. A target hidden by a collapsed nav group is handled by
				// computeRect()'s zero-size check below instead, since `el` is
				// resolvable there and revealTarget() can walk up from it.
				this.observeForTarget()
				this.rect = null
				return
			}
			try {
				el.scrollIntoView({ block: 'center', inline: 'center' })
			} catch { /* jsdom */ }
			this.computeRect()
			this.armStep(el)
			// The ResizeObserver only fires when the target itself resizes. A nav
			// item can MOVE (siblings render/settle after mount) without resizing,
			// leaving a stale cutout one row off. Re-measure across the next few
			// frames so the spotlight tracks the settled position, and keep
			// tracking it afterwards for content that arrives later still.
			this.scheduleSettleRemeasure()
			this.trackTargetLayout()
		},

		/**
		 * Open the closed menu group whose children include `ref`.
		 *
		 * CnAppNav stamps each group with `data-cn-children` (its children's
		 * menu ids and routes) and builds no child entries while the group is
		 * closed. Opened at most once per step, so a group the user closes
		 * again is not reopened in a loop.
		 *
		 * @param {string} ref The step's target ref.
		 * @return {boolean} Whether a group was opened.
		 */
		openUnbuiltGroup(ref) {
			if (this._groupOpenAttempted || typeof ref !== 'string' || ref === '' || typeof document === 'undefined') {
				return false
			}
			const groups = document.querySelectorAll('[data-cn-children]')
			for (const group of groups) {
				const refs = (group.getAttribute('data-cn-children') || '').split(' ')
				if (!refs.includes(ref) || group.classList.contains('app-navigation-entry--opened')) {
					continue
				}
				const toggle = group.querySelector('button.icon-collapse, .app-navigation-entry__children-toggle')
				if (!toggle || typeof toggle.click !== 'function') {
					continue
				}
				this._groupOpenAttempted = true
				toggle.click()
				return true
			}
			return false
		},

		/**
		 * Open the navigation's Settings foldout when its entries are not built yet.
		 *
		 * @return {boolean} Whether a foldout was opened.
		 */
		openUnbuiltSettings() {
			const foldout = typeof document !== 'undefined' ? document.querySelector('[data-testid="cn-nav-settings"]') : null
			if (!foldout || foldout.querySelector('.cn-app-nav__settings-list')) {
				return false
			}
			const toggle = foldout.querySelector('button[aria-expanded]')
			if (!toggle || typeof toggle.click !== 'function') {
				return false
			}
			toggle.click()
			return true
		},

		/**
		 * Resolve a step's `target` to a DOM element, preferring stable manifest
		 * identities, then `data-walkthrough-id`/`data-testid`, then raw CSS.
		 *
		 * @param {object} step The active step.
		 * @return {Element|null} The resolved element.
		 * @spec openspec/specs/manifest-walkthrough/spec.md#requirement-req-walk-man-002-step-targeting-is-declarative-and-stable
		 */
		resolveTarget(step) {
			const tgt = step.target || {}
			const ref = tgt.ref
			const q = (sel) => {
				try {
					return document.querySelector(sel)
				} catch {
					return null
				}
			}
			const esc = (v) => (window.CSS && CSS.escape ? CSS.escape(v) : String(v).replace(/["\\]/g, '\\$&'))
			if (tgt.kind === 'selector' && tgt.selector) {
				return q(tgt.selector)
			}
			if (!ref) {
				return null
			}
			const byId = q(`[data-walkthrough-id="${esc(ref)}"]`) || q(`[data-testid="${esc(ref)}"]`)
			if (byId) {
				return byId
			}
			// Several menu entries can open the same route: dossiq's Queue,
			// Assigned to me, All cases and Workflow board all open `Cases`
			// with a different query, and the first of them in the DOM is
			// Queue, so `[data-cn-route]` alone put the "All cases" step's
			// spotlight on Queue. Among the entries for the route, the one
			// whose menu id is the ref itself (CnAppNav stamps
			// `cn-nav-entry-<menu id>`) is the entry the step names.
			if (tgt.kind === 'nav-item') {
				const named = q(`[data-cn-route="${esc(ref)}"][data-testid="cn-nav-entry-${esc(ref)}"]`)
				if (named) {
					return named
				}
			}
			if (tgt.kind === 'nav-item' || tgt.kind === 'page') {
				return q(`[data-cn-route="${esc(ref)}"]`) || q(`a[href$="#/${esc(ref)}"]`) || q(`[data-route="${esc(ref)}"]`)
			}
			if (tgt.kind === 'widget') {
				return q(`[data-widget-key="${esc(ref)}"]`) || q(`[data-widget-id="${esc(ref)}"]`)
			}
			if (tgt.kind === 'action') {
				return q(`[data-action-id="${esc(ref)}"]`)
			}
			return null
		},

		/**
		 * Expand only the collapsed nav groups that are actual ancestors of
		 * `this.targetEl` (already resolved, just `display:none`'d by a
		 * collapsed parent), instead of scanning the whole navigation.
		 * Attempted at most once per step (`_revealAttempted`, reset in
		 * teardownStep).
		 *
		 * @return {void}
		 */
		revealTarget() {
			if (this._revealAttempted || !this.targetEl) {
				return
			}
			this._revealAttempted = true
			const click = (btn) => {
				if (btn && typeof btn.click === 'function') {
					try {
						btn.click()
					} catch { /* jsdom / detached */ }
				}
			}
			// Walk every ancestor (not just .closest() jumps) since a nav group
			// and the Settings foldout use different container markup and can
			// nest either way.
			let node = this.targetEl.parentElement
			while (node) {
				if (node.classList.contains('app-navigation-entry--collapsible')) {
					click(node.querySelector('button.icon-collapse, .app-navigation-entry__children-toggle, .app-navigation-entry__collapse'))
				} else if (node.matches?.('[data-testid="cn-nav-settings"]')) {
					// NcAppNavigationSettings: CSS-module classes are hashed at
					// build time, so aria-expanded is the only stable handle on
					// its own toggle button.
					click(node.querySelector('button[aria-expanded]'))
				}
				node = node.parentElement
			}
		},

		/**
		 * Re-measure the target a few times after arming, to catch post-mount
		 * layout settling (sibling nav items rendering, fonts, etc.) that moves
		 * the target without resizing it. Cleared in teardownStep.
		 *
		 * Fast path only; later movement is caught by `trackTargetLayout()`.
		 *
		 * @return {void}
		 */
		scheduleSettleRemeasure() {
			const again = () => {
				if (this.targetEl && !this.isCentered) {
					this.computeRect()
				}
			}
			this._settleTimers = (this._settleTimers || [])
			this._settleTimers.push(setTimeout(again, 100), setTimeout(again, 300), setTimeout(again, 600))
		},

		/**
		 * Re-measure on any layout change for as long as the step is active.
		 *
		 * The settle timers above stop at 600ms; a target on a page whose content
		 * arrives from the network keeps moving after that, leaving the cutout on
		 * empty space. The MutationObserver catches inserted content, the
		 * ResizeObserver catches reflows that insert no nodes.
		 *
		 * @return {void}
		 */
		trackTargetLayout() {
			const remeasure = () => {
				if (this._remeasureRaf) {
					return
				}
				const raf = typeof window.requestAnimationFrame === 'function'
					? window.requestAnimationFrame
					: (fn) => setTimeout(fn, 16)
				this._remeasureRaf = raf(() => {
					this._remeasureRaf = null
					if (this.targetEl && !this.isCentered) {
						this.computeRect()
					}
				})
			}
			if (window.MutationObserver) {
				this._layoutObs = new MutationObserver(remeasure)
				this._layoutObs.observe(document.body, { childList: true, subtree: true })
			}
			if (window.ResizeObserver) {
				this._bodyResizeObs = new ResizeObserver(remeasure)
				this._bodyResizeObs.observe(document.body)
			}
		},

		/**
		 * Measure the target into a viewport rect.
		 *
		 * @return {void}
		 */
		computeRect() {
			if (!this.targetEl) {
				return
			}
			const r = this.targetEl.getBoundingClientRect()
			// Target present but not laid out (e.g. a nav item inside a collapsed
			// group, or a hidden element): fall back to an anchorless centered
			// coachmark — no point-sized cutout — until it becomes visible. The
			// ResizeObserver armed in armStep() recomputes when it gains size.
			if (r.width === 0 || r.height === 0) {
				// Resolved but not laid out — most often a nav item inside a
				// collapsed group. Expand the group so the ResizeObserver armed in
				// armStep() recomputes once it gains size; until then, anchorless.
				this.revealTarget()
				this.rect = null
				return
			}
			// The overlay (.cn-walkthrough) is position:fixed, but a transformed
			// ancestor (NC content area) can become its containing block, so its
			// top-left is not the viewport origin. Convert the viewport rect into
			// the overlay's coordinate space so the dim/ring/card line up with the
			// real element instead of sitting a header's height too low.
			const host = this.$el && this.$el.getBoundingClientRect ? this.$el.getBoundingClientRect() : { top: 0, left: 0 }
			// Remember the overlay's own viewport offset so placeCard can clamp
			// the coachmark against the REAL viewport even when a transformed
			// ancestor makes the position:fixed origin non-zero.
			this._hostOffset = { top: host.top, left: host.left }
			const next = { top: r.top - host.top, left: r.left - host.left, width: r.width, height: r.height }
			// `step.anchor` names an element the card is set beside instead of
			// the target (a menu step: the card beside the whole menu, the ring
			// on one entry). It is resolved like a target; absent, the target.
			const anchorEl = this.step && this.step.anchor ? this.resolveTarget({ target: this.step.anchor }) : null
			const ab = anchorEl ? anchorEl.getBoundingClientRect() : null
			const anchor = ab && ab.width > 0 && ab.height > 0
				? { top: ab.top - host.top, left: ab.left - host.left, width: ab.width, height: ab.height }
				: null
			// Bail when nothing moved: trackTargetLayout() calls this on every
			// layout change, and placeCard()'s focusCard() would otherwise steal
			// focus back from whatever the user is typing in.
			const same = (x, y) => (x === y) || (!!x && !!y && x.top === y.top && x.left === y.left && x.width === y.width && x.height === y.height)
			if (same(this.rect, next) && same(this.anchorRect, anchor)) {
				return
			}
			this.anchorRect = anchor
			this.rect = next
			this.$nextTick(() => this.placeCard())
		},

		/**
		 * Position the coachmark beside the target on a side with room for it,
		 * so it stays on-screen and off its own anchor.
		 *
		 * @spec openspec/specs/cn-walkthrough/spec.md
		 * @return {void}
		 */
		placeCard() {
			const card = this.$refs.card
			if (!card || !this.rect) {
				return
			}
			const cw = card.offsetWidth || 320
			const ch = card.offsetHeight || 160
			const gap = 12
			const vw = window.innerWidth
			const vh = window.innerHeight
			// `this.rect` and the card position live in overlay-relative space
			// (host-subtracted); the room around the target is measured against
			// the real viewport, so add the overlay's own offset back.
			const ho = this._hostOffset || { top: 0, left: 0 }
			const t = this.rect
			const a = this.anchorRect || null
			// With an anchor, a side card clears the anchor's left or right
			// edge and a card above or below clears its top or bottom edge;
			// along the other axis it stays with the target.
			const sideBox = a ? { top: t.top, height: t.height, left: a.left, width: a.width } : t
			const endBox = a ? { top: a.top, height: a.height, left: t.left, width: t.width } : t
			const r = { top: endBox.top, height: endBox.height, left: sideBox.left, width: sideBox.width }
			const room = {
				bottom: vh - (r.top + ho.top + r.height) - gap * 2,
				top: r.top + ho.top - gap * 2,
				right: vw - (r.left + ho.left + r.width) - gap * 2,
				left: r.left + ho.left - gap * 2,
			}
			const opposite = { bottom: 'top', top: 'bottom', left: 'right', right: 'left' }
			const fits = (side) => room[side] >= (side === 'top' || side === 'bottom' ? ch : cw)
			const wanted = this.step.placement && this.step.placement !== 'auto' ? this.step.placement : 'bottom'
			let placement = room[wanted] === undefined ? 'bottom' : wanted
			if (!fits(placement)) {
				// The other side of the same axis, then below or above the
				// target, and when nothing fits the side with the most room, so
				// the card covers as little of its own anchor as possible.
				placement = [opposite[placement], 'bottom', 'top'].find(fits)
					|| (room.bottom >= room.top ? 'bottom' : 'top')
			}
			let top
			let left
			if (placement === 'bottom') {
				top = endBox.top + endBox.height + gap
				left = t.left
			} else if (placement === 'top') {
				top = endBox.top - gap - ch
				left = t.left
			} else if (placement === 'left') {
				top = t.top
				left = sideBox.left - gap - cw
			} else {
				top = t.top
				left = sideBox.left + sideBox.width + gap
			}
			// Clamp to the viewport, in overlay-relative space (ADR-062: the
			// coachmark is always fully on-screen).
			left = Math.max(gap - ho.left, Math.min(left, vw - cw - gap - ho.left))
			top = Math.max(gap - ho.top, Math.min(top, vh - ch - gap - ho.top))
			this.cardPlacement = placement
			this.cardPos = { top, left }
			this.focusCard()
		},

		/**
		 * Move focus to the coachmark's first control (focus management / a11y).
		 *
		 * @return {void}
		 */
		focusCard() {
			// Never take focus from an open app dialog.
			if (this.appModalOpen) {
				return
			}
			this.$nextTick(() => {
				const btn = this.$refs.firstBtn && this.$refs.firstBtn.$el
				if (btn && typeof btn.focus === 'function') {
					btn.focus()
				}
			})
		},

		/**
		 * Install the advance watcher for the active step (click / element / delay;
		 * route + object-created are global listeners installed at mount).
		 *
		 * @param {Element} el The resolved target.
		 * @return {void}
		 */
		armStep(el) {
			const a = this.step.advanceOn || {}
			if (a.type === 'click-target' && el) {
				this._clickHandler = () => this.signal({ kind: 'click' })
				el.addEventListener('click', this._clickHandler, { once: true })
			}
			// Recompute the cutout when the target's size changes — covers a target
			// that starts hidden/zero-size (e.g. inside a collapsed nav group) and
			// becomes visible while the step is active.
			if (el && window.ResizeObserver) {
				this._resizeObs = new ResizeObserver(() => this.computeRect())
				this._resizeObs.observe(el)
			}
			this.armDelay()
		},

		/**
		 * Arm the delay timer for a `delay` advance.
		 *
		 * @return {void}
		 */
		armDelay() {
			const a = (this.step && this.step.advanceOn) || {}
			if (a.type === 'delay') {
				this._delayTimer = setTimeout(() => this.signal({ kind: 'delay' }), a.ms || 1500)
			}
		},

		/**
		 * Watch the DOM until an `element-appears` (or a not-yet-mounted) target
		 * resolves, then re-locate.
		 *
		 * @return {void}
		 */
		observeForTarget() {
			this._observer = new MutationObserver(() => {
				const el = this.resolveTarget(this.step)
				if (el) {
					this._observer.disconnect()
					this._observer = null
					if (this.step.advanceOn && this.step.advanceOn.type === 'element-appears') {
						this.signal({ kind: 'element' })
					} else {
						this.locateTarget()
					}
				}
			})
			this._observer.observe(document.body, { childList: true, subtree: true })
		},

		/**
		 * Tear down the current step's watchers/timers/listeners.
		 *
		 * @return {void}
		 */
		teardownStep() {
			this._revealAttempted = false
			this._groupOpenAttempted = false
			// computeRect()'s bail-when-unchanged optimisation must not survive
			// into the next step, or a same-geometry target never re-runs
			// placeCard()/focusCard() on step change.
			this.rect = null
			if (this._observer) {
				this._observer.disconnect()
				this._observer = null
			}
			if (this._resizeObs) {
				this._resizeObs.disconnect()
				this._resizeObs = null
			}
			if (this._layoutObs) {
				this._layoutObs.disconnect()
				this._layoutObs = null
			}
			if (this._bodyResizeObs) {
				this._bodyResizeObs.disconnect()
				this._bodyResizeObs = null
			}
			if (this._remeasureRaf) {
				const cancel = typeof window.cancelAnimationFrame === 'function' ? window.cancelAnimationFrame : clearTimeout
				cancel(this._remeasureRaf)
				this._remeasureRaf = null
			}
			if (this._delayTimer) {
				clearTimeout(this._delayTimer)
				this._delayTimer = null
			}
			if (this._settleTimers) {
				this._settleTimers.forEach(clearTimeout)
				this._settleTimers = null
			}
			if (this.targetEl && this._clickHandler) {
				this.targetEl.removeEventListener('click', this._clickHandler)
				this._clickHandler = null
			}
		},

		/**
		 * Advance the tour one step, completing on the last step.
		 *
		 * @return {void}
		 */
		advance() {
			/**
			 * @event advance Emitted when the user advances the tour.
			 * @type {{ stepId: string }}
			 */
			this.$emit('advance', { stepId: this.step && this.step.id })
			const wasLast = this.isLast
			this.wt.next()
			if (wasLast) {
				/**
				 * @event complete Emitted when the last step is passed.
				 */
				this.$emit('complete')
			}
		},

		back() {
			this.wt.back()
		},

		/**
		 * Feed an advance signal to the engine. A signal that passes the last
		 * step ends the tour, so `complete` is emitted as Next does, and the
		 * host records the tour as finished.
		 *
		 * @param {object} signal The advance signal (see `useWalkthrough().notify`).
		 * @return {void}
		 */
		signal(signal) {
			const wasLast = this.isLast
			if (this.wt.notify(signal) && wasLast) {
				this.$emit('complete')
			}
		},

		/**
		 * Skip an optional step whose target is absent. Skipping the last
		 * step ends the tour, so `complete` is emitted as Next does.
		 *
		 * @return {void}
		 */
		skipAbsentStep() {
			const wasLast = this.isLast
			this.wt.skip()
			if (wasLast) {
				this.$emit('complete')
			}
		},

		/**
		 * The coachmark's "Skip" control — ENDS the tour (it does not advance a
		 * step). Marks the tour complete so the seen-version is persisted and it
		 * won't auto-reopen, then emits `dismiss` + `complete` (ADR-062: Skip
		 * dismisses the whole tour; Next is the only control that advances).
		 * The internal per-step skip (an optional step whose target is absent)
		 * is `skipAbsentStep()`, called from `locateTarget`.
		 *
		 * @return {void}
		 */
		skip() {
			this.wt.complete()
			/**
			 * @event dismiss Emitted when the user skips (ends) the tour.
			 */
			this.$emit('dismiss')
			this.$emit('complete')
		},

		/**
		 * Execute a cross-app hand-off: complete this tour locally, then navigate
		 * the browser to the destination URL carrying a `cn_resume_tour` /
		 * `cn_resume_step` token so the destination app's useWalkthrough resumes.
		 *
		 * @return {void}
		 */
		doHandoff() {
			const h = (this.step && this.step.handoff) || {}
			if (!h.url) {
				return
			}
			const tour = h.tour || (this.wt.activeTour.value && this.wt.activeTour.value.id) || ''
			let url = h.url + (h.url.indexOf('?') === -1 ? '?' : '&') + 'cn_resume_tour=' + encodeURIComponent(tour)
			if (h.step) {
				url += '&cn_resume_step=' + encodeURIComponent(h.step)
			}
			/**
			 * @event handoff Emitted just before navigating to a cross-app destination.
			 * @type {{ app: string, url: string }}
			 */
			this.$emit('handoff', { app: h.app, url })
			this.$emit('complete')
			this.wt.complete()
			try {
				window.location.href = url
			} catch { /* jsdom */ }
		},

		/**
		 * The corner close button PAUSES the tour, like ESC and the dim. It
		 * used to complete it, and the host then wiped the saved step, so a
		 * restart began at step 1 again. Only Finish on the last step (and a
		 * host-supplied Skip) completes the tour; "Start over" in the user
		 * settings stays the way back to step 1.
		 *
		 * @spec openspec/specs/cn-walkthrough/spec.md
		 * @return {void}
		 */
		close() {
			this.onBackdrop()
		},

		/**
		 * Pause the tour from the corner X, a backdrop click or ESC. The tour
		 * hides and keeps its step; only Finish (or a host Skip) ends it.
		 * Pressing ESC used to dismiss it, and the host recorded that as
		 * "seen", so the tour never came back. The `pause` event carries
		 * where the user was, so the host can keep a paused tour hidden on
		 * the next page load.
		 *
		 * @spec openspec/specs/cn-walkthrough/spec.md
		 * @spec openspec/specs/cn-walkthrough/spec.md
		 * @return {void}
		 */
		onBackdrop() {
			const where = {
				tourId: (this.wt.activeTour.value && this.wt.activeTour.value.id) || '',
				stepId: (this.step && this.step.id) || '',
				index: this.index,
			}
			this.wt.pause()
			/**
			 * @event pause Emitted when the user hides the tour (X, backdrop, ESC). The tour can continue later.
			 * @type {{ tourId: string, stepId: string, index: number }}
			 */
			this.$emit('pause', where)
		},
	},
}
</script>

<style scoped>
.cn-walkthrough {
	position: fixed;
	inset: 0;
	pointer-events: none;
}

.cn-walkthrough__live {
	position: absolute;
	width: 1px;
	height: 1px;
	overflow: hidden;
	clip-path: inset(50%);
}

.cn-walkthrough__dim {
	position: fixed;
	background: var(--color-modal-background, rgba(0, 0, 0, 0.5));
	pointer-events: auto;
}

.cn-walkthrough__dim--full {
	inset: 0;
}

/* Anchorless fallback for an ANCHORED step: dim everything, but do not
   intercept pointer events — the step's task requires clicking the app
   underneath (see the template comment). */
/* Lets the step's own task through — and therefore cannot be clicked to
   dismiss; ESC, the close button and Back/Finish remain (see the template). */
.cn-walkthrough__dim--passthrough {
	pointer-events: none;
}

.cn-walkthrough__ring {
	position: fixed;
	border-radius: var(--border-radius-large, 8px);
	box-shadow: 0 0 0 2px var(--color-primary-element, #0082c9);
	pointer-events: none;
}

.cn-walkthrough__card {
	position: fixed;
	box-sizing: border-box;
	width: 320px;
	max-width: calc(100vw - 24px);
	max-height: calc(100vh - 24px);
	overflow-y: auto;
	background: var(--color-main-background);
	color: var(--color-main-text);
	border-radius: var(--border-radius-large, 8px);
	box-shadow: 0 2px 12px var(--color-box-shadow, rgba(0, 0, 0, 0.3));
	padding: 16px;
	pointer-events: auto;
}

.cn-walkthrough__card--docked {
	inset-block-end: 16px;
	inset-inline-start: 16px;
}

.cn-walkthrough__close {
	/* !important beats NcButton's own `position: relative`, which would otherwise
	   leave the close button in-flow at the card's top-left. */
	position: absolute !important;
	top: 8px;
	inset-inline-end: 8px;
	inset-inline-start: auto;
	z-index: 1;
}

.cn-walkthrough__counter {
	font-size: 0.8125rem;
	color: var(--color-text-maxcontrast);
	margin-bottom: 4px;
	/* Keep the counter/title clear of the absolutely-positioned close button. */
	padding-inline-end: 32px;
}

.cn-walkthrough__title {
	margin: 0 0 6px;
	font-size: 1.1rem;
}

.cn-walkthrough__body {
	margin: 0 0 8px;
}

.cn-walkthrough__task {
	margin: 0 0 8px;
	padding: 8px;
	background: var(--color-primary-element-light, var(--color-background-hover));
	border-radius: var(--border-radius, 4px);
	font-weight: 600;
}

.cn-walkthrough__task-icon {
	margin-inline-end: 4px;
}

.cn-walkthrough__actions {
	display: flex;
	flex-wrap: wrap;
	justify-content: flex-end;
	align-items: center;
	gap: 8px;
	margin-top: 8px;
}

.cn-walkthrough__spacer {
	flex: 1 1 auto;
}

/* Board look: the coachmark draws a footer of dots and buttons under a
   hairline. A step without a target opens as a wide card near the top. */
.cn-walkthrough--board {
	--cn-walkthrough-inline: 16px;
}

/* Black at 45%, as behind a board dialog: the text colour lightened the page in
   a dark theme (#2635). */
.cn-walkthrough--board .cn-walkthrough__dim {
	background: var(--cn-dialog-backdrop, rgba(0, 0, 0, 0.45));
}

.cn-walkthrough--board .cn-walkthrough__card {
	width: 360px;
	padding: 14px var(--cn-walkthrough-inline);
	border-radius: var(--cn-board-card-radius, 12px);
	box-shadow: 0 16px 48px color-mix(in srgb, var(--cn-backdrop-ink, rgb(0, 0, 0)) 28%, transparent);
}

.cn-walkthrough--board .cn-walkthrough__card--centered {
	--cn-walkthrough-inline: 24px;
	width: 560px;
	padding-block: 22px 20px;
}

.cn-walkthrough--board .cn-walkthrough__close {
	top: 14px;
	inset-inline-end: 16px;
	--default-clickable-area: 36px;
}

.cn-walkthrough--board .cn-walkthrough__card--centered .cn-walkthrough__close {
	top: 22px;
	inset-inline-end: 24px;
}

.cn-walkthrough--board .cn-walkthrough__counter {
	margin-bottom: 4px;
	font-size: 13px;
	font-weight: 600;
}

.cn-walkthrough--board .cn-walkthrough__title {
	margin: 0 0 16px;
	font-size: 20px;
	font-weight: 700;
	line-height: 1.2;
}

.cn-walkthrough--board .cn-walkthrough__body {
	margin: 0 0 18px;
	font-size: 15px;
	line-height: 1.55;
}

.cn-walkthrough--board .cn-walkthrough__task {
	display: flex;
	align-items: center;
	gap: 8px;
	margin: 0 0 12px;
	padding: 8px 10px;
	border-radius: 8px;
	background: var(--cn-board-notice-info-ground, var(--color-primary-element-light));
	color: var(--cn-board-primary-light-ink, var(--color-primary-element-light-text));
	font-size: 14px;
}

.cn-walkthrough__keys {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 6px 8px;
	margin: 0 0 12px;
	font-size: 13px;
	line-height: 1.5;
}

.cn-walkthrough__key {
	display: inline-block;
	min-width: 14px;
	padding: 1px 7px;
	border: 1px solid var(--color-border-maxcontrast);
	border-bottom-width: 2px;
	border-radius: 6px;
	background: var(--color-main-background);
	color: var(--color-main-text);
	font: 600 12px var(--font-face, inherit);
	text-align: center;
}

.cn-walkthrough--board .cn-walkthrough__task-icon {
	margin-inline-end: 0;
}

.cn-walkthrough--board .cn-walkthrough__actions {
	gap: 10px;
	margin: 0 calc(-1 * var(--cn-walkthrough-inline));
	padding: 14px var(--cn-walkthrough-inline) 0;
	border-top: 1px solid var(--cn-board-hairline, var(--color-border));
	--default-clickable-area: 40px;
}

.cn-walkthrough--board .cn-walkthrough__dots {
	display: flex;
	gap: 6px;
	order: -2;
}

.cn-walkthrough--board .cn-walkthrough__spacer {
	order: -1;
}

.cn-walkthrough__dot {
	width: 8px;
	height: 8px;
	border-radius: 4px;
	background: var(--color-border-maxcontrast);
}

.cn-walkthrough__dot--current {
	width: 18px;
	background: var(--color-primary-element);
}
</style>
