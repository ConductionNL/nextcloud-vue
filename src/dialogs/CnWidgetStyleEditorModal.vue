<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<CnDialog
		v-if="show"
		size="normal"
		:name="title || t('nextcloud-vue', 'Customize widget')"
		:kicker="kicker"
		@closing="onCancel">
		<!-- Tabbed (CnWidgetSettingsModal, hydra shared-page-editor-kit): the
		     type's own form on Content, the chrome on Appearance. -->
		<template v-if="showTabs" #tabs>
			<div class="cn-widget-style-editor__tabs" role="tablist" :aria-label="t('nextcloud-vue', 'Widget settings')">
				<button
					v-for="tab in tabs"
					:id="`cn-widget-style-tab-${tab.id}`"
					:key="tab.id"
					type="button"
					role="tab"
					class="cn-widget-style-editor__tab"
					:class="{ 'cn-widget-style-editor__tab--active': activeTab === tab.id }"
					:aria-selected="activeTab === tab.id ? 'true' : 'false'"
					:tabindex="activeTab === tab.id ? 0 : -1"
					:data-testid="`cn-widget-settings-tab-${tab.id}`"
					@click="activeTab = tab.id">
					{{ tab.label }}
				</button>
			</div>
		</template>
		<!-- NcDialog supplies the dialog role, the aria-modal/labelledby wiring and
		     the heading (via `name`); the div survives only to carry the test hook
		     and the layout class. -->
		<div class="cn-widget-style-editor" data-testid="cn-widget-style-editor">
			<!-- The language the text fields edit, only when the page has more
			     than one language (as on CnAddWidgetModal). -->
			<CnLanguageSwitch
				v-if="showLanguageSwitch"
				v-model="activeLanguage"
				:options="languageOptions"
				:primary="languageState.primary"
				:help="languageSwitchHelp"
				testIdPrefix="cn-widget-style" />
			<!-- Typed-widget content config (e.g. a `stat` KPI's data source,
			     label, icon, colours, format) supplied by the type's registered
			     sub-form. Supersedes the generic chrome *icon* below — the type
			     form owns the icon that renders inside the tile — but not the
			     chrome title, which stays editable for every type. -->
			<div
				v-if="hasTypeForm"
				v-show="!showTabs || activeTab === 'content'"
				class="cn-widget-style-editor__section"
				data-testid="cn-widget-settings-content">
				<!-- Sectioned (board LpConfigureWidget): one scrolling form, Content then Appearance. -->
				<h2
					v-if="showSections"
					class="cn-widget-style-editor__group-title"
					data-testid="cn-widget-settings-heading-content">
					{{ t('nextcloud-vue', 'Content') }}
				</h2>
				<!-- The host's notices about this widget (as on CnAddWidgetModal), above its form. -->
				<div
					v-if="notices.length > 0"
					class="cn-widget-style-editor__notices"
					data-testid="cn-widget-settings-notices">
					<NcNoteCard
						v-for="(notice, index) in notices"
						:key="notice.id || index"
						:type="noticeType(notice)"
						data-testid="cn-widget-settings-notice">
						<div class="cn-widget-style-editor__notice">
							<span class="cn-widget-style-editor__notice-text">{{ notice.text }}</span>
							<NcButton
								v-if="notice.dismissible"
								variant="tertiary"
								:aria-label="t('nextcloud-vue', 'Dismiss')"
								:title="t('nextcloud-vue', 'Dismiss')"
								data-testid="cn-widget-settings-notice-dismiss"
								@click="dismissNotice(notice, index)">
								{{ t('nextcloud-vue', 'Dismiss') }}
							</NcButton>
						</div>
					</NcNoteCard>
				</div>
				<component
					:is="typeFormComponent"
					ref="typeForm"
					:key="(widget.widgetId || widget.id || 'w') + '-' + show"
					:editingWidget="widget"
					:fileUploadFn="fileUploadFn"
					:calendarsFetcher="calendarsFetcher"
					@update:content="draftContent = $event" />
				<ul v-if="contentErrors.length" class="cn-widget-style-editor__errors">
					<li v-for="(err, i) in contentErrors" :key="i">
						{{ err }}
					</li>
				</ul>
			</div>

			<div v-if="showAppearance" v-show="!showTabs || activeTab === 'appearance'" data-testid="cn-widget-settings-appearance">
				<h2
					v-if="showSections"
					class="cn-widget-style-editor__group-title"
					data-testid="cn-widget-settings-heading-appearance">
					{{ t('nextcloud-vue', 'Appearance') }}
				</h2>
				<!-- Title section: toggle + override text. Rendered for every widget
			     type — card widgets (stat / gauge / delta) default the toggle off,
			     since the tile's own label is its headline, but a title is still
			     settable when a card genuinely wants chrome. -->
				<div v-if="!typeOwnsTitle" class="cn-widget-style-editor__section" data-testid="cn-widget-style-title-section">
					<h3 class="cn-widget-style-editor__section-title">
						{{ t('nextcloud-vue', 'Title') }}
					</h3>

					<NcCheckboxRadioSwitch
						:modelValue="draft.showTitle"
						data-testid="cn-widget-style-show-title"
						@update:modelValue="draft.showTitle = $event">
						{{ t('nextcloud-vue', 'Show title') }}
					</NcCheckboxRadioSwitch>

					<CnTranslatableTextField
						v-if="draft.showTitle && languageState"
						:modelValue="draft.customTitle"
						:label="t('nextcloud-vue', 'Custom title')"
						data-testid="cn-widget-style-custom-title"
						@update:modelValue="draft.customTitle = $event" />
					<NcTextField
						v-else-if="draft.showTitle"
						:modelValue="draft.customTitle"
						:label="t('nextcloud-vue', 'Custom title')"
						:placeholder="titlePlaceholder"
						data-testid="cn-widget-style-custom-title"
						@update:modelValue="draft.customTitle = $event" />
				</div>

				<!-- Background section: colour picker over the chrome background. -->
				<div class="cn-widget-style-editor__section">
					<h3 class="cn-widget-style-editor__section-title">
						{{ t('nextcloud-vue', 'Background') }}
					</h3>

					<div class="cn-widget-style-editor__row">
						<span class="cn-widget-style-editor__label">{{ t('nextcloud-vue', 'Color') }}</span>
						<NcColorPicker v-model="draft.backgroundColor">
							<NcButton
								variant="secondary"
								:aria-label="t('nextcloud-vue', 'Pick background color')"
								data-testid="cn-widget-style-color">
								<template #icon>
									<div
										class="cn-widget-style-editor__color-preview"
										:style="{ backgroundColor: draft.backgroundColor }" />
								</template>
								{{ draft.backgroundColor || t('nextcloud-vue', 'Default') }}
							</NcButton>
						</NcColorPicker>
					</div>
				</div>

				<!-- Border section: style, width, colour and corner radius. -->
				<div class="cn-widget-style-editor__section" data-testid="cn-widget-style-border">
					<h3 class="cn-widget-style-editor__section-title">
						{{ t('nextcloud-vue', 'Border') }}
					</h3>

					<NcSelect
						:modelValue="borderStyleOption"
						:options="borderStyleOptions"
						:inputLabel="t('nextcloud-vue', 'Border style')"
						:clearable="false"
						data-testid="cn-widget-style-border-style"
						@update:modelValue="draft.borderStyle = ($event && $event.id) || 'none'" />

					<div class="cn-widget-style-editor__fields">
						<NcTextField
							:modelValue="String(draft.borderWidth)"
							type="number"
							min="0"
							:label="t('nextcloud-vue', 'Border width (px)')"
							data-testid="cn-widget-style-border-width"
							@update:modelValue="draft.borderWidth = toPixels($event, 1)" />
						<NcTextField
							:modelValue="String(draft.borderRadius)"
							type="number"
							min="0"
							:label="t('nextcloud-vue', 'Border radius (px)')"
							data-testid="cn-widget-style-border-radius"
							@update:modelValue="draft.borderRadius = toPixels($event, 0)" />
					</div>

					<div class="cn-widget-style-editor__row">
						<span class="cn-widget-style-editor__label">{{ t('nextcloud-vue', 'Color') }}</span>
						<NcColorPicker v-model="draft.borderColor">
							<NcButton
								variant="secondary"
								:aria-label="t('nextcloud-vue', 'Pick border color')"
								data-testid="cn-widget-style-border-color">
								<template #icon>
									<div
										class="cn-widget-style-editor__color-preview"
										:style="{ backgroundColor: draft.borderColor }" />
								</template>
								{{ draft.borderColor || t('nextcloud-vue', 'Default') }}
							</NcButton>
						</NcColorPicker>
					</div>
				</div>

				<!-- Padding section: the inset on each side, in pixels. -->
				<div class="cn-widget-style-editor__section" data-testid="cn-widget-style-padding">
					<h3 class="cn-widget-style-editor__section-title">
						{{ t('nextcloud-vue', 'Padding') }}
					</h3>

					<div class="cn-widget-style-editor__fields">
						<NcTextField
							v-for="side in paddingSides"
							:key="side.id"
							:modelValue="String(draft.padding[side.id])"
							type="number"
							min="0"
							:label="side.label"
							:data-testid="'cn-widget-style-padding-' + side.id"
							@update:modelValue="draft.padding[side.id] = toPixels($event, 0)" />
					</div>
				</div>

				<!-- Header section: the title bar's background and text colours. -->
				<div class="cn-widget-style-editor__section" data-testid="cn-widget-style-header">
					<h3 class="cn-widget-style-editor__section-title">
						{{ t('nextcloud-vue', 'Header') }}
					</h3>

					<div class="cn-widget-style-editor__row">
						<span class="cn-widget-style-editor__label">{{ t('nextcloud-vue', 'Background') }}</span>
						<NcColorPicker v-model="draft.headerStyle.backgroundColor">
							<NcButton
								variant="secondary"
								:aria-label="t('nextcloud-vue', 'Pick header background color')"
								data-testid="cn-widget-style-header-background">
								<template #icon>
									<div
										class="cn-widget-style-editor__color-preview"
										:style="{ backgroundColor: draft.headerStyle.backgroundColor }" />
								</template>
								{{ draft.headerStyle.backgroundColor || t('nextcloud-vue', 'Default') }}
							</NcButton>
						</NcColorPicker>
					</div>

					<div class="cn-widget-style-editor__row">
						<span class="cn-widget-style-editor__label">{{ t('nextcloud-vue', 'Text') }}</span>
						<NcColorPicker v-model="draft.headerStyle.textColor">
							<NcButton
								variant="secondary"
								:aria-label="t('nextcloud-vue', 'Pick header text color')"
								data-testid="cn-widget-style-header-text">
								<template #icon>
									<div
										class="cn-widget-style-editor__color-preview"
										:style="{ backgroundColor: draft.headerStyle.textColor }" />
								</template>
								{{ draft.headerStyle.textColor || t('nextcloud-vue', 'Default') }}
							</NcButton>
						</NcColorPicker>
					</div>
				</div>

				<!-- Icon section: pick the chrome icon from the built-in set.
			     Hidden for typed widgets — their sub-form owns the icon. -->
				<div v-if="!hasTypeForm" class="cn-widget-style-editor__section">
					<h3 class="cn-widget-style-editor__section-title">
						{{ t('nextcloud-vue', 'Icon') }}
					</h3>

					<CnIconBrowser
						:value="draft.customIcon || null"
						:icons="builtinCatalogue"
						:urlIcons="legacyExtraIcons"
						:uploadFn="uploadFn"
						clearable
						data-testid="cn-widget-style-icon"
						@input="draft.customIcon = $event || ''" />
				</div>
			</div>

			<!-- Preview (board LpConfigureWidget's Voorbeeld): the widget as it will
			     look, for a type whose registry entry sets `preview` (its renderer
			     draws under `preview` and sends no request). Settings window only. -->
			<div
				v-if="showPreview"
				class="cn-widget-style-editor__section cn-widget-style-editor__preview"
				data-testid="cn-widget-settings-preview">
				<h2 class="cn-widget-style-editor__group-title">
					{{ t('nextcloud-vue', 'Preview') }}
				</h2>
				<div class="cn-widget-style-editor__preview-frame" :style="previewStyle">
					<p v-if="showAppearance && draft.showTitle && !typeOwnsTitle" class="cn-widget-style-editor__preview-title">
						{{ previewTitle }}
					</p>
					<component
						:is="previewRenderer"
						:key="widget.type"
						:content="previewContent"
						preview />
				</div>
			</div>
		</div>

		<!-- Actions: optional delete, reset to defaults, save. -->
		<template #actions>
			<!-- Shell footer order (REQ-DG-025): tertiary actions at the start, then Cancel, then Save. -->
			<div class="cn-dialog__tertiary">
				<NcButton
					v-if="deletable"
					variant="error"
					data-testid="cn-widget-style-delete"
					@click="onDelete">
					{{ t('nextcloud-vue', 'Delete') }}
				</NcButton>
				<NcButton variant="tertiary" data-testid="cn-widget-style-reset" @click="resetDraft">
					{{ t('nextcloud-vue', 'Reset') }}
				</NcButton>
			</div>
			<NcButton data-cn-dialog-cancel data-testid="cn-widget-style-cancel" @click="onCancel">
				{{ t('nextcloud-vue', 'Cancel') }}
			</NcButton>
			<NcButton variant="primary" data-testid="cn-widget-style-save" @click="onSave">
				{{ t('nextcloud-vue', 'Save') }}
			</NcButton>
		</template>
	</CnDialog>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcCheckboxRadioSwitch, NcColorPicker, NcNoteCard, NcSelect, NcTextField } from '@nextcloud/vue'
import { computed, inject, isRef, provide, ref } from 'vue'
import CnDialog from '../components/CnDialog/CnDialog.vue'
import CnIconBrowser from '../components/CnIconBrowser/CnIconBrowser.vue'
import CnLanguageSwitch from '../components/CnLanguageSwitch/CnLanguageSwitch.vue'
import CnTranslatableTextField from '../components/CnTranslatableTextField/CnTranslatableTextField.vue'
import { getWidgetTypeEntry } from '../components/CnWidgetGrid/dashboardWidgetRegistry.js'
import {
	baseLanguage,
	getTranslatableContentPaths,
	resolveWidgetContent,
	resolveWidgetText,
	WIDGET_TEXT_LANGUAGE,
	widgetLanguageName,
} from '../utils/widgetText.js'

// Hardcoded @mdi/js icon path strings (matching CnNoteCard's precedent) to
// avoid pulling @mdi/js into this library's dependency tree and bundle.
const mdiFile = 'M13,9V3.5L18.5,9M6,2C4.89,2 4,2.89 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2H6Z'
const mdiFolder = 'M10,4H4C2.89,4 2,4.89 2,6V18A2,2 0 0,0 4,20H20A2,2 0 0,0 22,18V8C22,6.89 21.1,6 20,6H12L10,4Z'
const mdiCalendar = 'M19,19H5V8H19M16,1V3H8V1H6V3H5C3.89,3 3,3.89 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V5C21,3.89 20.1,3 19,3H18V1M17,12H12V17H17V12Z'
const mdiAccount = 'M12,4A4,4 0 0,1 16,8A4,4 0 0,1 12,12A4,4 0 0,1 8,8A4,4 0 0,1 12,4M12,14C16.42,14 20,15.79 20,18V20H4V18C4,15.79 7.58,14 12,14Z'
const mdiEmail = 'M20,8L12,13L4,8V6L12,11L20,6M20,4H4C2.89,4 2,4.89 2,6V18A2,2 0 0,0 4,20H20A2,2 0 0,0 22,18V6C22,4.89 21.1,4 20,4Z'
const mdiBriefcase = 'M10,2H14A2,2 0 0,1 16,4V6H20A2,2 0 0,1 22,8V19A2,2 0 0,1 20,21H4C2.89,21 2,20.1 2,19V8C2,6.89 2.89,6 4,6H8V4C8,2.89 8.89,2 10,2M14,6V4H10V6H14Z'
const mdiLink = 'M3.9,12C3.9,10.29 5.29,8.9 7,8.9H11V7H7A5,5 0 0,0 2,12A5,5 0 0,0 7,17H11V15.1H7C5.29,15.1 3.9,13.71 3.9,12M8,13H16V11H8V13M17,7H13V8.9H17C18.71,8.9 20.1,10.29 20.1,12C20.1,13.71 18.71,15.1 17,15.1H13V17H17A5,5 0 0,0 22,12A5,5 0 0,0 17,7Z'
const mdiHome = 'M10,20V14H14V20H19V12H22L12,3L2,12H5V20H10Z'
const mdiAccountCircle = 'M12,19.2C9.5,19.2 7.29,17.92 6,16C6.03,14 10,12.9 12,12.9C14,12.9 17.97,14 18,16C16.71,17.92 14.5,19.2 12,19.2M12,5A3,3 0 0,1 15,8A3,3 0 0,1 12,11A3,3 0 0,1 9,8A3,3 0 0,1 12,5M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12C22,6.47 17.5,2 12,2Z'
const mdiAccountGroup = 'M12,5.5A3.5,3.5 0 0,1 15.5,9A3.5,3.5 0 0,1 12,12.5A3.5,3.5 0 0,1 8.5,9A3.5,3.5 0 0,1 12,5.5M5,8C5.56,8 6.08,8.15 6.53,8.42C6.38,9.85 6.8,11.27 7.66,12.38C7.16,13.34 6.16,14 5,14A3,3 0 0,1 2,11A3,3 0 0,1 5,8M19,8A3,3 0 0,1 22,11A3,3 0 0,1 19,14C17.84,14 16.84,13.34 16.34,12.38C17.2,11.27 17.62,9.85 17.47,8.42C17.92,8.15 18.44,8 19,8M5.5,18.25C5.5,16.18 8.41,14.5 12,14.5C15.59,14.5 18.5,16.18 18.5,18.25V20H5.5V18.25M0,20V18.5C0,17.11 1.89,15.94 4.45,15.6C3.86,16.28 3.5,17.22 3.5,18.25V20H0M24,20H20.5V18.25C20.5,17.22 20.14,16.28 19.55,15.6C22.11,15.94 24,17.11 24,18.5V20Z'
const mdiCog = 'M12,15.5A3.5,3.5 0 0,1 8.5,12A3.5,3.5 0 0,1 12,8.5A3.5,3.5 0 0,1 15.5,12A3.5,3.5 0 0,1 12,15.5M19.43,12.97C19.47,12.65 19.5,12.33 19.5,12C19.5,11.67 19.47,11.34 19.43,11L21.54,9.37C21.73,9.22 21.78,8.95 21.66,8.73L19.66,5.27C19.54,5.05 19.27,4.96 19.05,5.05L16.56,6.05C16.04,5.66 15.5,5.32 14.87,5.07L14.5,2.42C14.46,2.18 14.25,2 14,2H10C9.75,2 9.54,2.18 9.5,2.42L9.13,5.07C8.5,5.32 7.96,5.66 7.44,6.05L4.95,5.05C4.73,4.96 4.46,5.05 4.34,5.27L2.34,8.73C2.21,8.95 2.27,9.22 2.46,9.37L4.57,11C4.53,11.34 4.5,11.67 4.5,12C4.5,12.33 4.53,12.65 4.57,12.97L2.46,14.63C2.27,14.78 2.21,15.05 2.34,15.27L4.34,18.73C4.46,18.95 4.73,19.03 4.95,18.95L7.44,17.94C7.96,18.34 8.5,18.68 9.13,18.93L9.5,21.58C9.54,21.82 9.75,22 10,22H14C14.25,22 14.46,21.82 14.5,21.58L14.87,18.93C15.5,18.67 16.04,18.34 16.56,17.94L19.05,18.95C19.27,19.03 19.54,18.95 19.66,18.73L21.66,15.27C21.78,15.05 21.73,14.78 21.54,14.63L19.43,12.97Z'
const mdiImage = 'M8.5,13.5L11,16.5L14.5,12L19,18H5M21,19V5C21,3.89 20.1,3 19,3H5A2,2 0 0,0 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19Z'
const mdiVideo = 'M17,10.5V7A1,1 0 0,0 16,6H4A1,1 0 0,0 3,7V17A1,1 0 0,0 4,18H16A1,1 0 0,0 17,17V13.5L21,17.5V6.5L17,10.5Z'
const mdiMusic = 'M21,3V15.5A3.5,3.5 0 0,1 17.5,19A3.5,3.5 0 0,1 14,15.5A3.5,3.5 0 0,1 17.5,12C18.04,12 18.55,12.12 19,12.34V6.47L9,8.6V17.5A3.5,3.5 0 0,1 5.5,21A3.5,3.5 0 0,1 2,17.5A3.5,3.5 0 0,1 5.5,14C6.04,14 6.55,14.12 7,14.34V6L21,3Z'
const mdiStar = 'M12,17.27L18.18,21L16.54,13.97L22,9.24L14.81,8.62L12,2L9.19,8.62L2,9.24L7.45,13.97L5.82,21L12,17.27Z'
const mdiHeart = 'M12,21.35L10.55,20.03C5.4,15.36 2,12.27 2,8.5C2,5.41 4.42,3 7.5,3C9.24,3 10.91,3.81 12,5.08C13.09,3.81 14.76,3 16.5,3C19.58,3 22,5.41 22,8.5C22,12.27 18.6,15.36 13.45,20.03L12,21.35Z'
const mdiCheck = 'M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z'
const mdiTag = 'M5.5,7A1.5,1.5 0 0,1 4,5.5A1.5,1.5 0 0,1 5.5,4A1.5,1.5 0 0,1 7,5.5A1.5,1.5 0 0,1 5.5,7M21.41,11.58L12.41,2.58C12.05,2.22 11.55,2 11,2H4C2.89,2 2,2.89 2,4V11C2,11.55 2.22,12.05 2.59,12.41L11.58,21.41C11.95,21.77 12.45,22 13,22C13.55,22 14.05,21.77 14.41,21.41L21.41,14.41C21.78,14.05 22,13.55 22,13C22,12.44 21.77,11.94 21.41,11.58Z'
const mdiComment = 'M9,22A1,1 0 0,1 8,21V18H4A2,2 0 0,1 2,16V4C2,2.89 2.9,2 4,2H20A2,2 0 0,1 22,4V16A2,2 0 0,1 20,18H13.9L10.2,21.71C10,21.9 9.75,22 9.5,22V22H9Z'
const mdiShare = 'M21,12L14,5V9C7,10 4,15 3,20C5.5,16.5 9,14.9 14,14.9V19L21,12Z'
const mdiMagnify = 'M9.5,3A6.5,6.5 0 0,1 16,9.5C16,11.11 15.41,12.59 14.44,13.73L14.71,14H15.5L20.5,19L19,20.5L14,15.5V14.71L13.73,14.44C12.59,15.41 11.11,16 9.5,16A6.5,6.5 0 0,1 3,9.5A6.5,6.5 0 0,1 9.5,3M9.5,5C7,5 5,7 5,9.5C5,12 7,14 9.5,14C12,14 14,12 14,9.5C14,7 12,5 9.5,5Z'
const mdiDownload = 'M5,20H19V18H5M19,9H15V3H9V9H5L12,16L19,9Z'
const mdiUpload = 'M9,16V10H5L12,3L19,10H15V16H9M5,20V18H19V20H5Z'
const mdiChartLine = 'M16,11.78L20.24,4.45L21.97,5.45L16.74,14.5L10.23,10.75L5.46,19H22V21H2V3H4V17.54L9.5,8L16,11.78Z'
const mdiConnection = 'M21.4 7.5C22.2 8.3 22.2 9.6 21.4 10.3L18.6 13.1L10.8 5.3L13.6 2.5C14.4 1.7 15.7 1.7 16.4 2.5L18.2 4.3L21.2 1.3L22.6 2.7L19.6 5.7L21.4 7.5M15.6 13.3L14.2 11.9L11.4 14.7L9.3 12.6L12.1 9.8L10.7 8.4L7.9 11.2L6.4 9.8L3.6 12.6C2.8 13.4 2.8 14.7 3.6 15.4L5.4 17.2L1.4 21.2L2.8 22.6L6.8 18.6L8.6 20.4C9.4 21.2 10.7 21.2 11.4 20.4L14.2 17.6L12.8 16.2L15.6 13.3Z'

// The shape a freshly-reset widget chrome falls back to. Kept as a factory so
// callers of resetDraft() always get a deep copy (never a shared reference).
function defaultStyleConfig() {
	return {
		backgroundColor: '',
		borderStyle: 'none',
		borderColor: '',
		borderWidth: 1,
		borderRadius: 12,
		padding: { top: 0, right: 0, bottom: 0, left: 0 },
		headerStyle: { backgroundColor: '', textColor: '' },
	}
}

/**
 * CnWidgetStyleEditorModal — isolated host (ADR-004) for editing a single
 * dashboard-widget's chrome: its title override, background colour, border, padding, header colours and icon.
 * It is a pure editor: it does NO API and NO grid work. On Save it mutates the
 * passed `widget` object in place (writing `widget.styleConfig`, `widget.showTitle`,
 * `widget.customTitle`, `widget.customIcon`) and emits `save` with the same
 * object, so the parent can persist. The draft is a working copy; nothing on the
 * `widget` changes until Save (Cancel / Esc / backdrop discard the draft).
 *
 * @spec openspec/specs/cn-widget-library/spec.md
 */
export default {
	name: 'CnWidgetStyleEditorModal',

	components: {
		CnDialog,
		CnLanguageSwitch,
		CnTranslatableTextField,
		NcButton,
		NcTextField,
		NcSelect,
		NcColorPicker,
		NcCheckboxRadioSwitch,
		NcNoteCard,
		CnIconBrowser,
	},

	props: {
		/** Toggles visibility. Going `false → true` re-seeds the draft from `widget`. */
		show: {
			type: Boolean,
			default: false,
		},

		/**
		 * The widget chrome being edited. Its `styleConfig` and chrome fields
		 * (`showTitle`, `customTitle`, `customIcon`) are mutated in place on Save.
		 *
		 * @type {{styleConfig?: object, showTitle?: boolean, customTitle?: string, customIcon?: string, title?: string}}
		 */
		widget: {
			type: Object,
			required: true,
		},

		/** Split the window into a Content tab (the type's own form) and an Appearance tab. Only when the type has a form. */
		tabbed: {
			type: Boolean,
			default: false,
		},

		/** Offer the chrome (title, background, border, padding, header, icon). Off for a host that stores only the type's content; a type registered `noChrome` never offers it; ignored for a type without a form. */
		appearance: {
			type: Boolean,
			default: true,
		},

		/** One scrolling form with a Content and an Appearance heading (board LpConfigureWidget). Only when the type has a form; `tabbed` wins. */
		sectioned: {
			type: Boolean,
			default: false,
		},

		/**
		 * Upload transport handed to the type's form (image and file fields), as on `CnAddWidgetModal`.
		 *
		 * @type {((file: File) => Promise<{url: string}>)|null}
		 */
		fileUploadFn: {
			type: Function,
			default: null,
		},

		/**
		 * Calendar list loader handed to the type's form (calendar widgets), as on `CnAddWidgetModal`.
		 *
		 * @type {(() => Promise<Array<{key: string, name: string, color: string}>>)|null}
		 */
		calendarsFetcher: {
			type: Function,
			default: null,
		},

		/**
		 * The page's languages, as on `CnAddWidgetModal`. With more than one the window shows a language
		 * switch and the title and the type form's text fields edit one language at a time.
		 *
		 * @type {{primary: string, available: string[]}|null}
		 */
		languages: {
			type: Object,
			default: null,
		},

		/**
		 * The object context `{ register, schema }` of the page the widget is on, as on
		 * `CnAddWidgetModal`. Provided to the type form as `cnObjectContext`, so a data form loads
		 * that schema even though the window teleports out of the page. Null keeps the context the
		 * window sits in.
		 *
		 * @type {{register: string, schema: string}|null}
		 */
		dataContext: {
			type: Object,
			default: null,
		},

		/**
		 * Upload transport for a custom icon (the icon browser's Upload), as on `CnAddWidgetModal`.
		 *
		 * @type {((dataUrl: string) => Promise<{url: string}>)|null}
		 */
		uploadFn: {
			type: Function,
			default: null,
		},

		/**
		 * Non-fatal notices about the widget, shown above its form on the Content tab, as on
		 * `CnAddWidgetModal`: each `{ text, type?, id?, dismissible? }`, `type` one of `warning`
		 * (default), `info`, `error`, `success`. Dismiss emits `dismiss-notice` with the notice's
		 * `id` (its index without one); the host drops it.
		 *
		 * @type {Array<{text: string, type?: string, id?: string, dismissible?: boolean}>}
		 */
		notices: {
			type: Array,
			default: () => [],
		},

		/** The window title; defaults to "Customize widget". */
		title: {
			type: String,
			default: '',
		},

		/** A context line above the title, such as the page's name. */
		kicker: {
			type: String,
			default: '',
		},

		/** Whether to show the Delete button (false for compulsory widgets). */
		deletable: {
			type: Boolean,
			default: true,
		},

		/**
		 * Extra icon options appended to the built-in set, e.g. an app's own
		 * icon pack. Each `{ id, label, icon }` where `icon` may be an MDI path
		 * OR a URL/absolute path (rendered as an `<img>`). Default `[]`.
		 *
		 * @deprecated CnIconBrowser now ships the NL-government sets by default
		 * (RVO lazily), which is what nearly every consumer passed this for. Drop
		 * the prop and they appear on their own tabs — passing the pack here forces
		 * it into the eager bundle instead. Still honoured so no icons vanish.
		 *
		 * @type {Array<{id: string, label: string, icon: string}>}
		 */
		extraIconOptions: {
			type: Array,
			default: () => [],
		},
	},

	emits: [
		/** Fired on Cancel, backdrop click, or Esc — never mutates the widget. */
		'close',
		/**
		 * @event save Fired after the draft is written onto `widget`. Payload is the same mutated `widget`.
		 * @type {object}
		 */
		'save',
		/** Fired when the Delete button is clicked. Payload is the `widget`. */
		'delete',
		/**
		 * @event dismiss-notice A notice's Dismiss was pressed. Payload is its `id`, or its index without one.
		 * @type {string|number}
		 */
		'dismiss-notice',
	],

	setup(props) {
		// The language the text fields edit, published to the type form's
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
		// The page's object context for the type form; without dataContext the
		// one the window sits in passes through unchanged.
		const ambientContext = inject('cnObjectContext', null)
		provide('cnObjectContext', computed(() => props.dataContext
			|| (isRef(ambientContext) ? ambientContext.value : ambientContext)
			|| null))
		return { activeLanguage, languageState }
	},

	data() {
		return {
			draft: this.buildDraft(this.widget),
			// Working copy of the typed widget's `content` (when its type
			// registers a config form). Seeded from the widget on open.
			draftContent: this.widget && this.widget.content ? JSON.parse(JSON.stringify(this.widget.content)) : null,
			contentErrors: [],
			activeTab: 'content',
			iconOptions: [
				{ id: 'file', label: t('nextcloud-vue', 'Files'), icon: mdiFile },
				{ id: 'folder', label: t('nextcloud-vue', 'Folder'), icon: mdiFolder },
				{ id: 'calendar', label: t('nextcloud-vue', 'Calendar'), icon: mdiCalendar },
				{ id: 'contacts', label: t('nextcloud-vue', 'Contacts'), icon: mdiAccount },
				{ id: 'mail', label: t('nextcloud-vue', 'Mail'), icon: mdiEmail },
				{ id: 'office', label: t('nextcloud-vue', 'Office'), icon: mdiBriefcase },
				{ id: 'link', label: t('nextcloud-vue', 'Link'), icon: mdiLink },
				{ id: 'home', label: t('nextcloud-vue', 'Home'), icon: mdiHome },
				{ id: 'user', label: t('nextcloud-vue', 'User'), icon: mdiAccountCircle },
				{ id: 'group', label: t('nextcloud-vue', 'Group'), icon: mdiAccountGroup },
				{ id: 'settings', label: t('nextcloud-vue', 'Settings'), icon: mdiCog },
				{ id: 'picture', label: t('nextcloud-vue', 'Picture'), icon: mdiImage },
				{ id: 'video', label: t('nextcloud-vue', 'Video'), icon: mdiVideo },
				{ id: 'audio', label: t('nextcloud-vue', 'Audio'), icon: mdiMusic },
				{ id: 'star', label: t('nextcloud-vue', 'Star'), icon: mdiStar },
				{ id: 'favorite', label: t('nextcloud-vue', 'Favorite'), icon: mdiHeart },
				{ id: 'checkmark', label: t('nextcloud-vue', 'Checkmark'), icon: mdiCheck },
				{ id: 'tag', label: t('nextcloud-vue', 'Tag'), icon: mdiTag },
				{ id: 'comment', label: t('nextcloud-vue', 'Comment'), icon: mdiComment },
				{ id: 'share', label: t('nextcloud-vue', 'Share'), icon: mdiShare },
				{ id: 'search', label: t('nextcloud-vue', 'Search'), icon: mdiMagnify },
				{ id: 'download', label: t('nextcloud-vue', 'Download'), icon: mdiDownload },
				{ id: 'upload', label: t('nextcloud-vue', 'Upload'), icon: mdiUpload },
				{ id: 'monitoring', label: t('nextcloud-vue', 'Monitoring'), icon: mdiChartLine },
				{ id: 'integration', label: t('nextcloud-vue', 'Integration'), icon: mdiConnection },
			],
		}
	},

	computed: {
		/**
		 * Whether to show the language switch: the page has more than one language.
		 *
		 * @return {boolean}
		 */
		showLanguageSwitch() {
			return Boolean(this.languageState) && this.languageState.available.length > 1
		},

		/**
		 * One switch button per language, the primary marked as such.
		 *
		 * @return {Array<{code: string, name: string, meta: string}>}
		 */
		languageOptions() {
			if (!this.languageState) {
				return []
			}
			const { primary, available } = this.languageState
			return available.map((code) => ({
				code,
				name: widgetLanguageName(code),
				meta: code === primary ? t('nextcloud-vue', 'primary language') : '',
			}))
		},

		/**
		 * The line next to the switch.
		 *
		 * @return {string}
		 */
		languageSwitchHelp() {
			return t('nextcloud-vue', 'An empty field shows the {primary} text. Readers see the language of their Nextcloud.', {
				primary: widgetLanguageName(this.languageState?.primary),
			})
		},

		/**
		 * The border styles REQ-WDG-011 names, as select options.
		 *
		 * @spec openspec/specs/cn-widget-library/spec.md
		 * @return {Array<{id: string, label: string}>} the options.
		 */
		showTabs() {
			return this.tabbed && this.hasTypeForm && this.showAppearance
		},

		showAppearance() {
			return (this.appearance && !this.typeNoChrome) || !this.hasTypeForm
		},

		/** The type's renderer when its registry entry sets `preview`, else null. */
		previewRenderer() {
			const entry = this.widget && this.widget.type ? getWidgetTypeEntry(this.widget.type) : null
			return entry && entry.preview === true && entry.renderer ? entry.renderer : null
		},

		/** Draw the Preview: the settings window's layouts only, a type with a form and a preview renderer. */
		showPreview() {
			return (this.sectioned || this.tabbed) && this.hasTypeForm && this.previewRenderer !== null
		},

		/** The draft content, its texts in the active language. */
		previewContent() {
			const content = this.draftContent || {}
			const state = this.languageState
			return resolveWidgetContent(content, getTranslatableContentPaths(this.widget.type), state?.active || '', state?.primary || '')
		},

		/** The preview's title in the active language. */
		previewTitle() {
			const state = this.languageState
			return resolveWidgetText(this.draft.customTitle, state?.active || '', state?.primary || '') || this.titlePlaceholder
		},

		/** The preview frame's background, when one is chosen. */
		previewStyle() {
			return this.showAppearance && this.draft.backgroundColor ? { backgroundColor: this.draft.backgroundColor } : null
		},

		/** Whether the widget's type owns its title (`ownsTitle`, as on CnAddWidgetModal): no second Title then. */
		typeOwnsTitle() {
			const entry = this.widget && this.widget.type ? getWidgetTypeEntry(this.widget.type) : null
			return !!(entry && entry.ownsTitle)
		},

		/** Whether the widget's type is registered `noChrome` (as on CnAddWidgetModal): no Appearance then. */
		typeNoChrome() {
			const entry = this.widget && this.widget.type ? getWidgetTypeEntry(this.widget.type) : null
			return !!(entry && entry.noChrome)
		},

		showSections() {
			return this.sectioned && !this.tabbed && this.hasTypeForm && this.showAppearance
		},

		tabs() {
			return [
				{ id: 'content', label: t('nextcloud-vue', 'Content') },
				{ id: 'appearance', label: t('nextcloud-vue', 'Appearance') },
			]
		},

		borderStyleOptions() {
			return [
				{ id: 'none', label: t('nextcloud-vue', 'None') },
				{ id: 'solid', label: t('nextcloud-vue', 'Solid') },
				{ id: 'dashed', label: t('nextcloud-vue', 'Dashed') },
				{ id: 'dotted', label: t('nextcloud-vue', 'Dotted') },
			]
		},

		/**
		 * The selected border-style option.
		 *
		 * @return {{id: string, label: string}} the option for `draft.borderStyle`.
		 */
		borderStyleOption() {
			return this.borderStyleOptions.find((option) => option.id === this.draft.borderStyle) || this.borderStyleOptions[0]
		},

		/**
		 * The four padding sides with their field labels.
		 *
		 * @return {Array<{id: string, label: string}>} the sides.
		 */
		paddingSides() {
			return [
				{ id: 'top', label: t('nextcloud-vue', 'Padding top (px)') },
				{ id: 'right', label: t('nextcloud-vue', 'Padding right (px)') },
				{ id: 'bottom', label: t('nextcloud-vue', 'Padding bottom (px)') },
				{ id: 'left', label: t('nextcloud-vue', 'Padding left (px)') },
			]
		},

		/**
		 * Placeholder for the custom-title field — the widget's own title.
		 *
		 * @return {string} the fallback widget title.
		 */
		titlePlaceholder() {
			return this.widget?.title || t('nextcloud-vue', 'Widget title')
		},

		/**
		 * The config sub-form component registered for this widget's type
		 * (e.g. `stat` → CnStatWidgetForm), or null for chrome-only widgets.
		 *
		 * @return {(object|null)} the form component reference.
		 */
		typeFormComponent() {
			const type = this.widget && this.widget.type
			if (!type) {
				return null
			}
			const entry = getWidgetTypeEntry(type)
			return (entry && entry.form) || null
		},

		/** Whether this widget type contributes its own content config form. */
		hasTypeForm() {
			return this.typeFormComponent !== null
		},

		/**
		 * Whether this widget is a self-contained card (stat / gauge / delta),
		 * which renders headerless by default. Drives the Title toggle's default
		 * so re-saving an untouched card doesn't hand it back a chrome header.
		 *
		 * @return {boolean} true when the registry entry is a card.
		 */
		isCardWidget() {
			const type = this.widget && this.widget.type
			if (!type) {
				return false
			}
			const entry = getWidgetTypeEntry(type)
			return Boolean(entry && entry.card === true)
		},

		/**
		 * The built-in `{id,label,icon}` set as a CnIconBrowser catalogue. `icon`
		 * is an MDI path string, which is also the emitted value — so what the
		 * draft stores is unchanged by the move off NcSelect.
		 *
		 * @return {Array<object>} the catalogue entries.
		 */
		builtinCatalogue() {
			return this.iconOptions.map((option) => ({
				key: option.id,
				label: option.label,
				value: option.icon,
				path: option.icon,
				search: option.label.toLowerCase(),
			}))
		},

		/**
		 * `extraIconOptions` (deprecated) as curated URL icons for the Custom tab.
		 *
		 * Consumers passed image-URL icons here to widen the built-in set — chiefly
		 * LaunchPad's NL-government pack. That pack now ships with CnIconBrowser by
		 * default (lazily), so consumers should drop the prop; it is still honoured
		 * so nobody's icons vanish on upgrade.
		 *
		 * @return {Array<{id: string, label: string, url: string}>} the URL icons.
		 */
		legacyExtraIcons() {
			return this.extraIconOptions.map((option) => ({
				id: option.id,
				label: option.label,
				url: option.icon,
			}))
		},
	},

	watch: {
		/**
		 * Re-seed the draft from the widget when the modal opens.
		 *
		 * @param {boolean} isOpen the new `show` value.
		 * @return {void}
		 */
		show(isOpen) {
			if (isOpen) {
				this.activeTab = 'content'
				this.activeLanguage = this.languageState?.primary || ''
				this.draft = this.buildDraft(this.widget)
				this.draftContent = this.widget && this.widget.content
					? JSON.parse(JSON.stringify(this.widget.content))
					: null
			}
		},
	},

	mounted() {
		document.addEventListener('keydown', this.onKeydown)
	},

	beforeUnmount() {
		document.removeEventListener('keydown', this.onKeydown)
	},

	methods: {
		/**
		 * The note card type of a notice: its own when known, else `warning`.
		 *
		 * @param {{type?: string}} notice The notice.
		 * @return {string}
		 */
		noticeType(notice) {
			return ['warning', 'info', 'error', 'success'].includes(notice && notice.type) ? notice.type : 'warning'
		},

		/**
		 * @param {{id?: string}} notice The notice.
		 * @param {number} index Its position.
		 */
		dismissNotice(notice, index) {
			this.$emit('dismiss-notice', notice.id ?? index)
		},

		t,

		/**
		 * Read a pixel field: a whole number of at least 0, else the fallback.
		 *
		 * @spec openspec/specs/cn-widget-library/spec.md
		 * @param {string|number} value The field value.
		 * @param {number} fallback Used when the value is empty or not a number.
		 * @return {number} the pixels.
		 */
		toPixels(value, fallback) {
			const number = Number.parseInt(value, 10)
			return Number.isFinite(number) && number >= 0 ? number : fallback
		},

		/**
		 * Build the working-copy draft from a widget's current chrome + styleConfig.
		 * Always a deep copy so editing the draft never touches the live widget
		 * before Save.
		 *
		 * @param {object} widget the widget chrome to read from.
		 * @return {object} the draft state.
		 */
		buildDraft(widget) {
			const base = defaultStyleConfig()
			const sc = (widget && widget.styleConfig) || {}
			const entry = widget?.type ? getWidgetTypeEntry(widget.type) : null
			const isCard = Boolean(entry && entry.card === true)
			return {
				// Cards default headerless; anything else defaults to showing the header.
				showTitle: typeof widget?.showTitle === 'boolean' ? widget.showTitle : !isCard,
				customTitle: widget?.customTitle || '',
				customIcon: widget?.customIcon || '',
				backgroundColor: sc.backgroundColor || base.backgroundColor,
				borderStyle: sc.borderStyle || base.borderStyle,
				borderColor: sc.borderColor || base.borderColor,
				borderWidth: sc.borderWidth ?? base.borderWidth,
				borderRadius: sc.borderRadius ?? base.borderRadius,
				padding: {
					top: sc.padding?.top || base.padding.top,
					right: sc.padding?.right || base.padding.right,
					bottom: sc.padding?.bottom || base.padding.bottom,
					left: sc.padding?.left || base.padding.left,
				},

				headerStyle: {
					backgroundColor: sc.headerStyle?.backgroundColor || '',
					textColor: sc.headerStyle?.textColor || '',
				},
			}
		},

		/**
		 * Reset the draft to library defaults. Does not touch the live widget.
		 *
		 * @return {void}
		 */
		resetDraft() {
			const base = defaultStyleConfig()
			this.draft = {
				showTitle: !this.isCardWidget,
				customTitle: '',
				customIcon: '',
				...base,
			}
		},

		/**
		 * Commit the draft onto the passed `widget` in place and emit `save`.
		 * Mutates `widget.styleConfig` + chrome fields directly (never a copy of
		 * the defaults), then hands the same object back to the parent.
		 *
		 * @return {void}
		 */
		onSave() {
			// Validate the type's form first, so a blocked Save leaves the widget untouched.
			if (this.hasTypeForm) {
				const form = this.$refs.typeForm
				const errors = (form && typeof form.validate === 'function') ? form.validate() : []
				if (errors.length > 0) {
					this.contentErrors = errors
					this.activeTab = 'content'
					this.$nextTick(() => this.$refs.typeForm?.$el?.scrollIntoView?.({ block: 'nearest' }))
					return
				}
				this.contentErrors = []
			}

			if (this.showAppearance) {
				this.commitChrome()
			}

			if (this.hasTypeForm && this.draftContent !== null) {
				this.widget.content = this.draftContent
			}

			this.$emit('save', this.widget)
		},

		/**
		 * Write the chrome draft (styleConfig, title, icon) onto the widget.
		 *
		 * @return {void}
		 */
		commitChrome() {
			if (!this.widget.styleConfig || typeof this.widget.styleConfig !== 'object') {
				this.widget.styleConfig = {}
			}
			const sc = this.widget.styleConfig
			sc.backgroundColor = this.draft.backgroundColor || null
			sc.borderStyle = this.draft.borderStyle
			sc.borderColor = this.draft.borderColor || null
			sc.borderWidth = this.draft.borderWidth
			sc.borderRadius = this.draft.borderRadius
			sc.padding = { ...this.draft.padding }
			const header = this.draft.headerStyle
			if (header.backgroundColor || header.textColor) {
				sc.headerStyle = {
					backgroundColor: header.backgroundColor || null,
					textColor: header.textColor || null,
				}
			} else {
				delete sc.headerStyle
			}

			this.widget.showTitle = this.draft.showTitle
			this.widget.customTitle = this.draft.customTitle || null
			this.widget.customIcon = this.draft.customIcon || null
		},

		/**
		 * Cancel / backdrop / Esc — discard the draft, never mutate the widget.
		 *
		 * @return {void}
		 */
		onCancel() {
			this.$emit('close')
		},

		/**
		 * Delete button — forward the widget for the parent to remove.
		 *
		 * @return {void}
		 */
		onDelete() {
			this.$emit('delete', this.widget)
		},

		/**
		 * Esc-key fallback (in case NcModal's own handler is suppressed by a
		 * parent focus-trap). Emits `close`, never `save`.
		 *
		 * @param {KeyboardEvent} event the keydown event.
		 * @return {void}
		 */
		onKeydown(event) {
			if (this.show && event.key === 'Escape') {
				this.$emit('close')
			}
		},
	},
}
</script>

<style scoped>
/* NcDialog owns the padding and the heading (via `name`), so the wrapper and
   title rules the NcModal markup needed are gone. */
.cn-widget-style-editor__tabs {
	display: flex;
	gap: 4px;
	border-bottom: 1px solid var(--color-border);
}

.cn-widget-style-editor__tab {
	padding: 8px 12px;
	border: 0;
	border-bottom: 2px solid transparent;
	border-radius: 0;
	background: transparent;
	color: var(--color-main-text);
	cursor: pointer;
}

.cn-widget-style-editor__tab--active {
	border-bottom-color: var(--color-primary-element);
	font-weight: bold;
}

.cn-widget-style-editor__section {
	margin-bottom: 24px;
	padding-bottom: 24px;
	border-bottom: 1px solid var(--color-border);
}

.cn-widget-style-editor__section:last-of-type {
	border-bottom: none;
}

.cn-widget-style-editor__group-title {
	font-size: 16px;
	font-weight: 600;
	margin: 0 0 12px;
	color: var(--color-main-text);
}

.cn-widget-style-editor__preview-frame {
	padding: 12px 16px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large);
	background: var(--color-main-background);
}

.cn-widget-style-editor__preview-title {
	margin: 0 0 8px;
	font-weight: 700;
}

.cn-widget-style-editor__section-title {
	font-size: 14px;
	font-weight: 600;
	margin: 0 0 16px;
	color: var(--color-text-maxcontrast);
	text-transform: uppercase;
}

.cn-widget-style-editor__row {
	display: flex;
	align-items: center;
	gap: 12px;
	margin-bottom: 12px;
}

.cn-widget-style-editor__label {
	width: 80px;
	flex-shrink: 0;
}

.cn-widget-style-editor__fields {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
	gap: 12px;
	margin: 12px 0;
}

.cn-widget-style-editor__color-preview {
	width: 20px;
	height: 20px;
	border-radius: 4px;
	border: 1px solid var(--color-border);
}

/* The actions row itself is NcDialog's `#actions` slot now; only the right-hand
   button cluster inside it still needs its own layout. */
.cn-widget-style-editor__icon-option {
	display: flex;
	align-items: center;
	gap: 12px;
	padding: 4px 0;
}

.cn-widget-style-editor__icon-preview {
	width: 24px;
	height: 24px;
	display: block;
	flex-shrink: 0;
	fill: currentColor;
	object-fit: contain;
}

.cn-widget-style-editor__icon-label {
	flex: 1;
}

.cn-widget-style-editor__notices {
	display: flex;
	flex-direction: column;
	gap: 4px;
	margin-block-end: 12px;
}

.cn-widget-style-editor__notice {
	display: flex;
	align-items: flex-start;
	justify-content: space-between;
	gap: 8px;
}

.cn-widget-style-editor__notice-text {
	flex: 1 1 auto;
	min-width: 0;
}
</style>
