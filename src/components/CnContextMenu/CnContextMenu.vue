<template>
	<div class="cn-context-menu-root">
		<NcActions
			v-if="!activePanel"
			ref="actions"
			v-model:open="internalOpen"
			:manualOpen="true"
			:forceMenu="true"
			class="cn-context-menu"
			container="body"
			data-testid="cn-context-menu"
			@close="onClose"
			@closed="onClosed">
			<!-- Dynamic actions from array prop -->
			<template v-for="{ action, link } in renderedActions" :key="actionKey(action)">
				<!-- A navigate-only action is a real link, so it can be middle-clicked, opened in a new tab or copied. -->
				<NcActionLink
					v-if="link"
					:href="link.href"
					:target="link.target"
					:title="resolveTitle(action)"
					:class="{ 'cn-row-action--destructive': action.destructive }"
					:data-testid="actionTestId(action)"
					closeAfterClick
					@click="onLinkAction(action, link, $event)">
					<template v-if="action.icon" #icon>
						<CnIcon v-if="typeof action.icon === 'string'" :name="action.icon" :size="20" />
						<component :is="action.icon" v-else :size="20" />
					</template>
					{{ action.label }}
				</NcActionLink>
				<NcActionButton
					v-else
					:title="resolveTitle(action)"
					:disabled="resolveDisabled(action)"
					:class="{ 'cn-row-action--destructive': action.destructive }"
					:data-testid="actionTestId(action)"
					closeAfterClick
					@click="onAction(action)">
					<template v-if="action.icon" #icon>
						<CnIcon v-if="typeof action.icon === 'string'" :name="action.icon" :size="20" />
						<component :is="action.icon" v-else :size="20" />
					</template>
					{{ action.label }}
				</NcActionButton>
			</template>

			<!--
			@slot default
			@description Custom NcActionButton-family content rendered inside the
			NcActions menu. Use this for hardcoded buttons (Keepiq pattern) when
			the `actions` prop is empty.
		-->
			<slot />
		</NcActions>

		<!-- CUSTOM PANEL — bypass NcActions, render arbitrary slot content
		     anchored at the cursor. The `#panel:<name>` slot may contain any
		     markup (grids, inputs, custom components) without the NcActions
		     child-allowlist filter. -->
		<template v-if="activePanel && internalOpen">
			<div
				class="cn-context-menu__backdrop"
				@click="onClose"
				@contextmenu.prevent="onClose" />
			<div
				ref="panel"
				class="cn-context-menu__panel"
				role="menu"
				tabindex="-1"
				data-testid="cn-context-menu-panel"
				:data-panel="activePanel"
				@keydown.esc.stop="onClose"
				@click.stop>
				<!-- @slot panel:<name> Free-form custom panel content shown when
				     `activePanel === '<name>'`. Bypasses the NcActions child
				     allowlist — put any markup here (grids, inputs, custom
				     components, etc.). The slot name is dynamic: define one
				     `#panel:<name>` per panel you want to support. -->
				<!-- @binding {Function} back Clear `activePanel`, returning to the default action list. -->
				<!-- @binding {Function} close Close the entire menu, equivalent to clicking outside. -->
				<!-- @binding {*} targetItem The right-clicked item, forwarded from the `targetItem` prop. -->
				<slot
					:name="`panel:${activePanel}`"
					:back="back"
					:close="onClose"
					:targetItem="targetItem" />
			</div>
		</template>
	</div>
</template>

<script>
import { NcActionButton, NcActionLink, NcActions } from '@nextcloud/vue'
import { CTX_MENU_DATA_ATTR, CTX_MENU_POPPER_ATTR } from '../../composables/useContextMenu.js'
import { followItemActionLink, resolveItemActionLink } from '../../utils/actionLink.js'
import { isModifiedClick } from '../../utils/linkNavigation.js'
import { isRowActionVisible, rowActionKey, rowActionPayload, rowActionTestId, slugifyActionLabel } from '../../utils/rowActionItem.js'
import { CnIcon } from '../CnIcon/index.js'

/**
 * CnContextMenu — Right-click context menu wrapper around NcActions.
 *
 * Provides a pre-configured NcActions instance that positions itself at the
 * cursor via the `useContextMenu` composable's CSS custom properties. Accepts
 * an `actions` array for the common dynamic case (like CnRowActions), and a
 * default slot for hardcoded NcActionButton content.
 *
 * Pair with `useContextMenu()` for state management (open/close, target item,
 * cursor positioning). The composable handles the DOM attributes; this component
 * handles the NcActions template boilerplate.
 *
 * Dynamic actions (CnIndexPage pattern).
 * CnIndexPage passes the same per-row list its row actions menu renders, so the two menus always match.
 * ```vue
 * <CnContextMenu
 *   v-model:open="contextMenuOpen"
 *   :actions="rowActionsFor(contextMenuShownRow)"
 *   :target-item="contextMenuShownRow"
 *   @action="$emit('action', $event)"
 *   @close="closeContextMenu" />
 * ```
 *
 * Custom buttons via slot (Keepiq pattern)
 * ```vue
 * <CnContextMenu
 *   v-model:open="contextMenuOpen"
 *   @close="closeContextMenu">
 *   <NcActionButton close-after-click @click="onRename">
 *     <template #icon><PencilIcon :size="20" /></template>
 *     Rename
 *   </NcActionButton>
 * </CnContextMenu>
 * ```
 */
export default {
	name: 'CnContextMenu',

	components: {
		NcActions,
		NcActionButton,
		NcActionLink,
		CnIcon,
	},

	props: {
		/**
		 * Whether the context menu is open. Bind with `v-model:open` — the `.sync`
		 * modifier it replaces was removed in Vue 3 and binds nothing.
		 * Bind to `useContextMenu().isOpen`.
		 */
		open: {
			type: Boolean,
			default: false,
		},

		/**
		 * Action definitions rendered as NcActionButton items.
		 * Same format as CnRowActions: `{ label, icon?, handler?, disabled?, visible?, title?, destructive? }`.
		 * `icon` accepts either a component (rendered directly) or a string —
		 * a string is treated as an MDI name and rendered via `CnIcon` (e.g.
		 * `"Eye"`), which lets manifest (JSON) actions declare icons by name.
		 * `visible` (boolean | (targetItem) => boolean) hides the entry when falsy
		 * (default: shown). `title` (string | (targetItem) => string) renders as
		 * a native tooltip — useful for explaining why an entry is disabled.
		 * A locally decidable `visibleWhen` that is false for the target hides the entry too, as in CnRowActions.
		 * `id` is passed in the `action` payload; `builtin` marks a CnIndexPage built-in, whose testid is `cn-action-item-<id>` in every locale.
		 * `href` (URL) or `to` (vue-router location), each a value or a
		 * `(targetItem) => …` function, render the entry as a real link, with
		 * `linkTarget` as its `target`; a link emits `action` but does not call
		 * `handler`. When the entire array is empty (or all entries are filtered
		 * out), only the default slot content is rendered.
		 *
		 * @type {Array<{label: string, id: string, builtin: boolean, icon: object | string, handler: (targetItem: object) => void, disabled: boolean | ((targetItem: object) => boolean), visible: boolean | ((targetItem: object) => boolean), visibleWhen: object, title: string | ((targetItem: object) => string), destructive: boolean, href: string | ((targetItem: object) => string), to: string | object | ((targetItem: object) => string | object), linkTarget: string}>}
		 */
		actions: {
			type: Array,
			default: () => [],
		},

		/**
		 * The right-clicked item (row, folder, etc.). Passed to action `handler`
		 * and `disabled` callbacks, and included in the `action` event payload.
		 * Bind to `useContextMenu().targetItem`.
		 */
		targetItem: {
			type: [Object, String, Number],
			default: null,
		},

		/**
		 * Name of the currently-active custom panel. When set (and the menu is
		 * open), the default NcActions list is replaced by the matching
		 * `#panel:<name>` slot, rendered free-form (no NcActions child filter).
		 * Bind with `v-model:active-panel` — the component emits `update:activePanel(null)` when
		 * the panel's `back()` binding is invoked or the menu closes.
		 *
		 * @type {string|null}
		 */
		activePanel: {
			type: String,
			default: null,
		},
	},

	emits: ['action', 'close', 'closed', 'update:activePanel', 'update:open'],

	data() {
		return {
			internalOpen: this.open,
		}
	},

	computed: {
		/**
		 * Filter actions by their `visibleWhen` and `visible` gates, with the same rule CnRowActions uses.
		 * Entries without either always show.
		 *
		 * @return {Array} Visible actions for the current targetItem.
		 */
		visibleActions() {
			return this.actions.filter((action) => isRowActionVisible(action, this.targetItem))
		},

		/**
		 * Visible actions paired with the link each renders as (null for a button).
		 *
		 * @return {Array<{action: object, link: object|null}>}
		 */
		renderedActions() {
			return this.visibleActions.map((action) => ({
				action,
				// No row targeted yet (the menu is mounted before any right-click):
				// a per-row link cannot be resolved, and a href function reading
				// `row.id` would throw and blank the page (#2187).
				link: this.targetItem === null || this.targetItem === undefined || this.resolveDisabled(action) ? null : resolveItemActionLink(action, this.targetItem, this.$router),
			}))
		},
	},

	watch: {
		open(val) {
			this.internalOpen = val
		},

		internalOpen(val) {
			// Description goes ABOVE `@event`, not inline after it:
			// vue-docgen-api's event-name splitter stops at the first `:`, so
			// `@event update:open <description>` is read as one long event NAME
			// and the generated docs show an empty description.
			/**
			 * Fired whenever the menu's internal open state flips. Used by
			 * callers that bind `v-model:open` to track visibility.
			 *
			 * @event update:open
			 * @type {boolean}
			 */
			this.$emit('update:open', val)

			if (val) {
				this.tagPopper()
				this.startOutsideWatch()
			} else {
				this.stopOutsideWatch()
				// NcActions' `@closed` never fires (see `onClosed`), so drop the
				// "a context menu is open" attribute here. The CSS vars stay put
				// — the hide animation still needs the transform, and the next
				// `open()` overwrites them before the popper shows again.
				document.documentElement.removeAttribute(CTX_MENU_DATA_ATTR)
			}
		},
	},

	mounted() {
		// NcActions renders its own NcButton as the popover trigger; the menu
		// opens only via right-click (via `:open.sync`), so the button is
		// offscreen-positioned (see the `.cn-context-menu` rule below).
		//
		// Use `inert` rather than `aria-hidden`: when the menu is dismissed
		// without picking an item, NcPopover's focus-trap restores focus to the
		// trigger button. With `aria-hidden` that produces a "Blocked
		// aria-hidden on an element because its descendant retained focus"
		// warning (focused element must not be hidden from AT). `inert` both
		// hides the button from the accessibility tree *and* makes it
		// unfocusable, so the trap's focus restore falls back to <body> instead
		// of landing on a hidden element. (The button never needs focus — the
		// menu opens via `:open.sync`, not by focusing the trigger.)
		const trigger = this.$el?.querySelector('.action-item__menutoggle')
		if (trigger) {
			trigger.setAttribute('inert', '')
		}

		// Silence NcPopover's dev-mode a11y warning for this specific instance.
		//
		// NcPopover (when `window.OC?.debug` is on) calls
		// `tabbable(triggerContainer)[0]` on every open and warns
		// "It looks like you are using a custom button as a <NcPopover>
		// trigger…" if nothing tabbable is found. We *are* using NcButton —
		// the warning's escape hatch — but the button is offscreen-positioned
		// and tabbable's visibility checks won't reliably find it across
		// browsers (Chromium's `Element.checkVisibility()` excludes some
		// offscreen / clipped elements). The advice in the warning ("bind
		// #trigger slot attrs") doesn't apply: NcActions controls its own
		// trigger and doesn't expose a `#trigger` slot to override.
		//
		// Neutralising the check on our own NcPopover instance (one level
		// down inside NcActions) leaves every other popover untouched and
		// keeps the check live for real custom triggers elsewhere.
		//
		// Vue 3: `this.$children` was removed (it hard-errors under @vue/compat
		// MODE 3 with "INSTANCE_CHILDREN compat has been disabled"), so reach the
		// NcActions instance through an explicit template ref instead.
		const ncActions = this.$refs.actions
		const ncPopover = ncActions?.$refs?.popover
		if (ncPopover) {
			ncPopover.checkTriggerA11y = () => {}
		}

		this.tagPopper()

		// Mounting with `open` already true never trips the watcher.
		if (this.internalOpen) {
			this.startOutsideWatch()
		}
	},

	beforeUnmount() {
		this.stopOutsideWatch()
	},

	methods: {
		/**
		 * Mark this menu's own popper element so the cursor-positioning CSS in
		 * `src/css/context-menu.css` can target it — and nothing else.
		 *
		 * That CSS used to key on the `<html>` data attribute alone, which
		 * matches *every* `.v-popper__popper` in the document: any other popover
		 * alive while a context menu was open (a table row's actions menu, most
		 * visibly) got dragged to the last right-click coordinates.
		 *
		 * The marker has to be applied imperatively — NcActions hardcodes
		 * `popoverBaseClass: 'action-item__popper'` on its NcPopover and spreads
		 * no `$attrs` onto it, so there is no prop to pass one in through.
		 *
		 * It must be an *attribute*, not a class. floating-vue binds a dynamic
		 * `class` on this element (`--shown` / `--hidden` / `--show-from` / …)
		 * and Vue's `patchClass` assigns `el.className` wholesale, so a class
		 * added here is wiped the first time the popper opens — the rule then
		 * matches nothing and the menu renders at its offscreen trigger. Vue
		 * only patches props present in the vnode, so an attribute it never
		 * renders is left alone.
		 *
		 * The element itself is stable: floating-vue keeps one `$_popperNode`
		 * and `appendChild`s it into the container on first show, so marking it
		 * once at `mounted()` holds for the component's lifetime. Re-running on
		 * open is a cheap, idempotent guard for a not-yet-ready ref chain.
		 *
		 * @return {void}
		 */
		tagPopper() {
			const el = this.$refs.actions?.$refs?.popover?.getPopoverContentElement?.()
			el?.setAttribute?.(CTX_MENU_POPPER_ATTR, '')
		},

		/**
		 * Start watching for a press outside the menu. Driven from both the
		 * `internalOpen` watcher and `mounted()`, because a consumer may mount
		 * with `open` already true — in which case there is no state transition
		 * for the watcher to see.
		 *
		 * @return {void}
		 */
		startOutsideWatch() {
			// nextTick: the contextmenu/click that opened the menu is still
			// propagating and would dismiss it again on the same gesture.
			this.$nextTick(() => {
				if (this.internalOpen) {
					// CAPTURE. A canvas that swallows its own mousedown never lets it
					// bubble to document, so a menu opened over one could not be
					// dismissed by clicking the canvas — Vue Flow's d3-zoom pane calls
					// stopImmediatePropagation, which is exactly that shape.
					document.addEventListener('mousedown', this.onDocumentMouseDown, true)
				}
			})
		},

		/**
		 * Stop watching for outside presses.
		 *
		 * @return {void}
		 */
		stopOutsideWatch() {
			document.removeEventListener('mousedown', this.onDocumentMouseDown, true)
		},

		/**
		 * Close the menu when the press lands outside it.
		 *
		 * NcActions has to run in `manual-open` mode here (the menu is opened
		 * from a right-click via the `open` prop, not by activating the trigger
		 * button). `@nextcloud/vue` 9 couples that mode to
		 * `noCloseOnClickOutside: this.manualOpen`, and NcPopover derives
		 * `autoHide: !noCloseOnClickOutside && closeOnClickOutside` — so the
		 * popper's own outside-click dismissal is switched off and nothing else
		 * closes the menu. v8 only cleared the popper's open `triggers`, leaving
		 * autoHide intact, which is why dismissing worked before the Vue 3
		 * upgrade. NcActions spreads no `$attrs` onto NcPopover, so the prop
		 * cannot be overridden from outside — hence handling it here.
		 *
		 * @param {MouseEvent} event The document mousedown.
		 * @return {void}
		 */
		onDocumentMouseDown(event) {
			if (!this.internalOpen || this.isInsideMenu(event.target)) {
				return
			}
			this.onClose()
		},

		/**
		 * Whether a node sits inside the menu's own surface — the custom panel,
		 * or the popper NcActions teleports to `container="body"` (so it is not
		 * inside `this.$el` and `contains()` on the root would miss it).
		 *
		 * @param {EventTarget} target The event target to test.
		 * @return {boolean} True when the target belongs to this menu.
		 */
		isInsideMenu(target) {
			if (!(target instanceof Node)) {
				return false
			}
			if (this.$refs.panel?.contains(target)) {
				return true
			}
			const content = this.$refs.actions?.$refs?.popover?.getPopoverContentElement?.()
			if (content?.contains(target)) {
				return true
			}
			// Fallback for when the popover ref chain is unavailable —
			// `action-item__popper` is the base class NcActions gives its popper.
			return target instanceof Element && !!target.closest('.action-item__popper')
		},

		resolveDisabled(action) {
			if (typeof action.disabled === 'function') {
				return action.disabled(this.targetItem)
			}
			return !!action.disabled
		},

		/**
		 * Resolve the `title` field on an action descriptor — supports both
		 * a static string and a function `(targetItem) => string`. Returns
		 * undefined when no title is provided so the attribute isn't rendered.
		 *
		 * @param {object} action The action descriptor.
		 * @return {string|undefined} The tooltip text, or undefined.
		 */
		resolveTitle(action) {
			if (typeof action.title === 'function') {
				return action.title(this.targetItem) || undefined
			}
			return action.title || undefined
		},

		/**
		 * Slugify an action label for use in stable `data-testid` selectors.
		 * Lowercase, kebab-case, strip non-alphanumeric.
		 *
		 * @param {string} label The action's display label.
		 * @return {string} kebab-case slug suitable for a testid suffix.
		 */
		slugifyLabel(label) {
			return slugifyActionLabel(label)
		},

		/**
		 * The entry's `data-testid`: `cn-action-item-<id>` for a built-in, the label slug otherwise.
		 *
		 * @param {object} action The action descriptor.
		 * @return {string} The testid.
		 */
		actionTestId(action) {
			return rowActionTestId(action)
		},

		/**
		 * The entry's render key: `builtin:<id>` for a built-in, the label otherwise.
		 *
		 * @param {object} action The action descriptor.
		 * @return {string} The key.
		 */
		actionKey(action) {
			return rowActionKey(action)
		},

		onAction(action) {
			if (action.handler && typeof action.handler === 'function') {
				action.handler(this.targetItem)
			}
			/**
			 * @event action User picked an entry from the menu. The action's own `handler(targetItem)` (when present) ran synchronously before this event fires; the event lets parents observe / log the choice. Payload: `action` (the label), the target as `row`, the action's `id` when it has one, and `builtin: true` for a CnIndexPage built-in.
			 * @type {{ action: string, row: object|null, id?: string, builtin?: boolean }}
			 */
			this.$emit('action', rowActionPayload(action, this.targetItem))
		},

		/**
		 * A link entry was clicked: route a plain in-app click, leave the rest to
		 * the browser, and emit `action` as a button would. The `handler` is not
		 * called, since navigating is what the link already does. A modified
		 * click opens a new tab, so nothing is emitted in this one.
		 *
		 * @param {object} action The action descriptor.
		 * @param {object} link The resolved link.
		 * @param {MouseEvent} event The click event.
		 */
		onLinkAction(action, link, event) {
			if (isModifiedClick(event)) {
				return
			}
			followItemActionLink(event, link, this.$router)
			this.$emit('action', rowActionPayload(action, this.targetItem))
		},

		onClose() {
			this.internalOpen = false
			if (this.activePanel) {
				this.$emit('update:activePanel', null)
			}
			/**
			 * @event close Fired when the menu starts closing (before the popper's hide animation). This is the reliable one — prefer it over `closed`.
			 */
			this.$emit('close')
		},

		/**
		 * Clear the active panel and return to the default action list.
		 * Exposed to custom panel slots via the `back` scope binding.
		 */
		back() {
			// Description above the tag — see the note on `update:open`.
			/**
			 * Emitted with `null` to clear the active panel — fired by the
			 * panel's `back()` binding and whenever the menu closes while a
			 * panel is open. Bind with `v-model:active-panel`.
			 *
			 * @event update:activePanel
			 * @type {null}
			 */
			this.$emit('update:activePanel', null)
		},

		/**
		 * Fires after the popper's hide animation completes.
		 *
		 * IT MUST NOT CLEAR THE CURSOR POSITION, and it used to. This fires LATE
		 * — a whole hide animation late — so a second click on the same target
		 * reopens the menu before it arrives, and the tear-down then strips the
		 * coordinates that reopen had just written. The transform resolves
		 * against undefined vars and the menu lands in the corner, on every open
		 * after the first.
		 *
		 * It was dead code when written: `@nextcloud/vue` 9 bound `onAfterClose`
		 * against an NcPopover that only emitted `afterHide`. 9.11.0 binds
		 * `onAfterHide`, so it runs now, and a tear-down nothing needed became a
		 * bug. Nothing needs it still: positioning is scoped to this menu's own
		 * popper (see `tagPopper`), the data attribute is dropped in the
		 * `internalOpen` watcher, the next `open()` overwrites the vars, and the
		 * composable's unmount hook clears them for good.
		 */
		onClosed() {
			/**
			 * @event closed Intended to fire after the popper's hide animation completes. Does not currently fire — `@nextcloud/vue` 9's NcActions listens for an `afterClose` event NcPopover never emits. Use `close` instead.
			 */
			this.$emit('closed')
		},
	},
}
</script>

<style scoped>
/* Selector is deliberately two classes deep. `.cn-context-menu` lands on
   NcActions' root, which NcActions itself styles as `.action-item[data-v-…]
   { position: relative; display: inline-block }`. Scoped CSS appends the attr
   to the last compound only, so a bare `.cn-context-menu` tied that rule at
   specificity (0,2,0) and lost on injection order — the trigger stayed
   `position: relative`, so it kept its in-flow box (top/left just offset it
   visually) and showed up as a full-width ~34px-tall phantom row between the
   table and the pagination on CnIndexPage. Adding the parent class makes this
   (0,3,0) so it wins regardless of order. */
.cn-context-menu-root > .cn-context-menu {
	/* Hide the NcActions trigger button — menu opens only via right-click.
	   Off-screen rather than display:none / visibility:hidden so NcPopover's
	   a11y check (`tabbable(triggerContainer)[0]`) still finds the NcButton
	   and the "custom button as a <NcPopover> trigger" warning stays quiet.
	   Avoid `clip` / `clip-path` here — modern browsers' `Element.checkVisibility()`,
	   which tabbable calls into, treats those as invisible. Pure offscreen
	   positioning leaves the element fully "visible" to layout while being
	   off the user's screen. */
	position: absolute;
	top: -9999px;
	left: -9999px;
	opacity: 0;
	pointer-events: none;
}

.cn-context-menu__backdrop {
	position: fixed;
	inset: 0;
	z-index: 9998;
}

.cn-context-menu__panel {
	position: fixed;
	top: var(--cn-ctx-menu-y, 0);
	left: var(--cn-ctx-menu-x, 0);
	z-index: 9999;
	min-width: 220px;
	padding: 4px;
	background: var(--color-main-background);
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large, 12px);
	box-shadow: 0 1px 5px rgba(0, 0, 0, 0.2);
	outline: none;
}
</style>
