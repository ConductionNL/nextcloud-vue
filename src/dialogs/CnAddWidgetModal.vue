<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<CnDialog
		v-if="show"
		size="normal"
		:name="modalTitle"
		:kicker="kicker"
		dialogClasses="cn-add-widget-modal"
		:closeOnClickOutside="true"
		@closing="onCancel">
		<!-- Ready-made widgets the page offers (`config.userWidgets[]`): a
		     widget the app has already configured, added as it is. -->
		<section
			v-if="showPresets"
			class="cn-add-widget-modal__section cn-add-widget-modal__presets"
			data-testid="cn-add-widget-modal-presets">
			<h3 class="cn-add-widget-modal__section-title">
				{{ t('nextcloud-vue', 'Ready-made widgets') }}
			</h3>
			<ul class="cn-add-widget-modal__preset-list">
				<li v-for="preset in availablePresets" :key="preset.id">
					<NcButton
						variant="secondary"
						:data-testid="`cn-add-widget-modal-preset-${preset.id}`"
						@click="onPresetPick(preset)">
						{{ preset.label }}
					</NcButton>
				</li>
			</ul>
		</section>

		<!-- Type selector: shown only in pure-create mode (no preselected
		     type, no editing widget). -->
		<div v-if="showTypeSelect" class="cn-add-widget-modal__type">
			<label class="cn-add-widget-modal__type-label" :for="typeSelectId">
				{{ t('nextcloud-vue', 'Widget type') }}
			</label>
			<!-- A native option cannot draw an icon, so the chosen type's
			     icon stands in front of the select. -->
			<div class="cn-add-widget-modal__type-row">
				<span
					v-if="state.type"
					class="cn-add-widget-modal__type-icon"
					data-testid="widget-type-icon"
					aria-hidden="true">
					<CnWidgetIcon :name="typeIcon(state.type)" :size="20" />
				</span>
				<select
					:id="typeSelectId"
					v-model="state.type"
					class="cn-add-widget-modal__type-select"
					data-testid="widget-type-select"
					@change="onTypeSwitch">
					<option
						v-for="type in availableTypes"
						:key="type"
						:value="type"
						:data-testid="`widget-type-option-${type}`">
						{{ typeDisplayName(type) }}
					</option>
				</select>
			</div>
		</div>

		<!-- Notices about the widget being edited, from the host: a finding
		     the host made about its configuration (non-fatal), above the form. -->
		<div
			v-if="notices.length > 0 || $slots.notices"
			class="cn-add-widget-modal__notices"
			data-testid="cn-add-widget-modal-notices">
			<!-- @slot Extra notices above the form; replaces nothing, follows the `notices` prop. -->
			<NcNoteCard
				v-for="(notice, index) in notices"
				:key="notice.id || index"
				:type="noticeType(notice)"
				data-testid="cn-add-widget-modal-notice">
				<div class="cn-add-widget-modal__notice">
					<span class="cn-add-widget-modal__notice-text">{{ notice.text }}</span>
					<NcButton
						v-if="notice.dismissible"
						variant="tertiary"
						:aria-label="t('nextcloud-vue', 'Dismiss')"
						:title="t('nextcloud-vue', 'Dismiss')"
						data-testid="cn-add-widget-modal-notice-dismiss"
						@click="$emit('dismiss-notice', notice.id ?? index)">
						<template #icon>
							<Close :size="20" />
						</template>
					</NcButton>
				</div>
			</NcNoteCard>
			<slot name="notices" />
		</div>

		<!-- The language the text fields edit (board LpWidgetInstellen), only
		     when the dashboard has more than one language. Every other
		     control is the same for every language. -->
		<CnLanguageSwitch
			v-if="showLanguageSwitch"
			v-model="activeLanguage"
			:options="languageOptions"
			:primary="languageState.primary"
			:help="languageSwitchHelp"
			testIdPrefix="cn-add-widget-modal" />

		<!-- Active per-type sub-form. Driven by `<component :is>` from the
		     shared registry; sub-forms expose `validate()` and either an
		     `assembledContent` getter or `@update:content` events. -->
		<section
			v-if="activeSubFormComponent"
			class="cn-add-widget-modal__section cn-add-widget-modal__form"
			data-testid="cn-add-widget-modal-content">
			<h3 class="cn-add-widget-modal__section-title">
				{{ t('nextcloud-vue', 'Content') }}
			</h3>
			<!-- A lazily registered form is on its way: say so instead of an
			     empty section (nextcloud-vue#2812). -->
			<div
				v-if="activeFormLoading"
				class="cn-add-widget-modal__form-loading"
				role="status"
				data-testid="cn-add-widget-modal-form-loading">
				<NcLoadingIcon :size="20" />
				<span>{{ t('nextcloud-vue', 'Loading…') }}</span>
			</div>
			<NcNoteCard
				v-else-if="activeFormFailed"
				type="error"
				data-testid="cn-add-widget-modal-form-failed">
				<div class="cn-add-widget-modal__notice">
					<span class="cn-add-widget-modal__notice-text">{{ t('nextcloud-vue', 'The settings for this widget could not be loaded.') }}</span>
					<NcButton
						variant="secondary"
						data-testid="cn-add-widget-modal-form-retry"
						@click="retryActiveForm">
						{{ t('nextcloud-vue', 'Try again') }}
					</NcButton>
				</div>
			</NcNoteCard>
			<component
				:is="activeSubFormComponent"
				ref="activeSubForm"
				:key="state.type"
				:editingWidget="state.editingWidget"
				:value="state.content"
				:fileUploadFn="fileUploadFn"
				:calendarsFetcher="calendarsFetcher"
				@update:content="onContentUpdate" />
		</section>
		<div v-else class="cn-add-widget-modal__empty">
			{{ t('nextcloud-vue', 'No widget types available') }}
		</div>

		<!-- Widget appearance (chrome): title, background, icon. Shared with
		     every consumer so the add/edit experience is identical across apps
		     (the chrome rides alongside `content` in the submit payload). A type
		     registered with `noChrome` (e.g. the divider) has no Appearance. -->
		<section
			v-if="activeSubFormComponent && !activeTypeNoChrome && !activeTypeOwnsAppearance"
			class="cn-add-widget-modal__section cn-add-widget-modal__chrome"
			data-testid="cn-add-widget-modal-appearance">
			<h3 class="cn-add-widget-modal__section-title cn-add-widget-modal__chrome-title">
				{{ t('nextcloud-vue', 'Appearance') }}
			</h3>
			<!-- Short fields sit two per row from 720 px (board LpWidgetInstellen:
			     Titel | Kleur); a field marked --full spans both columns. -->
			<div class="cn-add-widget-modal__grid">
				<!-- Title chrome is hidden for types whose sub-form owns the title
				     (e.g. the data widget's own Title field) so there aren't two
				     title inputs. -->
				<!-- Every Appearance field has its label above its control, in one
				     style (board LpConfigureWidget: 14 px / 600, 6 px gap), so the
				     labels and the controls of a row line up (#2815, #3226). -->
				<div v-if="!activeTypeOwnsTitle" class="cn-add-widget-modal__chrome-field" data-testid="cn-add-widget-modal-title-field">
					<label :for="titleId + '-input'" class="cn-add-widget-modal__chrome-label">{{ t('nextcloud-vue', 'Title') }}</label>
					<CnTranslatableTextField
						:id="titleId + '-input'"
						:modelValue="chrome.customTitle"
						:label="t('nextcloud-vue', 'Title')"
						:labelOutside="true"
						@update:modelValue="chrome.customTitle = $event" />
				</div>
				<div v-if="!activeTypeOwnsBackground" class="cn-add-widget-modal__chrome-field" data-testid="cn-add-widget-modal-background">
					<span class="cn-add-widget-modal__chrome-label">{{ t('nextcloud-vue', 'Color') }}</span>
					<CnColorField
						:value="chrome.backgroundColor"
						@input="chrome.backgroundColor = $event" />
				</div>
				<div
					v-if="!activeTypeOwnsIcon"
					class="cn-add-widget-modal__chrome-field cn-add-widget-modal__field--full"
					data-testid="cn-add-widget-modal-icon">
					<span class="cn-add-widget-modal__chrome-label">{{ iconChromeLabel }}</span>
					<CnIconBrowser
						:value="chrome.customIcon"
						:uploadFn="uploadFn"
						allowUrl
						clearable
						@input="chrome.customIcon = $event" />
				</div>
				<NcCheckboxRadioSwitch
					v-if="!activeTypeOwnsTitle"
					class="cn-add-widget-modal__field--full"
					:modelValue="chrome.showTitle"
					data-testid="cn-add-widget-modal-show-title"
					@update:modelValue="chrome.showTitle = $event">
					{{ t('nextcloud-vue', 'Show title') }}
				</NcCheckboxRadioSwitch>
			</div>
		</section>

		<!-- Preview: the widget as it will look, for a type whose registry entry
		     sets `preview` (its renderer draws sample content under the
		     `preview` prop and sends no request), or the host's `preview` slot. -->
		<section
			v-if="activeSubFormComponent && (previewRenderer || $slots.preview)"
			class="cn-add-widget-modal__section cn-add-widget-modal__preview"
			data-testid="cn-add-widget-modal-preview">
			<h3 class="cn-add-widget-modal__section-title">
				{{ t('nextcloud-vue', 'Preview') }}
			</h3>
			<!-- @slot Replaces the drawn preview. Slot props: `type`, `content`, `chrome`. -->
			<slot name="preview"
				:type="state.type"
				:content="state.content"
				:chrome="chrome">
				<div class="cn-add-widget-modal__preview-frame" :style="previewStyle">
					<p v-if="chrome.showTitle && !activeTypeOwnsTitle" class="cn-add-widget-modal__preview-title">
						{{ previewTitle || typeDisplayName(state.type) }}
					</p>
					<component
						:is="previewRenderer"
						:key="state.type"
						:content="previewContent"
						preview />
				</div>
			</slot>
		</section>

		<template #actions>
			<!-- Why Save is off, on screen rather than only in a tooltip
			     (nextcloud-vue#3234). -->
			<p
				v-if="saveBlockedReason"
				:id="saveReasonId"
				class="cn-add-widget-modal__save-reason"
				aria-live="polite"
				data-testid="cn-add-widget-modal-save-reason">
				{{ saveBlockedReason }}
			</p>
			<NcButton variant="tertiary" :disabled="submitting" @click="onCancelButton">
				{{ t('nextcloud-vue', 'Cancel') }}
			</NcButton>
			<NcButton
				variant="primary"
				:disabled="!canSubmit || submitting"
				:title="firstError || ''"
				:aria-describedby="saveBlockedReason ? saveReasonId : undefined"
				data-testid="add-widget-save"
				@click="onSubmit">
				<template v-if="!submitting" #icon>
					<Check :size="20" />
				</template>
				{{ submitLabel }}
			</NcButton>
		</template>
	</CnDialog>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcCheckboxRadioSwitch, NcLoadingIcon, NcNoteCard } from '@nextcloud/vue'
import { computed, provide, ref } from 'vue'
import Check from 'vue-material-design-icons/Check.vue'
import Close from 'vue-material-design-icons/Close.vue'
import CnColorField from '../components/CnColorPicker/CnColorField.vue'
import CnDialog from '../components/CnDialog/CnDialog.vue'
import CnIconBrowser from '../components/CnIconBrowser/CnIconBrowser.vue'
import CnLanguageSwitch from '../components/CnLanguageSwitch/CnLanguageSwitch.vue'
import CnTranslatableTextField from '../components/CnTranslatableTextField/CnTranslatableTextField.vue'
import CnWidgetIcon from '../components/CnWidgetGrid/CnWidgetIcon.vue'
import {
	getWidgetTypeEntry,
	listUserAddableWidgetTypes,
	listWidgetTypes,
	userWidgetPresets,
} from '../components/CnWidgetGrid/dashboardWidgetRegistry.js'
import { useWidgetForm } from '../composables/useWidgetForm.js'
import { lazyComponentFailed, loadLazyComponent, resolveLazyComponent } from '../utils/lazyComponent.js'
import {
	baseLanguage,
	countWidgetTexts,
	getTranslatableContentPaths,
	resolveWidgetContent,
	resolveWidgetText,
	WIDGET_TEXT_LANGUAGE,
	widgetLanguageName,
	widgetTextLeaves,
} from '../utils/widgetText.js'

let titleIdCounter = 0
let selectIdCounter = 0

/**
 * CnAddWidgetModal — unified, isolated host (ADR-004) for both the "add a
 * dashboard widget" and "edit a dashboard widget" flows. The modal does NO API
 * and NO grid work itself; it emits `submit({type, content})` for the parent to
 * persist. Per-type fields live in sub-form components registered in the shared
 * `dashboardWidgetRegistry`.
 *
 * @spec openspec/specs/cn-widget-library/spec.md
 */
export default {
	name: 'CnAddWidgetModal',

	components: {
		CnDialog,
		NcButton,
		CnTranslatableTextField,
		NcCheckboxRadioSwitch,
		NcLoadingIcon,
		NcNoteCard,
		Check,
		Close,
		CnIconBrowser,
		CnLanguageSwitch,
		CnColorField,
		CnWidgetIcon,
	},

	props: {
		/**
		 * Toggles visibility. Going `false → true` triggers `resetForm()` (or
		 * `loadEditingWidget()` when `editingWidget` is set).
		 */
		show: {
			type: Boolean,
			default: false,
		},

		/**
		 * When set, the type `<select>` is hidden and the form opens directly
		 * on this type (toolbar deep-links).
		 */
		preselectedType: {
			type: String,
			default: null,
		},

		/**
		 * When set, the form opens on this type in create mode but the type
		 * `<select>` stays visible, so the user can still change it (a host
		 * picker that already asked which kind of widget). Ignored when
		 * `preselectedType` or `editingWidget` is set.
		 */
		initialType: {
			type: String,
			default: null,
		},

		/**
		 * Whether the host lets the user choose the type inside the modal. When
		 * false the type `<select>` never shows: the host picked the type before
		 * opening (board LpWidgetInstellen: the type is chosen in the widget
		 * picker). When true (the default, for hosts without a picker of their
		 * own) the select shows in create mode unless `preselectedType` pins it.
		 *
		 * @spec openspec/specs/widget-config-dialog-board/spec.md
		 */
		typeSelect: {
			type: Boolean,
			default: true,
		},

		/**
		 * A short line shown above the title, e.g. the name of the dashboard the
		 * widget is set up on (board LpWidgetInstellen). Empty: no kicker.
		 *
		 * @spec openspec/specs/widget-config-dialog-board/spec.md
		 */
		kicker: {
			type: String,
			default: '',
		},

		/**
		 * When set, the modal opens in edit mode: the type select is hidden
		 * (placement type is immutable) and the sub-form is pre-filled from
		 * `editingWidget.content`. Must expose `type` and `content`.
		 *
		 * @type {{type: string, content: object}|null}
		 */
		editingWidget: {
			type: Object,
			default: null,
		},

		/**
		 * Optional upload transport for the Appearance icon picker:
		 * `async (dataUrl: string) => ({ url })`. The icon picker reads the chosen
		 * file to a data URL and passes that string here. When null, the upload
		 * control is hidden and the picker still offers its catalogues, NL sets,
		 * and a URL field.
		 *
		 * @type {((dataUrl: string) => Promise<{url: string}>)|null}
		 */
		uploadFn: {
			type: Function,
			default: null,
		},

		/**
		 * Optional raw-file upload transport forwarded to the active sub-form as
		 * its `file-upload-fn`: `async (file: File) => ({ url })`. Deliberately a
		 * separate prop from `uploadFn` (which the icon picker calls with a data
		 * URL) so the File-typed transport can never reach a sub-form that expects
		 * a data URL (e.g. `CnHeaderWidgetForm.uploadFn`). Sub-forms such as the
		 * image widget defer the upload to submit and hand over the raw `File`.
		 * When null, sub-forms fall back to their own no-transport behaviour.
		 *
		 * @type {((file: File) => Promise<{url: string}>)|null}
		 */
		fileUploadFn: {
			type: Function,
			default: null,
		},

		/**
		 * Optional async fetcher returning the user's calendars
		 * (`[{key, name, color}]`) for the calendar widget's picker. Provided
		 * by the consuming app (which owns the calendar backend); when null the
		 * calendar form falls back to free-text principal entry.
		 *
		 * @type {(() => Promise<Array<{key: string, name: string, color: string}>>)|null}
		 */
		calendarsFetcher: {
			type: Function,
			default: null,
		},

		/**
		 * Non-fatal notices about the widget, shown above its form: what the
		 * host found about its configuration, e.g. a filter dimension the
		 * dashboard does not publish. Each is `{ text, type?, id?, dismissible? }`,
		 * `type` one of `warning` (default), `info`, `error`, `success`. A
		 * `dismissible` notice has a Dismiss button that emits
		 * `dismiss-notice` with its `id` (its index without one); the host
		 * drops it from `notices`.
		 *
		 * @type {Array<{text: string, type?: string, id?: string, dismissible?: boolean}>}
		 * @spec openspec/specs/add-widget-modal-notices/spec.md#requirement-the-widget-dialog-can-show-the-hosts-notices
		 */
		notices: {
			type: Array,
			default: () => [],
		},

		/**
		 * The surface the picker offers types for. `'detail-page'` surfaces
		 * detail-only types (e.g. a second `data` widget) alongside the universal
		 * widgets; the default `'app-dashboard'` lists the dashboard set. Types
		 * with no declared `surfaces` appear on every surface.
		 *
		 * @type {string}
		 */
		surface: {
			type: String,
			default: 'app-dashboard',
		},

		/**
		 * Whether this picker is being opened BY A USER for their own
		 * dashboard, rather than by an administrator editing the page for
		 * everybody. It narrows the type list to `userAddable` entries and
		 * turns on the manifest presets.
		 *
		 * @type {boolean}
		 */
		userAddableOnly: {
			type: Boolean,
			default: false,
		},

		/**
		 * The hosting page's config, read for `userWidgets[]`: its ready-made
		 * widgets are offered above the type picker in pure-create mode.
		 *
		 * @type {object|null}
		 */
		pageConfig: {
			type: Object,
			default: null,
		},

		/**
		 * Authoritative object context `{ register, schema }` for the page hosting
		 * the picker (supplied by the Buildiq edit button from the ACTIVE page's
		 * config). Provided down as `cnObjectContext` so the data sub-form resolves
		 * the right schema even though the modal teleports out of the page's
		 * ambient provide tree. Null on surfaces without a single object (e.g.
		 * dashboards).
		 *
		 * @type {{register: string, schema: string}|null}
		 */
		dataContext: {
			type: Object,
			default: null,
		},

		/**
		 * The dashboard's languages. With more than one available language the
		 * window shows a switch that picks which language the text fields edit;
		 * without it, or with one language, the fields edit plain strings.
		 *
		 * @type {{primary: string, available: string[]}|null}
		 * @spec openspec/changes/translatable-widget-text-fields/specs/translatable-widget-text-fields/spec.md#requirement-the-widget-window-has-a-language-switch-for-the-texts-req-twt-003
		 */
		languages: {
			type: Object,
			default: null,
		},
	},

	emits: [
		/** Fired on cancel button, backdrop click, or Esc key. */
		'close',
		/** Fired by the Cancel button alone, just before `close` (not by the close button, backdrop or Escape). */
		'cancel',
		/** Fired with the assembled `{type, content}` payload for the parent to persist. */
		'submit',
		/** Fired with a dismissible notice's id (its index without one) when the reader dismisses it. */
		'dismiss-notice',
	],

	setup(props) {
		// One composable instance per modal mount. The composable owns the
		// type/content/editingWidget reactive state shared with sub-forms.
		const form = useWidgetForm()
		// Publish the page's object context to the (teleported) sub-forms so the
		// data widget's property editor loads the ACTIVE page's schema, not
		// whatever ambient context the modal lands next to in the DOM.
		provide('cnObjectContext', computed(() => props.dataContext || null))
		// The language the text fields edit, published to every sub-form's
		// CnTranslatableTextField. Null without languages: plain fields.
		const activeLanguage = ref('')
		const languageState = computed(() => {
			const primary = baseLanguage(props.languages?.primary)
			if (primary === '') {
				return null
			}
			const available = [primary]
			for (const code of Array.isArray(props.languages?.available) ? props.languages.available : []) {
				const base = baseLanguage(code)
				if (base !== '' && !available.includes(base)) {
					available.push(base)
				}
			}
			const active = available.includes(activeLanguage.value) ? activeLanguage.value : primary
			return { primary, available, active }
		})
		provide(WIDGET_TEXT_LANGUAGE, languageState)
		return { form, activeLanguage, languageState }
	},

	data() {
		return {
			// Re-validation tick: `isValid` must recompute every time the
			// active sub-form's input changes. Sub-forms emit `update:content`
			// on every keystroke; we bump this counter in the handler so the
			// computed re-runs.
			validationTick: 0,
			// Snapshot of the assembled content + chrome captured when the modal
			// opens; `isDirty` compares the live values against it so editing an
			// existing widget only enables Save once something actually changed.
			initialSnapshot: '',
			titleId: `cn-add-widget-modal-title-${++titleIdCounter}`,
			saveReasonId: `cn-add-widget-modal-save-reason-${titleIdCounter}`,
			typeSelectId: `cn-add-widget-modal-type-${++selectIdCounter}`,
			// Widget chrome (title / background / icon) edited in the same modal
			// as the per-type content and emitted back under `payload.chrome`.
			chrome: { showTitle: true, customTitle: '', backgroundColor: '', customIcon: '' },
			// True while the sub-form's commit() (e.g. an image upload) runs on
			// submit, so both footer buttons disable and the label shows progress.
			submitting: false,
		}
	},

	computed: {
		/**
		 * The shared form state container ({type, content, editingWidget}).
		 *
		 * @return {{type: string, content: object, editingWidget: (object|null)}} the reactive state.
		 */
		state() {
			return this.form.state
		},

		/**
		 * Type keys the picker offers — only registry entries that have a form.
		 *
		 * @return {string[]} the form-bearing type keys.
		 */
		availableTypes() {
			// A USER PICKING FOR THEMSELVES IS OFFERED A SMALLER LIST. An
			// administrator configures a widget once with the register and
			// schema in front of them; a user has neither and cannot be told
			// about them, so they see only the types whose registry entry
			// declares `userAddable`.
			return this.userAddableOnly
				? listUserAddableWidgetTypes(this.surface)
				: listWidgetTypes(this.surface)
		},

		/**
		 * The presets this page offers a user, from `config.userWidgets[]`.
		 *
		 * @return {Array<object>} The offerable presets.
		 */
		availablePresets() {
			return userWidgetPresets(this.pageConfig)
		},

		/**
		 * Whether the ready-made widgets are shown: in pure-create mode, when
		 * the page offers at least one.
		 *
		 * @return {boolean} true when the preset list renders.
		 * @spec openspec/specs/buildiq-adds-page-presets/spec.md
		 */
		showPresets() {
			return this.showTypeSelect && this.availablePresets.length > 0
		},

		/**
		 * Whether the active type's sub-form owns the widget title (declares
		 * `ownsTitle` in its registry entry). When true the modal hides its
		 * generic Title chrome so there aren't two title inputs.
		 *
		 * @return {boolean} true when the sub-form provides its own title field.
		 */
		activeTypeOwnsTitle() {
			const entry = getWidgetTypeEntry(this.state.type)
			return !!(entry && entry.ownsTitle)
		},

		/**
		 * Whether the active type has no widget chrome (declares `noChrome` in
		 * its registry entry), so the modal hides the whole Appearance block.
		 *
		 * @return {boolean} true when the type draws no title, background or icon.
		 */
		activeTypeNoChrome() {
			const entry = getWidgetTypeEntry(this.state.type)
			return !!(entry && entry.noChrome)
		},

		/**
		 * Whether to show the type select (hidden in edit / preselected mode).
		 *
		 * @return {boolean} true only in pure-create mode.
		 */
		showTypeSelect() {
			return this.typeSelect && !this.editingWidget && !this.preselectedType
		},

		/**
		 * Whether the active type's sub-form draws its own background colour
		 * (registry `ownsBackground`), so the Appearance section does not repeat it.
		 *
		 * @return {boolean} true when the sub-form owns the background.
		 * @spec openspec/specs/widget-config-dialog-board/spec.md
		 */
		activeTypeOwnsBackground() {
			const entry = getWidgetTypeEntry(this.state.type)
			return !!(entry && entry.ownsBackground)
		},

		/**
		 * The Appearance icon's label: "Card icon" for a type whose own form
		 * has an icon too (registry `formHasIcon`), so the two say what each sets.
		 *
		 * @return {string} the label.
		 */
		iconChromeLabel() {
			const entry = getWidgetTypeEntry(this.state.type)
			return entry && entry.formHasIcon ? t('nextcloud-vue', 'Card icon') : t('nextcloud-vue', 'Icon')
		},

		/**
		 * Whether the active type's sub-form draws its own icon (registry
		 * `ownsIcon`), so the Appearance section does not repeat it.
		 *
		 * @return {boolean} true when the sub-form owns the icon.
		 * @spec openspec/specs/widget-config-dialog-board/spec.md
		 */
		activeTypeOwnsIcon() {
			const entry = getWidgetTypeEntry(this.state.type)
			return !!(entry && entry.ownsIcon)
		},

		/**
		 * Whether the active type's form draws every shared appearance control
		 * itself (title, background and icon), so its own appearance part is the
		 * window's one Appearance section and the modal adds none.
		 *
		 * @return {boolean} true when the form owns title, background and icon.
		 * @spec openspec/specs/widget-config-dialog-board/spec.md
		 */
		activeTypeOwnsAppearance() {
			return this.activeTypeOwnsTitle && this.activeTypeOwnsBackground && this.activeTypeOwnsIcon
		},

		/**
		 * The Vue component to mount via `<component :is>` for the active type,
		 * or `null` when the type is unknown or renderer-only.
		 *
		 * @return {object|null} the active sub-form component reference.
		 */
		activeSubFormComponent() {
			const entry = getWidgetTypeEntry(this.state.type)
			return entry?.form || null
		},

		/**
		 * Whether the active type's form is a lazy component still loading.
		 *
		 * @return {boolean}
		 */
		activeFormLoading() {
			const form = this.activeSubFormComponent
			return Boolean(form && form.__cnLazy) && resolveLazyComponent(form) === null && !lazyComponentFailed(form)
		},

		/**
		 * Whether the active type's lazy form could not be loaded.
		 *
		 * @return {boolean}
		 */
		activeFormFailed() {
			return lazyComponentFailed(this.activeSubFormComponent)
		},

		/**
		 * Why Save is disabled, shown next to it: the form's first error, once
		 * the form is there. Empty while loading, when valid, or while
		 * submitting.
		 *
		 * @return {string}
		 */
		saveBlockedReason() {
			if (this.activeFormLoading || this.submitting || this.isValid) {
				return ''
			}
			return this.firstError
		},

		/**
		 * The renderer drawn in the Preview section: the active type's renderer
		 * when its registry entry sets `preview`, else null (no section).
		 *
		 * @return {object|null} the renderer component, or null.
		 * @spec openspec/specs/widget-config-dialog-board/spec.md
		 */
		previewRenderer() {
			const entry = getWidgetTypeEntry(this.state.type)
			return entry && entry.preview === true && entry.renderer ? entry.renderer : null
		},

		/**
		 * The preview frame's background: the chosen colour, else the default.
		 *
		 * @return {object|null} an inline style, or null.
		 */
		previewStyle() {
			return this.chrome.backgroundColor ? { backgroundColor: this.chrome.backgroundColor } : null
		},

		/**
		 * Modal heading — "Set up widget: <type name>" in create and edit mode
		 * alike (board LpWidgetInstellen); "Add Widget" only while no type is
		 * known yet.
		 *
		 * @return {string} the localised modal title.
		 * @spec openspec/specs/widget-config-dialog-board/spec.md
		 */
		modalTitle() {
			const type = this.state.type || this.editingWidget?.type
			if (!type) {
				return t('nextcloud-vue', 'Add Widget')
			}
			return t('nextcloud-vue', 'Set up widget: {type}', { type: this.typeDisplayName(type) })
		},

		/**
		 * Submit button label — "Save" in create and edit mode alike (board
		 * LpWidgetInstellen: Cancel / Save), "Uploading…" while a commit runs.
		 *
		 * @return {string} the localised submit label.
		 *
		 * @spec openspec/specs/widget-config-dialog-board/spec.md
		 */
		submitLabel() {
			if (this.submitting) {
				return t('nextcloud-vue', 'Uploading…')
			}
			return t('nextcloud-vue', 'Save')
		},

		/**
		 * The active sub-form's validation errors. `validationTick` keeps Vue's
		 * dependency tracker aware that this computed re-runs on every input.
		 *
		 * @return {string[]} the validation error messages.
		 */
		validationErrors() {
			// Read the tick, discard the value: `$refs` is not reactive, so the
			// tick is what Vue can track as this computed's dependency.
			void this.validationTick
			return this.form.validate(this.$refs.activeSubForm)
		},

		/**
		 * Whether the submit button is enabled (no validation errors).
		 *
		 * @return {boolean} true when the active sub-form is valid.
		 */
		isValid() {
			return this.validationErrors.length === 0
		},

		/**
		 * Whether the content or chrome differs from the snapshot taken when the
		 * modal opened. Depends on `chrome` (via the snapshot's JSON) and the
		 * `validationTick` (bumped on every sub-form `update:content`) so it
		 * re-runs on both chrome and form-field edits.
		 *
		 * @return {boolean} true when something changed since open.
		 */
		isDirty() {
			// Read the tick, discard the value, so content edits re-run this.
			void this.validationTick
			return this.currentSnapshot() !== this.initialSnapshot
		},

		/**
		 * Whether Save is allowed: the form must be valid, and — when editing an
		 * existing widget — something must have changed. Create mode may submit
		 * the (valid) defaults straight away.
		 *
		 * @return {boolean} true when the submit button is enabled.
		 */
		canSubmit() {
			if (!this.isValid || this.activeFormFailed) {
				return false
			}
			return !this.editingWidget || this.isDirty
		},

		/**
		 * Whether the window shows the language switch: more than one language.
		 *
		 * @return {boolean}
		 * @spec openspec/changes/translatable-widget-text-fields/specs/translatable-widget-text-fields/spec.md#requirement-the-widget-window-has-a-language-switch-for-the-texts-req-twt-003
		 */
		showLanguageSwitch() {
			return Boolean(this.languageState) && this.languageState.available.length > 1
		},

		/**
		 * The line next to the switch: what an empty field shows, and which
		 * language a reader sees.
		 *
		 * @return {string}
		 */
		languageSwitchHelp() {
			return t('nextcloud-vue', 'An empty field shows the {primary} text. Readers see the language of their Nextcloud.', {
				primary: widgetLanguageName(this.languageState?.primary),
			})
		},

		/**
		 * The content paths of the active type that hold a reader's text.
		 *
		 * @return {string[]}
		 */
		activeTextPaths() {
			return getTranslatableContentPaths(this.state.type)
		},

		/**
		 * Every text value of the widget being edited: its content texts and,
		 * when the window shows the title, the chrome title.
		 *
		 * @return {Array<unknown>}
		 */
		widgetTexts() {
			void this.validationTick
			const { content } = this.form.assembleContent(this.$refs.activeSubForm)
			const leaves = widgetTextLeaves(content, this.activeTextPaths)
			if (!this.activeTypeNoChrome && !this.activeTypeOwnsTitle) {
				leaves.push(this.chrome.customTitle)
			}
			return leaves
		},

		/**
		 * One switch button per language: the primary marked as such, every
		 * other language with how many of the widget's texts it has.
		 *
		 * @return {Array<{code: string, name: string, meta: string}>}
		 * @spec openspec/changes/translatable-widget-text-fields/specs/translatable-widget-text-fields/spec.md#requirement-the-widget-window-has-a-language-switch-for-the-texts-req-twt-003
		 */
		languageOptions() {
			if (!this.languageState) {
				return []
			}
			const { primary, available } = this.languageState
			return available.map((code) => {
				if (code === primary) {
					return { code, name: widgetLanguageName(code), meta: t('nextcloud-vue', 'primary language') }
				}
				const { filled, total } = countWidgetTexts(this.widgetTexts, code, primary)
				return { code, name: widgetLanguageName(code), meta: t('nextcloud-vue', '{filled} of {total}', { filled, total }) }
			})
		},

		/**
		 * The preview's content in the active language.
		 *
		 * @return {object}
		 */
		previewContent() {
			const active = this.languageState?.active || ''
			return resolveWidgetContent(this.state.content, this.activeTextPaths, active, this.languageState?.primary || '')
		},

		/**
		 * The preview's title in the active language.
		 *
		 * @return {string}
		 */
		previewTitle() {
			return resolveWidgetText(this.chrome.customTitle, this.languageState?.active || '', this.languageState?.primary || '')
		},

		/**
		 * The first user-visible validation error (hides the internal
		 * `__no-active-form__` sentinel).
		 *
		 * @return {string} the first error message, or an empty string.
		 */
		firstError() {
			const err = this.validationErrors[0]
			return err && err !== '__no-active-form__' ? err : ''
		},
	},

	watch: {
		/**
		 * Once a lazy form has loaded and mounted, validate again so Save and
		 * its reason follow the real form.
		 *
		 * @param {boolean} loading Whether the form is still loading.
		 * @return {void}
		 */
		activeFormLoading(loading) {
			if (!loading) {
				this.$nextTick(() => {
					this.validationTick++
				})
			}
		},

		/**
		 * Re-initialise the form when the modal opens.
		 *
		 * @param {boolean} isOpen the new `show` value.
		 * @return {void}
		 */
		show(isOpen) {
			if (isOpen) {
				this.openLifecycle()
			}
		},

		editingWidget: {
			immediate: false,
			/**
			 * Pre-fill from a newly-supplied editing widget while open.
			 *
			 * @param {object|null} widget the placement being edited.
			 * @return {void}
			 */
			handler(widget) {
				if (this.show && widget) {
					this.form.loadEditingWidget(widget)
				}
			},
		},

		/**
		 * Re-seed the form when the preselected type changes while open.
		 *
		 * @param {string|null} type the new preselected type.
		 * @return {void}
		 */
		preselectedType(type) {
			if (this.show && type && !this.editingWidget) {
				this.form.resetForm(type)
			}
		},

		/**
		 * Re-seed the form when the initial type changes while open in create
		 * mode, unless a preselected type pins it.
		 *
		 * @param {string|null} type the new initial type.
		 * @return {void}
		 */
		initialType(type) {
			if (this.show && type && !this.editingWidget && !this.preselectedType && this.availableTypes.includes(type)) {
				this.form.resetForm(type)
			}
		},
	},

	created() {
		// Seed state synchronously before the first render so the
		// `v-if="activeSubFormComponent"` path resolves to the right sub-form
		// on initial mount (otherwise the modal flashes the "No widget types
		// available" empty state for one tick).
		if (this.show) {
			this.openLifecycle()
		}
	},

	mounted() {
		document.addEventListener('keydown', this.onKeydown)
		// The validation gate reads `$refs.activeSubForm`, which is null while
		// `created()` runs (the sub-form mounts after the first render). Bump
		// the tick once the ref is bound so `isValid` reflects the freshly
		// mounted sub-form's `validate()` without waiting for the first input.
		this.$nextTick(() => {
			this.validationTick++
		})
	},

	beforeUnmount() {
		document.removeEventListener('keydown', this.onKeydown)
	},

	methods: {
		/**
		 * Load the active type's lazy form again after it failed.
		 *
		 * @return {Promise<void>}
		 */
		async retryActiveForm() {
			await loadLazyComponent(this.activeSubFormComponent)
		},

		/**
		 * The note card type of a notice: its own when known, else `warning`.
		 *
		 * @param {{type?: string}} notice The notice.
		 * @return {string}
		 * @spec openspec/specs/add-widget-modal-notices/spec.md#requirement-the-widget-dialog-can-show-the-hosts-notices
		 */
		noticeType(notice) {
			return ['warning', 'info', 'error', 'success'].includes(notice && notice.type) ? notice.type : 'warning'
		},

		t,

		/**
		 * Initialise form state when the modal opens. Edit mode pre-fills from
		 * `editingWidget`; create mode resets to the preselected type (toolbar
		 * invocation) or to the first available registered type.
		 *
		 * @return {void}
		 */
		openLifecycle() {
			this.activeLanguage = this.languageState?.primary || ''
			if (this.editingWidget) {
				this.form.loadEditingWidget(this.editingWidget)
				this.seedChrome(this.editingWidget)
			} else {
				const initialType = this.preselectedType
					|| (this.availableTypes.includes(this.initialType) ? this.initialType : null)
					|| this.availableTypes[0]
					|| ''
				this.form.resetForm(initialType)
				this.seedChrome(null)
			}
			// Revalidate on every open (the modal instance persists across
			// open/close, so `mounted()`'s one-time bump doesn't fire again).
			// Bump synchronously and again once the sub-form has (re)mounted and
			// its `$refs.activeSubForm` is bound — otherwise the submit gate stays
			// stale in edit mode until the user touches a form field. The nextTick
			// pass also captures the pristine snapshot `isDirty` compares against.
			this.validationTick++
			this.$nextTick(() => {
				this.validationTick++
				this.initialSnapshot = this.currentSnapshot()
			})
		},

		/**
		 * Serialise the current assembled content + chrome for dirty comparison.
		 *
		 * @return {string} a stable JSON snapshot of the editable state.
		 */
		currentSnapshot() {
			const { content } = this.form.assembleContent(this.$refs.activeSubForm)
			return JSON.stringify({ content, chrome: this.chrome })
		},

		/**
		 * Seed the Appearance controls (title / background / icon) from a
		 * placement being edited, or to defaults in create mode. Reads chrome
		 * fields from the placement's top level with a fallback to its `content`
		 * (and `styleConfig.backgroundColor`), so it round-trips whatever shape
		 * the consumer persists.
		 *
		 * @param {object|null} widget The placement being edited, or null.
		 * @return {void}
		 */
		seedChrome(widget) {
			const w = widget || {}
			const c = (w.content && typeof w.content === 'object') ? w.content : {}
			const pick = (...vals) => vals.find((v) => v !== undefined && v !== null)
			const showRaw = pick(w.showTitle, c.showTitle)
			this.chrome = {
				// Cards (stat / gauge / delta) headline themselves via `content.label`,
				// so they default headerless — otherwise the chrome header just repeats
				// the label, or shows the bare type name when no title was ever set.
				showTitle: showRaw === undefined
					? !this.isCardType(w.type || this.state.type)
					: Boolean(Number(showRaw) || showRaw === true),

				customTitle: pick(w.customTitle, c.customTitle, c.title) || '',
				backgroundColor: pick(w.backgroundColor, w.styleConfig?.backgroundColor, c.styleConfig?.backgroundColor) || '',
				customIcon: pick(w.customIcon, c.customIcon, c.icon) || '',
			}
		},

		/**
		 * Handle a `<select>` change: swap the active sub-form and reset its
		 * state to defaults. Switching type discards any in-progress field
		 * input. The sub-form is keyed on `state.type`, so changing the type
		 * tears down the old `<component :is>` and remounts a new one;
		 * `$refs.activeSubForm` is briefly null between teardown and mount, so
		 * we bump the tick again on the next tick once the ref is rebound.
		 *
		 * @return {void}
		 */
		onTypeSwitch() {
			this.form.resetForm(this.state.type)
			// Re-apply the type's chrome default: switching between a card and a
			// full widget flips whether a header makes sense.
			this.chrome.showTitle = !this.isCardType(this.state.type)
			this.validationTick++
			this.$nextTick(() => {
				this.validationTick++
			})
		},

		/**
		 * Whether a widget type is a self-contained card (stat / gauge / delta),
		 * which renders headerless by default.
		 *
		 * @param {string} type the registry type key.
		 * @return {boolean} true when the registry entry is a card.
		 */
		isCardType(type) {
			if (!type) {
				return false
			}
			const entry = getWidgetTypeEntry(type)
			return Boolean(entry && entry.card === true)
		},

		/**
		 * Mirror a sub-form `update:content` payload into the composable state
		 * (so `assembleContent()` can fall back to it) and bump the validation
		 * tick so the submit button enables/disables reactively on input.
		 *
		 * @param {object} content the sub-form's current content payload.
		 * @return {void}
		 */
		onContentUpdate(content) {
			this.state.content = { ...content }
			this.validationTick++
		},

		/**
		 * Cancel button / backdrop / NcModal `close` event — non-destructive,
		 * never emits submit. Suppressed while a sub-form `commit()` (e.g. an
		 * image upload) is in flight so dismissing the dialog can't unmount the
		 * sub-form mid-upload (which would orphan the upload and write into a
		 * destroyed instance).
		 *
		 * @return {void}
		 *
		 * @spec openspec/specs/cn-widget-library/spec.md
		 */
		onCancel() {
			if (this.submitting) {
				return
			}
			this.$emit('close')
		},

		/**
		 * The footer's Cancel button: `cancel`, then the usual `close`, so a
		 * host can tell Cancel ("back to where I came from") from the close
		 * button and Escape ("close everything"), as launchpad#3500 asks.
		 *
		 * @return {void}
		 */
		onCancelButton() {
			if (this.submitting) {
				return
			}
			/**
			 * @event cancel The Cancel button was pressed; `close` follows.
			 * @type {void}
			 */
			this.$emit('cancel')
			this.onCancel()
		},

		/**
		 * Esc-key fallback listener (in case NcModal's own handler is
		 * suppressed by a parent focus-trap). Emits `close`, never `submit`.
		 * Suppressed while a commit() is in flight (see `onCancel`).
		 *
		 * @param {KeyboardEvent} event the keydown event.
		 * @return {void}
		 *
		 * @spec openspec/specs/cn-widget-library/spec.md
		 */
		onKeydown(event) {
			if (this.submitting) {
				return
			}
			if (this.show && event.key === 'Escape') {
				this.$emit('close')
			}
		},

		/**
		 * Add a ready-made widget as the page declares it: its type, content,
		 * title and icon, in one step. The content is copied, so adding the
		 * same preset twice does not share one object between two widgets.
		 *
		 * @param {{ id: string, kind: string, label: string, widget: object }} preset The picked preset.
		 * @return {void}
		 * @spec openspec/specs/buildiq-adds-page-presets/spec.md
		 */
		onPresetPick(preset) {
			const widget = preset && preset.widget && typeof preset.widget === 'object' ? preset.widget : {}
			const content = widget.content && typeof widget.content === 'object'
				? JSON.parse(JSON.stringify(widget.content))
				: {}
			this.$emit('submit', {
				type: widget.type || preset.kind,
				content,
				chrome: {
					showTitle: typeof widget.showTitle === 'boolean' ? widget.showTitle : undefined,
					customTitle: widget.title || preset.label,
					customIcon: widget.icon || '',
					backgroundColor: '',
				},
				preset: preset.id,
			})
		},

		/**
		 * Commit the active sub-form (e.g. upload a pending image), then build
		 * the `{type, content}` payload via the composable's `assembleContent()`
		 * and emit it. The commit is the only step that can hit the network; a
		 * commit failure keeps the modal open and blocks the `submit` emit.
		 *
		 * @return {Promise<void>} resolves once submit is emitted or aborted.
		 *
		 * @spec openspec/specs/cn-widget-library/spec.md
		 */
		async onSubmit() {
			if (!this.isValid || this.submitting) {
				return
			}
			const subForm = this.$refs.activeSubForm
			if (subForm && typeof subForm.commit === 'function') {
				this.submitting = true
				try {
					await subForm.commit()
				} catch (error) {
					// The sub-form surfaces its own inline error; keep the modal
					// open so the author can retry or pick another file.
					// eslint-disable-next-line no-console -- diagnostic for a failure this code already degrades from
					console.error('[CnAddWidgetModal] Widget commit failed:', error)
					return
				} finally {
					this.submitting = false
				}
			}
			const payload = this.form.assembleContent(this.$refs.activeSubForm)
			// Carry the chrome (title / background / icon) alongside the content
			// so the parent persists both from this single modal.
			payload.chrome = {
				showTitle: this.chrome.showTitle,
				customTitle: this.chrome.customTitle,
				customIcon: this.chrome.customIcon,
				backgroundColor: this.chrome.backgroundColor,
			}
			this.$emit('submit', payload)
		},

		/**
		 * Look up the human-readable display name for a registry type, falling
		 * back to the type key itself.
		 *
		 * @param {string} type the registry type key.
		 * @return {string} the display name.
		 */
		typeDisplayName(type) {
			const entry = getWidgetTypeEntry(type)
			return entry?.displayName || type
		},

		/**
		 * The icon a registry type declares (an MDI name, SVG path or URL), or
		 * `null` for the default widget icon.
		 *
		 * @param {string} type the registry type key.
		 * @return {string|null} the icon.
		 */
		typeIcon(type) {
			const icon = getWidgetTypeEntry(type)?.icon
			return typeof icon === 'string' && icon !== '' ? icon : null
		},
	},
}
</script>

<style scoped>
.cn-add-widget-modal__preset-list {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
	margin: 0;
	padding: 0;
	list-style: none;
}

.cn-add-widget-modal__type {
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.cn-add-widget-modal__type-label {
	font-size: 14px;
	font-weight: 500;
}

.cn-add-widget-modal__type-row {
	display: flex;
	align-items: center;
	gap: 8px;
}

.cn-add-widget-modal__type-icon {
	display: inline-flex;
	flex: none;
	color: var(--color-main-text);
}

.cn-add-widget-modal__type-select {
	flex: 1;
	min-width: 0;
	padding: 8px 12px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius);
	background: var(--color-main-background);
	color: var(--color-main-text);
	font-size: 14px;
}

.cn-add-widget-modal__form {
	overflow-y: auto;
	/* The type's fields take their own height, as the set-up boards draw the
	   whole form (LpWidgetInstellen, LpMenuWidgetInstellen); only when the
	   window reaches the viewport's height does this part scroll, so the
	   Appearance and the actions stay visible. */
	flex: 1 1 auto;
	min-height: 0;
}

.cn-add-widget-modal__form-loading {
	display: flex;
	align-items: center;
	gap: 8px;
	padding: 8px 0;
	color: var(--color-text-maxcontrast);
}

.cn-add-widget-modal__save-reason {
	flex: 1 1 auto;
	margin: 0;
	align-self: center;
	color: var(--color-text-maxcontrast);
}

.cn-add-widget-modal__empty {
	padding: 16px;
	text-align: center;
	color: var(--color-text-maxcontrast);
}

.cn-add-widget-modal__section {
	display: flex;
	flex-direction: column;
	gap: 10px;
}

/* Board LpWidgetInstellen: "Inhoud" / "Opmaak" 16 px bold in the text colour. */
.cn-add-widget-modal__section-title {
	margin: 0;
	font-size: 16px;
	font-weight: 700;
	color: var(--color-main-text);
}

.cn-add-widget-modal__chrome,
.cn-add-widget-modal__preview {
	border-top: 1px solid var(--color-border);
	padding-top: 12px;
}

.cn-add-widget-modal__preview-frame {
	padding: 12px 16px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large);
	background: var(--color-main-background);
}

.cn-add-widget-modal__preview-title {
	margin: 0 0 8px;
	font-weight: 700;
}

/* One column on a narrow screen; two from a 720 px wide browser window, as the
   board draws them in its 640 px dialog. */
.cn-add-widget-modal__grid {
	display: grid;
	grid-template-columns: minmax(0, 1fr);
	gap: 14px 18px;
	align-items: start;
}

@media (min-width: 720px) {
	.cn-add-widget-modal__grid {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}

	.cn-add-widget-modal__field--full {
		grid-column: 1 / -1;
	}
}

.cn-add-widget-modal__chrome-field {
	display: flex;
	flex-direction: column;
	gap: 6px;
	min-width: 0;
}

.cn-add-widget-modal__chrome-label {
	font-size: 14px;
	font-weight: 600;
}

.cn-add-widget-modal__notices {
	display: flex;
	flex-direction: column;
	gap: 4px;
	margin-block-end: 12px;
}

.cn-add-widget-modal__notice {
	display: flex;
	align-items: flex-start;
	justify-content: space-between;
	gap: 8px;
}

.cn-add-widget-modal__notice-text {
	flex: 1 1 auto;
	min-width: 0;
}
</style>

<style>
/* Unscoped: NcDialog renders these elements, so a scoped selector cannot reach
   them. The window is 640 px as board LpWidgetInstellen draws it. */
/* Outranks NcModal's scoped `.modal-wrapper--normal > .modal-container` width. */
.modal-wrapper--normal > .modal-container:has(> .modal-container__content > .cn-add-widget-modal) {
	width: 640px;
}

/* 24 px either side of a 592 px body, as drawn (the container adds 12 px left). */
.modal-container .cn-add-widget-modal .dialog__content {
	padding-inline: 12px 24px;
}

/* In the board look the dialog shell pads the body 24 px on both sides and
   the container adds nothing, so the 12 px start above would set the title
   and fields 12 px left of the board (LpConfigureWidget, LpConfigureWell). */
.cn-dialog-board .modal-container .cn-add-widget-modal .dialog__content {
	padding-inline: 24px;
}
</style>
