<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<div
		class="cn-object-list-widget"
		:class="{ 'cn-object-list-widget--dropping': dropping, 'cn-object-list-widget--bleed': content.tableBleed === true, 'cn-object-list-widget--framed': content.tableFrame === true }"
		@dragenter="onDragEnter"
		@dragover="onDragOver"
		@dragleave="onDragLeave"
		@drop="onDrop">
		<!-- Drop overlay. Rendered only while a drag carrying files is over a
		     widget that declares `content.dropZone`; without the key the drag
		     handlers below all return before touching any state, so a widget
		     that did not ask for a drop zone behaves exactly as before. -->
		<div v-if="dropping" class="cn-object-list-widget__drop-overlay">
			{{ dropLabel }}
		</div>
		<p v-if="waitingForContext" class="cn-object-list-widget__prompt">
			{{ promptText }}
		</p>
		<!-- A fetch failed: show ONE quiet line WITHOUT the raw axios status
		     text ("Request failed with status code 404") — the real error is
		     logged to the console (ADR-062: an error surface is never a leaked
		     stack). Takes precedence over the empty state so the two never
		     stack. A 5xx says "Temporarily unavailable", announced politely,
		     because the next read may well succeed. -->
		<p v-else-if="error" class="cn-object-list-widget__error" aria-live="polite">
			{{ loadErrorLabel }}
		</p>
		<!-- Designed empty state. This used to be a bare CnDataTable with no
		     rows, which paints its <thead> — a full-width grey strip floating
		     in the middle of an otherwise blank card, the "strange grey bar"
		     from the review. CnWidgetEmptyState replaces it with something
		     deliberate, and stays `compact` inside a fit-measured cell so it
		     cannot outgrow a short tile (ADR-062). -->
		<CnWidgetEmptyState
			v-else-if="!loading && rows.length === 0 && readOnlyRows.length === 0 && !hasHeaderFilters"
			:name="resolvedEmptyText"
			:compact="fitRows !== null && fitRows < 3"
			class="cn-object-list-widget__empty">
			<template v-if="allowCreate && !waitingForContext && !addInHeader && !addInMenu" #action>
				<NcButton class="cn-object-list-widget__empty-add" :class="{ 'cn-button--tonal': addTonal }" @click="openCreate">
					<template #icon>
						<Plus :size="20" />
					</template>
					{{ addLabel }}
				</NcButton>
			</template>
		</CnWidgetEmptyState>
		<!-- The fetch came back with rows, but the active facet selection
		     matches none of them (all loaded rows have that filter row set
		     empty of a facet-clearable state). Distinct from the "no items at
		     all" state above: an Add button is not the fix here, clearing the
		     filter is. -->
		<CnWidgetEmptyState
			v-else-if="showNoFacetMatchState"
			:name="t('nextcloud-vue', 'No items match this filter')"
			:compact="fitRows !== null && fitRows < 3"
			class="cn-object-list-widget__empty">
			<template #action>
				<button type="button" class="cn-object-list-widget__facet-clear" @click="clearFacet">
					{{ t('nextcloud-vue', 'Clear filter') }}
				</button>
			</template>
		</CnWidgetEmptyState>
		<template v-else>
			<!-- Facet filter (`content.facet`). Chips built from the values
			     actually present on the loaded rows, matching the "keyword
			     filter" pattern this seam was measured against — narrows the
			     rendered rows client-side, no refetch. Absent facet config
			     renders nothing, so an ungrouped/unfiltered widget is unchanged. -->
			<div v-if="facetOptions.length > 0" class="cn-object-list-widget__facet" data-testid="object-list-facet">
				<span class="cn-object-list-widget__facet-label">{{ facetLabel }}</span>
				<button
					v-for="value in facetOptions"
					:key="value"
					type="button"
					class="cn-object-list-widget__facet-chip"
					:class="{ 'cn-object-list-widget__facet-chip--active': facetSelected.includes(value) }"
					:aria-pressed="facetSelected.includes(value)"
					data-testid="object-list-facet-chip"
					@click="toggleFacetValue(value)">
					{{ value }}
				</button>
				<button
					v-if="facetSelected.length > 0"
					type="button"
					class="cn-object-list-widget__facet-clear"
					@click="clearFacet">
					{{ t('nextcloud-vue', 'Clear filter') }}
				</button>
			</div>

			<!-- Filter chips (`content.filterChips`): All plus one chip per declared
			     condition, each with the number of loaded rows it holds for.
			     Picking one narrows the rendered rows client-side, no refetch. -->
			<div v-if="filterChipOptions.length > 0"
				class="cn-object-list-widget__facet cn-object-list-widget__filter-chips"
				role="group"
				:aria-label="filterChipsLabel"
				data-testid="object-list-filter-chips">
				<button
					v-for="chip in filterChipOptions"
					:key="chip.id"
					type="button"
					class="cn-object-list-widget__facet-chip"
					:class="{ 'cn-object-list-widget__facet-chip--active': filterChipSelected === chip.id }"
					:aria-pressed="filterChipSelected === chip.id"
					data-testid="object-list-filter-chip"
					@click="filterChipSelected = chip.id">
					{{ chip.label }} <span class="cn-object-list-widget__filter-chip-count">{{ chip.count }}</span>
				</button>
			</div>

			<!-- Bulk-actions bar (`content.selectable` + `content.bulkActions`).
			     Renders only once something is selected, so a selectable widget
			     with nothing picked looks exactly like a non-selectable one. -->
			<div
				v-if="content.selectable && mappedBulkActions.length > 0 && selectedIds.length > 0"
				class="cn-object-list-widget__bulk-bar"
				data-testid="object-list-bulk-bar">
				<span class="cn-object-list-widget__bulk-count">
					{{ t('nextcloud-vue', '{count} selected', { count: selectedIds.length }) }}
				</span>
				<button
					v-for="(action, index) in mappedBulkActions"
					:key="index"
					type="button"
					class="cn-object-list-widget__bulk-action"
					:class="{ 'cn-object-list-widget__bulk-action--destructive': action.destructive }"
					data-testid="object-list-bulk-action"
					@click="action.handler">
					{{ action.label }}
				</button>
				<button type="button" class="cn-object-list-widget__bulk-clear" @click="clearSelection">
					{{ t('nextcloud-vue', 'Clear selection') }}
				</button>
			</div>

			<div v-if="isGrouped" class="cn-object-list-widget__groups">
				<div v-for="group in groupedRows"
					:key="group.key"
					class="cn-object-list-widget__group"
					data-testid="object-list-group">
					<component :is="innerHeadingTag" class="cn-object-list-widget__group-heading cn-inner-heading">
						<!-- `groupLabelResolve` reuses the fkResolve cell for the
						     heading itself: `groupBy` may bucket by a uuid that is
						     ONE MORE hop past what `extend` inlined (e.g. a
						     reference's own reference), which `objectFieldValue`
						     cannot read off the row at all. The live object-store
						     lookup CnDataTable columns already use for a `$ref`
						     column is the same answer for a `$ref` GROUP. -->
						<CnFkResolveCell
							v-if="groupLabelResolveConfig"
							:value="group.key"
							:register="groupLabelResolveConfig.register"
							:schema="groupLabelResolveConfig.schema"
							:labelField="groupLabelResolveConfig.labelField || 'name'" />
						<template v-else>
							{{ group.label }}
						</template>
						({{ group.rows.length }})
					</component>
					<CnDataTable
						:rowClass="tableRowClass"
						:columns="resolvedColumns"
						:rows="group.rows"
						:loading="loading"
						:emptyText="emptyText"
						:selectable="content.selectable === true"
						:selectedIds="selectedIds"
						:sortKey="localSort.field || null"
						:sortOrder="localSort.dir || 'asc'"
						borderless
						:rowTitle="rowTitle"
						:showUnread="showUnreadRows"
						:rowMark="rowMark"
						:fitWidth="fitWidthActive"
						:stackOnNarrow="content.stackOnNarrow === true"
						:fixedLayout="fixedLayoutActive"
						:hideHeader="content.hideHeader === true"
						:filterable="content.filterable === true"
						:filterSchema="content.filterable === true ? createSchema : null"
						:activeFilters="headerFilters"
						:rowCheck="rowCheckConfig"
						@rowCheck="onRowCheck"
						@rowClick="onRowClick"
						@rowAuxClick="onRowAuxClick"
						@select="onSelect"
						@sort="onSort"
						@columnFilter="onHeaderFilter">
						<!-- `pages[].referencePreview`: the title cell of a row that opens a
						     detail page shows that record's summary on hover and focus. -->
						<template v-if="previewColumn" #[`column-${previewColumn.key}`]="{ row, value }">
							<span class="cn-object-list-widget__reference" @click.stop>
								<CnReferencePreview
									:recordId="previewIdOf(row)"
									:register="previewColumn.register"
									:schema="previewColumn.schema"
									:fetchRecord="fetchPreviewRecord"
									@openRecord="openRowRoute(row)">
									{{ previewLabelOf(value, previewColumn.format) }}
								</CnReferencePreview>
							</span>
						</template>
						<!-- Count columns (`countFrom`): the row's count as a pill, "None" for 0. -->
						<template
							v-for="col in rowCountColumns"
							#[`column-${col.key}`]="{ row }">
							<span
								v-if="rowCountOf(col, row) !== undefined && rowCountOf(col, row) !== null"
								:key="col.key"
								class="cn-object-list-widget__row-count"
								:class="{ 'cn-object-list-widget__row-count--none': rowCountOf(col, row) === 0 }"
								data-testid="cn-row-count">
								{{ rowCountOf(col, row) === 0 ? t('nextcloud-vue', 'None') : rowCountOf(col, row) }}
							</span>
						</template>
						<template v-if="mappedRowActions.length > 0" #row-actions="{ row }">
							<CnRowActions v-if="!row._readOnly"
								:actions="mappedRowActions"
								:row="row"
								:inline="rowActionsInlineFor(row)" />
						</template>
					</CnDataTable>
				</div>
			</div>
			<div v-else class="cn-object-list-widget__table">
				<CnDataTable
					:reorderable="reorderField !== ''"
					:columns="resolvedColumns"
					:rows="facetedRows"
					:rowClass="tableRowClass"
					:loading="loading"
					:loadingPlaceholder="rowMark ? 'marked' : 'rows'"
					:loadingRows="Math.min(pageSize, 6)"
					:emptyText="emptyText"
					:selectable="content.selectable === true"
					:selectedIds="selectedIds"
					:sortKey="localSort.field || null"
					:sortOrder="localSort.dir || 'asc'"
					borderless
					:rowTitle="rowTitle"
					:showUnread="showUnreadRows"
					:rowMark="rowMark"
					:fitWidth="fitWidthActive"
					:stackOnNarrow="content.stackOnNarrow === true"
					:fixedLayout="fixedLayoutActive"
					:hideHeader="content.hideHeader === true"
					:filterable="content.filterable === true"
					:filterSchema="content.filterable === true ? createSchema : null"
					:activeFilters="headerFilters"
					:rowCheck="rowCheckConfig"
					@rowCheck="onRowCheck"
					@rowClick="onRowClick"
					@rowAuxClick="onRowAuxClick"
					@select="onSelect"
					@sort="onSort"
					@columnFilter="onHeaderFilter"
					@rowMove="onRowMove">
					<!-- A column filter that matches nothing keeps the header (and so
					     the filter) on screen, with a way to clear it (#2143). -->
					<template v-if="hasHeaderFilters" #empty>
						<span class="cn-object-list-widget__filter-empty">{{ t('nextcloud-vue', 'No items match this filter') }}</span>
						<button type="button"
							class="cn-object-list-widget__facet-clear"
							data-testid="object-list-clear-header-filters"
							@click="clearHeaderFilters">
							{{ t('nextcloud-vue', 'Clear filter') }}
						</button>
					</template>
					<!-- Declarative per-row actions (`content.rowActions`).
					     CnDataTable only paints the trailing actions column
					     when this slot is supplied, so a widget without
					     `rowActions` keeps the column count it had. -->
					<!-- `pages[].referencePreview`: the title cell of a row that opens a
					     detail page shows that record's summary on hover and focus. -->
					<template v-if="previewColumn" #[`column-${previewColumn.key}`]="{ row, value }">
						<span class="cn-object-list-widget__reference" @click.stop>
							<CnReferencePreview
								:recordId="previewIdOf(row)"
								:register="previewColumn.register"
								:schema="previewColumn.schema"
								:fetchRecord="fetchPreviewRecord"
								@openRecord="openRowRoute(row)">
								{{ previewLabelOf(value, previewColumn.format) }}
							</CnReferencePreview>
						</span>
					</template>
					<!-- Count columns (`countFrom`): the row's count as a pill, "None" for 0. -->
					<template
						v-for="col in rowCountColumns"
						#[`column-${col.key}`]="{ row }">
						<span
							v-if="rowCountOf(col, row) !== undefined && rowCountOf(col, row) !== null"
							:key="col.key"
							class="cn-object-list-widget__row-count"
							:class="{ 'cn-object-list-widget__row-count--none': rowCountOf(col, row) === 0 }"
							data-testid="cn-row-count">
							{{ rowCountOf(col, row) === 0 ? t('nextcloud-vue', 'None') : rowCountOf(col, row) }}
						</span>
					</template>
					<template v-if="mappedRowActions.length > 0" #row-actions="{ row }">
						<CnRowActions v-if="!row._readOnly"
							:actions="mappedRowActions"
							:row="row"
							:inline="rowActionsInlineFor(row)" />
					</template>
					<!-- `content.children`: each row's child records under it, as
					     a nested list fed from one query for all rows. -->
					<template v-if="childrenConfig && childLink" #row-detail="{ row }">
						<CnObjectListWidget
							class="cn-object-list-widget__children"
							data-testid="cn-object-list-children"
							:content="childContentFor(row)"
							:presetRows="childRowsFor(row)"
							@rowsStale="fetchChildren" />
					</template>
				</CnDataTable>
			</div>
			<!--
			  Footer. Two affordances, and they answer different questions.

			  The PAGER walks the rest of the matching objects in place —
			  server-side (`_page`), so "1–5 of 137" is the truth and not a
			  count of what happened to be fetched. It renders only when a
			  whole page fits the cell; on a cell too short for one page the
			  fit-to-cell path below is all there is, because a pager under
			  rows that are themselves clipped would page a lie.

			  VIEW ALL leaves for the full index. It shows whenever there is
			  more than the widget is showing, pager or no pager — a widget is
			  a summary, and the index is where the list actually lives.
			-->
			<!-- A reorder's outcome, read out: the row's new place, or why the
			     server refused it. -->
			<p class="hidden-visually cn-object-list-widget__reorder-status" aria-live="polite" data-testid="cn-object-list-reorder-status">
				{{ reorderStatus }}
			</p>
			<CnPagination
				v-if="showPager"
				compact
				class="cn-object-list-widget__pager"
				:currentPage="page"
				:totalPages="totalPages"
				:totalItems="total"
				:currentPageSize="pageSize"
				:minItemsToShow="0"
				@pageChanged="onPageChange" />
			<a
				v-if="hiddenCount > 0 && content.viewAllRoute && viewAllHref && !cnWidgetFooterLink"
				class="cn-object-list-widget__view-all"
				:href="viewAllHref"
				@click="onViewAll">
				{{ viewAllLabel }}
			</a>
			<button
				v-else-if="hiddenCount > 0 && content.viewAllRoute && !cnWidgetFooterLink"
				type="button"
				class="cn-object-list-widget__view-all"
				@click="onViewAll">
				{{ viewAllLabel }}
			</button>
			<p v-else-if="hiddenCount > 0 && !content.viewAllRoute && !showPager && !pagerOff" class="cn-object-list-widget__more">
				{{ moreLabel }}
			</p>
		</template>
		<!-- `content.footnote`: a line under the table ("Awb 4:17 en 4:18"),
		     through the host translate. Not while the list waits for its
		     context or failed to load. -->
		<!-- `content.summary`: counts over the loaded rows ("(1/2 completed)"). -->
		<p
			v-if="resolvedSummary && !waitingForContext && !error && rows.length > 0"
			class="cn-object-list-widget__summary"
			data-testid="cn-object-list-widget-summary">
			{{ resolvedSummary }}
		</p>
		<p
			v-if="resolvedFootnote && totalRows.length === 0 && !waitingForContext && !error"
			class="cn-object-list-widget__footnote"
			data-testid="cn-object-list-widget-footnote">
			{{ resolvedFootnote }}
		</p>
		<!-- `content.totals` (board PqOfferte "Regels"): the footnote on the
		     left and the totals of the record the list sits on in a box on the
		     right. -->
		<div
			v-if="totalRows.length > 0 && !waitingForContext && !error"
			class="cn-object-list-widget__foot"
			data-testid="cn-object-list-widget-foot">
			<p v-if="resolvedFootnote" class="cn-object-list-widget__footnote">
				{{ resolvedFootnote }}
			</p>
			<dl class="cn-object-list-widget__totals" :aria-label="t('nextcloud-vue', 'Totals')">
				<template v-for="row in totalRows" :key="row.key">
					<dt :class="{ 'cn-object-list-widget__total--emphasis': row.emphasis }">
						{{ row.label }}
					</dt>
					<dd :class="{ 'cn-object-list-widget__total--emphasis': row.emphasis }">
						{{ row.value }}
					</dd>
				</template>
			</dl>
		</div>
		<!-- `content.footerLinks`: a row of links under the list, each with
		     an optional muted note ("Objecttypen beheren (alleen voor
		     beheerders)"). -->
		<div
			v-if="footerLinks.length > 0 && !waitingForContext && !error"
			class="cn-object-list-widget__links"
			data-testid="cn-object-list-widget-links">
			<span v-for="link in footerLinks" :key="link.key" class="cn-object-list-widget__link-item">
				<a
					class="cn-object-list-widget__link"
					:href="link.href"
					data-testid="cn-object-list-widget-link"
					@click="onFooterLink($event, link)">{{ link.label }}</a>
				<span
					v-if="link.note"
					class="cn-object-list-widget__link-note"
					data-testid="cn-object-list-widget-link-note">{{ link.note }}</span>
			</span>
		</div>
		<!-- Why the declared create action is withheld on this record
		     (`content.createAction.hiddenNote`). -->
		<p
			v-if="createHiddenNote && !waitingForContext && !error"
			class="cn-object-list-widget__hidden-note"
			data-testid="cn-object-list-widget-hidden-note">
			{{ createHiddenNote }}
		</p>
		<!-- Create affordance (ADR-062): every collection carries its Add at
		     the bottom of the widget; the host card's Actions menu calls the
		     same openCreate() through the public method. Suppressed while the
		     empty state is showing — that renders its own copy in its #action
		     slot, and two Add buttons on one empty card read as a bug. -->
		<div
			v-if="allowCreate && !waitingForContext && !showingEmptyState && !addInHeader && !addInMenu"
			class="cn-object-list-widget__add">
			<NcButton variant="tertiary"
				:wide="!addTonal"
				:class="{ 'cn-button--tonal': addTonal }"
				@click="openCreate">
				<template #icon>
					<Plus :size="20" />
				</template>
				{{ addLabel }}
			</NcButton>
			<NcButton
				v-for="(entry, index) in addActions"
				:key="`add-action-${index}`"
				variant="tertiary"
				:wide="!addTonal"
				:class="{ 'cn-button--tonal': addTonal }"
				data-testid="cn-object-list-widget-add-action"
				@click="openCreateWith(entry.createDefaults)">
				<template #icon>
					<CnIcon v-if="entry.icon" :name="entry.icon" :size="20" />
					<Plus v-else :size="20" />
				</template>
				{{ entry.label }}
			</NcButton>
		</div>
		<!-- Upload affordance. A `dropZone` action already accepts a dropped
		     `File[]`; this is the click-to-pick equivalent of the same drop,
		     for the reader who never drags a file. `content.upload: false`
		     opts a drop-only widget out of the button. -->
		<button
			v-if="showUploadButton"
			type="button"
			class="cn-object-list-widget__upload"
			data-testid="object-list-upload"
			@click="triggerUpload">
			{{ uploadLabel }}
		</button>
		<input
			v-if="showUploadButton"
			ref="uploadInput"
			type="file"
			multiple
			:aria-label="uploadLabel"
			class="cn-object-list-widget__upload-input"
			data-testid="object-list-upload-input"
			@change="onUploadFilesSelected">
		<CnFormDialog
			v-if="(showCreate || editingRow) && createSchema"
			ref="createDialog"
			:schema="createSchema"
			:item="editingRow"
			:register="content.register || ''"
			:initialData="editingRow ? null : createInitialData"
			:lockedFields="createLockedFields"
			:dialogTitle="formTitle"
			:size="formSize"
			:columns="formColumns"
			:includeFields="formIncludeFields"
			:excludeFields="formExcludeFields"
			:fieldOverrides="formFieldOverrides"
			@confirm="editingRow ? onEditConfirm($event) : onCreateConfirm($event)"
			@close="closeForm" />
	</div>
</template>

<script>
import { subscribe, unsubscribe } from '@nextcloud/event-bus'
import { getCanonicalLocale, translate as t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { NcButton } from '@nextcloud/vue'
import ArrowDown from 'vue-material-design-icons/ArrowDown.vue'
import ArrowUp from 'vue-material-design-icons/ArrowUp.vue'
import Plus from 'vue-material-design-icons/Plus.vue'
import CnDataTable from '../CnDataTable/CnDataTable.vue'
import CnFkResolveCell from '../CnFkResolveCell/CnFkResolveCell.vue'
import CnIcon from '../CnIcon/CnIcon.vue'
import CnPagination from '../CnPagination/CnPagination.vue'
import CnReferencePreview from '../CnReferencePreview/CnReferencePreview.vue'
import CnWidgetEmptyState from '../CnWidgetEmptyState/CnWidgetEmptyState.vue'
import { endpointErrorMessage, fetchEndpointSource, getByPath, resolveEndpointRequest } from '../../composables/useEndpointSource.js'
import { createRefLabelResolver } from '../../composables/useRefLabels.js'
import { useWriteFeedback } from '../../composables/useWriteFeedback.js'
import innerHeading from '../../mixins/innerHeading.js'
import { widgetLoaded } from '../../mixins/widgetLoaded.js'
import { useObjectStore } from '../../store/index.js'
import { readSchemaShared } from '../../store/useObjectStore.js'
import { actionLink, dispatchAction, hasActionTargetTokens } from '../../utils/actionsDispatcher.js'
import { createConfirmationFor } from '../../utils/createConfirmation.js'
import { dueStateForRow } from '../../utils/dueRule.js'
import { fetchListTotals } from '../../utils/fetchFilterCounts.js'
import { refusalFieldErrors } from '../../utils/fieldErrors.js'
import { fillCountLabel } from '../../utils/fillCountLabel.js'
import { formatMoney } from '../../utils/formatMetric.js'
import { headerFilterParams, nextHeaderFilters } from '../../utils/headerFilterState.js'
import { buildExportUrl } from '../../utils/indexExportHelpers.js'
import { interpolateUrlTokens } from '../../utils/interpolateUrlTokens.js'
import { dateTimeFormat } from '../../utils/intlCache.js'
import { lazyComponent } from '../../utils/lazyComponent.js'
import { followLinkClick, openRowTarget, resolveHref } from '../../utils/linkNavigation.js'
import { createActionState, listAddActions } from '../../utils/listCreateAction.js'
import { objectDisplayName, objectFieldValue } from '../../utils/objectName.js'
import { dispatchObjectsChanged, OBJECTS_CHANGED_EVENT } from '../../utils/objectSignals.js'
import { readPath } from '../../utils/readPath.js'
import { moveIndex, renumberRows, rowIdOf } from '../../utils/reorderRows.js'
import { requestLanguage } from '../../utils/requestLanguage.js'
import { dropOptionalUnresolved, hasUnresolvedTokens, resolveFilterTokens } from '../../utils/resolveFilterTokens.js'
import { isRowActionVisible } from '../../utils/rowActionItem.js'
import { markNewTabHandled } from '../../utils/rowAuxClick.js'
import { ruleHolds } from '../../utils/rowClassRules.js'
import { countColumnsOf, fillRowTokens as fillCountTokens } from '../../utils/rowCountColumns.js'
import { indicatorApplies } from '../../utils/rowIndicators.js'
import { actionForRow, fillRowTokens, hasRowTokens, resolveRowFilter, rowTokenField } from '../../utils/rowTokens.js'
import { changedKeys } from '../../utils/saveEdited.js'
import { normalizeRef } from '../../utils/schema.js'
import { evaluateVisibleWhenLocal } from '../../utils/visibleWhen.js'
import { dispatchObjectCreated } from '../../utils/walkthroughSignals.js'
import { HOST_WIDGET_ID, WIDGET_SELECTION } from '../../utils/widgetSelection.js'
import { getCurrentUserGroups } from '../../utils/widgetVisibility.js'
import { fetchObjectRecord } from '../CnReferencePreview/fetchObjectRecord.js'
import { CnRowActions } from '../CnRowActions/index.js'

// The form renders only once opened, so it loads on first render.
const CnFormDialog = lazyComponent(() => import('../CnFormDialog/CnFormDialog.vue'), 'CnFormDialog')

/**
 * Event-bus channel a page-level refresh is announced on. The page's Actions
 * menu emits it, the manifest `refresh` / `api-call` actions bump it, and an
 * app's own dialog emits it after a successful write.
 */
const PAGE_REFRESH_CHANNEL = 'cn:page:refresh'

/**
 * CnObjectListWidget — an abstract, manifest-configured object list / table.
 *
 * Queries OpenRegister objects for a `register` + `schema` with a `filter`,
 * `sort`, and `limit`, then renders the chosen `columns` in a `CnDataTable`.
 * Replaces per-app coded list widgets (closing-soon, recently-won-lost,
 * renewals-due, …) — the data, columns, filter and ordering are all editable
 * through the cog modal (ADR-041). Resolved by its registry type key
 * `object-list`; configured via `CnObjectListWidgetForm`.
 *
 * Example content blob:
 * ```js
 * content: {
 *   register: 'pipelinq', schema: 'lead',
 *   filter: { status: 'open' },
 *   sort: { field: 'expectedCloseDate', dir: 'asc' },
 *   limit: 5,
 *   columns: [{ key: 'title', label: 'Deal' }, { key: 'value', label: 'Value' }],
 *   rowRoute: 'leads-detail',
 * }
 * ```
 */

/** How long after a 5xx the list reads again (the default poll interval). */
const UNAVAILABLE_RETRY_MS = 60 * 1000

/** How long a completed row keeps its done state before it leaves (REQ-WCH-005). */
const ROW_CHECK_DONE_MS = 600

/** How long a completed row takes to leave, without reduced motion (REQ-WCH-005). */
const ROW_CHECK_LEAVE_MS = 160

/** How long the undo toast of a completed row stays (REQ-WCH-005). */
const ROW_CHECK_UNDO_MS = 6000

export default {
	name: 'CnObjectListWidget',

	components: { CnDataTable, CnFormDialog, CnIcon, CnPagination, CnReferencePreview, CnWidgetEmptyState, CnRowActions, CnFkResolveCell, NcButton, Plus },

	mixins: [widgetLoaded, innerHeading],

	inject: {
		/**
		 * The card's see-all registrar (CnWidgetWrapper): when present the
		 * "View all (N)" link is handed to the card's footer instead of drawn here.
		 */
		cnWidgetFooterLink: { default: null },
		/**
		 * The card's menu registrar (CnWidgetWrapper): with
		 * `content.addPlacement: "menu"` the Add is handed to the card's ⋯
		 * menu instead of drawn as a button.
		 */
		cnWidgetMenuActions: { default: null },
		/**
		 * Detail-page object context (`{ objectId, object, register, schema }`)
		 * provided by CnDetailPage. Enables `@objectId` / `@object.<field>`
		 * filter tokens so a detail-page list can be scoped to the current
		 * object. Null on dashboards (tokens then pass through unresolved).
		 */
		cnObjectContext: { default: null },
		/** The page's row selection (CnDetailPage), for `content.rowSelection`. */
		cnWidgetSelection: { from: WIDGET_SELECTION, default: null },
		/** This widget's id on the page (CnDetailWidgetHost), the key it publishes under. */
		cnHostWidgetId: { from: HOST_WIDGET_ID, default: null },
		/**
		 * Page-level workspace context (reactive `ref({})`) provided by
		 * CnDashboardPage. Lets `@workspace.<key>` filter tokens resolve so a
		 * list can react to state another widget on the page wrote (e.g. a
		 * client-overview list scoped to the selected client). Null on pages
		 * that don't provide it (tokens then stay unresolved and the list shows
		 * its `promptText`).
		 */
		cnWorkspaceContext: { default: null },
		/**
		 * Host translate function provided by CnAppRoot as
		 * `cnTranslate: this.translate` (bound to the host app's id). The
		 * manifest-authored `content.emptyText` is run through it for this
		 * component's OWN empty state, and so are `content.prompt` and
		 * `content.addLabel`. Defaults to an identity function so
		 * an untranslated key renders as itself.
		 */
		cnTranslate: { default: () => (key) => key },
		/** The page's own record edit (CnDetailPage), for a column `toggle` that writes the record. */
		cnRecordEdit: { default: null },
		/** The host's cell formatters, for a column `toggle`'s `labelFormatter`. */
		cnFormatters: { default: () => ({}) },
		/** The page's reference previews (`pages[].referencePreview`, CnPageRenderer): `{ enabled, targetFor(routeName) }`. */
		cnReferencePreview: { default: null },
		/**
		 * Pre-bound `dispatchAction` provided by CnPageRenderer (router,
		 * registry, handlers and openModal already wired). `rowActions` and
		 * `dropZone` dispatch through it; outside a CnPageRenderer tree the
		 * component falls back to a bare `dispatchAction` call, which reaches
		 * the router-backed types and warns on the registry-backed ones.
		 */
		cnDispatchAction: { default: null },
	},

	props: {
		/**
		 * The widget's persisted configuration blob. `limit` is a fetch cap
		 * (default 25) — the rendered row count fits the host cell (ADR-062).
		 * `viewAllRoute` / `viewAllQuery` configure the "View all (N)" footer
		 * navigation; `viewAllQuery` values are token-resolved (`@objectId`).
		 *
		 * `extend` is the OpenRegister `_extend[]` list forwarded on the fetch.
		 * It is what makes a DOTTED column key work: `CnDataTable` reads
		 * `informatieobject.title` as a path into the row, and without
		 * `extend: ['informatieobject']` the row holds a uuid string at that
		 * key, so six columns off one referenced object render as six copies
		 * of the same uuid. `fkResolve` is the one-label answer; `extend` is
		 * the several-fields-off-the-same-reference answer.
		 *
		 * `rowActions` is an array in the unified manifest action shape
		 * (`handler` | `open-modal` | `open-page` | `navigate` | …), rendered
		 * per row through CnRowActions. `dropZone` is one action of that same
		 * shape, dispatched when files are dropped on the widget, with the
		 * dropped `File[]` handed to it. `content.upload: false` hides the
		 * click-to-pick button that otherwise renders alongside a `dropZone`.
		 * Neither carries authorization: OpenRegister RBAC is the only
		 * authority over what a write may do.
		 *
		 * `groupBy` (a row field path, dotted paths read the `extend`-inlined
		 * reference the same way a column does) buckets the fetched rows into
		 * one heading + table per distinct value, in first-seen order.
		 * `groupLabel` is the field path used for the heading text; it
		 * defaults to the raw `groupBy` value when absent. `groupLabelResolve`
		 * (`{register, schema, labelField?}`) is for a `groupBy` whose human
		 * label sits a hop further than `extend` reaches (a reference's own
		 * reference): the heading resolves the raw group key through the
		 * shared object store, the same `fkResolve` cell widget a column uses.
		 *
		 * `selectable` turns on CnDataTable's checkbox column; `bulkActions`
		 * (same action shape as `rowActions`) render as buttons in a bar that
		 * appears once something is selected. A `handler` bulk action receives
		 * the array of selected row objects appended to its `args`; an
		 * `open-modal` bulk action receives them as `props.selectedIds`
		 * (mirroring how a drop hands `props.files` to a modal).
		 *
		 * `sortable` (`true`, or an array of column keys) makes the matching
		 * `CnDataTable` headers clickable; clicking re-fetches with that
		 * field's `_order`, same as the fixed `sort` key but user-driven.
		 *
		 * `facet` (`{ field, label? }`) renders one filter chip per distinct
		 * value of that field across the currently loaded rows (an array
		 * field's entries are flattened) and narrows the rendered rows to
		 * those carrying a selected value. Client-side over the fetched page,
		 * like the rest of this widget's row set.
		 *
		 * `filterChips` (`{ label?, allLabel?, chips: [{ id, label, when }] }`)
		 * draws All plus one chip per entry, each with the number of loaded
		 * rows its `when` condition (the `visibleWhen` shape, `all`/`any`
		 * included) holds for; picking one narrows the rendered rows to those.
		 * Labels go through the host translate. Client-side, like `facet`.
		 *
		 * `createAction` (one action of the `rowActions` shape) replaces the
		 * list's own create form: every Add, here and in the host card's menu,
		 * runs it instead, labelled with its `label`. Its `visibleWhen` is
		 * evaluated against the page record, and while it fails the Add is
		 * hidden and `hiddenNote` (a string, or `[{ when, text }]` where the
		 * first holding entry wins) is shown in its place.
		 *
		 * `summary` (`{ text, counts }`) is a line under the rows: `{total}` is
		 * the number of loaded rows and each `counts` key the number of loaded
		 * rows its `visibleWhen`-shaped condition holds for.
		 *
		 * `hideHeader: true` drops the table's column header row (CnDataTable's
		 * `hideHeader`), for a short list that reads as rows, not as a table.
		 *
		 * `rowIdField` (a dot-path) names the row field holding the id
		 * `rowRoute` opens, for a row that links to another record.
		 * `footnote` is a line under the table, through the host translate.
		 *
		 * `export` (`{ label?, format?, group? }`) offers the filtered list as a
		 * download in the card's header; `group` shows it to one group only.
		 * With `url` (and `params`, tokens such as `@objectId`) the button
		 * downloads that app endpoint instead of OpenRegister's export.
		 *
		 * `endpointSource` (`{ url, params?, responsePath? }`) reads the rows
		 * from an app endpoint instead of OpenRegister, for a list without
		 * `register`/`schema`: rows at `responsePath` (default `results`),
		 * the count at `total`. Such a list is read-only.
		 *
		 * `tableBleed: true` runs the table edge to edge in its card: in the
		 * board look it goes under the card's side padding and its outer cells
		 * take that padding, so the column text lines up with the card title.
		 * Without it the table stays inside the padding.
		 * `tableFrame: true` draws the table in a 1px frame with an 8px radius
		 * inside the card's padding, a white head with a rule under it and
		 * 18px outer insets (PqKassabon "Regels").
		 * `headerSubtitle` is a line under the card title with the list's
		 * counts: `{total}`, `{count:<field>=<value>}` and `{sum:<field>}`
		 * ("{total} vastgelegd").
		 * `headerNote` takes the same counts beside the card title instead.
		 * `headerCount: true` reports the list's total to the card, which draws
		 * it right after its title (as CnRecordListWidget's `headerCount`).
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps/spec.md#requirement-small-opt-ins-from-the-decidiq-and-learniq-lanes
		 * @type {{register?: string, schema?: string, filter?: object, sort?: {field?: string, dir?: string}, limit?: number, extend?: Array<string>, columns?: Array, rowActions?: Array<object>, dropZone?: object, upload?: boolean, groupBy?: string, groupLabel?: string, groupLabelResolve?: {register: string, schema: string, labelField?: string}, selectable?: boolean, bulkActions?: Array<object>, sortable?: boolean, facet?: {field: string, label?: string}, filterChips?: {label?: string, allLabel?: string, chips: Array<{id: string, label: string, when: object}>}, rowRoute?: string, rowIdField?: string, prompt?: string, emptyText?: string, footnote?: string, viewAllRoute?: string, viewAllQuery?: object, hideHeader?: boolean, export?: {label?: string, format?: ('csv'|'excel'), group?: string}, tableBleed?: boolean, tableFrame?: boolean}}
		 * `children` (`{ register?, schema, filter, columns, reorder, rowActions,
		 * … }`) shows each row's child records under it, as a list of the same
		 * kind: `filter` names the link with an `@row.<field>` token
		 * (`{ courseId: "@row.id" }`). The children of every row come from one
		 * query on the list of parent values.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps/spec.md#requirement-small-opt-ins-from-the-decidiq-and-learniq-lanes
		 * @type {{register?: string, schema?: string, filter?: object, sort?: {field?: string, dir?: string}, limit?: number, extend?: Array<string>, columns?: Array, rowActions?: Array<object>, dropZone?: object, upload?: boolean, groupBy?: string, groupLabel?: string, groupLabelResolve?: {register: string, schema: string, labelField?: string}, selectable?: boolean, bulkActions?: Array<object>, sortable?: boolean, facet?: {field: string, label?: string}, rowRoute?: string, rowIdField?: string, prompt?: string, emptyText?: string, footnote?: string, viewAllRoute?: string, viewAllQuery?: object, hideHeader?: boolean, export?: {label?: string, format?: ('csv'|'excel'), group?: string}, children?: object}}
		 * @type {{register?: string, schema?: string, filter?: object, sort?: {field?: string, dir?: string}, limit?: number, extend?: Array<string>, columns?: Array, rowActions?: Array<object>, dropZone?: object, upload?: boolean, groupBy?: string, groupOrder?: Array<string>, groupLabel?: string, groupLabelResolve?: {register: string, schema: string, labelField?: string}, selectable?: boolean, bulkActions?: Array<object>, sortable?: boolean, facet?: {field: string, label?: string}, rowRoute?: string, rowRouteField?: string, rowRouteMap?: object, rowIdField?: string, rowRouteIdField?: string, createEndpoint?: {url: string, bodyKey?: string, extra?: object}, prompt?: string, emptyText?: string, footnote?: string, viewAllRoute?: string, viewAllQuery?: object, hideHeader?: boolean, export?: {label?: string, format?: ('csv'|'excel'), group?: string}}}
		 */
		content: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Rows handed in instead of fetched. The list then reads nothing
		 * itself: where it would read again (after a write, a refused
		 * reorder) it emits `rows-stale` for the owner to hand in new rows.
		 * A `children` list gives each nested list its rows this way, from
		 * one query for all parents.
		 */
		presetRows: {
			type: Array,
			default: null,
		},
	},

	emits: ['created', 'updated', 'row-click', 'row-aux-click', 'view-all', 'files-dropped', 'header', 'rows-stale'],

	data() {
		return {
			/** The ids of completed rows that are leaving the list (REQ-WCH-005). */
			leavingRowIds: [],
			/** The current user's groups once a `footerLinks` entry with `group` asked for them; null before. */
			footerGroups: null,
			/** What the last reorder did, for the live region: the new place, or the server's refusal. */
			reorderStatus: '',
			/** Per-row counts of the `countFrom` columns, by column key and row id (null: unreadable). */
			rowCounts: {},
			rows: [],
			/** Colour and icon per referenced id for each `badge` column that resolves them (`refLookSpecs`). */
			refLooks: {},
			/** The rows `content.readOnlyRows` adds after the list's own, tagged `_readOnly`. */
			readOnlyRows: [],
			loading: false,
			error: '',
			// HTTP status of the failed list read, so a 5xx reads as temporary.
			errorStatus: null,
			/** Server-side total for the resolved filter (drives "View all (N)"). */
			total: 0,
			/** The card header's Download action once `content.export` offered it; null before. */
			headerAction: null,
			/** Whether the header was last told a counts line (`content.headerSubtitle`), so an empty one clears it. */
			headerSubtitleShown: false,
			/** Current 1-based page. Paging is SERVER-side (`_page`). */
			page: 1,
			/** Rows that fit the host cell; null = unconstrained (dashboards). */
			fitRows: null,
			/**
			 * How far the table has been squeezed to the widget's width, so the
			 * card never scrolls sideways: 0 = its own auto layout, 1 = one column
			 * takes what is left and is cut with an ellipsis while the rest keep
			 * their content on one line, 2 = a fixed layout, every column an equal
			 * share with its text wrapped. Each step is taken only while the table
			 * still scrolls sideways. `content.fitWidth` forces stage 1 on or off.
			 */
			fitStage: 0,
			/** Whether the create dialog is open. */
			showCreate: false,
			/** The `createDefaults` of the extra add (`content.addActions`) that opened the form, or null. */
			addActionDefaults: null,
			/** The row the form edits (`content.editable`), or null while it creates. */
			editingRow: null,
			/**
			 * The list's own schema definition, once fetched.
			 *
			 * Shared by two readers: the create dialog renders its form from it,
			 * and `resolvedColumns` takes a column's HEADING from the matching
			 * property's `title` when the manifest gave only a key.
			 */
			createSchema: null,
			/**
			 * The properties of each `extend`-inlined reference a dotted column
			 * reads, by the reference's key (`{ informatieobject: { status: … } }`),
			 * so `informatieobject.status` takes that property's enum labels,
			 * format and title (#1132).
			 */
			extendProps: {},
			/**
			 * Depth of nested dragenter/dragleave pairs over the widget.
			 * A single counter, because `dragleave` fires when the pointer
			 * crosses into a CHILD element: tracking a boolean instead makes
			 * the overlay flicker off the moment the drag reaches the table.
			 */
			dragDepth: 0,
			/** Selected row ids (`content.selectable`). Shared across groups. */
			selectedIds: [],
			/**
			 * The active sort, seeded from `content.sort` and overwritten by an
			 * interactive header click (`content.sortable`). Kept as component
			 * state rather than read from `content` directly so a click can
			 * override the manifest-declared default without mutating a prop.
			 */
			localSort: { ...(this.content.sort || {}) },
			/** The column-head filters (`content.filterable`), `{ paramKey: values[] }`. */
			headerFilters: {},
			/** Facet values currently toggled on (`content.facet`). */
			facetSelected: [],
			/** The picked `content.filterChips` chip id; '' is All. */
			filterChipSelected: '',
			/** Child rows per parent row id (`content.children`). */
			childRows: {},
		}
	},

	computed: {
		/**
		 * The rendered columns that count related objects per row (`countFrom`).
		 *
		 * @return {Array<object>}
		 */
		rowCountColumns() {
			return countColumnsOf(this.resolvedColumns)
		},

		/**
		 * What the per-row counts depend on: the counting columns and the shown rows.
		 *
		 * @return {string}
		 */
		rowCountRequest() {
			if (this.rowCountColumns.length === 0) {
				return ''
			}
			return JSON.stringify([this.rowCountColumns.map((col) => [col.key, col.countFrom]), this.facetedRows.map((row) => rowIdOf(row))])
		},

		/**
		 * The row classes the table draws: the selected row, and a completed row
		 * while it leaves (REQ-WCH-005).
		 *
		 * @return {Function|null}
		 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md
		 */
		tableRowClass() {
			const selection = this.selectionRowClass
			const leaving = this.leavingRowIds
			if (!selection && leaving.length === 0) {
				return null
			}
			return (row) => [
				selection ? selection(row) : '',
				leaving.includes(rowIdOf(row)) ? 'cn-object-list-widget__row--leaving' : '',
			].filter(Boolean).join(' ')
		},

		/**
		 * `content.rowCheck` as CnDataTable reads it: `{ field, doneValue,
		 * titleKey? }`, or null without a field.
		 *
		 * @return {{field: string, doneValue: (string|number|boolean), titleKey?: string}|null} The row check.
		 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md
		 */
		rowCheckConfig() {
			const check = (this.content || {}).rowCheck
			if (!check || typeof check.field !== 'string' || check.field === '') {
				return null
			}
			return {
				field: check.field,
				doneValue: check.doneValue === undefined ? true : check.doneValue,
				...(typeof check.titleKey === 'string' && check.titleKey !== '' ? { titleKey: check.titleKey } : {}),
			}
		},

		/**
		 * The class that marks the selected row (`content.rowSelection`), or
		 * null when this list offers no row selection.
		 *
		 * @return {((row: object) => string)|null} The class per row.
		 * @spec openspec/specs/side-card-follows-row/spec.md#requirement-a-list-publishes-its-rows-and-its-selected-row
		 */
		selectionRowClass() {
			if (this.content.rowSelection !== true || !this.cnWidgetSelection || typeof this.cnHostWidgetId !== 'function') {
				return null
			}
			const selected = this.cnWidgetSelection.entry(this.cnHostWidgetId()).selected
			const idOf = (row) => String((row && (row.id ?? row['@self']?.id)) ?? '')
			return (row) => (selected && idOf(row) !== '' && idOf(row) === idOf(selected) ? 'cn-object-list-widget__row--selected' : '')
		},

		/**
		 * How the table draws its title column (`content.rowTitle`: link, plain,
		 * text or strong), link when unset or unknown.
		 *
		 * @return {string}
		 * @spec openspec/specs/board-log-table-plain-cells/spec.md#requirement-a-tables-title-column-can-read-as-plain-text
		 */
		rowTitle() {
			return ['plain', 'text', 'strong'].includes(this.content.rowTitle) ? this.content.rowTitle : 'link'
		},

		/**
		 * Whether the table marks an unread record (`@self.unread`) with the
		 * unread dot and a bold row (`content.showUnreadRows`). On unless the
		 * placement sets it to false.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/object-list-show-unread-rows/spec.md#requirement-a-placement-can-turn-off-the-unread-marking
		 */
		showUnreadRows() {
			return this.content?.showUnreadRows !== false
		},

		/**
		 * The row mark (`content.rowMark`, a due rule `{ field, soonDays?,
		 * variantWhen?, mutedWhen? }`): each row draws a bar in the colour of its
		 * date's state (overdue, soon, ok); a row without a readable date draws
		 * none. A row matching `mutedWhen` (a condition or list of conditions,
		 * the rowClass `when` shape) draws the muted bar instead, whatever its
		 * date. Null without a field.
		 *
		 * @return {Function|null}
		 * @spec openspec/specs/data-table-row-mark/spec.md#requirement-a-row-mark-can-be-muted-by-a-condition-on-the-row
		 */
		rowMark() {
			const rule = this.content?.rowMark
			if (!rule || typeof rule.field !== 'string' || rule.field === '') {
				return null
			}
			const muted = rule.mutedWhen
			const hasMuted = Array.isArray(muted) ? muted.length > 0 : (muted !== null && typeof muted === 'object')
			return (row) => (hasMuted && row && ruleHolds(muted, row)) ? 'muted' : dueStateForRow(row, rule)
		},

		/**
		 * Whether the table fits the widget's width (stage 1): `content.fitWidth`
		 * when it says, else once the columns were measured not to fit.
		 *
		 * @return {boolean}
		 */
		fitWidthActive() {
			const forced = this.content?.fitWidth
			return typeof forced === 'boolean' ? forced : this.fitStage === 1
		},

		/**
		 * Whether the table takes a fixed layout, the last resort when even the
		 * fitted table is wider than the widget (not with `content.fitWidth` set).
		 *
		 * @return {boolean}
		 */
		fixedLayoutActive() {
			return typeof this.content?.fitWidth !== 'boolean' && this.fitStage >= 2
		},

		/**
		 * The unwrapped detail-page object context for token resolution, or null
		 * on surfaces (dashboards) that don't provide one.
		 *
		 * @return {object|null}
		 */
		objectCtx() {
			const c = this.cnObjectContext
			if (!c) {
				return null
			}
			return (typeof c === 'object' && 'value' in c) ? c.value : c
		},

		/**
		 * The unwrapped workspace context bag (or null). Vue 2.7 `setup`/inject
		 * may hand back a raw ref; unwrap `.value` so token resolution reads the
		 * plain object.
		 *
		 * @return {object|null}
		 */
		workspaceCtx() {
			const c = this.cnWorkspaceContext
			if (!c) {
				return null
			}
			return (typeof c === 'object' && 'value' in c) ? c.value : c
		},

		/**
		 * Token-resolution context merged from the detail-page object context
		 * and the page-level workspace bag (`@workspace.<key>`).
		 *
		 * @return {object}
		 */
		tokenCtx() {
			const base = this.objectCtx ? { ...this.objectCtx } : {}
			base.workspace = this.workspaceCtx || {}
			return base
		},

		/**
		 * The filter with every `@`-token resolved against `tokenCtx`, then with
		 * any UNRESOLVED OPTIONAL token (`@workspace.<key>?`) dropped — so an
		 * optional queue filter simply shows all rows until a queue is picked,
		 * while a REQUIRED token (`@workspace.selectedClient`) stays to trigger the
		 * prompt.
		 *
		 * @return {object}
		 */
		resolvedFilter() {
			return dropOptionalUnresolved(resolveFilterTokens(this.content.filter || {}, this.tokenCtx))
		},

		/**
		 * Whether a context-dependent filter token (e.g. `@workspace.selectedClient`)
		 * is still unresolved — the page state this list depends on isn't set yet,
		 * so the list renders a prompt instead of fetching the whole register.
		 *
		 * @return {boolean}
		 */
		waitingForContext() {
			return hasUnresolvedTokens(this.resolvedFilter)
		},

		/**
		 * Prompt shown while a context-bound list has an unresolved REQUIRED
		 * token. A `content.prompt` override always wins. Otherwise the default
		 * is context-aware: the "Select an item to see related records"
		 * master-detail copy only fits a DASHBOARD list waiting on a selection —
		 * on a detail page (an object context is present) that copy is wrong, so
		 * fall back to the neutral "Nothing here yet" (ADR-062).
		 *
		 * @return {string}
		 */
		promptText() {
			if (this.content.prompt) {
				const fn = typeof this.cnTranslate === 'function' ? this.cnTranslate : (k) => k
				return fn(this.content.prompt)
			}
			return this.objectCtx
				? t('nextcloud-vue', 'Nothing here yet')
				: t('nextcloud-vue', 'Select an item to see related records')
		},

		/**
		 * Quiet, status-code-free label shown when a fetch fails. The real
		 * axios error is logged to the console, never rendered (ADR-062).
		 *
		 * @return {string}
		 */
		loadErrorLabel() {
			if (this.content.errorText) {
				return this.content.errorText
			}
			if (Number(this.errorStatus) >= 500) {
				return t('nextcloud-vue', 'Temporarily unavailable')
			}
			return t('nextcloud-vue', 'Could not load these records')
		},

		/**
		 * Column definitions normalised for CnDataTable. A string column becomes
		 * `{ key, label }`; an object column keeps its key/label AND carries the
		 * presentation hints CnDataTable forwards to CnCellRenderer — `format`
		 * (currency / duration / number / percent / date / date-time), `widget`
		 * (badge / link / swatch), `widgetProps`, `formatter`, `align`, and
		 * `width`. Without this pass-through a `relatedCollections` column's
		 * `format: 'currency'` / `'date'` would silently render as plain text.
		 *
		 * `enumLabels` travels alongside `enum` for the same reason `enum`
		 * itself is here: a list column often addresses a DOTTED path into an
		 * `extend`-inlined reference (e.g. `informatieobject.direction`). The
		 * widget reads that reference's schema when the key's head is in
		 * `extend` (#1132, `loadExtendSchemas`); a column can still carry the
		 * mapping itself, which wins, the same way it already carries `enum`. This is
		 * the same generic mechanism CnCellRenderer already applies to a real
		 * schema property's `x-enum-labels`, completed here for the
		 * manifest-column path rather than special-cased per column.
		 */
		/**
		 * The `badge` columns that take their tone and icon from the record
		 * they point at (`widgetProps.resolve: { register, schema, colorField?, iconField? }`).
		 *
		 * @return {Array<{key: string, register: string, schema: string, colorField: string, iconField: string}>}
		 * @spec openspec/specs/object-list-badge-tone-from-record/spec.md
		 */
		refLookSpecs() {
			const cols = Array.isArray(this.content.columns) ? this.content.columns : []
			return cols
				.filter((c) => c && typeof c === 'object' && c.widget === 'badge' && c.widgetProps && c.widgetProps.resolve)
				.map((c) => ({ key: c.key, ...c.widgetProps.resolve }))
				.filter((r) => typeof r.key === 'string' && r.key !== '' && r.register && r.schema && (r.colorField || r.iconField))
				.map((r) => ({ key: r.key, register: r.register, schema: r.schema, colorField: r.colorField || '', iconField: r.iconField || '' }))
		},

		/**
		 * The column whose cell shows a reference preview of the row's record,
		 * when the page turns previews on (`pages[].referencePreview`) and the
		 * rows open one detail page (`content.rowRoute`): the first column,
		 * unless it draws its cell with a widget or a formatter. Else null.
		 *
		 * @return {{key: string, register: string, schema: string}|null}
		 * @spec openspec/specs/reference-preview-from-page/spec.md#requirement-an-object-list-row-shows-its-records-summary
		 */
		previewColumn() {
			const preview = this.cnReferencePreview
			if (!preview || preview.enabled !== true || typeof preview.targetFor !== 'function') {
				return null
			}
			if (this.content.rowRouteField || typeof this.content.rowRoute !== 'string') {
				return null
			}
			const target = preview.targetFor(this.content.rowRoute)
			const first = this.resolvedColumns[0]
			if (!target || !first || first.widget || first.formatter) {
				return null
			}
			return { key: first.key, register: target.register, schema: target.schema, format: first.format }
		},

		resolvedColumns() {
			const cols = Array.isArray(this.content.columns) ? this.content.columns : []
			const sortableConfig = this.content.sortable
			// A column may arrive as a bare key. Falling back to that key as the
			// HEADING is what printed `customerName` and `dateReceived` at users
			// on a dashboard, while the index page beside it said "Customer name"
			// and "Date received" — the same data, labelled twice, differently.
			// The schema already holds the answer, so ask it, and keep the key
			// only when it has nothing to say.
			const ownProps = (this.createSchema && this.createSchema.properties) || {}
			const extendProps = this.extendProps
			// A dotted key into an `extend`-inlined reference reads the
			// reference's own schema (#1132); every other key the list's.
			const propOf = (key) => {
				if (typeof key !== 'string') {
					return undefined
				}
				if (key in ownProps) {
					return ownProps[key]
				}
				const dot = key.indexOf('.')
				const nested = dot > 0 ? extendProps[key.slice(0, dot)] : null
				return nested ? nested[key.slice(dot + 1)] : undefined
			}
			const headingFor = (key) => {
				const prop = propOf(key)
				const title = prop && typeof prop.title === 'string' ? prop.title.trim() : ''
				return title !== '' ? title : key
			}
			// CnDataTable gets no `:schema` here, so a column takes the
			// schema property's `format` and enum (with its labels) itself,
			// unless it says its own or draws a widget or formatter.
			const withSchemaPresentation = (out) => {
				const prop = propOf(out.key)
				// A formatter draws the cell itself, but one that prints an enum's
				// label reads it from the cell's property: hand it the schema's.
				// A free string with labels and no enum (pipelinq ticket.channel:
				// "email" -> "Email") takes the labels alone.
				if (prop && out.formatter !== undefined && out.enum === undefined && out.enumLabels === undefined) {
					const labels = prop.enumLabels || prop['x-enum-labels']
					if (labels && typeof labels === 'object') {
						if (Array.isArray(prop.enum) && prop.enum.length > 0) {
							out.enum = prop.enum
						}
						out.enumLabels = labels
					}
					return out
				}
				// The `label` widget writes the enum's label, so it still takes the enum.
				if (!prop || (out.widget !== undefined && out.widget !== 'label') || out.formatter !== undefined) {
					return out
				}
				if (out.format === undefined && typeof prop.format === 'string' && prop.format !== '') {
					out.format = prop.format
				}
				if (out.enum === undefined && Array.isArray(prop.enum) && prop.enum.length > 0) {
					out.enum = prop.enum
					const labels = prop.enumLabels || prop['x-enum-labels']
					if (out.enumLabels === undefined && labels && typeof labels === 'object') {
						out.enumLabels = labels
					}
				}
				return out
			}
			const mapped = cols.map((c) => {
				if (typeof c === 'string') {
					return withSchemaPresentation({ key: c, label: headingFor(c) })
				}
				const out = { key: c.key, label: c.label || headingFor(c.key) }
				// `secondary` (a second, muted line under the cell) rides
				// along too: the table draws it, and dropping it here took the
				// list rows' second line away (zuiddrecht-pixel-gaps-3).
				// `template` (the cell as a line of the row's fields) and
				// `valueWhen` (a value named by row rules) ride along as well.
				for (const k of ['format', 'widget', 'widgetProps', 'formatter', 'formatterOptions', 'align', 'width', 'type', 'enum', 'enumLabels', 'sortable', 'secondary', 'colorMap', 'grow', 'cellClass', 'filterable', 'filterField', 'emptyValue', 'emptyValueBy', 'emptyLabel', 'firstOf', 'secondaryLabels', 'secondaryRefs', 'secondaryFormatter', 'secondaryFormatterOptions', 'template', 'valueWhen', 'countFrom']) {
					if (c[k] !== undefined) {
						out[k] = c[k]
					}
				}
				withSchemaPresentation(out)
				const toggle = c.toggle ? this.cellToggleProps(c) : null
				if (toggle !== null) {
					out.widget = out.widget || 'switch'
					out.widgetProps = { ...(out.widgetProps || {}), ...toggle }
				}
				// `content.sortable` (bool = every column, array = the listed
				// keys) fills in `sortable` for a column that did not already
				// say so on its own definition — an explicit `sortable: false`
				// on the column still wins, so one header can opt out of an
				// otherwise sortable list.
				if (out.sortable === undefined && sortableConfig !== undefined) {
					out.sortable = sortableConfig === true
						|| (Array.isArray(sortableConfig) && sortableConfig.includes(out.key))
				}
				// A reorderable list is always fetched in its order field, so a
				// header sort would do nothing (#2141).
				if (this.reorderField !== '') {
					out.sortable = false
				}
				if (out.widget === 'badge' && this.refLooks[out.key]) {
					out.widgetProps = { ...(out.widgetProps || {}), looks: this.refLooks[out.key] }
				}
				return out
			})

			// The registry used to default to `[{ key: 'title' }]`, but plenty of schemas
			// have no `title` — a Barn has `name`. Such a widget rendered a table of
			// em-dashes forever, and nothing told the user why.
			//
			// Don't guess the right key from the data: OpenRegister already guessed, and
			// published the answer as `@self.name`. When NOT ONE configured column
			// resolves on any loaded row, fall back to that single display-name column.
			//
			// Only when none resolve: a partly-matching column set is a deliberate choice
			// (a column can be legitimately empty across the current page of rows), and
			// silently replacing it would override the user.
			if (this.rows.length > 0 && mapped.length > 0) {
				const resolves = mapped.some((c) => this.rows.some((r) => objectFieldValue(r, c.key) !== undefined))
				if (resolves === false) {
					return [{ key: 'name', label: t('nextcloud-vue', 'Name') }]
				}
			}
			return mapped
		},

		/**
		 * Declared per-row actions mapped onto the CnRowActions shape. Every
		 * entry keeps its label, icon and `destructive` flag and routes its
		 * click back through `runRowAction`, so the dispatcher decides what a
		 * type means and this component does not grow a second action
		 * vocabulary.
		 *
		 * @return {Array<object>}
		 */
		mappedRowActions() {
			const all = this.allRowActions
			// The inline pills (`inline: true`) come first, as CnRowActions draws the first `inline` actions as pills.
			return [...all.filter((a) => a.inline === true), ...all.filter((a) => a.inline !== true)]
		},

		/**
		 * Every row action in its own order, before the inline ones are put first.
		 *
		 * @return {Array<object>}
		 */
		allRowActions() {
			const declared = Array.isArray(this.content.rowActions) ? this.content.rowActions : []
			const mapped = declared
				.filter((a) => a && typeof a === 'object')
				.map((action) => ({
					label: action.label,
					icon: action.icon,
					destructive: action.destructive === true,
					// The row decides whether it shows (`visibleWhen`), and an inline pill can be filled (`variant`).
					...(action.visibleWhen ? { visibleWhen: action.visibleWhen } : {}),
					...(action.variant === 'primary' ? { variant: 'primary' } : {}),
					...(action.iconOnly === true ? { iconOnly: true } : {}),
					...(action.inline === true ? { inline: true } : {}),
					// CnRowActions renders a link when these are set and skips the handler.
					...this.rowActionLink(action),
					handler: (row) => this.runRowAction(action, row),
				}))
			if (this.listLocked) {
				return mapped
			}
			if (this.content.editable === true) {
				mapped.unshift({ label: t('nextcloud-vue', 'Edit'), icon: 'Pencil', handler: (row) => this.openEdit(row) })
			}
			if (this.content.deletable === true) {
				mapped.push({ label: t('nextcloud-vue', 'Delete'), icon: 'TrashCanOutline', destructive: true, handler: (row) => this.deleteRow(row) })
			}
			if (this.reorderField === '') {
				return mapped
			}
			// The keyboard half of the drag: one place up or down.
			return [
				...mapped,
				{ label: t('nextcloud-vue', 'Move up'), icon: ArrowUp, handler: (row) => this.moveRowBy(row, -1) },
				{ label: t('nextcloud-vue', 'Move down'), icon: ArrowDown, handler: (row) => this.moveRowBy(row, 1) },
			]
		},

		/**
		 * The field a reorderable list is ordered by (`content.reorder.field`),
		 * or '' when the list does not reorder. A grouped list does not.
		 *
		 * @return {string}
		 * @spec openspec/specs/object-list-widget/spec.md#requirement-a-list-can-be-reordered-by-its-order-field
		 */
		reorderField() {
			const reorder = this.content && this.content.reorder
			const field = reorder && typeof reorder === 'object' ? reorder.field : ''
			return typeof field === 'string' && field !== '' && !this.isGrouped && !this.listLocked ? field : ''
		},

		/**
		 * The declared child list (`content.children`), or null. A grouped
		 * list shows no children.
		 *
		 * @return {object|null}
		 * @spec openspec/specs/object-list-widget/spec.md#requirement-a-list-can-show-each-rows-child-records-under-it
		 */
		childrenConfig() {
			const children = this.content && this.content.children
			if (!children || typeof children !== 'object' || Array.isArray(children) || !children.schema || this.isGrouped) {
				return null
			}
			return children
		},

		/**
		 * How a child points at its row: the child `filter` key whose value
		 * is an `@row.<field>` token, and that row field. Null without one.
		 *
		 * @return {{key: string, field: string}|null}
		 * @spec openspec/specs/object-list-widget/spec.md#requirement-a-list-can-show-each-rows-child-records-under-it
		 */
		childLink() {
			const filter = (this.childrenConfig && this.childrenConfig.filter) || {}
			for (const [key, value] of Object.entries(filter)) {
				const field = rowTokenField(value)
				if (field !== '') {
					return { key, field }
				}
			}
			return null
		},

		/**
		 * The declared drop-zone action, or null. A widget without the key
		 * takes no part in a drag at all.
		 *
		 * @return {object|null}
		 */
		dropZoneAction() {
			const dz = this.content.dropZone
			return (dz && typeof dz === 'object') ? dz : null
		},

		/** Whether a file drag is currently over a drop-enabled widget. */
		dropping() {
			return this.dropZoneAction !== null && this.dragDepth > 0
		},

		/** Copy shown on the drop overlay (overridable via `dropZone.label`). */
		dropLabel() {
			return (this.dropZoneAction && this.dropZoneAction.label)
				|| t('nextcloud-vue', 'Drop files here')
		},

		/**
		 * Whether the click-to-pick upload button renders: a `dropZone` is
		 * declared and the host has not opted out with `content.upload: false`.
		 *
		 * @return {boolean}
		 */
		showUploadButton() {
			return this.dropZoneAction !== null && this.content.upload !== false
		},

		/** Pre-translated Upload label (overridable via `content.uploadLabel`). */
		uploadLabel() {
			return this.content.uploadLabel || t('nextcloud-vue', 'Upload')
		},

		/**
		 * Declared bulk actions mapped onto the same `{label, icon, destructive,
		 * handler}` shape `mappedRowActions` uses, so CnRowActions and the bulk
		 * bar render identically — the only difference is what `handler` does:
		 * a row action dispatches with one row, a bulk action with the whole
		 * selection.
		 *
		 * @return {Array<object>}
		 */
		mappedBulkActions() {
			const declared = Array.isArray(this.content.bulkActions) ? this.content.bulkActions : []
			return declared
				.filter((a) => a && typeof a === 'object')
				.map((action) => ({
					label: action.label,
					icon: action.icon,
					destructive: action.destructive === true,
					handler: () => this.runBulkAction(action),
				}))
		},

		/**
		 * The currently selected row objects, resolved from `rows` (not just
		 * the visible/faceted slice) so a selection made before a facet filter
		 * narrows the view is not silently dropped from a bulk action.
		 *
		 * @return {Array<object>}
		 */
		selectedRows() {
			return this.rows.filter((row) => this.selectedIds.includes(row.id))
		},

		/**
		 * Distinct values of `content.facet.field` across the currently loaded
		 * rows, flattening an array-valued field (the "keywords across the
		 * dossier" shape this seam was measured against). Sorted for a stable
		 * chip order run to run.
		 *
		 * @return {Array<string>}
		 */
		facetOptions() {
			const facet = this.content.facet
			if (!facet || !facet.field) {
				return []
			}
			const values = new Set()
			for (const row of this.visibleRows) {
				const raw = objectFieldValue(row, facet.field)
				const list = Array.isArray(raw) ? raw : (raw !== undefined && raw !== null && raw !== '' ? [raw] : [])
				for (const v of list) {
					if (v !== undefined && v !== null && v !== '') {
						values.add(v)
					}
				}
			}
			return Array.from(values).sort()
		},

		/** Pre-translated facet label (`content.facet.label`, falls back to a generic "Filter"). */
		facetLabel() {
			const facet = this.content.facet
			return (facet && facet.label) || t('nextcloud-vue', 'Filter')
		},

		/**
		 * Rows narrowed by the selected facet values. A row matches when at
		 * least one of its (possibly array) values at `facet.field` is among
		 * `facetSelected` — no selection means no narrowing at all.
		 *
		 * @return {Array<object>}
		 */
		facetedRows() {
			const facet = this.content.facet
			const chip = this.filterChipCondition
			const rows = chip ? this.visibleRows.filter((row) => evaluateVisibleWhenLocal(chip, row)) : this.visibleRows
			if (!facet || !facet.field || this.facetSelected.length === 0) {
				return rows
			}
			return rows.filter((row) => {
				const raw = objectFieldValue(row, facet.field)
				const list = Array.isArray(raw) ? raw : (raw !== undefined && raw !== null ? [raw] : [])
				return list.some((v) => this.facetSelected.includes(v))
			})
		},

		/**
		 * Whether the fetch returned rows but the active facet selection
		 * matches none of them — the "clear filter" empty state, distinct
		 * from "there are no items at all".
		 *
		 * @return {boolean}
		 */
		showNoFacetMatchState() {
			const narrowed = this.facetSelected.length > 0 || this.filterChipCondition !== null
			return !this.loading && this.rows.length > 0 && narrowed && this.facetedRows.length === 0
		},

		/**
		 * The declared `content.filterChips` entries that carry an id, a label
		 * and a condition.
		 *
		 * @return {Array<object>}
		 */
		filterChipEntries() {
			const declared = this.content.filterChips
			const chips = declared && Array.isArray(declared.chips) ? declared.chips : []
			return chips.filter((chip) => chip && typeof chip.id === 'string' && chip.id !== '' && typeof chip.label === 'string' && chip.when && typeof chip.when === 'object')
		},

		/**
		 * The chip row: All first, then every declared chip, each with the
		 * number of loaded rows it holds for. Empty without chips or rows.
		 *
		 * @return {Array<{id: string, label: string, count: number}>}
		 * @spec openspec/specs/object-list-widget/spec.md#requirement-a-list-can-offer-filter-chips-with-counts
		 */
		filterChipOptions() {
			if (this.filterChipEntries.length === 0 || this.visibleRows.length === 0) {
				return []
			}
			const fn = typeof this.cnTranslate === 'function' ? this.cnTranslate : (k) => k
			const allLabel = this.content.filterChips.allLabel
			return [
				{ id: '', label: allLabel ? fn(allLabel) : t('nextcloud-vue', 'All'), count: this.visibleRows.length },
				...this.filterChipEntries.map((chip) => ({
					id: chip.id,
					label: fn(chip.label),
					count: this.visibleRows.filter((row) => evaluateVisibleWhenLocal(chip.when, row)).length,
				})),
			]
		},

		/** Accessible name of the chip row (`content.filterChips.label`, else "Filter"). */
		filterChipsLabel() {
			const fn = typeof this.cnTranslate === 'function' ? this.cnTranslate : (k) => k
			const label = this.content.filterChips && this.content.filterChips.label
			return label ? fn(label) : t('nextcloud-vue', 'Filter')
		},

		/**
		 * The condition of the picked chip, or null on All (or when the picked
		 * chip is no longer declared).
		 *
		 * @return {object|null}
		 */
		filterChipCondition() {
			if (this.filterChipSelected === '') {
				return null
			}
			const chip = this.filterChipEntries.find((entry) => entry.id === this.filterChipSelected)
			return chip ? chip.when : null
		},

		/** Whether `content.groupBy` is declared, so the template picks the grouped render path. */
		isGrouped() {
			return typeof this.content.groupBy === 'string' && this.content.groupBy !== ''
		},

		/**
		 * `content.groupLabelResolve` (`{register, schema, labelField?}`), or
		 * null. When set, the group heading resolves `group.key` through the
		 * shared object store instead of reading a plain field off the row —
		 * for a `groupBy` whose human label lives a hop further than `extend`
		 * inlined (a reference's own reference, e.g. grouping documents by
		 * type when only the document itself, not its type, was extended).
		 *
		 * @return {{register: string, schema: string, labelField?: string}|null}
		 */
		groupLabelResolveConfig() {
			const cfg = this.content.groupLabelResolve
			return (cfg && typeof cfg === 'object' && cfg.register && cfg.schema) ? cfg : null
		},

		/**
		 * The faceted rows bucketed by `content.groupBy`, one entry per
		 * distinct value: the keys `content.groupOrder` lists first, in that
		 * order, then the others in first-seen order (matching how the rows
		 * already arrived — server-sorted). A `$ref` group key that resolves to an
		 * object (an `extend`-inlined reference) groups by its `id`, so
		 * `groupBy: 'informatieobjecttype'` groups the actual referenced
		 * objects rather than one group per string-ified object.
		 *
		 * @return {Array<{key: string, label: string, rows: Array<object>}>}
		 */
		groupedRows() {
			if (!this.isGrouped) {
				return []
			}
			const field = this.content.groupBy
			const labelField = this.content.groupLabel || field
			const order = []
			const byKey = new Map()
			for (const row of this.facetedRows) {
				const rawKey = objectFieldValue(row, field)
				const key = (rawKey && typeof rawKey === 'object')
					? (rawKey.id || JSON.stringify(rawKey))
					: String(rawKey ?? '')
				if (!byKey.has(key)) {
					const rawLabel = objectFieldValue(row, labelField)
					const label = (rawLabel && typeof rawLabel === 'object')
						? (rawLabel.title || rawLabel.name || key)
						: (rawLabel || key || t('nextcloud-vue', 'Ungrouped'))
					byKey.set(key, { key, label, rows: [] })
					order.push(key)
				}
				byKey.get(key).rows.push(row)
			}
			const first = Array.isArray(this.content.groupOrder) ? this.content.groupOrder.map(String) : []
			const rank = (key) => (first.includes(key) ? first.indexOf(key) : first.length)
			return order
				.map((key, index) => ({ key, index }))
				.sort((a, b) => rank(a.key) - rank(b.key) || a.index - b.index)
				.map(({ key }) => byKey.get(key))
		},

		/**
		 * Whether a column-head filter (`content.filterable`) is active.
		 *
		 * @return {boolean}
		 */
		hasHeaderFilters() {
			return Object.keys(this.headerFilters || {}).length > 0
		},

		/** Empty-state text (overridable via `content.emptyText`). */
		emptyText() {
			return this.content.emptyText || t('nextcloud-vue', 'No items')
		},

		/**
		 * The empty-state text run through the host translate function. Used
		 * only by this component's OWN empty state — the raw `emptyText`
		 * still goes to CnDataTable, which translates at its own render
		 * boundary, so the string is never translated twice.
		 *
		 * @return {string}
		 */
		resolvedEmptyText() {
			const fn = typeof this.cnTranslate === 'function' ? this.cnTranslate : (k) => k
			return this.emptyText ? fn(this.emptyText) : this.emptyText
		},

		/**
		 * `content.footerLinks` (`[{ label, route?, query?, href?, note?, group? }]`)
		 * ready to draw: labels and notes through the host translate, a `route`
		 * with its token-resolved `query` as a router location and its href, an
		 * `href` as given. A link with `group` shows only to that group's
		 * members, and not before the groups are known.
		 *
		 * @spec openspec/specs/object-list/spec.md#requirement-an-object-list-can-end-with-a-row-of-links
		 * @return {Array<{key: string, label: string, note: string, href: string, location: object|null}>}
		 */
		footerLinks() {
			const links = Array.isArray(this.content.footerLinks) ? this.content.footerLinks : []
			const fn = typeof this.cnTranslate === 'function' ? this.cnTranslate : (k) => k
			const out = []
			links.forEach((link, index) => {
				if (!link || typeof link.label !== 'string' || link.label === '') {
					return
				}
				if (typeof link.group === 'string' && link.group !== '' && !(this.footerGroups || []).includes(link.group)) {
					return
				}
				const location = typeof link.route === 'string' && link.route !== ''
					? { name: link.route, query: resolveFilterTokens(link.query || {}, this.tokenCtx) }
					: null
				const href = location ? resolveHref(location, this.$router) : (typeof link.href === 'string' ? link.href : '')
				if (!location && href === '') {
					return
				}
				out.push({
					key: `link-${index}`,
					label: fn(link.label),
					note: typeof link.note === 'string' && link.note !== '' ? fn(link.note) : '',
					href,
					location,
				})
			})
			return out
		},

		/**
		 * `content.footnote` run through the host translate function, or ''.
		 *
		 * @return {string}
		 */
		resolvedFootnote() {
			const note = typeof this.content.footnote === 'string' ? this.content.footnote : ''
			const fn = typeof this.cnTranslate === 'function' ? this.cnTranslate : (k) => k
			return note ? fn(note) : ''
		},

		/**
		 * The rows actually rendered: capped to what fits the host grid cell
		 * (ADR-062 — content adapts to the cell, never a nested scrollbar).
		 * Unconstrained on surfaces without a fixed-height cell (dashboards
		 * measure null and render every fetched row, as before).
		 *
		 * @return {Array<object>}
		 */
		visibleRows() {
			const rows = this.readOnlyRows.length > 0 ? [...this.rows, ...this.readOnlyRows] : this.rows
			return this.fitRows ? rows.slice(0, this.fitRows) : rows
		},

		/**
		 * Rows per page. This is `content.limit` (the fetch cap) — a FIXED
		 * number, deliberately not the measured `fitRows`: a page size derived
		 * from a post-render measurement would change the pagination under the
		 * reader every time the tile resized, and would need a refetch to
		 * settle.
		 *
		 * @return {number}
		 */
		pageSize() {
			if (this.presetRows !== null) {
				return Math.max(this.presetRows.length, 1)
			}
			return Number((this.content || {}).limit) || 25
		},

		/**
		 * Total pages for the resolved filter, from the SERVER's total.
		 *
		 * @return {number}
		 */
		totalPages() {
			return Math.max(Math.ceil((this.total || 0) / this.pageSize), 1)
		},

		/**
		 * Whether the compact pager renders.
		 *
		 * Two conditions, and the second is the load-bearing one. There must
		 * be more than one page (otherwise there is nothing to page), AND the
		 * cell must be able to show a whole page — because `visibleRows` clips
		 * the page to what fits, and a pager over clipped rows would claim to
		 * be showing "1–25 of 137" while five rows are on screen. On a cell
		 * that short the existing fit-to-cell "View all" is the honest answer.
		 *
		 * @return {boolean}
		 */
		showPager() {
			if (this.pagerOff || this.totalPages <= 1) {
				return false
			}
			return this.fitRows === null || this.fitRows >= this.rows.length
		},

		/**
		 * `content.pager: false`: the list shows its first page only, without
		 * the pager or the "+N more" line (a header link leads to the rest).
		 *
		 * @return {boolean}
		 */
		pagerOff() {
			return (this.content || {}).pager === false
		},

		/** Whether the designed empty state is what the widget is showing. */
		showingEmptyState() {
			return !this.waitingForContext && !this.error && !this.loading && this.rows.length === 0 && this.readOnlyRows.length === 0
		},

		/**
		 * How many matching objects are NOT rendered (server total minus the
		 * visible slice). Drives the "View all (N)" footer.
		 *
		 * @return {number}
		 */
		hiddenCount() {
			return Math.max((this.total || this.rows.length) - this.visibleRows.length, 0)
		},

		/** Pre-translated "View all (N)" footer label. */
		viewAllLabel() {
			return t('nextcloud-vue', 'View all ({total})', { total: this.total || this.rows.length })
		},

		/**
		 * The "View all (N)" router location: `viewAllRoute` with its
		 * token-resolved `viewAllQuery`, or null without a route.
		 *
		 * @return {object|null}
		 */
		viewAllLocation() {
			const route = this.content.viewAllRoute
			if (!route) {
				return null
			}
			return { name: route, query: resolveFilterTokens(this.content.viewAllQuery || {}, this.tokenCtx) }
		},

		/**
		 * The href "View all (N)" links to, or '' when there is no router to
		 * resolve it (the footer then renders as a button).
		 *
		 * @return {string}
		 */
		viewAllHref() {
			return resolveHref(this.viewAllLocation, this.$router)
		},

		/**
		 * The see-all link handed to the card's footer: "View all (N)" while rows
		 * are hidden and a `viewAllRoute` is set, else null.
		 *
		 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md#requirement-only-the-menu-sits-in-the-headers-right-corner-the-link-is-in-the-footer
		 * @return {{label: string, route: string, query: object}|null}
		 */
		wrapperFooterLink() {
			const location = this.viewAllLocation
			if (this.hiddenCount <= 0 || !this.content.viewAllRoute || !location) {
				return null
			}
			return { label: this.viewAllLabel, route: location.name, query: location.query }
		},

		/** Pre-translated "+N more" footer label (no viewAllRoute configured). */
		moreLabel() {
			return t('nextcloud-vue', '+{count} more', { count: this.hiddenCount })
		},

		/** Whether the create affordance renders (on by default; `content.allowCreate: false` opts out). */
		allowCreate() {
			const c = this.content || {}
			if (this.listLocked) {
				return false
			}
			if (this.createState.action) {
				return c.allowCreate !== false && this.createState.visible
			}
			return c.allowCreate !== false && Boolean(c.register) && Boolean(c.schema)
		},

		/**
		 * The declared `content.createAction` against the page record: the
		 * action, whether it shows, and the untranslated note when it does not.
		 *
		 * @return {{action: (object|null), visible: boolean, note: string}}
		 */
		createState() {
			return createActionState(this.content, this.objectCtx ? this.objectCtx.object : null)
		},

		/**
		 * Why the create action is withheld, through the host translate, or ''.
		 *
		 * @return {string}
		 */
		createHiddenNote() {
			const fn = typeof this.cnTranslate === 'function' ? this.cnTranslate : (k) => k
			if (this.listLocked) {
				const locked = this.content && this.content.lockedNote
				return typeof locked === 'string' && locked !== '' && this.objectCtx && this.objectCtx.object ? fn(locked) : ''
			}
			const note = this.createState.note
			return note ? fn(note) : ''
		},

		/**
		 * Whether `content.editableWhen` locks the list on this page's record:
		 * no Add, no Edit, Delete or reorder. Locked while the record loads.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/object-list-widget/spec.md#requirement-a-list-can-be-locked-by-the-record-it-sits-on
		 */
		listLocked() {
			const cond = this.content && this.content.editableWhen
			if (!cond || typeof cond !== 'object') {
				return false
			}
			const record = this.objectCtx ? this.objectCtx.object : null
			return !record || typeof record !== 'object' || !evaluateVisibleWhenLocal(cond, record)
		},

		/**
		 * `content.summary` filled in: `{total}` is the number of loaded rows
		 * and every `counts` key the number of loaded rows its condition holds
		 * for. The text goes through the host translate first, so a catalogue
		 * entry keeps its placeholders.
		 *
		 * @return {string}
		 */
		/**
		 * `content.headerSubtitle` filled in (`{total}`, `{count:field=value}`),
		 * or '' without one.
		 *
		 * @return {string}
		 */
		headerSubtitleText() {
			return this.countLine(this.content.headerSubtitle)
		},

		/**
		 * `content.headerNote` filled in like `headerSubtitle`, for beside the
		 * card title ("4 vastgelegd"), or '' without one.
		 *
		 * @return {string}
		 * @spec openspec/specs/object-list-header-note/spec.md#requirement-an-object-list-can-say-its-counts-beside-its-card-title
		 */
		headerNoteText() {
			return this.countLine(this.content.headerNote)
		},

		/**
		 * Whether a loaded row needs the reader's action (`content.attentionWhen`:
		 * a condition, or a list of them, in the row-indicator grammar; any row
		 * meeting any condition counts). Null when the list declares none, so a
		 * card that never asks says nothing.
		 *
		 * @return {boolean|null}
		 * @spec openspec/specs/object-list-widget/spec.md#requirement-a-list-can-say-it-needs-action
		 */
		attentionValue() {
			const declared = this.content.attentionWhen
			const conditions = (Array.isArray(declared) ? declared : [declared]).filter((c) => c && typeof c === 'object')
			if (conditions.length === 0) {
				return null
			}
			const now = new Date()
			return this.rows.some((row) => conditions.some((condition) => indicatorApplies(condition, row, now)))
		},

		/**
		 * The total for the card title (`content.headerCount: true`), or null.
		 *
		 * @return {number|null}
		 * @spec openspec/specs/object-list-header-count/spec.md#requirement-an-object-list-can-report-its-total-beside-its-card-title
		 */
		headerCountValue() {
			if (this.content?.headerCount !== true || this.error) {
				return null
			}
			return Math.max(this.total || 0, this.rows.length)
		},

		resolvedSummary() {
			const summary = this.content.summary
			if (!summary || typeof summary.text !== 'string' || summary.text === '') {
				return ''
			}
			const fn = typeof this.cnTranslate === 'function' ? this.cnTranslate : (k) => k
			const values = { total: this.rows.length }
			const counts = summary.counts && typeof summary.counts === 'object' ? summary.counts : {}
			for (const [key, cond] of Object.entries(counts)) {
				values[key] = this.rows.filter((row) => evaluateVisibleWhenLocal(cond, row)).length
			}
			return fn(summary.text).replace(/\{(\w+)\}/g, (match, key) => (key in values ? String(values[key]) : match))
		},

		/**
		 * NcDialog size for the create dialog (`content.formSize`).
		 *
		 * The widget fetches the WHOLE schema to build this form, so a list
		 * scoped to a handful of columns still opened a create dialog asking
		 * every property the schema declares — at `normal` width, in one
		 * column. A case schema with thirty visible properties is unusable
		 * that way, and every consumer that hit it worked around it by
		 * turning the create button off.
		 */
		formSize() {
			const c = this.content || {}
			return c.formSize || 'normal'
		},

		/**
		 * The create/edit dialog's title (`content.formTitle`): a string for
		 * both, or `{ create, edit }` per mode, as CnIndexPage takes it. The
		 * dialog translates it; '' keeps its own "Create/Edit <schema>".
		 *
		 * @return {string}
		 */
		formTitle() {
			const value = (this.content || {}).formTitle
			if (value && typeof value === 'object') {
				const picked = this.editingRow ? value.edit : value.create
				return typeof picked === 'string' ? picked : ''
			}
			return typeof value === 'string' ? value : ''
		},

		/** How many columns the create dialog flows its fields into (`content.formColumns`). */
		formColumns() {
			const c = this.content || {}
			return c.formColumns === 2 ? 2 : 1
		},

		/** Whitelist of fields the create dialog asks for (`content.formIncludeFields`). Null means all. */
		formIncludeFields() {
			const c = this.content || {}
			return Array.isArray(c.formIncludeFields) ? c.formIncludeFields : null
		},

		/** Fields the create dialog leaves out (`content.formExcludeFields`). */
		formExcludeFields() {
			const c = this.content || {}
			return Array.isArray(c.formExcludeFields) ? c.formExcludeFields : []
		},

		/**
		 * Create-form seed values: the list's scalar filter values (the parent
		 * this list is scoped to, e.g. `{ lead: '<uuid>' }`), limited to keys
		 * the schema declares, so the new row shows its parent already chosen.
		 *
		 * `content.createDefaults` merges over it for values a filter cannot express.
		 *
		 * @spec openspec/specs/schema-utilities/spec.md
		 * @spec openspec/changes/archive/2026-12-05-object-list-create-with-initial-data/tasks.md#task-1
		 * @return {object}
		 */
		createInitialData() {
			const props = (this.createSchema && this.createSchema.properties) || {}
			const out = { ...this.filterSeed }
			// A new row of a reorderable list goes last.
			if (this.reorderField !== '' && this.reorderField in props) {
				out[this.reorderField] = Math.max(this.total, this.rows.length) + 1
			}
			const declared = this.content && this.content.createDefaults
			// Tokens resolve as the filter's do: `@objectId` is the page's object.
			const defaults = declared && typeof declared === 'object' && !Array.isArray(declared) ? resolveFilterTokens(declared, this.tokenCtx) : null
			const extra = this.addActionDefaults ? resolveFilterTokens(this.addActionDefaults, this.tokenCtx) : null
			for (const set of [defaults, extra]) {
				if (!set) {
					continue
				}
				for (const [key, value] of Object.entries(set)) {
					if (key in props && value !== undefined) {
						out[key] = value
					}
				}
			}
			return out
		},

		/**
		 * The totals under the list (`content.totals`: `[{ label, path, format?,
		 * currency?, currencyField?, emphasis? }]`), read from the record the
		 * list sits on: a quote's subtotal, VAT and total under its lines.
		 * `format: "currency"` writes a money amount in the reader's language;
		 * a row without a value is left out. Labels go through the app's
		 * translate, then their `{path}` tokens are filled from the record
		 * ("Btw {vatRate}%").
		 *
		 * @spec openspec/specs/object-list/spec.md#requirement-a-list-can-end-in-the-totals-of-the-record-it-sits-on
		 * @return {Array<{key: string, label: string, value: string, emphasis: boolean}>}
		 */
		totalRows() {
			const rows = Array.isArray(this.content.totals) ? this.content.totals : []
			const record = this.objectCtx ? (this.objectCtx.object || this.objectCtx.objectData || null) : null
			if (rows.length === 0 || !record) {
				return []
			}
			const tr = typeof this.cnTranslate === 'function' ? this.cnTranslate : (key) => key
			return rows
				.filter((row) => row && typeof row.path === 'string' && row.path !== '')
				.map((row, index) => {
					const raw = readPath(record, row.path)
					const value = row.format === 'currency'
						? formatMoney(raw, { currency: row.currency, currencyField: row.currencyField }, record, null)
						: (raw === null || raw === undefined ? '' : String(raw))
					const label = tr(String(row.label || row.path)).replace(/\{([\w.@-]+)\}/g, (match, path) => {
						const filled = readPath(record, path)
						return filled === null || filled === undefined || typeof filled === 'object' ? '' : String(filled)
					})
					return { key: `${index}-${row.path}`, label, value, emphasis: row.emphasis === true }
				})
				.filter((row) => row.value !== '')
		},

		/**
		 * Whether the Add buttons are the board's tonal pill
		 * (`content.addVariant: "tonal"`, board PqLead "Product toevoegen")
		 * instead of the wide tertiary button.
		 *
		 * @spec openspec/specs/board-tonal-card-actions/spec.md#requirement-an-object-list-add-can-be-the-tonal-pill
		 * @return {boolean}
		 */
		addTonal() {
			return this.content?.addVariant === 'tonal'
		},

		/**
		 * Whether the Add sits in the card's title row (`content.addPlacement:
		 * "header"`) instead of below the rows.
		 *
		 * @spec openspec/specs/object-list/spec.md#requirement-a-list-can-put-its-add-in-the-title-row
		 * @return {boolean}
		 */
		addInHeader() {
			return this.content?.addPlacement === 'header'
		},

		/**
		 * Whether the Add sits in the card's ⋯ menu (`content.addPlacement:
		 * "menu"`) instead of as a button. Only inside a card that takes menu
		 * actions; elsewhere the Add stays below the rows.
		 *
		 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md
		 * @return {boolean}
		 */
		addInMenu() {
			return this.content?.addPlacement === 'menu' && typeof this.cnWidgetMenuActions === 'function'
		},

		/**
		 * The Add handed to the card's ⋯ menu, or null.
		 *
		 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md
		 * @return {Array<object>|null}
		 */
		menuAddActions() {
			if (!this.addInMenu || !this.allowCreate || this.waitingForContext) {
				return null
			}
			return [{
				key: 'add',
				label: this.addLabel,
				icon: typeof this.content.addIcon === 'string' && this.content.addIcon !== '' ? this.content.addIcon : 'Plus',
				run: () => this.openCreate(),
			}]
		},

		/**
		 * The title-row Add reported to the card, or null: an outlined button
		 * with `content.addIcon` (default Plus).
		 *
		 * @spec openspec/specs/object-list/spec.md#requirement-a-list-can-put-its-add-in-the-title-row
		 * @return {object|null}
		 */
		headerAddAction() {
			if (!this.addInHeader || !this.allowCreate || this.waitingForContext) {
				return null
			}
			return {
				label: this.addLabel,
				icon: typeof this.content.addIcon === 'string' && this.content.addIcon !== '' ? this.content.addIcon : 'Plus',
				add: true,
				variant: 'secondary',
				run: () => this.openCreate(),
			}
		},

		/**
		 * The extra adds (`content.addActions`: `[{ label, icon?, createDefaults? }]`),
		 * each opening this list's create form with its own defaults over the
		 * list's (board PqOfferte "Eigen regel toevoegen"). Labels go through the
		 * app's translate. Empty without create, or while a declared
		 * `createAction` replaces the form.
		 *
		 * @spec openspec/specs/object-list/spec.md#requirement-a-list-can-offer-more-than-one-add
		 * @return {Array<{label: string, icon: string, createDefaults: object|null}>}
		 */
		addActions() {
			return listAddActions(this.content, this.allowCreate && !this.createState.action, this.cnTranslate)
		},

		/**
		 * The scalar, schema-declared values of the resolved filter: the parent
		 * this list is scoped to. Operator keys (`deadline[lt]`), keys the schema
		 * does not declare and unresolved `@`-tokens are dropped.
		 *
		 * @return {object}
		 */
		filterSeed() {
			const props = (this.createSchema && this.createSchema.properties) || {}
			const out = {}
			for (const [key, value] of Object.entries(this.resolvedFilter || {})) {
				if (!(key in props) || value === null || value === undefined || value === '' || typeof value === 'object') {
					continue
				}
				if (typeof value === 'string' && value.charAt(0) === '@') {
					continue
				}
				out[key] = value
			}
			return out
		},

		/**
		 * The parent keys seeded from the filter are locked (read-only with
		 * their label): a row added to this list belongs to the record the list
		 * is scoped to. `content.lockFilterFields: false` leaves them editable.
		 * `createDefaults` values are never locked.
		 *
		 * @return {string[]}
		 */
		createLockedFields() {
			if (this.content && this.content.lockFilterFields === false) {
				return []
			}
			return Object.keys(this.filterSeed)
		},

		/** Per-field overrides for the create dialog (`content.formFieldOverrides`). */
		formFieldOverrides() {
			const c = this.content || {}
			return (c.formFieldOverrides && typeof c.formFieldOverrides === 'object') ? c.formFieldOverrides : {}
		},

		/**
		 * The Add label: `content.addLabel` through the app's translate
		 * function, else the library's "Add".
		 *
		 * @spec openspec/specs/object-list-add-label/spec.md
		 * @return {string}
		 */
		addLabel() {
			// `content.addLabel` is manifest copy in the APP's catalogue, so it
			// goes through the host translate function like `emptyText` and
			// `prompt`. It used to print raw, so a Dutch user read the English
			// manifest string. A label an app already translated has no key
			// of its own in the catalogue and comes back unchanged.
			const action = this.createState.action
			if (action && typeof action.label === 'string' && action.label !== '') {
				const fn = typeof this.cnTranslate === 'function' ? this.cnTranslate : (k) => k
				return fn(action.label)
			}
			if (this.content.addLabel) {
				const fn = typeof this.cnTranslate === 'function' ? this.cnTranslate : (k) => k
				return fn(this.content.addLabel)
			}
			return t('nextcloud-vue', 'Add')
		},

		/** Stable signature of the query so the watcher only refetches on real change. */
		sourceKey() {
			const c = this.content || {}
			return JSON.stringify({
				register: c.register || '',
				schema: c.schema || '',
				// The RESOLVED filter (workspace + object tokens applied) so the
				// watcher refetches when page-level state a token reads changes.
				filter: this.resolvedFilter,
				// `localSort`, not `c.sort` — an interactive header click
				// (`content.sortable`) overrides the manifest default without
				// touching the prop, and the fetch must follow that override.
				sort: this.localSort || {},
				headerFilters: this.headerFilters,
				limit: c.limit || 25,
				objectId: this.objectCtx ? this.objectCtx.objectId : null,
				// An endpoint list (`content.endpointSource`, no register/schema)
				// reads page state through its url and params (`@page.portal`):
				// the RESOLVED request is part of the query, so choosing another
				// page filter value refetches the rows. Without it only the
				// OpenRegister keys above changed the key, and the table kept the
				// first answer (portaliq PtAvailability, live 1 Dec 2026).
				endpoint: this.endpointRequestKey,
			})
		},

		/**
		 * The resolved url and params of `content.endpointSource` when the list
		 * reads its rows from an app endpoint, else null.
		 *
		 * @return {{url: string, params: object}|null}
		 * @spec openspec/specs/object-list-widget/spec.md
		 */
		endpointRequestKey() {
			const c = this.content || {}
			const source = c.endpointSource
			if ((c.register && c.schema) || !source || typeof source.url !== 'string' || source.url === '') {
				return null
			}
			const request = resolveEndpointRequest({ url: source.url, method: source.method, params: source.params || {} }, this.tokenCtx)
			return { url: request.url, params: request.params }
		},
	},

	watch: {
		/** Hand the menu Add to the card's ⋯ menu whenever it changes. */
		menuAddActions: {
			immediate: true,
			handler(list) {
				if (typeof this.cnWidgetMenuActions === 'function') {
					this.cnWidgetMenuActions(list)
				}
			},
		},

		/** Hand the see-all link to the card's footer whenever it changes. */
		wrapperFooterLink: {
			immediate: true,
			handler(link) {
				if (typeof this.cnWidgetFooterLink === 'function') {
					this.cnWidgetFooterLink(link)
				}
			},
		},

		/** The shown rows or the counting columns changed: count the rows again. */
		rowCountRequest: {
			handler() {
				this.loadRowCounts()
			},

			immediate: true,
		},

		rows() {
			this.loadRefLooks()
		},

		presetRows(next) {
			if (next !== null) {
				this.rows = [...next]
				this.total = this.rows.length
			}
		},

		facetedRows: {
			immediate: true,
			handler() {
				this.publishSelectionRows()
			},
		},

		/** The counts under the card title follow the rows (`content.headerSubtitle`). */
		headerSubtitleText() {
			this.emitHeader()
		},

		/** The title-row Add comes and goes with create rights (`content.addPlacement`). */
		headerAddAction: {
			immediate: true,
			handler() {
				this.emitHeader()
			},
		},

		/** The counts beside the card title follow the rows (`content.headerNote`). */
		headerNoteText() {
			this.emitHeader()
		},

		/** The total after the card title follows the rows (`content.headerCount`). */
		headerCountValue() {
			this.emitHeader()
		},

		/** Whether the card needs action follows the rows (`content.attentionWhen`). */
		attentionValue() {
			this.emitHeader()
		},

		sourceKey() {
			// The query changed, so page 3 of the OLD result set means nothing
			// against the new one — and an out-of-range `_page` returns an empty
			// list, which would read as "no matches" rather than "wrong page".
			this.page = 1
			this.fetchRows()
		},

		// The create-dialog schema is cached per instance, and an instance can
		// be retargeted (CnRelatedCollections keys its children by index, so a
		// reordered entry reuses the component). A schema resolved for the OLD
		// register is exactly the wrong-app schema the register scoping above
		// exists to prevent — drop it so the next open resolves it again.
		//
		// The headings read the same cache, and unlike the dialog they have no
		// later moment that reloads it: without the second call a retargeted
		// widget goes back to printing `customerName` at the user until
		// somebody happens to open Add.
		'content.register': function() {
			this.forgetCreateSchema()
			this.loadHeadingsIfNeeded()
		},

		'content.schema': function() {
			this.forgetCreateSchema()
			this.loadHeadingsIfNeeded()
		},
	},

	mounted() {
		if (this.presetRows !== null) {
			// A nested list: its owner reads the rows and keeps them current.
			this.rows = [...this.presetRows]
			this.total = this.rows.length
			this.loadHeadingsIfNeeded()
			return
		}
		this.fetchRows()
		this.loadHeadingsIfNeeded()
		this.offerExport()
		this.loadFooterGroups()
		// A table wider than the widget fits its columns to the width instead of
		// scrolling sideways (no inner scrollbars).
		if (typeof ResizeObserver !== 'undefined') {
			this._widthObserver = new ResizeObserver(() => this.measureWidthFit())
			this._widthObserver.observe(this.$el)
		}
		// Re-read on a page-level refresh. This list fetches its own rows from
		// OpenRegister and subscribed to nothing, so after a write elsewhere on
		// the page it went on rendering the result set it fetched on mount —
		// values the backend had already changed. The endpoint-bound widgets
		// have answered this channel since Wave 2 (useEndpointSource); the
		// store-backed ones did not.
		//
		// Guarded on `loading`: the channel is a broadcast, and a page whose
		// action fires it more than once (or a dialog that emits alongside the
		// page's own Refresh) must not turn one write into a queue of
		// overlapping reads for one list.
		this._onPageRefresh = (payload) => {
			if (this.loading) {
				return
			}
			const done = this.fetchRows()
			payload?.waitUntil?.(done)
		}
		subscribe(PAGE_REFRESH_CHANNEL, this._onPageRefresh)
		// Follow writes to this list's own register and schema made by another
		// widget on the page (a task ticked in one list leaves every other list
		// of tasks). Its own writes it already shows, so it skips those.
		this._onObjectsChanged = (event) => this.onObjectsChanged(event)
		if (typeof window !== 'undefined') {
			window.addEventListener(OBJECTS_CHANGED_EVENT, this._onObjectsChanged)
		}
		// Observe the host grid cell so the visible row count re-fits on
		// resize/layout changes. Only detail-grid cells constrain height;
		// on dashboards the closest() lookup misses and fitRows stays null.
		const cell = this.$el.closest && this.$el.closest('.grid-stack-item-content')
		if (cell && typeof ResizeObserver !== 'undefined') {
			this._fitObserver = new ResizeObserver(() => this.measureFit())
			this._fitObserver.observe(cell)
		}
		this.$nextTick(() => this.measureFit())
	},

	beforeUnmount() {
		if (typeof this.cnWidgetFooterLink === 'function') {
			this.cnWidgetFooterLink(null)
		}
		if (typeof this.cnWidgetMenuActions === 'function') {
			this.cnWidgetMenuActions(null)
		}
		clearTimeout(this._unavailableRetry)
		if (this._onPageRefresh) {
			unsubscribe(PAGE_REFRESH_CHANNEL, this._onPageRefresh)
			this._onPageRefresh = null
		}
		if (this._onObjectsChanged && typeof window !== 'undefined') {
			window.removeEventListener(OBJECTS_CHANGED_EVENT, this._onObjectsChanged)
			this._onObjectsChanged = null
		}
		if (this._fitObserver) {
			this._fitObserver.disconnect()
		}
		if (this._widthObserver) {
			this._widthObserver.disconnect()
		}
	},

	methods: {
		/**
		 * One row's count for a `countFrom` column: a number, null when it could
		 * not be read, undefined while unread.
		 *
		 * @param {object} col The column.
		 * @param {object} row The row.
		 * @return {number|null|undefined} The count.
		 */
		rowCountOf(col, row) {
			return this.rowCounts[`${col.key}|${rowIdOf(row)}`]
		},

		/**
		 * Count every `countFrom` column for the shown rows, as one batch.
		 *
		 * @return {Promise<void>}
		 */
		async loadRowCounts() {
			const columns = this.rowCountColumns
			if (columns.length === 0) {
				return
			}
			const keys = []
			const lists = []
			for (const row of this.facetedRows) {
				for (const col of columns) {
					const key = `${col.key}|${rowIdOf(row)}`
					const filter = fillCountTokens(col.countFrom.filter, row)
					if (filter === null || key in this.rowCounts || keys.includes(key)) {
						continue
					}
					keys.push(key)
					lists.push({ register: col.countFrom.register, schema: col.countFrom.schema, filter })
				}
			}
			if (lists.length === 0) {
				return
			}
			let totals = []
			try {
				totals = await fetchListTotals(lists)
			} catch {
				totals = []
			}
			const next = { ...this.rowCounts }
			keys.forEach((key, i) => {
				next[key] = typeof totals[i] === 'number' ? totals[i] : null
			})
			this.rowCounts = next
		},

		/**
		 * Read the colour and icon names the `refLookSpecs` columns need for
		 * the ids in the rows, one batch per column. A failed read leaves the
		 * badge as declared.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/object-list-badge-tone-from-record/spec.md
		 */
		async loadRefLooks() {
			if (this.refLookSpecs.length === 0) {
				return
			}
			if (!this._refLookResolver) {
				this._refLookResolver = createRefLabelResolver(() => {
					try {
						return useObjectStore()
					} catch {
						return null
					}
				})
			}
			const read = (spec, ids, name) => (name
				? this._refLookResolver.resolve(spec.register, spec.schema, ids, name, { strict: true }).catch(() => ({}))
				: Promise.resolve({}))
			await Promise.all(this.refLookSpecs.map(async (spec) => {
				const known = this.refLooks[spec.key] || {}
				const ids = [...new Set(this.rows
					.map((row) => objectFieldValue(row, spec.key))
					.filter((id) => typeof id === 'string' && id !== '' && !Object.hasOwn(known, id)))]
				if (ids.length === 0) {
					return
				}
				const [colors, icons] = await Promise.all([read(spec, ids, spec.colorField), read(spec, ids, spec.iconField)])
				const found = {}
				ids.forEach((id) => {
					found[id] = { color: (colors && colors[id]) || null, icon: (icons && icons[id]) || null }
				})
				this.refLooks = { ...this.refLooks, [spec.key]: { ...(this.refLooks[spec.key] || {}), ...found } }
			}))
		},

		/**
		 * Offer `content.export` as a button in the card's header: the list as
		 * it is filtered here, through OpenRegister's export (which applies its
		 * own read rights to every row). `group` keeps the button to the members
		 * of one Nextcloud group, a role such as AI oversight; it hides the
		 * button, and the export endpoint still decides what anyone may read.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/object-list-widget/spec.md#requirement-a-list-can-offer-its-rows-as-an-export
		 */
		/**
		 * The content of one row's child list: the declared `children` with
		 * its `@row` tokens resolved against the row and the parent's
		 * register when it names none.
		 *
		 * @param {object} row The parent row.
		 * @return {object}
		 * @spec openspec/specs/object-list-widget/spec.md#requirement-a-list-can-show-each-rows-child-records-under-it
		 */
		childContentFor(row) {
			const children = this.childrenConfig || {}
			return {
				...children,
				register: children.register || (this.content || {}).register,
				filter: resolveRowFilter(children.filter, row),
			}
		},

		/**
		 * The child rows of one row, as last read.
		 *
		 * @param {object} row The parent row.
		 * @return {Array<object>}
		 */
		childRowsFor(row) {
			const link = this.childLink
			if (!link) {
				return []
			}
			const value = resolveRowFilter({ v: `@row.${link.field}` }, row).v
			return this.childRows[String(value)] || []
		},

		/**
		 * Read the children of every loaded row in one query (`<link>[]=` the
		 * row values, page by page) and file them under their row.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/object-list-widget/spec.md#requirement-a-list-can-show-each-rows-child-records-under-it
		 */
		/**
		 * Read the rows `content.readOnlyRows` adds after the list's own:
		 * `{ url, responsePath?, where? }`, an app endpoint (tokens such as
		 * `@objectId` in the url), narrowed by `where` (`{ field: value }` or
		 * `{ field: [values] }`). Each row is tagged `_readOnly`. A read that
		 * fails adds nothing.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/object-list-widget/spec.md#requirement-a-list-can-add-read-only-rows-from-an-endpoint
		 */
		async fetchReadOnlyRows() {
			const config = this.content && this.content.readOnlyRows
			if (!config || typeof config !== 'object' || typeof config.url !== 'string' || config.url === '') {
				this.readOnlyRows = []
				return
			}
			let data = null
			try {
				data = await fetchEndpointSource({ url: config.url, responsePath: config.responsePath || '' }, this.tokenCtx)
			} catch (e) {
				// eslint-disable-next-line no-console
				console.warn('[CnObjectListWidget] failed to load the read-only rows:', e)
			}
			const where = config.where && typeof config.where === 'object' ? Object.entries(config.where) : []
			const matches = (row) => where.every(([field, want]) => {
				const value = readPath(row, field)
				return Array.isArray(want) ? want.map(String).includes(String(value)) : String(value) === String(want)
			})
			this.readOnlyRows = (Array.isArray(data) ? data : [])
				.filter((row) => row && typeof row === 'object' && matches(row))
				.map((row) => ({ ...row, _readOnly: true }))
		},

		async fetchChildren() {
			const children = this.childrenConfig
			const link = this.childLink
			if (!children || !link) {
				this.childRows = {}
				return
			}
			const values = [...new Set(this.rows
				.map((row) => resolveRowFilter({ v: `@row.${link.field}` }, row).v)
				.filter((v) => v !== undefined && v !== null && v !== '')
				.map(String))]
			if (values.length === 0) {
				this.childRows = {}
				return
			}
			const register = children.register || (this.content || {}).register
			const params = { [link.key]: values, _lang: requestLanguage() }
			for (const [k, v] of Object.entries(resolveFilterTokens(children.filter || {}, this.tokenCtx))) {
				if (k !== link.key && rowTokenField(v) === '' && v !== '' && v !== null && v !== undefined && typeof v !== 'object') {
					params[k] = v
				}
			}
			const order = children.reorder && children.reorder.field
			if (typeof order === 'string' && order !== '') {
				params[`_order[${order}]`] = 'asc'
			} else if (children.sort && children.sort.field) {
				params[`_order[${children.sort.field}]`] = children.sort.dir === 'desc' ? 'desc' : 'asc'
			}
			if (Array.isArray(children.extend) && children.extend.length > 0) {
				params._extend = children.extend.filter((e) => typeof e === 'string' && e !== '')
			}
			const limit = Number(children.limit) || 500
			try {
				const [{ default: axios }, { generateUrl }] = await Promise.all([import('@nextcloud/axios'), import('@nextcloud/router')])
				const url = generateUrl('/apps/openregister/api/objects/{register}/{schema}', { register, schema: children.schema })
				const grouped = {}
				for (let page = 1; ; page++) {
					const res = await axios.get(url, { params: { ...params, _limit: limit, _page: page } })
					const results = (res && res.data && res.data.results) || []
					for (const child of results) {
						const key = String(objectFieldValue(child, link.key))
						if (values.includes(key)) {
							(grouped[key] = grouped[key] || []).push(child)
						}
					}
					const total = res && res.data && typeof res.data.total === 'number' ? res.data.total : results.length
					if (results.length < limit || page * limit >= total) {
						break
					}
				}
				this.childRows = grouped
			} catch (e) {
				// eslint-disable-next-line no-console
				console.warn('[CnObjectListWidget] failed to load child rows:', e)
				this.childRows = {}
			}
		},

		/**
		 * The export URL for this list as it is filtered here.
		 *
		 * @param {'csv'|'excel'} format The export format.
		 * @return {string} The URL.
		 */
		exportUrl(format) {
			return buildExportUrl(this.content.register, this.content.schema, this.resolvedFilter, format)
		},

		/**
		 * The download URL of an `export` that names an app endpoint: its
		 * `url` and `params` resolved against the record, '' while a required
		 * token is unresolved.
		 *
		 * @param {{url: string, params?: object}} config The export config.
		 * @return {string} The URL under the Nextcloud base, or ''.
		 * @spec openspec/specs/object-list-widget/spec.md
		 */
		endpointExportUrl(config) {
			const request = resolveEndpointRequest({ url: config.url, params: config.params || {} }, this.tokenCtx)
			if (request.blocked) {
				return ''
			}
			const base = /^https?:\/\//i.test(request.url) ? request.url : generateUrl(request.url)
			const query = new URLSearchParams(Object.entries(request.params).map(([key, value]) => [key, String(value)])).toString()
			return query === '' ? base : `${base}${base.includes('?') ? '&' : '?'}${query}`
		},

		/**
		 * Read the rows from `content.endpointSource`: rows at its
		 * `responsePath` (default `results`), the count at `total`.
		 *
		 * @param {{url: string, params?: object, responsePath?: string}} source The endpoint.
		 * @return {Promise<void>}
		 * @spec openspec/specs/object-list-widget/spec.md
		 */
		async fetchEndpointRows(source) {
			this.loading = true
			this.error = ''
			try {
				const body = await fetchEndpointSource({ url: source.url, method: source.method, params: source.params || {} }, this.tokenCtx)
				const rows = getByPath(body, typeof source.responsePath === 'string' && source.responsePath !== '' ? source.responsePath : 'results')
				this.rows = Array.isArray(rows) ? rows : []
				this.total = body && typeof body.total === 'number' ? body.total : this.rows.length
				this.$nextTick(() => {
					this.measureFit()
					this.measureWidthFit()
				})
			} catch (e) {
				// eslint-disable-next-line no-console
				console.warn('[CnObjectListWidget] failed to load the endpoint rows:', e)
				this.error = endpointErrorMessage(e)
				this.rows = []
				this.total = 0
			} finally {
				this.loading = false
			}
		},

		async offerExport() {
			const config = this.content && this.content.export
			const endpointUrl = config && typeof config.url === 'string' && config.url !== '' ? this.endpointExportUrl(config) : ''
			if (!config || typeof config !== 'object' || (!endpointUrl && (!this.content.register || !this.content.schema))) {
				return
			}
			if (typeof config.group === 'string' && config.group !== '') {
				const groups = await getCurrentUserGroups().catch(() => [])
				if (!groups.includes(config.group)) {
					return
				}
			}
			const format = config.format === 'excel' ? 'excel' : 'csv'
			const label = typeof config.label === 'string' && config.label !== '' ? (typeof this.cnTranslate === 'function' ? this.cnTranslate(config.label) : config.label) : t('nextcloud-vue', 'Download')
			/**
			 * @event header The card header's Download action for the list as
			 * filtered here (`content.export`), handed to the host card.
			 * @type {{action: {label: string, icon: string, run: Function}}}
			 */
			this.headerAction = {
				label,
				icon: 'Download',
				run: () => window.location.assign(endpointUrl || this.exportUrl(format)),
			}
			this.emitHeader()
		},

		/**
		 * A counts template (`{total}`, `{count:<field>=<value>}`) translated and
		 * filled from the rows, or '' without one.
		 *
		 * @param {unknown} text The template.
		 * @return {string}
		 */
		countLine(text) {
			if (typeof text !== 'string' || text === '') {
				return ''
			}
			const fn = typeof this.cnTranslate === 'function' ? this.cnTranslate : (k) => k
			return fillCountLabel(fn(text), this.total || this.rows.length, this.rows)
		},

		/**
		 * Tell the card around this list what its header shows: the Download
		 * action (`content.export`), the counts line under the title
		 * (`content.headerSubtitle`) and the note beside it
		 * (`content.headerNote`). Nothing when the list has none of them.
		 *
		 * @spec openspec/specs/widget-header-subtitle-counts/spec.md#requirement-a-list-can-say-its-counts-under-its-card-title
		 */
		emitHeader() {
			const subtitle = this.headerSubtitleText
			const note = this.headerNoteText
			// A line shown before is cleared with an empty one, so the card does
			// not keep a stale count; a list that never had one stays silent.
			const add = this.headerAddAction
			const count = this.headerCountValue
			const attention = this.attentionValue
			if (!this.headerAction && !add && subtitle === '' && note === '' && count === null && attention === null && !this.headerSubtitleShown) {
				return
			}
			this.headerSubtitleShown = subtitle !== '' || note !== '' || add !== null || count !== null || attention !== null
			/**
			 * @event header The card header's parts: the Download action for the
			 * list as filtered here (`content.export`) and the counts line under
			 * the title (`content.headerSubtitle`) and, with `content.headerCount`,
			 * the total drawn after the title, and with `content.attentionWhen`
			 * whether a row needs the reader's action (`attention`).
			 * @type {{action?: {label: string, icon: string, run: Function}, subtitle: string, note: string, count?: number, attention?: boolean}}
			 */
			this.$emit('header', {
				...(this.headerAction ? { action: this.headerAction } : {}),
				...(add ? { actions: [add] } : {}),
				...(count !== null ? { count } : {}),
				...(attention !== null ? { attention } : {}),
				subtitle,
				note,
			})
		},

		/**
		 * Move a row one place up or down (the row actions).
		 *
		 * @param {object} row The row.
		 * @param {number} delta -1 for up, 1 for down.
		 * @return {Promise<void>}
		 * @spec openspec/specs/object-list-widget/spec.md#requirement-a-list-can-be-reordered-by-its-order-field
		 */
		moveRowBy(row, delta) {
			const from = this.rows.findIndex((r) => rowIdOf(r) === rowIdOf(row))
			return this.reorderTo(from, from + delta)
		},

		/**
		 * A row dragged to another place in the table.
		 *
		 * @param {{from: number, to: number}} move The old and new index.
		 * @return {Promise<void>}
		 */
		onRowMove({ from, to } = {}) {
			return this.reorderTo(from, to)
		},

		/**
		 * Put the row at `from` at `to`, renumber the rows from this page's
		 * first place, and write the order field on the rows whose number
		 * changed, as a PATCH of that field only. A refusal is read out and the
		 * list is read again.
		 *
		 * @param {number} from The index moved from.
		 * @param {number} to The index moved to.
		 * @return {Promise<void>}
		 * @spec openspec/specs/object-list-widget/spec.md#requirement-a-list-can-be-reordered-by-its-order-field
		 */
		async reorderTo(from, to) {
			const field = this.reorderField
			if (field === '' || from < 0 || to < 0 || from >= this.rows.length || to >= this.rows.length || from === to) {
				return
			}
			const moved = this.rows[from]
			const { rows, changes } = renumberRows(moveIndex(this.rows, from, to), field, (this.page - 1) * this.pageSize + 1)
			this.rows = rows
			const c = this.content || {}
			try {
				const [{ default: axios }, { generateUrl }] = await Promise.all([import('@nextcloud/axios'), import('@nextcloud/router')])
				for (const change of changes) {
					await axios.patch(
						generateUrl('/apps/openregister/api/objects/{register}/{schema}/{id}', { register: c.register, schema: c.schema, id: change.id }),
						{ [field]: change.value },
					)
				}
				this.reorderStatus = t('nextcloud-vue', '{name} moved to place {place} of {total}', {
					name: objectDisplayName(moved || {}) || t('nextcloud-vue', 'Row'),
					place: (this.page - 1) * this.pageSize + to + 1,
					total: Math.max(this.total, this.rows.length),
				})
			} catch (e) {
				const data = e && e.response && e.response.data
				this.reorderStatus = (data && (data.message || data.error)) || t('nextcloud-vue', 'The new order could not be saved.')
				await this.fetchRows()
			}
		},

		/**
		 * Fetch the object rows from OpenRegister. Lazily imports the
		 * axios/router helpers (the library never hard-depends on them at module
		 * load — same pattern as CnStatWidget / CnFilesWidget).
		 *
		 * @return {Promise<void>}
		 */
		async fetchRows() {
			if (this.presetRows !== null) {
				/**
				 * @event rows-stale The rows handed in through `presetRows` are
				 * out of date (after a write or a refused reorder); the owner
				 * reads them again.
				 */
				this.$emit('rows-stale')
				return
			}
			const c = this.content || {}
			if ((!c.register || !c.schema) && c.endpointSource && typeof c.endpointSource.url === 'string' && c.endpointSource.url !== '') {
				await this.fetchEndpointRows(c.endpointSource)
				return
			}
			if (!c.register || !c.schema) {
				this.rows = []
				this.error = ''
				return
			}
			// A context token this list depends on (e.g. @workspace.selectedClient)
			// isn't set yet — don't fetch the whole register; the prompt shows.
			if (this.waitingForContext) {
				this.rows = []
				this.error = ''
				return
			}
			this.loading = true
			this.error = ''
			this.errorStatus = null
			clearTimeout(this._unavailableRetry)
			try {
				const [{ default: axios }, { generateUrl }] = await Promise.all([
					import('@nextcloud/axios'),
					import('@nextcloud/router'),
				])
				const url = generateUrl(
					'/apps/openregister/api/objects/{register}/{schema}',
					{ register: c.register, schema: c.schema },
				)
				// `limit` is a FETCH CAP (ADR-062), not a render promise — the
				// visible count fits the cell; fetch enough to fill big cells.
				// It doubles as the PAGE SIZE: one fetch is exactly one page, so
				// the pager's "1–25 of 137" is the server's arithmetic and not a
				// client-side count of an already-capped window.
				// `_lang` asks OpenRegister for translatable fields in the
				// page's language, `en` when the page names none (REQ-OR-003).
				const params = { _limit: this.pageSize, _page: this.page, _lang: requestLanguage() }
				if (this.reorderField !== '') {
					// A reorderable list is always shown in its stored order.
					params[`_order[${this.reorderField}]`] = 'asc'
				} else if (this.localSort && this.localSort.field) {
					params[`_order[${this.localSort.field}]`] = (this.localSort.dir === 'desc' ? 'desc' : 'asc')
				}
				// `content.extend` → OpenRegister's repeated `_extend[]`. axios
				// serializes an array value as `_extend[]=a&_extend[]=b`, which
				// is the wire form OR reads. This is what turns a dotted column
				// key into a real value: the referenced object is inlined on the
				// row, so `informatieobject.title` resolves instead of reading a
				// uuid string as an object path.
				if (Array.isArray(c.extend)) {
					const extend = c.extend.filter((e) => typeof e === 'string' && e !== '')
					if (extend.length > 0) {
						params._extend = extend
					}
				}
				// The OpenRegister OBJECT-SEARCH endpoint filters on DIRECT field
				// params (`status=open`, `value[gt]=30000`) — unlike the
				// aggregation endpoints which use the nested `filter[...]` shape.
				const filter = this.resolvedFilter
				if (filter && typeof filter === 'object') {
					for (const [k, v] of Object.entries(filter)) {
						if (Array.isArray(v)) {
							// A list matches any of its values: `field[]=a&field[]=b`.
							if (v.length > 0) {
								params[k] = v
							}
						} else if (v && typeof v === 'object') {
							for (const [op, ov] of Object.entries(v)) {
								params[`${k}[${op}]`] = ov
							}
						} else if (v !== '' && v !== null && v !== undefined) {
							params[k] = v
						}
					}
				}
				Object.assign(params, headerFilterParams(this.headerFilters))
				const res = await axios.get(url, { params })
				this.rows = (res && res.data && res.data.results) || []
				this.total = (res && res.data && typeof res.data.total === 'number') ? res.data.total : this.rows.length
				await this.fetchChildren()
				await this.fetchReadOnlyRows()
				this.$nextTick(() => {
					this.measureFit()
					this.measureWidthFit()
				})
			} catch (e) {
				// Keep the raw message OUT of the template — log it for
				// debugging, surface only the quiet `loadErrorLabel` line.
				// eslint-disable-next-line no-console
				console.warn('[CnObjectListWidget] failed to load objects:', e)
				this.error = (e && e.message) || 'error'
				this.errorStatus = (e && e.response && e.response.status) || null
				this.rows = []
				this.total = 0
				// A 5xx is temporary: read again on the next poll interval
				// (REQ-OR 5xx scenario, default 60 s) instead of staying
				// unavailable until the page reloads.
				if (Number(this.errorStatus) >= 500) {
					this._unavailableRetry = setTimeout(() => this.fetchRows(), UNAVAILABLE_RETRY_MS)
				}
			} finally {
				this.loading = false
			}
		},

		/**
		 * Squeeze the table to the widget's width while it scrolls sideways: its
		 * `.cn-data-table__scroll` wrapper is wider than it is visible. First the
		 * fit (stage 1), then, if that is still too wide, a fixed layout
		 * (stage 2). It never goes back (a squeezed table does not overflow, so
		 * there is nothing to measure to relax it). No-op when `content.fitWidth`
		 * is set.
		 *
		 * @return {void}
		 */
		measureWidthFit() {
			if (this.fitStage >= 2 || typeof this.content?.fitWidth === 'boolean') {
				return
			}
			const scroller = this.$el && this.$el.querySelector ? this.$el.querySelector('.cn-data-table__scroll') : null
			if (scroller && scroller.scrollWidth > scroller.clientWidth + 1) {
				this.fitStage += 1
				this.$nextTick(() => this.measureWidthFit())
			}
		},

		/**
		 * Fit the visible row count to the host grid cell (ADR-062 — the cell
		 * is the budget). Measures the cell's remaining height below the table
		 * top, reserves room for the "View all" footer, and derives the row
		 * budget from the first rendered row's height. No-ops (fitRows null =
		 * render all fetched rows) outside a fixed-height cell and inside a
		 * tab panel, unless the content sets `fit: true`.
		 *
		 * @return {void}
		 */
		measureFit() {
			// `content.fit: false` opts out of the cell budget: render every row
			// fetched and let the container scroll. The budget below assumes the
			// list OWNS its cell, measuring from where the table starts to the
			// cell's bottom. That is wrong for a list stacked below other content
			// in the same cell (a section of a tabbed panel, say): it starts near
			// the bottom, the budget floors to one row, and the rest are clipped.
			// Only an explicit `false` opts out, so a manifest that never sets the
			// key keeps the ADR-062 behaviour unchanged.
			if ((this.content && this.content.fit === false) || this.presetRows !== null) {
				this.fitRows = null
				return
			}
			const cell = this.$el && this.$el.closest && this.$el.closest('.grid-stack-item-content')
			if (!cell) {
				this.fitRows = null
				return
			}
			// A list inside a tab panel does not own the cell, as on a
			// dashboard: it renders every fetched row unless the content asks
			// for the fit with `fit: true`.
			const panel = this.$el.closest('[role="tabpanel"]')
			if (panel && cell.contains(panel) && !(this.content && this.content.fit === true)) {
				this.fitRows = null
				return
			}
			// A cell that sizes to its content takes the list's height, so the
			// cell is no budget; a row maximum ("4") still is.
			const item = cell.closest('.grid-stack-item')
			if (item && item.getAttribute('gs-size-to-content') === 'true' && !(this.content && this.content.fit === true)) {
				this.fitRows = null
				return
			}
			const table = this.$el.querySelector('.cn-object-list-widget__table table')
			if (!table) {
				return
			}
			const cellRect = cell.getBoundingClientRect()
			const tableRect = table.getBoundingClientRect()
			const firstRow = table.querySelector('tbody tr')
			const rowH = (firstRow && firstRow.getBoundingClientRect().height) || 44
			const head = table.querySelector('thead')
			const headH = (head && head.getBoundingClientRect().height) || 40
			// Room for the "View all" footer AND the Add button (ADR-062).
			const footerReserve = 68
			const available = cellRect.bottom - tableRect.top - footerReserve
			const fit = Math.floor((available - headH) / rowH)
			this.fitRows = Math.max(fit, 1)
		},

		/**
		 * Drop the cached create-dialog schema (and close the dialog if it is
		 * open) when the list points at another register or schema.
		 *
		 * @return {void}
		 */
		forgetCreateSchema() {
			this.createSchema = null
			this.extendProps = {}
			this.schemaRequest = null
			this.showCreate = false
			this.editingRow = null
		},

		/**
		 * Open the create dialog for the list's target schema. PUBLIC — the
		 * host card's Actions-menu "Add" entry calls this through a ref, the
		 * widget's own footer button calls it directly (ADR-062: both
		 * affordances, one dialog).
		 *
		 * @return {Promise<void>}
		 */
		/**
		 * Edit a row in the list's own form (`content.editable`): the form the
		 * Add button opens, filled with the row.
		 *
		 * @param {object} row The row.
		 * @return {Promise<void>}
		 * @spec openspec/specs/object-list-widget/spec.md#requirement-a-list-can-edit-a-row-in-its-own-form
		 */
		async openEdit(row) {
			if (this.listLocked) {
				return
			}
			try {
				await this.ensureSchema()
				this.showCreate = false
				this.editingRow = row ? { ...row } : null
			} catch (e) {
				this.error = (e && e.message) || 'error'
			}
		},

		/**
		 * Delete a row of the list's own schema (`content.deletable`). The
		 * toast offers Undo; a refusal toasts the server's message.
		 *
		 * @param {object} row The row.
		 * @return {Promise<void>}
		 * @spec openspec/specs/object-list-widget/spec.md#requirement-a-list-can-edit-a-row-in-its-own-form
		 */
		async deleteRow(row) {
			if (this.listLocked) {
				return
			}
			const c = this.content || {}
			const id = rowIdOf(row)
			if (id === '') {
				return
			}
			const pending = (async () => {
				const [{ default: axios }, { generateUrl }] = await Promise.all([import('@nextcloud/axios'), import('@nextcloud/router')])
				try {
					await axios.delete(generateUrl('/apps/openregister/api/objects/{register}/{schema}/{id}', { register: c.register, schema: c.schema, id }))
				} catch (e) {
					const data = e && e.response && e.response.data
					const refusal = data && (data.message || data.error)
					throw new Error((typeof refusal === 'string' && refusal) || (e && e.message) || t('nextcloud-vue', 'The delete failed'), { cause: e })
				}
				return true
			})()
			await this.reportDelete(row, pending)
			if (await pending.catch(() => false)) {
				this.announceChanged({ register: c.register, schema: c.schema, id })
			}
			this.fetchRows()
		},

		/** Close the form, whether it created or edited. */
		closeForm() {
			this.showCreate = false
			this.editingRow = null
		},

		/**
		 * Save one field of a row through OpenRegister (PATCH), so every other
		 * key keeps its stored value.
		 *
		 * @param {object} row The row.
		 * @param {object} changes The keys and values to save.
		 * @return {Promise<void>}
		 */
		async patchRow(row, changes) {
			const c = this.content || {}
			const id = rowIdOf(row)
			const [{ default: axios }, { generateUrl }] = await Promise.all([import('@nextcloud/axios'), import('@nextcloud/router')])
			await axios.patch(
				generateUrl('/apps/openregister/api/objects/{register}/{schema}/{id}', { register: c.register, schema: c.schema, id }),
				changes,
				{ headers: { 'X-Translation-Target-Language': requestLanguage() } },
			)
			this.announceChanged({ register: c.register, schema: c.schema, id })
		},

		/**
		 * How many of a row's actions show as pills beside its menu: the row
		 * actions declared `inline: true` that hold for this row (`visibleWhen`),
		 * which `mappedRowActions` puts first (widget-chrome, board
		 * conduction/WidgetChrome: Klanttickets "Oppakken" / "Beantwoorden").
		 *
		 * @param {object} row The row.
		 * @return {number}
		 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md#requirement-primary-inline-row-actions-and-the-patch-action
		 */
		rowActionsInlineFor(row) {
			return this.mappedRowActions.filter((a) => a.inline === true && isRowActionVisible(a, row)).length
		},

		/**
		 * Save a row check: a PATCH on `content.rowCheck.endpoint` when the list
		 * declares one (an app URL with `{id}`, e.g. OpenRegister's
		 * `/apps/openregister/api/tasks/{id}` for the read-only nc-task
		 * projection), else the row's own object PATCH.
		 *
		 * @param {object} row The row.
		 * @param {object} changes The keys and values to save.
		 * @return {Promise<void>}
		 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md
		 */
		async saveRowCheck(row, changes) {
			const endpoint = ((this.content || {}).rowCheck || {}).endpoint
			if (typeof endpoint !== 'string' || !endpoint.startsWith('/apps/') || !endpoint.includes('{id}')) {
				return this.patchRow(row, changes)
			}
			const c = this.content || {}
			const id = rowIdOf(row)
			const [{ default: axios }, { generateUrl }] = await Promise.all([import('@nextcloud/axios'), import('@nextcloud/router')])
			await axios.patch(generateUrl(endpoint, { id }), changes)
			this.announceChanged({ register: c.register, schema: c.schema, id })
		},

		/**
		 * Put a row's field to a value in the shown rows, without a read.
		 *
		 * @param {object} row The row.
		 * @param {string} field The field.
		 * @param {string|number|boolean|null} value The value.
		 * @return {object} The row as it now reads.
		 */
		setRowField(row, field, value) {
			const id = rowIdOf(row)
			const next = { ...row, [field]: value }
			this.rows = this.rows.map((one) => (rowIdOf(one) === id ? next : one))
			return next
		},

		/**
		 * Announce a write of this list (`cn:objects-changed`), marked as its
		 * own so the list does not read its rows again for it.
		 *
		 * @param {{register: (string|number), schema: (string|number), id: (string|null)}} change What changed.
		 * @spec openspec/changes/widget-subscriptions/specs/object-list-widget/spec.md
		 */
		announceChanged(change) {
			this._announcing = true
			try {
				dispatchObjectsChanged(change)
			} finally {
				this._announcing = false
			}
		},

		/**
		 * Read the rows again when another widget changed objects of this
		 * list's register and schema; a part the change leaves out matches.
		 * Skips its own announcements, a read in flight and rows handed in.
		 *
		 * @param {CustomEvent} event The `cn:objects-changed` event.
		 * @spec openspec/changes/widget-subscriptions/specs/object-list-widget/spec.md
		 */
		onObjectsChanged(event) {
			if (this._announcing || this.loading || this.presetRows !== null) {
				return
			}
			const c = this.content || {}
			if (!c.register || !c.schema) {
				return
			}
			const detail = (event && event.detail) || {}
			if ((detail.register && detail.register !== String(c.register)) || (detail.schema && detail.schema !== String(c.schema))) {
				return
			}
			this.fetchRows()
		},

		/**
		 * A row's check box was operated (`content.rowCheck`, widget-chrome
		 * REQ-WCH-005): save `field` as `doneValue` (or back to `undoneValue`),
		 * keep the done row 600 ms, let it fade out in 160 ms (none under reduced
		 * motion), then remove it with an undo toast of 6 s.
		 * A refused save puts the row back as it was and says so.
		 *
		 * @param {{row: object, checked: boolean}} event The row and the state asked for.
		 * @return {Promise<void>}
		 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md
		 */
		async onRowCheck({ row, checked }) {
			const check = (this.content || {}).rowCheck || {}
			const config = this.rowCheckConfig
			if (!config || rowIdOf(row) === '') {
				return
			}
			const field = config.field
			const previous = row[field]
			const value = checked ? config.doneValue : (check.undoneValue === undefined ? null : check.undoneValue)
			const index = this.rows.findIndex((one) => rowIdOf(one) === rowIdOf(row))
			const shown = this.setRowField(row, field, value)
			try {
				await this.saveRowCheck(row, { [field]: value })
			} catch {
				this.setRowField(shown, field, previous)
				const { showError } = await import('@nextcloud/dialogs')
				showError(t('nextcloud-vue', 'Could not save {title}', { title: String(row.title ?? row.name ?? '') }))
				return
			}
			if (!checked) {
				return
			}
			await new Promise((resolve) => setTimeout(resolve, ROW_CHECK_DONE_MS))
			const id = rowIdOf(row)
			const reduced = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
				&& window.matchMedia('(prefers-reduced-motion: reduce)').matches
			if (!reduced) {
				this.leavingRowIds = [...this.leavingRowIds, id]
				await new Promise((resolve) => setTimeout(resolve, ROW_CHECK_LEAVE_MS))
				this.leavingRowIds = this.leavingRowIds.filter((one) => one !== id)
			}
			this.rows = this.rows.filter((one) => rowIdOf(one) !== id)
			if (check.undo === false) {
				return
			}
			const { showUndo } = await import('@nextcloud/dialogs')
			showUndo(t('nextcloud-vue', 'Task completed'), () => this.undoRowCheck({ row: shown, field, previous, index }), { timeout: ROW_CHECK_UNDO_MS })
		},

		/**
		 * Undo a completed row: save its previous value and put it back at its
		 * place.
		 *
		 * @param {{row: object, field: string, previous: (string|number|boolean|null), index: number}} done The completed row, its field, the value before and where it stood.
		 * @return {Promise<void>}
		 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md
		 */
		async undoRowCheck({ row, field, previous, index }) {
			const back = { ...row, [field]: previous }
			try {
				await this.saveRowCheck(row, { [field]: previous })
			} catch {
				const { showError } = await import('@nextcloud/dialogs')
				showError(t('nextcloud-vue', 'Could not save {title}', { title: String(row.title ?? row.name ?? '') }))
				return
			}
			const rows = this.rows.filter((one) => rowIdOf(one) !== rowIdOf(row))
			rows.splice(Math.max(0, Math.min(index, rows.length)), 0, back)
			this.rows = rows
		},

		/**
		 * Save an edited row: a PATCH of the keys the form changed, so every
		 * key it does not show keeps its stored value; nothing when nothing
		 * changed. A refusal shows the server's message in the dialog. The
		 * PATCH names the language the values were typed in with
		 * `X-Translation-Target-Language` (the same language the rows were
		 * read in with `?_lang=`), so OpenRegister files a translatable
		 * string under that language; the values stay plain strings.
		 *
		 * @param {object} formData The edited values.
		 * @return {Promise<void>}
		 * @spec openspec/specs/object-list-widget/spec.md#requirement-a-list-can-edit-a-row-in-its-own-form
		 */
		async onEditConfirm(formData) {
			const c = this.content || {}
			const row = this.editingRow
			const id = rowIdOf(row)
			const changes = changedKeys(row, formData)
			try {
				if (id !== '' && Object.keys(changes).length > 0) {
					const [{ default: axios }, { generateUrl }] = await Promise.all([import('@nextcloud/axios'), import('@nextcloud/router')])
					await axios.patch(
						generateUrl('/apps/openregister/api/objects/{register}/{schema}/{id}', { register: c.register, schema: c.schema, id }),
						changes,
						{ headers: { 'X-Translation-Target-Language': requestLanguage() } },
					)
				}
				if (this.$refs.createDialog) {
					this.$refs.createDialog.setResult({ success: true })
				}
				/**
				 * @event updated Emitted after a row was edited, with the keys that changed.
				 * @type {object}
				 */
				this.$emit('updated', { id, changes })
				if (Object.keys(changes).length > 0) {
					this.announceChanged({ register: c.register, schema: c.schema, id })
				}
				this.fetchRows()
			} catch (e) {
				this.showSaveRefusal(e)
			}
		},

		/**
		 * Show a refused create or edit in the open form: under the field the
		 * refusal names (`errors.property`, `errors.fields` or a validation
		 * list), with its message as the form's note; otherwise as the form's
		 * result. The server's words say more than the transport's
		 * "Request failed with status 422".
		 *
		 * @param {Error} e The failed request.
		 * @spec openspec/specs/object-list-widget/spec.md#requirement-a-refused-save-names-its-field
		 */
		showSaveRefusal(e) {
			const dialog = this.$refs.createDialog
			if (!dialog) {
				return
			}
			const data = e && e.response && e.response.data
			const refusal = data && (data.message || data.error)
			const message = (typeof refusal === 'string' && refusal) || (e && e.message) || 'error'
			const fields = refusalFieldErrors(data)
			if (Object.keys(fields).length > 0 && typeof dialog.setValidationErrors === 'function') {
				dialog.setValidationErrors(fields, message)
				return
			}
			dialog.setResult({ error: message })
		},

		/**
		 * Open the create form with an extra add's defaults
		 * (`content.addActions`) merged over the list's.
		 *
		 * @param {object|null} defaults The extra add's `createDefaults`.
		 * @spec openspec/specs/object-list/spec.md#requirement-a-list-can-offer-more-than-one-add
		 */
		async openCreateWith(defaults) {
			await this.startCreate(defaults && typeof defaults === 'object' && !Array.isArray(defaults) ? defaults : null)
		},

		async openCreate() {
			await this.startCreate(null)
		},

		/**
		 * Open the create form (or run the declared `createAction`), with the
		 * extra add's defaults set before the form reads its initial data.
		 *
		 * @param {object|null} defaults The extra add's `createDefaults`, or null.
		 */
		async startCreate(defaults) {
			if (this.listLocked) {
				return
			}
			this.addActionDefaults = defaults
			const c = this.content || {}
			const { action, visible } = this.createState
			if (action) {
				if (visible) {
					this.dispatch(action)
				}
				return
			}
			if (!c.schema) {
				return
			}
			try {
				await this.ensureSchema()
				this.showCreate = true
			} catch (e) {
				this.error = (e && e.message) || 'error'
			}
		},

		/**
		 * Fetch this list's schema once, for whoever needs it.
		 *
		 * Two readers share it: the create dialog builds its form from the
		 * properties, and `resolvedColumns` reads each property's `title` to
		 * label a column the manifest gave only a key for. A request in flight
		 * for the same register and schema is shared, and an answer for a list
		 * that has since been retargeted is dropped.
		 *
		 * @return {Promise<void>}
		 */
		async ensureSchema() {
			const c = this.content || {}
			if (this.createSchema || !c.schema) {
				return
			}
			const key = `${c.register || ''}/${c.schema}`
			if (this.schemaRequest && this.schemaRequest.key === key) {
				return this.schemaRequest.promise
			}
			const promise = this.fetchSchema(c)
			this.schemaRequest = { key, promise }
			try {
				const schema = await promise
				if (this.schemaRequest && this.schemaRequest.promise === promise) {
					this.createSchema = schema
				}
			} finally {
				if (this.schemaRequest && this.schemaRequest.promise === promise) {
					this.schemaRequest = null
				}
			}
		},

		/**
		 * Read a list's schema definition from OpenRegister.
		 *
		 * @param {object} c The list config (`register`, `schema`).
		 * @return {Promise<object|null>} The schema, or null.
		 */
		async fetchSchema(c) {
			const [{ default: axios }, { generateUrl }] = await Promise.all([
				import('@nextcloud/axios'),
				import('@nextcloud/router'),
			])
			// A slug is NOT a namespace (same rule as useObjectStore.fetchSchema,
			// #725): on an instance where two apps both own a `page` schema the
			// bare endpoint resolves instance-wide and serves the OTHER app's
			// schema into this form — the dialog then asks for fields the
			// register-scoped POST does not know and refuses the ones it
			// requires (portaliq + opencatalogi, WOO-564: a 400 on every
			// "Add page"/"Add menu"). Name the list's own register whenever it
			// has one; a backend that does not know the parameter ignores it.
			const url = generateUrl('/apps/openregister/api/schemas/{sch}', { sch: c.schema })
			const params = c.register ? { register: c.register } : undefined
			// Lists on one page that show the same schema share the read in flight
			// (pipelinq's Sales dashboard read schemas/ticket three times at once),
			// and so do the store's own schema reads (a form widget beside them).
			return readSchemaShared(c.register || '', c.schema, () => axios.get(url, params ? { params } : undefined)
				.then((res) => (res && res.data) || null))
		},

		/**
		 * Load the schema when, and only when, a column needs it: for its
		 * heading (no `label`), or for its presentation (a top-level key
		 * without its own `format`, `enum`, `widget` or `formatter`, which
		 * takes the property's format and enum labels; or one with a
		 * `formatter` and no `enum`, whose formatter may print the enum label).
		 *
		 * A widget whose every column says its label and presentation, or
		 * reads a dotted path the list's schema does not hold, never makes
		 * this request.
		 *
		 * Failure is deliberately silent: an unreachable schema costs the nicer
		 * heading, and the column still renders under its key. It must never
		 * cost the list itself.
		 *
		 * @return {Promise<void>}
		 */
		async loadHeadingsIfNeeded() {
			this.loadExtendSchemas()
			const cols = Array.isArray(this.content.columns) ? this.content.columns : []
			const needsSchema = cols.some((c) => (typeof c === 'string')
				|| !c.label
				|| (typeof c.key === 'string' && !c.key.includes('.') && !c.key.startsWith('@')
					&& c.enum === undefined && (c.formatter !== undefined || (c.format === undefined && c.widget === undefined))))
			// Column-head filters read the property's type and enum (#2142).
			if (needsSchema === false && this.content.filterable !== true) {
				return
			}

			try {
				await this.ensureSchema()
			} catch {
				// Headings only. Swallowed on purpose; see the docblock.
			}
		},

		/**
		 * Read the schema of each `extend`-inlined reference a dotted column
		 * reads (`informatieobject.status` with `extend: ['informatieobject']`),
		 * so its enum labels, format and title reach the column (#1132). The
		 * reference's schema comes from the list schema's `$ref` (or
		 * `items.$ref`) on that key. Silent on failure, as the headings are.
		 *
		 * @return {Promise<void>}
		 */
		async loadExtendSchemas() {
			const c = this.content || {}
			const extend = Array.isArray(c.extend) ? c.extend.filter((e) => typeof e === 'string' && e !== '') : []
			const cols = Array.isArray(c.columns) ? c.columns : []
			const heads = new Set()
			for (const col of cols) {
				const key = typeof col === 'string' ? col : (col && col.key)
				if (typeof key !== 'string' || key.startsWith('@') || !key.includes('.')) {
					continue
				}
				const head = key.slice(0, key.indexOf('.'))
				if (extend.includes(head) && !(head in this.extendProps)) {
					heads.add(head)
				}
			}
			if (heads.size === 0) {
				return
			}
			try {
				await this.ensureSchema()
			} catch {
				return
			}
			const listKey = `${c.register || ''}/${c.schema}`
			const own = (this.createSchema && this.createSchema.properties) || {}
			await Promise.all([...heads].map(async (head) => {
				const prop = own[head] || {}
				const ref = normalizeRef(prop.$ref) !== null ? normalizeRef(prop.$ref) : normalizeRef(prop.items && prop.items.$ref)
				if (ref === null) {
					return
				}
				const read = (cfg) => this.fetchSchema(cfg).catch(() => null)
				let schema = await read({ register: c.register, schema: String(ref) })
				if (!schema && c.register) {
					// The reference may live in another register.
					schema = await read({ schema: String(ref) })
				}
				const now = this.content || {}
				if (`${now.register || ''}/${now.schema}` !== listKey) {
					return
				}
				if (schema && schema.properties && typeof schema.properties === 'object') {
					this.extendProps = { ...this.extendProps, [head]: schema.properties }
				}
			}))
		},

		/**
		 * The switch cell props a column's `toggle` asks for: `{ url, method?,
		 * bodyKey?, ariaLabel?, labelFormatter?, updatesRecord? }`. The cell
		 * sends `{ [bodyKey]: on }` (default key `value`) to `url` (`{field}`
		 * from the row, `@objectId` from the page) with `method` (PUT, POST or
		 * PATCH; default PUT). `ariaLabel` names each cell, `{label}` being the
		 * row through the host formatter `labelFormatter`. With `updatesRecord`
		 * the endpoint answers the page's record, which the page takes over,
		 * and the cell can be changed only while the record can be edited.
		 *
		 * @param {object|string} column The declared column.
		 * @return {object|null} The widget props, or null without a toggle.
		 * @spec openspec/specs/object-list-widget/spec.md#requirement-a-column-can-toggle-a-value-through-an-endpoint
		 */
		cellToggleProps(column) {
			const cfg = column && typeof column === 'object' ? column.toggle : null
			if (!cfg || typeof cfg !== 'object' || typeof cfg.url !== 'string' || cfg.url === '') {
				return null
			}
			const props = {}
			if (typeof cfg.ariaLabel === 'string' && cfg.ariaLabel !== '') {
				props.ariaLabel = (row) => this.cellToggleLabel(cfg, row)
			}
			const edit = this.cnRecordEdit
			if (cfg.updatesRecord === true && edit && edit.available === false) {
				return props
			}
			props.onToggle = (row, on) => this.sendCellToggle(cfg, row, on)
			return props
		},

		/**
		 * A toggle cell's name for one row: `ariaLabel` through the host
		 * translate, `{label}` the row through `labelFormatter`, then the
		 * row's `{field}` tokens.
		 *
		 * @param {object} cfg The column's `toggle`.
		 * @param {object} row The row.
		 * @return {string}
		 */
		cellToggleLabel(cfg, row) {
			const translate = typeof this.cnTranslate === 'function' ? this.cnTranslate : (key) => key
			let text = translate(cfg.ariaLabel)
			const formatter = cfg.labelFormatter && this.cnFormatters ? this.cnFormatters[cfg.labelFormatter] : null
			if (typeof formatter === 'function') {
				const label = formatter(undefined, row)
				text = text.split('{label}').join(typeof label === 'string' ? label : '')
			}
			return fillRowTokens(text, row)
		},

		/**
		 * Send a toggle cell's new state. A refusal rejects, so the cell
		 * returns to its old state.
		 *
		 * @param {object} cfg The column's `toggle`.
		 * @param {object} row The row.
		 * @param {boolean} on The new state.
		 * @return {Promise<void>}
		 */
		async sendCellToggle(cfg, row, on) {
			const [{ default: axios }, { generateUrl }] = await Promise.all([import('@nextcloud/axios'), import('@nextcloud/router')])
			const url = interpolateUrlTokens(fillRowTokens(cfg.url, row, { encode: true }), this.tokenCtx)
			const method = ['post', 'patch'].includes(String(cfg.method || '').toLowerCase()) ? String(cfg.method).toLowerCase() : 'put'
			const key = typeof cfg.bodyKey === 'string' && cfg.bodyKey !== '' ? cfg.bodyKey : 'value'
			const response = await axios[method](generateUrl(url), { [key]: on === true })
			const record = response && response.data
			const ctx = this.objectCtx
			if (cfg.updatesRecord === true && record && typeof record === 'object' && !Array.isArray(record) && ctx && typeof ctx.setObject === 'function') {
				ctx.setObject(record)
			}
		},

		/**
		 * Persist the create-dialog form: the resolved scalar filter values
		 * are merged in as defaults (an FK-scoped list creates PRE-LINKED
		 * children — a task added on a case detail already carries the case).
		 *
		 * @param {object} formData Confirmed form values.
		 * @return {Promise<void>}
		 */
		/**
		 * Ask the question `content.confirmCreate` declares for these values,
		 * if any. True when there is nothing to ask or the user said yes.
		 *
		 * @param {object} payload The values the create is about to send.
		 * @return {Promise<boolean>} Whether the create may go ahead.
		 */
		async confirmCreate(payload) {
			const rule = createConfirmationFor((this.content || {}).confirmCreate, payload)
			if (rule === null) {
				return true
			}
			const tr = typeof this.cnTranslate === 'function' ? this.cnTranslate : (k) => k
			try {
				const { showConfirmation } = await import('@nextcloud/dialogs')
				return (await showConfirmation({
					name: this.addLabel || t('nextcloud-vue', 'Create'),
					text: tr(rule.text),
					labelConfirm: tr(rule.confirmLabel || '') || t('nextcloud-vue', 'Create'),
					labelReject: t('nextcloud-vue', 'Cancel'),
				})) === true
			} catch {
				return false
			}
		},

		async onCreateConfirm(formData) {
			const c = this.content || {}
			try {
				const [{ default: axios }, { generateUrl }] = await Promise.all([
					import('@nextcloud/axios'),
					import('@nextcloud/router'),
				])
				const payload = { ...formData }
				const filter = this.resolvedFilter || {}
				for (const [k, v] of Object.entries(filter)) {
					if (v && typeof v !== 'object' && (payload[k] === undefined || payload[k] === null || payload[k] === '')) {
						payload[k] = v
					}
				}
				// `content.confirmCreate`: some values need a yes first (a
				// document shared with everyone, say). No means back to the
				// form with the typing intact, not an error.
				if (await this.confirmCreate(payload) === false) {
					if (this.$refs.createDialog && typeof this.$refs.createDialog.setValidationErrors === 'function') {
						this.$refs.createDialog.setValidationErrors({}, null)
					}
					return
				}
				const endpoint = c.createEndpoint && typeof c.createEndpoint === 'object' && c.createEndpoint.url ? c.createEndpoint : null
				const url = endpoint ? generateUrl(endpoint.url) : generateUrl('/apps/openregister/api/objects/{register}/{schema}', { register: c.register, schema: c.schema })
				const body = endpoint && endpoint.bodyKey ? { ...(endpoint.extra || {}), [endpoint.bodyKey]: payload } : { ...((endpoint && endpoint.extra) || {}), ...payload }
				const response = await axios.post(url, body)
				dispatchObjectCreated({ register: c.register, schema: c.schema, object: (response && response.data) || payload })
				// Tell the page: a tab counting this list (`countFrom`) counts again.
				this.announceChanged({ register: c.register, schema: c.schema, id: rowIdOf((response && response.data) || {}) })
				if (this.$refs.createDialog) {
					this.$refs.createDialog.setResult({ success: true })
				}
				/**
				 * @event created Emitted after a successful create with the sent payload.
				 * @type {object}
				 */
				this.$emit('created', payload)
				this.fetchRows()
			} catch (e) {
				this.showSaveRefusal(e)
			}
		},

		/**
		 * Pager click — refetch that page from the server. Paging is never
		 * client-side over an already-capped window: that would silently drop
		 * every row past the cap while still displaying a total that counted
		 * them.
		 *
		 * @param {number} next The 1-based page to load.
		 * @return {void}
		 */
		onPageChange(next) {
			const target = Math.min(Math.max(Number(next) || 1, 1), this.totalPages)
			if (target === this.page) {
				return
			}
			this.page = target
			this.fetchRows()
		},

		/**
		 * Load the current user's groups when a `footerLinks` entry names one.
		 *
		 * @return {Promise<void>}
		 */
		async loadFooterGroups() {
			const links = Array.isArray(this.content.footerLinks) ? this.content.footerLinks : []
			if (this.footerGroups !== null || !links.some((link) => link && typeof link.group === 'string' && link.group !== '')) {
				return
			}
			this.footerGroups = await getCurrentUserGroups().catch(() => [])
		},

		/**
		 * A footer link click: a route link goes through the router (a
		 * modified click is left to the browser), an `href` is a plain link.
		 *
		 * @param {MouseEvent} event The click event.
		 * @param {{location: object|null}} link The link.
		 * @return {void}
		 */
		onFooterLink(event, link) {
			if (link.location) {
				followLinkClick(event, link.location, this.$router)
			}
		},

		/**
		 * "View all (N)" footer click: emits `view-all` and, when the content
		 * blob names a `viewAllRoute`, navigates there with `viewAllQuery`
		 * (its values token-resolved, so `{"case": "@objectId"}` carries the
		 * current object scope into the target index page). A modified click
		 * on the link is left to the browser.
		 *
		 * @param {MouseEvent} [event] The click event.
		 * @return {void}
		 */
		onViewAll(event) {
			/**
			 * @event view-all Emitted when the "View all (N)" footer is clicked.
			 * @type {{ total: number }}
			 */
			this.$emit('view-all', { total: this.total })
			if (this.viewAllLocation) {
				followLinkClick(event, this.viewAllLocation, this.$router)
			}
		},

		/**
		 * Navigate to a configured detail route on row click (when `rowRoute`
		 * is set and a router is available); a ctrl/cmd/shift click opens it
		 * in a new tab.
		 *
		 * @param {object} row The clicked object row.
		 * @param {MouseEvent} [event] The originating click event.
		 * @return {void}
		 */
		onRowClick(row, event) {
			if (row && row._readOnly === true) {
				return
			}
			if (this.content.rowSelection === true && this.cnWidgetSelection && typeof this.cnHostWidgetId === 'function') {
				this.cnWidgetSelection.select(this.cnHostWidgetId(), row)
			}
			this.openRowRoute(row, event)
			/**
			 * @event row-click Emitted with the clicked object (for hosts that
			 * want to handle navigation themselves). Payload: `(row, event)`, the
			 * second being the native click event. A middle click emits
			 * `row-aux-click` instead.
			 * @type {object}
			 */
			this.$emit('row-click', row, event)
		},

		/**
		 * Publish the rows this list shows under its widget id, for a card that
		 * follows them (`content.rowSelection`).
		 *
		 * @return {void}
		 * @spec openspec/specs/side-card-follows-row/spec.md#requirement-a-list-publishes-its-rows-and-its-selected-row
		 */
		publishSelectionRows() {
			if (this.content.rowSelection !== true || !this.cnWidgetSelection || typeof this.cnHostWidgetId !== 'function') {
				return
			}
			this.cnWidgetSelection.publishRows(this.cnHostWidgetId(), this.facetedRows)
		},

		/**
		 * A row middle click: opens the configured detail route in a new tab
		 * and emits `row-aux-click`, not `row-click`.
		 *
		 * @param {object} row The clicked object row.
		 * @param {MouseEvent} event The originating auxclick event.
		 * @return {void}
		 */
		onRowAuxClick(row, event) {
			this.openRowRoute(row, event)
			/**
			 * @event row-aux-click Emitted with the middle-clicked object, for
			 * opening it in a new tab. Payload: `(row, event)`, the second being
			 * the native auxclick event.
			 * @type {object}
			 */
			this.$emit('row-aux-click', row, event)
		},

		/**
		 * The id of the record a row opens: `rowIdField` (or
		 * `rowRouteIdField`) when set, else the row's own id.
		 *
		 * @param {object} row The object row.
		 * @return {string} The id, or ''.
		 */
		previewIdOf(row) {
			const field = this.content.rowIdField || this.content.rowRouteIdField
			const raw = field ? readPath(row, field) : row && (row.id || (row['@self'] && row['@self'].id))
			return typeof raw === 'string' || typeof raw === 'number' ? String(raw) : ''
		},

		/**
		 * What a previewed cell reads as: its value (a date column's value as
		 * the reader's date), or the empty-cell dash.
		 *
		 * @param {unknown} value The cell value.
		 * @param {string} [format] The column's format (`date`, `date-time`).
		 * @return {string}
		 */
		previewLabelOf(value, format) {
			if (value === null || value === undefined || value === '') {
				return '—'
			}
			// A date column keeps its format when its cell is the preview: the
			// reader's own date, not the stored ISO timestamp.
			if ((format === 'date' || format === 'date-time') && typeof value !== 'object') {
				const date = new Date(value)
				if (!Number.isNaN(date.getTime())) {
					const options = format === 'date' ? { dateStyle: 'medium' } : { dateStyle: 'medium', timeStyle: 'short' }
					return dateTimeFormat(getCanonicalLocale() || undefined, options).format(date)
				}
			}
			return typeof value === 'object' ? objectDisplayName(value) || '—' : String(value)
		},

		/**
		 * Load a previewed record; null when the reader may not read it.
		 *
		 * @param {{recordId: string, register: string, schema: string}} ref The reference.
		 * @return {Promise<object|null>}
		 */
		fetchPreviewRecord(ref) {
			return fetchObjectRecord(ref)
		},

		/**
		 * Open `content.rowRoute` for a row: in place, or in a new tab on a
		 * ctrl/cmd/shift or middle click.
		 *
		 * @param {object} row The clicked object row.
		 * @param {MouseEvent} [event] The originating event.
		 * @return {void}
		 */
		openRowRoute(row, event) {
			const byField = this.content.rowRouteField && row ? (this.content.rowRouteMap || {})[String(row[this.content.rowRouteField])] : undefined
			const route = byField || this.content.rowRoute
			const field = this.content.rowIdField || this.content.rowRouteIdField
			const raw = field ? readPath(row, field) : row && (row.id || (row['@self'] && row['@self'].id))
			const id = typeof raw === 'string' || typeof raw === 'number' ? String(raw) : ''
			if (route && id && this.$router) {
				markNewTabHandled(event, openRowTarget(event, { name: route, params: { id } }, this.$router))
			}
		},

		/**
		 * Dispatch one declared row action. A `handler` action gets the row
		 * appended as its last argument, the same convention CnWidgetObjectTable
		 * uses, so a registry function reads its row from where it already
		 * expects one. An `open-modal` action gets the row merged onto its
		 * `props` as `row` — mirroring how a drop hands a modal `props.files`
		 * and a bulk action hands it `props.selectedIds` — because a "Versions"
		 * or "Delete" row action is meaningless without knowing WHICH row it
		 * was clicked on, and `open-modal`'s `action.props` is forwarded
		 * verbatim otherwise (it carries no per-click information at all).
		 *
		 * @param {object} action The declared action.
		 * @param {object|null} row The row the action was triggered on.
		 * @return {void}
		 */
		runRowAction(action, row) {
			const pending = this.dispatch(actionForRow(action, row), [row], { row }, this.objectOpContext(action, row))
			if (action && action.type === 'object-op' && action.op === 'delete') {
				this.reportDelete(row, pending)
			}
			if (action && action.type === 'object-op' && pending && typeof pending.then === 'function') {
				// The store only updates its own cache; the list reads its rows itself.
				pending.then((outcome) => {
					if (outcome !== false) {
						this.fetchRows()
					}
				}, () => {})
			}
		},

		/**
		 * Toast a row delete, with an Undo for ten seconds that restores the row
		 * from the OpenRegister trash and refreshes the list. `feedback: false` in
		 * the widget `content` suppresses it. A create needs nothing here: the
		 * create dialog already toasts, so the widget stays quiet to give one.
		 *
		 * @param {object} row The deleted row.
		 * @param {Promise<unknown>|unknown} pending What the dispatcher returned.
		 * @return {Promise<void>}
		 */
		async reportDelete(row, pending) {
			if ((this.content || {}).feedback === false) {
				return
			}
			const feedback = useWriteFeedback()
			let outcome
			try {
				outcome = await pending
			} catch (e) {
				feedback.error((e && e.message) || t('nextcloud-vue', 'The delete failed'))
				return
			}
			if (outcome === false) {
				feedback.error(t('nextcloud-vue', 'The delete failed'))
				return
			}
			const id = row && (row.id || (row['@self'] && row['@self'].id))
			const title = objectDisplayName(row || {})
			const message = title !== '' ? t('nextcloud-vue', 'Deleted {title}', { title }) : t('nextcloud-vue', 'Deleted')
			feedback.success(message, id
				? {
						undo: async () => {
							try {
								const [{ default: axios }, { generateUrl }] = await Promise.all([import('@nextcloud/axios'), import('@nextcloud/router')])
								await axios.post(generateUrl('/apps/openregister/api/deleted/{id}/restore', { id }))
								this.announceChanged({ register: (this.content || {}).register, schema: (this.content || {}).schema, id: String(id) })
								this.fetchRows()
							} catch (e) {
								feedback.error((e && e.message) || t('nextcloud-vue', 'The row could not be restored'))
							}
						},
					}
				: {})
		},

		/**
		 * Link fields for a declared row action that only navigates, so
		 * CnRowActions renders it as a link. A target with tokens is left to
		 * dispatch, which resolves them against the page.
		 *
		 * @param {object} action The declared row action.
		 * @return {object} `{ href, linkTarget }`, `{ to }`, or `{}`.
		 */
		rowActionLink(action) {
			// A route with a query: a router location per row, the query's row
			// tokens filled raw (the router encodes) and its page tokens resolved.
			if (action && action.type === 'navigate' && !action.confirm && typeof action.route === 'string' && action.route !== '') {
				const locationFor = (row) => ({
					name: action.route,
					query: resolveFilterTokens(actionForRow(action, row).query || {}, this.tokenCtx),
				})
				return {
					href: () => '',
					to: (row) => locationFor(row),
				}
			}
			if (action && action.type === 'navigate' && !action.confirm && hasRowTokens(action.target)) {
				const linkFor = (row) => actionLink(actionForRow(action, row), { router: this.$router || null, tokenCtx: this.tokenCtx })
				// An in-app link answers `to` (followed by the router), an external one `href`.
				return {
					href: (row) => {
						const link = linkFor(row)
						return link && link.external ? link.href : ''
					},

					to: (row) => {
						const link = linkFor(row)
						return link && !link.external ? link.to : null
					},
				}
			}
			if (hasActionTargetTokens(action.target)) {
				return {}
			}
			const link = actionLink(action, { router: this.$router || null })
			if (!link) {
				return {}
			}
			if (link.pageLoad) {
				return { href: link.href }
			}
			return link.external ? { href: link.href, linkTarget: '_blank' } : { to: link.to }
		},

		/**
		 * Dispatch a declared action through the page's pre-bound dispatcher,
		 * falling back to a bare `dispatchAction` when this widget is mounted
		 * outside a CnPageRenderer tree.
		 *
		 * `extraArgs` is appended to a `handler` action's `args`; it is NOT
		 * merged into any other type, because only `handler` has an argument
		 * list. A drop's `File[]` additionally rides an `open-modal` action's
		 * `props.files`, since that is how a modal receives anything at all.
		 *
		 * @param {object} action The declared action.
		 * @param {Array} extraArgs Arguments appended for a `handler` action.
		 * @param {object} extraProps Props merged for an `open-modal` action.
		 * @param {object} extraContext Dispatch context merged over the page's (an `object-op`'s store, source and row).
		 * @return {unknown} Whatever the dispatcher returns (a promise for a write).
		 */
		dispatch(action, extraArgs = [], extraProps = {}, extraContext = {}) {
			if (!action || typeof action !== 'object') {
				return undefined
			}
			const type = action.type || 'handler'
			let wrapped = action
			if (type === 'handler') {
				wrapped = { ...action, args: [...(action.args || []), ...extraArgs] }
			} else if (type === 'open-modal' && Object.keys(extraProps).length > 0) {
				wrapped = { ...action, props: { ...(action.props || {}), ...extraProps } }
			}
			if (typeof this.cnDispatchAction === 'function') {
				return Object.keys(extraContext).length > 0
					? this.cnDispatchAction(wrapped, extraContext)
					: this.cnDispatchAction(wrapped)
			}
			return dispatchAction(wrapped, { router: this.$router || null, ...extraContext })
		},

		/**
		 * Dispatch context an `object-op` row action needs: the shared object
		 * store, the list's register/schema as the source, the row and the
		 * page tokens. Without it a declared Delete did nothing (#2148).
		 *
		 * @param {object} action The declared row action.
		 * @param {object|null} row The row the action was triggered on.
		 * @return {object} Extra dispatch context, `{}` for other action types.
		 */
		objectOpContext(action, row) {
			// `patch` is the dispatcher's shorthand for object-op `op: 'patch'` and needs the same context.
			if (!action || (action.type !== 'object-op' && action.type !== 'patch')) {
				return {}
			}
			const c = this.content || {}
			const self = (row && row['@self']) || {}
			const register = action.register || c.register || self.register
			const schema = action.schema || c.schema || self.schema
			let objectStore
			try {
				objectStore = useObjectStore()
			} catch {
				objectStore = null
			}
			return {
				objectStore,
				source: register && schema ? { register, schema } : null,
				row,
				tokenCtx: this.tokenCtx,
			}
		},

		/**
		 * Whether a drag event is carrying files. A drag of text or of a row
		 * from another table is not a file drop and must not paint the
		 * overlay; `dataTransfer.types` is the only thing readable during a
		 * dragover (the items themselves are not).
		 *
		 * @param {DragEvent} event The drag event.
		 * @return {boolean}
		 */
		dragHasFiles(event) {
			const types = event && event.dataTransfer && event.dataTransfer.types
			if (!types) {
				return false
			}
			return Array.prototype.indexOf.call(types, 'Files') !== -1
		},

		/**
		 * @param {DragEvent} event The drag event.
		 * @return {void}
		 */
		onDragEnter(event) {
			if (!this.dropZoneAction || !this.dragHasFiles(event)) {
				return
			}
			event.preventDefault()
			this.dragDepth += 1
		},

		/**
		 * `dragover` must preventDefault or the browser refuses the drop and
		 * navigates to the file instead.
		 *
		 * @param {DragEvent} event The drag event.
		 * @return {void}
		 */
		onDragOver(event) {
			if (!this.dropZoneAction || !this.dragHasFiles(event)) {
				return
			}
			event.preventDefault()
		},

		/**
		 * Leaving one element of the widget. The event is not read: a
		 * `dragleave` fires for the widget AND for every child crossed, so the
		 * counter — not this event — decides whether the drag is still over us.
		 *
		 * @return {void}
		 */
		onDragLeave() {
			if (!this.dropZoneAction) {
				return
			}
			this.dragDepth = Math.max(0, this.dragDepth - 1)
		},

		/**
		 * Hand the dropped files to the declared `dropZone` action. Nothing is
		 * uploaded here: this component reads no file content and calls no
		 * write endpoint, so whoever receives the files decides where they go
		 * — the same split the form file field keeps.
		 *
		 * @param {DragEvent} event The drop event.
		 * @return {void}
		 */
		onDrop(event) {
			if (!this.dropZoneAction) {
				return
			}
			if (!this.dragHasFiles(event)) {
				this.dragDepth = 0
				return
			}
			event.preventDefault()
			this.dragDepth = 0
			const files = Array.from((event.dataTransfer && event.dataTransfer.files) || [])
			if (files.length === 0) {
				return
			}
			/**
			 * @event files-dropped Emitted with the dropped files, for a host
			 * that wants to handle the drop itself rather than declare an action.
			 * @type {Array<File>}
			 */
			this.$emit('files-dropped', files)
			this.dispatch(this.dropZoneAction, [files], { files })
		},

		/**
		 * Open the native file picker for the click-to-upload button — the
		 * same `dropZoneAction` a drop dispatches, so a reader who never drags
		 * a file reaches the identical outcome.
		 *
		 * @return {void}
		 */
		triggerUpload() {
			if (this.$refs.uploadInput) {
				this.$refs.uploadInput.click()
			}
		},

		/**
		 * Handle files chosen via the upload button's file picker.
		 *
		 * @param {Event} event The change event.
		 * @return {void}
		 */
		onUploadFilesSelected(event) {
			const files = Array.from((event.target && event.target.files) || [])
			if (files.length === 0 || !this.dropZoneAction) {
				return
			}
			this.$emit('files-dropped', files)
			this.dispatch(this.dropZoneAction, [files], { files })
			event.target.value = ''
		},

		/**
		 * CnDataTable's `select` handler — replaces the whole selected-ids
		 * array (it already computed the add/remove/select-all arithmetic).
		 *
		 * @param {Array<string>} ids The new selection.
		 * @return {void}
		 */
		onSelect(ids) {
			this.selectedIds = Array.isArray(ids) ? ids : []
		},

		/**
		 * Clear the current selection. Called after a bulk action fires, and
		 * from the bulk bar's own "Clear selection" button.
		 *
		 * @return {void}
		 */
		clearSelection() {
			this.selectedIds = []
		},

		/**
		 * Dispatch a declared bulk action against the current selection, then
		 * clear it — the action owns its own success/error feedback and page
		 * refresh (same convention as a row action), this widget only owns the
		 * checkbox state.
		 *
		 * @param {object} action The declared bulk action.
		 * @return {void}
		 */
		runBulkAction(action) {
			this.dispatch(action, [this.selectedRows], { selectedIds: [...this.selectedIds] })
			this.clearSelection()
		},

		/**
		 * CnDataTable's `sort` handler for an interactively-sortable column
		 * (`content.sortable`). Overwrites `localSort`, which both the fetch
		 * params and the table's own sort-indicator props read — a cleared
		 * sort (`key: null`, a third click on a two-state header) goes back to
		 * the unordered default rather than sticking on the last field.
		 *
		 * @param {{key: string|null, order: string|null}} payload The new sort.
		 * @return {void}
		 */
		onSort({ key, order }) {
			this.localSort = key ? { field: key, dir: order || 'asc' } : {}
		},

		/**
		 * CnDataTable's `column-filter` handler (`content.filterable`): the
		 * filter joins the others and the list fetches again from page one.
		 *
		 * @param {{key: string, params: object}} payload The column's filter.
		 * @return {void}
		 * @spec openspec/specs/table-widget-header-controls/spec.md
		 */
		onHeaderFilter(payload) {
			this.headerFilters = nextHeaderFilters(this.headerFilters, payload)
		},

		/**
		 * Drop every column-head filter; the list fetches again.
		 *
		 * @return {void}
		 */
		clearHeaderFilters() {
			this.headerFilters = {}
		},

		/**
		 * Toggle one facet value on/off (`content.facet`).
		 *
		 * @param {string} value The facet value clicked.
		 * @return {void}
		 */
		toggleFacetValue(value) {
			const index = this.facetSelected.indexOf(value)
			if (index === -1) {
				this.facetSelected = [...this.facetSelected, value]
			} else {
				this.facetSelected = this.facetSelected.filter((v) => v !== value)
			}
		},

		/**
		 * Clear the facet filter, so every loaded row shows again.
		 *
		 * @return {void}
		 */
		clearFacet() {
			this.facetSelected = []
			this.filterChipSelected = ''
		},
	},
}
</script>

<style scoped>
/* A `countFrom` column: the row's count as a pill; "None" quieter. */
.cn-object-list-widget__row-count {
	display: inline-block;
	min-width: 24px;
	padding: 0 8px;
	border-radius: var(--border-radius-pill);
	background-color: var(--color-primary-element-light);
	color: var(--color-primary-element-light-text);
	font-size: 0.9em;
	line-height: 22px;
	text-align: center;
}

.cn-object-list-widget__row-count--none {
	background-color: transparent;
	color: var(--color-text-maxcontrast);
}

/* A completed row leaving the list (content.rowCheck, REQ-WCH-005). */
.cn-object-list-widget :deep(.cn-object-list-widget__row--leaving) {
	opacity: 0;
	transition: opacity 160ms ease-out;
}

@media (prefers-reduced-motion: reduce) {
	.cn-object-list-widget :deep(.cn-object-list-widget__row--leaving) {
		transition: none;
	}
}

/* The row a following card describes (content.rowSelection). */
.cn-object-list-widget :deep(.cn-object-list-widget__row--selected) {
	background: var(--color-primary-element-light, #eaf0f7);
}

/* The widget already lives inside CnWidgetWrapper's padded card chrome. The
   table is rendered `borderless` so CnDataTable drops its own border/shadow/
   background AND its bottom margin (the `.cn-table-container--borderless`
   modifier) — otherwise it reads as a card-in-a-card with dead space below.
   Horizontal overflow is owned by `.cn-table-container` (overflow-x: auto); a
   second scroll container here would produce a nested scrollbar, so this host
   stays plain. */
.cn-object-list-widget {
	width: 100%;
	height: 100%;
	display: flex;
	flex-direction: column;
	min-height: 0;
}

/* The overlay covers the widget while a file drag is over it. `position:
   relative` is set only in the dropping state so a widget without a drop zone
   keeps the containing block it had — an unconditional rule here would
   re-parent any absolutely-positioned descendant a host has placed. */
.cn-object-list-widget--dropping {
	position: relative;
}

.cn-object-list-widget__drop-overlay {
	position: absolute;
	inset: 0;
	z-index: 2;
	display: flex;
	align-items: center;
	justify-content: center;
	text-align: center;
	padding: var(--cn-spacing-m, 12px);
	border: 2px dashed var(--color-primary-element);
	border-radius: var(--border-radius-large, 12px);
	background-color: var(--color-primary-element-light);
	color: var(--color-main-text);
	/* The overlay is a painted state, not a target: letting it swallow the
	   pointer would fire dragleave the instant it appeared under the cursor,
	   and the drop would land on nothing. */
	pointer-events: none;
}

.cn-object-list-widget__table {
	flex: 1 1 auto;
	min-height: 0;
	overflow: hidden;
}

/* The empty state is CnWidgetEmptyState now — it brings its own layout, so
   all this rule still owns is letting it claim the cell's leftover height
   (ADR-062: it fits the cell, it never forces one). */
.cn-object-list-widget__empty {
	flex: 1 1 auto;
	min-height: 0;
}

/* The pager sits flush at the bottom of the card, above "View all". */
.cn-object-list-widget__pager {
	flex-shrink: 0;
}

.cn-object-list-widget__view-all {
	align-self: flex-start;
	background: none;
	border: none;
	color: var(--color-primary-element);
	cursor: pointer;
	font: inherit;
	margin-top: 4px;
	padding: 4px;
	text-decoration: none;
}

.cn-object-list-widget__view-all:hover,
.cn-object-list-widget__view-all:focus-visible {
	text-decoration: underline;
}

.cn-object-list-widget__more {
	color: var(--color-text-maxcontrast);
	font-size: 0.85em;
	margin: 4px 0 0;
	padding: 4px;
}

.cn-object-list-widget__links {
	display: flex;
	flex-wrap: wrap;
	gap: 16px;
	margin: 12px 0 0;
	font-size: 14px;
}

.cn-object-list-widget__link {
	font-weight: 600;
}

.cn-object-list-widget__link-note {
	margin-inline-start: 6px;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-object-list-widget__footnote {
	color: var(--color-text-maxcontrast);
	font-size: 13px;
	margin: 8px 0 0;
}

/* `content.totals`: the footnote and a totals box side by side, wrapping on a
   narrow card (board PqOfferte "Regels"). */
.cn-object-list-widget__foot {
	display: flex;
	flex-wrap: wrap;
	justify-content: space-between;
	align-items: flex-start;
	gap: 16px 24px;
	padding-top: 18px;
}

.cn-object-list-widget__foot .cn-object-list-widget__footnote {
	flex: 1 1 260px;
	margin: 0;
	font-size: 14px;
	line-height: 1.5;
}

.cn-object-list-widget__totals {
	display: grid;
	flex: 0 1 300px;
	grid-template-columns: 1fr max-content;
	gap: 8px 24px;
	margin: 0;
	padding: 14px 16px;
	border-radius: var(--border-radius-element, 8px);
	background: var(--cn-board-sunken-ground, var(--color-background-hover));
	font-size: 15px;
}

.cn-object-list-widget__totals dt,
.cn-object-list-widget__totals dd {
	width: auto;
	margin: 0;
	padding: 0;
}

.cn-object-list-widget__totals dt {
	color: color-mix(in srgb, var(--color-main-text) 80%, var(--color-text-maxcontrast));
	text-align: start;
}

.cn-object-list-widget__totals dd {
	text-align: end;
}

.cn-object-list-widget__totals .cn-object-list-widget__total--emphasis {
	padding-top: 8px;
	border-top: 1px solid var(--color-border-dark, var(--color-border));
	font-weight: 700;
	color: var(--color-main-text);
}

.cn-object-list-widget__totals dd.cn-object-list-widget__total--emphasis {
	font-size: 18px;
}

/* Footer Add — same pattern as the integration leaves' footer action
   ("Open in Calendar"): full-width, centered, divider-topped, pinned to
   the card bottom. */
.cn-object-list-widget__add {
	align-self: stretch;
	border-top: 1px solid var(--color-border);
	/* Bleed through the host card's 16px content padding so the divider
	   spans edge-to-edge, exactly like the integration leaves' footer. */
	margin: auto -16px -16px;
	padding: 4px;
}

.cn-object-list-widget__error {
	color: var(--color-text-maxcontrast);
	font-size: 0.85em;
	margin: 4px 0 0;
}

.cn-object-list-widget__prompt {
	color: var(--color-text-maxcontrast);
	font-style: italic;
	padding: 16px 4px;
	margin: 0;
	text-align: center;
}

.cn-object-list-widget__facet {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 6px;
	padding: 0 4px 8px;
}

.cn-object-list-widget__facet-label {
	color: var(--color-text-maxcontrast);
	font-size: 0.85em;
	font-weight: 600;
}

.cn-object-list-widget__facet-chip {
	background-color: var(--color-background-hover);
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-pill, 16px);
	color: var(--color-main-text);
	cursor: pointer;
	font: inherit;
	font-size: 0.85em;
	padding: 2px 10px;
}

.cn-object-list-widget__filter-chip-count {
	color: var(--color-text-maxcontrast);
	margin-inline-start: 4px;
}

.cn-object-list-widget__facet-chip--active {
	background-color: var(--color-primary-element-light);
	border-color: var(--color-primary-element);
	color: var(--color-primary-element-text, var(--color-main-text));
}

.cn-object-list-widget__facet-clear,
.cn-object-list-widget__bulk-clear {
	background: none;
	border: none;
	color: var(--color-primary-element);
	cursor: pointer;
	font: inherit;
	font-size: 0.85em;
	padding: 2px 4px;
}

.cn-object-list-widget__filter-empty {
	margin-inline-end: 8px;
}

.cn-object-list-widget__facet-clear:hover,
.cn-object-list-widget__bulk-clear:hover {
	text-decoration: underline;
}

.cn-object-list-widget__bulk-bar {
	align-items: center;
	background-color: var(--color-primary-element-light);
	border-radius: var(--border-radius, 8px);
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
	margin: 0 0 8px;
	padding: 6px 10px;
}

.cn-object-list-widget__bulk-count {
	font-weight: 600;
}

.cn-object-list-widget__bulk-action {
	background-color: var(--color-main-background);
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius, 8px);
	cursor: pointer;
	font: inherit;
	padding: 4px 10px;
}

.cn-object-list-widget__bulk-action--destructive {
	border-color: var(--color-element-error, var(--color-error));
	color: var(--color-error-text, var(--color-error));
}

.cn-object-list-widget__groups {
	display: flex;
	flex-direction: column;
	gap: 16px;
	min-height: 0;
	overflow: auto;
}

.cn-object-list-widget__group-heading {
	color: var(--color-text-maxcontrast);
	font-size: 0.85em;
	font-weight: 600;
	margin: 0 0 4px;
	text-transform: uppercase;
}

.cn-object-list-widget__upload {
	background-color: var(--color-main-background);
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius, 8px);
	cursor: pointer;
	font: inherit;
	margin: 8px 0 0;
	padding: 6px 12px;
}

.cn-object-list-widget__upload-input {
	display: none;
}
</style>
