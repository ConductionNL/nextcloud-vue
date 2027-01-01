<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div v-if="sections.length > 0" class="cn-record-list-sections" data-testid="cn-record-list-sections">
		<!-- `sections`: one card, several sources, each drawn as a record list of its own in order. -->
		<CnRecordListWidget
			v-for="(section, index) in sections"
			:key="`section-${index}`"
			:content="section"
			:objectId="objectId"
			:objectData="objectData"
			:data-testid="`cn-record-list-section-${index}`"
			@header="index === 0 ? $emit('header', $event) : null" />
	</div>
	<div
		v-else
		class="cn-record-list"
		:class="[`cn-record-list--${presentation}`, { 'cn-record-list--compact': content.density === 'compact', 'cn-record-list--pill-aside': presentation === 'cards' && content.cardPillAside === true, 'cn-record-list--stacked': content.density === 'stacked', 'cn-record-list--tiles': presentation === 'rows' && content.tiles === true, 'cn-record-list--rule-above': content.ruleAbove === true, 'cn-record-list--strong-title': content.strongTitle === true, 'cn-record-list--meta-beside': presentation === 'rows' && content.metaBeside === true, 'cn-record-list--data-table': presentation === 'table' && content.tableLook === 'data', 'cn-record-list--group-cards': isGrouped && content.groupLook === 'cards', 'cn-record-list--chevron': content.chevron === true, 'cn-record-list--sticky-headings': isGrouped && content.stickyGroupHeadings === true }]"
		data-testid="cn-record-list">
		<!-- `introAsHeading`: the intro is the group heading of a section
		     ("Te laat", "Risico"), dropped with an empty section that says nothing. -->
		<h3 v-if="intro && !absent && introAsHeading && !introHidden"
			class="cn-record-list__group-heading cn-record-list__intro-heading"
			data-testid="cn-record-list-intro">
			{{ intro }}
		</h3>
		<p v-else-if="intro && !absent && !introAsHeading" class="cn-record-list__intro" data-testid="cn-record-list-intro">
			{{ intro }}
		</p>
		<!-- `textFilter`: a typed value sent to the endpoint as its `param` query parameter (endpointSource only). -->
		<form v-if="textFilterSpec && !absent"
			class="cn-record-list__text-filter"
			role="search"
			data-testid="cn-record-list-text-filter"
			@submit.prevent="applyTextFilter">
			<label class="hidden-visually" :for="textFilterId">{{ textFilterSpec.label }}</label>
			<input
				:id="textFilterId"
				v-model="typedDraft"
				class="cn-record-list__text-filter-input"
				type="search"
				autocomplete="off"
				:placeholder="textFilterSpec.placeholder"
				data-testid="cn-record-list-text-filter-input">
			<NcButton type="submit" variant="secondary" data-testid="cn-record-list-text-filter-apply">
				{{ textFilterSpec.button }}
			</NcButton>
		</form>
		<p v-if="absent" class="cn-record-list__empty" data-testid="cn-record-list-absent">
			{{ absentLabel }}
		</p>
		<p v-else-if="error" class="cn-record-list__error" data-testid="cn-record-list-error">
			{{ errorLabel }}
		</p>
		<div v-else-if="loading && rows.length === 0" class="cn-record-list__loading">
			<CnWidgetPlaceholder shape="rows" :count="3" />
			<span class="hidden-visually">{{ loadingLabel }}</span>
		</div>
		<template v-else-if="rows.length === 0">
			<p v-if="emptyLabel !== ''" class="cn-record-list__empty" data-testid="cn-record-list-empty">
				{{ emptyLabel }}
			</p>
		</template>
		<!-- notice: the rows as sentences in one toned box ("2 waarschuwingen: ..."). -->
		<div
			v-else-if="presentation === 'notice'"
			class="cn-record-list__notice"
			:class="`cn-record-list__notice--${noticeVariant}`"
			role="note"
			data-testid="cn-record-list-notice">
			<CnIcon
				:name="noticeIcon"
				:size="18"
				class="cn-record-list__notice-icon"
				aria-hidden="true" />
			<p v-if="noticeLeadAfter" class="cn-record-list__notice-text">
				<strong class="cn-record-list__notice-title" data-testid="cn-record-list-notice-title">{{ noticeTitles }}</strong>
				<span v-if="noticeLead" class="cn-record-list__notice-lead" data-testid="cn-record-list-notice-lead">{{ noticeLead }}</span>
			</p>
			<p v-else class="cn-record-list__notice-text">
				{{ noticeText }}
			</p>
		</div>
		<!-- table: one row per record under a header, one cell per `columns`
		     entry; a cell past its `alertAbove` reads bold in the danger colour,
		     a `tone` cell is a toned label, a `sortable` header sorts the rows. -->
		<table v-else-if="presentation === 'table'" class="cn-record-list__table" data-testid="cn-record-list-table">
			<thead>
				<tr>
					<th
						v-for="col in tableColumns"
						:key="col.key"
						scope="col"
						:aria-sort="col.sortable ? sortStateOf(col.key) : undefined"
						:class="{ 'cn-record-list__cell--end': col.align === 'end' }">
						<span v-if="col.sortable || tableFilterable" class="cn-record-list__head">
							<button
								v-if="col.sortable"
								type="button"
								class="cn-record-list__sort"
								:data-testid="`cn-record-list-sort-${col.key}`"
								@click="toggleTableSort(col.key)">
								{{ col.label }}
								<ChevronUp v-if="sortStateOf(col.key) === 'ascending'" class="cn-record-list__sort-mark" :size="14" />
								<ChevronDown v-else class="cn-record-list__sort-mark" :size="14" />
							</button>
							<template v-else>
								{{ col.label }}
							</template>
							<!-- `content.filterable`: the head offers the values the column holds and keeps the rows with a chosen one. -->
							<NcActions
								v-if="tableFilterable"
								class="cn-record-list__head-filter"
								:aria-label="filterLabelOf(col.label)"
								:data-testid="`cn-record-list-filter-${col.key}`">
								<template #icon>
									<FilterOutline :size="14" />
								</template>
								<NcActionCheckbox
									v-for="option in tableFilterOptions(col.key)"
									:key="option"
									:modelValue="(tableFilters[col.key] || []).includes(option)"
									@update:modelValue="toggleTableFilter(col.key, option)">
									{{ option }}
								</NcActionCheckbox>
							</NcActions>
						</span>
						<template v-else>
							{{ col.label }}
						</template>
					</th>
					<th v-if="rowActions.length > 0" scope="col" class="cn-record-list__cell--actions">
						{{ rowActionsHeader }}
					</th>
				</tr>
			</thead>
			<tbody>
				<tr v-for="item in tableRows" :key="item.key" data-testid="cn-record-list-item">
					<td
						v-for="(cell, cellIndex) in item.cells"
						:key="cell.key"
						:style="cellIndex === 0 && item.depth > 0 ? `padding-inline-start: calc(${item.depth} * 16px)` : undefined"
						:class="{ 'cn-record-list__cell--end': cell.align === 'end', 'cn-record-list__cell--alert': cell.alert }">
						<CnStatusBadge
							v-if="cell.tone"
							:label="cell.text"
							:variant="cell.tone"
							size="small" />
						<router-link v-else-if="cellIndex === 0 && item.to" :to="item.to" class="cn-record-list__cell-text">
							{{ cell.text }}
						</router-link>
						<span v-else class="cn-record-list__cell-text">{{ cell.text }}</span>
						<span v-if="cell.sub" class="cn-record-list__cell-sub">{{ cell.sub }}</span>
					</td>
					<td v-if="rowActions.length > 0" class="cn-record-list__cell--actions">
						<NcActions
							v-if="item.rowActions.length > 0"
							:aria-label="rowActionsLabel"
							data-testid="cn-record-list-row-actions">
							<template v-for="entry in item.rowActions" :key="`row-action-${entry.index}`">
								<NcActionLink
									v-if="entry.href"
									:href="entry.href"
									:target="entry.external ? '_blank' : undefined"
									:data-testid="`cn-record-list-row-action-${entry.index}`">
									{{ entry.action.label }}
								</NcActionLink>
								<NcActionButton
									v-else
									:closeAfterClick="true"
									:data-testid="`cn-record-list-row-action-${entry.index}`"
									@click="runRowActionEntry(entry.action, item.row)">
									{{ entry.action.label }}
								</NcActionButton>
							</template>
						</NcActions>
					</td>
				</tr>
			</tbody>
		</table>
		<!-- checklist: an optional bar of the done share, then the rows in
		     columns, a done row ticked and an open one an empty circle
		     (DqTenant Inrichten). -->
		<div
			v-else-if="presentation === 'checklist'"
			class="cn-record-list__checklist-wrap">
			<div
				v-if="content.progress"
				class="cn-record-list__checklist-bar"
				role="progressbar"
				:aria-valuenow="checklistDone"
				aria-valuemin="0"
				:aria-valuemax="items.length"
				:aria-label="headerNote || undefined"
				data-testid="cn-record-list-checklist-bar">
				<span class="cn-record-list__checklist-fill" :style="{ width: `${checklistPercent}%` }" />
			</div>
			<ul
				class="cn-record-list__checklist"
				:style="{ '--cn-record-list-columns': checklistColumns }"
				data-testid="cn-record-list-checklist">
				<li
					v-for="item in items"
					:key="item.key"
					class="cn-record-list__check"
					:class="{
						'cn-record-list__check--done': isChecked(item.row),
						'cn-record-list__check--next': checkNextOf(item.row) !== null,
						'cn-record-list__check--meta-end': checklistMetaAtEnd,
					}"
					data-testid="cn-record-list-check">
					<span class="cn-record-list__check-mark" aria-hidden="true">
						<Check v-if="isChecked(item.row)" :size="14" />
					</span>
					<span class="cn-record-list__check-body">
						<span class="cn-record-list__check-title">
							{{ item.title }}
							<CnStatusBadge
								v-if="checkNextOf(item.row)"
								class="cn-record-list__check-next-pill"
								:label="checkNextOf(item.row).label"
								variant="primary"
								size="small"
								data-testid="cn-record-list-check-next-pill" />
						</span>
						<span
							v-if="checkMetaOf(item)"
							class="cn-record-list__check-meta"
							:class="{ 'cn-record-list__check-meta--missing': !isChecked(item.row) && checklistMissingText !== '' }"
							data-testid="cn-record-list-check-meta">{{ checkMetaOf(item) }}</span>
					</span>
					<span class="hidden-visually">{{ isChecked(item.row) ? doneLabel : openLabel }}</span>
					<NcButton
						v-if="checkNextOf(item.row) && checkNextOf(item.row).action"
						class="cn-record-list__check-next-action"
						variant="primary"
						:href="checkNextOf(item.row).action.href || undefined"
						data-testid="cn-record-list-check-next-action"
						@click="checkNextOf(item.row).action.href ? null : runCheckNextAction(item.row)">
						{{ checkNextOf(item.row).action.label }}
					</NcButton>
				</li>
			</ul>
		</div>
		<!-- notes: a field per row for what happened, recorded on the row's
		     own notes endpoint (DqDagAfsluiten "Nog open van vandaag"). -->
		<CnRecordNoteRows
			v-else-if="presentation === 'notes' && noteAction"
			:items="items"
			:action="noteAction"
			:recordAll="noteRecordAll"
			:leaf="content.rowLeaf || null" />
		<!-- `groupBy`: a heading per group, each group its own list, named by
		     its heading. Without it this is one list, as before. -->
		<template v-for="group in itemGroups" v-else :key="group.key">
			<div
				v-if="group.label && footerGroup !== '' && group.value === footerGroup"
				class="cn-record-list__group-head"
				data-testid="cn-record-list-group-head">
				<h3
					:id="group.headingId"
					class="cn-record-list__group-heading"
					data-testid="cn-record-list-group-heading">
					{{ group.label }}
				</h3>
				<NcButton
					variant="secondary"
					:class="{ 'cn-record-list__action--tonal': footerTonal, 'cn-button--tonal': footerTonal }"
					:disabled="footerDisabled"
					:aria-describedby="footerDisabled && footerAction.reason ? footerReasonId : null"
					data-testid="cn-record-list-footer-action"
					@click="runFooterAction">
					<template v-if="footerAction.icon" #icon>
						<CnIcon :name="footerAction.icon" :size="16" />
					</template>
					{{ footerAction.label }}
				</NcButton>
			</div>
			<h3
				v-else-if="group.label"
				:id="group.headingId"
				class="cn-record-list__group-heading"
				:class="group.tone ? `cn-record-list__group-heading--${group.tone}` : null"
				data-testid="cn-record-list-group-heading">
				{{ group.label }}
			</h3>
			<ul
				v-if="group.items.length > 0"
				class="cn-record-list__list"
				:class="{ 'cn-record-list__list--avatar-small': avatarSmall, 'cn-record-list__list--avatar-person': avatarPerson, 'cn-record-list__list--avatar-primary': avatarPrimary, 'cn-record-list__list--headline': headLine }"
				:aria-labelledby="group.label ? group.headingId : null"
				:data-testid="isGrouped ? 'cn-record-list-group' : null">
				<li
					v-for="item in group.items"
					:key="item.key"
					class="cn-record-list__item"
					:class="{ 'cn-record-list__item--band': item.band, 'cn-record-list__item--lead-pair': !!item.secondLeading }"
					data-testid="cn-record-list-item">
					<!-- rows with `rowAction`: the title is the link, and one action
					     ends the row instead of the chevron ("Beoordelen"). -->
					<div
						v-if="presentation === 'rows' && item.action"
						class="cn-record-list__row cn-record-list__row--action">
						<span v-if="item.leading"
							class="cn-record-list__leading"
							data-testid="cn-record-list-leading">{{ item.leading }}</span>
						<span v-if="item.secondLeading"
							class="cn-record-list__second-leading"
							data-testid="cn-record-list-second-leading">{{ item.secondLeading }}</span>
						<span v-if="item.initials || item.avatarIcon"
							class="cn-record-list__avatar"
							:class="item.avatarTone ? 'cn-status-badge--' + item.avatarTone : ''"
							aria-hidden="true"
							data-testid="cn-record-list-avatar">
							<CnIcon v-if="item.avatarIcon"
								:name="item.avatarIcon"
								:size="16"
								data-testid="cn-record-list-avatar-icon" />
							<template v-else>{{ item.initials }}</template>
						</span>
						<span v-if="item.dot"
							class="cn-record-list__dot"
							:class="{ 'cn-record-list__dot--small': dotSmall }"
							:style="{ background: item.dot }"
							aria-hidden="true"
							data-testid="cn-record-list-dot" />
						<span class="cn-record-list__main">
							<component
								:is="item.tag"
								v-if="item.title"
								class="cn-record-list__title"
								:class="{ 'cn-record-list__title--link': item.tag !== 'div' }"
								v-bind="item.attrs">
								{{ item.title }}
							</component>
							<span v-if="item.meta" class="cn-record-list__meta">{{ item.meta }}</span>
						</span>
						<span v-if="item.flag" class="cn-record-list__flag" data-testid="cn-record-list-flag">{{ item.flag }}</span>
						<span v-if="item.pill || item.badges.length > 0" class="cn-record-list__pills">
							<CnStatusBadge
								v-if="item.pill"
								:label="item.pill.label"
								:variant="item.pill.variant"
								size="small" />
							<template v-for="badge in item.badges" :key="badge.key">
								<span
									v-if="badge.look === 'text'"
									class="cn-record-list__badge-text"
									:class="`cn-record-list__badge-text--${badge.variant}`"
									:data-testid="`cn-record-list-badge-${badge.kind}`">{{ badge.label }}</span>
								<CnStatusBadge
									v-else
									:label="badge.label"
									:variant="badge.variant"
									size="small"
									:data-testid="`cn-record-list-badge-${badge.kind}`" />
							</template>
						</span>
						<span
							v-if="item.due"
							class="cn-record-list__due cn-record-list__due--column"
							:class="[`cn-record-list__due--${item.due.tone}`, { 'cn-record-list__due--soon': item.due.soon }]"
							data-testid="cn-record-list-due">{{ item.due.text }}</span>
						<span v-if="item.trailing" class="cn-record-list__trailing">{{ item.trailing }}</span>
						<component
							:is="item.action.tag"
							class="cn-record-list__action"
							:class="{ 'cn-record-list__action--outlined': rowActionOutlined, 'cn-record-list__action--icon': item.action.iconOnly }"
							v-bind="item.action.attrs"
							data-testid="cn-record-list-action"
							v-on="item.action.tag === 'button' ? { click: () => runRowAction(item.row) } : {}">
							<CnIcon v-if="item.action.icon" :name="item.action.icon" :size="16" />
							<template v-if="!item.action.iconOnly">
								{{ item.action.label }}
							</template>
						</component>
					</div>
					<!-- rows: title, meta and text, then the pill, the date and a chevron. -->
					<component
						:is="item.tag"
						v-else-if="presentation === 'rows'"
						class="cn-record-list__row"
						:class="{ 'cn-record-list__row--link': item.tag !== 'div', 'cn-record-list__row--chosen': item.chosen, 'cn-record-list__row--highlighted': item.highlighted }"
						:aria-current="item.highlighted ? 'true' : null"
						:data-highlighted="item.highlighted ? 'true' : null"
						v-bind="item.attrs"
						v-on="item.chooses ? { click: () => chooseRow(item.key, item.row) } : {}">
						<span v-if="item.leading"
							class="cn-record-list__leading"
							data-testid="cn-record-list-leading">{{ item.leading }}</span>
						<span v-if="item.secondLeading"
							class="cn-record-list__second-leading"
							data-testid="cn-record-list-second-leading">{{ item.secondLeading }}</span>
						<span v-if="pillFirst && !headLine && item.pill" class="cn-record-list__pill-start">
							<CnStatusBadge
								:label="item.pill.label"
								:variant="item.pill.variant"
								size="small" />
						</span>
						<span v-if="item.initials || item.avatarIcon"
							class="cn-record-list__avatar"
							:class="item.avatarTone ? 'cn-status-badge--' + item.avatarTone : ''"
							aria-hidden="true"
							data-testid="cn-record-list-avatar">
							<CnIcon v-if="item.avatarIcon"
								:name="item.avatarIcon"
								:size="16"
								data-testid="cn-record-list-avatar-icon" />
							<template v-else>{{ item.initials }}</template>
						</span>
						<span v-if="item.dot"
							class="cn-record-list__dot"
							:class="{ 'cn-record-list__dot--small': dotSmall }"
							:style="{ background: item.dot }"
							aria-hidden="true"
							data-testid="cn-record-list-dot" />
						<span v-if="iconTiles"
							class="cn-record-list__icon-tile"
							:class="iconTileTone ? `cn-record-list__icon-tile--${iconTileTone}` : null"
							:style="iconTileSize ? { '--cn-record-list-icon-tile-size': `${iconTileSize}px` } : null"
							aria-hidden="true"
							data-testid="cn-record-list-icon-tile">
							<CnIcon :name="item.icon" :size="iconTileSize && iconTileSize < 32 ? 14 : 18" />
						</span>
						<span class="cn-record-list__main" :class="{ 'cn-record-list__main--before-middle': barMiddle }">
							<!-- `headLine`: pill, title and meta on one line, the text under it (DqDagAfsluiten "Vandaag vastgelegd"). -->
							<span v-if="headLine" class="cn-record-list__headline" data-testid="cn-record-list-headline">
								<CnStatusBadge
									v-if="item.pill"
									:label="item.pill.label"
									:variant="item.pill.variant"
									size="small" />
								<CnReferencePreview
									v-if="item.title && item.preview"
									class="cn-record-list__title cn-record-list__title--link"
									:recordId="item.preview.recordId"
									:register="item.preview.register"
									:schema="item.preview.schema"
									:fetchRecord="fetchPreviewRecord"
									@openRecord="openPreviewed(item.preview.to)">
									{{ item.title }}
								</CnReferencePreview>
								<span v-else-if="item.title" class="cn-record-list__title cn-record-list__title--link">{{ item.title }}</span>
								<span v-if="item.meta" class="cn-record-list__meta">{{ item.meta }}</span>
							</span>
							<template v-else>
								<CnReferencePreview
									v-if="item.title && item.preview"
									class="cn-record-list__title"
									:recordId="item.preview.recordId"
									:register="item.preview.register"
									:schema="item.preview.schema"
									:fetchRecord="fetchPreviewRecord"
									@openRecord="openPreviewed(item.preview.to)">
									{{ item.title }}
								</CnReferencePreview>
								<span v-else-if="item.title" class="cn-record-list__title">{{ item.title }}</span>
								<span v-if="item.meta && !barMiddle" class="cn-record-list__meta">{{ item.meta }}</span>
							</template>
							<span v-if="item.text"
								:class="headLine ? 'cn-record-list__note' : 'cn-record-list__meta'"
								data-testid="cn-record-list-text">{{ item.text }}</span>
							<!-- `duePlacement: "below"`: the due text as a line under the title (DqDagAfsluiten "Morgen eerst"). -->
							<span
								v-if="item.due && dueBelow"
								class="cn-record-list__due cn-record-list__due--below"
								:class="[`cn-record-list__due--${item.due.tone}`, { 'cn-record-list__due--soon': item.due.soon }]"
								data-testid="cn-record-list-due">{{ item.due.text }}</span>
							<span v-if="item.links.length > 0" class="cn-record-list__meta" data-testid="cn-record-list-links">
								{{ linksLabel }}
								<template v-for="(link, linkIndex) in item.links" :key="link.id">
									<router-link v-if="link.to" :to="link.to">{{ link.label }}</router-link>
									<span v-else>{{ link.label }}</span><span v-if="linkIndex < item.links.length - 1">, </span>
								</template>
							</span>
						</span>
						<!-- `bar.placement: "middle"`: the bar and the meta line between the title and the figure (DqSupervisionPlan "Gepland en afgerond per categorie"). -->
						<span v-if="barMiddle" class="cn-record-list__middle" data-testid="cn-record-list-middle">
							<span
								v-if="item.bar"
								class="cn-record-list__bar cn-record-list__bar--middle"
								:class="{ 'cn-record-list__bar--over': item.bar.over }"
								role="meter"
								:aria-label="item.title || null"
								:aria-valuenow="item.bar.value"
								aria-valuemin="0"
								:aria-valuemax="item.bar.max"
								data-testid="cn-record-list-bar">
								<span class="cn-record-list__bar-fill" :style="{ width: `${item.bar.share}%` }" />
							</span>
							<span v-if="item.meta" class="cn-record-list__meta">{{ item.meta }}</span>
						</span>
						<span v-if="(item.pill && pillAside) || item.badges.length > 0 || (item.due && !dueBelow) || item.trailing || item.flag" class="cn-record-list__aside">
							<span v-if="item.flag" class="cn-record-list__flag" data-testid="cn-record-list-flag">{{ item.flag }}</span>
							<CnStatusBadge
								v-if="item.pill && pillAside"
								:label="item.pill.label"
								:variant="item.pill.variant"
								size="small" />
							<template v-for="badge in item.badges" :key="badge.key">
								<span
									v-if="badge.look === 'text'"
									class="cn-record-list__badge-text"
									:class="`cn-record-list__badge-text--${badge.variant}`"
									:data-testid="`cn-record-list-badge-${badge.kind}`">{{ badge.label }}</span>
								<CnStatusBadge
									v-else
									:label="badge.label"
									:variant="badge.variant"
									size="small"
									:data-testid="`cn-record-list-badge-${badge.kind}`" />
							</template>
							<span
								v-if="item.due && !dueBelow"
								class="cn-record-list__due"
								:class="[`cn-record-list__due--${item.due.tone}`, { 'cn-record-list__due--soon': item.due.soon }]"
								data-testid="cn-record-list-due">{{ item.due.text }}</span>
							<span v-if="item.trailing" class="cn-record-list__trailing">{{ item.trailing }}</span>
						</span>
						<ChevronRight
							v-if="item.tag !== 'div' && !item.chooses && content.chevron !== false"
							class="cn-record-list__chevron"
							:size="18"
							aria-hidden="true" />
						<template v-if="item.tag === 'div'">
							<template v-for="(action, actionIndex) in setFieldActions">
								<span
									v-if="setFieldDone(action, item.row)"
									:key="`set-field-done-${actionIndex}`"
									class="cn-record-list__set-field-done"
									data-testid="cn-record-list-set-field-done">
									<Check :size="14" aria-hidden="true" />{{ action.doneLabel }}
								</span>
								<NcButton
									v-else
									:key="`set-field-${actionIndex}`"
									:disabled="settingField"
									:ariaLabel="fillRow(action.ariaLabel, item.row) || undefined"
									data-testid="cn-record-list-set-field"
									@click="runSetField(action, item.row)">
									{{ action.label }}
								</NcButton>
							</template>
						</template>
						<span
							v-if="item.tag === 'div' && item.rowActions.length > 0 && rowActionsInline"
							class="cn-record-list__row-actions-inline"
							data-testid="cn-record-list-row-actions-inline">
							<NcButton
								v-for="entry in item.rowActions"
								:key="`row-action-${entry.index}`"
								:variant="entry.action.variant || 'secondary'"
								:href="entry.href || undefined"
								:target="entry.external ? '_blank' : undefined"
								:ariaLabel="fillRow(entry.action.ariaLabel, item.row) || undefined"
								:data-testid="`cn-record-list-row-action-${entry.index}`"
								@click="entry.href ? undefined : runRowActionEntry(entry.action, item.row)">
								{{ entry.action.label }}
							</NcButton>
						</span>
						<NcActions
							v-else-if="item.tag === 'div' && item.rowActions.length > 0"
							:aria-label="rowActionsLabel"
							data-testid="cn-record-list-row-actions">
							<template v-for="entry in item.rowActions" :key="`row-action-${entry.index}`">
								<NcActionLink
									v-if="entry.href"
									:href="entry.href"
									:target="entry.external ? '_blank' : undefined"
									:data-testid="`cn-record-list-row-action-${entry.index}`">
									{{ entry.action.label }}
								</NcActionLink>
								<NcActionButton
									v-else
									:closeAfterClick="true"
									:data-testid="`cn-record-list-row-action-${entry.index}`"
									@click="runRowActionEntry(entry.action, item.row)">
									{{ entry.action.label }}
								</NcActionButton>
							</template>
						</NcActions>
					</component>

					<!-- cards: a framed card per row, the icon and title with the pill
					     beside them, the meta line, and `trailing` as the large figure. -->
					<component
						:is="item.tag"
						v-else-if="presentation === 'cards'"
						class="cn-record-list__card"
						:class="{ 'cn-record-list__card--link': item.tag !== 'div' }"
						v-bind="item.attrs"
						data-testid="cn-record-list-card">
						<span class="cn-record-list__card-head">
							<span class="cn-record-list__card-title">
								<CnIcon
									v-if="cardIcons"
									class="cn-record-list__card-icon"
									:name="item.icon"
									:size="18" />
								<span v-if="item.title" class="cn-record-list__title">{{ item.title }}</span>
							</span>
							<span v-if="item.pill || item.badges.length > 0" class="cn-record-list__card-pills">
								<CnStatusBadge
									v-if="item.pill"
									:label="item.pill.label"
									:variant="item.pill.variant"
									size="small" />
								<template v-for="badge in item.badges" :key="badge.key">
									<span
										v-if="badge.look === 'text'"
										class="cn-record-list__badge-text"
										:class="`cn-record-list__badge-text--${badge.variant}`"
										:data-testid="`cn-record-list-badge-${badge.kind}`">{{ badge.label }}</span>
									<CnStatusBadge
										v-else
										:label="badge.label"
										:variant="badge.variant"
										size="small"
										:data-testid="`cn-record-list-badge-${badge.kind}`" />
								</template>
							</span>
						</span>
						<span v-if="item.meta" class="cn-record-list__meta">{{ item.meta }}</span>
						<span v-if="item.trailing" class="cn-record-list__card-value" data-testid="cn-record-list-card-value">{{ item.trailing }}</span>
					</component>

					<!-- feed: a round icon, a meta line and the text. -->
					<div v-else-if="presentation === 'feed'" class="cn-record-list__feed-row">
						<span class="cn-record-list__feed-icon" aria-hidden="true">
							<CnIcon :name="item.icon" :size="18" />
						</span>
						<component :is="item.tag" class="cn-record-list__main" v-bind="item.attrs">
							<span v-if="item.meta" class="cn-record-list__meta">{{ item.meta }}</span>
							<span v-if="item.text" class="cn-record-list__text">{{ item.text }}</span>
						</component>
					</div>

					<!-- inline: a label and the title, the title a link. -->
					<div v-else class="cn-record-list__inline-row">
						<span v-if="item.label" class="cn-record-list__label">{{ item.label }}</span>
						<component :is="item.tag" class="cn-record-list__inline-title" v-bind="item.attrs">
							{{ item.title }}
						</component>
					</div>
					<!-- `bar`: a thin track under the row, filled to the row's value
					     against its own maximum or against the largest row. -->
					<span
						v-if="presentation === 'rows' && item.bar && !barMiddle"
						class="cn-record-list__bar"
						:class="{ 'cn-record-list__bar--over': item.bar.over }"
						role="meter"
						:aria-label="item.title || null"
						:aria-valuenow="item.bar.value"
						aria-valuemin="0"
						:aria-valuemax="item.bar.max"
						data-testid="cn-record-list-bar">
						<span class="cn-record-list__bar-fill" :style="{ width: `${item.bar.share}%` }" />
					</span>
				</li>
			</ul>
		</template>
		<p
			v-if="actionError"
			class="cn-record-list__error"
			role="alert"
			data-testid="cn-record-list-action-error">
			{{ actionError }}
		</p>
		<div
			v-if="footnoteTone && footnote && !error && !absent && (rows.length > 0 || footnoteFromAnswer)"
			class="cn-record-list__notice cn-record-list__notice--footnote"
			:class="[`cn-record-list__notice--${footnoteTone}`, { 'cn-record-list__notice--compact': content.footnoteCompact === true }]"
			data-testid="cn-record-list-footnote">
			<CnIcon
				v-if="content.footnoteCompact !== true"
				:name="footnoteTone === 'info' ? 'InformationOutline' : 'AlertOutline'"
				:size="16"
				class="cn-record-list__notice-icon"
				aria-hidden="true" />
			<p class="cn-record-list__notice-text">
				{{ footnote }}
			</p>
		</div>
		<p v-else-if="footnote && !error && !absent && (rows.length > 0 || footnoteFromAnswer)" class="cn-record-list__footnote" data-testid="cn-record-list-footnote">
			{{ footnote }}
		</p>
		<p
			v-for="(paragraph, index) in footnoteParagraphs"
			v-show="!error && !absent && rows.length > 0"
			:key="`footnote-${index}`"
			class="cn-record-list__footnote"
			data-testid="cn-record-list-footnote">
			{{ paragraph }}
		</p>
		<!-- `footerLink`: a text link under the rows ("Naar Mijn werk"). -->
		<router-link
			v-if="footerLink && footerLink.to"
			class="cn-record-list__footer-link"
			:to="footerLink.to"
			data-testid="cn-record-list-footer-link">
			{{ footerLink.label }}
		</router-link>
		<a
			v-else-if="footerLink"
			class="cn-record-list__footer-link"
			:href="footerLink.href"
			data-testid="cn-record-list-footer-link">{{ footerLink.label }}</a>
		<!-- `footerAction`: one action under the list, also under the empty
		     text ("Beroep registreren"). With `disabledWhen` it greys out and
		     says why (`disabledReason`: "Kan zodra de beslissing is
		     verzonden"). -->
		<div
			v-if="footerGroupHead && rows.length === 0 && !error && !loading"
			class="cn-record-list__group-head"
			data-testid="cn-record-list-group-head">
			<h3 class="cn-record-list__group-heading" data-testid="cn-record-list-group-heading">
				{{ footerGroupHead }}
			</h3>
			<NcButton
				variant="secondary"
				:class="{ 'cn-record-list__action--tonal': footerTonal, 'cn-button--tonal': footerTonal }"
				:disabled="footerDisabled"
				:aria-describedby="footerDisabled && footerAction.reason ? footerReasonId : null"
				data-testid="cn-record-list-footer-action"
				@click="runFooterAction">
				<template v-if="footerAction.icon" #icon>
					<CnIcon :name="footerAction.icon" :size="16" />
				</template>
				{{ footerAction.label }}
			</NcButton>
		</div>
		<p
			v-if="footerGroup !== '' && footerDisabled && footerAction && footerAction.reason && !error"
			:id="footerReasonId"
			class="cn-record-list__footer-reason"
			data-testid="cn-record-list-footer-reason">
			{{ footerAction.reason }}
		</p>
		<div
			v-if="footerAction && footerGroup === '' && !error"
			class="cn-record-list__footer"
			:class="{ 'cn-record-list__footer--wide': footerAction.wide, 'cn-record-list__footer--row': footerAction.row }"
			data-testid="cn-record-list-footer">
			<p
				v-if="footerAction.lead || footerNoteText"
				class="cn-record-list__footer-note"
				data-testid="cn-record-list-footer-note">
				<strong v-if="footerAction.lead" class="cn-record-list__footer-lead" data-testid="cn-record-list-footer-lead">{{ footerAction.lead }}</strong>
				{{ footerNoteText }}
			</p>
			<NcButton
				variant="secondary"
				:class="{ 'cn-record-list__action--tonal': footerTonal, 'cn-button--tonal': footerTonal }"
				:wide="footerAction.wide"
				:disabled="footerDisabled"
				:aria-describedby="footerDisabled && footerAction.reason ? footerReasonId : null"
				data-testid="cn-record-list-footer-action"
				@click="runFooterAction">
				<template v-if="footerAction.icon" #icon>
					<CnIcon :name="footerAction.icon" :size="16" />
				</template>
				{{ footerAction.label }}
			</NcButton>
			<span
				v-if="footerDisabled && footerAction.reason"
				:id="footerReasonId"
				class="cn-record-list__footer-reason"
				data-testid="cn-record-list-footer-reason">{{ footerAction.reason }}</span>
		</div>
		<!-- `footerActions`: several actions side by side under the list
		     (DqZaakDocumenten "Ontvankelijkheid bevestigen", "Aanvulverzoek versturen"). -->
		<div
			v-if="footerActionList.length > 0 && !error"
			class="cn-record-list__footer cn-record-list__footer--actions"
			data-testid="cn-record-list-footer-actions">
			<NcButton
				v-for="entry in footerActionList"
				:key="entry.key"
				:variant="entry.variant"
				:data-testid="`cn-record-list-footer-actions-${entry.key}`"
				@click="runListAction(entry.action)">
				<template v-if="entry.icon" #icon>
					<CnIcon :name="entry.icon" :size="16" />
				</template>
				{{ entry.label }}
			</NcButton>
		</div>
		<!-- A row action of type open-form: a form for that row, saved to the action's endpoint. -->
		<CnFormDialog
			v-if="rowForm"
			ref="rowFormDialog"
			:schema="rowForm.schema"
			:item="null"
			:initialData="rowForm.initial"
			:dialogTitle="rowForm.title"
			:confirmLabel="rowForm.confirmLabel"
			data-testid="cn-record-list-row-form"
			@confirm="onRowFormConfirm"
			@close="closeRowForm" />
	</div>
</template>

<script>
import { emit, subscribe, unsubscribe } from '@nextcloud/event-bus'
import { translate as t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { NcActionButton, NcActionCheckbox, NcActionLink, NcActions, NcButton } from '@nextcloud/vue'
import { defineAsyncComponent, inject, ref } from 'vue'
import Check from 'vue-material-design-icons/Check.vue'
import ChevronDown from 'vue-material-design-icons/ChevronDown.vue'
import ChevronRight from 'vue-material-design-icons/ChevronRight.vue'
import ChevronUp from 'vue-material-design-icons/ChevronUp.vue'
import FilterOutline from 'vue-material-design-icons/FilterOutline.vue'
import CnIcon from '../CnIcon/CnIcon.vue'
import CnReferencePreview from '../CnReferencePreview/CnReferencePreview.vue'
import CnStatusBadge from '../CnStatusBadge/CnStatusBadge.vue'
import CnWidgetPlaceholder from '../CnWidgetPlaceholder/CnWidgetPlaceholder.vue'
import CnRecordNoteRows from './CnRecordNoteRows.vue'
import { interpolateUrlTokens, useEndpointSource } from '../../composables/useEndpointSource.js'
import { widgetLoaded } from '../../mixins/widgetLoaded.js'
import { actionLink, dispatchAction, interpolateActionTarget } from '../../utils/actionsDispatcher.js'
import { isAppInstalled } from '../../utils/appInstalled.js'
import { isBadgeVariant } from '../../utils/badgeVariants.js'
import { ageInDays } from '../../utils/boardDate.js'
import { resolveDue } from '../../utils/dueText.js'
import { fieldPill } from '../../utils/fieldPill.js'
import { fillCountLabel } from '../../utils/fillCountLabel.js'
import { fillTemplate, firstFilled } from '../../utils/fillTemplate.js'
import { unwrapAppConfig } from '../../utils/formatMetric.js'
import { initialsOf } from '../../utils/initials.js'
import { lensUnavailableText, readLensReports } from '../../utils/lensAvailability.js'
import { isObjectRowsSpec, objectRowsOf } from '../../utils/objectRows.js'
import { pageFilter, pageSort } from '../../utils/pageControls.js'
import { readPath } from '../../utils/readPath.js'
import { dropOptionalUnresolved, hasUnresolvedTokens, resolveDeepTokens, resolveFilterTokens } from '../../utils/resolveFilterTokens.js'
import { cellsOf, fetchRowAggregates, isRowAggregate } from '../../utils/rowAggregate.js'
import { fillRowTokens } from '../../utils/rowTokens.js'
import { evaluateVisibleWhen, evaluateVisibleWhenLocal } from '../../utils/visibleWhen.js'
import { fetchObjectRecord } from '../CnReferencePreview/fetchObjectRecord.js'

const CnFormDialog = defineAsyncComponent(() => import('../CnFormDialog/CnFormDialog.vue').then((m) => m.default))

const PAGE_REFRESH_CHANNEL = 'cn:page:refresh'

/** Gives each list's footer reason its own element id. */
let footerSeq = 0
const PRESENTATIONS = ['rows', 'feed', 'inline', 'cards', 'notice', 'table', 'notes', 'checklist']

/**
 * Compare two table cell texts: as numbers when both read as one, else as text.
 *
 * @param {string} a One cell text.
 * @param {string} b The other.
 * @return {number} Negative, zero or positive.
 */
function compareCells(a, b) {
	const x = Number(a)
	const y = Number(b)
	if (a !== '' && b !== '' && Number.isFinite(x) && Number.isFinite(y)) {
		return x - y
	}
	return String(a).localeCompare(String(b))
}

/** The tones a `notice` list takes. */
const NOTICE_VARIANTS = ['info', 'warning', 'error']

/**
 * A row that is a plain string or number (an endpoint answering `["...", "..."]`)
 * read as `{ value }`, so the templates reach it as `{value}` and a list
 * without a `title` shows the value itself. An object row is returned as is.
 *
 * @param {(object|string|number)} row The row.
 * @return {(object|string|number)} The row, or `{ value }` for a string or number.
 */
function scalarRow(row) {
	return typeof row === 'string' || typeof row === 'number' ? { value: String(row) } : row
}

/**
 * Unwrap a value that may be a ref.
 *
 * @param {unknown} value The value.
 * @return {unknown} The plain value.
 */
function unwrap(value) {
	return value && typeof value === 'object' && 'value' in value ? value.value : value
}

/**
 * CnRecordListWidget — the objects of another schema that point at this
 * record, drawn as the boards draw them (screens-relation-pages).
 *
 * A person page lists its open cases ("Verlichting fietspad Lindelaan,
 * 2026-0082 · Woo-verzoek, In behandeling, Termijn 1 nov"), its latest contact
 * moments (an icon by channel, a meta line, the summary) and its relations
 * ("Secretaris van Buurtvereniging Oost"). Each is a list of another schema's
 * objects filtered on a reference to this record. The source keys are those of
 * `object-list` (`register`, `schema`, `filter` with the `@objectId` /
 * `@object.<field>` / `@workspace.<key>` tokens, `sort`, `limit`, `extend`,
 * `rowRoute`, `pageControls`), or `endpointSource` (an app endpoint whose
 * payload, after `responsePath`, is the array of rows, as on the object table), or `objectRows`
 * (`{ path, where?, valuePath?, refs? }`: rows the page record holds, such as one answer of a case; `refs` `[{ field, register, schema, as }]` reads the record a row names and puts it on the row as `as`); `avatar` puts a circle with the initials of a name
 * template before the title (`{ text, size: 32 }` draws the 32px circle 12px from the title, as DqZaakBesluiten; `size: 40` the record card's person chip, 16px initials on grey, as a main contact); what differs is the drawing: `presentation` is `rows`, `feed`
 * or `inline`, and each line is a template (`"{identifier} · {caseTypeName}"`,
 * `"Termijn {deadline|date}"`). `cards` draws a framed card per row in a
 * grid, with `trailing` as the large figure (board ShBank's accounts).
 *
 * A content-only catalog type: on a card surface the detail host or the
 * dashboard page draws the titled card. The widget emits `header` with `{ link, note }` (the
 * `headerLink` and `headerNote` with `{total}` filled in) for that card's
 * header.
 */
/**
 * A group's heading tone from `groupTones`, or '' when it has none.
 *
 * @param {object|undefined} tones `{ <group value>: <tone> }`.
 * @param {string} value The group value.
 * @return {string} One of error, warning, success, primary, or ''.
 */
function groupToneOf(tones, value) {
	const tone = tones && typeof tones === 'object' ? tones[value] : ''
	return ['error', 'warning', 'success', 'primary'].includes(tone) ? tone : ''
}

/**
 * Card keys that end the card, given to the last of its `sections` only.
 *
 * @type {string[]}
 */
const SECTION_FOOTER_KEYS = ['footnote', 'footnoteVariant', 'footerLink', 'footerAction']

export default {
	name: 'CnRecordListWidget',

	components: { CnFormDialog, CnWidgetPlaceholder, Check, ChevronDown, ChevronRight, ChevronUp, CnIcon, CnRecordNoteRows, CnReferencePreview, CnStatusBadge, FilterOutline, NcActionButton, NcActionCheckbox, NcActionLink, NcActions, NcButton },

	mixins: [widgetLoaded],

	inject: {
		/** Detail-page object context (`{ objectId, object, register, schema }`). */
		cnObjectContext: { default: null },
		/** Page workspace bag, for `@workspace.<key>` tokens. */
		cnWorkspaceContext: { default: null },
		/** The host app's translate function. */
		cnTranslate: { default: () => (key) => key },
		/** The page's app config map; its `currency` is the reporting currency of a money token. */
		cnAppConfig: { default: () => ({}) },
		/** The page's pre-bound action dispatcher (CnPageRenderer), for `rowAction`. */
		cnDispatchAction: { default: null },
		/** The page's reference previews (`pages[].referencePreview`, CnPageRenderer): `{ enabled, targetFor(routeName) }`. */
		cnReferencePreview: { default: null },
	},

	props: {
		/**
		 * The list config: `{ register, schema, filter?, sort?, limit?, offset?, extend?,
		 * presentation?, variant?, lead?, leading?, secondLeading?, bandWhen?, title?, meta?, text?, label?, pill?, trailing?, icon?, aggregates?,
		 * rowRoute?, rowIdField?, headerLink?, headerNote?, emptyText?, errorText?,
		 * valueLabels?, endpointSource?, bar? }`. `bar` (`{ valueField, maxField?,
		 * overVariant?, placement? }`) draws a thin track under each row
		 * (`placement: "middle"`: between the title and the trailing figure,
		 * the meta line under it, as DqSupervisionPlan draws its categories): filled to
		 * `valueField` against `maxField` (drawn in the error colour past it
		 * with `overVariant: "error"`), or without `maxField` against the
		 * largest row. `endpointSource` (`{ url, method?,
		 * params?, responsePath? }`) reads the rows from an app endpoint instead
		 * of `register` / `schema`. `objectRows` (`{ path, where?, valuePath? }`)
		 * lists rows the page record holds, with no request. `valueLabels` maps a field's stored values to the labels
		 * the templates show. `headerNote` and `headerLink.label` fill `{total}`
		 * and `{count:<field>=<value>}`, the loaded rows with that value, and
		 * `{sum:<field>}`, that field added up over the loaded rows
		 * ("{sum:toMark} stukken in {total} opdrachten").
		 * A row that is a plain string or number (an endpoint
		 * answering `["…", "…"]`) is read as `{ value }`: templates reach it as
		 * `{value}`, and without `title` a row shows the value itself.
		 * `presentation: "notice"` draws the rows as sentences in one box toned by
		 * `variant` (`info`, `warning` or `error`), after an optional `lead`
		 * (`{total}` filled in).
		 * `dot` (a field, or `{ field, colorMap? }`) draws a colour dot before
		 * the title; `flags` (`[{ field, label, value? }]`) draws the labels
		 * of the flags a row has ("Start", "End") at its end.
		 * `tiles: true` (rows only) draws each row as a framed tile in a grid
		 * of 260px at the least.
		 * `footerLink` (the shape of `headerLink`) ends the card with a text
		 * link under the rows.
		 * `footerAction` (`{ label, icon?, type, ..., disabledWhen?,
		 * disabledReason? }`) ends the card with one action, also under the
		 * empty text; while the visibleWhen condition `disabledWhen` holds the
		 * button is disabled and `disabledReason` shows under it. `note` is a
		 * line above it and `wide: true` stretches it across the card. A list
		 * of such actions draws the first whose `visibleWhen` (a local
		 * condition over the page's record) holds (DqZaaktype Versies:
		 * "Publiceren" on a draft, "Nieuwe versie maken" otherwise).
		 * `pill.cases` (`[{ when, label, variant? }]`) labels a row by the
		 * first case whose `when` holds on it, else by the pill's own `label`
		 * and `variant` (Concept, Vastgezet, Actief). A label may carry the
		 * row's values as template tokens ("{value|currency}").
		 * `footnoteVariant` (`info`, `warning` or `error`) draws the footnote
		 * as a toned notice box with its icon (DqZaaktype opt-out note);
		 * `footnoteCompact: true` draws that box without the icon, in small
		 * text (DqZaakTaken "Wat hierna komt").
		 * `tableLook: "data"` marks a `table` as a data table, which the board
		 * look draws as its card table (header band, 40px rows, hairlines)
		 * instead of the compact grid (DqZaaktype "Berichten aan de aanvrager").
		 * `groupBy` (a field path) draws the rows in groups under a heading
		 * per value, headed by the field's `valueLabels` entry; `groupOrder`
		 * (values) orders the groups and `groupEmptyLabel` heads the rows
		 * without a value.
		 * `density: "compact"` draws the rows 10px above and below, at least
		 * 56px tall, with the title at 500 (DqProcesanalyse).
		 * On `cards` it draws the small framed card: 12px 14px in, the title
		 * 15px/700 with the pill at its end (DqInspectie).
		 * `density: "stacked"` stands the rows 10px apart with no rule and no
		 * row padding (DqDagAfsluiten "Morgen eerst").
		 * `rowHrefField` names a row field holding a URL: a row without a
		 * route opens that page (a case in another app), as a plain link.
		 * In `rows`, `text` is a line under the meta line ("12 dagen stil"),
		 * and `chevron: false` leaves the chevron off a linked row
		 * (DqDashboard).
		 * `presentation: "checklist"` draws the rows in `columns` (default 3),
		 * a row for which `done` (a condition over the row) holds ticked, and
		 * `progress: true` adds a bar of the done share (DqTenant Inrichten);
		 * `headerNote` can say "{count:status=completed} of {total} steps done".
		 * In `rows`, `secondLeading` is a second short column after `leading`
		 * (the lesson's time after its hour, LqToday "Mijn lessen vandaag"),
		 * and `bandWhen` (a condition over the row) draws the rows where it
		 * holds on a tinted band ("uw volgende les").
		 * `aggregates` (`{ key: { register, schema, op: "count" | "max",
		 * field?, where, text? } }`, `@self.<path>` in `where` read off the
		 * row) asks a figure over each row's related objects, as a table's
		 * `aggregate` column does, and offers it to the row's templates as
		 * `{key}`; `text` (`{ zero?, one?, other }` with `{count}`) offers a
		 * count as words (DqZaaktype Versies "31 lopende zaken", "geen
		 * lopende zaken").
		 * In `rows`, `ruleAbove: true` rules above the first row too, and
		 * `pillAt: "start"` draws the pill before the title (DqZaakDocumenten
		 * "Weigeringsgronden tot nu toe"). `headLine: true` puts the pill, the
		 * title and the meta on one line and `text` under it in the normal ink,
		 * and `iconTile: { size, tone }` sizes and tones the icon tile
		 * (DqDagAfsluiten "Vandaag vastgelegd"). `strongTitle: true` sets a row's
		 * title at 600 in the board look (DqZaakTaken "Incidenten").
		 * `metaBeside: true` sets the meta line on the title's line, 14px
		 * after it, for a one-line summary (DqTermijnen "Totale dwangsom").
		 * `sections` (a list of configs of this shape) draws several sources in
		 * one card, in order, each with its own empty and error text; a section
		 * takes the card's other keys unless it sets them, and the card's
		 * footnote and footer go under the last one (DqZaakBetrokkenen Toegang).
		 * `meta` as `{ cases: [{ when, text }], text? }` writes the text of the
		 * first case whose condition holds on the row. `avatar.icon` (`{ field,
		 * map }`) draws an icon in the avatar for a row whose field maps to one.
		 * `hideWhen` (a condition over the row) leaves out endpoint or object
		 * rows it holds for. `refusalText` shows a refused (401/403) endpoint
		 * read in the app's words instead of the server's.
		 *
		 * @type {object}
		 */
		content: {
			type: Object,
			default: () => ({}),
		},

		/** The current record's id, for the `@objectId` token. */
		objectId: {
			type: [String, Number],
			default: null,
		},

		/** The current record, for `@object.<field>` tokens. */
		objectData: {
			type: Object,
			default: null,
		},
	},

	emits: ['header', 'select'],

	/**
	 * @param {object} props The component props.
	 * @spec openspec/specs/record-list/spec.md
	 */
	setup(props) {
		const objectCtxRaw = inject('cnObjectContext', null)
		const workspaceRaw = inject('cnWorkspaceContext', null)
		const appConfigRaw = inject('cnAppConfig', ref({}))
		// The value confirmed in the `textFilter` box; sent as the declared query parameter.
		const typedFilter = ref('')
		const { data, loading, error, refusal, refetch } = useEndpointSource(
			() => {
				const app = props.content?.requiresApp
				if (typeof app === 'string' && app !== '' && !isAppInstalled(app)) {
					return null
				}
				const source = props.content?.endpointSource || null
				const param = props.content?.textFilter?.param
				if (source && typeof param === 'string' && param !== '' && typedFilter.value !== '') {
					return { ...source, params: { ...(source.params || {}), [param]: typedFilter.value } }
				}
				return source
			},
			{
				ctx: () => {
					const injected = unwrap(objectCtxRaw) || {}
					return {
						...injected,
						objectId: props.objectId ?? injected.objectId ?? props.objectData?.id ?? null,
						object: props.objectData || injected.object || null,
						workspace: unwrap(workspaceRaw) || {},
						config: unwrapAppConfig(appConfigRaw) || {},
					}
				},
			},
		)
		// A footnote that reads another part of the same answer shares its
		// request through the endpoint cache; one with a `source` of its own
		// reads that.
		const footnoteSource = useEndpointSource(
			() => {
				const note = props.content?.footnote
				if (note && typeof note === 'object' && note.source && typeof note.source === 'object' && note.source.url) {
					return note.source
				}
				const source = props.content?.endpointSource
				if (!note || typeof note !== 'object' || typeof note.path !== 'string' || !source || typeof source !== 'object') {
					return null
				}
				return { ...source, responsePath: note.path }
			},
			{
				ctx: () => {
					const injected = unwrap(objectCtxRaw) || {}
					return {
						...injected,
						objectId: props.objectId ?? injected.objectId ?? props.objectData?.id ?? null,
						object: props.objectData || injected.object || null,
						workspace: unwrap(workspaceRaw) || {},
						config: unwrapAppConfig(appConfigRaw) || {},
					}
				},
			},
		)
		// A footer prompt that reads another part of the same answer
		// (`footerAction.note: { path, lead }`), through the same cache.
		const footerNoteSource = useEndpointSource(
			() => {
				const action = props.content?.footerAction
				const note = action && !Array.isArray(action) ? action.note : null
				const source = props.content?.endpointSource
				if (!note || typeof note !== 'object' || typeof note.path !== 'string' || !source || typeof source !== 'object') {
					return null
				}
				return { ...source, responsePath: note.path }
			},
			{
				ctx: () => {
					const injected = unwrap(objectCtxRaw) || {}
					return {
						...injected,
						objectId: props.objectId ?? injected.objectId ?? props.objectData?.id ?? null,
						object: props.objectData || injected.object || null,
						workspace: unwrap(workspaceRaw) || {},
						config: unwrapAppConfig(appConfigRaw) || {},
					}
				},
			},
		)
		// A header pill that reads another part of the same answer
		// (`headerPillFrom: { path }`), through the same cache.
		const headerPillSource = useEndpointSource(
			() => {
				const spec = props.content?.headerPillFrom
				const source = props.content?.endpointSource
				if (!spec || typeof spec !== 'object' || typeof spec.path !== 'string' || !source || typeof source !== 'object') {
					return null
				}
				return { ...source, responsePath: spec.path }
			},
			{
				ctx: () => {
					const injected = unwrap(objectCtxRaw) || {}
					return {
						...injected,
						objectId: props.objectId ?? injected.objectId ?? props.objectData?.id ?? null,
						object: props.objectData || injected.object || null,
						workspace: unwrap(workspaceRaw) || {},
						config: unwrapAppConfig(appConfigRaw) || {},
					}
				},
			},
		)
		return { typedFilter, epData: data, epLoading: loading, epError: error, epRefusal: refusal, epRefetch: refetch, footnoteValue: footnoteSource.data, footnoteRefetch: footnoteSource.refetch, footerNoteValue: footerNoteSource.data, headerPillValue: headerPillSource.data }
	},

	data() {
		return {
			/** The open row form of an `open-form` row action: `{ action, row, schema, initial, title, confirmLabel }`, or null. */
			rowForm: null,
			/** What the reader typed in the `textFilter` box, before it is confirmed. */
			typedDraft: '',
			/** The reader's sort of a `table`: the column key and `ascending` or `descending`. */
			tableSort: { key: '', dir: '' },
			/** The reader's head filters of a `table`: `{ [columnKey]: cellTexts[] }`. */
			tableFilters: {},
			rows: [],
			/** With `selects`: the key of the row whose record the cards beside the list show. */
			selectedKey: '',
			/** The `aggregates` figures per row id: `{ [rowId]: { [key]: value } }`. */
			aggregateValues: {},
			total: 0,
			loading: false,
			error: false,
			/** Personal-lens reports (`@self.lenses`) of the latest response. */
			lenses: {},
			/** Whether `footerAction.disabledWhen` holds. */
			footerDisabled: false,
			footerReasonId: `cn-record-list-footer-reason-${++footerSeq}`,
			groupIdBase: `cn-record-list-group-${footerSeq}`,
			/** The first `emptyTexts` entry whose condition holds, translated; '' for none. */
			conditionalEmptyText: '',
			/** The refusal of the last row action, as the server said it. */
			actionError: '',
			settingField: false,
			/** Labels of the records a `links` line names, by id. */
			linkLabels: {},
		}
	},

	computed: {
		/**
		 * The card's sections (`content.sections`), each a record list config.
		 *
		 * A section inherits the card's own keys (the look: `presentation`,
		 * `ruleAbove`, `density` ...) and overrides them with its own. The card's
		 * footer (`footnote`, `footnoteVariant`, `footerLink`, `footerAction`)
		 * goes to the last section only, so it ends the card once.
		 *
		 * @return {Array<object>} The section configs, [] for a single-source list.
		 * @spec openspec/specs/record-list/spec.md#requirement-a-record-list-card-can-draw-several-sources-as-sections
		 */
		sections() {
			const declared = this.content?.sections
			if (!Array.isArray(declared)) {
				return []
			}
			const list = declared.filter((section) => section && typeof section === 'object' && !Array.isArray(section))
			const shared = {}
			const footer = {}
			Object.keys(this.content).forEach((key) => {
				if (key === 'sections') {
					return
				}
				if (SECTION_FOOTER_KEYS.includes(key)) {
					footer[key] = this.content[key]
				} else {
					shared[key] = this.content[key]
				}
			})
			return list.map((section, index) => ({ ...shared, ...(index === list.length - 1 ? footer : {}), ...section }))
		},

		/**
		 * Whether the row dot is the small list marker (`dot.size: 10`).
		 *
		 * @return {boolean}
		 * @spec openspec/specs/record-list/spec.md#requirement-a-record-list-row-can-carry-a-colour-dot-and-flag-text
		 */
		dotSmall() {
			const dot = this.content?.dot
			return Boolean(dot && typeof dot === 'object' && dot.size === 10)
		},

		/**
		 * Whether the avatar is the 32px circle (`avatar.size: 32`).
		 *
		 * @return {boolean}
		 * @spec openspec/specs/record-list-avatar/spec.md#requirement-a-record-list-avatar-can-be-the-small-circle
		 */
		avatarSmall() {
			const avatar = this.content?.avatar
			return Boolean(avatar && typeof avatar === 'object' && Number(avatar.size) === 32)
		},

		/**
		 * Whether the avatar is the person chip of a record card (`avatar.size:
		 * 40`): 40px, the initials 16px bold on the grey ground, as the boards
		 * draw a main contact (DqOrganisatie, PqOrganisatie "Hoofdcontact").
		 *
		 * @return {boolean}
		 * @spec openspec/specs/record-list-avatar/spec.md
		 */
		avatarPerson() {
			const avatar = this.content?.avatar
			return Boolean(avatar && typeof avatar === 'object' && Number(avatar.size) === 40)
		},

		/**
		 * Whether the avatar is tinted with the primary colour (`avatar.tone:
		 * "primary"`), as DqZaakGerelateerd draws a related case's type initials.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/record-list-avatar/spec.md#requirement-a-record-list-avatar-can-carry-the-primary-tint
		 */
		avatarPrimary() {
			const avatar = this.content?.avatar
			return Boolean(avatar && typeof avatar === 'object' && avatar.tone === 'primary')
		},

		/** @return {boolean} Whether a row's pill comes before its title (`pillAt: "start"`). */
		pillFirst() {
			return this.content?.pillAt === 'start'
		},

		/**
		 * Whether a `rows` row puts its pill, title and meta on one line and
		 * its text under it (`headLine: true`, DqDagAfsluiten "Vandaag vastgelegd").
		 *
		 * @return {boolean}
		 * @spec openspec/specs/record-list/spec.md#requirement-a-row-can-put-its-pill-title-and-meta-on-one-line
		 */
		headLine() {
			return this.presentation === 'rows' && this.content?.headLine === true
		},

		/**
		 * Whether a `rows` row draws its pill at its end.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/record-list/spec.md#requirement-a-row-can-put-its-pill-title-and-meta-on-one-line
		 */
		pillAside() {
			return !this.pillFirst && !this.headLine
		},

		/**
		 * The action under the list (`footerAction`: `{ label, icon?, type,
		 * ..., disabledWhen?, disabledReason? }`), labels through the host
		 * translate, or null without a label.
		 *
		 * @spec openspec/specs/record-list/spec.md#requirement-a-record-list-can-end-with-an-action-that-says-why-it-is-disabled
		 * @return {{label: string, icon: string, reason: string, action: object}|null}
		 */
		footerAction() {
			const action = this.footerActionConfig
			if (!action || typeof action.label !== 'string' || action.label === '') {
				return null
			}
			return {
				label: this.translate(action.label),
				icon: typeof action.icon === 'string' ? action.icon : '',
				reason: typeof action.disabledReason === 'string' && action.disabledReason !== '' ? this.translate(action.disabledReason) : '',
				note: typeof action.note === 'string' && action.note !== '' ? this.translate(action.note) : '',
				lead: action.note && typeof action.note === 'object' && typeof action.note.lead === 'string' && action.note.lead !== '' ? this.translate(action.note.lead) : '',
				row: action.layout === 'row',
				wide: action.wide === true,
				action,
			}
		},

		/**
		 * The `footerAction` entry in force. A list of entries draws the first
		 * whose `visibleWhen` (a local condition over the page's record) holds;
		 * an entry without one always holds.
		 *
		 * @spec openspec/specs/record-list/spec.md#requirement-a-record-lists-footer-action-can-depend-on-the-record
		 * @return {object|null} The entry, or null when none holds.
		 */
		footerActionConfig() {
			const declared = this.content?.footerAction
			const entries = Array.isArray(declared) ? declared : [declared]
			const record = this.tokenCtx.object || {}
			return entries.find((entry) => entry && typeof entry === 'object' && (!entry.visibleWhen || evaluateVisibleWhenLocal(entry.visibleWhen, record))) || null
		},

		/**
		 * The group value `footerAction.group` puts the action in, with
		 * `groupBy`; '' when the action stands under the list.
		 *
		 * @spec openspec/specs/record-list/spec.md#requirement-a-record-lists-action-can-end-a-group-heading-as-a-tonal-pill
		 * @return {string}
		 */
		footerGroup() {
			const group = this.footerActionConfig?.group
			if (!this.footerAction || !this.isGrouped || group === null || group === undefined || group === '') {
				return ''
			}
			return String(group)
		},

		/**
		 * The heading of the action's group, for the list without rows.
		 *
		 * @return {string}
		 */
		footerGroupHead() {
			if (this.footerGroup === '') {
				return ''
			}
			const c = this.content
			const labels = c.valueLabels && typeof c.valueLabels[c.groupBy] === 'object' ? c.valueLabels[c.groupBy] : {}
			const named = labels[this.footerGroup] || this.footerGroup
			return this.translate(named)
		},

		/** @return {boolean} Whether the action is drawn as a tonal pill (`footerAction.variant: "tonal"`). */
		footerTonal() {
			return this.footerActionConfig?.variant === 'tonal'
		},

		/**
		 * What `footerAction.disabledWhen` depends on, so it is evaluated again
		 * when the condition, the record or the workspace changes.
		 *
		 * @return {string}
		 */
		footerDisabledKey() {
			const cond = this.footerActionConfig?.disabledWhen
			if (!cond) {
				return ''
			}
			return JSON.stringify({ cond, object: this.tokenCtx.object, workspace: this.tokenCtx.workspace, total: this.total })
		},

		/** @return {string} `rows`, `feed`, `inline` or `cards`. */
		/**
		 * The tone of a `notice` list (`content.variant`): info, warning or error.
		 *
		 * @return {string} The variant, `info` when unset or unknown.
		 * @spec openspec/specs/record-list-string-rows/spec.md#requirement-a-record-list-draws-rows-that-are-plain-strings
		 */
		noticeVariant() {
			const value = this.content?.variant
			return NOTICE_VARIANTS.includes(value) ? value : 'info'
		},

		/** @return {string} The icon of the notice tone. */
		noticeIcon() {
			return this.noticeVariant === 'info' ? 'InformationOutline' : 'AlertOutline'
		},

		/**
		 * The rows of a `notice` list as one paragraph: each row's title, as
		 * sentences, after the optional `lead` with `{total}` filled in.
		 *
		 * @return {string} The text.
		 * @spec openspec/specs/record-list-string-rows/spec.md#requirement-a-record-list-draws-rows-that-are-plain-strings
		 */
		noticeText() {
			return [this.noticeLead, this.noticeTitles].filter(Boolean).join(' ')
		},

		/**
		 * The rows' titles of a `notice` list, as sentences.
		 *
		 * @return {string} The titles.
		 */
		noticeTitles() {
			return this.items.map((item) => item.title).filter((text) => text !== '').join(' ')
		},

		/**
		 * The `lead` of a `notice` list with `{total}` filled in, or ''.
		 *
		 * @return {string} The lead.
		 */
		noticeLead() {
			return typeof this.content?.lead === 'string' && this.content.lead !== '' ? this.withTotal(this.content.lead) : ''
		},

		/**
		 * `leadAfter: true` on a `notice` list draws the rows' titles first, in
		 * bold, and the lead under them as their explanation (DqSocialDomain:
		 * "No consent for sharing data with …", then why the meeting goes on).
		 *
		 * @return {boolean} Whether the lead follows the titles.
		 * @spec openspec/specs/record-list/spec.md#requirement-a-notice-can-put-its-explanation-under-its-title
		 */
		noticeLeadAfter() {
			return this.content?.leadAfter === true && this.noticeTitles !== ''
		},

		presentation() {
			const value = this.content?.presentation
			return PRESENTATIONS.includes(value) ? value : 'rows'
		},

		/**
		 * Whether a `rows` row leads with its icon in a round tile
		 * (`iconTile: true` beside `icon`), as DqZaakTaken draws "Wat hierna komt".
		 *
		 * @return {boolean}
		 * @spec openspec/specs/record-list/spec.md#requirement-a-record-list-row-can-lead-with-an-icon-tile
		 */
		iconTiles() {
			const tile = this.content?.iconTile
			return (tile === true || (Boolean(tile) && typeof tile === 'object')) && this.cardIcons
		},

		/**
		 * The icon tile's size in px (`iconTile: { size }`), or 0 for the default 36px.
		 *
		 * @return {number}
		 * @spec openspec/specs/record-list/spec.md#requirement-a-rows-icon-tile-can-take-a-size-and-a-tone
		 */
		iconTileSize() {
			const size = Number(this.content?.iconTile?.size)
			return Number.isFinite(size) && size > 0 ? size : 0
		},

		/**
		 * The icon tile's tone (`iconTile: { tone }`), or '' for the sunken ground.
		 *
		 * @return {string}
		 * @spec openspec/specs/record-list/spec.md#requirement-a-rows-icon-tile-can-take-a-size-and-a-tone
		 */
		iconTileTone() {
			const tone = this.content?.iconTile?.tone
			return ['success', 'info', 'warning', 'error'].includes(tone) ? tone : ''
		},

		/**
		 * Whether a `cards` card leads its title with an icon: only when the
		 * list declares `icon`, so a card without one has no placeholder.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/record-list-cards/spec.md#requirement-a-record-list-can-draw-its-rows-as-cards
		 */
		cardIcons() {
			const icon = this.content?.icon
			return (typeof icon === 'string' && icon !== '') || (Boolean(icon) && typeof icon === 'object')
		},

		/** @return {object} The token context: record, id and workspace. */
		tokenCtx() {
			const injected = unwrap(this.cnObjectContext) || {}
			return {
				...injected,
				objectId: this.objectId ?? injected.objectId ?? this.objectData?.id ?? null,
				object: this.objectData || injected.object || null,
				workspace: unwrap(this.cnWorkspaceContext) || {},
			}
		},

		/** @return {object} The filter with its tokens resolved. */
		resolvedFilter() {
			const filter = pageFilter(this.content?.pageControls, this.tokenCtx.workspace, this.content?.filter)
			return dropOptionalUnresolved(resolveFilterTokens(filter, this.tokenCtx))
		},

		/** @return {boolean} A required token (the record id, say) has no value yet. */
		waiting() {
			return hasUnresolvedTokens(this.resolvedFilter)
		},

		/** @return {object|null} The sort: the page's sort control when the widget listens to one, else its own. */
		effectiveSort() {
			return pageSort(this.content?.pageControls, this.tokenCtx.workspace, this.content?.sort)
		},

		/**
		 * What a template may read beside the row: the app config, whose
		 * `currency` is the reporting currency of a `{path|currency}` token.
		 *
		 * @return {{config: object}} The template context.
		 * @spec openspec/specs/currency-format/spec.md#requirement-a-money-value-reads-in-its-currency
		 */
		templateContext() {
			return { config: unwrapAppConfig(this.cnAppConfig) }
		},

		/**
		 * Whether the rows come from `endpointSource` rather than OpenRegister.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-record-list-and-a-card-grid-can-read-an-endpoint
		 */
		endpointActive() {
			const source = this.content?.endpointSource
			return Boolean(source && typeof source === 'object' && source.url)
		},

		/**
		 * Whether the rows come from the page's own record (`objectRows`).
		 *
		 * @return {boolean}
		 * @spec openspec/specs/record-list/spec.md
		 */
		objectRowsActive() {
			return isObjectRowsSpec(this.content?.objectRows)
		},

		/**
		 * The rows `objectRows` names on the page record (see utils/objectRows.js).
		 *
		 * @return {Array<object>}
		 */
		objectRowsList() {
			return this.objectRowsActive ? objectRowsOf(this.objectData, this.content.objectRows) : []
		},

		/** @return {string} The page record's rows, to copy into the list when they change. */
		objectRowsKey() {
			return this.objectRowsActive ? JSON.stringify(this.objectRowsList) : ''
		},

		/** @return {string} The endpoint read's state, to copy into the list when it changes. */
		endpointKey() {
			return this.endpointActive ? JSON.stringify([this.epData, this.epLoading, this.epError]) : ''
		},

		/**
		 * The id the page's route query names (`content.highlightFrom: { query }`), '' when the
		 * list declares none or the query has no value.
		 *
		 * @return {string} The id of the row to highlight.
		 */
		highlightId() {
			const name = this.content?.highlightFrom?.query
			if (typeof name !== 'string' || name === '') {
				return ''
			}
			const value = this.$route?.query?.[name]
			const first = Array.isArray(value) ? value[0] : value
			return typeof first === 'string' ? first : ''
		},

		/** @return {number} The fetch cap. */
		/** @return {boolean} Whether a row chooses its record for the cards beside the list (`content.selects`). */
		selects() {
			return this.content?.selects === true
		},

		limit() {
			const value = Number(this.content?.limit)
			return Number.isFinite(value) && value > 0 ? Math.floor(value) : 5
		},

		/** @return {number} How many rows of the list to skip first (`content.offset`), 0 by default. */
		offset() {
			const value = Number(this.content?.offset)
			return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0
		},

		/** @return {string} What a fetch depends on; a change fetches again. */
		requestKey() {
			const c = this.content || {}
			return JSON.stringify([c.register, c.schema, this.resolvedFilter, this.effectiveSort, this.limit, this.offset, c.extend, this.waiting])
		},

		/** @return {Array<object>} The rows ready to draw. */
		items() {
			const c = this.content || {}
			const barScale = this.barScale
			return this.rows.slice(0, this.limit).map((raw, index) => {
				const row = this.withAggregates(scalarRow(raw))
				const link = this.rowLink(row)
				const href = link ? '' : this.rowHref(row)
				// With reference previews on, the title is the reference (it
				// opens the record) and the row is no link around it.
				const preview = link ? this.previewOf(link) : null
				const key = (row && (row.id || row['@self']?.id)) || `row-${index}`
				// `selects`: a row without a link chooses its record for the cards beside the list.
				const chooses = this.selects && !link && !href
				let tag = link && !preview ? 'router-link' : (href ? 'a' : 'div')
				let attrs = link && !preview ? { to: link } : (href ? { href } : {})
				if (chooses) {
					tag = 'button'
					attrs = { type: 'button', 'aria-pressed': String(key === this.selectedKey), 'data-testid': 'cn-record-list-select' }
				}
				return {
					key,
					row,
					action: this.rowActionOf(row),
					tag,
					attrs,
					chooses,
					chosen: chooses && key === this.selectedKey,
					highlighted: this.highlightId !== '' && this.rowIdOf(row) === this.highlightId,
					preview,
					initials: this.initialsFor(row),
					avatarIcon: this.avatarIconFor(row),
					avatarTone: this.avatarToneFor(row),
					title: this.fill(c.title || (row !== raw ? '{value}' : ''), row),
					meta: this.metaOf(row),
					text: this.fill(c.text, row),
					label: this.fill(c.label, row),
					trailing: c.trailing ? firstFilled(c.trailing, row, this.translate, new Date(), this.templateContext) : '',
					leading: c.leading ? firstFilled(c.leading, row, this.translate, new Date(), this.templateContext) : '',
					secondLeading: c.secondLeading ? firstFilled(c.secondLeading, row, this.translate, new Date(), this.templateContext) : '',
					band: Boolean(c.bandWhen && typeof c.bandWhen === 'object' && row && evaluateVisibleWhenLocal(c.bandWhen, row)),
					pill: this.pillOf(row),
					badges: this.badgesOf(row),
					due: this.dueOf(row),
					icon: this.iconOf(row),
					bar: this.barOf(row, barScale),
					dot: this.dotOf(row),
					flag: this.flagOf(row),
					links: this.linksOf(row),
					rowActions: this.rowActionsOf(row),
				}
			})
		},

		/** @return {boolean} Whether `content.groupBy` names a field to group the rows by. */
		isGrouped() {
			const field = this.content?.groupBy
			return typeof field === 'string' && field !== ''
		},

		/**
		 * The rows to draw, in groups. With `groupBy` (a field path) one group
		 * per value: in `groupOrder` first, then in the order the rows bring
		 * them, and the rows without a value last. A heading is the value's
		 * `valueLabels` entry for that field, else the value, through the host
		 * translate; the group without a value is headed by `groupEmptyLabel`,
		 * or not at all. Without `groupBy` all rows are one unheaded group.
		 * `groupTones` (`{ <value>: <tone> }`) tones a group's heading, and
		 * `groupLook: "cards"` draws each group as its own card under an
		 * uppercase heading (PqMobiel "TE LAAT" in the error ink).
		 * `stickyGroupHeadings: true` keeps a group's heading at the top of
		 * the scroll area while its rows scroll under it, until the next
		 * group's heading takes its place (PqMobiel, REQ-MW-170).
		 *
		 * @spec openspec/specs/record-list/spec.md#requirement-a-record-list-can-group-its-rows-under-headings
		 * @return {Array<{key: string, value: string, label: string, headingId: string, items: Array<object>}>} The groups.
		 */
		itemGroups() {
			if (!this.isGrouped) {
				return [{ key: 'all', label: '', headingId: '', items: this.items }]
			}
			const c = this.content
			const labels = c.valueLabels && typeof c.valueLabels[c.groupBy] === 'object' ? c.valueLabels[c.groupBy] : {}
			const buckets = new Map()
			for (const item of this.items) {
				const raw = readPath(item.row, c.groupBy)
				const value = raw === null || raw === undefined || typeof raw === 'object' ? '' : String(raw)
				if (!buckets.has(value)) {
					buckets.set(value, [])
				}
				buckets.get(value).push(item)
			}
			const order = Array.isArray(c.groupOrder) ? c.groupOrder.map(String) : []
			const values = [...buckets.keys()].filter((v) => v !== '')
			values.sort((a, b) => {
				const ia = order.indexOf(a)
				const ib = order.indexOf(b)
				return (ia === -1 ? order.length : ia) - (ib === -1 ? order.length : ib)
			})
			if (buckets.has('')) {
				values.push('')
			}
			if (this.footerGroup !== '' && !buckets.has(this.footerGroup)) {
				buckets.set(this.footerGroup, [])
				values.splice(buckets.has('') ? values.length - 1 : values.length, 0, this.footerGroup)
			}
			return values.map((value, index) => {
				const named = value === '' ? c.groupEmptyLabel : (labels[value] || value)
				return {
					key: `group-${value}`,
					value,
					label: typeof named === 'string' && named !== '' ? this.translate(named) : '',
					headingId: `${this.groupIdBase}-${index}`,
					tone: groupToneOf(c.groupTones, value),
					items: buckets.get(value),
				}
			})
		},

		/**
		 * The `table` presentation's columns: `{ label, value, align?, alertAbove? }`,
		 * `value` a template over the row, or a list of templates of which the
		 * first that fills is shown (a row that holds only some fields).
		 *
		 * @return {Array<object>} The columns with a key and a translated label.
		 * @spec openspec/specs/record-list-table/spec.md#requirement-a-record-list-can-draw-its-rows-as-a-small-table
		 * @spec openspec/specs/record-list-table/spec.md
		 */
		tableColumns() {
			const columns = Array.isArray(this.content?.columns) ? this.content.columns : []
			const isTemplate = (value) => typeof value === 'string' || (Array.isArray(value) && value.length > 0 && value.every((entry) => typeof entry === 'string'))
			return columns
				.filter((col) => col && typeof col === 'object' && isTemplate(col.value))
				.map((col, index) => ({ ...col, key: `col-${index}`, label: typeof col.label === 'string' ? this.translate(col.label) : '', sortable: col.sortable === true || this.content?.sortable === true }))
		},

		/**
		 * The typed text filter (`content.textFilter: { param, label, placeholder?, button? }`),
		 * read on an `endpointSource` list only; null without a `param` and a `label`.
		 *
		 * @return {{param: string, label: string, placeholder: string, button: string}|null} The filter.
		 */
		textFilterSpec() {
			const spec = this.content?.textFilter
			if (!this.endpointActive || !spec || typeof spec !== 'object' || typeof spec.param !== 'string' || spec.param === '' || typeof spec.label !== 'string' || spec.label === '') {
				return null
			}
			const label = this.translate(spec.label)
			return {
				param: spec.param,
				label,
				placeholder: typeof spec.placeholder === 'string' && spec.placeholder !== '' ? this.translate(spec.placeholder) : label,
				button: typeof spec.button === 'string' && spec.button !== '' ? this.translate(spec.button) : this.translate('Filter'),
			}
		},

		/** @return {string} The id tying the text filter's label to its box. */
		textFilterId() {
			return `cn-record-list-text-filter-${this._uid ?? 'x'}`
		},

		/**
		 * Whether the `table` heads filter (`content.filterable`).
		 *
		 * @return {boolean}
		 */
		tableFilterable() {
			return this.content?.filterable === true
		},

		/**
		 * The `table` presentation's rows: one cell per column.
		 *
		 * @return {Array<object>} `{ key, cells: [{ key, text, align, alert }] }`.
		 * @spec openspec/specs/record-list-table/spec.md#requirement-a-record-list-can-draw-its-rows-as-a-small-table
		 */
		tableRows() {
			const rows = this.tableAllRows.filter((row) => Object.entries(this.tableFilters).every(([key, values]) => {
				const index = this.tableColumns.findIndex((col) => col.key === key)
				return values.length === 0 || index < 0 || values.includes(row.cells[index].text)
			}))
			const { key, dir } = this.tableSort
			const index = this.tableColumns.findIndex((col) => col.key === key)
			if (index < 0 || !dir) {
				return rows
			}
			const sign = dir === 'descending' ? -1 : 1
			return [...rows].sort((a, b) => sign * compareCells(a.cells[index].text, b.cells[index].text))
		},

		/**
		 * Every `table` row, before the reader's head filters and sort.
		 *
		 * @return {Array<object>} `{ key, cells: [{ key, text, align, alert }] }`.
		 */
		tableAllRows() {
			const indentPath = this.content?.indentPath
			return this.items.map((item) => ({
				key: item.key,
				row: item.row,
				rowActions: this.rowActions.length > 0 ? this.rowActionsOf(item.row) : [],
				to: item.attrs.to || null,
				depth: indentPath ? Math.max(0, Math.floor(Number(readPath(item.row, indentPath)) || 0)) : 0,
				cells: this.tableColumns.map((col) => {
					const text = this.fill(col.value, item.row)
					const limit = Number(col.alertAbove)
					const value = Number(text)
					return {
						key: col.key,
						text,
						sub: typeof col.sub === 'string' ? this.fill(col.sub, item.row) : '',
						align: col.align,
						alert: col.alertAbove !== undefined && Number.isFinite(limit) && text !== '' && Number.isFinite(value) && value > limit,
						// An empty cell draws no coloured label.
						tone: text === '' ? '' : this.cellToneOf(col, item.row, text),
					}
				}),
			}))
		},

		/**
		 * Whether a row draws its bar and meta line between its title and its
		 * trailing figure (`bar.placement: "middle"`), not under the row.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/supervision-plan-board-gaps/spec.md#requirement-a-record-list-row-can-draw-its-bar-between-its-title-and-its-figure
		 */
		barMiddle() {
			return this.presentation === 'rows' && this.content?.bar?.placement === 'middle'
		},

		/**
		 * Whether a row draws its due text under its title (`duePlacement:
		 * "below"`) instead of at its end.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/record-list-due-below/spec.md#requirement-a-rows-due-text-can-sit-under-its-title
		 */
		dueBelow() {
			return this.content?.duePlacement === 'below'
		},

		/**
		 * The footer's note: a text, or with `note: { path, lead }` the value at
		 * `path` of the list's own answer, translated, while the list has no rows.
		 *
		 * @return {string} The note, or ''.
		 * @spec openspec/specs/record-list/spec.md#requirement-a-record-lists-footer-can-be-a-row-with-a-lead-and-a-prompt-from-the-answer
		 */
		footerNoteText() {
			const action = this.footerAction
			if (!action) {
				return ''
			}
			if (action.note !== '') {
				return action.note
			}
			const value = this.footerNoteValue
			return this.rows.length === 0 && typeof value === 'string' && value !== '' ? this.translate(value) : ''
		},

		/**
		 * @return {string} The note under the list (`footnote`), translated.
		 * @spec openspec/specs/record-list/spec.md#requirement-a-toned-footnote-can-be-compact
		 */
		footnote() {
			const note = this.content?.footnote
			if (Array.isArray(note)) {
				return ''
			}
			if (note && typeof note === 'object') {
				const value = this.footnoteValue
				if (value === null || value === undefined || value === '' || value === 0 || value === false || typeof note.text !== 'string') {
					return ''
				}
				return this.translate(note.text).replace(/\{value\}/g, String(value))
			}
			return typeof note === 'string' && note !== '' ? this.translate(note) : ''
		},

		/**
		 * A `footnote` given as a list: each entry is its own paragraph,
		 * translated. An object or string footnote is not listed here.
		 *
		 * @return {Array<string>} The paragraphs.
		 * @spec exclude a paragraph footnote has no spec of its own
		 */
		footnoteParagraphs() {
			const note = this.content?.footnote
			return Array.isArray(note) ? note.filter((text) => typeof text === 'string' && text !== '').map((text) => this.translate(text)) : []
		},

		/**
		 * The tone the footnote is drawn in as a notice box
		 * (`content.footnoteVariant`: info, warning or error); '' for a plain
		 * muted line.
		 *
		 * @return {string} The tone, or ''.
		 * @spec openspec/specs/record-list/spec.md#requirement-a-record-list-footnote-can-be-a-toned-notice
		 */
		footnoteTone() {
			const tone = this.content?.footnoteVariant
			return NOTICE_VARIANTS.includes(tone) ? tone : ''
		},

		/**
		 * Whether the footnote reads the answer: it then shows with no rows too.
		 *
		 * @return {boolean}
		 */
		footnoteFromAnswer() {
			const note = this.content?.footnote
			return Boolean(note && typeof note === 'object')
		},

		/**
		 * The largest `bar.valueField` over the rows shown, the scale of a
		 * `bar` without `maxField`. 0 without a `bar`.
		 *
		 * @return {number} The largest value.
		 * @spec openspec/specs/record-list-row-bar/spec.md#requirement-a-record-list-row-can-carry-a-bar
		 */
		barScale() {
			const field = this.content?.bar?.valueField
			if (!field) {
				return 0
			}
			return Math.max(0, ...this.rows.slice(0, this.limit).map((row) => Number(readPath(row, field)) || 0))
		},

		/** @return {object|null} The header link with `{total}` filled and tokens resolved; null while an href param is unresolved. */
		headerLink() {
			return this.resolveLink(this.content?.headerLink)
		},

		/**
		 * The text link under the rows (`footerLink`), resolved as the header
		 * link is, as a router location or an href; null without rows.
		 *
		 * @return {{label: string, to?: object, href?: string}|null}
		 * @spec openspec/specs/record-list-footer-link/spec.md#requirement-a-record-list-can-end-with-a-text-link
		 */
		footerLink() {
			const link = this.resolveLink(this.content?.footerLink)
			if (!link || this.error || this.rows.length === 0) {
				return null
			}
			if (link.route) {
				const to = { name: link.route }
				if (link.params) {
					to.params = link.params
				}
				if (link.query) {
					to.query = link.query
				}
				return { label: link.label, to }
			}
			return link.href ? { label: link.label, href: link.href } : null
		},

		/**
		 * The checklist's columns (`content.columns`, 1 to 4, default 3).
		 *
		 * @return {number}
		 * @spec openspec/specs/record-list/spec.md#requirement-a-record-list-can-draw-its-rows-as-a-checklist
		 */
		checklistColumns() {
			const value = Number(this.content?.columns)
			return Number.isFinite(value) && value >= 1 ? Math.min(4, Math.floor(value)) : 3
		},

		/**
		 * How many checklist rows are done.
		 *
		 * @return {number}
		 * @spec openspec/specs/record-list/spec.md#requirement-a-record-list-can-draw-its-rows-as-a-checklist
		 */
		checklistDone() {
			return this.items.filter((item) => this.isChecked(item.row)).length
		},

		/**
		 * The done share of the checklist, in whole percent.
		 *
		 * @return {number}
		 * @spec openspec/specs/record-list/spec.md#requirement-a-record-list-can-draw-its-rows-as-a-checklist
		 */
		checklistPercent() {
			return this.items.length > 0 ? Math.round((this.checklistDone / this.items.length) * 100) : 0
		},

		/**
		 * Whether a checklist row draws its meta at the row's end
		 * (`content.metaAt: "end"`) rather than under its title.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/record-list/spec.md
		 */
		checklistMetaAtEnd() {
			return this.content?.metaAt === 'end'
		},

		/**
		 * @return {string} What an open checklist row reads in place of its meta (`content.missingText`).
		 *
		 * @spec openspec/specs/record-list/spec.md
		 */
		checklistMissingText() {
			const text = this.content?.missingText
			return typeof text === 'string' && text !== '' ? this.translate(text) : ''
		},

		/**
		 * The actions side by side under the list (`content.footerActions`):
		 * each `{ label, icon?, variant?, visibleWhen?, ...action }`, those whose
		 * `visibleWhen` (a local condition over the page's record) does not
		 * hold left out. The first is primary unless it says otherwise.
		 *
		 * @return {Array<{key: string, label: string, icon: string, variant: string, action: object}>}
		 * @spec openspec/specs/record-list/spec.md
		 */
		footerActionList() {
			const declared = this.content?.footerActions
			if (!Array.isArray(declared)) {
				return []
			}
			const record = this.tokenCtx.object || {}
			return declared
				.filter((entry) => entry && typeof entry === 'object' && typeof entry.label === 'string' && entry.label !== '')
				.filter((entry) => !entry.visibleWhen || evaluateVisibleWhenLocal(entry.visibleWhen, record))
				.map((entry, index) => ({
					key: String(entry.id || index),
					label: this.translate(entry.label),
					icon: typeof entry.icon === 'string' ? entry.icon : '',
					variant: ['primary', 'secondary', 'tertiary'].includes(entry.variant) ? entry.variant : (index === 0 ? 'primary' : 'secondary'),
					action: entry,
				}))
		},

		/**
		 * The status pill in the card header, read from the endpoint's answer
		 * (`content.headerPillFrom: { path, labels?, colorMap? }`): a verdict
		 * such as `incomplete` reading "Nog niet ontvankelijk" in the warning tone.
		 *
		 * @return {{label: string, variant: string}|null} The pill, or null.
		 * @spec openspec/specs/record-list/spec.md
		 */
		headerPill() {
			const spec = this.content?.headerPillFrom
			if (!spec || typeof spec !== 'object' || typeof spec.path !== 'string') {
				return null
			}
			return fieldPill({ value: this.headerPillValue }, { ...spec, field: 'value' }, { translate: (text) => this.translate(text) })
		},

		/** @return {string} What a done checklist row says to a screen reader. */
		doneLabel() {
			return t('nextcloud-vue', 'Done')
		},

		/** @return {string} What an open checklist row says to a screen reader. */
		openLabel() {
			return t('nextcloud-vue', 'Not done yet')
		},

		/** @return {string} The header note with `{total}` filled. */
		headerNote() {
			const note = this.content?.headerNote
			return typeof note === 'string' && note !== '' ? this.withTotal(note) : ''
		},

		/**
		 * Why the list is empty when a personal lens could not answer
		 * (`@self.lenses.<lens>.available: false`, as for `filter: { _recent: true }`),
		 * or '' to keep `emptyText`. `lensReasonTexts` holds the app's wording,
		 * keyed `<lens>.<reason>` or `<reason>`.
		 *
		 * @return {string} The explanation, or ''.
		 * @spec openspec/specs/record-list-lens-reason/spec.md#requirement-a-record-list-says-why-a-lens-is-empty
		 */
		lensReasonText() {
			if (this.rows.length > 0) {
				return ''
			}
			const text = lensUnavailableText(this.lenses, this.content?.lensReasonTexts)
			return text ? this.translate(text) : ''
		},

		/** @return {string} The empty line. */
		/**
		 * `noteAction` with its labels through the host translate, or null
		 * (`presentation: "notes"`).
		 *
		 * @spec openspec/specs/record-list-notes/spec.md#requirement-a-record-list-can-collect-and-record-a-note-per-row
		 * @return {object|null}
		 */
		noteAction() {
			const action = this.content?.noteAction
			if (!action || typeof action !== 'object' || (!action.urlField && !action.url)) {
				return null
			}
			const tr = (text) => (typeof text === 'string' && text !== '' ? this.translate(text) : '')
			return {
				...action,
				label: tr(action.label),
				fieldLabel: tr(action.fieldLabel),
				placeholder: tr(action.placeholder),
				readyLabel: tr(action.readyLabel),
				errorText: tr(action.errorText),
			}
		},

		/**
		 * `noteAction.recordAll` translated, its cancel link as a route, or null.
		 *
		 * @return {object|null}
		 */
		noteRecordAll() {
			const all = this.content?.noteAction?.recordAll
			if (!all || typeof all !== 'object' || !all.label) {
				return null
			}
			const cancel = all.cancel && all.cancel.label && all.cancel.route
				? { label: this.translate(all.cancel.label), to: typeof all.cancel.route === 'string' ? { name: all.cancel.route } : all.cancel.route }
				: null
			return {
				label: this.translate(all.label),
				title: all.title ? this.translate(all.title) : '',
				text: this.recordAllText(all.text),
				icon: all.icon || '',
				cancel,
				placement: all.placement && typeof all.placement.widget === 'string' ? { widget: all.placement.widget, sentence: all.placement.sentence === true } : null,
			}
		},

		/**
		 * Whether the app the rows come from is absent (`requiresApp`): the
		 * list then says so (`absentText`) instead of reading anything.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/record-widgets/spec.md#requirement-a-record-list-can-act-on-its-rows-and-link-onwards
		 */
		absent() {
			const app = this.content?.requiresApp
			return typeof app === 'string' && app !== '' && !isAppInstalled(app)
		},

		/** @return {string} The line shown when the source app is absent. */
		absentLabel() {
			return this.content?.absentText ? this.translate(this.content.absentText) : t('nextcloud-vue', 'The app these come from is not installed')
		},

		/**
		 * Whether the intro is drawn as a group heading (`content.introAsHeading`).
		 *
		 * @return {boolean}
		 * @spec openspec/specs/record-list/spec.md
		 */
		introAsHeading() {
			return this.content?.introAsHeading === true
		},

		/**
		 * Whether a heading intro drops out: the list read no rows and says
		 * nothing about it (`emptyText: ""`).
		 *
		 * @return {boolean}
		 * @spec openspec/specs/record-list/spec.md
		 */
		introHidden() {
			return this.content?.emptyText === '' && !this.loading && !this.error && this.rows.length === 0
		},

		/** @return {string} The line above the list (`intro`), translated. */
		intro() {
			const text = this.content?.intro
			return typeof text === 'string' && text !== '' ? this.translate(text) : ''
		},

		/**
		 * The row actions (`rowActions`), labels translated. Each is a page
		 * action (`type`, dispatched with the row) or `{ endpoint, method? }`,
		 * an app URL called for the row.
		 *
		 * @return {Array<object>}
		 * @spec openspec/specs/record-widgets/spec.md#requirement-a-record-list-can-act-on-its-rows-and-link-onwards
		 */
		rowActions() {
			const list = Array.isArray(this.content?.rowActions) ? this.content.rowActions : []
			return list
				.filter((action) => action && typeof action === 'object' && typeof action.label === 'string' && action.label !== '')
				.map((action) => ({ ...action, label: this.translate(action.label) }))
		},

		/**
		 * The `set-field` row actions, drawn as a button on each row.
		 *
		 * @spec openspec/specs/record-list/spec.md#requirement-a-row-can-set-a-field-of-the-page-record
		 * @return {Array<object>}
		 */
		setFieldActions() {
			return this.rowActions
				.filter((action) => action.type === 'set-field' && typeof action.field === 'string' && action.field !== '')
				.map((action) => ({
					...action,
					doneLabel: action.doneLabel ? this.translate(action.doneLabel) : '',
					ariaLabel: action.ariaLabel ? this.translate(action.ariaLabel) : '',
				}))
		},

		/**
		 * The heading of the `table` presentation's actions column.
		 *
		 * @return {string}
		 * @spec openspec/specs/record-list-table/spec.md#requirement-a-table-row-can-carry-a-second-line-and-an-actions-menu
		 */
		/**
		 * Whether the row action is drawn as an outlined button sized to its
		 * label (`rowAction.variant: "outlined"`, DqMijnTeam "Oppakken") instead
		 * of the 150px pill (DcMijnActies "Stem uitbrengen").
		 *
		 * @return {boolean} True for the outlined variant.
		 * @spec openspec/specs/board-row-action-outlined/spec.md#requirement-a-dashboard-rows-action-is-an-outlined-button
		 */
		rowActionOutlined() {
			return this.content?.rowAction?.variant === 'outlined'
		},

		/**
		 * Whether a row's actions are buttons on the row (`rowActionsInline`), as
		 * board DqZaakBesluiten draws "Goedkeuren" and "Afwijzen", not a menu.
		 *
		 * @spec openspec/specs/record-list-inline-row-actions/spec.md#requirement-row-actions-can-be-buttons-on-the-row
		 * @return {boolean}
		 */
		rowActionsInline() {
			return this.content?.rowActionsInline === true
		},

		rowActionsHeader() {
			const own = this.content?.rowActionsHeader
			return typeof own === 'string' && own !== '' ? this.translate(own) : t('nextcloud-vue', 'Actions')
		},

		/** @return {string} The accessible name of a row's actions menu. */
		rowActionsLabel() {
			const own = this.content?.rowActionsLabel
			return typeof own === 'string' && own !== '' ? this.translate(own) : t('nextcloud-vue', 'Actions for this row')
		},

		/** @return {string} The words in front of a `links` line. */
		linksLabel() {
			const label = this.content?.links?.label
			return typeof label === 'string' && label !== '' ? this.translate(label) : ''
		},

		/** @return {string} The ids a `links` line names, to label them when they change. */
		linkIdsKey() {
			const field = this.content?.links?.field
			if (!field) {
				return ''
			}
			const ids = new Set()
			for (const row of this.rows.slice(0, this.limit)) {
				const list = readPath(row, field)
				for (const id of Array.isArray(list) ? list : []) {
					if (typeof id === 'string' && id !== '') {
						ids.add(id)
					}
				}
			}
			return [...ids].join('|')
		},

		emptyLabel() {
			if (this.lensReasonText !== '') {
				return this.lensReasonText
			}
			if (this.conditionalEmptyText !== '') {
				return this.conditionalEmptyText
			}
			// `emptyText: ""` says nothing on an empty list.
			if (this.content?.emptyText === '') {
				return ''
			}
			return this.content?.emptyText ? this.translate(this.content.emptyText) : t('nextcloud-vue', 'Nothing here yet')
		},

		/**
		 * The error line: an endpoint's refusal (401/403) as `refusalText`, else
		 * in the server's own words, through the app's catalogue; any other
		 * failure as `errorText`, else the default.
		 *
		 * @spec openspec/specs/record-list/spec.md#requirement-a-refused-section-can-say-why-in-the-apps-words
		 * @return {string} The error line.
		 * @spec openspec/specs/record-list/spec.md#requirement-a-refused-endpoint-read-says-why
		 */
		errorLabel() {
			if (this.endpointActive && this.epRefusal) {
				const own = this.content?.refusalText
				return this.translate(typeof own === 'string' && own !== '' ? own : this.epRefusal)
			}
			return this.content?.errorText ? this.translate(this.content.errorText) : t('nextcloud-vue', 'This list could not be loaded.')
		},

		/** @return {string} The spinner's accessible name. */
		loadingLabel() {
			return t('nextcloud-vue', 'Loading …')
		},
	},

	watch: {
		requestKey() {
			this.fetchRows()
		},

		/**
		 * The header pill read from the answer arrives after the rows.
		 *
		 * @spec openspec/specs/record-list/spec.md
		 */
		headerPill() {
			this.emitHeader()
		},

		rows() {
			this.evaluateEmptyTexts()
			this.loadAggregates()
			this.keepChoice()
			this.scrollToHighlighted()
		},

		highlightId() {
			this.scrollToHighlighted()
		},

		footerDisabledKey: {
			immediate: true,
			handler() {
				this.evaluateFooterDisabled()
			},
		},

		endpointKey() {
			this.fetchRows()
		},

		objectRowsKey() {
			this.fetchRows()
		},

		linkIdsKey() {
			this.loadLinkLabels()
		},
	},

	mounted() {
		this.onRefresh = () => this.fetchRows()
		subscribe(PAGE_REFRESH_CHANNEL, this.onRefresh)
		this.fetchRows()
	},

	beforeUnmount() {
		unsubscribe(PAGE_REFRESH_CHANNEL, this.onRefresh)
	},

	methods: {
		/**
		 * An href with its `{name}` placeholders filled from `params` (tokens
		 * such as `@object.masterEntityRef` resolved, each value URL-encoded)
		 * and made a Nextcloud URL; null while a value is missing, so the link
		 * is left out rather than pointing nowhere.
		 *
		 * @param {string} href The href, `/apps/<app>/...` with placeholders.
		 * @param {object} params The placeholder values or tokens.
		 * @return {string|null} The URL, or null.
		 * @spec openspec/specs/record-widgets/spec.md#requirement-a-record-list-header-link-can-fill-its-url-from-the-record
		 */
		filledHref(href, params) {
			const values = resolveFilterTokens(params, this.tokenCtx)
			let missing = false
			const path = href.replace(/\{(\w+)\}/g, (match, name) => {
				const value = values[name]
				if (value === null || value === undefined || value === '' || typeof value === 'object' || (typeof value === 'string' && value.startsWith('@'))) {
					missing = true
					return ''
				}
				return encodeURIComponent(String(value))
			})
			if (missing) {
				return null
			}
			return path.startsWith('/') && !path.startsWith('//') ? generateUrl(path) : path
		},

		/**
		 * Translate a manifest string through the host app.
		 *
		 * @param {string} text The text.
		 * @return {string} The translation.
		 */
		translate(text) {
			return typeof this.cnTranslate === 'function' ? this.cnTranslate(text) : text
		},

		/**
		 * A row's colour dot (`dot`: a field name, or `{ field, colorMap? }`):
		 * the field's colour, or its value through `colorMap`. Only a hex
		 * colour, an `rgb()`/`hsl()` colour or a `var(--…)` token is drawn.
		 *
		 * @spec openspec/specs/record-list/spec.md#requirement-a-record-list-row-can-carry-a-colour-dot-and-flag-text
		 * @param {object} row The row.
		 * @return {string} The colour, or ''.
		 */
		dotOf(row) {
			const dot = this.content?.dot
			const def = typeof dot === 'string' ? { field: dot } : dot
			if (!def || typeof def !== 'object') {
				return ''
			}
			let mapped = ''
			if (typeof def.field === 'string' && def.field !== '') {
				const raw = readPath(row, def.field)
				if (raw === null || raw === undefined || raw === '') {
					return ''
				}
				mapped = def.colorMap && typeof def.colorMap === 'object' && typeof def.colorMap[String(raw)] === 'string' ? def.colorMap[String(raw)] : String(raw)
			} else if (typeof def.color === 'string') {
				// `color` without a `field`: the same dot on every row, a list
				// marker (PqDashboard "Laatste contact").
				mapped = def.color
			}
			return /^(#[0-9a-f]{3,8}|(rgb|rgba|hsl|hsla)\([^;{}]*\)|var\(--[a-z0-9-]+(,[^;{}]*)?\))$/i.test(mapped.trim()) ? mapped.trim() : ''
		},

		/**
		 * A row's flag text (`flags`: `[{ field, label, value? }]`): the
		 * labels of the flags whose field is set (or equals `value`), through
		 * the host translate and joined with " · " ("Start", "End").
		 *
		 * @spec openspec/specs/record-list/spec.md#requirement-a-record-list-row-can-carry-a-colour-dot-and-flag-text
		 * @param {object} row The row.
		 * @return {string} The text, or ''.
		 */
		flagOf(row) {
			const flags = Array.isArray(this.content?.flags) ? this.content.flags : []
			return flags
				.filter((flag) => flag && typeof flag.field === 'string' && typeof flag.label === 'string' && flag.label !== '')
				.filter((flag) => {
					const raw = readPath(row, flag.field)
					return flag.value !== undefined ? String(raw) === String(flag.value) : raw === true || raw === 'true' || raw === 1
				})
				.map((flag) => this.translate(flag.label))
				.join(' · ')
		},

		/**
		 * Settle whether the footer action is disabled: `disabledWhen` is a
		 * visibleWhen condition read against the page's record (`field`), the
		 * workspace, an endpoint or a source; `total` is the list's total.
		 *
		 * @spec openspec/specs/record-list/spec.md#requirement-a-record-list-can-end-with-an-action-that-says-why-it-is-disabled
		 * @return {Promise<void>}
		 */
		/**
		 * Pick the empty text (`emptyTexts`: `[{ when, text }]`, the first whose
		 * visibleWhen condition holds), for a list that is empty for more than
		 * one reason ("Everything you opened today has a note" or "You have not
		 * opened anything today"). `emptyText` stays the fallback.
		 *
		 * @spec openspec/specs/record-list-notes/spec.md#requirement-a-record-list-can-say-why-it-is-empty
		 * @return {Promise<void>}
		 */
		async evaluateEmptyTexts() {
			const options = Array.isArray(this.content?.emptyTexts) ? this.content.emptyTexts : []
			if (options.length === 0 || this.rows.length > 0) {
				this.conditionalEmptyText = ''
				return
			}
			const run = this.emptyRun = (this.emptyRun || 0) + 1
			for (const option of options) {
				if (!option || typeof option.text !== 'string' || !option.when) {
					continue
				}
				const holds = await evaluateVisibleWhen(option.when, this.tokenCtx)
				if (run !== this.emptyRun) {
					return
				}
				if (holds) {
					this.conditionalEmptyText = this.translate(option.text)
					return
				}
			}
			this.conditionalEmptyText = ''
		},

		async evaluateFooterDisabled() {
			const cond = this.footerActionConfig?.disabledWhen
			if (!cond) {
				this.footerDisabled = false
				return
			}
			const ctx = { ...this.tokenCtx, object: { ...(this.tokenCtx.object || {}), total: this.total } }
			const key = this.footerDisabledKey
			const disabled = await evaluateVisibleWhen(cond, ctx)
			if (key === this.footerDisabledKey) {
				this.footerDisabled = disabled
			}
		},

		/**
		 * Run the footer action through the page's dispatcher, with the page's
		 * record as the token context.
		 *
		 * @spec openspec/specs/record-list/spec.md#requirement-a-record-list-can-end-with-an-action-that-says-why-it-is-disabled
		 * @return {unknown} What the dispatcher returns.
		 */
		runFooterAction() {
			const declared = this.footerAction?.action
			if (!declared || this.footerDisabled) {
				return undefined
			}
			return this.runListAction(declared)
		},

		/**
		 * Dispatch an action the list declares (a footer action), without its
		 * drawing keys, through the page's dispatcher when there is one.
		 *
		 * @param {object} declared The declared action.
		 * @return {unknown} What the dispatcher returns.
		 * @spec openspec/specs/record-list/spec.md
		 */
		runListAction(declared) {
			const { disabledWhen, disabledReason, group, variant, visibleWhen, note, wide, ...action } = declared
			if (typeof this.cnDispatchAction === 'function') {
				return this.cnDispatchAction(action)
			}
			return dispatchAction(action, { router: this.$router || null, tokenCtx: this.tokenCtx, source: { register: this.content?.register, schema: this.content?.schema } })
		},

		/**
		 * The next-step row's own action, when it names no href: dispatched
		 * with the row's `action` object.
		 *
		 * @param {object} row The row.
		 * @return {unknown} What the dispatcher returns.
		 * @spec openspec/specs/record-list/spec.md
		 */
		runCheckNextAction(row) {
			const action = readPath(row, 'action')
			return action && typeof action === 'object' && action.type ? this.runListAction(action) : undefined
		},

		/**
		 * The checklist's next-step marking for a row (`content.next`): its
		 * pill label and, when the row names one, its action. Null for a row
		 * where `next.when` does not hold.
		 *
		 * @param {object} row The row.
		 * @return {{label: string, action: ({label: string, href: string}|null)}|null}
		 * @spec openspec/specs/record-list/spec.md
		 */
		checkNextOf(row) {
			const next = this.content?.next
			if (!next || typeof next !== 'object' || !next.when || !row || !evaluateVisibleWhenLocal(next.when, row)) {
				return null
			}
			const spec = next.action && typeof next.action === 'object' ? next.action : {}
			const label = readPath(row, spec.labelField || 'action.label')
			const href = readPath(row, spec.hrefField || 'action.href')
			return {
				label: typeof next.label === 'string' && next.label !== '' ? this.translate(next.label) : t('nextcloud-vue', 'Next step'),
				action: typeof label === 'string' && label !== '' ? { label: this.translate(label), href: typeof href === 'string' ? href : '' } : null,
			}
		},

		/**
		 * A checklist row's meta line: `content.missingText` while the row is
		 * not done, else its `meta`.
		 *
		 * @param {object} item The drawn row.
		 * @return {string} The line, or ''.
		 * @spec openspec/specs/record-list/spec.md
		 */
		checkMetaOf(item) {
			if (!this.isChecked(item.row) && this.checklistMissingText !== '') {
				return this.checklistMissingText
			}
			return item.meta || ''
		},

		/**
		 * A row's `bar`: its value, the maximum it is measured against (the
		 * row's `maxField`, else the largest row), the filled share and
		 * whether it is over that maximum. Null without `bar` or a value.
		 *
		 * @param {object} row The row.
		 * @param {number} scale The largest value over the rows shown.
		 * @return {{value: number, max: number, share: number, over: boolean}|null} The bar.
		 * @spec openspec/specs/record-list-row-bar/spec.md#requirement-a-record-list-row-can-carry-a-bar
		 */
		barOf(row, scale) {
			const bar = this.content?.bar
			if (!bar || typeof bar !== 'object' || !bar.valueField) {
				return null
			}
			const value = Number(readPath(row, bar.valueField))
			if (!Number.isFinite(value)) {
				return null
			}
			const ownMax = bar.maxField ? Number(readPath(row, bar.maxField)) : NaN
			const max = bar.maxField ? (Number.isFinite(ownMax) && ownMax > 0 ? ownMax : 0) : scale
			const share = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0
			const over = Boolean(bar.maxField) && bar.overVariant === 'error' && max > 0 && value > max
			return { value, max, share, over }
		},

		/**
		 * The tone of a row's initials, from `avatar.tone: { field, map }`
		 * (`{ field: "status", map: { requested: "warning" } }`: an open advice
		 * request's initials on the warning tint, DqZaakBesluiten); '' without.
		 *
		 * @param {object} row The row.
		 * @return {string} A status variant, or ''.
		 */
		avatarToneFor(row) {
			const tone = this.content?.avatar?.tone
			if (!tone || typeof tone !== 'object' || typeof tone.field !== 'string' || !tone.map || typeof tone.map !== 'object') {
				return ''
			}
			const variant = tone.map[String(readPath(row, tone.field) ?? '')]
			return ['default', 'success', 'warning', 'error', 'info', 'purple', 'teal'].includes(variant) ? variant : ''
		},

		/**
		 * The icon a row's avatar shows instead of initials, from `avatar.icon:
		 * { field, map }` (`{ field: "principal.type", map: { group:
		 * "AccountGroup" } }`: a group's grant row shows the group icon, a
		 * user's its initials); '' without.
		 *
		 * @param {object} row The row.
		 * @return {string} An icon name, or ''.
		 * @spec openspec/specs/record-list/spec.md#requirement-a-row-avatar-can-show-an-icon-by-the-row
		 */
		avatarIconFor(row) {
			const icon = this.content?.avatar?.icon
			if (!icon || typeof icon !== 'object' || typeof icon.field !== 'string' || !icon.map || typeof icon.map !== 'object') {
				return ''
			}
			const name = icon.map[String(readPath(row, icon.field) ?? '')]
			return typeof name === 'string' ? name : ''
		},

		/**
		 * The initials of the row's avatar (`avatar`: a name template such as
		 * `"{client.name}"`, or `{ text, letters }`; `text` may list candidates),
		 * or '' without one. `letters` is how many letters a one-word name gives.
		 *
		 * @param {object} row The row.
		 * @return {string} The letters.
		 * @spec openspec/specs/record-list-avatar/spec.md#requirement-a-record-list-row-can-carry-an-avatar
		 * @spec openspec/specs/record-list-avatar/spec.md#requirement-a-record-list-avatar-can-draw-two-letters-for-one-word
		 */
		initialsFor(row) {
			const avatar = this.content?.avatar
			const config = avatar && typeof avatar === 'object' && !Array.isArray(avatar) ? avatar : { text: avatar }
			return initialsOf(this.fill(config.text || '', row), Number(config.letters) || 1)
		},

		/**
		 * Fill a template from a row, after translating it.
		 *
		 * @param {string} template The template.
		 * @param {object} row The row.
		 * @return {string} The text, '' when a token is empty.
		 */
		fill(template, row) {
			// A list is candidates: the first that fills ("{summary}", else "{subject}").
			if (Array.isArray(template)) {
				return firstFilled(template, this.labelledRow(row), (text) => this.translate(text), new Date(), this.templateContext)
			}
			return typeof template === 'string' && template !== '' ? fillTemplate(this.translate(template), this.labelledRow(row), new Date(), this.templateContext) : ''
		},

		/**
		 * The row as the templates read it: a field named in `valueLabels`
		 * (`{ channel: { phone: "Phone", telefoon: "Phone" } }`) shows the
		 * translated label of its stored value, so "{channel}" reads "Telefoon"
		 * for both spellings the data holds. A boolean is looked up by "true"
		 * or "false". A value without a label stays as stored. The pill, the
		 * badges and the sort read the stored value.
		 *
		 * @param {object} row The row.
		 * @return {object} The row, or a shallow copy with labelled fields.
		 * @spec openspec/specs/record-list-value-labels/spec.md#requirement-a-record-list-template-can-show-a-label-for-a-stored-value
		 */
		labelledRow(row) {
			const map = this.content?.valueLabels
			if (!row || typeof row !== 'object' || !map || typeof map !== 'object') {
				return row
			}
			let out = row
			for (const [field, labels] of Object.entries(map)) {
				const raw = row[field]
				if (!labels || typeof labels !== 'object' || !['string', 'number', 'boolean'].includes(typeof raw)) {
					continue
				}
				const label = labels[String(raw)]
				if (typeof label === 'string' && label !== '') {
					if (out === row) {
						out = { ...row }
					}
					out[field] = this.translate(label)
				}
			}
			return out
		},

		/**
		 * Fill a translated label's counts: `{total}` is the list's total, and
		 * `{count:<field>=<value>}` the loaded rows whose field reads that
		 * value ("{count:status=done} van {total} stappen klaar"), and
		 * `{sum:<field>}` that field added up over them. Both read the rows the
		 * list loaded, so they are exact when `limit` covers the list.
		 *
		 * @param {string} label The label.
		 * @return {string} The text.
		 */
		/**
		 * A `{ label, route, params?, query? }` or `{ label, href }` link with
		 * `{total}` filled and tokens resolved, or null.
		 *
		 * @param {object|undefined} link The declared link.
		 * @return {object|null} The resolved link.
		 */
		resolveLink(link) {
			if (!link || typeof link !== 'object' || typeof link.label !== 'string' || link.label === '') {
				return null
			}
			const resolved = { label: this.withTotal(link.label) }
			if (link.route) {
				resolved.route = link.route
				if (link.params && typeof link.params === 'object') {
					resolved.params = resolveFilterTokens(link.params, this.tokenCtx)
				}
				if (link.query && typeof link.query === 'object') {
					resolved.query = resolveFilterTokens(link.query, this.tokenCtx)
				}
			} else if (typeof link.href === 'string') {
				if (link.params && typeof link.params === 'object') {
					const href = this.filledHref(link.href, link.params)
					if (href === null) {
						return null
					}
					resolved.href = href
				} else {
					resolved.href = link.href
				}
			}
			return resolved
		},

		withTotal(label) {
			return fillCountLabel(this.translate(label), this.total, this.rows)
		},

		/**
		 * The route a row opens: `rowRoute` with the id at `rowIdField`.
		 *
		 * @param {object} row The row.
		 * @return {object|null} The router location, or null.
		 */
		/**
		 * The one action that ends a row (`rowAction`): its label (from
		 * `labels.map` by the row's `labels.field`, else `label`), and how it
		 * renders: a link when it only navigates, else a button that
		 * dispatches. Null without the key or a label. A button with
		 * `iconOnly: true` and an `icon` shows the icon alone.
		 *
		 * @spec openspec/specs/record-list/spec.md#requirement-a-rows-one-action-can-be-an-icon-button
		 *
		 * @param {object} row The row.
		 * @return {{label: string, tag: string, attrs: object}|null}
		 * @spec openspec/specs/record-list/spec.md
		 */
		rowActionOf(row) {
			const action = this.content?.rowAction
			if (!action || typeof action !== 'object' || !row) {
				return null
			}
			let label = typeof action.label === 'string' ? action.label : ''
			const by = action.labels
			if (by && typeof by === 'object' && typeof by.field === 'string' && by.map && typeof by.map === 'object') {
				const raw = readPath(row, by.field)
				if (raw !== null && raw !== undefined && typeof by.map[String(raw)] === 'string') {
					label = by.map[String(raw)]
				}
			}
			if (label === '') {
				return null
			}
			label = this.translate(label)
			const link = this.rowActionLink(action, row)
			if (link) {
				if (link.pageLoad) {
					return { label, tag: 'a', attrs: { href: link.href } }
				}
				return link.external
					? { label, tag: 'a', attrs: { href: link.href, target: '_blank', rel: 'noopener' } }
					: { label, tag: 'router-link', attrs: { to: link.to } }
			}
			const icon = typeof action.icon === 'string' ? action.icon : ''
			// `iconOnly` draws the icon alone; the label names the button for
			// assistive technology and as its tooltip (DqZaakBetrokkenen
			// Toegang "Link intrekken").
			if (action.iconOnly === true && icon !== '') {
				return { label, tag: 'button', attrs: { type: 'button', 'aria-label': label, title: label }, icon, iconOnly: true }
			}
			return { label, tag: 'button', attrs: { type: 'button' }, icon }
		},

		/**
		 * The link a `rowAction` that only navigates renders as: `open-page`
		 * opens that page for the row's id, `navigate` reads its
		 * `@object.<field>` / `@objectId` tokens off the row. Null for any
		 * other action, which is dispatched on click.
		 *
		 * @param {object} action The declared row action.
		 * @param {object} row The row.
		 * @return {{href: string, to: (string|object|null), external: boolean}|null}
		 * @spec openspec/specs/record-list/spec.md
		 */
		rowActionLink(action, row) {
			if (action.confirm) {
				return null
			}
			if (action.type === 'open-page') {
				const id = this.rowIdOf(row)
				if (!this.$router || id === null || typeof action.target !== 'string' || action.target === '') {
					return null
				}
				const to = { name: action.target, params: { id } }
				try {
					const href = this.$router.resolve(to).href
					return href ? { href, to, external: false } : null
				} catch {
					return null
				}
			}
			if (action.type !== 'navigate') {
				return null
			}
			const target = interpolateActionTarget(action.target, this.rowTokenCtx(row))
			// An external target needs no router; an in-app one does.
			return actionLink({ ...action, target }, { router: this.$router || null })
		},

		/**
		 * The token context of a row: the row is `@object`, its id `@objectId`.
		 *
		 * @param {object} row The row.
		 * @return {object} The token context.
		 */
		rowTokenCtx(row) {
			return { ...this.tokenCtx, objectId: this.rowIdOf(row), object: row }
		},

		/**
		 * What a dialog opened from a row is told about it: the row as
		 * `object`, and its id (`rowIdField`, else `id`, else `@self.id`) as
		 * `objectId` when it has one. An action's own props override both.
		 *
		 * @param {object} row The row.
		 * @return {{object: object, objectId?: string}} The props.
		 * @spec openspec/changes/record-list-dialog-row/specs/record-list/spec.md#requirement-a-rows-dialog-receives-the-row-and-its-id
		 */
		rowModalProps(row) {
			const objectId = this.rowIdOf(row)
			return objectId === null ? { object: row } : { object: row, objectId }
		},

		/**
		 * The id of a row (`rowIdField`, else `id`, else `@self.id`), or null.
		 *
		 * @param {object} row The row.
		 * @return {string|null} The id.
		 */
		rowIdOf(row) {
			const field = this.content?.rowIdField
			const id = field ? readPath(row, field) : (row && (row.id || row['@self']?.id))
			return (id === null || id === undefined || id === '' || typeof id === 'object') ? null : String(id)
		},

		/**
		 * Run a `rowAction` that is not a plain link through the page's
		 * dispatcher: a `handler` gets the row as its last argument, an
		 * `open-modal` gets it as the `row` and `object` props with its id as
		 * `objectId` (its own props win), an `object-op` acts on it.
		 * With `endpoint` it calls that app URL for the row, as a `rowActions`
		 * endpoint entry does.
		 *
		 * @param {object} row The row.
		 * @return {unknown} What the dispatcher returns.
		 * @spec openspec/specs/record-list/spec.md
		 * @spec openspec/specs/record-list/spec.md#requirement-a-rows-one-action-can-call-an-app-endpoint-for-that-row
		 */
		runRowAction(row) {
			const action = this.content?.rowAction
			if (!action || typeof action !== 'object') {
				return undefined
			}
			if (action.type === 'open-form' || (typeof action.endpoint === 'string' && action.endpoint !== '')) {
				return this.runRowActionEntry(action, row)
			}
			const type = action.type || 'handler'
			let wrapped = action
			if (type === 'handler') {
				wrapped = { ...action, args: [...(action.args || []), row] }
			} else if (type === 'open-modal') {
				wrapped = { ...action, props: { ...this.rowModalProps(row), ...(action.props || {}), row } }
			}
			if (typeof this.cnDispatchAction === 'function') {
				return this.cnDispatchAction(wrapped)
			}
			return dispatchAction(wrapped, { router: this.$router || null, row, tokenCtx: this.rowTokenCtx(row), source: { register: this.content?.register, schema: this.content?.schema } })
		},

		/**
		 * The page a row opens outside this app (`rowHrefField`: the row field
		 * holding a URL, such as a case in another app). Only a path on this
		 * server or an http(s) URL is taken; anything else leaves the row unlinked.
		 *
		 * @param {object} row The row.
		 * @return {string} The URL, or ''.
		 * @spec openspec/specs/record-list/spec.md#requirement-a-record-list-row-can-open-a-page-outside-the-app
		 */
		rowHref(row) {
			const field = this.content?.rowHrefField
			const href = field && row ? readPath(row, field) : null
			if (typeof href !== 'string' || !/^(\/(?!\/)|https?:\/\/)/i.test(href)) {
				return ''
			}
			return href
		},

		/**
		 * The reference preview of a row that opens a detail page, when the
		 * page turns previews on (`pages[].referencePreview`, provided as
		 * `cnReferencePreview`), else null.
		 *
		 * @param {{name: string, params: {id: string}}} link The row's route.
		 * @return {{recordId: string, register: string, schema: string, to: object}|null}
		 * @spec openspec/specs/reference-preview-from-page/spec.md#requirement-a-page-can-turn-on-reference-previews
		 */
		previewOf(link) {
			const preview = this.cnReferencePreview
			if (!preview || preview.enabled !== true || typeof preview.targetFor !== 'function') {
				return null
			}
			const target = preview.targetFor(link.name)
			return target ? { recordId: link.params.id, register: target.register, schema: target.schema, to: link } : null
		},

		/**
		 * Load a previewed record from OpenRegister. A record the reader may
		 * not read answers nothing, and the card shows nothing of it.
		 *
		 * @param {{recordId: string, register: string, schema: string}} ref The reference.
		 * @return {Promise<object|null>}
		 */
		fetchPreviewRecord(ref) {
			return fetchObjectRecord(ref)
		},

		/**
		 * Open a previewed record.
		 *
		 * @param {object} to The record's route.
		 */
		openPreviewed(to) {
			if (this.$router && to) {
				this.$router.push(to).catch?.(() => {})
			}
		},

		/**
		 * Choose a row's record for the cards beside the list (`selects`).
		 *
		 * @param {string} key The row's key.
		 * @param {object|null} row The row, or null when there is none to choose.
		 * @return {void}
		 * @spec openspec/changes/archive/2026-12-05-list-chooses-the-record-beside-it/specs/record-list/spec.md#requirement-a-record-list-can-choose-the-record-the-cards-beside-it-show
		 */
		chooseRow(key, row) {
			this.selectedKey = row ? String(key) : ''
			/**
			 * @event select With `content.selects`: the row whose record the cards beside the list show; the first row once the rows are read, null when the list is empty.
			 * @type {object|null} The chosen row (with its aggregates), or null.
			 */
			this.$emit('select', row || null)
		},

		/**
		 * Keep the choice when the rows are read again, else choose the first
		 * row, so the cards beside the list always show a listed record.
		 *
		 * @return {void}
		 */
		keepChoice() {
			if (!this.selects) {
				return
			}
			const items = this.items.filter((item) => item.chooses)
			const kept = items.find((item) => item.key === this.selectedKey)
			if (kept) {
				return
			}
			const first = items[0] || null
			this.chooseRow(first ? first.key : '', first ? first.row : null)
		},

		rowLink(row) {
			// `rowRouteField`: the route name read from the row, for a list
			// whose rows open different pages (a case and a task).
			const byField = this.content?.rowRouteField ? readPath(row, this.content.rowRouteField) : null
			const route = (typeof byField === 'string' && byField !== '') ? byField : this.content?.rowRoute
			if (!route || !this.$router || !row) {
				return null
			}
			const field = this.content?.rowIdField
			const id = field ? readPath(row, field) : (row.id || row['@self']?.id)
			if (id === null || id === undefined || id === '' || typeof id === 'object') {
				return null
			}
			return { name: route, params: { id: String(id) } }
		},

		/**
		 * The row's due text (`due`: `{ field, todayLabel?, overdueLabel?, upcomingLabel?, upcomingWeeksLabel?, upcomingWeeksFrom?, emptyText?, doneField?, doneLabel? }`):
		 * "3 dagen te laat" in the danger tone, "Vandaag", the date or the time
		 * left ("nog 4 dagen") otherwise, `emptyText` when the field is empty.
		 *
		 * @param {object} row The row.
		 * @return {{text: string, tone: string}|null} The text and tone, or null.
		 * @spec openspec/specs/due-text/spec.md#requirement-a-due-date-reads-as-text-with-a-tone
		 */
		dueOf(row) {
			const due = this.content?.due
			if (!due || typeof due !== 'object' || !due.field) {
				return null
			}
			return resolveDue(readPath(row, due.field), due, (text) => this.translate(text), new Date(), row)
		},

		/**
		 * Ask every `content.aggregates` figure (`{ key: { register, schema,
		 * op: "count" | "max", field?, where } }`, `@self.<path>` in `where`
		 * read off the row) for each row shown, as a table's `aggregate`
		 * column does. A failed figure is left out; a stale batch is dropped.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/record-list/spec.md#requirement-a-record-list-row-can-carry-a-figure-over-its-related-objects
		 */
		async loadAggregates() {
			const declared = this.content?.aggregates
			const entries = declared && typeof declared === 'object' ? Object.entries(declared).filter(([, agg]) => isRowAggregate(agg)) : []
			const id = (this.aggregateRequestId = (this.aggregateRequestId || 0) + 1)
			if (entries.length === 0) {
				this.aggregateValues = {}
				return
			}
			const next = new Map()
			const rows = []
			for (const raw of this.rows.slice(0, this.limit)) {
				const row = scalarRow(raw)
				const rowId = row && typeof row === 'object' ? (row.id || row['@self']?.id) : null
				if (rowId) {
					cellsOf(next, rowId)
					rows.push({ row, rowId })
				}
			}
			// One request per figure: every row's count in one batch.
			await Promise.all(entries.map(([key, agg]) => fetchRowAggregates(agg, rows.map((entry) => entry.row))
				.then((outcomes) => {
					outcomes.forEach((outcome, index) => {
						if (!('error' in outcome)) {
							cellsOf(next, rows[index].rowId)[key] = this.aggregateText(agg, outcome.value)
						}
					})
				})))
			if (id === this.aggregateRequestId) {
				this.aggregateValues = Object.fromEntries(next)
			}
		},

		/**
		 * The record-all sentence, translated: a string, or its count forms
		 * (`{ zero?, one?, other }`, `{count}` the notes filled in) each translated.
		 *
		 * @param {unknown} text The declared sentence.
		 * @return {string|object} The sentence, or its translated forms.
		 * @spec openspec/specs/record-list-notes/spec.md
		 */
		recordAllText(text) {
			if (typeof text === 'string') {
				return text ? this.translate(text) : ''
			}
			if (!text || typeof text !== 'object') {
				return ''
			}
			const forms = {}
			for (const key of ['zero', 'one', 'other']) {
				if (typeof text[key] === 'string' && text[key] !== '') {
					forms[key] = this.translate(text[key])
				}
			}
			return forms
		},

		/**
		 * A count read through the aggregate's `text` forms (`{ zero?, one?,
		 * other }`, `{count}` filled in, translated), else the figure itself.
		 *
		 * @param {object} agg The aggregate declaration.
		 * @param {unknown} value The figure.
		 * @return {unknown} The text, or the figure.
		 * @spec openspec/specs/record-list/spec.md#requirement-a-record-list-row-can-carry-a-figure-over-its-related-objects
		 */
		aggregateText(agg, value) {
			const forms = agg && agg.text
			const count = Number(value)
			if (!forms || typeof forms !== 'object' || !Number.isFinite(count)) {
				return value
			}
			const form = (count === 0 && forms.zero) || (count === 1 && forms.one) || forms.other || forms.one
			return typeof form === 'string' ? this.translate(form).replace(/\{count\}/g, String(count)) : value
		},

		/**
		 * The row with its `aggregates` figures under their keys.
		 *
		 * @param {object} row The row.
		 * @return {object} The row, its figures added when it has any.
		 * @spec openspec/specs/record-list/spec.md#requirement-a-record-list-row-can-carry-a-figure-over-its-related-objects
		 */
		withAggregates(row) {
			if (!row || typeof row !== 'object') {
				return row
			}
			const figures = this.aggregateValues[row.id || row['@self']?.id]
			return figures ? { ...row, ...figures } : row
		},

		/**
		 * Whether a checklist row is done: `content.done` (a condition over
		 * the row) holds for it.
		 *
		 * @param {object} row The row.
		 * @return {boolean}
		 * @spec openspec/specs/record-list/spec.md#requirement-a-record-list-can-draw-its-rows-as-a-checklist
		 */
		isChecked(row) {
			const done = this.content?.done
			return Boolean(done && typeof done === 'object' && row && evaluateVisibleWhenLocal(done, row))
		},

		/**
		 * A `count` badge: how many entries a row's field holds (a list counts
		 * its items, a number is itself), as `one` or `other` with `{count}`.
		 * Nothing at 0.
		 *
		 * @param {object} row The row.
		 * @param {{field: string, one?: string, other?: string, variant?: string}} badge The declaration.
		 * @param {number} index The badge's place, for its key.
		 * @return {object|null} The badge.
		 * @spec openspec/specs/record-widgets/spec.md#requirement-a-record-list-can-act-on-its-rows-and-link-onwards
		 */
		countBadgeOf(row, badge, index) {
			const raw = readPath(row, badge.field)
			const count = Array.isArray(raw) ? raw.length : Number(raw)
			if (!Number.isFinite(count) || count < 1) {
				return null
			}
			const template = count === 1 ? (badge.one || badge.other) : (badge.other || badge.one)
			if (typeof template !== 'string' || template === '') {
				return null
			}
			return {
				key: `count-${index}`,
				kind: 'count',
				label: this.translate(template).replace(/\{count\}/g, String(count)),
				variant: isBadgeVariant(badge.variant) ? badge.variant : 'default',
			}
		},

		/**
		 * The badge variant of a `table` cell with a `tone`
		 * (`{ field?, map, default?, override?: { when, tone } }`): the value at
		 * `field` (else the cell text) looked up in `map`, else `default`. While
		 * `override.when` (a condition over the row) holds, the cell takes
		 * `override.tone` instead, so a verdict is never green unless a second
		 * field allows it.
		 *
		 * @param {object} col The column.
		 * @param {object} row The row.
		 * @param {string} text The cell text.
		 * @return {string} A badge variant, or '' for a plain cell.
		 * @spec openspec/specs/record-list-table-shape/spec.md#requirement-a-record-list-table-takes-its-shape-from-the-rows
		 */
		cellToneOf(col, row, text) {
			const tone = col.tone
			if (!tone || typeof tone !== 'object') {
				return ''
			}
			let variant
			if (tone.override && typeof tone.override === 'object' && evaluateVisibleWhenLocal(tone.override.when, row || {})) {
				variant = tone.override.tone
			} else {
				const value = tone.field ? readPath(row, tone.field) : text
				const map = tone.map && typeof tone.map === 'object' ? tone.map : {}
				variant = Object.hasOwn(map, String(value)) ? map[String(value)] : tone.default
			}
			return isBadgeVariant(variant) ? variant : 'default'
		},

		/**
		 * The `aria-sort` of a sortable `table` column.
		 *
		 * @param {string} key The column key.
		 * @return {string} `ascending`, `descending` or `none`.
		 */
		sortStateOf(key) {
			return this.tableSort.key === key && this.tableSort.dir ? this.tableSort.dir : 'none'
		},

		/**
		 * Sort the `table` by a column: ascending first, then descending.
		 *
		 * @param {string} key The column key.
		 * @spec openspec/specs/record-list-table-shape/spec.md#requirement-a-record-list-table-takes-its-shape-from-the-rows
		 */
		toggleTableSort(key) {
			const dir = this.tableSort.key === key && this.tableSort.dir === 'ascending' ? 'descending' : 'ascending'
			this.tableSort = { key, dir }
		},

		/**
		 * The values a `table` column's head filter offers: each text the column holds, once.
		 *
		 * @param {string} key The column key.
		 * @return {Array<string>} The texts, in row order.
		 */
		tableFilterOptions(key) {
			const index = this.tableColumns.findIndex((col) => col.key === key)
			if (index < 0) {
				return []
			}
			return [...new Set(this.tableAllRows.map((row) => row.cells[index].text).filter((text) => text !== ''))]
		},

		/**
		 * Keep or drop one value of a `table` column's head filter.
		 *
		 * @param {string} key The column key.
		 * @param {string} value The cell text.
		 */
		toggleTableFilter(key, value) {
			const current = this.tableFilters[key] || []
			this.tableFilters = { ...this.tableFilters, [key]: current.includes(value) ? current.filter((v) => v !== value) : [...current, value] }
		},

		/**
		 * Bring the highlighted row (`highlightFrom`) into view once it is drawn.
		 *
		 * @return {void}
		 */
		scrollToHighlighted() {
			if (this.highlightId === '') {
				return
			}
			this.$nextTick(() => {
				const row = this.$el?.querySelector?.('[data-highlighted="true"]')
				if (row && typeof row.scrollIntoView === 'function') {
					row.scrollIntoView({ block: 'nearest' })
				}
			})
		},

		/**
		 * Send the typed text to the endpoint: an empty box drops the filter.
		 *
		 * @return {void}
		 */
		applyTextFilter() {
			this.typedFilter = this.typedDraft.trim()
		},

		/**
		 * The accessible name of a column's head filter.
		 *
		 * @param {string} label The column label.
		 * @return {string}
		 */
		filterLabelOf(label) {
			return t('nextcloud-vue', 'Filter by {column}', { column: label })
		},

		/**
		 * The rows without those `content.hideWhen` (a local condition over the
		 * row) holds for: plumbing an app knows about and the endpoint does not,
		 * such as a service account among a case's grants. Applied to the rows
		 * read from an endpoint or from the page record.
		 *
		 * @param {Array<object>} records The rows read.
		 * @return {Array<object>} The rows to draw.
		 * @spec openspec/specs/record-list/spec.md#requirement-a-record-list-can-hide-rows-by-a-condition
		 */
		withoutHidden(records) {
			const hide = this.content?.hideWhen
			if (!hide || typeof hide !== 'object') {
				return records
			}
			return records.filter((record) => !evaluateVisibleWhenLocal(hide, scalarRow(record) || {}))
		},

		/**
		 * The rows of a read with `flattenPath` set: each entry of the list at
		 * that path on a record becomes a row, with the record at `@parent`.
		 * A record without the list adds no row. Without `flattenPath` the
		 * records are the rows.
		 *
		 * @param {Array<object>} records The records read.
		 * @return {Array<object>} The rows.
		 * @spec openspec/specs/record-list-table-shape/spec.md#requirement-a-record-list-table-takes-its-shape-from-the-rows
		 */
		flattenRows(records) {
			const path = this.content?.flattenPath
			if (typeof path !== 'string' || path === '') {
				return records
			}
			return records.flatMap((record) => {
				const list = readPath(record, path)
				return Array.isArray(list)
					? list.filter((entry) => entry && typeof entry === 'object').map((entry) => ({ ...entry, '@parent': record }))
					: []
			})
		},

		/**
		 * The row actions shown on one row: those whose `visibleWhen` (a
		 * condition over the row) holds. An `href` action is a template over
		 * the row and shows only when it fills to a web address or an
		 * instance path; a web address opens in a new tab.
		 *
		 * @param {object} row The row.
		 * @return {Array<{action: object, index: number, href: string, external: boolean}>} The visible actions, with their place in `rowActions`.
		 * @spec openspec/specs/record-list-row-rules/spec.md#requirement-a-row-action-can-depend-on-the-row
		 */
		rowActionsOf(row) {
			const shown = []
			this.rowActions.forEach((action, index) => {
				if (action.type === 'set-field') {
					return
				}
				if (action.visibleWhen && !evaluateVisibleWhenLocal(action.visibleWhen, row || {})) {
					return
				}
				if (typeof action.href !== 'string') {
					shown.push({ action, index, href: '', external: false })
					return
				}
				const href = this.fill(action.href, row).trim()
				const external = /^https?:\/\//i.test(href)
				if (external || (href.startsWith('/') && !href.startsWith('//'))) {
					shown.push({ action, index, href, external })
				}
			})
			return shown
		},

		/**
		 * A row's `links` line: the ids at `links.field`, each labelled from
		 * `links.labelSource` (`{ register, schema, template }`) once read, else
		 * `links.fallback`, and routed by `links.route` with `{value}` the id.
		 *
		 * @param {object} row The row.
		 * @return {Array<{id: string, label: string, to: (object|null)}>}
		 * @spec openspec/specs/record-widgets/spec.md#requirement-a-record-list-can-act-on-its-rows-and-link-onwards
		 */
		linksOf(row) {
			const spec = this.content?.links
			if (!spec || typeof spec !== 'object' || !spec.field) {
				return []
			}
			const list = readPath(row, spec.field)
			if (!Array.isArray(list)) {
				return []
			}
			const fallback = typeof spec.fallback === 'string' ? this.translate(spec.fallback) : ''
			return list.filter((id) => typeof id === 'string' && id !== '').map((id) => {
				let to = null
				if (spec.route && typeof spec.route === 'object' && spec.route.name && this.$router) {
					const params = {}
					for (const [key, value] of Object.entries(spec.route.params || {})) {
						params[key] = value === '{value}' ? id : value
					}
					to = { name: spec.route.name, params }
				}
				return { id, label: this.linkLabels[id] || fallback || id, to }
			})
		},

		/**
		 * `objectRows.refs` (`[{ field, register, schema, as }]`): read the
		 * record each row names in `field` and put it on the row as `as`, so a
		 * template reaches `{product.name}` for a line's `productRef`. Each
		 * record is read once, fifty at most; a record that cannot be read
		 * leaves the row without it.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/record-list/spec.md#requirement-object-rows-can-read-the-records-they-name
		 */
		async loadRowRefs() {
			const refs = (Array.isArray(this.content?.objectRows?.refs) ? this.content.objectRows.refs : [])
				.filter((ref) => ref && ref.field && ref.register && ref.schema && ref.as)
			if (refs.length === 0 || this.rows.length === 0) {
				return
			}
			const key = this.objectRowsKey
			const [{ default: axios }, { generateUrl }] = await Promise.all([import('@nextcloud/axios'), import('@nextcloud/router')])
			const found = {}
			await Promise.all(refs.map(async (ref) => {
				const ids = [...new Set(this.rows.map((row) => readPath(row, ref.field)).filter((id) => typeof id === 'string' && id !== ''))].slice(0, 50)
				found[ref.as] = {}
				await Promise.all(ids.map(async (id) => {
					try {
						const { data } = await axios.get(generateUrl('/apps/openregister/api/objects/{register}/{schema}/{id}', { register: ref.register, schema: ref.schema, id }))
						if (data && typeof data === 'object') {
							found[ref.as][id] = data
						}
					} catch {
						// The row stays without this record.
					}
				}))
			}))
			if (key !== this.objectRowsKey) {
				return
			}
			this.rows = this.rows.map((row) => {
				const extra = {}
				for (const ref of refs) {
					const record = found[ref.as]?.[readPath(row, ref.field)]
					if (record) {
						extra[ref.as] = record
					}
				}
				return Object.keys(extra).length > 0 ? { ...row, ...extra } : row
			})
		},

		/**
		 * Read the labels of the records the `links` lines name, ten at most.
		 * A record that cannot be read keeps the fallback; its link still opens.
		 *
		 * @return {Promise<void>}
		 */
		async loadLinkLabels() {
			const spec = this.content?.links?.labelSource
			if (!spec || !spec.register || !spec.schema || this.linkIdsKey === '') {
				return
			}
			const wanted = this.linkIdsKey.split('|').filter((id) => !this.linkLabels[id]).slice(0, 10)
			const [{ default: axios }, { generateUrl }] = await Promise.all([import('@nextcloud/axios'), import('@nextcloud/router')])
			await Promise.all(wanted.map(async (id) => {
				try {
					const { data } = await axios.get(generateUrl('/apps/openregister/api/objects/{register}/{schema}/{id}', { register: spec.register, schema: spec.schema, id }))
					const label = fillTemplate(this.translate(spec.template || '{title}'), data || {})
					if (label !== '') {
						this.linkLabels = { ...this.linkLabels, [id]: label }
					}
				} catch {
					// The link still opens; only its text stays the fallback.
				}
			}))
		},

		/**
		 * Fill `{field}` placeholders from a row. A text that is one placeholder
		 * keeps the value's type.
		 *
		 * @param {string} text The template.
		 * @param {object} row The row.
		 * @return {unknown} The filled value.
		 */
		fillRow(text, row) {
			if (typeof text !== 'string' || text === '') {
				return ''
			}
			const whole = text.match(/^\{([\w.@]+)\}$/)
			if (whole) {
				return readPath(row, whole[1]) ?? ''
			}
			return text.replace(/\{([\w.@]+)\}/g, (_m, field) => String(readPath(row, field) ?? ''))
		},

		/**
		 * Whether the page's record already holds the value a `set-field`
		 * action would write for this row.
		 *
		 * @param {object} action The action.
		 * @param {object} row The row.
		 * @return {boolean}
		 */
		setFieldDone(action, row) {
			const object = this.tokenCtx.object || {}
			const current = readPath(object, action.field)
			const value = this.fillRow(action.value, row)
			return Boolean(action.doneLabel) && value !== '' && current !== undefined && current !== null && String(current) === String(value)
		},

		/**
		 * Write one field of the page's record from a row with one PATCH, hand
		 * the saved record to the page, and read the list again.
		 *
		 * @spec openspec/specs/record-list/spec.md#requirement-a-row-can-set-a-field-of-the-page-record
		 * @param {object} action The `set-field` action.
		 * @param {object} row The row.
		 * @return {Promise<void>}
		 */
		async runSetField(action, row) {
			const context = this.tokenCtx
			if (this.settingField || !context.register || !context.schema || !context.objectId) {
				return
			}
			this.actionError = ''
			this.settingField = true
			try {
				const [{ default: axios }, { generateUrl }] = await Promise.all([import('@nextcloud/axios'), import('@nextcloud/router')])
				const url = generateUrl(`/apps/openregister/api/objects/${encodeURIComponent(context.register)}/${encodeURIComponent(context.schema)}/${encodeURIComponent(context.objectId)}`)
				const { data } = await axios.patch(url, { [action.field]: this.fillRow(action.value, row) })
				const setObject = unwrap(this.cnObjectContext)?.setObject
				if (typeof setObject === 'function' && data && typeof data === 'object') {
					setObject(data)
				}
				if (typeof this.epRefetch === 'function' && this.endpointActive) {
					await this.epRefetch(true)
					if (typeof this.footnoteRefetch === 'function' && this.footnoteFromAnswer) {
						await this.footnoteRefetch(false)
					}
				} else {
					await this.fetchRows()
				}
			} catch (error) {
				const said = error?.response?.data?.error ?? error?.response?.data?.message
				this.actionError = typeof said === 'string' && said !== ''
					? said
					: (action.errorText ? this.translate(action.errorText) : t('nextcloud-vue', 'This did not work. Try again.'))
			} finally {
				this.settingField = false
			}
		},

		/**
		 * Run one of `rowActions` for a row: an `endpoint` is called with the
		 * row's `{field}` tokens and the page's `@objectId` filled in, then the
		 * list reads again; a refusal shows the server's sentence. Any other
		 * entry is a page action, dispatched as `rowAction` is; an
		 * `open-modal` entry's dialog also gets the row as `object` and its id
		 * as `objectId`, unless the entry's props name them.
		 *
		 * @param {object} action The entry.
		 * @param {object} row The row.
		 * @return {Promise<void>}
		 * @spec openspec/specs/record-widgets/spec.md#requirement-a-record-list-can-act-on-its-rows-and-link-onwards
		 */
		async runRowActionEntry(action, row) {
			this.actionError = ''
			if (action.type === 'open-form') {
				this.openRowForm(action, row)
				return
			}
			if (typeof action.endpoint !== 'string' || action.endpoint === '') {
				const { label, ...declared } = action
				const type = declared.type || 'handler'
				let wrapped = declared
				if (type === 'handler') {
					wrapped = { ...declared, args: [...(declared.args || []), row] }
				} else if (type === 'open-modal') {
					wrapped = { ...declared, props: { ...this.rowModalProps(row), ...resolveDeepTokens(declared.props || {}, this.tokenCtx), row } }
				}
				if (typeof this.cnDispatchAction === 'function') {
					this.cnDispatchAction(wrapped)
					return
				}
				dispatchAction(wrapped, { router: this.$router || null, row, tokenCtx: this.rowTokenCtx(row) })
				return
			}
			const [{ default: axios }, { generateUrl }] = await Promise.all([import('@nextcloud/axios'), import('@nextcloud/router')])
			const path = interpolateUrlTokens(action.endpoint, this.tokenCtx).replace(/\{([\w.@]+)\}/g, (_match, field) => encodeURIComponent(String(readPath(row, field) ?? '')))
			const method = typeof action.method === 'string' ? action.method.toLowerCase() : 'post'
			try {
				await axios.request({ method, url: generateUrl(path) })
				await this.reloadAfterRowWrite()
			} catch (error) {
				const said = error?.response?.data?.error ?? error?.response?.data?.message
				this.actionError = typeof said === 'string' && said !== ''
					? said
					: (action.errorText ? this.translate(action.errorText) : t('nextcloud-vue', 'This did not work. Try again.'))
			}
		},

		/**
		 * Open the form of an `open-form` row action for one row: its fields
		 * are the action's `formProperties`, its values the action's `props`
		 * with `@row.<field>` filled from the row.
		 *
		 * @param {object} action The `open-form` action, with `endpoint` and `formProperties`.
		 * @param {object} row The row.
		 * @spec openspec/changes/record-list-row-open-form/specs/record-widgets/spec.md#requirement-a-record-list-row-action-can-open-a-form-for-its-row
		 */
		openRowForm(action, row) {
			const properties = action.formProperties && typeof action.formProperties === 'object' && !Array.isArray(action.formProperties) ? action.formProperties : {}
			const props = action.props && typeof action.props === 'object' && !Array.isArray(action.props) ? action.props : {}
			this.rowForm = {
				action,
				row,
				schema: { type: 'object', properties },
				initial: fillRowTokens(props, row),
				title: action.formTitle ? this.translate(action.formTitle) : (action.label ? this.translate(action.label) : ''),
				confirmLabel: action.formConfirmLabel ? this.translate(action.formConfirmLabel) : '',
			}
		},

		/**
		 * Save the row form to the action's endpoint (`endpoint.url` with
		 * `endpoint.method`, POST by default; a plain string is the URL), with
		 * `@row.<field>` and the page's tokens filled in. On success the list
		 * reads again and the form closes; a failure keeps it open with the
		 * server's sentence.
		 *
		 * @param {object} formData The form's values.
		 * @return {Promise<void>}
		 * @spec openspec/changes/record-list-row-open-form/specs/record-widgets/spec.md#requirement-a-record-list-row-action-can-open-a-form-for-its-row
		 */
		async onRowFormConfirm(formData) {
			const form = this.rowForm
			if (!form) {
				return
			}
			const dialog = this.$refs.rowFormDialog
			const endpoint = typeof form.action.endpoint === 'string' ? { url: form.action.endpoint } : (form.action.endpoint || {})
			const keys = Object.keys(form.schema.properties)
			const body = Object.fromEntries(keys.filter((key) => formData && key in formData).map((key) => [key, formData[key]]))
			try {
				const [{ default: axios }, router] = await Promise.all([import('@nextcloud/axios'), import('@nextcloud/router')])
				const path = interpolateUrlTokens(String(fillRowTokens(String(endpoint.url || ''), form.row, { encode: true })), this.rowTokenCtx(form.row))
				const method = typeof endpoint.method === 'string' && endpoint.method !== '' ? endpoint.method.toLowerCase() : 'post'
				await axios.request({ method, url: /^https?:\/\//i.test(path) ? path : router.generateUrl(path), data: body })
				if (dialog && typeof dialog.setResult === 'function') {
					dialog.setResult({ success: true })
				}
				this.rowForm = null
				await this.reloadAfterRowWrite()
			} catch (error) {
				const said = error?.response?.data?.error ?? error?.response?.data?.message
				const text = typeof said === 'string' && said !== ''
					? said
					: (form.action.errorText ? this.translate(form.action.errorText) : t('nextcloud-vue', 'This did not work. Try again.'))
				if (dialog && typeof dialog.setResult === 'function') {
					dialog.setResult({ error: text })
				}
			}
		},

		/**
		 * Show a row write: an endpoint source reads again past its cache; rows
		 * taken from the page's record (`objectRows`) announce `cn:page:refresh`,
		 * so the page reads its record again and the rows follow it; other rows
		 * are read again.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/changes/record-list-row-save-refreshes-page/specs/record-widgets/spec.md#requirement-a-row-save-on-rows-from-the-page-record-refreshes-the-page
		 */
		async reloadAfterRowWrite() {
			if (typeof this.epRefetch === 'function' && this.endpointActive) {
				await this.epRefetch(true)
				return
			}
			if (this.objectRowsActive) {
				emit(PAGE_REFRESH_CHANNEL, {})
				return
			}
			await this.fetchRows()
		},

		/**
		 * Close the row form without saving.
		 */
		closeRowForm() {
			this.rowForm = null
		},

		/**
		 * The row's extra badges (`badges`): a coloured badge from a field
		 * (`{ field, labels?, colorMap?, variant?, hideValues?, look? }`, the
		 * value shown unless `hideValues` lists it; `look: "text"` draws its
		 * words in its tone without a ground) and an age badge
		 * (`{ kind: "stale", field, afterDays, label?, variant? }`, shown when the
		 * date field is older than `afterDays` whole days; `{days}` in the
		 * label is the age).
		 *
		 * @param {object} row The row.
		 * @return {Array<{key: string, kind: string, label: string, variant: string, look?: string}>} The badges that apply.
		 * @spec openspec/specs/record-list-badges/spec.md#requirement-a-record-list-row-can-carry-badges
		 * @spec openspec/specs/record-list/spec.md
		 */
		badgesOf(row) {
			const declared = Array.isArray(this.content?.badges) ? this.content.badges : []
			const out = []
			declared.forEach((badge, index) => {
				if (!badge || typeof badge !== 'object' || !badge.field) {
					return
				}
				if (badge.kind === 'count') {
					const made = this.countBadgeOf(row, badge, index)
					if (made) {
						out.push(made)
					}
					return
				}
				if (badge.kind === 'stale') {
					const days = ageInDays(readPath(row, badge.field))
					const after = Number(badge.afterDays)
					if (days === null || !Number.isFinite(after) || days <= after) {
						return
					}
					const template = this.translate(badge.label || 'Stale')
					out.push({
						key: `stale-${index}`,
						kind: 'stale',
						label: template.replace(/\{days\}/g, String(days)),
						variant: isBadgeVariant(badge.variant) ? badge.variant : 'warning',
					})
					return
				}
				const made = this.pillOf(row, badge)
				if (made) {
					out.push({ key: `field-${index}`, kind: 'field', ...made, look: badge.look === 'text' ? 'text' : '' })
				}
			})
			return out
		},

		/**
		 * The row's meta line. A string is one template, and one empty token
		 * empties it. `{ parts: ["{identifier}", "{caseTypeName}", "{handler}"],
		 * separator? }` fills each part on its own, drops the empty ones and
		 * joins the rest (default " · "), so a row without a handler still
		 * reads "2026-0082 · Woo-verzoek". `{ cases: [{ when, text }], text? }`
		 * writes the text of the first case whose `when` (a local condition over
		 * the row) holds, else its own `text` ("via het zaaktype", "gedeeld door
		 * {sharedBy.displayName}").
		 *
		 * @param {object} row The row.
		 * @return {string} The meta line, '' when nothing fills.
		 * @spec openspec/specs/record-list/spec.md#requirement-a-meta-line-can-depend-on-the-row
		 * @spec openspec/specs/record-list-meta-parts/spec.md#requirement-a-meta-line-of-parts-skips-the-empty-ones
		 */
		metaOf(row) {
			const meta = this.content?.meta
			if (meta && typeof meta === 'object' && Array.isArray(meta.cases)) {
				const found = meta.cases.find((entry) => entry && typeof entry === 'object' && entry.when && evaluateVisibleWhenLocal(entry.when, row || {}))
				return this.fill((found || meta).text, row)
			}
			if (!meta || typeof meta !== 'object' || !Array.isArray(meta.parts)) {
				return this.fill(meta, row)
			}
			const separator = typeof meta.separator === 'string' ? meta.separator : ' · '
			return meta.parts
				.map((part) => this.fill(part, row))
				.filter((text) => text !== '')
				.join(separator)
		},

		/**
		 * The row's pill: `{ field, labels?, colorMap?, colorField?, variant?, variantWhen?, hideValues? }`.
		 * `variantWhen` (`[{ when, variant }]`, the first whose condition holds for the row) wins over `colorMap`.
		 * `colorField` reads the tone from the row (a colour name such as a
		 * status type's `colour`: purple, teal, blue ...) where `colorMap`
		 * names none (DqMijnWerk "In behandeling" in the status's purple).
		 *
		 * @param {object} row The row.
		 * @param {object} [config] A pill config; the widget's `pill` by default.
		 * @return {{label: string, variant: string}|null} The pill, or null.
		 * @spec openspec/specs/record-list/spec.md#requirement-a-record-list-row-pill-can-read-a-state-from-several-fields
		 */
		pillOf(row, config) {
			return fieldPill(row, config || this.content?.pill, {
				translate: (text) => this.translate(text),
				fill: (template, values) => this.fill(template, values),
			})
		},

		/**
		 * The feed icon: an icon name, or `{ field, map, default }`.
		 *
		 * @param {object} row The row.
		 * @return {string} The MDI icon name.
		 */
		iconOf(row) {
			const icon = this.content?.icon
			if (typeof icon === 'string' && icon !== '') {
				return icon
			}
			if (icon && typeof icon === 'object') {
				const raw = icon.field ? readPath(row, icon.field) : undefined
				const map = icon.map && typeof icon.map === 'object' ? icon.map : {}
				if (raw !== null && raw !== undefined && map[String(raw)]) {
					return map[String(raw)]
				}
				if (typeof icon.default === 'string' && icon.default !== '') {
					return icon.default
				}
			}
			return 'CircleSmall'
		},

		/**
		 * Tell the card around this list what its header shows.
		 *
		 * @spec openspec/specs/record-list/spec.md
		 */
		emitHeader() {
			const header = { link: this.headerLink, note: this.headerNote }
			if (this.headerPill && !this.error) {
				header.pill = this.headerPill
			}
			// `headerSubtitle`: the counts as the muted line under the card title.
			const subtitle = this.content?.headerSubtitle
			if (typeof subtitle === 'string' && subtitle !== '' && !this.error) {
				header.subtitle = this.withTotal(subtitle)
			}
			// `headerCount: true`: the card draws the total as a chip after its title.
			if (this.content?.headerCount === true && !this.error) {
				header.count = this.total
			}
			/**
			 * @event header Emitted after every read with the card header's parts.
			 * @type {{link: (object|null), note: string, count: (number|undefined), subtitle: (string|undefined)}} The header link (resolved, with `{total}` filled), the note, with `headerCount` the total, and with `headerSubtitle` the line under the title.
			 */
			this.$emit('header', header)
		},

		/**
		 * The rank list of a sort (`{ field, rank: ["urgent", "high", "normal", "low"], then? }`),
		 * or null when the sort has none or the list's own filter already fixes the field.
		 *
		 * @param {object|null} sort The effective sort.
		 * @return {Array<string>|null} The values in rank order.
		 * @spec openspec/specs/enum-rank-sort/spec.md#requirement-a-record-list-can-sort-by-the-rank-of-an-enum-value
		 */
		rankOf(sort) {
			if (!sort || typeof sort !== 'object' || !sort.field || !Array.isArray(sort.rank)) {
				return null
			}
			const rank = sort.rank.filter((value) => typeof value === 'string' && value !== '')
			if (rank.length === 0 || Object.hasOwn(this.resolvedFilter || {}, sort.field)) {
				return null
			}
			return rank
		},

		/**
		 * Read a list in the rank of an enum field. The list endpoint orders a
		 * text field alphabetically ("high", "low", "normal", "urgent"), so the
		 * rows are read one rank at a time, best first, each with the rest of the
		 * sort (`then`) inside it, until the page is full; the rows with a value
		 * outside the rank (or none) follow. The result is exact, not a client-side
		 * sort of a partial page. It costs one request for the total, one per rank
		 * value read and one for the remainder.
		 *
		 * @param {(params: object) => Promise<object>} get Reads the list with the given params.
		 * @param {object} base The params without any order.
		 * @param {{field: string, then?: {field: string, dir?: string}}} sort The sort.
		 * @param {Array<string>} rank The values in rank order.
		 * @return {Promise<{rows: Array<object>, total: number}>} The page and the total.
		 * @spec openspec/specs/enum-rank-sort/spec.md#requirement-a-record-list-can-sort-by-the-rank-of-an-enum-value
		 */
		async fetchRanked(get, base, sort, rank) {
			const order = {}
			if (sort.then && typeof sort.then === 'object' && sort.then.field) {
				order[`_order[${sort.then.field}]`] = sort.then.dir === 'desc' ? 'desc' : 'asc'
			}
			const read = async (extra) => {
				const response = await get({ ...base, ...order, ...extra })
				const data = response && response.data ? response.data : {}
				return { results: Array.isArray(data.results) ? data.results : [], total: data.total }
			}
			const head = await read({ _limit: 1 })
			const rows = []
			const seen = new Set()
			const idOf = (row) => (row && (row.id || row['@self']?.id)) || null
			const take = (list) => {
				for (const row of list) {
					const id = idOf(row)
					if (id !== null && seen.has(id)) {
						continue
					}
					if (id !== null) {
						seen.add(id)
					}
					if (rows.length < this.limit) {
						rows.push(row)
					}
				}
			}
			for (const value of rank) {
				if (rows.length >= this.limit) {
					break
				}
				take((await read({ [sort.field]: value, _limit: this.limit - rows.length })).results)
			}
			if (rows.length < this.limit) {
				take((await read({ _limit: this.limit + rows.length })).results)
			}
			return { rows, total: typeof head.total === 'number' ? head.total : rows.length }
		},

		/**
		 * Copy the endpoint read into the list: its payload must be an array of
		 * rows (anything else is an empty list), and a failed read is an error.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-record-list-and-a-card-grid-can-read-an-endpoint
		 */
		takeEndpointRows() {
			this.rows = this.withoutHidden(this.flattenRows(Array.isArray(this.epData) ? this.epData : []))
			this.total = this.rows.length
			this.loading = this.epLoading === true
			this.error = Boolean(this.epError)
			this.lenses = {}
			if (!this.loading) {
				this.emitHeader()
			}
		},

		/**
		 * Fetch the list. Sends nothing while a required token is unresolved
		 * or the source is incomplete.
		 *
		 * @return {Promise<void>}
		 */
		async fetchRows() {
			const c = this.content || {}
			if (this.absent) {
				this.rows = []
				this.total = 0
				this.error = false
				return
			}
			if (this.endpointActive) {
				this.takeEndpointRows()
				return
			}
			if (this.objectRowsActive) {
				this.rows = this.withoutHidden(this.flattenRows(this.objectRowsList.map((row, index) => (row.id === undefined ? { id: `row-${index}`, ...row } : row))))
				this.total = this.rows.length
				this.loading = false
				this.error = false
				this.lenses = {}
				this.emitHeader()
				this.loadRowRefs()
				return
			}
			if (!c.register || !c.schema || this.waiting) {
				this.rows = []
				this.total = 0
				this.error = false
				this.emitHeader()
				return
			}
			this.loading = true
			this.error = false
			const run = this.fetchRun = (this.fetchRun || 0) + 1
			try {
				const [{ default: axios }, { generateUrl }] = await Promise.all([
					import('@nextcloud/axios'),
					import('@nextcloud/router'),
				])
				const url = generateUrl('/apps/openregister/api/objects/{register}/{schema}', { register: c.register, schema: c.schema })
				const sort = this.effectiveSort
				const params = { _limit: this.limit }
				if (this.offset > 0) {
					params._offset = this.offset
				}
				// A rank sort (`sort.rank`) cannot be one `_order`: the list endpoint
				// orders a text field alphabetically. It is read group by group below.
				const rank = this.rankOf(sort)
				if (!rank && sort && typeof sort === 'object' && sort.field) {
					params[`_order[${sort.field}]`] = sort.dir === 'desc' ? 'desc' : 'asc'
				}
				if (Array.isArray(c.extend)) {
					const extend = c.extend.filter((e) => typeof e === 'string' && e !== '')
					if (extend.length > 0) {
						params._extend = extend
					}
				}
				for (const [key, value] of Object.entries(this.resolvedFilter)) {
					if (value && typeof value === 'object' && !Array.isArray(value)) {
						for (const [op, operand] of Object.entries(value)) {
							params[`${key}[${op}]`] = operand
						}
					} else if (value !== '' && value !== null && value !== undefined) {
						params[key] = value
					}
				}
				if (rank) {
					// Several requests: a fetch started later (the sort changed
					// meanwhile) must not be overwritten by this one.
					const ranked = await this.fetchRanked((query) => axios.get(url, { params: query }), params, sort, rank)
					if (run !== this.fetchRun) {
						return
					}
					this.rows = this.flattenRows(ranked.rows)
					this.total = this.content?.flattenPath ? this.rows.length : ranked.total
					return
				}
				const response = await axios.get(url, { params })
				const data = response && response.data ? response.data : {}
				this.rows = this.flattenRows(Array.isArray(data.results) ? data.results : [])
				this.total = typeof data.total === 'number' && !this.content?.flattenPath ? data.total : this.rows.length
				this.lenses = readLensReports(data)
			} catch (e) {
				// eslint-disable-next-line no-console
				console.warn('[CnRecordListWidget] failed to load objects:', e)
				this.lenses = {}
				this.rows = []
				this.total = 0
				this.error = true
			} finally {
				this.loading = false
				this.emitHeader()
			}
		},
	},
}
</script>

<style scoped>
.cn-record-list__row-actions-inline {
	display: inline-flex;
	flex-wrap: wrap;
	gap: 8px;
}

.cn-record-list__checklist-bar {
	height: 8px;
	margin-block-end: 16px;
	border-radius: 4px;
	background: var(--color-background-dark);
	overflow: hidden;
}

.cn-record-list__checklist-fill {
	display: block;
	height: 100%;
	border-radius: 4px;
	background: var(--color-primary-element);
}

.cn-record-list__checklist {
	display: grid;
	grid-template-columns: repeat(var(--cn-record-list-columns, 3), minmax(0, 1fr));
	gap: 8px 16px;
	margin: 0;
	padding: 0;
	list-style: none;
}

.cn-record-list__check {
	display: flex;
	align-items: center;
	gap: 8px;
	min-height: 28px;
}

.cn-record-list__check--done {
	color: var(--color-text-maxcontrast);
}

.cn-record-list__check-body {
	display: flex;
	flex: 1 1 auto;
	flex-direction: column;
	min-width: 0;
}

.cn-record-list__check-meta {
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-record-list__check--meta-end .cn-record-list__check-body {
	flex-direction: row;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
}

.cn-record-list__check--meta-end .cn-record-list__check-meta {
	text-align: end;
}

/* The next step spans the row on the primary-light ground (DqTenant Inrichten). */
.cn-record-list__check--next {
	grid-column: 1 / -1;
	padding: 10px 12px;
	border-radius: 8px;
	background: var(--color-primary-element-light);
	color: var(--color-main-text);
}

.cn-record-list__check--next .cn-record-list__check-title {
	font-weight: 600;
}

.cn-record-list__check-next-pill {
	margin-inline-start: 8px;
	vertical-align: middle;
}

.cn-record-list__check-next-action {
	flex: none;
	min-height: 34px;
}

.cn-record-list__footer--actions {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}

.cn-record-list__check-mark {
	display: inline-flex;
	flex: none;
	align-items: center;
	justify-content: center;
	width: 20px;
	height: 20px;
	border: 2px solid var(--color-border-maxcontrast);
	border-radius: 50%;
}

.cn-record-list__check--done .cn-record-list__check-mark {
	border-color: transparent;
	background: var(--color-success-hover, var(--color-background-dark));
	color: var(--color-success-text, var(--color-success));
}

@media (max-width: 640px) {
	.cn-record-list__checklist {
		grid-template-columns: minmax(0, 1fr);
	}
}

.cn-record-list__set-field-done {
	display: inline-flex;
	align-items: center;
	gap: 4px;
	color: var(--color-success-text, var(--color-success));
	font-weight: bold;
}

.cn-record-list__list {
	list-style: none;
	margin: 0;
	padding: 0;
}

.cn-record-list__group-heading {
	margin: 6px 0 0;
	font-size: 15px;
	font-weight: 700;
	line-height: 1.4;
}

.cn-record-list__intro-heading {
	margin: 0 0 6px;
}

.cn-record-list--group-cards .cn-record-list__group-heading {
	margin: 8px 0 6px;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
	letter-spacing: .06em;
	line-height: 1.3;
	text-transform: uppercase;
}

/* `stickyGroupHeadings`: a group's heading stays at the top of the scroll
   area while its rows pass under it (PqMobiel's My work on a phone).
   @spec openspec/specs/record-list/spec.md#requirement-a-grouped-record-list-can-keep-its-group-heading-in-view */
.cn-record-list--sticky-headings .cn-record-list__group-heading {
	position: sticky;
	z-index: 1;
	top: 0;
	padding: 4px 0;
	background-color: var(--color-main-background);
}

.cn-record-list--group-cards .cn-record-list__group-heading--error {
	color: var(--color-error-text, var(--color-error));
}

.cn-record-list--group-cards .cn-record-list__group-heading--warning {
	color: var(--color-warning-text, var(--color-warning));
}

.cn-record-list--group-cards .cn-record-list__group-heading--success {
	color: var(--color-success-text, var(--color-success));
}

.cn-record-list--group-cards .cn-record-list__group-heading--primary {
	color: var(--color-primary-element);
}

.cn-record-list--group-cards .cn-record-list__list {
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large, 12px);
	background: var(--color-main-background);
	overflow: hidden;
}

/* A row inside a group card keeps the card's inset (PqMobile: 12px 14px), so
   its title and due date do not sit against the card's border. */
.cn-record-list--group-cards .cn-record-list__row {
	padding-inline: 14px;
}

.cn-record-list--group-cards .cn-record-list__item + .cn-record-list__item {
	border-top: 1px solid var(--color-border);
}

.cn-record-list__group-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	margin-top: 6px;
}

.cn-record-list__group-head .cn-record-list__group-heading {
	margin: 0;
}

.cn-record-list__action--tonal.button-vue {
	min-height: 34px;
	height: 34px;
	padding: 0 12px;
	border: 0;
	border-radius: 17px;
	background-color: var(--color-primary-element-light);
	color: var(--color-primary-element-light-text);
	font-size: 13px;
	font-weight: 600;
}

.cn-record-list__action--tonal.button-vue:hover:not(:disabled) {
	background-color: var(--color-primary-element-light-hover);
}

.cn-record-list__footer {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 6px;
	margin-top: 10px;
}

.cn-record-list__footer--wide {
	align-items: stretch;
}

/* `footerAction.layout: "row"`: the note and the action share one ruled row,
   the action at its end (DqZaak Zaakplan "Doelen ... Doel toevoegen"). */
.cn-record-list__footer--row {
	flex-direction: row;
	flex-wrap: wrap;
	justify-content: space-between;
	align-items: center;
	gap: 8px;
	padding-top: 10px;
	border-top: 1px solid var(--color-border);
}

.cn-record-list__footer--row .cn-record-list__footer-note {
	margin: 0;
	font-size: 14px;
}

.cn-record-list__footer-lead {
	color: var(--color-main-text);
}

.cn-record-list__footer-note {
	margin: 0 0 6px;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-record-list__footer-reason {
	font-size: 13px;
	color: var(--color-text-maxcontrast);
}

.cn-record-list__empty,
.cn-record-list__error {
	color: var(--color-text-maxcontrast);
	margin: 0;
}

.cn-record-list__notice {
	display: flex;
	gap: 10px;
	align-items: flex-start;
	padding: 12px 14px;
	border-radius: var(--border-radius-large, 10px);
	background: var(--color-primary-element-light, var(--color-background-dark));
	color: var(--color-main-text);
}

.cn-record-list__notice--warning {
	background: var(--color-warning-light, rgba(255, 196, 0, 0.12));
	color: var(--color-warning-text, var(--color-main-text));
}

.cn-record-list__notice--error {
	background: var(--color-error-light, rgba(219, 0, 0, 0.08));
	color: var(--color-error-text, var(--color-main-text));
}

.cn-record-list__notice--footnote {
	margin-top: 12px;
}

.cn-record-list__notice--compact {
	font-size: 13px;
	line-height: 1.4;
}

.cn-record-list__notice-icon {
	flex: 0 0 auto;
	margin-top: 1px;
}

.cn-record-list__notice-text {
	margin: 0;
	line-height: 1.5;
}

.cn-record-list__notice-lead {
	display: block;
}

.cn-record-list__loading {
	display: flex;
	justify-content: center;
	padding: 8px 0;
}

/* rows */
.cn-record-list--rows .cn-record-list__item + .cn-record-list__item,
.cn-record-list--rule-above .cn-record-list__item:first-child {
	border-top: 1px solid var(--color-border);
}

.cn-record-list__pill-start {
	display: flex;
	flex: none;
}

.cn-record-list__bar {
	background: var(--color-border);
	border-radius: 3px;
	display: block;
	height: 6px;
	margin: -6px 0 12px;
	overflow: hidden;
}

.cn-record-list__row .cn-record-list__main.cn-record-list__main--before-middle {
	flex: 0 0 var(--cn-record-list-middle-title-width, 110px) !important;
	min-width: 0;
}

.cn-record-list__middle {
	display: flex;
	flex: 1 1 auto;
	flex-direction: column;
	gap: 4px;
	min-width: 0;
}

.cn-record-list__bar--middle {
	border-radius: 4px;
	height: 14px;
	margin: 0;
}

.cn-record-list__row .cn-record-list__middle + .cn-record-list__aside {
	flex: 0 0 var(--cn-record-list-middle-figure-width, 120px) !important;
	justify-content: flex-end;
}

.cn-record-list__bar-fill {
	background: var(--color-primary-element);
	display: block;
	height: 100%;
}

.cn-record-list__bar--over .cn-record-list__bar-fill {
	background: var(--color-element-error, var(--color-error));
}

.cn-record-list__row {
	align-items: center;
	color: var(--color-main-text);
	display: flex;
	gap: 16px;
	padding: 12px 0;
	text-decoration: none;
}

.cn-record-list__row--link:hover .cn-record-list__title,
.cn-record-list__row--link:focus-visible .cn-record-list__title {
	text-decoration: underline;
}

/* `selects`: a row is a button that chooses its record for the cards beside the list. */
button.cn-record-list__row {
	background: none;
	border: 0;
	border-radius: var(--border-radius-element, 8px);
	cursor: pointer;
	font: inherit;
	margin: 0;
	min-height: 0;
	padding-inline: 8px;
	text-align: start;
	width: 100%;
}

button.cn-record-list__row:hover,
.cn-record-list__row--highlighted,
.cn-record-list__row--chosen {
	background: var(--color-background-hover);
}

.cn-record-list__dot {
	flex: 0 0 14px;
	width: 14px;
	height: 14px;
	border-radius: 50%;
}

/* `dot.size: 10`: the small list marker, level with the first text line. */
.cn-record-list__dot.cn-record-list__dot--small {
	flex-basis: 10px;
	align-self: flex-start;
	width: 10px;
	height: 10px;
	margin-top: 6px;
}

.cn-record-list__flag {
	color: var(--color-text-maxcontrast);
	font-size: 14px;
	white-space: nowrap;
}

/* `avatar.size: 32`: the smaller circle, 12px from the title where the row
   keeps 16px between its other parts (DqZaakBesluiten Adviezen). */
.cn-record-list__list--avatar-small .cn-record-list__avatar {
	width: 32px;
	height: 32px;
	margin-inline-end: -4px;
}

/* `avatar.size: 40`: a record card's person chip, 40px with the initials
   16px bold, 12px from the name (DqOrganisatie, PqOrganisatie "Hoofdcontact"). */
.cn-record-list__list--avatar-person .cn-record-list__avatar {
	width: 40px;
	height: 40px;
	font-size: 16px;
	margin-inline-end: -4px;
}

/* Without a tone (`avatar.tone`) the initials sit on the hover ground in the
   boards' soft ink (DqZaakBesluiten Adviezen "JZ"). */
.cn-record-list__avatar:not([class*='cn-status-badge--']) {
	background: var(--color-background-hover);
	color: var(--cn-board-text-soft, var(--color-main-text));
}

.cn-record-list__avatar {
	align-items: center;
	border-radius: 50%;
	display: flex;
	flex: none;
	font-size: 12px;
	font-weight: 700;
	height: 36px;
	justify-content: center;
	width: 36px;
}

.cn-record-list__main {
	display: flex;
	flex: 1 1 auto;
	flex-direction: column;
	gap: 2px;
	min-width: 0;
}

.cn-record-list__title {
	font-size: 15px;
	font-weight: 700;
}

.cn-record-list--compact .cn-record-list__row {
	box-sizing: border-box;
	min-height: 56px;
	padding: 10px 0;
}

.cn-record-list--compact .cn-record-list__title {
	font-weight: 500;
}

/* `density: "stacked"`: the rows stand 10px apart with no rule and no row
   padding, a short side list (DqDagAfsluiten "Morgen eerst"). */
.cn-record-list--stacked .cn-record-list__list {
	display: flex;
	flex-direction: column;
	gap: 10px;
}

.cn-record-list--stacked .cn-record-list__row {
	min-height: 0;
	padding: 0;
}

.cn-record-list--stacked .cn-record-list__item + .cn-record-list__item {
	border-top: 0;
}

.cn-record-list__meta {
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

/* `metaBeside: true`: the meta line on the title's line, a one-line summary
   (DqTermijnen "Totale dwangsom in 2026: ... 1 betaling, geen betwist"). */
.cn-record-list--meta-beside .cn-record-list__main {
	flex-direction: row;
	flex-wrap: wrap;
	align-items: baseline;
	gap: 6px 14px;
}

.cn-record-list--meta-beside .cn-record-list__meta {
	font-size: 14px;
}

.cn-record-list__aside {
	align-items: center;
	display: flex;
	flex: none;
	gap: 16px;
}

.cn-record-list__leading {
	flex: 0 0 52px;
	color: var(--color-text-maxcontrast);
	font-size: 14px;
	font-weight: 600;
	font-variant-numeric: tabular-nums;
}

.cn-record-list__second-leading {
	flex: 0 0 100px;
	color: var(--color-main-text);
	font-size: 14px;
	font-weight: 600;
	font-variant-numeric: tabular-nums;
}

/* With a second column, the first holds a short number (the lesson hour). */
.cn-record-list__item--lead-pair .cn-record-list__leading {
	flex: 0 0 22px;
}

/* bandWhen: the row on a tinted band, without its rule. */
.cn-record-list--rows .cn-record-list__item.cn-record-list__item--band {
	background: var(--color-primary-element-light);
	border-radius: var(--border-radius-large, 8px);
	border-top-color: transparent;
	margin: 0 -12px;
	padding: 0 12px;
}

.cn-record-list__trailing {
	font-size: 14px;
	white-space: nowrap;
}

.cn-record-list__due {
	font-size: 14px;
	white-space: nowrap;
}

.cn-record-list__due--danger {
	color: var(--color-text-error, var(--color-error-text));
	font-weight: 600;
}

.cn-record-list__table {
	width: 100%;
	border-collapse: collapse;
	font-size: 14px;
}

.cn-record-list__table th {
	padding: 6px 0;
	border-bottom: 1px solid var(--color-border);
	color: var(--color-text-maxcontrast);
	font-weight: 600;
	text-align: start;
}

.cn-record-list__table td {
	padding: 8px 0;
	border-bottom: 1px solid var(--color-border);
}

/* A narrow side card's table wraps its words, as DqTeamwachtrij draws
   "Melding openbare / ruimte": a host column can hand it a no-wrap rule, and
   one long case type then pushed the last column out of the card. */
.cn-record-list__table th,
.cn-record-list__table td {
	white-space: normal;
}

/* dossiq#5309: one long word in the first column (a case type such as
   "Omgevingsvergunningaanvraag...") set the column's minimum width and pushed
   the number columns out of a narrow card. The text column may break inside
   a word; a count never breaks. */
.cn-record-list__table td:not(.cn-record-list__cell--end):not(.cn-record-list__cell--actions),
.cn-record-list__table th:not(.cn-record-list__cell--end):not(.cn-record-list__cell--actions) {
	overflow-wrap: anywhere;
}

.cn-record-list__table .cn-record-list__cell--end {
	white-space: nowrap;
}

.cn-record-list__cell-sub {
	display: block;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-record-list__table .cn-record-list__cell--actions {
	width: 1%;
	padding-inline-start: 12px;
	text-align: end;
	white-space: nowrap;
}

.cn-record-list__sort {
	display: inline-flex;
	gap: 4px;
	align-items: center;
	min-height: 0;
	margin: 0;
	padding: 0;
	border: none;
	background: none;
	color: inherit;
	font: inherit;
	cursor: pointer;
}

.cn-record-list__sort:focus-visible {
	outline: 2px solid var(--color-primary-element);
	outline-offset: 2px;
}

.cn-record-list__sort-mark {
	color: var(--color-text-maxcontrast);
}

.cn-record-list__head {
	display: inline-flex;
	gap: 4px;
	align-items: center;
}

/* The funnel is a 22px control, as the boards draw it beside a head, not
   NcActions' 34px trigger that made the head row 54px. */
.cn-record-list__head-filter :deep(.button-vue) {
	--button-size: 22px;
	width: 22px;
	min-width: 22px;
	height: 22px;
	min-height: 22px;
}

.cn-record-list__table .cn-record-list__cell--end {
	padding-inline-start: 12px;
	text-align: end;
	font-variant-numeric: tabular-nums;
}

.cn-record-list__table .cn-record-list__cell--alert {
	color: var(--color-text-error, var(--color-error-text));
	font-weight: 700;
}

.cn-record-list__text-filter {
	display: flex;
	gap: 8px;
	align-items: center;
	margin: 0 0 8px;
}

.cn-record-list__text-filter-input {
	flex: 1 1 auto;
	min-width: 0;
	margin: 0;
}

.cn-record-list__intro {
	margin: 0 0 8px;
	color: var(--color-text-maxcontrast);
}

.cn-record-list__footnote {
	margin: 8px 0 0;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-record-list__footnote + .cn-record-list__footnote {
	margin-top: 12px;
}

.cn-record-list__due--soon {
	color: var(--color-text-warning, var(--color-warning-text));
	font-weight: 600;
}

.cn-record-list__due--empty {
	color: var(--color-text-maxcontrast);
}

.cn-record-list__row--action {
	flex-wrap: wrap;
	gap: 8px 16px;
	padding: 14px 0;
}

.cn-record-list__row--action .cn-record-list__main {
	flex: 1 1 280px;
	gap: 3px;
}

/* dossiq#5297: a row that ends in an action takes the row hover like a
   chosen row, and its title link covers the whole row, with the action
   button stacked above it so it stays its own target. The ground reaches
   8px past the text on both sides without moving it. */
.cn-record-list__row--action {
	position: relative;
	margin-inline: -8px;
	padding-inline: 8px;
	border-radius: var(--border-radius-element, 8px);
}

.cn-record-list__row--action:hover,
.cn-record-list__row--action:focus-within {
	background: var(--color-background-hover);
}

.cn-record-list__row--action .cn-record-list__title--link::after {
	content: '';
	position: absolute;
	inset: 0;
}

.cn-record-list__row--action .cn-record-list__action {
	position: relative;
	z-index: 1;
}

.cn-record-list__title--link {
	color: var(--color-main-text);
	text-decoration: underline;
}

.cn-record-list__pills {
	display: flex;
	flex: 0 0 120px;
	gap: 6px;
	justify-content: flex-end;
}

.cn-record-list__due--below {
	font-size: 13px;
	font-weight: 600;
	white-space: normal;
}

.cn-record-list__footer-link {
	align-self: flex-start;
	padding-top: 8px;
	font-size: 14px;
	font-weight: 600;
	text-decoration: underline;
}

.cn-record-list__due--column {
	flex: 0 0 96px;
	font-size: 13px;
	text-align: end;
}

.cn-record-list__action {
	align-items: center;
	background: var(--color-primary-element-light);
	border: 0;
	border-radius: 17px;
	box-sizing: border-box;
	color: var(--color-primary-element-light-text, var(--color-primary-element));
	cursor: pointer;
	display: inline-flex;
	flex: 0 0 150px;
	font-size: 14px;
	font-weight: 600;
	height: 34px;
	justify-content: center;
	padding: 0 14px;
	text-decoration: none;
}

/* server.css gives every button `margin: 3px 3px 3px 0` at (0,2,1); the
   doubled class outranks it. */
.cn-record-list__action.cn-record-list__action {
	margin: 0;
}

/* `rowAction.iconOnly`: a 34px square holding the icon alone. */
.cn-record-list__action.cn-record-list__action--icon {
	flex: 0 0 34px;
	width: 34px;
	padding: 0;
}

.cn-record-list__action:hover,
.cn-record-list__action:focus-visible {
	background: var(--color-primary-element-light-hover, var(--color-primary-element-light));
}

/* A badge with `look: "text"`: its words in its tone, no ground (PqMijnWerk
   "Normaal priority", "Hoog priority"). */
.cn-record-list__badge-text {
	font-size: 13px;
	font-weight: 500;
	white-space: nowrap;
	color: var(--color-text-maxcontrast);
}

.cn-record-list__badge-text--error {
	font-weight: 700;
	color: var(--color-error-text);
}

.cn-record-list__badge-text--warning {
	font-weight: 700;
	color: var(--color-warning-text);
}

.cn-record-list__badge-text--success {
	color: var(--color-success-text);
}

.cn-record-list__chevron {
	color: var(--color-text-maxcontrast);
	flex: none;
}

/* tiles (`tiles: true`, DqZaaktypeOverzicht "Statussen"): rows as framed
   tiles in a grid, the title at 14px regular. The selectors outrank the board
   look's list row rules. */
.cn-record-list.cn-record-list--tiles .cn-record-list__list {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
	gap: 8px;
}

.cn-record-list.cn-record-list--tiles .cn-record-list__list .cn-record-list__item {
	border-top: 0;
}

.cn-record-list.cn-record-list--tiles .cn-record-list__list .cn-record-list__item .cn-record-list__row {
	box-sizing: border-box;
	height: 100%;
	gap: 10px;
	margin: 0;
	padding: 8px 10px;
	border: 1px solid var(--cn-board-hairline, var(--color-border));
	border-radius: 8px;
}

.cn-record-list.cn-record-list--tiles .cn-record-list__list .cn-record-list__item .cn-record-list__title {
	font-size: 14px;
	font-weight: 400;
}

/* cards (board ShBank): a grid of framed cards, 240px at the least. */
.cn-record-list--cards .cn-record-list__list {
	align-items: start;
	display: grid;
	gap: 16px;
	grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
}

.cn-record-list__card {
	background: var(--color-main-background);
	border: 1px solid var(--color-border);
	border-radius: 12px;
	box-sizing: border-box;
	color: var(--color-main-text);
	display: flex;
	flex-direction: column;
	gap: 8px;
	padding: 16px 18px;
	text-decoration: none;
}

/* `density: "compact"` on cards: the boards' small framed rows (DqInspectie
   "Molenweg 4" and the outbox): 12px 14px in, the title 15px/700 on an
   18px line with the pill at its end, the meta 6px under it. */
.cn-record-list--compact .cn-record-list__card {
	gap: 6px;
	padding: 12px 14px;
}

/* Compact cards stand 12px apart, as DqInspectie draws its day cards and
   its outbox (16 between the larger cards). */
.cn-record-list--cards.cn-record-list--compact .cn-record-list__list {
	gap: 12px;
}

.cn-record-list--compact .cn-record-list__card-head {
	align-items: flex-start;
}

.cn-record-list--compact .cn-record-list__card .cn-record-list__title {
	font-size: 15px;
	font-weight: 700;
	line-height: 1.2;
}

.cn-record-list--compact .cn-record-list__card .cn-record-list__meta {
	line-height: normal;
}

/* `cardPillAside: true`: the title over its meta line on the left, 2px
   apart, the pill at the card's end on the title's row (DqInspectie outbox). */
.cn-record-list--pill-aside .cn-record-list__card {
	display: grid;
	grid-template-columns: minmax(0, 1fr) auto;
	align-items: center;
	gap: 2px 8px;
}

.cn-record-list--pill-aside .cn-record-list__card-head {
	display: contents;
}

/* The pill spans the title and meta rows, so a 21px pill does not make the
   18px title row taller (DqInspectie outbox 61px, 64 before). */
.cn-record-list--pill-aside .cn-record-list__card-pills {
	grid-column: 2;
	grid-row: 1 / span 2;
	align-self: start;
}

.cn-record-list--pill-aside .cn-record-list__card .cn-record-list__meta {
	grid-column: 1;
}

.cn-record-list__card--link:hover,
.cn-record-list__card--link:focus-visible {
	border-color: var(--color-border-dark, var(--color-border));
}

.cn-record-list__card--link:hover .cn-record-list__title,
.cn-record-list__card--link:focus-visible .cn-record-list__title {
	text-decoration: underline;
}

.cn-record-list__card-head {
	align-items: center;
	display: flex;
	gap: 8px;
	justify-content: space-between;
}

.cn-record-list__card-title {
	align-items: center;
	display: flex;
	gap: 8px;
	min-width: 0;
}

.cn-record-list__card-icon {
	color: var(--color-primary-element);
	flex: none;
}

.cn-record-list__card-pills {
	display: flex;
	flex: none;
	gap: 6px;
}

.cn-record-list__card-value {
	font-size: 24px;
	font-weight: 700;
}

/* feed */
.cn-record-list--feed .cn-record-list__item + .cn-record-list__item {
	border-top: 1px solid var(--color-border);
}

.cn-record-list__feed-row {
	align-items: flex-start;
	display: flex;
	gap: 14px;
	padding: 12px 0;
}

.cn-record-list__feed-icon {
	align-items: center;
	background: var(--color-primary-element-light);
	border-radius: 50%;
	color: var(--color-primary-element-light-text, var(--color-primary-element));
	display: flex;
	flex: none;
	height: 36px;
	justify-content: center;
	width: 36px;
}

.cn-record-list__text {
	font-size: 15px;
}

.cn-record-list--feed .cn-record-list__main {
	color: var(--color-main-text);
	text-decoration: none;
}

/* inline */
.cn-record-list__inline-row {
	padding: 4px 0;
}

.cn-record-list__label {
	margin-inline-end: 4px;
}

.cn-record-list__inline-title {
	color: var(--color-main-text);
}

a.cn-record-list__inline-title {
	color: var(--color-primary-element);
	text-decoration: underline;
}

/* A row's icon in a 36px round tile on the sunken ground, before the text
   (`iconTile`, DqZaakTaken "Wat hierna komt"). */
.cn-record-list__icon-tile {
	display: flex;
	flex: none;
	align-items: center;
	justify-content: center;
	width: var(--cn-record-list-icon-tile-size, 36px);
	height: var(--cn-record-list-icon-tile-size, 36px);
	border-radius: 50%;
	background: var(--color-background-dark);
	color: var(--color-main-text);
}

.cn-record-list__icon-tile--success {
	background: var(--color-success-hover, var(--color-background-dark));
	color: var(--color-success-text, var(--color-success));
}

.cn-record-list__icon-tile--info {
	background: var(--color-primary-element-light);
	color: var(--color-primary-element-light-text, var(--color-primary-element));
}

.cn-record-list__icon-tile--warning {
	background: var(--color-warning-hover, var(--color-background-dark));
	color: var(--color-warning-text, var(--color-warning));
}

.cn-record-list__icon-tile--error {
	background: var(--color-error-hover, var(--color-background-dark));
	color: var(--color-error-text, var(--color-error));
}

/* `headLine`: pill, title and meta on one line, 10px apart (6px when they wrap). */
.cn-record-list__headline {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 6px 10px;
}

.cn-record-list__headline .cn-record-list__title--link {
	font-weight: 600;
}

.cn-record-list__headline .cn-record-list__meta {
	font-size: 13px;
}

/* The text under a head line, in the normal ink. */
.cn-record-list__note {
	color: var(--color-main-text);
}

.cn-record-list__list--avatar-primary .cn-record-list__avatar {
	background: var(--color-primary-element-light);
	color: var(--color-primary-element-light-text);
}
</style>

<style>
/* In a narrow side column a row stacks: title, meta, then pill and date. */
.cn-detail-page__side .cn-record-list__row {
	align-items: flex-start;
	flex-direction: column;
	gap: 6px;
}

.cn-detail-page__side .cn-record-list__row .cn-record-list__title {
	color: var(--color-primary-element);
	text-decoration: underline;
}

.cn-detail-page__side .cn-record-list__chevron {
	display: none;
}

/* A row is a touch target of at least 44px on a phone. */
@media (max-width: 640px) {
	.cn-record-list__row {
		min-height: 44px;
	}
}
</style>
