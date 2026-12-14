<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<CnWidgetStyleEditorModal
		:show="open"
		:widget="widget"
		:deletable="deletable"
		:tabbed="layout === 'tabs'"
		:sectioned="layout === 'sections'"
		:appearance="appearance"
		:title="shownTitle"
		:kicker="pageName"
		:fileUploadFn="fileUploadFn"
		:calendarsFetcher="calendarsFetcher"
		:languages="languages"
		:dataContext="dataContext"
		:uploadFn="uploadFn"
		:notices="notices"
		data-testid="cn-widget-settings"
		@save="$emit('save', $event)"
		@close="$emit('close')"
		@delete="$emit('delete', $event)"
		@dismissNotice="dismissNotice" />
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import CnWidgetStyleEditorModal from './CnWidgetStyleEditorModal.vue'
import { getWidgetTypeEntry } from '../components/CnWidgetGrid/dashboardWidgetRegistry.js'

/**
 * CnWidgetSettingsModal — the one settings window for a placed widget in every
 * Conduction widget builder (hydra change shared-page-editor-kit, board
 * LpConfigureWidget). One scrolling form, as the board draws it: under Content
 * the widget type's own form from `dashboardWidgetRegistry` (its `form`), under
 * Appearance the shared chrome: title, background, border, padding, header and
 * icon. `layout="tabs"` puts the two on tabs instead. A type without a form
 * shows the appearance alone, without headings or tabs.
 *
 * Save writes the draft onto `widget` (its `content`, `styleConfig`,
 * `showTitle`, `customTitle`, `customIcon`) and emits `save` with it; a form
 * that reports errors blocks Save and brings the form back into view (on tabs: opens Content). Cancel never
 * changes the widget.
 *
 * It is the full face of `CnWidgetStyleEditorModal`, which keeps working
 * as it was for the apps that still use it.
 *
 * ```vue
 * <CnWidgetSettingsModal
 *   :open="editing !== null"
 *   :widget="editing"
 *   :page-name="dashboard.name"
 *   @save="savePlacement"
 *   @delete="askRemoval"
 *   @close="editing = null" />
 * ```
 *
 * @spec openspec/changes/shared-page-editor-kit (hydra): one settings window
 */
export default {
	name: 'CnWidgetSettingsModal',

	components: { CnWidgetStyleEditorModal },

	props: {
		/** Whether the window is open. Opening it re-seeds the draft from `widget`. */
		open: { type: Boolean, default: false },
		/**
		 * The placed widget: `type`, `content`, `styleConfig` and the chrome fields. Written on Save.
		 *
		 * @type {{type: string, content: object, styleConfig: object, showTitle: boolean, customTitle: string, customIcon: string, title: string}}
		 */
		widget: { type: Object, required: true },
		/** The page the widget is on, shown above the title. */
		pageName: { type: String, default: '' },
		/** The title; defaults to "Widget settings: <type>" (the type's registry name), or "Widget settings". */
		title: { type: String, default: '' },
		/**
		 * `sections` (default, board LpConfigureWidget): one scrolling form with a Content and an
		 * Appearance heading. `tabs`: the two on tabs.
		 *
		 * @type {'sections'|'tabs'}
		 */
		layout: {
			type: String,
			default: 'sections',
			validator: (value) => ['sections', 'tabs'].includes(value),
		},

		/** Offer the Appearance part (the chrome). Off for a host that stores only the type's content; a type registered `noChrome` never shows it. Without it Save writes only `content`. */
		appearance: { type: Boolean, default: true },
		/** Whether to offer Delete (off for a compulsory widget). */
		deletable: { type: Boolean, default: true },
		/**
		 * Upload transport handed to the type's form (image and file fields).
		 *
		 * @type {((file: File) => Promise<{url: string}>)|null}
		 */
		fileUploadFn: { type: Function, default: null },
		/**
		 * Calendar list loader handed to the type's form (calendar widgets).
		 *
		 * @type {(() => Promise<Array<{key: string, name: string, color: string}>>)|null}
		 */
		calendarsFetcher: { type: Function, default: null },
		/**
		 * The page's languages: a language switch, and the title and the type form's texts edit one language at a time.
		 *
		 * @type {{primary: string, available: string[]}|null}
		 */
		languages: { type: Object, default: null },
		/**
		 * The page's object context `{ register, schema }`, provided to the type's form as
		 * `cnObjectContext` (a data form then loads that schema). Null keeps the surrounding context.
		 *
		 * @type {{register: string, schema: string}|null}
		 */
		dataContext: { type: Object, default: null },
		/**
		 * Upload transport for a custom icon.
		 *
		 * @type {((dataUrl: string) => Promise<{url: string}>)|null}
		 */
		uploadFn: { type: Function, default: null },
		/**
		 * Non-fatal notices about the widget above its form on Content, as on `CnAddWidgetModal`
		 * (`{ text, type?, id?, dismissible? }`); Dismiss emits `dismiss-notice`.
		 *
		 * @type {Array<{text: string, type?: string, id?: string, dismissible?: boolean}>}
		 */
		notices: { type: Array, default: () => [] },
	},

	emits: ['save', 'close', 'delete', 'dismiss-notice'],

	computed: {
		/**
		 * The window's title: the host's, else "Widget settings: <type>" with
		 * the type's registry name (board LpConfigureWidget), else plain.
		 *
		 * @return {string}
		 */
		shownTitle() {
			if (this.title) {
				return this.title
			}
			const type = this.widget?.type
			const name = type ? getWidgetTypeEntry(type)?.displayName : ''
			return name
				? t('nextcloud-vue', 'Widget settings: {type}', { type: name })
				: t('nextcloud-vue', 'Widget settings')
		},
	},

	methods: {
		t,

		dismissNotice(id) {
			/**
			 * @event dismiss-notice A notice's Dismiss was pressed: its `id`, or its index without one. The host drops it.
			 * @type {string|number}
			 */
			this.$emit('dismiss-notice', id)
		},
	},
}
</script>
