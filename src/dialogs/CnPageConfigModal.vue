<!--
  CnPageConfigModal — edit ONE page's full config in place (ADR-041 / ADR-004).

  Opened from an index page's edit-mode config cog (CnPageRenderer wires it to
  the current page). Edits the working manifest's `page` + `page.config` directly,
  then persists on Done via the shared manifest editor. It aims to expose the
  WHOLE CnIndexPage config surface across five tabs:

    • Display  — title/description/icon, type, route, show-title, view toggle,
                 available views (allow/disallow across table/cards/list/map),
                 default view, per-view toggle labels, map config (lat/lng/geo/
                 popup fields), empty/loading text, inline search + placeholder,
                 table filter/column menus, documentation link.
    • Data     — register, schema, row-key (unique id field).
    • Columns  — which columns to show, per-column transforms (label +
                 formatter/widget/number-format), and the default sort.
    • Actions  — Add (+ label), per-row + mass actions, selection, the built-in
                 vs advanced create/edit form, mass name-field, inline action count.
    • Advanced — JSON escape-hatch for the richer array/object options that have
                 no simple control yet (quick filters, base filter, form-field
                 include/exclude + overrides, export formats, import options).

  Isolated NcDialog file per ADR-004; every NcSelect carries an inputLabel.
  CnIndexPage booleans default true EXCEPT showTitle/filterMenu/columnMenu — a
  toggle stores a value only when it DIFFERS from that per-key default and drops
  the key otherwise, keeping the persisted config minimal.
-->
<template>
	<CnDialog size="normal" :name="t('nextcloud-vue', 'Page configuration')" @closing="$emit('close')">
		<div class="cn-page-config">
			<div class="cn-page-config__tabs">
				<NcButton v-for="tab in tabs"
					:key="tab.id"
					:variant="activeTab === tab.id ? 'primary' : 'tertiary'"
					@click="activeTab = tab.id">
					{{ tab.label }}
				</NcButton>
			</div>

			<!-- Display -->
			<div v-show="activeTab === 'display'" class="cn-page-config__section">
				<div class="cn-field">
					<NcTextField :modelValue="page.title || ''"
						:label="t('nextcloud-vue', 'Title')"
						:labelVisible="true"
						@update:modelValue="(v) => page['title'] = v" />
					<p class="cn-field__hint">
						{{ t('nextcloud-vue', 'The page heading and its label in the navigation menu.') }}
					</p>
				</div>
				<div class="cn-field">
					<NcTextField :modelValue="configValue('description')"
						:label="t('nextcloud-vue', 'Description')"
						:labelVisible="true"
						:placeholder="t('nextcloud-vue', 'Optional subtitle under the title')"
						@update:modelValue="(v) => setConfig('description', v)" />
					<p class="cn-field__hint">
						{{ t('nextcloud-vue', 'Optional subtitle shown beneath the title.') }}
					</p>
				</div>
				<div class="cn-field">
					<label class="cn-field__label">{{ t('nextcloud-vue', 'Icon') }}</label>
					<CnIconBrowser :value="configValue('icon') || null"
						clearable
						@input="(v) => setConfig('icon', v)" />
					<p class="cn-field__hint">
						{{ t('nextcloud-vue', 'Icon shown next to the title. Use the ✕ next to the preview to remove it.') }}
					</p>
				</div>
				<div class="cn-field">
					<NcSelect class="cn-page-config__field"
						:modelValue="selectedType"
						:options="pageTypeOptions"
						:inputLabel="t('nextcloud-vue', 'Type')"
						label="label"
						:clearable="false"
						@update:modelValue="setType" />
					<p class="cn-field__hint">
						{{ t('nextcloud-vue', 'What the page renders: a list of records, a single record, a dashboard, or a custom component.') }}
					</p>
				</div>
				<div class="cn-field">
					<NcTextField :modelValue="page.route || ''"
						:label="t('nextcloud-vue', 'Route')"
						:labelVisible="true"
						placeholder="/example"
						@update:modelValue="(v) => page['route'] = v" />
					<p class="cn-field__hint">
						{{ t('nextcloud-vue', 'The URL path that opens this page (e.g. /dogs).') }}
					</p>
				</div>
				<div class="cn-field">
					<NcCheckboxRadioSwitch :modelValue="boolVal('showTitle')" type="switch" @update:modelValue="(c) => setBool('showTitle', c)">
						{{ t('nextcloud-vue', 'Show page title') }}
					</NcCheckboxRadioSwitch>
					<p class="cn-field__hint">
						{{ t('nextcloud-vue', 'Render the title as a heading at the top of the page body.') }}
					</p>
				</div>
				<div class="cn-field">
					<NcCheckboxRadioSwitch :modelValue="boolVal('showViewToggle')" type="switch" @update:modelValue="(c) => setBool('showViewToggle', c)">
						{{ t('nextcloud-vue', 'Show Cards / Table toggle') }}
					</NcCheckboxRadioSwitch>
					<p class="cn-field__hint">
						{{ t('nextcloud-vue', 'Let visitors switch between the table and card layouts.') }}
					</p>
				</div>
				<div class="cn-field">
					<NcSelect class="cn-page-config__field"
						:modelValue="selectedAvailableViews"
						:options="viewModeOptions"
						:inputLabel="t('nextcloud-vue', 'Available views')"
						label="label"
						:multiple="true"
						keepOpen
						:placeholder="t('nextcloud-vue', 'Cards, Table (default)')"
						@update:modelValue="setAvailableViews" />
					<p class="cn-field__hint">
						{{ t('nextcloud-vue', 'Which layouts visitors may switch between. Leave empty for the default Cards + Table. Include Map to add the map segment (configure it below).') }}
					</p>
				</div>
				<div class="cn-field">
					<NcSelect class="cn-page-config__field"
						:modelValue="selectedViewMode"
						:options="defaultViewOptions"
						:inputLabel="t('nextcloud-vue', 'Default view')"
						label="label"
						:clearable="false"
						@update:modelValue="setViewMode" />
					<p class="cn-field__hint">
						{{ t('nextcloud-vue', 'Which layout is shown first when the page opens.') }}
					</p>
				</div>
				<div class="cn-page-config__row">
					<div class="cn-field">
						<NcTextField :modelValue="configValue('tableLabel')"
							:label="t('nextcloud-vue', 'Table toggle label')"
							:labelVisible="true"
							:placeholder="t('nextcloud-vue', 'Table')"
							@update:modelValue="(v) => setConfig('tableLabel', v)" />
						<p class="cn-field__hint">
							{{ t('nextcloud-vue', 'Custom text for the Table button.') }}
						</p>
					</div>
					<div class="cn-field">
						<NcTextField :modelValue="configValue('cardsLabel')"
							:label="t('nextcloud-vue', 'Cards toggle label')"
							:labelVisible="true"
							:placeholder="t('nextcloud-vue', 'Cards')"
							@update:modelValue="(v) => setConfig('cardsLabel', v)" />
						<p class="cn-field__hint">
							{{ t('nextcloud-vue', 'Custom text for the Cards button.') }}
						</p>
					</div>
				</div>
				<div class="cn-page-config__row">
					<div class="cn-field">
						<NcTextField :modelValue="configValue('listLabel')"
							:label="t('nextcloud-vue', 'List toggle label')"
							:labelVisible="true"
							:placeholder="t('nextcloud-vue', 'List')"
							@update:modelValue="(v) => setConfig('listLabel', v)" />
						<p class="cn-field__hint">
							{{ t('nextcloud-vue', 'Custom text for the List button (when List is available).') }}
						</p>
					</div>
					<div class="cn-field">
						<NcTextField :modelValue="configValue('mapLabel')"
							:label="t('nextcloud-vue', 'Map toggle label')"
							:labelVisible="true"
							:placeholder="t('nextcloud-vue', 'Map')"
							@update:modelValue="(v) => setConfig('mapLabel', v)" />
						<p class="cn-field__hint">
							{{ t('nextcloud-vue', 'Custom text for the Map button (when Map is available).') }}
						</p>
					</div>
				</div>

				<!-- Map view configuration (shown once Map is an available view). The
				     map reads each row's coordinates from either lat/lng property paths
				     or a single GeoJSON Point property, and labels pins with the popup
				     field. Written to `config.mapConfig`. -->
				<template v-if="mapEnabled">
					<div class="cn-field cn-field--section">
						<h3 class="cn-page-config__subtitle">
							{{ t('nextcloud-vue', 'Map view') }}
						</h3>
						<p class="cn-field__hint">
							{{ t('nextcloud-vue', 'Where the map reads each record’s location. Use latitude + longitude fields, or a single GeoJSON Point field.') }}
						</p>
					</div>
					<div class="cn-page-config__row">
						<div class="cn-field">
							<NcTextField :modelValue="mapConfigValue('latField')"
								:label="t('nextcloud-vue', 'Latitude field')"
								:labelVisible="true"
								placeholder="lat"
								@update:modelValue="(v) => setMapConfig('latField', v)" />
							<p class="cn-field__hint">
								{{ t('nextcloud-vue', 'Property holding the latitude (e.g. lat).') }}
							</p>
						</div>
						<div class="cn-field">
							<NcTextField :modelValue="mapConfigValue('lngField')"
								:label="t('nextcloud-vue', 'Longitude field')"
								:labelVisible="true"
								placeholder="lng"
								@update:modelValue="(v) => setMapConfig('lngField', v)" />
							<p class="cn-field__hint">
								{{ t('nextcloud-vue', 'Property holding the longitude (e.g. lng).') }}
							</p>
						</div>
					</div>
					<div class="cn-page-config__row">
						<div class="cn-field">
							<NcTextField :modelValue="mapConfigValue('geoField')"
								:label="t('nextcloud-vue', 'GeoJSON Point field')"
								:labelVisible="true"
								placeholder="geometry"
								@update:modelValue="(v) => setMapConfig('geoField', v)" />
							<p class="cn-field__hint">
								{{ t('nextcloud-vue', 'Alternative: one property holding a GeoJSON Point. Takes precedence over lat/lng.') }}
							</p>
						</div>
						<div class="cn-field">
							<NcTextField :modelValue="mapConfigValue('popupField')"
								:label="t('nextcloud-vue', 'Popup label field')"
								:labelVisible="true"
								placeholder="title"
								@update:modelValue="(v) => setMapConfig('popupField', v)" />
							<p class="cn-field__hint">
								{{ t('nextcloud-vue', 'Property used to label each pin’s popup.') }}
							</p>
						</div>
					</div>
				</template>
				<div class="cn-field">
					<NcCheckboxRadioSwitch :modelValue="boolVal('inlineSearch')" type="switch" @update:modelValue="(c) => setBool('inlineSearch', c)">
						{{ t('nextcloud-vue', 'Inline search box') }}
					</NcCheckboxRadioSwitch>
					<p class="cn-field__hint">
						{{ t('nextcloud-vue', 'Show a search field in the page toolbar.') }}
					</p>
				</div>
				<div class="cn-field">
					<NcTextField :modelValue="configValue('searchPlaceholder')"
						:label="t('nextcloud-vue', 'Search placeholder')"
						:labelVisible="true"
						:placeholder="t('nextcloud-vue', 'Search…')"
						@update:modelValue="(v) => setConfig('searchPlaceholder', v)" />
					<p class="cn-field__hint">
						{{ t('nextcloud-vue', 'Hint text shown inside the search field.') }}
					</p>
				</div>
				<div class="cn-field">
					<NcTextField :modelValue="configValue('emptyText')"
						:label="t('nextcloud-vue', 'Empty-state text')"
						:labelVisible="true"
						:placeholder="t('nextcloud-vue', 'No items found')"
						@update:modelValue="(v) => setConfig('emptyText', v)" />
					<p class="cn-field__hint">
						{{ t('nextcloud-vue', 'Message shown when the list has no items.') }}
					</p>
				</div>
				<div class="cn-field">
					<NcTextField :modelValue="configValue('loadingText')"
						:label="t('nextcloud-vue', 'Loading text')"
						:labelVisible="true"
						:placeholder="t('nextcloud-vue', 'Loading…')"
						@update:modelValue="(v) => setConfig('loadingText', v)" />
					<p class="cn-field__hint">
						{{ t('nextcloud-vue', 'Message shown while items are loading.') }}
					</p>
				</div>
				<div class="cn-field">
					<NcCheckboxRadioSwitch :modelValue="boolVal('filterMenu')" type="switch" @update:modelValue="(c) => setBool('filterMenu', c)">
						{{ t('nextcloud-vue', 'Show table filter menu') }}
					</NcCheckboxRadioSwitch>
					<p class="cn-field__hint">
						{{ t('nextcloud-vue', 'Show the funnel menu for filtering the table. The funnel appears only when a column has set values to filter by (e.g. a status with options or a badge column).') }}
					</p>
				</div>
				<div class="cn-field">
					<NcCheckboxRadioSwitch :modelValue="boolVal('columnMenu')" type="switch" @update:modelValue="(c) => setBool('columnMenu', c)">
						{{ t('nextcloud-vue', 'Show column (show/hide) menu') }}
					</NcCheckboxRadioSwitch>
					<p class="cn-field__hint">
						{{ t('nextcloud-vue', 'Let visitors choose which columns are visible.') }}
					</p>
				</div>
				<div class="cn-page-config__row">
					<div class="cn-field">
						<NcTextField :modelValue="configValue('documentationUrl')"
							:label="t('nextcloud-vue', 'Documentation URL')"
							:labelVisible="true"
							placeholder="https://…"
							@update:modelValue="(v) => setConfig('documentationUrl', v)" />
						<p class="cn-field__hint">
							{{ t('nextcloud-vue', 'Adds a documentation link to the … menu.') }}
						</p>
					</div>
					<div class="cn-field">
						<NcTextField :modelValue="configValue('documentationLabel')"
							:label="t('nextcloud-vue', 'Documentation label')"
							:labelVisible="true"
							:placeholder="t('nextcloud-vue', 'Documentation')"
							@update:modelValue="(v) => setConfig('documentationLabel', v)" />
						<p class="cn-field__hint">
							{{ t('nextcloud-vue', 'Text for that documentation link.') }}
						</p>
					</div>
				</div>
			</div>

			<!-- Data source -->
			<div v-show="activeTab === 'data'" class="cn-page-config__section">
				<template v-if="isDataPage">
					<NcNoteCard v-if="dataSourcesError" type="error">
						{{ t('nextcloud-vue', 'Could not load registers and schemas.') }}
						<NcButton variant="tertiary" @click="retryDataSources">
							{{ t('nextcloud-vue', 'Retry') }}
						</NcButton>
					</NcNoteCard>

					<div class="cn-field">
						<NcSelect v-if="showPickers"
							class="cn-page-config__field"
							:modelValue="selectedRegister"
							:options="registerOptions"
							:inputLabel="t('nextcloud-vue', 'Register')"
							label="label"
							:clearable="true"
							:loading="dataSourcesLoading"
							:placeholder="t('nextcloud-vue', 'Choose a register')"
							@update:modelValue="setRegister" />
						<NcTextField v-else
							:modelValue="configValue('register')"
							:label="t('nextcloud-vue', 'Register')"
							:labelVisible="true"
							@update:modelValue="(v) => setConfig('register', v)" />
						<p class="cn-field__hint">
							{{ t('nextcloud-vue', 'The OpenRegister register this page reads its objects from.') }}
						</p>
					</div>

					<div class="cn-field">
						<NcSelect v-if="showPickers"
							class="cn-page-config__field"
							:modelValue="selectedSchema"
							:options="schemaOptions"
							:inputLabel="t('nextcloud-vue', 'Schema')"
							label="label"
							:clearable="true"
							:loading="dataSourcesLoading"
							:disabled="!configValue('register')"
							:placeholder="t('nextcloud-vue', 'Choose a schema')"
							@update:modelValue="setSchema" />
						<NcTextField v-else
							:modelValue="configValue('schema')"
							:label="t('nextcloud-vue', 'Schema')"
							:labelVisible="true"
							@update:modelValue="(v) => setConfig('schema', v)" />
						<p class="cn-field__hint">
							{{ t('nextcloud-vue', 'The object type (schema) within that register.') }}
						</p>
					</div>

					<div class="cn-field">
						<NcTextField :modelValue="configValue('rowKey')"
							:label="t('nextcloud-vue', 'Row identifier field')"
							:labelVisible="true"
							placeholder="id"
							@update:modelValue="(v) => setConfig('rowKey', v)" />
						<p class="cn-field__hint">
							{{ t('nextcloud-vue', 'Property that uniquely identifies each row. Defaults to id.') }}
						</p>
					</div>
				</template>
				<p v-else class="cn-page-config__hint">
					{{ t('nextcloud-vue', 'Set the type to Index or Detail to configure a data source.') }}
				</p>
			</div>

			<!-- Columns -->
			<div v-show="activeTab === 'columns'" class="cn-page-config__section">
				<template v-if="isDataPage">
					<div class="cn-field">
						<NcSelect v-if="columnOptions.length"
							class="cn-page-config__field"
							:modelValue="selectedColumns"
							:options="columnOptions"
							:inputLabel="t('nextcloud-vue', 'Columns shown')"
							label="label"
							:multiple="true"
							keepOpen
							:placeholder="t('nextcloud-vue', 'All properties')"
							@update:modelValue="setColumns" />
						<NcTextField v-else
							:modelValue="columnsText"
							:label="t('nextcloud-vue', 'Columns (comma separated)')"
							:labelVisible="true"
							placeholder="name, status"
							@update:modelValue="setColumnsText" />
						<p class="cn-field__hint">
							{{ t('nextcloud-vue', 'Pick which properties become table columns. Leave empty to show all.') }}
						</p>
					</div>

					<!-- Per-column transforms: a friendly label + a formatter/widget. -->
					<template v-if="transformColumns.length">
						<div class="cn-field cn-field--section">
							<h3 class="cn-page-config__subtitle">
								{{ t('nextcloud-vue', 'Column transforms') }}
							</h3>
							<p class="cn-field__hint">
								{{ t('nextcloud-vue', 'Give a column a custom header label and choose how its value is rendered.') }}
							</p>
						</div>
						<div v-for="col in transformColumns" :key="col" class="cn-page-config__col-transform">
							<span class="cn-page-config__col-name">{{ col }}</span>
							<NcTextField :modelValue="colLabel(col)"
								:label="t('nextcloud-vue', 'Label')"
								:placeholder="col"
								@update:modelValue="(v) => setColLabel(col, v)" />
							<NcSelect class="cn-page-config__field"
								:modelValue="selectedFormat(col)"
								:options="formatOptions"
								:inputLabel="t('nextcloud-vue', 'Format')"
								label="label"
								:clearable="false"
								@update:modelValue="(o) => setColFormat(col, o)" />
						</div>
					</template>

					<!-- Default sort. -->
					<div class="cn-field cn-field--section">
						<h3 class="cn-page-config__subtitle">
							{{ t('nextcloud-vue', 'Default sort') }}
						</h3>
						<p class="cn-field__hint">
							{{ t('nextcloud-vue', 'Order the rows by a column when the page first loads.') }}
						</p>
					</div>
					<div class="cn-page-config__row">
						<div class="cn-field">
							<NcSelect class="cn-page-config__field"
								:modelValue="selectedSortField"
								:options="sortFieldOptions"
								:inputLabel="t('nextcloud-vue', 'Sort by')"
								label="label"
								:clearable="true"
								:placeholder="t('nextcloud-vue', 'None')"
								@update:modelValue="setSortField" />
						</div>
						<div class="cn-field">
							<NcSelect class="cn-page-config__field"
								:modelValue="selectedSortOrder"
								:options="sortOrderOptions"
								:inputLabel="t('nextcloud-vue', 'Direction')"
								label="label"
								:clearable="false"
								:disabled="!selectedSortField"
								@update:modelValue="setSortOrder" />
						</div>
					</div>
				</template>
				<p v-else class="cn-page-config__hint">
					{{ t('nextcloud-vue', 'Columns apply to Index pages with a data source.') }}
				</p>
			</div>

			<!-- Actions -->
			<div v-show="activeTab === 'actions'" class="cn-page-config__section">
				<div v-for="toggle in actionToggles" :key="toggle.key" class="cn-field">
					<NcCheckboxRadioSwitch :modelValue="boolVal(toggle.key)"
						type="switch"
						@update:modelValue="(c) => setBool(toggle.key, c)">
						{{ toggle.label }}
					</NcCheckboxRadioSwitch>
					<p class="cn-field__hint">
						{{ toggle.hint }}
					</p>
				</div>
				<div class="cn-field">
					<NcTextField :modelValue="configValue('addLabel')"
						:label="t('nextcloud-vue', 'Add button label')"
						:labelVisible="true"
						:placeholder="t('nextcloud-vue', 'Add')"
						@update:modelValue="(v) => setConfig('addLabel', v)" />
					<p class="cn-field__hint">
						{{ t('nextcloud-vue', 'Custom text for the Add button.') }}
					</p>
				</div>
				<div class="cn-field">
					<NcCheckboxRadioSwitch :modelValue="boolVal('useAdvancedFormDialog')" type="switch" @update:modelValue="(c) => setBool('useAdvancedFormDialog', c)">
						{{ t('nextcloud-vue', 'Use the advanced create/edit dialog') }}
					</NcCheckboxRadioSwitch>
					<p class="cn-field__hint">
						{{ t('nextcloud-vue', 'Use the richer create/edit dialog with a properties table and a JSON data tab.') }}
					</p>
				</div>
				<div class="cn-field">
					<NcTextField :modelValue="configValue('massActionNameField')"
						:label="t('nextcloud-vue', 'Mass-action name field')"
						:labelVisible="true"
						placeholder="title"
						@update:modelValue="(v) => setConfig('massActionNameField', v)" />
					<p class="cn-field__hint">
						{{ t('nextcloud-vue', 'Which property labels each item in bulk-action dialogs. Defaults to title.') }}
					</p>
				</div>
				<div class="cn-field">
					<NcTextField :modelValue="configValue('inlineActionCount')"
						type="number"
						:label="t('nextcloud-vue', 'Inline row actions before overflow')"
						:labelVisible="true"
						placeholder="1"
						@update:modelValue="(v) => setNumber('inlineActionCount', v)" />
					<p class="cn-field__hint">
						{{ t('nextcloud-vue', 'How many row actions show as buttons before the rest collapse into a … menu.') }}
					</p>
				</div>
			</div>

			<!-- Advanced (JSON escape-hatch for the richer options) -->
			<div v-show="activeTab === 'advanced'" class="cn-page-config__section">
				<p class="cn-page-config__hint">
					{{ t('nextcloud-vue', 'These options take JSON. Leave a field blank to unset it.') }}
				</p>
				<div v-for="field in jsonFields" :key="field.key" class="cn-page-config__json">
					<label class="cn-page-config__json-label">{{ field.label }}</label>
					<p class="cn-field__hint">
						{{ field.hint }}
					</p>
					<textarea class="cn-page-config__json-input"
						:class="{ 'cn-page-config__json-input--error': jsonErrors[field.key] }"
						rows="3"
						:placeholder="field.placeholder"
						:value="jsonText[field.key]"
						@input="(e) => setJson(field.key, e.target.value)" />
					<span v-if="jsonErrors[field.key]" class="cn-page-config__json-error">
						{{ t('nextcloud-vue', 'Invalid JSON') }}
					</span>
				</div>
			</div>
		</div>

		<template #actions>
			<span class="cn-page-config__id">{{ page.id }}</span>
			<NcButton variant="primary" :disabled="saving || hasJsonError" @click="onDone">
				<template v-if="saving" #icon>
					<NcLoadingIcon :size="20" />
				</template>
				{{ saving ? t('nextcloud-vue', 'Saving…') : t('nextcloud-vue', 'Done') }}
			</NcButton>
		</template>
	</CnDialog>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcCheckboxRadioSwitch, NcLoadingIcon, NcNoteCard, NcSelect, NcTextField } from '@nextcloud/vue'
import CnDialog from '../components/CnDialog/CnDialog.vue'
import CnIconBrowser from '../components/CnIconBrowser/CnIconBrowser.vue'
import manifestModalDoneMixin from '../mixins/manifestModalDoneMixin.js'

const PAGE_TYPES = [
	{ value: 'dashboard', label: 'Dashboard' },
	{ value: 'index', label: 'Index (list)' },
	{ value: 'detail', label: 'Detail' },
	{ value: 'custom', label: 'Custom' },
]

// The four CnIndexPage layouts. Any of them can be the default view; the
// subset offered as toggle segments is controlled by `config.viewModes`.
const VIEW_MODES = [
	{ value: 'table', label: 'Table' },
	{ value: 'cards', label: 'Cards' },
	{ value: 'list', label: 'List' },
	{ value: 'map', label: 'Map' },
]

// Per-column transform presets. A friendly label maps to ONE of CnCellRenderer's
// three transform channels: a registry `formatter` (date/datetime/relative-time),
// a numeric `format.style` (currency/number/percent), or a built-in `widget`
// (badge/link). `selectedFormat`/`setColFormat` translate between them.
const FORMAT_OPTIONS = [
	{ value: '', label: 'Default', channel: null },
	{ value: 'date', label: 'Date', channel: 'formatter' },
	{ value: 'datetime', label: 'Date & time', channel: 'formatter' },
	{ value: 'relative-time', label: 'Relative time', channel: 'formatter' },
	{ value: 'currency', label: 'Currency (€)', channel: 'format' },
	{ value: 'number', label: 'Number', channel: 'format' },
	{ value: 'percent', label: 'Percent', channel: 'format' },
	{ value: 'badge', label: 'Status badge', channel: 'widget' },
	{ value: 'link', label: 'Link', channel: 'widget' },
]

const SORT_ORDERS = [
	{ value: 'asc', label: 'Ascending' },
	{ value: 'desc', label: 'Descending' },
]

// Per-key CnIndexPage boolean defaults, so a toggle reflects the true effective
// state and only stores a value that DIFFERS from the default (minimal config).
// showTitle / filterMenu / columnMenu / inlineSearch / useAdvancedFormDialog
// default false; the rest default true.
const BOOL_DEFAULTS = {
	showTitle: false,
	showViewToggle: true,
	filterMenu: false,
	columnMenu: false,
	inlineSearch: false,
	useAdvancedFormDialog: false,
	showAdd: true,
	showViewAction: true,
	showEditAction: true,
	showCopyAction: true,
	showDeleteAction: true,
	selectable: true,
	showMassDelete: true,
	showMassCopy: true,
	showMassExport: true,
	showMassImport: true,
	showFormDialog: true,
}

// CnIndexPage action toggles (all default true) — stored as `false` when off.
const ACTION_TOGGLES = [
	{ key: 'showAdd', label: 'Show Add button', hint: 'Show the button that creates a new item.' },
	{ key: 'showViewAction', label: 'Show row View action', hint: 'Offer a View action on every row.' },
	{ key: 'showEditAction', label: 'Show row Edit action', hint: 'Offer an Edit action on every row.' },
	{ key: 'showCopyAction', label: 'Show row Copy action', hint: 'Offer a Copy/duplicate action on every row.' },
	{ key: 'showDeleteAction', label: 'Show row Delete action', hint: 'Offer a Delete action on every row.' },
	{ key: 'selectable', label: 'Allow selection (mass actions)', hint: 'Show row checkboxes so several rows can be picked for bulk actions.' },
	{ key: 'showMassDelete', label: 'Mass delete', hint: 'Allow deleting the selected rows in one action.' },
	{ key: 'showMassCopy', label: 'Mass copy', hint: 'Allow copying the selected rows in one action.' },
	{ key: 'showMassExport', label: 'Mass export', hint: 'Allow exporting the selected rows to a file.' },
	{ key: 'showMassImport', label: 'Mass import', hint: 'Allow importing items from an uploaded file.' },
	{ key: 'showFormDialog', label: 'Built-in create/edit form', hint: 'Use the library’s schema-driven form for creating and editing.' },
]

// Richer array/object config options that have no dedicated control yet — edited
// as JSON on the Advanced tab. Each maps straight onto a CnIndexPage prop.
const JSON_FIELDS = [
	{ key: 'quickFilters', label: 'Quick filters', placeholder: '[{ "label": "Open", "filter": { "status": "open" } }]', hint: 'Filter tabs shown above the table. Array of { label, filter }.' },
	{ key: 'filter', label: 'Base filter', placeholder: '{ "status": "active" }', hint: 'A filter always applied to the query (visitors cannot remove it).' },
	{ key: 'includeFields', label: 'Form fields — include', placeholder: '["title", "status"]', hint: 'Whitelist of properties shown in the create/edit form.' },
	{ key: 'excludeFields', label: 'Form fields — exclude', placeholder: '["createdAt"]', hint: 'Properties hidden from the create/edit form.' },
	{ key: 'fieldOverrides', label: 'Form field overrides', placeholder: '{ "status": { "label": "State" } }', hint: 'Per-field tweaks (label, widget, …) keyed by property name.' },
	{ key: 'exportFormats', label: 'Export formats', placeholder: '["csv", "json"]', hint: 'File formats offered in the export dialog.' },
	{ key: 'importOptions', label: 'Import options', placeholder: '{ "formats": ["csv"] }', hint: 'Configuration for the import dialog (accepted formats, …).' },
]

/**
 * CnPageConfigModal — comprehensive single-page config editor (see file header).
 */
export default {
	name: 'CnPageConfigModal',

	components: { CnDialog, NcButton, NcTextField, NcSelect, NcCheckboxRadioSwitch, NcLoadingIcon, NcNoteCard, CnIconBrowser },

	mixins: [manifestModalDoneMixin],

	inject: {
		/** App registers/schemas for the data-source pickers; null → free text. */
		cnDataSources: { default: null },
		/**
		 * Live data-source holder from CnAppRoot (`{ value, loading, error,
		 * hasLoader }`). Preferred over the `cnDataSources` snapshot, which
		 * cannot change after boot. Null when the host predates it.
		 */
		cnDataSourcesState: { default: null },
		/** Re-fetch the data sources; called on open and by the error notice's Retry. */
		cnRefreshDataSources: { default: null },
	},

	props: {
		/**
		 * The page object (the working manifest's page), mutated in place.
		 *
		 * @type {object}
		 */
		page: {
			type: Object,
			required: true,
		},
	},

	emits: ['close'],

	data() {
		return {
			// Active config tab: 'display' | 'data' | 'columns' | 'actions' | 'advanced'.
			activeTab: 'display',
			// Editing buffer for the Advanced JSON fields (string per key).
			jsonText: this.buildJsonText(),
			// Per-key parse-error flag for the Advanced JSON fields.
			jsonErrors: {},
		}
	},

	computed: {
		/** The config tabs. */
		tabs() {
			return [
				{ id: 'display', label: t('nextcloud-vue', 'Display') },
				{ id: 'data', label: t('nextcloud-vue', 'Data source') },
				{ id: 'columns', label: t('nextcloud-vue', 'Columns') },
				{ id: 'actions', label: t('nextcloud-vue', 'Actions') },
				{ id: 'advanced', label: t('nextcloud-vue', 'Advanced') },
			]
		},

		/** Closed page-type options. */
		pageTypeOptions() {
			return PAGE_TYPES
		},

		/** All four layouts — the "Available views" multi-select options. */
		viewModeOptions() {
			return VIEW_MODES.map((o) => ({ value: o.value, label: t('nextcloud-vue', o.label) }))
		},

		/**
		 * The enabled view layouts (array form): the page's `config.viewModes`
		 * whitelist when set, else the historical Cards + Table default.
		 *
		 * @return {string[]}
		 */
		enabledViews() {
			const v = this.page && this.page.config && this.page.config.viewModes
			return (Array.isArray(v) && v.length) ? v : ['cards', 'table']
		},

		/** The enabled views as multi-select options. */
		selectedAvailableViews() {
			return this.enabledViews
				.map((val) => this.viewModeOptions.find((o) => o.value === val))
				.filter(Boolean)
		},

		/**
		 * Default-view options: only the enabled layouts (plus the current default
		 * even if it was disabled, so it still displays rather than reading blank).
		 *
		 * @return {Array<{value: string, label: string}>}
		 */
		defaultViewOptions() {
			const enabled = new Set(this.enabledViews)
			const current = this.configValue('viewMode') || 'table'
			enabled.add(current)
			return this.viewModeOptions.filter((o) => enabled.has(o.value))
		},

		/** Whether Map is one of the enabled views (reveals the Map-config fields). */
		mapEnabled() {
			return this.enabledViews.includes('map')
		},

		/** Per-column transform format options. */
		formatOptions() {
			return FORMAT_OPTIONS.map((o) => ({ value: o.value, label: t('nextcloud-vue', o.label), channel: o.channel }))
		},

		/** Sort-direction options. */
		sortOrderOptions() {
			return SORT_ORDERS.map((o) => ({ value: o.value, label: t('nextcloud-vue', o.label) }))
		},

		/** Index action toggles. */
		actionToggles() {
			return ACTION_TOGGLES.map((a) => ({ key: a.key, label: t('nextcloud-vue', a.label), hint: t('nextcloud-vue', a.hint) }))
		},

		/** Advanced JSON fields. */
		jsonFields() {
			return JSON_FIELDS.map((f) => ({ key: f.key, label: t('nextcloud-vue', f.label), placeholder: f.placeholder, hint: t('nextcloud-vue', f.hint) }))
		},

		/** True while any Advanced JSON field holds invalid JSON (blocks Done). */
		hasJsonError() {
			return Object.values(this.jsonErrors).some(Boolean)
		},

		/** The page's type as an option. */
		selectedType() {
			const type = (this.page && this.page.type) || 'custom'
			return PAGE_TYPES.find((o) => o.value === type) || { value: type, label: type }
		},

		/** The default view as an option. */
		selectedViewMode() {
			const v = this.configValue('viewMode') || 'table'
			return VIEW_MODES.find((o) => o.value === v) || { value: v, label: v }
		},

		/** Whether this page renders OpenRegister data. */
		isDataPage() {
			return this.page && (this.page.type === 'index' || this.page.type === 'detail')
		},

		/**
		 * The data sources actually in force: the live holder when CnAppRoot
		 * has a loader, else the static snapshot.
		 */
		effectiveDataSources() {
			const live = this.cnDataSourcesState && this.cnDataSourcesState.value
			return live || this.cnDataSources
		},

		/** Whether a refresh is currently in flight. */
		dataSourcesLoading() {
			return !!(this.cnDataSourcesState && this.cnDataSourcesState.loading)
		},

		/** The last refresh's failure, if any. */
		dataSourcesError() {
			return (this.cnDataSourcesState && this.cnDataSourcesState.error) || null
		},

		/** Whether app data sources were provided. */
		hasDataSources() {
			const ds = this.effectiveDataSources
			return !!(ds && Array.isArray(ds.registers) && ds.registers.length)
		},

		/**
		 * Whether to render dropdowns rather than free-text slug inputs. A
		 * configured loader counts even before its first fetch resolves, so
		 * the panel never flashes text fields and then swaps them for selects.
		 */
		showPickers() {
			if (this.hasDataSources || this.dataSourcesLoading) {
				return true
			}
			return !!(this.cnDataSourcesState && this.cnDataSourcesState.hasLoader)
		},

		/** Register options. */
		registerOptions() {
			if (!this.hasDataSources) {
				return []
			}
			return this.effectiveDataSources.registers.map((r) => ({ value: r.value, label: r.label || r.value }))
		},

		/** Schema options for the chosen register. */
		schemaOptions() {
			if (!this.hasDataSources) {
				return []
			}
			const reg = this.effectiveDataSources.registers.find((r) => r.value === this.configValue('register'))
			const schemas = (reg && Array.isArray(reg.schemas)) ? reg.schemas : []
			return schemas.map((s) => ({ value: s.value, label: s.label || s.value, columns: s.columns || [] }))
		},

		/** Chosen register option. */
		selectedRegister() {
			const slug = this.configValue('register')
			if (!slug) {
				return null
			}
			return this.registerOptions.find((o) => o.value === slug) || { value: slug, label: slug }
		},

		/** Chosen schema option. */
		selectedSchema() {
			const slug = this.configValue('schema')
			if (!slug) {
				return null
			}
			return this.schemaOptions.find((o) => o.value === slug) || { value: slug, label: slug }
		},

		/** Column options (chosen schema's properties). */
		columnOptions() {
			const schema = this.schemaOptions.find((o) => o.value === this.configValue('schema'))
			const cols = (schema && Array.isArray(schema.columns)) ? schema.columns : []
			return cols.map((c) => ({ value: c, label: c }))
		},

		/** Page columns as options. */
		selectedColumns() {
			return this.columnsArray.map((c) => ({ value: c, label: c }))
		},

		/** Page columns as comma string. */
		columnsText() {
			return this.columnsArray.join(', ')
		},

		/** Configured columns (array form). */
		columnsArray() {
			return (this.page && this.page.config && Array.isArray(this.page.config.columns)) ? this.page.config.columns : []
		},

		/**
		 * Columns offered the per-column transform rows: the configured columns,
		 * else the schema's columns. Empty when neither is known (free-text page).
		 *
		 * @return {string[]}
		 */
		transformColumns() {
			if (this.columnsArray.length) {
				return this.columnsArray
			}
			return this.columnOptions.map((o) => o.value)
		},

		/** Columns offered as default-sort fields (same source as transforms). */
		sortFieldOptions() {
			return this.transformColumns.map((c) => ({ value: c, label: c }))
		},

		/** The default-sort field as an option (single-key). */
		selectedSortField() {
			const sort = this.defaultSortArray
			if (!sort.length || !sort[0].field) {
				return null
			}
			return { value: sort[0].field, label: sort[0].field }
		},

		/** The default-sort direction as an option. */
		selectedSortOrder() {
			const sort = this.defaultSortArray
			const order = (sort[0] && sort[0].order) || 'asc'
			return SORT_ORDERS.find((o) => o.value === order) || SORT_ORDERS[0]
		},

		/** The configured default sort (array form). */
		defaultSortArray() {
			return (this.page && this.page.config && Array.isArray(this.page.config.defaultSort)) ? this.page.config.defaultSort : []
		},
	},

	// The modal is `v-if`-mounted, so mount == open: refreshing here picks up
	// any register/schema created since the app booted, with no page reload.
	mounted() {
		if (typeof this.cnRefreshDataSources === 'function') {
			this.cnRefreshDataSources()
		}
	},

	methods: {
		t,
		/**
		 * Re-run the data-source fetch after a failure (the error notice's Retry).
		 *
		 * @return {void}
		 */
		retryDataSources() {
			if (typeof this.cnRefreshDataSources === 'function') {
				this.cnRefreshDataSources()
			}
		},

		/**
		 * Build the Advanced-tab editing buffer from the page's current config —
		 * each JSON field pretty-printed, or '' when unset.
		 *
		 * @return {object}
		 */
		buildJsonText() {
			const cfg = (this.page && this.page.config && !Array.isArray(this.page.config)) ? this.page.config : {}
			const out = {}
			for (const f of JSON_FIELDS) {
				out[f.key] = (cfg[f.key] === undefined) ? '' : JSON.stringify(cfg[f.key], null, 2)
			}
			return out
		},

		/**
		 * Ensure the page has a plain-object config (resets a PHP-corrupted array).
		 *
		 * @return {object}
		 */
		ensureConfig() {
			if (!this.page.config || typeof this.page.config !== 'object' || Array.isArray(this.page.config)) {
				this.page.config = {}
			}
			return this.page.config
		},

		/**
		 * Read a config value (empty string when unset).
		 *
		 * @param {string} key The config key.
		 * @return {unknown}
		 */
		configValue(key) {
			const v = (this.page && this.page.config && this.page.config[key])
			return (v === undefined || v === null) ? '' : v
		},

		/**
		 * Write a config field in place (deletes when falsy/empty).
		 *
		 * @param {string} key The config key.
		 * @param {string} value The value.
		 * @return {void}
		 */
		setConfig(key, value) {
			const config = this.ensureConfig()
			if (value) {
				config[key] = value
			} else {
				delete config[key]
			}
		},

		/**
		 * Write a numeric config field (deletes when blank/NaN).
		 *
		 * @param {string} key The config key.
		 * @param {string} value The raw input value.
		 * @return {void}
		 */
		setNumber(key, value) {
			const config = this.ensureConfig()
			const n = Number(value)
			if (value === '' || value === null || Number.isNaN(n)) {
				delete config[key]
			} else {
				config[key] = n
			}
		},

		/**
		 * Effective value of a boolean toggle: the stored value when set, else the
		 * key's CnIndexPage default (NOT all default-true — e.g. showTitle is false).
		 *
		 * @param {string} key The config key.
		 * @return {boolean}
		 */
		boolVal(key) {
			const cfg = (this.page && this.page.config) || {}
			// Read through the proxy: `hasOwnProperty` goes through the
			// getOwnPropertyDescriptor trap, which Vue does not implement, so
			// probing an unset key registered no dependency and the switch
			// never re-rendered once `setBool` added it.
			const stored = cfg[key]
			if (stored === undefined) {
				return BOOL_DEFAULTS[key] === true
			}
			return !!stored
		},

		/**
		 * Set a boolean toggle: store the value when it differs from the key's
		 * default, drop the key when it equals the default (keeps config minimal,
		 * and correct for keys that default false like showTitle).
		 *
		 * @param {string} key The config key.
		 * @param {boolean} checked The new state.
		 * @return {void}
		 */
		setBool(key, checked) {
			const config = this.ensureConfig()
			if (checked === (BOOL_DEFAULTS[key] === true)) {
				delete config[key]
			} else {
				config[key] = checked
			}
		},

		/**
		 * Set the page type in place.
		 *
		 * @param {{value: string}|null} option The type option.
		 * @return {void}
		 */
		setType(option) {
			this.page.type = option ? option.value : 'custom'
		},

		/**
		 * Set the default view mode (drops the key when it equals the 'table' default).
		 *
		 * @param {{value: string}|null} option The view-mode option.
		 * @return {void}
		 */
		setViewMode(option) {
			const config = this.ensureConfig()
			const v = option ? option.value : 'table'
			if (v && v !== 'table') {
				config.viewMode = v
			} else {
				delete config.viewMode
			}
		},

		/**
		 * Set the enabled view layouts (`config.viewModes`), preserving the picked
		 * order. Drops the key when it equals the Cards + Table default (order-
		 * independent) so the config stays minimal. When the current default view is
		 * no longer enabled, resets it to the first still-enabled layout.
		 *
		 * @param {Array<{value: string}>} options The selected view options.
		 * @return {void}
		 */
		setAvailableViews(options) {
			const config = this.ensureConfig()
			const modes = (options || []).map((o) => o.value)
			const isDefault = modes.length === 2
				&& modes.includes('cards') && modes.includes('table')
			if (!modes.length || isDefault) {
				delete config.viewModes
			} else {
				config.viewModes = modes
			}
			// Keep the default view within the enabled set.
			const effective = modes.length ? modes : ['cards', 'table']
			const current = this.configValue('viewMode') || 'table'
			if (!effective.includes(current)) {
				const next = effective[0]
				if (next && next !== 'table') {
					config.viewMode = next
				} else {
					delete config.viewMode
				}
			}
		},

		/**
		 * Read a `config.mapConfig` sub-field (empty string when unset).
		 *
		 * @param {string} key The mapConfig key.
		 * @return {string}
		 */
		mapConfigValue(key) {
			const mc = this.page && this.page.config && this.page.config.mapConfig
			return (mc && typeof mc === 'object' && mc[key] !== null && mc[key] !== undefined) ? mc[key] : ''
		},

		/**
		 * Write a `config.mapConfig` sub-field in place, pruning an emptied map so
		 * the config stays minimal.
		 *
		 * @param {string} key The mapConfig key.
		 * @param {string} value The value.
		 * @return {void}
		 */
		setMapConfig(key, value) {
			const config = this.ensureConfig()
			let map = config.mapConfig
			if (!map || typeof map !== 'object' || Array.isArray(map)) {
				map = {}
				config.mapConfig = map
			}
			if (value) {
				map[key] = value
			} else {
				delete map[key]
			}
			if (!Object.keys(config.mapConfig).length) {
				delete config.mapConfig
			}
		},

		/**
		 * Set the register; clears schema + columns.
		 *
		 * @param {{value: string}|null} option The register option.
		 * @return {void}
		 */
		setRegister(option) {
			this.setConfig('register', option ? option.value : '')
			this.setConfig('schema', '')
			this.setConfig('columns', '')
		},

		/**
		 * Set the schema; clears columns.
		 *
		 * @param {{value: string}|null} option The schema option.
		 * @return {void}
		 */
		setSchema(option) {
			this.setConfig('schema', option ? option.value : '')
			this.setConfig('columns', '')
		},

		/**
		 * Set columns from selected options.
		 *
		 * @param {Array<{value: string}>} options The column options.
		 * @return {void}
		 */
		setColumns(options) {
			const config = this.ensureConfig()
			const cols = (options || []).map((o) => o.value)
			if (cols.length) {
				config.columns = cols
			} else {
				delete config.columns
			}
		},

		/**
		 * Set columns from a comma-separated string.
		 *
		 * @param {string} text The column keys.
		 * @return {void}
		 */
		setColumnsText(text) {
			const config = this.ensureConfig()
			const cols = String(text || '').split(',').map((s) => s.trim()).filter(Boolean)
			if (cols.length) {
				config.columns = cols
			} else {
				delete config.columns
			}
		},

		/**
		 * The override object for a column (empty object when none).
		 *
		 * @param {string} col The column key.
		 * @return {object}
		 */
		colOverride(col) {
			const ov = this.page && this.page.config && this.page.config.columnOverrides
			return (ov && typeof ov === 'object' && ov[col]) ? ov[col] : {}
		},

		/**
		 * A column's custom label (empty string when none).
		 *
		 * @param {string} col The column key.
		 * @return {string}
		 */
		colLabel(col) {
			return this.colOverride(col).label || ''
		},

		/**
		 * Persist (or remove) a column override, pruning empty objects/maps so the
		 * config stays minimal.
		 *
		 * @param {string} col The column key.
		 * @param {object} override The next override object.
		 * @return {void}
		 */
		writeOverride(col, override) {
			const config = this.ensureConfig()
			let map = config.columnOverrides
			if (!map || typeof map !== 'object' || Array.isArray(map)) {
				map = {}
				config.columnOverrides = map
			}
			if (override && Object.keys(override).length) {
				map[col] = override
			} else {
				delete map[col]
			}
			if (!Object.keys(config.columnOverrides).length) {
				delete config.columnOverrides
			}
		},

		/**
		 * Set a column's custom label.
		 *
		 * @param {string} col The column key.
		 * @param {string} label The label.
		 * @return {void}
		 */
		setColLabel(col, label) {
			const next = { ...this.colOverride(col) }
			if (label) {
				next.label = label
			} else {
				delete next.label
			}
			this.writeOverride(col, next)
		},

		/**
		 * The selected format option for a column (reverse-mapped from its override).
		 *
		 * @param {string} col The column key.
		 * @return {object}
		 */
		selectedFormat(col) {
			const ov = this.colOverride(col)
			let value = ''
			if (ov.formatter) {
				value = ov.formatter
			} else if (ov.widget) {
				value = ov.widget
			} else if (ov.format && ov.format.style) {
				value = ov.format.style
			}
			return this.formatOptions.find((o) => o.value === value) || this.formatOptions[0]
		},

		/**
		 * Apply a format preset to a column — clears the other transform channels,
		 * keeps any custom label.
		 *
		 * @param {string} col The column key.
		 * @param {object} option The chosen format option ({value, channel}).
		 * @return {void}
		 */
		setColFormat(col, option) {
			const next = { ...this.colOverride(col) }
			delete next.formatter
			delete next.widget
			delete next.format
			const preset = FORMAT_OPTIONS.find((o) => o.value === (option && option.value))
			if (preset && preset.channel === 'formatter') {
				next.formatter = preset.value
			} else if (preset && preset.channel === 'widget') {
				next.widget = preset.value
			} else if (preset && preset.channel === 'format') {
				next.format = { style: preset.value }
			}
			this.writeOverride(col, next)
		},

		/**
		 * Set the default-sort field (single-key); preserves the current direction.
		 *
		 * @param {{value: string}|null} option The field option.
		 * @return {void}
		 */
		setSortField(option) {
			const config = this.ensureConfig()
			if (!option) {
				delete config.defaultSort
				return
			}
			const order = (this.defaultSortArray[0] && this.defaultSortArray[0].order) || 'asc'
			config.defaultSort = [{ field: option.value, order }]
		},

		/**
		 * Set the default-sort direction (no-op until a field is chosen).
		 *
		 * @param {{value: string}|null} option The direction option.
		 * @return {void}
		 */
		setSortOrder(option) {
			const sort = this.defaultSortArray
			if (!sort.length || !sort[0].field) {
				return
			}
			const config = this.ensureConfig()
			config.defaultSort = [{ field: sort[0].field, order: option ? option.value : 'asc' }]
		},

		/**
		 * Edit an Advanced JSON field: parse, flag errors, and persist on success
		 * (blank clears the key).
		 *
		 * @param {string} key The config key.
		 * @param {string} text The raw textarea value.
		 * @return {void}
		 */
		setJson(key, text) {
			this.jsonText[key] = text
			const config = this.ensureConfig()
			const trimmed = String(text || '').trim()
			if (!trimmed) {
				delete this.jsonErrors[key]
				delete config[key]
				return
			}
			try {
				const parsed = JSON.parse(trimmed)
				delete this.jsonErrors[key]
				config[key] = parsed
			} catch {
				this.jsonErrors[key] = true
			}
		},
	},
}
</script>

<style scoped>
/* NcDialog supplies the padding and the heading (via `name`); this div keeps only
   the body's own column layout. */
.cn-page-config {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.cn-page-config__subtitle {
	margin: 0;
	font-size: 1em;
	font-weight: 600;
}

.cn-page-config__tabs {
	display: flex;
	gap: 4px;
	flex-wrap: wrap;
	border-bottom: 1px solid var(--color-border);
	padding-bottom: 8px;
}

.cn-page-config__section {
	display: flex;
	flex-direction: column;
	gap: 20px;
	min-height: 220px;
	/* No own scroll area: the dialog body is the one scroll (dialog-shell
	   REQ-DG-024). The padding keeps each field's floating notch-label clear. */
	padding: 4px 4px 0;
}

/* One control + its description. The column layout keeps the hint directly under
   the input and the 20px section gap above keeps a following field's floating
   notch-label from overlapping the previous control. */
.cn-field {
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.cn-field--section {
	gap: 2px;
}

.cn-field__label {
	font-weight: 500;
}

.cn-field__hint {
	margin: 0;
	font-size: 0.8em;
	line-height: 1.3;
	color: var(--color-text-maxcontrast);
}

.cn-page-config__row {
	display: flex;
	gap: 16px;
	align-items: flex-start;
}

.cn-page-config__row > * {
	flex: 1;
	min-width: 0;
}

.cn-page-config__field {
	min-width: 200px;
}

.cn-page-config__col-transform {
	display: grid;
	grid-template-columns: 120px 1fr 1fr;
	gap: 8px;
	align-items: center;
}

.cn-page-config__col-name {
	font-weight: 600;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.cn-page-config__hint {
	color: var(--color-text-maxcontrast);
}

.cn-page-config__json {
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.cn-page-config__json-label {
	font-weight: 600;
}

.cn-page-config__json-input {
	width: 100%;
	font-family: monospace;
	font-size: 0.85em;
	border-radius: var(--border-radius);
	border: 2px solid var(--color-border-dark);
	background-color: var(--color-main-background);
	color: var(--color-main-text);
	padding: 6px 8px;
}

.cn-page-config__json-input--error {
	border-color: var(--color-element-error, var(--color-error));
}

.cn-page-config__json-error {
	color: var(--color-error-text, var(--color-error));
	font-size: 0.85em;
}

/* The footer row is NcDialog's `#actions` slot now. The page id still sits in it,
   pushed away from the Done button. */
.cn-page-config__id {
	margin-inline-end: auto;
	font-size: 0.85em;
	color: var(--color-text-maxcontrast);
}
</style>
