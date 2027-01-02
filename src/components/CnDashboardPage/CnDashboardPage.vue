<!--
  CnDashboardPage — Top-level dashboard page with GridStack widget grid.

  The dashboard equivalent of CnIndexPage. Assembles a complete dashboard
  from a widget definition array and a layout array. Supports:
  - Custom widgets via scoped slots (#widget-{widgetId})
  - Nextcloud Dashboard API widgets (auto-rendered)
  - Tile widgets (quick-access links)
  - Drag-and-drop editing mode
  - Header with title, actions, and edit toggle
-->
<template>
	<div
		class="cn-dashboard-page"
		:class="{ 'cn-dashboard-page--board': isBoardLook }"
		:style="{ '--cn-dashboard-grid-margin': `${gridMargin}px` }"
		data-testid="cn-dashboard-page">
		<!-- Header. `showHeader: false` drops the whole row (title, description,
		     header actions, edit toggle) for a page that opens with its own
		     heading, such as a greeting; the title then stays as a visually
		     hidden heading so the main landmark keeps its name. -->
		<h2 v-if="!showHeader && title" class="hidden-visually" data-testid="cn-dashboard-page-hidden-title">
			{{ resolvedTitle }}
		</h2>
		<div v-if="showHeader" class="cn-dashboard-page__header" data-testid="cn-dashboard-page-header">
			<div class="cn-dashboard-page__header-left">
				<div v-if="title || $slots['title-meta']" class="cn-dashboard-page__title-row">
					<component
						:is="isBoardLook ? 'h1' : 'h2'"
						v-if="title"
						class="cn-dashboard-page__title">
						{{ resolvedTitle }}
					</component>
					<!-- @slot title-meta Content on the title's row, right of the title (e.g. a page-wide picker). Fill it from a manifest with `page.slots: { "title-meta": "<RegistryName>" }`. -->
					<slot name="title-meta" />
				</div>
				<CnHeaderTrail
					:breadcrumb="breadcrumb"
					:current="title ? resolvedTitle : ''"
					:meta="resolvedHeaderMeta" />
				<!-- `dateRange.placement: "description"`: the segmented period
				     group ends the description line, after its page filters
				     ("Week 41 · alle teams · [Deze week | Dit kwartaal | Dit jaar]"). -->
				<div
					v-if="datePeriodInDescription || descriptionFilters.length > 0 || descriptionHeaderActions.length > 0"
					class="cn-dashboard-page__description cn-dashboard-page__description--with-period"
					data-testid="cn-dashboard-page-subtitle">
					<CnStatusBadge
						v-for="(pill, pillIndex) in shownHeaderPills"
						:key="'pill-' + pillIndex"
						class="cn-dashboard-page__header-pill"
						:label="pill.label"
						:variant="pill.variant"
						size="small"
						data-testid="cn-dashboard-page-header-pill" />
					<span v-if="subtitleText">{{ subtitleText }}</span>
					<span v-if="subtitleText" aria-hidden="true">&middot;</span>
					<!-- The page filters with `placement: "description"`, in the
					     order the page declares them: a select as a compact
					     select (DqDoorlooptijd "alle zaaktypen"), a
					     `control: "segmented"` one as a segmented group that
					     writes the workspace context (DqProcesanalyse
					     "Gemiddeld | Mediaan"). -->
					<template v-for="(pf, pfIndex) in descriptionFilters" :key="pf.key">
						<CnSegmentedControl
							v-if="pf.control === 'segmented'"
							size="compact"
							mode="toggle"
							:options="pageFilterSegments(pf)"
							:modelValue="workspaceContext[pf.key]"
							:ariaLabel="pf.label ? effectiveTranslate(pf.label) : pf.key"
							:data-testid="'cn-page-filter-' + pf.key"
							@update:modelValue="onPageFilterChange(pf, $event)" />
						<template v-else>
							<NcSelect
								class="cn-dashboard-page__description-select"
								:modelValue="selectedPageFilterOption(pf)"
								:options="pageFilterSegments(pf)"
								:clearable="pf.clearable === true"
								:placeholder="pf.placeholder ? effectiveTranslate(pf.placeholder) : undefined"
								:loading="pageFilterLoading[pf.key] === true"
								:ariaLabelCombobox="pf.label ? effectiveTranslate(pf.label) : pf.key"
								label="label"
								:data-testid="'cn-page-filter-' + pf.key"
								@update:modelValue="onPageFilterChange(pf, $event)" />
							<span v-if="segmentedFollows(pfIndex)" aria-hidden="true">&middot;</span>
						</template>
					</template>
					<CnSegmentedControl
						v-if="datePeriodInDescription"
						size="compact"
						mode="toggle"
						:options="segmentedOptions"
						:modelValue="segmentedValue"
						:ariaLabel="datePeriodLabel"
						data-testid="cn-dashboard-page-date-segmented"
						@update:modelValue="onSegmentPick" />
					<!-- Header actions with `placement: "description"` end the
					     line as links ("· Categorieën en capaciteit instellen"). -->
					<template v-if="descriptionHeaderActions.length > 0">
						<span v-if="subtitleText || descriptionFilters.length > 0 || datePeriodInDescription" aria-hidden="true">&middot;</span>
						<CnActionButtons
							class="cn-dashboard-page__description-actions"
							:actions="descriptionHeaderActions"
							data-testid="cn-dashboard-page-description-actions" />
					</template>
				</div>
				<!-- `headerPills` open the line under the title (PqWerkplekKlant: "Telefoon, inkomend", "Geïdentificeerd"). -->
				<p
					v-else-if="subtitleText || shownHeaderPills.length > 0"
					class="cn-dashboard-page__description"
					:class="{ 'cn-dashboard-page__description--pills': shownHeaderPills.length > 0 }"
					data-testid="cn-dashboard-page-subtitle">
					<CnStatusBadge
						v-for="(pill, pillIndex) in shownHeaderPills"
						:key="'pill-' + pillIndex"
						class="cn-dashboard-page__header-pill"
						:label="pill.label"
						:variant="pill.variant"
						size="small"
						data-testid="cn-dashboard-page-header-pill" />
					<span v-if="shownHeaderPills.length > 0 && subtitleText">{{ subtitleText }}</span>
					<template v-else>
						{{ subtitleText }}
					</template>
				</p>
			</div>
			<div class="cn-dashboard-page__header-actions">
				<!-- `download: true`: save the figures the page shows as CSV
				     (dashboard-download-csv). Disabled until they are read. -->
				<NcButton
					v-if="download"
					variant="secondary"
					:disabled="!downloadReady"
					data-testid="cn-dashboard-download"
					@click="saveDownload">
					<template #icon>
						<Download :size="20" />
					</template>
					{{ t('nextcloud-vue', 'Download') }}
				</NcButton>
				<!-- The page's view switch (`views`), unless a greeting header
				     widget on the page draws it. Its options control the view
				     region below the grid. -->
				<CnSegmentedControl
					v-if="showsPageViewSwitch && !switchInRow"
					class="cn-page-view-switch"
					:options="viewSwitchOptions"
					:modelValue="activeViewId"
					:ariaLabel="viewSwitchLabel"
					:controls="viewRegionId"
					data-testid="cn-dashboard-page-view-switch"
					@update:modelValue="selectView" />
				<!-- Board look with `actionsPlacement: "start"`: the page's own
				     actions component (an availability toggle) leads the row. -->
				<slot v-if="isBoardLook && actionsFirst" name="actions" />
				<!-- Declarative header actions (#91 Wave 3): a manifest
				     `headerActions[]` renders as buttons (open-form / api-call /
				     toggle / navigate / refresh) with visibleWhen gating,
				     before the slot content so app-provided buttons stay
				     right-most next to the edit toggle. -->
				<template v-if="!isBoardLook">
					<CnActionButtons
						v-if="linkedHeaderActions.length"
						:actions="linkedHeaderActions"
						data-testid="cn-dashboard-page-header-actions" />
					<!-- @slot header-actions Inline buttons rendered in the dashboard header next to the edit toggle. Used by every existing consumer (decidesk, launchpad, opencatalogi, pipelinq, procest). -->
					<slot name="header-actions" />
					<!-- @slot actions Back-compat alias for `#header-actions`. Prefer `#header-actions` in new code. -->
					<slot name="actions" />
				</template>
				<CnActionButtons
					v-else-if="boardSecondaryHeaderActions.length"
					:actions="boardSecondaryHeaderActions"
					data-testid="cn-dashboard-page-header-actions-secondary" />
				<!-- `notificationsBadge`: the user's unread notifications of the
				     app, as a count that opens their list; nothing at 0. -->
				<CnNotificationsBadge
					v-if="notificationsBadgeAppId"
					:appId="notificationsBadgeAppId" />
				<!-- `autoRefresh`: a refresh button in the header that reads
				     every widget again at once; it spins while they read. -->
				<NcButton
					v-if="autoRefreshConfig && autoRefreshConfig.button && !(headerActionsOffViewport && showActionsMenu && showRefresh)"
					variant="tertiary"
					class="cn-dashboard-page__refresh"
					:class="{ 'cn-dashboard-page__refresh--busy': autoRefreshBusy }"
					:aria-label="refreshLabel"
					:title="refreshLabel"
					:aria-busy="autoRefreshBusy ? 'true' : 'false'"
					:disabled="autoRefreshBusy"
					data-testid="cn-dashboard-page-refresh"
					@click="runPageRefresh">
					<template #icon>
						<Refresh :size="20" />
					</template>
				</NcButton>
				<!-- `layoutPanel`: opens the side panel where the user shows,
				     hides and reorders the page's sections. -->
				<NcButton
					v-if="layoutPanel && !layoutPanelInMenu"
					ref="layoutPanelButton"
					variant="secondary"
					:aria-pressed="layoutPanelOpen ? 'true' : 'false'"
					:aria-expanded="layoutPanelOpen ? 'true' : 'false'"
					data-testid="cn-dashboard-page-layout-panel-button"
					@click="setLayoutPanel(!layoutPanelOpen)">
					<template #icon>
						<ViewDashboardEditOutline :size="20" />
					</template>
					{{ t('nextcloud-vue', 'Arrange page') }}
				</NcButton>
				<NcButton
					v-if="allowEdit"
					:variant="isEditing ? 'primary' : 'secondary'"
					@click="toggleEdit">
					<template #icon>
						<Pencil v-if="!isEditing" :size="20" />
						<Check v-else :size="20" />
					</template>
					{{ isEditing ? shownDoneLabel : shownEditLabel }}
				</NcButton>
				<!-- With `userLayout`, edit mode offers a way back to the
				     manifest: the page's own grid and the chosen view return
				     to the layout the app ships. Other views keep theirs. -->
				<NcButton
					v-if="userLayout && isEditing"
					variant="tertiary"
					data-testid="cn-dashboard-page-reset-layout"
					@click="resetLayout">
					<template #icon>
						<Restore :size="20" />
					</template>
					{{ t('nextcloud-vue', 'Reset layout') }}
				</NcButton>
				<!-- In-app edit button (ADR-041). Renders only when Buildiq is
				     reachable; self-wires from the cnManifestEditor / cnOpenBuildAvailable
				     provided by CnAppRoot. Sits inline with the page's action buttons. -->
				<CnBuildiqEditButton v-if="!isBoardLook && !headerActionsOffViewport" />
				<!-- Page-level overflow Actions menu (Refresh + the mandatory
				     trio Request a feature / Report a bug / Documentation).
				     Separate from the per-widget menus. `docs-anchor` deep-links
				     the docs item to THIS page's section. -->
				<CnActionsMenu
					v-if="showActionsMenu"
					:showRefresh="showRefresh"
					:showRequestFeature="showRequestFeature"
					:showReportBug="showReportBug"
					:showDocumentation="showDocumentation"
					:documentationUrl="documentationUrl"
					:docsAnchor="resolvedPageId"
					:documentationLabel="documentationLabel"
					:refreshLabel="refreshLabel"
					:requestFeatureLabel="requestFeatureLabel"
					:actionsMenuLabel="actionsMenuLabel"
					:refreshing="refreshing"
					:widgetId="resolvedPageId"
					:title="title"
					:surface="`dashboard:${resolvedPageId}`"
					:specRef="specRef"
					refreshChannel="cn:page:refresh"
					testidBase="cn-dashboard-page"
					@refresh="onActionsRefresh"
					@requestFeature="onActionsRequestFeature">
					<!-- @slot action-items Additional NcActionButton-family
					     items appended inside the page-level overflow menu,
					     after Refresh / Documentation / Request a feature. -->
					<template v-if="hasActionItemsSlot || phoneMenuItemsShown" #action-items>
						<!-- On a phone, where `headerActionsViewport: "wide"` keeps
						     the header to its title and this menu, the header
						     actions and Arrange page are items of this menu
						     (PqMobiel: one Actions button). -->
						<template v-if="phoneMenuItemsShown">
							<template v-for="entry in phoneHeaderEntries">
								<NcActionLink
									v-if="entry.href"
									:key="`${entry.id}-link`"
									:href="entry.href"
									:target="entry.linkTarget || undefined"
									:data-testid="entry.testid">
									<template v-if="entry.iconName || entry.iconClass" #icon>
										<CnIcon v-if="entry.iconName" :name="entry.iconName" :size="20" />
										<span v-else :class="entry.iconClass" />
									</template>
									{{ entry.label }}
								</NcActionLink>
								<NcActionButton
									v-else
									:key="entry.id"
									:data-testid="entry.testid"
									:disabled="entry.disabled"
									:aria-pressed="entry.pressed === null || entry.pressed === undefined ? null : String(entry.pressed)"
									:closeAfterClick="true"
									@click="entry.run()">
									<template v-if="entry.iconName || entry.iconClass" #icon>
										<CnIcon v-if="entry.iconName" :name="entry.iconName" :size="20" />
										<span v-else :class="entry.iconClass" />
									</template>
									{{ entry.label }}
								</NcActionButton>
							</template>
							<NcActionButton
								v-if="layoutPanel && layoutPanelInMenu"
								key="cn-dashboard-page-layout-panel-item"
								data-testid="cn-dashboard-page-layout-panel-item"
								:closeAfterClick="true"
								@click="setLayoutPanel(true)">
								<template #icon>
									<ViewDashboardEditOutline :size="20" />
								</template>
								{{ t('nextcloud-vue', 'Arrange page') }}
							</NcActionButton>
						</template>
						<slot name="action-items" />
					</template>
				</CnActionsMenu>
				<!-- The header actions folded into the menu above own their
				     dialogs here and draw nothing themselves. -->
				<CnActionButtons
					v-if="foldedHeaderActions.length"
					:actions="foldedHeaderActions"
					display="menu"
					data-testid="cn-dashboard-page-header-actions-folded"
					@entries="phoneHeaderEntries = $event" />
				<!-- Board look: the row reads the secondary header actions, Edit
				     layout, Actions, the buildiq square, then the primary header
				     actions rightmost (screens-dashboard-parity). -->
				<template v-if="isBoardLook">
					<CnBuildiqEditButton v-if="!headerActionsOffViewport" />
					<CnActionButtons
						v-if="boardPrimaryHeaderActions.length"
						:actions="boardPrimaryHeaderActions"
						data-testid="cn-dashboard-page-header-actions" />
					<slot name="header-actions" />
					<slot v-if="!actionsFirst" name="actions" />
				</template>
			</div>
		</div>

		<!-- `autoRefresh`: the reads keep failing and what the page shows
		     is older than `staleAfterSeconds`. The widgets stay as they are. -->
		<div
			v-if="autoRefreshStale"
			class="cn-dashboard-page__stale"
			role="status"
			data-testid="cn-dashboard-page-stale">
			<span>{{ staleText }}</span>
			<NcButton
				variant="secondary"
				:disabled="autoRefreshBusy"
				data-testid="cn-dashboard-page-stale-retry"
				@click="runPageRefresh">
				{{ t('nextcloud-vue', 'Retry') }}
			</NcButton>
		</div>

		<!-- The layout panel (`layoutPanel`): a side panel at the right
		     edge, over the page, that lists the grid's sections. -->
		<CnDashboardLayoutPanel
			v-if="layoutPanel && layoutPanelOpen"
			class="cn-dashboard-page__layout-panel"
			:items="layoutPanelItems"
			@close="setLayoutPanel(false)"
			@reset="resetLayout"
			@save="saveLayoutPanel" />

		<!-- The switch row (screens-dashboard-greeting-header): in the board
		     look the page's view switch sits under the header, left, and the
		     page's `viewLinks` sit right of it as small pills (DqMijnWerk). -->
		<div
			v-if="showHeader && (switchInRow || resolvedViewLinks.length > 0)"
			class="cn-dashboard-page__switch-row"
			data-testid="cn-dashboard-page-switch-row">
			<CnSegmentedControl
				v-if="switchInRow"
				class="cn-page-view-switch"
				:options="viewSwitchOptions"
				:modelValue="activeViewId"
				:ariaLabel="viewSwitchLabel"
				:controls="viewRegionId"
				data-testid="cn-dashboard-page-view-switch"
				@update:modelValue="selectView" />
			<span class="cn-dashboard-page__switch-row-spacer" />
			<component
				:is="link.tag"
				v-for="link in resolvedViewLinks"
				:key="link.key"
				v-bind="link.attrs"
				class="cn-dashboard-page__view-link"
				data-testid="cn-dashboard-page-view-link">
				<CnWidgetIcon
					v-if="link.icon"
					:name="link.icon"
					:size="14"
					class="cn-dashboard-page__view-link-icon" />
				{{ link.label }}
			</component>
		</div>

		<!-- Date-range header (optional).
		     Rendered only when `dateRange.enabled === true` AND
		     `dateRange.showHeaderPicker !== false`. The range STATE
		     (currentRange / cnDashboardDateRange) is always initialised
		     when the feature is enabled, so per-chart-widget date chips
		     keep working even when this header picker is hidden — set
		     `showHeaderPicker: false` to rely solely on the per-widget
		     chips. The picker is wired to `currentRange` (data) which
		     mirrors the provided `cnDashboardDateRange` ref; all change
		     handling, persistence, and event emission lives in
		     `onDateRangeChange`. -->
		<div
			v-if="showHeaderDateRange && !datePeriodInDescription"
			class="cn-dashboard-page__date-range"
			:class="{
				'cn-dashboard-page__date-range--pills': dateRangeControl === 'pills',
				'cn-dashboard-page__date-range--segmented': dateRangeControl === 'segmented',
			}"
			data-testid="cn-dashboard-page-date-range">
			<!-- Segmented mode (`dateRange.control: 'segmented'`): the presets as
			     one compact segmented group in a row of its own, driving the
			     same range change as a pill. A custom range, when offered, is
			     the last segment and opens the from/to popover. -->
			<div
				v-if="dateRangeControl === 'segmented'"
				class="cn-dashboard-page__date-segmented"
				data-testid="cn-dashboard-page-date-segmented">
				<CnSegmentedControl
					size="compact"
					mode="toggle"
					:options="segmentedOptions"
					:modelValue="segmentedValue"
					:ariaLabel="datePeriodLabel"
					@update:modelValue="onSegmentPick" />
				<NcActions
					v-if="hasCustomPreset && currentRange && currentRange.preset === 'custom'"
					:forceMenu="true"
					container="body"
					class="cn-dashboard-page__date-pill-custom"
					data-testid="cn-dashboard-page-date-segment-custom">
					<template #icon>
						<CalendarRange :size="18" />
					</template>
					<NcActionInput
						type="datetime-local"
						isNativePicker
						:modelValue="toPickerDate(currentRange && currentRange.from)"
						:label="t('nextcloud-vue', 'From')"
						@update:modelValue="onChipDateInput('from', $event)" />
					<NcActionInput
						type="datetime-local"
						isNativePicker
						:modelValue="toPickerDate(currentRange && currentRange.to)"
						:label="t('nextcloud-vue', 'To')"
						@update:modelValue="onChipDateInput('to', $event)" />
				</NcActions>
			</div>
			<!-- Pills mode (`dateRange.control: 'pills'`): a compact segmented
			     toggle-button row replaces the bulky select + two date inputs.
			     Each preset is a pill; the active one drives the dashboard window
			     exactly like the picker does (same `onDateRangeChange`). A
			     de-emphasised "Custom range" pill opens a small from/to popover
			     so the arbitrary-window affordance is kept without two bare
			     date inputs being always visible. -->
			<div
				v-else-if="dateRangeControl === 'pills'"
				class="cn-dashboard-page__date-pills"
				role="group"
				:aria-label="datePillsGroupLabel"
				data-testid="cn-dashboard-page-date-pills">
				<button
					v-for="preset in pillPresets"
					:key="preset.id"
					type="button"
					class="cn-dashboard-page__date-pill"
					:class="{ 'cn-dashboard-page__date-pill--active': currentRange && currentRange.preset === preset.id }"
					:aria-pressed="String(Boolean(currentRange && currentRange.preset === preset.id))"
					:data-testid="`cn-dashboard-page-date-pill-${preset.id}`"
					@click="onPillPick(preset)">
					{{ preset.label }}
				</button>
				<NcActions
					v-if="hasCustomPreset"
					:forceMenu="true"
					container="body"
					class="cn-dashboard-page__date-pill-custom"
					data-testid="cn-dashboard-page-date-pill-custom">
					<template #icon>
						<span
							class="cn-dashboard-page__date-pill cn-dashboard-page__date-pill--custom"
							:class="{ 'cn-dashboard-page__date-pill--active': currentRange && currentRange.preset === 'custom' }">
							{{ customRangeLabel }}
						</span>
					</template>
					<NcActionInput
						type="datetime-local"
						isNativePicker
						:modelValue="toPickerDate(currentRange && currentRange.from)"
						:label="t('nextcloud-vue', 'From')"
						@update:modelValue="onChipDateInput('from', $event)" />
					<NcActionInput
						type="datetime-local"
						isNativePicker
						:modelValue="toPickerDate(currentRange && currentRange.to)"
						:label="t('nextcloud-vue', 'To')"
						@update:modelValue="onChipDateInput('to', $event)" />
				</NcActions>
			</div>
			<!-- Default (picker) mode: the original select + two date inputs. -->
			<CnDateRangePicker
				v-else
				:value="currentRange"
				:presets="effectivePresets"
				@input="onDateRangeChange" />
		</div>

		<!-- Page-level filter controls (optional). Each selection is written
		     into the reactive workspace context so any widget can read it via a
		     `@page.<key>` / `@workspace.<key>` token (e.g. an endpoint KPI's URL
		     interpolating a chosen period). -->
		<div
			v-if="rowPageFilters.length > 0"
			class="cn-dashboard-page__page-filters"
			data-testid="cn-dashboard-page-page-filters">
			<template v-for="pf in rowPageFilters" :key="pf.key">
				<CnSegmentedControl
					v-if="pf.control === 'segmented'"
					size="compact"
					mode="toggle"
					:options="pageFilterSegments(pf)"
					:modelValue="workspaceContext[pf.key]"
					:ariaLabel="pf.label ? effectiveTranslate(pf.label) : pf.key"
					:data-testid="'cn-page-filter-' + pf.key"
					@update:modelValue="onPageFilterChange(pf, $event)" />
				<label
					v-else
					class="cn-dashboard-page__page-filter">
					<span v-if="pf.label" class="cn-dashboard-page__page-filter-label">{{ effectiveTranslate(pf.label) }}</span>
					<NcSelect
						:modelValue="selectedPageFilterOption(pf)"
						:options="pageFilterSegments(pf)"
						:clearable="pf.clearable === true"
						:placeholder="pf.placeholder ? effectiveTranslate(pf.placeholder) : undefined"
						:loading="pageFilterLoading[pf.key] === true"
						:inputLabel="pf.label ? effectiveTranslate(pf.label) : pf.key"
						label="label"
						:data-testid="'cn-page-filter-' + pf.key"
						@update:modelValue="onPageFilterChange(pf, $event)" />
				</label>
			</template>
		</div>

		<!-- Declarative in-body sections, `placement: "before-grid"` — host-app
		     section components (e.g. a bespoke funnel / time-series chart reading
		     a custom REST endpoint) rendered ABOVE the widget grid. Independent of
		     the grid's loading / empty state so an analytics dashboard can be all
		     sections and no grid widgets. -->
		<CnBodySections
			v-if="hasBodyWidgets"
			:sections="bodyWidgets"
			:context="sectionContext"
			placement="before-grid"
			data-testid="cn-dashboard-body-sections-before-grid" />

		<!-- The page's one loading announcement (widget-placeholder-shape D8):
		     no widget announces its own loading. -->
		<div
			class="hidden-visually"
			role="status"
			data-testid="cn-dashboard-page-load-status">
			{{ loadAnnouncement }}
		</div>

		<!-- Loading state -->
		<NcLoadingIcon v-if="loading" />

		<!-- A body supplied whole by the host (CnPageRenderer hosts a page's
		     ADR-036 `widgets[]` here, #1265): it replaces the empty state and
		     the grid, the header and actions stay. -->
		<div v-else-if="hasBodySlot" class="cn-dashboard-page__body-slot" data-testid="cn-dashboard-page-body-slot">
			<!-- @slot body Replaces the empty state, the content items and the widget grid with the host's own body while the header and actions stay. CnPageRenderer puts a page's page-level body widgets here. -->
			<slot name="body" />
		</div>

		<!-- Widget predicates still settling no longer hold the grid: every
		     card renders at once and a conditional widget whose verdict is
		     not in yet shows its own loading state in its cell
		     (isPendingWidget), so no widget holds up the first render. -->

		<!-- Empty state. Suppressed when the page renders declarative body
		     sections (before-grid / after-grid / end): a page can legitimately
		     have no grid widgets yet still show bodyWidget content, so
		     "No widgets configured" would be a false negative. -->
		<div v-else-if="!hasWidgets && !hasBodyWidgets && !hasViews" class="cn-dashboard-page__empty">
			<!-- @slot empty Replaces the default empty state shown when the dashboard has no widgets. Defaults to an `NcEmptyContent` block. -->
			<slot name="empty">
				<CnEmptyContent :description="emptyLabel">
					<template #icon>
						<ViewDashboardOutline :size="48" />
					</template>
				</CnEmptyContent>
			</slot>
		</div>

		<!-- Widget-ref content items (manifest-widget-ref-page-content-type).
		     Rendered above the classic GridStack grid when present. Each item
		     is a `{ type: 'widget-ref', ref: 'openregister://widget/…' }` entry
		     from the manifest's `pages[].config.content[]` array. -->
		<div
			v-else-if="widgetRefItems.length > 0"
			class="cn-dashboard-page__content">
			<CnWidgetRefItem
				v-for="(item, idx) in widgetRefItems"
				:key="item.ref + '-' + idx"
				:refUri="item.ref"
				class="cn-dashboard-page__content-item" />
		</div>

		<!-- Dashboard grid (classic widgets+layout mode).
		     Uses v-else so the `v-else-if="!hasWidgets"` empty state and the
		     `v-else-if="widgetRefItems.length > 0"` content-items section
		     are mutually exclusive with the grid.
		     :key remounts the grid when in-app edit mode flips (ADR-041): the
		     manifest is raw (non-reactive) until useManifestEditor.enter()
		     observes it in place, so a grid mounted pre-edit never subscribed
		     to the layout/widgets arrays — in-place pushes (Add widget) keep
		     the same array identity and can't re-render it. One remount per
		     edit flip re-subscribes against the now-reactive graph. -->
		<!-- KPI row (`config.kpiRow`): the named widgets sit above the grid in
		     an auto-fit CnKpiGrid (each tile at least 200px wide) and are not
		     GridStack items, so they neither reflow with the grid nor appear
		     in the emitted layout. -->
		<CnKpiGrid
			v-if="gridSectionsShown && kpiRowItems.length > 0"
			ref="kpiRow"
			:columns="kpiColumns"
			:style="kpiRowHeldPx ? { minHeight: `${kpiRowHeldPx}px` } : undefined"
			class="cn-dashboard-page__kpi-row"
			data-testid="cn-dashboard-page-kpi-row">
			<div
				v-for="item in kpiRowItems"
				:key="`kpi-${item.widgetId}`"
				class="cn-dashboard-page__kpi-cell"
				:data-testid="`cn-dashboard-page-kpi-${item.widgetId}`">
				<!-- The requiresApp gate of the grid below holds in the KPI row
				     too: a tile on another app's data says "Install …" while
				     that app is absent, instead of an empty value. -->
				<CnWidgetWrapper
					v-if="missingRequiredApp(item)"
					:widgetId="item.widgetId"
					:title="getWidgetTitle(item)"
					:eyebrow="getWidgetEyebrow(item)"
					:titleTone="getWidgetTitleTone(item)"
					:subtitle="getWidgetSubtitle(item)"
					:showTitle="widgetShowTitle(item)"
					:showRefresh="false">
					<div class="cn-dashboard-page__requires-app cn-requires-app cn-requires-app--compact"
						data-testid="cn-requires-app">
						<p class="cn-requires-app__description">
							{{ t('nextcloud-vue', 'This widget shows data from another app that isn\'t installed yet.') }}
						</p>
						<NcButton
							variant="primary"
							:href="appInstallUrl(missingRequiredApp(item))">
							<template #icon>
								<Download :size="18" />
							</template>
							{{ installAppLabel(missingRequiredApp(item)) }}
						</NcButton>
					</div>
				</CnWidgetWrapper>
				<CnWidgetWrapper
					v-else-if="isStatsBlock(item)"
					v-bind="kpiWrapperProps(item)"
					@refresh="onWidgetRefresh(item)"
					@requestFeature="onWidgetRequestFeature(item)">
					<CnStatsBlockWidget
						v-bind="getStatsBlockProps(item)"
						:title="getWidgetTitle(item)"
						:eyebrow="getWidgetEyebrow(item)"
						:data-source="getWidgetDataSource(item)" />
				</CnWidgetWrapper>
				<CnWidgetWrapper
					v-else-if="registryRenderer(item)"
					v-bind="kpiWrapperProps(item)"
					@refresh="onWidgetRefresh(item)"
					@requestFeature="onWidgetRequestFeature(item)">
					<template v-if="widgetHeaderPill(item) || widgetHeaderNote(item) || widgetHeaderAction(item)" #actions>
						<CnStatusBadge
							v-if="widgetHeaderPill(item)"
							:label="widgetHeaderPill(item).label"
							:variant="widgetHeaderPill(item).variant"
							data-testid="cn-dashboard-widget-header-pill" />
						<span
							v-if="widgetHeaderNote(item)"
							class="cn-dashboard-page__widget-note"
							data-testid="cn-dashboard-widget-header-note">{{ widgetHeaderNote(item) }}</span>
						<button
							v-if="widgetHeaderAction(item)"
							type="button"
							class="cn-dashboard-page__widget-action"
							data-testid="cn-dashboard-widget-header-action"
							@click="widgetHeaderAction(item).run()">
							{{ widgetHeaderAction(item).label }}
						</button>
					</template>
					<component
						:is="registryRenderer(item)"
						:widgetId="item.widgetId"
						:content="registryWidgetBindings(item)"
						v-bind="{ ...registryWidgetProps(item), ...containerBindings(item) }"
						v-on="widgetListeners(item)" />
				</CnWidgetWrapper>
				<CnWidgetWrapper
					v-else-if="hasWidgetSlot(item.widgetId)"
					v-bind="kpiWrapperProps(item)"
					@refresh="onWidgetRefresh(item)"
					@requestFeature="onWidgetRequestFeature(item)">
					<slot :name="'widget-' + item.widgetId" :item="item" :widget="getWidgetDef(item.widgetId)" />
				</CnWidgetWrapper>
				<CnWidgetWrapper
					v-else
					:title="getWidgetTitle(item)"
					:eyebrow="getWidgetEyebrow(item)"
					:titleTone="getWidgetTitleTone(item)"
					:subtitle="getWidgetSubtitle(item)"
					:showTitle="false"
					:showRefresh="false">
					<div class="cn-dashboard-page__unknown">
						{{ unavailableLabel }}
					</div>
				</CnWidgetWrapper>
			</div>
		</CnKpiGrid>

		<!-- The view switch for a page without a header row, when no greeting
		     header widget draws it. -->
		<div
			v-if="gridSectionsShown && !showHeader && showsPageViewSwitch"
			class="cn-dashboard-page__view-switch">
			<CnSegmentedControl
				class="cn-page-view-switch"
				:options="viewSwitchOptions"
				:modelValue="activeViewId"
				:ariaLabel="viewSwitchLabel"
				:controls="viewRegionId"
				data-testid="cn-dashboard-page-view-switch"
				@update:modelValue="selectView" />
		</div>
		<!-- One grid per section: the page's own layout, then the chosen
		     view (`views`) in a region the view switch controls. Both are the
		     same grid with the same widget rendering below. A view grid is
		     keyed on its view, so switching mounts the other view's grid. -->
		<CnDashboardGrid
			v-for="section in gridSections"
			:key="`cn-dashboard-grid-${section.key}-${gridEditable ? 'editing' : 'live'}`"
			v-bind="section.attrs"
			:layout="section.layout"
			:editable="section.editable"
			:columns="columns"
			:columnOpts="gridColumnOpts"
			:cellHeight="cellHeight"
			:margin="gridMargin"
			:float="gridFloat"
			:sideColumn="section.sideColumn"
			:columnWeights="section.columnWeights"
			:heightMemoryKey="gridHeightMemoryKey(section)"
			@layoutChange="section.view ? onViewLayoutChange($event) : onLayoutChange($event)">
			<template #widget="{ item }">
				<!-- In-app edit overlay (ADR-041): a single launchpad-style
				     configure cog opens the per-widget style/config editor,
				     which itself carries the delete affordance — so no separate
				     remove button here. Shown only while the page is in edit
				     mode. -->
				<div v-if="gridEditable" class="cn-dashboard-page__widget-edit">
					<NcButton variant="tertiary" :aria-label="t('nextcloud-vue', 'Configure widget')" @click="configureWidget(item)">
						<template #icon>
							<Cog :size="18" />
						</template>
					</NcButton>
				</div>
				<!-- requiresApp gate — when a widget declares `requiresApp`
				     (any widget type) and the owning app is not installed,
				     replace its body with an "Install …" CTA. Because all
				     fleet data lives in OpenRegister, an app can surface
				     another app's data; this keeps the tile honest when the
				     owning app is absent instead of showing an empty value. -->
				<!-- A conditional widget whose verdict is not in yet keeps its
				     cell with a loading state; it leaves (or shows) once the
				     verdict arrives, without holding up the other widgets. -->
				<CnWidgetWrapper
					v-if="isPendingWidget(item)"
					v-bind="widgetMenuProps(item)"
					:title="getWidgetTitle(item)"
					:eyebrow="getWidgetEyebrow(item)"
					:titleTone="getWidgetTitleTone(item)"
					:subtitle="getWidgetSubtitle(item)"
					:showTitle="widgetShowTitle(item)"
					:showRefresh="false"
					:loading="true"
					:placeholder="widgetPlaceholder(item)">
					<!-- The wrapper draws the widget's shape; the page's one
					     status line speaks for it (widget-placeholder-shape D8). -->
					<div
						class="cn-dashboard-page__pending"
						data-testid="cn-dashboard-widget-pending" />
				</CnWidgetWrapper>
				<CnWidgetWrapper
					v-else-if="missingRequiredApp(item)"
					v-bind="widgetMenuProps(item)"
					:title="getWidgetTitle(item)"
					:eyebrow="getWidgetEyebrow(item)"
					:titleTone="getWidgetTitleTone(item)"
					:subtitle="getWidgetSubtitle(item)"
					:showTitle="widgetShowTitle(item)">
					<!-- Compact on purpose: a two-row tile is about 150px, less
					     a title row. NcEmptyContent's 64px icon, 20px name,
					     description and button did not fit, so the icon ran out
					     at the top and the button at the bottom. The button
					     already says "Install {app}", so there is no separate
					     name, and the text keeps to two lines. -->
					<div class="cn-dashboard-page__requires-app cn-requires-app cn-requires-app--compact"
						data-testid="cn-requires-app">
						<p class="cn-requires-app__description">
							{{ t('nextcloud-vue', 'This widget shows data from another app that isn\'t installed yet.') }}
						</p>
						<NcButton
							variant="primary"
							:href="appInstallUrl(missingRequiredApp(item))">
							<template #icon>
								<Download :size="18" />
							</template>
							{{ installAppLabel(missingRequiredApp(item)) }}
						</NcButton>
					</div>
				</CnWidgetWrapper>

				<!-- Tile widget -->
				<CnTileWidget
					v-else-if="isTile(item)"
					:tile="getTileConfig(item)" />

				<!-- Custom slot widget — apps provide their own rendering -->
				<!-- Every page-side wrapper carries `widget-id`: the chrome's
				     Refresh broadcasts `cn:widget:refresh` with that id in the
				     payload, and without it the payload's empty widgetId
				     matches no subscriber — the per-widget Refresh silently
				     does nothing. -->
				<template v-else-if="hasWidgetSlot(item.widgetId)">
					<CnWidgetWrapper
						v-bind="widgetMenuProps(item)"
						:widgetId="item.widgetId"
						:collapsible="isWidgetCollapsible(item)"
						:collapsed="isWidgetCollapsed(item)"
						:title="getWidgetTitle(item)"
						:eyebrow="getWidgetEyebrow(item)"
						:titleTone="getWidgetTitleTone(item)"
						:subtitle="getWidgetSubtitle(item)"
						:iconUrl="getWidgetIconUrl(item)"
						:iconClass="getWidgetIconClass(item)"
						:showTitle="widgetShowTitle(item)"
						:borderless="widgetBorderless(item)"
						:flush="item.flush !== false"
						:buttons="getWidgetButtons(item)"
						:headerLink="getWidgetHeaderLink(item)"
						:headerActions="getWidgetHeaderActions(item)"
						:styleConfig="item.styleConfig || {}"
						:titleIconPosition="getWidgetTitleIconPosition(item)"
						:titleIconColor="getWidgetTitleIconColor(item)"
						:titleIconVariant="getWidgetTitleIconVariant(item)"
						:showRefresh="getWidgetShowRefresh(item)"
						:showActions="widgetShowActions(item)"
						:documentationUrl="getWidgetDocumentationUrl(item)"
						:docsAnchor="getWidgetDocsAnchor(item)"
						@toggleCollapse="onWidgetToggleCollapse(item, $event)"
						@refresh="onWidgetRefresh(item)"
						@requestFeature="onWidgetRequestFeature(item)">
						<!-- @slot widget-{widgetId}-title-icon Per-widget custom title icon (e.g. `#widget-my-work-title-icon`). Scope: `{ item, widget }`. -->
						<template v-if="$slots['widget-' + item.widgetId + '-title-icon']" #title-icon>
							<slot :name="'widget-' + item.widgetId + '-title-icon'" :item="item" :widget="getWidgetDef(item.widgetId)" />
						</template>
						<!-- @slot widget-{widgetId}-actions Per-widget custom header actions (e.g. `#widget-my-work-actions`). Scope: `{ item, widget }`. -->
						<template v-if="$slots['widget-' + item.widgetId + '-actions']" #actions>
							<slot :name="'widget-' + item.widgetId + '-actions'" :item="item" :widget="getWidgetDef(item.widgetId)" />
						</template>
						<!-- Opt-in per-widget date chip (`layout[].dateChip: true`).
						     Mirrors the chart-widget chip below — same popover,
						     same handlers, same SHARED dashboard range — so
						     custom widgets that consume `cnDashboardDateRange`
						     can surface the range in their own header instead
						     of (or alongside) the page-level picker. Keep the
						     two blocks in sync when editing either. -->
						<template v-if="dateRangeEnabled && item.dateChip === true" #title-meta>
							<NcActions
								v-model:open="openChipPicker[item.widgetId]"
								:forceMenu="true"
								container="body"
								:data-testid="`cn-dashboard-page-date-chip-${item.widgetId}`"
								:ariaLabel="dateChipName(dashboardRangeChipLabel)"
								class="cn-dashboard-page__date-chip-trigger">
								<template #icon>
									<span class="cn-dashboard-page__date-chip" :title="dateChipTitle">
										{{ dashboardRangeChipLabel }}
									</span>
								</template>
								<NcActionButton
									v-for="preset in effectivePresets"
									:key="preset.id"
									:closeAfterClick="true"
									@click="onChipPresetPick(preset, item)">
									<template #icon>
										<CalendarRange v-if="currentRange.preset === preset.id" :size="16" />
										<span v-else class="cn-dashboard-page__date-chip-preset-spacer" />
									</template>
									{{ preset.label }}
								</NcActionButton>
								<NcActionSeparator />
								<NcActionInput
									type="datetime-local"
									isNativePicker
									:modelValue="toPickerDate(currentRange.from)"
									:label="t('nextcloud-vue', 'From')"
									@update:modelValue="onChipDateInput('from', $event)" />
								<NcActionInput
									type="datetime-local"
									isNativePicker
									:modelValue="toPickerDate(currentRange.to)"
									:label="t('nextcloud-vue', 'To')"
									@update:modelValue="onChipDateInput('to', $event)" />
							</NcActions>
						</template>
						<!-- @slot widget-{widgetId} Per-widget body content (e.g. `#widget-my-work`). Apps inject custom widget rendering here. Scope: `{ item, widget }`. -->
						<slot :name="'widget-' + item.widgetId" :item="item" :widget="getWidgetDef(item.widgetId)" />
					</CnWidgetWrapper>
				</template>

				<!-- Chart widget — manifest-driven apexcharts mount -->
				<template v-else-if="isChart(item)">
					<CnWidgetWrapper
						v-bind="widgetMenuProps(item)"
						:widgetId="item.widgetId"
						:collapsible="isWidgetCollapsible(item)"
						:collapsed="isWidgetCollapsed(item)"
						:class="{ 'cn-dashboard-page__chart-fit': isChartFitted(item) }"
						:title="getWidgetTitle(item)"
						:eyebrow="getWidgetEyebrow(item)"
						:titleTone="getWidgetTitleTone(item)"
						:subtitle="getWidgetSubtitle(item)"
						:iconUrl="getWidgetIconUrl(item)"
						:iconClass="getWidgetIconClass(item)"
						:showTitle="widgetShowTitle(item)"
						:showActions="widgetShowActions(item)"
						:borderless="widgetBorderless(item)"
						:flush="item.flush !== false"
						:buttons="getWidgetButtons(item)"
						:headerLink="getWidgetHeaderLink(item)"
						:headerActions="getWidgetHeaderActions(item)"
						:styleConfig="item.styleConfig || {}"
						:titleIconPosition="getWidgetTitleIconPosition(item)"
						:titleIconColor="getWidgetTitleIconColor(item)"
						:titleIconVariant="getWidgetTitleIconVariant(item)"
						:showRefresh="getWidgetShowRefresh(item)"
						:documentationUrl="getWidgetDocumentationUrl(item)"
						:docsAnchor="getWidgetDocsAnchor(item)"
						@toggleCollapse="onWidgetToggleCollapse(item, $event)"
						@refresh="onWidgetRefresh(item)"
						@requestFeature="onWidgetRequestFeature(item)">
						<template v-if="dateRangeEnabled && (item.dateChip === true || formatChartDateRange(item))" #title-meta>
							<NcActions
								v-model:open="openChipPicker[item.widgetId]"
								:forceMenu="true"
								container="body"
								:data-testid="`cn-dashboard-page-date-chip-${item.widgetId}`"
								:ariaLabel="dateChipName(formatChartDateRange(item) || dashboardRangeChipLabel)"
								class="cn-dashboard-page__date-chip-trigger">
								<template #icon>
									<span class="cn-dashboard-page__date-chip" :title="dateChipTitle">
										{{ formatChartDateRange(item) || dashboardRangeChipLabel }}
									</span>
								</template>
								<NcActionButton
									v-for="preset in effectivePresets"
									:key="preset.id"
									:closeAfterClick="true"
									@click="onChipPresetPick(preset, item)">
									<template #icon>
										<CalendarRange v-if="currentRange.preset === preset.id" :size="16" />
										<span v-else class="cn-dashboard-page__date-chip-preset-spacer" />
									</template>
									{{ preset.label }}
								</NcActionButton>
								<NcActionSeparator />
								<NcActionInput
									type="datetime-local"
									isNativePicker
									:modelValue="toPickerDate(currentRange.from)"
									:label="t('nextcloud-vue', 'From')"
									@update:modelValue="onChipDateInput('from', $event)" />
								<NcActionInput
									type="datetime-local"
									isNativePicker
									:modelValue="toPickerDate(currentRange.to)"
									:label="t('nextcloud-vue', 'To')"
									@update:modelValue="onChipDateInput('to', $event)" />
							</NcActions>
						</template>
						<CnChartWidget
							v-bind="getChartProps(item)"
							:widgetId="item.widgetId"
							:data-source="getWidgetDataSource(item)" />
					</CnWidgetWrapper>
				</template>

				<!-- Stats-block widget — manifest-driven CnStatsBlock with a
				     GraphQL-resolved count via `dataSource`.

				     This used to render WITHOUT CnWidgetWrapper, because
				     CnStatsBlock drew its own grey bordered card and wrapping
				     it produced a double card (outer + inner titles, two
				     boxes). The KPI card is flat as of 2026-08-30, so the
				     opposite is now true: without the wrapper the tile has no
				     chrome at all. It is wrapped like every other widget, and
				     the duplicate title is gone because `stats-block` is
				     registered as a card widget — card widgets default to
				     headerless, so only CnStatsBlock's own title renders. -->
				<template v-else-if="isStatsBlock(item)">
					<CnWidgetWrapper
						v-bind="widgetMenuProps(item)"
						:widgetId="item.widgetId"
						:collapsible="isWidgetCollapsible(item)"
						:collapsed="isWidgetCollapsed(item)"
						:title="getWidgetTitle(item)"
						:eyebrow="getWidgetEyebrow(item)"
						:titleTone="getWidgetTitleTone(item)"
						:subtitle="getWidgetSubtitle(item)"
						:iconUrl="getWidgetIconUrl(item)"
						:iconClass="getWidgetIconClass(item)"
						:showTitle="widgetShowTitle(item)"
						:showActions="widgetShowActions(item)"
						:borderless="widgetBorderless(item)"
						:flush="item.flush !== false"
						:class="{ 'cn-dashboard-page__card-fit': isCardWidget(item) }"
						:buttons="getWidgetButtons(item)"
						:headerLink="getWidgetHeaderLink(item)"
						:headerActions="getWidgetHeaderActions(item)"
						:styleConfig="item.styleConfig || {}"
						:documentationUrl="getWidgetDocumentationUrl(item)"
						:docsAnchor="getWidgetDocsAnchor(item)"
						@toggleCollapse="onWidgetToggleCollapse(item, $event)"
						@refresh="onWidgetRefresh(item)"
						@requestFeature="onWidgetRequestFeature(item)">
						<CnStatsBlockWidget
							v-bind="getStatsBlockProps(item)"
							:title="getWidgetTitle(item)"
							:data-source="getWidgetDataSource(item)" />
					</CnWidgetWrapper>
				</template>

				<!-- Integration widget — resolved from the pluggable
				     integration registry (AD-19 surface fallback). -->
				<template v-else-if="isIntegration(item)">
					<CnWidgetWrapper
						v-bind="widgetMenuProps(item)"
						:widgetId="item.widgetId"
						:collapsible="isWidgetCollapsible(item)"
						:collapsed="isWidgetCollapsed(item)"
						:title="getWidgetTitle(item)"
						:eyebrow="getWidgetEyebrow(item)"
						:titleTone="getWidgetTitleTone(item)"
						:subtitle="getWidgetSubtitle(item)"
						:iconUrl="getWidgetIconUrl(item)"
						:iconClass="getWidgetIconClass(item)"
						:showTitle="widgetShowTitle(item)"
						:showActions="widgetShowActions(item)"
						:borderless="widgetBorderless(item)"
						:flush="item.flush !== false"
						:buttons="getWidgetButtons(item)"
						:headerLink="getWidgetHeaderLink(item)"
						:headerActions="getWidgetHeaderActions(item)"
						:styleConfig="item.styleConfig || {}"
						:titleIconPosition="getWidgetTitleIconPosition(item)"
						:titleIconColor="getWidgetTitleIconColor(item)"
						:titleIconVariant="getWidgetTitleIconVariant(item)"
						:showRefresh="getWidgetShowRefresh(item)"
						:documentationUrl="getWidgetDocumentationUrl(item)"
						:docsAnchor="getWidgetDocsAnchor(item)"
						@toggleCollapse="onWidgetToggleCollapse(item, $event)"
						@refresh="onWidgetRefresh(item)"
						@requestFeature="onWidgetRequestFeature(item)">
						<!-- Mount-mode integration leaf (openregister#2127):
						     rendered through CnLeafMountHost so a cross-Vue-major
						     leaf mounts its own framework into a bare element. -->
						<CnLeafMountHost
							v-if="isMountIntegration(item)"
							:provider="integrationProviderFor(item)"
							:mountProps="getIntegrationMountProps(item)" />
						<component
							:is="resolveIntegrationWidget(item)"
							v-else-if="resolveIntegrationWidget(item)"
							v-bind="getIntegrationProps(item)" />
						<div v-else class="cn-dashboard-page__unknown">
							{{ unavailableLabel }}
						</div>
					</CnWidgetWrapper>
				</template>

				<!-- NC Dashboard API widget -->
				<template v-else-if="isNcWidget(item)">
					<CnWidgetWrapper
						v-bind="widgetMenuProps(item)"
						:widgetId="item.widgetId"
						:collapsible="isWidgetCollapsible(item)"
						:collapsed="isWidgetCollapsed(item)"
						:title="getWidgetTitle(item)"
						:eyebrow="getWidgetEyebrow(item)"
						:titleTone="getWidgetTitleTone(item)"
						:subtitle="getWidgetSubtitle(item)"
						:iconUrl="getWidgetIconUrl(item)"
						:iconClass="getWidgetIconClass(item)"
						:showTitle="widgetShowTitle(item)"
						:showActions="widgetShowActions(item)"
						:buttons="getWidgetButtons(item)"
						:headerLink="getWidgetHeaderLink(item)"
						:headerActions="getWidgetHeaderActions(item)"
						:styleConfig="item.styleConfig || {}"
						:showRefresh="getWidgetShowRefresh(item)"
						:documentationUrl="getWidgetDocumentationUrl(item)"
						:docsAnchor="getWidgetDocsAnchor(item)"
						:loading="isWidgetLoading(item, true)"
						:placeholder="widgetPlaceholder(item)"
						@toggleCollapse="onWidgetToggleCollapse(item, $event)"
						@refresh="onWidgetRefresh(item)"
						@requestFeature="onWidgetRequestFeature(item)">
						<CnWidgetRenderer
							:widget="getWidgetDef(item.widgetId)"
							:unavailableText="unavailableLabel"
							@loaded="onWidgetLoaded(item)" />
					</CnWidgetWrapper>
				</template>

				<!-- Dashboard widget library (cn-widget-library): a widget whose
				     `type` is registered in dashboardWidgetRegistry renders here —
				     this is how catalog widgets added via "Add widget…" appear. -->
				<template v-else-if="registryRenderer(item)">
					<CnWidgetWrapper
						v-bind="widgetMenuProps(item)"
						:widgetId="item.widgetId"
						:collapsible="isWidgetCollapsible(item)"
						:collapsed="isWidgetCollapsed(item)"
						:title="getWidgetTitle(item)"
						:eyebrow="getWidgetEyebrow(item)"
						:titleTone="getWidgetTitleTone(item)"
						:subtitle="getWidgetSubtitle(item)"
						:showTitle="widgetShowTitle(item)"
						:showActions="widgetShowActions(item)"
						:showRefresh="getWidgetShowRefresh(item)"
						:borderless="widgetBorderless(item)"
						:flush="item.flush !== false"
						:titleIconPosition="getWidgetTitleIconPosition(item)"
						:titleIconColor="getWidgetTitleIconColor(item)"
						:titleIconVariant="getWidgetTitleIconVariant(item)"
						:class="{ 'cn-dashboard-page__card-fit': isCardWidget(item) }"
						:buttons="getWidgetButtons(item)"
						:headerLink="getWidgetHeaderLink(item)"
						:headerActions="getWidgetHeaderActions(item)"
						:styleConfig="item.styleConfig || {}"
						:documentationUrl="getWidgetDocumentationUrl(item)"
						:docsAnchor="getWidgetDocsAnchor(item)"
						:loading="isWidgetLoading(item, rendererReportsLoaded(registryRenderer(item)))"
						:placeholder="widgetPlaceholder(item)"
						@toggleCollapse="onWidgetToggleCollapse(item, $event)"
						@refresh="onWidgetRefresh(item)"
						@requestFeature="onWidgetRequestFeature(item)">
						<!-- Opt-in per-widget date chip (`layout[].dateChip: true`) for
						     registered card widgets (stat / gauge / delta). Same popover
						     and SHARED dashboard range as the custom-widget chip above; it
						     lets an abstract KPI tile carry its own period selector. Requires
						     the widget header (`showTitle !== false`). Keep in sync with the
						     custom-slot chip block. -->
						<template v-if="(dateRangeEnabled && item.dateChip === true) || widgetHeaderCount(item) !== null" #title-meta>
							<!-- The total a registry widget reported (`headerCount`), a chip after the title. -->
							<span
								v-if="widgetHeaderCount(item) !== null"
								class="cn-dashboard-page__widget-count"
								data-testid="cn-dashboard-widget-header-count">{{ widgetHeaderCount(item) }}</span>
							<NcActions
								v-if="dateRangeEnabled && item.dateChip === true"
								v-model:open="openChipPicker[item.widgetId]"
								:forceMenu="true"
								container="body"
								:data-testid="`cn-dashboard-page-date-chip-${item.widgetId}`"
								:ariaLabel="dateChipName(dashboardRangeChipLabel)"
								class="cn-dashboard-page__date-chip-trigger">
								<template #icon>
									<span class="cn-dashboard-page__date-chip" :title="dateChipTitle">
										{{ dashboardRangeChipLabel }}
									</span>
								</template>
								<NcActionButton
									v-for="preset in effectivePresets"
									:key="preset.id"
									:closeAfterClick="true"
									@click="onChipPresetPick(preset, item)">
									<template #icon>
										<CalendarRange v-if="currentRange && currentRange.preset === preset.id" :size="16" />
										<span v-else class="cn-dashboard-page__date-chip-preset-spacer" />
									</template>
									{{ preset.label }}
								</NcActionButton>
								<NcActionSeparator />
								<NcActionInput
									type="datetime-local"
									isNativePicker
									:modelValue="toPickerDate(currentRange && currentRange.from)"
									:label="t('nextcloud-vue', 'From')"
									@update:modelValue="onChipDateInput('from', $event)" />
								<NcActionInput
									type="datetime-local"
									isNativePicker
									:modelValue="toPickerDate(currentRange && currentRange.to)"
									:label="t('nextcloud-vue', 'To')"
									@update:modelValue="onChipDateInput('to', $event)" />
							</NcActions>
						</template>
						<!-- `widget-id` reaches the renderer's own refresh
						     subscription (useEndpointSource matches it against
						     `cn:widget:refresh` payloads) — the chrome above
						     broadcasts with the same id. -->
						<!-- A renderer that reports its own header (`header` event:
						     `{ link, note, action }`, e.g. record-list's "3 in total"),
						     as on a detail page. -->
						<template v-if="widgetHeaderPill(item) || widgetHeaderNote(item) || widgetHeaderAction(item)" #actions>
							<CnStatusBadge
								v-if="widgetHeaderPill(item)"
								:label="widgetHeaderPill(item).label"
								:variant="widgetHeaderPill(item).variant"
								data-testid="cn-dashboard-widget-header-pill" />
							<span
								v-if="widgetHeaderNote(item)"
								class="cn-dashboard-page__widget-note"
								data-testid="cn-dashboard-widget-header-note">{{ widgetHeaderNote(item) }}</span>
							<button
								v-if="widgetHeaderAction(item)"
								type="button"
								class="cn-dashboard-page__widget-action"
								data-testid="cn-dashboard-widget-header-action"
								@click="widgetHeaderAction(item).run()">
								{{ widgetHeaderAction(item).label }}
							</button>
						</template>
						<component
							:is="registryRenderer(item)"
							:widgetId="item.widgetId"
							:content="registryWidgetBindings(item)"
							v-bind="{ ...registryWidgetProps(item), ...containerBindings(item), ...cellChromeBindings(item) }"
							v-on="widgetListeners(item, rendererReportsLoaded(registryRenderer(item)))" />
					</CnWidgetWrapper>
				</template>

				<!-- Unknown widget fallback -->
				<CnWidgetWrapper
					v-else
					v-bind="widgetMenuProps(item)"
					:title="getWidgetTitle(item)"
					:eyebrow="getWidgetEyebrow(item)"
					:titleTone="getWidgetTitleTone(item)"
					:subtitle="getWidgetSubtitle(item)"
					:showTitle="widgetShowTitle(item)"
					:showRefresh="false">
					<div class="cn-dashboard-page__unknown">
						{{ unavailableLabel }}
					</div>
				</CnWidgetWrapper>
			</template>
		</CnDashboardGrid>

		<!-- The chosen view has nothing to draw: say so in the region, never
		     leave a blank area under the switch. -->
		<div
			v-if="gridSectionsShown && viewIsEmpty"
			:id="viewRegionId"
			role="region"
			:aria-label="activeView ? activeView.label : null"
			class="cn-page-view-region cn-page-view-region--empty"
			data-testid="cn-dashboard-page-view-empty">
			<CnEmptyContent :description="viewEmptyText">
				<template #icon>
					<ViewDashboardOutline :size="48" />
				</template>
			</CnEmptyContent>
		</div>

		<!-- Every widget the page declares is hidden for this reader (each
		     visibleWhen answered false, such as a role audience): say so,
		     never leave the page blank under its header. -->
		<div
			v-if="gridSectionsShown && pageIsHiddenForReader"
			class="cn-dashboard-page__empty"
			data-testid="cn-dashboard-page-hidden-for-reader">
			<CnEmptyContent
				:name="t('nextcloud-vue', 'Nothing to show')"
				:description="t('nextcloud-vue', 'You only see the items for your groups')">
				<template #icon>
					<ViewDashboardOutline :size="48" />
				</template>
			</CnEmptyContent>
		</div>

		<!-- Declarative in-body sections, `placement: "after-grid"` — host-app
		     section components rendered BELOW the widget grid. -->
		<CnBodySections
			v-if="hasBodyWidgets"
			:sections="bodyWidgets"
			:context="sectionContext"
			placement="after-grid"
			data-testid="cn-dashboard-body-sections-after-grid" />

		<!-- Declarative in-body sections, `placement: "end"` (the default
		     placement) — the last body content. Sections with no `placement`
		     (or an explicit `end`) land here; `before-grid` / `after-grid` are
		     filtered out so each section renders exactly once. -->
		<CnBodySections
			v-if="hasBodyWidgets"
			:sections="endPlacementSections"
			:context="sectionContext"
			:placement="null"
			data-testid="cn-dashboard-body-sections-end" />

		<!-- Per-widget style/config editor (ADR-041). Opened by the
		     per-widget configure cog while editing; the modal's own Delete
		     button removes the widget. -->
		<CnWidgetStyleEditorModal
			v-if="showWidgetConfig"
			:show="showWidgetConfig"
			:widget="configWidget"
			:deletable="true"
			@save="onWidgetConfigSave"
			@delete="onWidgetConfigDelete"
			@close="showWidgetConfig = false" />
	</div>
</template>

<script>
import { getCurrentUser } from '@nextcloud/auth'
import { emit as emitOnBus, subscribe, unsubscribe } from '@nextcloud/event-bus'
import { getCanonicalLocale, translate as t } from '@nextcloud/l10n'
import { NcActionButton, NcActionInput, NcActionLink, NcActions, NcActionSeparator, NcButton, NcLoadingIcon, NcSelect } from '@nextcloud/vue'
import { defineAsyncComponent, getCurrentInstance, inject, provide, ref, watch } from 'vue'
import CalendarRange from 'vue-material-design-icons/CalendarRange.vue'
import Check from 'vue-material-design-icons/Check.vue'
import Cog from 'vue-material-design-icons/Cog.vue'
import Download from 'vue-material-design-icons/Download.vue'
import Pencil from 'vue-material-design-icons/Pencil.vue'
import Refresh from 'vue-material-design-icons/Refresh.vue'
import Restore from 'vue-material-design-icons/Restore.vue'
import ViewDashboardEditOutline from 'vue-material-design-icons/ViewDashboardEditOutline.vue'
import ViewDashboardOutline from 'vue-material-design-icons/ViewDashboardOutline.vue'
import CnBodySections from '../CnBodySections/CnBodySections.vue'
import CnBuildiqEditButton from '../CnBuildiqEditButton/CnBuildiqEditButton.vue'
import CnChartWidget from '../CnChartWidget/CnChartWidget.vue'
import CnDashboardGrid from '../CnDashboardGrid/CnDashboardGrid.vue'
import CnDateRangePicker, { DEFAULT_DATE_RANGE_PRESETS, resolvePresetWindow, translatePresetLabel } from '../CnDateRangePicker/CnDateRangePicker.vue'
import CnEmptyContent from '../CnEmptyContent/CnEmptyContent.vue'
import CnKpiGrid from '../CnKpiGrid/CnKpiGrid.vue'
import CnHeaderTrail from '../CnPageHeader/CnHeaderTrail.vue'
import CnSegmentedControl from '../CnSegmentedControl/CnSegmentedControl.vue'
import CnStatsBlockWidget from '../CnStatsBlockWidget/CnStatsBlockWidget.vue'
import CnStatusBadge from '../CnStatusBadge/CnStatusBadge.vue'
import CnTileWidget from '../CnTileWidget/CnTileWidget.vue'
import CnWidgetIcon from '../CnWidgetGrid/CnWidgetIcon.vue'
import CnWidgetRefItem from '../CnWidgetRefItem/CnWidgetRefItem.vue'
import CnWidgetRenderer from '../CnWidgetRenderer/CnWidgetRenderer.vue'
import CnWidgetWrapper from '../CnWidgetWrapper/CnWidgetWrapper.vue'
import { fetchSharedResponse, interpolateUrlTokens } from '../../composables/useEndpointSource.js'
import { useIntegrationRegistry } from '../../composables/useIntegrationRegistry.js'
import { normalizeLook } from '../../composables/useLook.js'
import { pageFilters } from '../../mixins/pageFilters.js'
import { pageViews } from '../../mixins/pageViews.js'
import { mergeUserLayout, resolveUserLayoutApi } from '../../store/plugins/dashboardLayouts.js'
import { headerActionAsLink } from '../../utils/actionLink.js'
import { dispatchAction } from '../../utils/actionsDispatcher.js'
import { isAppInstalled } from '../../utils/appInstalled.js'
import { normalizeAutoRefresh } from '../../utils/autoRefresh.js'
import { widgetHeaderLink } from '../../utils/contentHeaderLink.js'
import { downloadFileName, downloadPlanEntry, readDownloadRows, saveTextFile, toCsv } from '../../utils/dashboardDownload.js'
import { getDashboardColumnOpts } from '../../utils/dashboardPlacement.js'
import { pickDeclaredProps } from '../../utils/declaredProps.js'
import { fillConfigTokens } from '../../utils/fillConfigTokens.js'
import { fillTemplate } from '../../utils/fillTemplate.js'
import { HEADING_LEVEL } from '../../utils/headingLevel.js'
import { generatedPageFilterOptions, periodText, rangePeriodText } from '../../utils/periodOptions.js'
import { resolveWidgetPlaceholder } from '../../utils/resolveWidgetPlaceholder.js'
import { userLocale } from '../../utils/userLocale.js'
import { compareVisibleWhen, evaluateVisibleWhen, evaluateWorkspaceCondition, isComposition, isNegation, isWorkspaceCondition, namesConditionSubject, readVisibleWhenValue } from '../../utils/visibleWhen.js'
import { resolveWidgetHeaderActions } from '../../utils/widgetHeaderActions.js'
import { getTranslatableContentPaths, readWidgetReaderLanguage, resolveWidgetContent, resolveWidgetText, WIDGET_READER_LANGUAGE } from '../../utils/widgetText.js'
import { canonicalWidgetType } from '../../utils/widgetTypeAliases.js'
import { workspaceDefaults } from '../../utils/workspaceDefaults.js'
import { CnActionButtons } from '../CnActionButtons/index.js'
import { CnActionsMenu } from '../CnActionsMenu/index.js'
import { CnIcon } from '../CnIcon/index.js'
import { CnLeafMountHost } from '../CnLeafMountHost/index.js'
import { BUILT_IN_WIDGETS } from '../CnWidgetGrid/builtInWidgets.js'
import { getWidgetTypeEntry } from '../CnWidgetGrid/dashboardWidgetRegistry.js'

// Registers the dashboard widget catalog (stat, delta, gauge, ...) whenever this
// page's chunk loads, so a fresh dashboard does not depend on the app's main.js.
import '../CnWidgetGrid/registerDashboardWidgets.js'

/** Surfaces understood by the pluggable integration registry (AD-19). */
// The layout panel loads when the user first opens it (`layoutPanel`).
const CnDashboardLayoutPanel = defineAsyncComponent(() => import('../CnDashboardLayoutPanel/CnDashboardLayoutPanel.vue').then((m) => m.default))
// The notifications badge loads on a page that asks for it (`notificationsBadge`).
const CnNotificationsBadge = defineAsyncComponent(() => import('../CnNotificationsBadge/CnNotificationsBadge.vue').then((m) => m.default))
// The style editor renders only while a widget is being configured, so it loads then.
const CnWidgetStyleEditorModal = defineAsyncComponent(() => import('../../dialogs/CnWidgetStyleEditorModal.vue').then((m) => m.default))

const INTEGRATION_SURFACES = ['user-dashboard', 'app-dashboard', 'detail-page', 'single-entity']

/**
 * Subset of `widgetDef.props` keys that the chart widget dispatcher
 * forwards to CnChartWidget. Unknown keys on `props` are ignored so
 * the manifest stays forward-compatible (e.g. `dataSource` is
 * round-tripped through manifest validators but not yet read here).
 *
 * `chartKind` is renamed to `type` because apexcharts' own component
 * prop is also called `type`, and `widgetDef.type` already means
 * "dispatcher selector" in this file.
 */
const CHART_PROP_KEYS = [
	'series',
	'categories',
	'labels',
	'options',
	'colors',
	'toolbar',
	'legend',
	'height',
	'width',
	'unavailableLabel',
	// Display passthrough (Wave 1, nextcloud-vue#91): additive presentation
	// keys forwarded verbatim to CnChartWidget.
	'horizontal',
	'legendPosition',
	'legendValues',
	'valueFormat',
	// Value-axis baseline guard: lets a manifest opt a chart out of the
	// zero-baseline default (`'fit'`) when its series lives far from zero.
	'valueAxisBaseline',
	'colorMap',
	'emptyLabel',
	// In-widget view switcher (Wave 3, nextcloud-vue#91): named display
	// views toggling which series / value format render.
	'views',
	// Endpoint data binding (Wave 2, nextcloud-vue#91): WITHOUT this key the
	// chart's endpointSource never reaches CnChartWidget on a dashboard
	// surface (getChartProps only forwards this allowlist), so the fleet's
	// trend charts silently render empty. `dataSource` is forwarded
	// separately via the template's :data-source binding (getWidgetDataSource),
	// so the Wave-3 aggregate/drilldown inside it already flow through.
	'endpointSource',
	// `bar-list` / `matrix` presentation keys.
	'barMax',
	'barValueAtEnd',
	'barListWide',
	'barListAvatars',
	'barListFilter',
	'barListTotal',
	'barNorm',
	'barListWeighted',
	'matrixLabelWidth',
	'matrixColumnMinWidth',
	'footnote',
	'highlight',
	'cellSource',
	'emptyCellLabel',
	// A norm line and month categories on a line chart (DqDoorlooptijd).
	'referenceLines',
	'categoryFormat',
]

/**
 * CnDashboardPage — Top-level dashboard page component.
 *
 * The dashboard equivalent of CnIndexPage. Renders a configurable grid
 * of widgets from a `widgets` definition array and a `layout` array.
 *
 * Widget types (priority order, first match wins):
 * 1. **Tile** — Items with `type: 'tile'` render as quick-access tiles
 * 2. **Custom slot** — App provides rendering via `#widget-{widgetId}`
 *    (escape hatch — beats every built-in branch when a slot exists)
 * 3. **Chart** — Items with `type: 'chart'` mount CnChartWidget; chart
 *    inputs (chartKind, series, options, …) ride `widgetDef.props`,
 *    plus an optional `dataSource` block resolves `series` /
 *    `categories` from a GraphQL query.
 * 4. **Stats-block** — Items with `type: 'stats-block'` mount
 *    CnStatsBlockWidget; the count comes from `widgetDef.dataSource`
 *    (shorthand `{ register, schema, filter?, aggregate: 'count' }`
 *    or raw GraphQL `{ graphql: { query, variables?, selectors } }`).
 * 5. **NC Dashboard API** — Widgets with `itemApiVersions` auto-rendered
 * 6. **Unknown fallback** — `unavailableLabel` text inside a wrapper
 *
 * Basic usage with custom widgets
 * ```vue
 * <CnDashboardPage
 *   title="Dashboard"
 *   :widgets="widgetDefs"
 *   :layout="savedLayout"
 *   @layout-change="saveLayout">
 *   <template #widget-cases-by-status="{ item }">
 *     <StatusChart :data="statusData" />
 *   </template>
 *   <template #widget-my-work="{ item }">
 *     <MyWorkList :items="workItems" />
 *   </template>
 * </CnDashboardPage>
 * ```
 *
 * With NC Dashboard API widgets
 * ```vue
 * <CnDashboardPage
 *   title="Dashboard"
 *   :widgets="[...appWidgets, ...ncWidgets]"
 *   :layout="layout"
 *   @layout-change="saveLayout" />
 * ```
 *
 * With manifest-driven chart widgets (no consumer code required)
 * ```js
 * const widgets = [{
 *   id: 'sla-trend',
 *   title: 'SLA trend',
 *   type: 'chart',
 *   props: {
 *     chartKind: 'line',                 // line|bar|donut|area|pie|radialBar
 *     series: [{ name: 'SLA %', data: [82, 85, 88, 91] }],
 *     categories: ['Q1', 'Q2', 'Q3', 'Q4'],
 *     options: { stroke: { width: 3 } }, // deep-merged with defaults
 *     // dataSource is reserved for a future cycle — round-tripped
 *     // through manifest validators but not yet read at render time:
 *     // dataSource: { url: '/index.php/apps/myapp/api/charts/sla' }
 *     // dataSource: { register: 'cases', schema: 'case',
 *     //               groupBy: 'caseType', aggregate: 'count' }
 *   },
 * }]
 * ```
 */

const listenersByPage = new WeakMap()

const withoutCreateByContent = new WeakMap()

/**
 * The content with `allowCreate: false`, one copy per content object: a new
 * copy on every render gave every widget a new `content` prop, so each page
 * render re-rendered every widget (dossiq My work: 18 renders per widget per
 * load). The copy is made again when a value of the content changed in place.
 *
 * @param {object} content The widget content.
 * @return {object} The content without the Add footer.
 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-widget-keeps-its-content-object-between-renders
 */
function withoutCreate(content) {
	if (!content || typeof content !== 'object') {
		return { ...content, allowCreate: false }
	}
	const kept = withoutCreateByContent.get(content)
	const keys = Object.keys(content)
	if (kept && Object.keys(kept).length === keys.length + 1 && keys.every((key) => kept[key] === content[key])) {
		return kept
	}
	const copy = { ...content, allowCreate: false }
	withoutCreateByContent.set(content, copy)
	return copy
}

const filledByContent = new WeakMap()

/**
 * `fillConfigTokens` once per content object and config, so a widget whose
 * content names a setting keeps one content object between renders.
 *
 * @param {object} content The widget content.
 * @param {object} config The app config.
 * @return {object} The filled content.
 */
function filledContent(content, config) {
	if (!content || typeof content !== 'object') {
		return content
	}
	const key = JSON.stringify(config)
	const cached = filledByContent.get(content)
	if (cached && cached.key === key) {
		return cached.value
	}
	const value = fillConfigTokens(content, config)
	filledByContent.set(content, { key, value })
	return value
}

/**
 * The event-bus event that makes a dashboard read its `descriptionSource`
 * again, for a header line that follows something the reader changes on the
 * page (an availability toggle).
 */
const DESCRIPTION_REFRESH_EVENT = 'cn:dashboard:description-refresh'

/** Longest a page refresh (`autoRefresh`) waits on its widgets' reads. */
const AUTO_REFRESH_MAX_WAIT_MS = 15000

/** The KPI row is held at most this long while its widgets load, in ms. */
const KPI_ROW_HOLD_MS = 4000

/** How often the held KPI row checks whether its widgets have drawn, in ms. */
const KPI_ROW_CHECK_MS = 50

/** Wait this long after the release before remembering the KPI row's height, in ms. */
const KPI_ROW_SAVE_DELAY_MS = 1500

/** Where KPI row heights are kept in localStorage, before the page's key. */
const KPI_ROW_STORAGE_PREFIX = 'cn-kpi-row-height:'

/**
 * The viewport width bucket a remembered KPI row height holds for.
 *
 * @return {number} The width in 100px steps, or 0 without a window.
 */
function kpiViewportBucket() {
	return typeof window !== 'undefined' && Number.isFinite(window.innerWidth) ? Math.round(window.innerWidth / 100) : 0
}

/**
 * The remembered KPI row height for a page, when saved at the same viewport width.
 *
 * @spec openspec/specs/dashboard-page/spec.md#requirement-the-kpi-row-starts-at-its-remembered-height
 * @param {string} key The page key (empty: none).
 * @return {number|null} The height in px, or null.
 */
export function readKpiRowHeight(key) {
	if (!key) {
		return null
	}
	try {
		const saved = JSON.parse(window.localStorage.getItem(KPI_ROW_STORAGE_PREFIX + key) || 'null')
		return saved && saved.width === kpiViewportBucket() && Number.isFinite(saved.height) && saved.height > 0 ? Math.round(saved.height) : null
	} catch {
		return null
	}
}

/**
 * Remember a page's KPI row height (`readKpiRowHeight` reads it).
 *
 * @param {string} key The page key (empty: none).
 * @param {number} height The height in px.
 * @return {void}
 */
export function writeKpiRowHeight(key, height) {
	if (!key || !Number.isFinite(height) || height <= 0) {
		return
	}
	try {
		window.localStorage.setItem(KPI_ROW_STORAGE_PREFIX + key, JSON.stringify({ width: kpiViewportBucket(), height: Math.round(height) }))
	} catch {
		// Storage full or blocked: the next visit starts unheld, as before.
	}
}

export default {
	name: 'CnDashboardPage',

	components: {
		CnHeaderTrail,
		CnStatusBadge,
		NcActions,
		NcActionButton,
		NcActionLink,
		CnIcon,
		NcActionInput,
		NcActionSeparator,
		NcButton,
		CnEmptyContent,
		NcLoadingIcon,
		NcSelect,
		Pencil,
		Restore,
		Check,
		Cog,
		CalendarRange,
		ViewDashboardOutline,
		Refresh,
		ViewDashboardEditOutline,
		Download,
		CnDashboardGrid,
		CnDashboardLayoutPanel,
		CnNotificationsBadge,
		CnWidgetWrapper,
		CnWidgetRenderer,
		CnTileWidget,
		CnChartWidget,
		CnStatsBlockWidget,
		CnWidgetRefItem,
		CnBodySections,
		CnDateRangePicker,
		CnActionsMenu,
		CnActionButtons,
		CnBuildiqEditButton,
		CnWidgetStyleEditorModal,
		CnLeafMountHost,
		CnSegmentedControl,
		CnKpiGrid,
		CnWidgetIcon,
	},

	mixins: [pageFilters, pageViews],

	inject: {
		/**
		 * Buildiq in-app edit state (ADR-041), provided by CnAppRoot as a ref.
		 * When true the dashboard grid becomes drag/resize/remove-able even
		 * without the consumer's own `allowEdit` toggle.
		 */
		cnEditingBody: { default: false },
		/**
		 * Reactive AI context holder provided by CnAppRoot. Overwritten
		 * on created() and watched for prop changes. Reset on beforeUnmount().
		 */
		cnAiContext: { default: null },
		/** The app manifest, provided by CnAppRoot; its `runtime.user.primaryRole` picks the `descriptionByRole` line. */
		cnManifest: { default: null },
		/**
		 * Consumer widget registry provided by CnAppRoot — the SAME injection
		 * CnWidgetGrid and CnDetailPage read, so an app-registered widget
		 * resolves identically on all three surfaces (REQ-MVR-005: a custom
		 * widget overrides a built-in of the same name).
		 */
		cnRegistry: { default: () => ({}) },
		/** The reader's language and the dashboard's primary language, from the host. */
		cnWidgetReaderLanguage: { from: WIDGET_READER_LANGUAGE, default: null },
		/**
		 * The page's action dispatcher, provided by CnPageRenderer: a card's
		 * header action runs through it, so `open-modal` reaches the app's
		 * registry dialogs, as on a detail page. Null outside the renderer.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-dashboard-card-header-action-dispatches-through-the-page
		 * @spec openspec/specs/widget-header-action-tonal/spec.md#requirement-a-dashboard-card-header-action-reads-the-page-filters
		 */
		cnDispatchAction: { default: null },
		/**
		 * Host translate function provided by CnAppRoot as
		 * `cnTranslate: this.translate` (bound to the host app's id). The
		 * manifest-authored page title/description are run through it.
		 * Defaults to an identity function so an untranslated key renders
		 * as itself.
		 */
		cnTranslate: { default: () => (key) => key },
		/**
		 * The look the app is drawn in (`board` or `nextcloud`), provided by
		 * CnAppRoot. The board look draws the screens' dashboard header, period
		 * group and KPI row.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-the-board-dashboard-header
		 */
		cnLook: { default: 'nextcloud' },
	},

	/**
	 * Expose the authored (untranslated) widget titles to descendants.
	 *
	 * CnActionsMenu needs the English source for the bug-report deep link, but
	 * it sits inside CnWidgetWrapper inside the widget renderer — threading a
	 * second title prop would mean touching every one of the ~20 renderers and
	 * relying on each to forward it. An inject resolves by widget id instead,
	 * and degrades to '' where no dashboard provides it.
	 *
	 * @return {object} The provided resolver.
	 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-offers-page-environment-and-app-data
	 */
	provide() {
		return {
			cnWidgetTitleSource: (widgetId) => this.getWidgetTitleSource(widgetId),
			// The widget's manifest type, which a bug report names.
			cnWidgetTypeSource: (widgetId) => String(this.getWidgetDef(widgetId)?.type || ''),
			// The page id, for widgets that key per-person state by dashboard (notepad).
			cnDashboardPageId: () => this.resolvedPageId,
			// The page's one `descriptionSource` read, shared with a header
			// component that needs the same answer (pipelinq's availability
			// toggle reads the same state endpoint): null for any other url.
			cnDescriptionSourceRead: (url) => this.sharedDescriptionRead(url),
			// Widget titles sit one level under the page title: h1 in the board
			// look, h2 in the Nextcloud look and as the hidden title.
			[HEADING_LEVEL]: () => (this.showHeader && this.title && this.isBoardLook ? 2 : 3),
		}
	},

	props: {
		/** Page title */
		title: {
			type: String,
			default: '',
		},

		/**
		 * A breadcrumb under the title (manifest `config.breadcrumb`): one
		 * crumb `{ label, route?, params?, href?, icon?, separator? }` or a
		 * list; the title follows as the current crumb. Drawn as the detail
		 * header's breadcrumb row. Null (the default) draws none.
		 *
		 * @type {object|Array<object>|null}
		 * @spec openspec/specs/page-header/spec.md#requirement-a-list-dashboard-or-settings-page-can-show-a-breadcrumb-and-a-meta-note
		 */
		breadcrumb: {
			type: [Object, Array],
			default: null,
		},

		/**
		 * A note after the breadcrumb and a middle dot (manifest `config.headerMeta`).
		 *
		 * @spec openspec/specs/page-header/spec.md#requirement-a-list-dashboard-or-settings-page-can-show-a-breadcrumb-and-a-meta-note
		 */
		headerMeta: {
			type: String,
			default: '',
		},

		/**
		 * Pills at the start of the line under the title (manifest
		 * `config.headerPills`): `[{ label, variant?, when? }]`, `when` a
		 * workspace condition; a pill without one always shows.
		 *
		 * @spec openspec/specs/dashboard-header-pills/spec.md#requirement-a-dashboard-can-open-its-description-line-with-pills
		 * @type {Array<{label: string, variant?: string, when?: object}>}
		 */
		headerPills: {
			type: Array,
			default: () => [],
		},

		/**
		 * Titles that replace `title` while a page control's value holds
		 * (manifest `config.titleWhen`): `[{ when, title }]`, `when` a workspace
		 * condition (`{ workspace, op?, value? }`) and `title` a template whose
		 * `{workspace.<key>}` reads the page's workspace ("Gesprek met
		 * {workspace.selectedClientName}" while a call is on, PqWerkplekKlant).
		 * The first entry whose condition holds and whose tokens all fill wins.
		 *
		 * @spec openspec/specs/dashboard-title-from-workspace/spec.md#requirement-a-dashboard-title-can-follow-the-pages-workspace
		 * @type {Array<{when: object, title: string}>}
		 */
		titleWhen: {
			type: Array,
			default: () => [],
		},

		/**
		 * Layouts that replace `layout` while a page control's value holds
		 * (manifest `config.layoutWhen`): `[{ when, layout }]`, `when` a
		 * workspace condition (`{ workspace, op?, value? }`) as in `titleWhen`.
		 * The first entry whose condition holds draws its own arrangement of
		 * the page's widgets (PqWerkplekKlant: three columns while a call is
		 * on). Editing the page shows the page's own layout.
		 *
		 * @spec openspec/specs/dashboard-layout-when/spec.md#requirement-a-dashboard-can-arrange-its-cards-by-the-pages-workspace
		 * An entry can carry `gridColumnWeights` for its own layout.
		 *
		 * @type {Array<{when: object, layout: Array<object>, gridColumnWeights?: Array<object>}>}
		 */
		layoutWhen: {
			type: Array,
			default: () => [],
		},

		/** Page description (shown below title) */
		description: {
			type: String,
			default: '',
		},

		/**
		 * The description line per role (manifest `config.descriptionByRole`):
		 * `{ <role>: text }`, read against `manifest.runtime.user.primaryRole`.
		 * The reader's role line replaces `description`; a role without an
		 * entry keeps `description`.
		 *
		 * @type {{[role: string]: string}}
		 */
		descriptionByRole: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Where the `{school}` token of a description line gets its name (manifest
		 * `config.descriptionSchool`): `{ register, schema, nameProperty?, without? }`.
		 * When the schema holds exactly one object, the token is replaced by its
		 * `nameProperty` (default `name`). With none, several or a failed read, the
		 * line of the role in `without` (`{ <role>: text }`) shows; a role without
		 * one shows its line with the token and the space before it dropped.
		 *
		 * @type {{register: string, schema: string, nameProperty?: string, without?: {[role: string]: string}}|null}
		 */
		descriptionSchool: {
			type: Object,
			default: null,
		},

		/**
		 * The description read from an app endpoint (manifest
		 * `config.descriptionSource`): `{ url, path? }`, the text at `path`
		 * (default `text`) of the answer replaces `description` once it
		 * arrives (PqMijnWerk "negen items liggen bij jou: ..."). An unreadable
		 * answer keeps `description`.
		 *
		 * @spec openspec/specs/dashboard-description-source/spec.md#requirement-a-dashboards-description-can-come-from-an-endpoint
		 * @type {{url: string, path?: string}|null}
		 */
		descriptionSource: {
			type: Object,
			default: null,
		},

		/**
		 * Whether the header row renders: title, description, header actions
		 * and the edit toggle. `false` (manifest `config.showHeader: false`)
		 * drops it for a page whose first widget is its heading; the title
		 * then renders visually hidden so the page keeps an accessible name.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-dashboard-page-can-hide-its-header
		 */
		showHeader: {
			type: Boolean,
			default: true,
		},

		/**
		 * The ids of the widgets that form the KPI row above the grid
		 * (manifest `config.kpiRow`). They render in an auto-fit CnKpiGrid and
		 * are left out of the GridStack grid and of the emitted layout. An id
		 * that names no widget is skipped with a development warning.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-kpi-row-above-the-grid
		 * @type {Array<string>}
		 */
		kpiRow: {
			type: Array,
			default: () => [],
		},

		/**
		 * The columns of the KPI row (manifest `config.kpiColumns`): 2, 3 or 4
		 * at full width (PqLoyaliteit draws eight tiles in two rows of four),
		 * or `"auto"` for as many 200px columns as fit.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-kpi-row-can-have-a-fixed-number-of-columns
		 * @type {number|string}
		 */
		kpiColumns: {
			type: [Number, String],
			default: 'auto',
			validator: (v) => [2, 3, 4, 'auto'].includes(v),
		},

		/**
		 * Greet the reader in the header subtitle (manifest `config.greeting`):
		 * `true` (or `"first"`) writes "Good afternoon, Pieter · Monday 5
		 * October 2026", `"full"` uses the whole display name. The page
		 * `description`, when set, follows after another middle dot. Off by
		 * default: the subtitle is the description alone, as before.
		 * `"date"` leads with the date alone, and `{ label }` puts the
		 * translated label where the greeting would be ("Customer contact ·
		 * Wednesday 7 October 2026 · ...").
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-the-header-subtitle-can-greet-the-reader
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-the-header-subtitle-can-lead-with-a-label-or-the-date
		 * @type {boolean|string|object}
		 */
		greeting: {
			type: [Boolean, String, Object],
			default: false,
		},

		/**
		 * Links drawn as small pills on the switch row under the header
		 * (manifest `config.viewLinks`), as DqMijnWerk's "Uw wachtrij / Aan
		 * mij toegewezen / Dag afsluiten". Each `{ label, icon?, route?,
		 * href? }`: `route` is a route name or a `{ name, params?, query? }`
		 * location, `href` a plain URL; `label` goes through the host
		 * translate function. An entry without a label or a target is skipped.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-switch-row-carries-the-view-switch-and-link-pills
		 * @type {Array<object>}
		 */
		viewLinks: {
			type: Array,
			default: () => [],
		},

		/**
		 * Whether the header draws the page Actions menu (manifest
		 * `config.showActionsMenu`). `false` removes it, for a board page
		 * whose header carries only the buildiq square and the primary.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-the-header-can-drop-the-page-actions-menu
		 * @type {boolean}
		 */
		showActionsMenu: {
			type: Boolean,
			default: true,
		},

		/**
		 * Whether a widget draws its overflow Actions menu when neither its
		 * placement nor its definition says (`showActions`). `false` (manifest
		 * `config.showWidgetActions: false`) drops the menu from every such
		 * widget, for a dashboard whose widgets carry a header link and
		 * nothing else. A widget that sets `showActions: true` keeps its menu.
		 * Card widgets have no menu either way.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps-2/spec.md#requirement-a-dashboard-can-drop-the-widget-actions-menu
		 */
		showWidgetActions: {
			type: Boolean,
			default: true,
		},

		/**
		 * GridStack's `float` for this dashboard (manifest
		 * `config.gridFloat`). True (the default) keeps every widget on its
		 * row. False packs widgets upward, so a size-to-content widget that
		 * shrinks closes the gap under it instead of leaving an empty band.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps-3/spec.md#requirement-a-dashboard-closes-the-gap-a-shrinking-or-hidden-widget-leaves
		 */
		gridFloat: {
			type: Boolean,
			default: true,
		},

		/**
		 * A side column of a fixed width for the page's own grid (manifest
		 * `config.gridSideColumn`): `{ width, from? }`, see CnDashboardGrid's
		 * `sideColumn`. A view declares its own `gridSideColumn`, because two
		 * views of one page can split differently (DqMijnWerk 320px beside
		 * the main column, DqMijnTeam two halves).
		 *
		 * @spec openspec/specs/dashboard-side-column-width/spec.md#requirement-a-dashboard-can-draw-its-side-column-at-a-fixed-width
		 */
		gridSideColumn: {
			type: Object,
			default: null,
		},

		/**
		 * Weights for groups of the grid's twelve columns (manifest
		 * `config.gridColumnWeights`): `[{ span, weight }]`, see
		 * CnDashboardGrid's `columnWeights`. A `layoutWhen` entry can carry
		 * its own `gridColumnWeights` for the layout it draws
		 * (PqWerkplekKlant in a call: 332 / 415 / 332).
		 *
		 * @spec openspec/specs/dashboard-column-weights/spec.md#requirement-a-dashboard-can-weigh-its-column-groups
		 */
		gridColumnWeights: {
			type: Array,
			default: null,
		},

		/**
		 * Widget definitions array. Each widget defines metadata for rendering.
		 *
		 * Custom widgets: `{ id: 'my-widget', title: 'My Widget', type: 'custom' }`
		 * NC API widgets: `{ id: 'calendar', title: 'Calendar', itemApiVersions: [1,2], ... }`
		 * Tile widgets: `{ id: 'tile-files', type: 'tile', title: 'Files', icon: 'M12...', iconType: 'svg', backgroundColor: '#0082c9', textColor: '#fff', linkType: 'app', linkValue: 'files' }`
		 * Chart widgets: `{ id: 'sla', type: 'chart', title: 'SLA trend',
		 *   props: { chartKind: 'line', series: [{ name: 'SLA %', data: [82, 88, 91] }],
		 *            categories: ['Q1', 'Q2', 'Q3'], options: { stroke: { width: 3 } } } }`
		 *
		 * @type {Array<{ id: string, title: string, type: string, iconUrl: string, iconClass: string, buttons: Array, itemApiVersions: number[], reloadInterval: number, props: object }>}
		 */
		widgets: {
			type: Array,
			default: () => [],
		},

		/**
		 * Layout array defining widget positions in the grid.
		 *
		 * Each item: `{ id: 'unique-id', widgetId: 'my-widget', gridX: 0, gridY: 0, gridWidth: 4, gridHeight: 3 }`
		 *
		 * Additional properties (showTitle, styleConfig, tile config) are passed through.
		 *
		 * @type {Array<{ id: string|number, widgetId: string, gridX: number, gridY: number, gridWidth: number, gridHeight: number, showTitle: boolean, styleConfig: object }>}
		 */
		layout: {
			type: Array,
			default: () => [],
		},

		/**
		 * Declarative content items. Each item is a `widget-ref` entry from the
		 * manifest's `pages[].config.content[]` array:
		 *
		 *   `{ type: 'widget-ref', ref: 'openregister://widget/<schemaSlug>/<widgetSlug>' }`
		 *
		 * CnDashboardPage renders each widget-ref item as a `CnWidgetRefItem`
		 * which resolves the widget from OR's registry at runtime and renders
		 * the resolved component. Only `widget-ref` entries are processed; unknown
		 * `type` values are skipped with a `console.warn`.
		 *
		 * When both `content` (widget-ref items) and `widgets`+`layout` (classic
		 * GridStack layout) are present, `content` items are rendered above the
		 * grid in a stacked list.
		 *
		 * @type {Array<{ type: string, ref: string }>}
		 */
		content: {
			type: Array,
			default: () => [],
		},

		/**
		 * Declarative IN-BODY sections (host-app section components) rendered
		 * ALONGSIDE the widget grid — the dashboard equivalent of CnDetailPage's
		 * `bodyWidgets`. Each entry:
		 *
		 *   `{ id?, component, title?, props?, placement?, colSpan? }`
		 *
		 *   - `component` — registry name resolved from the v2 `cnRegistry` first,
		 *     then the legacy `cnCustomComponents` map (the SAME resolver
		 *     `type:"custom"` pages use). A bespoke funnel / time-series / channel
		 *     chart that reads a custom REST endpoint stays a registered component
		 *     and surfaces here without a rewrite.
		 *   - `props` — token-resolved against the page context: `@workspace.<key>`
		 *     / `@page.<key>` (page-level workspace state), `@config.<key>` (app
		 *     config), and the time / `@me` tokens. An unresolved optional token is
		 *     dropped so the child sees `undefined`.
		 *   - `placement` — `before-grid` (above the widget grid) | `after-grid`
		 *     (below it) | `end` (the default; same as `after-grid`). `before-grid`
		 *     renders even when the dashboard has no grid widgets.
		 *   - `colSpan` — 1–12 grid span when sections at one placement share a row.
		 *
		 * Empty / omitted (default `[]`) renders nothing — the current behaviour.
		 * The section context (`{ register, schema, objectId, workspace, config }`)
		 * is also `provide`d on `cnSectionContext` so a section component can
		 * inject it instead of taking explicit props. See `CnBodySections`.
		 *
		 * @type {Array<{id?: string, component: string, title?: string, props?: object, placement?: string, colSpan?: number}>}
		 */
		bodyWidgets: {
			type: Array,
			default: () => [],
		},

		/**
		 * Page-level app config map exposed to declarative widget / section
		 * config via the `@config.<key>` token (e.g. the reporting `currency`
		 * the setup wizard captures). Provided to descendants on `cnAppConfig`,
		 * so a stat widget's `format: { style: 'currency', currency:
		 * '@config.currency' }` formats with the configured value (falling back
		 * to the literal default — `EUR` — when unset) and an endpoint KPI's URL
		 * can interpolate `@config.<key>`. A manifest renderer typically seeds
		 * this from `loadState(appId, 'config', {})`. Empty (default) leaves
		 * every `@config.<key>` token to fall back to its literal default.
		 *
		 * @type {object}
		 */
		appConfig: {
			type: Object,
			default: () => ({}),
		},

		/** Whether the dashboard is loading */
		loading: {
			type: Boolean,
			default: false,
		},

		/**
		 * Offer a "Download" button in the header that saves the figures of the
		 * page's stat tiles, grouped charts and object tables as CSV
		 * (`widget,label,value`). Disabled until the figures are read.
		 *
		 * @spec openspec/specs/dashboard-download-csv/spec.md#requirement-a-dashboard-can-be-downloaded-as-csv
		 */
		download: {
			type: Boolean,
			default: false,
		},

		/** The file name of the download, before `-<yyyy-mm-dd>.csv`; "dashboard" when empty. */
		downloadName: {
			type: String,
			default: '',
		},

		/** Whether to show the edit toggle button */
		allowEdit: {
			type: Boolean,
			default: false,
		},

		/** Number of grid columns */
		columns: {
			type: Number,
			default: 12,
		},

		/**
		 * GridStack `columnOpts` for the grid's responsive columns. Leave unset
		 * for the default: one column in reading order below 640px of window
		 * width. Pass `null` for fixed columns at every size.
		 *
		 * @type {object|null|undefined}
		 */
		columnOpts: {
			type: Object,
			default: undefined,
		},

		/**
		 * Whether the grid reflows to one column at phone width. `false` keeps
		 * the fixed columns at every size (ignored when `columnOpts` is passed).
		 */
		responsive: {
			type: Boolean,
			default: true,
		},

		/** Grid cell height in pixels */
		cellHeight: {
			type: Number,
			default: 80,
		},

		/** Grid margin in pixels */
		gridMargin: {
			type: Number,
			default: 12,
		},

		/** Label for the edit button */
		editLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Edit'),
		},

		/** Label for the done button (when editing) */
		doneLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Done'),
		},

		/** Label for the empty state */
		emptyLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'No widgets configured'),
		},

		/** Label for unavailable widgets */
		unavailableLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Widget not available'),
		},

		/**
		 * Rendering surface forwarded to integration widgets (widgets
		 * whose `type === 'integration'`). Drives the AD-19 surface
		 * fallback on `resolveWidget(integrationId, surface)`.
		 *
		 * @type {'user-dashboard'|'app-dashboard'|'detail-page'|'single-entity'}
		 */
		surface: {
			type: String,
			default: 'app-dashboard',
			validator: (value) => INTEGRATION_SURFACES.includes(value),
		},

		/**
		 * Object context forwarded to integration widgets:
		 * `{ register, schema, objectId }`. Optional — most dashboards
		 * aren't object-scoped, but CnDetailPage passes one through so
		 * `CnFilesCard` / `CnTagsCard` / `CnAuditTrailCard` know which
		 * object's sub-resources to fetch.
		 *
		 * @type {object|null}
		 */
		integrationContext: {
			type: Object,
			default: null,
		},

		/**
		 * Optional per-app install/enable status map used by the
		 * `requiresApp` widget gate. Shape: `{ [appId]: { installed:
		 * boolean, enabled: boolean, category?: string } }` — typically
		 * the `dependency_statuses` initial state a consuming app injects.
		 * When a widget definition carries `requiresApp` (a string or
		 * array of app ids) and a required app is not enabled here, that
		 * widget renders an "Install …" call-to-action instead of its
		 * normal content. When this prop is `null` the gate falls back to
		 * the `isAppInstalled()` runtime check (`OC.appswebroots` →
		 * capabilities), so the gate works with or without injected data.
		 *
		 * @type {object|null}
		 */
		appStatuses: {
			type: Object,
			default: null,
		},

		/**
		 * Optional date-range header descriptor. When `enabled: true`
		 * the dashboard renders a `CnDateRangePicker` between the
		 * header and the widget grid, persists the chosen range to
		 * `localStorage` (when `persistKey` is set), emits
		 * `@date-range-change` on every change, AND provides a
		 * reactive `cnDashboardDateRange` ref to every descendant
		 * widget.
		 *
		 * When the prop is `null` (default), `false`, or
		 * `{ enabled: false }`, the header row is NOT rendered and the
		 * existing dashboard layout stays unchanged. The provide is
		 * still installed (always) but its value stays `null` so
		 * descendant chart widgets fall back to their
		 * `dataSource.bucket.staticRange` (or skip the query
		 * entirely).
		 *
		 * Shape:
		 * ```ts
		 * {
		 *   enabled: boolean,
		 *   control?: 'picker' | 'pills',
		 *   default?: { from: string, to: string, preset?: string },
		 *   persistKey?: string,
		 *   presets?: Array<{ id: string, label: string, days: number|null }>,
		 * }
		 * ```
		 *
		 * `control` selects the header control style: the default `'picker'`
		 * renders the `CnDateRangePicker` (a preset select + two date
		 * inputs); `'pills'` renders a compact segmented toggle-button row
		 * (one pill per preset, plus a de-emphasised "Custom range" popover
		 * pill). Both drive the same shared range.
		 *
		 * A preset with no numeric `days` / `hours` (other than the manual
		 * `custom` entry) — e.g. `{ id: 'all', label: 'All', days: null }` —
		 * is an "All" / CLEAR preset: picking it removes the window so
		 * date-bound widgets show their unfiltered count. An explicit
		 * `clear: true` forces the same behaviour.
		 *
		 * The active window is published into the page-level workspace
		 * context as `dateFrom` / `dateTo` / `datePreset`, so any declarative
		 * widget can scope itself to it via the optional filter tokens
		 * `@workspace.dateFrom?` / `@workspace.dateTo?` (an empty bound, i.e.
		 * the "All" range, drops the token so the filter is omitted).
		 *
		 * Default preset when no explicit `default` and no persisted
		 * state is found: `last-7` (`now − 7d → now`).
		 *
		 * Per-widget surfacing: chart widgets with a `dataSource.bucket`
		 * get an in-header date chip automatically; CUSTOM and registered
		 * card widgets (`stat` / `gauge` / `delta` KPI tiles) opt in via
		 * `layout[].dateChip: true` (same popover, writes the same shared
		 * range — so an abstract KPI card carries its own period selector).
		 * The chip needs the widget header (`showTitle !== false`) and shows
		 * the active preset's label (e.g. `7d` / `All`), staying clickable
		 * even on an unbounded ("All") range. Set `showHeaderPicker: false`
		 * to rely solely on the per-widget chips.
		 *
		 * @type {object|null}
		 */
		dateRange: {
			type: Object,
			default: null,
		},

		/**
		 * Where the page's own actions component (`actionsComponent`, the
		 * `#actions` slot) sits in the board-look header row: `end` (default,
		 * rightmost) or `start` (first, before the secondary actions and the
		 * buildiq square), as PqDashboard draws its availability toggle.
		 *
		 * @type {'end'|'start'}
		 * @spec openspec/specs/dashboard-page/spec.md
		 */
		actionsPlacement: {
			type: String,
			default: 'end',
		},

		/**
		 * Optional declarative header actions (#91 Wave 3) rendered as buttons
		 * in the dashboard header via CnActionButtons — `open-form` (schema
		 * create dialog), `api-call` (POST/PUT + toast + refresh), `toggle`
		 * (two-way state button), `navigate` / `open-modal` / `refresh`, each
		 * with an optional `visibleWhen` predicate. An entry with `href` is a
		 * link button, never dispatched: an absolute `http(s)`, `mailto:`,
		 * `tel:` or `//host/...` URL as written, an instance path (leading `/`) through
		 * `generateUrl()`, in a new tab with `target: '_blank'`. An entry with
		 * `placement: "description"` ends the description line as a link
		 * instead of drawing as a header button. Empty (the
		 * default) renders nothing; the `#header-actions` slot still works
		 * alongside it for bespoke buttons.
		 *
		 * @type {Array<object>}
		 */
		headerActions: {
			type: Array,
			default: () => [],
		},

		/**
		 * Where the header actions and the buildiq square draw: `"wide"` keeps
		 * them off a phone (under 640px), `"narrow"` off a wider window. Empty
		 * draws them always. Off their viewport the header actions and Arrange
		 * page are items of the Actions menu (PqMobiel's My work header holds
		 * the title and one Actions button).
		 *
		 * @spec openspec/specs/dashboard-header-actions-viewport/spec.md
		 */
		headerActionsViewport: {
			type: String,
			default: '',
			validator: (value) => ['', 'wide', 'narrow'].includes(value),
		},

		/**
		 * Optional page-level filter controls rendered in the dashboard header.
		 * Each selection is written into the reactive page-level workspace
		 * context (the same bag `cnWorkspaceContext` provides), so any widget can
		 * read it via a `@page.<key>` / `@workspace.<key>` token — e.g. a period
		 * selector that every endpoint-bound KPI's URL interpolates.
		 *
		 * Each entry: `{ key, label?, type?: 'select', control?, placement?,
		 * options: [{ value, label }], default? }`. `key` is the workspace-context
		 * key written on change; `default` (or the first option) seeds it on
		 * mount. The control is a select, or with `control: 'segmented'` a
		 * compact segmented group; `placement: 'description'` puts a segmented
		 * group on the header's description line, after the period group
		 * (DqProcesanalyse "Gemiddeld | Mediaan"), and a select before it
		 * (DqDoorlooptijd "alle zaaktypen"). An endpoint widget can read
		 * the value in its `responsePath` too (`phaseDays.@workspace.measure`).
		 * `optionsFrom` reads the options instead of listing them: `{ url,
		 * params?, responsePath?, valueField?, labelField? }` from an app
		 * endpoint, or `{ register, schema, filter?, valueField?, labelField? }`
		 * from OpenRegister objects (value `id`, label `title` or `name` by
		 * default; tokens resolve). `clearable: true` lets the reader clear the
		 * select back to "all" (`placeholder`, e.g. "All case types"), which
		 * writes null and seeds nothing. `type: 'quarter'` generates its
		 * options: the current quarter first, then `count - 1` (default 7)
		 * before it, valued `YYYY-Qn` and seeded with the current one;
		 * `type: 'year'` does the same for years (default 5, valued `YYYY`;
		 * `ahead: n` offers the n coming years above them and still starts on
		 * the current one). Empty
		 * (the default) renders no controls and leaves the context untouched.
		 * `control: 'none'` seeds its value like any page filter but draws no
		 * control: a fixed period the widgets read and the description names
		 * (`{filter.<key>}`).
		 *
		 * @type {Array<{key: string, label?: string, type?: string, count?: number, ahead?: number, control?: ('select'|'segmented'), placement?: ('row'|'description'), options?: Array<{value: (string|number), label: string}>, optionsFrom?: object, clearable?: boolean, placeholder?: string, default?: (string|number)}>}
		 */
		pageFilters: {
			type: Array,
			default: () => [],
		},

		/**
		 * Show the built-in Refresh item in the page-level overflow Actions
		 * menu. On by default. The default handler emits `@refresh` and,
		 * unless suppressed, fires the `cn:page:refresh` event-bus channel —
		 * which the built-in data widgets subscribe to, so the action works
		 * with no host wiring at all. A `@refresh` listener that calls
		 * `preventDefault()` replaces that default rather than adding to it.
		 *
		 * This is ALSO the default for each widget's own overflow menu: when
		 * `false`, the Refresh item is dropped from every widget too (handy
		 * for a read-only dashboard whose widgets have no refetch wired —
		 * Request-a-feature stays). A widget can still opt back in (or out)
		 * individually via `showRefresh` / `hideRefresh` on its definition or
		 * layout entry.
		 *
		 * @type {boolean}
		 */
		showRefresh: {
			type: Boolean,
			default: true,
		},

		/**
		 * Show the built-in Refresh item on each **custom-slot** widget
		 * (distinct from the page-level `showRefresh`). Tri-state:
		 * - `true` / `false` — force it on or off for all custom widgets.
		 * - `null` (the default) — **auto**: show it only when the app using
		 *   `CnDashboardPage` attached a `@widget-refresh` listener (i.e. it
		 *   will actually handle the refresh). Apps that refresh widgets
		 *   centrally by another route (e.g. a header button bumping a shared
		 *   signal) leave it unset and get no dead per-widget buttons.
		 *
		 * Built-in chart / NC / integration widgets always show Refresh
		 * (they refresh via the `cn:widget:refresh` bus or their renderer).
		 *
		 * @type {boolean|null}
		 */
		widgetShowRefresh: {
			type: Boolean,
			default: null,
		},

		/**
		 * Show the built-in Request-a-feature item in the page-level
		 * overflow Actions menu. On by default; opens the forge's
		 * feature-request issue form when mounted under CnAppRoot.
		 *
		 * @type {boolean}
		 */
		showRequestFeature: {
			type: Boolean,
			default: true,
		},

		/**
		 * Show the built-in "Report a bug" item in the page-level overflow
		 * Actions menu. On by default — the trio Request a feature / Report a
		 * bug / Documentation is the contract for every Conduction surface.
		 *
		 * @type {boolean}
		 */
		showReportBug: {
			type: Boolean,
			default: true,
		},

		/**
		 * Show the built-in Documentation item in the page-level overflow
		 * Actions menu. On by default; the shared menu resolves the target
		 * itself, so leaving it on costs the host nothing.
		 *
		 * @type {boolean}
		 */
		showDocumentation: {
			type: Boolean,
			default: true,
		},

		/**
		 * Explicit documentation link for this dashboard, opened in a new tab.
		 * Usually unnecessary: the page-level menu builds one from the
		 * app-wide documentation base and the page id.
		 *
		 * @type {string}
		 */
		documentationUrl: {
			type: String,
			default: '',
		},

		/** Pre-translated label for the Documentation action. Defaults to "Documentation". */
		documentationLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Documentation'),
		},

		/**
		 * Stable id for this dashboard, used in the `@refresh` /
		 * `@request-feature` payloads and the `surface: "dashboard:<id>"`
		 * field on the feature-request modal. Falls back to a slugified
		 * `title` when unset.
		 *
		 * @type {string}
		 */
		pageId: {
			type: String,
			default: '',
		},

		/**
		 * Whether this page keeps a per-user layout.
		 *
		 * Off by default and opted into with one manifest key,
		 * `config.userLayout: true`. A page without it makes NO layout request
		 * and renders exactly as it did before this existed, which is the
		 * property that makes shipping it safe on every dashboard at once.
		 *
		 * Deprecated: layout belongs to Buildiq. Kept working for one release.
		 *
		 * @deprecated
		 * @type {boolean}
		 */
		userLayout: {
			type: Boolean,
			default: false,
		},

		/**
		 * A "Arrange page" header button that opens a side panel where the
		 * user shows, hides and reorders the page's sections (manifest
		 * `config.layoutPanel: true`, board PqMijnWerkIndelen). The result
		 * is stored per user as with `userLayout`, which this turns on.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-user-arranges-the-page-in-a-side-panel
		 * @type {boolean}
		 */
		layoutPanel: {
			type: Boolean,
			default: false,
		},

		/**
		 * Where Arrange page sits (manifest `config.layoutPanelPlacement`):
		 * `"header"` (the default) as a header button, `"menu"` as an item of
		 * the page's Actions menu at every width (board PqMyWork draws only
		 * Meldingen, Downloaden and Acties in its header).
		 *
		 * @spec openspec/specs/dashboard-header-actions-viewport/spec.md
		 */
		layoutPanelPlacement: {
			type: String,
			default: 'header',
			validator: (value) => ['header', 'menu'].includes(value),
		},

		/**
		 * Widget ids the layout panel lists but does not let the user hide
		 * (manifest `config.layoutPanelLocked`): the page's main list, say.
		 * They can still be moved, and a stored layout that hid one before
		 * it was locked draws it all the same.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-section-the-page-locks-stays-shown
		 * @type {Array<string>}
		 */
		layoutPanelLocked: {
			type: Array,
			default: () => [],
		},

		/**
		 * Read the page's widgets again on a timer, with a refresh button in
		 * the header (manifest `config.autoRefresh`). `true` takes the
		 * defaults; an object sets `intervalSeconds` (default 300),
		 * `staleAfterSeconds` (default 600) and `button` (default true).
		 * Every tick, and the button, fire `cn:page:refresh`, which the data
		 * widgets read again on in place: no reload, the scroll position
		 * stays. When the reads keep failing and the last good one is older
		 * than `staleAfterSeconds`, a warning names its time and offers Retry.
		 * `null` (the default) adds nothing.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-dashboard-reads-its-widgets-again-on-a-timer
		 * @type {boolean|{intervalSeconds?: number, staleAfterSeconds?: number, button?: boolean}|null}
		 */
		autoRefresh: {
			type: [Boolean, Object],
			default: null,
		},

		/**
		 * A badge in the header with the signed-in user's unread Nextcloud
		 * notifications of an app (manifest `config.notificationsBadge`):
		 * `true` for this page's app (`appId`), or another app id. It opens
		 * their list; opening one marks it read. Nothing shows at 0.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-dashboard-header-counts-the-users-unread-notifications-of-the-app
		 * @type {boolean|string}
		 */
		notificationsBadge: {
			type: [Boolean, String],
			default: false,
		},

		/**
		 * The Nextcloud app id the user layout is stored under.
		 *
		 * Required for `userLayout` to do anything: a preference has to be
		 * addressed to an app, and storing one under an empty app id writes a
		 * record nothing ever reads back.
		 *
		 * @type {string}
		 */
		appId: {
			type: String,
			default: '',
		},

		/**
		 * Reads and writes the current user's layout record. Injected so the
		 * component needs no store of its own and a test needs no HTTP: pass
		 * `{ load, save, reset }`, or leave it and the page falls back to the
		 * `dashboardLayoutsPlugin` shape over user preferences.
		 *
		 * @type {object|null}
		 */
		userLayoutStore: {
			type: Object,
			default: null,
		},

		/**
		 * Optional `specRef` slug. Accepted for backward compatibility with
		 * hosts that bound it for the removed in-product suggestion modal;
		 * no longer forwarded anywhere (the forge issue form asks for its
		 * own context).
		 *
		 * @type {string}
		 */
		specRef: {
			type: String,
			default: '',
		},

		/** Whether a page-level refresh is in flight (disables the Refresh item and shows its spinner). */
		refreshing: {
			type: Boolean,
			default: false,
		},

		/** Pre-translated label for the Refresh action. */
		refreshLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Refresh'),
		},

		/** Pre-translated label for the Request-a-feature action. */
		requestFeatureLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Request a feature'),
		},

		/** Pre-translated aria-label / tooltip for the overflow menu trigger. */
		actionsMenuLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Actions'),
		},
	},

	emits: [
		'date-range-change',
		'edit-toggle',
		'layout-change',
		'user-layout-reset',
		'page-filter-change',
		'refresh',
		'request-feature',
		'widget-refresh',
		'widget-remove',
		'widget-request-feature',
	],

	setup(props) {
		// Wire the pluggable integration registry so widgets of type
		// `integration` resolve their component reactively. No-op cost
		// when no integration widgets are configured.
		const { integrations: registryIntegrations, resolveWidget, getById } = useIntegrationRegistry()

		// Provide a reactive date-range ref to every descendant widget,
		// ALWAYS — even when the feature is off. Descendants can then
		// `inject('cnDashboardDateRange', ref(null))` without a fallback
		// dance, and the value stays `null` (= no range) until the user
		// picks one. CnChartWidget reads this via inject() to drive its
		// bucket-shorthand variables.
		const dashboardDateRange = ref(null)
		provide('cnDashboardDateRange', dashboardDateRange)

		// Page-level WORKSPACE CONTEXT — a reactive bag of shared keys that
		// widgets on this page both write (e.g. a page-level client picker sets
		// `selectedClient`) and read (a client-overview list filters on
		// `@workspace.selectedClient`). Provided ALWAYS — like cnDashboardDateRange — so
		// descendants can `inject('cnWorkspaceContext')` without a fallback dance;
		// the bag starts empty and stays inert for dashboards that don't use it.
		// It starts with the values the page's workspace filters will hold
		// (their defaults or address values), so widgets that read a key fetch
		// with it the first time instead of once empty and again when the lazy
		// filter mounts (workspaceDefaults).
		const route = getCurrentInstance()?.proxy?.$route
		const workspaceContext = ref(workspaceDefaults(props.widgets, (route && route.query) || {}))
		provide('cnWorkspaceContext', workspaceContext)

		// Page-level APP CONFIG — exposed to declarative widget / section config
		// via the `@config.<key>` token (e.g. the reporting currency the setup
		// wizard captures). Provided ALWAYS (like cnWorkspaceContext) and kept in
		// sync with the `appConfig` prop so a late-loaded config re-resolves
		// downstream tokens. Descendants `inject('cnAppConfig', ref({}))`.
		// The config an ancestor provides (the app root) is the base; the
		// page's own `appConfig` wins key by key.
		const inheritedConfig = inject('cnAppConfig', null)
		const unwrapConfig = (value) => {
			const raw = value && typeof value === 'object' && 'value' in value ? value.value : value
			return raw && typeof raw === 'object' ? raw : {}
		}
		const mergedConfig = () => ({ ...unwrapConfig(inheritedConfig), ...(props.appConfig || {}) })
		const appConfigRef = ref(mergedConfig())
		provide('cnAppConfig', appConfigRef)
		watch(
			[() => props.appConfig, () => unwrapConfig(inheritedConfig)],
			() => {
				appConfigRef.value = mergedConfig()
			},
			{ deep: true },
		)

		return {
			registryIntegrations,
			resolveRegistryWidget: resolveWidget,
			getRegistryProvider: getById,
			dashboardDateRange,
			workspaceContext,
			appConfigRef,
		}
	},

	data() {
		return {
			isEditing: false,
			/** Layout item keys whose renderer reported its first load (`loaded`). */
			widgetLoadedKeys: {},
			/** The text of the page's one loading status line. */
			loadAnnouncement: '',
			/** Where the page's loading announcement is: idle, loading or done. */
			loadAnnouncePhase: 'idle',
			/** Announcement texts waiting for their turn (one change per 2 s). */
			loadAnnounceQueue: [],
			/** When the status line last changed, in ms. */
			loadAnnouncedAt: 0,
			/** The KPI row's remembered height in px, held while its widgets load; null once released. */
			kpiRowHeldPx: null,
			/** The CSV rows of `download`, or null until they are read. */
			downloadRows: null,
			/** Whether the CSV rows are being read. */
			downloadReading: false,
			/** Whether the window is phone-wide (under 640px), for a widget's `viewport`. */
			narrowViewport: false,
			viewportQuery: null,
			/** The name of the instance's one school (`descriptionSchool`); '' until read, or when there is not exactly one. */
			schoolName: '',
			/** The description `descriptionSource` answered; '' until then. */
			fetchedDescription: '',
			/** The `descriptionSource` read in flight or answered (a Promise of the body); null until asked. */
			descriptionRead: null,
			/** The filled url `descriptionRead` was asked with; '' until asked. */
			descriptionReadUrl: '',
			/** The filled url the shown `fetchedDescription` came from; '' until one arrived. */
			descriptionShownUrl: '',
			/**
			 * This user's arranged layout, when `userLayout` is on.
			 *
			 * 🔴 IT IS A SEPARATE ARRAY, NOT THE `layout` PROP. Drag and resize
			 * write into the prop IN PLACE so the in-place manifest editor can
			 * diff them, which is right for an admin editing the page for
			 * everyone and wrong for a user arranging it for themselves: the
			 * same mutation would rewrite the manifest. So a user layout lives
			 * here and the prop is never touched.
			 *
			 * @type {Array<object>|null}
			 */
			userLayoutItems: null,
			/** Whether the layout panel (`layoutPanel`) is open. */
			layoutPanelOpen: false,
			/**
			 * The header actions as menu entries (`entries` of the folded
			 * CnActionButtons), shown in the Actions menu on a phone.
			 *
			 * @type {Array<object>}
			 */
			phoneHeaderEntries: [],
			/** Whether a page refresh (`autoRefresh`) is reading. */
			autoRefreshBusy: false,
			/** When the widgets last read without an error (ms). */
			autoRefreshLastGoodAt: Date.now(),
			/** Whether the last page refresh had a read that failed. */
			autoRefreshFailing: false,
			/** When the last page refresh ended (ms): the clock the stale check reads. */
			autoRefreshCheckedAt: Date.now(),
			/** The `autoRefresh` interval timer. */
			autoRefreshTimer: null,
			/**
			 * Folded state the user set in this session, by widget id
			 * (`collapsible` widgets), over what the stored layout says.
			 */
			collapsedOverrides: {},
			/** Whether a stored record has been asked for yet. */
			userLayoutLoaded: false,
			/** Whether this edit session changed anything worth saving. */
			userLayoutDirty: false,
			/** Whether the per-widget style/config editor modal is open. */
			showWidgetConfig: false,
			/** widgetId of the widget currently being configured (drives `configWidget`). */
			configWidgetId: null,
			/**
			 * Local mirror of the picker's current value. Initialised
			 * in `created()` from `dateRange.default` → persisted
			 * state → `last-7` fallback, and kept in sync with the
			 * provided `dashboardDateRange` ref via a watcher.
			 *
			 * @type {{ from: string, to: string, preset: string }|null}
			 */
			currentRange: null,
			/**
			 * Per-widget open/close state for the in-chart date-range
			 * popover. Keyed by widgetId so each chart widget's chip
			 * tracks its own NcActions open state independently. Vue 2
			 * reactivity caveat — entries are created lazily via
			 * Vue.set when needed.
			 *
			 * @type {Record<string, boolean>}
			 */
			openChipPicker: {},
			// What a registry widget reported for its card header (`header` event), by widget id.
			widgetHeaders: {},
			/**
			 * Pre-translated tooltip for the chart-widget date-range
			 * chip — kept as a data field rather than a computed so the
			 * lib's `translate` is evaluated once at component creation
			 * and not on every render.
			 */
			dateChipTitle: t('nextcloud-vue', 'Change date range'),
			/**
			 * Evaluated `visibleWhen` outcome per conditional widget, keyed
			 * by widget id: `{ met, value }` — whether the widget's cell may
			 * show, and the raw field value the predicate read (handed to
			 * banners so they can interpolate `{value}` into their text and
			 * skip re-fetching). Feeds `displayLayout`, which collapses the
			 * grid cell of a widget whose condition is unmet — a widget that
			 * renders nothing (or a whole card that should not exist yet)
			 * would otherwise leave its wrapper card and reserved grid row
			 * behind as a tall empty box.
			 *
			 * @type {Record<string, {met: boolean, value: unknown}>}
			 */
			widgetConditionOutcome: {},
			/**
			 * Whether the initial predicate evaluation has finished. The
			 * grid's FIRST paint waits for it (only when the page actually
			 * has conditional widgets), so a conditional widget is present
			 * or absent from the first rendered frame — never popping in
			 * after load and reflowing everything below it (WCAG-hostile
			 * layout shift). Set synchronously when there is nothing to
			 * evaluate; never reset once true (a later live change may
			 * still reflow, which is the correct behaviour for a state
			 * that truly changed).
			 */
			widgetConditionsSettled: false,
			/**
			 * Monotonic id of the newest evaluateWidgetConditions() run.
			 * Each run captures its own id and writes outcomes only while it
			 * is still the newest — an older run resolving late (slow
			 * endpoint) must not overwrite fresher verdicts, and only the
			 * newest run may prune outcomes for removed defs.
			 */
			widgetEvalSeq: 0,
			/**
			 * Signature of the last-evaluated conditional set — the sorted
			 * `[id, visibleWhen]` pairs. The deep `widgets` watch fires on
			 * ANY def edit (a title tweak, a color change); re-running the
			 * predicates is only warranted when this signature actually
			 * changed, otherwise an authoring session would refetch every
			 * conditional endpoint on every keystroke.
			 */
			widgetEvalSignature: null,
			/**
			 * Per conditional widget, the token-filled signature of the
			 * `visibleWhen` its current outcome was read with. A run that
			 * finds the set changed re-reads only the widgets whose own
			 * signature differs (or that have no outcome yet); an unrelated
			 * widget keeps its outcome without a fetch, so one workspace
			 * condition changing does not refetch every conditional endpoint.
			 *
			 * @type {Record<string, string>}
			 */
			widgetEvalByDef: {},
		}
	},

	computed: {
		/**
		 * The `autoRefresh` prop with its defaults, or null when off.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-dashboard-reads-its-widgets-again-on-a-timer
		 * @return {{intervalSeconds: number, staleAfterSeconds: number, button: boolean}|null}
		 */
		autoRefreshConfig() {
			return normalizeAutoRefresh(this.autoRefresh)
		},

		/**
		 * The app whose notifications the header badge counts, or '' for no badge.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-dashboard-header-counts-the-users-unread-notifications-of-the-app
		 * @return {string}
		 */
		notificationsBadgeAppId() {
			if (typeof this.notificationsBadge === 'string') {
				return this.notificationsBadge.trim()
			}
			return this.notificationsBadge === true ? String(this.appId || '') : ''
		},

		/**
		 * Whether the page says its data may be outdated: the last refresh
		 * failed and the last good read is older than `staleAfterSeconds`.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-dashboard-says-when-its-data-may-be-outdated
		 * @return {boolean}
		 */
		autoRefreshStale() {
			const cfg = this.autoRefreshConfig
			if (!cfg || !this.autoRefreshFailing) {
				return false
			}
			return this.autoRefreshCheckedAt - this.autoRefreshLastGoodAt > cfg.staleAfterSeconds * 1000
		},

		/**
		 * "Data may be outdated. Last updated: 14:05".
		 *
		 * @return {string}
		 */
		staleText() {
			const time = new Date(this.autoRefreshLastGoodAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
			return t('nextcloud-vue', 'Data may be outdated. Last updated: {time}', { time })
		},

		/**
		 * What each widget on the page contributes to the download, in the
		 * order the page shows them: the KPI row, then the grid.
		 *
		 * @return {Array<object>} Plan entries (`utils/dashboardDownload.js`).
		 * @spec openspec/specs/dashboard-download-csv/spec.md#requirement-a-dashboard-can-be-downloaded-as-csv
		 */
		downloadPlan() {
			if (!this.download) {
				return []
			}
			const grid = Array.isArray(this.renderedLayout) ? this.renderedLayout : []
			const items = [...(this.kpiRowItems || []), ...grid]
			const seen = new Set()
			const plan = []
			for (const item of items) {
				if (!item || seen.has(item.widgetId)) {
					continue
				}
				seen.add(item.widgetId)
				const entry = downloadPlanEntry(this.getWidgetDef(item.widgetId), this.getWidgetTitle(item), this.effectiveTranslate)
				if (entry) {
					plan.push(entry)
				}
			}
			return plan
		},

		/**
		 * The plan as a string, so a re-render that builds an equal plan does
		 * not read the figures again.
		 *
		 * @return {string}
		 */
		downloadPlanKey() {
			return JSON.stringify(this.downloadPlan)
		},

		/**
		 * Whether "Download" can be pressed: the page has loaded and every
		 * figure has been read.
		 *
		 * @return {boolean}
		 */
		downloadReady() {
			return this.download && !this.loading && !this.downloadReading && Array.isArray(this.downloadRows)
		},

		/**
		 * Whether the `#actions` slot leads the board header row.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/dashboard-page/spec.md
		 */
		actionsFirst() {
			return this.actionsPlacement === 'start'
		},

		/**
		 * Effective translate function: the injected `cnTranslate` (the host
		 * app's bound `t()`), identity by default.
		 *
		 * @return {(key: string) => string}
		 */
		effectiveTranslate() {
			return typeof this.cnTranslate === 'function' ? this.cnTranslate : (key) => key
		},

		/**
		 * The header actions handed to CnActionButtons, an entry with `href`
		 * in its link form (resolved URL, anchor target, no handler). An
		 * `href` may carry `@workspace.<key>` / `@page.<key>` tokens, filled
		 * (URL-encoded) from the page filters, so a download link asks for
		 * what the page shows.
		 *
		 * @spec openspec/specs/header-action-href/spec.md#requirement-a-header-action-with-href-is-a-link-that-runs-and-emits-nothing
		 * @return {Array<object>}
		 */
		linkedHeaderActions() {
			if (this.headerActionsOffViewport) {
				return []
			}
			return this.resolvedHeaderActions.filter((entry) => entry?.placement !== 'description' && entry?.placement !== 'menu')
		},

		/**
		 * The header actions with `placement: "description"`: drawn as links
		 * at the end of the description line (DqSupervisionPlan "Categorieën
		 * en capaciteit instellen"), not as header buttons. Off their
		 * viewport they are Actions menu items like the others.
		 *
		 * @spec openspec/specs/supervision-plan-board-gaps/spec.md#requirement-a-header-action-can-end-the-description-line-as-a-link
		 * @return {Array<object>}
		 */
		descriptionHeaderActions() {
			if (this.headerActionsOffViewport) {
				return []
			}
			return this.resolvedHeaderActions.filter((entry) => entry?.placement === 'description')
		},

		/**
		 * The header actions with their `href` tokens filled in, wherever
		 * they draw.
		 *
		 * @spec openspec/specs/header-action-href/spec.md#requirement-a-header-action-with-href-is-a-link-that-runs-and-emits-nothing
		 * @return {Array<object>}
		 */
		resolvedHeaderActions() {
			const workspace = Object.fromEntries(Object.entries(this.workspaceContext || {})
				.map(([key, value]) => [key, (value === undefined || value === null) ? value : encodeURIComponent(String(value))]))
			return (this.headerActions || [])
				.map((entry) => ((entry && typeof entry.href === 'string' && entry.href.includes('@'))
					? { ...entry, href: interpolateUrlTokens(entry.href, { workspace }) }
					: entry))
				.map(headerActionAsLink)
		},

		/**
		 * The header actions that `headerActionsViewport` keeps off the
		 * header on this window: they become items of the Actions menu.
		 *
		 * @spec openspec/specs/dashboard-header-actions-viewport/spec.md#requirement-off-viewport-header-actions-fold-into-the-actions-menu
		 * @return {Array<object>}
		 */
		foldedHeaderActions() {
			if (!this.showActionsMenu) {
				return []
			}
			if (this.headerActionsOffViewport) {
				return this.resolvedHeaderActions
			}
			// `placement: "menu"`: an item of the Actions menu at every width.
			return this.resolvedHeaderActions.filter((entry) => entry?.placement === 'menu')
		},

		/**
		 * Whether the Actions menu carries the folded header actions and
		 * Arrange page.
		 *
		 * @spec openspec/specs/dashboard-header-actions-viewport/spec.md#requirement-off-viewport-header-actions-fold-into-the-actions-menu
		 * @return {boolean}
		 */
		phoneMenuItemsShown() {
			return Boolean(this.showActionsMenu)
				&& (this.phoneHeaderEntries.length > 0 || (Boolean(this.layoutPanel) && this.layoutPanelInMenu))
		},

		/**
		 * Whether Arrange page is an item of the Actions menu: off the header
		 * actions' viewport, or with `layoutPanelPlacement: "menu"`.
		 *
		 * @return {boolean}
		 */
		layoutPanelInMenu() {
			return Boolean(this.showActionsMenu)
				&& (this.headerActionsOffViewport || this.layoutPanelPlacement === 'menu')
		},

		/**
		 * Whether `headerActionsViewport` keeps the header actions and the
		 * buildiq square off the current window.
		 *
		 * @spec openspec/specs/dashboard-header-actions-viewport/spec.md
		 * @return {boolean}
		 */
		headerActionsOffViewport() {
			return this.isOffViewport({ viewport: this.headerActionsViewport })
		},

		/**
		 * Under the board look the header reads the secondary actions, the
		 * edit toggle and Actions menu, the buildiq square, then the primary
		 * actions, as on an index page (PtDashboard, DqDashboard).
		 *
		 * @return {Array<object>} The header actions that are not `variant: "primary"`.
		 */
		boardSecondaryHeaderActions() {
			return this.linkedHeaderActions.filter((entry) => entry?.variant !== 'primary')
		},

		/**
		 * @return {Array<object>} The `variant: "primary"` header actions, drawn after the buildiq square.
		 */
		boardPrimaryHeaderActions() {
			return this.linkedHeaderActions.filter((entry) => entry?.variant === 'primary')
		},

		/**
		 * The greeting for the time of day, with the reader's first (or
		 * full) name when known, or '' when `greeting` is off.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-the-header-subtitle-can-greet-the-reader
		 * @return {string}
		 */
		greetingLine() {
			if (this.greeting && typeof this.greeting === 'object') {
				const label = typeof this.greeting.label === 'string' ? this.greeting.label.trim() : ''
				return label ? this.effectiveTranslate(label) : ''
			}
			if (this.greeting !== true && this.greeting !== 'first' && this.greeting !== 'full') {
				return ''
			}
			let user
			try {
				user = getCurrentUser()
			} catch {
				user = null
			}
			const displayName = (user && typeof user.displayName === 'string') ? user.displayName.trim() : ''
			const name = this.greeting === 'full' ? displayName : displayName.split(/\s+/)[0]
			const hour = new Date().getHours()
			if (hour < 12) {
				return name ? t('nextcloud-vue', 'Good morning, {name}', { name }) : t('nextcloud-vue', 'Good morning')
			}
			if (hour < 18) {
				return name ? t('nextcloud-vue', 'Good afternoon, {name}', { name }) : t('nextcloud-vue', 'Good afternoon')
			}
			return name ? t('nextcloud-vue', 'Good evening, {name}', { name }) : t('nextcloud-vue', 'Good evening')
		},

		/**
		 * The header subtitle: with `greeting` on, the greeting (or the
		 * label), today's date written out and the description, joined by a
		 * middle dot; with `greeting: "date"` the date leads, capitalised;
		 * else the description alone, as before.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-the-header-subtitle-can-greet-the-reader
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-the-header-subtitle-can-lead-with-a-label-or-the-date
		 * @return {string}
		 */
		/**
		 * `headerMeta` through the host translate, with `{today}` written out as
		 * today's date (DqDagAfsluiten "Dag afsluiten, woensdag 7 oktober").
		 *
		 * @spec openspec/specs/record-list-notes/spec.md#requirement-a-dashboard-header-meta-can-name-today
		 * @return {string}
		 */
		resolvedHeaderMeta() {
			if (!this.headerMeta) {
				return ''
			}
			const meta = this.effectiveTranslate(this.headerMeta)
			if (!meta.includes('{today}')) {
				return meta
			}
			const options = { weekday: 'long', day: 'numeric', month: 'long' }
			let today
			try {
				today = new Intl.DateTimeFormat(getCanonicalLocale() || undefined, options).format(new Date())
			} catch {
				today = new Intl.DateTimeFormat(userLocale(), options).format(new Date())
			}
			return meta.split('{today}').join(today)
		},

		/**
		 * The header pills whose condition holds, labels translated.
		 *
		 * @spec openspec/specs/dashboard-header-pills/spec.md#requirement-a-dashboard-can-open-its-description-line-with-pills
		 * @return {Array<{label: string, variant: string}>}
		 */
		shownHeaderPills() {
			const workspace = this.workspaceContext || {}
			return (Array.isArray(this.headerPills) ? this.headerPills : [])
				.filter((pill) => pill && typeof pill.label === 'string' && pill.label !== '')
				.filter((pill) => !pill.when || (isWorkspaceCondition(pill.when) && evaluateWorkspaceCondition(pill.when, workspace)))
				.map((pill) => ({
					label: this.effectiveTranslate(pill.label),
					variant: typeof pill.variant === 'string' && pill.variant !== '' ? pill.variant : 'primary',
				}))
		},

		subtitleText() {
			const description = this.baseDescription || this.fetchedDescription !== '' ? this.resolvedDescription : ''
			const dateOnly = this.greeting === 'date'
			const greeting = this.greetingLine
			if (greeting === '' && !dateOnly) {
				return description
			}
			const options = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
			let date
			try {
				date = new Intl.DateTimeFormat(getCanonicalLocale() || undefined, options).format(new Date())
			} catch {
				date = new Intl.DateTimeFormat(userLocale(), options).format(new Date())
			}
			if (dateOnly) {
				date = date.charAt(0).toLocaleUpperCase() + date.slice(1)
			}
			return [greeting, date, description].filter((part) => part !== '').join(' · ')
		},

		/**
		 * Whether the page's view switch sits on the switch row under the
		 * header (board look) rather than among the header actions.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-switch-row-carries-the-view-switch-and-link-pills
		 * @return {boolean}
		 */
		switchInRow() {
			return this.isBoardLook && this.showsPageViewSwitch
		},

		/**
		 * `viewLinks` as render descriptors: a router link for a route, an
		 * anchor for an href, the label translated. Entries without a label
		 * or a target are dropped.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-switch-row-carries-the-view-switch-and-link-pills
		 * @return {Array<{key: string, tag: string, attrs: object, label: string, icon: string}>}
		 */
		resolvedViewLinks() {
			const links = Array.isArray(this.viewLinks) ? this.viewLinks : []
			const out = []
			links.forEach((link, index) => {
				if (!link || typeof link.label !== 'string' || link.label === '') {
					return
				}
				const icon = typeof link.icon === 'string' ? link.icon : ''
				const label = this.effectiveTranslate(link.label)
				if (link.route && this.$router) {
					const to = typeof link.route === 'string' ? { name: link.route } : link.route
					out.push({ key: `route-${index}`, tag: 'router-link', attrs: { to }, label, icon })
				} else if (typeof link.href === 'string' && link.href !== '') {
					out.push({ key: `href-${index}`, tag: 'a', attrs: { href: link.href }, label, icon })
				}
			})
			return out
		},

		/**
		 * The page title run through the host translate function so a
		 * manifest-authored source string localises. The open view's
		 * `title`, when it has one, takes its place ("My team").
		 *
		 * @spec openspec/specs/view-switch-containers/spec.md#requirement-the-page-title-follows-the-open-view
		 * @return {string}
		 */
		resolvedTitle() {
			const fromWorkspace = this.titleFromWorkspace()
			if (fromWorkspace !== '') {
				return fromWorkspace
			}
			const view = this.hasViews ? this.activeView : null
			if (view && view.title) {
				return view.title
			}
			return this.title ? this.effectiveTranslate(this.title) : this.title
		},

		/**
		 * The page description run through the host translate function.
		 *
		 * @return {string}
		 */
		/**
		 * The description before its tokens are filled: the reader's
		 * `descriptionByRole` line, else the page's `description`.
		 *
		 * @return {string}
		 */
		baseDescription() {
			const role = this.cnManifest?.runtime?.user?.primaryRole
			const line = typeof role === 'string' ? this.descriptionByRole?.[role] : undefined
			const text = typeof line === 'string' && line !== '' ? line : this.description
			if (typeof text !== 'string' || !text.includes('{school}')) {
				return text
			}
			if (this.schoolName !== '') {
				return text.split('{school}').join(this.schoolName)
			}
			const without = typeof role === 'string' ? this.descriptionSchool?.without?.[role] : undefined
			return typeof without === 'string' && without !== '' ? without : text.replace(/\s*\{school\}/g, '')
		},

		resolvedDescription() {
			if (this.fetchedDescription !== '') {
				return this.fetchedDescription
			}
			if (!this.baseDescription) {
				return this.baseDescription
			}
			// `{filter.<key>}`: the page filter's active choice, read as a period
			// (DqProcesanalyse "Afgehandelde zaken januari tot en met september 2026").
			// `{dateRange}`: the dashboard's active date range, read as a period
			// (DqDashboard "Hoe het team ervoor staat · oktober 2026"); `{today|<format>}`:
			// today through a row template format (DqTermijnen "Week 41 · alle teams").
			return this.effectiveTranslate(this.baseDescription)
				.replace(/\{filter\.([\w-]+)\}/g, (token, key) => this.pageFilterPeriodText(key))
				.replace(/\{dateRange\}/g, () => this.dateRangePeriodText())
				.replace(/\{today\|([\w:]+)\}/g, (token, format) => fillTemplate(`{today|${format}}`, { today: new Date().toISOString() }))
		},

		/**
		 * Whether the widget grid should be drag/resize/remove-able — the
		 * consumer's own edit toggle OR the Buildiq in-app editor (ADR-041).
		 * Unwraps the injected `cnEditingBody` ref.
		 *
		 * @return {boolean}
		 */
		gridEditable() {
			return this.isEditing || this.editingBody
		},

		/**
		 * Whether Buildiq is editing the page (the injected `cnEditingBody`
		 * ref, or a plain boolean). Buildiq is the layout editor: while it
		 * edits, the grid shows and changes the manifest layout, also on a
		 * page with `userLayout`.
		 *
		 * @return {boolean}
		 */
		editingBody() {
			const e = this.cnEditingBody
			return Boolean(e && typeof e === 'object' && 'value' in e ? e.value : e)
		},

		/** @return {boolean} Whether the grid shows this user's arrangement. */
		showsUserLayout() {
			return this.keepsUserLayout && !this.editingBody && Array.isArray(this.userLayoutItems)
		},

		/**
		 * The layout actually handed to the grid. In live (non-edit) mode,
		 * widgets that would render nothing right now — a `visibleWhen`
		 * that has not evaluated true, or a banner with no text — are
		 * REMOVED and the remaining items are re-compacted upward:
		 * GridStack runs `float: true`, so a hidden widget otherwise keeps
		 * its wrapper card and its reserved grid row, and a dashboard whose
		 * fail-safe-hidden widgets are (correctly) hidden opens on a column
		 * of tall empty cards.
		 *
		 * Purely a display transform: the authored `layout` prop is never
		 * mutated (`onLayoutChange` merges geometry back into the FULL
		 * authored array by id, so collapsed items survive round-trips), and
		 * edit mode returns the authored layout untouched so hidden widgets
		 * stay visible, placeable and configurable while editing.
		 *
		 * @return {Array<object>}
		 */
		displayLayout() {
			if (this.gridEditable) {
				return this.renderedLayout
			}
			const items = this.renderedLayout || []
			const visible = items.filter((item) => !this.isCollapsedWidget(item))
			if (visible.length === items.length) {
				return items
			}
			return this.compactDisplayLayout(visible)
		},

		/**
		 * The responsive columns of the grid. Below 640px the widgets stack in
		 * one column in reading order (top to bottom, then left to right)
		 * instead of squeezing the columns into a phone. One threshold only:
		 * intermediate counts would rescale every desktop layout. A page's own
		 * `columnOpts` wins; `responsive: false` keeps fixed columns.
		 *
		 * @return {object|null} GridStack `columnOpts`, or null.
		 * @spec openspec/specs/phone-width-layout/spec.md#requirement-a-dashboard-reflows-to-one-column-at-phone-width
		 */
		gridColumnOpts() {
			if (this.columnOpts !== undefined) {
				return this.columnOpts
			}
			if (!this.responsive) {
				return null
			}
			return { columnMax: this.columns, ...getDashboardColumnOpts([{ w: 640, c: 1 }], 'list') }
		},

		/**
		 * The layout this page renders: the user's arrangement when they have
		 * one, the manifest otherwise.
		 *
		 * Falling back to the manifest is what makes every failure safe. A
		 * record that has not loaded yet, an instance with no preference
		 * route, a user who has never arranged the page: all three render the
		 * page the admin shipped, which is the page that was there before.
		 *
		 * @return {Array<object>} The layout.
		 */
		renderedLayout() {
			const fromWorkspace = this.editingBody ? null : this.layoutFromWorkspace()
			const base = fromWorkspace || (this.showsUserLayout ? this.userLayoutItems : this.layout)
			if (!Array.isArray(base)) {
				return base
			}
			// The KPI row is not part of the grid, and a widget the user hid
			// is not drawn.
			const kpi = Array.isArray(this.kpiRow) ? this.kpiRow : []
			if (kpi.length === 0 && !base.some((item) => item && item.hidden === true)) {
				return base
			}

			return base.filter((item) => !kpi.includes(item.widgetId) && (item.hidden !== true || this.isLayoutLocked(item.widgetId)))
		},

		/**
		 * Whether the page keeps a per-user layout: `userLayout`, or the
		 * layout panel, which stores what the user arranges.
		 *
		 * @return {boolean}
		 */
		keepsUserLayout() {
			return this.userLayout || this.layoutPanel
		},

		/**
		 * The sections the layout panel lists: the grid's widgets in reading
		 * order (top to bottom, then left to right), hidden ones included,
		 * the KPI row left out.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-user-arranges-the-page-in-a-side-panel
		 * @return {Array<{id: string, label: string, hidden: boolean}>}
		 */
		layoutPanelItems() {
			const kpi = Array.isArray(this.kpiRow) ? this.kpiRow : []
			return this.panelBaseLayout()
				.filter((item) => item && !kpi.includes(item.widgetId))
				.map((item) => {
					const locked = this.isLayoutLocked(item.widgetId)
					return { id: String(item.widgetId), label: this.getWidgetTitle(item) || String(item.widgetId), hidden: !locked && item.hidden === true, locked }
				})
		},

		/**
		 * Effective Refresh visibility for custom-slot widgets. An explicit
		 * `widgetShowRefresh` prop wins; when unset (`null`), show Refresh
		 * only if the app attached a `@widget-refresh` listener that will
		 * handle it. (The page always attaches its own `@refresh` re-emitter
		 * to each wrapper, so wrapper-level auto-detection can't be relied on
		 * here — we resolve it at the page instead.)
		 *
		 * @return {boolean}
		 */
		effectiveWidgetShowRefresh() {
			if (this.widgetShowRefresh !== null) {
				return this.widgetShowRefresh
			}
			// `$.vnode.props`, not `$attrs`: a declared emit is stripped out of
			// `$attrs`. And the key is `onWidgetRefresh` — Vue's compiler
			// camelizes every `v-on` argument, so the hyphenated
			// `$attrs['onWidget-refresh']` this used to read was `undefined`
			// unconditionally and the auto-detect never once fired.
			return Boolean(this.$.vnode.props?.onWidgetRefresh)
		},

		/**
		 * Stable id for the page-level Actions menu. Prefers the explicit
		 * `pageId` prop; falls back to a slugified `title`, then
		 * `'dashboard'`.
		 *
		 * @return {string}
		 */
		resolvedPageId() {
			if (this.pageId) {
				return this.pageId
			}
			const slug = (this.title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
			return slug || 'dashboard'
		},

		/**
		 * Whether the caller supplied an `action-items` slot — forwarded
		 * conditionally so the shared CnActionsMenu doesn't treat an
		 * always-present pass-through template as content.
		 *
		 * @return {boolean}
		 */
		hasActionItemsSlot() {
			return Boolean(this.$slots['action-items']) || Boolean(this.$slots && this.$slots['action-items'])
		},

		/**
		 * True when the date-range header should render. `false`,
		 * `null`, and `{ enabled: false }` all collapse to `false`.
		 */
		dateRangeEnabled() {
			return !!(this.dateRange && this.dateRange.enabled === true)
		},

		/**
		 * True when the header date-range picker should render. The
		 * range feature must be enabled AND `showHeaderPicker` must not
		 * be explicitly false. Defaults to showing the header (backwards
		 * compatible) — consumers that drive the range entirely through
		 * per-widget chart chips set `dateRange.showHeaderPicker: false`
		 * to drop the redundant header control.
		 *
		 * @return {boolean}
		 */
		showHeaderDateRange() {
			return this.dateRangeEnabled && this.dateRange.showHeaderPicker !== false
		},

		/**
		 * Whether the segmented period group sits at the end of the
		 * description line (`dateRange.placement: "description"`) instead of
		 * in a row of its own. Only for the segmented control without a
		 * custom range, whose from/to popover keeps the row of its own.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/page-header/spec.md#requirement-a-dashboard-can-show-its-period-on-the-description-line
		 */
		datePeriodInDescription() {
			return this.showHeaderDateRange && this.dateRangeControl === 'segmented'
				&& this.dateRange.placement === 'description' && !this.hasCustomPreset
		},

		/**
		 * The page filters drawn as a segmented group on the description
		 * line (`control: "segmented"`, `placement: "description"`).
		 * Without a header row they fall back to the filter row.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-page-filter-as-a-segmented-group-on-the-description-line
		 * @return {Array<object>}
		 */
		descriptionPageFilters() {
			if (!this.showHeader) {
				return []
			}
			return (this.pageFilters || []).filter((pf) => pf && pf.key && pf.control === 'segmented' && pf.placement === 'description')
		},

		/**
		 * The page filters drawn in the filter row under the header: every
		 * filter the description line does not draw.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-page-filter-as-a-segmented-group-on-the-description-line
		 * @return {Array<object>}
		 */
		rowPageFilters() {
			const inDescription = [...this.descriptionPageFilters, ...this.descriptionSelectFilters]
			// `control: "none"` holds a value for the widgets and the
			// description and draws no control (DqDoorlooptijd's fixed period).
			return (this.pageFilters || []).filter((pf) => pf && pf.key && pf.control !== 'none' && !inDescription.includes(pf))
		},

		/**
		 * The select page filters drawn on the description line
		 * (`placement: "description"`, any control but `segmented`), before
		 * the period group: DqDoorlooptijd's "alle zaaktypen". Without a
		 * header row they fall back to the filter row.
		 *
		 * @spec openspec/specs/dashboard-select-filter-in-description/spec.md#requirement-a-select-page-filter-can-sit-on-the-description-line
		 * @return {Array<object>}
		 */
		descriptionSelectFilters() {
			if (!this.showHeader) {
				return []
			}
			return (this.pageFilters || []).filter((pf) => pf && pf.key && pf.control !== 'segmented' && pf.control !== 'none' && pf.placement === 'description')
		},

		/**
		 * Every page filter the description line draws, in the order the
		 * page declares them, selects and segmented groups alike.
		 *
		 * @spec openspec/specs/dashboard-description-filters-in-order/spec.md#requirement-the-description-line-draws-its-page-filters-in-declared-order
		 * @return {Array<object>}
		 */
		descriptionFilters() {
			const drawn = [...this.descriptionPageFilters, ...this.descriptionSelectFilters]
			return (this.pageFilters || []).filter((pf) => drawn.includes(pf))
		},

		/**
		 * The edit button's label through the app's translate: a manifest's
		 * `editLabel` ("Edit layout", DqDashboard) reads in the user's language.
		 *
		 * @return {string}
		 */
		shownEditLabel() {
			return this.effectiveTranslate(this.editLabel)
		},

		/**
		 * The done button's label through the app's translate.
		 *
		 * @return {string}
		 */
		shownDoneLabel() {
			return this.effectiveTranslate(this.doneLabel)
		},

		/**
		 * The preset list passed to the picker. Falls back to the
		 * `DEFAULT_DATE_RANGE_PRESETS` constant when the consumer
		 * doesn't supply one.
		 */
		effectivePresets() {
			const presets = Array.isArray(this.dateRange?.presets) && this.dateRange.presets.length > 0
				? this.dateRange.presets
				: DEFAULT_DATE_RANGE_PRESETS
			// Labels in the user's language (screens-dashboard-i18n): the app's
			// catalogue first, then the library's own for the default labels.
			return presets.map((p) => ({ ...p, label: translatePresetLabel(p.label, this.effectiveTranslate) }))
		},

		/**
		 * Which header date-range control to render. `'pills'` swaps the
		 * select + two date inputs for a compact segmented pill row; any
		 * other value (or none) keeps the default `CnDateRangePicker`.
		 *
		 * @return {string}
		 */
		dateRangeControl() {
			const control = this.dateRange?.control
			return control === 'pills' || control === 'segmented' ? control : 'picker'
		},

		/**
		 * Whether the app takes the board look (`cnLook` is `board`).
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-the-board-dashboard-header
		 * @return {boolean}
		 */
		isBoardLook() {
			return normalizeLook(this.cnLook) === 'board'
		},

		/**
		 * The options of the segmented period group: the presets, and the
		 * custom range, when offered, as the last segment.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-the-period-as-a-segmented-group
		 * @return {Array<{value: string, label: string}>}
		 */
		segmentedOptions() {
			const options = this.pillPresets.map((p) => ({ value: p.id, label: p.label }))
			if (this.hasCustomPreset) {
				options.push({ value: 'custom', label: this.customRangeLabel })
			}
			return options
		},

		/**
		 * The segment that is pressed: the current range's preset.
		 *
		 * @return {string|null}
		 */
		segmentedValue() {
			return (this.currentRange && this.currentRange.preset) || null
		},

		/**
		 * Accessible name of the period group.
		 *
		 * @return {string}
		 */
		datePeriodLabel() {
			return t('nextcloud-vue', 'Period')
		},

		/**
		 * The KPI row's widgets as layout-like items (`{ widgetId }`), in the
		 * order `kpiRow` lists them.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-kpi-row-above-the-grid
		 * @return {Array<{widgetId: string}>}
		 */
		kpiRowItems() {
			const ids = Array.isArray(this.kpiRow) ? this.kpiRow : []
			const items = []
			for (const id of ids) {
				if (this.getWidgetDef(id) || this.hasWidgetSlot(id)) {
					// A tile a page control hides surrenders its cell.
					if (!this.gridEditable && this.isHiddenByWorkspace(id)) {
						continue
					}
					// So does a tile whose audience check was read and
					// refused the reader: an empty "—" tile reads as a
					// figure of nothing, not as "not for you".
					if (!this.gridEditable && this.isRefusedKpi(id)) {
						continue
					}
					items.push({ widgetId: id })
				} else if (process.env.NODE_ENV !== 'production') {
					// eslint-disable-next-line no-console
					console.warn(`[CnDashboardPage] kpiRow names the widget "${id}", which is not defined; skipped.`)
				}
			}
			return items
		},

		/**
		 * Compact, always-present label for the per-widget date chip
		 * (`layout[].dateChip`). Prefers the active preset's own label (e.g.
		 * `7d` / `30d` / `All`) so a KPI card surfaces a tidy period token;
		 * falls back to the concrete `from – to` span for a manual range, and
		 * to a generic "Date range" when neither is known. NEVER empty, so the
		 * chip stays clickable even on an unbounded ("All") range.
		 *
		 * @return {string} The chip label.
		 */
		dashboardRangeChipLabel() {
			const rng = this.currentRange || this.dashboardDateRange
			if (rng && rng.preset && rng.preset !== 'custom') {
				const preset = this.effectivePresets.find((p) => p && p.id === rng.preset)
				if (preset && preset.label) {
					return preset.label
				}
			}
			return this.formatDashboardDateRange() || t('nextcloud-vue', 'Date range')
		},

		/**
		 * Preset list rendered as pills — `effectivePresets` minus the
		 * manual `custom` entry (which surfaces as a separate de-emphasised
		 * popover pill instead of a bare toggle).
		 *
		 * @return {Array<{ id: string, label: string }>}
		 */
		pillPresets() {
			return this.effectivePresets.filter((p) => p && p.id !== 'custom')
		},

		/**
		 * Whether a `custom` preset exists in the list — drives the optional
		 * "Custom range" popover pill in pills mode.
		 *
		 * @return {boolean}
		 */
		hasCustomPreset() {
			return this.effectivePresets.some((p) => p && p.id === 'custom')
		},

		/**
		 * Accessible label for the pill toggle group.
		 *
		 * @return {string}
		 */
		datePillsGroupLabel() {
			return t('nextcloud-vue', 'Date range')
		},

		/**
		 * Label for the custom-range pill: the `custom` preset's own label
		 * when set, else a sensible default.
		 *
		 * @return {string}
		 */
		customRangeLabel() {
			const c = this.effectivePresets.find((p) => p && p.id === 'custom')
			return (c && c.label) || t('nextcloud-vue', 'Custom range')
		},

		/**
		 * True when the host fills the `body` slot, which then owns the body.
		 *
		 * @return {boolean}
		 */
		hasBodySlot() {
			return typeof this.$slots.body === 'function'
		},

		/**
		 * True when the dashboard has either classic grid widgets (via
		 * `layout`) or declarative `content[]` widget-ref items to render.
		 */
		hasWidgets() {
			// Depend on the (always-reactive) edit flag so this computed
			// re-evaluates when in-app edit mode flips. Manifest arrays are raw
			// until useManifestEditor.enter() observes them in place — a cache
			// built pre-edit has no reactive deps and would stay frozen forever,
			// keeping the empty state on screen after the first Add widget.
			// Re-evaluating post-enter re-subscribes against the reactive graph.
			// eslint-disable-next-line @typescript-eslint/no-unused-expressions -- the read IS the effect: it registers the reactive dependency.
			this.gridEditable
			return this.layout.length > 0 || this.widgetRefItems.length > 0
		},

		/**
		 * Whether the grid sections render at all: not while loading, not
		 * on the empty page and not on a widget-ref content page. Widget
		 * predicates that are still settling do not hold the grid; each such
		 * widget shows its own loading state (isPendingWidget).
		 *
		 * @return {boolean}
		 * @spec openspec/specs/view-switch-containers/spec.md#requirement-a-page-declares-views-that-each-hold-a-widget-grid
		 */
		gridSectionsShown() {
			if (this.loading) {
				return false
			}
			if (!this.hasWidgets && !this.hasBodyWidgets && !this.hasViews) {
				return false
			}
			return this.widgetRefItems.length === 0
		},

		/**
		 * The chosen view's layout as the grid draws it: in live mode the
		 * widgets that would draw nothing leave and the rest close up, as
		 * for the page's own layout.
		 *
		 * @return {Array<object>}
		 * @spec openspec/specs/view-switch-containers/spec.md#requirement-a-view-with-nothing-to-draw-says-so
		 */
		viewDisplayLayout() {
			const items = this.activeViewLayout
			if (this.gridEditable) {
				return items
			}
			const visible = items.filter((item) => !this.isCollapsedWidget(item))
			return visible.length === items.length ? items : this.compactDisplayLayout(visible)
		},

		/**
		 * Whether the page declares widgets but every one of them is hidden
		 * for this reader: its own layout has items, none is left to draw,
		 * and there is no view, body section or widget-ref content to show
		 * instead. Never while editing, where hidden widgets stay placeable.
		 *
		 * @return {boolean}
		 */
		pageIsHiddenForReader() {
			if (this.gridEditable || this.hasViews || this.hasBodyWidgets || this.widgetRefItems.length > 0) {
				return false
			}
			return (this.renderedLayout || []).length > 0 && this.displayLayout.length === 0
		},

		/**
		 * Whether the chosen view has nothing to draw.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/view-switch-containers/spec.md#requirement-a-view-with-nothing-to-draw-says-so
		 */
		viewIsEmpty() {
			return this.hasViews && this.viewDisplayLayout.length === 0
		},

		/**
		 * The grids this page draws. Without views: the page's own layout,
		 * as it always was. With views: the page's own layout when it has
		 * items, then the chosen view's layout in the region the switch
		 * controls (left out when the view is empty; the empty state takes
		 * the region then).
		 *
		 * @return {Array<{key: string, view: boolean, layout: Array<object>, editable: boolean, attrs: object}>}
		 * @spec openspec/specs/view-switch-containers/spec.md#requirement-a-page-declares-views-that-each-hold-a-widget-grid
		 */
		/**
		 * Whether any widget on the grid still waits for its first content:
		 * a pending condition, or a renderer that has not reported `loaded`.
		 *
		 * @return {boolean}
		 * @spec openspec/changes/archive/2026-12-05-widget-placeholder-shape/specs/dashboard-page/spec.md#requirement-one-status-line-announces-the-pages-loading
		 */
		widgetsBusy() {
			return this.gridSections.some((section) => (section.layout || []).some((item) => this.isItemBusy(item)))
		},

		gridSections() {
			if (!this.gridSectionsShown) {
				return []
			}
			const page = { key: 'page', view: false, layout: this.displayLayout, editable: this.gridEditable, sideColumn: this.gridSideColumn, columnWeights: this.pageColumnWeights(), attrs: {} }
			if (!this.hasViews) {
				return [page]
			}
			const sections = this.displayLayout.length > 0 ? [page] : []
			if (!this.viewIsEmpty) {
				sections.push({
					key: `view-${this.activeViewId}`,
					view: true,
					layout: this.viewDisplayLayout,
					// With `userLayout` the user arranges the view too; the
					// arrangement is kept per view (pageViews mixin).
					editable: this.gridEditable,
					sideColumn: this.activeView.gridSideColumn || null,
					attrs: {
						id: this.viewRegionId,
						role: 'region',
						'aria-label': this.activeView.label,
						class: 'cn-page-view-region',
						'data-testid': 'cn-dashboard-page-view-region',
					},
				})
			}
			return sections
		},

		/**
		 * The widget settings object handed to CnWidgetStyleEditorModal,
		 * built from the widget definition currently being configured
		 * (`configWidgetId`). Carries the chrome fields the editor reads /
		 * mutates (`title`, `styleConfig`, `showTitle`, `customTitle`,
		 * `customIcon`, `content`) plus the widget `id`. Returns an empty
		 * shell when nothing is selected so the modal's `required` widget
		 * prop never sees null.
		 *
		 * @return {object}
		 */
		configWidget() {
			const def = this.getWidgetDef(this.configWidgetId) || {}
			// Bridge legacy data-driven widgets (chart / stats-block / table that
			// carry top-level `props` + `dataSource` instead of `content`) into a
			// `content` shape so their config form pre-fills. Once saved, the
			// content-aware getters take over.
			let content = def.content || {}
			if ((!content || Object.keys(content).length === 0) && (def.props || def.dataSource)) {
				content = {}
				if (def.title) {
					content.title = def.title
				}
				if (def.props) {
					content.props = def.props
					if (def.props.chartKind) {
						content.chartKind = def.props.chartKind
					}
				}
				if (def.dataSource) {
					content.dataSource = def.dataSource
				}
			}
			return {
				id: def.id || this.configWidgetId,
				type: def.type || '',
				title: def.title || '',
				styleConfig: def.styleConfig || {},
				// Left raw (possibly undefined) so the modal can apply the
				// card-aware default rather than being handed a coerced `true`.
				showTitle: def.showTitle,
				customTitle: def.customTitle || '',
				customIcon: def.customIcon || '',
				content,
			}
		},

		/**
		 * Filtered list of `widget-ref` items from `content[]`.
		 * Unknown `type` values are logged and excluded so future
		 * content item types can be added without breaking existing
		 * dashboards.
		 *
		 * @return {Array<{ type: 'widget-ref', ref: string }>}
		 */
		widgetRefItems() {
			const out = []
			for (const item of this.content) {
				if (!item || typeof item !== 'object') {
					continue
				}
				if (item.type === 'widget-ref') {
					out.push(item)
				} else {
					// eslint-disable-next-line no-console
					console.warn(`[CnDashboardPage] Unknown content item type "${item.type}" — only "widget-ref" is supported. Item will be skipped.`)
				}
			}
			return out
		},

		/**
		 * Whether any in-body sections are configured (drives the three
		 * placement mounts of CnBodySections).
		 *
		 * @return {boolean}
		 */
		hasBodyWidgets() {
			return Array.isArray(this.bodyWidgets) && this.bodyWidgets.length > 0
		},

		/**
		 * Sections that land at the END placement: those with no `placement` (the
		 * default) or an explicit `placement: "end"`. The two named placement
		 * mounts (`before-grid` / `after-grid`) filter by their own value, so this
		 * computed excludes them to avoid double-rendering.
		 *
		 * @return {Array}
		 */
		endPlacementSections() {
			const named = ['before-grid', 'after-grid']
			return (Array.isArray(this.bodyWidgets) ? this.bodyWidgets : [])
				.filter((s) => !s || !s.placement || !named.includes(s.placement))
		},

		/**
		 * Page context forwarded to CnBodySections for token resolution
		 * (`@workspace.<key>` / `@page.<key>` / `@config.<key>` + time tokens) AND
		 * provided on `cnSectionContext` for host section components that inject.
		 * The optional object scoping (`objectId` / `register` / `schema`) is read
		 * from `integrationContext` so an object-scoped dashboard can resolve
		 * `@objectId` / `@object.<field>` too.
		 *
		 * @return {{objectId: (string|null), register: string, schema: string, workspace: object, config: object}}
		 */
		sectionContext() {
			const ic = this.integrationContext || {}
			return {
				objectId: (ic.objectId !== undefined && ic.objectId !== null) ? String(ic.objectId) : null,
				register: ic.register || '',
				schema: ic.schema || '',
				workspace: this.workspaceContext,
				config: this.appConfigRef,
			}
		},

		/**
		 * The `descriptionSource` url with the page's tokens filled
		 * (`@workspace.<key>` from a page control, `@config.<key>`,
		 * `@objectId`); '' when the page has no source, or while a workspace
		 * value the url names is still empty (a page control that sets its
		 * value after the page is created), so no half-built url is read.
		 *
		 * @spec openspec/specs/dashboard-description-source/spec.md#requirement-a-description-source-follows-the-pages-workspace
		 * @return {string} The url to read.
		 */
		descriptionSourceUrl() {
			const source = this.descriptionSource
			if (!source || typeof source.url !== 'string' || source.url === '') {
				return ''
			}
			const workspace = this.workspaceContext || {}
			const waiting = [...source.url.matchAll(/@(?:workspace|page)\.([A-Za-z0-9_]+)(\?)?/g)]
				.some(([, key, optional]) => optional !== '?' && (workspace[key] === undefined || workspace[key] === null || workspace[key] === ''))
			if (waiting) {
				return ''
			}
			return interpolateUrlTokens(source.url, this.sectionContext)
		},
	},

	watch: {
		/**
		 * The folded actions' menu entries come from the CnActionButtons that
		 * draws them; when none are folded it is gone, so its last entries go too.
		 *
		 * @param {Array<object>} folded The header actions folded into the menu.
		 */
		foldedHeaderActions(folded) {
			if (!folded || folded.length === 0) {
				this.phoneHeaderEntries = []
			}
		},

		widgetsBusy: {
			immediate: true,
			handler(busy) {
				this.onWidgetsBusyChange(busy)
			},
		},

		downloadPlanKey: {
			immediate: true,
			handler() {
				this.readDownload()
			},
		},

		/**
		 * Re-evaluate the widget predicates when the defs change — the
		 * in-app editor (ADR-041) mutates widget defs in place and "Add
		 * widget" pushes into the same array, so a deep watch is the only
		 * signal that a widget's `visibleWhen` was added or edited.
		 */
		widgets: {
			deep: true,
			handler() {
				this.evaluateWidgetConditions()
			},
		},

		/** A view's widgets carry predicates too. */
		views: {
			deep: true,
			handler() {
				this.evaluateWidgetConditions()
			},
		},

		/**
		 * A widget's `visibleWhen` endpoint may name the page's workspace
		 * (`@workspace.<key>`), so a page control's choice re-asks it.
		 */
		workspaceContext: {
			deep: true,
			handler() {
				this.evaluateWidgetConditions()
			},
		},

		/**
		 * A page control changed what the description's url names: read it
		 * again for the new value.
		 *
		 * @spec openspec/specs/dashboard-description-source/spec.md#requirement-a-description-source-follows-the-pages-workspace
		 * @param {string} url The newly filled url.
		 * @param {string} previous The url before.
		 */
		descriptionSourceUrl(url, previous) {
			if (url !== previous && url !== '') {
				this.refreshDescription()
			}
		},
	},

	created() {
		// The last placeholder handed to each cell (widgetPlaceholder); not reactive.
		this.placeholderCache = new Map()
		this.pushAiContext()
		this.initDateRange()
		this.initPageFilters()
		this.loadPageFilterOptions()
		this.evaluateWidgetConditions()
		this.loadUserLayout()
		this.watchViewport()
		this.loadDescription()
		this.loadSchoolName()
		subscribe(DESCRIPTION_REFRESH_EVENT, this.refreshDescription)
		this.startAutoRefresh()
		this.kpiRowHeldPx = readKpiRowHeight(this.kpiRowMemoryKey())
	},

	mounted() {
		this.holdKpiRowUntilDrawn()
	},

	beforeUnmount() {
		clearTimeout(this.kpiRowTimer)
		clearTimeout(this.loadAnnounceTimer)
		this.stopAutoRefresh()
		unsubscribe(DESCRIPTION_REFRESH_EVENT, this.refreshDescription)
		if (this.viewportQuery && typeof this.viewportQuery.removeEventListener === 'function') {
			this.viewportQuery.removeEventListener('change', this.onViewportChange)
		}
		if (this.cnAiContext) {
			this.cnAiContext.pageKind = 'custom'
			this.cnAiContext.registerSlug = undefined
			this.cnAiContext.schemaSlug = undefined
		}
	},

	methods: {
		/**
		 * The key under which the KPI row remembers its height: the page's grid
		 * key for a `kpi-row` section, empty while editing.
		 *
		 * @return {string} The key.
		 */
		kpiRowMemoryKey() {
			return this.gridHeightMemoryKey({ key: 'kpi-row', editable: this.gridEditable })
		},

		/**
		 * Hold the KPI row at its remembered height until every KPI cell has
		 * drawn its widget (a lazily loaded widget draws nothing at first: on
		 * pipelinq My work the row was 2px, then 128px, and moved the grid under
		 * it), at most KPI_ROW_HOLD_MS, then remember the height it settles at.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-the-kpi-row-starts-at-its-remembered-height
		 * @return {void}
		 */
		holdKpiRowUntilDrawn() {
			const started = Date.now()
			const check = () => {
				const row = this.$refs.kpiRow && this.$refs.kpiRow.$el
				if (!row || typeof row.querySelectorAll !== 'function') {
					this.kpiRowHeldPx = null
					return
				}
				const contents = Array.from(row.querySelectorAll('.cn-dashboard-page__kpi-cell .cn-widget-wrapper__content'))
				const drawn = contents.every((content) => content.firstElementChild !== null)
				if (!drawn && Date.now() - started < KPI_ROW_HOLD_MS) {
					this.kpiRowTimer = setTimeout(check, KPI_ROW_CHECK_MS)
					return
				}
				this.kpiRowHeldPx = null
				this.kpiRowTimer = setTimeout(() => {
					const settled = this.$refs.kpiRow && this.$refs.kpiRow.$el
					if (settled && typeof settled.getBoundingClientRect === 'function') {
						writeKpiRowHeight(this.kpiRowMemoryKey(), settled.getBoundingClientRect().height)
					}
				}, KPI_ROW_SAVE_DELAY_MS)
			}
			check()
		},

		/**
		 * The key under which a grid section remembers its size-to-content
		 * cell heights (CnDashboardGrid `heightMemoryKey`): per user, app,
		 * page and section, so the cards start at the height they settled at
		 * last time instead of growing in steps as the data arrives. The page
		 * is named by its `pageId`, else the address. Empty while editing.
		 *
		 * @spec openspec/specs/dashboard-grid/spec.md#requirement-a-size-to-content-cell-starts-at-its-remembered-height
		 * @param {{key: string, editable: boolean}} section The grid section.
		 * @return {string} The key.
		 */
		gridHeightMemoryKey(section) {
			if (!section || section.editable) {
				return ''
			}
			const here = typeof window !== 'undefined' && window.location ? window.location.pathname + window.location.hash : ''
			const pageName = this.pageId || here
			if (!pageName) {
				return ''
			}
			let user
			try {
				user = getCurrentUser()
			} catch {
				user = null
			}
			return [user && user.uid ? user.uid : '', this.appId, pageName, section.key].join(':')
		},

		/**
		 * Start the `autoRefresh` timer, once.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-dashboard-reads-its-widgets-again-on-a-timer
		 * @return {void}
		 */
		startAutoRefresh() {
			const cfg = this.autoRefreshConfig
			if (!cfg || this.autoRefreshTimer) {
				return
			}
			this.autoRefreshTimer = setInterval(() => {
				this.runPageRefresh()
			}, cfg.intervalSeconds * 1000)
		},

		/**
		 * Clear the `autoRefresh` timer.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-dashboard-reads-its-widgets-again-on-a-timer
		 * @return {void}
		 */
		stopAutoRefresh() {
			if (this.autoRefreshTimer) {
				clearInterval(this.autoRefreshTimer)
				this.autoRefreshTimer = null
			}
		},

		/**
		 * Read every widget again: fire `cn:page:refresh` and wait (15 s at
		 * most) for the reads the widgets hand to `waitUntil`. A read that
		 * answers `false` failed; any failure marks the page as failing,
		 * otherwise the time becomes the last good read.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-dashboard-says-when-its-data-may-be-outdated
		 * @return {Promise<void>}
		 */
		async runPageRefresh() {
			if (this.autoRefreshBusy) {
				return
			}
			this.autoRefreshBusy = true
			const work = []
			const waitUntil = (promise) => {
				work.push(Promise.resolve(promise))
			}
			emitOnBus('cn:page:refresh', { widgetId: this.resolvedPageId, title: this.title, waitUntil })
			let ceiling
			const timedOut = Symbol('timeout')
			const settled = await Promise.race([
				Promise.allSettled(work),
				new Promise((resolve) => {
					ceiling = setTimeout(() => resolve(timedOut), AUTO_REFRESH_MAX_WAIT_MS)
				}),
			])
			clearTimeout(ceiling)
			const failed = settled === timedOut
				|| settled.some((result) => result.status === 'rejected' || result.value === false)
			const now = Date.now()
			this.autoRefreshFailing = failed
			if (!failed) {
				this.autoRefreshLastGoodAt = now
			}
			this.autoRefreshCheckedAt = now
			this.autoRefreshBusy = false
		},

		/**
		 * Read the figures of the download. A newer read wins over an older one.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/dashboard-download-csv/spec.md#requirement-a-dashboard-can-be-downloaded-as-csv
		 */
		async readDownload() {
			if (!this.download) {
				this.downloadRows = null
				return
			}
			const run = (this._downloadRun || 0) + 1
			this._downloadRun = run
			this.downloadReading = true
			const rows = await readDownloadRows(this.downloadPlan)
			if (this._downloadRun !== run) {
				return
			}
			this.downloadRows = rows
			this.downloadReading = false
		},

		/**
		 * Save the figures as `<downloadName>-<yyyy-mm-dd>.csv`.
		 *
		 * @return {void}
		 * @spec openspec/specs/dashboard-download-csv/spec.md#requirement-a-dashboard-can-be-downloaded-as-csv
		 */
		saveDownload() {
			if (!this.downloadReady) {
				return
			}
			saveTextFile(toCsv(this.downloadRows), downloadFileName(this.downloadName))
		},

		/**
		 * Follow the phone breakpoint (640px, where the board grid stacks to
		 * one column), so a widget declared for one `viewport` shows only
		 * there.
		 *
		 * @spec openspec/specs/dashboard-widget-viewport/spec.md#requirement-a-widget-can-be-drawn-on-a-phone-only-or-a-wide-screen-only
		 * @return {void}
		 */
		watchViewport() {
			if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
				return
			}
			this.viewportQuery = window.matchMedia('(max-width: 639px)')
			this.narrowViewport = this.viewportQuery.matches === true
			if (typeof this.viewportQuery.addEventListener === 'function') {
				this.viewportQuery.addEventListener('change', this.onViewportChange)
			}
		},

		/**
		 * The page's `descriptionSource` body, read once per load and shared:
		 * the description, any header component asking the same url and any
		 * widget whose `endpointSource` GETs that url get the same request.
		 *
		 * @spec openspec/specs/dashboard-description-source/spec.md#requirement-a-component-on-the-page-reuses-the-descriptions-read
		 * @param {{force?: boolean}} [opts] `force: true` reads past the shared cache (a refresh).
		 * @return {Promise<object>} The endpoint's answer body.
		 */
		readDescriptionSource(opts) {
			const sourceUrl = this.descriptionSourceUrl
			if (this.descriptionRead === null || this.descriptionReadUrl !== sourceUrl) {
				this.descriptionReadUrl = sourceUrl
				// Through the widgets' shared endpoint cache, so a widget whose
				// endpointSource GETs the same url without params reuses this read
				const url = /^https?:/i.test(sourceUrl) ? sourceUrl : sourceUrl.replace(/^\/index\.php/, '')
				this.descriptionRead = fetchSharedResponse({ method: 'GET', url, params: {} }, opts)
			}
			return this.descriptionRead
		},

		/**
		 * The shared `descriptionSource` read for a component that asks the
		 * same url (an app path, with or without `/index.php`); null when the
		 * page has no source or another one, so the caller reads on its own.
		 *
		 * @spec openspec/specs/dashboard-description-source/spec.md#requirement-a-component-on-the-page-reuses-the-descriptions-read
		 * @param {string} url The url the component would read.
		 * @return {Promise<object>|null} The shared read, or null.
		 */
		sharedDescriptionRead(url) {
			const source = this.descriptionSource
			if (!source || typeof source.url !== 'string' || source.url === '' || typeof url !== 'string') {
				return null
			}
			const bare = (path) => path.replace(/^\/index\.php/, '')
			if (bare(source.url) !== bare(url) && bare(this.descriptionSourceUrl) !== bare(url)) {
				return null
			}
			return this.readDescriptionSource()
		},

		/**
		 * Something on the page changed what the description says (the
		 * availability toggle saved): read the source again.
		 *
		 * @spec openspec/specs/dashboard-description-source/spec.md#requirement-a-component-on-the-page-reuses-the-descriptions-read
		 * @return {Promise<void>}
		 */
		refreshDescription() {
			this.descriptionRead = null
			return this.loadDescription({ force: true })
		},

		/**
		 * Read the instance's school for the `{school}` token, once: the name
		 * of the one object of `descriptionSchool`'s schema. None or several
		 * objects, or a failed read, leave the name empty.
		 *
		 * @return {Promise<void>}
		 */
		async loadSchoolName() {
			const source = this.descriptionSchool
			if (!source || !source.register || !source.schema) {
				return
			}
			const hasToken = [this.description, ...Object.values(this.descriptionByRole || {})]
				.some((line) => typeof line === 'string' && line.includes('{school}'))
			if (!hasToken) {
				return
			}
			try {
				const url = `/apps/openregister/api/objects/${encodeURIComponent(source.register)}/${encodeURIComponent(source.schema)}`
				const data = await fetchSharedResponse({ method: 'GET', url, params: { _limit: 2 } })
				const rows = Array.isArray(data?.results) ? data.results : []
				const name = rows.length === 1 ? rows[0]?.[source.nameProperty || 'name'] : ''
				this.schoolName = typeof name === 'string' ? name : ''
			} catch {
				this.schoolName = ''
			}
		},

		/**
		 * Read the description from `descriptionSource`, once.
		 *
		 * @spec openspec/specs/dashboard-description-source/spec.md#requirement-a-dashboards-description-can-come-from-an-endpoint
		 * @param {{force?: boolean}} [opts] `force: true` reads past the shared cache (a refresh).
		 * @return {Promise<void>}
		 */
		async loadDescription(opts) {
			const source = this.descriptionSource
			if (!source || typeof source.url !== 'string' || source.url === '') {
				return
			}
			const url = this.descriptionSourceUrl
			if (url === '') {
				return
			}
			try {
				const data = await this.readDescriptionSource(opts)
				const text = String(source.path || 'text').split('.').reduce((value, key) => (value && typeof value === 'object' ? value[key] : undefined), data)
				if (typeof text === 'string' && url === this.descriptionSourceUrl) {
					this.fetchedDescription = text
					this.descriptionShownUrl = url
				}
			} catch {
				// An unreadable answer keeps the manifest description, also
				// in place of a description read for another workspace value.
				if (this.descriptionShownUrl !== this.descriptionSourceUrl) {
					this.fetchedDescription = ''
				}
			}
		},

		/**
		 * The window crossed the phone breakpoint.
		 *
		 * @param {{matches: boolean}} event The media query change.
		 * @return {void}
		 */
		onViewportChange(event) {
			this.narrowViewport = event && event.matches === true
		},

		/**
		 * Whether a widget's `viewport` (`"narrow"`: a phone only, `"wide"`:
		 * a wider window only) keeps it off the current window.
		 *
		 * @param {object|null} def The widget definition.
		 * @return {boolean} True when the widget must not draw here.
		 * @spec openspec/specs/dashboard-widget-viewport/spec.md#requirement-a-widget-can-be-drawn-on-a-phone-only-or-a-wide-screen-only
		 */
		isOffViewport(def) {
			const viewport = def && def.viewport
			if (viewport === 'narrow') {
				return !this.narrowViewport
			}
			if (viewport === 'wide') {
				return this.narrowViewport
			}
			return false
		},

		/**
		 * The layout of the first `layoutWhen` entry whose condition holds on
		 * the workspace, or null when none applies.
		 *
		 * @return {Array<object>|null}
		 * @spec openspec/specs/dashboard-layout-when/spec.md#requirement-a-dashboard-can-arrange-its-cards-by-the-pages-workspace
		 */
		layoutFromWorkspace() {
			const entry = this.layoutEntryFromWorkspace()
			return entry ? entry.layout : null
		},

		/**
		 * The first `layoutWhen` entry whose condition holds on the workspace,
		 * or null when none applies.
		 *
		 * @return {object|null}
		 * @spec openspec/specs/dashboard-layout-when/spec.md#requirement-a-dashboard-can-arrange-its-cards-by-the-pages-workspace
		 */
		layoutEntryFromWorkspace() {
			const workspace = this.workspaceContext || {}
			for (const entry of Array.isArray(this.layoutWhen) ? this.layoutWhen : []) {
				if (entry && Array.isArray(entry.layout) && isWorkspaceCondition(entry.when) && evaluateWorkspaceCondition(entry.when, workspace)) {
					return entry
				}
			}
			return null
		},

		/**
		 * The column weights of the page's grid: the applying `layoutWhen`
		 * entry's own, else the page's.
		 *
		 * @return {Array<object>|null}
		 * @spec openspec/specs/dashboard-column-weights/spec.md#requirement-a-dashboard-can-weigh-its-column-groups
		 */
		pageColumnWeights() {
			const entry = this.layoutEntryFromWorkspace()
			if (entry && Array.isArray(entry.gridColumnWeights)) {
				return entry.gridColumnWeights
			}
			return Array.isArray(this.gridColumnWeights) ? this.gridColumnWeights : null
		},

		/**
		 * The first `titleWhen` title whose condition holds on the workspace,
		 * its `{workspace.<key>}` tokens filled; '' when none applies.
		 *
		 * @spec openspec/specs/dashboard-title-from-workspace/spec.md#requirement-a-dashboard-title-can-follow-the-pages-workspace
		 * @return {string}
		 */
		titleFromWorkspace() {
			const workspace = this.workspaceContext || {}
			for (const entry of Array.isArray(this.titleWhen) ? this.titleWhen : []) {
				if (!entry || typeof entry.title !== 'string' || !isWorkspaceCondition(entry.when) || !evaluateWorkspaceCondition(entry.when, workspace)) {
					continue
				}
				let complete = true
				const title = this.effectiveTranslate(entry.title).replace(/\{workspace\.([\w.-]+)\}/g, (token, key) => {
					const value = workspace[key]
					if (value === undefined || value === null || value === '') {
						complete = false
						return ''
					}
					return String(value)
				})
				if (complete) {
					return title
				}
			}
			return ''
		},

		/**
		 * Re-emit the page-level CnActionsMenu `@refresh` to the host,
		 * passing the synthetic event through so a host listener can
		 * `preventDefault()` the built-in default (event-bus emit on
		 * `cn:page:refresh`). Distinct from `@widget-refresh`, which the
		 * per-widget menus emit.
		 *
		 * @param {{ widgetId: string, title: string }} payload Action payload.
		 * @param {{ defaultPrevented: boolean, preventDefault: () => void }} ev Synthetic event.
		 * @return {void}
		 */
		onActionsRefresh(payload, ev) {
			/**
			 * @event refresh User clicked Refresh in the page-level overflow
			 * Actions menu. Payload: `{ widgetId, title }`. Handlers may
			 * call the second arg's `preventDefault()` to suppress the
			 * built-in default (event-bus emit on `cn:page:refresh`).
			 * @type {{ widgetId: string, title: string }}
			 */
			this.$emit('refresh', payload, ev)
		},

		/**
		 * Re-emit the page-level CnActionsMenu `@request-feature` to the
		 * host. Distinct from `@widget-request-feature`.
		 *
		 * @param {{ widgetId: string, title: string }} payload Action payload.
		 * @param {{ defaultPrevented: boolean, preventDefault: () => void }} ev Synthetic event.
		 * @return {void}
		 */
		onActionsRequestFeature(payload, ev) {
			/**
			 * @event request-feature User clicked Request a feature in the
			 * page-level overflow Actions menu. Payload: `{ widgetId,
			 * title }`. Handlers may call the second arg's
			 * `preventDefault()` to suppress the built-in default
			 * (opening the forge's feature-request issue form).
			 * @type {{ widgetId: string, title: string }}
			 */
			this.$emit('request-feature', payload, ev)
		},

		/**
		 * Forward a widget's `@refresh` from CnWidgetWrapper to the
		 * dashboard host. The host wires this to its data-fetching layer
		 * (e.g. re-fetching the GraphQL aggregate for a chart). Payload
		 * is the layout item so consumers can route by widget id.
		 *
		 * @param {object} item Layout item descriptor.
		 * @return {void}
		 */
		onWidgetRefresh(item) {
			/**
			 * @event widget-refresh User clicked Refresh in a widget's
			 * overflow action menu. Payload: the layout item descriptor.
			 */
			this.$emit('widget-refresh', item)
		},

		/**
		 * Forward a widget's `@request-feature` from CnWidgetWrapper to
		 * the dashboard host. The host decides where to send the user
		 * (typically an issue tracker).
		 *
		 * @param {object} item Layout item descriptor.
		 * @return {void}
		 */
		onWidgetRequestFeature(item) {
			/**
			 * @event widget-request-feature User clicked Request a
			 * feature in a widget's overflow action menu. Payload: the
			 * layout item descriptor.
			 */
			this.$emit('widget-request-feature', item)
		},

		/**
		 * The date chip's accessible name: what it does plus the range it
		 * shows, so a speech user can say the visible text (WCAG 2.5.3).
		 *
		 * @param {string} shown The range text the chip shows.
		 * @return {string} For example `"Change date range: All"`.
		 */
		dateChipName(shown) {
			return shown ? `${this.dateChipTitle}: ${shown}` : this.dateChipTitle
		},

		/**
		 * Format a chart widget's bucket date range as a short readable
		 * chip, rendered inside CnWidgetWrapper's `#title-meta` slot.
		 * Returns null when the bucket has neither a `staticRange` nor
		 * resolved `from`/`to` via the reactive dashboard `dateRange`
		 * provide (in which case the chip simply doesn't render).
		 *
		 * @param {object} item Layout item descriptor with chart shorthand.
		 * @return {string|null} `"2026-05-18 → 2026-05-25"` or null.
		 */
		formatChartDateRange(item) {
			const ds = this.getWidgetDataSource(item) || {}
			const bucket = ds.bucket || {}
			// 1. Bucket-level staticRange wins (explicit per-widget freeze).
			const sr = bucket.staticRange || {}
			let from = sr.from || null
			let to = sr.to || null
			// 2. Fall back to the dashboard-level reactive dateRange when
			//    the bucket uses fromVar/toVar shorthand. Vue 2.7's setup
			//    auto-unwraps refs when accessed via `this`, so
			//    `this.dashboardDateRange` IS the current value (not the
			//    ref). Assignments in setRange() / initial-range
			//    methods write through to the ref's `.value` automatically.
			if ((!from || !to) && this.dashboardDateRange) {
				const rng = this.dashboardDateRange
				if (bucket.fromVar && rng[bucket.fromVar]) {
					from = from || rng[bucket.fromVar]
				}
				if (bucket.toVar && rng[bucket.toVar]) {
					to = to || rng[bucket.toVar]
				}
			}
			return this.formatRangeLabel(from, to)
		},

		/**
		 * Format the SHARED dashboard date range as a compact chip label.
		 * Used by the opt-in custom-widget date chip (`layout[].dateChip`),
		 * which has no per-widget dataSource to derive a window from —
		 * the chip always surfaces the dashboard-level range.
		 *
		 * @return {string|null} `"18 May – 25 May"` or null when no range is set.
		 */
		formatDashboardDateRange() {
			const rng = this.dashboardDateRange
			if (!rng) {
				return null
			}
			return this.formatRangeLabel(rng.from || null, rng.to || null)
		},

		/**
		 * Friendly compact label: "18 May – 25 May" / "18 Dec 2025 – 2 Jan 2026".
		 * The year is only shown when a bound falls outside the current
		 * year, keeping the common same-year case short while staying
		 * unambiguous for older / cross-year windows.
		 *
		 * @param {string|null} from ISO-8601 lower bound (or null).
		 * @param {string|null} to ISO-8601 upper bound (or null).
		 * @return {string|null} Formatted label, or null when both bounds are empty.
		 */
		/**
		 * A page filter's active choice read as a period, for `{filter.<key>}`
		 * in the description: the declared (or generated) option the workspace
		 * holds, its label through the host translate.
		 *
		 * @param {string} key The page filter's key.
		 * @return {string} The period, '' when the filter or its choice is missing.
		 * @spec openspec/specs/description-period-from-filter/spec.md#requirement-a-dashboard-description-reads-the-active-period-of-a-page-filter
		 */
		pageFilterPeriodText(key) {
			const pf = (this.pageFilters || []).find((filter) => filter && filter.key === key)
			if (!pf) {
				return ''
			}
			const options = Array.isArray(pf.options) ? pf.options : (generatedPageFilterOptions(pf) || this.pageFilterFetched[pf.key] || [])
			const option = options.find((o) => o && o.value === this.workspaceContext[pf.key])
			if (!option) {
				return ''
			}
			return periodText({ ...option, label: option.label ? this.effectiveTranslate(option.label) : String(option.value) }, new Date(), userLocale())
		},

		/**
		 * The dashboard's active date range read as a period, for
		 * `{dateRange}` in the description: a calendar preset as its month,
		 * quarter or year, another preset as its translated label, a custom
		 * range as its dates.
		 *
		 * @return {string} The period, '' without an active range.
		 * @spec openspec/specs/description-period-from-date-range/spec.md#requirement-a-dashboard-description-reads-the-active-date-range-as-a-period
		 */
		dateRangePeriodText() {
			const rng = this.currentRange || this.dashboardDateRange
			if (!this.dateRangeEnabled || !rng) {
				return ''
			}
			const preset = rng.preset && rng.preset !== 'custom'
				? this.effectivePresets.find((p) => p && p.id === rng.preset)
				: null
			const label = preset ? translatePresetLabel(preset.label, this.effectiveTranslate) : ''
			return rangePeriodText(rng, preset ? { ...preset, label } : null, userLocale())
				|| this.formatRangeLabel(rng.from || null, rng.to || null)
				|| ''
		},

		formatRangeLabel(from, to) {
			if (!from && !to) {
				return null
			}
			const toDate = (v) => {
				if (typeof v !== 'string' || v.length < 10) {
					return null
				}
				const d = new Date(`${v.slice(0, 10)}T00:00:00`)
				return Number.isNaN(d.getTime()) ? null : d
			}
			const fromDate = toDate(from)
			const toDateValue = toDate(to)
			const thisYear = new Date().getFullYear()
			const needsYear = [fromDate, toDateValue].some((d) => d && d.getFullYear() !== thisYear)
			const fmt = (d) => {
				if (!d) {
					return ''
				}
				return d.toLocaleDateString(userLocale(), {
					day: 'numeric',
					month: 'short',
					...(needsYear ? { year: 'numeric' } : {}),
				})
			}
			const left = fmt(fromDate)
			const right = fmt(toDateValue)
			if (left && right) {
				return `${left} – ${right}`
			}
			return (left || right) || null
		},

		/**
		 * Handle a preset pick from the in-chip date-range popover. The
		 * popover renders the same preset list the global picker uses
		 * (effectivePresets). On click we resolve the preset to a from/to
		 * window, build a `{ from, to, preset }` value, and forward to the
		 * existing `onDateRangeChange` — same handler the top picker uses.
		 * Effect: the chip is a per-chart shortcut to the dashboard-wide
		 * range, not a per-widget override.
		 *
		 * @param {{ label: string, value: string }} preset Preset descriptor.
		 * @param {object} _item Layout item (unused — included so the
		 *   binding shape matches the template's `@click` signature).
		 * @return {void}
		 */
		onChipPresetPick(preset, _item) {
			if (!preset || !preset.id) {
				return
			}
			if (preset.id === 'custom') {
				return
			}
			if (this.isClearPreset(preset)) {
				this.onDateRangeChange({ from: '', to: '', preset: preset.id })
				return
			}
			const win = resolvePresetWindow(preset.id, this.effectivePresets)
			if (!win) {
				return
			}
			this.onDateRangeChange({ ...win, preset: preset.id })
		},

		/**
		 * Handle a press on a segment of the period group
		 * (`dateRange.control: "segmented"`): the same range change as a pill.
		 * The custom segment keeps the current window and opens the from/to
		 * popover.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-the-period-as-a-segmented-group
		 * @param {string} value The preset id of the pressed segment.
		 * @return {void}
		 */
		onSegmentPick(value) {
			if (value === 'custom') {
				this.onDateRangeChange({
					from: this.currentRange?.from || '',
					to: this.currentRange?.to || '',
					preset: 'custom',
				})
				return
			}
			const preset = this.pillPresets.find((p) => p.id === value)
			if (preset) {
				this.onPillPick(preset)
			}
		},

		/**
		 * Props shared by the wrapper of a KPI row tile.
		 *
		 * @param {{widgetId: string}} item The row item.
		 * @return {object}
		 */
		kpiWrapperProps(item) {
			return {
				widgetId: item.widgetId,
				title: this.getWidgetTitle(item),
				eyebrow: this.getWidgetEyebrow(item),
				titleTone: this.getWidgetTitleTone(item),
				subtitle: this.getWidgetSubtitle(item),
				showTitle: this.widgetShowTitle(item),
				showActions: this.widgetShowActions(item),
				showRefresh: this.getWidgetShowRefresh(item),
				borderless: this.widgetBorderless(item),
				flush: true,
				class: { 'cn-dashboard-page__card-fit': this.isCardWidget(item) },
				buttons: this.getWidgetButtons(item),
				headerLink: this.getWidgetHeaderLink(item),
				styleConfig: item.styleConfig || {},
				documentationUrl: this.getWidgetDocumentationUrl(item),
				docsAnchor: this.getWidgetDocsAnchor(item),
			}
		},

		/**
		 * Handle a header date-range pill click (pills mode). Resolves the
		 * preset to a from/to window and forwards to `onDateRangeChange` —
		 * the same handler the select picker uses — so the active range
		 * drives every widget identically. Re-clicking the active pill
		 * re-resolves (cheap no-op for fixed presets).
		 *
		 * @param {{ id: string, label: string }} preset The picked preset.
		 * @return {void}
		 */
		onPillPick(preset) {
			if (!preset || !preset.id) {
				return
			}
			// An "All" / clear preset removes the window (empty from/to) so
			// optional date tokens drop and widgets show the unfiltered count.
			if (this.isClearPreset(preset)) {
				this.onDateRangeChange({ from: '', to: '', preset: preset.id })
				return
			}
			const win = resolvePresetWindow(preset.id, this.effectivePresets)
			if (!win) {
				return
			}
			this.onDateRangeChange({ ...win, preset: preset.id })
		},

		/**
		 * Handle a manual datetime-input change inside the in-chip popover.
		 * The `<input type="datetime-local">` emits a local "YYYY-MM-DDTHH:mm"
		 * string (or a DOM Event in some NcActionInput versions); we
		 * normalise to an ISO-8601 UTC string for storage and forward
		 * `{ from, to, preset: 'custom' }` to `onDateRangeChange`.
		 *
		 * @param {'from'|'to'} field The half being edited.
		 * @param {Date|string|Event} value Date from the picker, local
		 *   datetime string, or a raw input Event.
		 * @return {void}
		 */
		onChipDateInput(field, value) {
			const next = {
				from: this.currentRange?.from || '',
				to: this.currentRange?.to || '',
				preset: 'custom',
			}
			// NcActionInput's date types are backed by a date picker that
			// emits a Date — NOT a string and NOT an input Event. Handle the
			// Date first; without it every manual edit fell through to '' and
			// silently CLEARED the half being edited.
			if (value instanceof Date) {
				next[field] = Number.isNaN(value.getTime()) ? '' : value.toISOString()
			} else {
				const raw = typeof value === 'string'
					? value
					: (value && value.target ? value.target.value : '')
				next[field] = raw ? this.localDateTimeInputToIso(raw) : ''
			}
			this.onDateRangeChange(next)
		},

		/**
		 * Coerce a stored ISO-8601 string into the `Date` that
		 * `NcActionInput`'s date types require — they are backed by a date
		 * picker whose model is typed `Date` and which renders EMPTY for a
		 * string. Returns null for missing / unparseable input.
		 *
		 * @param {string} iso ISO-8601 timestamp.
		 * @return {Date|null} Date for the picker model, or null.
		 */
		toPickerDate(iso) {
			if (!iso) {
				return null
			}
			const d = new Date(iso)
			return Number.isNaN(d.getTime()) ? null : d
		},

		/**
		 * Parse a local "YYYY-MM-DDTHH:mm" datetime-local value into an
		 * ISO-8601 UTC string. `new Date(local)` interprets the bare
		 * string in the runtime's local timezone, matching what the
		 * native input shows the user.
		 *
		 * @param {string} local Local datetime-local input value.
		 * @return {string} ISO-8601 UTC string, or empty when unparseable.
		 */
		localDateTimeInputToIso(local) {
			const d = new Date(local)
			return Number.isNaN(d.getTime()) ? '' : d.toISOString()
		},

		/**
		 * Push pageKind = 'dashboard' into the reactive cnAiContext.
		 * registerSlug/schemaSlug are populated when the dashboard page
		 * receives those props (some dashboards are schema-specific).
		 */
		pushAiContext() {
			if (!this.cnAiContext) {
				return
			}
			this.cnAiContext.pageKind = 'dashboard'
			// Dashboard pages don't universally carry register/schema props —
			// leave them undefined (they'll be whatever the previous page set,
			// but we reset to undefined here for a clean context).
			this.cnAiContext.registerSlug = undefined
			this.cnAiContext.schemaSlug = undefined
			this.cnAiContext.objectUuid = undefined
		},

		/**
		 * Resolve the initial date-range value when the feature is on.
		 * Priority: explicit `dateRange.default` → persisted
		 * `localStorage` entry (when `persistKey`) → `last-7` preset.
		 * No-ops when the feature is disabled. Emits
		 * `date-range-change` if a non-null value was resolved so
		 * consumers can wire their initial fetch to the same event.
		 */
		initDateRange() {
			if (!this.dateRangeEnabled) {
				return
			}
			let initial = null
			// 1. Persisted state (when a key is set).
			if (this.dateRange?.persistKey) {
				initial = this.readPersisted(this.dateRange.persistKey)
			}
			// 2. Explicit consumer-supplied default. A default may be given
			//    as an explicit { from, to } window OR as just a preset id
			//    (e.g. `default: { preset: 'last-7' }`) — in the latter case
			//    we resolve the window from the preset so the manifest can
			//    declare a starting range by name without hard-coding dates.
			if (!initial && this.dateRange?.default) {
				const def = this.dateRange.default
				if ((!def.from || !def.to) && def.preset && def.preset !== 'custom') {
					const win = resolvePresetWindow(def.preset, this.effectivePresets)
					if (win) {
						initial = { from: win.from, to: win.to, preset: def.preset }
					}
				}
				if (!initial) {
					initial = {
						from: def.from || null,
						to: def.to || null,
						preset: def.preset || 'custom',
					}
				}
			}
			// 3. Last-7 fallback.
			if (!initial) {
				const win = resolvePresetWindow('last-7', this.effectivePresets)
				if (win) {
					initial = { from: win.from, to: win.to, preset: 'last-7' }
				}
			}
			if (initial) {
				this.currentRange = initial
				this.dashboardDateRange = initial
				this.syncRangeToWorkspace(initial)
				/**
				 * @event date-range-change Fired whenever the dashboard's effective date range changes (initial resolve, picker change, or persisted-range restore). Payload: `{ from, to, preset }`.
				 */
				this.$emit('date-range-change', { ...initial })
			}
		},

		/**
		 * Handle a picker change. Persists (when `persistKey` is
		 * set), updates the provided ref, emits `date-range-change`.
		 *
		 * @param {{ from: string, to: string, preset: string }} value
		 *   The new range, emitted by `CnDateRangePicker`.
		 */
		onDateRangeChange(value) {
			this.currentRange = value
			this.dashboardDateRange = value
			this.syncRangeToWorkspace(value)
			if (this.dateRange?.persistKey) {
				this.persistRange(this.dateRange.persistKey, value)
			}
			/**
			 * @event date-range-change Fired whenever the dashboard's effective date range changes. Payload: `{ from, to, preset }`.
			 */
			this.$emit('date-range-change', { ...value })
		},

		/**
		 * Publish the active window into the shared `cnWorkspaceContext` as
		 * `dateFrom` / `dateTo` / `datePreset` so every declarative widget can
		 * read it via the existing `@workspace.dateFrom?` / `@workspace.dateTo?`
		 * filter tokens (e.g. a stat tile that scopes its count to the picked
		 * window). An empty / null half writes `''`, which leaves an optional
		 * token unresolved so `dropOptionalUnresolved` omits it — i.e. an "All"
		 * range removes the date filter rather than sending a bound.
		 *
		 * @param {{ from?: string, to?: string, preset?: string }|null} value The range.
		 * @return {void}
		 */
		syncRangeToWorkspace(value) {
			const v = value || {}
			this.workspaceContext.dateFrom = v.from || ''
			this.workspaceContext.dateTo = v.to || ''
			this.workspaceContext.datePreset = v.preset || ''
		},

		/**
		 * Whether a preset clears the window (an "All" / unbounded option) rather
		 * than resolving to a from/to span. True for an explicit `clear: true`,
		 * or any non-`custom` preset that carries no numeric `days` / `hours`
		 * (so a manifest can declare `{ id: 'all', label: 'All', days: null }`
		 * without an extra flag). The `custom` preset is excluded — it opens the
		 * manual from/to popover instead.
		 *
		 * @param {object} preset The preset descriptor.
		 * @return {boolean}
		 */
		isClearPreset(preset) {
			if (!preset) {
				return false
			}
			if (preset.clear === true) {
				return true
			}
			return preset.id !== 'custom'
				&& typeof preset.days !== 'number'
				&& typeof preset.hours !== 'number'
		},

		/**
		 * Read a persisted range from `localStorage`. Returns `null`
		 * when the key is missing, the stored value isn't valid JSON,
		 * or the parsed value doesn't have both `from` and `to`
		 * strings. Storage failures (private windows, opaque iframes)
		 * are swallowed.
		 *
		 * @param {string} key The localStorage key.
		 * @return {{ from: string, to: string, preset: string }|null}
		 */
		readPersisted(key) {
			try {
				if (typeof localStorage === 'undefined') {
					return null
				}
				const raw = localStorage.getItem(key)
				if (!raw) {
					return null
				}
				const parsed = JSON.parse(raw)
				if (!parsed || typeof parsed.from !== 'string' || typeof parsed.to !== 'string') {
					return null
				}
				return {
					from: parsed.from,
					to: parsed.to,
					preset: typeof parsed.preset === 'string' ? parsed.preset : 'custom',
				}
			} catch {
				return null
			}
		},

		/**
		 * Persist a range to `localStorage`. Swallows errors (quota
		 * exhaustion, private-window restrictions) — the picker
		 * keeps working in-memory.
		 *
		 * @param {string} key The localStorage key.
		 * @param {object} value The range to persist.
		 */
		persistRange(key, value) {
			try {
				if (typeof localStorage === 'undefined') {
					return
				}
				localStorage.setItem(key, JSON.stringify(value))
			} catch {
				// Intentionally swallowed — non-fatal.
			}
		},

		toggleEdit() {
			const leaving = this.isEditing
			this.isEditing = !this.isEditing

			// 🔴 ONE SAVE PER EDIT SESSION, ON THE WAY OUT. Saving on every
			// drag writes a record per pixel gesture and races the next drag;
			// the user's arrangement is finished when they say it is.
			if (leaving) {
				this.saveUserLayout()
				this.saveViewUserLayouts()
			}

			/**
			 * @event edit-toggle Emitted when the user toggles edit mode. Payload: `true` when entering edit mode, `false` when leaving.
			 */
			this.$emit('edit-toggle', this.isEditing)
		},

		/**
		 * Read this user's arrangement, when the page keeps one.
		 *
		 * A page without `userLayout` makes NO request at all, which is the
		 * opt-out the requirement asks for: not a request that answers
		 * nothing, an absence of one.
		 *
		 * @return {Promise<void>}
		 */
		async loadUserLayout() {
			if (!this.keepsUserLayout || !this.appId) {
				return
			}

			try {
				const record = await this.userLayoutApi().load(this.appId, this.resolvedPageId)
				this.userLayoutItems = mergeUserLayout(this.layout, record)
			} catch {
				// The manifest layout is the documented fallback, so a store
				// that cannot answer leaves the page exactly as the admin
				// shipped it rather than empty.
				this.userLayoutItems = null
			} finally {
				this.userLayoutLoaded = true
			}
		},

		/**
		 * Store this user's arrangement, if they changed one.
		 *
		 * @return {Promise<void>}
		 */
		async saveUserLayout() {
			if (!this.keepsUserLayout || !this.appId || !this.userLayoutDirty) {
				return
			}

			this.userLayoutDirty = false
			try {
				await this.userLayoutApi().save(
					this.appId,
					this.resolvedPageId,
					this.userLayoutItems || [],
				)
			} catch {
				// Nothing is said. The arrangement stands for this session and
				// a toast on a failed layout write would be noise on an
				// instance that simply has no preference route.
			}
		},

		/**
		 * The edit-mode reset: the page's own grid and the chosen view return
		 * to the manifest layout. Other views keep this user's arrangement.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/view-switch-containers/spec.md#requirement-resetting-a-view-restores-its-manifest-layout
		 */
		async resetLayout() {
			await Promise.all([this.resetUserLayout(), this.resetViewUserLayout()])
		},

		/**
		 * Whether a widget can fold to its header: `collapsible: true` on its
		 * layout entry or its widget definition.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-widget-can-fold-to-its-header
		 * @param {object} item Layout item.
		 * @return {boolean}
		 */
		isWidgetCollapsible(item) {
			if (!item) {
				return false
			}
			const def = this.getWidgetDef(item.widgetId)
			const value = item.collapsible !== undefined ? item.collapsible : def?.collapsible
			return value === true
		},

		/**
		 * Whether a collapsible widget is folded: what the user chose in this
		 * session, else what their stored layout says. A widget starts open.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-folded-widget-stays-folded-for-that-user
		 * @param {object} item Layout item.
		 * @return {boolean}
		 */
		isWidgetCollapsed(item) {
			if (!this.isWidgetCollapsible(item)) {
				return false
			}
			const id = String(item.widgetId)
			if (Object.hasOwn(this.collapsedOverrides, id)) {
				return this.collapsedOverrides[id] === true
			}
			const stored = Array.isArray(this.userLayoutItems)
				? this.userLayoutItems.find((entry) => entry && String(entry.widgetId) === id)
				: null
			return (stored || item).collapsed === true
		},

		/**
		 * Fold or open a collapsible widget, and store it with the user's
		 * layout when the page keeps one (`userLayout` / `layoutPanel`), so
		 * it is still folded after a reload. Without a user layout the state
		 * lasts for this visit.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-folded-widget-stays-folded-for-that-user
		 * @param {object} item Layout item.
		 * @param {boolean} collapsed The state asked for.
		 * @return {Promise<void>}
		 */
		async onWidgetToggleCollapse(item, collapsed) {
			const id = String(item.widgetId)
			const next = collapsed === true
			this.collapsedOverrides = { ...this.collapsedOverrides, [id]: next }
			if (!this.keepsUserLayout || !this.appId) {
				return
			}
			const base = Array.isArray(this.userLayoutItems) ? this.userLayoutItems : mergeUserLayout(this.layout, null)
			this.userLayoutItems = base.map((entry) => {
				if (!entry || String(entry.widgetId) !== id) {
					return entry
				}
				const updated = { ...entry }
				if (next) {
					updated.collapsed = true
				} else {
					delete updated.collapsed
				}
				return updated
			})
			this.userLayoutDirty = true
			await this.saveUserLayout()
		},

		/**
		 * Whether a widget is one the layout panel may not hide
		 * (`layoutPanelLocked`).
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-section-the-page-locks-stays-shown
		 * @param {string} widgetId The widget id.
		 * @return {boolean}
		 */
		isLayoutLocked(widgetId) {
			return Array.isArray(this.layoutPanelLocked) && this.layoutPanelLocked.map(String).includes(String(widgetId))
		},

		/**
		 * The page's own grid in reading order: the user's arrangement when
		 * there is one, else the manifest layout.
		 *
		 * @return {Array<object>}
		 */
		panelBaseLayout() {
			const base = Array.isArray(this.userLayoutItems) ? this.userLayoutItems : mergeUserLayout(this.layout, null)
			return [...base].sort((a, b) => ((a.gridY || 0) - (b.gridY || 0)) || ((a.gridX || 0) - (b.gridX || 0)))
		},

		/**
		 * Open or close the layout panel; closing returns focus to its button.
		 *
		 * @param {boolean} open Whether the panel opens.
		 */
		setLayoutPanel(open) {
			this.layoutPanelOpen = open
			if (!open) {
				this.$nextTick(() => {
					const button = this.$refs.layoutPanelButton
					const el = button && (button.$el || button)
					if (el && typeof el.focus === 'function') {
						el.focus()
					}
				})
			}
		},

		/**
		 * Store what the user arranged in the layout panel. The sections
		 * swap places: the n-th section in the new order takes the place
		 * (column, row, width) of the n-th section in the old one, keeping
		 * its own height, so the page keeps its shape.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-user-arranges-the-page-in-a-side-panel
		 * @param {Array<{id: string, hidden: boolean}>} entries The sections in their new order.
		 * @return {Promise<void>}
		 */
		async saveLayoutPanel(entries) {
			const kpi = Array.isArray(this.kpiRow) ? this.kpiRow : []
			const all = this.panelBaseLayout()
			const sections = all.filter((item) => !kpi.includes(item.widgetId))
			const slots = sections.map((item) => ({ gridX: item.gridX, gridY: item.gridY, gridWidth: item.gridWidth }))
			const byId = new Map(sections.map((item) => [String(item.widgetId), item]))
			const ordered = (Array.isArray(entries) ? entries : []).filter((entry) => byId.has(String(entry.id)))
			const arranged = ordered.map((entry, index) => {
				const item = { ...byId.get(String(entry.id)), ...slots[index] }
				if (entry.hidden === true && !this.isLayoutLocked(entry.id)) {
					item.hidden = true
				} else {
					delete item.hidden
				}
				return item
			})
			const placed = new Set(ordered.map((entry) => String(entry.id)))
			const rest = all.filter((item) => !placed.has(String(item.widgetId)))
			this.userLayoutItems = [...arranged, ...rest]
			this.userLayoutDirty = true
			await this.saveUserLayout()
			/**
			 * @event layout-change Emitted with the user's arranged layout after a change.
			 */
			this.$emit('layout-change', this.userLayoutItems)
			this.setLayoutPanel(false)
		},

		/**
		 * Drop this user's arrangement and return to the manifest.
		 *
		 * @return {Promise<void>}
		 */
		async resetUserLayout() {
			if (!this.keepsUserLayout || !this.appId) {
				return
			}

			try {
				await this.userLayoutApi().reset(this.appId, this.resolvedPageId)
			} catch {
				// Same posture as the save: the grid below returns to the
				// manifest either way, which is what the user asked for.
			}

			this.userLayoutDirty = false
			this.userLayoutItems = mergeUserLayout(this.layout, null)
			this.collapsedOverrides = {}
			/**
			 * @event user-layout-reset Emitted when the user drops their own arrangement and the page returns to the manifest layout.
			 */
			this.$emit('user-layout-reset')
		},

		/**
		 * The geometry fields of one grid update, and nothing else.
		 *
		 * The grid emits a freshly-mapped item; copying it whole would carry
		 * whatever else the grid put on it over the widget's own definition.
		 *
		 * @param {object} update One item from the grid's layout change.
		 * @return {object} Its geometry.
		 */
		geometryFrom(update) {
			const geometry = {}
			for (const field of ['gridX', 'gridY', 'gridWidth', 'gridHeight']) {
				if (update?.[field] !== undefined) {
					geometry[field] = update[field]
				}
			}

			return geometry
		},

		/**
		 * The three calls a user layout needs, from the injected store or the
		 * default one.
		 *
		 * @return {{ load: (appId: string, pageId: string) => Promise<object|null>, save: (appId: string, pageId: string, layout: Array<object>) => Promise<boolean>, reset: (appId: string, pageId: string) => Promise<boolean> }} The api.
		 */
		userLayoutApi() {
			return resolveUserLayoutApi(this.userLayoutStore)
		},

		onLayoutChange(updated) {
			// A USER ARRANGEMENT NEVER TOUCHES THE MANIFEST. The in-place
			// write below is for the admin editor, which edits the page for
			// everybody; doing it for a user rearranging their own dashboard
			// would rewrite the page for everyone who opens it after them.
			// While Buildiq edits, the drag is the admin's and goes below.
			if (this.showsUserLayout) {
				this.userLayoutDirty = true
				this.userLayoutItems = this.userLayoutItems.map((item) => {
					const u = (Array.isArray(updated) ? updated : []).find((candidate) => String(candidate.id) === String(item.id)
						|| candidate.widgetId === item.widgetId)

					return (u ? { ...item, ...this.geometryFrom(u) } : item)
				})
				this.$emit('layout-change', this.userLayoutItems)
				// Outside an in-page edit session no Done will come to save
				// the arrangement, so it is saved now.
				if (!this.isEditing) {
					this.saveUserLayout()
				}

				return
			}

			// Write the new geometry back into the layout items IN PLACE so the
			// in-place manifest editor's diff (ADR-041) captures drag/resize —
			// CnDashboardGrid emits a freshly-mapped array, which on its own
			// never reaches the diffed manifest, so a resize would survive the
			// session (GridStack DOM) but vanish on reload.
			if (Array.isArray(updated) && Array.isArray(this.layout)) {
				for (const u of updated) {
					const item = this.layout.find((l) => String(l.id) === String(u.id))
						|| this.layout.find((l) => l.widgetId === u.widgetId)
					if (!item) {
						continue
					}
					if (u.gridX !== undefined) {
						item.gridX = u.gridX
					}
					if (u.gridY !== undefined) {
						item.gridY = u.gridY
					}
					if (u.gridWidth !== undefined) {
						item.gridWidth = u.gridWidth
					}
					if (u.gridHeight !== undefined) {
						item.gridHeight = u.gridHeight
					}
				}
			}
			/**
			 * @event layout-change Emitted when the user finishes dragging/resizing a widget. Payload: the updated layout array `[{ widgetId, x, y, w, h }, ...]`.
			 */
			this.$emit('layout-change', this.layout)
		},

		/**
		 * Whether a widget def is a banner (alias-canonicalised by type
		 * name, so a consumer-registry override of `banner` keeps the same
		 * declarative semantics its config promises).
		 *
		 * @param {object} def Widget definition.
		 * @return {boolean}
		 */
		isBannerDef(def) {
			return !!def && !!def.type
				&& (def.type === 'banner' || canonicalWidgetType(def.type) === 'banner')
		},

		/**
		 * The cell-visibility inputs of a widget def. `visibleWhen` may sit
		 * at the def's TOP LEVEL (any widget type — the declarative way to
		 * gate a whole card, e.g. an object-table that should only exist
		 * while its queue is non-empty), in the `content` blob (the shape
		 * the registry branch forwards to CnBannerWidget), or in the legacy
		 * manifest `props` blob (the fallback getStatsBlockProps and
		 * getChartProps already honour for their own widget types). `text`
		 * is only meaningful for banners: it is what the banner would show,
		 * which for an attention card is its `title` when it has no `text`.
		 *
		 * @param {object} def Widget definition.
		 * `layout` is returned so the page can tell an attention card from a
		 * plain banner: only the former keeps its cell when its check fails.
		 *
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-an-attention-card-with-a-title-keeps-its-cell
		 * @spec openspec/specs/live-check-follow-ups/spec.md#requirement-an-attention-card-says-when-it-could-not-check
		 * @return {{ text: string, visibleWhen: (object|null), layout: string }}
		 */
		widgetDisplayConfig(def) {
			const content = (def && typeof def.content === 'object' && def.content) || {}
			const props = (def && typeof def.props === 'object' && def.props) || {}
			// An attention card (`layout: "attention"`) is headed by `title`,
			// and its title only FALLS BACK to `text`. Reading `text` alone
			// called a card with a title and a reason empty, and gave its cell
			// up before its `visibleWhen` was even looked at.
			const layout = content.layout || props.layout || ''
			const title = layout === 'attention' ? (content.title || props.title || '') : ''
			return {
				// A banner with only a bold `lead` has words to show too.
				text: content.text || props.text || content.lead || props.lead || title || '',
				visibleWhen: (def && def.visibleWhen) || content.visibleWhen || props.visibleWhen || null,
				layout,
			}
		},

		/**
		 * Whether a layout item would render nothing right now — a widget
		 * whose `visibleWhen` has not evaluated true, or a banner with no
		 * text at all — and must therefore surrender its grid cell in live
		 * mode instead of leaving an empty card behind.
		 *
		 * One exception: an attention card whose `visibleWhen` request FAILED
		 * keeps its cell, so the card can say it could not check. A collapsed
		 * cell reads as "nothing needs attention", which a failed count does
		 * not know. A count that was read and does not meet the condition
		 * still collapses.
		 *
		 * @param {object} item Layout item.
		 * @return {boolean} true when the cell must collapse.
		 * @spec openspec/specs/live-check-follow-ups/spec.md#requirement-an-attention-card-says-when-it-could-not-check
		 */
		isCollapsedWidget(item) {
			const def = this.getWidgetDef(item.widgetId)
			if (!def || !def.type) {
				return false
			}
			if (this.isOffViewport(def)) {
				return true
			}
			const { text, visibleWhen, layout } = this.widgetDisplayConfig(def)
			if (this.isBannerDef(def) && text === '') {
				return true
			}
			if (!visibleWhen) {
				return false
			}
			// A workspace condition (a page control's choice) is answered at
			// once from the reactive bag; nothing is fetched for it.
			if (isWorkspaceCondition(visibleWhen)) {
				return !evaluateWorkspaceCondition(visibleWhen, this.workspaceContext)
			}
			const outcome = this.widgetConditionOutcome[item.widgetId]
			if (!outcome && this.isPendingWidget(item)) {
				return false
			}
			if (outcome && outcome.failed === true && layout === 'attention' && this.isBannerDef(def)) {
				return false
			}
			return !outcome || outcome.met !== true
		},

		/**
		 * The placeholder shape a layout item waits in: manifest, registry,
		 * Nextcloud descriptor, else rows.
		 *
		 * @param {object} item Layout item.
		 * @return {{shape: string, count?: number}}
		 * @spec openspec/changes/archive/2026-12-05-widget-placeholder-shape/specs/dashboard-page/spec.md#requirement-each-widget-waits-in-its-declared-shape
		 */
		widgetPlaceholder(item) {
			const def = this.getWidgetDef(item.widgetId) || null
			const entry = def && def.type ? getWidgetTypeEntry(def.type) : null
			const nc = def && Array.isArray(def.itemApiVersions) && def.itemApiVersions.length > 0 ? def : null
			const resolved = resolveWidgetPlaceholder(def, entry, nc)
			// Hand the wrapper the same object while the shape is unchanged: a
			// new object per render re-renders the cell, and a widget that
			// reports from `updated` would then loop.
			const key = this.widgetLoadKey(item)
			const cached = this.placeholderCache.get(key)
			if (cached && cached.shape === resolved.shape && cached.count === resolved.count) {
				return cached
			}
			this.placeholderCache.set(key, resolved)
			return resolved
		},

		/**
		 * The key a layout item's first load is remembered under.
		 *
		 * @param {object} item Layout item.
		 * @return {string}
		 */
		widgetLoadKey(item) {
			return String(item.id ?? item.widgetId)
		},

		/**
		 * Whether a renderer component reports its first load with `loaded`
		 * (declared in its own `emits` or a mixin's). One that does not counts
		 * as loaded with its first render.
		 *
		 * @param {object|null} component The renderer component.
		 * @return {boolean}
		 */
		rendererReportsLoaded(component) {
			if (!component || typeof component !== 'object') {
				return false
			}
			const { emits } = component
			if (Array.isArray(emits) ? emits.includes('loaded') : Boolean(emits && Object.hasOwn(emits, 'loaded'))) {
				return true
			}
			const parents = [...(component.mixins || []), ...(component.extends ? [component.extends] : [])]
			return parents.some((parent) => this.rendererReportsLoaded(parent))
		},

		/**
		 * Whether a layout item's wrapper waits in its placeholder: its
		 * renderer reports `loaded` and has not yet. Edit mode waits for none.
		 *
		 * @param {object} item Layout item.
		 * @param {boolean} reportsLoaded Whether the item's renderer emits `loaded`.
		 * @return {boolean}
		 * @spec openspec/changes/archive/2026-12-05-widget-placeholder-shape/specs/dashboard-page/spec.md#requirement-each-widget-waits-in-its-declared-shape
		 */
		isWidgetLoading(item, reportsLoaded) {
			if (!reportsLoaded || this.gridEditable) {
				return false
			}
			return this.widgetLoadedKeys[this.widgetLoadKey(item)] !== true
		},

		/**
		 * Whether a layout item still waits for its first content, for the
		 * page's status line: a pending condition, or a Nextcloud or registry
		 * renderer that has not reported `loaded`.
		 *
		 * @param {object} item Layout item.
		 * @return {boolean}
		 */
		isItemBusy(item) {
			if (this.isPendingWidget(item)) {
				return true
			}
			if (this.hasWidgetSlot(item.widgetId) || this.missingRequiredApp(item)) {
				return false
			}
			if (this.isNcWidget(item)) {
				return this.isWidgetLoading(item, true)
			}
			const renderer = this.isTile(item) || this.isChart(item) || this.isStatsBlock(item) || this.isIntegration(item)
				? null
				: this.registryRenderer(item)
			return this.isWidgetLoading(item, this.rendererReportsLoaded(renderer))
		},

		/**
		 * A renderer's first load settled (items, empty or error): its wrapper
		 * swaps the placeholder for the content.
		 *
		 * @param {object} item Layout item.
		 * @return {void}
		 */
		onWidgetLoaded(item) {
			this.widgetLoadedKeys = { ...this.widgetLoadedKeys, [this.widgetLoadKey(item)]: true }
		},

		/**
		 * Drive the page's status line: "Widgets are loading" once when the
		 * first widget waits, "All widgets loaded" once when the last is in,
		 * then empty.
		 *
		 * @param {boolean} busy Whether any widget waits.
		 * @return {void}
		 * @spec openspec/changes/archive/2026-12-05-widget-placeholder-shape/specs/dashboard-page/spec.md#requirement-one-status-line-announces-the-pages-loading
		 */
		onWidgetsBusyChange(busy) {
			if (busy && this.loadAnnouncePhase === 'idle') {
				this.loadAnnouncePhase = 'loading'
				this.queueLoadAnnouncement(t('nextcloud-vue', 'Widgets are loading'))
			} else if (!busy && this.loadAnnouncePhase === 'loading') {
				this.loadAnnouncePhase = 'done'
				this.queueLoadAnnouncement(t('nextcloud-vue', 'All widgets loaded'))
				this.queueLoadAnnouncement('')
			}
		},

		/**
		 * Queue a status text; the line changes at most once every 2 seconds.
		 *
		 * @param {string} text The text to show next.
		 * @return {void}
		 */
		queueLoadAnnouncement(text) {
			this.loadAnnounceQueue.push(text)
			if (!this.loadAnnounceTimer) {
				this.pumpLoadAnnouncement()
			}
		},

		/**
		 * Show the next queued status text when its 2 seconds have passed.
		 *
		 * @return {void}
		 */
		pumpLoadAnnouncement() {
			this.loadAnnounceTimer = null
			if (this.loadAnnounceQueue.length === 0) {
				return
			}
			const wait = this.loadAnnouncedAt + 2000 - Date.now()
			if (this.loadAnnouncedAt > 0 && wait > 0) {
				this.loadAnnounceTimer = setTimeout(() => this.pumpLoadAnnouncement(), wait)
				return
			}
			this.loadAnnouncement = this.loadAnnounceQueue.shift()
			this.loadAnnouncedAt = Date.now()
			if (this.loadAnnounceQueue.length > 0) {
				this.loadAnnounceTimer = setTimeout(() => this.pumpLoadAnnouncement(), 2000)
			}
		},

		/**
		 * Whether a layout item is a conditional widget whose first verdict
		 * is not in yet. It keeps its cell with a loading state instead of
		 * holding up the whole grid; once its verdict arrives it shows, or
		 * leaves and the rest close up. Edit mode shows every widget, so
		 * nothing is pending there. A workspace condition is answered at once
		 * and is never pending.
		 *
		 * @param {object} item Layout item.
		 * @return {boolean} true while the widget's verdict is awaited.
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-conditional-widget-waits-in-its-own-cell
		 */
		isPendingWidget(item) {
			if (this.gridEditable || this.widgetConditionsSettled) {
				return false
			}
			if (this.widgetConditionOutcome[item.widgetId]) {
				return false
			}
			const def = this.getWidgetDef(item.widgetId)
			if (!def || !def.type) {
				return false
			}
			const { visibleWhen } = this.widgetDisplayConfig(def)
			return Boolean(visibleWhen) && !isWorkspaceCondition(visibleWhen)
		},

		/**
		 * Whether a KPI row tile's endpoint `visibleWhen` was read and did
		 * not hold, such as a role audience that refuses the reader. A tile
		 * still waiting for its answer, or whose read FAILED, keeps its cell:
		 * only a read refusal takes it out of the row.
		 *
		 * @param {string} id Widget id.
		 * @return {boolean} true when the tile must leave the KPI row.
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-kpi-row-above-the-grid
		 */
		isRefusedKpi(id) {
			const def = this.getWidgetDef(id)
			if (!def) {
				return false
			}
			const { visibleWhen } = this.widgetDisplayConfig(def)
			if (!visibleWhen || isWorkspaceCondition(visibleWhen)) {
				return false
			}
			const outcome = this.widgetConditionOutcome[id]
			return Boolean(outcome) && outcome.failed !== true && outcome.met !== true
		},

		/**
		 * Whether a page control (a workspace condition on `visibleWhen`)
		 * hides this widget right now. Other conditions are not looked at.
		 *
		 * @param {string} widgetId The widget id.
		 * @return {boolean} True when the widget must not draw.
		 * @spec openspec/specs/page-lenses/spec.md#requirement-a-widget-can-be-shown-by-a-workspace-value
		 */
		isHiddenByWorkspace(widgetId) {
			const def = this.getWidgetDef(widgetId)
			if (!def || !def.type) {
				return false
			}
			if (this.isOffViewport(def)) {
				return true
			}
			const { visibleWhen } = this.widgetDisplayConfig(def)
			return isWorkspaceCondition(visibleWhen) && !evaluateWorkspaceCondition(visibleWhen, this.workspaceContext)
		},

		/**
		 * Evaluate every conditional widget's `visibleWhen` into
		 * `widgetConditionOutcome` — the verdict AND the raw field value,
		 * read through the same shared util primitives CnBannerWidget uses.
		 * Runs on created() and again whenever `widgets` changes (the
		 * in-app editor mutates defs in place). Fail-safe like the banner
		 * itself: any fetch/shape error counts as "not met", so a broken
		 * predicate collapses the cell rather than breaking the page. The
		 * outcome of a failed read carries `failed: true` and the `reason`,
		 * which `isCollapsedWidget` and CnBannerWidget use to show an
		 * attention card's "Could not check" line instead of nothing.
		 *
		 * Flips `widgetConditionsSettled` when the initial round is done —
		 * synchronously when there is nothing to evaluate, so a dashboard
		 * without conditional widgets never waits.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/live-check-follow-ups/spec.md#requirement-an-attention-card-says-when-it-could-not-check
		 */
		async evaluateWidgetConditions() {
			const defs = [...(this.widgets || []), ...this.normalizedViews.flatMap((view) => view.widgets)]
			const conditional = defs.filter((def) => def && def.id && def.type
				&& this.widgetDisplayConfig(def).visibleWhen
				&& !isWorkspaceCondition(this.widgetDisplayConfig(def).visibleWhen))
			// Skip when the CONDITIONAL SET is unchanged: the deep `widgets`
			// watch fires on any def edit, but only an added/removed/edited
			// predicate warrants refetching every conditional endpoint. The
			// predicate is signed with its page tokens filled, so a workspace
			// change re-asks only the conditions whose url it changes.
			const ctx = this.sectionContext
			const defSignatures = new Map(conditional
				.map((def) => [def.id, interpolateUrlTokens(JSON.stringify(this.widgetDisplayConfig(def).visibleWhen), ctx)]))
			const signature = JSON.stringify([...defSignatures]
				.sort((a, b) => String(a[0]).localeCompare(String(b[0]))))
			if (signature === this.widgetEvalSignature && this.widgetConditionsSettled) {
				return
			}
			this.widgetEvalSignature = signature
			const seq = ++this.widgetEvalSeq
			if (conditional.length === 0) {
				this.widgetConditionsSettled = true
				return
			}
			// Only the widgets whose own predicate changed (or that have no
			// outcome yet) are read again; the others keep their outcome.
			const changed = conditional.filter((def) => this.widgetEvalByDef[def.id] !== defSignatures.get(def.id)
				|| !(def.id in this.widgetConditionOutcome))
			await Promise.all(changed.map(async (def) => {
				const cond = this.widgetDisplayConfig(def).visibleWhen
				let outcome
				try {
					// `sink` keeps the first row of a source query, for a banner that names it.
					// `appInstalled` is a precondition: on its own it is the whole
					// condition, which readVisibleWhenValue() cannot read (it has no
					// endpoint, source or field), so it goes to evaluateVisibleWhen()
					// like a composition; next to a query it gates that query.
					const needsApp = typeof cond.appInstalled === 'string' && cond.appInstalled !== ''
					if (isComposition(cond) || isNegation(cond) || (needsApp && !cond.endpoint && !cond.source && !cond.field)) {
						outcome = { met: await evaluateVisibleWhen(cond, ctx), value: null }
					} else if (needsApp && !isAppInstalled(cond.appInstalled)) {
						outcome = { met: false, value: null }
					} else {
						// Only a banner naming its subject needs the row; a condition that only
						// counts then shares the page's counts batch.
						const sink = this.isBannerDef(def) && namesConditionSubject(def) ? {} : null
						// The page context fills `@workspace.<key>` / `@config.<key>` in the url,
						// as the widget's own endpointSource does.
						const value = await readVisibleWhenValue(cond, ctx, sink)
						outcome = { met: compareVisibleWhen(value, cond.op || 'eq', cond.value, ctx), value }
						if (sink && sink.row) {
							outcome.row = sink.row
						}
					}
				} catch (error) {
					// Fail-safe: not met. But the failure is kept, and said
					// out loud: a failed count and "nothing to report" look
					// the same on screen.
					outcome = { met: false, value: null, failed: true, reason: typeof error?.message === 'string' ? error.message : String(error ?? '') }
					// eslint-disable-next-line no-console
					console.warn(`[CnDashboardPage] visibleWhen of widget "${def.id}" could not be evaluated:`, error?.message || error)
				}
				// A newer run owns the map now — a stale verdict (possibly for
				// a def that no longer exists) must not overwrite its writes.
				if (seq === this.widgetEvalSeq) {
					this.widgetConditionOutcome[def.id] = outcome
					this.widgetEvalByDef[def.id] = defSignatures.get(def.id)
				}
			}))
			if (seq !== this.widgetEvalSeq) {
				return
			}
			// Prune outcomes for defs that left the conditional set — pruned
			// AFTER the run (not before) so a still-visible widget never
			// flashes collapsed while its re-evaluation is in flight.
			const live = new Set(conditional.map((def) => def.id))
			for (const id of Object.keys(this.widgetConditionOutcome)) {
				if (!live.has(id)) {
					delete this.widgetConditionOutcome[id]
				}
			}
			for (const id of Object.keys(this.widgetEvalByDef)) {
				if (!live.has(id)) {
					delete this.widgetEvalByDef[id]
				}
			}
			this.widgetConditionsSettled = true
		},

		/**
		 * The v-bind payload for a registry-rendered widget. Banners get the
		 * page's evaluated `conditionOutcome` merged in, so CnBannerWidget
		 * renders from the verdict this page already fetched — no second
		 * request, no invisible-until-self-evaluated flash inside the cell —
		 * and can interpolate the predicate's field value into its text
		 * (`{value}`). Every other widget type receives its stored content
		 * unchanged: their cell-level `visibleWhen` is consumed entirely by
		 * this page, never forwarded as a component prop.
		 *
		 * @param {object} item Layout item.
		 * @return {object}
		 */
		registryWidgetBindings(item) {
			const def = this.getWidgetDef(item.widgetId)
			const content = this.readerContent(def, filledContent(this.collectionContent(this.getWidgetContent(item)), this.appConfigRef || {}))
			if (!this.isBannerDef(def)) {
				return content
			}
			const outcome = this.widgetConditionOutcome[item.widgetId]
			return outcome ? { ...content, conditionOutcome: outcome } : content
		},

		/**
		 * The content with every translatable text of its type resolved to the
		 * reader's language, so a renderer never receives a language map.
		 *
		 * @param {object|null} def The widget definition.
		 * @param {object} content The widget content.
		 * @return {object} The content for the reader.
		 * @spec openspec/changes/translatable-widget-text-fields/specs/translatable-widget-text-fields/spec.md#requirement-one-resolver-for-every-renderer-req-twt-005
		 */
		readerContent(def, content) {
			const type = def?.type
			if (!type) {
				return content
			}
			const entry = getWidgetTypeEntry(type) ? type : canonicalWidgetType(type)
			const { language, primary } = readWidgetReaderLanguage(this.cnWidgetReaderLanguage)
			return resolveWidgetContent(content, getTranslatableContentPaths(entry), language, primary)
		},

		/**
		 * The text of a placement's or definition's custom title for the reader.
		 *
		 * @param {unknown} value A plain string or a language map.
		 * @return {string}
		 */
		readerTitle(value) {
			const { language, primary } = readWidgetReaderLanguage(this.cnWidgetReaderLanguage)
			return resolveWidgetText(value, language, primary)
		},

		/**
		 * The content keys a registry widget receives as props: only the ones
		 * its renderer declares. An undeclared key would otherwise fall through
		 * as an attribute onto the renderer's root component and could override
		 * a value the widget computes for it. The whole content still arrives
		 * as `content`. A renderer that forwards its own attributes
		 * (`inheritAttrs: false`) keeps receiving every key.
		 *
		 * @param {object} item Layout item.
		 * @return {object} The bindings the renderer declares.
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-dashboard-widget-receives-only-the-content-keys-it-declares
		 */
		registryWidgetProps(item) {
			const def = this.getWidgetDef(item.widgetId)
			return pickDeclaredProps(this.registryRenderer(item), this.registryWidgetBindings(item), def?.type || item.widgetId)
		},

		/**
		 * What a container widget (registry `container`, such as `tabs`) needs
		 * beside its content: the page's widget definitions, so its tabs find
		 * the widgets they name, and the consumer registry for custom child
		 * types. Empty for every other widget, so a leaf gets no extra
		 * attributes on its root.
		 *
		 * @param {object} item Layout item.
		 * @return {object} The extra bindings.
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-tabs-widget-on-a-dashboard-renders-the-widgets-its-tabs-name
		 */
		containerBindings(item) {
			const def = this.getWidgetDef(item.widgetId)
			if (!def || !def.type) {
				return {}
			}
			const entry = getWidgetTypeEntry(def.type) || getWidgetTypeEntry(canonicalWidgetType(def.type))
			if (!entry || entry.container !== true) {
				return {}
			}
			const own = Array.isArray(this.widgets) ? this.widgets.filter(Boolean) : []
			const fromView = this.activeView && Array.isArray(this.activeView.widgets) ? this.activeView.widgets.filter(Boolean) : []
			return {
				availableWidgets: [...own, ...fromView],
				cnRegistry: this.cnRegistry || {},
				surface: this.surface,
			}
		},

		/**
		 * What a widget that draws its own card needs inside a dashboard cell,
		 * which already draws the titled card: the built-in `card-grid` gets
		 * `chromeless`, so it adds no second frame, title or Actions menu.
		 * Empty for every other widget.
		 *
		 * @param {object} item Layout item.
		 * @return {object} The extra bindings.
		 * @spec openspec/specs/card-grid-dashboard-frame/spec.md#requirement-a-card-grid-on-a-dashboard-draws-no-frame-of-its-own
		 */
		cellChromeBindings(item) {
			return this.registryRenderer(item) === BUILT_IN_WIDGETS['card-grid'] ? { chromeless: true } : {}
		},

		/**
		 * A widget's content with the board's quiet collection footer: in the
		 * board look a dashboard that drops the widget Actions menu
		 * (`showWidgetActions: false`) also drops the Add footer of its list
		 * widgets, whose Add is the menu's create entry at the bottom of the
		 * card. A widget that says `content.allowCreate` keeps its own value.
		 * Otherwise the content is returned as is. The copy is kept per content
		 * object, so a widget keeps one content prop between renders.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-board-dashboard-without-widget-actions-drops-the-add-footer
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-widget-keeps-its-content-object-between-renders
		 * @param {object} content The widget's stored content.
		 * @return {object}
		 */
		collectionContent(content) {
			if (!this.isBoardLook || this.showWidgetActions !== false) {
				return content
			}
			if (content && Object.hasOwn(content, 'allowCreate')) {
				return content
			}
			return withoutCreate(content)
		},

		/**
		 * Re-compact a filtered layout upward, display-only. GridStack runs
		 * `float: true`, so removing an item does not close its row — this
		 * skyline pass does, preserving the authored order (gridY, then
		 * gridX) and every item's own column, width and height. Items are
		 * shallow-copied only when their gridY actually moves.
		 *
		 * @param {Array<object>} items Layout items to compact.
		 * @return {Array<object>} New array with recomputed gridY values.
		 */
		compactDisplayLayout(items) {
			const heights = new Array(Math.max(1, this.columns)).fill(0)
			return [...items]
				.sort((a, b) => ((a.gridY ?? 0) - (b.gridY ?? 0)) || ((a.gridX ?? 0) - (b.gridX ?? 0)))
				.map((item) => {
					const x = Math.min(Math.max(0, item.gridX ?? 0), heights.length - 1)
					const w = Math.max(1, item.gridWidth ?? 1)
					const h = Math.max(1, item.gridHeight ?? 1)
					const to = Math.min(x + w, heights.length)
					// An item authored wider than the grid is clamped in the
					// RETURNED geometry too, not just in the skyline pass —
					// otherwise GridStack re-places a widget the pack thought
					// was narrower and the two can disagree on gridY.
					const effectiveWidth = to - x
					let y = 0
					for (let c = x; c < to; c++) {
						y = Math.max(y, heights[c])
					}
					for (let c = x; c < to; c++) {
						heights[c] = y + h
					}
					if (y === (item.gridY ?? 0) && effectiveWidth === w) {
						return item
					}
					const out = { ...item, gridY: y }
					if (effectiveWidth !== w) {
						out.gridWidth = effectiveWidth
					}
					return out
				})
		},

		/**
		 * Resolve a layout item's widget definition from `widgets[]`.
		 *
		 * Deliberately a METHOD, not a cached computed `widgetMap`. The
		 * `widgets` prop array is mutated IN PLACE by the in-app editor
		 * (CnBuildiqEditButton's "Add widget…" pushes onto
		 * `page.config.widgets`), and a computed over a prop array does not
		 * subscribe to that array's observer — so the map never invalidated
		 * and every freshly added widget rendered the `unavailableLabel`
		 * placeholder (with its raw id as the title) until a full reload.
		 * A method re-runs on every render, so the lookup cannot go stale.
		 *
		 * @param {string} widgetId The layout item's `widgetId`.
		 * @return {object|null} The matching widget definition, or null.
		 */
		getWidgetDef(widgetId) {
			const list = Array.isArray(this.widgets) ? this.widgets : []
			return list.find((w) => w && w.id === widgetId) || this.findViewWidget(widgetId)
		},

		/**
		 * The app id(s) a widget depends on, declared via `requiresApp`
		 * (a single id string or an array of ids). Empty array when the
		 * widget has no cross-app dependency.
		 *
		 * @param {object} item Layout item.
		 * @return {string[]} Required app ids (possibly empty).
		 */
		requiredAppsFor(item) {
			const def = this.getWidgetDef(item.widgetId)
			const req = def && def.requiresApp
			if (!req) {
				return []
			}
			return Array.isArray(req) ? req.filter(Boolean) : [req]
		},

		/**
		 * Whether a given app counts as available. Prefers the injected
		 * `appStatuses` map (an app is available when `enabled`, or when
		 * only `installed` is known); falls back to the `isAppInstalled()`
		 * runtime check when no status was injected for that app.
		 *
		 * @param {string} appId Nextcloud app id.
		 * @return {boolean} True when the app is present/usable.
		 */
		isAppAvailable(appId) {
			const status = this.appStatuses && this.appStatuses[appId]
			if (status) {
				if (typeof status.enabled === 'boolean') {
					return status.enabled
				}
				if (typeof status.installed === 'boolean') {
					return status.installed
				}
			}
			return isAppInstalled(appId)
		},

		/**
		 * The first required app that is missing for a widget, or null when
		 * all its `requiresApp` dependencies are available. Drives the
		 * install-CTA gate that replaces the widget body for any widget
		 * type (stat, chart, object-list, …) surfacing another app's data.
		 *
		 * @param {object} item Layout item.
		 * @return {(string|null)} Missing app id, or null.
		 */
		missingRequiredApp(item) {
			for (const appId of this.requiredAppsFor(item)) {
				if (!this.isAppAvailable(appId)) {
					return appId
				}
			}
			return null
		},

		/**
		 * App-store deep link used by the install CTA. Prefers the
		 * injected per-app `category` (when present) so the user lands on
		 * the right App Store section; otherwise links to the app's own
		 * App Store entry.
		 *
		 * @param {string} appId Nextcloud app id.
		 * @return {string} Settings/apps URL.
		 */
		appInstallUrl(appId) {
			const category = this.appStatuses && this.appStatuses[appId] && this.appStatuses[appId].category
			return category
				? `/index.php/settings/apps/${encodeURIComponent(category)}/${encodeURIComponent(appId)}`
				: `/index.php/settings/apps/${encodeURIComponent(appId)}`
		},

		/**
		 * Human-readable "Install {app}" heading for the gate CTA.
		 *
		 * @param {string} appId Nextcloud app id.
		 * @return {string} Localized install label.
		 */
		installAppLabel(appId) {
			return t('nextcloud-vue', 'Install {app}', { app: appId })
		},

		/**
		 * The dashboardWidgetRegistry renderer for a layout item, when its widget
		 * definition's `type` is a registered catalog widget and no consumer
		 * `#widget-{id}` slot handles it. This is how widgets added via the
		 * in-app "Add widget…" flow (ADR-041) render on a dashboard.
		 *
		 * @param {object} item Layout item.
		 * @return {(object|null)} The widget renderer component, or null.
		 */
		registryRenderer(item) {
			const def = this.getWidgetDef(item.widgetId)
			if (!def || !def.type) {
				return null
			}
			// `integration` is NOT ours to resolve — it has its own branch
			// (isIntegrationWidget -> resolveRegistryWidget(integrationId)),
			// and one without an `integrationId` must fall through to
			// `unavailableLabel`. Claiming it here for BUILT_IN_WIDGETS
			// .integration would render a widget where the page means to say
			// "unavailable". CnDetailPage excludes the same type for the same
			// reason.
			if (def.type === 'integration') {
				return null
			}
			// Same three-layer order as CnWidgetGrid and CnDetailPage:
			// consumer registry -> dashboard catalog -> BUILT_IN_WIDGETS.
			//
			// This method used to read the catalog ALONE, which made a
			// dashboard the odd surface out in two ways, both silent:
			//
			//  - a consumer override was IGNORED whenever the catalog carried
			//    the same name. `chart` and `stat` are in both, so an app that
			//    registers its own (hrmq registers a TrendChartWidget under
			//    `chart`) got the library's component instead — the widget
			//    still rendered, just the wrong one, which is worse than a
			//    blank. REQ-MVR-005 mandates custom-over-built-in.
			//  - a BUILT_IN-only type — `integration`, `metadata` — resolved
			//    to nothing and the widget did not appear at all.
			//
			// #709 unified CnWidgetGrid and CnDetailPage but missed this one.
			const consumer = (this.cnRegistry || {})[def.type]
			if (consumer) {
				return consumer.component ?? consumer
			}
			// THE TYPE AS WRITTEN WINS; the alias is only a fallback.
			//
			// `object-table` and `table` are two DIFFERENT registered widgets
			// (CnHostedObjectTable vs CnObjectListWidget2), and
			// WIDGET_TYPE_ALIASES nonetheless maps the first onto the second.
			// Canonicalising before the lookup therefore resolved an
			// `object-table` dashboard widget to the `table` renderer: a widget
			// still appeared, nothing threw, it was simply the wrong component
			// and the stored `content` blob never reached the props the host
			// adapter maps it onto. That is the failure this method's own
			// comment above calls "worse than a blank".
			//
			// Caught by larpingapp e2e on the 2.8.2 -> 2.9.2 bump:
			// `.cn-widget-object-table` was not in the DOM at all.
			//
			// Aliases keep working for a spelling that is NOT registered in its
			// own right — `map-viewer` still reaches `map`.
			const entry = getWidgetTypeEntry(def.type)
				|| getWidgetTypeEntry(canonicalWidgetType(def.type))
			if (entry && entry.renderer) {
				return entry.renderer
			}
			return BUILT_IN_WIDGETS[def.type] || BUILT_IN_WIDGETS[canonicalWidgetType(def.type)] || null
		},

		/**
		 * Whether a registry widget renders a self-contained "card" surface
		 * (a single KPI / gauge / delta tile) that must size to its tile
		 * without an inner scrollbar. Driven by the registry entry's
		 * `card: true` hint (stat / gauge / delta). Card widgets are
		 * rendered `flush` (no wrapper padding) and the wrapper content area
		 * is switched to centred, non-scrolling layout via the
		 * `cn-dashboard-page__card-fit` class — fixing the stray vertical /
		 * horizontal scrollbars on short KPI / gauge tiles.
		 *
		 * @param {object} item Layout item.
		 * @return {boolean} true when the matching registry entry is a card.
		 */
		isCardWidget(item) {
			const def = this.getWidgetDef(item.widgetId)
			if (!def || !def.type) {
				return false
			}
			// Same precedence as registryRenderer: the type as written first, the
			// alias only as a fallback. Canonicalising first read the card flag
			// off a DIFFERENT widget's entry, so the chrome could disagree with
			// the component actually rendered.
			const entry = getWidgetTypeEntry(def.type)
				|| getWidgetTypeEntry(canonicalWidgetType(def.type))
			return Boolean(entry && entry.card === true)
		},

		/**
		 * The stored content/config for a catalog widget (passed to its renderer).
		 *
		 * @param {object} item Layout item.
		 * @return {object}
		 */
		getWidgetContent(item) {
			const def = this.getWidgetDef(item.widgetId)
			return (def && def.content && typeof def.content === 'object') ? def.content : {}
		},

		/**
		 * Remove a widget from the dashboard while editing (ADR-041): drops it from
		 * `config.widgets` + `config.layout` (the working manifest, by reference)
		 * and emits the updated layout so consumers persist.
		 *
		 * Splices in place rather than emitting fresh arrays. `widgets` / `layout`
		 * ARE the working manifest's arrays — CnBuildiqEditButton.onAddWidgetSubmit
		 * pushes straight into them, and onWidgetConfigSave mutates a def in place —
		 * so mutation is what actually removes the widget from the page. Filtering
		 * into new arrays and emitting them only told listeners about the removal,
		 * and nothing listens (`@widget-remove` has no consumer in the library or in
		 * Buildiq), so Delete was a no-op.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md
		 * @param {object} item Layout item to remove.
		 */
		removeWidget(item) {
			const id = item.widgetId
			const layoutIndex = this.layout.findIndex((l) => l.widgetId === id)
			/*
			 * `layout` and `widgets` are the working manifest's own arrays, passed by
			 * reference on purpose: the edit button pushes into them to add a widget,
			 * and onWidgetConfigSave mutates a def in place to save one. Emitting a
			 * copy instead leaves the manifest untouched — exactly the bug this
			 * replaces — so the mutation is deliberate here.
			 */
			if (layoutIndex !== -1) {
				// eslint-disable-next-line vue/no-mutating-props
				this.layout.splice(layoutIndex, 1)
			}
			if (Array.isArray(this.widgets)) {
				const widgetIndex = this.widgets.findIndex((w) => w.id === id)
				if (widgetIndex !== -1) {
					// eslint-disable-next-line vue/no-mutating-props
					this.widgets.splice(widgetIndex, 1)
				}
			}
			this.$emit('layout-change', this.layout)
			/**
			 * @event widget-remove Emitted when a widget is removed via the in-place editor.
			 * @type {{ id: string, widgets: Array }}
			 */
			this.$emit('widget-remove', id, this.widgets)
		},

		/**
		 * The ⋯ menu's Customize and Hide widget items for one grid widget:
		 * Customize opens the same editor as the edit-mode cog (when the page
		 * allows editing), Hide hides the section through the layout panel's
		 * save path (when the page has a layout panel and the section is not
		 * locked).
		 *
		 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md#requirement-configure-and-hide-a-widget-from-its-menu
		 * @param {object} item The layout entry.
		 * @return {object} Props and listeners for CnWidgetWrapper.
		 */
		widgetMenuProps(item) {
			return {
				menuActions: this.getWidgetMenuActions(item),
				showConfigure: this.allowEdit === true,
				showHide: Boolean(this.layoutPanel) && !this.isLayoutLocked(item.widgetId),
				onConfigure: () => this.configureWidget(item),
				onHide: () => this.hideWidget(item),
			}
		},

		/**
		 * Hide one section from its ⋯ menu and save the layout the way the
		 * layout panel does, so the Widgets button lists it as hidden.
		 *
		 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md#requirement-configure-and-hide-a-widget-from-its-menu
		 * @param {object} item The layout entry.
		 * @return {Promise<void>}
		 */
		hideWidget(item) {
			const id = String(item.widgetId)
			const entries = this.layoutPanelItems.map((entry) => ({ id: entry.id, hidden: entry.id === id ? true : entry.hidden }))
			return this.saveLayoutPanel(entries)
		},

		/**
		 * Open the per-widget style/config editor for a layout item.
		 * Launchpad-style cog: selects the widget and shows the modal.
		 *
		 * @param {object} item Layout item to configure.
		 */
		configureWidget(item) {
			this.configWidgetId = item.widgetId
			this.showWidgetConfig = true
		},

		/**
		 * Persist the editor's changes onto the matching widget definition
		 * IN PLACE (so the in-place manifest editor picks them up) and close
		 * the modal. Mirrors the relevant chrome fields onto the layout
		 * entry's `styleConfig` too, since the grid reads styleConfig from
		 * the layout item.
		 *
		 * @param {object} edited The widget object mutated by the editor.
		 */
		onWidgetConfigSave(edited) {
			const def = Array.isArray(this.widgets)
				? this.widgets.find((w) => w.id === this.configWidgetId)
				: null
			if (def) {
				def.title = edited.title !== undefined ? edited.title : def.title
				def.styleConfig = edited.styleConfig || {}
				def.showTitle = edited.showTitle !== false
				def.customTitle = edited.customTitle || null
				def.customIcon = edited.customIcon || null
				if (edited.content !== undefined) {
					def.content = edited.content
				}
			}
			const layoutItem = this.layout.find((l) => l.widgetId === this.configWidgetId)
			if (layoutItem) {
				layoutItem.styleConfig = edited.styleConfig || {}
			}
			this.showWidgetConfig = false
			this.$emit('layout-change', this.layout)
		},

		/**
		 * Delete from inside the editor — drop the widget and close.
		 *
		 * @param {object} _w The widget the editor wants deleted (unused; we
		 *   route by `configWidgetId`).
		 */
		onWidgetConfigDelete(_w) {
			this.removeWidget({ widgetId: this.configWidgetId })
			this.showWidgetConfig = false
		},

		/**
		 * Whether a segmented group follows the description filter at
		 * `index`: a select is set off from one by a dot ("alle zaaktypen ·
		 * Maand | Kwartaal | Jaar"), not from another select or the line's end.
		 *
		 * @param {number} index Index in `descriptionFilters`.
		 * @return {boolean}
		 */
		segmentedFollows(index) {
			const next = this.descriptionFilters[index + 1]
			return next ? next.control === 'segmented' : this.datePeriodInDescription
		},

		/**
		 * The line under a widget's title (`subtitle` on the widget
		 * definition), translated; empty when it carries none.
		 *
		 * @param {object} item Layout item.
		 * @return {string}
		 * @spec openspec/specs/page-header/spec.md#requirement-a-dashboard-widget-card-can-carry-a-line-under-its-title
		 */
		getWidgetSubtitle(item) {
			const def = this.getWidgetDef(item.widgetId)
			const subtitle = def && typeof def.subtitle === 'string' ? def.subtitle : ''
			return subtitle ? this.effectiveTranslate(subtitle) : ''
		},

		/**
		 * The widget's title tone (`titleTone` on its definition): `side`
		 * titles the card as a side card in the board look.
		 *
		 * @param {object} item The layout item.
		 * @return {string} `side`, or ''.
		 * @spec openspec/specs/widget-side-title-tone/spec.md#requirement-a-widget-can-be-titled-as-a-side-card
		 */
		getWidgetTitleTone(item) {
			const def = this.getWidgetDef(item.widgetId)
			return def && def.titleTone === 'side' ? 'side' : ''
		},

		/**
		 * The line above a widget's title (`eyebrow` on the widget
		 * definition: "Saldo per week" above "Prognose 13 weken"), through the
		 * host translate, or '' for none.
		 *
		 * @param {object} item Layout item.
		 * @return {string}
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-widget-card-can-carry-a-line-above-its-title
		 */
		getWidgetEyebrow(item) {
			const def = this.getWidgetDef(item.widgetId)
			const eyebrow = def && typeof def.eyebrow === 'string' ? def.eyebrow : ''
			return eyebrow ? this.effectiveTranslate(eyebrow) : ''
		},

		/**
		 * The widget's title as AUTHORED — the untranslated manifest source
		 * string — resolved by widget id rather than by item, so a descendant
		 * that only knows its own id can ask for it.
		 *
		 * Provided to descendants as `cnWidgetTitleSource` and used to build
		 * the "Report a bug" issue title. getWidgetTitle() below is the
		 * display chokepoint and runs the def title through the host translate
		 * function, so the CnActionsMenu inside CnWidgetWrapper only ever saw
		 * the TRANSLATED title: a report filed from a French UI arrived as
		 * "[BUG] Activité récente", and one from a Russian UI in Cyrillic,
		 * unreadable to a maintainer even though the English msgid was right
		 * here in the manifest.
		 *
		 * Deliberately DIVERGES from getWidgetTitle's precedence: the two
		 * customTitle values are skipped, not just left untranslated. They
		 * are a person's own words in their own language, so returning them
		 * reopens the exact failure above — and a renamed placement does not
		 * identify the widget COMPONENT the bug is about, while the manifest
		 * title (English, the msgid) does. When the def carries no title this
		 * returns '' and CnActionsMenu falls back to the surface slug, which
		 * is English by construction.
		 *
		 * @param {string} widgetId The widget's id.
		 * @return {string} The manifest title, or '' when the def has none.
		 */
		getWidgetTitleSource(widgetId) {
			return this.getWidgetDef(widgetId)?.title || ''
		},

		/**
		 * The title a card shows: a person's custom title, else the placement's
		 * title, else the widget's title, the last two translated.
		 *
		 * @param {object} item Layout placement entry.
		 * @return {string}
		 * @spec openspec/specs/dashboard-placement-title/spec.md#requirement-a-layout-placement-can-title-its-card
		 */
		getWidgetTitle(item) {
			const def = this.getWidgetDef(item.widgetId)
			// Prefer a per-placement override, then the widget def's customTitle
			// (set by the in-place style editor cog), then the def's base title.
			//
			// Only the def's base title goes through the host translate function.
			// It is the manifest-authored source string, exactly like the page
			// title on `resolvedTitle` above. The two customTitle values are NOT
			// translated: a person typed them into the style editor in their own
			// words, so looking them up in a translation table is wrong, and a
			// miss would be indistinguishable from a hit.
			//
			// This is the single display-time chokepoint for every widget type
			// (slot, chart, stats-block, integration, NC-API, registry and the
			// unknown fallback all bind `:title="getWidgetTitle(item)"`), which
			// is why the fix belongs here rather than at each call site.
			// `configWidget()` deliberately stays raw: it pre-fills the config
			// modal, and translating there would persist a translated string
			// back into the widget definition on save.
			// A placement's own `title` (manifest-authored, so translated) titles
			// the card in that layout only, e.g. an in-call layout.
			const title = this.readerTitle(item.customTitle)
				|| this.readerTitle(def?.customTitle)
				|| (typeof item.title === 'string' && item.title !== '' ? this.effectiveTranslate(item.title) : '')
				|| (def?.title ? this.effectiveTranslate(def.title) : '')
				|| item.widgetId
			return this.titleHoldsCount(item) ? this.fillTitleCount(item, title) : title
		},

		/**
		 * Whether the widget's title carries `{count}`, the total its widget
		 * reports; such a card shows the total in its title, not as a chip.
		 *
		 * @param {object} item Layout placement entry.
		 * @return {boolean}
		 * @spec openspec/specs/widget-title-count/spec.md#requirement-a-widget-title-can-carry-the-total-its-widget-reports
		 * @spec openspec/specs/dashboard-placement-title/spec.md#requirement-a-layout-placement-can-title-its-card
		 */
		titleHoldsCount(item) {
			const def = this.getWidgetDef(item.widgetId)
			const raw = this.readerTitle(item.customTitle) || this.readerTitle(def?.customTitle) || item.title || def?.title || ''
			return typeof raw === 'string' && raw.includes('{count}')
		},

		/**
		 * The title with `{count}` filled from the reported total, or the token
		 * dropped (with the space before it) while no total has arrived.
		 *
		 * @param {object} item Layout placement entry.
		 * @param {string} title The title, translated.
		 * @return {string}
		 * @spec openspec/specs/widget-title-count/spec.md#requirement-a-widget-title-can-carry-the-total-its-widget-reports
		 */
		fillTitleCount(item, title) {
			const reported = this.widgetHeaders[item.widgetId]
			if (reported && Number.isFinite(reported.count)) {
				return title.replace(/\{count\}/g, String(reported.count))
			}
			const parts = title.split('{count}')
			return parts.map((part, i) => (i < parts.length - 1 ? part.trimEnd() : part)).join('').trim()
		},

		/**
		 * Whether a widget's title header renders. Tri-state, resolved from the
		 * layout placement first, then the widget def. The def fallback matters
		 * because the in-place style editor persists `showTitle` onto the
		 * widget def (see onWidgetConfigSave), while hand-written manifests
		 * may set it on either object — mirrors getWidgetTitle's def fallback.
		 *
		 * When neither sets it, the default depends on the family: card widgets
		 * (stat / gauge / delta) headline themselves via `content.label`, so a
		 * chrome header would only repeat it — or, when no title was ever set,
		 * show the raw type name ("stat"). Cards therefore default headerless;
		 * every other widget defaults to showing the header.
		 *
		 * @param {object} item the layout placement.
		 * @return {boolean}
		 */
		widgetShowTitle(item) {
			const def = this.getWidgetDef(item.widgetId)
			const value = item.showTitle !== undefined ? item.showTitle : def?.showTitle
			if (value === undefined || value === null) {
				// A banner that names no title draws no title row: it used to show
				// its widget id ("attention-first") as the card title.
				if (this.isBannerDef(def) && !item.customTitle && !def?.customTitle && !def?.title) {
					return false
				}
				return !this.isCardWidget(item)
			}
			return value !== false
		},

		/**
		 * Whether a widget's card chrome is suppressed. Only an explicit
		 * `layout[].borderless: true` suppresses it.
		 *
		 * HEADERLESS IS NOT CHROMELESS. This used to derive "no header" ⇒ "no
		 * card", which conflates two different intentions and was already known
		 * to push authors into the wrong shape — a headerless tile lost its card
		 * and drew its own box inside the grid cell instead, a card inside a
		 * card.
		 *
		 * Since the KPI card went flat (2026-08-30) that derivation does not
		 * merely look wrong, it erases the tile: a flat card in a borderless
		 * wrapper has NO chrome at all. Measured on buildiq, whose dashboard
		 * renders `CnStatsBlock` inside a headerless `#widget-apps` custom slot
		 * — three KPI tiles with no card, no border and no background.
		 *
		 * The registered-widget branches carried a second copy of this rule for
		 * exactly that reason; there is now one rule for every family, so a
		 * custom slot and a registered widget cannot disagree about it.
		 *
		 * A widget definition's own `borderless` is read when the placement
		 * says nothing: `true`, or `"narrow"` / `"wide"` to drop the card on a
		 * phone / a wider window only (PqMobiel's filter bar, a kpiRow widget
		 * that has no placement).
		 *
		 * A greeting header that declares `content.ground: true` sits on the
		 * page ground, so it asks for no card either: one key on the widget
		 * instead of a second one on its placement.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps-2/spec.md#requirement-a-greeting-can-sit-on-the-page-ground
		 * @param {object} item the layout placement.
		 * @return {boolean}
		 */
		widgetBorderless(item) {
			if (item.borderless === true) {
				return true
			}
			const def = this.getWidgetDef(item.widgetId)
			if (item.borderless === undefined && def && def.borderless !== undefined) {
				return def.borderless === true || ((def.borderless === 'narrow' || def.borderless === 'wide') && this.isOffViewport({ viewport: def.borderless === 'narrow' ? 'wide' : 'narrow' }))
			}
			return Boolean(def && def.type === 'header' && this.getWidgetContent(item).ground === true)
		},

		/**
		 * Whether a widget's overflow Actions menu renders. Same tri-state +
		 * layout-then-def resolution as widgetShowTitle, and the same card
		 * default: cards are the "card" family (docs/architecture/cards-and-widgets.md)
		 * and carry no Actions menu — a KPI tile has no refreshable surface of
		 * its own and the menu eats the header width it needs.
		 *
		 * @param {object} item the layout placement.
		 * @return {boolean}
		 */
		widgetShowActions(item) {
			const def = this.getWidgetDef(item.widgetId)
			const value = item.showActions !== undefined ? item.showActions : def?.showActions
			if (value === undefined || value === null) {
				return this.showWidgetActions && !this.isCardWidget(item)
			}
			return value !== false
		},

		/**
		 * Documentation URL for a widget's overflow Actions menu. Prefers a
		 * per-widget `documentationUrl` on the widget def, then falls back to
		 * the page-level `documentationUrl` so every widget on a documented
		 * page surfaces the Documentation item — matching the page header menu.
		 *
		 * @param {object} item Layout item descriptor.
		 * @return {string} The resolved documentation URL, or '' when none.
		 */
		getWidgetDocumentationUrl(item) {
			const def = this.getWidgetDef(item.widgetId)
			return def?.documentationUrl || this.documentationUrl || ''
		},

		getWidgetIconUrl(item) {
			const def = this.getWidgetDef(item.widgetId)
			return def?.iconUrl || null
		},

		getWidgetIconClass(item) {
			const def = this.getWidgetDef(item.widgetId)
			return def?.iconClass || null
		},

		getWidgetButtons(item) {
			const def = this.getWidgetDef(item.widgetId)
			// `showButtons: false` on the placement or the definition drops
			// the footer links ("More events"), for a placement whose card
			// says enough without them (zuiddrecht-pixel-gaps-3).
			if (item?.showButtons === false || def?.showButtons === false) {
				return []
			}
			return def?.buttons || []
		},

		/**
		 * The widget's manifest `headerActions`, resolved for its card's title
		 * row; a click goes through the page's dispatcher when the renderer
		 * provides one (so `open-modal` opens a registry dialog), else through
		 * the action dispatcher with the page's router.
		 *
		 * @spec openspec/specs/dashboard-widget-header-actions/spec.md#requirement-a-dashboard-card-draws-its-widgets-header-actions
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-dashboard-card-header-action-dispatches-through-the-page
		 * @param {object} item Layout placement entry.
		 * @return {Array<object>} The buttons, or none.
		 */
		getWidgetHeaderActions(item) {
			return resolveWidgetHeaderActions(this.getWidgetDef(item.widgetId), {
				workspace: this.workspaceContext,
				translate: (key) => this.effectiveTranslate(key),
				dispatch: (action, extra = {}) => (typeof this.cnDispatchAction === 'function'
					? this.cnDispatchAction(action, extra)
					: dispatchAction(action, { router: this.$router || null, ...extra })),
			})
		},

		/**
		 * The widget's manifest `menuActions`, resolved for the top of its ⋯
		 * menu through the same dispatcher as its header actions.
		 *
		 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md
		 * @param {object} item Layout placement entry.
		 * @return {Array<object>} The menu items, or none.
		 */
		getWidgetMenuActions(item) {
			return resolveWidgetHeaderActions(this.getWidgetDef(item.widgetId), {
				workspace: this.workspaceContext,
				translate: (key) => this.effectiveTranslate(key),
				dispatch: (action, extra = {}) => (typeof this.cnDispatchAction === 'function'
					? this.cnDispatchAction(action, extra)
					: dispatchAction(action, { router: this.$router || null, ...extra })),
			}, 'menuActions')
		},

		/**
		 * The widget's header text link (`headerLink` on the layout entry,
		 * else on the widget definition), forwarded to CnWidgetWrapper.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-widget-header-carries-a-text-link
		 * @param {object} item Layout placement entry.
		 * @return {object|null}
		 */
		getWidgetHeaderLink(item) {
			if (item?.headerLink && typeof item.headerLink === 'object') {
				return item.headerLink
			}
			const def = this.getWidgetDef(item.widgetId)
			if (def?.headerLink && typeof def.headerLink === 'object') {
				return def.headerLink
			}
			// Then what the widget itself reported (`header` event): its link with
			// `{total}` filled and its tokens resolved.
			// A widget that reports no link (facts reports only its action) keeps
			// the link its content asks for.
			const reported = this.widgetHeaders[item.widgetId]
			if (reported && reported.link) {
				return reported.link
			}
			// Last, what the widget's own content asks for (`headerLink`, or the
			// `viewAllRoute` / `viewAllLabel` of the tasks widget), unless it draws
			// that view-all under its own rows (`viewAllPlacement: "footer"`).
			return widgetHeaderLink({ content: item?.content }) || widgetHeaderLink({ content: def?.content })
		},

		/**
		 * The listeners a registry widget gets, one object per widget id for the
		 * page's life: an inline handler is a new function on every page render,
		 * and a new listener re-renders a widget that does not declare the event.
		 *
		 * A renderer that reports `loaded` also gets a `loaded` listener (one
		 * kept object too); one that does not gets none, where an undeclared
		 * listener would fall through as an attribute.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-widget-keeps-its-content-object-between-renders
		 * @param {object} item Layout placement entry.
		 * @param {boolean} [reportsLoaded] Whether the renderer emits `loaded`.
		 * @return {{header: function(object): void, loaded?: function(): void}} The listeners.
		 */
		widgetListeners(item, reportsLoaded = false) {
			let byWidget = listenersByPage.get(this.$)
			if (!byWidget) {
				byWidget = new Map()
				listenersByPage.set(this.$, byWidget)
			}
			const key = item && item.widgetId
			let entry = byWidget.get(key)
			if (!entry) {
				entry = { item, listeners: null, withLoaded: null }
				entry.listeners = { header: (header) => this.onWidgetHeader(entry.item, header) }
				entry.withLoaded = { ...entry.listeners, loaded: () => this.onWidgetLoaded(entry.item) }
				byWidget.set(key, entry)
			}
			entry.item = item
			return reportsLoaded ? entry.withLoaded : entry.listeners
		},

		/**
		 * Keep what a registry widget reports for its card header: the link, the
		 * note ("3 in total") and one action, as CnDetailWidgetHost does on a
		 * detail page.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-dashboard-card-shows-the-header-its-widget-reports
		 * @param {object} item Layout placement entry.
		 * @param {{link?: object|null, note?: string, action?: object|null, count?: number, pill?: {label: string, variant?: string}|null}} header What the widget reported.
		 */
		onWidgetHeader(item, header) {
			if (!item || !item.widgetId || !header || typeof header !== 'object' || header instanceof Event) {
				return
			}
			const link = header.link && typeof header.link === 'object' ? header.link : null
			const note = typeof header.note === 'string' ? header.note : ''
			const count = Number.isFinite(header.count) ? header.count : null
			const action = header.action && typeof header.action.run === 'function' && header.action.label ? header.action : null
			// The pill a record list reads from its answer (`headerPillFrom`), as on a detail page.
			const pill = header.pill && typeof header.pill.label === 'string' && header.pill.label !== ''
				? { label: header.pill.label, variant: header.pill.variant }
				: null
			// Only a changed header is kept: a new object here re-renders the card,
			// and a widget that reads again on render would report again, for ever.
			const before = this.widgetHeaders[item.widgetId]
			const same = before && JSON.stringify(before.link) === JSON.stringify(link) && before.note === note && (before.count ?? null) === count
				&& (before.action ? before.action.label : '') === (action ? action.label : '')
				&& JSON.stringify(before.pill ?? null) === JSON.stringify(pill)
			if (same) {
				before.action = action
				return
			}
			this.widgetHeaders = { ...this.widgetHeaders, [item.widgetId]: { link, note, action, count, pill } }
		},

		/**
		 * The header note a registry widget reported.
		 *
		 * @param {object} item Layout placement entry.
		 * @return {string}
		 */
		widgetHeaderNote(item) {
			const reported = this.widgetHeaders[item.widgetId]
			return reported ? reported.note : ''
		},

		/**
		 * The pill a registry widget reported for its card header (record-list
		 * `headerPillFrom`: "2 nieuw"), or null.
		 *
		 * @spec openspec/specs/record-list/spec.md#requirement-a-record-lists-header-can-carry-a-pill-from-the-answer
		 * @param {object} item Layout placement entry.
		 * @return {{label: string, variant?: string}|null}
		 */
		widgetHeaderPill(item) {
			const reported = this.widgetHeaders[item.widgetId]
			return reported && reported.pill ? reported.pill : null
		},

		/**
		 * The total a registry widget reported for its card header
		 * (record-list `headerCount`), or null.
		 *
		 * @param {object} item Layout placement entry.
		 * @return {number|null}
		 * @spec openspec/specs/record-list/spec.md
		 */
		widgetHeaderCount(item) {
			if (this.titleHoldsCount(item)) {
				return null
			}
			const reported = this.widgetHeaders[item.widgetId]
			return reported && Number.isFinite(reported.count) ? reported.count : null
		},

		/**
		 * The header action a registry widget reported.
		 *
		 * @param {object} item Layout placement entry.
		 * @return {{label: string, run: Function}|null}
		 */
		widgetHeaderAction(item) {
			const reported = this.widgetHeaders[item.widgetId]
			return reported ? reported.action : null
		},

		/**
		 * Whether a widget's overflow Actions menu shows the Refresh item.
		 * An explicit per-widget flag wins — on the widget definition or
		 * the layout item, as either `hideRefresh: true` or
		 * `showRefresh: false`. Otherwise custom-slot widgets (which have no
		 * built-in refetch path) resolve via the `widgetShowRefresh` tri-state
		 * — the explicit prop, else whether a `@widget-refresh` listener is
		 * wired (see `effectiveWidgetShowRefresh`) — while built-in widgets
		 * (chart / NC / integration) inherit the page-level `showRefresh`. So a
		 * read-only overview whose widgets have no refetch wired drops the dead
		 * Refresh item from every widget menu while keeping Request-a-feature.
		 *
		 * @param {object} item Layout placement entry.
		 * @return {boolean}
		 */
		getWidgetShowRefresh(item) {
			const def = this.getWidgetDef(item.widgetId) || {}
			if (def.hideRefresh === true || item.hideRefresh === true) {
				return false
			}
			if (typeof def.showRefresh === 'boolean') {
				return def.showRefresh
			}
			if (typeof item.showRefresh === 'boolean') {
				return item.showRefresh
			}
			if (this.hasWidgetSlot(item.widgetId)) {
				return this.effectiveWidgetShowRefresh
			}
			return this.showRefresh
		},

		getWidgetTitleIconPosition(item) {
			const def = this.getWidgetDef(item.widgetId)
			return def?.titleIconPosition || 'right'
		},

		getWidgetTitleIconColor(item) {
			const def = this.getWidgetDef(item.widgetId)
			return def?.titleIconColor || null
		},

		/**
		 * The widget's semantic header-icon colour. Read from the widget
		 * definition's `titleIconVariant`; defaults to `primary`, which is
		 * why EVERY widget's header icon is now coloured rather than only the
		 * ones an app happened to configure. A widget whose subject already
		 * carries a meaning names it — a Concepts list is `warning`, a
		 * Published list `success`, a Depublished list `error`.
		 *
		 * @param {object} item Layout item.
		 * @return {string} A CnWidgetWrapper `titleIconVariant` value.
		 */
		getWidgetTitleIconVariant(item) {
			const def = this.getWidgetDef(item.widgetId)
			return def?.titleIconVariant || 'primary'
		},

		/**
		 * The widget's own section in the app's documentation, forwarded to
		 * the shared Actions menu so its Documentation item deep-links to
		 * THIS widget rather than the docs homepage. Falls back to the widget
		 * type, which is how the library's own catalog widgets are documented,
		 * and finally to the widget id.
		 *
		 * @param {object} item Layout item.
		 * @return {string} An anchor slug / path / URL.
		 */
		getWidgetDocsAnchor(item) {
			const def = this.getWidgetDef(item.widgetId)
			return def?.docsAnchor || def?.type || item.widgetId || ''
		},

		isTile(item) {
			const def = this.getWidgetDef(item.widgetId)
			return def?.type === 'tile'
		},

		/**
		 * The tile config for a `type: "tile"` widget def.
		 *
		 * Read from `content` first, then the def's top level — the same
		 * dual-shape read CnDashTileWidget does. A tile authored through the
		 * Add-widget modal keeps the form's fields in `content`; only preset
		 * and legacy tiles carry them at the top level. Reading the top level
		 * alone left every authored tile with no icon, no link and CnTileWidget's
		 * fallback blue, while its title still showed — the one field the modal
		 * also writes there.
		 *
		 * @param {object} item Layout item.
		 * @return {object|null} the tile config, or null when no def matches.
		 */
		getTileConfig(item) {
			const def = this.getWidgetDef(item.widgetId)
			if (!def) {
				return null
			}
			const c = (def.content && typeof def.content === 'object') ? def.content : {}
			return {
				// The modal resolves the header title, so the top level wins here.
				// `||`, not `??`: an empty-string def.title (never actually chosen
				// by the modal) must still fall through to content.title, which the
				// form validates as required and so is always populated.
				title: def.title || c.title,
				subtitle: c.subtitle ?? def.subtitle,
				icon: c.icon ?? def.icon,
				iconType: c.iconType ?? def.iconType,
				backgroundColor: c.backgroundColor ?? def.backgroundColor,
				textColor: c.textColor ?? def.textColor,
				linkType: c.linkType ?? def.linkType,
				linkValue: c.linkValue ?? def.linkValue,
			}
		},

		isNcWidget(item) {
			const def = this.getWidgetDef(item.widgetId)
			return def?.itemApiVersions && def.itemApiVersions.length > 0
		},

		/**
		 * Whether this layout item resolves to an integration-typed
		 * widget — `def.type === 'integration'` with an `integrationId`
		 * pointing at a provider registered on the pluggable
		 * integration registry. Mirrors `isTile` / `isChart`.
		 *
		 * @param {object} item Layout item
		 * @return {boolean} true when the matching widgetDef is an integration widget
		 */
		isIntegration(item) {
			const def = this.getWidgetDef(item.widgetId)
			return def?.type === 'integration' && typeof def.integrationId === 'string'
		},

		/**
		 * Resolve the Vue component for an integration widget, applying
		 * the AD-19 surface fallback. Returns null when the integration
		 * isn't registered (renders the unavailable fallback instead).
		 *
		 * @param {object} item Layout item
		 * @return {object|null} Vue component, or null.
		 */
		resolveIntegrationWidget(item) {
			const def = this.getWidgetDef(item.widgetId)
			if (!def || typeof def.integrationId !== 'string') {
				return null
			}
			return this.resolveRegistryWidget(def.integrationId, this.surface)
		},

		/**
		 * Props passed to an integration widget: the rendering surface,
		 * the (optional) object context, and any extra `props` declared
		 * on the widget definition (per-widget props win on overlap).
		 *
		 * @param {object} item Layout item
		 * @return {object} Props object for the widget component.
		 */
		getIntegrationProps(item) {
			const def = this.getWidgetDef(item.widgetId)
			return {
				surface: this.surface,
				...(this.integrationContext || {}),
				...(def?.props || {}),
			}
		},

		/**
		 * The registry provider descriptor behind an integration widget def,
		 * carrying `mount`/`unmount` when it is a mount-mode leaf
		 * (openregister#2127). Null when unregistered.
		 *
		 * @param {object} item Layout item
		 * @return {object|null} Provider descriptor, or null.
		 */
		integrationProviderFor(item) {
			const def = this.getWidgetDef(item.widgetId)
			if (!def || typeof def.integrationId !== 'string' || typeof this.getRegistryProvider !== 'function') {
				return null
			}
			return this.getRegistryProvider(def.integrationId)
		},

		/**
		 * Whether an integration widget resolves to a mount-mode leaf
		 * (`renderMode: 'mount'`) — rendered through CnLeafMountHost rather
		 * than as a component under the host's Vue runtime.
		 *
		 * @param {object} item Layout item
		 * @return {boolean} true when the integration is mount-mode.
		 */
		isMountIntegration(item) {
			if (!this.isIntegration(item)) {
				return false
			}
			const provider = this.integrationProviderFor(item)
			return Boolean(provider)
				&& provider.renderMode === 'mount'
				&& typeof provider.mount === 'function'
				&& typeof provider.unmount === 'function'
		},

		/**
		 * Props forwarded to a mount-mode leaf's `mount(el, props)` — the same
		 * context an SFC integration widget receives, plus an explicit
		 * `integrationContext` bag for leaves that read it directly.
		 *
		 * @param {object} item Layout item
		 * @return {object} Mount props.
		 */
		getIntegrationMountProps(item) {
			return {
				...this.getIntegrationProps(item),
				integrationContext: { ...(this.integrationContext || {}) },
			}
		},

		/**
		 * Whether this layout item resolves to a chart-typed widget
		 * definition. Mirrors `isTile` and `isNcWidget`. Used by the
		 * dispatcher template to mount CnChartWidget.
		 *
		 * @param {object} item Layout item
		 * @return {boolean} true when the matching widgetDef.type is 'chart'
		 */
		isChart(item) {
			const def = this.getWidgetDef(item.widgetId)
			return def?.type === 'chart'
		},

		/**
		 * Whether this layout item resolves to a stats-block widget
		 * definition. Mirrors `isChart`. Used by the dispatcher
		 * template to mount CnStatsBlockWidget.
		 *
		 * @param {object} item Layout item
		 * @return {boolean} true when the matching widgetDef.type is 'stats-block'
		 */
		isStatsBlock(item) {
			const def = this.getWidgetDef(item.widgetId)
			return def?.type === 'stats-block'
		},

		/**
		 * Read the manifest `dataSource` block from a widget
		 * definition. Returns `null` when none is set so the child
		 * components can render their fallback (or stay loading).
		 *
		 * @param {object} item Layout item
		 * @return {object|null} The dataSource block or null
		 */
		getWidgetDataSource(item) {
			const def = this.getWidgetDef(item.widgetId)
			// Prefer the in-app-editable `content.dataSource` (ADR-041), else the
			// legacy top-level manifest `dataSource`.
			return (def?.content && def.content.dataSource) || def?.dataSource || null
		},

		/**
		 * Build the v-bind payload for CnStatsBlockWidget from a
		 * stats-block widget definition. Forwards `props.countLabel`,
		 * `props.variant`, `props.showZeroCount`, `props.horizontal`,
		 * `props.route`, and `props.iconClass` plus the widgetDef's
		 * `title`. The `dataSource` is bound separately by the template
		 * (see `getWidgetDataSource`) so the prop appears clearly in
		 * the template even when it lives on the widgetDef root.
		 *
		 * `iconClass` is a Nextcloud core CSS class (`icon-link`, …)
		 * applied to the widget's wrapping `<div>` — a lightweight icon
		 * path that doesn't require MDI dynamic-import. See
		 * CnStatsBlockWidget for usage notes.
		 *
		 * @param {object} item Layout item
		 * @return {object} v-bind payload for CnStatsBlockWidget
		 */
		getStatsBlockProps(item) {
			const def = this.getWidgetDef(item.widgetId)
			// In-app-editable cards carry config in `content` (set by
			// CnStatsBlockWidgetForm); legacy manifests use top-level props.
			const content = def?.content || {}
			const props = content.props || def?.props || {}
			const out = { title: content.title || def?.title || item.widgetId }
			// `vertical` / `filled` carry the KPI card's look. They are the
			// library's own defaults, so a manifest need not set them — but a
			// manifest that DOES set them must reach the component, or the
			// declaration is a silent no-op that reads like configuration.
			for (const key of ['countLabel', 'variant', 'showZeroCount', 'horizontal', 'vertical', 'filled', 'route', 'iconClass', 'format', 'layout']) {
				if (props[key] !== undefined) {
					out[key] = props[key]
				}
			}
			// `content.layout: "stacked"`, the key a stat tile takes, works on
			// a stats block too (zuiddrecht-pixel-gaps-3).
			if (out.layout === undefined && typeof content.layout === 'string') {
				out.layout = content.layout
			}
			// `countLabel` is the unit beside the number ("0 cases", "0 tasks").
			// It is manifest-authored prose and was being forwarded raw, so a
			// Dutch account read "0 cases" beside a translated widget title.
			// The other keys in the loop are enums, booleans, routes and class
			// names, none of which are translatable.
			if (typeof out.countLabel === 'string' && out.countLabel) {
				out.countLabel = this.effectiveTranslate(out.countLabel)
			}
			// Multi-entry mode (ADR-049): prefer `content.entries`, then
			// `props.entries`. A legacy manifest that declared `entries` at the
			// widgetDef ROOT (a common opencatalogi shape) was silently dropped
			// because the dispatcher only forwards `content` — honour it with a
			// one-time deprecation warning so those cards render while authors
			// migrate the key under `content`.
			// Grid layout (`layout: "grid"`): stat tiles in columns.
			const stats = content.stats !== undefined ? content.stats : props.stats
			if (Array.isArray(stats)) {
				out.stats = stats
			}
			const columns = content.columns !== undefined ? content.columns : props.columns
			if (columns !== undefined) {
				out.columns = Number(columns)
			}
			// `tiles: "box"`: each grid tile on a surface of its own.
			const tiles = content.tiles !== undefined ? content.tiles : props.tiles
			if (typeof tiles === 'string') {
				out.tiles = tiles
			}
			const contentEntries = content.entries !== undefined ? content.entries : props.entries
			if (contentEntries !== undefined) {
				out.entries = contentEntries
			} else if (Array.isArray(def?.entries)) {
				// eslint-disable-next-line no-console
				console.warn(`[CnDashboardPage] stats-block "${item.widgetId}" declares \`entries\` at the widget-def root — `
					+ 'move it under `content.entries`. Root-level `entries` is deprecated and will stop being read.')
				out.entries = def.entries
			}
			return out
		},

		/**
		 * Build the v-bind payload for CnChartWidget from a chart-typed
		 * widget definition. Translates `props.chartKind` → `type` (so
		 * the manifest's free-form `chartKind` does not collide with
		 * apexcharts' own reserved `type` prop) and forwards the
		 * supported subset (`series`, `categories`, `labels`, `options`,
		 * `colors`, `toolbar`, `legend`, `height`, `width`,
		 * `unavailableLabel`, plus the display passthrough `horizontal`,
		 * `legendPosition`, `valueFormat`, `colorMap`, `emptyLabel`).
		 *
		 * Unknown keys on `props` (including the reserved `dataSource`
		 * union) are ignored at render time so manifest authors can ship
		 * forward-compatible declarations.
		 *
		 * @param {object} item Layout item
		 * @return {object} v-bind payload for CnChartWidget
		 */
		getChartProps(item) {
			const def = this.getWidgetDef(item.widgetId)
			// In-app-editable charts (ADR-041) carry their config in `content`
			// (set by CnChartWidgetForm); legacy manifest charts use `props`.
			const content = def?.content || {}
			const props = content.props || def?.props || {}
			const out = {}
			const chartKind = content.chartKind || props.chartKind
			if (chartKind) {
				out.type = chartKind
			}
			for (const key of CHART_PROP_KEYS) {
				const v = content[key] !== undefined ? content[key] : props[key]
				if (v !== undefined) {
					out[key] = v
				}
			}
			// A dashboard tile's height is fixed by its grid units, so the chart
			// has to fit the tile — CnChartWidget's standalone default is a
			// pinned 250px, which is taller than the content box of a typical
			// h=4 tile (4 × cellHeight, less the widget header) and turned every
			// chart tile into a scroll region: the tile scrolled the graph
			// instead of showing it. An authored `height` still wins, so a
			// manifest can pin one deliberately.
			if (out.height === undefined) {
				out.height = '100%'
			}
			return out
		},

		/**
		 * Whether a chart tile's graph sizes itself to the tile — i.e. the
		 * resolved height is a percentage. Only those tiles get the
		 * `chart-fit` class, whose `overflow: hidden` is what stops the
		 * wrapper showing a scrollbar for a sub-pixel rounding difference.
		 *
		 * An AUTHORED pixel height survives `getChartProps`, and clipping that
		 * is not a rounding difference: on a tile shorter than the authored
		 * height the bottom of the graph became unreachable, with the scroll
		 * affordance removed. Such a tile keeps the wrapper's default
		 * `overflow: auto` so the graph stays reachable.
		 *
		 * @param {object} item Layout item.
		 * @return {boolean} True when the chart fits its tile.
		 */
		isChartFitted(item) {
			const height = this.getChartProps(item).height
			return typeof height === 'string' && height.trim().endsWith('%')
		},

		hasWidgetSlot(widgetId) {
			return !!this.$slots['widget-' + widgetId]
		},
	},
}
</script>

<style scoped>
/* `autoRefresh`: the header button turns while the widgets read. */
.cn-dashboard-page__refresh--busy :deep(.material-design-icon) {
	animation: cn-dashboard-page-spin 1s linear infinite;
}

@keyframes cn-dashboard-page-spin {
	to {
		transform: rotate(360deg);
	}
}

@media (prefers-reduced-motion: reduce) {
	.cn-dashboard-page__refresh--busy :deep(.material-design-icon) {
		animation: none;
	}
}

/* `autoRefresh`: the outdated-data warning above the grid. Its warning edge is
   a straight bar that stops where the corner curve starts. */
.cn-dashboard-page__stale {
	position: relative;
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: calc(2 * var(--default-grid-baseline, 4px));
	margin: 0 0 calc(3 * var(--default-grid-baseline, 4px));
	padding: calc(2 * var(--default-grid-baseline, 4px)) calc(3 * var(--default-grid-baseline, 4px));
	border-radius: var(--border-radius-large);
	background: var(--color-background-hover);
	color: var(--color-main-text);
}

.cn-dashboard-page__stale::before {
	content: '';
	position: absolute;
	inset-inline-start: 0;
	inset-block: var(--border-radius-large, 10px);
	border-inline-start: 4px solid var(--color-warning);
	pointer-events: none;
}

.cn-dashboard-page {
	padding: 20px;
	max-width: 1800px;
	/* Centre the leftover space once the cap engages, so a wide screen shows
	   an even gutter instead of one dead column on the right. Matches
	   .cn-detail-page. */
	margin-inline: auto;
	/* Scroll the dashboard itself when its widgets are taller than the host
	   region (height:100% is a no-op when the host height is content-sized, so
	   this only kicks in when an ancestor constrains the height). */
	height: 100%;
	overflow-y: auto;
	box-sizing: border-box;
}

.cn-dashboard-page__header {
	display: flex;
	justify-content: space-between;
	align-items: flex-start;
	margin-bottom: 20px;
	flex-wrap: wrap;
	gap: 12px;
	/* Clear the Nextcloud navigation toggle button (44px wide, absolutely
	   positioned at the left edge of .app-content) plus 12px breathing
	   room. Only the HEADER shifts right — body widgets keep full width. */
	padding-inline-start: 56px;
}

.cn-dashboard-page__header-left {
	min-width: 0;
}

.cn-dashboard-page__title-row {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 12px;
}

.cn-dashboard-page__title {
	margin: 0;
	font-size: 20px;
	font-weight: 700;
}

.cn-dashboard-page__description {
	margin: 4px 0 0;
	font-size: 14px;
	color: var(--color-text-maxcontrast);
}

/* Header pills open the description line (PqWerkplekKlant). */
.cn-dashboard-page__description--pills {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}

/* The layout panel: a side panel at the right edge, under the Nextcloud
   header, over the page; full width on a phone. */
.cn-dashboard-page__layout-panel {
	position: fixed;
	z-index: 1000;
	top: calc(var(--header-height, 50px) + 12px);
	inset-inline-end: 12px;
	width: min(360px, calc(100vw - 24px));
	max-height: calc(100vh - var(--header-height, 50px) - 24px);
	overflow-y: auto;
	box-sizing: border-box;
}

/* Board look (screens-dashboard-parity): h1 28/700, a 15px grey subtitle 6px
   under it, and 40px buttons with a 10px gap. */
.cn-dashboard-page--board .cn-dashboard-page__title {
	font-size: 28px;
	font-weight: 700;
	line-height: 1.2;
}

.cn-dashboard-page--board .cn-dashboard-page__description {
	margin: 6px 0 0;
	font-size: 15px;
}

.cn-dashboard-page--board .cn-dashboard-page__header-actions {
	gap: 10px;
}

.cn-dashboard-page--board .cn-dashboard-page__header-actions :deep(.button-vue) {
	min-height: var(--cn-board-control-height, 40px);
	height: var(--cn-board-control-height, 40px);
}

/* The switch row under the header (screens-dashboard-greeting-header): the
   view switch left, the `viewLinks` pills right (DqMijnWerk: pills 34px high,
   radius 17, 13px/600, a 14px icon, primary light on primary deep). */
.cn-dashboard-page__switch-row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 10px;
	margin-bottom: var(--cn-board-section-gap, 20px);
}

.cn-dashboard-page__switch-row-spacer {
	flex: 1 1 auto;
}

.cn-dashboard-page__view-link {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	height: 34px;
	padding: 0 12px;
	border-radius: 17px;
	background: var(--color-primary-element-light);
	color: var(--color-primary-element-light-text);
	font-size: 13px;
	font-weight: 600;
	white-space: nowrap;
	text-decoration: none !important;
}

.cn-dashboard-page__view-link:hover {
	background: var(--color-primary-element-light-hover, var(--color-primary-element-light));
}

.cn-dashboard-page__view-link:focus-visible {
	outline: 2px solid var(--color-main-text);
	outline-offset: 2px;
}

.cn-dashboard-page__view-link-icon {
	display: inline-flex;
}

/* The period group, in a row of its own between the header and the KPI row. */
.cn-dashboard-page__date-range--segmented {
	margin-bottom: 16px;
}

/* The period group at the end of the description line. */
.cn-dashboard-page__description--with-period {
	align-items: center;
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}

/* A select on the description line takes the width of its choice, not a
   form field's, and no margin of its own. */
.cn-dashboard-page__description-actions {
	display: inline-flex;
	gap: 8px;
}

/* NcButton's variant rules outrank a parent selector, so the link look is forced. */
.cn-dashboard-page__description-actions :deep(.button-vue) {
	background: transparent !important;
	border: 0 !important;
	box-shadow: none !important;
	color: var(--color-primary-element) !important;
	font-size: 14px;
	font-weight: 600;
	min-height: 0 !important;
	padding: 0 !important;
}

.cn-dashboard-page__description-actions :deep(.button-vue__wrapper),
.cn-dashboard-page__description-actions :deep(.button-vue__text) {
	margin: 0;
	padding: 0;
}

.cn-dashboard-page__description-actions :deep(.button-vue:hover) {
	text-decoration: underline;
}

.cn-dashboard-page__description-actions :deep(.button-vue__icon) {
	display: none;
}

.cn-dashboard-page__description-select {
	min-width: 180px;
	max-width: 280px;
	margin: 0;
}

.cn-dashboard-page__date-segmented {
	display: flex;
	align-items: center;
	gap: 8px;
}

/* The KPI row above the grid: tiles are cells of the auto-fit grid. */
.cn-dashboard-page__kpi-row {
	margin-bottom: var(--cn-board-section-gap, 16px);
}

/* Board look: GridStack insets every card by the grid margin on each side, so
   the cards started a margin to the right of the KPI row and the header. The
   grid reaches out by that margin, so the card edges line up with the page's
   (dashboard-grid-flush). */
.cn-dashboard-page--board :deep(.cn-dashboard-grid) {
	width: auto;
	margin-inline: calc(-1 * var(--cn-dashboard-grid-margin, 12px));
}

/* Board look, a grid right under the header (DqCatalogus): GridStack's top
   margin set the first card 12px below the header's 20px; the grid reaches
   up by that margin too, so the card stands 20px under the header. */
.cn-dashboard-page--board .cn-dashboard-page__header + :deep(.cn-dashboard-grid) {
	margin-top: calc(-1 * var(--cn-dashboard-grid-margin, 12px));
}

/* The same under the KPI row: the cards stand the row's 20px under the tiles,
   not that plus the grid margin (DqDashboard: 32, the board 20).
   @spec openspec/specs/board-kpi-row-to-grid-gap/spec.md#requirement-the-board-grid-stands-the-section-gap-under-the-kpi-row */
/* And under the view switch: the cards stand the switch row's 20px under it
   (DqMijnWerk, DqMijnTeam: 32, the board 20). */
.cn-dashboard-page--board .cn-dashboard-page__kpi-row + :deep(.cn-dashboard-grid),
.cn-dashboard-page--board .cn-dashboard-page__switch-row + :deep(.cn-dashboard-grid) {
	margin-top: calc(-1 * var(--cn-dashboard-grid-margin, 12px));
}

/* A header with a breadcrumb trail ends 8px under it, as the boards pad
   their header (DqCatalogus: 167), and the trail row sits at normal leading
   (DqDagAfsluiten: 75, live 79 at 1.5). */
.cn-dashboard-page--board .cn-dashboard-page__header:has(.cn-header-trail) {
	padding-bottom: 8px;
}

.cn-dashboard-page--board .cn-dashboard-page__header :deep(.cn-header-trail) {
	margin-bottom: 0;
	line-height: normal;
}

.cn-dashboard-page__kpi-cell {
	display: flex;
	min-width: 0;
}

.cn-dashboard-page__kpi-cell > * {
	flex: 1 1 auto;
	min-width: 0;
}

/* NOTE: the date-range chip's trigger/chip/preset-spacer rules live in the
   UNSCOPED <style> block below, anchored on the trigger's `data-testid`, not
   here. Consumers (pipelinq, …) split the library across webpack chunks with
   no shared runtime chunk, so a rendered CnDashboardPage instance can carry a
   different `data-v-*` scope id than the one baked into this scoped CSS — the
   scoped chip rules then silently don't match and the chip collapses into
   NcActions' ~30px icon slot (text wraps to "Last / 30 / days"). The
   data-testid is stable across chunks, so those rules match regardless. */

.cn-dashboard-page__header-actions {
	display: flex;
	align-items: center;
	gap: 8px;
	flex-wrap: wrap;
	flex-shrink: 0;
	/* Never wider than the header: without it the box keeps its one-line width
	   (flex-shrink: 0) and its own wrap never happens, so on a phone the actions
	   run off the screen (decidiq MyActions and two report pages at 360 pixels). */
	max-width: 100%;
	min-width: 0;
	/* Keeps the actions hard right even when a wide action set (pipelinq's six
	   buttons) wraps onto its own line. The header's `justify-content:
	   space-between` only distributes items WITHIN a line, so once the actions
	   wrap they become the sole item on line 2 and would otherwise sit flush
	   left, under the title. No-op while title and actions share a line. */
	margin-left: auto;
}

/* Date-range header band. Kept compact so it doesn't open a tall gap
   above the grid; the pills variant is a single tidy toggle row. */
.cn-dashboard-page__date-range {
	margin-bottom: 12px;
}

.cn-dashboard-page__date-range--pills {
	margin-bottom: 8px;
}

.cn-dashboard-page__date-pills {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 6px;
}

.cn-dashboard-page__date-pill {
	display: inline-flex;
	align-items: center;
	padding: 5px 14px;
	border: 1px solid var(--color-border);
	border-radius: 999px;
	background: var(--color-main-background);
	color: var(--color-main-text);
	font-size: 13px;
	font-weight: 500;
	line-height: 1.2;
	white-space: nowrap;
	cursor: pointer;
	transition: background-color 100ms ease, border-color 100ms ease, color 100ms ease;
}

.cn-dashboard-page__date-pill:hover {
	background: var(--color-background-hover);
}

.cn-dashboard-page__date-pill:focus-visible {
	outline: 2px solid var(--color-primary-element);
	outline-offset: 2px;
}

.cn-dashboard-page__date-pill--active {
	background: var(--color-primary-element);
	border-color: var(--color-primary-element);
	color: var(--color-primary-element-text);
}

.cn-dashboard-page__date-pill--active:hover {
	background: var(--color-primary-element-hover, var(--color-primary-element));
}

/* The custom-range pill is de-emphasised — dashed outline, muted text —
   so it reads as an escape hatch rather than a primary option. */
.cn-dashboard-page__date-pill--custom {
	border-style: dashed;
	color: var(--color-text-maxcontrast);
}

.cn-dashboard-page__date-pill-custom :deep(.action-item__menutoggle) {
	min-width: 0;
	min-height: 0;
	padding: 0;
	background: transparent;
	border: none;
}

.cn-dashboard-page__date-pill-custom :deep(.button-vue),
.cn-dashboard-page__date-pill-custom :deep(.button-vue__wrapper),
.cn-dashboard-page__date-pill-custom :deep(.button-vue__icon) {
	width: auto !important;
	min-width: 0 !important;
	overflow: visible !important;
}

.cn-dashboard-page__empty {
	padding: 60px 20px;
}

/* The page's view switch on a page without a header row: at the end of its
   own row, above the grids, where the header would have put it. */
.cn-dashboard-page__view-switch {
	display: flex;
	justify-content: flex-end;
	margin-bottom: 12px;
}

/* A view the switch shows with nothing to draw. */
.cn-page-view-region--empty {
	padding: 40px 20px;
}

.cn-dashboard-page__page-filters {
	display: flex;
	flex-wrap: wrap;
	gap: 16px;
	align-items: flex-end;
	margin-bottom: 12px;
}

.cn-dashboard-page__page-filter {
	display: flex;
	flex-direction: column;
	gap: 4px;
	min-width: 200px;
}

.cn-dashboard-page__page-filter-label {
	font-size: 0.85em;
	font-weight: 600;
	color: var(--color-text-maxcontrast);
}

.cn-dashboard-page__widget-edit {
	position: absolute;
	top: 4px;
	inset-inline-end: 4px;
	z-index: 5;
	background: var(--color-main-background);
	border-radius: var(--border-radius);
	box-shadow: 0 1px 4px var(--color-box-shadow, rgba(0, 0, 0, 0.2));
}

/* Card-fit registry widgets (stat / gauge / delta): the tile content is a
   self-contained card that should size to the tile and centre vertically,
   never scroll. CnWidgetWrapper's content area defaults to overflow:auto +
   16px padding, which produced stray scrollbars on short KPI / gauge tiles
   and a horizontal scrollbar when a long currency value met the icon. Here
   we drop the inner scroll, add comfortable padding back (flush removed it),
   and centre the card. */
/* `safe` centre so an overflowing tile does not spill out of the top, where
   flex overflow cannot be scrolled back to. Same as detail-page.css. */
.cn-dashboard-page__card-fit :deep(.cn-widget-wrapper__content),
.cn-dashboard-page__card-fit.cn-widget-wrapper--flush :deep(.cn-widget-wrapper__content) {
	overflow: hidden;
	display: flex;
	flex-direction: column;
	justify-content: center;
	justify-content: safe center;
	padding: 8px 14px;
}

/* Chart tiles whose graph FITS the tile (see isChartFitted — a percentage
   height, which getChartProps supplies unless the author pinned pixels), so
   the wrapper's default `overflow: auto` content area has nothing to scroll —
   and leaving it on means any rounding difference between the box and the SVG
   shows up as a scrollbar the user has to drag to see the whole graph. Same
   shape as the card-fit rule above, minus the padding: chart tiles render
   `flush`, and apexcharts already draws its own margins. */
.cn-dashboard-page__chart-fit :deep(.cn-widget-wrapper__content) {
	overflow: hidden;
	display: flex;
	flex-direction: column;
	min-height: 0;
}

/* Card content (stat / gauge / delta) must fit the tile width: let the
   widget shrink and its value/label truncate instead of pushing past the
   tile edge (the horizontal clip on long currency values). */
.cn-dashboard-page__card-fit :deep(.cn-stat-widget),
.cn-dashboard-page__card-fit :deep(.cn-gauge-widget),
.cn-dashboard-page__card-fit :deep(.cn-delta-widget) {
	min-width: 0;
	max-width: 100%;
}

.cn-dashboard-page__pending {
	display: flex;
	align-items: center;
	justify-content: center;
	width: 100%;
	height: 100%;
	min-height: 24px;
}

.cn-dashboard-page__unknown {
	display: flex;
	align-items: center;
	justify-content: center;
	height: 100%;
	color: var(--color-text-maxcontrast);
	font-size: 14px;
	padding: 16px;
}

/* widget-ref content items */
.cn-dashboard-page__content {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.cn-dashboard-page__content-item {
	width: 100%;
}
/* On a phone (screens-dashboard-phone) the touch targets of a board dashboard
   are 44px: the widget Actions menu and the KPI tiles. */
@media (max-width: 640px) {
	.cn-dashboard-page--board :deep(.cn-widget-wrapper__actions .action-item__menutoggle),
	.cn-dashboard-page--board :deep(.cn-widget-wrapper__actions .button-vue) {
		min-height: 44px;
	}

	.cn-dashboard-page--board .cn-dashboard-page__kpi-cell {
		min-height: 44px;
	}

	/* The widget Actions menu shows its icon only, so the card title keeps
	   the room; the name stays for assistive tech. */
	.cn-dashboard-page--board :deep(.cn-widget-wrapper__actions .action-item__menutoggle) {
		min-width: 44px;
	}

	.cn-dashboard-page--board :deep(.cn-widget-wrapper__actions .action-item__menutoggle .button-vue__text) {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
}

/* What a registry widget reports for its card header (`header` event): the
   note beside the link ("3 in total") and one action, as on a detail page. */
/* The --cn-widget-count-* variables (a placement's styleConfig.cssVars) draw
   the total as plain text instead of a chip; unset, the chip is unchanged. */
.cn-dashboard-page__widget-count {
	align-self: var(--cn-widget-count-align, center);
	padding: var(--cn-widget-count-padding, 1px 8px);
	border-radius: var(--cn-widget-count-radius, 10px);
	background: var(--cn-widget-count-background, var(--color-background-dark));
	color: var(--cn-widget-count-color, var(--color-main-text));
	font-size: var(--cn-widget-count-font-size, 13px);
	font-weight: var(--cn-widget-count-font-weight, 600);
}

.cn-dashboard-page__widget-note {
	align-self: center;
	color: var(--color-text-maxcontrast);
	font-size: 14px;
	white-space: nowrap;
}

.cn-dashboard-page__widget-action {
	display: inline-flex;
	align-items: center;
	align-self: center;
	min-height: 32px;
	padding: 0 14px;
	border: 0;
	border-radius: 16px;
	background: var(--color-primary-element-light);
	color: var(--color-primary-element-light-text, var(--color-primary-element));
	font: inherit;
	font-size: 13px;
	font-weight: 700;
	white-space: nowrap;
	cursor: pointer;
}

.cn-dashboard-page__widget-action:focus-visible {
	outline: 2px solid var(--color-primary-element);
	outline-offset: 2px;
}
</style>

<!-- Unscoped, anchored on the stable `data-testid` NcActions renders on both
     the trigger and (forwarded) the teleported <body> popper. Everything about
     the date chip lives here rather than in scoped CSS because a consumer that
     splits the library across webpack chunks (pipelinq) can render a
     CnDashboardPage instance whose `data-v-*` scope id differs from the one
     compiled into the scoped stylesheet — scoped rules then don't match and the
     chip collapses into NcActions' ~30px icon slot. The data-testid is chunk-
     stable, so these rules always match. Classes stay `cn-`-prefixed so the
     unscoped rules can't collide with anything outside this widget. -->
<style>
/* Trigger: strip NcActions' default button chrome down to just the chip span. */
[data-testid^="cn-dashboard-page-date-chip-"].cn-dashboard-page__date-chip-trigger {
	display: inline-flex;
}

/* The toggle is a chrome-less carrier for the pill — the pill IS the control.
   NcButton paints its own background, ~30px box and `--border-radius-element`
   corners on hover / focus / :active / aria-expanded; left alone that draws a
   rounded SQUARE behind (and around) the wider, fully-rounded pill. Every
   state is neutralised with `!important` because NcButton's own state rules
   are more specific than a plain class selector. */
[data-testid^="cn-dashboard-page-date-chip-"] .action-item__menutoggle,
[data-testid^="cn-dashboard-page-date-chip-"] .action-item__menutoggle:hover,
[data-testid^="cn-dashboard-page-date-chip-"] .action-item__menutoggle:focus,
[data-testid^="cn-dashboard-page-date-chip-"] .action-item__menutoggle:focus-visible,
[data-testid^="cn-dashboard-page-date-chip-"] .action-item__menutoggle:active,
[data-testid^="cn-dashboard-page-date-chip-"] .action-item__menutoggle[aria-expanded="true"] {
	min-width: 0 !important;
	min-height: 0 !important;
	height: auto !important;
	padding: 0 !important;
	background: transparent !important;
	background-color: transparent !important;
	border: none !important;
	box-shadow: none !important;
	border-radius: 999px;
}

/* The chip text lives in NcActions' icon slot, whose default toggle is sized
   for a single icon and clips/wraps wider content. Let the toggle + its icon
   wrapper grow to the chip's natural width so "Last 30 days" reads on one
   line — and keep them shrink-wrapped so the pill isn't offset inside a wider
   box (which is what pushed the chip outside its own trigger). */
[data-testid^="cn-dashboard-page-date-chip-"] .button-vue,
[data-testid^="cn-dashboard-page-date-chip-"] .button-vue__wrapper,
[data-testid^="cn-dashboard-page-date-chip-"] .button-vue__icon {
	width: auto !important;
	min-width: 0 !important;
	height: auto !important;
	min-height: 0 !important;
	overflow: visible !important;
}

/* The width above is NOT enough on its own, and this rule is what actually
   frees the pill. NcButton pins an icon-only button to a square clickable area
   with an `!important` of its own:

     .button-vue[data-v-…]:has(.button-vue__text:empty):not(.button-vue--wide) {
       width: var(--button-size) !important;   // --default-clickable-area, 34px
     }

   NcActions fills the trigger's text slot from its `menuName` prop, which the
   chip does not use (its label is markup, not a string), so `.button-vue__text`
   renders empty and that rule always matches here. Two `!important`
   declarations are settled by SPECIFICITY, and theirs is (0,5,0) against the
   (0,2,0) of the plain descendant selector above — so the button stayed 34px
   wide while its icon wrapper grew to the pill's ~106px. Combined with the
   `overflow: visible` above, the pill then rendered centred on a 34px box and
   spilled ~36px out each side, over the widget title.

   This selector re-states their `:has()` predicate — so it applies exactly
   where theirs does, and drops out with it on a browser without `:has()` — and
   adds the trigger's own three hooks, reaching (0,7,0). Keep it ahead of
   whatever NcButton declares: tests/components/CnDashboardPageDateChip.spec.js
   reads both selectors out of the installed NcButton stylesheet and fails when
   this margin disappears. */
[data-testid^="cn-dashboard-page-date-chip-"].cn-dashboard-page__date-chip-trigger.action-item
	.button-vue.action-item__menutoggle:has(.button-vue__text:empty) {
	width: auto !important;
	min-width: 0 !important;
}

.cn-dashboard-page__date-chip {
	display: inline-flex;
	align-items: center;
	/* Breathing room from the widget title / header edge — the chip sits in
	   CnWidgetWrapper's `#title-meta` slot, flush against its neighbours. */
	margin-inline: 4px;
	padding: 2px 10px;
	border-radius: 999px;
	background: var(--color-background-hover);
	color: var(--color-text-maxcontrast);
	font-size: 12px;
	font-variant-numeric: tabular-nums;
	white-space: nowrap;
	cursor: pointer;
	transition: background 100ms ease, color 100ms ease;
}

[data-testid^="cn-dashboard-page-date-chip-"]:hover .cn-dashboard-page__date-chip,
[data-testid^="cn-dashboard-page-date-chip-"]:focus-within .cn-dashboard-page__date-chip {
	background: var(--color-primary-element-light, var(--color-background-darker));
	color: var(--color-main-text);
}

/* Open state: the pill itself goes primary. The active affordance is the
   pill's own colour — never a separate box painted behind it. */
[data-testid^="cn-dashboard-page-date-chip-"] .action-item__menutoggle[aria-expanded="true"] .cn-dashboard-page__date-chip {
	background: var(--color-primary-element);
	color: var(--color-primary-element-text);
}

/* Keyboard focus needs a visible ring now that the button chrome is gone. */
[data-testid^="cn-dashboard-page-date-chip-"] .action-item__menutoggle:focus-visible .cn-dashboard-page__date-chip {
	outline: 2px solid var(--color-primary-element);
	outline-offset: 2px;
}

/* Empty span keeping preset NcActionButtons' labels aligned with the row that
   shows the current-selection CalendarRange icon (NcActionButton icon slot is
   ~20px). Lives in the teleported popper, so it's unscoped too. */
.cn-dashboard-page__date-chip-preset-spacer {
	display: inline-block;
	width: 16px;
	height: 16px;
}

.action-item__popper[data-testid^="cn-dashboard-page-date-chip-"] .v-popper__inner,
[data-testid^="cn-dashboard-page-date-chip-"].v-popper__popper .v-popper__inner {
	overflow: visible;
}

[data-testid^="cn-dashboard-page-date-chip-"] .action-input__form,
[data-testid^="cn-dashboard-page-date-chip-"] .action-input {
	min-width: 240px;
}
</style>
