<!--
  CnObjectDataWidget — Schema-driven editable data grid widget.

  Displays object properties in a CSS grid layout, auto-generated from a JSON Schema.
  Each cell shows a formatted value. Clicking an editable cell opens an inline editor
  matching the property type (text, select, date, checkbox, textarea, etc.).
  When any value is changed, a Save button appears in the widget header.

  Supports per-property overrides for order, grid span, visibility, editability, and widget type.
-->
<template>
	<CnObjectDataWidget
		v-if="preview"
		v-bind="previewWidget"
		data-testid="cn-object-data-widget-preview" />
	<CnWidgetWrapper
		v-else
		:title="title"
		:showTitle="showTitle"
		:showActions="showActions"
		:borderless="borderless"
		:flush="flush"
		:chromeless="chromeless"
		:widgetId="widgetId || objectType"
		:documentationUrl="documentationUrl"
		:titleIconPosition="(iconComponent || iconName) ? 'left' : 'right'">
		<template v-if="iconName" #title-icon>
			<CnIcon :name="iconName" :size="20" />
		</template>
		<template v-else-if="iconComponent" #title-icon>
			<component :is="iconComponent" :size="20" />
		</template>
		<template #actions>
			<NcButton
				v-if="isDirty"
				variant="primary"
				:disabled="saving"
				@click="save">
				<template #icon>
					<NcLoadingIcon v-if="saving" :size="20" />
					<ContentSaveOutline v-else :size="20" />
				</template>
				{{ saveLabel }}
			</NcButton>
			<NcButton
				v-if="isDirty"
				@click="discard">
				{{ discardLabel }}
			</NcButton>
			<slot name="actions" />
		</template>
		<!-- Object-specific item appended after the built-in
		     Refresh / Documentation / Request-a-feature trio. -->
		<template #action-items>
			<NcActionButton
				v-if="editable"
				:closeAfterClick="true"
				@click="editModalOpen = true">
				<template #icon>
					<Pencil :size="20" />
				</template>
				{{ editLabel }}
			</NcActionButton>
			<NcActionButton
				:closeAfterClick="true"
				@click="metadataModalOpen = true">
				<template #icon>
					<InformationOutline :size="20" />
				</template>
				{{ metadataLabel }}
			</NcActionButton>
		</template>

		<!-- Empty state -->
		<div v-if="!resolvedFields.length" class="cn-object-data-widget__empty">
			{{ emptyLabel }}
		</div>

		<!-- Collapsed, the grid shows the fields that fit the cell (or the
		     first `collapsedFields`); "Show all N fields" renders the rest. -->
		<div v-else class="cn-object-data-widget__grid-wrap">
			<div
				ref="grid"
				class="cn-object-data-widget__grid"
				:class="{ 'cn-object-data-widget__grid--inputs': fieldLook === 'input' }"
				:style="gridStyle">
				<div
					v-for="field in visibleFields"
					:key="field.key"
					class="cn-object-data-widget__cell"
					:style="cellStyle(field)">
					<!-- Label -->
					<div class="cn-object-data-widget__label">
						{{ field.label }}
					</div>

					<!-- Editing mode for this field -->
					<div
						v-if="editingField === field.key"
						class="cn-object-data-widget__editor">
						<!-- Per-field slot override -->
						<slot
							v-if="$slots['field-' + field.key]"
							:name="'field-' + field.key"
							:field="field"
							:value="editData[field.key]"
							:update="(val) => updateField(field.key, val)"
							:cancel="cancelEdit" />

						<!-- Auto-generated editor -->
						<template v-else>
							<!-- Text / Email / URL -->
							<NcTextField
								v-if="field.widget === 'text' || field.widget === 'email' || field.widget === 'url'"
								ref="activeEditor"
								:aria-label="field.label"
								:modelValue="editData[field.key] != null ? String(editData[field.key]) : ''"
								:type="field.widget === 'email' ? 'email' : field.widget === 'url' ? 'url' : 'text'"
								:placeholder="field.description"
								@update:modelValue="val => updateField(field.key, val)"
								@keydown.enter="commitEdit"
								@keydown.escape="cancelEdit" />

							<!-- Number -->
							<NcTextField
								v-else-if="field.widget === 'number'"
								ref="activeEditor"
								:aria-label="field.label"
								:modelValue="editData[field.key] != null ? String(editData[field.key]) : ''"
								type="number"
								:placeholder="field.description"
								@update:modelValue="val => updateField(field.key, val !== '' ? Number(val) : null)"
								@keydown.enter="commitEdit"
								@keydown.escape="cancelEdit" />

							<!-- Textarea -->
							<textarea
								v-else-if="field.widget === 'textarea'"
								ref="activeEditor"
								:aria-label="field.label"
								class="cn-object-data-widget__textarea"
								:value="editData[field.key] || ''"
								:placeholder="field.description"
								rows="4"
								@input="updateField(field.key, $event.target.value)"
								@keydown.escape="cancelEdit" />

							<!-- Relation ($ref / x-openregister-relation): pick the
						     referenced object by NAME — the raw uuid is never a
						     user-facing value (ADR-062). Options load from the
						     target schema on edit start. Array relations keep
						     their generic editor for now. -->
							<NcSelect
								v-else-if="isSingleRelationField(field.key)"
								ref="activeEditor"
								:ariaLabelCombobox="field.label"
								:options="relationOptions[field.key] || []"
								:modelValue="relationSelectedOption(field)"
								:loading="relationOptionsLoading"
								label="label"
								:clearable="!field.required"
								@update:modelValue="onRelationChange(field, $event)"
								@close="commitEdit" />

							<!-- Nextcloud group or user (`referenceType: nextcloud-group`
						     / `nextcloud-user`, one or a list): pick by display name,
						     store the group id or uid. The same search the create and
						     edit dialogs use. -->
							<component
								:is="isUserPicker(field) ? 'NcSelectUsers' : 'NcSelect'"
								v-else-if="isPersonPicker(field)"
								ref="activeEditor"
								:inputLabel="field.label"
								:labelOutside="true"
								:options="personOptions[field.key] || []"
								:modelValue="personSelected(field)"
								:multiple="isPersonMultiple(field)"
								:keepOpen="isPersonMultiple(field)"
								:loading="personLoading === field.key"
								:filterable="false"
								:clearable="!field.required"
								label="label"
								@search="(q) => searchPeople(field, q)"
								@update:modelValue="onPersonChange(field, $event)"
								@close="isPersonMultiple(field) ? undefined : commitEdit()" />

							<!-- Select -->
							<NcSelect
								v-else-if="field.widget === 'select'"
								ref="activeEditor"
								:ariaLabelCombobox="field.label"
								:options="getSelectOptions(field)"
								:modelValue="getSelectedOption(field)"
								:clearable="!field.required"
								@update:modelValue="onSelectChange(field, $event)"
								@close="commitEdit" />

							<!-- Multiselect -->
							<NcSelect
								v-else-if="field.widget === 'multiselect'"
								ref="activeEditor"
								:ariaLabelCombobox="field.label"
								:options="getMultiselectOptions(field)"
								:modelValue="getSelectedMultiselectOptions(field)"
								:multiple="true"
								:keepOpen="true"
								:clearable="true"
								@update:modelValue="onMultiselectChange(field, $event)" />

							<!-- Tags -->
							<NcSelect
								v-else-if="field.widget === 'tags'"
								ref="activeEditor"
								:ariaLabelCombobox="field.label"
								:modelValue="editData[field.key] || []"
								:multiple="true"
								:keepOpen="true"
								:taggable="true"
								:clearable="true"
								@update:modelValue="val => updateField(field.key, val)" />

							<!-- Checkbox / Switch -->
							<NcCheckboxRadioSwitch
								v-else-if="field.widget === 'checkbox'"
								:modelValue="!!editData[field.key]"
								type="switch"
								@update:modelValue="val => { updateField(field.key, val); commitEdit() }">
								{{ editData[field.key] ? 'Yes' : 'No' }}
							</NcCheckboxRadioSwitch>

							<!-- Date -->
							<NcTextField
								v-else-if="field.widget === 'date'"
								ref="activeEditor"
								:aria-label="field.label"
								:modelValue="editData[field.key] || ''"
								type="date"
								@update:modelValue="val => updateField(field.key, val)"
								@keydown.enter="commitEdit"
								@keydown.escape="cancelEdit" />

							<!-- Datetime -->
							<NcTextField
								v-else-if="field.widget === 'datetime'"
								ref="activeEditor"
								:aria-label="field.label"
								:modelValue="editData[field.key] || ''"
								type="datetime-local"
								@update:modelValue="val => updateField(field.key, val)"
								@keydown.enter="commitEdit"
								@keydown.escape="cancelEdit" />

							<!-- Fallback: text -->
							<NcTextField
								v-else
								ref="activeEditor"
								:aria-label="field.label"
								:modelValue="editData[field.key] != null ? String(editData[field.key]) : ''"
								:placeholder="field.description"
								@update:modelValue="val => updateField(field.key, val)"
								@keydown.enter="commitEdit"
								@keydown.escape="cancelEdit" />
						</template>

						<!-- Confirm/Cancel for non-auto-committing editors -->
						<div
							v-if="field.widget !== 'checkbox'"
							class="cn-object-data-widget__editor-actions">
							<NcButton variant="tertiary-no-background" :aria-label="t('nextcloud-vue', 'Save')" @click="commitEdit">
								<template #icon>
									<Check :size="20" />
								</template>
							</NcButton>
							<NcButton variant="tertiary-no-background" :aria-label="t('nextcloud-vue', 'Cancel')" @click="cancelEdit">
								<template #icon>
									<Close :size="20" />
								</template>
							</NcButton>
						</div>
					</div>

					<!-- Display mode -->
					<div
						v-else
						:id="isEditable(field) ? editValueId(field) : undefined"
						class="cn-object-data-widget__value"
						:class="{
							'cn-object-data-widget__value--editable': isEditable(field),
							'cn-object-data-widget__value--empty': isValueEmpty(field.key),
						}"
						:tabindex="isEditable(field) ? 0 : -1"
						:role="isEditable(field) ? 'button' : undefined"
						:aria-labelledby="isEditable(field) ? editValueId(field) + ' ' + editHintId(field) : undefined"
						@click="isEditable(field) && startEdit(field)"
						@keydown.enter="isEditable(field) && startEdit(field)">
						<!-- Per-field display slot override -->
						<slot
							v-if="$slots['display-' + field.key]"
							:name="'display-' + field.key"
							:field="field"
							:value="displayValues[field.key]"
							:raw="fieldValues[field.key]" />
						<template v-else>
							<!-- referenceType (AD-18): a property pointing at a registered
							     integration (calendar, flow, contacts, ...) renders that
							     integration's single-entity widget, not the raw value. -->
							<component
								:is="referenceWidgetOf(field)"
								v-if="referenceWidgetOf(field) && !isValueEmpty(field.key)"
								v-bind="referenceWidgetProps(field)"
								:data-testid="`cn-object-data-reference-${field.key}`" />
							<!-- `tagPills`: a tags field as pills, each with a remove
							     button, and "+ Label" to add one (DqZaak Zaakgegevens). -->
							<span
								v-else-if="hasTagPills(field)"
								class="cn-object-data-widget__tags"
								:data-testid="`cn-object-data-tags-${field.key}`">
								<span
									v-for="tag in tagsOf(field)"
									:key="tag"
									class="cn-object-data-widget__tag">
									{{ tag }}
									<button
										v-if="isEditable(field)"
										type="button"
										class="cn-object-data-widget__tag-remove"
										:aria-label="t('nextcloud-vue', 'Remove {label}', { label: tag })"
										:disabled="saving"
										:data-testid="`cn-object-data-tag-remove-${field.key}`"
										@click.stop="removeTag(field, tag)"
										@keydown.enter.stop>
										<Close :size="14" />
									</button>
								</span>
								<NcButton
									v-if="isEditable(field)"
									variant="tertiary"
									size="small"
									class="cn-object-data-widget__tag-add"
									:data-testid="`cn-object-data-tag-add-${field.key}`"
									@click.stop="startEdit(field)"
									@keydown.enter.stop>
									{{ tagAddLabel(field) }}
								</NcButton>
							</span>
							<!-- `pill`: the shown value as a status pill, toned by the raw value. -->
							<CnStatusBadge
								v-else-if="pillOf(field) && !isValueEmpty(field.key)"
								:label="String(displayValues[field.key])"
								:variant="pillOf(field)"
								size="small"
								:data-testid="`cn-object-data-pill-${field.key}`" />
							<!-- `widget: 'link'`: a web address as a link that opens in a
							     new tab. It has no inline editor; the form dialog edits it. -->
							<a
								v-else-if="linkHrefOf(field)"
								:href="linkHrefOf(field)"
								target="_blank"
								rel="noopener noreferrer"
								class="cn-object-data-widget__link"
								:data-testid="`cn-object-data-link-${field.key}`"
								@click.stop>{{ displayValues[field.key] }}</a>
							<!-- A Nextcloud group (or list): its display name, cached
							     per id; the id while the name loads or when unknown. -->
							<span
								v-else-if="isGroupPicker(field) && groupIdsOf(field).length"
								class="cn-object-data-widget__groups">
								<template v-for="(gid, gi) in groupIdsOf(field)" :key="gid">
									<span v-if="gi > 0">, </span>
									<CnGroupNameCell :gid="gid" />
								</template>
							</span>
							<!-- A Nextcloud user (or list): the display name, the
							     uid while it loads or when it cannot be found. -->
							<span
								v-else-if="isUserPicker(field) && userIdsOf(field).length"
								class="cn-object-data-widget__users"
								:title="userIdsOf(field).join(', ')">
								{{ userIdsOf(field).map((uid) => personLabel(field, uid)).join(', ') }}
							</span>
							<img v-else-if="isImageField(field) && imageSrcOf(field)"
								:src="imageSrcOf(field)"
								:alt="field.label"
								class="cn-object-data-widget__image">
							<!-- Relation name still resolving: a quiet skeleton bar,
						     never a raw uuid or a bare '…' (ADR-062). -->
							<span
								v-else-if="isRelationPending(field)"
								class="cn-object-data-widget__skeleton"
								role="img"
								:aria-label="t('nextcloud-vue', 'Loading')" />
							<!-- Array of OBJECTS → compact inline table (union of the
						     first rows' keys, capped at 5 columns / 5 rows) so a
						     structured value renders legibly instead of
						     "[object Object]" (ADR-062). -->
							<div
								v-else-if="fieldValueKind(field) === 'object-array'"
								class="cn-object-data-widget__mini-table-wrap">
								<table class="cn-object-data-widget__mini-table">
									<thead>
										<tr>
											<th v-for="col in objectArrayColumns(rawOf(field))" :key="col" scope="col">
												{{ objectArrayColumnLabel(field, col) }}
											</th>
										</tr>
									</thead>
									<tbody>
										<tr v-for="(row, ri) in objectArrayRows(rawOf(field))" :key="ri">
											<td v-for="col in objectArrayColumns(rawOf(field))" :key="col">
												{{ stringifyCell(row && row[col]) }}
											</td>
										</tr>
									</tbody>
								</table>
								<div v-if="rawOf(field).length > 5" class="cn-object-data-widget__more">
									{{ t('nextcloud-vue', '{count} more', { count: rawOf(field).length - 5 }) }}
								</div>
							</div>
							<!-- Array of SCALARS → comma-separated chips. -->
							<div
								v-else-if="fieldValueKind(field) === 'scalar-array'"
								class="cn-object-data-widget__chips">
								<span
									v-for="(v, ci) in rawOf(field)"
									:key="ci"
									class="cn-object-data-widget__chip">
									{{ stringifyCell(v) }}
								</span>
							</div>
							<!-- Single plain OBJECT → key: value definition list; a
							     nested plain object (e.g. a per-language map) gets
							     its own list one level down. -->
							<dl
								v-else-if="fieldValueKind(field) === 'object'"
								class="cn-object-data-widget__deflist">
								<template v-for="(pair, pi) in objectEntries(rawOf(field))" :key="pi">
									<dt>
										{{ nestedLabel(field, [pair[0]]) }}
									</dt>
									<dd>
										<dl
											v-if="isPlainObject(pair[1])"
											class="cn-object-data-widget__deflist cn-object-data-widget__deflist--nested">
											<template v-for="(sub, si) in objectEntries(pair[1])" :key="si">
												<dt>
													{{ nestedLabel(field, [pair[0], sub[0]]) }}
												</dt>
												<dd>
													<span class="cn-object-data-widget__deflist-text">{{ stringifyNested(sub[1]) }}</span>
												</dd>
											</template>
										</dl>
										<span v-else class="cn-object-data-widget__deflist-text">{{ stringifyNested(pair[1]) }}</span>
									</dd>
								</template>
							</dl>
							<template v-else>
								{{ displayValues[field.key] }}
								<span v-if="trendOf(field)"
									class="cn-object-data-widget__trend"
									:title="trendOf(field).label"
									:aria-label="trendOf(field).label"
									role="img"
									data-testid="cn-object-data-widget-trend">{{ trendOf(field).arrow }}</span>
							</template>
						</template>
						<Pencil
							v-if="isEditable(field)"
							class="cn-object-data-widget__edit-icon"
							:size="14" />
					</div>
					<!-- The button is named by the value people see, then this hint
					     (aria-labelledby). An aria-label of only "Edit {title}" left the
					     visible value out of the name (WCAG 2.5.3 Label in Name). -->
					<span
						v-if="isEditable(field) && editingField !== field.key"
						:id="editHintId(field)"
						class="hidden-visually"
						data-testid="cn-object-data-widget-edit-hint">{{ t('nextcloud-vue', 'Edit {title}', { title: field.label }) }}</span>
					<span v-if="hintFor(field)" class="cn-object-data-widget__hint">{{ hintFor(field) }}</span>
					<!-- A refused save names the field it refused under that field. -->
					<span
						v-if="saveFieldErrors[field.key]"
						class="cn-object-data-widget__field-error"
						role="alert"
						:data-testid="`cn-object-data-field-error-${field.key}`">{{ saveFieldErrors[field.key] }}</span>
				</div>
			</div>
			<NcButton
				v-if="hasHiddenFields"
				variant="tertiary"
				wide
				class="cn-object-data-widget__toggle"
				:aria-expanded="expanded ? 'true' : 'false'"
				@click="toggleExpanded">
				{{ expanded ? collapseFieldsLabel : showAllFieldsLabel }}
			</NcButton>
		</div>

		<p
			v-if="saveErrorMessage"
			class="cn-object-data-widget__save-error"
			role="alert"
			data-testid="cn-object-data-widget-save-error">
			{{ saveErrorMessage }}
		</p>

		<p v-if="footnote" class="cn-object-data-widget__footnote" data-testid="cn-object-data-widget-footnote">
			{{ cnTranslate(footnote) }}
		</p>

		<!-- Read-only @self metadata, surfaced on demand from the
		     Metadata action item rather than as a permanent page widget. -->
		<CnObjectMetadataModal
			v-if="metadataModalOpen"
			:objectData="objectData"
			@close="metadataModalOpen = false" />

		<!-- Full-form edit (alongside the per-field inline editing) — schema-driven
		     dialog pre-filled with the current object; saves via the same path. -->
		<CnFormDialog
			v-if="editModalOpen"
			:schema="schema"
			:item="objectData"
			:dialogTitle="editLabel"
			:overrides="resolvedOverrides"
			:excludeFields="exclude"
			:includeFields="include"
			:size="formSize"
			:columns="formColumns"
			@confirm="onEditConfirm"
			@close="editModalOpen = false" />
	</CnWidgetWrapper>
</template>

<script>
import axios from '@nextcloud/axios'
import { translate as t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { NcActionButton, NcButton, NcCheckboxRadioSwitch, NcLoadingIcon, NcSelect, NcSelectUsers, NcTextField } from '@nextcloud/vue'
import Check from 'vue-material-design-icons/Check.vue'
import Close from 'vue-material-design-icons/Close.vue'
import ContentSaveOutline from 'vue-material-design-icons/ContentSaveOutline.vue'
import InformationOutline from 'vue-material-design-icons/InformationOutline.vue'
import Pencil from 'vue-material-design-icons/Pencil.vue'
import CnGroupNameCell from '../CnCellRenderer/CnGroupNameCell.vue'
import CnStatusBadge from '../CnStatusBadge/CnStatusBadge.vue'
import { useIntegrationRegistry } from '../../composables/useIntegrationRegistry.js'
import { normalizeLook } from '../../composables/useLook.js'
import { useObjectStore } from '../../store/index.js'
import { isBadgeVariant } from '../../utils/badgeVariants.js'
import { formatBoardDate } from '../../utils/boardDate.js'
import { formatTermDuration } from '../../utils/builtInFormatters.js'
import { parseDateValue } from '../../utils/dateVariant.js'
import { foldDottedFields, isDottedKey, spreadDottedFields } from '../../utils/dottedFields.js'
import {
	definitionQueryParams,
	extendsFormDeclarations,
	propertiesFromDefinitions,
	storedAnswersFor,
} from '../../utils/dynamicProperties.js'
import { groupDisplayName, loadGroupDisplayName, searchNextcloudGroups } from '../../utils/groupAutocomplete.js'
import { humaniseKey } from '../../utils/humaniseKey.js'
import { lazyComponent } from '../../utils/lazyComponent.js'
import { isOptionsFrom, loadOptionsFrom, resolveFormTokens } from '../../utils/optionsFrom.js'
import { PANEL_ACTION_SINK } from '../../utils/panelActions.js'
import { previousRecordOf, trendQueryParams } from '../../utils/previousRecordTrend.js'
import { readPath } from '../../utils/readPath.js'
import { readRelatedOnce } from '../../utils/readRelatedOnce.js'
import { resolveFilterTokens } from '../../utils/resolveFilterTokens.js'
import { saveEdited } from '../../utils/saveEdited.js'
import { fieldsFromSchema, formatValue } from '../../utils/schema.js'
import { schemaRefSlug } from '../../utils/schemaRefSlug.js'
import { resolveNextcloudUser, searchNextcloudUsers } from '../../utils/userAutocomplete.js'
import { evaluateVisibleWhenLocal, isLocallyDecidableVisibleWhen } from '../../utils/visibleWhen.js'
import { CnIcon } from '../CnIcon/index.js'
import { fileHref } from '../CnMapWidget/imageLayerSource.js'
import { CnObjectMetadataModal } from '../CnObjectMetadataModal/index.js'
import { CnWidgetWrapper } from '../CnWidgetWrapper/index.js'

// The form renders only once opened, so it loads on first render.
const CnFormDialog = lazyComponent(() => import('../CnFormDialog/CnFormDialog.vue'), 'CnFormDialog')

// Widgets whose value the inline text fallback would corrupt.
const STRUCTURED_WIDGETS = ['json', 'code', 'file', 'sub-objects', 'child-records']

/**
 * CnObjectDataWidget — Schema-driven editable data grid widget.
 *
 * Renders object properties in a configurable CSS grid. Each property is displayed
 * as a label-value cell. Editable cells can be clicked to switch to inline editing.
 * Uses the objectStore to persist changes.
 *
 * Basic usage
 * ```vue
 * <CnObjectDataWidget
 *   title="Character Info"
 *   :schema="schema"
 *   :object-data="character"
 *   object-type="characters"
 *   :overrides="{
 *     name: { order: 1, gridColumn: 2 },
 *     description: { order: 2, gridColumn: 3, gridRow: 2 },
 *     status: { order: 3 },
 *     internalId: { hidden: true },
 *   }" />
 * ```
 *
 * Read-only mode
 * ```vue
 * <CnObjectDataWidget
 *   title="Summary"
 *   :schema="schema"
 *   :object-data="item"
 *   :editable="false" />
 * ```
 */
export default {
	name: 'CnObjectDataWidget',

	components: {
		CnIcon,
		NcButton,
		NcLoadingIcon,
		NcTextField,
		NcSelect,
		NcSelectUsers,
		CnGroupNameCell,
		CnStatusBadge,
		NcCheckboxRadioSwitch,
		NcActionButton,
		CnWidgetWrapper,
		CnObjectMetadataModal,
		CnFormDialog,
		ContentSaveOutline,
		InformationOutline,
		Pencil,
		Check,
		Close,
	},

	inject: {
		/** The app's look, provided by CnAppRoot or CnPageRenderer (`nextcloud` or `board`). */
		cnLook: { default: 'nextcloud' },
		/**
		 * Detail-page object context (`{ objectId, register, schema }`) provided
		 * by CnDetailPage. Supplies the register that bare-slug `$ref` relation
		 * properties resolve against (an OpenRegister `$ref: "caseType"` means
		 * "schema caseType in the SAME register"). Null on other surfaces —
		 * bare-slug refs then stay unresolved (shortened id fallback).
		 */
		cnObjectContext: { default: null },
		/**
		 * Consumer translation function, provided by CnAppRoot as
		 * `cnTranslate: this.translate` (bound to the host app's id). Field
		 * labels/descriptions come from schema property titles, authored in
		 * English as the canonical source; the visible label is resolved
		 * through this function so it follows the user's language. Defaults to
		 * identity when used standalone (no CnAppRoot ancestor).
		 */
		cnTranslate: { default: () => (key) => key },
		/**
		 * Formatter registry, provided by CnAppRoot (`cnFormatters`: the
		 * library's built-ins plus the app's `formatters`). A field override
		 * `{ formatter: '<id>' }` renders the value through the same function a
		 * table column with that `formatter` uses. Empty when used standalone.
		 */
		cnFormatters: { default: () => ({}) },
		/**
		 * The host surface's panel-action channel, when this widget is rendered
		 * in a tab panel. Null everywhere else, which is every other surface.
		 *
		 * A panel draws no header, so the items this widget would put in its own
		 * overflow menu have nowhere to go. Publishing them here puts them in
		 * the strip's menu instead; see utils/panelActions.js.
		 */
		panelActionSink: { from: PANEL_ACTION_SINK, default: null },
	},

	props: {
		/**
		 * The widget's stored content. Only read in `preview`: `title`,
		 * `columns`, `sampleSchema` and `sampleObject`.
		 *
		 * @type {{title?: string, columns?: number, sampleSchema?: object, sampleObject?: object}|null}
		 */
		content: {
			type: Object,
			default: null,
		},

		/**
		 * The widget is a miniature in a widget picker: it shows
		 * `content.sampleObject` through `content.sampleSchema`, read-only and
		 * without actions, and reads nothing.
		 */
		preview: {
			type: Boolean,
			default: false,
		},

		/** Widget title shown in the widget header. */
		title: {
			type: String,
			default: () => t('nextcloud-vue', 'Data'),
		},

		/**
		 * Draw the header's title row.
		 *
		 * Set false inside a tab panel, where the open tab already names the
		 * panel. The header itself still renders whenever there are actions, so
		 * the Save button an inline edit needs does not vanish with the title —
		 * that is the whole reason this is separate from the actions.
		 *
		 * It exists because `title` carries a DEFAULT of "Data". A host that
		 * wanted no title passed `undefined` and got the default instead, which
		 * is how a tab panel ended up with a "Data" heading nobody chose.
		 *
		 * @type {boolean}
		 */
		showTitle: {
			type: Boolean,
			default: true,
		},

		/**
		 * Show the overflow Actions menu in the header.
		 *
		 * Worth switching off where a host already offers one within a few
		 * pixels. A tab panel is that case: the tab strip carries its own Actions
		 * menu, so a second copy inside the panel bought a header band to hold
		 * it and nothing else.
		 *
		 * Switching it off costs the widget nothing, because the two items it
		 * holds travel instead of vanishing. Metadata and the full edit dialog are
		 * published to the host surface and render in its menu, each still opening
		 * THIS widget's dialog with this widget's `overrides`, `include` and
		 * `exclude` applied. That scoping is the reason they are published rather
		 * than left to the page: a detail page does carry its own record Edit, but
		 * it opens the form the page configures, not the subset declared here. See
		 * utils/panelActions.js. Inline editing never used the menu at all: a cell
		 * opens its editor when clicked, and Save and Discard appear in the
		 * `actions` slot from the moment there is an edit to commit.
		 *
		 * @type {boolean}
		 */
		showActions: {
			type: Boolean,
			default: true,
		},

		/**
		 * Drop the card border and background, for a host that draws its own.
		 *
		 * @type {boolean}
		 */
		borderless: {
			type: Boolean,
			default: false,
		},

		/**
		 * Drop the content padding, for a host that supplies its own inset.
		 *
		 * @type {boolean}
		 */
		flush: {
			type: Boolean,
			default: false,
		},

		/**
		 * Draw no card at all: no border, no background, no content padding,
		 * no title row, no header divider. What a tab panel wants, in one word
		 * instead of three, and the word `CnDetailWidgetHost` already uses for
		 * this on its integration path.
		 *
		 * It had to become a real prop. Until it was one, a `chromeless` passed
		 * here fell into `$attrs`, landed on the wrapper's root element as a
		 * plain HTML attribute, and changed nothing — a caller asking for the
		 * documented thing got a silent no-op with an attribute in the DOM to
		 * suggest it had worked.
		 *
		 * @type {boolean}
		 */
		chromeless: {
			type: Boolean,
			default: false,
		},

		/** Optional MDI icon component for the header. */
		icon: {
			type: [Object, Function, String],
			default: null,
		},

		/**
		 * Documentation link surfaced in the widget's overflow Actions
		 * menu. Empty (the default) hides the Documentation item; the
		 * Refresh and Request-a-feature items always render.
		 */
		documentationUrl: {
			type: String,
			default: '',
		},

		/**
		 * Stable id forwarded to the widget chrome for the Refresh /
		 * Request-a-feature payloads. Falls back to `objectType`, then to a
		 * slugified title.
		 */
		widgetId: {
			type: String,
			default: '',
		},

		/**
		 * The JSON Schema describing the object's properties.
		 * Must have a `properties` field.
		 * Optional: null renders the empty state (no fields) — e.g. while the
		 * schema is still being fetched on surfaces that mount before it loads
		 * (a `data` tab in CnObjectSidebar).
		 *
		 * @type {object|null}
		 */
		schema: {
			type: Object,
			default: null,
		},

		/**
		 * The object data to display and edit.
		 * Keys should match the schema property keys.
		 * Optional: null while the object is still loading; all internal reads
		 * guard with `this.objectData || {}`.
		 *
		 * @type {object|null}
		 */
		objectData: {
			type: Object,
			default: null,
		},

		/**
		 * The registered object type slug in the objectStore.
		 * Required for saving via objectStore.saveObject().
		 */
		objectType: {
			type: String,
			default: '',
		},

		/**
		 * Optional objectStore instance. When provided, used directly for saving.
		 * When not provided, falls back to auto-detecting the store via Pinia.
		 */
		store: {
			type: Object,
			default: null,
		},

		/**
		 * Per-property configuration overrides.
		 * Keys are property names, values are override objects.
		 *
		 * Supported overrides:
		 * - `order` (number) — Display order (lower = first)
		 * - `gridColumn` (number) — Number of grid columns to span (default 1)
		 * - `gridRow` (number) — Number of grid rows to span (default 1)
		 * - `hidden` (boolean) — Hide this property
		 * - `editable` (boolean) — Override editability (default: based on schema readOnly)
		 * - `label` (string) — Override the display label
		 * - `emptyValue` (string) — Words shown, translated, for an empty or false value instead of a dash
		 * - `hint` (string) — A muted line under the value, translated ("Staat op de pdf")
		 * - `tagPills` (boolean) — With `widget: "tags"`: the value reads as pills, each with a
		 *   remove button that saves at once, and an add button (`addTagLabel`, default "+ Label")
		 *   that opens the tags editor; both only while the field is editable
		 * - `optionsFrom` (object) — Read the picker's options, in their order, and the value's
		 *   label from a source (`{ url, responsePath?, valueField?, labelField? }` or
		 *   `{ register, schema }`, as on a form field); the schema's enum is the fallback.
		 *   A `filter`, `params` or `where` value `@answer.<field>` follows that field of the
		 *   object, so the list offers only rows matching it (the options reload when it changes)
		 * - `widget` (string) — Override the widget type for editing
		 * - `trend` (object) — `{ groupBy, orderBy }`: a numeric value shows an up, down or equal
		 *   arrow after it, against the previous record of the same `groupBy` value by `orderBy`
		 * - `formatter` (string) — Display the value through the formatter
		 *   registered under this id on CnAppRoot (`cnFormatters`), called as
		 *   `(value, object, property)` like a table cell's formatter, with the
		 *   override's `formatterOptions` as a fourth argument when set. An id
		 *   nobody registered, or a formatter that throws, keeps the default
		 *   rendering. Editing still writes the stored value.
		 *
		 * Accepts an Array too: an empty overrides map (`{}`) round-trips through
		 * PHP/JSON as an empty Array (`[]`), so a persisted manifest can deliver
		 * `[]`. `resolvedOverrides` coerces that back to `{}`.
		 *
		 * @type {object}
		 */
		overrides: {
			type: [Object, Array],
			default: () => ({}),
		},

		/**
		 * Number of grid columns. The board look fits 200px columns instead,
		 * except for one column, which it keeps.
		 */
		columns: {
			type: Number,
			default: 3,
		},

		/**
		 * Keep `columns` under the board look too, instead of fitting 200px
		 * columns: a card the board draws as two columns read row by row
		 * (PqAfspraak "Afspraakgegevens"). Manifest `content.fixedColumns`.
		 */
		fixedColumns: {
			type: Boolean,
			default: false,
		},

		/**
		 * Number of fields shown while collapsed. `null` fits the cell: the
		 * whole rows that fit stay, and only an overflowing cell gets the
		 * "Show all N fields" button.
		 */
		collapsedFields: {
			type: Number,
			default: null,
		},

		/**
		 * Whether editing is enabled globally.
		 * When false, no fields are editable regardless of per-field settings.
		 */
		editable: {
			type: Boolean,
			default: true,
		},

		/**
		 * Hide fields that have no value, instead of rendering them with an em dash.
		 *
		 * Use this for a schema whose properties are only relevant to a subset of its
		 * objects — a discriminated supertype, say, where a `complaint` never carries
		 * the telephony fields a `contactmoment` does. The read grid then shows only
		 * what the object actually has, without the schema having to declare which
		 * fields belong to which variant.
		 *
		 * Only affects the read grid: a field being edited, a field with an unsaved
		 * change, and the full edit form all stay visible, so an empty field is always
		 * still reachable to fill in.
		 */
		hideEmpty: {
			type: Boolean,
			default: false,
		},

		/**
		 * Properties to exclude from display.
		 *
		 * @type {string[]}
		 */
		exclude: {
			type: Array,
			default: () => [],
		},

		/**
		 * Properties to include (whitelist mode). If provided, only these are shown.
		 *
		 * @type {string[]}
		 */
		include: {
			type: Array,
			default: () => null,
		},

		/**
		 * NcDialog size for the edit form dialog. This widget already scopes
		 * the form with `include` / `exclude`, but a scoped form can still be
		 * long enough to want the room.
		 */
		formSize: {
			type: String,
			default: 'normal',
		},

		/**
		 * How many columns the edit form flows its fields into. Pair `2` with
		 * `formSize: 'large'`, or the two columns are merely two narrow ones.
		 */
		formColumns: {
			type: Number,
			default: 1,
			validator: (value) => value === 1 || value === 2,
		},

		/** Label for the save button */
		saveLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Save'),
		},

		/** Label for the discard button */
		discardLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Discard'),
		},

		/**
		 * How the values are drawn: `input` draws each one as an input box under
		 * its label (board PqOfferte's quote form); a click still edits it in
		 * place. Empty (the default) draws plain values.
		 *
		 * @spec openspec/specs/data-widget/spec.md#requirement-a-data-card-can-draw-its-values-as-inputs-with-a-hint
		 */
		fieldLook: {
			type: String,
			default: '',
		},

		/**
		 * Also show the fields the schema's `x-openregister-extends-form`
		 * declarations add for this object (for a case: the fields its case
		 * type defines), as read-only rows after the schema's own.
		 */
		showExtendsFormFields: {
			type: Boolean,
			default: false,
		},

		/** Label shown when no properties to display */
		emptyLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'No data available'),
		},

		/**
		 * A muted line under the fields, through the host translate
		 * (DqZaakContact "Ontvangstbevestiging").
		 *
		 * @spec openspec/specs/data-widget-footnote/spec.md#requirement-a-data-card-can-end-with-a-footnote
		 */
		footnote: {
			type: String,
			default: '',
		},

		/** Label for the Metadata item in the overflow Actions menu. */
		metadataLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Metadata'),
		},

		/** Label for the Edit action item (opens the full-form edit dialog). */
		editLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Edit'),
		},
	},

	emits: ['discard', 'save', 'save-error', 'saved'],

	setup() {
		// Integration registry: properties with `referenceType: '<integration-id>'` (AD-18).
		const { resolveWidget, getById } = useIntegrationRegistry()
		return {
			resolveRegistryWidget: resolveWidget,
			getRegistryIntegration: getById,
		}
	},

	data() {
		return {
			/** Per field, why the last save refused it (the server's validation message). */
			saveFieldErrors: {},
			/** Why the last save was refused, when the refusal names none of the shown fields. */
			saveErrorMessage: '',
			/** Whether the read-only metadata modal is open. */
			metadataModalOpen: false,
			/** Whether the full-form edit dialog is open. */
			editModalOpen: false,
			/** Currently editing field key, or null */
			editingField: null,
			/** Working copy of changed field values */
			editData: {},
			/** Set of field keys that have been modified */
			dirtyFields: {},
			/** Whether a save is in progress */
			saving: false,
			/** Resolved display labels for related-object fields, keyed by field key */
			relatedLabels: {},
			/** Options an `optionsFrom` field read from its source, by field key ({ id, label }[]), in the source's order. */
			sourcedOptions: {},
			/** The source each `optionsFrom` field was last read with, as JSON, by field key. */
			sourcedRead: {},
			/** Name-labeled picker options per relation field key ({ id, label }[]). */
			relationOptions: {},
			/** Whether relation picker options are being fetched. */
			relationOptionsLoading: false,
			/** Group and user picker options per field key ({ id, label }[]). */
			personOptions: {},
			/** Key of the group or user field whose options are loading, or null. */
			personLoading: null,
			/** Display names of users seen in a user picker, by uid. */
			userLabels: {},
			/** Whether the user expanded the widget to see every field. */
			expanded: false,
			/** Fields that fit the cell while collapsed; null when all fit. */
			fitCount: null,
			/** Properties built from the loaded `x-openregister-extends-form` definitions. */
			extendsFormProps: {},
			/** The previous record of each field's `trend` series, by field key. */
			trendPrevious: {},
			/** The stored answers to those definitions, by dynamic key. */
			extendsFormAnswers: {},
		}
	},

	computed: {
		/**
		 * The props of the widget a preview (gallery miniature) draws in its
		 * place: the sample object through the sample schema, read-only.
		 *
		 * @return {object}
		 */
		previewWidget() {
			const content = this.content || {}
			const props = {
				schema: content.sampleSchema && typeof content.sampleSchema === 'object' ? content.sampleSchema : null,
				objectData: content.sampleObject && typeof content.sampleObject === 'object' ? content.sampleObject : {},
				editable: false,
				showActions: false,
			}
			if (typeof content.title === 'string' && content.title !== '') {
				props.title = content.title
			}
			if (Number(content.columns) > 0) {
				props.columns = Number(content.columns)
			}
			return props
		},

		/**
		 * The items this widget offers to a host surface's overflow menu.
		 *
		 * Exactly the two that live in `#action-items` on its own header, as
		 * plain descriptors. `run` closes over this component, so the button an
		 * ancestor renders still opens THIS widget's dialog, pre-filled from its
		 * own config and committing through its own save path.
		 *
		 * Edit is gated on `editable` for the same reason the header item is: a
		 * read-only widget offering a full edit form is a dead end.
		 *
		 * @return {object[]} PanelAction descriptors.
		 */
		panelActionItems() {
			const items = []
			if (this.editable) {
				items.push({
					key: 'edit',
					label: this.editLabel,
					icon: 'Pencil',
					run: () => {
						this.editModalOpen = true
					},
				})
			}
			items.push({
				key: 'metadata',
				label: this.metadataLabel,
				icon: 'InformationOutline',
				run: () => {
					this.metadataModalOpen = true
				},
			})
			return items
		},

		iconComponent() {
			return (this.icon && typeof this.icon !== 'string') ? this.icon : null
		},

		/** MDI icon NAME (String form of `icon`) — rendered via CnIcon. */
		iconName() {
			return typeof this.icon === 'string' ? this.icon : ''
		},

		/** Changes when the object, or the value that picks its definitions, changes. */
		extendsFormSignature() {
			if (!this.showExtendsFormFields || !this.schema) {
				return ''
			}
			const data = this.objectData || {}
			return extendsFormDeclarations(this.schema)
				.map(({ key }) => `${key}=${JSON.stringify(data[key])}`)
				.join('|') + '#' + (data.id || '') + '#' + Object.keys(data).length
		},

		/**
		 * The schema plus the fields its `x-openregister-extends-form`
		 * declarations added for this object (when `showExtendsFormFields`).
		 *
		 * @return {object}
		 */
		effectiveSchema() {
			if (!this.schema || Object.keys(this.extendsFormProps).length === 0) {
				return this.schema
			}
			return { ...this.schema, properties: { ...(this.schema.properties || {}), ...this.extendsFormProps } }
		},

		/**
		 * The overrides map, coerced to a plain object. An empty `{}` persists
		 * through PHP/JSON as `[]`; treat any Array as "no overrides" so lookups
		 * (`overrides[key]`) stay well-defined.
		 *
		 * @return {object}
		 */
		resolvedOverrides() {
			const base = (this.overrides && !Array.isArray(this.overrides)) ? this.overrides : {}
			const dynamic = Object.keys(this.extendsFormProps)
			if (dynamic.length === 0) {
				return base
			}
			// The added rows are read-only: this widget does not save them.
			const out = { ...base }
			for (const key of dynamic) {
				out[key] = { editable: false, ...(base[key] || {}) }
			}
			return out
		},

		/**
		 * Resolved field definitions from schema + overrides.
		 * Sorted by order, filtered by hidden/exclude/include.
		 */
		/**
		 * The keys the overrides and the include list name at a dotted path
		 * (`handling.teams`), as fields for the dotted-field helpers.
		 *
		 * @return {Array<{key: string}>}
		 * @spec openspec/specs/form-dialog/spec.md#requirement-a-field-can-edit-one-key-inside-an-object-property
		 */
		dottedFieldKeys() {
			const keys = [...Object.keys(this.resolvedOverrides || {}), ...(Array.isArray(this.include) ? this.include : [])]
			return [...new Set(keys)].filter(isDottedKey).map((key) => ({ key }))
		},

		/**
		 * The object's values by field key: its own keys, plus each dotted
		 * field's value read from inside its object.
		 *
		 * @return {object}
		 */
		fieldValues() {
			return { ...spreadDottedFields(this.objectData || {}, this.dottedFieldKeys), ...this.extendsFormAnswers }
		},

		resolvedFields() {
			// The shared pipeline now honours per-key `hidden` (filter) and
			// `order` (sort) directly, so the overrides map is passed through
			// verbatim — no bespoke hidden→exclude merge or post-sort needed.
			// This keeps the data widget and the edit modal (CnFormDialog)
			// identical-by-construction from one config map.
			const fields = fieldsFromSchema(this.effectiveSchema, {
				exclude: this.exclude,
				include: Array.isArray(this.include) && this.include.length > 0
					? [...this.include, ...Object.keys(this.extendsFormProps)]
					: this.include,
				overrides: this.resolvedOverrides,
				includeReadOnly: true,
				translate: this.cnTranslate,
			})

			// Attach grid span info (a display-only concern, not part of the
			// shared field pipeline) from the same overrides map.
			const withSpans = fields.map((field) => ({
				...field,
				gridColumn: (this.resolvedOverrides[field.key] && this.resolvedOverrides[field.key].gridColumn) || 1,
				gridRow: (this.resolvedOverrides[field.key] && this.resolvedOverrides[field.key].gridRow) || 1,
			}))

			// Per-field condition: `overrides[key].visibleWhen` shows a field only
			// for the objects it belongs to, such as a person's preferred name on
			// a client that can also be an organisation.
			const shown = withSpans.filter((field) => this.isVisibleByCondition(field))

			if (!this.hideEmpty) {
				return shown
			}

			// Keep a field the user is currently editing or has pending changes for,
			// otherwise it would vanish mid-edit the moment its value is cleared.
			return shown.filter((field) => field.key === this.editingField
				|| field.key in this.dirtyFields
				|| !this.isEmptyValue(this.fieldValues[field.key]))
		},

		/**
		 * The fields whose options come from a source (`optionsFrom`), each with its
		 * source as resolved against the current values.
		 *
		 * @return {string} Key and source per field, joined, so the watcher fires only when one changes.
		 * @spec openspec/specs/form-dialog/spec.md#requirement-the-data-widgets-inline-picker-reads-an-optionsfrom-source
		 */
		sourcedFieldKeys() {
			return this.resolvedFields
				.filter((field) => isOptionsFrom(field.optionsFrom))
				.map((field) => field.key + ':' + JSON.stringify(this.resolvedOptionsFrom(field)))
				.join('|')
		},

		/**
		 * The translated display label for an enum value, or null when the field
		 * is not an enum (or the value is absent) and normal formatting applies.
		 *
		 * The stored value is untouched — only what the user reads changes, so
		 * inline editing still writes back the raw code.
		 *
		 * @return {(field: object, raw: unknown) => string|null} Given the resolved
		 *   field descriptor and the stored value, the label to display — or
		 *   null to fall through to `formatValue`.
		 */
		enumDisplayLabel() {
			return (field, raw) => {
				if (raw === null || raw === undefined || raw === '') {
					return null
				}
				// A source's label wins: the source names the value as the reader sees it.
				const sourced = this.sourcedOptionFor(field, raw)
				if (sourced !== null) {
					return sourced.label
				}
				const values = Array.isArray(field.enum) ? field.enum : null
				if (values === null || !values.includes(raw)) {
					return null
				}
				const labels = field.enumLabels || {}
				return this.cnTranslate(labels[raw] || String(raw))
			}
		},

		/**
		 * Display values of the fields whose override names a registered
		 * formatter, keyed by field key. A field is left out when its formatter
		 * id is not registered or the formatter throws, so it falls back to the
		 * default rendering.
		 *
		 * @return {Record<string, string>}
		 */
		formatterDisplayValues() {
			const values = {}
			for (const field of this.resolvedFields) {
				const fn = field.formatter && this.cnFormatters && this.cnFormatters[field.formatter]
				if (typeof fn !== 'function') {
					continue
				}
				const raw = field.key in this.dirtyFields
					? this.dirtyFields[field.key]
					: this.fieldValues[field.key]
				const prop = (this.effectiveSchema.properties && this.effectiveSchema.properties[field.key]) || {}
				// `formatterOptions` go along as the fourth argument, as a table
				// cell passes them: `relativeDate` with `{ time: true }` reads
				// "today, 13:00", not "today".
				const options = (this.resolvedOverrides[field.key] || {}).formatterOptions
				try {
					const formatted = options && typeof options === 'object'
						? fn(raw, this.objectData || {}, prop, options)
						: fn(raw, this.objectData || {}, prop)
					// An empty value keeps the override's own words (`emptyValue`,
					// PqAppointment "Herinnering verstuurd: Nog niet") before the dash.
					values[field.key] = (formatted === null || formatted === undefined || formatted === '')
						? (this.emptyValueFor(field, raw) ?? '—')
						: String(formatted)
				} catch (e) {
					// eslint-disable-next-line no-console
					console.warn(`[CnObjectDataWidget] formatter "${field.formatter}" threw; falling back`, e)
				}
			}
			return values
		},

		/**
		 * Formatted display values for each field.
		 */
		displayValues() {
			const values = {}
			for (const field of this.resolvedFields) {
				if (field.key in this.formatterDisplayValues) {
					values[field.key] = this.formatterDisplayValues[field.key]
					continue
				}
				// Show pending edit value if dirty
				const raw = field.key in this.dirtyFields
					? this.dirtyFields[field.key]
					: this.fieldValues[field.key]
				const prop = this.effectiveSchema.properties && this.effectiveSchema.properties[field.key]
				if (this.isRelationField(prop) && raw !== null && raw !== undefined && raw !== '') {
					values[field.key] = this.relationLabel(raw)
					continue
				}
				// An enum renders its LABEL, the way the table cell and the form
				// dropdown do. Without this the detail page was the one surface
				// still showing the stored code — `submitted` under a Dutch
				// label, beside a list that already read "Ingediend".
				const enumLabel = this.enumDisplayLabel(field, raw)
				const empty = this.emptyValueFor(field, raw)
				// Only a format the page's override asks for: a schema `format` keeps its own rendering.
				const shown = this.resolvedOverrides[field.key]?.format
				if (empty === null && (shown === 'date' || shown === 'date-long') && raw !== null && raw !== undefined && raw !== '') {
					// The board's short date ("3 okt"), or with the year always ("3 okt 2026").
					const date = parseDateValue(raw)
					if (date !== null) {
						values[field.key] = shown === 'date-long'
							? formatBoardDate(date, new Date(date.getFullYear() + 1, 0, 1))
							: formatBoardDate(date)
						continue
					}
				}
				if (empty === null && shown === 'duration' && raw !== null && raw !== undefined && raw !== '') {
					// A term in words, with the extension at `extendBy` when the object holds one.
					const extension = typeof field.extendBy === 'string' ? readPath(this.objectData || {}, field.extendBy) : null
					values[field.key] = formatTermDuration(raw, extension)
					continue
				}
				if (empty === null && enumLabel === null && typeof raw === 'boolean') {
					// A fact reads yes/no as a word, as the boards draw it.
					values[field.key] = raw ? t('nextcloud-vue', 'Yes') : t('nextcloud-vue', 'No')
					continue
				}
				// A fact shows its text whole; the cell wraps.
				values[field.key] = empty !== null ? empty : (enumLabel !== null ? enumLabel : formatValue(raw, prop || {}, { truncate: Infinity }))
			}
			return values
		},

		/**
		 * Whether any fields have been modified.
		 */
		isDirty() {
			return Object.keys(this.dirtyFields).length > 0
		},

		/**
		 * CSS grid template for the container.
		 *
		 * @spec openspec/specs/object-data-widget/spec.md#requirement-a-data-card-can-keep-its-declared-columns-in-the-board-look
		 */
		gridStyle() {
			// The board look: as many 200px columns as the card has room for,
			// unless the config asks for one column (a stacked list of pairs).
			if (normalizeLook(this.cnLook) === 'board') {
				if (this.columns === 1) {
					return { 'grid-template-columns': 'minmax(0, 1fr)' }
				}
				if (this.fixedColumns) {
					return { 'grid-template-columns': `repeat(${this.columns}, minmax(0, 1fr))` }
				}
				return {
					'grid-template-columns': 'repeat(auto-fit, minmax(200px, 1fr))',
				}
			}
			return {
				'grid-template-columns': `repeat(${this.columns}, 1fr)`,
			}
		},

		/** Fields shown while collapsed; null shows all of them. */
		collapsedCount() {
			const count = this.collapsedFields ?? this.fitCount
			return count === null || count === undefined ? null : Math.max(1, count)
		},

		/** Whether some fields are left out while collapsed. */
		hasHiddenFields() {
			return this.collapsedCount !== null && this.resolvedFields.length > this.collapsedCount
		},

		/** The fields rendered: all of them when expanded, else the first few. */
		visibleFields() {
			if (this.expanded || !this.hasHiddenFields) {
				return this.resolvedFields
			}
			return this.resolvedFields.slice(0, this.collapsedCount)
		},

		/** Pre-translated "Show all N fields" affordance label. */
		showAllFieldsLabel() {
			return t('nextcloud-vue', 'Show all {count} fields', { count: this.resolvedFields.length })
		},

		/** Pre-translated collapse label. */
		collapseFieldsLabel() {
			return t('nextcloud-vue', 'Show less')
		},
	},

	watch: {
		extendsFormSignature: {
			immediate: true,
			handler() {
				this.loadExtendsFormFields()
			},
		},

		'resolvedFields.length': function() {
			this.scheduleFit()
		},

		sourcedFieldKeys: {
			immediate: true,
			handler() {
				this.loadSourcedOptions()
			},
		},

		collapsedFields() {
			this.scheduleFit()
		},

		objectData: {
			deep: true,
			handler() {
				// If external data changes (e.g. after save), clear dirty state
				// for fields that now match the new data
				for (const key of Object.keys(this.dirtyFields)) {
					if (this.dirtyFields[key] === this.fieldValues[key]) {
						const { [key]: _, ...rest } = this.dirtyFields
						this.dirtyFields = rest
					}
				}
				// Resolve relation display names whenever the object changes.
				this.resolveRelations()
				this.resolveUserNames()
				this.loadTrends()
			},
		},

		schema: {
			handler() {
				this.resolveRelations()
				this.resolveUserNames()
			},
		},

		// Republish when the items change (a label retranslated, `editable`
		// flipped) and when the widget's own menu comes or goes. Not `immediate`:
		// an immediate watcher runs during this component's own setup, and
		// publishing then would mutate the ancestor's state mid-render. Mounted
		// does it once the tree is settled.
		panelActionItems: {
			handler() {
				this.publishPanelActions()
			},
		},

		showActions: {
			handler() {
				this.publishPanelActions()
			},
		},
	},

	mounted() {
		// A preview's own widget draws the sample; this one reads nothing.
		if (this.preview) {
			return
		}
		this.resolveRelations()
		this.resolveUserNames()
		this.loadTrends()
		this.publishPanelActions()
		this.observeCell()
		this.scheduleFit()
	},

	beforeUnmount() {
		if (this._cellObserver) {
			this._cellObserver.disconnect()
		}
		clearTimeout(this._fitTimer)
		// Leave nothing behind in the strip's menu. A closed tab's panel can be
		// torn down while the strip lives on, and an item whose widget is gone
		// would open a dialog belonging to nothing.
		if (this.panelActionSink) {
			this.panelActionSink.clear()
		}
	},

	methods: {
		/**
		 * The address a `widget: 'link'` field opens: its value when that is an
		 * http(s) address, '' otherwise (other schemes are not followed).
		 *
		 * @param {object} field The resolved field.
		 * @return {string} The address, or ''.
		 * @spec openspec/specs/object-data-widget/spec.md#requirement-a-field-can-show-its-value-as-a-link
		 */
		linkHrefOf(field) {
			if (!field || field.widget !== 'link') {
				return ''
			}
			const raw = this.rawOf(field)
			const href = typeof raw === 'string' ? raw.trim() : ''
			return /^https?:\/\/\S+$/i.test(href) ? href : ''
		},

		/**
		 * The pill tone of a field whose override asks for a pill
		 * (`pill: { variantMap }`): the raw value's variant, else `default`;
		 * '' when the field is not a pill.
		 *
		 * @param {object} field The resolved field.
		 * @return {string} The badge variant, or ''.
		 * @spec openspec/specs/object-data-widget/spec.md#requirement-a-field-can-show-its-value-as-a-pill
		 */
		pillOf(field) {
			const pill = this.resolvedOverrides[field.key]?.pill
			if (!pill || typeof pill !== 'object') {
				return ''
			}
			const variant = (pill.variantMap || {})[String((this.objectData || {})[field.key])]
			return isBadgeVariant(variant) ? variant : 'default'
		},

		/**
		 * Publish or withdraw this widget's items on the host surface.
		 *
		 * Published only while the widget's OWN menu is suppressed. With a
		 * header of its own the items already have a home, and publishing too
		 * would put the same two entries in two menus on one screen.
		 *
		 * @return {void}
		 */
		publishPanelActions() {
			if (!this.panelActionSink) {
				return
			}
			if (this.showActions) {
				this.panelActionSink.clear()
				return
			}
			this.panelActionSink.set(this.panelActionItems)
		},

		/** Pre-translated string helper exposed to the template. */
		t,

		/** Toggle between the first few fields and all of them. */
		toggleExpanded() {
			this.expanded = !this.expanded
			if (!this.expanded) {
				this.scheduleFit()
			}
		},

		/**
		 * The wrapper's content node: the cell whose height the fields fit into.
		 *
		 * @return {HTMLElement|null}
		 */
		cellContent() {
			return this.$el?.querySelector?.('.cn-widget-wrapper__content')
				|| this.$el?.closest?.('.cn-widget-wrapper__content')
				|| null
		},

		/** Re-fit when the cell is resized. */
		observeCell() {
			if (typeof ResizeObserver === 'undefined') {
				return
			}
			this._cellObserver = new ResizeObserver(() => this.scheduleFit())
			const content = this.cellContent()
			if (content) {
				this._cellObserver.observe(content)
			}
		},

		/**
		 * Re-fit when the grid itself grows or shrinks: a fixed-height cell does
		 * not resize when a relation label resolves or a field enters edit mode.
		 * A re-fit of unchanged content lands on the same height, which the
		 * observer does not report, so this settles after one extra pass.
		 *
		 * @param {HTMLElement} grid The grid element.
		 * @return {void}
		 */
		observeGrid(grid) {
			if (!this._cellObserver || grid === this._observedGrid) {
				return
			}
			if (this._observedGrid) {
				this._cellObserver.unobserve(this._observedGrid)
			}
			this._cellObserver.observe(grid)
			this._observedGrid = grid
		},

		/** Debounce fitFields so a data load's burst of changes fits once. */
		scheduleFit() {
			clearTimeout(this._fitTimer)
			this._fitTimer = setTimeout(() => this.fitFields(), 30)
		},

		/**
		 * In fit mode, render every field, then keep the whole rows that fit
		 * the cell with room left for the toggle.
		 *
		 * @return {Promise<void>}
		 */
		async fitFields() {
			if (this.collapsedFields !== null || this.expanded) {
				return
			}
			this.fitCount = null
			await this.$nextTick()
			const content = this.cellContent()
			const grid = this.$refs.grid
			if (grid) {
				this.observeGrid(grid)
			}
			if (!content || !grid || !content.clientHeight || content.scrollHeight <= content.clientHeight + 1) {
				return
			}
			const style = getComputedStyle(content)
			const box = content.getBoundingClientRect()
			const toggleReserve = 44
			const limit = box.top + content.clientTop + content.clientHeight
				- parseFloat(style.paddingBottom || 0) - toggleReserve - content.scrollTop
			const cells = Array.from(grid.querySelectorAll('.cn-object-data-widget__cell'))
				.map((el) => el.getBoundingClientRect())
			const overflowing = cells.find((r) => r.bottom > limit)
			// Drop the whole row the first overflowing field sits in.
			const count = overflowing ? cells.filter((r) => r.top < overflowing.top - 1).length : cells.length
			this.fitCount = count < cells.length ? Math.max(1, count) : null
		},

		/**
		 * Raw (possibly dirty) value for a field.
		 *
		 * @param {object} field The field descriptor (from `fieldsFromSchema`).
		 */
		rawOf(field) {
			const o = this.objectData || {}
			return (field.key in this.dirtyFields) ? this.dirtyFields[field.key] : o[field.key]
		},

		/**
		 * The `<img src>` of an image field: a string as stored, a file
		 * object's `downloadUrl`, `accessUrl` or `url`, or the first file of a
		 * list. An OpenRegister file property holds the file object, which
		 * would otherwise render as `src="[object Object]"`.
		 *
		 * @param {object} field The field descriptor (from `fieldsFromSchema`).
		 * @return {string} The URL, or '' when the value has none.
		 *
		 * @spec openspec/specs/data-widget/spec.md#requirement-an-image-field-holding-a-file-shows-the-file
		 */
		imageSrcOf(field) {
			return fileHref(this.rawOf(field))
		},

		/**
		 * Classify a field's raw value for display so the template can pick a
		 * legible renderer (ADR-062: a structured value must never render as
		 * "[object Object]"). Relation fields are excluded here — their
		 * name-resolved label already flows through `displayValues`.
		 *
		 * @param {object} field Resolved field definition.
		 * @return {'object-array'|'scalar-array'|'object'|'scalar'} The value kind.
		 */
		fieldValueKind(field) {
			if (field.key in this.formatterDisplayValues) {
				return 'scalar'
			}
			const prop = ((this.effectiveSchema && this.effectiveSchema.properties) || {})[field.key]
			if (this.isRelationField(prop)) {
				return 'scalar'
			}
			const raw = this.rawOf(field)
			if (Array.isArray(raw)) {
				if (raw.length === 0) {
					return 'scalar'
				}
				return raw.some((v) => v !== null && typeof v === 'object' && !Array.isArray(v))
					? 'object-array'
					: 'scalar-array'
			}
			if (raw !== null && typeof raw === 'object') {
				return 'object'
			}
			return 'scalar'
		},

		/**
		 * Column keys for an array-of-objects inline table: the union of the
		 * keys of the first three items, capped at five columns.
		 *
		 * @param {Array<object>} raw The array value.
		 * @return {string[]} Up to five column keys.
		 */
		/**
		 * The header of one column of an array-of-objects table: the title the
		 * schema gives the item property (`items.properties[col].title`),
		 * through the host translate like every field label, or the key when
		 * the schema has none (a key is not a translatable string).
		 *
		 * @param {object} field The field.
		 * @param {string} col The column key.
		 * @return {string} The header.
		 */
		objectArrayColumnLabel(field, col) {
			const prop = ((this.effectiveSchema && this.effectiveSchema.properties) || {})[field.key]
			const title = prop && prop.items && prop.items.properties && prop.items.properties[col]
				? prop.items.properties[col].title
				: ''
			return typeof title === 'string' && title.trim() !== '' ? this.cnTranslate(title) : col
		},

		objectArrayColumns(raw) {
			if (!Array.isArray(raw)) {
				return []
			}
			const keys = []
			for (const item of raw.slice(0, 3)) {
				if (item && typeof item === 'object') {
					for (const k of Object.keys(item)) {
						if (!keys.includes(k)) {
							keys.push(k)
						}
					}
				}
			}
			return keys.slice(0, 5)
		},

		/**
		 * The first five rows of an array-of-objects value (the table caps at
		 * five rows + an "N more" affordance).
		 *
		 * @param {Array<object>} raw The array value.
		 * @return {Array<object>} Up to five row objects.
		 */
		objectArrayRows(raw) {
			return Array.isArray(raw) ? raw.slice(0, 5) : []
		},

		/**
		 * `[key, value]` pairs of a single plain-object value, for the compact
		 * definition-list renderer.
		 *
		 * @param {object} raw The object value.
		 * @return {Array<[string, unknown]>} The entries.
		 */
		objectEntries(raw) {
			return (raw && typeof raw === 'object') ? Object.entries(raw) : []
		},

		/**
		 * Whether a value is a plain object (not an array, not null).
		 *
		 * @param {unknown} v The value.
		 * @return {boolean} True for a plain object.
		 */
		isPlainObject(v) {
			return v !== null && typeof v === 'object' && !Array.isArray(v)
		},

		/**
		 * Label for a key inside an object value: the sub-schema's `title`
		 * (translated) when the schema describes it, else the key, made
		 * readable when it is identifier-shaped (`shortDescription` → "Short
		 * description"; `nl` stays `nl`).
		 *
		 * @param {object} field Resolved field definition.
		 * @param {string[]} path Keys from the field's value down to this entry.
		 * @return {string} The label.
		 * @spec openspec/specs/data-widget-nested-objects/spec.md#requirement-a-nested-object-reads-as-a-list-per-key
		 */
		nestedLabel(field, path) {
			let prop = ((this.effectiveSchema && this.effectiveSchema.properties) || {})[field.key]
			for (const key of path) {
				if (!this.isPlainObject(prop)) {
					prop = null
					break
				}
				prop = (prop.properties && prop.properties[key])
					|| (this.isPlainObject(prop.additionalProperties) ? prop.additionalProperties : null)
			}
			if (prop && typeof prop.title === 'string' && prop.title) {
				return this.cnTranslate(prop.title)
			}
			const key = String(path[path.length - 1])
			return /[A-Z_-]/.test(key) ? humaniseKey(key) : key
		},

		/**
		 * Stringify a value inside a definition list: a list of scalars reads
		 * as a comma-separated line, anything else as `stringifyCell`.
		 *
		 * @param {unknown} v The value.
		 * @return {string} The display string.
		 * @spec openspec/specs/data-widget-nested-objects/spec.md#requirement-a-nested-object-reads-as-a-list-per-key
		 */
		stringifyNested(v) {
			if (Array.isArray(v) && v.length && v.every((item) => item === null || typeof item !== 'object')) {
				return v.map((item) => this.stringifyCell(item)).join(', ')
			}
			return this.stringifyCell(v)
		},

		/**
		 * Stringify a scalar cell value; a nested object/array collapses to
		 * compact JSON (never "[object Object]").
		 *
		 * @param {unknown} v The cell value.
		 * @return {string} The display string.
		 */
		stringifyCell(v) {
			if (v === null || v === undefined || v === '') {
				return '—'
			}
			if (typeof v === 'boolean') {
				return v ? '✓' : '—'
			}
			if (typeof v === 'object') {
				try {
					return JSON.stringify(v)
				} catch {
					return '[Object]'
				}
			}
			return String(v)
		},

		/**
		 * Whether a field should render as an image preview.
		 *
		 * @param {object} field The field descriptor (from `fieldsFromSchema`).
		 */
		isImageField(field) {
			if (field.widget === 'image') {
				return true
			}
			const prop = this.effectiveSchema.properties && this.effectiveSchema.properties[field.key]
			const fmt = (prop && (prop.format || prop.contentMediaType)) || ''
			if (fmt === 'image' || String(fmt).indexOf('image/') === 0) {
				return true
			}
			return /(^|[._-])(photo|image|avatar|logo|thumb|picture)/i.test(field.key)
		},

		/**
		 * The x-openregister-relation block for a property (scalar or array), or null.
		 *
		 * @param {object} prop The schema property definition.
		 */
		relationProp(prop) {
			if (!prop) {
				return null
			}
			if (prop['x-openregister-relation']) {
				return prop['x-openregister-relation']
			}
			if (prop.items && prop.items['x-openregister-relation']) {
				return prop.items['x-openregister-relation']
			}
			// Canonical OpenRegister shorthand: `$ref` on a uuid-string
			// property (or its array items) references a schema in the SAME
			// register. Authored as the schema's TITLE ("ReportPeriod"), not
			// its slug — the live schema API may also rewrite it to the
			// numeric schema id (e.g. 85); accept both, the objects API
			// resolves either in its path, but a multi-word title 404s
			// unless kebab-cased first (defect 7: `ReportPeriod` 404s,
			// `report-period` 200). Register comes from the detail-page
			// object context (ADR-062: references display the target
			// object's NAME, never a raw uuid).
			const rawRef = prop.$ref !== null && prop.$ref !== undefined ? prop.$ref : (prop.items ? prop.items.$ref : null)
			if (rawRef !== null && rawRef !== undefined && (typeof rawRef === 'string' || typeof rawRef === 'number')) {
				const tail = String(rawRef).split('/').pop().replace(/\.json$/, '')
				const slug = schemaRefSlug(tail)
				const reg = this.contextRegisterOf()
				if (slug && reg) {
					return { target: `${reg}/${slug}` }
				}
			}
			return null
		},

		/** The current register from the injected detail-page object context. */
		contextRegisterOf() {
			const c = this.cnObjectContext
			if (!c) {
				return ''
			}
			const v = (typeof c === 'object' && 'value' in c) ? c.value : c
			return (v && v.register) || ''
		},

		/**
		 * Whether a property is a relation.
		 *
		 * @param {object} prop The schema property definition.
		 */
		isRelationField(prop) {
			return this.relationProp(prop) !== null
		},

		/**
		 * Whether a stored value counts as "no value" for `hideEmpty`.
		 *
		 * `false` and `0` are values, not absences, so they are deliberately kept —
		 * hiding a boolean because it is false would lose information.
		 *
		 * @param {unknown} value The raw value from objectData.
		 * @return {boolean} True when there is nothing to show.
		 */
		isEmptyValue(value) {
			if (value === null || value === undefined || value === '') {
				return true
			}
			if (Array.isArray(value)) {
				return value.length === 0
			}
			if (typeof value === 'object') {
				return Object.keys(value).length === 0
			}
			return false
		},

		/**
		 * Display label(s) for a relation value, using resolved names. While a
		 * name lookup is still in flight the placeholder '…' shows — a raw
		 * uuid must never flash before the name arrives (ADR-062). Failed
		 * lookups land in relatedLabels as the id itself (terminal fallback).
		 *
		 * @param {string|Array} raw The relation value(s).
		 * @return {string} Resolved name(s), '…' while loading.
		 */
		relationLabel(raw) {
			const one = (v) => {
				const id = this.relationIdOf(v)
				return this.relatedLabels[id] || this.inlineRelationLabel(v) || '…'
			}
			return Array.isArray(raw) ? raw.map(one).join(', ') : one(raw)
		},

		/**
		 * Whether a relation field's display name(s) are still being fetched
		 * (drives the skeleton placeholder in the display cell).
		 *
		 * @param {object} field Resolved field definition.
		 * @return {boolean}
		 */
		isRelationPending(field) {
			const prop = ((this.effectiveSchema && this.effectiveSchema.properties) || {})[field.key]
			if (!prop || this.relationProp(prop) === null) {
				return false
			}
			const raw = this.fieldValues[field.key]
			const values = Array.isArray(raw) ? raw : (raw ? [raw] : [])
			return values.some((v) => {
				const id = this.relationIdOf(v)
				return id && !(id in this.relatedLabels) && this.inlineRelationLabel(v) === null
			})
		},

		/**
		 * The id of a relation value. A page that reads its object with
		 * `_extend[]=<field>` gets the referenced object inline instead of its
		 * uuid; its id is that object's `@self.id` or `id`.
		 *
		 * @param {string|number|object} v A relation value: an id or an inlined object.
		 * @return {string|number|null} The id, or null when an inlined object carries none.
		 * @spec openspec/specs/data-widget/spec.md#requirement-an-extended-relation-shows-its-name
		 */
		relationIdOf(v) {
			if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
				const self = (v['@self'] && typeof v['@self'] === 'object') ? v['@self'] : {}
				const id = self.id || v.id || v.uuid
				return (id === undefined || id === null || id === '') ? null : id
			}
			return v
		},

		/**
		 * The display name of an inlined (extended) relation object, read from the
		 * object itself so no lookup is needed; null for a plain id.
		 *
		 * @param {string|number|object} v A relation value.
		 * @return {string|null} The name, or null.
		 * @spec openspec/specs/data-widget/spec.md#requirement-an-extended-relation-shows-its-name
		 */
		inlineRelationLabel(v) {
			if (v === null || typeof v !== 'object' || Array.isArray(v)) {
				return null
			}
			const id = this.relationIdOf(v)
			const name = this.objectDisplayName(v, id === null ? '' : String(id))
			return name || null
		},

		/**
		 * Whether a field is a SINGLE-VALUE relation (edited through the
		 * name-labeled object picker). Array relations keep the generic
		 * editor for now.
		 *
		 * @param {string} key Schema property key.
		 * @return {boolean}
		 */
		isSingleRelationField(key) {
			const prop = ((this.effectiveSchema && this.effectiveSchema.properties) || {})[key]
			if (!prop || prop.type === 'array') {
				return false
			}
			return this.relationProp(prop) !== null
		},

		/**
		 * Best display name for a referenced object.
		 *
		 * @param {object} obj The fetched object.
		 * @param {string} id Fallback id.
		 * @return {string}
		 */
		objectDisplayName(obj, id) {
			const self = (obj && obj['@self']) || {}
			// `str()` rather than a bare truthiness chain. A property called
			// `name` is not necessarily a string — Haal Centraal naming gives a
			// person `name: { givenNames, namePrefix, surname }` — and taking the
			// first truthy candidate hands that OBJECT back as the label, which
			// renders as `[object Object]` where a name belongs. Skipping a
			// non-string lets the next candidate answer, and for these schemas
			// the next one is right.
			const str = (v) => (typeof v === 'string' && v.trim() !== '' ? v : (typeof v === 'number' ? String(v) : ''))
			let name = str(obj.name) || str(obj.title) || str(obj.displayName)
			if (!name && (str(obj.firstName) || str(obj.lastName))) {
				name = (str(obj.firstName) + ' ' + str(obj.lastName)).trim()
			}
			if (!name && str(self.name) && self.name !== id) {
				name = str(self.name)
			}
			return name || id
		},

		/**
		 * Load the picker options for a relation field from its target schema
		 * (first 200 objects, labeled by display name).
		 *
		 * @param {string} key Schema property key.
		 * @return {Promise<void>}
		 */
		async loadRelationOptions(key) {
			const prop = ((this.effectiveSchema && this.effectiveSchema.properties) || {})[key]
			const rel = this.relationProp(prop)
			if (!rel) {
				return
			}
			const parts = String(rel.target || '').split('/')
			if (parts.length < 2) {
				return
			}
			this.relationOptionsLoading = true
			try {
				const url = generateUrl('/apps/openregister/api/objects/{reg}/{sch}', { reg: parts[0], sch: parts[1] })
				const params = { _limit: 200 }
				// Declarative option scoping: `x-relation-filter` on the schema
				// property narrows the picker to objects that fit THIS object —
				// e.g. case.status: { "caseType": "@object.caseType" } offers
				// only the statuses of the case's own type. Values are
				// token-resolved (@objectId / @object.<field>); entries whose
				// token stays unresolved are dropped (unfiltered beats empty).
				const rawFilter = prop['x-relation-filter']
				if (rawFilter && typeof rawFilter === 'object') {
					// Dirty values win: picking a new caseType must immediately
					// scope the status options to it, before any save.
					const objData = { ...(this.objectData || {}), ...this.dirtyFields }
					const ctx = { objectId: ((this.objectData || {})['@self'] && (this.objectData || {})['@self'].id) || (this.objectData || {}).id, object: objData }
					const filter = resolveFilterTokens(rawFilter, ctx)
					for (const [fk, fv] of Object.entries(filter)) {
						if (typeof fv === 'string' && fv.charAt(0) === '@') {
							continue
						}
						if (fv && typeof fv === 'object') {
							for (const [op, ov] of Object.entries(fv)) {
								params[`${fk}[${op}]`] = ov
							}
						} else if (fv !== '' && fv !== null && fv !== undefined) {
							params[fk] = fv
						}
					}
				}
				const res = await axios.get(url, { params })
				const rows = (res && res.data && res.data.results) || []
				const opts = rows.map((o) => {
					const id = (o['@self'] && o['@self'].id) || o.id
					return { id, label: this.objectDisplayName(o, id) }
				}).filter((o) => o.id)
				this.relationOptions[key] = opts
				// Cache the labels so display resolution reuses them.
				opts.forEach((o) => {
					if (!(o.id in this.relatedLabels)) {
						this.relatedLabels[o.id] = o.label
					}
				})
			} catch {
				this.relationOptions[key] = []
			} finally {
				this.relationOptionsLoading = false
			}
		},

		/**
		 * The currently selected picker option for a relation field.
		 *
		 * @param {object} field Field descriptor.
		 * @return {object|null} `{ id, label }` or null when unset.
		 */
		relationSelectedOption(field) {
			const v = this.relationIdOf(this.editData[field.key])
			if (!v) {
				return null
			}
			return { id: v, label: this.relatedLabels[v] || String(v) }
		},

		/**
		 * Apply a relation picker choice: store the referenced object's ID
		 * (the persisted value stays a uuid; only the display is a name).
		 *
		 * @param {object} field Field descriptor.
		 * @param {object|null} opt Chosen option or null (cleared).
		 */
		onRelationChange(field, opt) {
			if (opt && opt.id) {
				this.relatedLabels[opt.id] = opt.label
			}
			this.updateField(field.key, opt ? opt.id : null)
		},

		/**
		 * Fetch related objects' display names into relatedLabels. The read of
		 * each related record is shared with the other widgets on the page.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/data-widget/spec.md#requirement-a-related-record-is-read-once-per-page-open
		 */
		async resolveRelations() {
			// Collect every unresolved (target, id) pair first, then fetch them
			// ALL in parallel — sequential lookups made names trail the page by
			// seconds, leaving confusing placeholder values (ADR-062: names
			// must arrive with the page, uuids never show).
			const props = (this.effectiveSchema && this.effectiveSchema.properties) || {}
			const jobs = []
			for (const key of Object.keys(props)) {
				const rel = this.relationProp(props[key])
				if (!rel) {
					continue
				}
				const parts = String(rel.target || '').split('/')
				if (parts.length < 2) {
					continue
				}
				const raw = this.fieldValues[key]
				const values = Array.isArray(raw) ? raw : (raw ? [raw] : [])
				for (const value of values) {
					const id = this.relationIdOf(value)
					if (!id || (id in this.relatedLabels) || jobs.some((j) => j.id === id)) {
						continue
					}
					// An inlined (extended) object names itself: no read needed.
					const inline = this.inlineRelationLabel(value)
					if (inline !== null) {
						this.relatedLabels[id] = inline
						continue
					}
					jobs.push({ reg: parts[0], sch: parts[1], id })
				}
			}
			await Promise.all(jobs.map(async ({ reg, sch, id }) => {
				try {
					const url = generateUrl('/apps/openregister/api/objects/{reg}/{sch}/{id}', { reg, sch, id })
					const body = await readRelatedOnce(`${reg}/${sch}/${id}`, async () => (await axios.get(url)).data)
					const d = body || {}
					const obj = (d.results && d.results[0]) ? d.results[0] : d
					this.relatedLabels[id] = this.objectDisplayName(obj, id)
				} catch {
					this.relatedLabels[id] = id
				}
			}))
		},

		/**
		 * Whether a field's value cannot be edited inline: a structured widget
		 * (json, code, file, sub-objects, child-records), or a plain-object /
		 * list-of-objects value that is not a relation. Scalar widgets without
		 * a dedicated editor (duration, language, …) keep the text fallback.
		 *
		 * @param {object} field Resolved field definition.
		 * @return {boolean} True when only the form dialog can edit it.
		 * @spec openspec/specs/data-widget-nested-objects/spec.md#requirement-a-structured-value-is-never-edited-inline
		 */
		hasNoInlineEditor(field) {
			if (STRUCTURED_WIDGETS.includes(field.widget)) {
				return true
			}
			// A link is followed on click, so the cell cannot also open an editor.
			if (field.widget === 'link') {
				return true
			}
			const prop = ((this.effectiveSchema && this.effectiveSchema.properties) || {})[field.key]
			if (this.isRelationField(prop)) {
				return false
			}
			// A list of objects by schema, also while empty (it resolves to `tags`).
			if (prop && prop.type === 'array' && prop.items && prop.items.type === 'object') {
				return true
			}
			// Classify the raw value itself: fieldValueKind reports a formatter
			// field as 'scalar' whatever it holds.
			const raw = this.rawOf(field)
			if (Array.isArray(raw)) {
				return raw.some((v) => this.isPlainObject(v))
			}
			return this.isPlainObject(raw)
		},

		/**
		 * The line under a field's value (`overrides[key].hint`, translated), or ''.
		 *
		 * @param {object} field - Resolved field definition from resolvedFields
		 * @return {string}
		 * @spec openspec/specs/data-widget/spec.md#requirement-a-data-card-can-draw-its-values-as-inputs-with-a-hint
		 */
		hintFor(field) {
			const override = this.resolvedOverrides[field.key]
			const hint = override && typeof override.hint === 'string' ? override.hint : ''
			return hint ? this.cnTranslate(hint) : ''
		},

		/**
		 * The words an override gives an empty or false value
		 * (`overrides[key].emptyValue`, translated), or null to format it as usual.
		 *
		 * @param {object} field - Resolved field definition from resolvedFields
		 * @param {*} raw - The field's value
		 * @return {string|null}
		 * @spec openspec/specs/data-widget/spec.md
		 */
		emptyValueFor(field, raw) {
			const override = this.resolvedOverrides[field.key]
			const words = override && typeof override.emptyValue === 'string' ? override.emptyValue : ''
			if (words === '' || !(raw === null || raw === undefined || raw === '' || raw === false)) {
				return null
			}
			return this.cnTranslate(words)
		},

		/**
		 * The id of an editable value, which names its button together with the edit hint.
		 *
		 * @param {object} field - Resolved field definition from resolvedFields
		 * @return {string}
		 */
		editValueId(field) {
			return `cn-object-data-widget-${this._uid}-${String(field.key).replace(/[^A-Za-z0-9_-]/g, '-')}-value`
		},

		/**
		 * The id of the visually hidden "Edit {title}" hint that completes an editable value's name.
		 *
		 * @param {object} field - Resolved field definition from resolvedFields
		 * @return {string}
		 */
		editHintId(field) {
			return `cn-object-data-widget-${this._uid}-${String(field.key).replace(/[^A-Za-z0-9_-]/g, '-')}-hint`
		},

		/**
		 * Check if a field is editable.
		 *
		 * @param {object} field - Resolved field definition from resolvedFields
		 * @spec openspec/specs/data-widget-nested-objects/spec.md#requirement-a-structured-value-is-never-edited-inline
		 */
		isEditable(field) {
			if (!this.editable) {
				return false
			}
			// No inline editor exists for structured values: the text fallback
			// would commit "[object Object]". Those edit through the form dialog,
			// unless the consumer supplies its own `field-<key>` editor slot.
			if (!this.$slots['field-' + field.key] && this.hasNoInlineEditor(field)) {
				return false
			}
			// Per-field override takes priority
			const override = this.resolvedOverrides[field.key]
			if (override && typeof override.editable === 'boolean') {
				return override.editable
			}
			// Conditional immutability: a field declares it becomes read-only when
			// another field on this object holds a given value (schema
			// `x-openregister-readonly-when`). Evaluated against the live object —
			// e.g. a hybrid app's identity fields lock when appType === 'hybrid'.
			if (this.isReadOnlyByCondition(field)) {
				return false
			}
			// Schema readOnly
			return !field.readOnly
		},

		/**
		 * Evaluate a field's `visibleWhen` override against the object.
		 *
		 * The rule is the shared visibility predicate in its LOCAL mode
		 * (`{ field, op, value }`, `all` / `any`, `appInstalled`), evaluated by
		 * `evaluateVisibleWhenLocal` against the object with its unsaved
		 * changes, so a field appears or goes the moment the field it depends
		 * on changes. A rule that needs a request (`endpoint`, `source`) cannot
		 * be decided here and is ignored: the field shows, as it did before
		 * the rule existed.
		 *
		 * @param {object} field - Resolved field definition.
		 * @return {boolean} True when the field is shown.
		 */
		isVisibleByCondition(field) {
			const override = this.resolvedOverrides[field.key]
			const rule = override ? override.visibleWhen : undefined
			if (rule === undefined || rule === null || !isLocallyDecidableVisibleWhen(rule)) {
				return true
			}
			return evaluateVisibleWhenLocal(rule, { ...(this.objectData || {}), ...this.dirtyFields })
		},

		/**
		 * Evaluate a field's conditional read-only rule against the object data.
		 *
		 * @param {object} field - Resolved field definition (may carry `readOnlyWhen`).
		 * @return {boolean} True when the condition holds and the field is locked.
		 */
		isReadOnlyByCondition(field) {
			const rule = field.readOnlyWhen
			if (!rule || !rule.field) {
				return false
			}
			if (Object.hasOwn(rule, 'op')) {
				return evaluateVisibleWhenLocal(rule, this.objectData || {})
			}
			const current = this.objectData ? this.objectData[rule.field] : undefined
			if (Array.isArray(rule.in)) {
				return rule.in.includes(current)
			}
			if ('equals' in rule) {
				return current === rule.equals
			}
			return false
		},

		/**
		 * The single-entity widget of the integration a field's schema property
		 * names in `referenceType` (AD-18, AD-19 fallback to its main widget);
		 * null when the property has none or the integration is not registered.
		 *
		 * @spec openspec/specs/data-display/spec.md
		 * @param {object} field Field descriptor.
		 * @return {object|null} Vue component, or null.
		 */
		referenceWidgetOf(field) {
			const prop = ((this.effectiveSchema && this.effectiveSchema.properties) || {})[field.key]
			const type = prop && prop.referenceType
			if (typeof type !== 'string' || type === '' || !this.getRegistryIntegration(type)) {
				return null
			}
			return this.resolveRegistryWidget(type, 'single-entity') || null
		},

		/**
		 * Props for a field's integration widget: the value, the surface, the
		 * field as an item, and the detail-page object context.
		 *
		 * @spec openspec/specs/data-display/spec.md
		 * @param {object} field Field descriptor.
		 * @return {object} Props for the widget component.
		 */
		referenceWidgetProps(field) {
			const c = this.cnObjectContext
			const context = (c && typeof c === 'object' && 'value' in c) ? c.value : c
			const prop = ((this.effectiveSchema && this.effectiveSchema.properties) || {})[field.key]
			return {
				surface: 'single-entity',
				value: (this.objectData || {})[field.key],
				item: { key: field.key, label: field.label, value: (this.objectData || {})[field.key], referenceType: prop.referenceType },
				...(context && typeof context === 'object' ? context : {}),
			}
		},

		/**
		 * Check if a field's current value is empty.
		 *
		 * @param {string} key - Field key to check
		 */
		isValueEmpty(key) {
			const val = key in this.dirtyFields
				? this.dirtyFields[key]
				: this.fieldValues[key]
			return val === null || val === undefined || val === '' || (Array.isArray(val) && val.length === 0)
		},

		/**
		 * Start inline editing for a field.
		 *
		 * @param {object} field - Resolved field definition from resolvedFields
		 */
		startEdit(field) {
			// Set working value: dirty value > current object value
			const currentValue = field.key in this.dirtyFields
				? this.dirtyFields[field.key]
				: this.fieldValues[field.key]
			this.editData = { ...this.editData, [field.key]: currentValue }
			this.editingField = field.key
			// Relation fields edit through a name-labeled object picker.
			// Options reload on every edit start: an `x-relation-filter` can
			// depend on the object's CURRENT values (e.g. status options scoped
			// to the just-changed caseType), so a per-field cache would serve
			// stale sets.
			if (this.isSingleRelationField(field.key)) {
				this.loadRelationOptions(field.key)
			}
			// Group and user fields pick from Nextcloud's own directory.
			if (this.isPersonPicker(field)) {
				this.searchPeople(field, '')
				this.resolvePersonLabels(field, currentValue)
			}

			this.$nextTick(() => {
				// Focus the editor
				const editor = this.$refs.activeEditor
				if (editor) {
					const el = Array.isArray(editor) ? editor[0] : editor
					if (el && el.$el) {
						const input = el.$el.querySelector('input, textarea, select')
						if (input) {
							input.focus()
						}
					} else if (el && el.focus) {
						el.focus()
					}
				}
			})
		},

		/**
		 * Update the working edit value for a field.
		 *
		 * @param {string} key - Field key to update
		 * @param {unknown} value - New value for the field
		 */
		updateField(key, value) {
			this.editData = { ...this.editData, [key]: value }
		},

		/**
		 * Commit the current inline edit — stage the field as dirty and persist
		 * it immediately so a click-to-edit confirm saves in one step (matching
		 * user expectation). The header Save/Discard still work for any remaining
		 * dirty state (e.g. checkbox edits queued without a per-field confirm).
		 */
		async commitEdit() {
			if (!this.editingField) {
				return
			}

			const key = this.editingField
			const newValue = this.editData[key]
			const originalValue = this.fieldValues[key]

			this.editingField = null

			// Only mark dirty if actually changed
			if (newValue !== originalValue) {
				this.dirtyFields = { ...this.dirtyFields, [key]: newValue }
			} else {
				// Remove from dirty if reverted to original
				const { [key]: _, ...rest } = this.dirtyFields
				this.dirtyFields = rest
				return
			}

			// Persist immediately (single-step inline save).
			await this.save()
		},

		/**
		 * Whether a field reads as removable tag pills (`overrides[key].tagPills`
		 * with the tags widget).
		 *
		 * @param {object} field The field.
		 * @return {boolean}
		 * @spec openspec/specs/data-widget/spec.md#requirement-a-tags-field-can-read-as-pills-to-remove-and-add
		 */
		hasTagPills(field) {
			const override = this.resolvedOverrides[field.key]
			return field.widget === 'tags' && Boolean(override && override.tagPills === true)
		},

		/**
		 * The tags of a field as strings, in stored order.
		 *
		 * @param {object} field The field.
		 * @return {Array<string>}
		 * @spec openspec/specs/data-widget/spec.md#requirement-a-tags-field-can-read-as-pills-to-remove-and-add
		 */
		tagsOf(field) {
			const value = field.key in this.dirtyFields ? this.dirtyFields[field.key] : this.fieldValues[field.key]
			return (Array.isArray(value) ? value : []).filter((tag) => typeof tag === 'string' || typeof tag === 'number').map(String)
		},

		/**
		 * The add button's text (`overrides[key].addTagLabel`, translated).
		 *
		 * @param {object} field The field.
		 * @return {string}
		 * @spec openspec/specs/data-widget/spec.md#requirement-a-tags-field-can-read-as-pills-to-remove-and-add
		 */
		tagAddLabel(field) {
			const override = this.resolvedOverrides[field.key]
			return override && typeof override.addTagLabel === 'string' && override.addTagLabel !== ''
				? this.cnTranslate(override.addTagLabel)
				: t('nextcloud-vue', '+ Label')
		},

		/**
		 * Remove one tag and save the field at once.
		 *
		 * @param {object} field The field.
		 * @param {string} tag The tag to remove.
		 * @return {Promise<void>}
		 * @spec openspec/specs/data-widget/spec.md#requirement-a-tags-field-can-read-as-pills-to-remove-and-add
		 */
		async removeTag(field, tag) {
			const next = this.tagsOf(field).filter((entry) => entry !== tag)
			this.dirtyFields = { ...this.dirtyFields, [field.key]: next }
			await this.save()
		},

		/**
		 * Cancel the current inline edit without saving.
		 */
		cancelEdit() {
			this.editingField = null
		},

		/**
		 * Discard all pending changes.
		 */
		discard() {
			this.dirtyFields = {}
			this.editData = {}
			this.editingField = null
			this.showSaveError(null)
			this.$emit('discard')
		},

		/**
		 * Show why a save was refused: under each field the refusal names, else
		 * as one line under the grid. Null clears it.
		 *
		 * @param {object|null} error The store's error (parseResponseError shape: `message`, `fields`).
		 */
		showSaveError(error) {
			if (!error) {
				this.saveFieldErrors = {}
				this.saveErrorMessage = ''
				return
			}
			const shown = new Set(this.resolvedFields.map((field) => field.key))
			const fields = {}
			const named = error.fields && typeof error.fields === 'object' && !Array.isArray(error.fields) ? error.fields : {}
			for (const [key, message] of Object.entries(named)) {
				const text = Array.isArray(message) ? message.filter((m) => typeof m === 'string').join(' ') : message
				if (shown.has(key) && typeof text === 'string' && text !== '') {
					fields[key] = text
				}
			}
			this.saveFieldErrors = fields
			this.saveErrorMessage = Object.keys(fields).length > 0
				? ''
				: String(error.message || t('nextcloud-vue', 'The changes could not be saved.'))
		},

		/**
		 * Save all dirty fields via the objectStore or emit event.
		 */
		async save() {
			if (!this.isDirty) {
				return
			}

			const mergedData = foldDottedFields({
				...this.objectData,
				...this.dirtyFields,
			}, this.dottedFieldKeys)

			this.saving = true

			try {
				// Try objectStore first if objectType is registered
				if (this.objectType) {
					const store = this._getObjectStore()
					if (store) {
						// Only the fields edited inline are written (a PATCH).
						const result = await saveEdited(store, this.objectType, this.objectData, mergedData)
						if (result) {
							this.dirtyFields = {}
							this.editData = {}
							this.showSaveError(null)
							this.$emit('saved', result)
						} else {
							const error = store.getError(this.objectType)
							this.showSaveError(error)
							this.$emit('save-error', error)
						}
						return
					}
				}

				// Fallback: emit for parent to handle
				this.$emit('save', mergedData)
			} finally {
				this.saving = false
			}
		},

		/**
		 * Persist the full-form edit dialog result, merged onto the current
		 * object, via the same store path as inline save. Closes on success.
		 *
		 * @param {object} formData The submitted form payload.
		 * @return {Promise<void>}
		 */
		async onEditConfirm(formData) {
			const mergedData = foldDottedFields({ ...this.objectData, ...formData }, this.dottedFieldKeys)
			this.saving = true
			try {
				if (this.objectType) {
					const store = this._getObjectStore()
					if (store) {
						const result = await saveEdited(store, this.objectType, this.objectData, mergedData)
						if (result) {
							this.dirtyFields = {}
							this.editData = {}
							this.editModalOpen = false
							this.$emit('saved', result)
						} else {
							this.$emit('save-error', store.getError(this.objectType))
						}
						return
					}
				}
				// Fallback: emit for parent to persist.
				this.editModalOpen = false
				this.$emit('save', mergedData)
			} finally {
				this.saving = false
			}
		},

		/**
		 * Load the definitions the schema's `x-openregister-extends-form`
		 * declarations name for this object, and turn them into read-only rows
		 * with the answers the object stores.
		 *
		 * @return {Promise<void>}
		 */
		async loadExtendsFormFields() {
			if (!this.showExtendsFormFields || !this.schema || !this.objectData) {
				this.extendsFormProps = {}
				this.extendsFormAnswers = {}
				return
			}
			const store = this._getObjectStore()
			const data = this.objectData
			const token = (this._extendsToken || 0) + 1
			this._extendsToken = token
			const properties = {}
			const answers = {}
			try {
				for (const { key, config } of extendsFormDeclarations(this.schema)) {
					const schemaSlug = config.definitions && config.definitions.schema
					const register = (config.definitions && config.definitions.register) || this.contextRegisterOf()
					const raw = data[key]
					const driver = raw && typeof raw === 'object' ? (raw.id || raw['@self']?.id || '') : (raw ?? '')
					if (!store || !schemaSlug || !register || driver === '') {
						continue
					}
					const slug = store.createObjectTypeSlug(register, schemaSlug)
					if (!store.objectTypeRegistry[slug]) {
						store.registerObjectType(slug, schemaSlug, register)
					}
					const records = await store.fetchCollectionForOptions(slug, definitionQueryParams(config, driver, data))
					const built = propertiesFromDefinitions(
						Array.isArray(records) ? records : [],
						config,
						{ orderFrom: 1000 + Object.keys(properties).length },
					)
					Object.assign(properties, built.properties)
					Object.assign(answers, storedAnswersFor(data, config, built.properties))
				}
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('CnObjectDataWidget: could not load the fields of this object:', err)
			}
			if (this._extendsToken !== token) {
				return
			}
			// A definition nobody answered is no row: the card lists what the object holds.
			for (const key of Object.keys(properties)) {
				if (!(key in answers)) {
					delete properties[key]
				}
			}
			this.extendsFormProps = properties
			this.extendsFormAnswers = answers
		},

		/**
		 * Read the previous record of every field that declares a `trend`.
		 *
		 * @spec openspec/changes/pill-and-basis-point-formatters/specs/cell-pill-and-basis-point-formats/spec.md#requirement-a-detail-field-can-show-its-trend-against-the-previous-record
		 * @return {Promise<void>}
		 */
		async loadTrends() {
			const store = this._getObjectStore()
			const data = this.objectData || {}
			const overrides = this.resolvedOverrides
			if (!store || typeof store.fetchCollectionForOptions !== 'function' || !this.objectType) {
				return
			}
			const found = {}
			for (const key of Object.keys(overrides)) {
				const trend = overrides[key] && overrides[key].trend
				const query = trendQueryParams(trend, data)
				if (query === null) {
					continue
				}
				try {
					const rows = await store.fetchCollectionForOptions(this.objectType, query)
					const previous = previousRecordOf(Array.isArray(rows) ? rows : [], data, trend)
					if (previous) {
						found[key] = previous[key]
					}
				} catch {
					// A trend that cannot be read is left out; the value still shows.
				}
			}
			this.trendPrevious = found
		},

		/**
		 * The trend arrow of a field against its previous record, or null.
		 *
		 * @param {object} field The field definition.
		 * @return {{arrow: string, label: string}|null} The arrow and its label.
		 */
		trendOf(field) {
			if (!(field.key in this.trendPrevious)) {
				return null
			}
			const current = Number(this.objectData ? this.objectData[field.key] : NaN)
			const previous = Number(this.trendPrevious[field.key])
			if (!Number.isFinite(current) || !Number.isFinite(previous)) {
				return null
			}
			if (current > previous) {
				return { arrow: '↑', label: t('nextcloud-vue', 'Up from {previous}', { previous }) }
			}
			if (current < previous) {
				return { arrow: '↓', label: t('nextcloud-vue', 'Down from {previous}', { previous }) }
			}
			return { arrow: '=', label: t('nextcloud-vue', 'Same as before') }
		},

		/**
		 * Get the objectStore instance.
		 * Uses the `store` prop if provided, otherwise tries Pinia auto-detection.
		 *
		 * @return {object|null}
		 */
		_getObjectStore() {
			// Prefer explicit store prop
			if (this.store) {
				return this.store
			}

			try {
				// useObjectStore is a static import (top of file) — bundler
				// resolves it at lib build time so consumer apps don't need
				// to resolve the relative path. The try/catch still guards
				// the case where the consumer hasn't set up pinia.
				const pinia = this.$pinia
				if (!pinia) {
					return null
				}
				return useObjectStore()
			} catch {
				return null
			}
		},

		/**
		 * Compute CSS grid placement for a field cell.
		 *
		 * @param {object} field - The field configuration object.
		 */
		cellStyle(field) {
			const style = {}
			if (field.gridColumn > 1) {
				style.gridColumn = `span ${field.gridColumn}`
			}
			if (field.gridRow > 1) {
				style.gridRow = `span ${field.gridRow}`
			}
			return style
		},

		// ── Select helpers ──

		/**
		 * Normalize an option to { id, label } format.
		 * Accepts plain strings or objects with id/label properties.
		 *
		 * @param {string|object} val - Raw option value to normalize.
		 * @param {object|null} labels - The field's enum labels (raw value -> English label), translated here.
		 */
		_normalizeOption(val, labels = null) {
			if (val && typeof val === 'object' && val.id !== undefined) {
				return { id: val.id, label: val.label || val.id }
			}
			// The picker reads the same label as the value beside it, not the stored code.
			const label = labels && typeof labels[val] === 'string' && labels[val] !== '' ? this.cnTranslate(labels[val]) : String(val)
			return { id: val, label }
		},

		/**
		 * Read the options of every `optionsFrom` field once. A failed read
		 * gives none, and the picker falls back to the schema's enum.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/form-dialog/spec.md#requirement-the-data-widgets-inline-picker-reads-an-optionsfrom-source
		 */
		async loadSourcedOptions() {
			const fields = this.resolvedFields.filter((field) => isOptionsFrom(field.optionsFrom)
				&& this.sourcedRead[field.key] !== JSON.stringify(this.resolvedOptionsFrom(field)))
			await Promise.all(fields.map(async (field) => {
				const from = this.resolvedOptionsFrom(field)
				// Claimed before the read, so a second change of the field set reads it once.
				this.sourcedRead = { ...this.sourcedRead, [field.key]: JSON.stringify(from) }
				this.sourcedOptions = { ...this.sourcedOptions, [field.key]: [] }
				let options
				try {
					options = await loadOptionsFrom(from, {})
				} catch {
					options = []
				}
				// A later change of the fields it follows made this answer stale.
				if (this.sourcedRead[field.key] === JSON.stringify(from)) {
					this.sourcedOptions = { ...this.sourcedOptions, [field.key]: options }
				}
			}))
		},

		/**
		 * A field's `optionsFrom` with each `@answer.<key>` token read from the
		 * current value of that field (an unsaved change first), so a picker can
		 * follow another field. A filter or param whose token has no value yet is
		 * left out: the list then offers every row.
		 *
		 * @param {object} field The resolved field.
		 * @return {object} The source to read.
		 * @spec openspec/specs/detail-record-picker/spec.md#scenario-filtered-by-another-field
		 */
		resolvedOptionsFrom(field) {
			const from = field.optionsFrom
			const values = { ...this.fieldValues, ...this.dirtyFields }
			if (this.editingField && this.editingField in this.editData) {
				values[this.editingField] = this.editData[this.editingField]
			}
			const resolved = resolveFormTokens(from, values)
			for (const block of ['filter', 'params']) {
				if (!resolved[block] || typeof resolved[block] !== 'object') {
					continue
				}
				resolved[block] = Object.fromEntries(Object.entries(resolved[block]).filter(([key, value]) => !(from[block] && from[block][key] !== value && value === '')))
			}
			return resolved
		},

		/**
		 * The option a source gave for a value, or null.
		 *
		 * @param {object} field The resolved field.
		 * @param {unknown} raw The stored value.
		 * @return {{id: (string|number), label: string}|null}
		 * @spec openspec/specs/form-dialog/spec.md#requirement-the-data-widgets-inline-picker-reads-an-optionsfrom-source
		 */
		sourcedOptionFor(field, raw) {
			const options = this.sourcedOptions[field.key]
			if (!Array.isArray(options) || options.length === 0) {
				return null
			}
			return options.find((option) => String(option.id) === String(raw)) || null
		},

		getSelectOptions(field) {
			// A source's options, in the source's order, win over the enum.
			const sourced = this.sourcedOptions[field.key]
			if (Array.isArray(sourced) && sourced.length > 0) {
				return sourced.map((option) => ({ id: option.id, label: option.label }))
			}
			if (field.enum) {
				return field.enum.map((val) => this._normalizeOption(val, field.enumLabels))
			}
			return []
		},

		getSelectedOption(field) {
			const val = this.editData[field.key]
			if (val === null || val === undefined) {
				return null
			}
			// Find matching option from enum for proper label display
			const options = this.getSelectOptions(field)
			return options.find((opt) => opt.id === val) || { id: val, label: String(val) }
		},

		/**
		 * Whether a field picks a Nextcloud group (widget `group` or
		 * `group-multiselect`, from `referenceType: nextcloud-group`).
		 *
		 * @spec openspec/specs/data-display/spec.md
		 * @param {object} field Field descriptor.
		 * @return {boolean}
		 */
		isGroupPicker(field) {
			return !!field && (field.widget === 'group' || field.widget === 'group-multiselect')
		},

		/**
		 * Whether a field picks a Nextcloud user (widget `user` or
		 * `user-multiselect`, from `referenceType: nextcloud-user`).
		 *
		 * @spec openspec/specs/data-display/spec.md
		 * @param {object} field Field descriptor.
		 * @return {boolean}
		 */
		isUserPicker(field) {
			return !!field && (field.widget === 'user' || field.widget === 'user-multiselect')
		},

		/**
		 * Whether a field picks a group or a user.
		 *
		 * @spec openspec/specs/data-display/spec.md
		 * @param {object} field Field descriptor.
		 * @return {boolean}
		 */
		isPersonPicker(field) {
			return this.isGroupPicker(field) || this.isUserPicker(field)
		},

		/**
		 * Whether a group or user field holds a list.
		 *
		 * @spec openspec/specs/data-display/spec.md
		 * @param {object} field Field descriptor.
		 * @return {boolean}
		 */
		isPersonMultiple(field) {
			return !!field && (field.widget === 'group-multiselect' || field.widget === 'user-multiselect')
		},

		/**
		 * The group ids a group field holds, for the display mode.
		 *
		 * @spec openspec/specs/data-display/spec.md
		 * @param {object} field Field descriptor.
		 * @return {string[]}
		 */
		groupIdsOf(field) {
			const raw = this.rawOf(field)
			const list = Array.isArray(raw) ? raw : [raw]
			return list.filter((v) => typeof v === 'string' && v !== '')
		},

		/**
		 * The uids a user field holds, for the display mode. The same list
		 * shape a group field holds.
		 *
		 * @spec openspec/specs/data-display/spec.md#requirement-a-user-field-shows-the-users-display-name
		 * @param {object} field Field descriptor.
		 * @return {string[]}
		 */
		userIdsOf(field) {
			return this.groupIdsOf(field)
		},

		/**
		 * Look up the display names of every user field's value, so the read
		 * mode shows "Thomas Kuiper" rather than `thomas.kuiper`. Each uid is
		 * asked once per widget.
		 *
		 * @spec openspec/specs/data-display/spec.md#requirement-a-user-field-shows-the-users-display-name
		 * @return {Promise<void>}
		 */
		async resolveUserNames() {
			const fields = (this.resolvedFields || []).filter((field) => this.isUserPicker(field))
			await Promise.all(fields.map((field) => this.resolvePersonLabels(field, this.rawOf(field))))
		},

		/**
		 * The display name of a group id or uid, falling back to the id.
		 *
		 * @spec openspec/specs/data-display/spec.md
		 * @param {object} field Field descriptor.
		 * @param {string} id The group id or uid.
		 * @return {string}
		 */
		personLabel(field, id) {
			if (this.isGroupPicker(field)) {
				return groupDisplayName(id) || String(id)
			}
			return this.userLabels[id] || String(id)
		},

		/**
		 * Search Nextcloud groups or users for a picker. Fails soft (the
		 * helpers return `[]`), so the picker stays usable with what it has.
		 *
		 * @spec openspec/specs/data-display/spec.md
		 * @param {object} field Field descriptor.
		 * @param {string} query The search term.
		 * @return {Promise<void>}
		 */
		async searchPeople(field, query) {
			this.personLoading = field.key
			try {
				const options = this.isGroupPicker(field)
					? await searchNextcloudGroups(query || '')
					: await searchNextcloudUsers(query || '')
				const list = Array.isArray(options) ? options : []
				if (this.isUserPicker(field)) {
					const labels = { ...this.userLabels }
					for (const opt of list) {
						labels[opt.id] = opt.label
					}
					this.userLabels = labels
				}
				this.personOptions = { ...this.personOptions, [field.key]: list }
			} finally {
				if (this.personLoading === field.key) {
					this.personLoading = null
				}
			}
		},

		/**
		 * Look up the display names of the value a group or user field holds,
		 * so the open editor shows names rather than ids.
		 *
		 * @spec openspec/specs/data-display/spec.md
		 * @param {object} field Field descriptor.
		 * @param {unknown} value The held value (an id or a list of ids).
		 * @return {Promise<void>}
		 */
		async resolvePersonLabels(field, value) {
			const ids = (Array.isArray(value) ? value : [value])
				.filter((v) => typeof v === 'string' && v !== '')
			if (this.isGroupPicker(field)) {
				await Promise.all(ids.map((gid) => loadGroupDisplayName(gid)))
				return
			}
			const unknown = ids.filter((uid) => !this.userLabels[uid])
			const options = await Promise.all(unknown.map((uid) => resolveNextcloudUser(uid)))
			if (options.length > 0) {
				const labels = { ...this.userLabels }
				for (const opt of options) {
					if (opt && opt.id) {
						labels[opt.id] = opt.label || opt.id
					}
				}
				this.userLabels = labels
			}
		},

		/**
		 * The selected option(s) of a group or user picker.
		 *
		 * @spec openspec/specs/data-display/spec.md
		 * @param {object} field Field descriptor.
		 * @return {object|object[]|null}
		 */
		personSelected(field) {
			const toOption = (id) => {
				const label = this.personLabel(field, id)
				return { id, label, displayName: label }
			}
			const v = this.editData[field.key]
			if (this.isPersonMultiple(field)) {
				return (Array.isArray(v) ? v : [])
					.filter((id) => typeof id === 'string' && id !== '')
					.map(toOption)
			}
			return (typeof v === 'string' && v !== '') ? toOption(v) : null
		},

		/**
		 * Store a group or user choice as the id (or list of ids).
		 *
		 * @spec openspec/specs/data-display/spec.md
		 * @param {object} field Field descriptor.
		 * @param {object|object[]|null} selected The chosen option(s).
		 */
		onPersonChange(field, selected) {
			if (this.isPersonMultiple(field)) {
				const ids = (Array.isArray(selected) ? selected : [])
					.map((opt) => (opt && typeof opt === 'object' ? opt.id : opt))
					.filter((id) => typeof id === 'string' && id !== '')
				this.updateField(field.key, ids)
				return
			}
			if (selected && this.isUserPicker(field) && selected.id) {
				this.userLabels = { ...this.userLabels, [selected.id]: selected.label || selected.id }
			}
			this.updateField(field.key, selected && selected.id ? selected.id : null)
		},

		onSelectChange(field, option) {
			this.updateField(field.key, option ? option.id : null)
		},

		getMultiselectOptions(field) {
			// Check override enum first, then schema items.enum
			if (field.enum) {
				return field.enum.map((val) => this._normalizeOption(val, field.enumLabels))
			}
			const itemsEnum = field.items && field.items.enum
			if (itemsEnum) {
				return itemsEnum.map((val) => this._normalizeOption(val, field.enumLabels))
			}
			return []
		},

		getSelectedMultiselectOptions(field) {
			const val = this.editData[field.key]
			if (!Array.isArray(val)) {
				return []
			}
			// Map selected IDs to option objects with labels
			const options = this.getMultiselectOptions(field)
			return val.map((v) => options.find((opt) => opt.id === v) || { id: v, label: String(v) })
		},

		onMultiselectChange(field, selected) {
			const values = Array.isArray(selected)
				? selected.map((opt) => opt.id || opt)
				: []
			this.updateField(field.key, values)
		},
	},
}
</script>

<style scoped>
.cn-object-data-widget__image {
	max-width: 100%;
	max-height: 160px;
	border-radius: 8px;
	object-fit: cover;
}

/* Shimmering placeholder while a relation's display name resolves. */
.cn-object-data-widget__skeleton {
	display: inline-block;
	width: 90px;
	height: 1em;
	border-radius: 4px;
	background: linear-gradient(90deg, var(--color-background-dark) 25%, var(--color-background-hover) 50%, var(--color-background-dark) 75%);
	background-size: 200% 100%;
	animation: cn-odw-shimmer 1.2s ease-in-out infinite;
}

@keyframes cn-odw-shimmer {
	from { background-position: 200% 0; }
	to { background-position: -200% 0; }
}

@media (prefers-reduced-motion: reduce) {
	.cn-object-data-widget__skeleton { animation: none; }
}

.cn-object-data-widget__field-error,
.cn-object-data-widget__save-error {
	color: var(--color-error-text, var(--color-error));
	font-size: var(--font-size-small, 13px);
}

.cn-object-data-widget__save-error {
	margin: 8px 0 0;
}

.cn-object-data-widget__grid {
	display: grid;
	gap: calc(2 * var(--default-grid-baseline, 4px)) calc(4 * var(--default-grid-baseline, 4px));
}

.cn-object-data-widget__toggle {
	margin-top: 4px;
}

.cn-object-data-widget__cell {
	display: flex;
	flex-direction: column;
	gap: 2px;
	padding: calc(2 * var(--default-grid-baseline, 4px)) 0;
	border-bottom: 1px solid var(--color-border-dark);
	min-width: 0;
}

.cn-object-data-widget__label {
	font-size: 0.85em;
	color: var(--color-text-maxcontrast);
	font-weight: 500;
}

.cn-object-data-widget__value {
	font-size: 1em;
	color: var(--color-main-text);
	overflow-wrap: anywhere;
	position: relative;
	padding-right: 20px;
}

/* `overrides[key].tagPills`: the tags as pills with a remove button. */
.cn-object-data-widget__tags {
	display: inline-flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 6px;
}

.cn-object-data-widget__tag {
	display: inline-flex;
	align-items: center;
	gap: 2px;
	padding: 2px 4px 2px 10px;
	border-radius: var(--border-radius-pill, 12px);
	background: var(--color-primary-element-light);
	color: var(--color-primary-element-light-text, var(--color-main-text));
	font-size: 13px;
}

.cn-object-data-widget__tag-remove {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 20px;
	height: 20px;
	min-height: 0;
	margin: 0;
	padding: 0;
	border: 0;
	border-radius: 50%;
	background: transparent;
	color: inherit;
	cursor: pointer;
}

.cn-object-data-widget__tag-remove:hover,
.cn-object-data-widget__tag-remove:focus-visible {
	background: var(--color-background-hover);
}

/* `overrides[key].hint`: a muted line under the value ("Staat op de pdf"). */
.cn-object-data-widget__hint {
	display: block;
	margin-top: 6px;
	font-size: 13px;
	color: var(--color-text-maxcontrast);
}

/* `fieldLook: "input"` (board PqOfferte): each value is a 40px input box under
   its label; a click edits it in place as before. */
.cn-object-data-widget__grid--inputs .cn-object-data-widget__label {
	font-size: 13px;
	font-weight: 600;
}

.cn-object-data-widget__grid--inputs .cn-object-data-widget__value {
	display: flex;
	align-items: center;
	box-sizing: border-box;
	min-height: 40px;
	padding: 0 12px;
	border: 1px solid var(--color-border-maxcontrast);
	border-radius: var(--border-radius-element, 8px);
	background: var(--color-main-background);
	font-size: 15px;
}

/* The hover box bleeds 4px past the text on the top, bottom and start so the
   fill reads as a hit area rather than a highlight. Not on the end: the cell is
   the last column's full width, and 4px past it is 4px past the scroll region,
   which drew a horizontal scrollbar under every data widget in a tab (dossiq's
   case page, Data tab). The end padding drops by the same 4px so the text and
   the edit icon sit where they sat. */
.cn-object-data-widget__link {
	color: var(--color-primary-element);
	text-decoration: underline;
	overflow-wrap: anywhere;
}

.cn-object-data-widget__value--editable {
	cursor: pointer;
	border-radius: var(--border-radius);
	padding: 4px 20px 4px 4px;
	margin: -4px 0 -4px -4px;
}

.cn-object-data-widget__value--editable:hover {
	background: var(--color-background-dark);
}

.cn-object-data-widget__value--editable:focus-visible {
	outline: 2px solid var(--color-primary-element);
	outline-offset: 2px;
}

.cn-object-data-widget__value--empty {
	color: var(--color-text-maxcontrast);
	font-style: italic;
}

.cn-object-data-widget__edit-icon {
	position: absolute;
	right: 4px;
	top: 50%;
	transform: translateY(-50%);
	color: var(--color-text-maxcontrast);
	opacity: 0;
	transition: opacity 0.15s ease;
}

@media (prefers-reduced-motion: reduce) {
	.cn-object-data-widget__edit-icon { transition: none; }
}

.cn-object-data-widget__value--editable:hover .cn-object-data-widget__edit-icon,
.cn-object-data-widget__value--editable:focus-visible .cn-object-data-widget__edit-icon {
	opacity: 1;
}

.cn-object-data-widget__editor {
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.cn-object-data-widget__editor-actions {
	display: flex;
	gap: 2px;
	justify-content: flex-end;
}

.cn-object-data-widget__textarea {
	width: 100%;
	min-height: 80px;
	padding: 8px;
	border: 2px solid var(--color-border-dark);
	border-radius: var(--border-radius);
	background: var(--color-main-background);
	color: var(--color-main-text);
	font-family: inherit;
	font-size: inherit;
	resize: vertical;
}

.cn-object-data-widget__textarea:focus {
	border-color: var(--color-primary-element);
	outline: none;
}

.cn-object-data-widget__footnote {
	margin: calc(var(--default-grid-baseline, 4px) * 3) 0 0;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-object-data-widget__empty {
	color: var(--color-text-maxcontrast);
	font-style: italic;
	padding: calc(2 * var(--default-grid-baseline, 4px));
}

/* Compact inline table for array-of-objects values. Dense + unstyled-simple;
   fits the card and participates in the whole-row overflow handling. */
.cn-object-data-widget__mini-table-wrap {
	max-width: 100%;
}

.cn-object-data-widget__mini-table {
	width: 100%;
	border-collapse: collapse;
	font-size: 0.9em;
}

.cn-object-data-widget__mini-table th,
.cn-object-data-widget__mini-table td {
	text-align: start;
	padding: 2px 8px 2px 0;
	border-bottom: 1px solid var(--color-border);
	vertical-align: top;
	overflow-wrap: anywhere;
	/* The cells wrap whatever an ancestor says: a `nowrap` inherited from the
	   surface made a message and a timestamp column 766px wide in a 212px value
	   cell, and the card 8px wider than its cell (pipelinq's ticket page). */
	white-space: normal;
}

.cn-object-data-widget__mini-table th {
	color: var(--color-text-maxcontrast);
	font-weight: 500;
}

.cn-object-data-widget__more {
	margin-top: 2px;
	font-size: 0.85em;
	color: var(--color-text-maxcontrast);
}

/* Comma-less chip row for array-of-scalars values. */
.cn-object-data-widget__chips {
	display: flex;
	flex-wrap: wrap;
	gap: 4px;
}

.cn-object-data-widget__chip {
	padding: 1px 8px;
	border-radius: 12px;
	background: var(--color-background-dark);
	font-size: 0.9em;
}

/* Key: value definition list for a single plain-object value. */
.cn-object-data-widget__deflist {
	display: grid;
	grid-template-columns: auto 1fr;
	gap: 2px 8px;
	margin: 0;
}

.cn-object-data-widget__deflist dt {
	color: var(--color-text-maxcontrast);
	font-size: 0.9em;
}

.cn-object-data-widget__deflist dd {
	margin: 0;
	overflow-wrap: anywhere;
}

/* A long description keeps its own paragraphs. Set on an inline span with no
   surrounding template whitespace, so only the value's own line breaks show. */
.cn-object-data-widget__deflist-text {
	white-space: pre-wrap;
}

.cn-object-data-widget__deflist--nested {
	padding-inline-start: 8px;
	border-inline-start: 2px solid var(--color-border);
}

/* Responsive: collapse to single column on narrow widths */
@media (max-width: 600px) {
	.cn-object-data-widget__grid {
		grid-template-columns: 1fr !important;
	}

	.cn-object-data-widget__cell {
		grid-column: span 1 !important;
		grid-row: span 1 !important;
	}
}

.cn-object-data-widget__trend {
	margin-inline-start: 6px;
	color: var(--color-text-maxcontrast);
	font-weight: bold;
}
</style>
