<template>
	<CnDialog
		:look="look"
		:width="width"
		:defaultWidth="columns === 2 ? 'wizard' : 'form'"
		:eyebrow="eyebrow"
		:subtitle="subtitle"
		:name="resolvedTitle"
		:size="dialogSize"
		:noClose="loading || noClose"
		@closing="$emit('close')">
		<!-- Result phase -->
		<div v-if="result !== null"
			class="cn-form-dialog__result"
			data-testid="cn-modal"
			data-testid-modal="cn-form-dialog"
			data-testid-phase="result">
			<NcNoteCard v-if="result.success" type="success">
				{{ resolvedSuccessText }}
			</NcNoteCard>
			<NcNoteCard v-if="result.error" type="error">
				{{ result.error }}
			</NcNoteCard>
			<NcButton
				v-if="uploadFailedNames.length > 0 && Object.keys(heldFiles).length > 0"
				:disabled="loading"
				data-testid="cn-form-dialog-retry-uploads"
				@click="retryUploads">
				{{ t('nextcloud-vue', 'Retry') }}
			</NcButton>
		</div>
		<!-- Progress of a file uploading after the save. -->
		<p v-if="uploadProgress"
			class="cn-form-dialog__upload-progress"
			role="status"
			data-testid="cn-form-dialog-upload-progress">
			{{ t('nextcloud-vue', 'Uploading {file}', { file: uploadProgress.file }) }}
			<progress v-if="uploadProgress.total > 0" :max="uploadProgress.total" :value="uploadProgress.loaded" />
		</p>

		<!-- Form phase -->
		<div v-else
			class="cn-form-dialog__form"
			:class="{ 'cn-form-dialog__form--two-column': columns === 2 }"
			data-testid="cn-modal"
			data-testid-modal="cn-form-dialog"
			data-testid-phase="form">
			<!-- The draft this form was left in. OFFERED, never applied: a form
			     that fills itself is indistinguishable from one the server
			     prefilled, and somebody submits last week's answers. -->
			<NcNoteCard
				v-if="draftOffer !== null || servedDraftOffer !== null"
				type="info"
				data-testid="cn-form-dialog-draft-offer">
				{{ t('nextcloud-vue', 'You have unsaved changes from an earlier visit.') }}
				<div class="cn-form-dialog__draft-actions">
					<NcButton data-testid="cn-form-dialog-draft-restore" @click="restoreDraft">
						{{ t('nextcloud-vue', 'Restore') }}
					</NcButton>
					<NcButton data-testid="cn-form-dialog-draft-discard" @click="discardDraft">
						{{ t('nextcloud-vue', 'Discard') }}
					</NcButton>
				</div>
			</NcNoteCard>

			<!-- `templateSource`: a create form can start from a saved record template. -->
			<div v-if="isCreateMode && recordTemplates.length > 0" class="cn-form-dialog__templates" data-testid="cn-form-dialog-templates">
				<NcSelect
					:inputLabel="t('nextcloud-vue', 'Start from a template')"
					:options="recordTemplates"
					:modelValue="appliedTemplate"
					label="name"
					:clearable="false"
					@update:modelValue="applyRecordTemplate" />
				<p v-if="templateDropped.length > 0" class="cn-form-dialog__templates-note" data-testid="cn-form-dialog-template-dropped">
					{{ t('nextcloud-vue', 'Not taken from the template, the form no longer has them: {fields}', { fields: templateDropped.join(', ') }) }}
				</p>
			</div>

			<!-- Form-level error (e.g. server validation) — keeps the form visible so the user can fix the data -->
			<NcNoteCard v-if="formError" type="error" data-testid="cn-form-dialog-error">
				{{ formError }}
			</NcNoteCard>

			<!-- @slot form Replace the entire auto-generated form. -->
			<!-- @binding {object[]} fields The resolved, visible field definitions. -->
			<!-- @binding {object} form-data The live form values, keyed by field. -->
			<!-- @binding {object} errors The current validation errors, keyed by field. -->
			<!-- @binding {Function} update-field Write one field: `updateField(key, value)`. -->
			<slot
				v-if="$slots.form"
				name="form"
				:fields="resolvedFields"
				:formData="formData"
				:errors="errors"
				:updateField="updateField" />

			<!-- Auto-generated form -->
			<template v-else>
				<!-- @slot before-fields Content above the first auto-generated field. Use it for introductory text or an input the schema does not describe. -->
				<slot name="before-fields" />

				<!-- `data-cn-field` is the only per-field identity this form
				     exposes to a test. Without it an assertion about a field can
				     only match on the label TEXT — which is the thing under test
				     the moment labels are translated, so the assertion passes by
				     construction in whichever language it was written in. -->
				<template v-for="field in visibleFields" :key="field.key">
					<!-- A field whose `section` differs from the one before it opens a
					     new group under that heading, across both columns. -->
					<h3
						v-if="sectionStarts[field.key]"
						class="cn-form-dialog__section"
						data-testid="cn-form-dialog-section">
						<!-- A foldable section (`sectionCollapsed` on one of its fields)
						     opens and closes from its heading. -->
						<button
							v-if="foldableSections.includes(field.section)"
							type="button"
							class="cn-form-dialog__section-toggle"
							:aria-expanded="foldedSections.includes(field.section) ? 'false' : 'true'"
							data-testid="cn-form-dialog-section-toggle"
							@click="toggleSection(field.section)">
							{{ sectionStarts[field.key] }}
						</button>
						<template v-else>
							{{ sectionStarts[field.key] }}
						</template>
					</h3>
					<!-- A section the chosen record opens (`x-openregister-extends-form`
					     `section.note`) says where its fields come from. -->
					<p
						v-if="sectionStarts[field.key] && field.sectionNote"
						class="cn-form-dialog__section-note"
						data-testid="cn-form-dialog-section-note">
						{{ typeof cnTranslate === 'function' ? cnTranslate(field.sectionNote) : field.sectionNote }}
					</p>
					<div
						v-if="!isInFoldedSection(field)"
						:data-cn-field="field.key"
						class="cn-form-dialog__field"
						:class="{
							'cn-form-dialog__field--wide': fieldSpansBothColumns(field),
							'cn-form-field--half': isBoardLook && field.width === 'half',
							'cn-form-field--invalid': isBoardLook && !!errors[field.key],
						}">
						<!-- Board look: the label sits above the control, the error between
						     them; the control and the hint keep their place below. -->
						<CnFormField
							v-if="showsOuterLabel(field)"
							:controlId="'cn-form-' + field.key"
							:text="field.label"
							:optional="!field.required"
							:optionalLabel="optionalLabel"
							:error="errors[field.key] || ''"
							:errorId="errorIdFor(field)" />
						<!-- @slot field-{key} Replace one auto-generated field with your own control. -->
						<!-- @binding {object} field The field definition. -->
						<!-- @binding {*} value The field's current value. -->
						<!-- @binding {string} error The field's validation error, if any. -->
						<!-- @binding {Function} update-field Write the value: `updateField(key, value)`. -->
						<slot
							v-if="$slots['field-' + field.key]"
							:name="'field-' + field.key"
							:field="field"
							:value="formData[field.key]"
							:error="errors[field.key]"
							:updateField="updateField" />

						<!-- A `widget` naming a registered component (v2 registry or
						     customComponents) mounts that component as the control.
						     It gets `value`/`modelValue`, `field`, `formData`, `error`
						     and `disabled`, and writes back with `input` or
						     `update:modelValue`; `set-field` ({ key, value }) writes
						     another answer the value goes with. -->
						<component
							:is="resolveFieldComponent(field)"
							v-else-if="resolveFieldComponent(field)"
							:value="formData[field.key]"
							:modelValue="formData[field.key]"
							:field="field"
							:formData="formData"
							:error="errors[field.key] || ''"
							:disabled="!!field.readOnly"
							@input="value => updateField(field.key, value)"
							@update:modelValue="value => updateField(field.key, value)"
							@setField="payload => setFieldFromWidget(payload)" />

						<!-- referenceType (AD-18): render the integration's
						     single-entity widget instead of a plain input. -->
						<component
							:is="resolveReferenceWidget(field)"
							v-else-if="resolveReferenceWidget(field)"
							v-bind="referenceWidgetProps(field)"
							@input="value => updateField(field.key, value)" />

						<!-- referenceSemanticType (ADR-048): a field that declares a
						     canonical semantic-type URI whose provider schema is NOT
						     installed renders DISABLED with a mouse-over tooltip. When
						     a provider IS installed the field is transformed upstream
						     (applySemanticResolution → a `$ref` reference) so it flows
						     through the normal select branch below; only the
						     unresolved/loading case lands here. -->
						<div
							v-else-if="field.referenceSemanticType && field.widget !== 'party' && !isSemanticResolved(field)"
							class="cn-form-dialog__semantic-unresolved"
							:title="semanticUnavailableText(field)">
							<NcTextField
								:id="fieldControlId(field)"
								:label="fieldLabelText(field)"
								:labelOutside="isBoardLook"
								v-bind="fieldAria(field)"
								:modelValue="formData[field.key] != null ? String(formData[field.key]) : ''"
								:helperText="isSemanticLoading(field) ? '' : semanticUnavailableText(field)"
								:disabled="true"
								:loading="isSemanticLoading(field)"
								:placeholder="field.description" />
						</div>

						<!-- A choice whose options could not be loaded (a concept scheme,
						     or an `optionsFrom` source that failed or gave none): a plain
						     text input, with a line saying so. -->
						<div
							v-else-if="(field.codeList && codedFailed[field.key]) || (field.optionsFrom && sourcedFailed[field.key])"
							class="cn-form-dialog__coded-fallback">
							<NcTextField
								:id="fieldControlId(field)"
								:label="fieldLabelText(field)"
								:labelOutside="isBoardLook"
								v-bind="fieldAria(field)"
								:modelValue="codedFallbackText(field)"
								:disabled="field.readOnly"
								:helperText="codedFallbackHint(field)"
								@update:modelValue="onCodedFallbackInput(field, $event)" />
						</div>

						<!-- Auto-generated field -->
						<template v-else>
							<!-- A party (widget: 'party'): CnPartyPicker over the field's
							     `sources`; the form stores the chosen row's id only. -->
							<div v-if="field.widget === 'party'" class="cn-form-dialog__party-wrapper">
								<CnPartyPicker
									:inputId="'cn-form-' + field.key"
									:modelValue="formData[field.key] != null ? formData[field.key] : null"
									:sources="field.sources || []"
									:kindSwitch="field.kindSwitch || null"
									:inputLabel="fieldLabelText(field)"
									:labelOutside="true"
									:placeholder="field.placeholder || ''"
									:clearable="!field.required"
									:disabled="!!field.readOnly"
									:data-testid="field.testid || undefined"
									@update:modelValue="value => updateField(field.key, value)"
									@select="choice => onPartySelect(field, choice)" />
								<CnFieldHelper
									:id="helpId(field)"
									:text="field.description"
									:more="field.descriptionLong"
									:help="field.help"
									:label="field.label"
									:error="helperError(field)" />
							</div>

							<!-- A scoped object pick (widget: 'resource'): CnResourceSelect
							     over `field.resource` ({ register, schema, labelField,
							     scope }), its scope value token-resolved against the page's
							     object (`@object.<field>`). -->
							<div v-else-if="field.widget === 'resource' && field.resource" class="cn-form-dialog__select-wrapper">
								<CnResourceSelect
									:inputId="'cn-form-' + field.key"
									:inputLabel="fieldLabelText(field)"
									:labelOutside="isBoardLook"
									:register="String(field.resource.register || '')"
									:schema="String(field.resource.schema || '')"
									:labelField="field.resource.labelField || 'name'"
									:scope="resourceScope(field)"
									:failedText="field.resource.failedText ? cnTranslate(field.resource.failedText) : ''"
									:allowCreate="false"
									:preload="true"
									:placeholder="field.placeholder || ''"
									:modelValue="formData[field.key] != null ? String(formData[field.key]) : ''"
									:clearable="!field.required"
									:disabled="!!field.readOnly"
									@update:modelValue="value => updateField(field.key, value || null)" />
								<CnFieldHelper
									:id="helpId(field)"
									:text="field.description"
									:more="field.descriptionLong"
									:help="field.help"
									:label="field.label"
									:error="helperError(field)" />
							</div>

							<!-- Text / Email / URL. The helper line lives outside the
							     input (rather than on `helper-text`) so an over-long
							     description can hang its info popover off it. -->
							<template v-else-if="field.widget === 'text' || field.widget === 'email' || field.widget === 'url'">
								<NcTextField
									:id="fieldControlId(field)"
									:label="fieldLabelText(field)"
									:labelOutside="isBoardLook"
									v-bind="fieldAria(field)"
									:modelValue="formData[field.key] != null ? String(formData[field.key]) : ''"
									:error="!!errors[field.key]"
									:type="field.widget === 'email' ? 'email' : field.widget === 'url' ? 'url' : 'text'"
									:disabled="field.readOnly"
									:placeholder="fieldPlaceholder(field)"
									@update:modelValue="value => updateField(field.key, value)" />
								<CnFieldHelper
									:id="helpId(field)"
									:text="field.description"
									:more="field.descriptionLong"
									:help="field.help"
									:label="field.label"
									:error="helperError(field)" />
							</template>

							<!-- Number -->
							<template v-else-if="field.widget === 'number'">
								<NcTextField
									:id="fieldControlId(field)"
									:label="fieldLabelText(field)"
									:labelOutside="isBoardLook"
									v-bind="fieldAria(field)"
									:modelValue="formData[field.key] != null ? String(formData[field.key]) : ''"
									:error="!!errors[field.key]"
									type="number"
									:disabled="field.readOnly"
									:placeholder="fieldPlaceholder(field)"
									@update:modelValue="value => updateField(field.key, value !== '' ? Number(value) : null)" />
								<CnFieldHelper
									:id="helpId(field)"
									:text="field.description"
									:more="field.descriptionLong"
									:help="field.help"
									:label="field.label"
									:error="helperError(field)" />
							</template>

							<!-- Textarea -->
							<!-- A list of strings, one per line (widget: 'lines'): lines are
							     trimmed and empty ones dropped. -->
							<div v-else-if="field.widget === 'lines'" class="cn-form-dialog__textarea-wrapper">
								<label v-if="!showsOuterLabel(field)" :for="'cn-form-' + field.key" class="cn-form-dialog__label">
									{{ field.label }}{{ requiredSuffix(field) }}
								</label>
								<textarea
									:id="'cn-form-' + field.key"
									class="cn-form-dialog__textarea"
									v-bind="fieldAria(field)"
									:value="Array.isArray(formData[field.key]) ? formData[field.key].join('\n') : ''"
									:disabled="field.readOnly"
									:placeholder="t('nextcloud-vue', 'One per line')"
									:data-testid="'cn-form-lines-' + field.key"
									rows="5"
									@change="updateField(field.key, linesOf($event.target.value))" />
								<CnFieldHelper
									:id="helpId(field)"
									:text="field.description"
									:more="field.descriptionLong"
									:help="field.help"
									:label="field.label"
									:error="helperError(field)" />
							</div>

							<div v-else-if="field.widget === 'textarea'" class="cn-form-dialog__textarea-wrapper">
								<label v-if="!showsOuterLabel(field)" :for="'cn-form-' + field.key" class="cn-form-dialog__label">
									{{ field.label }}{{ requiredSuffix(field) }}
								</label>
								<textarea
									:id="'cn-form-' + field.key"
									class="cn-form-dialog__textarea"
									v-bind="fieldAria(field)"
									:value="formData[field.key] || ''"
									:disabled="field.readOnly"
									:placeholder="fieldPlaceholder(field)"
									:rows="textareaRows(field)"
									:style="textareaRowsStyle(field)"
									@input="updateField(field.key, $event.target.value)" />
								<CnFieldHelper
									:id="helpId(field)"
									:text="field.description"
									:more="field.descriptionLong"
									:help="field.help"
									:label="field.label"
									:error="helperError(field)" />
							</div>

							<!-- Object reference with inline create (`x-allow-create`):
							     a select-OR-create picker over the referenced schema.
							     Checked before the plain select branch so create-enabled
							     references get CnResourceSelect; plain references keep the
							     read-only NcSelect below. -->
							<div
								v-else-if="(isReferenceField(field) || isReferenceArrayField(field)) && field.allowCreate"
								class="cn-form-dialog__select-wrapper">
								<CnResourceSelect
									:inputId="'cn-form-' + field.key"
									:inputLabel="fieldLabelText(field)"
									:labelOutside="isBoardLook"
									:register="referenceRegister(field)"
									:schema="String(field.reference.schema)"
									:labelField="referenceLabelField(field)"
									:multiple="!!field.reference.multiple"
									:modelValue="referenceModelValue(field)"
									:clearable="!field.required || !!field.reference.multiple"
									:disabled="field.readOnly"
									:preload="true"
									:filters="pickerFilters(field)"
									:createHandler="term => openNestedCreate(field, term)"
									@update:modelValue="value => onReferenceSelected(field, value)"
									@create="obj => onReferenceCreated(field, obj)" />
								<CnFieldHelper
									:id="helpId(field)"
									:text="field.description"
									:more="field.descriptionLong"
									:help="field.help"
									:label="field.label"
									:error="helperError(field)" />
							</div>

							<!-- Enum toggle (`widget: "switch"` on a 2-value enum):
							     renders a switch mapping off→enum[0], on→last enum value. -->
							<!-- An optional object (widget: 'object-switch'): on fills it with
							     `defaults`, off writes null. Its keys are fields at dotted paths. -->
							<div v-else-if="field.widget === 'object-switch'" class="cn-form-dialog__switch-wrapper">
								<NcCheckboxRadioSwitch
									:modelValue="isObjectOn(field)"
									:disabled="field.readOnly"
									type="switch"
									:data-testid="'cn-form-object-switch-' + field.key"
									@update:modelValue="value => setObjectOn(field, value)">
									{{ field.label }}
								</NcCheckboxRadioSwitch>
								<CnFieldHelper
									:id="helpId(field)"
									:text="field.description"
									:more="field.descriptionLong"
									:help="field.help"
									:label="field.label" />
							</div>

							<div v-else-if="field.widget === 'switch'" class="cn-form-dialog__switch-wrapper">
								<NcCheckboxRadioSwitch
									:modelValue="isSwitchOn(field)"
									:disabled="field.readOnly"
									type="switch"
									@update:modelValue="value => updateField(field.key, switchValueFor(field, value))">
									{{ field.label }}{{ requiredSuffix(field) }}
								</NcCheckboxRadioSwitch>
								<CnFieldHelper
									:id="helpId(field)"
									:text="field.description"
									:more="field.descriptionLong"
									:help="field.help"
									:label="field.label"
									:error="helperError(field)" />
							</div>

							<!-- Select (enum / $ref object reference / single Nextcloud user, supports async function).
							     A single Nextcloud-user field (`widget: "user"`) renders here too:
							     `:user-select="isUserField(field)"` flips this NcSelect into NC's native
							     user picker, and the async load/search/select machinery (getEffective*,
							     onAsyncSearch) resolves real users — mirroring how `user-multiselect`
							     shares the multiselect branch below. -->
							<div v-else-if="field.widget === 'select' || field.widget === 'user' || field.widget === 'group'" class="cn-form-dialog__select-wrapper">
								<!-- A `widget: "user"` field renders NcSelectUsers, everything
								     else NcSelect. It used to be one NcSelect with
								     `:user-select="isUserField(field)"`, and @nextcloud/vue 9
								     REMOVED that prop, so a user field had silently become a
								     plain select. NcSelectUsers wraps NcSelect and merges the
								     rest of these bindings through, so the async load, search
								     and select machinery is unchanged either way. -->
								<!-- `look: "search"` (a `fieldOverrides` key): a search field
								     with rows of icon or initials, name, a secondary line from
								     `optionSecondary` and a check on the chosen one
								     (DqOverdragen "Nieuw team"). -->
								<CnSearchSelect
									v-if="field.look === 'search' && !isUserField(field)"
									:inputId="'cn-form-' + field.key"
									:inputLabel="fieldLabelText(field)"
									:labelOutside="isBoardLook"
									:options="searchSelectOptions(field)"
									:modelValue="getEffectiveSelectedOption(field)"
									:clearable="!field.required"
									:disabled="field.readOnly"
									:loading="isFieldLoading(field)"
									:filterable="!isAsyncEnum(field)"
									@update:modelValue="onSearchSelectChange(field, $event)"
									@search="isAsyncEnum(field) ? onAsyncSearch(field, $event) : undefined" />
								<component
									:is="isUserField(field) ? 'NcSelectUsers' : 'NcSelect'"
									v-else
									v-cn-select-aria="fieldAria(field)"
									:inputId="'cn-form-' + field.key"
									:inputLabel="fieldLabelText(field)"
									:labelOutside="isBoardLook"
									:options="getEffectiveOptions(field)"
									:modelValue="getEffectiveSelectedOption(field)"
									:clearable="!field.required"
									:disabled="field.readOnly"
									:loading="isFieldLoading(field)"
									:filterable="!isAsyncEnum(field)"
									@update:modelValue="onEffectiveSelectChange(field, $event)"
									@search="isAsyncEnum(field) ? onAsyncSearch(field, $event) : undefined">
									<template
										v-if="$slots['field-' + field.key + '-option']"
										#option="optionProps">
										<!-- @slot field-{key}-option Render one dropdown option for a select, multiselect or tags field. -->
										<!-- @binding {object} option The option being rendered (`{ id, label }`). -->
										<slot :name="'field-' + field.key + '-option'" v-bind="optionProps" />
									</template>
									<!-- NcSelect's own option splits a label in two spans
									     (NcEllipsisedOption, keeping its last characters
									     visible), and in a narrow dropdown the halves broke
									     onto two lines mid-word: "Agricu lture". A plain
									     label wraps at spaces only. NcSelectUsers keeps its
									     avatar rendering. -->
									<template
										v-else-if="!isUserField(field)"
										#option="optionProps">
										<span class="cn-form-dialog__option">
											<!-- `optionSwatches` / `optionIcons`: a colour or an icon per
											     value; a grouped source names the option's group. -->
											<span
												v-if="optionSwatch(field, optionProps)"
												class="cn-form-dialog__option-swatch"
												:style="{ background: optionSwatch(field, optionProps) }"
												aria-hidden="true" />
											<CnIcon v-else-if="optionIcon(field, optionProps)"
												class="cn-form-dialog__option-icon"
												:name="optionIcon(field, optionProps)"
												:size="16" />
											<span v-if="optionProps.group" class="cn-form-dialog__option-group">{{ optionProps.group }} ·</span>
											{{ optionText(optionProps) }}
										</span>
									</template>
									<template
										v-if="$slots['field-' + field.key + '-selected-option']"
										#selected-option="optionProps">
										<!-- @slot field-{key}-selected-option Render the chosen option of a select, multiselect or tags field. -->
										<!-- @binding {object} option The selected option (`{ id, label }`). -->
										<slot :name="'field-' + field.key + '-selected-option'" v-bind="optionProps" />
									</template>
									<template
										v-else-if="!isUserField(field) && (field.optionSwatches || field.optionIcons)"
										#selected-option="optionProps">
										<span class="cn-form-dialog__option">
											<span
												v-if="optionSwatch(field, optionProps)"
												class="cn-form-dialog__option-swatch"
												:style="{ background: optionSwatch(field, optionProps) }"
												aria-hidden="true" />
											<CnIcon v-else-if="optionIcon(field, optionProps)"
												class="cn-form-dialog__option-icon"
												:name="optionIcon(field, optionProps)"
												:size="16" />
											{{ optionText(optionProps) }}
										</span>
									</template>
								</component>
								<CnFieldHelper
									:id="helpId(field)"
									:text="field.description"
									:more="field.descriptionLong"
									:help="field.help"
									:label="field.label"
									:error="helperError(field)" />
							</div>

							<!-- Multiselect (array enum items / $ref array / Nextcloud users, supports async function) -->
							<div v-else-if="field.widget === 'multiselect' || field.widget === 'user-multiselect' || field.widget === 'group-multiselect'" class="cn-form-dialog__select-wrapper">
								<NcSelect
									v-cn-select-aria="fieldAria(field)"
									:inputId="'cn-form-' + field.key"
									:inputLabel="fieldLabelText(field)"
									:labelOutside="isBoardLook"
									:options="getEffectiveArrayOptions(field)"
									:modelValue="getEffectiveSelectedArrayOptions(field)"
									:multiple="true"
									:keepOpen="true"
									:clearable="true"
									:disabled="field.readOnly"
									:loading="isFieldLoading(field)"
									:filterable="!isAsyncItemsEnum(field)"
									@update:modelValue="onEffectiveMultiSelectChange(field, $event)"
									@search="isAsyncItemsEnum(field) ? onAsyncSearch(field, $event) : undefined">
									<template
										v-if="$slots['field-' + field.key + '-option']"
										#option="optionProps">
										<slot :name="'field-' + field.key + '-option'" v-bind="optionProps" />
									</template>
									<template v-else #option="optionProps">
										<span class="cn-form-dialog__option">{{ optionText(optionProps) }}</span>
									</template>
									<template
										v-if="$slots['field-' + field.key + '-selected-option']"
										#selected-option="optionProps">
										<slot :name="'field-' + field.key + '-selected-option'" v-bind="optionProps" />
									</template>
									<template v-else #selected-option="optionProps">
										<span class="cn-form-dialog__option cn-form-dialog__option--chip" :title="optionText(optionProps)">{{ optionText(optionProps) }}</span>
									</template>
								</NcSelect>
								<CnFieldHelper
									:id="helpId(field)"
									:text="field.description"
									:more="field.descriptionLong"
									:help="field.help"
									:label="field.label"
									:error="helperError(field)" />
							</div>

							<!-- Tags (array, freeform, supports async suggestions) -->
							<div v-else-if="field.widget === 'tags'" class="cn-form-dialog__select-wrapper">
								<!-- TODO: restore `:options` to `asyncState[field.key]?.options` once on Vue 3 (buble doesn't support optional chaining) -->
								<NcSelect
									v-cn-select-aria="fieldAria(field)"
									:inputId="'cn-form-' + field.key"
									:inputLabel="fieldLabelText(field)"
									:labelOutside="isBoardLook"
									:modelValue="formData[field.key] || []"
									:options="isFieldAsync(field) ? ((asyncState[field.key] && asyncState[field.key].options) || []) : []"
									:multiple="true"
									:keepOpen="true"
									:taggable="true"
									:clearable="true"
									:disabled="field.readOnly"
									:loading="isFieldLoading(field)"
									:filterable="!isFieldAsync(field)"
									@update:modelValue="updateField(field.key, $event)"
									@search="isFieldAsync(field) ? onAsyncSearch(field, $event) : undefined">
									<template
										v-if="$slots['field-' + field.key + '-option']"
										#option="optionProps">
										<slot :name="'field-' + field.key + '-option'" v-bind="optionProps" />
									</template>
									<template v-else #option="optionProps">
										<span class="cn-form-dialog__option">{{ optionText(optionProps) }}</span>
									</template>
									<template
										v-if="$slots['field-' + field.key + '-selected-option']"
										#selected-option="optionProps">
										<slot :name="'field-' + field.key + '-selected-option'" v-bind="optionProps" />
									</template>
									<template v-else #selected-option="optionProps">
										<span class="cn-form-dialog__option cn-form-dialog__option--chip" :title="optionText(optionProps)">{{ optionText(optionProps) }}</span>
									</template>
								</NcSelect>
								<CnFieldHelper
									:id="helpId(field)"
									:text="field.description"
									:more="field.descriptionLong"
									:help="field.help"
									:label="field.label"
									:error="helperError(field)" />
							</div>

							<!-- Checkbox / Switch (boolean) -->
							<div v-else-if="field.widget === 'checkbox'" class="cn-form-dialog__switch-wrapper">
								<NcCheckboxRadioSwitch
									:modelValue="!!formData[field.key]"
									:disabled="field.readOnly"
									type="switch"
									@update:modelValue="value => updateField(field.key, value)">
									{{ field.label }}{{ requiredSuffix(field) }}
								</NcCheckboxRadioSwitch>
								<CnFieldHelper
									:id="helpId(field)"
									:text="field.description"
									:more="field.descriptionLong"
									:help="field.help"
									:label="field.label"
									:error="helperError(field)" />
							</div>

							<!-- Date / Datetime (NcTextField's type validator rejects
							     'date'/'datetime-local', so use NcDateTimePickerNative) -->
							<div
								v-else-if="field.widget === 'date' || field.widget === 'datetime'"
								class="cn-form-dialog__select-wrapper">
								<label v-if="!showsOuterLabel(field)" :for="'cn-form-' + field.key" class="cn-form-dialog__label">
									{{ field.label }}{{ requiredSuffix(field) }}
								</label>
								<NcDateTimePickerNative
									:id="'cn-form-' + field.key"
									:type="field.widget === 'datetime' ? 'datetime-local' : 'date'"
									:label="announcedLabel(field)"
									:hideLabel="true"
									:required="!!field.required"
									:modelValue="dateValueFor(field)"
									:disabled="field.readOnly"
									@update:modelValue="date => onDateFieldInput(field, date)" />
								<CnFieldHelper
									:id="helpId(field)"
									:text="field.description"
									:more="field.descriptionLong"
									:help="field.help"
									:label="field.label"
									:error="helperError(field)" />
							</div>

							<!-- JSON (type: 'object'|'array'|... with widget: 'json'): parses on input, stores parsed value in formData -->
							<div v-else-if="field.widget === 'json'" class="cn-form-dialog__json-wrapper">
								<label v-if="!showsOuterLabel(field)" :for="'cn-form-' + field.key" class="cn-form-dialog__label">
									{{ field.label }}{{ requiredSuffix(field) }}
								</label>
								<CnJsonViewer
									:value="jsonStringFor(field)"
									language="json"
									:readOnly="field.readOnly"
									:errorText="jsonErrors[field.key] || ''"
									@update:value="value => onJsonFieldInput(field, value)" />
								<CnFieldHelper
									:id="helpId(field)"
									:text="field.description"
									:more="field.descriptionLong"
									:help="field.help"
									:label="field.label"
									:error="helperError(field)" />
							</div>

							<!-- Code (freeform editor, stored as raw string; optional `field.language` chooses highlighting) -->
							<div v-else-if="field.widget === 'code'" class="cn-form-dialog__json-wrapper">
								<label v-if="!showsOuterLabel(field)" :for="'cn-form-' + field.key" class="cn-form-dialog__label">
									{{ field.label }}{{ requiredSuffix(field) }}
								</label>
								<CnJsonViewer
									:value="formData[field.key] != null ? String(formData[field.key]) : ''"
									:language="field.language || 'auto'"
									:readOnly="field.readOnly"
									@update:value="value => updateField(field.key, value)" />
								<CnFieldHelper
									:id="helpId(field)"
									:text="field.description"
									:more="field.descriptionLong"
									:help="field.help"
									:label="field.label"
									:error="helperError(field)" />
							</div>

							<!-- File (widget: 'file'): one file or several, small ones inline, big ones uploaded after save, optional camera. -->
							<div v-else-if="field.widget === 'file'" class="cn-form-dialog__file-wrapper">
								<CnFileField
									:modelValue="formData[field.key]"
									:label="fieldLabelText(field)"
									:accept="field.file ? field.file.accept : ''"
									:multiple="!!(field.file && field.file.multiple)"
									:capture="field.file ? field.file.capture : ''"
									v-bind="fileLimits(field)"
									:disabled="field.readOnly"
									:helperText="errors[field.key] || ''"
									@update:modelValue="value => updateField(field.key, value)" />
								<CnFieldHelper
									:text="field.description"
									:more="field.descriptionLong"
									:help="field.help"
									:label="field.label" />
							</div>

							<!-- Duration (widget: 'duration'): number + unit over an ISO 8601 string. -->
							<div v-else-if="field.widget === 'duration'" class="cn-form-dialog__duration-wrapper">
								<CnDurationField
									:modelValue="formData[field.key] != null ? String(formData[field.key]) : null"
									:inputLabel="fieldLabelText(field)"
									:disabled="field.readOnly"
									:error="!!errors[field.key]"
									:timer="field.timer === true"
									:autoStart="field.autoStart === true"
									:norm="field.norm || null"
									:normLabel="field.normLabel || ''"
									@update:modelValue="value => updateField(field.key, value)" />
								<CnFieldHelper
									:id="helpId(field)"
									:text="field.description"
									:more="field.descriptionLong"
									:help="field.help"
									:label="field.label"
									:error="helperError(field)" />
							</div>

							<!-- Child records (widget: 'child-records'): another schema's records as an editable table, saved after the parent. -->
							<div v-else-if="field.widget === 'child-records' && field.childRecords" class="cn-form-dialog__child-records-wrapper">
								<CnChildRecordsField
									:modelValue="Array.isArray(formData[field.key]) ? formData[field.key] : []"
									:config="field.childRecords"
									:register="register"
									:parentId="itemId"
									:inputLabel="fieldLabelText(field)"
									:disabled="field.readOnly"
									:error="errors[field.key] || ''"
									@update:modelValue="value => updateField(field.key, value)"
									@loaded="rows => { childOriginals[field.key] = rows }"
									@validity="problems => { childProblems[field.key] = problems }" />
								<CnFieldHelper
									:text="field.description"
									:more="field.descriptionLong"
									:help="field.help"
									:label="field.label" />
							</div>

							<!-- Sub-objects (widget: 'sub-objects'): an array of objects as an editable table. -->
							<div v-else-if="field.widget === 'sub-objects' && field.items" class="cn-form-dialog__sub-objects-wrapper">
								<CnSubObjectsField
									:modelValue="Array.isArray(formData[field.key]) ? formData[field.key] : []"
									:items="field.items"
									:inputLabel="fieldLabelText(field)"
									:disabled="field.readOnly"
									:error="errors[field.key] || ''"
									:fieldOverrides="field.itemOverrides || {}"
									:newItem="field.newItem || null"
									:itemLabel="field.itemLabel ? cnTranslate(field.itemLabel) : ''"
									:emptyText="field.emptyText ? cnTranslate(field.emptyText) : ''"
									:addLabel="field.addLabel ? cnTranslate(field.addLabel) : undefined"
									@update:modelValue="value => updateField(field.key, value)" />
								<CnFieldHelper
									:text="field.description"
									:more="field.descriptionLong"
									:help="field.help"
									:label="field.label" />
							</div>

							<!-- Registry type-ahead (widget: 'property-source'): CnPropertySourceField;
							     a pick can fill empty sibling fields from config.fill. -->
							<div v-else-if="field.widget === 'property-source' && field.propertySource" class="cn-form-dialog__property-source-wrapper">
								<CnPropertySourceField
									:provider="field.propertySource.provider"
									:mode="field.propertySource.mode"
									:inputId="'cn-form-' + field.key"
									:inputLabel="fieldLabelText(field)"
									:modelValue="formData[field.key] != null ? String(formData[field.key]) : ''"
									:disabled="field.readOnly"
									:error="!!errors[field.key]"
									@update:modelValue="value => updateField(field.key, value)"
									@resolved="payload => onPropertySourceResolved(field, payload)" />
								<CnFieldHelper
									:id="helpId(field)"
									:text="field.description"
									:more="field.descriptionLong"
									:help="field.help"
									:label="field.label"
									:error="helperError(field)" />
							</div>

							<!-- Condition group (widget: 'conditionGroup'): CnConditionGroupEditor over the
							     field's `conditionGroup` config; the value is the group tree. -->
							<div v-else-if="field.widget === 'conditionGroup'" class="cn-form-dialog__condition-group-wrapper">
								<label v-if="!showsOuterLabel(field)" :for="'cn-form-' + field.key" class="cn-form-dialog__label">
									{{ field.label }}{{ requiredSuffix(field) }}
								</label>
								<CnConditionGroupEditor
									:id="'cn-form-' + field.key"
									:value="conditionGroupValue(field)"
									:fields="conditionGroupFields(field)"
									:operators="conditionGroupOperators(field)"
									:maxDepth="conditionGroupMaxDepth(field)"
									:errors="conditionGroupErrors(field)"
									:emptyText="(field.conditionGroup && field.conditionGroup.emptyText) || ''"
									@input="value => updateField(field.key, value)" />
								<CnFieldHelper
									:id="helpId(field)"
									:text="field.description"
									:more="field.descriptionLong"
									:help="field.help"
									:label="field.label"
									:error="helperError(field)" />
							</div>

							<!-- Icon (widget: 'icon'): renders CnIconBrowser, forwarding the field's icon config.
							     `searchable` is gone — the browser always searches. -->
							<div v-else-if="field.widget === 'icon'" class="cn-form-dialog__icon-wrapper">
								<label v-if="!showsOuterLabel(field)" :for="'cn-form-' + field.key" class="cn-form-dialog__label">
									{{ field.label }}{{ requiredSuffix(field) }}
								</label>
								<CnIconBrowser
									:value="formData[field.key] != null ? String(formData[field.key]) : null"
									:sources="field.iconSources || ['mdi']"
									:catalogues="field.catalogues || {}"
									:allowCustomSvg="!!field.allowCustomSvg"
									:clearable="!field.required"
									@input="value => updateField(field.key, value)" />
								<CnFieldHelper
									:id="helpId(field)"
									:text="field.description"
									:more="field.descriptionLong"
									:help="field.help"
									:label="field.label"
									:error="helperError(field)" />
							</div>

							<!-- Fallback: text input -->
							<template v-else>
								<NcTextField
									:id="fieldControlId(field)"
									:label="fieldLabelText(field)"
									:labelOutside="isBoardLook"
									v-bind="fieldAria(field)"
									:modelValue="formData[field.key] != null ? String(formData[field.key]) : ''"
									:error="!!errors[field.key]"
									:disabled="field.readOnly"
									:placeholder="fieldPlaceholder(field)"
									@update:modelValue="value => updateField(field.key, value)" />
								<CnFieldHelper
									:id="helpId(field)"
									:text="field.description"
									:more="field.descriptionLong"
									:help="field.help"
									:label="field.label"
									:error="helperError(field)" />
							</template>
							<small
								v-if="field.readOnlyReason"
								class="cn-form-dialog__readonly-hint"
								data-testid="cn-form-dialog-readonly-hint">
								{{ typeof cnTranslate === 'function' ? cnTranslate(field.readOnlyReason) : field.readOnlyReason }}
							</small>
							<small
								v-if="assignedFrom[field.key]"
								class="cn-form-dialog__assigned"
								aria-live="polite"
								data-testid="cn-form-dialog-assigned">
								{{ t('nextcloud-vue', 'Filled in from {field}', { field: assignedFrom[field.key] }) }}
							</small>
						</template>
					</div>
					<div
						v-if="!isInFoldedSection(field) && ($slots['field-' + field.key + '-hint'] || resolveHintComponent(field))"
						class="cn-form-dialog__field-hint"
						:data-testid="'cn-form-hint-' + field.key">
						<!-- @slot field-{key}-hint Content under one field, such as a hint that follows its value. -->
						<!-- @binding {object} field The field definition. -->
						<!-- @binding {*} value The field's current value. -->
						<!-- @binding {object} formData Every value of the form. -->
						<slot
							v-if="$slots['field-' + field.key + '-hint']"
							:name="'field-' + field.key + '-hint'"
							:field="field"
							:value="formData[field.key]"
							:formData="formData" />
						<!-- `hintWidget` names a registered component mounted under the field. -->
						<!-- It may report `invalid` (a message that holds Save, or null) and
						     `node-errors` (messages by node path for a condition group). -->
						<component
							:is="resolveHintComponent(field)"
							v-else
							:field="field"
							:value="formData[field.key]"
							:formData="formData"
							@invalid="message => setHintInvalid(field.key, message)"
							@nodeErrors="nodeErrors => setHintNodeErrors(field.key, nodeErrors)" />
					</div>
					<!-- `warnWhen`: notes under the field that do not block the save. -->
					<p
						v-for="(warning, index) in (isInFoldedSection(field) ? [] : fieldWarnings(field))"
						:key="field.key + '-warning-' + index"
						class="cn-form-dialog__warning"
						role="status"
						:data-testid="'cn-form-warning-' + field.key">
						{{ warning }}
					</p>
				</template>

				<!-- The extra questions a chosen case type / product line asks
				     are fetched, so say they are coming. Silence here reads as
				     "this type has none", and the user submits an incomplete
				     form believing it was complete. -->
				<div v-if="dynamicLoading"
					class="cn-form-dialog__dynamic-loading"
					data-testid="cn-form-dialog-dynamic-loading">
					<NcLoadingIcon :size="20" />
					<span>{{ dynamicLoadingLabel }}</span>
				</div>

				<!-- @slot after-fields Content below the last auto-generated field. -->
				<slot name="after-fields" />

				<!-- `footnote`: a note the form closes on, under its fields. -->
				<p v-if="footnote" class="cn-form-dialog__footnote" data-testid="cn-form-dialog-footnote">
					<InformationOutline :size="18" class="cn-form-dialog__footnote-icon" />
					<span>{{ footnote }}</span>
				</p>
			</template>
		</div>

		<!-- "Create" on a select-or-create reference (`x-allow-create`) opens
		     the referenced schema's own form on top of this one. Saving it
		     selects the new object in the field that asked for it. -->
		<CnFormDialog
			v-if="nestedCreate !== null"
			ref="nestedCreateDialog"
			:schema="nestedCreate.schema"
			:register="nestedCreate.register"
			:item="null"
			:initialData="nestedCreate.initialData"
			:excludeFields="nestedCreate.form.excludeFields"
			:includeFields="nestedCreate.form.includeFields"
			:fieldOverrides="nestedCreate.form.fieldOverrides"
			:size="nestedCreate.form.size"
			:columns="nestedCreate.form.columns"
			:recoverDraft="false"
			data-testid="cn-form-dialog-nested-create"
			@confirm="onNestedCreateConfirm"
			@close="onNestedCreateClose" />

		<!-- A field's own `createModal`, mounted here rather than through the
		     app's single modal slot, so a form that is itself a registry modal
		     stays open underneath it. -->
		<component
			:is="fieldCreate.component"
			v-if="fieldCreate !== null"
			v-bind="fieldCreate.props"
			data-testid="cn-form-dialog-field-create" />

		<CnReplaceValuesDialog
			v-if="pendingReplace !== null"
			:changes="pendingReplace.changes"
			@accept="resolveReplace(true)"
			@decline="resolveReplace(false)" />

		<template #actions>
			<!-- Board look: Save draft is the tertiary action at the far left, with
			     the draft-state live region beside it (screens-dialog-parity). -->
			<span
				v-if="isBoardLook"
				class="cn-dialog__tertiary"
				data-testid="cn-dialog-tertiary">
				<NcButton
					v-if="result === null && canSaveDraft"
					variant="tertiary"
					:disabled="loading"
					data-testid="cn-form-dialog-save-draft"
					@click="saveDraft">
					{{ t('nextcloud-vue', 'Save draft') }}
				</NcButton>
				<span
					class="cn-form-dialog__draft-state"
					aria-live="polite"
					data-testid="cn-form-dialog-draft-state">{{ draftIndicatorLabel }}</span>
			</span>
			<!-- One announcement per state change, so a screen reader hears
			     "Draft saved" once rather than on every keystroke. -->
			<span
				v-else
				class="cn-form-dialog__draft-state"
				aria-live="polite"
				data-testid="cn-form-dialog-draft-state">{{ draftIndicatorLabel }}</span>
			<NcButton @click="$emit('close')">
				<template v-if="cancelIcon" #icon>
					<CnIcon :name="cancelIcon" :size="20" data-testid="cn-form-dialog-cancel-icon" />
				</template>
				{{ result !== null ? closeLabel : cancelLabel }}
			</NcButton>
			<NcButton
				v-if="!isBoardLook && result === null && canSaveDraft"
				:disabled="loading"
				data-testid="cn-form-dialog-save-draft"
				@click="saveDraft">
				{{ t('nextcloud-vue', 'Save draft') }}
			</NcButton>
			<!-- Save is disabled while a required field is empty: say which, and
			     take the person to the first one, which may sit below the fold. -->
			<button
				v-if="result === null && !loading && missingRequiredLabel"
				type="button"
				class="cn-form-dialog__missing-required"
				aria-live="polite"
				data-testid="cn-form-dialog-missing-required"
				@click="goToFirstMissingField">
				{{ missingRequiredLabel }}
			</button>
			<span
				v-else-if="result === null && !loading && unfinishedConditionGroups.length > 0"
				class="cn-form-dialog__missing-required"
				aria-live="polite"
				data-testid="cn-form-dialog-unfinished-conditions">
				{{ t('nextcloud-vue', 'Complete every condition, or remove it.') }}
			</span>
			<span
				v-else-if="result === null && !loading && hintInvalidMessage !== ''"
				class="cn-form-dialog__missing-required"
				aria-live="polite"
				data-testid="cn-form-dialog-hint-invalid">
				{{ hintInvalidMessage }}
			</span>
			<NcButton
				v-if="result === null"
				variant="primary"
				:disabled="loading || confirmDisabled || !requiredFieldsFilled || !jsonFieldsValid || unfinishedConditionGroups.length > 0 || hintInvalidMessage !== ''"
				@click="executeConfirm">
				<template #icon>
					<NcLoadingIcon v-if="loading" :size="20" />
					<CnIcon
						v-else-if="confirmIcon"
						:name="confirmIcon"
						:size="20"
						data-testid="cn-form-dialog-confirm-icon" />
					<Plus v-else-if="isCreateMode" :size="20" />
					<ContentSaveOutline v-else :size="20" />
				</template>
				{{ resolvedConfirmLabel }}
			</NcButton>
		</template>
	</CnDialog>
</template>

<script>
import axios from '@nextcloud/axios'
import { getLanguage, translate as t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { NcButton, NcCheckboxRadioSwitch, NcDateTimePickerNative, NcLoadingIcon, NcNoteCard, NcSelect, NcSelectUsers, NcTextField } from '@nextcloud/vue'
import ContentSaveOutline from 'vue-material-design-icons/ContentSaveOutline.vue'
import InformationOutline from 'vue-material-design-icons/InformationOutline.vue'
import Plus from 'vue-material-design-icons/Plus.vue'
import CnReplaceValuesDialog from '../../dialogs/CnReplaceValuesDialog.vue'
import CnChildRecordsField from '../CnChildRecordsField/CnChildRecordsField.vue'
import CnConditionGroupEditor from '../CnConditionGroupEditor/CnConditionGroupEditor.vue'
import CnDialog from '../CnDialog/CnDialog.vue'
import CnDurationField from '../CnDurationField/CnDurationField.vue'
import CnFieldHelper from '../CnFieldHelper/CnFieldHelper.vue'
import CnFileField from '../CnFileField/CnFileField.vue'
import CnFormField from '../CnFormField/CnFormField.vue'
import CnIcon from '../CnIcon/CnIcon.vue'
import CnIconBrowser from '../CnIconBrowser/CnIconBrowser.vue'
import CnJsonViewer from '../CnJsonViewer/CnJsonViewer.vue'
import CnPartyPicker from '../CnPartyPicker/CnPartyPicker.vue'
import CnPropertySourceField from '../CnPropertySourceField/CnPropertySourceField.vue'
import CnResourceSelect from '../CnResourceSelect/CnResourceSelect.vue'
import CnSearchSelect from '../CnSearchSelect/CnSearchSelect.vue'
import CnSubObjectsField from '../CnSubObjectsField/CnSubObjectsField.vue'
import { describeRowProblem, diffChildren, useChildRecords } from '../../composables/useChildRecords.js'
import { fetchEndpointSource } from '../../composables/useEndpointSource.js'
import { clearAnonymousDrafts, draftIndicatorText, draftKey, formDraftMixin, hasDraftChanges, readDraft, resolveDraftUserId } from '../../composables/useFormDraft.js'
import { heldFromFailures, splitHeldFiles, uploadHeldFiles } from '../../composables/useHeldFileUpload.js'
import { useIntegrationRegistry } from '../../composables/useIntegrationRegistry.js'
import { TENANT_CONTEXT_KEY } from '../../composables/useTenantContext.js'
import { useWriteFeedback } from '../../composables/useWriteFeedback.js'
import { cnSelectAria } from '../../directives/cnSelectAria.js'
import { dialogBoardMixin } from '../../mixins/dialogBoard.js'
import { useObjectStore } from '../../store/useObjectStore.js'
import { resolveCreateOverrideHandler, resolveRegisteredHandler } from '../../utils/actionsDispatcher.js'
import { loadCurrentUserProfile } from '../../utils/currentUserProfile.js'
import { resolveObjectTokenContext } from '../../utils/detailObjectContext.js'
import { foldDottedFields, spreadDottedFields } from '../../utils/dottedFields.js'
import {
	answersByArrayKey,
	definitionQueryParams,
	DYNAMIC_KEY_PREFIX,
	extendsFormDeclarations,
	mergeValueArray,
	prefillDeclarations,
	prefillValues,
	propertiesFromDefinitions,
	splitDynamicFormData,
	storedAnswersFor,
	usesArrayValues,
} from '../../utils/dynamicProperties.js'
import { conditionHolds, shouldShow } from '../../utils/fieldCondition.js'
import { fieldErrorsFrom } from '../../utils/fieldErrors.js'
import { fillTemplate } from '../../utils/fillTemplate.js'
import { computeAssignments } from '../../utils/formAssign.js'
import { resolveNextcloudGroup, searchNextcloudGroups } from '../../utils/groupAutocomplete.js'
import { durationSeconds } from '../../utils/isoDuration.js'
import { objectDisplayName } from '../../utils/objectName.js'
import { fieldWithOptionsFrom, filterOptions, formTokenKeys, isOptionsFrom, loadOptionsFrom, optionsFromAppMissing, resolveFormTokens } from '../../utils/optionsFrom.js'
import { languageOptions, resolveDefaultToken, timezoneOptions } from '../../utils/pickerOptions.js'
import { getDotted, planPropertySourceFill } from '../../utils/propertySourceFill.js'
import { isPrototypeKey } from '../../utils/prototypeKeys.js'
import { pruneRows } from '../../utils/pruneRows.js'
import { readPath } from '../../utils/readPath.js'
import { resolveFilterValue } from '../../utils/resolveFilterTokens.js'
import { resolveFilterTokens } from '../../utils/resolveFilterTokens.js'
import { objectIdOf } from '../../utils/saveEdited.js'
import { fieldsFromSchema, isTenantProperty } from '../../utils/schema.js'
import { resolveSemanticType } from '../../utils/semanticResolve.js'
import { isTemplateDateToken, resolveTemplateDate } from '../../utils/templateDate.js'
import { translateUnescaped } from '../../utils/translateUnescaped.js'
import { resolveNextcloudUser, searchNextcloudUsers } from '../../utils/userAutocomplete.js'
import { asConditionGroup, conditionTreeTally } from '../CnConditionGroupEditor/conditionTree.js'

/**
 * Widgets that take the full width of a two-column form.
 *
 * These are the multi-line ones: a textarea, the JSON editor, the code
 * editor and a condition group's rule tree are unusable in half a dialog. Every other widget in the template's
 * vocabulary (text, number, select, date, switch, checkbox and friends) is a
 * single line and pairs happily.
 *
 * @type {string[]}
 */
const WIDE_WIDGETS = ['textarea', 'json', 'code', 'conditionGroup']

// The widget names the form draws itself; a registered component cannot take one over.
const BUILT_IN_WIDGETS = new Set([
	'text',
	'email',
	'url',
	'number',
	'textarea',
	'lines',
	'switch',
	'select',
	'user',
	'group',
	'multiselect',
	'user-multiselect',
	'group-multiselect',
	'tags',
	'checkbox',
	'date',
	'datetime',
	'json',
	'code',
	'file',
	'duration',
	'child-records',
	'sub-objects',
	'object-switch',
	'property-source',
	'icon',
	'language',
	'timezone',
	'party',
	'resource',
	'conditionGroup',
])

/** Largest file carried inline in the saved payload; bigger ones upload after save. */
const INLINE_FILE_CAP = 1024 * 1024

/**
 * CnFormDialog — Create/edit dialog with auto-generated form from schema.
 *
 * When `item` is null, operates in create mode. When `item` is provided,
 * operates in edit mode. Auto-generates form fields from schema using
 * `fieldsFromSchema()`, but supports slot overrides at three levels:
 *
 * - `#form` — Replace the entire form content
 * - `#field-{key}` — Replace a single auto-generated field
 * - `#field-{key}-option` — Customize dropdown option rendering for a select/multiselect/tags field
 * - `#field-{key}-selected-option` — Customize selected option display for a select/multiselect/tags field
 * - `#before-fields` / `#after-fields` — Inject content around fields
 *
 * ## Schema-driven pickers
 *
 * Three JSON-Schema property shapes auto-render richer widgets:
 *
 * - `{ format: 'user' }` → a Nextcloud-user picker (async-searches the core
 *   autocomplete endpoint; stores the chosen uid string).
 * - `{ format: 'uuid', $ref: '<schema>', 'x-allow-create': true }` → a single
 *   object reference that renders `CnResourceSelect` — pick an existing object
 *   OR create one inline from the typed term. Without `x-allow-create` a `$ref`
 *   stays a plain select of existing objects.
 * - `{ enum: ['no', 'yes'], widget: 'switch' }` → a toggle mapping off → the
 *   first enum value and on → the last enum value (keeps the stored value an
 *   enum string, so an enum-driven lifecycle is unaffected).
 *
 * ## Async select support
 *
 * Select, multiselect, and tags fields support async options by setting `field.enum`
 * (or `field.items.enum` for multiselect) to an async function instead of a static array:
 *
 * ```js
 * { key: 'org', widget: 'select', enum: async (query) => fetchOrgs(query) }
 * ```
 *
 * The function receives the search query and must return an array of option objects
 * (each must have a `label` property for default display). Options are loaded on mount
 * (with empty query) and on each search input (debounced, default 300ms, configurable
 * via `field.debounce`). Async selects store the full option object in formData.
 *
 * ## OpenRegister object references (`$ref`)
 *
 * A schema property that is an object reference renders as a searchable
 * dropdown of the referenced objects instead of a free-text UUID box:
 *
 * - `{ type: 'string', format: 'uuid', $ref: '<schema-slug>' }` → single-select
 * - `{ type: 'array', items: { $ref: '<schema-slug>' } }` → multi-select
 *
 * `fieldsFromSchema` records the reference on the field as
 * `field.reference = { schema, multiple }`. Pass the `register` prop so the
 * dialog can fetch the referenced objects (`GET /api/objects/{register}/{schema}`)
 * — each is mapped to `{ label: <human name>, value: <uuid> }`. The chosen
 * value stored in formData is the UUID (single) or array of UUIDs (multiple),
 * NOT the full object. In edit mode the stored UUID is resolved to its label
 * so the current selection displays. When `register` is empty the field falls
 * back to a plain text input.
 *
 * ## Nextcloud user references
 *
 * A schema property marked as a Nextcloud user renders as a searchable
 * dropdown of real Nextcloud users instead of a free-text box:
 *
 * - `{ type: 'string', referenceType: 'nextcloud-user' }` → single-select
 *   (`format: 'user'` / `'username'` also work as markers)
 * - `{ type: 'array', items: { referenceType: 'nextcloud-user' } }` → multi-select
 *
 * `fieldsFromSchema` tags the field as `field.userPicker = { multiple }`.
 * Users are loaded from the core autocomplete OCS endpoint (available to every
 * authenticated user), mapped to `{ label: <display name>, value: <uid> }`.
 * The value stored in formData is the UID string (single) or array of UIDs
 * (multiple) — never the display object. In edit mode the stored UID is
 * resolved to its display name so the current selection shows. Needs no
 * `register` prop. If the OCS call fails the picker fails soft (empty options;
 * the stored UID still shows).
 *
 * ## Tenant fields
 *
 * The platform sets the tenant a record belongs to, so the form never asks for
 * it. A property counts as the tenant when it is named `tenant`, `tenant_id` /
 * `tenantId` or `tenant_uuid`, or when it carries `x-openregister-tenant: true`,
 * `x-platform-managed: true`, `x-managed-by: 'platform'`, `format: 'tenant'` or
 * `referenceType: 'tenant'`. `x-openregister-tenant: false` opts a property out;
 * `fieldOverrides: { tenant_id: { hidden: false } }` shows it on one form.
 *
 * The hidden property is still sent. On edit it keeps the record's value. On
 * create it takes the active tenant from the tenant context the app provides
 * (`CnAppRoot`'s `initialOrganisationUuid`, or `provideTenantContext`). There
 * is no other source: an app's tenant is its own notion, not OpenRegister's
 * active organisation. When the app provides none, the key is left out of the
 * payload rather than sent blank, so the server's own default or validation
 * handles it.
 *
 * ## JSON / code fields
 *
 * Two widgets render a CnJsonViewer-powered editor:
 *
 * - `widget: 'json'` — Parses on input. formData holds the parsed value (object,
 *   array, number, string, boolean, or `null` for empty). Invalid JSON displays an
 *   inline error and blocks the confirm button until fixed. Pair with `type: 'object'`
 *   (or any type) to opt a property out of the default object-filter in `fieldsFromSchema`.
 * - `widget: 'code'` — Stores the raw string. Optional `field.language` chooses
 *   syntax highlighting (`'json'|'xml'|'html'|'text'|'auto'`, default `'auto'`).
 *
 * ## Icon field
 *
 * - `widget: 'icon'` — Renders a `CnIconBrowser`. Optional field config forwards to
 *   the picker: `iconSources` (→ `sources`, default `['mdi']`), `catalogues`, and
 *   `allowCustomSvg`. (`searchable` is obsolete — the browser always searches.)
 *   formData holds the selected icon value (registry key, source value, URL, or
 *   raw SVG). The bundled NL-government sets are offered alongside the catalogues.
 *
 * ## Condition group field
 *
 * - `widget: 'conditionGroup'` — Renders a `CnConditionGroupEditor`; formData holds the
 *   group tree (`{ type: 'AND'|'OR', children: [...] }`). The field's `conditionGroup`
 *   config forwards `fields` (an array, or a function of the form's values so the
 *   fields can follow another field), `operators` (both may also name a function
 *   registered on CnAppRoot, for a manifest), `maxDepth` (default 1), `errors`
 *   and `emptyText`. `valuelessOperators` names operators that take no value. A
 *   condition without a field, operator or value, or an empty inner group, blocks the
 *   submit with "Complete every condition, or remove it."; an empty root is no value.
 *   A stored bare condition, or a list of them, opens as one AND group.
 *
 * ## Fields that depend on the create
 *
 * - `readOnlyOnEdit: true` — the field may be set on create only; editing an existing
 *   object shows it read-only (a segment's audience).
 * - `clearsOnChange: ['<key>', ...]` — changing this field empties those fields (a
 *   condition group back to an empty AND group, others to their default or null).
 *
 * The dialog does NOT perform the save itself — it emits a `confirm` event
 * with the form data. The parent performs the actual API call and calls
 * `setResult()` via a ref.
 *
 * ```vue
 * <CnFormDialog
 *   v-if="showFormDialog"
 *   ref="formDialog"
 *   :schema="schema"
 *   :item="editItem"
 *   @confirm="onFormConfirm"
 *   @close="showFormDialog = false" />
 * ```
 *
 * // In methods:
 * async onFormConfirm(formData) {
 *   try {
 *     if (formData.id) {
 *       await store.updateItem(formData.id, formData)
 *     } else {
 *       await store.createItem(formData)
 *     }
 *     this.$refs.formDialog.setResult({ success: true })
 *   } catch (e) {
 *     this.$refs.formDialog.setResult({ error: e.message })
 *   }
 * }
 *
 * <caption>Async select with custom option rendering</caption>
 * ```vue
 * <CnFormDialog :fields="[{
 *   key: 'organisation',
 *   widget: 'select',
 *   label: 'Organisation',
 *   required: true,
 *   enum: async (query) => {
 *     const results = await store.search(query)
 *     return results.map(o => ({ label: o.name, id: o.uuid, ...o }))
 *   },
 *   debounce: 500,
 * }]" @confirm="onConfirm">
 *   <template #field-organisation-option="{ name, description }">
 *     <strong>{{ name }}</strong>
 *     <p>{{ description }}</p>
 *   </template>
 *   <template #field-organisation-selected-option="{ name }">
 *     {{ name }}
 *   </template>
 * </CnFormDialog>
 * ```
 *
 * @event confirm Emitted when the user confirms the form. Payload: formData object (includes `id` in edit mode).
 * @event close Emitted when the dialog should be closed (cancel, close button, or auto-close after success).
 */

/**
 * The plain, non-empty values a new record opens with, by field key.
 *
 * @param {object} data The opening form data.
 * @return {object} Field key -> string or number value.
 */
function openingValues(data) {
	const opened = {}
	for (const [key, value] of Object.entries(data || {})) {
		if ((typeof value === 'string' && value !== '') || typeof value === 'number') {
			opened[key] = value
		}
	}
	return opened
}

/**
 * Whether a template value still fits its property: the JSON type the
 * property declares (an integer for `integer`), any value for a property
 * that declares none.
 *
 * @param {unknown} value The template value.
 * @param {object} [prop] The schema property.
 * @return {boolean}
 */
function templateValueFits(value, prop) {
	const type = prop && prop.type
	if (!type || value === null) {
		return true
	}
	const types = Array.isArray(type) ? type : [type]
	return types.some((one) => {
		if (one === 'array') {
			return Array.isArray(value)
		}
		if (one === 'object') {
			return typeof value === 'object' && !Array.isArray(value)
		}
		if (one === 'integer') {
			return Number.isInteger(value)
		}
		return typeof value === one || (one === 'file' && typeof value === 'object')
	})
}

export default {
	name: 'CnFormDialog',

	directives: { cnSelectAria },

	components: {
		CnFileField,
		CnDurationField,
		CnConditionGroupEditor,
		CnPropertySourceField,
		CnSearchSelect,
		CnReplaceValuesDialog,
		CnSubObjectsField,
		CnChildRecordsField,
		CnDialog,
		CnIcon,
		CnFormField,
		NcButton,
		NcNoteCard,
		NcLoadingIcon,
		NcTextField,
		NcSelect,
		NcSelectUsers,
		NcDateTimePickerNative,
		NcCheckboxRadioSwitch,
		CnJsonViewer,
		CnIconBrowser,
		CnPartyPicker,
		CnResourceSelect,
		CnFieldHelper,
		Plus,
		ContentSaveOutline,
		InformationOutline,
	},

	mixins: [dialogBoardMixin, formDraftMixin()],

	inject: {
		_cnTenantContext: {
			from: TENANT_CONTEXT_KEY,
			default: null,
		},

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
		 * The app manifest, the v2 registry, the legacy customComponents map and
		 * the registry-modal opener, all provided by CnAppRoot. A select-or-create
		 * picker reads them to create an object the way the app's own index page
		 * does (`config.createOverride` / `config.createModal`). Standalone (no
		 * CnAppRoot) they are absent and the generic nested form is used.
		 */
		cnManifest: { default: null },
		cnRegistry: { default: null },

		/**
		 * The page's object (a detail page, or a widget's object), so an
		 * `optionsFrom` filter can say `@objectId` / `@object.<field>`.
		 */
		cnObjectContext: { default: null },
		cnDetailObjectContext: { default: null },
		cnCustomComponents: { default: null },
		cnOpenModal: { default: null },
	},

	props: {
		/**
		 * Offer the record templates of this register and schema on a create
		 * form (`{ register, schema }`, slugs): a "Start from a template"
		 * picker fills the form, leaving out values that no longer fit.
		 * Null offers none.
		 *
		 * @type {{register: string, schema: string}|null}
		 */
		templateSource: {
			type: Object,
			default: null,
		},

		/** Schema for auto-generating fields. Either schema or fields must be provided. */
		schema: {
			type: Object,
			default: null,
		},

		/** Existing item for edit mode. Pass null for create mode. */
		item: {
			type: Object,
			default: null,
		},

		/**
		 * Register slug to resolve OpenRegister object references against.
		 *
		 * A schema property that is an object reference (`$ref: '<schema-slug>'`,
		 * or `items.$ref` for an array) renders as a searchable dropdown of the
		 * referenced objects (label = human name, value = UUID) instead of a
		 * free-text UUID box. The `$ref` value is the referenced *schema* slug;
		 * this prop supplies the *register* the objects live in. When empty,
		 * reference fields fall back to a plain text input (no fetch attempted).
		 *
		 * @type {string}
		 */
		register: {
			type: String,
			default: '',
		},

		/**
		 * The word shown as "(optional)" after an optional field's label in the
		 * board look. Required fields carry no mark and there is no asterisk.
		 */
		optionalLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'optional'),
		},

		/**
		 * Seed values for CREATE mode, keyed by field. Merged over the schema
		 * defaults when opening a new-item form. Use it to pre-link a child to
		 * its parent when adding from a detail page (e.g. `{ lead: '<uuid>' }`).
		 *
		 * @type {object}
		 */
		initialData: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Definition records the caller has already read, per driving field,
		 * so the form does not read them again when it opens:
		 * `{ caseType: { value: '<uuid>', records: [...] } }`. They are used
		 * only while the field holds exactly that `value`; any other value is
		 * read as usual. Pass the records the field's
		 * `x-openregister-extends-form` query answers, unchanged.
		 *
		 * @type {object}
		 * @spec openspec/specs/preloaded-form-definitions/spec.md#requirement-a-form-takes-definitions-its-caller-already-read
		 */
		preloadedDefinitions: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Field keys rendered read-only (disabled) and immutable — typically the
		 * parent reference seeded via `initialData` so the user can't repoint a
		 * child away from the record it was created under.
		 *
		 * @type {string[]}
		 */
		lockedFields: {
			type: Array,
			default: () => [],
		},

		/**
		 * Keep what the user typed and offer it back when this form reopens.
		 *
		 * Local only: nothing is written to the server until they save. On by
		 * default because it changes nothing they did not type, and because the
		 * case it solves is a closed tab.
		 */
		recoverDraft: {
			type: Boolean,
			default: true,
		},

		/**
		 * Offer a "Save draft" button that stores the record with a draft
		 * marker instead of validating it.
		 *
		 * Opt-in, and inert unless the schema carries `draftField`: a button
		 * that writes a property the schema does not declare would have
		 * OpenRegister drop it silently, and the record would come back
		 * looking published.
		 */
		allowDraft: {
			type: Boolean,
			default: false,
		},

		/** The boolean property that marks a record as a draft. */
		draftField: {
			type: String,
			default: 'isDraft',
		},

		/**
		 * The app the draft belongs to, and who is typing it.
		 *
		 * 🔴 THE USER IS PART OF THE DRAFT KEY. A shared browser profile at a
		 * service desk is the ordinary case in a municipality, and a draft
		 * keyed without the user hands the next person at the counter what the
		 * last one typed. A host that passes nothing gets the signed-in
		 * Nextcloud user (`@nextcloud/auth`), and `anonymous` only when
		 * nobody is signed in.
		 */
		draftAppId: {
			type: String,
			default: '',
		},

		/** Who is typing, for the draft key. Empty: the signed-in user. See `draftAppId`. */
		draftUserId: {
			type: String,
			default: '',
		},

		/** Dialog title. Defaults to "Create {schema.title}" or "Edit {schema.title}". */
		dialogTitle: {
			type: String,
			default: '',
		},

		/** Manual field definitions. Overrides schema-generated fields when provided. */
		fields: {
			type: Array,
			default: null,
		},

		/** Field keys to exclude from auto-generated form */
		excludeFields: {
			type: Array,
			default: () => [],
		},

		/** Field keys to include (whitelist mode) */
		includeFields: {
			type: Array,
			default: null,
		},

		/** Per-field overrides passed to fieldsFromSchema */
		fieldOverrides: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Extra required field keys from the host, merged with the schema's
		 * `required` for marking and checking (an administration that requires
		 * a cost centre on supplier invoices).
		 *
		 * @type {string[]}
		 */
		requiredFields: {
			type: Array,
			default: () => [],
		},

		/**
		 * A layout served for the value one field holds, laid over
		 * `fieldOverrides`. `{ key, handler }`: whenever the form's `key`
		 * field changes, `handler(value, formData)` is called and answers a
		 * per-field overrides map (`order`, `section`, `label`, … as in
		 * `fieldOverrides`) or null. `handler` is a function or the name of a
		 * registry handler. Nothing chosen, a null answer or a failed call
		 * leaves the form as `fieldOverrides` built it, so a layout service
		 * that is absent or down never blocks the form.
		 *
		 * @spec openspec/specs/form-dialog/spec.md#requirement-a-form-takes-a-layout-served-for-a-chosen-value
		 */
		layoutFrom: {
			type: Object,
			default: null,
		},

		/**
		 * A draft kept elsewhere for the value one field holds, offered like
		 * a draft from an earlier visit. `{ key, handler }`: whenever the
		 * form's `key` field changes on a create form, `handler(value,
		 * formData)` is called and answers `{ values, updated }` or null. The
		 * draft is offered with Restore and Discard, never applied by itself;
		 * a draft this browser kept is offered first. Discard only hides it:
		 * the draft stays where it is kept.
		 *
		 * @spec openspec/specs/form-dialog/spec.md#requirement-a-create-form-offers-a-draft-served-for-a-chosen-value
		 */
		draftFrom: {
			type: Object,
			default: null,
		},

		/**
		 * Object context forwarded to integration single-entity
		 * widgets rendered for fields that declare a `referenceType`
		 * (AD-18): `{ register, schema, objectId }`. Optional.
		 *
		 * @type {object|null}
		 */
		referenceContext: {
			type: Object,
			default: null,
		},

		/**
		 * Which field is the "name".
		 *
		 * @deprecated Never read. The result note card renders whatever message the
		 * parent hands to `setResult()`, so this field names nothing.
		 */
		nameField: { // eslint-disable-line vue/no-unused-properties -- deprecated no-op, kept so apps still passing it do not leak it onto the DOM through $attrs.
			type: String,
			default: 'title',
		},

		/** NcDialog size */
		size: {
			type: String,
			default: 'normal',
		},

		/**
		 * How many columns the auto-generated fields flow into.
		 *
		 * `1` (the default) keeps every existing form exactly as it is. `2`
		 * pairs the fields into two columns, which is worth it once a form
		 * asks enough questions that the person has to scroll to see whether
		 * there are more. Pair it with `size="large"`, or the two columns are
		 * merely two narrow ones.
		 *
		 * A field whose widget needs the room (a textarea, a JSON editor)
		 * spans both columns regardless. Below 700px the layout collapses
		 * back to one column, so this is safe on a narrow screen.
		 */
		columns: {
			type: Number,
			default: 1,
			validator: (value) => value === 1 || value === 2,
		},

		/** Success message. Defaults to "Item saved successfully." */
		successText: {
			type: String,
			default: '',
		},

		/** Label for the cancel button */
		/**
		 * Text shown while the fields a chosen value brings with it are being
		 * fetched. The default is deliberately generic; a host that knows the
		 * domain can say what is actually loading ("Loading the questions for
		 * this case type.").
		 */
		dynamicLoadingLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Loading the fields this choice adds.'),
		},

		/** Label for the dismiss button while the form is still showing. */
		cancelLabel: { type: String, default: () => t('nextcloud-vue', 'Cancel') },
		/** Label for the close button */
		closeLabel: { type: String, default: () => t('nextcloud-vue', 'Close') },
		/**
		 * Report the write with a toast: "Saved {title}" after a successful
		 * save, the server's message after a failed one. `false` suppresses
		 * the toasts and changes nothing else.
		 */
		feedback: {
			type: Boolean,
			default: true,
		},

		/** Confirm button label. Defaults to "Create" or "Save". */
		confirmLabel: {
			type: String,
			default: '',
		},

		/**
		 * A note the form closes on, under its fields (PqTicketBewerken "De
		 * status wijzig je hier niet: ..."). The host translates it. Empty
		 * shows none.
		 *
		 * @spec openspec/specs/form-dialog/spec.md#requirement-a-form-can-close-on-a-note
		 */
		footnote: {
			type: String,
			default: '',
		},

		/** MDI icon name on the Confirm button (`SwapHorizontal`, `Archive`, `Send`, `Gavel`). Defaults to Plus when creating, else a save icon. */
		confirmIcon: {
			type: String,
			default: '',
		},

		/** Keep the Confirm button disabled regardless of the form state, for a host that knows the form cannot be completed. */
		confirmDisabled: {
			type: Boolean,
			default: false,
		},

		/**
		 * Leave the dialog only through its buttons: no header close button,
		 * and Escape or a backdrop click does nothing. For a host whose dialog
		 * was an `NcDialog` with `no-close`. Off, the dialog blocks closing
		 * only while it saves.
		 */
		noClose: {
			type: Boolean,
			default: false,
		},

		/** MDI icon name on the Cancel / Close button (`Cancel`). Empty draws no icon, as before. */
		cancelIcon: {
			type: String,
			default: '',
		},
	},

	emits: ['close', 'confirm', 'draft-saved'],

	setup() {
		// Pluggable integration registry — used to resolve fields that
		// declare `referenceType: '<integration-id>'` (AD-18) to the
		// integration's single-entity widget. Cheap when no such
		// fields exist.
		const { resolveWidget, getById } = useIntegrationRegistry()
		return {
			resolveRegistryWidget: resolveWidget,
			getRegistryIntegration: getById,
		}
	},

	data() {
		return {
			/** The window is phone width (640px or less): the dialog opens full screen. */
			phoneWidth: false,
			formData: {},
			errors: {},
			/** Field key -> label of the answer a rule filled it in from (`assign`). */
			assignedFrom: {},
			/**
			 * Field key -> the plain value a NEW record opened with (a field
			 * default or a `createDefaults` seed). A prefill may replace it while
			 * nobody has touched the field: the chosen record is the more
			 * specific answer (a case type's handler over the generic `@me`).
			 */
			openedWith: {},
			/** The signed-in user's profile for `@me.*` defaults. */
			meProfile: {},
			/** Files over the inline cap, by property key, uploaded once the object is saved. */
			heldFiles: {},
			/** Entries a list file property keeps while its held files upload. */
			heldKept: {},
			/** Names of files that did not upload (the dialog offers Retry). */
			uploadFailedNames: [],
			/** The save result the uploads belong to. */
			pendingResult: null,
			/** The file uploading now: `{ file, loaded, total }`, or null. */
			uploadProgress: null,
			/** Fill-over-typed-values question awaiting an answer: `{ changes, resolve }`, or null. */
			pendingReplace: null,
			loading: false,
			result: null,
			/** Form-level error message (e.g. a server validation failure) shown above the fields without leaving the form phase. */
			formError: null,
			// Record templates of the form's register and schema (`templateSource`), the one applied, and the values it could not give.
			recordTemplates: [],
			appliedTemplate: null,
			templateDropped: [],
			closeTimeout: null,
			/** Per-field async state: { [fieldKey]: { options: [], loading: false, searchTimeout: null } } */
			asyncState: {},
			/** Per-field editor string for `json` widgets (preserves input between keystrokes even while invalid) */
			jsonDrafts: {},
			/** Per-field parse-error messages for `json` widgets (blocks confirm) */
			jsonErrors: {},
			// What a hint widget reported: a message that holds Save, and errors by condition-group node path.
			hintInvalid: {},
			hintNodeErrors: {},
			/** Child rows as loaded, per child-records field, to diff against on save. */
			childOriginals: {},
			/** Row problems reported by each child-records field. */
			childProblems: {},
			/**
			 * Resolved labels for `$ref` object-reference values, keyed by UUID:
			 * `{ [uuid]: '<human label>' }`. Populated as reference options load
			 * and when an edit-mode UUID is resolved by id, so the select shows
			 * the human name for the currently-stored UUID(s). The stored value
			 * itself always remains the UUID — this is display-only.
			 */
			referenceLabels: {},
			/** Concept-scheme fields whose options request failed or came back empty. */
			codedFailed: {},
			// Options read through a field's `optionsFrom`, by field key, read once per dialog.
			sourcedOptions: {},
			// Whether a field's `optionsFrom` failed or gave no options, by field key: it falls back to text.
			sourcedFailed: {},
			sourcedErrored: {},
			// The resolved source each field's options were read from, by field key.
			sourcedSignatures: {},
			// Set while a save that passed its uniqueness check goes on.
			uniqueChecked: false,
			// The sections folded away (`sectionCollapsed` on one of their fields opens them folded).
			foldedSections: [],
			/** Scheme of each coded field, as OpenRegister reported it (for the notation route). */
			codedSchemes: {},
			/**
			 * Cross-app semantic-reference resolutions (ADR-048), keyed by the
			 * semantic-type URI: `{ [uri]: { status, resolved, registerSlug,
			 * schemaSlug, appId } }`. `status` is 'loading' | 'done'. Populated
			 * once per URI by `resolveSemanticReferences()` (called from
			 * `created()`), so the discovery endpoint is hit at most once per
			 * distinct URI, not per render.
			 */
			semanticResolutions: {},
			/** Field keys the user has actually edited this session (used to avoid re-validating untouched persisted server values) */
			touchedFields: {},
			/**
			 * Schema properties contributed by the record's own data rather
			 * than its schema — the extra questions a chosen case type (or
			 * product line, or segment) asks. Keyed by the same prefixed id
			 * the form data uses. Replaced wholesale whenever a driving value
			 * changes; `{}` while nothing is chosen. See utils/dynamicProperties.
			 */
			dynamicProperties: {},
			/** Prefixed keys among `dynamicProperties` that must be answered. */
			dynamicRequired: [],
			/**
			 * Which declaration each dynamic field came from, keyed by its
			 * prefixed key. A schema may declare more than one driving
			 * property, and their answers go to different value schemas — an
			 * answer that cannot name its own declaration would be written to
			 * all of them.
			 */
			dynamicOwners: {},
			/** The chosen record's title per driving field, for a declaration's `section.heading`. */
			dynamicSectionLabels: {},
			/** Definition records behind the dynamic fields, for the confirm payload. */
			dynamicDefinitions: [],
			/** Whether a definitions fetch is in flight (the fields are announced as loading rather than absent). */
			dynamicLoading: false,
			/**
			 * The driver signature the currently-loaded `dynamicProperties`
			 * belong to. A fetch that resolves after its driver already moved
			 * on is discarded against this, so a fast second pick cannot be
			 * overwritten by the first pick's slower response.
			 */
			dynamicToken: '',
			/** The overrides `layoutFrom` answered for the current driving value. */
			servedOverrides: {},
			/** The driving value the last `layoutFrom` call was made for. */
			servedLayoutToken: '',
			/** The draft `draftFrom` answered for the current driving value, or null. */
			servedDraftOffer: null,
			/** The driving value the last `draftFrom` call was made for. */
			servedDraftToken: '',
			/**
			 * The prefill signature the most recent prefill ran for. A slower
			 * earlier fetch is discarded against this, the same way
			 * `dynamicToken` guards the definitions fetch.
			 */
			prefillToken: '',
			/**
			 * The inline create in progress, or null: `{ field, schema,
			 * register, slug, initialData, resolve }`. Set when "Create" is
			 * chosen on a select-or-create reference; renders a nested form
			 * for the referenced schema.
			 */
			nestedCreate: null,
			// The field `createModal` dialog that is open: `{ component, props }`.
			fieldCreate: null,
		}
	},

	computed: {
		/**
		 * The edited record's id, wherever it carries it: its own `id`, an
		 * OpenRegister object's `@self.id`, or its `uuid`. '' for a create.
		 *
		 * @return {string} The id.
		 */
		itemId() {
			return objectIdOf(this.item)
		},

		/**
		 * The dialog size: full at phone width, so Save stays in view while
		 * the fields scroll; the `size` prop otherwise.
		 *
		 * @return {string}
		 */
		dialogSize() {
			return this.phoneWidth ? 'full' : this.size
		},

		/**
		 * Where this form's draft lives, or '' when recovery is off.
		 *
		 * @return {string} The storage key.
		 */
		formDraftKey() {
			if (this.recoverDraft !== true) {
				return ''
			}

			return draftKey({
				appId: this.draftAppId,
				schema: (this.schema?.slug || this.schema?.title || ''),
				objectId: (this.item?.id || this.item?.uuid || ''),
				userId: this.draftUserOwner,
			})
		},

		/**
		 * Who the draft belongs to: `draftUserId`, else the signed-in user.
		 *
		 * @return {string} The user id, or '' when nobody is signed in.
		 * @spec openspec/specs/form-draft-on-change-and-help-text-spacing/spec.md#requirement-a-draft-belongs-to-the-signed-in-user
		 */
		draftUserOwner() {
			return resolveDraftUserId(this.draftUserId)
		},

		/**
		 * Whether "Save draft" may be offered.
		 *
		 * Both halves are required. `allowDraft` is the host asking for it; the
		 * schema declaring `draftField` is what makes it possible. Without the
		 * property OpenRegister drops the marker on save with a 200 and an
		 * object back, and the record reads as published.
		 *
		 * @return {boolean} True when the button is offered.
		 */
		canSaveDraft() {
			if (this.allowDraft !== true || !this.draftField) {
				return false
			}

			return Object.hasOwn((this.schema?.properties || {}), this.draftField)
		},

		/**
		 * What the draft indicator announces, or '' when it says nothing.
		 * While the dialog shows a failed save it never says Saved: it says
		 * the draft is kept on this device, so it cannot be read as the
		 * server save that just failed.
		 *
		 * @return {string} The text.
		 * @spec openspec/specs/cell-labels-and-draft-indicator/spec.md#requirement-the-draft-indicator-never-reads-as-a-server-save-after-a-failed-save
		 */
		draftIndicatorLabel() {
			const saveFailed = this.result !== null && typeof this.result === 'object'
				&& (Boolean(this.result.error) || this.result.success === false)
			return draftIndicatorText(this.draftState, this.draftSavedAt, Date.now(), { saveFailed })
		},

		isCreateMode() {
			return !this.item
		},

		schemaTitle() {
			// Schema titles are authored in English as the canonical source, the
			// same as the property titles `fieldsFromSchema` translates — so the
			// heading of a Dutch form does not read "Edit Time entry".
			if (this.schema && this.schema.title) {
				return this.cnTranslate(this.schema.title)
			}
			return t('nextcloud-vue', 'Item')
		},

		/**
		 * Whether the record being edited is a stored draft: drafts are on, the
		 * schema declares the marker, and the record has it set. Such a record
		 * shows "(draft)" in the title and is published, not merely saved.
		 *
		 * @return {boolean} True for a draft record.
		 */
		isDraftRecord() {
			return this.canSaveDraft && !!this.item && this.item[this.draftField] === true
		},

		resolvedTitle() {
			if (this.dialogTitle) {
				return this.cnTranslate(this.dialogTitle)
			}
			if (this.isDraftRecord) {
				return t('nextcloud-vue', 'Edit {title} (draft)', { title: this.schemaTitle })
			}
			return this.isCreateMode
				? t('nextcloud-vue', 'Create {title}', { title: this.schemaTitle })
				: t('nextcloud-vue', 'Edit {title}', { title: this.schemaTitle })
		},

		resolvedConfirmLabel() {
			if (this.confirmLabel) {
				return this.confirmLabel
			}
			if (this.isDraftRecord) {
				return t('nextcloud-vue', 'Publish')
			}
			return this.isCreateMode ? t('nextcloud-vue', 'Create') : t('nextcloud-vue', 'Save')
		},

		resolvedSuccessText() {
			if (this.successText) {
				return this.successText
			}
			return t('nextcloud-vue', '{title} saved successfully.', { title: this.schemaTitle })
		},

		/**
		 * The visible required fields that are still empty, in form order
		 * (hidden fields are skipped). Save stays disabled while any is left, and
		 * the footer names them, so a field below the fold does not leave a
		 * disabled Save unexplained.
		 *
		 * @return {object[]} The field definitions.
		 */
		missingRequiredFields() {
			return this.visibleFields
				.filter((f) => f.required)
				.filter((f) => {
					const val = this.formData[f.key]
					if (val === null || val === undefined || val === '') {
						return true
					}
					if (f.widget === 'conditionGroup') {
						return conditionTreeTally(val).conditions === 0
					}
					return Array.isArray(val) && val.length === 0
				})
		},

		/**
		 * The first message a visible field's hint widget reported as holding Save, or ''.
		 *
		 * @return {string}
		 */
		hintInvalidMessage() {
			const field = this.visibleFields.find((f) => typeof this.hintInvalid[f.key] === 'string' && this.hintInvalid[f.key] !== '')
			return field ? this.hintInvalid[field.key] : ''
		},

		/**
		 * The visible condition-group fields holding an unfinished condition or an empty inner group.
		 *
		 * @return {object[]} The field definitions.
		 */
		unfinishedConditionGroups() {
			return this.visibleFields
				.filter((f) => f.widget === 'conditionGroup' && this.formData[f.key] && typeof this.formData[f.key] === 'object')
				.filter((f) => conditionTreeTally(this.formData[f.key], (f.conditionGroup && f.conditionGroup.valuelessOperators) || []).unfinished > 0)
		},

		/** Whether all required fields have a non-empty value (hidden fields are skipped) */
		requiredFieldsFilled() {
			return this.missingRequiredFields.length === 0
		},

		/**
		 * The footer line naming the empty required fields, or '' when there is
		 * nothing to name. The labels are already translated by the caller or the
		 * schema; Vue escapes them when rendering.
		 *
		 * @return {string}
		 */
		missingRequiredLabel() {
			if (this.missingRequiredFields.length === 0) {
				return ''
			}
			const fields = this.missingRequiredFields.map((f) => f.label || f.key).join(', ')
			return translateUnescaped('nextcloud-vue', 'Fill in: {fields}', { fields })
		},

		/** Whether every `json` widget currently parses successfully */
		jsonFieldsValid() {
			return Object.keys(this.jsonErrors).every((k) => !this.jsonErrors[k])
		},

		/**
		 * The schema's `x-openregister-extends-form` declarations — properties
		 * whose chosen value brings further fields with it.
		 *
		 * Empty for the overwhelming majority of schemas, which is what keeps
		 * the whole mechanism free: no declaration, no fetch, no watcher work.
		 *
		 * @return {Array<{key: string, config: object}>} The declarations.
		 */
		extendsDeclarations() {
			return this.fields ? [] : extendsFormDeclarations(this.schema)
		},

		/**
		 * A stable signature of every driving property's current value.
		 *
		 * Watched instead of the individual fields so one handler covers a
		 * schema with several declarations, and so re-selecting the same value
		 * does not re-fetch.
		 *
		 * @return {string} The signature ('' when nothing is chosen).
		 */
		dynamicDriverToken() {
			return this.extendsDeclarations
				.map(({ key }) => `${key}=${this.dynamicDriverValue(this.formData[key])}`)
				.join('&')
		},

		/**
		 * The schema's `x-openregister-prefill` declarations — properties
		 * whose chosen record answers OTHER fields of this same form.
		 *
		 * Create mode only. In edit mode a blank field is a decision someone
		 * already made about an existing record, and filling it because the
		 * case type has an opinion would rewrite that decision on open.
		 *
		 * @return {Array<{key: string, config: object}>} The declarations.
		 */
		prefillDecls() {
			if (this.fields || !this.isCreateMode) {
				return []
			}
			return prefillDeclarations(this.schema)
		},

		/**
		 * A stable signature of every prefilling property's current value.
		 *
		 * @return {string} The signature; changes drive a prefill.
		 */
		prefillDriverToken() {
			return this.prefillDecls
				.map(({ key }) => `${key}=${this.dynamicDriverValue(this.formData[key])}`)
				.join('&')
		},

		/**
		 * Every property whose `x-relation-filter` points at another FIELD of
		 * this same form, paired with that field's key.
		 *
		 * `{ caseType: '@object.caseType' }` on a `status` picker says "only
		 * the statuses of the case type chosen above". Only `@object.<key>`
		 * tokens qualify: a literal value or `@objectId` cannot change while
		 * the dialog is open, so neither can invalidate an option list.
		 *
		 * @return {Array<{key: string, drivers: string[]}>} Field key => the form keys it depends on.
		 */
		/**
		 * A signature of the values every dependent-values table reads.
		 *
		 * @return {string} A change means some dependent field may hold a value it no longer allows.
		 */
		dependentValuesToken() {
			return this.resolvedFields
				.map((field) => this.dependentValuesOf(field))
				.filter(Boolean)
				.map((decl) => `${decl.controlledBy}=${JSON.stringify(this.formData[decl.controlledBy] ?? null)}`)
				.join('&')
		},

		relationFilterDecls() {
			const properties = (this.schema && this.schema.properties) || {}
			const decls = []
			for (const [key, prop] of Object.entries(properties)) {
				const filter = prop && prop['x-relation-filter']
				if (!filter || typeof filter !== 'object') {
					continue
				}
				const drivers = Object.values(filter)
					.filter((v) => typeof v === 'string' && v.startsWith('@object.'))
					.map((v) => v.slice('@object.'.length))
				if (drivers.length > 0) {
					decls.push({ key, drivers })
				}
			}
			return decls
		},

		/**
		 * A signature of the values concept-scheme fields take as their context.
		 *
		 * @return {string} A change means some coded field's options are stale.
		 */
		codedContextToken() {
			return this.resolvedFields
				.filter((f) => f.codeList && f.codeList.contextProperty)
				.map((f) => `${f.key}:${String(this.formData[f.codeList.contextProperty] ?? '')}`)
				.join('&')
		},

		/**
		 * A stable signature of every value a relation filter depends on.
		 *
		 * @return {string} The signature; a change means some picker's options are stale.
		 */
		relationFilterToken() {
			return this.relationFilterDecls
				.flatMap(({ drivers }) => drivers)
				.map((key) => `${key}=${this.dynamicDriverValue(this.formData[key])}`)
				.join('&')
		},

		/**
		 * Fields derived from `dynamicProperties`, through the SAME engine the
		 * schema's own fields go through — so a definition gets its widget,
		 * enum labels, validation and description handling from one place
		 * rather than a parallel implementation that drifts.
		 *
		 * @return {object[]} The dynamic fields, ordered after the schema's own.
		 */
		dynamicFields() {
			if (Object.keys(this.dynamicProperties).length === 0) {
				return []
			}
			const fields = fieldsFromSchema(
				{ properties: this.dynamicProperties, required: this.dynamicRequired },
				{ translate: this.cnTranslate },
			)
			return fields.map((field) => this.withDeclaredSection(field))
		},

		/**
		 * `fieldOverrides` with the served layout laid over it, key by key:
		 * what the layout says for a field wins, what it leaves out stays.
		 *
		 * @return {object} The per-field overrides the form is built with.
		 * @spec openspec/specs/form-dialog/spec.md#requirement-a-form-takes-a-layout-served-for-a-chosen-value
		 */
		effectiveFieldOverrides() {
			const served = this.servedOverrides || {}
			if (Object.keys(served).length === 0) {
				return this.fieldOverrides
			}
			const merged = { ...(this.fieldOverrides || {}) }
			for (const [key, override] of Object.entries(served)) {
				merged[key] = { ...(merged[key] || {}), ...override }
			}
			return merged
		},

		/**
		 * The value of the field `layoutFrom` follows, as a string ('' when
		 * unset or when no layout is asked for).
		 *
		 * @return {string} The driving value.
		 */
		servedLayoutDriver() {
			const key = this.layoutFrom && typeof this.layoutFrom.key === 'string' ? this.layoutFrom.key : ''
			if (key === '') {
				return ''
			}
			return this.dynamicDriverValue(this.formData[key])
		},

		/**
		 * The value of the field `draftFrom` follows, as a string ('' when
		 * unset, when no draft is asked for, or when editing a record).
		 *
		 * @return {string} The driving value.
		 */
		servedDraftDriver() {
			const key = this.draftFrom && typeof this.draftFrom.key === 'string' ? this.draftFrom.key : ''
			if (key === '' || !this.isCreateMode) {
				return ''
			}
			return this.dynamicDriverValue(this.formData[key])
		},

		/**
		 * The resolved field keys as one string, so a watcher sees when the
		 * form goes from no fields to its fields (see `resolvedFieldKeys`).
		 *
		 * @return {string}
		 */
		resolvedFieldKeys() {
			return this.resolvedFields.map((field) => field.key).join('\u0000')
		},

		resolvedFields() {
			// Manual fields take priority
			const base = this.fields
				? this.fields.map(fieldWithOptionsFrom)
				: fieldsFromSchema(this.schema, {
						exclude: this.excludeFields,
						include: this.includeFields,
						overrides: this.effectiveFieldOverrides,
						hideTenant: true,
						form: true,
						translate: this.cnTranslate,
						language: getLanguage(),
					}).concat(this.dynamicFields)

			// `readOnlyOnEdit`: a field that may be set on create only (a segment's audience).
			const editable = this.isCreateMode
				? base
				: base.map((field) => (field.readOnlyOnEdit === true ? { ...field, readOnly: true } : field))
			// `readOnlyWhen`: a condition on the form's own data locks the field.
			const conditional = editable.map((field) => (
				field.readOnlyWhen && conditionHolds(field.readOnlyWhen, this.formData, field.key)
					? { ...field, readOnly: true, readOnlyReason: field.readOnlyHint || '' }
					: field
			))
			// `requiredFields`: the host requires these too.
			const marked = this.requiredFields.length
				? conditional.map((field) => (this.requiredFields.includes(field.key) ? { ...field, required: true } : field))
				: conditional
			// Render locked fields (parent references seeded via initialData) as
			// read-only so the disabled binding on every widget branch applies.
			if (!this.lockedFields.length) {
				return marked
			}
			return marked.map((field) => (
				this.lockedFields.includes(field.key)
					? { ...field, readOnly: true }
					: field
			))
		},

		/**
		 * Fields filtered through their per-field `condition` / `visibleWhen`
		 * descriptor. Fields without a condition are always visible.
		 *
		 * The template iterates this computed instead of `resolvedFields`,
		 * so hidden fields don't render at all. A watcher (below) clears
		 * the form-data value for any field that transitions from visible
		 * to hidden, so stale state is never submitted.
		 *
		 * @return {object[]} The visible subset of `resolvedFields`.
		 */
		visibleFields() {
			return this.resolvedFields
				.filter((field) => shouldShow(field, this.formData))
				// `optionsFrom.hideWhenEmpty`: a select whose source gives nothing
				// for the current values is left out (a type without formats).
				.filter((field) => !(field.optionsFrom && field.optionsFrom.hideWhenEmpty === true && Array.isArray(this.sourcedOptions[field.key]) && this.sourcedOptions[field.key].length === 0))
				// `requiredWhen`: required while its condition holds, so the
				// asterisk, the board look's aria-required and validation follow.
				.map((field) => (field.requiredWhen ? { ...field, required: this.requiredFields.includes(field.key) || conditionHolds(field.requiredWhen, this.formData, field.key) } : field))
				.map((field) => this.applySemanticResolution(field))
				.map((field) => this.degradeUnresolvableReference(field))
				.map((field) => this.applyCodePicker(field))
		},

		/**
		 * The sections a reader can fold: those with `sectionCollapsed` on one
		 * of their fields (`true` opens them folded, `false` open).
		 *
		 * @return {Array<string>}
		 * @spec openspec/specs/form-dialog/spec.md#requirement-a-section-can-be-folded
		 */
		foldableSections() {
			return [...new Set(this.resolvedFields
				.filter((field) => typeof field.section === 'string' && field.section !== '' && typeof field.sectionCollapsed === 'boolean')
				.map((field) => field.section))]
		},

		/**
		 * The section headings, keyed by the field that opens each: a field
		 * whose `section` (set through `fieldOverrides`) differs from the
		 * visible field before it starts a group. Sections follow the field
		 * order; the heading goes through the app's translate function.
		 *
		 * @return {Object<string, string>} Field key to heading.
		 */
		sectionStarts() {
			const starts = {}
			let current = ''
			for (const field of this.visibleFields) {
				const section = typeof field.section === 'string' ? field.section : ''
				if (section !== '' && section !== current) {
					starts[field.key] = typeof this.cnTranslate === 'function' ? this.cnTranslate(section) : section
				}
				current = section
			}
			return starts
		},

		/**
		 * The schema properties that hold the record's tenant, which the form
		 * hides (see `isTenantProperty`) and fills itself: from the record
		 * being edited, else the tenant context the app provides. A key a `fieldOverrides[key].hidden === false`
		 * brings back is a normal field again and is not listed here.
		 *
		 * @return {string[]} The hidden tenant property keys.
		 */
		tenantKeys() {
			if (this.fields || !this.schema || !this.schema.properties) {
				return []
			}
			return Object.entries(this.schema.properties)
				.filter(([key, prop]) => {
					const override = this.fieldOverrides && this.fieldOverrides[key]
					return !(override && override.hidden === false) && isTenantProperty(key, prop)
				})
				.map(([key]) => key)
		},
	},

	watch: {
		/**
		 * A controlling field changed: clear what a dependent field holds
		 * that its new table row does not allow (`x-openregister-dependent-values`).
		 *
		 * @spec openspec/specs/form-dialog/spec.md#requirement-a-field-offers-only-the-values-its-controlling-field-allows
		 */
		dependentValuesToken() {
			for (const field of this.resolvedFields) {
				const allowed = this.dependentAllowed(field)
				if (allowed === null) {
					continue
				}
				const value = this.formData[field.key]
				const plain = (v) => String(v && typeof v === 'object' ? (v.id ?? v.value) : v)
				if (Array.isArray(value)) {
					const kept = value.filter((v) => allowed.includes(plain(v)))
					if (kept.length !== value.length) {
						this.updateField(field.key, kept)
					}
				} else if (value !== null && value !== undefined && value !== '' && !allowed.includes(plain(value))) {
					this.updateField(field.key, null)
				}
			}
		},

		/**
		 * Keep the draft in step with what is typed.
		 *
		 * Deep, because a field writes into `formData[key]` rather than
		 * replacing the object. Debounced in the mixin so a long form is not
		 * one storage write per keystroke.
		 */
		formData: {
			deep: true,
			handler(values) {
				// Nothing is written while a draft is being offered: the user
				// has not chosen yet, and overwriting the stored draft with the
				// empty form they are looking at would destroy the thing they
				// are about to be asked about.
				if (!this.formDraftKey || this.draftOffer !== null) {
					return
				}

				// 🔴 ONLY A PERSON'S CHANGE IS WORTH A DRAFT. The form fills
				// in values by itself after it opens (an input reporting its
				// value back, normalised dates, defaults, the organisation),
				// and each of those used to write a draft and say "Saved just
				// now" on a dialog nobody had touched. A field counts once a
				// person edited it AND it differs from what the form opened
				// with, so undoing the edit drops the draft again.
				const edited = Object.keys(this.touchedFields || {}).filter((key) => this.touchedFields[key])
				if (!hasDraftChanges(values, this.draftBaseline, edited)) {
					this.settleUnchangedDraft(this.formDraftKey)
					return
				}

				this.scheduleDraftWrite(this.formDraftKey, values)
			},
		},

		/**
		 * Re-seed the form when the record changes — WITHOUT discarding
		 * edits the user has already made to the record now arriving.
		 *
		 * A host can bind `item` to a value that is not resolved yet:
		 * CnDetailPage binds it to `currentObject`, a read of the object
		 * store that is `null` until the page's own fetch lands. The dialog
		 * therefore opens over a record that has not arrived, renders every
		 * field blank (a null `item` is create mode), and re-seeds when the
		 * record shows up. Re-seeding wholesale at that point overwrites
		 * whatever was typed in between, so Save submits the PRISTINE record
		 * and the edit is lost with a 200 and no error anywhere.
		 *
		 * Seed from the record, then put the user's own values back on top:
		 * untouched fields take the record's value (a whole-object PUT must
		 * not blank them), touched fields keep what the user typed.
		 *
		 * @param {object|null} newItem The record now bound.
		 * @param {object|null} oldItem The record previously bound.
		 */
		item: {
			immediate: true,
			/**
			 * Re-seed the form from the record now bound.
			 *
			 * @param {object|null} newItem The record now bound.
			 * @param {object|null} oldItem The record previously bound.
			 * @return {void}
			 * @spec openspec/specs/dynamic-answers-on-edit/spec.md#requirement-the-edit-form-shows-the-stored-answers
			 */
			handler(newItem, oldItem) {
				// Scoped to the record the values were typed into. Swapping
				// the dialog to a DIFFERENT record starts from that record,
				// so an edit can never leak from one row onto another.
				const pending = this.isSameRecord(oldItem, newItem)
					? this.pendingUserEdits()
					: null
				this.initFormData(newItem)
				this.reseedDynamicAnswers()
				this.restoreUserEdits(pending)
			},
		},

		/**
		 * A new-item form that opened before its schema had any fields is
		 * seeded once the fields arrive.
		 *
		 * CnIndexPage mounts the dialog as soon as Add is pressed, and on a
		 * page reached through the app's own navigation the schema can still
		 * be on its way. The `item` watcher then seeds `formData` from zero
		 * fields: every `default` is lost, a conditionGroup is not a group,
		 * and the footer asks for a field that should have opened filled
		 * (pipelinq's New segment opened without its Audience in about one
		 * run in six). Only the zero-fields case: a form that already had
		 * fields keeps what it holds when more arrive (dynamic fields seed
		 * themselves). What was typed in the meantime is kept, as in the
		 * `item` watcher.
		 *
		 * @param {string} keys The resolved field keys now, joined.
		 * @param {string} oldKeys The resolved field keys before, joined.
		 * @return {void}
		 */
		resolvedFieldKeys(keys, oldKeys) {
			if (this.item || oldKeys !== '' || keys === '') {
				return
			}
			const pending = this.pendingUserEdits()
			this.initFormData(null)
			this.restoreUserEdits(pending)
		},

		/**
		 * Load the fields a newly-chosen driving value brings with it.
		 *
		 * Immediate, because edit mode opens with the value already set and
		 * the stored answers are unreadable without their definitions.
		 *
		 * @param {string} token The new driver signature.
		 */
		dynamicDriverToken: {
			immediate: true,
			handler(token) {
				this.loadDynamicProperties(token)
			},
		},

		/**
		 * Ask for the layout of a newly chosen driving value. Immediate, so a
		 * form opened with the value already set is laid out at once.
		 *
		 * @param {string} value The new driving value.
		 */
		servedLayoutDriver: {
			immediate: true,
			handler(value) {
				this.loadServedLayout(value)
			},
		},

		/**
		 * Ask `draftFrom` for a draft whenever its driving value changes.
		 *
		 * @param {string} value The new driving value.
		 */
		servedDraftDriver: {
			immediate: true,
			handler(value) {
				this.loadServedDraft(value)
			},
		},

		/**
		 * Prefill the fields the chosen record answers.
		 *
		 * NOT immediate, unlike the definitions watcher above. Immediate would
		 * fire once on open with an empty driver and, worse, would run against
		 * whatever `initialData` seeded — so a value a caller passed in
		 * deliberately could be treated as "empty enough" on the very first
		 * tick. Prefill is a response to a person choosing something.
		 *
		 * @param {string} token The new driver signature.
		 */
		prefillDriverToken(token) {
			this.applyPrefill(token)
		},

		/**
		 * Refetch a scoped picker's options when the value it is scoped BY
		 * changes.
		 *
		 * `fetchReferenceOptions` resolves `x-relation-filter` against the
		 * live form data, and `initAsyncFields` calls it once, at open. On a
		 * CREATE the form is empty at that moment, so `@object.caseType`
		 * resolves to nothing, the filter entry is dropped ("unfiltered beats
		 * an empty picker") and the fetch returns the first hundred rows of
		 * the referenced schema. Nothing ever fetched again, so choosing a
		 * case type left the status picker offering every case type's
		 * statuses, four of them named "Received" with nothing to tell them
		 * apart. Reported against dossiq's New case form; the same shape sits
		 * on four more of its shipped properties.
		 *
		 * NOT immediate. The open-time load is `initAsyncFields`'s job, and
		 * firing here as well would send two identical requests on every open.
		 *
		 * The new signature is not read: which fields to refetch comes from
		 * `relationFilterDecls`, and the values themselves are resolved from
		 * `formData` by `fetchReferenceOptions`.
		 */
		codedContextToken() {
			// Ask again for the options that follow another field. The chosen
			// value is kept and marked, never cleared behind the user's back.
			for (const field of this.resolvedFields) {
				if (field.codeList && field.codeList.contextProperty && this.asyncState[field.key]) {
					this.loadAsyncOptions(field, '')
				}
			}
		},

		relationFilterToken() {
			const stale = new Set(this.relationFilterDecls.map(({ key }) => key))
			if (stale.size === 0) {
				return
			}

			// The TRANSFORMED fields, the same list initAsyncFields iterates:
			// a resolved cross-app semantic reference is a `$ref` picker by
			// then and scopes itself the same way.
			for (const field of this.resolvedFields.map((f) => this.applySemanticResolution(f))) {
				if (!stale.has(field.key)) {
					continue
				}
				if (!this.isAsyncEnum(field) && !this.isAsyncItemsEnum(field)) {
					continue
				}
				// OPTIONS ONLY, the value is left alone. Clearing a selection
				// that the new scope no longer offers looks tempting, and it
				// would fight `applyPrefill`: `x-openregister-prefill` reacts
				// to the same change, runs from a watcher declared above this
				// one, and its whole job is to WRITE the field this one would
				// then blank. Where a prefill exists it replaces the stale
				// value already; where none does, a value the picker cannot
				// show is the pre-existing behaviour and not what was reported.
				this.loadAsyncOptions(field, '')
			}
		},

		visibleFields(newFields, oldFields) {
			if (!Array.isArray(oldFields)) {
				return
			}
			const newKeys = new Set(newFields.map((f) => f.key))
			for (const oldField of oldFields) {
				if (!newKeys.has(oldField.key) && Object.hasOwn(this.formData, oldField.key)) {
					delete this.formData[oldField.key]
					if (Object.hasOwn(this.errors, oldField.key)) {
						delete this.errors[oldField.key]
					}
					if (Object.hasOwn(this.jsonErrors, oldField.key)) {
						delete this.jsonErrors[oldField.key]
					}
					if (Object.hasOwn(this.jsonDrafts, oldField.key)) {
						delete this.jsonDrafts[oldField.key]
					}
				}
			}
		},
	},

	created() {
		// 🔴 OFFERED, NEVER APPLIED. The values are held and the user decides.
		// Silently refilling a form is how somebody submits last week's answers
		// without noticing they were there, and a form that fills itself is
		// indistinguishable from one the server prefilled.
		// A draft stored under `anonymous` was written by a page that did not
		// know who was typing. Once somebody is signed in it is removed, never
		// offered: it may be another person's.
		if (this.formDraftKey && this.draftUserOwner) {
			clearAnonymousDrafts()
		}
		if (this.formDraftKey) {
			this.draftOffer = readDraft(this.formDraftKey, {
				objectUpdated: (this.item?.updated || this.item?.['@self']?.updated || ''),
			})
		}

		// Non-reactive cache of built enum option lists, keyed by field key.
		// Kept off `data` so Vue doesn't make the option objects reactive —
		// stable identity is what lets NcSelect recognise the selected option.
		this._enumOptionCache = {}
		// ADR-048: resolve any cross-app semantic-reference URIs once, up
		// front. Async — fields render disabled (loading) until each URI
		// resolves, then re-render as a picker (resolved) or disabled+tooltip
		// (unresolved).
		this.resolveSemanticReferences()
		this.loadRecordTemplates()
		this.watchPhoneWidth()
	},

	beforeUnmount() {
		if (this._phoneQuery) {
			this._phoneQuery.removeEventListener?.('change', this._onPhoneQuery)
		}
		for (const state of Object.values(this.asyncState)) {
			if (state.searchTimeout) {
				clearTimeout(state.searchTimeout)
			}
		}
		if (this.closeTimeout) {
			clearTimeout(this.closeTimeout)
		}
	},

	methods: {
		/**
		 * Follow the phone breakpoint, so the dialog asks for its full size on a phone.
		 *
		 * @spec openspec/specs/phone-width-layout/spec.md#requirement-forms-are-full-screen-at-phone-width
		 */
		watchPhoneWidth() {
			const query = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
				? window.matchMedia('(max-width: 640px)')
				: null
			if (!query) {
				return
			}
			this._phoneQuery = query
			this._onPhoneQuery = (event) => {
				this.phoneWidth = Boolean(event.matches)
			}
			this.phoneWidth = Boolean(query.matches)
			query.addEventListener?.('change', this._onPhoneQuery)
		},

		/**
		 * A `resource` field's scope with its `value` token read against the
		 * page's object: `@object.caseType` on a case's page is that case's type,
		 * by id when it is a relation. An unreadable token leaves the value
		 * empty, which offers every row rather than none.
		 *
		 * @param {object} field A resolved field descriptor.
		 * @return {object|null} The scope for CnResourceSelect.
		 */
		resourceScope(field) {
			const scope = field && field.resource && field.resource.scope
			if (!scope || typeof scope !== 'object' || !scope.field) {
				return null
			}
			const ctx = resolveObjectTokenContext(this.cnObjectContext, this.cnDetailObjectContext) || {}
			let value = typeof scope.value === 'string' ? resolveFilterValue(scope.value, ctx) : scope.value
			if (value && typeof value === 'object') {
				value = value.id || (value['@self'] && value['@self'].id) || ''
			}
			value = typeof value === 'string' && !value.startsWith('@') ? value : (typeof value === 'number' ? String(value) : '')
			return { ...scope, value }
		},

		/**
		 * Writes an answer a registered field component sets beside its own
		 * value, such as a stage's order next to the stage.
		 *
		 * @spec openspec/specs/form-dialog/spec.md
		 * @param {{key: string, value: unknown}} payload The answer to write.
		 */
		setFieldFromWidget(payload) {
			const key = payload && payload.key
			if (typeof key !== 'string' || key === '') {
				return
			}
			this.updateField(key, payload.value)
		},

		/**
		 * Resolve the registered component a field's `widget` names: the v2
		 * registry (any entry with a `component`) first, then the legacy
		 * customComponents map. Built-in widget names never resolve here.
		 *
		 * @param {object} field A resolved field descriptor.
		 * @return {object|null} Vue component, or null.
		 */
		resolveFieldComponent(field) {
			const name = field && field.widget
			if (typeof name !== 'string' || name === '' || BUILT_IN_WIDGETS.has(name)) {
				return null
			}
			const entry = this.cnRegistry && this.cnRegistry[name]
			if (entry && entry.component) {
				return entry.component
			}
			const legacy = this.cnCustomComponents && this.cnCustomComponents[name]
			// A bare function in the legacy map is a handler, not a component.
			return legacy && typeof legacy === 'object' ? legacy : null
		},

		/**
		 * The registered component a field shows under its control
		 * (`hintWidget`), or null.
		 *
		 * @spec openspec/specs/form-dialog/spec.md
		 * @param {object} field A resolved field descriptor.
		 * @return {object|null} Vue component, or null.
		 */
		resolveHintComponent(field) {
			const name = field && field.hintWidget
			return typeof name === 'string' && name !== '' ? this.resolveFieldComponent({ widget: name }) : null
		},

		/**
		 * The filters a select-or-create picker scopes its options by
		 * (`pickerFilter`), each `@answer.<key>` replaced by that form value.
		 * The picker drops empty entries, so an unanswered field scopes to nothing.
		 *
		 * @spec openspec/specs/form-dialog/spec.md
		 * @param {object} field A resolved field descriptor.
		 * @return {object} The filters.
		 */
		pickerFilters(field) {
			const filter = field && field.pickerFilter
			return filter && typeof filter === 'object' && !Array.isArray(filter) ? resolveFormTokens(filter, this.formData) : {}
		},

		/**
		 * The dialog a reference field creates its objects with: the component
		 * of the `kind: 'modal'` registry entry its `createModal` names, or null.
		 *
		 * @spec openspec/specs/form-dialog/spec.md
		 * @param {object} field A resolved field descriptor.
		 * @return {object|null} The dialog component, or null.
		 */
		fieldCreateModal(field) {
			const key = field && field.createModal
			if (typeof key !== 'string' || key === '') {
				return null
			}
			const entry = (this.cnRegistry || {})[key]
			return entry && entry.kind === 'modal' && entry.component ? entry.component : null
		},

		/**
		 * Mount a field's create dialog on top of this form. Its `created`
		 * or `close` takes it down again.
		 *
		 * @param {object} component The dialog component.
		 * @param {object} props Its props and `onCreated` / `onClose` listeners.
		 * @return {void}
		 */
		mountFieldCreate(component, props) {
			const done = (handler) => (...args) => {
				this.fieldCreate = null
				return handler(...args)
			}
			this.fieldCreate = { component, props: { ...props, onCreated: done(props.onCreated), onClose: done(props.onClose) } }
		},

		/**
		 * Resolve a field's reference integration widget, if any.
		 * Returns the integration's single-entity widget component
		 * (AD-19 fallback to its main `widget`) when the field
		 * declares a `referenceType` that maps to a registered
		 * integration; null otherwise.
		 *
		 * @param {object} field A resolved field descriptor.
		 * @return {object|null} Vue component, or null.
		 */
		resolveReferenceWidget(field) {
			if (!field || typeof field.referenceType !== 'string' || field.referenceType === '') {
				return null
			}
			if (typeof this.getRegistryIntegration === 'function' && this.getRegistryIntegration(field.referenceType) === null) {
				return null
			}
			return this.resolveRegistryWidget(field.referenceType, 'single-entity')
		},

		/**
		 * Props passed to a reference integration widget: the current
		 * value, the rendering surface, and the object context (from
		 * the `referenceContext` prop).
		 *
		 * @param {object} field A resolved field descriptor.
		 * @return {object} Props object for the widget component.
		 */
		referenceWidgetProps(field) {
			return {
				surface: 'single-entity',
				value: this.formData[field.key],
				field,
				...(this.referenceContext || {}),
			}
		},

		/**
		 * Resolve every distinct cross-app semantic-reference URI (ADR-048)
		 * declared by the schema's fields against OpenRegister's discovery
		 * endpoint. Fires once per URI (deduped via `semanticResolutions`),
		 * kicked off from `created()`. Each entry moves 'loading' → 'done';
		 * while loading, the field renders disabled. Never throws.
		 *
		 * @return {void}
		 */
		resolveSemanticReferences() {
			const uris = new Set()
			for (const field of this.resolvedFields) {
				if (field && typeof field.referenceSemanticType === 'string' && field.referenceSemanticType !== '') {
					uris.add(field.referenceSemanticType)
				}
			}
			for (const uri of uris) {
				if (this.semanticResolutions[uri]) {
					continue
				}
				this.semanticResolutions[uri] = { status: 'loading', resolved: false }
				this.resolveSemanticReference(uri).then((result) => {
					this.semanticResolutions[uri] = { status: 'done', ...result }
					// Re-init async fields so a newly-resolved reference picker
					// starts fetching its options, and resolve any edit-mode
					// label for a value already stored on the field.
					if (result.resolved) {
						this.initAsyncFields()
						this.resolveInitialReferenceLabels()
					}
				})
			}
		},

		/**
		 * Resolve one semantic-type URI through the page-wide answer
		 * (`utils/semanticResolve.js`). Degrades to `{ resolved: false }` on
		 * any error (including a 404 when the route isn't present yet) —
		 * never crashes the form.
		 *
		 * @spec openspec/specs/semantic-resolve-once-per-page/spec.md#requirement-a-semantic-type-is-resolved-once-per-page
		 * @param {string} uri The canonical semantic-type URI.
		 * @return {Promise<{resolved: boolean, registerSlug: string|null, schemaSlug: string|null, appId: string|null}>}
		 */
		resolveSemanticReference(uri) {
			// One request per URI per page, shared by every form (semanticResolve.js).
			return resolveSemanticType(uri)
		},

		/**
		 * Whether a semantic-reference field's URI has resolved to an
		 * installed provider schema. False while loading or when nothing
		 * implements the URI.
		 *
		 * @param {object} field A resolved field descriptor.
		 * @return {boolean}
		 */
		isSemanticResolved(field) {
			if (!field || !field.referenceSemanticType) {
				return false
			}
			const entry = this.semanticResolutions[field.referenceSemanticType]
			return !!(entry && entry.status === 'done' && entry.resolved)
		},

		/**
		 * Whether a semantic-reference field's URI is still being resolved.
		 *
		 * @param {object} field A resolved field descriptor.
		 * @return {boolean}
		 */
		isSemanticLoading(field) {
			if (!field || !field.referenceSemanticType) {
				return false
			}
			const entry = this.semanticResolutions[field.referenceSemanticType]
			return !entry || entry.status === 'loading'
		},

		/**
		 * Tooltip / helper copy for an unresolved semantic-reference field:
		 * "Install {App} to pick a {Type}." `Type` is
		 * derived from the URI's last path segment; the app label from
		 * `referenceSemanticApp`, or a shorter sentence naming only the type
		 * when the property names no provider.
		 *
		 * @param {object} field A resolved field descriptor.
		 * @return {string}
		 */
		semanticUnavailableText(field) {
			const uri = (field && field.referenceSemanticType) || ''
			const segment = uri.split(/[/#]/).filter(Boolean).pop() || uri
			const typeLabel = segment || t('nextcloud-vue', 'this reference')
			const appLabel = (field && field.referenceSemanticApp) || ''
			// TWO SENTENCES, NOT ONE WITH A FALLBACK NOUN. The single template
			// read "The {appLabel} app that provides {typeLabel} is not
			// installed." and the no-app case substituted the literal
			// "supporting app", so a property that names no provider rendered
			// "The supporting app app that provides Requester is not
			// installed." A filler noun that has to fit a slot built for a
			// proper name is how a doubled word ships. Where a provider IS
			// named the string can say what to do about it; where none is,
			// naming the missing type is all that is true.
			if (appLabel !== '') {
				return t('nextcloud-vue', 'Install {appLabel} to pick a {typeLabel}.', { appLabel, typeLabel })
			}

			return t('nextcloud-vue', 'No installed app provides {typeLabel}.', { typeLabel })
		},

		/**
		 * Transform a resolved cross-app semantic-reference field (ADR-048)
		 * into a normal `$ref` reference field so it flows through the
		 * existing searchable-object-picker machinery, but pointed at the
		 * PROVIDER'S register (cross-app — the provider lives in another
		 * app's register). Unresolved/loading fields and non-semantic fields
		 * are returned unchanged.
		 *
		 * @param {object} field A resolved field descriptor.
		 * @return {object} The (possibly transformed) field.
		 */
		applySemanticResolution(field) {
			// A field the manifest draws as a party picker searches its own
			// `sources`; the semantic provider does not replace it.
			if (!field || !field.referenceSemanticType || field.widget === 'party') {
				return field
			}
			const entry = this.semanticResolutions[field.referenceSemanticType]
			if (!entry || entry.status !== 'done' || !entry.resolved) {
				return field
			}
			return {
				...field,
				widget: 'select',
				// Carry the provider register on the reference so the fetch
				// targets registerSlug (cross-app), not the form's own register.
				reference: { schema: entry.schemaSlug, multiple: false, register: entry.registerSlug },
			}
		},

		/**
		 * The id of a record, wherever it carries one. An OpenRegister
		 * object holds its id in `@self`, not only at the top level.
		 *
		 * @param {object|null} record The record to read.
		 * @return {string} The id, or '' when the record has none.
		 */
		recordId(record) {
			if (!record || typeof record !== 'object') {
				return ''
			}
			return String(record.id ?? record['@self']?.id ?? record.uuid ?? '')
		},

		/**
		 * Whether two `item` values are the same record, for the purpose of
		 * carrying pending edits across a re-seed.
		 *
		 * A record ARRIVING (null/id-less -> record) is the same record as
		 * far as the user is concerned: they are filling in the form that is
		 * already on screen. Two different ids are not.
		 *
		 * @param {object|null} oldItem The record previously bound.
		 * @param {object|null} newItem The record now bound.
		 * @return {boolean} True when edits may be carried over.
		 */
		isSameRecord(oldItem, newItem) {
			const oldId = this.recordId(oldItem)
			if (oldId === '') {
				return true
			}
			return oldId === this.recordId(newItem)
		},

		/**
		 * Snapshot the fields the user has edited by hand, so a record that
		 * arrives later can be merged UNDER them rather than over them.
		 *
		 * @return {object|null} The pending edits, or null when there are none.
		 */
		pendingUserEdits() {
			const keys = Object.keys(this.touchedFields || {})
			if (keys.length === 0) {
				return null
			}
			const edits = {}
			for (const key of keys) {
				if (Object.hasOwn(this.formData, key)) {
					edits[key] = this.formData[key]
				}
			}
			return Object.keys(edits).length > 0 ? edits : null
		},

		/**
		 * Re-apply edits captured by `pendingUserEdits()` after a re-seed,
		 * restoring their touched state with them.
		 *
		 * @param {object|null} edits The snapshot to re-apply.
		 * @return {void}
		 */
		restoreUserEdits(edits) {
			if (!edits) {
				return
			}
			for (const key of Object.keys(edits)) {
				this.formData[key] = edits[key]
				this.touchedFields[key] = true
			}
		},

		initFormData(item) {
			if (item) {
				// Edit mode: clone item data, then normalise persisted
				// date/datetime values so an untouched field re-submits a
				// schema-valid value (the backend stores date-times
				// space-separated without a timezone, which would otherwise
				// fail the schema's `date-time` format on save).
				this.formData = spreadDottedFields(JSON.parse(JSON.stringify(item)), this.resolvedFields)
				this.normalizePersistedDates()
			} else {
				// Create mode: initialize with field defaults
				const data = {}
				for (const field of this.resolvedFields) {
					const tokenDefault = field.defaultToken ? resolveDefaultToken(field.defaultToken, field) : null
					if (field.default !== null && field.default !== undefined) {
						const resolved = resolveFilterValue(field.default, { object: this.initialData || {}, me: this.meProfile })
						// A token that cannot resolve yet (the e-mail, until the profile loads) is not a value.
						data[field.key] = typeof resolved === 'string' && resolved === field.default && resolved.startsWith('@') ? null : resolved
					} else if (tokenDefault !== null) {
						// `x-default: current-language` / `current-timezone`:
						// a NEW object starts with the user's own value.
						data[field.key] = tokenDefault
					} else if (field.widget === 'checkbox') {
						data[field.key] = false
					} else if (field.widget === 'tags' || field.widget === 'multiselect' || field.widget === 'user-multiselect' || field.widget === 'group-multiselect') {
						data[field.key] = []
					} else if (field.widget === 'code') {
						data[field.key] = ''
					} else if (field.widget === 'file' && field.file && field.file.multiple) {
						data[field.key] = []
					} else {
						data[field.key] = null
					}
				}
				// Seed create-mode values (parent pre-link from a detail page).
				for (const key of Object.keys(this.initialData || {})) {
					if (this.initialData[key] !== undefined) {
						data[key] = this.initialData[key]
					}
				}
				this.formData = data
			}
			this.openedWith = this.item ? {} : openingValues(this.formData)
			// A condition group opens as a group: a stored bare condition or list reads as one AND group.
			for (const field of this.resolvedFields) {
				if (field.widget === 'conditionGroup') {
					this.formData[field.key] = asConditionGroup(this.formData[field.key])
				}
			}
			// Multi-tenancy auto-fill (multi-tenancy-context REQ-MT-4).
			// When the schema declares an `organisation` field and the
			// active form data does NOT already carry a value for it,
			// stamp the active organisation UUID from the shared
			// tenant context. Explicit values in `item` win — they are
			// already in `formData` at this point so the guard below
			// is correct on both create and edit paths.
			this._autofillTenant()
			this.errors = {}
			this.formError = null
			this.jsonDrafts = {}
			this.jsonErrors = {}
			this.hintInvalid = {}
			this.hintNodeErrors = {}
			this.touchedFields = {}
			this.assignedFrom = {}
			this.referenceLabels = {}
			this.initAsyncFields()
			this.resolveInitialReferenceLabels()
			// A new record opens with what the rules and defaults already know.
			if (!this.item) {
				this.runAssignments(null)
				this.loadProfileDefaults()
			}
			// What the form opened with. A draft is written only once a field
			// a person edited differs from this (see the `formData` watcher).
			// Not reactive: nothing renders from it.
			// Sections that open folded, and the starting value of each field
			// that is not stored (`stored: false`) from its `initialWhen`.
			this.foldedSections = [...new Set(this.resolvedFields.filter((f) => f.sectionCollapsed === true && f.section).map((f) => f.section))]
			for (const field of this.resolvedFields) {
				if (field.stored === false && field.initialWhen) {
					this.formData[field.key] = conditionHolds(field.initialWhen, this.formData, field.key)
				}
			}
			this.draftBaseline = JSON.parse(JSON.stringify(this.formData || {}))
		},

		/**
		 * Fill in `@me.displayName` / `@me.email` defaults the sync resolver could
		 * not (the e-mail is on the profile). Asked for once, and only when a default needs it.
		 *
		 * @return {Promise<void>}
		 */
		async loadProfileDefaults() {
			const needs = this.resolvedFields.filter((f) => typeof f.default === 'string' && /^@me\.(email|displayName)$/.test(f.default))
			if (needs.length === 0) {
				return
			}
			this.meProfile = await loadCurrentUserProfile()
			for (const field of needs) {
				const current = this.formData[field.key]
				const value = resolveFilterValue(field.default, { me: this.meProfile })
				if ((current === null || current === undefined || current === '') && !this.touchedFields[field.key] && value !== field.default) {
					this.formData[field.key] = value
				}
			}
		},

		/**
		 * For each reference field that already holds a UUID (edit mode),
		 * resolve its label so the select shows the current selection's human
		 * name. Runs after the options load; `resolveReferenceLabel` is a no-op
		 * once the label is cached (so it doesn't re-fetch what the options
		 * load already populated).
		 */
		resolveInitialReferenceLabels() {
			for (const field of this.resolvedFields.map((f) => this.applySemanticResolution(f))) {
				if (this.isReferenceField(field)) {
					const uuid = this.formData[field.key]
					if (uuid) {
						this.resolveReferenceLabel(field, uuid)
					}
				} else if (this.isReferenceArrayField(field)) {
					const uuids = this.formData[field.key]
					if (Array.isArray(uuids)) {
						for (const uuid of uuids) {
							this.resolveReferenceLabel(field, uuid)
						}
					}
				} else if (this.isUserField(field)) {
					const uid = this.formData[field.key]
					if (uid) {
						this.resolveUserLabel(uid)
					}
				} else if (this.isUserArrayField(field)) {
					const uids = this.formData[field.key]
					if (Array.isArray(uids)) {
						for (const uid of uids) {
							this.resolveUserLabel(uid)
						}
					}
				} else if (this.isGroupField(field) || this.isGroupArrayField(field)) {
					const value = this.formData[field.key]
					for (const gid of (Array.isArray(value) ? value : [value])) {
						if (gid) {
							this.resolveGroupLabel(gid)
						}
					}
				}
			}
		},

		/**
		 * The line under a choice drawn as a text input: the source's
		 * `missingText` when its `requiresApp` is missing, its `emptyText` when
		 * it answered with no options, else that the list could not be loaded.
		 *
		 * @param {object} field The field.
		 * @return {string} The hint.
		 * @spec openspec/specs/form-dialog/spec.md#requirement-a-source-from-a-missing-app-falls-back-to-a-text-field
		 */
		codedFallbackHint(field) {
			const from = field.optionsFrom
			if (optionsFromAppMissing(from) && typeof from.missingText === 'string' && from.missingText !== '') {
				return this.cnTranslate(from.missingText)
			}
			// A source that answered, with no options yet, did not fail to load.
			if (from && this.sourcedErrored[field.key] === false && typeof from.emptyText === 'string' && from.emptyText !== '') {
				return this.cnTranslate(from.emptyText)
			}
			return t('nextcloud-vue', 'The list of choices could not be loaded. Enter the value by hand.')
		},

		/**
		 * The options of an `optionsFrom` field whose label holds the query.
		 * The source is read once per dialog, and every option's label is
		 * cached so a held value shows by its label.
		 *
		 * @param {object} field The field.
		 * @param {string} query The search text.
		 * @return {Promise<Array<{id: (string|number), label: string}>>} The options, in the source's order.
		 * @spec openspec/specs/form-dialog/spec.md#requirement-a-select-field-can-read-its-options-from-a-source
		 */
		async fetchSourcedOptions(field, query) {
			// A source that reads another field (`@answer.<key>`) is read again
			// when that value changes: the cache is kept per resolved source.
			const from = resolveFormTokens(field.optionsFrom, this.formData)
			const signature = JSON.stringify(from)
			let all = this.sourcedSignatures[field.key] === signature ? this.sourcedOptions[field.key] : null
			if (!all) {
				let errored = false
				try {
					all = await loadOptionsFrom(from, resolveObjectTokenContext(this.cnObjectContext, this.cnDetailObjectContext) || {})
				} catch {
					all = []
					errored = true
				}
				this.sourcedErrored = { ...this.sourcedErrored, [field.key]: errored }
				this.sourcedSignatures = { ...this.sourcedSignatures, [field.key]: signature }
				this.sourcedOptions = { ...this.sourcedOptions, [field.key]: all }
				this.sourcedFailed = { ...this.sourcedFailed, [field.key]: all.length === 0 }
				const labels = {}
				for (const o of all) {
					labels[o.id] = o.label
				}
				this.referenceLabels = { ...this.referenceLabels, ...labels }
			}
			return filterOptions(all, query)
		},

		/**
		 * Request the options of a concept-scheme field from OpenRegister and
		 * cache their labels. A failed or empty answer flips the field to the
		 * text fallback; a held value the options no longer offer is resolved
		 * through the concept route and marked.
		 *
		 * @param {object} field The coded field.
		 * @return {Promise<Array<{id: string, label: string}>>} The options in OpenRegister's order.
		 */
		async fetchCodedOptions(field) {
			const code = field.codeList
			const params = { schema: String((this.schema && (this.schema.id ?? this.schema.slug)) ?? ''), property: code.property, language: getLanguage() }
			if (code.contextProperty) {
				const ctx = this.formData[code.contextProperty]
				if (ctx !== undefined && ctx !== null && ctx !== '') {
					params.context = String(ctx)
				}
			}
			let options = []
			try {
				const response = await axios.get(generateUrl('/apps/openregister/api/vocabulary/options'), { params })
				const data = response && response.data ? response.data : {}
				if (data.scheme) {
					this.codedSchemes = { ...this.codedSchemes, [field.key]: data.scheme }
				}
				options = (Array.isArray(data.results) ? data.results : [])
					.filter((o) => o && o.value !== undefined && o.value !== null)
					.map((o) => ({ id: String(o.value), label: o.label || o.notation || String(o.value) }))
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error(`CnFormDialog: vocabulary options failed for field "${field.key}":`, err)
			}
			this.codedFailed = { ...this.codedFailed, [field.key]: options.length === 0 }
			const labels = {}
			for (const o of options) {
				labels[o.id] = o.label
			}
			this.referenceLabels = { ...this.referenceLabels, ...labels }
			const offered = new Set(options.map((o) => o.id))
			const held = this.formData[field.key]
			for (const value of (Array.isArray(held) ? held : [held])) {
				if (value !== undefined && value !== null && value !== '' && !offered.has(String(value))) {
					this.resolveRetiredCode(field, String(value))
				}
			}
			return options
		},

		/**
		 * Show a held value the scheme no longer offers by its label, marked
		 * "no longer offered", resolved through OpenRegister's concept route.
		 *
		 * @param {object} field The coded field.
		 * @param {string} value The stored value (uri, or notation per `store`).
		 * @return {Promise<void>}
		 */
		async resolveRetiredCode(field, value) {
			const marker = t('nextcloud-vue', 'no longer offered')
			let label = value
			try {
				const url = field.codeList.store === 'notation'
					? generateUrl('/apps/openregister/api/vocabulary/concept/notation')
					: generateUrl('/apps/openregister/api/vocabulary/concept')
				const params = field.codeList.store === 'notation'
					? { scheme: this.codedSchemes[field.key] || '', notation: value }
					: { uri: value }
				const response = await axios.get(url, { params, headers: { 'Accept-Language': getLanguage() } })
				const d = response && response.data ? response.data : {}
				const concept = d.concept || d
				label = concept.label || concept.prefLabel || concept.notation || value
			} catch {
				// Unresolvable: the raw value is the best label left.
			}
			this.referenceLabels = { ...this.referenceLabels, [value]: `${label} (${marker})` }
		},

		/**
		 * The text shown in the fallback input of a coded field.
		 *
		 * @param {object} field The coded field.
		 * @return {string} The held value as text; several values are comma-separated.
		 */
		codedFallbackText(field) {
			const v = this.formData[field.key]
			if (Array.isArray(v)) {
				return v.join(', ')
			}
			return v === undefined || v === null ? '' : String(v)
		},

		/**
		 * Write the fallback input back: a string, or an array for several choices.
		 *
		 * @param {object} field The coded field.
		 * @param {string} text The typed text.
		 */
		onCodedFallbackInput(field, text) {
			if (field.codeList ? field.codeList.multiple : field.type === 'array') {
				this.updateField(field.key, text.split(',').map((x) => x.trim()).filter(Boolean))
			} else {
				this.updateField(field.key, text)
			}
		},

		/**
		 * Resolve a stored group id to its display name and cache it in
		 * `referenceLabels`. No-op once cached; falls back to the gid.
		 *
		 * @spec openspec/specs/schema-utilities/spec.md
		 * @param {string} gid The stored group id.
		 * @return {Promise<void>}
		 */
		async resolveGroupLabel(gid) {
			if (!gid || this.referenceLabels[gid]) {
				return
			}
			const option = await resolveNextcloudGroup(gid)
			if (option && option.id) {
				this.referenceLabels = { ...this.referenceLabels, [option.id]: option.label || String(option.id) }
			}
		},

		/**
		 * Resolve a single user UID to its display name (edit mode) and cache it
		 * in `referenceLabels` so the select shows the name instead of the UID.
		 * No-op once the label is cached. Fails soft — `resolveNextcloudUser`
		 * falls back to the UID itself when the name can't be looked up.
		 *
		 * @param {string} uid The stored user UID.
		 */
		async resolveUserLabel(uid) {
			if (!uid || this.referenceLabels[uid]) {
				return
			}
			const option = await resolveNextcloudUser(uid)
			if (option && option.id) {
				this.referenceLabels = { ...this.referenceLabels, [option.id]: option.label || String(option.id) }
			}
		},

		/**
		 * Auto-fill the `organisation` field with the active tenant UUID
		 * when the schema declares such a field and no value is already
		 * set (explicit `item` data wins).
		 *
		 * Spec: multi-tenancy-context REQ-MT-4.
		 */
		_autofillTenant() {
			const ctx = this._cnTenantContext
			if (!ctx) {
				return
			}
			const uuid = ctx.activeOrganisationUuid && ctx.activeOrganisationUuid.value
			if (!uuid) {
				return
			}
			const hasOrgField = this.resolvedFields.some((f) => f.key === 'organisation')
			if (!hasOrgField) {
				return
			}
			const current = this.formData.organisation
			if (current !== null && current !== undefined && current !== '') {
				return
			}
			this.formData.organisation = uuid
		},

		/**
		 * Whether a form value is empty for tenant-fill purposes.
		 *
		 * @param {unknown} value The value.
		 * @return {boolean} True for null, undefined and ''.
		 */
		_isEmptyTenantValue(value) {
			return value === null || value === undefined || value === ''
		},

		/**
		 * The tenant a hidden tenant property (`tenantKeys`) takes when the
		 * form holds no value for it: the active tenant from the tenant
		 * context the app provides, and nothing else.
		 *
		 * There is deliberately no fallback to OpenRegister's active
		 * organisation. An app's tenant is its own notion (learniq resolves
		 * it from the user's `tenant_id` preference, else the instance id),
		 * and stamping another value would make new records invisible next
		 * to the ones the app wrote itself.
		 *
		 * @return {string|null} The tenant UUID, or null when the app provided none.
		 */
		_platformTenant() {
			const ctx = this._cnTenantContext
			const fromContext = ctx && ctx.activeOrganisationUuid && ctx.activeOrganisationUuid.value
			return fromContext || null
		},

		/**
		 * Evaluate a field's conditional-visibility predicate (#327).
		 *
		 * A field is visible when it has no `condition`/`visibleWhen`, or when
		 * its predicate holds against the current `formData` (see
		 * `utils/fieldCondition.js`: the `equals`/`in`/`truthy` shapes and the
		 * shared `{ field, op, value }` grammar). An unrecognised predicate
		 * keeps the field visible and logs a warning.
		 *
		 * @param {object} field A resolved field descriptor.
		 * @return {boolean} Whether the field should be shown.
		 */
		fieldVisible(field) {
			// One predicate with `visibleFields`: the old shapes and the shared
			// `{ field, op, value }` grammar both go through `shouldShow`.
			return shouldShow(field, this.formData)
		},

		/**
		 * Keep a party field's whole choice under its `choiceKey`, for a host
		 * that stores more than the id; the create override reads it there.
		 *
		 * @param {object} field The party field.
		 * @param {object|null} choice The picker's `select` payload.
		 * @spec openspec/specs/party-picker-kind-switch/spec.md
		 */
		onPartySelect(field, choice) {
			if (field.choiceKey) {
				this.formData[field.choiceKey] = choice
			}
		},

		updateField(key, value) {
			const changed = this.formData[key] !== value
			this.formData[key] = value
			this.touchedFields[key] = true
			// `clearsOnChange`: a changed answer empties the fields that depend on it (a segment's audience its rules).
			const own = this.resolvedFields.find((f) => f.key === key)
			if (changed && own && Array.isArray(own.clearsOnChange)) {
				for (const other of this.resolvedFields.filter((f) => own.clearsOnChange.includes(f.key))) {
					this.formData[other.key] = other.widget === 'conditionGroup'
						? { type: 'AND', children: [] }
						: (other.default !== undefined ? other.default : null)
				}
			}
			// Clear errors when a field is edited
			if (this.errors[key]) {
				delete this.errors[key]
			}
			this.formError = null
			// A field change may flip the visibility of conditional fields.
			// Drop the form-data of any field that just became hidden so a
			// stale value isn't submitted (#327).
			this.pruneHiddenFields()
			// A hand edit ends this field's own rules; other fields may follow it.
			delete this.assignedFrom[key]
			this.runAssignments([key])
			// A select whose source reads this field (`@answer.<key>`) reads it again.
			for (const field of this.resolvedFields) {
				if (isOptionsFrom(field.optionsFrom) && formTokenKeys(field.optionsFrom).includes(key)) {
					this.loadAsyncOptions(field, '')
				}
			}
		},

		/**
		 * Fill in fields from other answers (`assign` rules on the field, for
		 * example through `fieldOverrides`). `changed` names the answers that just
		 * changed; `null` is the pass when the form opens, over empty fields. A
		 * field the person edited by hand is left alone.
		 *
		 * @param {string[]|null} changed Keys that changed.
		 */
		runAssignments(changed) {
			const { values, from } = computeAssignments({
				fields: this.resolvedFields,
				answers: this.formData,
				changed,
				edited: Object.keys(this.touchedFields).filter((k) => this.touchedFields[k]),
				ctx: { me: this.meProfile, object: this.formData },
			})
			for (const key of Object.keys(values)) {
				this.formData[key] = values[key]
				delete this.errors[key]
				const source = this.resolvedFields.find((f) => f.key === from[key])
				this.assignedFrom[key] = source ? source.label : from[key]
			}
		},

		/**
		 * Remove `formData` (and any error) for fields that are currently
		 * hidden by their conditional-visibility predicate (#327).
		 */
		pruneHiddenFields() {
			for (const field of this.resolvedFields) {
				if (!this.fieldVisible(field) && Object.hasOwn(this.formData, field.key)) {
					delete this.formData[field.key]
					if (this.errors[field.key]) {
						delete this.errors[field.key]
					}
				}
			}
		},

		/**
		 * Resolve the string shown in the CnJsonViewer for a `json`-widget field.
		 * Prefers the unparsed draft (so invalid typing isn't clobbered), falling
		 * back to a pretty-printed stringification of the parsed value in formData.
		 *
		 * @param {object} field Field definition.
		 * @return {string} JSON string for the editor.
		 */
		jsonStringFor(field) {
			if (Object.hasOwn(this.jsonDrafts, field.key)) {
				return this.jsonDrafts[field.key]
			}
			const value = this.formData[field.key]
			if (value === null || value === undefined) {
				return ''
			}
			try {
				return JSON.stringify(value, null, 2)
			} catch {
				return String(value)
			}
		},

		/**
		 * Handle input in a `json`-widget CnJsonViewer. Parses on the fly:
		 * on success, the parsed value lands in formData and any previous error
		 * is cleared; on failure, formData keeps its last-known-good value and
		 * `jsonErrors[key]` is set, which surfaces inline and disables confirm.
		 *
		 * @param {object} field Field definition.
		 * @param {string} newString Current editor content.
		 */
		onJsonFieldInput(field, newString) {
			this.jsonDrafts[field.key] = newString
			const trimmed = (newString || '').trim()
			if (!trimmed) {
				this.updateField(field.key, null)
				delete this.jsonErrors[field.key]
				return
			}
			try {
				const parsed = JSON.parse(trimmed)
				this.updateField(field.key, parsed)
				delete this.jsonErrors[field.key]
			} catch (e) {
				this.jsonErrors[field.key] = t('nextcloud-vue', 'Invalid JSON: {msg}', { msg: e.message })
			}
		},

		/**
		 * Parse a date/datetime field's stored string into a Date for
		 * NcDateTimePickerNative (which operates in local time). Returns
		 * null for empty/unparseable values.
		 *
		 * @param {object} field The field definition
		 * @return {Date|null}
		 */
		dateValueFor(field) {
			const raw = this.formData[field.key]
			if (!raw) {
				return null
			}
			// Accept both ISO ('2026-10-15T14:30:00Z') and OpenRegister's
			// space-separated persisted form ('2026-10-15 14:30:00'); the
			// optional trailing 'Z'/offset is ignored for the local-time picker.
			const parts = String(raw).match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/)
			if (parts) {
				return new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]), Number(parts[4] || 0), Number(parts[5] || 0))
			}
			const fallback = new Date(raw)
			return isNaN(fallback.getTime()) ? null : fallback
		},

		/**
		 * Serialise a Date into the canonical string a date/datetime field
		 * stores and submits: 'YYYY-MM-DD' for `date`, and a full RFC 3339
		 * 'YYYY-MM-DDTHH:mm:ss±hh:mm' (local-offset, lossless) for `datetime`.
		 *
		 * The datetime form includes seconds and a timezone offset so it
		 * satisfies the JSON-Schema `date-time` format (ajv-formats requires
		 * an offset) — the backend would otherwise reject a bare
		 * 'YYYY-MM-DDTHH:mm' value on save.
		 *
		 * @param {string} widget The field widget ('date' | 'datetime').
		 * @param {Date} date A valid Date instance.
		 * @return {string} The serialised value.
		 */
		formatDateValue(widget, date) {
			const yyyy = String(date.getFullYear()).padStart(4, '0')
			const MM = String(date.getMonth() + 1).padStart(2, '0')
			const dd = String(date.getDate()).padStart(2, '0')
			if (widget !== 'datetime') {
				return `${yyyy}-${MM}-${dd}`
			}
			const hh = String(date.getHours()).padStart(2, '0')
			const mm = String(date.getMinutes()).padStart(2, '0')
			const ss = String(date.getSeconds()).padStart(2, '0')
			// Local timezone offset as ±hh:mm (getTimezoneOffset is minutes
			// behind UTC, so the sign is inverted).
			const offMin = -date.getTimezoneOffset()
			const sign = offMin >= 0 ? '+' : '-'
			const offAbs = Math.abs(offMin)
			const offH = String(Math.floor(offAbs / 60)).padStart(2, '0')
			const offM = String(offAbs % 60).padStart(2, '0')
			return `${yyyy}-${MM}-${dd}T${hh}:${mm}:${ss}${sign}${offH}:${offM}`
		},

		/**
		 * Convert the Date emitted by NcDateTimePickerNative back to the
		 * stored string format (see `formatDateValue`). Stores null when cleared.
		 *
		 * @param {object} field The field definition
		 * @param {Date|null} date The chosen date
		 */
		onDateFieldInput(field, date) {
			if (!(date instanceof Date) || isNaN(date.getTime())) {
				this.updateField(field.key, null)
				return
			}
			this.updateField(field.key, this.formatDateValue(field.widget, date))
		},

		/**
		 * Rewrite any persisted date/datetime field value in formData into
		 * the canonical, schema-valid string produced by `formatDateValue`.
		 * Runs once on edit-open so a field the user never touches still
		 * re-submits a value the schema's `date`/`date-time` format accepts.
		 * Leaves empty/unparseable values untouched.
		 */
		normalizePersistedDates() {
			for (const field of this.resolvedFields) {
				if (field.widget !== 'date' && field.widget !== 'datetime') {
					continue
				}
				const raw = this.formData[field.key]
				if (raw === null || raw === undefined || raw === '') {
					continue
				}
				// Leave a value that ALREADY satisfies the schema format alone.
				//
				// This pass exists for OpenRegister's persisted shape
				// ('2026-10-15 14:30:00' — space-separated, no zone), which fails
				// the `date-time` format on save. A value that arrives as valid
				// RFC 3339 does not need it, and rewriting one CORRUPTS it:
				// dateValueFor() reads the wall-clock digits and DISCARDS the
				// offset (right for the local-time picker), then formatDateValue()
				// stamps the LOCAL offset back on. In Europe/Amsterdam a stored
				// '2026-10-15T14:30:00Z' came back as '2026-10-15T14:30:00+02:00'
				// — the same digits, two hours earlier, silently, on an edit that
				// never touched the field. It is schema-valid either way, so
				// nothing downstream objects (nextcloud-vue#835).
				if (this.isCanonicalDateValue(field.widget, raw)) {
					continue
				}
				const date = this.dateValueFor(field)
				if (date instanceof Date && !isNaN(date.getTime())) {
					this.formData[field.key] = this.formatDateValue(field.widget, date)
				}
			}
		},

		/**
		 * Whether a stored value is already in the shape this field submits.
		 *
		 * `date` wants a bare `YYYY-MM-DD`; `datetime` wants a full RFC 3339
		 * timestamp carrying a zone (`Z` or `±hh:mm`), which is what
		 * `formatDateValue` emits and what ajv-formats requires. Anything else
		 * — notably OpenRegister's space-separated persisted form — still gets
		 * normalised.
		 *
		 * @param {string} widget The field widget ('date' | 'datetime').
		 * @param {unknown} raw The stored value.
		 * @return {boolean} True when the value needs no rewrite.
		 */
		isCanonicalDateValue(widget, raw) {
			if (typeof raw !== 'string') {
				return false
			}
			if (widget === 'date') {
				return /^\d{4}-\d{2}-\d{2}$/.test(raw)
			}
			return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(raw)
		},

		/**
		 * Display label for one enum value. The stored value (`id`) always stays
		 * the raw schema value — only what the user reads is translated, first
		 * through the field's `enumLabels` map when it has an entry, then through
		 * the host app's catalogue. A schema enum is a set of English source
		 * codes, so a Dutch session otherwise reads `submitted` in a form whose
		 * every other string is Dutch.
		 *
		 * @param {object} field The field descriptor.
		 * @param {unknown} val The raw enum value.
		 * @return {string} The label to render.
		 */
		enumOptionLabel(field, val) {
			const labels = field.enumLabels || {}
			return this.cnTranslate(labels[val] || String(val))
		},

		getEnumOptions(field) {
			if (!field.enum) {
				return []
			}
			// Cache the built option list per field so the same option object
			// references are reused across renders. NcSelect/vue-select match
			// the selected model against options by identity — returning fresh
			// objects each call left the selection unrecognised (the headless
			// "chip renders but value never commits" defect).
			const cached = this._enumOptionCache[field.key]
			if (cached && cached.enum === field.enum && cached.enumLabels === (field.enumLabels || null)) {
				return cached.options
			}
			const options = field.enum.map((val) => ({
				id: val,
				label: this.enumOptionLabel(field, val),
			}))
			this._enumOptionCache[field.key] = { enum: field.enum, enumLabels: field.enumLabels || null, options }
			return options
		},

		getSelectedEnumOption(field) {
			const val = this.formData[field.key]
			if (val === null || val === undefined) {
				return null
			}
			// Return the SAME option object reference from the field's option
			// list so NcSelect/vue-select recognises it as selected (it matches
			// the model against options by identity). Returning a fresh
			// `{ id, label }` each render left the model unrecognised, which —
			// under headless Chromium — could drop the committed value and keep
			// the submit button disabled. Fall back to a constructed option for
			// values not present in the list.
			const options = this.getEnumOptions(field)
			const match = options.find((o) => o.id === val)
			if (match) {
				return match
			}
			return { id: val, label: this.enumOptionLabel(field, val) }
		},

		onSelectChange(key, option) {
			this.updateField(key, option ? option.id : null)
		},

		getArrayEnumOptions(field) {
			if (!field.items || !field.items.enum) {
				return []
			}
			return field.items.enum.map((val) => ({
				id: val,
				label: this.enumOptionLabel(field, val),
			}))
		},

		getSelectedArrayOptions(field) {
			const val = this.formData[field.key]
			if (!Array.isArray(val)) {
				return []
			}
			return val.map((v) => ({ id: v, label: this.enumOptionLabel(field, v) }))
		},

		onMultiSelectChange(key, options) {
			this.updateField(key, (options || []).map((o) => o.id))
		},

		/**
		 * Whether a field is a single-value OpenRegister object reference
		 * (`$ref`) we can resolve — i.e. it carries a `reference` descriptor,
		 * is not multi-value, and a `register` is available to fetch against.
		 *
		 * @param {object} field The field definition
		 * @return {boolean}
		 */
		isReferenceField(field) {
			return !!(field && field.reference && !field.reference.multiple && this.referenceRegister(field))
		},

		/**
		 * The register a reference field fetches against: the reference's own
		 * `register` (cross-app semantic references, ADR-048) when present,
		 * otherwise the form's `register` prop.
		 *
		 * @param {object} field A resolved field descriptor.
		 * @return {string} The register slug, or '' when none is available.
		 */
		referenceRegister(field) {
			return (field && field.reference && field.reference.register) || this.register || ''
		},

		/**
		 * Degrade a reference field whose reference can't be resolved (no
		 * `register` available) to a plain text input so it remains editable
		 * instead of rendering an empty, optionless dropdown. Non-reference
		 * fields and resolvable references are returned unchanged.
		 *
		 * @param {object} field A resolved field descriptor.
		 * @return {object} The (possibly downgraded) field.
		 */
		degradeUnresolvableReference(field) {
			if (field && field.reference && !this.referenceRegister(field)) {
				return { ...field, widget: 'text', reference: null }
			}
			return field
		},

		/**
		 * Whether a field is a multi-value OpenRegister object reference
		 * (`items.$ref`) we can resolve.
		 *
		 * @param {object} field The field definition
		 * @return {boolean}
		 */
		isReferenceArrayField(field) {
			return !!(field && field.reference && field.reference.multiple && this.referenceRegister(field))
		},

		/**
		 * Whether a field is a single-value Nextcloud user reference — a
		 * property the schema marked with `referenceType: 'nextcloud-user'`
		 * (or `format: 'user'`/`'username'`). Renders as a searchable dropdown
		 * of real Nextcloud users (label = display name, value = UID). Needs no
		 * `register` (users come from the core autocomplete OCS endpoint).
		 *
		 * @param {object} field The field definition
		 * @return {boolean}
		 */
		/**
		 * The text a select option shows: its label, else a display name, a
		 * name or the id. A plain string option (a tag) is its own text.
		 *
		 * @spec openspec/specs/schema-utilities/spec.md
		 * @param {object|string} option The option (slot props).
		 * @return {string} The text.
		 */
		/**
		 * The mark a required field carries in the label: " *" in the Nextcloud
		 * look, nothing in the board look (optional fields say "(optional)").
		 *
		 * @param {object} field The field definition.
		 * @return {string} The suffix.
		 */
		requiredSuffix(field) {
			return !this.isBoardLook && field.required ? ' *' : ''
		},

		/**
		 * The label text handed to a control that draws or announces its own.
		 *
		 * @param {object} field The field definition.
		 * @return {string} The label.
		 */
		fieldLabelText(field) {
			return field.label + this.requiredSuffix(field)
		},

		/**
		 * The name a control announces itself by when it carries its own
		 * aria-label (NcDateTimePickerNative with a hidden label), which a
		 * screen reader reads instead of the board label above it. In the board
		 * look that label says "(optional)" for an optional field, so the
		 * announced name says it too (WCAG 3.3.2, 2.5.3).
		 *
		 * @param {object} field The field definition.
		 * @return {string} The name.
		 * @spec openspec/specs/dialog-system/spec.md
		 */
		announcedLabel(field) {
			if (this.showsOuterLabel(field) && !field.required) {
				return field.label + ' (' + this.optionalLabel + ')'
			}
			return this.fieldLabelText(field)
		},

		/**
		 * Whether the board look draws this field's label above the control. The
		 * switch and checkbox keep their inline label, and the widgets that draw
		 * their own label inside the control (file, duration, child records, sub
		 * objects, property source, a reference widget) keep it too.
		 *
		 * @param {object} field The field definition.
		 * @return {boolean} True when the label sits above the control.
		 */
		showsOuterLabel(field) {
			if (!this.isBoardLook || this.$slots['field-' + field.key]) {
				return false
			}
			if (['switch', 'object-switch', 'checkbox', 'file', 'duration', 'child-records', 'sub-objects', 'property-source'].includes(field.widget)) {
				return false
			}
			return !this.resolveReferenceWidget(field)
		},

		/**
		 * The id of a text control the board label points at (`for`); unset in the
		 * Nextcloud look so the control keeps its generated id.
		 *
		 * @param {object} field The field definition.
		 * @return {string|undefined} The id.
		 */
		fieldControlId(field) {
			return this.showsOuterLabel(field) ? 'cn-form-' + field.key : undefined
		},

		/**
		 * The id of the field's error element.
		 *
		 * @param {object} field The field definition.
		 * @return {string} The id.
		 */
		errorIdFor(field) {
			return 'cn-form-' + field.key + '-error'
		},

		/**
		 * The id of the field's hint (the helper line).
		 *
		 * @param {object} field The field definition.
		 * @return {string} The id.
		 */
		helpId(field) {
			return 'cn-form-' + field.key + '-help'
		},

		/**
		 * The error the helper line shows: in the board look the error sits above
		 * the control instead, so the helper keeps only the hint.
		 *
		 * @param {object} field The field definition.
		 * @return {string|undefined} The error, or '' in the board look.
		 */
		helperError(field) {
			return this.showsOuterLabel(field) ? '' : this.errors[field.key]
		},

		/**
		 * The placeholder of a text, number or textarea control.
		 *
		 * The field's description already shows as the help line under the
		 * control, so the placeholder stays empty rather than repeat it word
		 * for word. The help line is the one kept: it is still there after
		 * somebody typed (a placeholder disappears with the first keystroke),
		 * it is read out through `aria-describedby`, and in the Nextcloud look
		 * a placeholder is hidden until the field has focus anyway. While an
		 * error takes the help line's place, the description returns as the
		 * placeholder so it is not lost.
		 *
		 * @param {object} field The field definition.
		 * @return {string} The placeholder, or '' when the help line says it.
		 * @spec openspec/specs/form-draft-on-change-and-help-text-spacing/spec.md#requirement-a-field-description-shows-once
		 */
		fieldPlaceholder(field) {
			const description = field.description || ''
			if (this.helperError(field)) {
				return description
			}
			// `placeholderFrom`: another field's value, such as the status name
			// standing in for an empty public label.
			if (typeof field.placeholderFrom === 'string' && field.placeholderFrom !== '') {
				const value = this.formData[field.placeholderFrom]
				return value === null || value === undefined ? '' : String(value)
			}
			return ''
		},

		/**
		 * The lines of a `lines` field as a list: trimmed, empty ones dropped.
		 *
		 * @param {string} text The textarea's text.
		 * @return {Array<string>}
		 * @spec openspec/specs/form-dialog/spec.md#requirement-a-list-of-strings-is-edited-one-per-line
		 */
		linesOf(text) {
			return String(text || '').split('\n').map((line) => line.trim()).filter((line) => line !== '')
		},

		/**
		 * The warnings of a field (`warnWhen`) whose condition holds now: notes
		 * under the field that do not block the save.
		 *
		 * @param {object} field The field.
		 * @return {Array<string>} The warning texts, translated.
		 * @spec openspec/specs/form-dialog/spec.md#requirement-a-field-can-warn-without-blocking-the-save
		 */
		fieldWarnings(field) {
			const list = Array.isArray(field.warnWhen) ? field.warnWhen : (field.warnWhen ? [field.warnWhen] : [])
			return list
				.filter((w) => w && typeof w.text === 'string' && w.when && conditionHolds(w.when, this.formData, field.key))
				.map((w) => this.cnTranslate(w.text))
		},

		/**
		 * Whether a field sits in a section the reader has folded away.
		 *
		 * @param {object} field The field.
		 * @return {boolean}
		 * @spec openspec/specs/form-dialog/spec.md#requirement-a-section-can-be-folded
		 */
		isInFoldedSection(field) {
			return typeof field.section === 'string' && field.section !== '' && this.foldedSections.includes(field.section)
		},

		/**
		 * Bring the first empty required field into view and focus its control,
		 * opening its section first when that section is folded away.
		 *
		 * @return {Promise<void>}
		 */
		async goToFirstMissingField() {
			const field = this.missingRequiredFields[0]
			if (!field) {
				return
			}
			if (this.isInFoldedSection(field)) {
				this.toggleSection(field.section)
				await this.$nextTick()
			}
			// The dialog is teleported to <body>, so look in the document; a key is
			// a property name, so only a quote or backslash needs escaping.
			const key = String(field.key).replace(/["\\]/g, '\\$&')
			const wrapper = document.querySelector(`[data-cn-field="${key}"]`)
			if (!wrapper) {
				return
			}
			if (typeof wrapper.scrollIntoView === 'function') {
				wrapper.scrollIntoView({ block: 'center', behavior: 'smooth' })
			}
			const control = wrapper.querySelector('input:not([type="hidden"]), textarea, select, [tabindex]:not([tabindex="-1"]), button')
			if (control && typeof control.focus === 'function') {
				control.focus({ preventScroll: true })
			}
		},

		/**
		 * Fold a section away, or open it.
		 *
		 * @param {string} section The section's name.
		 * @return {void}
		 */
		toggleSection(section) {
			this.foldedSections = this.foldedSections.includes(section)
				? this.foldedSections.filter((s) => s !== section)
				: [...this.foldedSections, section]
		},

		/**
		 * The accessibility attributes of a text control. In both looks an invalid
		 * control is `aria-invalid` and `aria-describedby` lists the error before
		 * the hint; `aria-required` is set in the board look, where the asterisk is
		 * gone.
		 *
		 * @param {object} field The field definition.
		 * @return {object} The attributes to bind.
		 */
		fieldAria(field) {
			const error = this.errors[field.key]
			const boardError = this.showsOuterLabel(field)
			const hasHint = !!(field.description || field.descriptionLong || field.help)
			const ids = []
			if (error) {
				ids.push(boardError ? this.errorIdFor(field) : this.helpId(field))
			}
			if (hasHint && (boardError || !error)) {
				ids.push(this.helpId(field))
			}
			return {
				'aria-invalid': error ? 'true' : undefined,
				'aria-describedby': ids.length > 0 ? ids.join(' ') : undefined,
				'aria-required': this.isBoardLook && field.required ? 'true' : undefined,
			}
		},

		/**
		 * The colour shown before an option (`optionSwatches`, value to CSS
		 * colour), or ''.
		 *
		 * @param {object} field The field.
		 * @param {object} option The option.
		 * @return {string}
		 * @spec openspec/specs/form-dialog/spec.md#requirement-an-option-can-show-a-colour-or-an-icon
		 */
		optionSwatch(field, option) {
			const map = field.optionSwatches && typeof field.optionSwatches === 'object' ? field.optionSwatches : null
			const value = map && option ? map[String(option.id ?? option.value)] : ''
			return typeof value === 'string' ? value : ''
		},

		/**
		 * The icon shown before an option (`optionIcons`, value to icon
		 * name), or ''.
		 *
		 * @param {object} field The field.
		 * @param {object} option The option.
		 * @return {string}
		 */
		optionIcon(field, option) {
			const map = field.optionIcons && typeof field.optionIcons === 'object' ? field.optionIcons : null
			const value = map && option ? map[String(option.id ?? option.value)] : ''
			return typeof value === 'string' ? value : ''
		},

		optionText(option) {
			if (option === null || option === undefined) {
				return ''
			}
			if (typeof option !== 'object') {
				return String(option)
			}
			const text = [option.label, option.displayName, option.name, option.id]
				.find((v) => v !== undefined && v !== null && v !== '')
			return text === undefined ? '' : String(text)
		},

		isUserField(field) {
			return !!(field && field.userPicker && !field.userPicker.multiple)
		},

		/**
		 * Whether a field is a multi-value Nextcloud user reference (an array
		 * of users) → a searchable multi-select of real Nextcloud users.
		 *
		 * @param {object} field The field definition
		 * @return {boolean}
		 */
		isUserArrayField(field) {
			return !!(field && field.userPicker && field.userPicker.multiple)
		},

		/**
		 * Whether a field is a single Nextcloud group (`format: 'nc-group'` or
		 * `referenceType: 'nextcloud-group'`). Stores the group id.
		 *
		 * @spec openspec/specs/schema-utilities/spec.md
		 * @param {object} field The field definition
		 * @return {boolean}
		 */
		isGroupField(field) {
			return !!(field && field.groupPicker && !field.groupPicker.multiple)
		},

		/**
		 * Whether a field is an array of Nextcloud groups.
		 *
		 * @spec openspec/specs/schema-utilities/spec.md
		 * @param {object} field The field definition
		 * @return {boolean}
		 */
		isGroupArrayField(field) {
			return !!(field && field.groupPicker && field.groupPicker.multiple)
		},

		/**
		 * Whether a single-value field stores an id that maps to a label
		 * fetched elsewhere: an object reference, a user or a group.
		 *
		 * @param {object} field The field definition
		 * @return {boolean}
		 */
		isIdPickerField(field) {
			return this.isReferenceField(field) || this.isUserField(field) || this.isGroupField(field) || this.isCodedField(field) || this.isSourcedField(field)
		},

		/**
		 * A single choice whose options come from a source (`optionsFrom`).
		 *
		 * @param {object} field The field definition
		 * @return {boolean}
		 * @spec openspec/specs/form-dialog/spec.md#requirement-a-select-field-can-read-its-options-from-a-source
		 */
		isSourcedField(field) {
			return isOptionsFrom(field.optionsFrom) && field.type !== 'array'
		},

		/**
		 * Several choices whose options come from a source (`optionsFrom`).
		 *
		 * @param {object} field The field definition
		 * @return {boolean}
		 * @spec openspec/specs/form-dialog/spec.md#requirement-a-select-field-can-read-its-options-from-a-source
		 */
		isSourcedArrayField(field) {
			return isOptionsFrom(field.optionsFrom) && field.type === 'array'
		},

		/**
		 * A single choice bound to an OpenRegister concept scheme.
		 *
		 * @param {object} field The field definition
		 * @return {boolean}
		 */
		isCodedField(field) {
			return !!(field.codeList && !field.codeList.multiple)
		},

		/**
		 * Several choices bound to an OpenRegister concept scheme.
		 *
		 * @param {object} field The field definition
		 * @return {boolean}
		 */
		isCodedArrayField(field) {
			return !!(field.codeList && field.codeList.multiple)
		},

		/**
		 * The multi-value sibling of `isIdPickerField`.
		 *
		 * @param {object} field The field definition
		 * @return {boolean}
		 */
		isIdPickerArrayField(field) {
			return this.isReferenceArrayField(field) || this.isUserArrayField(field) || this.isGroupArrayField(field) || this.isCodedArrayField(field) || this.isSourcedArrayField(field)
		},

		/**
		 * Turn a language or time zone field into a searchable select over
		 * a fixed code list: labels in the user's language, the code stored.
		 * Other fields pass through unchanged.
		 *
		 * @spec openspec/specs/schema-utilities/spec.md
		 * @param {object} field A resolved field descriptor.
		 * @return {object} The field, as a `select` when it is a code picker.
		 */
		applyCodePicker(field) {
			if (!field || (field.widget !== 'language' && field.widget !== 'timezone')) {
				return field
			}
			const list = field.widget === 'language' ? languageOptions() : timezoneOptions()
			return { ...field, widget: 'select', codePicker: field.widget, enum: list.codes, enumLabels: list.labels }
		},

		/**
		 * Check if a field has an async enum (function instead of static array).
		 * Object references (`$ref`) and Nextcloud user references are treated
		 * as async so they reuse the async-select load/search/loading machinery.
		 *
		 * @param {object} field The field definition
		 * @return {boolean}
		 */
		isAsyncEnum(field) {
			return typeof field.enum === 'function' || this.isIdPickerField(field)
		},

		/**
		 * Check if an array field has an async items enum. Multi-value object
		 * references (`items.$ref`) and multi-value user references are treated
		 * as async multiselects.
		 *
		 * @param {object} field The field definition
		 * @return {boolean}
		 */
		isAsyncItemsEnum(field) {
			return !!(field.items && typeof field.items.enum === 'function') || this.isIdPickerArrayField(field)
		},

		/**
		 * Resolve a human-readable label for an OpenRegister object.
		 *
		 * Delegates to the shared `objectDisplayName`, which asks `@self.name`
		 * FIRST — the display name OpenRegister derived from whichever property
		 * the schema actually uses — and type-checks every candidate.
		 *
		 * This used to be its own chain, and it took the first TRUTHY key
		 * starting at `obj.title`, `obj.name`. That is wrong for any schema
		 * whose `name` is structured rather than a string: Haal Centraal naming
		 * gives a person `name: { givenNames, namePrefix, surname }`, so the
		 * label became that OBJECT and the picker rendered `[object Object]`
		 * where the requester's name belonged. `@self.name` held "Stephan
		 * Janssen" the whole time, four candidates further down a list that
		 * never reached it because `obj.name` was truthy.
		 *
		 * @param {object} obj An OpenRegister object.
		 * @return {string} The display label.
		 */
		displayLabel(obj) {
			if (!obj || typeof obj !== 'object') {
				return String(obj)
			}
			return objectDisplayName(obj)
		},

		/**
		 * The object field CnResourceSelect uses as the option label and writes
		 * on inline create. Reads `field.reference.labelField` when the schema
		 * declares one, else defaults to `name`.
		 *
		 * @param {object} field A resolved reference field descriptor.
		 * @return {string} The label field name.
		 */
		referenceLabelField(field) {
			return (field && field.reference && field.reference.labelField) || 'name'
		},

		/**
		 * The id of a referenced object: its own `id`, else the one in `@self` (a schema
		 * without an `id` property, such as a GEMMA element, only carries the latter).
		 *
		 * @param {object} obj The referenced object.
		 * @return {string} The id, or an empty string.
		 */
		referenceObjectId(obj) {
			if (!obj) {
				return ''
			}
			return String(obj.id ?? obj['@self']?.id ?? '')
		},

		/**
		 * Cache the label of an object just created inline via CnResourceSelect,
		 * so any read-side that resolves the stored UUID shows its name. The
		 * value itself is set by CnResourceSelect's `update:modelValue`.
		 *
		 * @param {object} field The reference field.
		 * @param {object} obj   The freshly-created object (carries id + label field).
		 * @return {void}
		 */
		onReferenceCreated(field, obj) {
			const createdId = this.referenceObjectId(obj)
			if (createdId) {
				this.referenceLabels = { ...this.referenceLabels, [createdId]: this.displayLabel(obj) }
			}
			// A freshly-created template carries its own fields — fill from it directly.
			this.applyTemplateFill(field, obj)
		},

		/**
		 * Handle selection of a create-capable (`CnResourceSelect`) reference:
		 * store the chosen UUID, then run any `fillFrom` template copy.
		 *
		 * @param {object}      field The reference field descriptor.
		 * @param {string|null} value The chosen object's UUID (or null on clear).
		 * @return {void}
		 */
		onReferenceSelected(field, value) {
			if (Array.isArray(value)) {
				this.updateField(field.key, value)
				return
			}
			this.updateField(field.key, value || null)
			if (value) {
				this.applyTemplateFill(field, value)
			}
		},

		/**
		 * The value CnResourceSelect binds for a select-or-create reference:
		 * an array of ids for a multi-value reference, else the id string.
		 *
		 * @param {object} field The reference field descriptor.
		 * @return {string|string[]} The bound value.
		 */
		referenceModelValue(field) {
			const value = this.formData[field.key]
			if (field.reference && field.reference.multiple) {
				return Array.isArray(value) ? value.map((v) => String(v)) : []
			}
			return value !== null && value !== undefined ? String(value) : ''
		},

		/**
		 * "Create" on a select-or-create reference: open the referenced
		 * schema's own form, prefilled with the typed term, on top of this one.
		 *
		 * Resolves with the created object once that form is saved, or with
		 * null when it is closed without saving. CnResourceSelect then selects
		 * the new object. When the referenced schema cannot be loaded, the
		 * term alone is saved as before, so the field never dead-ends.
		 *
		 * The form is the one the schema's index page shows for its own Add
		 * button: that page's `createOverride` saves it and its form settings
		 * shape it, with the typed term in the name.
		 *
		 * @spec openspec/specs/schema-utilities/spec.md
		 * @param {object} field The reference field descriptor.
		 * @param {string} term The typed search term.
		 * @return {Promise<object|null>} The created object, or null.
		 */
		async openNestedCreate(field, term) {
			const store = this.getObjectStore()
			const register = this.referenceRegister(field)
			if (!store || !register || !field.reference) {
				return null
			}
			const schemaRef = String(field.reference.schema)
			const slug = store.createObjectTypeSlug(register, schemaRef)
			if (!store.objectTypeRegistry[slug]) {
				store.registerObjectType(slug, schemaRef, register)
			}
			const labelField = this.referenceLabelField(field)
			const fieldModal = this.fieldCreateModal(field)
			if (fieldModal) {
				const props = resolveFormTokens(field.createModalProps || {}, this.formData)
				return this.openAppCreateModal(fieldModal, store, slug, labelField, term, props, (component, all) => this.mountFieldCreate(component, all))
			}
			const loadSchema = async () => {
				try {
					return await store.fetchSchema(slug)
				} catch {
					return null
				}
			}
			// The app may own how this schema is created (pipelinq's client and
			// contact need a contact-first endpoint; a plain save 400s). A
			// create override keeps this form and saves through the app's
			// handler; a create modal (only when no override exists) opens the
			// app's own dialog instead of the generic form.
			//
			// A stored schema usually names its reference by id (`$ref: 28`)
			// while the manifest page names it by slug (`schema: 'client'`), so
			// when the reference itself matches no page, the referenced schema
			// is loaded and its slug, id and uuid are tried too.
			let schema
			let appCreate = this.appCreateFor(register, [schemaRef])
			if (!appCreate.page) {
				schema = await loadSchema()
				if (schema) {
					appCreate = this.appCreateFor(register, [schemaRef, schema.slug, schema.id, schema.uuid])
				}
			}
			if (!appCreate.override && appCreate.modal) {
				return this.openAppCreateModal(appCreate.modal, store, slug, labelField, term)
			}
			const override = appCreate.override
			if (schema === undefined) {
				schema = await loadSchema()
			}
			if (!schema || !schema.properties) {
				const payload = { [labelField]: term }
				return override
					? override(payload, { register, schema: schemaRef, objectType: slug, effectiveSchema: null })
					: store.saveObject(slug, payload)
			}
			const initialData = {}
			const prefillKey = this.nestedPrefillKey(schema, labelField)
			if (term && prefillKey) {
				initialData[prefillKey] = term
			}
			const form = appCreate.form || this.nestedFormConfig(null)
			return new Promise((resolve) => {
				this.nestedCreate = { field, schema, register, slug, schemaRef, initialData, override, form, resolve }
			})
		},

		/**
		 * The property of the referenced schema the typed term belongs in: the
		 * reference's label field when the schema has it, else its name, title
		 * or label. Visibility is decided by the form (a page `fieldOverrides`
		 * entry can make a read-only name editable), not here.
		 *
		 * @spec openspec/specs/schema-utilities/spec.md
		 * @param {object} schema The referenced schema.
		 * @param {string} labelField The reference's label field.
		 * @return {string|null} The property key, or null when none fits.
		 */
		nestedPrefillKey(schema, labelField) {
			const properties = (schema && schema.properties) || {}
			return [labelField, 'name', 'title', 'label'].find((key) => properties[key]) || null
		},

		/**
		 * The create-form settings of the index page that lists a schema, in
		 * the shape the nested CnFormDialog binds: the same `excludeFields`,
		 * `includeFields`, `fieldOverrides`, `formSize` and `formColumns`
		 * CnIndexPage hands its own Add form, so creating from a picker shows
		 * the form the page shows. Without a page, the form's defaults.
		 *
		 * @spec openspec/specs/schema-utilities/spec.md
		 * @param {object|null} config The page's `config`, or null.
		 * @return {{excludeFields: string[], includeFields: (string[]|null), fieldOverrides: object, size: string, columns: number}} The form settings.
		 */
		nestedFormConfig(config) {
			const c = config || {}
			const isMap = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
			return {
				excludeFields: Array.isArray(c.excludeFields) ? c.excludeFields : [],
				includeFields: Array.isArray(c.includeFields) ? c.includeFields : null,
				fieldOverrides: isMap(c.fieldOverrides) ? c.fieldOverrides : {},
				size: typeof c.formSize === 'string' && c.formSize !== '' ? c.formSize : 'normal',
				columns: c.formColumns === 2 ? 2 : 1,
			}
		},

		/**
		 * How the app creates objects of a schema, read off the manifest page
		 * that lists them: the index page whose `config.schema` (and, when it
		 * names one, `config.register`) matches. Its `config.createOverride` is
		 * resolved to the registered handler; its `config.createModal` is the
		 * registry key of a `kind: 'modal'` dialog; its form settings
		 * (`fieldOverrides` and friends) shape the nested form.
		 *
		 * The schema is matched on any of the given references, so a caller
		 * holding the referenced schema can pass its slug, id and uuid: the
		 * manifest names a schema by slug, a stored `$ref` often by id.
		 *
		 * @spec openspec/specs/schema-utilities/spec.md
		 * @param {string} register The reference's register.
		 * @param {string|Array<string|number>} schemaRefs The schema's slug, id or uuid, one or several.
		 * @return {{page: (object|null), override: (((formData: object, ctx: object) => Promise<object>)|null), modal: (string|null), form: (object|null)}} What the app declared.
		 */
		appCreateFor(register, schemaRefs) {
			const none = { page: null, override: null, modal: null, form: null }
			const pages = this.cnManifest && Array.isArray(this.cnManifest.pages) ? this.cnManifest.pages : []
			const wanted = (Array.isArray(schemaRefs) ? schemaRefs : [schemaRefs])
				.filter((ref) => ref !== undefined && ref !== null && ref !== '')
				.map((ref) => String(ref).toLowerCase())
			const page = pages.find((p) => {
				const config = p && p.config
				if (!config || config.schema === undefined || config.schema === null) {
					return false
				}
				if (!wanted.includes(String(config.schema).toLowerCase())) {
					return false
				}
				return !config.register || String(config.register) === String(register)
			})
			if (!page) {
				return none
			}
			const config = page.config
			const override = typeof config.createOverride === 'function'
				? config.createOverride
				: resolveCreateOverrideHandler(config.createOverride, this.cnRegistry, this.cnCustomComponents)
			const modalEntry = typeof config.createModal === 'string' && config.createModal !== ''
				? (this.cnRegistry || {})[config.createModal]
				: null
			const modal = modalEntry && modalEntry.kind === 'modal' && typeof this.cnOpenModal === 'function'
				? config.createModal
				: null
			return { page, override: override || null, modal, form: this.nestedFormConfig(config) }
		},

		/**
		 * Open the app's own create dialog (a registry modal) for a picker and
		 * wait for it. The dialog reports the new object (or its id) with a
		 * `created` event; `close` without one resolves null so the field stays
		 * as it was. A reported id is fetched so the picker can label it.
		 *
		 * @spec openspec/specs/schema-utilities/spec.md
		 * @param {string|object} key The registry key of the modal, or the dialog component for `open`.
		 * @param {object} store The object store.
		 * @param {string} slug The object type slug.
		 * @param {string} labelField The property the typed term belongs in.
		 * @param {string} term The typed search term.
		 * @param {object} [props] More props for the dialog (a field's `createModalProps`).
		 * @param {(key: (string|object), props: object) => void} [open] Opens the dialog; the app's modal slot by default.
		 * @return {Promise<object|null>} The created object, or null.
		 */
		openAppCreateModal(key, store, slug, labelField, term, props = {}, open = this.cnOpenModal) {
			return new Promise((resolve) => {
				let settled = false
				let reported = false
				const settle = (value) => {
					if (!settled) {
						settled = true
						resolve(value)
					}
				}
				open(key, {
					...props,
					initialData: term ? { [labelField]: term } : {},
					onCreated: async (created) => {
						if (created && typeof created === 'object') {
							settle(created)
							return
						}
						if (typeof created !== 'string' && typeof created !== 'number') {
							return
						}
						reported = true
						let obj
						try {
							obj = await store.fetchObject(slug, String(created))
						} catch {
							obj = null
						}
						settle(obj || { id: String(created), [labelField]: term })
					},
					onClose: () => {
						// A dialog often emits `close` right after `created`,
						// while the id is still being fetched: that fetch settles.
						if (!reported) {
							settle(null)
						}
					},
				})
			})
		},

		/**
		 * The nested create form was confirmed: save the object, hand it to
		 * the waiting picker and close the nested form. A refused save keeps
		 * the nested form open with the server's message.
		 *
		 * @spec openspec/specs/schema-utilities/spec.md
		 * @param {object} formData The nested form's values.
		 * @return {Promise<void>}
		 */
		async onNestedCreateConfirm(formData) {
			const pending = this.nestedCreate
			if (!pending) {
				return
			}
			const store = this.getObjectStore()
			let created = null
			let thrown = null
			if (pending.override) {
				// The app's create override owns persistence (same contract as
				// CnIndexPage's `createOverride`).
				try {
					created = await pending.override(formData, {
						register: pending.register,
						schema: pending.schemaRef,
						objectType: pending.slug,
						effectiveSchema: pending.schema,
					})
				} catch (err) {
					thrown = (err && err.response && err.response.data && err.response.data.error) || (err && err.message) || null
				}
			} else {
				created = store ? await store.saveObject(pending.slug, formData) : null
			}
			if (!created) {
				const error = store && store.errors ? store.errors[pending.slug] : null
				const message = thrown
					|| (!pending.override && error && error.message)
					|| t('nextcloud-vue', 'The item could not be created.')
				const dialog = this.$refs.nestedCreateDialog
				if (dialog && typeof dialog.setValidationErrors === 'function') {
					dialog.setValidationErrors({}, message)
				}
				return
			}
			this.nestedCreate = null
			pending.resolve(created)
		},

		/**
		 * The nested create form was closed without saving: leave the field
		 * as it was.
		 *
		 * @return {void}
		 */
		onNestedCreateClose() {
			const pending = this.nestedCreate
			this.nestedCreate = null
			if (pending) {
				pending.resolve(null)
			}
		},

		/**
		 * Write a value at a plain or dotted key; a dotted key reaches a field
		 * of an object property.
		 *
		 * @param {string} key   Field key, or `parent.child`.
		 * @param {*}      value The value to write.
		 */
		writeDotted(key, value) {
			if (Object.hasOwn(this.formData, key) || !key.includes('.')) {
				this.updateField(key, value)
				return
			}
			const [head, ...rest] = key.split('.')
			const leaf = rest.pop()
			// The leaf is compared inline because CodeQL does not follow an imported guard.
			if (leaf === '__proto__' || leaf === 'constructor' || leaf === 'prototype'
				|| isPrototypeKey(head) || rest.some(isPrototypeKey)) {
				return
			}
			const clone = JSON.parse(JSON.stringify(this.formData[head] ?? {}))
			let cur = clone
			rest.forEach((k) => {
				if (cur[k] === null || typeof cur[k] !== 'object') {
					cur[k] = {}
				}
				cur = cur[k]
			})
			cur[leaf] = value
			this.updateField(head, clone)
		},

		/**
		 * After a registry pick resolved, fill empty sibling fields from the
		 * declaration's `config.fill` map and ask once before replacing typed
		 * values. Mode `live` fills nothing.
		 *
		 * @param {object} field   The property-source field.
		 * @param {{value: *}} payload The resolved answer.
		 * @return {Promise<void>}
		 */
		async onPropertySourceResolved(field, payload) {
			const source = field.propertySource
			if (!source || source.mode !== 'default' || !source.config || !source.config.fill) {
				return
			}
			const known = new Set(this.resolvedFields.map((f) => f.key))
			const { apply, conflicts } = planPropertySourceFill(
				source.config.fill,
				payload.value,
				this.formData,
				(key) => known.has(key) || known.has(String(key).split('.')[0]),
			)
			apply.forEach(({ key, value }) => this.writeDotted(key, value))
			if (conflicts.length === 0) {
				return
			}
			const labelOf = (key) => {
				const f = this.resolvedFields.find((x) => x.key === key)
				return f ? f.label : key
			}
			const replace = await new Promise((resolve) => {
				this.pendingReplace = {
					changes: conflicts.map((c) => ({ ...c, label: labelOf(c.key), oldValue: getDotted(this.formData, c.key) })),
					resolve,
				}
			})
			if (replace) {
				conflicts.forEach(({ key, newValue }) => this.writeDotted(key, newValue))
			}
		},

		/**
		 * Answer the pending replace question.
		 *
		 * @param {boolean} replace True to overwrite the typed values.
		 */
		resolveReplace(replace) {
			const pending = this.pendingReplace
			this.pendingReplace = null
			if (pending) {
				pending.resolve(replace)
			}
		},

		/**
		 * Copy template values off a selected/created reference object into the
		 * form, per the field's `fillFrom` map (`{ formKey: sourceKey }`). When
		 * `source` is an id, the object is fetched first. Overwrites existing
		 * values so re-selecting a template refreshes them; no-op without a map.
		 *
		 * @param {object}        field  The reference field carrying `fillFrom`.
		 * @param {object|string} source The selected object, or its UUID.
		 * @return {Promise<void>}
		 */
		async applyTemplateFill(field, source) {
			if (!field || !field.fillFrom || !source) {
				return
			}
			let obj = (typeof source === 'object') ? source : null
			if (!obj) {
				const register = this.referenceRegister(field)
				const store = this.getObjectStore()
				if (!register || !store || !field.reference) {
					return
				}
				try {
					const slug = store.createObjectTypeSlug(register, field.reference.schema)
					if (!store.objectTypeRegistry[slug]) {
						store.registerObjectType(slug, field.reference.schema, register)
					}
					obj = await store.fetchObject(slug, String(source))
				} catch (err) {
					// eslint-disable-next-line no-console
					console.error(`CnFormDialog: template fill fetch failed for "${field.key}":`, err)
					return
				}
			}
			if (!obj) {
				return
			}
			for (const formKey of Object.keys(field.fillFrom)) {
				const sourceKey = field.fillFrom[formKey]
				const value = obj[sourceKey]
				if (value !== undefined && value !== null) {
					this.updateField(formKey, value)
				}
			}
		},

		/**
		 * Whether an optional object (`widget: 'object-switch'`) is on: it
		 * holds an object rather than null.
		 *
		 * @param {object} field The field.
		 * @return {boolean}
		 * @spec openspec/specs/form-dialog/spec.md#requirement-an-optional-object-has-a-switch
		 */
		isObjectOn(field) {
			const value = this.formData[field.key]
			return value !== null && value !== undefined && typeof value === 'object'
		},

		/**
		 * Turn an optional object on (its `defaults`) or off (null). Its fields
		 * at dotted paths follow: on they take the defaults, off they clear.
		 *
		 * @param {object} field The field, with optional `defaults`.
		 * @param {boolean} on Whether the object is wanted.
		 * @return {void}
		 * @spec openspec/specs/form-dialog/spec.md#requirement-an-optional-object-has-a-switch
		 */
		setObjectOn(field, on) {
			const defaults = field.defaults && typeof field.defaults === 'object' ? field.defaults : {}
			this.updateField(field.key, on ? { ...defaults } : null)
			const prefix = field.key + '.'
			for (const other of this.resolvedFields) {
				if (other.key.startsWith(prefix)) {
					const value = on ? readPath(defaults, other.key.slice(prefix.length)) : undefined
					this.updateField(other.key, value === undefined ? null : value)
				}
			}
		},

		/**
		 * Whether an enum `widget:"switch"` field is currently "on" — i.e. its
		 * value equals the last enum value (off → first enum value).
		 *
		 * @param {object} field The switch field descriptor (carries `enum`).
		 * @return {boolean}
		 */
		isSwitchOn(field) {
			const values = Array.isArray(field.enum) ? field.enum : []
			if (values.length === 0) {
				return !!this.formData[field.key]
			}
			return this.formData[field.key] === values[values.length - 1]
		},

		/**
		 * Map a switch toggle to the field's enum value: on → last enum value,
		 * off → first enum value.
		 *
		 * @param {object}  field The switch field descriptor (carries `enum`).
		 * @param {boolean} on    The new switch state.
		 * @return {unknown} The enum value to store.
		 */
		switchValueFor(field, on) {
			const values = Array.isArray(field.enum) ? field.enum : []
			if (values.length === 0) {
				return on
			}
			return on ? values[values.length - 1] : values[0]
		},

		/**
		 * Fetch the options for a `$ref` reference field: the objects of the
		 * referenced schema in the form's register, mapped to
		 * `{ id: <uuid>, label: <human name> }`. Server-filters by the search
		 * term when present. Resolved labels are cached in `referenceLabels`
		 * so the select can display the current selection's name. Fails soft
		 * (returns `[]`) when no register is set or the fetch errors.
		 *
		 * @param {object} field The field definition (must carry `field.reference`).
		 * @param {string} query The NcSelect search term.
		 * @return {Promise<Array<{id: string, label: string}>>}
		 */
		/**
		 * Lazily resolve the generic OpenRegister object store. Acquired on
		 * demand (not in `setup()`) so mounting CnFormDialog without an active
		 * Pinia — e.g. forms with no reference fields, or unit tests — never
		 * fails. Returns null when no Pinia is available.
		 *
		 * @return {object|null} The object store, or null.
		 */
		getObjectStore() {
			if (this._objectStore) {
				return this._objectStore
			}
			try {
				this._objectStore = useObjectStore()
				return this._objectStore
			} catch {
				return null
			}
		},

		/**
		 * The comparable form of a driving property's value.
		 *
		 * A `$ref` picker may hold either the bare UUID or the whole option
		 * object, depending on whether the user has just chosen it or it came
		 * back from the server. Both must produce the same signature, or
		 * merely opening an existing record would look like a change and
		 * refetch its definitions.
		 *
		 * @param {unknown} value The raw form value.
		 * @return {string} The value's identity, '' when unset.
		 */
		dynamicDriverValue(value) {
			if (value === null || value === undefined || value === '') {
				return ''
			}
			if (typeof value === 'object') {
				return String(value.id || value.uuid || '')
			}
			return String(value)
		},

		/**
		 * A dynamic field placed in the section its declaration names.
		 *
		 * An `x-openregister-extends-form` block may carry `section: { heading,
		 * note, fallback }`: the fields it adds then open a section of their own
		 * under `heading`, where `{label}` is the chosen record's title (or
		 * `fallback` while the title is unknown), with `note` as a line under it.
		 *
		 * @param {object} field A field built from the dynamic properties.
		 * @return {object} The field, with `section` and `sectionNote` when declared.
		 * @spec openspec/specs/extends-form-section/spec.md#requirement-a-chosen-records-fields-can-open-a-section-named-after-it
		 */
		withDeclaredSection(field) {
			const owner = this.dynamicOwners[field.key]
			const declaration = owner ? this.extendsDeclarations.find(({ key }) => key === owner) : null
			const section = declaration && declaration.config && declaration.config.section
			if (!section || typeof section !== 'object' || typeof section.heading !== 'string' || section.heading === '') {
				return field
			}
			const tr = (text) => (typeof this.cnTranslate === 'function' ? this.cnTranslate(text) : text)
			const label = this.dynamicSectionLabels[owner] || ''
			const heading = label !== ''
				? tr(section.heading).replace('{label}', label)
				: tr(typeof section.fallback === 'string' && section.fallback !== '' ? section.fallback : section.heading.replace('{label}', '').trim())
			return { ...field, section: heading, sectionNote: typeof section.note === 'string' ? section.note : '' }
		},

		/**
		 * The title of the record a driving field holds, for its section heading.
		 *
		 * A picker holding the chosen option object answers from it; a bare id
		 * is read from the store, as the prefill reads it.
		 *
		 * @param {string} key The driving field.
		 * @param {object} store The object store.
		 * @return {Promise<string>} The title, '' when it cannot be read.
		 * @spec openspec/specs/extends-form-section/spec.md#requirement-a-chosen-records-fields-can-open-a-section-named-after-it
		 */
		async drivingRecordLabel(key, store) {
			const value = this.formData[key]
			if (value && typeof value === 'object') {
				const own = value.label || value.title || value.name
				if (typeof own === 'string' && own !== '') {
					return own
				}
			}
			const field = this.resolvedFields.find((f) => f.key === key)
			const schemaSlug = field && field.reference && field.reference.schema
			const register = field ? this.referenceRegister(field) : this.register
			if (!schemaSlug || !register) {
				return ''
			}
			const slug = store.createObjectTypeSlug(register, schemaSlug)
			if (!store.objectTypeRegistry[slug]) {
				store.registerObjectType(slug, schemaSlug, register)
			}
			const record = await store.fetchObject(slug, this.dynamicDriverValue(value))
			const title = record && (record.title || record.name)
			return typeof title === 'string' ? title : ''
		},

		/**
		 * The definition records the caller handed over for a driving field,
		 * when the field holds the value they were read for; null otherwise.
		 *
		 * @param {string} key The driving field.
		 * @return {Array<object>|null} The records, or null to read them.
		 * @spec openspec/specs/preloaded-form-definitions/spec.md#requirement-a-form-takes-definitions-its-caller-already-read
		 */
		preloadedRecordsFor(key) {
			const preloaded = this.preloadedDefinitions && this.preloadedDefinitions[key]
			if (!preloaded || typeof preloaded !== 'object' || !Array.isArray(preloaded.records)) {
				return null
			}
			const value = this.dynamicDriverValue(preloaded.value)
			if (value === '' || value !== this.dynamicDriverValue(this.formData[key])) {
				return null
			}
			return preloaded.records
		},

		/**
		 * Ask `layoutFrom` for the layout of a driving value and install it.
		 * An empty value, a missing handler, a null or non-object answer and
		 * a failed call all clear it; a slower earlier answer never replaces
		 * a later choice's.
		 *
		 * @param {string} value The driving value.
		 * @return {Promise<void>}
		 * @spec openspec/specs/form-dialog/spec.md#requirement-a-form-takes-a-layout-served-for-a-chosen-value
		 */
		async loadServedLayout(value) {
			this.servedLayoutToken = value
			const name = this.layoutFrom ? this.layoutFrom.handler : null
			const handler = typeof name === 'function'
				? name
				: resolveRegisteredHandler(name, this.cnRegistry, this.cnCustomComponents)
			if (value === '' || typeof handler !== 'function') {
				this.servedOverrides = {}
				return
			}
			let answer = null
			try {
				answer = await handler(value, { ...this.formData })
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('CnFormDialog: could not read the layout for this selection:', err)
			}
			if (this.servedLayoutToken !== value) {
				return
			}
			this.servedOverrides = answer && typeof answer === 'object' && !Array.isArray(answer) ? answer : {}
		},

		/**
		 * Ask `draftFrom` for the draft kept for a driving value and offer it.
		 * An empty value, a missing handler, an answer without values and a
		 * failed call all withdraw the offer; a slower earlier answer never
		 * replaces a later choice's.
		 *
		 * @param {string} value The driving value.
		 * @return {Promise<void>}
		 * @spec openspec/specs/form-dialog/spec.md#requirement-a-create-form-offers-a-draft-served-for-a-chosen-value
		 */
		async loadServedDraft(value) {
			this.servedDraftToken = value
			this.servedDraftOffer = null
			const name = this.draftFrom ? this.draftFrom.handler : null
			const handler = typeof name === 'function'
				? name
				: resolveRegisteredHandler(name, this.cnRegistry, this.cnCustomComponents)
			if (value === '' || typeof handler !== 'function') {
				return
			}
			let answer = null
			try {
				answer = await handler(value, { ...this.formData })
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('CnFormDialog: could not read the draft for this selection:', err)
			}
			if (this.servedDraftToken !== value) {
				return
			}
			const values = answer && typeof answer === 'object' && answer.values && typeof answer.values === 'object' && !Array.isArray(answer.values)
				? answer.values
				: null
			if (values === null || Object.keys(values).length === 0) {
				return
			}
			this.servedDraftOffer = { values: { ...values }, updated: typeof answer.updated === 'string' ? answer.updated : '' }
		},

		/**
		 * Fetch and install the extra fields the current driving values ask
		 * for. A driver that is unset clears them; a fetch that fails leaves
		 * them cleared rather than half-populated, because a form missing a
		 * required question it never showed is worse than one that shows none.
		 *
		 * @param {string} token The driver signature this load is for.
		 * @return {Promise<void>}
		 */
		async loadDynamicProperties(token) {
			this.dynamicToken = token
			const active = this.extendsDeclarations
				.filter(({ key }) => this.dynamicDriverValue(this.formData[key]) !== '')
			if (active.length === 0) {
				this.dynamicProperties = {}
				this.dynamicRequired = []
				this.dynamicOwners = {}
				this.dynamicSectionLabels = {}
				this.dynamicLoading = false
				return
			}
			const store = this.getObjectStore()
			if (!store) {
				return
			}

			this.dynamicLoading = true
			const properties = {}
			const required = []
			const owners = {}
			const definitions = []
			const labels = {}
			try {
				for (const { key, config } of active) {
					if (config.section && typeof config.section === 'object') {
						labels[key] = await this.drivingRecordLabel(key, store).catch(() => '')
					}
					const schemaSlug = config.definitions && config.definitions.schema
					// A definitions schema normally lives beside the object's own,
					// so the form's register is the default; `register` names
					// another app's when it does not (ADR-066).
					const register = (config.definitions && config.definitions.register) || this.register
					if (!schemaSlug || !register) {
						continue
					}
					const slug = store.createObjectTypeSlug(register, schemaSlug)
					if (!store.objectTypeRegistry[slug]) {
						store.registerObjectType(slug, schemaSlug, register)
					}
					const params = definitionQueryParams(
						config,
						this.dynamicDriverValue(this.formData[key]),
						this.formData,
					)
					const records = this.preloadedRecordsFor(key)
						|| await store.fetchCollectionForOptions(slug, params)
					// Kept for the confirm payload. Array-mode declarations
					// store the definition's NAME beside its value on the
					// parent, and the answers alone carry only ids.
					if (Array.isArray(records)) {
						definitions.push(...records)
					}
					// `orderFrom` keeps each declaration's block together and
					// after the schema's own fields, whose `order` values are
					// authored well below this.
					const mappedProps = propertiesFromDefinitions(
						Array.isArray(records) ? records : [],
						config,
						{ orderFrom: 1000 + Object.keys(properties).length, create: this.isCreateMode },
					)
					Object.assign(properties, mappedProps.properties)
					required.push(...mappedProps.required)
					for (const propKey of Object.keys(mappedProps.properties)) {
						owners[propKey] = key
					}
				}
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('CnFormDialog: could not load the fields for this selection:', err)
			}
			// A slower earlier fetch must not overwrite a later selection's
			// fields; the signature it started under is the only way to tell.
			if (this.dynamicToken !== token) {
				return
			}
			this.dynamicDefinitions = definitions
			this.dynamicSectionLabels = labels
			this.dynamicProperties = properties
			this.dynamicRequired = required
			this.dynamicOwners = owners
			this.dynamicLoading = false
			this.seedStoredAnswers(active, properties)
			this.seedDynamicDefaults(properties)
		},

		/**
		 * Put the stored answers and defaults back after the record was
		 * seeded again. The data-driven fields load once per driving value,
		 * so a record read again with the same driver (the detail page does
		 * so once it holds the edit lock) would otherwise leave them empty.
		 *
		 * @return {void}
		 * @spec openspec/specs/dynamic-answers-on-edit/spec.md#requirement-the-edit-form-shows-the-stored-answers
		 */
		reseedDynamicAnswers() {
			if (this.dynamicLoading || this.dynamicToken !== this.dynamicDriverToken) {
				return
			}
			const properties = this.dynamicProperties || {}
			if (Object.keys(properties).length === 0) {
				return
			}
			const active = this.extendsDeclarations
				.filter(({ key }) => this.dynamicDriverValue(this.formData[key]) !== '')
			this.seedStoredAnswers(active, properties)
			this.seedDynamicDefaults(properties)
		},

		/**
		 * Fill the data-driven fields of a record being edited with the
		 * answers it already stores, so the edit form shows them instead of
		 * empty fields. Runs before the defaults, so a stored answer wins over
		 * a definition default; a field that already holds a value keeps it.
		 *
		 * @param {Array<{key: string, config: object}>} declarations The declarations whose fields just loaded.
		 * @param {object} properties The dynamic properties they produced.
		 * @return {void}
		 */
		seedStoredAnswers(declarations, properties) {
			if (!this.item) {
				return
			}
			for (const { config } of declarations) {
				for (const [key, value] of Object.entries(storedAnswersFor(this.item, config, properties))) {
					if (this.formData[key] === undefined || this.formData[key] === null || this.formData[key] === '') {
						this.formData[key] = value
					}
				}
			}
		},

		/**
		 * Put the answers of each declaration that stores them on the object
		 * itself into the payload, merged over the array it already holds, so
		 * any host that saves the payload saves the answers and an edit keeps
		 * the stored answers it did not change.
		 *
		 * @param {object} base The object's own fields, mutated in place.
		 * @param {Array<object>} answers The answers, with their `declarationKey`.
		 * @return {void}
		 */
		foldStoredAnswers(base, answers) {
			const declarations = this.extendsDeclarations
			for (const { key, config } of declarations) {
				if (!usesArrayValues(config)) {
					continue
				}
				const mine = declarations.length === 1
					? answers
					: answers.filter((a) => a.declarationKey === key)
				if (mine.length === 0) {
					continue
				}
				// Each answer goes to the array its definition is routed to
				// (`values.arrayKeyBy`), merged over what that array holds.
				for (const [arrayKey, subset] of Object.entries(answersByArrayKey(mine, config, this.dynamicDefinitions))) {
					base[arrayKey] = mergeValueArray(base[arrayKey], subset, config, this.dynamicDefinitions)
				}
			}
		},

		/**
		 * Whether a field takes the full width of a two-column form.
		 *
		 * A textarea or a JSON editor in a half-width column is worse than no
		 * columns at all, and a checkbox pair reads as one control rather than
		 * two. The list is deliberately about the WIDGET, not the field name,
		 * so it needs no per-app configuration to behave. A field override may
		 * still ask for the full width with `width: 'full'`.
		 *
		 * @param {object} field The resolved field.
		 * @return {boolean} True when the field spans both columns.
		 */
		fieldSpansBothColumns(field) {
			if (this.columns !== 2 || !field) {
				return false
			}
			return field.width === 'full' || WIDE_WIDGETS.includes(field.widget)
		},

		/**
		 * How many rows a textarea field is high: its own `rows`, else 4.
		 *
		 * @param {object} field The field descriptor.
		 * @return {number} The rows attribute.
		 */
		textareaRows(field) {
			const rows = Number(field && field.rows)
			return Number.isInteger(rows) && rows > 0 ? rows : 4
		},

		/**
		 * The rows a textarea field's own `rows` asks for, as the
		 * `--cn-textarea-rows` the board look sizes it by; none without them,
		 * so the board look keeps its own three-line height.
		 *
		 * @param {object} field The field descriptor.
		 * @return {object|null} The style binding.
		 * @spec openspec/specs/form-dialog/spec.md#requirement-a-board-text-area-is-as-many-lines-as-its-rows
		 */
		textareaRowsStyle(field) {
			const rows = Number(field && field.rows)
			return Number.isInteger(rows) && rows > 0 ? { '--cn-textarea-rows': String(rows) } : null
		},

		/**
		 * Copy what the chosen record already answers into the empty fields
		 * that ask the same question.
		 *
		 * Only empty targets are written. Someone who has typed a title before
		 * picking a case type keeps their title, and switching case type after
		 * that keeps it too: the field is no longer empty, so it is no longer
		 * a candidate. That is the whole rule, and it is what makes the
		 * feature safe to run on every change rather than only the first.
		 *
		 * A field the person deliberately cleared reads as empty and will be
		 * filled again by the next change of case type. That is the accepted
		 * cost of not tracking per-field provenance; the alternative is a
		 * dirty-flag per field, which is a great deal of state for a case that
		 * ends with the person clearing the field again.
		 *
		 * @param {string} token The prefill signature this run is for.
		 * @return {Promise<void>}
		 */
		async applyPrefill(token) {
			this.prefillToken = token
			const active = this.prefillDecls
				.filter(({ key }) => this.dynamicDriverValue(this.formData[key]) !== '')
			if (active.length === 0) {
				return
			}

			const store = this.getObjectStore()
			if (!store) {
				return
			}

			const resolved = {}
			try {
				for (const { key, config } of active) {
					// The declaration may name its own schema; otherwise the
					// picker's own `$ref` target is the record being chosen.
					const field = this.resolvedFields.find((f) => f.key === key)
					const schemaSlug = config.schema
						|| (field && field.reference && field.reference.schema)
					const register = config.register
						|| (field ? this.referenceRegister(field) : this.register)
					if (!schemaSlug || !register) {
						continue
					}

					const slug = store.createObjectTypeSlug(register, schemaSlug)
					if (!store.objectTypeRegistry[slug]) {
						store.registerObjectType(slug, schemaSlug, register)
					}
					const record = await store.fetchObject(
						slug,
						this.dynamicDriverValue(this.formData[key]),
					)
					Object.assign(resolved, prefillValues(record, config))
				}
			} catch (err) {
				// A prefill that fails leaves the person typing the values
				// themselves, which is exactly where they were before.
				// eslint-disable-next-line no-console
				console.error('CnFormDialog: could not prefill from this selection:', err)
				return
			}

			if (this.prefillToken !== token) {
				return
			}
			for (const [target, value] of Object.entries(resolved)) {
				const current = this.formData[target]
				const empty = current === null || current === undefined || current === ''
					|| (Array.isArray(current) && current.length === 0)
				// A new record's untouched opening value gives way too; what the
				// person typed or picked never does.
				const opening = !this.item && !this.touchedFields[target]
					&& Object.hasOwn(this.openedWith, target)
					&& this.openedWith[target] === current
				if (empty || opening) {
					this.formData[target] = value
				}
			}
		},

		/**
		 * Seed a newly-arrived dynamic field with its default, without
		 * touching one the user (or the record) already answered.
		 *
		 * @param {object} properties The installed dynamic properties.
		 */
		seedDynamicDefaults(properties) {
			for (const [key, prop] of Object.entries(properties)) {
				if (prop.default === undefined) {
					continue
				}
				if (this.formData[key] !== undefined && this.formData[key] !== null && this.formData[key] !== '') {
					continue
				}
				this.formData[key] = prop.default
			}
		},

		async fetchReferenceOptions(field, query) {
			const register = this.referenceRegister(field)
			if (!register || !field.reference || !field.reference.schema) {
				return []
			}
			const store = this.getObjectStore()
			if (!store) {
				return []
			}
			try {
				const params = { _limit: 100 }
				if (query) {
					params._search = query
				}
				// Declarative option scoping (`x-relation-filter`): narrow the
				// picker to objects that fit the form's CURRENT values — e.g. a
				// line item's `product` scoped to the chosen leadProduct. Mirrors
				// CnObjectDataWidget: values are token-resolved (@object.<field> /
				// @objectId) against the live form data; an entry whose token stays
				// unresolved is dropped (unfiltered beats an empty picker).
				const prop = (this.schema && this.schema.properties && this.schema.properties[field.key]) || null
				const rawFilter = prop && prop['x-relation-filter']
				if (rawFilter && typeof rawFilter === 'object') {
					const ctx = { objectId: this.formData.id, object: { ...this.formData } }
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
				const slug = store.createObjectTypeSlug(register, field.reference.schema)
				if (!store.objectTypeRegistry[slug]) {
					store.registerObjectType(slug, field.reference.schema, register)
				}
				const results = await store.fetchCollectionForOptions(slug, params)
				const list = Array.isArray(results) ? results : []
				const labels = {}
				const options = list
					.filter((obj) => this.referenceObjectId(obj))
					.map((obj) => {
						const id = this.referenceObjectId(obj)
						const label = this.displayLabel(obj)
						labels[id] = label
						return { id, label }
					})
				if (Object.keys(labels).length > 0) {
					this.referenceLabels = { ...this.referenceLabels, ...labels }
				}
				return options
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error(`CnFormDialog: reference fetch failed for field "${field.key}":`, err)
				return []
			}
		},

		/**
		 * Resolve a single reference UUID to its `{ id, label }` option,
		 * fetching the object by id when its label isn't cached yet (edit mode).
		 * An object the store already holds (a caller read it before the form
		 * opened) gives the label without a second read.
		 *
		 * @param {object} field The field definition.
		 * @param {string} uuid The stored UUID.
		 * @spec openspec/specs/reference-label-from-the-store-cache/spec.md#requirement-a-reference-label-comes-from-the-stores-cached-object-first
		 */
		async resolveReferenceLabel(field, uuid) {
			const register = this.referenceRegister(field)
			if (!uuid || this.referenceLabels[uuid] || !register || !field.reference) {
				return
			}
			const store = this.getObjectStore()
			if (!store) {
				return
			}
			try {
				const slug = store.createObjectTypeSlug(register, field.reference.schema)
				if (!store.objectTypeRegistry[slug]) {
					store.registerObjectType(slug, field.reference.schema, register)
				}
				const cached = typeof store.getCachedObject === 'function' ? store.getCachedObject(slug, uuid) : null
				const obj = cached && this.referenceObjectId(cached) ? cached : await store.fetchObject(slug, uuid)
				const objId = this.referenceObjectId(obj)
				if (objId) {
					this.referenceLabels = { ...this.referenceLabels, [objId]: this.displayLabel(obj) }
				}
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error(`CnFormDialog: reference label resolve failed for "${uuid}":`, err)
			}
		},

		/**
		 * Initialize async state for all async fields and trigger initial load.
		 */
		initAsyncFields() {
			// Clean up existing timeouts
			for (const state of Object.values(this.asyncState)) {
				if (state.searchTimeout) {
					clearTimeout(state.searchTimeout)
				}
			}

			// Iterate the *transformed* fields so a resolved cross-app
			// semantic reference (now a `$ref` picker) gets async state too.
			const fields = this.resolvedFields.map((field) => this.applySemanticResolution(field))
			const newState = {}
			for (const field of fields) {
				if (this.isAsyncEnum(field) || this.isAsyncItemsEnum(field)) {
					newState[field.key] = { options: [], loading: false, searchTimeout: null }
				}
			}
			this.asyncState = newState

			// Trigger initial load for each async field. A select-or-create
			// reference loads its own options (CnResourceSelect), so it is
			// skipped here rather than fetched twice.
			this.$nextTick(() => {
				for (const field of fields) {
					if (field.allowCreate && field.reference) {
						continue
					}
					if (this.isAsyncEnum(field) || this.isAsyncItemsEnum(field)) {
						this.loadAsyncOptions(field, '')
					}
				}
			})
		},

		/**
		 * Load async options for a field by calling its enum function.
		 *
		 * @param {object} field The field definition
		 * @param {string} query Search query
		 */
		async loadAsyncOptions(field, query) {
			const state = this.asyncState[field.key]
			if (!state) {
				return
			}

			state.loading = true

			try {
				let results
				if (this.isSourcedField(field) || this.isSourcedArrayField(field)) {
					results = await this.fetchSourcedOptions(field, query)
				} else if (this.isCodedField(field) || this.isCodedArrayField(field)) {
					// Options OpenRegister serves for the bound scheme: its order,
					// its validity window, its labels in the user's language.
					results = await this.fetchCodedOptions(field)
				} else if (this.isReferenceField(field) || this.isReferenceArrayField(field)) {
					// OpenRegister object reference — fetch the referenced objects.
					results = await this.fetchReferenceOptions(field, query)
				} else if (this.isUserField(field) || this.isUserArrayField(field)) {
					// Nextcloud user reference — search real users via the core
					// autocomplete OCS endpoint. Cache labels so the current
					// selection still displays its display name.
					results = await searchNextcloudUsers(query)
					const labels = {}
					for (const opt of results) {
						if (opt && opt.id) {
							labels[opt.id] = opt.label || String(opt.id)
						}
					}
					if (Object.keys(labels).length > 0) {
						this.referenceLabels = { ...this.referenceLabels, ...labels }
					}
				} else if (this.isGroupField(field) || this.isGroupArrayField(field)) {
					// Nextcloud group: search groups, store the gid, show the name.
					results = await searchNextcloudGroups(query)
					const labels = {}
					for (const opt of results) {
						if (opt && opt.id) {
							labels[opt.id] = opt.label || String(opt.id)
						}
					}
					if (Object.keys(labels).length > 0) {
						this.referenceLabels = { ...this.referenceLabels, ...labels }
					}
				} else {
					const enumFn = typeof field.enum === 'function' ? field.enum : field.items.enum
					results = await enumFn(query)
				}
				state.options = Array.isArray(results) ? results : []
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error(`CnFormDialog: async enum error for field "${field.key}":`, err)
				state.options = []
			} finally {
				state.loading = false
			}
		},

		/**
		 * Handle search input on an async select with debounce.
		 *
		 * @param {object} field The field definition
		 * @param {string} query Search query
		 */
		onAsyncSearch(field, query) {
			const state = this.asyncState[field.key]
			if (!state) {
				return
			}

			if (state.searchTimeout) {
				clearTimeout(state.searchTimeout)
			}

			const debounceMs = field.debounce || 300

			state.searchTimeout = setTimeout(() => {
				this.loadAsyncOptions(field, query || '')
			}, debounceMs)
		},

		/**
		 * Get the effective options for a select field (async or static).
		 *
		 * @param {object} field The field definition
		 * @return {Array}
		 */
		/**
		 * The options of a `look: "search"` field as CnSearchSelect rows: each
		 * option's own `secondary` / `icon` / `avatar`, else the field's
		 * `optionSecondary` template (filled from the option), `optionIcon` and
		 * `optionAvatar`.
		 *
		 * @spec openspec/specs/search-select/spec.md#requirement-a-single-picker-can-take-the-search-look
		 * @param {object} field The field definition.
		 * @return {Array<object>}
		 */
		searchSelectOptions(field) {
			const template = typeof field.optionSecondary === 'string' ? field.optionSecondary : ''
			return this.getEffectiveOptions(field).map((option) => ({
				...option,
				secondary: option.secondary || (template ? fillTemplate(template, option).trim() : ''),
				icon: option.icon || field.optionIcon || '',
				avatar: option.avatar ?? (field.optionAvatar === true),
			}))
		},

		/**
		 * Pick the option a CnSearchSelect field emitted by its id, and hand
		 * it to the select change handler.
		 *
		 * @spec openspec/specs/search-select/spec.md#requirement-a-single-picker-can-take-the-search-look
		 * @param {object} field The field definition.
		 * @param {string|number|null} id The chosen option's id.
		 */
		onSearchSelectChange(field, id) {
			if (id === null || id === undefined) {
				this.onEffectiveSelectChange(field, null)
				return
			}
			const option = this.searchSelectOptions(field).find((o) => String(o.id ?? o.value) === String(id)) || { id, label: String(id) }
			const { secondary, icon, avatar, ...plain } = option
			this.onEffectiveSelectChange(field, plain)
		},

		getEffectiveOptions(field) {
			if (this.isAsyncEnum(field)) {
				// TODO: restore to `this.asyncState[field.key]?.options || []` once on Vue 3 (buble doesn't support optional chaining)
				return (this.asyncState[field.key] && this.asyncState[field.key].options) || []
			}
			return this.narrowToDependentValues(field, this.getEnumOptions(field))
		},

		/**
		 * The `x-openregister-dependent-values` table of a field's property
		 * (or of its items): `{ controlledBy, allowed }`, or null.
		 *
		 * @param {object} field The field.
		 * @return {{controlledBy: string, allowed: object}|null}
		 * @spec openspec/specs/form-dialog/spec.md#requirement-a-field-offers-only-the-values-its-controlling-field-allows
		 */
		dependentValuesOf(field) {
			const prop = (this.schema && this.schema.properties && this.schema.properties[field.key]) || null
			const decl = prop && (prop['x-openregister-dependent-values'] || (prop.items && prop.items['x-openregister-dependent-values']))
			if (!decl || typeof decl.controlledBy !== 'string' || decl.controlledBy === '' || !decl.allowed || typeof decl.allowed !== 'object') {
				return null
			}
			return decl
		},

		/**
		 * The values a dependent field may take now: the table row of the
		 * controlling field's value, or null when the field is unconstrained
		 * (no table, or a controlling value the table does not list).
		 *
		 * @param {object} field The field.
		 * @return {Array<string>|null} The allowed values, or null for any.
		 * @spec openspec/specs/form-dialog/spec.md#requirement-a-field-offers-only-the-values-its-controlling-field-allows
		 */
		dependentAllowed(field) {
			const decl = this.dependentValuesOf(field)
			if (!decl) {
				return null
			}
			const raw = this.formData[decl.controlledBy]
			const controlling = raw && typeof raw === 'object' ? (raw.id ?? raw.value) : raw
			if (controlling === null || controlling === undefined || controlling === '' || !Object.hasOwn(decl.allowed, String(controlling))) {
				return null
			}
			const row = decl.allowed[String(controlling)]
			return Array.isArray(row) ? row.map(String) : []
		},

		/**
		 * Options narrowed to what the controlling field allows.
		 *
		 * @param {object} field The field.
		 * @param {Array<object>} options The options.
		 * @return {Array<object>} The allowed options, the same objects.
		 */
		narrowToDependentValues(field, options) {
			const allowed = this.dependentAllowed(field)
			return allowed === null ? options : options.filter((option) => allowed.includes(String(option.id ?? option.value)))
		},

		/**
		 * Get the effective selected value for a select field (async or static).
		 *
		 * @param {object} field The field definition
		 * @return {object|null}
		 */
		getEffectiveSelectedOption(field) {
			if (this.isIdPickerField(field)) {
				// Reference / user fields store the UUID/UID — resolve it to a
				// display option `{ id, label }` (label from the resolved-labels
				// cache, falling back to the id until it loads).
				const uuid = this.formData[field.key]
				if (uuid === null || uuid === undefined || uuid === '') {
					return null
				}
				const label = this.referenceLabels[uuid] || String(uuid)
				// NcSelectUsers reads `displayName`, not `label` — a user field's
				// selected option needs both.
				return this.isUserField(field) ? { id: uuid, label, displayName: label } : { id: uuid, label }
			}
			if (this.isAsyncEnum(field)) {
				// For async fields, formData stores the full option object
				return this.formData[field.key] || null
			}
			return this.getSelectedEnumOption(field)
		},

		/**
		 * Handle select change for both async and static fields.
		 *
		 * @param {object} field The field definition
		 * @param {object|null} option The selected option
		 */
		onEffectiveSelectChange(field, option) {
			if (this.isIdPickerField(field)) {
				// Reference / user fields store the chosen id (UUID / UID),
				// not the full option. Cache its label so the selection displays.
				// A user option can carry only `displayName` (NcSelectUsers' own
				// shape), and without that fallback the chip showed the uid.
				if (option && option.id) {
					const name = option.label || option.displayName || this.referenceLabels[option.id]
					if (name) {
						this.referenceLabels = { ...this.referenceLabels, [option.id]: name }
					} else if (this.isUserField(field)) {
						this.resolveUserLabel(option.id)
					}
				}
				this.updateField(field.key, option ? option.id : null)
				// Reference options are label-only ({id,label}) — pass the id so
				// template pre-fill fetches the full object.
				if (option && option.id && this.isReferenceField(field)) {
					this.applyTemplateFill(field, String(option.id))
				}
			} else if (this.isAsyncEnum(field)) {
				// Store full option object for async selects
				this.updateField(field.key, option || null)
			} else {
				this.onSelectChange(field.key, option)
			}
		},

		/**
		 * Get effective options for a multiselect field (async or static).
		 *
		 * @param {object} field The field definition
		 * @return {Array}
		 */
		getEffectiveArrayOptions(field) {
			if (this.isAsyncItemsEnum(field)) {
				// TODO: restore to `this.asyncState[field.key]?.options || []` once on Vue 3 (buble doesn't support optional chaining)
				return (this.asyncState[field.key] && this.asyncState[field.key].options) || []
			}
			return this.narrowToDependentValues(field, this.getArrayEnumOptions(field))
		},

		/**
		 * Get effective selected values for a multiselect field (async or static).
		 *
		 * @param {object} field The field definition
		 * @return {Array}
		 */
		getEffectiveSelectedArrayOptions(field) {
			if (this.isIdPickerArrayField(field)) {
				// Reference / user arrays store an array of ids (UUIDs / UIDs) —
				// resolve each to a display option `{ id, label }`.
				const uuids = this.formData[field.key]
				if (!Array.isArray(uuids)) {
					return []
				}
				return uuids.map((uuid) => ({ id: uuid, label: this.referenceLabels[uuid] || String(uuid) }))
			}
			if (this.isAsyncItemsEnum(field)) {
				// For async fields, formData stores array of full option objects
				return this.formData[field.key] || []
			}
			return this.getSelectedArrayOptions(field)
		},

		/**
		 * Handle multiselect change for both async and static fields.
		 *
		 * @param {object} field The field definition
		 * @param {Array} options The selected options
		 */
		onEffectiveMultiSelectChange(field, options) {
			if (this.isIdPickerArrayField(field)) {
				// Reference / user arrays store an array of ids (UUIDs / UIDs).
				// Cache labels so the chips still display the human names.
				const list = options || []
				const labels = {}
				for (const o of list) {
					if (o && o.id) {
						labels[o.id] = o.label || o.displayName || this.referenceLabels[o.id] || String(o.id)
					}
				}
				if (Object.keys(labels).length > 0) {
					this.referenceLabels = { ...this.referenceLabels, ...labels }
				}
				this.updateField(field.key, list.map((o) => o.id))
			} else if (this.isAsyncItemsEnum(field)) {
				// Store full option objects for async multiselect
				this.updateField(field.key, options || [])
			} else {
				this.onMultiSelectChange(field.key, options)
			}
		},

		/**
		 * Whether a field's async options are currently loading.
		 *
		 * @param {object} field The field definition
		 * @return {boolean}
		 */
		isFieldLoading(field) {
			// TODO: restore to `this.asyncState[field.key]?.loading || false` once on Vue 3 (buble doesn't support optional chaining)
			return (this.asyncState[field.key] && this.asyncState[field.key].loading) || false
		},

		/**
		 * Whether a field has any async behavior (enum or items.enum is a function).
		 *
		 * @param {object} field The field definition
		 * @return {boolean}
		 */
		isFieldAsync(field) {
			return this.isAsyncEnum(field) || this.isAsyncItemsEnum(field)
		},

		/**
		 * A condition group's errors by node path: the config's, then what its hint widget reported.
		 *
		 * @param {object} field The field.
		 * @return {object} Messages by node path.
		 */
		conditionGroupErrors(field) {
			return { ...((field.conditionGroup && field.conditionGroup.errors) || {}), ...(this.hintNodeErrors[field.key] || {}) }
		},

		/**
		 * Record what a field's hint widget says about the value: a message holds Save, null releases it.
		 *
		 * @param {string} key The field key.
		 * @param {string|null} message The message, or null.
		 */
		setHintInvalid(key, message) {
			this.hintInvalid = { ...this.hintInvalid, [key]: typeof message === 'string' ? message : null }
		},

		/**
		 * Record the node errors a condition group's hint widget reported.
		 *
		 * @param {string} key The field key.
		 * @param {object|null} errors Messages by node path, or null.
		 */
		setHintNodeErrors(key, errors) {
			this.hintNodeErrors = { ...this.hintNodeErrors, [key]: errors && typeof errors === 'object' ? errors : {} }
		},

		/**
		 * The tree a condition-group field edits: the stored value, or an empty AND group.
		 *
		 * @param {object} field The field.
		 * @return {object|Array} The tree.
		 */
		conditionGroupValue(field) {
			return asConditionGroup(this.formData[field.key])
		},

		/**
		 * The fields a condition may name; `conditionGroup.fields` may be a function of the form's values.
		 *
		 * @param {object} field The field.
		 * @return {Array<object>} The fields.
		 */
		conditionGroupFields(field) {
			const given = field.conditionGroup ? field.conditionGroup.fields : null
			const fields = typeof given === 'string' ? resolveRegisteredHandler(given, this.cnRegistry, this.cnCustomComponents) : given
			const list = typeof fields === 'function' ? fields(this.formData) : fields
			return Array.isArray(list) ? list : []
		},

		/**
		 * The operators a condition offers: a map or function, or the name of a registered function.
		 *
		 * @param {object} field The field.
		 * @return {object|function(object): Array<object>|null} The operators, or null for the editor's own.
		 */
		conditionGroupOperators(field) {
			const given = field.conditionGroup ? field.conditionGroup.operators : null
			if (typeof given === 'string') {
				return resolveRegisteredHandler(given, this.cnRegistry, this.cnCustomComponents)
			}
			return given && (typeof given === 'object' || typeof given === 'function') ? given : null
		},

		/**
		 * @param {object} field The field.
		 * @return {number} The deepest level Add group may build (default 1).
		 */
		conditionGroupMaxDepth(field) {
			const depth = field.conditionGroup ? field.conditionGroup.maxDepth : undefined
			return typeof depth === 'number' ? depth : 1
		},

		/**
		 * Run client-side validation on all form fields.
		 * Checks required, minLength, maxLength, pattern, minimum, maximum.
		 *
		 * @return {boolean} True if all fields pass validation
		 * @public
		 */
		validate() {
			const newErrors = {}
			for (const field of this.visibleFields) {
				const value = this.formData[field.key]

				// Child rows: a failing row blocks the submit and names row and field.
				if (field.widget === 'child-records') {
					const problems = this.childProblems[field.key]
					if (Array.isArray(problems) && problems.length > 0) {
						newErrors[field.key] = describeRowProblem(problems)
					}
					continue
				}

				// Condition group: an empty root is no value; an unfinished condition or an empty group blocks the submit.
				if (field.widget === 'conditionGroup') {
					const tally = conditionTreeTally(value, (field.conditionGroup && field.conditionGroup.valuelessOperators) || [])
					if (tally.unfinished > 0) {
						newErrors[field.key] = t('nextcloud-vue', 'Complete every condition, or remove it.')
					} else if (field.required && tally.conditions === 0) {
						newErrors[field.key] = `${field.label} is required.`
					}
					continue
				}

				// Required check
				if (field.required) {
					if (value === null || value === undefined || value === '') {
						newErrors[field.key] = `${field.label} is required.`
						continue
					}
					if (Array.isArray(value) && value.length === 0) {
						newErrors[field.key] = `${field.label} is required.`
						continue
					}
				}

				// Skip further validation if empty and not required
				if (value === null || value === undefined || value === '') {
					continue
				}

				// Sub-objects: every row must carry the row schema's required values.
				if (field.widget === 'sub-objects' && Array.isArray(value) && field.items && Array.isArray(field.items.required)) {
					// Rows that `pruneWhen` drops on save are not checked.
					const rows = pruneRows(value, field.items, field.pruneWhen)
					for (let i = 0; i < rows.length; i++) {
						const missing = field.items.required.find((k) => {
							const cell = rows[i] ? rows[i][k] : undefined
							return cell === undefined || cell === null || cell === ''
						})
						if (missing !== undefined) {
							newErrors[field.key] = t('nextcloud-vue', 'Row {n}: {field} is required.', { n: i + 1, field: missing })
							break
						}
					}
					continue
				}

				// Duration: schema minimum / maximum given as ISO strings compare in seconds.
				if (field.widget === 'duration' && typeof value === 'string') {
					const v0 = field.validation || {}
					const secs = durationSeconds(value)
					if (secs !== null && typeof v0.minimum === 'string' && durationSeconds(v0.minimum) !== null && secs < durationSeconds(v0.minimum)) {
						newErrors[field.key] = t('nextcloud-vue', 'Minimum duration is {min}.', { min: v0.minimum })
						continue
					}
					if (secs !== null && typeof v0.maximum === 'string' && durationSeconds(v0.maximum) !== null && secs > durationSeconds(v0.maximum)) {
						newErrors[field.key] = t('nextcloud-vue', 'Maximum duration is {max}.', { max: v0.maximum })
						continue
					}
				}

				const v = field.validation || {}

				// Whether the user actually edited this field this session.
				// Persisted server values that the user never touched are
				// trusted as-is — re-running format/pattern checks against
				// them would block editing an unrelated field (e.g. a stored
				// uuid relation or a normalised date-time).
				const touched = !!this.touchedFields[field.key]

				// String length / pattern checks. minLength/maxLength only
				// apply when they are real numbers — an explicit `null`
				// (or undefined) means "no limit", not a zero cap.
				if (typeof value === 'string') {
					if (typeof v.minLength === 'number' && value.length < v.minLength) {
						newErrors[field.key] = `Minimum ${v.minLength} characters.`
					} else if (typeof v.maxLength === 'number' && value.length > v.maxLength) {
						newErrors[field.key] = `Maximum ${v.maxLength} characters.`
					} else if (v.pattern !== undefined && v.pattern !== null && touched) {
						try {
							if (!new RegExp(v.pattern).test(value)) {
								// `validation.patternMessage` names what is wrong, in the app's words.
								newErrors[field.key] = typeof v.patternMessage === 'string' && v.patternMessage !== ''
									? this.cnTranslate(v.patternMessage)
									: 'Invalid format.'
							}
						} catch {
							// Ignore invalid regex patterns
						}
					}
				}

				// Number range checks (numeric bounds only)
				if (typeof value === 'number') {
					if (typeof v.minimum === 'number' && value < v.minimum) {
						newErrors[field.key] = `Minimum value is ${v.minimum}.`
					} else if (typeof v.maximum === 'number' && value > v.maximum) {
						newErrors[field.key] = `Maximum value is ${v.maximum}.`
					}
				}
			}

			this.errors = newErrors
			return Object.keys(newErrors).length === 0
		},

		/**
		 * Whether each field marked `unique` holds a value no other stored
		 * object has (`unique: true`, or `{ filter }` to compare only among
		 * the objects that filter matches, such as `{ caseType: '@objectId' }`
		 * for the statuses of one case type). A clash is shown on the field.
		 * A check that cannot be made does not block the save; the server is
		 * the final word.
		 *
		 * @param {Array<object>} fields The fields to check.
		 * @return {Promise<boolean>} Whether every value is free.
		 * @spec openspec/specs/object-list-widget/spec.md#requirement-an-order-is-unique-among-its-siblings
		 */
		async checkUnique(fields) {
			const register = this.register
			const schema = this.schema && typeof this.schema === 'object' ? (this.schema.slug || this.schema.id) : this.schema
			if (!register || !schema) {
				return true
			}
			const ownId = this.item ? String(this.item.id ?? this.item['@self']?.id ?? this.item.uuid ?? '') : ''
			const errors = { ...this.errors }
			let free = true
			for (const field of fields) {
				const value = this.formData[field.key]
				if (value === null || value === undefined || value === '') {
					continue
				}
				const filter = field.unique && typeof field.unique === 'object' && field.unique.filter && typeof field.unique.filter === 'object' ? field.unique.filter : {}
				try {
					const rows = await fetchEndpointSource({
						url: `/apps/openregister/api/objects/${encodeURIComponent(register)}/${encodeURIComponent(String(schema))}`,
						params: { ...filter, [field.key]: value, _limit: 2 },
						responsePath: 'results',
					}, resolveObjectTokenContext(this.cnObjectContext, this.cnDetailObjectContext) || {}, { force: true })
					const taken = (Array.isArray(rows) ? rows : []).some((row) => String(row.id ?? row['@self']?.id ?? '') !== ownId)
					if (taken) {
						errors[field.key] = t('nextcloud-vue', '{field} is already used; choose another value.', { field: field.label || field.key })
						free = false
					}
				} catch {
					// The check could not be made; the server decides on save.
				}
			}
			this.errors = errors
			return free
		},

		executeConfirm() {
			if (!this.validate()) {
				return
			}
			if (!this.jsonFieldsValid) {
				return
			}
			// A field that must be unique is checked against the stored objects
			// first; the save goes on once that answered.
			const unique = this.visibleFields.filter((f) => f.unique)
			if (unique.length > 0 && !this.uniqueChecked) {
				this.checkUnique(unique).then((ok) => {
					if (!ok) {
						return
					}
					this.uniqueChecked = true
					try {
						this.executeConfirm()
					} finally {
						this.uniqueChecked = false
					}
				})
				return
			}

			this.formError = null
			this.loading = true
			// The object's own fields and the answers to its data-driven
			// questions go out separately: a value row references the parent,
			// so it cannot be written in the same call, and posting a dynamic
			// key to the parent schema would have OpenRegister drop it
			// silently — a 200, an object back, and the answer gone. A host
			// that ignores the second argument therefore still posts a clean
			// payload rather than losing declared fields to undeclared ones.
			// Publishing a draft runs the full validation above and clears the marker.
			//
			// Building the payload runs before any listener sees it. If it
			// throws, nothing is sent and only `setResult` would ever clear
			// `loading`, so Save would spin forever with the dialog locked open
			// (`no-close` is bound to `loading`). Show the reason instead.
			let base
			let answers
			try {
				const submit = this.buildSubmitPayload()
				if (this.isDraftRecord) {
					submit[this.draftField] = false
				}
				const split = splitDynamicFormData(submit)
				base = split.base
				answers = split.answers.map((answer) => ({
					...answer,
					declarationKey: this.dynamicOwners[DYNAMIC_KEY_PREFIX + answer.definitionId] || '',
				}))
				this.foldStoredAnswers(base, answers)
			} catch (error) {
				this.loading = false
				this.formError = t('nextcloud-vue', 'The form could not be saved: {message}', { message: (error && error.message) || String(error) })
				return
			}
			/**
			 * @event confirm Emitted when the user confirms the form.
			 * Payload: form data object. Includes `id` when editing. A second
			 * argument carries the data-driven answers (`{ answers, declarations }`)
			 * when the schema declares `x-openregister-extends-form`; it is
			 * `null` otherwise, which is every schema that declares nothing.
			 */
			this.$emit('confirm', base, answers.length > 0
				? { answers, declarations: this.extendsDeclarations, definitions: this.dynamicDefinitions }
				: null)
		},

		/**
		 * Take the offered draft into the form.
		 *
		 * @return {void}
		 */
		restoreDraft() {
			const offer = this.draftOffer !== null ? this.draftOffer : this.servedDraftOffer
			if (offer === null) {
				return
			}

			this.formData = { ...this.formData, ...offer.values }
			// What the person typed last time is their edit now: it counts for
			// the next draft write and survives the record arriving late.
			for (const key of Object.keys(offer.values)) {
				this.touchedFields[key] = true
			}
			this.draftOffer = null
			this.servedDraftOffer = null
		},

		/**
		 * Decline the offered draft and forget it.
		 *
		 * @return {void}
		 */
		discardDraft() {
			if (this.draftOffer === null && this.servedDraftOffer !== null) {
				// A served draft is kept elsewhere; declining it only hides it.
				this.servedDraftOffer = null
				return
			}
			this.forgetDraft(this.formDraftKey)
		},

		/**
		 * Save the record as a draft, without validating it.
		 *
		 * 🔴 THE ONE PATH AROUND VALIDATION, AND IT IS EXPLICIT. A half-filled
		 * form is the whole point of a draft, so required fields are not
		 * enforced. It is reachable only by pressing a button that says so, and
		 * only on a schema that declares somewhere to record it.
		 *
		 * @return {void}
		 */
		saveDraft() {
			if (!this.canSaveDraft) {
				return
			}

			this.formError = null
			this.loading = true
			const payload = { ...this.buildSubmitPayload(), [this.draftField]: true }
			// OpenRegister keeps a draft as the object itself in lifecycle
			// status `draft` (decision 180): only that status excuses the empty
			// required fields, so the marker alone is refused as incomplete.
			const self = payload['@self'] && typeof payload['@self'] === 'object' ? payload['@self'] : {}
			payload['@self'] = { ...self, status: 'draft' }

			/**
			 * @event draft-saved Emitted when the user asks to store the record as a draft. Payload: the form data with the draft field set and `@self.status` set to `draft`. The host saves it and calls `setResult()` as it would for a confirm.
			 */
			this.$emit('draft-saved', payload)
		},

		/**
		 * Build the payload emitted on confirm. A shallow clone of formData
		 * with one normalisation: an empty-string value on a field that
		 * carries a `format` or `pattern` constraint is coerced to `null`.
		 * An empty string is not a valid `uuid` / `email` / `date-time` etc.,
		 * so re-submitting a persisted-but-blank constrained field as `''`
		 * would trip the backend's format validator; `null` (no value) does
		 * not. Plain unconstrained string fields are left as-is.
		 *
		 * @return {object} The payload to emit.
		 */
		buildSubmitPayload() {
			const payload = { ...this.formData }
			// Hidden tenant keys: an empty one takes the platform's tenant; one
			// nobody can fill goes out absent rather than as '', so the
			// server's own default or validation handles it.
			const tenant = this._platformTenant()
			for (const key of this.tenantKeys) {
				if (!this._isEmptyTenantValue(payload[key])) {
					continue
				}
				if (tenant) {
					payload[key] = tenant
				} else {
					delete payload[key]
				}
			}
			// A field that is not stored only steers the form. A hidden field
			// with `clearWhenHidden` is written empty: hiding a field drops it
			// from the form data, and an edit sends only what it holds, so
			// without this the stored value would stay behind.
			const shown = new Set(this.visibleFields.map((f) => f.key))
			for (const field of this.resolvedFields) {
				if (field.stored === false) {
					delete payload[field.key]
				} else if (field.clearWhenHidden === true && !shown.has(field.key)) {
					payload[field.key] = field.widget === 'lines' || field.type === 'array' ? [] : null
				}
			}
			// Child records are saved as their own objects after the parent,
			// never nested in the parent's payload.
			for (const field of this.resolvedFields) {
				if (field.widget === 'child-records') {
					delete payload[field.key]
				}
				if (field.widget === 'sub-objects' && field.pruneWhen && Array.isArray(payload[field.key])) {
					payload[field.key] = pruneRows(payload[field.key], field.items, field.pruneWhen)
				}
			}
			for (const field of this.resolvedFields) {
				if (payload[field.key] !== '') {
					continue
				}
				const v = field.validation || {}
				const hasFormatConstraint = !!field.format
					|| (v.pattern !== undefined && v.pattern !== null)
				if (hasFormatConstraint) {
					payload[field.key] = null
				}
			}
			// Files over the inline cap upload after the object is saved.
			const split = splitHeldFiles(payload, this.resolvedFields.filter((f) => f.widget === 'file').map((f) => f.key))
			this.heldFiles = split.held
			this.heldKept = split.kept
			// A field at a dotted path goes back inside its object.
			return foldDottedFields(split.payload, this.resolvedFields)
		},

		/**
		 * Size options for a file field: the property's limit, and the inline cap when the limit is above it.
		 *
		 * @param {object} field The resolved field.
		 * @return {object} Props for CnFileField.
		 */
		fileLimits(field) {
			const max = field.file && field.file.maxSize
			if (!max) {
				return {}
			}
			return max > INLINE_FILE_CAP ? { maxSize: max, inlineMax: INLINE_FILE_CAP } : { maxSize: max }
		},

		/**
		 * Upload the held files of the saved object and report any that failed.
		 *
		 * @param {{id?: string, object?: object}} resultData The parent's result; its id is the saved object's id.
		 * @return {Promise<object>} The result, with an `error` naming files that were not uploaded.
		 */
		async uploadHeld(resultData) {
			const objectId = resultData.id || resultData.object?.id || resultData.object?.uuid || this.item?.id || this.item?.uuid
			const schemaId = (this.schema && (this.schema.slug || this.schema.id)) || ''
			if (!objectId || !schemaId || Object.keys(this.heldFiles).length === 0) {
				return resultData
			}
			this.uploadProgress = { loaded: 0, total: 0, file: '' }
			const outcome = await uploadHeldFiles({
				register: this.register,
				schema: String(schemaId),
				objectId,
				held: this.heldFiles,
				kept: this.heldKept,
				onProgress: (p) => {
					this.uploadProgress = p
				},
			})
			this.uploadProgress = null
			this.heldKept = { ...this.heldKept, ...Object.fromEntries(Object.entries(outcome.attached).filter(([, v]) => Array.isArray(v))) }
			this.heldFiles = heldFromFailures(outcome.failed)
			this.uploadFailedNames = outcome.failed.map((f) => f.file.name)
			this.pendingResult = resultData
			if (outcome.failed.length === 0) {
				return resultData
			}
			return { ...resultData, error: [resultData.error, t('nextcloud-vue', 'Saved, but some files were not uploaded: {files}', { files: this.uploadFailedNames.join(', ') })].filter(Boolean).join(' ') }
		},

		/** Try the files that did not upload again. */
		async retryUploads() {
			this.loading = true
			const merged = await this.uploadHeld(this.pendingResult || { success: true })
			this.loading = false
			this.applyResult(merged)
		},

		/**
		 * Set the result of the save operation. Call this from the parent
		 * after the API call completes.
		 *
		 * `{ cancelled: true }` means the save was called off on purpose (a
		 * create hook's own dialog was dismissed): the form stays open and
		 * editable, with no result and no toast.
		 *
		 * @param {{ success?: boolean, error?: string, cancelled?: boolean }} resultData - Result data to pass to the dialog
		 * @public
		 */
		setResult(resultData) {
			this.loading = false
			if (resultData && resultData.cancelled === true) {
				return undefined
			}
			if (resultData && resultData.success && Object.keys(this.heldFiles).length > 0) {
				const rows = this.resolvedFields.some((f) => f.widget === 'child-records') ? this.saveChildRecords(resultData) : Promise.resolve(resultData)
				return rows.then((merged) => this.uploadHeld(merged)).then((merged) => this.applyResult(merged))
			}
			if (resultData && resultData.success && this.resolvedFields.some((f) => f.widget === 'child-records')) {
				return this.saveChildRecords(resultData).then((merged) => this.applyResult(merged))
			}
			return this.applyResult(resultData)
		},

		/**
		 * Toast the outcome of the write, unless `feedback` is off: success
		 * names the object's title (or the schema's), a failure carries the
		 * server's message.
		 *
		 * @param {{ success?: boolean, error?: string }} resultData The result being shown.
		 */
		reportWrite(resultData) {
			if (!this.feedback || !resultData) {
				return
			}
			const feedback = useWriteFeedback()
			if (resultData.success) {
				const title = objectDisplayName(this.formData || {}) || String((this.schema && this.schema.title) || '').toLowerCase()
				feedback.success(title !== '' ? t('nextcloud-vue', 'Saved {title}', { title }) : t('nextcloud-vue', 'Saved'))
			}
			if (resultData.error) {
				feedback.error(resultData.error)
			}
		},

		/**
		 * Show a result and, on success, auto-close.
		 *
		 * @param {{ success?: boolean, error?: string }} resultData The result to show.
		 */
		applyResult(resultData) {
			this.result = resultData
			this.reportWrite(resultData)
			// A file that did not upload keeps the dialog open for Retry.
			if (resultData.success && Object.keys(this.heldFiles).length === 0) {
				// The values are on the server now, so the local copy has
				// nothing left to protect. Cleared only on SUCCESS: a failed
				// save is exactly when somebody needs their typing back.
				this.forgetDraft(this.formDraftKey)
				this.closeTimeout = setTimeout(() => {
					/**
					 * @event close Emitted when the dialog should close: the user dismissed it, or a successful save auto-closed it.
					 */
					this.$emit('close')
				}, 2000)
			}
		},

		/**
		 * Save the child-records tables after the parent: one bulk save and one
		 * bulk delete per field. A refused row is named in the result and the
		 * parent stays saved.
		 *
		 * @param {{success?: boolean, error?: string, id?: string, object?: object}} resultData The parent's result; its id (or `object.id`) is the parent id.
		 * @return {Promise<object>} The result, with an `error` listing rows that were not saved.
		 */
		async saveChildRecords(resultData) {
			const fields = this.resolvedFields.filter((f) => f.widget === 'child-records' && f.childRecords)
			if (fields.length === 0) {
				return resultData
			}
			const parentId = resultData.id || objectIdOf(resultData.object) || this.itemId
			if (!parentId) {
				// Rows with nowhere to hang are named, never dropped in silence.
				const pending = fields.some((field) => diffChildren(this.childOriginals[field.key] || [], Array.isArray(this.formData[field.key]) ? this.formData[field.key] : []).toSave.length > 0)
				return pending ? { ...resultData, error: [resultData.error, t('nextcloud-vue', 'Saved, but the rows were not saved: the record has no id.')].filter(Boolean).join(' ') } : resultData
			}
			const { save } = useChildRecords()
			const lines = []
			for (const field of fields) {
				const outcome = await save({
					register: this.register,
					schema: field.childRecords.schema,
					parentField: field.childRecords.parentField,
					parentId,
					original: this.childOriginals[field.key] || [],
					rows: Array.isArray(this.formData[field.key]) ? this.formData[field.key] : [],
				})
				for (const failure of outcome.failed) {
					lines.push(`${field.label}: ${failure.reason}`)
				}
			}
			if (lines.length === 0) {
				return resultData
			}
			return { ...resultData, error: [resultData.error, t('nextcloud-vue', 'Saved, but some rows were not saved: {rows}', { rows: lines.join('; ') })].filter(Boolean).join(' ') }
		},

		/**
		 * Read the record templates of `templateSource` (OpenRegister
		 * `/api/record-templates`, filtered by register and schema), for a
		 * create form only. A failed read offers none.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/form-dialog/spec.md#requirement-a-create-form-can-start-from-a-saved-template
		 */
		async loadRecordTemplates() {
			const source = this.templateSource
			if (!this.isCreateMode || !source || !source.register || !source.schema) {
				return
			}
			try {
				const [{ default: axios }, { generateUrl }] = await Promise.all([import('@nextcloud/axios'), import('@nextcloud/router')])
				const { data } = await axios.get(generateUrl('/apps/openregister/api/record-templates'), { params: { register: source.register, schema: source.schema } })
				const rows = Array.isArray(data) ? data : ((data && data.results) || [])
				this.recordTemplates = rows.filter((row) => row && row.name && row.values && typeof row.values === 'object')
			} catch {
				this.recordTemplates = []
			}
		},

		/**
		 * Fill the form from a record template. A value whose field the form
		 * no longer has, or whose type no longer matches the property, is
		 * left out and named; a field the person already changed keeps what
		 * they typed.
		 *
		 * A property marked `x-openregister-record-template` records the id of
		 * the template the record started from; clearing the picker clears it.
		 *
		 * @param {{id: string, name: string, values: object}|null} template The template.
		 * @spec openspec/specs/form-dialog/spec.md#requirement-a-create-form-can-start-from-a-saved-template
		 */
		applyRecordTemplate(template) {
			const properties = (this.schema && this.schema.properties) || {}
			for (const [key, prop] of Object.entries(properties)) {
				if (prop && prop['x-openregister-record-template'] === true) {
					this.formData[key] = template && template.id !== undefined && template.id !== null ? String(template.id) : null
				}
			}
			if (!template || !template.values) {
				this.appliedTemplate = null
				this.templateDropped = []
				return
			}
			const fields = new Map(this.resolvedFields.map((field) => [field.key, field]))
			const dropped = []
			for (const [key, stored] of Object.entries(template.values)) {
				const field = fields.get(key)
				// A relative date (`@today+2wd`) becomes a date on a date field; anywhere else it does not fit.
				let value = stored
				if (isTemplateDateToken(stored)) {
					const date = field && (field.widget === 'date' || field.widget === 'datetime') ? resolveTemplateDate(stored) : null
					value = date ? this.formatDateValue(field.widget, date) : undefined
				}
				if (!field || value === undefined || !templateValueFits(value, properties[key])) {
					dropped.push((field && field.label) || key)
					continue
				}
				if (!this.touchedFields[key]) {
					this.formData[key] = value
				}
			}
			this.appliedTemplate = template
			this.templateDropped = dropped
		},

		/**
		 * Set validation errors from the server WITHOUT leaving the form phase,
		 * so the user can correct the data. Call this from the parent (instead
		 * of `setResult`) when the API returns a validation error.
		 *
		 * @param {object|Array} [fieldErrors] Object keyed by field key with per-field error messages,
		 *   or OpenRegister's `errors` array (`[{ property, message }]`), each shown under its field
		 * @param {string} [message] Form-level message shown in an error note above the fields
		 * @public
		 */
		setValidationErrors(fieldErrors = {}, message = null) {
			this.loading = false
			this.result = null
			this.errors = { ...this.errors, ...fieldErrorsFrom(fieldErrors) }
			this.formError = message
			if (this.feedback && message) {
				useWriteFeedback().error(message)
			}
		},
	},
}
</script>

<style scoped>
.cn-form-dialog__templates {
	margin-bottom: 12px;
}

.cn-form-dialog__templates-note {
	margin: 4px 0 0;
	color: var(--color-text-maxcontrast);
}

/* A select option breaks between words only, never inside one. */
.cn-form-dialog__option-swatch {
	display: inline-block;
	width: 12px;
	height: 12px;
	margin-inline-end: 6px;
	border-radius: 50%;
	vertical-align: middle;
	box-shadow: inset 0 0 0 1px var(--color-border);
}

.cn-form-dialog__option-group {
	color: var(--color-text-maxcontrast);
}

/* The icon of an `optionIcons` option sits on the option's line, like the
   swatch: an MDI icon is a flex box in Nextcloud's CSS and took a line of its
   own above the name (dossiq#6337). */
.cn-form-dialog__option .cn-form-dialog__option-icon {
	display: inline-flex;
	vertical-align: middle;
	margin-inline-end: 6px;
}

.cn-form-dialog__warning {
	grid-column: 1 / -1;
	margin: 4px 0 0;
	padding: 6px 10px;
	border-inline-start: 3px solid var(--color-warning);
	background: var(--color-background-hover);
	color: var(--color-main-text);
}

.cn-form-dialog__missing-required {
	all: unset;
	cursor: pointer;
	margin-inline-end: auto;
	color: var(--color-text-maxcontrast);
	text-decoration: underline;
	text-underline-offset: 2px;
}

.cn-form-dialog__missing-required:focus-visible {
	outline: 2px solid var(--color-primary-element);
	outline-offset: 2px;
	border-radius: var(--border-radius);
}

.cn-form-dialog__field-hint {
	grid-column: 1 / -1;
	margin-top: 4px;
	color: var(--color-text-maxcontrast);
}

.cn-form-dialog__section-toggle {
	all: unset;
	cursor: pointer;
	font: inherit;
}

.cn-form-dialog__section-toggle::after {
	content: ' ▾';
}

.cn-form-dialog__section-toggle[aria-expanded='false']::after {
	content: ' ▸';
}

.cn-form-dialog__section-toggle:focus-visible {
	outline: 2px solid var(--color-primary-element);
	outline-offset: 2px;
}

.cn-form-dialog__option {
	display: block;
	min-width: 0;
	white-space: normal;
	overflow-wrap: normal;
	word-break: normal;
	hyphens: manual;
}

/* A chosen value of a multiselect or tags field is a chip of fixed height
   (NcSelect). The wrapping option text above made a long label three lines
   tall inside a one-line chip, so it spilled over the chips below it. A chip
   keeps one line, ends in an ellipsis (full label in its title) and the chips
   wrap as whole chips, one per line when the label is long. */
.cn-form-dialog__select-wrapper :deep(.vs__selected-options) {
	flex-wrap: wrap;
	min-width: 0;
}

.cn-form-dialog__select-wrapper :deep(.vs__selected) {
	max-width: calc(100% - var(--default-grid-baseline, 4px));
	min-width: 0;
}

.cn-form-dialog__option--chip {
	display: block;
	flex: 1 1 auto;
	overflow: hidden;
	white-space: nowrap;
	text-overflow: ellipsis;
}

.cn-form-dialog__draft-actions {
	display: flex;
	gap: 8px;
	margin-top: 8px;
}

/* The state is announced in WORDS, and the colour only repeats them. A
   reader who cannot see it still hears "Draft saved" (WCAG 2.2 SC 1.4.1). */
.cn-form-dialog__draft-state {
	align-self: center;
	color: var(--color-text-maxcontrast);
	font-size: 0.9em;
	margin-inline-end: auto;
}

.cn-form-dialog__switch-wrapper {
	display: flex;
	flex-direction: column;
}

.cn-form-dialog__form {
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.cn-form-dialog__field {
	margin-bottom: 8px;
}

/* Two-column layout. The grid lives on a wrapper that only exists when
   `columns` is 2, so a single-column form keeps its plain block flow and
   cannot be reflowed by a rule meant for the other mode.

   `min-width: 0` on the items is what stops a long select or a wide input
   from pushing its column past its share: a grid item's default `auto`
   minimum is its content, so without it one long option label widens the
   whole column and the two stop being equal. */
.cn-form-dialog__section {
	margin: 12px 0 0;
	padding-top: 12px;
	border-top: 1px solid var(--color-border);
	font-size: 15px;
	font-weight: 700;
}

/* The line under a section heading that says where its fields come from. */
.cn-form-dialog__section-note {
	margin: 0;
	color: var(--color-text-maxcontrast);
}

/* The first heading opens the form: no rule above it. */
.cn-form-dialog__form .cn-form-dialog__section:first-of-type {
	margin-top: 0;
	padding-top: 0;
	border-top: 0;
}

.cn-form-dialog__form--two-column {
	display: grid;
	grid-template-columns: 1fr 1fr;
	column-gap: 16px;
	align-items: start;
}

.cn-form-dialog__form--two-column > * {
	min-width: 0;
}

/* Anything that is not a field (the form-level error note, the slots above
   and below the fields) spans the full width, so a note card never sits in
   a half-width column beside an input. */
.cn-form-dialog__form--two-column > :not(.cn-form-dialog__field),
.cn-form-dialog__form--two-column > .cn-form-dialog__field--wide {
	grid-column: 1 / -1;
}

/* A narrow viewport gets the single column back. Two columns of roughly
   150px each are worse than one readable one. */
@media (max-width: 700px) {
	.cn-form-dialog__form--two-column {
		display: block;
	}
}

.cn-form-dialog__textarea-wrapper,
.cn-form-dialog__select-wrapper,
.cn-form-dialog__json-wrapper {
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.cn-form-dialog__label {
	font-weight: 600;
	font-size: 0.9em;
	color: var(--color-main-text);
}

/* Cross-app semantic reference (ADR-048) whose provider isn't installed —
   rendered disabled; the wrapper carries the mouse-over tooltip. */
.cn-form-dialog__semantic-unresolved {
	cursor: not-allowed;
}

.cn-form-dialog__textarea {
	width: 100%;
	min-height: 80px;
	padding: 8px;
	border: 2px solid var(--color-border-maxcontrast);
	border-radius: var(--border-radius-large);
	background-color: var(--color-main-background);
	color: var(--color-main-text);
	font-family: inherit;
	font-size: inherit;
	resize: vertical;
}

.cn-form-dialog__textarea:focus {
	border-color: var(--color-primary-element);
	outline: none;
}

.cn-form-dialog__textarea:disabled {
	opacity: 0.5;
	cursor: not-allowed;
}

.cn-form-dialog__helper {
	font-size: 0.85em;
	color: var(--color-text-maxcontrast);
}

.cn-form-dialog__helper--error {
	color: var(--color-error-text, var(--color-error));
}

.cn-form-dialog__dynamic-loading {
	display: flex;
	align-items: center;
	gap: 8px;
	padding: 8px 0;
	font-size: 0.9em;
	color: var(--color-text-maxcontrast);
}

.cn-form-dialog__footnote {
	display: flex;
	align-items: flex-start;
	gap: 10px;
	margin: 0;
	padding: 12px 14px;
	border-radius: var(--border-radius-large, 8px);
	background: var(--color-background-dark);
	font-size: 14px;
	line-height: 1.5;
	color: var(--color-main-text);
}

.cn-form-dialog__footnote-icon {
	flex: none;
	margin-top: 1px;
	color: var(--color-text-maxcontrast);
}
</style>
