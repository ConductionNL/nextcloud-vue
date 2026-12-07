<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div v-if="available" class="cn-buildiq-square" @keydown.esc.stop.prevent="close(true)">
		<button
			ref="square"
			type="button"
			class="cn-buildiq-square__button"
			:class="{ 'cn-buildiq-square__button--editing': editing }"
			:aria-label="label"
			:title="label"
			aria-haspopup="menu"
			:aria-expanded="open ? 'true' : 'false'"
			:aria-pressed="editing ? 'true' : 'false'"
			:aria-controls="menuId"
			data-testid="cn-buildiq-square"
			@click="toggle"
			@keydown.down.prevent="openAt('first')"
			@keydown.enter.prevent="openAt('first')"
			@keydown.up.prevent="openAt('last')">
			<svg
				viewBox="0 0 24 24"
				width="20"
				height="20"
				aria-hidden="true"
				focusable="false">
				<path fill="currentColor" d="M12 0L3 7L4.63 8.27L12 14L19.36 8.27L21 7L12 0M19.37 10.73L12 16.47L4.62 10.74L3 12L12 19L21 12L19.37 10.73M19.37 15.73L12 21.47L4.62 15.74L3 17L12 24L21 17L19.37 15.73Z" />
			</svg>
		</button>
		<ul
			v-show="open"
			:id="menuId"
			ref="menu"
			class="cn-buildiq-square__menu"
			role="menu"
			:aria-label="menuLabel || label"
			data-testid="cn-buildiq-square-menu"
			@keydown="onMenuKey">
			<li v-for="action in actions" :key="action.key" role="none">
				<a
					v-if="action.href && !action.disabled"
					:href="action.href"
					role="menuitem"
					tabindex="-1"
					class="cn-buildiq-square__item"
					:data-testid="`cn-buildiq-square-action-${action.key}`"
					@click="close(false)">
					{{ action.label }}
				</a>
				<button
					v-else
					type="button"
					role="menuitem"
					tabindex="-1"
					class="cn-buildiq-square__item"
					:aria-disabled="action.disabled ? 'true' : undefined"
					:data-testid="`cn-buildiq-square-action-${action.key}`"
					@click="choose(action)">
					{{ action.label }}
				</button>
			</li>
		</ul>
	</div>
</template>

<script>
let uid = 0

/**
 * CnBuildiqSquare — the public-safe buildiq square: the orange square with the
 * buildiq glyph that opens a menu of the host's actions (shared-widget-gallery
 * REQ-SWG-015, REQ-SWG-016). Arranging a page lives under the buildiq button
 * (Ruben, 18 Oct 2026); a portal page has no manifest editor and no Nextcloud
 * runtime, so this square takes every string as a prop and imports nothing
 * from `@nextcloud/*`.
 *
 * It renders nothing at all unless `available`. An action with `href` is a
 * link; any other action emits `action` with its key and closes the menu.
 *
 * ```vue
 * <CnBuildiqSquare
 *   :available="canEdit"
 *   :editing="editing"
 *   label="Bouwen met buildiq"
 *   :actions="[{ key: 'edit', label: 'Pagina bewerken' }, { key: 'pages', label: 'Alle pagina\'s', href: '/beheer/paginas' }]"
 *   @action="key => key === 'edit' && startEditing()" />
 * ```
 *
 * @spec openspec/changes/shared-widget-gallery/specs/buildiq-edit-shell/spec.md#requirement-a-public-safe-buildiq-square-opens-a-host-supplied-menu-req-swg-015
 */
export default {
	name: 'CnBuildiqSquare',

	props: {
		/** Whether the square is offered at all; false renders nothing. */
		available: { type: Boolean, default: false },
		/** Whether the host is editing; the square shows its pressed state. */
		editing: { type: Boolean, default: false },
		/** The square's accessible name. */
		label: { type: String, required: true },
		/** The menu's accessible name; defaults to `label`. */
		menuLabel: { type: String, default: '' },
		/**
		 * The menu's actions, in order.
		 *
		 * @type {Array<{key: string, label: string, disabled: boolean, href: string}>}
		 */
		actions: { type: Array, default: () => [] },
	},

	emits: ['action'],

	data() {
		uid++
		return { open: false, menuId: `cn-buildiq-square-menu-${uid}` }
	},

	methods: {
		items() {
			return this.$refs.menu ? Array.from(this.$refs.menu.querySelectorAll('[role="menuitem"]')) : []
		},

		enabled() {
			return this.items().filter((item) => item.getAttribute('aria-disabled') !== 'true')
		},

		toggle() {
			if (this.open) {
				this.close(false)
			} else {
				this.openAt('first')
			}
		},

		openAt(where) {
			this.open = true
			this.$nextTick(() => {
				const list = this.enabled()
				const target = where === 'last' ? list[list.length - 1] : list[0]
				if (target) {
					target.focus()
				}
			})
		},

		close(refocus) {
			if (!this.open) {
				return
			}
			this.open = false
			if (refocus && this.$refs.square) {
				this.$refs.square.focus()
			}
		},

		choose(action) {
			if (action.disabled) {
				return
			}
			/**
			 * @event action The user chose an action without `href`.
			 * @type {string}
			 */
			this.$emit('action', action.key)
			this.close(true)
		},

		// Up and Down move and wrap past disabled items, Home and End jump.
		onMenuKey(event) {
			const list = this.enabled()
			if (list.length === 0) {
				return
			}
			const at = list.indexOf(document.activeElement)
			let next = null
			if (event.key === 'ArrowDown') {
				next = list[(at + 1) % list.length]
			} else if (event.key === 'ArrowUp') {
				next = list[(at - 1 + list.length) % list.length]
			} else if (event.key === 'Home') {
				next = list[0]
			} else if (event.key === 'End') {
				next = list[list.length - 1]
			}
			if (next) {
				event.preventDefault()
				next.focus()
			}
		},
	},
}
</script>

<style scoped>
.cn-buildiq-square {
	position: relative;
	display: inline-block;
}

.cn-buildiq-square__button {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 36px;
	height: 36px;
	padding: 0;
	border: 0;
	border-radius: 0;
	background: var(--cn-buildiq-color, var(--c-orange-knvb, #c64e0b));
	color: #fff;
	cursor: pointer;
}

.cn-buildiq-square__button:focus-visible {
	outline: 2px solid currentColor;
	outline-offset: 2px;
}

.cn-buildiq-square__button--editing {
	box-shadow: inset 0 0 0 3px rgba(0, 0, 0, 0.35);
}

.cn-buildiq-square__menu {
	position: absolute;
	inset-inline-end: 0;
	z-index: 1000;
	min-width: 220px;
	margin: 4px 0 0;
	padding: 4px 0;
	border: 1px solid #d0d0d0;
	background: #fff;
	list-style: none;
	box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15);
}

.cn-buildiq-square__item {
	display: block;
	box-sizing: border-box;
	width: 100%;
	padding: 8px 16px;
	border: 0;
	background: transparent;
	color: #1a1a1a;
	font: inherit;
	text-align: start;
	text-decoration: none;
	cursor: pointer;
}

.cn-buildiq-square__item:hover,
.cn-buildiq-square__item:focus-visible {
	background: #f0f0f0;
	outline: none;
}

.cn-buildiq-square__item[aria-disabled='true'] {
	color: #767676;
	cursor: not-allowed;
}
</style>
