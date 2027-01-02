<template>
	<div
		class="cn-table-container"
		data-testid="cn-object-list"
		:class="{
			'cn-table-container--board': isBoardLook,
			'cn-table-container--title-plain': isBoardLook && rowTitle === 'plain',
			'cn-table-container--title-text': isBoardLook && rowTitle === 'text',
			'cn-table-container--title-strong': isBoardLook && rowTitle === 'strong',
			'cn-table-container--scrollable': scrollable,
			'cn-table-container--borderless': borderless,
			'cn-table-container--framed': framed,
			'cn-table-container--fill': fillHeight,
		}">
		<!-- Optional card header (folded from the retired CnTableWidget): a title
		     + total-count badge. Only rendered when `title` is set; bare table
		     usage is unchanged. -->
		<div v-if="title" class="cn-data-table__header">
			<h3 class="cn-data-table__title">
				{{ title }}
			</h3>
			<span v-if="totalRowCount > 0" class="cn-data-table__count">
				{{ totalRowCount }}
			</span>
		</div>

		<div v-if="$slots.notice || (Array.isArray(notices) && notices.length > 0)" class="cn-data-table__notices">
			<!-- @slot notice The table's state banners (R1), above the rows. Replaces the banners drawn from `notices`. -->
			<slot name="notice">
				<CnCardNotices :notices="notices" @noticeAction="onNoticeAction" @noticeDismiss="onNoticeDismiss" />
			</slot>
		</div>

		<!-- Active header filters, one removable chip each. -->
		<ul
			v-if="filterChips && !isLoading && activeColumnFilterChips.length > 0"
			class="cn-data-table__filter-chips"
			:aria-label="activeFiltersLabel"
			data-testid="cn-table-filter-chips">
			<li v-for="chip in activeColumnFilterChips" :key="chip.key" class="cn-data-table__filter-chip">
				<span>{{ chip.text }}</span>
				<button
					type="button"
					class="cn-data-table__filter-chip-remove"
					:aria-label="chip.removeLabel"
					data-testid="cn-table-filter-chip-remove"
					@click="clearColumnFilter(chip.col)">
					×
				</button>
			</li>
		</ul>

		<CnColumnFilterPopover
			v-if="openFilterColumn"
			:key="openFilterKey"
			:def="translatedFilterDef(openFilterColumn)"
			:state="columnFilterStateFor(openFilterColumn)"
			:label="translateLabel(openFilterColumn.label)"
			:anchorRect="filterAnchorRect"
			:register="filterRegister"
			@apply="(state) => applyColumnFilter(openFilterColumn, state)"
			@close="closeColumnFilter" />

		<!-- Loading State -->
		<!-- `loadingPlaceholder`: a list that waits in the rows it loads into
		     (a dashboard widget), not a spinner; the text stays for assistive
		     technology. -->
		<div
			v-if="isLoading && loadingPlaceholder"
			class="cn-table-loading cn-table-loading--placeholder"
			data-testid="cn-object-list-loading">
			<CnWidgetPlaceholder :shape="loadingPlaceholder" :count="loadingRows" />
			<p class="hidden-visually">
				{{ loadingText }}
			</p>
		</div>
		<div v-else-if="isLoading" class="cn-table-loading" data-testid="cn-object-list-loading">
			<!-- Decorative: the adjacent <p> already carries the accessible
			     name (loadingText), so the spinner is hidden from the
			     accessibility tree rather than exposed as an unlabelled
			     role="img" (WCAG 1.1.1 / axe "role-img-alt"). -->
			<NcLoadingIcon :size="32" aria-hidden="true" />
			<p>{{ loadingText }}</p>
		</div>

		<!-- Table. The horizontal scroll lives on this wrapper, NOT on
		     `.cn-table-container`: `overflow-x: auto` on the container coerces
		     its `overflow-y` from `visible` to `auto` (CSS forbids mixing
		     `visible` with a non-visible value), which silently made the
		     container the nearest scrollport. The sticky footer then anchored
		     to a container that never scrolls, so "View all" scrolled away with
		     the rows instead of pinning to the bottom of the enclosing widget. -->
		<!-- The horizontal scrollport must be reachable by keyboard: a region
		     that scrolls but cannot take focus gives a keyboard-only user no
		     way to reach the columns past the fold (axe
		     `scrollable-region-focusable`, serious; WCAG 2.1.1).

		     Gated on ACTUAL overflow rather than applied unconditionally, for
		     two reasons. A table that fits needs no scrolling, so a permanent
		     tab stop would put every table in the fleet on the keyboard path
		     for nothing. And the axe rule itself only applies to elements that
		     really are scrollable, so the conditional attribute is present in
		     exactly the cases the rule evaluates.

		     `role="group"`, NOT `role="region"`: this element is nested inside
		     `.cn-widget-wrapper__content[role="region"]` on the dashboard-widget
		     path, and a second landmark there would surface as a duplicate.
		     `group` is nameable but is not a landmark. A name is required
		     rather than optional — `aria-label` is PROHIBITED on a role-less
		     generic element, so a bare `tabindex` div would trade this
		     violation for `aria-prohibited-attr` plus an unlabelled mystery
		     stop in the tab order. -->
		<div
			v-else
			ref="scrollEl"
			class="cn-data-table__scroll"
			:tabindex="isScrollable ? 0 : undefined"
			:role="isScrollable ? 'group' : undefined"
			:aria-label="isScrollable ? scrollRegionLabel : undefined">
			<table
				class="cn-data-table"
				:class="{ 'cn-data-table--fixed': fixedLayout, 'cn-data-table--fit': fitWidth, 'cn-data-table--stack': stackOnPhone, 'cn-data-table--narrow': isNarrow, 'cn-data-table--title-takes-rest': titleTakesRest }"
				data-testid="cn-object-list-table">
				<!-- Without a drawn header row the columns are still named for a
				     screen reader: plain header cells, collapsed and visually
				     hidden, with no controls to land on. -->
				<thead v-if="hideHeader" class="cn-data-table__hidden-head">
					<tr>
						<th v-if="selectable" scope="col" />
						<th v-if="checkField" scope="col" class="cn-table-col--check" />
						<th v-if="rowIcon" scope="col" />
						<!-- The hidden row still sets the column widths: under a fixed
						     layout the first row decides them, so a column's `width`
						     and the measured actions width live here too (pipelinq
						     queue: without them every column got the same share and
						     the Take it on button was cut). -->
						<th v-for="col in effectiveColumns"
							:key="col.key"
							scope="col"
							:style="col.width ? { width: col.width } : null">
							<span class="hidden-visually">{{ translateLabel(col.label) }}</span>
						</th>
						<th v-if="$slots['row-actions']"
							scope="col"
							class="cn-table-col--actions"
							:style="actionsColumnStyle">
							<span class="hidden-visually">{{ actionsColumnLabel }}</span>
						</th>
					</tr>
				</thead>
				<thead v-else>
					<tr>
						<!-- Checkbox column -->
						<th
							v-if="selectable"
							scope="col"
							class="cn-table-col--checkbox"
							:class="pinClass(0)"
							:style="pinStyle(0)">
							<NcCheckboxRadioSwitch
								:modelValue="allSelected"
								:indeterminate="someSelected && !allSelected"
								:aria-label="selectAllLabel"
								@update:modelValue="toggleSelectAll" />
						</th>

						<!-- Row check column (`rowCheck`, header names it for a screen reader) -->
						<th
							v-if="checkField"
							scope="col"
							class="cn-table-col--check"
							:class="pinClass(selectable ? 1 : 0)"
							:style="pinStyle(selectable ? 1 : 0)">
							<span class="hidden-visually">{{ t('nextcloud-vue', 'Done') }}</span>
						</th>

						<!-- Leading icon column (header is intentionally blank) -->
						<th
							v-if="rowIcon"
							scope="col"
							class="cn-table-col--icon"
							:class="pinClass(iconPinIndex)"
							:style="pinStyle(iconPinIndex)" />

						<!-- Data columns -->
						<th
							v-for="(col, colIndex) in effectiveColumns"
							:key="col.key"
							scope="col"
							:class="[
								col.sortable ? 'cn-table-header--sortable' : '',
								col.class || '',
								pinClass(leadingCount + colIndex),
								isGrowColumn(col) ? 'cn-table-col--grow' : '',
								colIndex === titleColumnIndex ? 'cn-table-head--title' : '',
								alignClass(col),
							]"
							:style="{ ...(col.width ? { width: col.width, maxWidth: col.width } : {}), ...pinStyle(leadingCount + colIndex) }"
							:aria-sort="ariaSortFor(col)"
							:data-filtered="isColumnFiltered(col) ? 'true' : null"
							:title="translateLabel(col.description) || null"
							@click="col.sortable ? onHeaderClick(col.key, $event) : null"
							@keydown.enter="col.sortable ? onHeaderKeydown(col.key, $event) : null">
							<!-- The sort control is a real button named by the column
							     label; the header's `aria-sort` carries the state. Its
							     click and Enter bubble to the header's own handlers, so
							     a click anywhere in the header still sorts. -->
							<button
								v-if="col.sortable"
								type="button"
								class="cn-table-header__sort"
								:aria-label="sortButtonLabel(col)"
								data-testid="cn-table-header-sort">
								<span :class="col.description ? 'cn-table-header--described' : ''">{{ translateLabel(col.label) }}</span>
								<span
									v-if="sortKeyIndex(col.key) !== -1"
									class="cn-table-header__chevron cn-table-sort-indicator"
									:data-sort-direction="effectiveSortKeys[sortKeyIndex(col.key)].order === 'asc' ? 'asc' : 'desc'">
									<ChevronUp v-if="effectiveSortKeys[sortKeyIndex(col.key)].order === 'asc'" :size="14" />
									<ChevronDown v-else :size="14" />
								</span>
								<span
									v-else
									class="cn-table-header__chevron cn-table-header__chevron--idle">
									<ChevronDown :size="14" />
								</span>
								<span
									v-if="sortBadgeFor(col.key) !== null"
									class="cn-table-sort-badge">
									{{ sortBadgeFor(col.key) }}
								</span>
							</button>
							<span v-else :class="[col.description ? 'cn-table-header--described' : '', col.labelHidden ? 'hidden-visually' : '']">
								{{ translateLabel(col.label) }}
							</span>
							<!-- Header filter: a real button, so it is reachable with Tab
							     and its click and Enter never also sort the column. -->
							<button
								v-if="filterDefFor(col)"
								:ref="'filterButton-' + col.key"
								type="button"
								class="cn-table-header__filter"
								:class="{ 'cn-table-header__filter--active': isColumnFiltered(col) }"
								:aria-label="filterButtonLabel(col)"
								aria-haspopup="dialog"
								:aria-expanded="openFilterKey === col.key ? 'true' : 'false'"
								data-testid="cn-table-header-filter"
								@click.stop="toggleColumnFilter(col, $event)"
								@keydown.enter.stop>
								<FilterOutline :size="14" />
								<span
									v-if="isColumnFiltered(col)"
									class="cn-table-header__filter-dot"
									data-testid="cn-table-header-filter-dot" />
							</button>
						</th>

						<!-- Actions column -->
						<th v-if="$slots['row-actions']"
							scope="col"
							class="cn-table-col--actions"
							:style="actionsColumnStyle">
							<!-- The board look names the column for assistive tech; the menu buttons below it are the only thing drawn. -->
							<span v-if="isBoardLook" class="hidden-visually">{{ actionsColumnLabel }}</span>
							<!-- @slot Header cell content above the row-actions column (blank by default). -->
							<slot name="actions-header" />
						</th>
					</tr>
				</thead>

				<tbody>
					<!-- Empty state -->
					<tr v-if="effectiveRows.length === 0" class="cn-table-empty" data-testid="cn-object-list-empty">
						<td :colspan="totalColumns">
							<!-- @slot Empty-state content shown when there are no rows (defaults to `emptyText`, or why an unavailable personal lens is empty). -->
							<slot name="empty">
								<span v-if="lensReasonText" class="cn-table-empty__lens-reason" data-testid="cn-data-table-lens-reason">{{ lensReasonText }}</span>
								<template v-else>
									{{ translateLabel(emptyText) }}
								</template>
								<a
									v-if="emptyActionHref"
									class="cn-empty-action"
									:href="emptyActionHref"
									data-testid="cn-empty-action"
									@click="onEmptyAction">{{ translateLabel(emptyAction.label) }}</a>
							</slot>
						</td>
					</tr>

					<!-- Data rows -->
					<template
						v-for="(row, rowIndex) in rowSections.rows"
						v-else
						:key="row[rowKey]">
						<!-- The head of a `rowGroups` section, before its first row:
						     the group's title, description and meta line. -->
						<tr
							v-if="rowSections.heads[String(row[rowKey])]"
							class="cn-table-group"
							data-testid="cn-table-group">
							<td :colspan="totalColumns" class="cn-table-group__cell">
								<component :is="innerHeadingTag"
									:id="rowSections.heads[String(row[rowKey])].id"
									class="cn-table-group__title cn-inner-heading">
									{{ rowSections.heads[String(row[rowKey])].title }}
								</component>
								<span v-if="rowSections.heads[String(row[rowKey])].description"
									class="cn-table-group__description"
									data-testid="cn-table-group-description">{{ rowSections.heads[String(row[rowKey])].description }}</span>
								<span v-if="rowSections.heads[String(row[rowKey])].meta"
									class="cn-table-group__meta"
									data-testid="cn-table-group-meta">{{ rowSections.heads[String(row[rowKey])].meta }}</span>
							</td>
						</tr>
						<tr
							:draggable="reorderable ? 'true' : undefined"
							class="cn-table-row"
							data-testid="cn-object-row"
							:data-testid-row-id="row[rowKey]"
							:class="[
								isSelected(row) ? 'cn-table-row--selected' : '',
								rowLinks[String(row[rowKey])] ? 'cn-table-row--linked' : '',
								isUnreadRow(row) ? 'cn-table-row--unread' : '',
								rowClass ? rowClass(row) : '',
								reorderable ? 'cn-table-row--reorderable' : '',
								dragOverIndex === rowIndex ? 'cn-table-row--drop-target' : '',
							]"
							@dragstart="onRowDragStart(rowIndex, $event)"
							@dragover="onRowDragOver(rowIndex, $event)"
							@dragleave="onRowDragLeave(rowIndex)"
							@drop="onRowDrop(row, rowIndex, $event)"
							@dragend="onRowDragEnd"
							@mousedown="onRowMouseDown"
							@click="onRowClick(row, $event)"
							@auxclick="onRowAuxClick(row, $event)"
							@contextmenu="onRowContextMenu(row, $event)">
							<!-- Checkbox -->
							<td v-if="selectable"
								class="cn-table-col--checkbox"
								:class="pinClass(0)"
								:style="pinStyle(0)"
								@click.stop
								@auxclick.stop>
								<NcCheckboxRadioSwitch
									:modelValue="isSelected(row)"
									:aria-label="rowSelectLabel(row)"
									@update:modelValue="toggleSelect(row)" />
							</td>

							<!-- Row check: completes the row from the table (`rowCheck`) -->
							<td
								v-if="checkField"
								class="cn-table-col--check"
								:class="pinClass(selectable ? 1 : 0)"
								:style="pinStyle(selectable ? 1 : 0)"
								@click.stop
								@auxclick.stop>
								<button
									type="button"
									role="checkbox"
									class="cn-row-check"
									:class="{ 'cn-row-check--done': isRowChecked(row) }"
									:aria-checked="isRowChecked(row) ? 'true' : 'false'"
									:aria-label="rowCheckLabel(row)"
									data-testid="cn-row-check"
									@click="onRowCheck(row)">
									<span class="cn-row-check__box" aria-hidden="true">
										<svg v-if="isRowChecked(row)"
											viewBox="0 0 24 24"
											width="16"
											height="16"
											focusable="false">
											<path fill="currentColor" d="M9,16.17L4.83,12L3.41,13.41L9,19L21,7L19.59,5.59L9,16.17Z" />
										</svg>
									</span>
								</button>
							</td>

							<!-- Leading icon -->
							<td
								v-if="rowIcon"
								class="cn-table-col--icon"
								:class="[pinClass(iconPinIndex), 'cn-table-col--icon-' + rowIconToneOf(row)]"
								:style="pinStyle(iconPinIndex)">
								<CnIcon v-if="getRowIcon(row)" :name="getRowIcon(row)" :size="20" />
							</td>

							<!-- Data cells -->
							<td
								v-for="(col, colIndex) in effectiveColumns"
								:key="col.key"
								:class="[col.class || '', col.cellClass || '', cellClass ? cellClass(row, col) : '', pinClass(leadingCount + colIndex), colIndex === titleColumnIndex ? 'cn-table-col--title' : '', colIndex === 0 && rowMarkOf(row) ? 'cn-table-col--marked' : '', isGrowColumn(col) ? 'cn-table-col--grow' : '', alignClass(col)]"
								:style="{ ...(col.width ? { maxWidth: col.width } : {}), ...pinStyle(leadingCount + colIndex) }"
								:data-label="stackOnPhone || isNarrow ? translateLabel(col.label) : undefined"
								@mouseenter="titleWhenClipped">
								<!-- A row with a `rowClickRoute` is a real link: this anchor
								     is stretched over the whole row by CSS, so hovering shows
								     the URL, a middle or ctrl click opens a new tab natively,
								     and the row is reachable with Tab. The row's own click
								     handlers treat it as a nested control and leave it be. -->
								<a v-if="colIndex === titleColumnIndex && rowLinks[String(row[rowKey])]"
									class="cn-table-row__link"
									:href="rowLinks[String(row[rowKey])].href"
									:aria-label="rowLinkLabel(row, col)"
									draggable="false"
									data-testid="cn-row-link"
									@mousemove="linkTitleAtPointer"
									@click="onRowLinkClick(row, $event)" />
								<!-- The padlock rides the FIRST data cell, beside whatever
								     names the row. Deliberately OUTSIDE the #column-<key>
								     slot: a consumer overriding that column's rendering is
								     customising their own data, not opting out of being told
								     the record is locked. It renders nothing when unlocked,
								     so an unlocked table is byte-for-byte what it was. -->
								<!-- A row mark (`rowMark`): a 4px bar at the row's start in the
								     colour of the row's state (overdue, soon, ok). Decorative:
								     the state is also written in the row's own cells. -->
								<span v-if="colIndex === 0 && rowMarkOf(row)"
									class="cn-table-row__mark"
									:class="'cn-table-row__mark--' + rowMarkOf(row)"
									aria-hidden="true"
									data-testid="cn-row-mark" />
								<!-- A reorderable row shows where to take hold of it, before its name. -->
								<span v-if="reorderable && colIndex === 0"
									class="cn-table-row__handle"
									aria-hidden="true"
									data-testid="cn-row-reorder-handle">
									<DragVertical :size="16" />
								</span>
								<!-- A nested table (`parentField`): the title is indented by the row's
								     depth, and a parent shows a toggle that folds its children away. -->
								<span v-if="parentField && colIndex === titleColumnIndex"
									class="cn-table-row__nest"
									:style="{ paddingInlineStart: (rowSections.depth[String(row[rowKey])] || 0) * 20 + 'px' }"
									data-testid="cn-row-nest">
									<button v-if="rowSections.childCount[String(row[rowKey])]"
										type="button"
										class="cn-table-row__fold"
										:aria-expanded="isParentFolded(row) ? 'false' : 'true'"
										:aria-label="parentFoldLabel(row)"
										data-testid="cn-row-fold"
										@mousedown.stop
										@click.stop="toggleParentFold(row)">
										<ChevronRight v-if="isParentFolded(row)" :size="18" />
										<ChevronDown v-else :size="18" />
									</button>
								</span>
								<CnUnreadMarker
									v-if="colIndex === titleColumnIndex && isUnreadRow(row)" />
								<CnLockIndicator
									v-if="colIndex === titleColumnIndex"
									:object="row"
									:size="16" />
								<!-- Declared state indicators ride the first data cell
								     beside the padlock. Each one renders as an icon WITH a
								     text alternative and a tooltip, never as colour alone,
								     and an indicator the page did not declare cannot appear
								     however the record is shaped. Past the cap the rest move
								     into the row menu, because a row of nine icons is not a
								     row anyone can triage at a glance. -->
								<span v-if="colIndex === titleColumnIndex && indicatorsFor(row).shown.length > 0"
									class="cn-table-row-indicators"
									data-testid="cn-row-indicators">
									<span v-for="indicator in indicatorsFor(row).shown"
										:key="indicator.id || indicator.field"
										class="cn-table-row-indicator"
										:title="translateLabel(indicator.tooltip || indicator.text)"
										:data-testid="`cn-row-indicator-${indicator.id || indicator.field}`">
										<CnIcon :name="indicator.icon || 'InformationOutline'" :size="16" />
										<span class="hidden-visually">{{ translateLabel(indicator.text) }}</span>
									</span>
								</span>
								<!-- A muted line above the value, from `col.overline` or
								     `col.overlineText` ("Zaken van" over the organisation). -->
								<span
									v-if="overlineValue(row, col)"
									class="cn-table-cell__overline"
									data-testid="cn-cell-overline">{{ overlineValue(row, col) }}</span>
								<!-- Pills beside the value, from `col.pills`: each one whose
								     condition holds on the row ("Geheimhouding", DqContacten).
								     BEFORE the value in the DOM and floated to the end, so a short
								     cell's ellipsis cuts the value, never the pill (dossiq#5820). -->
								<span
									v-if="cellPills(row, col).length > 0"
									class="cn-table-cell__pills">
									<CnStatusBadge
										v-for="(pill, pillIndex) in cellPills(row, col)"
										:key="pillIndex"
										:label="pill.label"
										:variant="pill.variant"
										data-testid="cn-cell-pill" />
								</span>
								<!-- @slot Per-column cell override (`#column-<key>`), scoped with { row, value }. Wins over CnCellRenderer. -->
								<slot :name="'column-' + col.key" :row="row" :value="cellValue(row, col)">
									<!-- Every column renders through CnCellRenderer: it resolves
								     col.formatter / col.widget against the injected registries
								     (cnFormatters / cnCellWidgets), uses the schema property when
								     one is available (else {}) for type-aware rendering, and
								     falls back to formatValue(). Columns with `aggregate` get a
								     count of related objects (see cellValue/loadAggregates). The
								     #column-{key} slot still wins. -->
									<!-- A column with `inlineEdit: true` is a text input in the row;
									     a changed value is emitted as `cell-edit` for the host to save. -->
									<input
										v-if="col.inlineEdit === true"
										class="cn-table-cell__inline-edit"
										type="text"
										:value="inlineEditValue(row, col)"
										:aria-label="translateLabel(col.label || col.key)"
										data-testid="cn-cell-inline-edit"
										@click.stop
										@keydown.enter.prevent="$event.target.blur()"
										@change="onInlineEdit(row, col, $event.target.value)">
									<span
										v-else-if="isTextZero(row, col)"
										class="cn-table-cell__zero"
										data-testid="cn-cell-zero">{{ cellValue(row, col) }}</span>
									<span
										v-else-if="expressionFailed(row, col)"
										class="cn-table-cell__expression-error"
										data-testid="cn-cell-expression-error"
										:title="t('nextcloud-vue', 'Could not compute this value')">
										<AlertCircleOutline :size="16" aria-hidden="true" />
										<span class="hidden-visually">{{ t('nextcloud-vue', 'Could not compute this value') }}</span>
									</span>
									<span
										v-else-if="emptyLabelFor(row, col) !== ''"
										class="cn-table-cell__empty-label"
										data-testid="cn-cell-empty-label">{{ emptyLabelFor(row, col) }}</span>
									<CnCellRenderer
										v-else
										:value="cellValue(row, col)"
										:property="columnProperty(col)"
										:formatter="col.formatter || null"
										:formatterOptions="col.formatterOptions || null"
										:widget="col.widget || null"
										:widgetProps="col.widgetProps || undefined"
										:secondary="col.widget === 'avatar' ? secondaryValue(row, col) : ''"
										:format="columnFormat(col)"
										:row="row"
										:rowKey="rowKey" />
								</slot>
								<!-- A second, muted line under the value, from `col.secondary`:
								     a field key, a "{field} · {other}" template, or a function
								     of the row. Lets one column read "title" over "number ·
								     requester" without a custom cell. -->
								<span
									v-if="col.widget !== 'avatar' && secondaryValue(row, col)"
									class="cn-table-cell__secondary"
									data-testid="cn-cell-secondary">{{ secondaryValue(row, col) }}</span>
								<!-- A passage under the value, from `col.passage` (a field key),
								     with the row's `col.passageTerm` field marked wherever it
								     occurs: a search hit in a file's text. -->
								<span
									v-if="col.passage && passageParts(row, col).length > 0"
									class="cn-table-cell__secondary cn-table-cell__passage"
									data-testid="cn-cell-passage"><template v-for="(part, partIndex) in passageParts(row, col)"><mark v-if="part.hit" :key="partIndex" class="cn-table-cell__passage-hit">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template></span>
								<!-- A row that entered a file-content search through an attached
								     file names it (OpenRegister `@self.matchedFile`): plain text,
								     file name only, under the first cell. -->
								<span
									v-if="colIndex === titleColumnIndex && matchedFileOf(row)"
									class="cn-table-cell__secondary cn-table-cell__matched-file"
									data-testid="cn-row-matched-file">{{ matchedFileLabel(row) }}</span>
							</td>

							<!-- Row actions -->
							<td v-if="$slots['row-actions']"
								class="cn-table-col--actions"
								:class="[cellClass ? cellClass(row, { key: 'actions' }) : '']"
								@click.stop
								@auxclick.stop>
								<!-- @slot Per-row actions menu (e.g. a CnRowActions), scoped with { row }. Supplying it adds the trailing actions column. -->
								<slot name="row-actions" :row="row" />
							</td>
						</tr>
						<!-- A full-width row under each data row, for what belongs to
						     that row (its child records). Not draggable and not a drop
						     target: a reorder moves the data rows only. -->
						<tr
							v-if="$slots['row-detail']"
							class="cn-table-row-detail"
							data-testid="cn-row-detail"
							:data-testid-row-id="row[rowKey]">
							<td :colspan="totalColumns" class="cn-table-row-detail__cell">
								<!-- @slot Content under a data row, across the full width (e.g. that row's child records), scoped with { row }. -->
								<slot name="row-detail" :row="row" />
							</td>
						</tr>
					</template>
				</tbody>
			</table>
		</div>

		<!-- Optional footer. A `#footer` scoped slot lets a host render its own
		     footer link (e.g. a "+ New" create action or an always-shown
		     "View all") with its own click handler — useful when the widget runs
		     outside a vue-router context (the built-in link uses $router). When
		     no slot is given, the built-in "View all" control (folded from the
		     retired CnTableWidget) is shown for a `limit`-ed subset.

		     The control is a real link (with an href) when the router resolves
		     `viewAllRoute` to a URL, and a real button otherwise. An `<a>`
		     without an href has no link role and is not keyboard focusable
		     (WCAG 2.1.1, 4.1.2), so it is never rendered. -->
		<div
			v-if="$slots.footer || (viewAllRoute && totalRowCount > effectiveRows.length)"
			class="cn-data-table__footer">
			<!-- @slot Custom footer content, scoped with { total, shown } (defaults to the built-in "View all" link). -->
			<slot name="footer" :total="totalRowCount" :shown="effectiveRows.length">
				<a
					v-if="viewAllHref"
					class="cn-data-table__view-all"
					:href="viewAllHref"
					@click="onViewAll">
					{{ viewAllLabel }}
				</a>
				<button
					v-else
					type="button"
					class="cn-data-table__view-all"
					@click="onViewAll">
					{{ viewAllLabel }}
				</button>
			</slot>
		</div>
		<!-- `pageSize`: the board's pager under the rows, "4 of 7" and the
		     page buttons (DqCatalogus). -->
		<CnPagination
			v-if="pageSize > 0 && totalRowCount > pageSize"
			variant="board"
			class="cn-data-table__pager"
			:currentPage="currentPage"
			:totalPages="pageCount"
			:totalItems="totalRowCount"
			:currentPageSize="pageSize"
			data-testid="cn-data-table-pager"
			@pageChanged="currentPage = $event" />
	</div>
</template>

<script>
import { getCurrentUser } from '@nextcloud/auth'
import axios from '@nextcloud/axios'
import { translatePlural as n, translate as t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { NcCheckboxRadioSwitch, NcLoadingIcon } from '@nextcloud/vue'
import AlertCircleOutline from 'vue-material-design-icons/AlertCircleOutline.vue'
import ChevronDown from 'vue-material-design-icons/ChevronDown.vue'
import ChevronRight from 'vue-material-design-icons/ChevronRight.vue'
import ChevronUp from 'vue-material-design-icons/ChevronUp.vue'
import DragVertical from 'vue-material-design-icons/DragVertical.vue'
import FilterOutline from 'vue-material-design-icons/FilterOutline.vue'
import CnCardNotices from '../CnCardNotices/CnCardNotices.vue'
import CnPagination from '../CnPagination/CnPagination.vue'
import CnWidgetPlaceholder from '../CnWidgetPlaceholder/CnWidgetPlaceholder.vue'
import CnColumnFilterPopover from './CnColumnFilterPopover.vue'
import { useClickDragGuard } from '../../composables/useClickDragGuard.js'
import { normalizeLook } from '../../composables/useLook.js'
import innerHeading from '../../mixins/innerHeading.js'
import { useObjectStore } from '../../store/useObjectStore.js'
import { isAppInstalled } from '../../utils/appInstalled.js'
import { clearedColumnFilterParams, columnFilterDef, columnFilterParams, columnFilterState, isColumnFilterActive, isColumnSortable } from '../../utils/columnFilters.js'
import { computeField } from '../../utils/computeField.js'
import { bucketSectionsToTable, groupByDateBuckets } from '../../utils/dateBuckets.js'
import { fillTemplate, firstFilled, joinTemplateParts } from '../../utils/fillTemplate.js'
import { listText } from '../../utils/filterRangeLabel.js'
import { lensUnavailableText, readLensReports } from '../../utils/lensAvailability.js'
import { followLinkClick, openRowTarget, resolveHref } from '../../utils/linkNavigation.js'
import { takeRefObjects, withRefExtends } from '../../utils/listReadRefs.js'
import { localHeaderRows } from '../../utils/localHeaderRows.js'
import { nextSortState } from '../../utils/multiColumnSort.js'
import { nestRows } from '../../utils/nestRows.js'
import { readPath } from '../../utils/readPath.js'
import { cellsOf, fetchRowAggregates } from '../../utils/rowAggregate.js'
import { isNewTabClick, isNewTabHandled, isRowMiddleClick, markNewTabHandled, preventMiddleClickAutoscroll } from '../../utils/rowAuxClick.js'
import { ruleHolds } from '../../utils/rowClassRules.js'
import { rowGroupSections } from '../../utils/rowGroupSections.js'
import { DEFAULT_ROW_INDICATOR_CAP, indicatorApplies, resolveRowIndicators } from '../../utils/rowIndicators.js'
import { columnsFromSchema } from '../../utils/schema.js'
import { loadSecondaryRefs, rowWithRefs } from '../../utils/secondaryRefs.js'
import { valueFromList } from '../../utils/valueFromList.js'
import { CnCellRenderer } from '../CnCellRenderer/index.js'
import { CnIcon } from '../CnIcon/index.js'
import { CnLockIndicator } from '../CnLockIndicator/index.js'
import { CnStatusBadge } from '../CnStatusBadge/index.js'
import { CnUnreadMarker } from '../CnUnreadMarker/index.js'

// CnDataTable has no scoped styles of its own — its entire look lives in the
// shared table stylesheet. Import it here so the table is styled even when the
// consuming app does not pull in the library's global css/index.css.
import '../../css/table.css'

/**
 * The shared object store the reference cells read, or null when no Pinia is active.
 *
 * @return {object|null} The store.
 */
function refObjectStore() {
	try {
		return useObjectStore()
	} catch {
		return null
	}
}

/**
 * Whether a column is synthetic: added by a wrapping page (key `__…`, such as
 * CnIndexPage's follow column) rather than declared by the page's own columns.
 *
 * @param {object|string} column The column
 * @return {boolean} True for a `__`-keyed column object
 */
function isSyntheticColumn(column) {
	return Boolean(column) && typeof column === 'object' && typeof column.key === 'string' && column.key.startsWith('__')
}

/**
 * CnDataTable — Generic sortable data table for list views.
 *
 * Replaces the copy-pasted `<table class="viewTable">` HTML pattern found in
 * every list view across OpenRegister, Pipelinq, and Dossiq. Supports sorting,
 * row selection, custom cell rendering via scoped slots, loading states,
 * and empty states.
 *
 * Sorting: a plain click on a sortable header is single-sort (cycle asc → desc → cleared), unchanged from before.
 * Shift+click (or Shift+Enter on a focused header) appends the column as a secondary/tertiary sort key, capped at 3, with numbered priority badges (1, 2, 3) once two or more rendered, sortable columns are sorted.
 * A sort key whose column is not rendered, or not sortable, still sorts, but is not counted or numbered, and `aria-sort` goes to the first sort key whose column is rendered and sortable.
 * Pass `sortKeys: [{key, order}, ...]` for multi-sort (falls back to the legacy `sortKey`/`sortOrder` props when empty).
 * The `sort` event payload is extended, not replaced: `{key, order}` still mirrors the primary key exactly as before; a new `keys` field carries the full ordered list.
 * See `src/utils/multiColumnSort.js` for the state machine.
 *
 * When a `schema` prop is provided, columns are auto-generated from schema
 * properties and cells render through CnCellRenderer for type-aware formatting
 * (dates, booleans, UUIDs, enums, etc.). Scoped slots still override individual
 * columns when needed.
 *
 * Manual columns (backwards compatible)
 * ```vue
 * <CnDataTable
 *   :columns="[
 *     { key: 'name', label: 'Name', sortable: true },
 *     { key: 'email', label: 'Email' },
 *   ]"
 *   :rows="clients"
 *   @row-click="openClient" />
 * ```
 *
 * Schema-driven (auto columns)
 * ```vue
 * <CnDataTable :schema="schema" :rows="objects" />
 * ```
 *
 * Schema with overrides and custom cell
 * ```vue
 * <CnDataTable
 *   :schema="schema"
 *   :exclude-columns="['description']"
 *   :column-overrides="{ status: { width: '200px' } }"
 *   :rows="objects">
 *   <template #column-status="{ row, value }">
 *     <QuickStatusDropdown :case-obj="row" />
 *   </template>
 * </CnDataTable>
 * ```
 */

/**
 * Column keys that name an object's system dates in OpenRegister's `@self`
 * block. A column may declare one as its key (`@self.created`); it renders as
 * a date-time although the schema has no property behind it.
 *
 * @type {string[]}
 */
const SYSTEM_DATE_KEYS = ['@self.created', '@self.updated', '@self.published', '@self.depublished']

/**
 * Whether a column's aggregate is read from the host app's endpoint.
 *
 * @param {object} col The column.
 * @return {boolean} True for `aggregate.endpoint` with `aggregate.key`.
 */
function isEndpointAggregate(col) {
	const agg = col && col.aggregate
	return !!agg && typeof agg.endpoint === 'string' && agg.endpoint !== '' && typeof agg.key === 'string' && agg.key !== ''
}

/** The tile tones the board look draws for a row's leading icon. */
const ROW_ICON_TONES = ['primary', 'teal', 'neutral', 'warning']

/** Below this width of its own box (px) the table draws its rows as cards. */
const NARROW_BREAKPOINT = 600

/**
 * Whole days from a date to now, never negative; '' when the value is no date.
 *
 * @param {string|number|null|undefined} value An ISO date or timestamp.
 * @param {number} [now] The clock in ms (tests only).
 * @return {number|string} The days, or ''.
 */
function daysSince(value, now = Date.now()) {
	if (value === null || value === undefined || value === '') {
		return ''
	}
	const at = new Date(value).getTime()
	if (Number.isNaN(at)) {
		return ''
	}
	return Math.max(0, Math.floor((now - at) / (24 * 3600 * 1000)))
}

/**
 * Whether an actions cell holds only a closed, icon-only actions menu: the
 * NcActions popover root (`action-item--default-popover`) with its one toggle
 * button and no text (no `menuName`). The stylesheet sizes the actions column
 * for exactly that, so such a cell needs no width read. Inline actions
 * (`action-items`), a single action drawn as a button and a named menu are
 * still measured. Cheap: it reads the DOM tree, not the layout.
 *
 * @param {Element} cell The row's actions cell.
 * @return {boolean} True when the cell holds nothing but that menu.
 */
function holdsOnlyActionsMenu(cell) {
	if (cell.children.length !== 1) {
		return false
	}
	const only = cell.children[0]
	return !!only.classList
		&& only.classList.contains('action-item--default-popover')
		&& only.querySelectorAll('button, a').length <= 1
		&& (only.textContent || '').trim() === ''
}

export default {
	name: 'CnDataTable',

	components: {
		CnCardNotices,
		CnWidgetPlaceholder,
		NcLoadingIcon,
		NcCheckboxRadioSwitch,
		CnCellRenderer,
		CnColumnFilterPopover,
		CnIcon,
		CnLockIndicator,
		CnStatusBadge,
		CnPagination,
		CnUnreadMarker,
		AlertCircleOutline,
		ChevronDown,
		ChevronRight,
		DragVertical,
		ChevronUp,
		FilterOutline,
	},

	mixins: [innerHeading],

	inject: {
		/**
		 * Consumer translation function, provided by CnAppRoot as
		 * `cnTranslate: this.translate` (bound to the host app's id, e.g.
		 * `t.bind(null, 'docudesk')`). Column headers come from schema
		 * property titles, which are authored in English as the canonical
		 * source (API predictability); the visible label is resolved through
		 * this function so it follows the user's language, with the English
		 * source key living in each app's l10n files. Defaults to identity
		 * when the table is used standalone (no CnAppRoot ancestor).
		 */
		cnTranslate: { default: () => (key) => key },
		/**
		 * Cell-formatter registry, provided by CnAppRoot (`cnFormatters`): a
		 * column's `secondaryFormatter` draws its second line through it.
		 */
		cnFormatters: { default: () => ({}) },
		/** The page's expression evaluator (sandboxed-code-frame D9), provided by CnPageRenderer. */
		cnExpressionEvaluator: { default: null },
		/** The look CnAppRoot provides. Under `board` the table is the white card of the screens. */
		cnLook: { default: 'nextcloud' },
	},

	props: {
		/**
		 * The table's state banners, above the rows (R1): each a `notice`
		 * content (`{ variant, role?, layout?, title?, text, actions?,
		 * dismissible?, visibleWhen? }`), such as a source that is down or
		 * a bulk move that was partly done.
		 *
		 * @type {Array<object>}
		 */
		notices: {
			type: Array,
			default: () => [],
		},

		/**
		 * Column definitions (manual mode).
		 * Not required when `schema` is provided.
		 * Each entry may be a full column object OR a bare string key; bare strings
		 * are normalised to `{ key, label }` by `effectiveColumns` so manifest-driven
		 * pages that pass `config.columns` as a string array work without extra mapping.
		 *
		 * `description` renders as the header cell's tooltip and marks the label with a
		 * dotted underline, so a column whose meaning is not obvious from its name (a
		 * maturity level, a computed score, a domain term) can explain itself where the
		 * reader is looking. `columnsFromSchema` fills it from the JSON Schema property
		 * description automatically, so schema-driven tables get it for free.
		 *
		 * `labelHidden` keeps a column's name for a screen reader and draws no
		 * header text, for a column that reads by itself (a status dot).
		 *
		 * `secondary` draws a second, muted line under the cell's value: a field
		 * key (`"number"`), a template with `{field}` placeholders
		 * (`"{number} · {requester}"`, dotted paths allowed; `{startAt|weekday}`
		 * formats through `fillTemplate`), or a function of the row. Empty fields leave their placeholder blank; a line that
		 * resolves to nothing is not drawn. `secondaryLabels` names a field's
		 * values on that line, `{ field: { value: label, '*': label } }`
		 * (i18n keys; `'*'` for any other value; `{n}` in a label is the value,
		 * so a count reads `{ '1': 'One open case', '*': '{n} open cases' }`).
		 *
		 * A list field on that line (`surfaces: ['site', 'portal']`) names each
		 * value through `secondaryLabels` and reads as a list in the page's
		 * language ("website en Mijn Zuiddrecht").
		 *
		 * `valueWhen` (`[{ when, value }]`, `when` a row condition or a list of
		 * them, as `rowClass` takes) names what the cell holds by the row's
		 * fields: the first rule that holds gives the value, which the cell then
		 * draws as any value (a `badge` maps it through `colorMap` and its
		 * labels). No rule holding leaves the stored value.
		 *
		 * `secondary` may also list templates: the first whose fields all hold
		 * a value is drawn. `secondaryRefs` (`{ alias: { field, register,
		 * schema, counts } }`) reads the records a row points at, once per id,
		 * so the line can name them (`{segment.name}`); `counts` adds, per
		 * referenced record, a count aggregate of what points at it. An alias
		 * with `self: true` is the row itself: its `counts` count what points at
		 * the row, batched over the rows. One template over references keeps
		 * `secondaryLabels`, as a line without references does.
		 *
		 * `passage` (a field key) draws a passage under the value, in the secondary look, with every occurrence of the row's `passageTerm` field marked (a search hit in a file's text). `secondaryFormatter` names a host cell formatter (`cnFormatters`)
		 * whose answer for the cell is the second line, with
		 * `secondaryFormatterOptions` as its options; it wins over `secondary`.
		 *
		 * `firstOf` (a list of fields, dotted paths allowed) shows the first that
		 * holds a value, instead of the column's key.
		 *
		 * `link: true` makes that column the one that names the row: it carries
		 * the row link and the title look. Without it the first column does.
		 *
		 * `align: 'right'` (or `'end'`) puts the column at the end of its cells,
		 * header included, as `class: 'cn-table-col--end'` does.
		 *
		 * `emptyValueBy` (`{ field, values }`) names what an empty cell holds by
		 * another field of the row, translated; it goes before `emptyValue`.
		 * `emptyValue` is what a row without a value holds in that column, so a
		 * `badge` column draws a pill on every row. `emptyLabel` is the words an
		 * empty cell reads, translated, as plain text past the format.
		 *
		 * @type {Array<{key: string, label: string, description: string, sortable: boolean, width: string, align: ('left'|'right'|'end'), class: string, cellClass: string, link: boolean, secondary: (string|((row: object) => string)), secondaryLabels: object, emptyValue: unknown}|string>}
		 */
		columns: {
			type: Array,
			default: () => [],
		},

		/**
		 * Optional leading icon shown at the start of every row. Either a static
		 * MDI icon name (PascalCase, e.g. `'FileDocumentOutline'`) applied to all
		 * rows, or a function `(row) => iconName` to vary it per row. The icon is
		 * resolved through the shared CnIcon registry. Unset = no icon column.
		 *
		 * An object `{ field, icons, tones?, icon? }` picks the icon by a field
		 * of the row (`icons[value]`, else `icon`) and its tile tone by the same
		 * value (`tones[value]`, else `rowIconTone`), as a manifest can declare.
		 *
		 * @type {string | ((row: object) => string) | {field: string, icons: object, tones?: object, icon?: string} | null}
		 */
		rowIcon: {
			type: [String, Function, Object],
			default: null,
		},

		/**
		 * The tone of the leading icon's tile in the board look: `primary`
		 * (default), `teal` or `neutral` (DqOrganisaties draws a teal tile).
		 *
		 * @type {string}
		 */
		rowIconTone: {
			type: String,
			default: 'primary',
		},

		/**
		 * State indicators a page declares for its rows. Each entry is
		 * `{ id, field, equals?, in?, icon, text, tooltip? }`: `field` is a
		 * dotted path on the row, the condition is `equals`, `in`, or plain
		 * truthiness when neither is given, `icon` is a CnIcon name, and `text`
		 * is the text alternative. An entry without `text` does not render,
		 * because an icon with no text is colour and shape alone.
		 *
		 * The page declares which indicators exist. A record cannot add one the
		 * page has not declared, however it is shaped. A page declaring none
		 * renders its rows exactly as before.
		 *
		 * @type {Array<{id?: string, field: string, equals?: (string|number|boolean|null), in?: Array, icon?: string, text: string, tooltip?: string}>}
		 */
		rowIndicators: {
			type: Array,
			default: () => [],
		},

		/**
		 * How many declared indicators render on the row itself. The rest are
		 * available from `indicatorsFor(row).overflow` for the row menu.
		 *
		 * @type {number}
		 */
		rowIndicatorCap: {
			type: Number,
			default: DEFAULT_ROW_INDICATOR_CAP,
		},

		/**
		 * Schema object with `properties` field (schema-driven mode).
		 * When provided, columns are auto-generated from schema properties.
		 */
		schema: {
			type: Object,
			default: null,
		},

		/** Per-column overrides when using schema mode: { key: { width, label, sortable, ... } } */
		columnOverrides: {
			type: Object,
			default: () => ({}),
		},

		/** Column keys to exclude when using schema mode */
		excludeColumns: {
			type: Array,
			default: () => [],
		},

		/** Column keys to include when using schema mode (whitelist) */
		includeColumns: {
			type: Array,
			default: null,
		},

		/** Row data array. Each row should have a unique identifier (see rowKey). */
		rows: {
			type: Array,
			default: () => [],
		},

		/** Whether data is loading (shows loading spinner) */
		loading: {
			type: Boolean,
			default: false,
		},

		/** Current sort column key */
		sortKey: {
			type: String,
			default: null,
		},

		/** Current sort order: 'asc', 'desc', or null (no sort) */
		sortOrder: {
			type: String,
			default: 'asc',
			validator: (v) => v === null || ['asc', 'desc'].includes(v),
		},

		/**
		 * Ordered multi-column sort state: `[{ key, order }, ...]` (priority
		 * order, 0 to 3 entries). Optional — when empty (the default), the
		 * table falls back to the legacy `sortKey`/`sortOrder` props, so
		 * single-sort hosts are completely unaffected. Shift+click a
		 * sortable header to append/cycle a secondary or tertiary key (see
		 * `src/utils/multiColumnSort.js`).
		 *
		 * @type {Array<{key: string, order: 'asc'|'desc'}>}
		 */
		sortKeys: {
			type: Array,
			default: () => [],
		},

		/** Whether rows can be selected with checkboxes */
		selectable: {
			type: Boolean,
			default: false,
		},

		/** Array of currently selected row IDs */
		selectedIds: {
			type: Array,
			default: () => [],
		},

		/** Property name used as unique row identifier */
		rowKey: {
			type: String,
			default: 'id',
		},

		/** Text shown when there are no rows */
		emptyText: {
			type: String,
			default: () => t('nextcloud-vue', 'No items found'),
		},

		/**
		 * A link under the empty state: `{ label, route }`, `route` a URL or a
		 * vue-router location, `label` through the host's translate ("Add a
		 * lead"). Null (the default) shows the empty text alone, as before.
		 *
		 * @type {{label: string, route: (string|object)}|null}
		 */
		emptyAction: {
			type: Object,
			default: null,
		},

		/**
		 * App wording for an unavailable personal lens in self-fetch mode,
		 * keyed `<lens>.<reason>` (`recent.audit-trail-disabled`) or
		 * `<reason>`. Without it the library's object-neutral text is shown
		 * when the response reports `@self.lenses.<lens>.available: false`.
		 *
		 * @type {{[key: string]: string}|null}
		 * @spec openspec/specs/personal-lens-availability/spec.md#requirement-an-unavailable-lens-explains-its-empty-page
		 */
		lensReasonTexts: {
			type: Object,
			default: null,
		},

		/**
		 * Function naming a row's mark: `(row) => 'overdue'|'soon'|'ok'|'muted'|null`.
		 * A named row draws a 4px bar at its start in that state's colour
		 * (`--cn-row-mark-overdue`, `--cn-row-mark-soon`, `--cn-row-mark-ok`,
		 * `--cn-row-mark-muted`);
		 * null or any other value draws none. Decorative only: the state must
		 * also be readable in the row's cells.
		 *
		 * @type {Function|null}
		 */
		rowMark: {
			type: Function,
			default: null,
		},

		/** Function returning CSS class(es) for a row: (row) => string|object */
		rowClass: {
			type: Function,
			default: null,
		},

		/** Function returning CSS class(es) for a data cell: (row, col) => string|object */
		cellClass: {
			type: Function,
			default: null,
		},

		/** Whether to constrain table height and make it scrollable */
		scrollable: {
			type: Boolean,
			default: false,
		},

		/**
		 * Draw the loading state as `CnWidgetPlaceholder` rows of this shape
		 * (`rows`, `dated`, `marked`, `timed`, ...) instead of the spinner, so a
		 * list in a dashboard widget waits in the layout it loads into. Empty
		 * keeps the spinner.
		 */
		loadingPlaceholder: {
			type: String,
			default: '',
		},

		/** How many placeholder rows `loadingPlaceholder` draws; null fills the space. */
		loadingRows: {
			type: Number,
			default: null,
		},

		/** Text shown while loading */
		loadingText: {
			type: String,
			default: () => t('nextcloud-vue', 'Loading…'),
		},

		/**
		 * Accessible name for the select-all checkbox in the header row.
		 * Used as the checkbox's `aria-label` so screen readers announce a
		 * named control (WCAG 4.1.2). Defaults to the lib's translation of
		 * "Select all rows".
		 */
		selectAllLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Select all rows'),
		},

		/**
		 * Accessible name for a per-row select checkbox. Used as the
		 * checkbox's `aria-label` so screen readers announce a named control
		 * (WCAG 4.1.2). A string names every row alike; a function
		 * `(row) => string` names each row by its own content ("Select entity
		 * Jan"), so a list of checkboxes is not a list of identical names.
		 * Defaults to the lib's translation of "Select row".
		 *
		 * @type {string | ((row: object) => string)}
		 */
		selectRowLabel: {
			type: [String, Function],
			default: () => t('nextcloud-vue', 'Select row'),
		},

		/**
		 * A leading check column that completes a row from the table, apart
		 * from the selection column: `{ field, doneValue, titleKey? }`. A row is
		 * checked while `row[field] === doneValue`; the box is a 44 px button
		 * labelled "{title} afronden" / "{title} heropenen" and emits
		 * `row-check`. The table saves nothing itself: the host saves the row.
		 *
		 * @type {{field: string, doneValue: (string|number|boolean), titleKey?: string}|null}
		 */
		rowCheck: {
			type: Object,
			default: null,
		},

		/**
		 * Optional card title rendered in a header above the table. When set, the
		 * table reads as a self-contained card (the container's own border/radius
		 * is the card chrome). Folded in from the retired CnTableWidget.
		 */
		title: {
			type: String,
			default: '',
		},

		/**
		 * Draw an unread record (`@self.unread`) in bold with the unread dot.
		 * Off, every row reads alike whatever its read state.
		 *
		 * @spec openspec/specs/index-list-board-look/spec.md#requirement-unread-rows-are-marked-only-where-the-reader-asked-for-them
		 */
		showUnread: {
			type: Boolean,
			default: true,
		},

		/**
		 * How the board look draws the title column: `link` (the default) is
		 * the 15px weight 600 underlined title of the DqZaken board; `plain` is
		 * the 15px bold title without an underline and a 13px muted secondary
		 * line, as the PqTickets and OcPublicaties boards draw it; `text` is an
		 * ordinary cell, for a log table whose first column is a date
		 * (DqZaakContact); `strong` is the cell's own size at weight 600 in the
		 * main ink without an underline, the name column of a card's list
		 * (DqZaaktypeStatussen). The row stays clickable either way. The
		 * Nextcloud look ignores it.
		 *
		 * @spec openspec/specs/index-list-board-look/spec.md#requirement-a-row-title-can-be-plain-text
		 * @spec openspec/specs/board-log-table-plain-cells/spec.md#requirement-a-tables-title-column-can-read-as-plain-text
		 */
		rowTitle: {
			type: String,
			default: 'link',
			validator: (value) => ['link', 'plain', 'text', 'strong'].includes(value),
		},

		/**
		 * Drop the container's card chrome (border, radius, shadow) so the table
		 * sits flush inside a parent that already provides a card (e.g. a
		 * CnWidgetWrapper dashboard slot). Folded in from CnTableWidget.
		 */
		borderless: {
			type: Boolean,
			default: false,
		},

		/**
		 * Frame a table that sits straight in a card, as the Pipelinq POS boards
		 * draw it (PqKassa "Aankoopgeschiedenis"): a 1px frame with an 8px
		 * radius, 18px outer cell insets and a rule under the head and every row
		 * but the last. Board look only; the Nextcloud look ignores it.
		 *
		 * @spec openspec/specs/data-table-framed/spec.md#requirement-a-data-table-in-a-card-can-be-framed
		 */
		framed: {
			type: Boolean,
			default: false,
		},

		/**
		 * Fill the height of the parent (a flex-column card / widget content
		 * area) so the optional `#footer` is pushed to the bottom instead of
		 * floating directly under a short list. When the list is long enough to
		 * overflow, the footer stays pinned via its sticky rule. No-op outside a
		 * height-constrained parent. Opt-in so ordinary in-flow tables are
		 * unaffected.
		 */
		fillHeight: {
			type: Boolean,
			default: false,
		},

		/**
		 * How many data columns are pinned to the start of the table. They (and the
		 * selection and icon columns, which are pinned whenever any column is) stay
		 * in view when the table scrolls sideways.
		 */
		pinnedCount: {
			type: Number,
			default: 0,
		},

		/**
		 * Let the reader drag rows into another order. A drop emits `row-move`
		 * with the row and its old and new index; the host stores the order.
		 */
		reorderable: {
			type: Boolean,
			default: false,
		},

		/**
		 * Show the rows in sections by one field, each opened by a head row
		 * that names the group (`config.rowGroups` on an index page):
		 * `{ field, source?: { url, path? }, groups?, keyField?, titleField?,
		 * descriptionField?, metaTemplate?, ungroupedTitle? }`. The records
		 * that describe the groups come from `groups`, or from a GET of
		 * `source.url` (a Nextcloud path, read at `source.path`, default
		 * `results`); each is matched on `keyField` (default `id`) and gives
		 * the head its `titleField` (default `title`), `descriptionField`
		 * (default `description`) and `metaTemplate` line, filled from the
		 * record plus `{count}`. Sections follow the records' order; rows
		 * without a value come last under `ungroupedTitle`.
		 *
		 * @spec openspec/changes/archive/2026-12-05-table-row-groups/specs/index-page/spec.md#requirement-a-table-can-show-its-rows-in-sections-by-a-field
		 * @type {object|null}
		 */
		rowGroups: {
			type: Object,
			default: null,
		},

		/**
		 * Show the rows in date buckets (`config.dateBuckets` on an index page):
		 * `{ field, buckets: [{ key, label, before? }], noDateLabel? }`. A
		 * bucket ends `before` days after the start of today (0: before today,
		 * 7: before the same day next week); one without `before` takes the
		 * rest. Ignored when `rowGroups` is set or the table is `reorderable`.
		 *
		 * @spec openspec/changes/computed-fields-and-buckets/specs/computed-fields/spec.md#requirement-an-index-can-group-rows-into-buckets
		 * @type {{field: string, buckets: Array<{key: string, label: string, before: number}>, noDateLabel: string}|null}
		 */
		dateBuckets: {
			type: Object,
			default: null,
		},

		/**
		 * The row field that names a row's parent row (`config.parentField` on an
		 * index page). A child row is shown under its parent, indented, and a
		 * parent has a toggle that folds its children. Within a `rowGroups`
		 * section when both are set; a parent that is not among the rows leaves
		 * its children as top rows. Off while `reorderable` is on.
		 *
		 * @spec openspec/changes/index-grouping/specs/index-page/spec.md#requirement-an-index-page-folds-child-rows-under-their-parent
		 * @type {string}
		 */
		parentField: {
			type: String,
			default: '',
		},

		/**
		 * Hide the column-header row (`<thead>`). Useful for compact dashboard
		 * list widgets that want a plain bordered-row list without column labels.
		 */
		hideHeader: {
			type: Boolean,
			default: false,
		},

		/**
		 * Switch the table to `table-layout: fixed`, making each column's `width`
		 * authoritative instead of a hint the browser may override. Opt in when a
		 * column's content would otherwise dictate the layout — a long unbreakable
		 * value (a PHP FQCN, a UUID) widens its column under the default auto
		 * layout and can render past the cell box into its neighbour, while any
		 * column left unsized soaks up all remaining width. Cells also break long
		 * words rather than overflowing. Columns with no `width` share whatever
		 * space is left, so size every column when you want exact control.
		 *
		 * @type {boolean}
		 */
		fixedLayout: {
			type: Boolean,
			default: false,
		},

		/**
		 * Fit the table to its container instead of letting it grow past it.
		 * One column takes the room that is left and cuts its text with an
		 * ellipsis (the full value stays in the tooltip); every other column
		 * keeps its content on one line at its own width, so trailing columns
		 * such as a date stay visible in a narrow tile. The column that grows
		 * is the first with `grow: true`, else the one keyed `title` or `name`,
		 * else the first column. CnWidgetObjectTable turns this on.
		 *
		 * @type {boolean}
		 * @spec openspec/specs/narrow-object-table-widgets/spec.md#requirement-a-narrow-object-table-keeps-its-trailing-columns-in-view
		 */
		fitWidth: {
			type: Boolean,
			default: false,
		},

		/**
		 * On a phone-width screen (up to 600px), draw every row as a stacked
		 * block: one line per cell with its column name before the value, the
		 * header row hidden, the row actions full width. Wider screens keep
		 * the table. Off by default.
		 *
		 * @type {boolean}
		 * @spec openspec/specs/data-table-stack-on-phone/spec.md#requirement-a-table-can-stack-its-rows-on-a-phone
		 */
		stackOnPhone: {
			type: Boolean,
			default: false,
		},

		/**
		 * When the table's own box is narrower than 600px, draw every row as a
		 * card: the column that names the row as its heading, the other cells
		 * as label and value lines, the selection box and row actions inside
		 * the card. It follows the container, not the screen, so a narrow split
		 * pane shows cards on a wide screen too. On by default; `false` keeps
		 * the table. A `fitWidth` table keeps its fitted layout.
		 *
		 * @type {boolean}
		 * @spec openspec/specs/phone-width-layout/spec.md#requirement-a-narrow-table-shows-its-rows-as-cards
		 */
		stackOnNarrow: {
			type: Boolean,
			default: true,
		},

		/**
		 * Max number of rows to display. When the total exceeds it, only the first
		 * `limit` render and the "View all" footer appears (with `viewAllRoute`).
		 * 0 = show all. Folded in from CnTableWidget.
		 */
		limit: {
			type: Number,
			default: 0,
		},

		/**
		 * Rows per page. Above 0 the table shows one page of its rows and the
		 * board's pager under them ("4 of 7", page buttons, Next) once there is
		 * more than one page. Pages the rows the table holds; 0 (the default)
		 * shows them all, or the first `limit`.
		 *
		 * @spec openspec/specs/object-table/spec.md#requirement-an-object-table-can-page-its-rows
		 */
		pageSize: {
			type: Number,
			default: 0,
		},

		/**
		 * vue-router route object for the "View all" footer link. The footer only
		 * shows when set AND the rows are a `limit`-ed subset. Folded in from CnTableWidget.
		 *
		 * @type {object|null}
		 */
		viewAllRoute: {
			type: Object,
			default: null,
		},

		/** Pre-translated "View all" footer label. */
		viewAllLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'View all'),
		},

		/**
		 * Self-fetch mode (folded from CnTableWidget): the OpenRegister register
		 * id/slug. When `register` + `schemaId` are set and no `rows` are passed,
		 * the table fetches `/apps/openregister/api/objects/{register}/{schemaId}`.
		 *
		 * @type {string|number|null}
		 */
		register: {
			type: [String, Number],
			default: null,
		},

		/**
		 * Self-fetch mode (folded from CnTableWidget): the OpenRegister schema
		 * id used together with `register`. (Distinct from the `schema` prop,
		 * which is a JSON Schema object for column generation.)
		 *
		 * @type {string|number|null}
		 */
		schemaId: {
			type: [String, Number],
			default: null,
		},

		/**
		 * Extra query parameters sent with the self-fetch request (register +
		 * schemaId mode) — e.g. a resolved filter map, `_order[field]` ordering,
		 * or `_limit`. Changing it re-triggers the self-fetch, so a host widget
		 * (CnWidgetObjectTable's declarative `source`) can drive filtering and
		 * ordering without re-implementing the fetch. Ignored when external
		 * `rows` are supplied.
		 *
		 * @type {object|null}
		 */
		fetchParams: {
			type: Object,
			default: null,
		},

		/**
		 * Convenience navigation (folded from CnTableWidget): a function that
		 * receives a row and returns the vue-router route it opens. When set,
		 * each row renders as a real link to that route, stretched over the
		 * row: a click navigates there (the `row-click` event still fires), and
		 * a ctrl/cmd/shift or middle click opens it in a new tab. A table whose
		 * row click selects (`selectable` without `rowClickToView`) gets no link.
		 *
		 * @type {((row: object) => object)|null}
		 */
		rowClickRoute: {
			type: Function,
			default: null,
		},

		/**
		 * When true, a row-body click emits `row-click` (for navigation) even
		 * while `selectable` — selection then happens only via the checkbox
		 * column. Lets "click row = open, tick box = select" coexist. Default
		 * false keeps the legacy behaviour (selectable rows select on body click).
		 *
		 * @type {boolean}
		 */
		rowClickToView: {
			type: Boolean,
			default: false,
		},

		/**
		 * Show a filter button in every header whose column can filter (see
		 * `columnFilterDef`): enum, boolean, text, number, date and reference
		 * columns backed by a schema property. A column opts out with
		 * `filterable: false`. Applying a filter emits `column-filter`; the
		 * host owns the filter state and passes it back as `activeFilters`.
		 *
		 * @spec openspec/specs/cn-data-table/spec.md#requirement-every-backed-column-filters-from-its-header
		 */
		filterable: {
			type: Boolean,
			default: false,
		},

		/**
		 * The schema the header filters read instead of `schema`: a page that
		 * filters through other fields than the rows' own (a named source's
		 * search fields) hands them here. Null: the header filters read `schema`.
		 *
		 * @spec openspec/specs/index-page/spec.md#requirement-a-named-source-can-filter-from-its-column-headers-through-its-search-fields
		 */
		filterSchema: {
			type: Object,
			default: null,
		},

		/**
		 * Draw the active header filters as removable chips above the table.
		 * A host that lists them itself (the index page's board Active line)
		 * turns this off, so a filter is not shown twice.
		 *
		 * @spec openspec/specs/cn-data-table/spec.md#requirement-a-host-that-lists-the-active-filters-itself-turns-the-table-chips-off
		 */
		filterChips: {
			type: Boolean,
			default: true,
		},

		/**
		 * The active filter map, `{ paramKey: values[] }`: the same map the
		 * facet sidebar writes, so a header filter and a sidebar filter on one
		 * field show the same state.
		 */
		activeFilters: {
			type: Object,
			default: () => ({}),
		},

		/** Register slug a reference column's filter searches in when the column names none. */
		filterRegister: {
			type: String,
			default: '',
		},

		/**
		 * Sort and filter the `rows` the table holds from its own headers, in
		 * the browser: for a table that holds every row (a settings table read
		 * from an app endpoint) and has no host keeping the state. `sort` and
		 * `column-filter` still emit; `sortKey`, `sortKeys` and `activeFilters`
		 * are not read.
		 *
		 * @spec openspec/specs/cn-data-table/spec.md#requirement-a-table-can-sort-and-filter-the-rows-it-holds
		 */
		localHeaders: {
			type: Boolean,
			default: false,
		},
	},

	emits: ['row-click', 'row-aux-click', 'row-context-menu', 'row-move', 'select', 'select-all', 'sort', 'view-all', 'column-filter', 'notice-action', 'notice-dismiss', 'row-check', 'cell-edit'],

	setup() {
		// Tell a deliberate row click apart from a text-selection drag.
		return useClickDragGuard()
	},

	data() {
		return {
			/** Index of the row being dragged, or -1. */
			dragFromIndex: -1,
			/** Index of the row a drag is over, or -1. */
			dragOverIndex: -1,
			/** Left offsets (px) of the leading pinned cells, measured from the header. */
			pinOffsets: [],
			/**
			 * Width (px) the row-actions column needs for its widest cell, or
			 * null while the stylesheet's width holds every cell's actions.
			 */
			actionsColumnWidth: null,
			/** Key of the column whose filter panel is open, or ''. */
			openFilterKey: '',
			/** The open filter button's bounding rect, to place the panel. */
			filterAnchorRect: null,
			/**
			 * Resolved aggregate-column values, keyed by `String(row[rowKey])`
			 * then by column key. Populated by `loadAggregates()` for columns
			 * that declare `aggregate` (see CnIndexPage's manifest config).
			 *
			 * @type {{[rowId: string]: {[colKey: string]: number}}}
			 */
			aggregateValues: {},
			/**
			 * Answers of `expression` columns from the page's evaluator, by row
			 * id then column key: `{ value }` or `{ error }`.
			 */
			expressionValues: {},
			/** The records that describe the `rowGroups` sections, once read. */
			rowGroupRecords: [],
			/** Keys of the parent rows (`parentField`) the user folded. */
			foldedParents: [],
			/**
			 * Records the secondary lines reference, by column key, then alias,
			 * then id. Populated by `loadSecondaryRefLines()`.
			 *
			 * @type {{[colKey: string]: {[alias: string]: {[id: string]: object}}}}
			 */
			secondaryRefValues: {},
			/** Monotonic id of the latest `loadSecondaryRefLines()` batch. */
			secondaryRefRequestId: 0,
			/**
			 * Columns whose endpoint aggregate answered `available: false`, by
			 * column key; such a column is not drawn.
			 *
			 * @type {{[colKey: string]: boolean}}
			 */
			aggregateUnavailable: {},
			/**
			 * Whether the table currently overflows its scrollport horizontally.
			 * Drives the keyboard tab stop on `.cn-data-table__scroll`; see the
			 * comment on that element.
			 *
			 * @type {boolean}
			 */
			isScrollable: false,
			/**
			 * Whether the table's box is narrower than the card breakpoint
			 * (600px), measured by the ResizeObserver; see `stackOnNarrow`.
			 *
			 * @type {boolean}
			 */
			isNarrow: false,
			/** True while a batch of aggregate-count requests is in flight. */
			aggregateLoading: false,
			/** Monotonic id used to discard a stale aggregate batch when `rows` changes mid-flight. */
			aggregateRequestId: 0,
			/** Rows fetched in self-fetch mode (register + schemaId). */
			fetchedRows: [],
			// localHeaders: the header sort keys and filter map the table keeps itself.
			localSortKeys: [],
			localFilters: {},
			/** The page shown under `pageSize`. */
			currentPage: 1,
			/** Personal-lens reports (`@self.lenses`) of the latest self-fetch response. */
			fetchedLenses: {},
			/** True while a self-fetch request is in flight. */
			selfFetchLoading: false,
		}
	},

	computed: {
		/**
		 * The empty-state link's href, or '' when there is none to show.
		 *
		 * @return {string}
		 */
		emptyActionHref() {
			const action = this.emptyAction
			if (!action || typeof action.label !== 'string' || action.label === '' || !action.route) {
				return ''
			}
			return resolveHref(action.route, this.$router)
		},

		/**
		 * The row-actions header cell's width when its cells need more than
		 * the stylesheet gives (see `measureActionsColumn`).
		 *
		 * @return {object|undefined} An inline width and min-width, or nothing.
		 * @spec openspec/specs/index-row-inline-actions/spec.md#requirement-the-actions-column-holds-its-inline-buttons
		 */
		actionsColumnStyle() {
			if (this.actionsColumnWidth === null) {
				return undefined
			}
			const width = `${this.actionsColumnWidth}px`
			return { width, minWidth: width }
		},

		/**
		 * The leading icon tile's tone, one the board look draws.
		 *
		 * @return {string} `primary`, `teal`, `neutral` or `warning`.
		 * @spec openspec/changes/archive/2026-12-05-board-row-icon-tile/specs/data-table/spec.md#requirement-a-board-tables-leading-icon-sits-on-a-tile
		 */
		iconTone() {
			return ROW_ICON_TONES.includes(this.rowIconTone) ? this.rowIconTone : 'primary'
		},

		/**
		 * Whether the table is drawn as the board look's white card.
		 *
		 * @return {boolean}
		 */
		isBoardLook() {
			return normalizeLook(this.cnLook) === 'board'
		},

		/**
		 * The accessible name of the row-actions column.
		 *
		 * @return {string}
		 */
		actionsColumnLabel() {
			return t('nextcloud-vue', 'Actions')
		},

		/**
		 * Why the self-fetched list is empty when a personal lens could not
		 * answer (openregister#4514), or `''` to keep `emptyText`. Only the
		 * table's own fetch reports: external `rows` carry no report.
		 *
		 * @return {string}
		 * @spec openspec/specs/personal-lens-availability/spec.md#requirement-an-unavailable-lens-explains-its-empty-page
		 */
		lensReasonText() {
			if (this.rows && this.rows.length > 0) {
				return ''
			}
			const text = lensUnavailableText(this.fetchedLenses, this.lensReasonTexts)
			return text ? this.translateLabel(text) : ''
		},

		/** @return {number} Leading cells before the data columns (selection, icon). */
		/**
		 * The key of the column that takes the spare width under `fitWidth`:
		 * the first with `grow: true`, else `title` or `name`, else the first.
		 *
		 * @return {string|null} The column key, or null when not fitting.
		 * @spec openspec/specs/narrow-object-table-widgets/spec.md#requirement-a-narrow-object-table-keeps-its-trailing-columns-in-view
		 */
		/**
		 * The column that names the row: it carries the row link, the title
		 * look and the unread, lock and indicator marks. The first column with
		 * `link: true`, else the first column (DqTeamwachtrij puts the waiting
		 * time first and links the case title in the second).
		 *
		 * @return {number} The index in `effectiveColumns`.
		 * @spec openspec/specs/index-list-board-look/spec.md#requirement-a-column-can-carry-the-row-link
		 */
		titleColumnIndex() {
			const index = this.effectiveColumns.findIndex((c) => c && c.link === true)
			if (index !== -1) {
				return index
			}
			// A synthetic leading column (the follow toggle) never names the row.
			const named = this.effectiveColumns.findIndex((c) => !isSyntheticColumn(c))
			return named === -1 ? 0 : named
		},

		/**
		 * Whether the title column is the only one without a declared width, so
		 * it takes the table's spare width. The board look's fixed layout then
		 * leaves it auto instead of 18%: with every column sized, the spare width
		 * was shared by all of them, and the selection and icon columns grew
		 * with the screen, pulling the icon away from the name (dossiq#5826).
		 *
		 * @return {boolean}
		 */
		titleTakesRest() {
			const cols = this.effectiveColumns
			const title = cols[this.titleColumnIndex]
			if (!title || title.width) {
				return false
			}
			return cols.every((col, index) => index === this.titleColumnIndex || isSyntheticColumn(col) || Boolean(col && col.width))
		},

		growColumnKey() {
			if (!this.fitWidth || this.effectiveColumns.length === 0) {
				return null
			}
			const cols = this.effectiveColumns
			const chosen = cols.find((c) => c && c.grow === true)
				|| cols.find((c) => c && c.key === 'title')
				|| cols.find((c) => c && c.key === 'name')
				|| cols[0]
			return chosen ? chosen.key : null
		},

		leadingCount() {
			return (this.selectable ? 1 : 0) + (this.checkField ? 1 : 0) + (this.rowIcon ? 1 : 0)
		},

		/**
		 * @return {string} The field `rowCheck` reads, or '' without a row check.
		 */
		checkField() {
			const field = this.rowCheck?.field
			return typeof field === 'string' ? field : ''
		},

		/**
		 * @return {number} The pin index of the leading icon column.
		 */
		iconPinIndex() {
			return (this.selectable ? 1 : 0) + (this.checkField ? 1 : 0)
		},

		/**
		 * Accessible name for the horizontal scrollport when it becomes a tab
		 * stop. Prefers the table's own `title` so the announcement identifies
		 * WHICH table the user has landed in — several can share a dashboard.
		 *
		 * @return {string}
		 */
		scrollRegionLabel() {
			return this.title
				? t('nextcloud-vue', '{title}, scrollable table', { title: this.title })
				: t('nextcloud-vue', 'Scrollable table')
		},

		/**
		 * The row source: external `rows` when provided, else the self-fetched
		 * rows (register + schemaId mode). External rows always win.
		 *
		 * @return {Array<object>}
		 */
		sourceRows() {
			if (this.rows && this.rows.length > 0) {
				if (this.localHeaders) {
					const primary = this.localSortKeys[0]
					return localHeaderRows(this.rows, primary ? { field: primary.key, dir: primary.order } : null, this.localFilters)
				}
				return this.rows
			}
			if (this.register !== null && this.register !== undefined && this.schemaId !== null && this.schemaId !== undefined) {
				return this.fetchedRows
			}
			return this.rows
		},

		/**
		 * The rows actually rendered — `sourceRows` capped to `limit` (0 = all).
		 *
		 * @return {Array<object>}
		 */
		effectiveRows() {
			if (this.pageSize > 0) {
				const page = Math.min(this.currentPage, this.pageCount)
				return this.sourceRows.slice((page - 1) * this.pageSize, page * this.pageSize)
			}
			return this.limit > 0 ? this.sourceRows.slice(0, this.limit) : this.sourceRows
		},

		/**
		 * The rendered rows in `rowGroups` sections, with the head of each
		 * section by the key of its first row. Without `rowGroups` the rows
		 * are `effectiveRows` and there are no heads.
		 *
		 * @spec openspec/changes/archive/2026-12-05-table-row-groups/specs/index-page/spec.md#requirement-a-table-can-show-its-rows-in-sections-by-a-field
		 * @return {{rows: Array<object>, heads: object}}
		 */
		groupedRowSections() {
			if (this.dateBuckets && this.dateBuckets.field && !this.reorderable && !(this.rowGroups && this.rowGroups.field)) {
				const labelled = (this.dateBuckets.buckets || []).map((bucket) => ({ ...bucket, label: this.translateLabel(bucket.label || bucket.key) }))
				const noDate = this.dateBuckets.noDateLabel ? this.translateLabel(this.dateBuckets.noDateLabel) : ''
				return bucketSectionsToTable(groupByDateBuckets(this.effectiveRows, this.dateBuckets.field, labelled, new Date(), noDate), this.rowKey)
			}
			if (!this.rowGroups || !this.rowGroups.field || this.reorderable) {
				return { rows: this.effectiveRows, heads: {} }
			}
			const config = {
				...this.rowGroups,
				ungroupedTitle: this.rowGroups.ungroupedTitle ? this.translateLabel(this.rowGroups.ungroupedTitle) : '',
			}
			return rowGroupSections({
				rows: this.effectiveRows,
				rowKey: this.rowKey,
				config,
				records: this.rowGroupRecords,
				fill: (template, record) => fillTemplate(this.translateLabel(template), record),
			})
		},

		/**
		 * The rendered rows: the `rowGroups` sections, with each child row under
		 * its parent row (`parentField`) and the folded parents' children left out.
		 * `depth` and `childCount` are by row key; without `parentField` both are empty.
		 *
		 * @spec openspec/changes/index-grouping/specs/index-page/spec.md#requirement-an-index-page-folds-child-rows-under-their-parent
		 * @return {{rows: Array<object>, heads: object, depth: object, childCount: object}}
		 */
		rowSections() {
			const grouped = this.groupedRowSections
			if (!this.parentField || this.reorderable) {
				return { ...grouped, depth: {}, childCount: {} }
			}
			const segments = []
			for (const row of grouped.rows) {
				if (segments.length === 0 || grouped.heads[String(row[this.rowKey])]) {
					segments.push({ head: grouped.heads[String(row[this.rowKey])] || null, rows: [] })
				}
				segments[segments.length - 1].rows.push(row)
			}
			const rows = []
			const heads = {}
			const depth = {}
			const childCount = {}
			for (const segment of segments) {
				const nested = nestRows({
					rows: segment.rows,
					rowKey: this.rowKey,
					parentField: this.parentField,
					folded: this.foldedParents,
				})
				if (segment.head && nested.rows.length > 0) {
					heads[String(nested.rows[0][this.rowKey])] = segment.head
				}
				rows.push(...nested.rows)
				Object.assign(depth, nested.depth)
				Object.assign(childCount, nested.childCount)
			}
			return { rows, heads, depth, childCount }
		},

		/**
		 * The number of pages under `pageSize` (at least 1).
		 *
		 * @spec openspec/specs/object-table/spec.md#requirement-an-object-table-can-page-its-rows
		 * @return {number}
		 */
		pageCount() {
			return this.pageSize > 0 ? Math.max(1, Math.ceil(this.sourceRows.length / this.pageSize)) : 1
		},

		/**
		 * Total row count before the `limit` cap (drives the count badge + the
		 * "View all" footer condition).
		 *
		 * @return {number}
		 */
		totalRowCount() {
			return this.sourceRows.length
		},

		/**
		 * The URL the router resolves `viewAllRoute` to, or `null` when there is
		 * no route or no router (a widget mounted outside a vue-router context).
		 * Decides whether the "View all" footer renders as a link or a button.
		 *
		 * @return {string|null}
		 */
		viewAllHref() {
			if (!this.viewAllRoute || !this.$router || typeof this.$router.resolve !== 'function') {
				return null
			}
			try {
				const resolved = this.$router.resolve(this.viewAllRoute)
				return (resolved && resolved.href) || null
			} catch {
				return null
			}
		},

		/**
		 * Whether to show the loading state — the external `loading` prop OR a
		 * self-fetch in flight.
		 *
		 * @return {boolean}
		 */
		isLoading() {
			return this.loading || this.selfFetchLoading
		},

		/**
		 * Effective columns: schema-generated or manually provided.
		 * Schema columns take precedence when schema is provided and no manual columns given.
		 */
		effectiveColumns() {
			return this.allColumns.filter((c) => !this.isAggregateHidden(c))
		},

		/**
		 * Every column the table is configured with, before an endpoint
		 * aggregate whose source is absent is left out (see `effectiveColumns`).
		 *
		 * @return {Array<object>} The columns.
		 */
		allColumns() {
			// A synthetic column (key `__…`, such as the index page's follow
			// column) is not a column of the page: the schema's columns still
			// derive beside it.
			const synthetic = this.columns.filter(isSyntheticColumn)
			const cols = (this.schema && this.columns.length === synthetic.length)
				? [...synthetic, ...columnsFromSchema(this.schema, {
						exclude: this.excludeColumns,
						include: this.includeColumns,
						overrides: this.columnOverrides,
					})]
				: this.columns
			// Every column backed by a schema property sorts unless it says
			// `sortable: false`; object columns from a manifest used to need an
			// explicit flag and so could not sort at all.
			const withSort = (c) => (c && typeof c === 'object' ? { ...c, sortable: isColumnSortable(c, this.schema) } : c)
			if (!(cols || []).some((c) => typeof c === 'string')) {
				return (cols || []).map(withSort)
			}
			const schemaCols = this.schema
				? columnsFromSchema(this.schema, { overrides: this.columnOverrides })
				: []
			const byKey = new Map(schemaCols.map((c) => [c.key, c]))
			return (cols || []).map((c) => {
				if (typeof c !== 'string') {
					return withSort(c)
				}
				return byKey.get(c) || { key: c, label: c, sortable: true }
			})
		},

		/**
		 * The active ordered sort-key list: the `sortKeys` prop when non-empty,
		 * else a single-entry list derived from the legacy `sortKey`/`sortOrder`
		 * props (empty when neither is active). Every header/badge/aria-sort
		 * computation reads this so single-sort hosts (no `sortKeys` passed)
		 * render exactly as before.
		 *
		 * @return {Array<{key: string, order: 'asc'|'desc'}>}
		 */
		/**
		 * The link each row opens, keyed by row key: the `rowClickRoute`
		 * location and its href. Empty when rows have no route, or when a row
		 * click selects instead of navigating.
		 *
		 * @return {{[key: string]: {target: object, href: string}}}
		 */
		rowLinks() {
			const links = {}
			if (!this.rowClickRoute || !this.$router || (this.selectable && !this.rowClickToView)) {
				return links
			}
			for (const row of this.effectiveRows) {
				const route = this.rowClickRoute(row)
				if (!route) {
					continue
				}
				const target = typeof route === 'string' ? { path: route } : route
				const href = resolveHref(target, this.$router)
				if (href) {
					links[String(row[this.rowKey])] = { target, href }
				}
			}
			return links
		},

		/**
		 * The column whose filter panel is open, or null.
		 *
		 * @return {object|null}
		 */
		openFilterColumn() {
			if (!this.openFilterKey) {
				return null
			}
			return this.effectiveColumns.find((c) => c && c.key === this.openFilterKey && this.filterDefFor(c)) || null
		},

		/**
		 * One chip per column with an active header filter.
		 *
		 * @return {Array<{key: string, col: object, text: string, removeLabel: string}>}
		 */
		activeColumnFilterChips() {
			if (!this.filterable) {
				return []
			}
			return this.effectiveColumns
				.filter((c) => c && this.isColumnFiltered(c))
				.map((col) => {
					const label = this.translateLabel(col.label)
					const text = t('nextcloud-vue', '{column}: {value}', { column: label, value: this.columnFilterSummary(col) })
					return { key: col.key, col, text, removeLabel: t('nextcloud-vue', 'Remove filter {column}', { column: label }) }
				})
		},

		activeFiltersLabel() {
			return t('nextcloud-vue', 'Active filters')
		},

		effectiveSortKeys() {
			if (this.localHeaders) {
				return this.localSortKeys
			}
			if (this.sortKeys && this.sortKeys.length > 0) {
				return this.sortKeys
			}
			if (this.sortKey) {
				return [{ key: this.sortKey, order: this.sortOrder || 'asc' }]
			}
			return []
		},

		/**
		 * The active sort keys whose column renders a sort indicator, in priority order and deduplicated by first occurrence. Only these are counted and numbered by the priority badge.
		 *
		 * @return {Array<{key: string, order: 'asc'|'desc'}>}
		 */
		renderedSortKeys() {
			const shown = new Set(this.effectiveColumns.filter((c) => c && c.sortable).map((c) => c.key))
			const seen = new Set()
			return this.effectiveSortKeys.filter((k) => {
				if (!k || !shown.has(k.key) || seen.has(k.key)) {
					return false
				}
				seen.add(k.key)
				return true
			})
		},

		totalColumns() {
			let count = this.effectiveColumns.length
			if (this.selectable) {
				count++
			}
			if (this.checkField) {
				count++
			}
			if (this.rowIcon) {
				count++
			}
			if (this.$slots['row-actions']) {
				count++
			}
			return count
		},

		/**
		 * Stable signature of the self-fetch inputs so the watcher refetches
		 * only on a real change (register / schemaId / fetchParams).
		 *
		 * @return {string}
		 */
		selfFetchKey() {
			return JSON.stringify({
				register: this.register,
				schemaId: this.schemaId,
				fetchParams: this.fetchParams || null,
			})
		},

		allSelected() {
			return this.effectiveRows.length > 0
				&& this.effectiveRows.every((row) => this.selectedIds.includes(row[this.rowKey]))
		},

		someSelected() {
			return this.effectiveRows.some((row) => this.selectedIds.includes(row[this.rowKey]))
		},
	},

	watch: {
		stackOnNarrow() {
			this.measureNarrow()
		},

		fitWidth() {
			this.measureNarrow()
		},

		rowGroups: {
			handler() {
				this.loadRowGroupRecords()
			},

			deep: true,
		},

		rows: {
			handler() {
				this.loadAggregates()
				this.loadSecondaryRefLines()
			},
		},

		effectiveRows() {
			this.loadExpressions()
		},

		pageCount(count) {
			if (this.currentPage > count) {
				this.currentPage = count
			}
		},

		effectiveColumns: {
			handler() {
				this.loadAggregates()
				this.loadSecondaryRefLines()
				this.loadExpressions()
			},

			deep: false,
		},

		/**
		 * Re-run the self-fetch when its inputs (register, schemaId, or the
		 * host-driven `fetchParams`) change — a token-resolved filter (e.g.
		 * `@workspace.*`) can change after mount. External rows still win.
		 */
		selfFetchKey() {
			if ((!this.rows || this.rows.length === 0) && this.register !== null && this.register !== undefined && this.schemaId !== null && this.schemaId !== undefined) {
				this.fetchData()
			}
		},
	},

	mounted() {
		this.loadRowGroupRecords()
		this.loadAggregates()
		this.loadSecondaryRefLines()
		this.loadExpressions()
		// Self-fetch mode: pull rows from OpenRegister when register + schemaId
		// are given and no external rows were passed (folded from CnTableWidget).
		if ((!this.rows || this.rows.length === 0) && this.register !== null && this.register !== undefined && this.schemaId !== null && this.schemaId !== undefined) {
			this.fetchData()
		}
		this.observeScrollOverflow()
	},

	/**
	 * Re-measure the overflow after an update.
	 *
	 * @spec openspec/specs/board-table-fits-beside-side-panel/spec.md#requirement-the-table-fits-its-column-beside-the-open-side-panel
	 */
	updated() {
		// Columns and rows can change after mount (self-fetch resolving, a
		// column toggled), and either can flip the table between fitting and
		// overflowing. ResizeObserver alone would miss a change that alters
		// content width without resizing the box. Measured once per frame:
		// the reads force a layout, and a list that fills in (rows, then
		// lookups, then counts) updates several times before it paints.
		this.scheduleScrollOverflow()
	},

	beforeUnmount() {
		this.disconnectScrollOverflow()
	},

	methods: {
		/**
		 * The stored value an `inlineEdit` cell starts from, '' when empty.
		 *
		 * @param {object} row The row.
		 * @param {object} col The column.
		 * @return {string} The value as text.
		 */
		inlineEditValue(row, col) {
			const value = row ? row[col.key] : undefined
			return value === null || value === undefined ? '' : String(value)
		},

		/**
		 * An `inlineEdit` cell lost focus with a changed value.
		 *
		 * @param {object} row The row.
		 * @param {object} col The column.
		 * @param {string} value The typed value.
		 * @return {void}
		 */
		onInlineEdit(row, col, value) {
			if (value === this.inlineEditValue(row, col)) {
				return
			}
			/**
			 * @event cell-edit Emitted when an `inlineEdit` cell is changed. Payload is the row, the column key and the typed value.
			 * @type {{row: object, key: string, value: string}}
			 */
			this.$emit('cell-edit', { row, key: col.key, value })
		},

		/**
		 * Follow the empty-state link in the app's router; a modified click
		 * or a plain URL is left to the browser.
		 *
		 * @param {MouseEvent} event The click.
		 * @return {void}
		 */
		onEmptyAction(event) {
			followLinkClick(event, this.emptyAction && this.emptyAction.route, this.$router)
		},

		t,

		/**
		 * The end class for a column whose `align` is `right` or `end`: the
		 * header and the cells sit at the end, as a column of numbers does.
		 *
		 * @param {object} col The column.
		 * @return {string} `cn-table-col--end`, or ''.
		 * @spec openspec/specs/data-table-column-align/spec.md#requirement-a-column-can-align-to-the-end
		 */
		alignClass(col) {
			return col && (col.align === 'right' || col.align === 'end') ? 'cn-table-col--end' : ''
		},

		/**
		 * Start dragging a row (`reorderable` only).
		 *
		 * @param {number} index The row's index.
		 * @param {DragEvent} event The drag event.
		 * @return {void}
		 */
		onRowDragStart(index, event) {
			if (!this.reorderable) {
				return
			}
			this.dragFromIndex = index
			if (event && event.dataTransfer) {
				event.dataTransfer.effectAllowed = 'move'
				event.dataTransfer.setData('text/plain', String(index))
			}
		},

		/**
		 * Accept a dragged row over this one.
		 *
		 * @param {number} index The row's index.
		 * @param {DragEvent} event The drag event.
		 * @return {void}
		 */
		onRowDragOver(index, event) {
			if (!this.reorderable || this.dragFromIndex < 0) {
				return
			}
			event.preventDefault()
			this.dragOverIndex = index
		},

		/**
		 * The drag left this row.
		 *
		 * @param {number} index The row's index.
		 * @return {void}
		 */
		onRowDragLeave(index) {
			if (this.dragOverIndex === index) {
				this.dragOverIndex = -1
			}
		},

		/**
		 * Drop the dragged row here.
		 *
		 * @param {object} row The row dropped on.
		 * @param {number} index Its index.
		 * @param {DragEvent} event The drag event.
		 * @return {void}
		 */
		onRowDrop(row, index, event) {
			if (!this.reorderable || this.dragFromIndex < 0) {
				return
			}
			event.preventDefault()
			const from = this.dragFromIndex
			this.onRowDragEnd()
			if (from !== index) {
				/**
				 * A row was dragged to another place (`reorderable`). Payload:
				 * `{ row, from, to }`, the dragged row and its old and new index.
				 *
				 * @event row-move
				 */
				this.$emit('row-move', { row: this.effectiveRows[from], from, to: index })
			}
		},

		/** End a drag. */
		onRowDragEnd() {
			this.dragFromIndex = -1
			this.dragOverIndex = -1
		},

		/**
		 * Whether a column is the one that takes the spare width (`fitWidth`).
		 *
		 * @param {object} col The column.
		 * @return {boolean}
		 */
		isGrowColumn(col) {
			return this.growColumnKey !== null && !!col && col.key === this.growColumnKey
		},

		/**
		 * Whether a row's record changed since the user last looked
		 * (`@self.unread`), when `showUnread` is on. A row without the marker
		 * renders as it always did.
		 *
		 * @param {object} row The row.
		 * @return {boolean} True when the row is unread.
		 */
		isUnreadRow(row) {
			return this.showUnread && !!(row && row['@self'] && row['@self'].unread === true)
		},

		/**
		 * The attached file a row was found through in a file-content search.
		 *
		 * @param {object} row The row.
		 * @return {string} The file name, or '' when the row matched on a field.
		 */
		matchedFileOf(row) {
			const name = row && row['@self'] && row['@self'].matchedFile
			return typeof name === 'string' ? name : ''
		},

		/**
		 * The "Found in {file}" line for a row found through an attached file.
		 *
		 * @param {object} row The row.
		 * @return {string} The translated line.
		 */
		matchedFileLabel(row) {
			return t('nextcloud-vue', 'Found in {file}', { file: this.matchedFileOf(row) })
		},

		/**
		 * The declared indicators that apply to one row, split into the ones
		 * that fit on the row and the ones that go to the row menu.
		 *
		 * @param {object} row The row.
		 * @return {{shown: Array<object>, overflow: Array<object>}}
		 * @spec openspec/changes/archive/2026-12-05-working-list-row-actions/specs/index-page/spec.md
		 */
		indicatorsFor(row) {
			return resolveRowIndicators(this.rowIndicators, row, this.rowIndicatorCap)
		},

		/**
		 * A row link covers the whole row, so no cell sees the pointer. Give
		 * the link the full text of the clipped cell under the pointer as its
		 * title, the hover that `titleWhenClipped` gives an unlinked cell.
		 *
		 * @param {MouseEvent} event The move event on the row link.
		 *
		 * @return {void}
		 */
		linkTitleAtPointer(event) {
			const link = event.currentTarget
			const row = link?.closest?.('tr')
			if (!row || typeof document.elementsFromPoint !== 'function') {
				return
			}
			const cell = document.elementsFromPoint(event.clientX, event.clientY)
				.find((el) => el.tagName === 'TD' && row.contains(el))
			// An empty title, not none: the first cell's own clipped title would
			// otherwise show over the whole row.
			const clipped = cell && cell.scrollWidth - cell.clientWidth > 1
			link.setAttribute('title', clipped ? (cell.textContent || '').trim() : '')
		},

		/**
		 * Give a cell its full text on hover, and only when it is cut short.
		 *
		 * Cells are one line with an ellipsis, so a long value is readable only
		 * as far as the column goes. A `title` on every cell would answer that,
		 * and would also put a tooltip on the cells that need none — repeating
		 * back what is already on screen.
		 *
		 * Read on ENTER rather than on render: `scrollWidth > clientWidth` forces
		 * layout, and doing it per cell per paint would cost a reflow for a
		 * tooltip almost none of them want. On enter it is one read of one cell,
		 * and it is re-read every time, so a column resized since the last hover
		 * answers for its new width rather than its old one.
		 *
		 * @param {MouseEvent} event The enter event.
		 *
		 * @return {void}
		 */
		titleWhenClipped(event) {
			const el = event.currentTarget
			if (!el) {
				return
			}

			// 1px of tolerance, as the scrollport check uses: sub-pixel rounding
			// otherwise reports a cell that visually fits as clipped.
			if (el.scrollWidth - el.clientWidth > 1) {
				el.setAttribute('title', (el.textContent || '').trim())
			} else {
				el.removeAttribute('title')
			}
		},

		/**
		 * Whether the cell at this position (selection, icon, then data columns)
		 * is pinned. Position 0 is the first cell of the row.
		 *
		 * @param {number} index The cell's position in the row.
		 * @return {boolean} True for a pinned cell.
		 */
		isPinnedAt(index) {
			return this.pinnedCount > 0 && index < this.leadingCount + this.pinnedCount
		},

		/**
		 * CSS classes of a pinned cell; the last pinned one gets the edge.
		 *
		 * @param {number} index The cell's position in the row.
		 * @return {object} The class map.
		 */
		pinClass(index) {
			const pinned = this.isPinnedAt(index)
			return {
				'cn-table-col--pinned': pinned,
				'cn-table-col--pinned-last': pinned && index === this.leadingCount + this.pinnedCount - 1,
			}
		},

		/**
		 * Sticky offset of a pinned cell: the summed width of the cells before it.
		 *
		 * @param {number} index The cell's position in the row.
		 * @return {object} The inline style, empty for a cell that scrolls.
		 */
		pinStyle(index) {
			if (!this.isPinnedAt(index)) {
				return {}
			}
			return { left: `${this.pinOffsets[index] || 0}px` }
		},

		/**
		 * Measure the pinned cells so each sticky offset is the width of those
		 * before it. Cheap when nothing is pinned.
		 *
		 * @return {void}
		 */
		measurePins() {
			if (this.pinnedCount <= 0) {
				if (this.pinOffsets.length > 0) {
					this.pinOffsets = []
				}
				return
			}
			const row = this.$el && this.$el.querySelector ? this.$el.querySelector('thead tr, tbody tr') : null
			if (!row) {
				return
			}
			const count = this.leadingCount + this.pinnedCount
			const offsets = []
			let left = 0
			for (let i = 0; i < count && i < row.children.length; i++) {
				offsets.push(left)
				left += row.children[i].offsetWidth || 0
			}
			if (offsets.join() !== this.pinOffsets.join()) {
				this.pinOffsets = offsets
			}
		},

		/**
		 * Start watching the scrollport for horizontal overflow.
		 *
		 * @return {void}
		 */
		observeScrollOverflow() {
			this.measureScrollOverflow()
			if (typeof ResizeObserver === 'undefined') {
				return
			}
			this._scrollObserver = new ResizeObserver(() => this.measureScrollOverflow())
			const el = this.$refs.scrollEl
			if (el) {
				this._scrollObserver.observe(el)
				// The table itself, not just the port: a column widening pushes
				// the content past the fold without the port changing size.
				const table = el.querySelector('table')
				if (table) {
					this._scrollObserver.observe(table)
				}
			}
		},

		/**
		 * Measure the overflow in the next frame, once however many updates ask.
		 *
		 * @return {void}
		 * @spec openspec/specs/board-table-fits-beside-side-panel/spec.md#requirement-the-table-fits-its-column-beside-the-open-side-panel
		 */
		scheduleScrollOverflow() {
			if (this._overflowFrame) {
				return
			}
			if (typeof requestAnimationFrame !== 'function') {
				this.measureScrollOverflow()
				return
			}
			this._overflowFrame = requestAnimationFrame(() => {
				this._overflowFrame = null
				this.measureScrollOverflow()
			})
		},

		/**
		 * Recompute whether the scrollport overflows horizontally.
		 *
		 * @return {void}
		 */
		measureScrollOverflow() {
			this.measureNarrow()
			this.measurePins()
			this.measureActionsColumn()
			const el = this.$refs.scrollEl
			// 1px of tolerance: sub-pixel layout rounding otherwise reports a
			// table that visually fits as scrollable, which would put a tab
			// stop on it for no reachable content.
			const next = !!el && (el.scrollWidth - el.clientWidth) > 1
			if (next !== this.isScrollable) {
				this.isScrollable = next
			}
		},

		/**
		 * Switch to cards when the table's box is narrower than 600px.
		 * The scrollport's width does not depend on the mode, so the switch
		 * cannot flip back and forth.
		 *
		 * @return {void}
		 * @spec openspec/specs/phone-width-layout/spec.md#requirement-a-narrow-table-shows-its-rows-as-cards
		 */
		measureNarrow() {
			const el = this.$refs.scrollEl
			const width = el ? el.clientWidth : 0
			const next = this.stackOnNarrow && !this.fitWidth && width > 0 && width < NARROW_BREAKPOINT
			if (next !== this.isNarrow) {
				this.isNarrow = next
			}
		},

		/**
		 * Widen the row-actions column to its widest cell's actions.
		 *
		 * The stylesheet sizes the column for one menu button (66px on the
		 * board look). A row that shows its first actions as buttons
		 * (`rowInlineActions`) needs more, and under the board index's fixed
		 * layout the column cannot grow by itself: the buttons painted past
		 * the column and the card's edge (pipelinq walk-in queue, two inline
		 * buttons in a 66px column at 1280px). Measured from the cells'
		 * content, so the header cell sets the width the fixed layout keeps.
		 *
		 * @return {void}
		 * @spec openspec/specs/index-row-inline-actions/spec.md#requirement-the-actions-column-holds-its-inline-buttons
		 */
		measureActionsColumn() {
			const el = this.$refs.scrollEl
			const cells = el ? el.querySelectorAll('tbody td.cn-table-col--actions') : []
			let needed = 0
			cells.forEach((cell) => {
				// A cell holding only its closed actions menu (one toggle
				// button) fits the stylesheet's width, so it is not measured:
				// a style and two layout reads per row cost ~34 ms per load
				// on a 50-row menu-only table (OR Audit trails).
				if (holdsOnlyActionsMenu(cell)) {
					return
				}
				const style = typeof getComputedStyle === 'function' ? getComputedStyle(cell) : null
				const padding = style ? (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0) : 0
				let content = 0
				Array.from(cell.children).forEach((child) => {
					content = Math.max(content, child.scrollWidth || 0, child.getBoundingClientRect ? child.getBoundingClientRect().width : 0)
				})
				if (content > 0) {
					needed = Math.max(needed, Math.ceil(content + padding))
				}
			})
			if (needed === 0) {
				if (this.actionsColumnWidth !== null) {
					this.actionsColumnWidth = null
				}
				return
			}
			if (this.actionsColumnWidth === null) {
				const th = el.querySelector('thead th.cn-table-col--actions')
				const current = th ? th.getBoundingClientRect().width : 0
				// 1px of tolerance for sub-pixel rounding, as for the overflow.
				if (needed > current + 1) {
					this.actionsColumnWidth = needed
				}
				return
			}
			if (needed !== this.actionsColumnWidth) {
				this.actionsColumnWidth = needed
			}
		},

		/**
		 * Tear down the overflow observer and drop a pending measurement.
		 *
		 * @return {void}
		 * @spec openspec/specs/board-table-fits-beside-side-panel/spec.md#requirement-the-table-fits-its-column-beside-the-open-side-panel
		 */
		disconnectScrollOverflow() {
			if (this._overflowFrame) {
				cancelAnimationFrame(this._overflowFrame)
				this._overflowFrame = null
			}
			if (this._scrollObserver) {
				this._scrollObserver.disconnect()
				this._scrollObserver = null
			}
		},

		/**
		 * Resolve a column header label through the consumer's translation
		 * function. Column labels originate from schema property titles
		 * (English canonical source); this makes the rendered header follow
		 * the user's language when the host app provides `cnTranslate`, and
		 * returns the label unchanged when it does not.
		 *
		 * @param {string} label The English source label (schema property title).
		 * @return {string} The translated label, or the input unchanged.
		 */
		translateLabel(label) {
			if (!label) {
				return ''
			}
			const fn = typeof this.cnTranslate === 'function' ? this.cnTranslate : (k) => k
			return fn(label)
		},

		/**
		 * Self-fetch rows from OpenRegister (register + schemaId mode). Best-effort:
		 * any failure leaves the fetched rows empty. Folded from CnTableWidget.
		 *
		 * @return {Promise<void>}
		 */
		async fetchData() {
			this.selfFetchLoading = true
			try {
				const url = generateUrl('/apps/openregister/api/objects/{register}/{schemaId}', {
					register: String(this.register),
					schemaId: String(this.schemaId),
				})
				// The list read also carries the objects the reference cells
				// point to, so they need no second round of reads.
				const params = withRefExtends(this.fetchParams, this.allColumns)
				const { data } = await axios.get(url, {
					headers: { 'OCS-APIREQUEST': 'true' },
					...(params ? { params } : {}),
				})
				const rows = (data && data.results) || (Array.isArray(data) ? data : [])
				takeRefObjects(rows, this.allColumns, refObjectStore())
				this.fetchedRows = rows
				this.fetchedLenses = readLensReports(data)
			} catch {
				this.fetchedRows = []
				this.fetchedLenses = {}
			} finally {
				this.selfFetchLoading = false
			}
		},

		/**
		 * Activate the "View all" footer control: emit `view-all`, then push
		 * `viewAllRoute` through the router when there is one. A plain left
		 * click on the link is handled in-app; a modified click (ctrl/cmd/
		 * shift/middle) is left to the browser so "open in new tab" keeps
		 * working on the real href.
		 *
		 * @param {MouseEvent} [event] The click event, when triggered by one.
		 * @return {void}
		 */
		onViewAll(event) {
			const modified = Boolean(event && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button))
			if (event && !modified) {
				event.preventDefault()
			}
			/** @event view-all Emitted when the built-in "View all" footer control is activated. Payload: the `viewAllRoute` object. */
			this.$emit('view-all', this.viewAllRoute)
			if (modified) {
				return
			}
			if (this.viewAllRoute && this.$router) {
				this.$router.push(this.viewAllRoute).catch(() => {})
			}
		},

		/**
		 * The mark a row draws (`rowMark`), or null.
		 *
		 * @param {object} row The row.
		 * @return {string|null} 'overdue', 'soon', 'ok' or 'muted'; null for none.
		 */
		rowMarkOf(row) {
			if (typeof this.rowMark !== 'function') {
				return null
			}
			const state = this.rowMark(row)
			return ['overdue', 'soon', 'ok', 'muted'].includes(state) ? state : null
		},

		/**
		 * Resolve the leading-row icon name for a row: the static `rowIcon`
		 * string, the result of the `rowIcon(row)` function, or the icon a
		 * `rowIcon` object names for the row's field value ('' for none).
		 *
		 * @spec openspec/specs/data-table/spec.md#requirement-a-row-icon-can-follow-a-field-of-the-row
		 * @param {object} row The row object.
		 * @return {string} The MDI icon name (PascalCase).
		 */
		getRowIcon(row) {
			if (typeof this.rowIcon === 'function') {
				return this.rowIcon(row)
			}
			if (this.rowIcon && typeof this.rowIcon === 'object') {
				const value = this.getCellValue(row, this.rowIcon.field)
				return this.rowIcon.icons?.[String(value)] || this.rowIcon.icon || ''
			}
			return this.rowIcon
		},

		/**
		 * The tile tone of a row's leading icon: the tone a `rowIcon` object
		 * names for the row's value, else the table's `rowIconTone`.
		 *
		 * @spec openspec/specs/data-table/spec.md#requirement-a-row-icon-can-follow-a-field-of-the-row
		 * @param {object} row The row object.
		 * @return {string} A tone the board look draws.
		 */
		rowIconToneOf(row) {
			const tones = this.rowIcon && typeof this.rowIcon === 'object' ? this.rowIcon.tones : null
			const tone = tones ? tones[String(this.getCellValue(row, this.rowIcon.field))] : undefined
			return ROW_ICON_TONES.includes(tone) ? tone : this.iconTone
		},

		/**
		 * Get a cell value from a row using dot-notation key.
		 *
		 * OpenRegister system/metadata fields (created, updated, owner, uri,
		 * size, register, schema, ...) live under the object's `@self` block.
		 * For a flat key we fall back to `@self` when the top level has no
		 * value, so sidebar-enabled metadata columns resolve. Top-level fields
		 * always win, keeping existing behaviour unchanged.
		 *
		 * @param {object} row The row data
		 * @param {string} key The column key (supports dot notation: 'address.city')
		 * @return {unknown} The cell value
		 */
		getCellValue(row, key) {
			if (typeof key !== 'string') {
				return undefined
			}
			if (key.includes('.')) {
				return key.split('.').reduce((obj, k) => obj?.[k], row)
			}
			if (row?.[key] === undefined && row?.['@self'] && typeof row['@self'] === 'object') {
				return row['@self'][key]
			}
			return row?.[key]
		},

		/**
		 * Get the schema property definition for a column key, or `{}` when
		 * there is no schema (manual mode) or no matching property. The result
		 * is handed to `CnCellRenderer` for type-aware rendering; an empty
		 * object makes it fall back to `formatValue()` (plain truncated text).
		 *
		 * @param {string} key Column key
		 * @return {object} Property definition (possibly empty).
		 */
		getSchemaProperty(key) {
			return this.schema?.properties?.[key] || {}
		},

		/**
		 * Effective property definition handed to CnCellRenderer for a column:
		 * the schema property augmented with the column's own `type`/`format`/
		 * `enum`/`enumLabels` hints. Lets synthesized columns that have no
		 * schema property (e.g. metadata fields with `format: 'date-time'` /
		 * `'uri'`, or a dotted path into a reference this table was never
		 * handed a `:schema` for at all) still get type-aware rendering.
		 * `enumLabels` rides with `enum` rather than getting its own `if`
		 * branch: a column can't usefully declare labels without also
		 * declaring the codes they label. A column `colorMap` (raw value to
		 * badge variant) colours the enum pill from the manifest and wins over
		 * the schema property's own `colorMap` / `x-color-map`. A column with
		 * `valueField` takes that field's property. A column with a `template`
		 * holds the filled line, which is text whatever the key's schema type.
		 *
		 * @param {object} col Column definition.
		 * @spec openspec/specs/index-list-board-look/spec.md#requirement-a-system-date-can-be-a-column
		 * @return {object} Property definition for CnCellRenderer.
		 * @spec openspec/specs/cell-pill-tones/spec.md#requirement-a-manifest-column-colours-its-enum-pills
		 * @spec openspec/specs/data-table/spec.md
		 */
		columnProperty(col) {
			if (col && typeof col.template === 'string' && col.template !== '') {
				return { type: 'string' }
			}
			const base = this.getSchemaProperty(this.columnValueField(col))
			// A system date (`@self.created`, `@self.updated`, ...) has no
			// schema property behind it; it renders as a date-time.
			if (Object.keys(base).length === 0 && SYSTEM_DATE_KEYS.includes(col.key) && !col.type && !col.format) {
				return { type: 'string', format: 'date-time' }
			}
			const colorMap = col && col.colorMap && typeof col.colorMap === 'object' && !Array.isArray(col.colorMap) ? col.colorMap : null
			if (col && (col.format || col.type || col.enum || col.enumLabels || colorMap)) {
				return {
					...base,
					...(col.type ? { type: col.type } : {}),
					...(col.format ? { format: col.format } : {}),
					...(col.enum ? { enum: col.enum, enumLabels: col.enumLabels || base.enumLabels } : (col.enumLabels ? { enumLabels: col.enumLabels } : {})),
					...(colorMap ? { colorMap } : {}),
				}
			}
			return base
		},

		/**
		 * Declarative cell-format spec handed to CnCellRenderer's `format` prop
		 * (an object: `{ style, currency, decimals, ... }`). `col.format` is
		 * overloaded — for schema-derived columns it is the schema format STRING
		 * (`'date'`, `'uri'`, ...), which is NOT a declarative spec and drives
		 * type-aware rendering via `columnProperty()` instead. Only forward an
		 * object here, so a string schema-format no longer trips CnCellRenderer's
		 * `Object`-typed `format` prop (Vue prop-type warning).
		 *
		 * @param {object} col Column definition.
		 * @return {object|null} The declarative format spec, or null.
		 */
		columnFormat(col) {
			return (col && typeof col.format === 'object') ? col.format : null
		},

		/**
		 * The pills a cell draws beside its value: each `col.pills` entry
		 * (`{ field, equals | in | ..., label, variant? }`, the row-indicator
		 * condition grammar) whose condition holds on the row, its label
		 * translated.
		 *
		 * @param {object} row The row.
		 * @param {object} col The column definition.
		 * @return {Array<{label: string, variant: string}>} The pills, in declared order.
		 * @spec openspec/specs/data-table/spec.md#requirement-a-column-can-put-a-pill-beside-a-cells-value
		 */
		cellPills(row, col) {
			if (!col || !Array.isArray(col.pills) || col.pills.length === 0) {
				return []
			}
			return col.pills
				.filter((pill) => pill && typeof pill.label === 'string' && pill.label !== '' && typeof pill.field === 'string' && indicatorApplies(pill, row || {}))
				.map((pill) => ({ label: this.translateLabel(pill.label), variant: typeof pill.variant === 'string' ? pill.variant : 'default' }))
		},

		/**
		 * A cell's passage (`col.passage`, a field key) cut into plain and marked
		 * parts: every occurrence of the row's `col.passageTerm` field, case
		 * insensitive, is a marked part. Empty when the row holds no passage.
		 *
		 * @spec openspec/specs/search-content-passage/spec.md#requirement-a-search-kind-can-find-its-records-by-the-text-of-their-files
		 * @param {object} row The row.
		 * @param {object} col The column definition.
		 * @return {Array<{text: string, hit: boolean}>} The parts.
		 */
		passageParts(row, col) {
			const text = String(this.getCellValue(row, col.passage) ?? '')
			if (text === '') {
				return []
			}
			const term = typeof col.passageTerm === 'string' ? String(this.getCellValue(row, col.passageTerm) ?? '').trim() : ''
			if (term === '') {
				return [{ text, hit: false }]
			}
			const lower = text.toLowerCase()
			const needle = term.toLowerCase()
			const parts = []
			let at = 0
			let found = lower.indexOf(needle, at)
			while (found !== -1) {
				if (found > at) {
					parts.push({ text: text.slice(at, found), hit: false })
				}
				parts.push({ text: text.slice(found, found + needle.length), hit: true })
				at = found + needle.length
				found = lower.indexOf(needle, at)
			}
			if (at < text.length) {
				parts.push({ text: text.slice(at), hit: false })
			}
			return parts
		},

		/**
		 * The secondary line of a cell, from `col.secondary`: a function is
		 * called with the row; a string with `{field}` placeholders is a
		 * template filled from the row (dotted paths allowed), where a
		 * `{field|format}` token is formatted by `fillTemplate` ("{startAt|weekday}"
		 * reads "wo 7 okt"); any other string is a field key. Returns '' when
		 * there is nothing to draw.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-table-column-carries-a-secondary-line
		 * @param {object} row The row.
		 * @param {object} col The column definition.
		 * @return {string} The secondary text, or ''.
		 */
		secondaryValue(row, col) {
			// `secondaryFormatter`: the second line is what the host formatter of
			// that name answers for the cell (board PqServices "Geboekt op": the
			// type pills over the matching-resources line).
			if (typeof col?.secondaryFormatter === 'string' && col.secondaryFormatter !== '') {
				const fn = this.cnFormatters && this.cnFormatters[col.secondaryFormatter]
				if (typeof fn !== 'function') {
					return ''
				}
				const out = fn(this.getCellValue(row, col.key), row, this.columnProperty(col), col.secondaryFormatterOptions || undefined)
				return out === null || out === undefined ? '' : String(out)
			}
			if (Array.isArray(col?.secondary) || (col?.secondaryRefs && typeof col.secondaryRefs === 'object')) {
				const context = col.secondaryRefs
					? rowWithRefs(row, col.secondaryRefs, this.secondaryRefValues[col.key], (r, path) => this.getCellValue(r, path))
					: row
				// One template over references reads like any other line, so
				// `secondaryLabels` name its values; a list takes the first that fills.
				if (typeof col.secondary === 'string' && col.secondary.includes('{')) {
					return this.cellLineValue(context, this.translateLabel(col.secondary), col)
				}
				return firstFilled(col.secondary, context, (key) => this.translateLabel(key))
			}
			// A template is read in the host's translation, as `col.template` is.
			const spec = typeof col?.secondary === 'string' && col.secondary.includes('{') ? this.translateLabel(col.secondary) : col?.secondary
			return this.cellLineValue(row, spec, col)
		},

		/**
		 * Read the records the columns' secondary lines reference
		 * (`secondaryRefs`), once per id, into `secondaryRefValues`. A stale
		 * answer (rows or columns changed meanwhile) is dropped.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/data-table/spec.md
		 */
		async loadSecondaryRefLines() {
			const cols = this.effectiveColumns.filter((c) => c && c.secondaryRefs && typeof c.secondaryRefs === 'object')
			const id = ++this.secondaryRefRequestId
			if (cols.length === 0) {
				return
			}
			const next = {}
			await Promise.all(cols.map(async (col) => {
				next[col.key] = await loadSecondaryRefs(col.secondaryRefs, this.rows, (r, path) => this.getCellValue(r, path))
			}))
			if (id === this.secondaryRefRequestId) {
				this.secondaryRefValues = next
			}
		},

		/**
		 * The muted line above a cell's value, from `col.overline` (read like
		 * `secondary`) or else `col.overlineText`, a fixed text in the host's
		 * translation (PtToegangsverzoeken "Zaken van"). Returns '' when there
		 * is nothing to draw.
		 *
		 * @spec openspec/specs/data-table/spec.md#requirement-a-table-column-can-carry-a-muted-line-above-its-value
		 * @param {object} row The row.
		 * @param {object} col The column definition.
		 * @return {string} The overline text, or ''.
		 */
		overlineValue(row, col) {
			const fromRow = this.cellLineValue(row, col?.overline, col)
			if (fromRow !== '') {
				return fromRow
			}
			return typeof col?.overlineText === 'string' && col.overlineText !== '' ? this.translateLabel(col.overlineText) : ''
		},

		/**
		 * One extra line of a cell from its spec: a function is called with the
		 * row; a string with `{field}` placeholders is a template filled from
		 * the row; any other string is a field key. Shared by `secondary` and
		 * `overline`.
		 *
		 * @spec openspec/specs/data-table/spec.md#requirement-a-table-column-can-carry-a-muted-line-above-its-value
		 * @param {object} row The row.
		 * @param {Function|string|undefined} spec The line's spec.
		 * @param {object} [col] The column, for its `secondaryLabels`.
		 * @return {string} The text, or ''.
		 */
		cellLineValue(row, spec, col) {
			if (typeof spec === 'function') {
				const out = spec(row)
				return out === null || out === undefined ? '' : String(out)
			}
			if (typeof spec !== 'string' || spec === '') {
				return ''
			}
			if (spec.includes('{')) {
				const filled = joinTemplateParts(spec, (key) => (key.includes('|')
					? fillTemplate(`{${key}}`, row)
					: this.secondaryFieldText(row, key, col)))
				// A template whose every field is empty leaves only separators:
				// nothing worth a line.
				return /[\p{L}\p{N}]/u.test(filled) ? filled.trim() : ''
			}
			return this.secondaryFieldText(row, spec, col)
		},

		/**
		 * The text of one field on a secondary line. A value the column's
		 * `secondaryLabels[key]` names reads as that label, else as its `'*'`
		 * label, translated. An enum field reads as its label (`x-enum-labels`,
		 * in the user's language), as an enum cell does, so "regular" reads
		 * "Gewone vergadering". Anything else is the stored value as text.
		 *
		 * @spec openspec/specs/data-table/spec.md
		 * @param {object} row The row.
		 * @param {string} key The field key (dotted paths allowed).
		 * @param {object} [col] The column, for its `secondaryLabels`.
		 * @return {string} The text, or '' when the field is empty.
		 */
		secondaryFieldText(row, key, col) {
			const value = this.getCellValue(row, key)
			if (value === null || value === undefined) {
				return ''
			}
			const named = col?.secondaryLabels?.[key]
			if (Array.isArray(value)) {
				return this.secondaryListText(value, named)
			}
			if (named && typeof named === 'object' && typeof value !== 'object') {
				const label = Object.hasOwn(named, String(value)) ? named[String(value)] : named['*']
				if (typeof label === 'string' && label !== '') {
					// `{n}` in a label is the value itself ("{n} open cases").
					return this.translateLabel(label).split('{n}').join(String(value))
				}
			}
			const property = this.getSchemaProperty(key)
			if (typeof value !== 'object' && value !== '' && Array.isArray(property.enum) && property.enum.length > 0) {
				const labels = property.enumLabels || property['x-enum-labels'] || {}
				return this.translateLabel(labels[String(value)] || String(value))
			}
			return String(value)
		},

		/**
		 * A list field on a secondary line: every value named by the column's
		 * labels for that field (else kept as stored), translated, joined as a
		 * list in the page's language ("website en Mijn Zuiddrecht").
		 *
		 * @spec openspec/specs/data-table/spec.md#requirement-a-secondary-line-names-each-value-of-a-list-field
		 * @param {Array} values The field's values.
		 * @param {object} [named] The labels for the field, `{ value: label }`.
		 * @return {string} The text, or '' when no value holds anything.
		 */
		secondaryListText(values, named) {
			const labels = named && typeof named === 'object' ? named : {}
			const names = values
				.filter((v) => v !== null && v !== undefined && v !== '' && typeof v !== 'object')
				.map((v) => (typeof labels[String(v)] === 'string' && labels[String(v)] !== '' ? this.translateLabel(labels[String(v)]) : String(v)))
			return listText(names, document.documentElement.lang || undefined)
		},

		/**
		 * Value to render in a cell. For a column that declares `aggregate`
		 * (a count of related objects), returns the cached count once
		 * `loadAggregates()` has resolved it (or `'…'` while pending, an empty
		 * cell if it failed / there's nothing to count). A count of zero reads as
		 * `aggregate.zeroLabel` when the column sets one ("None", which the
		 * app's `cnTranslate` turns into "Geen" as the boards draw it); without
		 * it the cell shows `0` as before. Otherwise the row's value of the
		 * column's `valueField` (else its key) via `getCellValue`.
		 *
		 * @spec openspec/specs/aggregate-zero-label/spec.md#requirement-a-count-column-can-name-zero
		 * @spec openspec/specs/cell-config-growth/spec.md#requirement-a-column-can-show-one-field-and-sort-on-another
		 * @param {object} row The row data.
		 * @param {object} col The column definition.
		 * @return {unknown} The value handed to the slot / CnCellRenderer.
		 */
		cellValue(row, col) {
			if (col && typeof col.expression === 'string' && col.expression !== '') {
				const answer = (this.expressionValues[String(row[this.rowKey])] || {})[col.key]
				return answer && Object.hasOwn(answer, 'value') ? answer.value : ''
			}
			if (col && col.aggregate) {
				const cached = this.aggregateValues[String(row[this.rowKey])]
				const v = cached ? cached[col.key] : undefined
				if (v === undefined) {
					return this.aggregateLoading ? '…' : ''
				}
				if (v === null && !(typeof col.aggregate.zeroLabel === 'string' && col.aggregate.zeroLabel !== '')) {
					return ''
				}
				const zeroLabel = col.aggregate.zeroLabel
				if ((v === 0 || v === '0' || v === null) && typeof zeroLabel === 'string' && zeroLabel !== '') {
					return typeof this.cnTranslate === 'function' ? this.cnTranslate(zeroLabel) : zeroLabel
				}
				return v
			}
			// `col.compute`: a value derived from the row (a duration, a sum or
			// count over a related list, a label map, a formula or a band).
			if (col && col.compute && typeof col.compute === 'object') {
				return computeField(row, col.compute) ?? ''
			}
			// `col.daysSince`: whole days from the row's date field to now (a lead's
			// days open); '' when the field holds no date.
			if (col && typeof col.daysSince === 'string' && col.daysSince !== '') {
				return daysSince(this.getCellValue(row, col.daysSince))
			}
			// `col.template`: the cell reads a line built from the row's fields
			// ("Shift {floatAt|date}, {drawer}"), in the host's translation.
			if (col && typeof col.template === 'string' && col.template !== '') {
				return this.cellLineValue(row, this.translateLabel(col.template), col)
			}
			// `valueWhen`: the first rule that holds on the row names the value
			// ("visible" for a published notice whose window runs).
			const ruled = Array.isArray(col && col.valueWhen) ? col.valueWhen.find((rule) => rule && ruleHolds(rule.when, row)) : undefined
			if (ruled) {
				return ruled.value
			}
			const value = (col && col.fromList && typeof col.fromList === 'object')
				? valueFromList(row, col.fromList)
				: (Array.isArray(col && col.firstOf) ? this.firstValueOf(row, col.firstOf) : this.getCellValue(row, this.columnValueField(col)))
			const empty = value === null || value === undefined || value === ''
			// `emptyValueBy`: what an empty cell means depends on another field
			// of the row (a retention period left empty on a result that is
			// kept reads "Permanent", on one that is destroyed it stays empty).
			if (empty && col && col.emptyValueBy && typeof col.emptyValueBy === 'object') {
				const words = this.emptyValueFor(row, col.emptyValueBy)
				if (words !== '') {
					return words
				}
			}
			// `emptyValue`: what a row without a value holds, so a badge column draws one for every row.
			if (empty && col && Object.hasOwn(col, 'emptyValue')) {
				return col.emptyValue
			}
			return value
		},

		/**
		 * The words an empty cell reads (`col.emptyLabel`, translated), shown as
		 * text past the column's format and widget; '' when the cell has a
		 * value or the column has no label.
		 *
		 * @param {object} row The row data.
		 * @param {object} col The column definition.
		 * @return {string} The words, or ''.
		 * @spec openspec/specs/data-table/spec.md
		 */
		emptyLabelFor(row, col) {
			if (!col || typeof col.emptyLabel !== 'string' || col.emptyLabel === '') {
				return ''
			}
			const value = this.cellValue(row, col)
			if (value !== null && value !== undefined && value !== '') {
				return ''
			}
			return typeof this.cnTranslate === 'function' ? this.cnTranslate(col.emptyLabel) : col.emptyLabel
		},

		/**
		 * The words an empty cell shows, picked by another field of the row:
		 * `{ field, values: { <that field's value>: <words> } }`, translated.
		 *
		 * @param {object} row The row data.
		 * @param {{field: string, values: object}} spec The column's `emptyValueBy`.
		 * @return {string} The words, '' when the row's value has none.
		 */
		emptyValueFor(row, spec) {
			const key = this.getCellValue(row, spec.field)
			const values = spec.values && typeof spec.values === 'object' ? spec.values : {}
			if (key === null || key === undefined || !Object.hasOwn(values, String(key))) {
				return ''
			}
			const words = values[String(key)]
			if (typeof words !== 'string' || words === '') {
				return ''
			}
			return typeof this.cnTranslate === 'function' ? this.cnTranslate(words) : words
		},

		/**
		 * Whether an aggregate cell shows its `zeroLabel` as muted text instead
		 * of through the column's widget (`aggregate.zeroAs: "text"`): a count
		 * of zero, or a max with nothing to read.
		 *
		 * @param {object} row The row data.
		 * @param {object} col The column definition.
		 * @return {boolean}
		 * @spec openspec/changes/archive/2026-12-05-aggregate-zero-as-text/specs/index-page/spec.md#requirement-a-count-column-can-show-its-zero-label-as-text
		 */
		isTextZero(row, col) {
			const aggregate = col && col.aggregate
			if (!aggregate || aggregate.zeroAs !== 'text' || typeof aggregate.zeroLabel !== 'string' || aggregate.zeroLabel === '') {
				return false
			}
			const cached = this.aggregateValues[String(row[this.rowKey])]
			const v = cached ? cached[col.key] : undefined
			return v === 0 || v === '0' || v === null
		},

		/**
		 * The first of a column's `firstOf` fields (dotted paths allowed) that
		 * holds a value other than an object: a line's own name, else its
		 * linked product's name, else its description. Undefined when none does.
		 *
		 * @param {object} row The row data.
		 * @param {Array<string>} paths The fields, in order.
		 * @return {unknown} The value.
		 * @spec openspec/specs/data-table/spec.md#requirement-a-cell-shows-the-first-field-that-has-a-value
		 */
		firstValueOf(row, paths) {
			for (const path of paths) {
				const value = this.getCellValue(row, path)
				if (value !== null && value !== undefined && value !== '' && typeof value !== 'object') {
					return value
				}
			}
			return undefined
		},

		/**
		 * The row field a column's cell shows: `col.valueField` when set, else
		 * `col.key`. The key stays what the header sorts and filters on, so a
		 * column can sort on a stored order and show the word it orders.
		 *
		 * @param {object} col Column definition.
		 * @return {string} The field to read.
		 * @spec openspec/specs/cell-config-growth/spec.md#requirement-a-column-can-show-one-field-and-sort-on-another
		 */
		columnValueField(col) {
			return col && typeof col.valueField === 'string' && col.valueField !== '' ? col.valueField : col.key
		},

		/**
		 * Read the records that describe the `rowGroups` sections: the
		 * declared `groups`, else one GET of `source.url`. A failed read
		 * leaves the heads on the raw group values.
		 *
		 * @spec openspec/changes/archive/2026-12-05-table-row-groups/specs/index-page/spec.md#requirement-a-table-can-show-its-rows-in-sections-by-a-field
		 * @return {Promise<void>}
		 */
		async loadRowGroupRecords() {
			const config = this.rowGroups
			if (!config || !config.field) {
				this.rowGroupRecords = []
				return
			}
			if (Array.isArray(config.groups)) {
				this.rowGroupRecords = config.groups
				return
			}
			const url = config.source && typeof config.source.url === 'string' ? config.source.url : ''
			if (url === '') {
				this.rowGroupRecords = []
				return
			}
			try {
				const { data } = await axios.get(/^https?:/.test(url) ? url : generateUrl(url))
				const path = config.source.path || 'results'
				const records = Array.isArray(data) ? data : readPath(data, path)
				this.rowGroupRecords = Array.isArray(records) ? records : []
			} catch (error) {
				// eslint-disable-next-line no-console
				console.warn('[CnDataTable] rowGroups source could not be read', error)
				this.rowGroupRecords = []
			}
		},

		/**
		 * For every column that declares `aggregate`, issue one request per
		 * visible row against the related OpenRegister collection and cache the
		 * answer in `aggregateValues`: `op: "count"` asks one row (`_limit=1`) and keeps
		 * the total, `op: "max"` asks for the one object with the highest `field`
		 * (`_limit=1`, sorted descending) and keeps that value, null when there
		 * is none (shown as `zeroLabel`, else an empty cell), `op: "list"` joins the
		 * `field` of every related object in `sort` order, all rows in one request.
		 * Batched with `Promise.all`; a per-request failure degrades that one
		 * cell to an empty cell (logged), never the page. A monotonic request id
		 * discards a stale batch when `rows` / columns change mid-flight.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/index-page/spec.md
		 * @spec openspec/specs/index-page/spec.md#requirement-a-column-aggregate-can-list-the-related-records
		 */
		/**
		 * Whether an `expression` column's answer for this row is an error
		 * (thrown, timed out, no evaluator): the cell shows the marker.
		 *
		 * @spec openspec/specs/code-frame/spec.md#requirement-expressions-run-in-one-sandboxed-frame-per-page
		 * @param {object} row The row.
		 * @param {object} col The column.
		 * @return {boolean} True when the cell failed.
		 */
		expressionFailed(row, col) {
			if (!col || typeof col.expression !== 'string' || col.expression === '') {
				return false
			}
			const answer = (this.expressionValues[String(row[this.rowKey])] || {})[col.key]
			return Boolean(answer && Object.hasOwn(answer, 'error'))
		},

		/**
		 * Compute the `expression` columns of the rendered rows in one batch
		 * through the page's evaluator, over `row`, `user` and `route`. No
		 * expression runs in the page; without an evaluator every cell shows
		 * the marker. A table without expression columns sends nothing.
		 *
		 * @spec openspec/specs/code-frame/spec.md#requirement-expressions-run-in-one-sandboxed-frame-per-page
		 * @return {Promise<void>}
		 */
		async loadExpressions() {
			const cols = (this.effectiveColumns || []).filter((col) => col && typeof col.expression === 'string' && col.expression !== '')
			const rows = this.effectiveRows || []
			if (cols.length === 0 || rows.length === 0) {
				if (Object.keys(this.expressionValues).length > 0) {
					this.expressionValues = {}
				}
				return
			}
			const user = getCurrentUser()
			const scopeBase = {
				user: user ? { uid: user.uid, displayName: user.displayName } : null,
				route: { ...(this.$route?.params || {}) },
			}
			const items = []
			for (const row of rows) {
				const id = String(row[this.rowKey])
				for (const col of cols) {
					items.push({ key: id + '\u0000' + col.key, id, col: col.key, expression: col.expression, scope: { ...scopeBase, row } })
				}
			}
			const seq = (this.expressionSeq = (this.expressionSeq || 0) + 1)
			const evaluator = this.cnExpressionEvaluator
			const answers = evaluator && typeof evaluator.evaluate === 'function'
				? await evaluator.evaluate(items.map(({ key, expression, scope }) => ({ key, expression, scope: JSON.parse(JSON.stringify(scope)) })))
				: {}
			if (seq !== this.expressionSeq) {
				return
			}
			const next = {}
			for (const item of items) {
				next[item.id] = next[item.id] || {}
				next[item.id][item.col] = answers[item.key] || { error: 'unavailable' }
			}
			this.expressionValues = next
		},

		async loadAggregates() {
			const aggCols = this.effectiveColumns.filter((c) => c && c.aggregate && (isEndpointAggregate(c) || c.aggregate.op === 'count' || ((c.aggregate.op === 'max' || c.aggregate.op === 'list') && c.aggregate.field)))
			if (aggCols.length === 0) {
				if (Object.keys(this.aggregateValues).length > 0) {
					this.aggregateValues = {}
				}
				this.aggregateLoading = false
				return
			}
			const id = ++this.aggregateRequestId
			this.aggregateLoading = true
			const next = new Map()
			const jobs = []
			for (const row of this.rows) {
				cellsOf(next, String(row[this.rowKey]))
			}
			for (const col of aggCols) {
				const agg = col.aggregate
				if (isEndpointAggregate(col) || !agg.register || !agg.schema) {
					continue
				}
				// One request per column: every row's count in one batch.
				// `max` (the highest `field`, "Laatste contact") stays per row.
				const rows = this.rows
				jobs.push(fetchRowAggregates(agg, rows, (r, path) => this.getCellValue(r, path))
					.then((outcomes) => {
						outcomes.forEach((outcome, index) => {
							const rowKey = String(rows[index][this.rowKey])
							if ('error' in outcome) {
								// eslint-disable-next-line no-console
								console.warn(`[CnDataTable] aggregate "${col.key}" count failed for row ${rowKey}`, outcome.error)
							}
							cellsOf(next, rowKey)[col.key] = 'error' in outcome ? undefined : outcome.value
						})
					}))
			}
			for (const col of aggCols.filter(isEndpointAggregate)) {
				jobs.push(this.loadEndpointAggregate(col, next, id))
			}
			await Promise.all(jobs)
			if (id !== this.aggregateRequestId) {
				return
			}
			this.aggregateValues = Object.fromEntries(next)
			this.aggregateLoading = false
		},

		/**
		 * Whether a column is left out: an aggregate whose `requiresApp` is
		 * not installed, or whose endpoint answered `available: false`.
		 *
		 * @param {object} col The column.
		 * @return {boolean} True when the column is not drawn.
		 * @spec openspec/specs/cn-data-table/spec.md
		 */
		isAggregateHidden(col) {
			const agg = col && typeof col === 'object' ? col.aggregate : null
			if (!agg) {
				return false
			}
			if (typeof agg.requiresApp === 'string' && agg.requiresApp !== '' && !isAppInstalled(agg.requiresApp)) {
				return true
			}
			return this.aggregateUnavailable[col.key] === true
		},

		/**
		 * Read an endpoint aggregate for the visible rows in one request:
		 * GET `aggregate.endpoint` with `keys` (the rows' `aggregate.key`
		 * values), answered by `{ available, values: { key: value } }`. A row
		 * the answer does not name, or with no key, counts 0. `available: false`
		 * hides the column.
		 *
		 * @param {object} col The column.
		 * @param {Map<string, object>} next The values being built, by row then column.
		 * @param {number} id The batch id, to drop a stale answer.
		 * @return {Promise<void>}
		 * @spec openspec/specs/cn-data-table/spec.md
		 */
		async loadEndpointAggregate(col, next, id) {
			const agg = col.aggregate
			const keyOf = (row) => {
				const value = this.getCellValue(row, agg.key)
				return value === undefined || value === null || value === '' ? '' : String(value)
			}
			const keys = [...new Set(this.rows.map(keyOf).filter((k) => k !== ''))]
			let values = {}
			if (keys.length > 0) {
				try {
					const res = await axios.get(generateUrl(agg.endpoint), { params: { keys } })
					const body = (res && res.data) || {}
					if (body.available === false) {
						if (id === this.aggregateRequestId) {
							this.aggregateUnavailable = { ...this.aggregateUnavailable, [col.key]: true }
						}
						return
					}
					values = body.values && typeof body.values === 'object' ? body.values : {}
				} catch (e) {
					// eslint-disable-next-line no-console
					console.warn(`[CnDataTable] aggregate "${col.key}" endpoint failed`, e)
					return
				}
			}
			for (const row of this.rows) {
				const k = keyOf(row)
				cellsOf(next, String(row[this.rowKey]))[col.key] = k !== '' && values[k] !== undefined ? values[k] : 0
			}
		},

		isSelected(row) {
			return this.selectedIds.includes(row[this.rowKey])
		},

		/**
		 * Relays a notice's action button.
		 *
		 * @param {object} entry The notice action that was pressed
		 * @param {object} notice The notice the action belongs to
		 */
		onNoticeAction(entry, notice) {
			/**
			 * @event notice-action Emitted when an action button on one of the table's `notices` is pressed.
			 * @type {object}
			 */
			this.$emit('notice-action', entry, notice)
		},

		/**
		 * Relays a dismissed notice.
		 *
		 * @param {object} notice The notice that was closed
		 */
		onNoticeDismiss(notice) {
			/**
			 * @event notice-dismiss Emitted when the reader closes a dismissible notice; the payload is that notice.
			 * @type {object}
			 */
			this.$emit('notice-dismiss', notice)
		},

		/**
		 * The accessible name of a row's select checkbox: `selectRowLabel`
		 * called with the row when it is a function, else the string itself.
		 *
		 * @param {object} row The row
		 * @return {string} The checkbox's `aria-label`
		 */
		/**
		 * @param {object} row The row.
		 * @return {boolean} Whether the row is done under `rowCheck`.
		 */
		isRowChecked(row) {
			return Boolean(this.checkField) && row?.[this.checkField] === this.rowCheck.doneValue
		},

		/**
		 * @param {object} row The row.
		 * @return {string} "{title} afronden", or "{title} heropenen" for a done row.
		 */
		rowCheckLabel(row) {
			const key = this.rowCheck?.titleKey || this.effectiveColumns[this.titleColumnIndex]?.key || 'title'
			const title = String(row?.[key] ?? row?.title ?? row?.name ?? '')
			return this.isRowChecked(row)
				? t('nextcloud-vue', 'Reopen {title}', { title })
				: t('nextcloud-vue', 'Complete {title}', { title })
		},

		/**
		 * @param {object} row The row whose box was operated.
		 */
		onRowCheck(row) {
			/**
			 * @event row-check Emitted when a row's check box is operated (`rowCheck`). Payload: `{ row, checked }`, `checked` the state the user asks for. The table saves nothing; the host saves the row.
			 * @type {{row: object, checked: boolean}}
			 */
			this.$emit('row-check', { row, checked: !this.isRowChecked(row) })
		},

		rowSelectLabel(row) {
			return typeof this.selectRowLabel === 'function'
				? this.selectRowLabel(row)
				: this.selectRowLabel
		},

		/**
		 * Row-body click: toggles selection when `selectable` (ignoring drags),
		 * otherwise emits `row-click` for navigation.
		 *
		 * @param {object} row The clicked row object
		 * @param {MouseEvent} [event] The originating click event.
		 */
		onRowClick(row, event) {
			if (this.wasDrag(event)) {
				return
			}
			if (this.selectable && !this.rowClickToView) {
				this.toggleSelect(row)
				return
			}
			this.emitRowClick(row, event)
		},

		/**
		 * Row mousedown: record the press for the drag guard, and on a row a
		 * middle click opens, keep the browser from starting autoscroll.
		 *
		 * @param {MouseEvent} event The mousedown event.
		 */
		onRowMouseDown(event) {
			this.onPointerDown(event)
			if (!this.selectable || this.rowClickToView) {
				preventMiddleClickAutoscroll(event)
			}
		},

		/**
		 * Row-body middle click: emits `row-aux-click`, not `row-click`, so an
		 * existing `row-click` listener that navigates never moves the current
		 * tab away; `rowClickRoute` still opens the row in a new tab. Ignored
		 * for other buttons, nested controls, drags and select-on-click tables.
		 *
		 * @param {object} row The clicked row object
		 * @param {MouseEvent} event The originating auxclick event.
		 */
		onRowAuxClick(row, event) {
			if (!isRowMiddleClick(event) || this.wasDrag(event)) {
				return
			}
			if (this.selectable && !this.rowClickToView) {
				return
			}
			/**
			 * @event row-aux-click Emitted on a row-body middle click, under the same conditions as `row-click`, so a host can open the row in a new tab (see `openRowTarget`). Payload: `(row, event)` — the clicked row object and the native auxclick event.
			 * @type {object} The clicked row object.
			 */
			this.$emit('row-aux-click', row, event)
			this.followRowClickRoute(row, event)
		},

		/**
		 * Emit `row-click` and follow `rowClickRoute` when set.
		 *
		 * @param {object} row The clicked row object
		 * @param {MouseEvent} [event] The originating click event.
		 */
		emitRowClick(row, event) {
			/**
			 * @event row-click Emitted on a row-body click for navigation. Fires when `selectable` is false, OR when `rowClickToView` is set (selection then happens via the checkbox column). Payload: `(row, event)` — the clicked row object and the native click event, so a host can open the row in a new tab on a ctrl/cmd/shift click (see `openRowTarget`). A middle click emits `row-aux-click` instead.
			 * @type {object} The clicked row object.
			 */
			this.$emit('row-click', row, event)
			this.followRowClickRoute(row, event)
		},

		/**
		 * Follow `rowClickRoute` for a row click: in place, or in a new tab on
		 * a ctrl/cmd/shift or middle click.
		 *
		 * @param {object} row The clicked row object
		 * @param {MouseEvent} [event] The originating click or auxclick event.
		 */
		followRowClickRoute(row, event) {
			// A new-tab click opens the route in a new tab, unless a listener
			// already did.
			if (this.rowClickRoute && this.$router && !isNewTabHandled(event)) {
				const route = this.rowClickRoute(row)
				if (route) {
					markNewTabHandled(event, openRowTarget(event, typeof route === 'string' ? { path: route } : route, this.$router))
				}
			}
		},

		/**
		 * A plain or alt click on a row link routes in place; a new-tab click
		 * is left to the browser, which opens the href itself.
		 *
		 * @param {object} row The row the link belongs to.
		 * @param {MouseEvent} event The click event.
		 */
		onRowLinkClick(row, event) {
			const link = this.rowLinks[String(row[this.rowKey])]
			if (!link) {
				return
			}
			// Alt-click on a link downloads it; a row opens like a plain click.
			if (event.altKey && !isNewTabClick(event) && !event.defaultPrevented) {
				event.preventDefault()
				this.$router.push(link.target).catch(() => {})
				return
			}
			followLinkClick(event, link.target, this.$router)
		},

		/**
		 * The row link's accessible name: the row's first cell when it holds
		 * plain text, else a generic name.
		 *
		 * @param {object} row The row.
		 * @param {object} col The first data column.
		 * @return {string}
		 */
		rowLinkLabel(row, col) {
			const value = this.cellValue(row, col)
			if (['string', 'number'].includes(typeof value) && String(value).trim() !== '') {
				return String(value)
			}
			return t('nextcloud-vue', 'Open row')
		},

		/**
		 * Row right-click: forward the row + originating event so a host can
		 * open a context menu. The browser menu is prevented, except on a row
		 * link when no host listens, so its link actions stay available.
		 *
		 * @param {object} row The right-clicked row object.
		 * @param {MouseEvent} event The originating contextmenu event.
		 */
		onRowContextMenu(row, event) {
			const fromRowLink = event.target?.closest?.('.cn-table-row__link')
			// `$.vnode.props`, not `$attrs`: a declared emit is stripped from `$attrs`.
			if (!fromRowLink || this.$.vnode.props?.onRowContextMenu) {
				event.preventDefault()
			}
			/**
			 * @event row-context-menu Emitted on a row right-click (contextmenu) for hosts that render a context menu.
			 * @type {{ row: object, event: MouseEvent }}
			 */
			this.$emit('row-context-menu', { row, event })
		},

		/**
		 * Index of `key` within `effectiveSortKeys`, or -1 when not active.
		 * Used by the template for the arrow.
		 *
		 * @param {string} key Column key.
		 * @return {number}
		 */
		sortKeyIndex(key) {
			return this.effectiveSortKeys.findIndex((k) => k && k.key === key)
		},

		/**
		 * The 1-based priority badge for `key` among the rendered sort keys, or null when fewer than two rendered columns are sorted or `key` is not one of them.
		 *
		 * @param {string} key Column key.
		 * @return {number|null}
		 */
		sortBadgeFor(key) {
			if (this.renderedSortKeys.length < 2) {
				return null
			}
			const index = this.renderedSortKeys.findIndex((k) => k.key === key)
			return index === -1 ? null : index + 1
		},

		/**
		 * `aria-sort` value for a column header: `'ascending'`/`'descending'` for the first rendered sort key only, per WCAG guidance that `aria-sort` describes single-column sort state.
		 * `null` omits the attribute entirely (unsorted, not sortable, or not the first rendered sort key).
		 *
		 * @param {object} col Column definition.
		 * @return {string|null}
		 */
		ariaSortFor(col) {
			if (!col.sortable) {
				return null
			}
			const primary = this.renderedSortKeys[0]
			if (!primary || primary.key !== col.key) {
				return null
			}
			return primary.order === 'asc' ? 'ascending' : 'descending'
		},

		/**
		 * Header click: plain click = single-sort (existing behavior,
		 * unchanged); shift+click appends/cycles the column as a secondary or
		 * tertiary sort key. See `src/utils/multiColumnSort.js`.
		 *
		 * @param {string} key Column key.
		 * @param {MouseEvent} [event] The originating click event.
		 */
		/**
		 * The filter definition for a column, or null when it does not filter
		 * (header filters off, `filterable: false`, or nothing to filter on).
		 *
		 * @param {object} col The column.
		 * @return {object|null}
		 */
		filterDefFor(col) {
			if (!this.filterable || !col) {
				return null
			}
			return columnFilterDef(col, this.filterSchema || this.schema)
		},

		/**
		 * The filter definition the panel shows: enum option labels in the
		 * reader's language (they come from the schema in English, as the cells' do).
		 *
		 * @param {object} col The column.
		 * @return {object|null}
		 */
		translatedFilterDef(col) {
			const def = this.filterDefFor(col)
			if (!def || def.kind !== 'enum') {
				return def
			}
			return { ...def, options: (def.options || []).map((o) => ({ ...o, label: this.translateLabel(o.label) })) }
		},

		columnFilterStateFor(col) {
			return columnFilterState(this.filterDefFor(col), this.headerFilters())
		},

		isColumnFiltered(col) {
			const def = this.filterDefFor(col)
			return !!def && isColumnFilterActive(def, this.headerFilters())
		},

		/**
		 * The filter map the headers show: the table's own under `localHeaders`,
		 * else the host's `activeFilters`.
		 *
		 * @return {object}
		 */
		headerFilters() {
			return this.localHeaders ? this.localFilters : this.activeFilters
		},

		/**
		 * Under `localHeaders`, lay a header filter's parameters over the
		 * table's own filter map; an empty list clears its parameter.
		 *
		 * @param {object} params `{ paramKey: values[] }`.
		 * @return {void}
		 * @spec openspec/specs/cn-data-table/spec.md#requirement-a-table-can-sort-and-filter-the-rows-it-holds
		 */
		applyLocalFilter(params) {
			if (!this.localHeaders) {
				return
			}
			const next = { ...this.localFilters }
			for (const [key, values] of Object.entries(params || {})) {
				if (Array.isArray(values) && values.length > 0) {
					next[key] = values
				} else {
					delete next[key]
				}
			}
			this.localFilters = next
		},

		/**
		 * Accessible name of a column's sort button, "Sort by <column>". A
		 * column without a label falls back to its key, so the button is
		 * never nameless.
		 *
		 * @param {object} col The column.
		 * @return {string}
		 */
		sortButtonLabel(col) {
			const column = this.translateLabel(col.label) || col.key
			return t('nextcloud-vue', 'Sort by {column}', { column })
		},

		filterButtonLabel(col) {
			const column = this.translateLabel(col.label)
			return this.isColumnFiltered(col)
				? t('nextcloud-vue', 'Filter by {column}, active', { column })
				: t('nextcloud-vue', 'Filter by {column}', { column })
		},

		/**
		 * Short text for an active filter: the picked labels, or the range.
		 *
		 * @param {object} col The column.
		 * @return {string}
		 */
		columnFilterSummary(col) {
			const def = this.filterDefFor(col)
			const state = this.columnFilterStateFor(col)
			if (!def) {
				return ''
			}
			// The "no value" choice (`filterEmpty`) reads as its own label.
			if (state.empty === true) {
				return def.emptyLabel
			}
			if (def.kind === 'enum') {
				const labels = Object.fromEntries((def.options || []).map((o) => [o.value, o.label]))
				return state.values.map((v) => this.translateLabel(labels[v] || v)).join(', ')
			}
			if (def.kind === 'reference') {
				return n('nextcloud-vue', '{count} selected', '{count} selected', state.values.length, { count: state.values.length })
			}
			if (def.kind === 'number' || def.kind === 'date') {
				if (state.from && state.to) {
					return t('nextcloud-vue', '{from} to {to}', { from: state.from, to: state.to })
				}
				return state.from
					? t('nextcloud-vue', 'from {value}', { value: state.from })
					: t('nextcloud-vue', 'up to {value}', { value: state.to })
			}
			if (def.kind === 'boolean') {
				return state.value === 'true' ? t('nextcloud-vue', 'Yes') : t('nextcloud-vue', 'No')
			}
			return state.value
		},

		/**
		 * Open or close a column's filter panel under its button.
		 *
		 * @param {object} col The column.
		 * @param {Event} event The click.
		 * @return {void}
		 */
		toggleColumnFilter(col, event) {
			if (this.openFilterKey === col.key) {
				this.closeColumnFilter()
				return
			}
			const target = event && event.currentTarget
			this.filterAnchorRect = target && typeof target.getBoundingClientRect === 'function'
				? target.getBoundingClientRect()
				: null
			this.openFilterKey = col.key
		},

		/**
		 * Close the open panel and give focus back to its button.
		 *
		 * @return {void}
		 */
		closeColumnFilter() {
			const key = this.openFilterKey
			this.openFilterKey = ''
			if (!key) {
				return
			}
			this.$nextTick(() => {
				const ref = this.$refs['filterButton-' + key]
				const button = Array.isArray(ref) ? ref[0] : ref
				if (button && typeof button.focus === 'function') {
					button.focus()
				}
			})
		},

		/**
		 * Apply a panel's state: emit the query parameters it stands for.
		 *
		 * @param {object} col The column.
		 * @param {object} state The panel state.
		 * @return {void}
		 * @spec openspec/specs/cn-data-table/spec.md#requirement-a-header-filter-speaks-the-sidebars-query-language
		 */
		applyColumnFilter(col, state) {
			const def = this.filterDefFor(col)
			if (def) {
				const params = columnFilterParams(def, state)
				this.applyLocalFilter(params)
				/**
				 * @event column-filter A header filter was applied or cleared.
				 * @type {{ key: string, params: object }} `params` maps each query parameter the column owns to its values; an empty list clears it.
				 */
				this.$emit('column-filter', { key: col.key, params })
			}
			this.closeColumnFilter()
		},

		clearColumnFilter(col) {
			const def = this.filterDefFor(col)
			if (def) {
				const params = clearedColumnFilterParams(def)
				this.applyLocalFilter(params)
				this.$emit('column-filter', { key: col.key, params })
			}
		},

		onHeaderClick(key, event) {
			this.applySort(key, !!(event && event.shiftKey))
		},

		/**
		 * Header keydown: `Enter` = plain click, `Shift+Enter` = shift+click.
		 *
		 * @param {string} key Column key.
		 * @param {KeyboardEvent} event The originating keydown event.
		 */
		onHeaderKeydown(key, event) {
			if (event.key !== 'Enter') {
				return
			}
			event.preventDefault()
			this.applySort(key, !!event.shiftKey)
		},

		/**
		 * Compute and emit the next sort state for a header interaction.
		 *
		 * @param {string} key Column key.
		 * @param {boolean} append `true` for a shift+click/shift+Enter (append/cycle a secondary key).
		 */
		applySort(key, append) {
			const keys = nextSortState(this.effectiveSortKeys, key, { append })
			if (this.localHeaders) {
				this.localSortKeys = keys
			}
			const primary = keys[0] || null
			/**
			 * @event sort Emitted when a sortable column header is clicked (plain click) or shift-clicked (multi-sort).
			 * @type {{ key: string|null, order: 'asc'|'desc'|null, keys: Array<{key: string, order: 'asc'|'desc'}> }}
			 * `key`/`order` mirror the PRIMARY (first) active sort key exactly as the pre-multi-sort single-key
			 * contract did (`null`/`null` when cleared) — existing listeners destructuring `{ key, order }` are
			 * unaffected. `keys` is new: the full ordered list (0 to 3 entries) for multi-sort-aware hosts.
			 */
			this.$emit('sort', {
				key: primary ? primary.key : null,
				order: primary ? primary.order : null,
				keys,
			})
		},

		/**
		 * Whether a parent row's children are folded away (`parentField`).
		 *
		 * @param {object} row The parent row.
		 * @return {boolean}
		 */
		isParentFolded(row) {
			return this.foldedParents.includes(String(row[this.rowKey]))
		},

		/**
		 * Fold or unfold a parent row's children.
		 *
		 * @param {object} row The parent row.
		 * @return {void}
		 */
		toggleParentFold(row) {
			const key = String(row[this.rowKey])
			this.foldedParents = this.isParentFolded(row)
				? this.foldedParents.filter((folded) => folded !== key)
				: [...this.foldedParents, key]
		},

		/**
		 * The accessible name of a parent row's fold toggle.
		 *
		 * @param {object} row The parent row.
		 * @return {string}
		 */
		parentFoldLabel(row) {
			return this.isParentFolded(row)
				? t('nextcloud-vue', 'Show the rows under this row')
				: t('nextcloud-vue', 'Hide the rows under this row')
		},

		toggleSelect(row) {
			const id = row[this.rowKey]
			const newIds = this.isSelected(row)
				? this.selectedIds.filter((i) => i !== id)
				: [...this.selectedIds, id]
			/** @event select Emitted when row selection changes. Payload: array of selected IDs. */
			this.$emit('select', newIds)
		},

		toggleSelectAll() {
			if (this.allSelected) {
				// Remove only current page IDs, preserving cross-page selections
				const currentPageIds = new Set(this.rows.map((row) => row[this.rowKey]))
				this.$emit('select', this.selectedIds.filter((id) => !currentPageIds.has(id)))
			} else {
				// Add current page IDs to existing selections
				const merged = new Set([...this.selectedIds, ...this.rows.map((row) => row[this.rowKey])])
				this.$emit('select', [...merged])
			}
			/** @event select-all Emitted when select-all checkbox is toggled. */
			this.$emit('select-all', !this.allSelected)
		},
	},
}
</script>
