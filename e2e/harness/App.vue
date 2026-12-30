<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
  -
  - Browser harness for the Playwright e2e suite. Mounts the real SFCs (no
  - stubs) so the specs exercise them in a real Chromium — the enriched
  - CnIconPicker, the legacy CnIconPicker, and CnMarkdownEditor in both the
  - default textarea mode and the lazily-loaded Toast UI WYSIWYG mode.
-->
<template>
	<div class="harness">
		<!--
			Dashboard layout harness (?dash=1). Mounts a CnDataTable inside a
			height-constrained scrolling box that stands in for a widget card,
			with more rows than fit. Both things it proves are LAYOUT facts that
			only a real browser can settle: whether the "View all" footer stays
			pinned while the rows scroll under it, and whether the sticky
			positioning resolves against the right scrollport. jsdom computes no
			layout at all, so the jest suite can assert the DOM structure and
			nothing about where anything ends up.
		-->
		<template v-if="showDashboard">
			<h2>Dashboard layout</h2>
			<div class="dash-card" data-testid="dash-card">
				<CnDataTable
					:rows="dashRows"
					:columns="['name']"
					borderless
					:totalRowCount="dashRows.length"
					:viewAllRoute="{ name: 'anything' }"
					viewAllLabel="View all"
					:limit="5" />
			</div>
		</template>

		<!--
			CnDataTable horizontal-scroll keyboard access (?dtscroll=1).

			Two tables: one in a narrow box so its columns genuinely overflow,
			and one with a single column in the same box so it genuinely does
			not. Only a real browser settles which is which — jsdom computes no
			layout, so `scrollWidth`/`clientWidth` are both 0 there and axe's
			`scrollable-region-focusable` can never fire in the jest a11y lane.
		-->
		<!--
			Vue Flow canvas (?canvas=1).

			The canvas only exists in a REAL browser: Vue Flow measures nodes
			before rendering them, and jsdom has no layout, so a unit test that
			mounts it finds zero node elements. Every geometry and keyboard
			assertion therefore has to run here.

			`readonly=1` renders the same graph with readOnly set, so one page
			serves both the interactive and the refused cases.
		-->
		<template v-else-if="showCanvas">
			<h2>Flow canvas</h2>
			<div class="canvas-box" data-testid="canvas-box">
				<CnGraphCanvas
					:nodes="canvasNodes"
					:edges="canvasEdges"
					:readOnly="canvasReadOnly"
					:showMiniMap="true"
					@nodesChange="canvasChanges.push($event)"
					@nodeRemove="onCanvasNodeRemove"
					@connect="canvasConnections.push($event)" />
			</div>
			<pre data-testid="canvas-connections">{{ JSON.stringify(canvasConnections) }}</pre>
		</template>

		<!--
			Flow editor (?flow=1). The whole CnFlowDetail, not just its canvas,
			because the two things it adds live on the EDITOR and not on the
			canvas: the per-step action menu, and the Ctrl+Z that has to stand
			down inside a text field. Both are keyboard/pointer behaviour against
			real DOM, so neither can be settled in jsdom.

			The spec stubs the OpenRegister calls with page.route().
		-->
		<template v-else-if="showFlow">
			<h2>Flow editor</h2>
			<div class="flow-editor">
				<div class="canvas-box" data-testid="flow-box">
					<CnFlowDetail id="new"
						app="openregister"
						:view="flowView"
						:floating="floatingFlow">
						<template v-if="flowList" #toolbar-start>
							<CnFlowViewSwitch v-model="flowView" />
						</template>
					</CnFlowDetail>
				</div>
				<!-- The palette half, in its `embedded` form: there is no
				     Nextcloud app layout here to hold an NcAppSidebar. It is
				     mounted because one journey needs BOTH halves — clicking a
				     palette step on a published flow, and finding the refusal
				     on the canvas rather than in this panel. -->
				<div class="flow-sidebar-box" data-testid="flow-sidebar-box">
					<CnFlowSidebar embedded />
				</div>
			</div>
			<input data-testid="outside-input" aria-label="Outside text">
		</template>

		<!--
			The run sidebar, in its REAL host (?runsidebar=1).

			`?flow=1` above mounts CnFlowSidebar `embedded`, which is the
			fallback for a dialog: it renders plain blocks under a strip of its
			own. The run's tabs are the sidebar's own tabs now, registered with
			NcAppSidebarTabs, and that registration only happens under a real
			NcAppSidebar. Asserting it in the embedded host would prove the
			fallback and nothing else, so this scenario mounts the sidebar the
			way a Nextcloud app layout does.
		-->
		<template v-else-if="showRunSidebar">
			<h2>Flow run sidebar</h2>
			<div data-testid="run-sidebar-box">
				<CnFlowSidebar />
			</div>
		</template>

		<!-- Cron builder (?cron=1). A schedule is the kind of value where the
		     three views have to agree: picking a preset must rewrite the
		     expression, and typing an expression must re-select the preset it
		     matches. Only a browser settles that. -->
		<template v-else-if="showCron">
			<h2>Cron field</h2>
			<div data-testid="cron-box">
				<CnCronField v-model="cronValue" label="Runs" />
			</div>
			<pre data-testid="cron-value">{{ cronValue }}</pre>
		</template>

		<!--
			Tabs widget chrome (?tabswidget=1).

			The strip has to BE the card's top edge, with no title row above it
			and no gap between the open tab and its panel. Both are geometry, so
			jsdom cannot judge them: it computes no layout, and every rect it
			reports is 0. A real browser is the only place the join between tab
			and panel can be measured.
		-->
		<!--
			Run deep link (?runlink=1). THE WHOLE CHAIN, in one page: the runs
			widget, a real vue-router, and the flow page the click lands on.

			This is the only scenario with a router, and it is installed for this
			flag alone (see main.js) so no other spec's environment changes. It has
			to be real: the claim under test is that clicking a run NAVIGATES with
			the run in the query and the destination opens that run. A stubbed
			$router would let the assertion pass on a push that never routed.
		-->
		<template v-else-if="showRunLink">
			<h2>Run deep link</h2>
			<div class="runlink-widget" data-testid="runlink-widget">
				<CnFlowRunsWidget :content="runLinkContent" widgetId="runs" />
			</div>
			<div class="runlink-page" data-testid="runlink-page">
				<RouterView />
			</div>
		</template>

		<!--
			The stages widget and the status badge tile on a case detail surface
			(?stageswidget=1, ?statbadge=1). See StagesHarness.vue.
		-->
		<!-- The sections widget (?sectionswidget=1 / =cards). See SectionsHarness.vue. -->
		<template v-else-if="showSections">
			<h2>Sections widget</h2>
			<SectionsHarness />
		</template>

		<!-- The facts widget as a side card (?factswidget=1). See FactsHarness.vue. -->
		<template v-else-if="showFacts">
			<h2>Facts widget</h2>
			<FactsHarness />
		</template>

		<!-- Progress cells (?progresscell=1). See ProgressCellHarness.vue. -->
		<template v-else-if="showProgressCell">
			<h2>Progress cells</h2>
			<ProgressCellHarness />
		</template>

		<!-- The Mijn werk dashboard pieces (?l4=<name>): a file in l4/ per scenario. See L4Harness.vue. -->
		<template v-else-if="showL4">
			<L4Harness />
		</template>

		<!-- The board-gap pieces (?l6=<name>): a file in l6/ per scenario. See L6Harness.vue. -->
		<template v-else-if="showL6">
			<L6Harness />
		</template>

		<!-- A start-here attention card naming one record (?starthere=1). See StartHereHarness.vue. -->
		<template v-else-if="showStartHere">
			<h2>Start here</h2>
			<StartHereHarness />
		</template>

		<!-- Page controls: a bar with chips, a switch and a select, and a list that listens (?pagecontrols=1). -->
		<template v-else-if="showPageControls">
			<h2>Page controls</h2>
			<PageControlsHarness />
		</template>

		<!-- Page lenses: workspace-filter chips (?lenses=1). See PageLensesHarness.vue. -->
		<template v-else-if="showPageLenses">
			<h2>Page lenses</h2>
			<PageLensesHarness />
		</template>

		<!-- The device-frames widget (?deviceframes=1). See DeviceFramesHarness.vue. -->
		<template v-else-if="showDeviceFrames">
			<DeviceFramesHarness />
		</template>
		<!-- The workspace-filter start card (?startcard=1). See StartCardHarness.vue. -->
		<template v-else-if="showStartCard">
			<h2>Start card</h2>
			<StartCardHarness />
		</template>

		<!-- Library lane L7 pieces (?l7=<name>): a file in l7/ per scenario. See L7Harness.vue. -->
		<template v-else-if="showL7">
			<L7Harness />
		</template>

		<!-- Library lane L8 pieces, the decidiq gaps (?l8=<name>): a file in l8/ per scenario. See L8Harness.vue. -->
		<template v-else-if="showL8">
			<L8Harness />
		</template>

		<!-- The settings widgets (?settingswidgets=<name>). See SettingsWidgetsHarness.vue. -->
		<template v-else-if="showSettingsWidgets">
			<h2>Settings widgets</h2>
			<SettingsWidgetsHarness />
		</template>

		<!-- The field-list widget (?fieldlist=1). See FieldListHarness.vue. -->
		<template v-else-if="showFieldList">
			<h2>Field list</h2>
			<FieldListHarness />
		</template>

		<template v-else-if="showStages">
			<h2>Stages widget</h2>
			<StagesHarness />
		</template>

		<!--
			Table cells in a real browser (?celllabels=1). See CellLabelsHarness.vue.
		-->
		<template v-else-if="showCellLabels">
			<CellLabelsHarness />
		</template>

		<!--
			Help text under form fields (?fieldhint=1). See FieldHintHarness.vue.
		-->
		<!-- Long multiselect chips (?msellong=1): a CnFormDialog in edit mode whose
		     multiselect already holds three long labels, as dossiq's Edit case
		     'Sbi activiteiten'. See e2e/form-dialog-multiselect-chips.e2e.js. -->
		<template v-else-if="showMselLong">
			<h2>Form dialog — long multiselect chips</h2>
			<CnFormDialog
				:fields="mselLongFields"
				:item="mselLongItem"
				size="large"
				:columns="2"
				@confirm="() => {}"
				@close="() => {}" />
		</template>

		<template v-else-if="showFieldHint">
			<FieldHintHarness />
		</template>

		<!-- Form device fields (?devicefields=1). See DeviceFieldsHarness.vue. -->
		<template v-else-if="showDeviceFields">
			<DeviceFieldsHarness />
		</template>

		<!--
			The files tab on an OpenRegister object (?filestabor=1). See FilesTabOrHarness.vue.
		-->
		<template v-else-if="showFilesTabOr">
			<FilesTabOrHarness />
		</template>

		<!-- The case sidebar's tab strip (?sidebartabs=1). See SidebarTabsHarness.vue. -->
		<template v-else-if="showSidebarTabs">
			<SidebarTabsHarness />
		</template>

		<!--
			Zuiddrecht pixel gaps, round 2 (?pixgaps2=nav|crumbs). See
			PixelGapsHarness.vue.
		-->
		<!-- The accounts table with an avatar name column (?ptaccounts=1). See PtAccountsHarness.vue. -->
		<template v-else-if="showPtAccounts">
			<PtAccountsHarness />
		</template>

		<!-- A dashboard with a record-list card (?ptlistcard=1). See PtDashboardHarness.vue. -->
		<template v-else-if="showPtDashboard">
			<PtDashboardHarness />
		</template>

		<!-- screens-relation-pages (?relation=person). See RelationPagesHarness.vue. -->
		<template v-else-if="showRelationPages">
			<RelationPagesHarness />
		</template>

		<!-- screens-detail-page-parity (?screensdetail=tabs). See ScreensDetailHarness.vue. -->
		<template v-else-if="showScreensDetail">
			<ScreensDetailHarness />
		</template>

		<template v-else-if="showPixelGaps2">
			<PixelGapsHarness />
		</template>

		<!-- CnCodeFrame on a read-only record (?codeframe=<fixture>). See CodeFrameHarness.vue. -->
		<template v-else-if="showCodeFrame">
			<CodeFrameHarness />
		</template>
		<!-- A narrow object-table tile (?narrowtable=1). See NarrowTableHarness.vue. -->
		<template v-else-if="showNarrowTable">
			<NarrowTableHarness />
		</template>

		<!--
			Zuiddrecht pixel gaps, round 3 (?pixgaps3=greeting|bar|header|kicker|nav).
			See PixelGaps3Harness.vue.
		-->
		<template v-else-if="showPixelGaps3">
			<PixelGaps3Harness />
		</template>

		<!-- The navigation against board AppZijbalk (?screensnav=1). See ScreensNavHarness.vue; main.js gives it a router. -->
		<template v-else-if="showScreensNav">
			<ScreensNavHarness />
		</template>

		<!--
			screens-dashboard-parity and screens-kanban-parity
			(?screens=segmented|kpi|tile|header|board). See ScreensParityHarness.vue.
		-->
		<template v-else-if="showScreensParity">
			<ScreensParityHarness />
		</template>

		<!-- OpenAPI reference over a fixture (?apiref=1). See ApiReferenceHarness.vue. -->
		<template v-else-if="showApiRef">
			<ApiReferenceHarness />
		</template>

		<!-- Map on an image layer (?mapimage=1). See MapImageHarness.vue. -->
		<template v-else-if="showMapImage">
			<MapImageHarness />
		</template>

		<!-- Paste to fill on a form page (?smartpaste=1). See SmartPasteHarness.vue. -->
		<template v-else-if="showSmartPaste">
			<SmartPasteHarness />
		</template>

		<!-- The AI companion on a page it does not own (?aiwindow=1). See AiWindowHarness.vue. -->
		<template v-else-if="showAiWindow">
			<AiWindowHarness />
		</template>

		<!-- CnBrandBar in a Nextcloud-like header (?brandbar=1). See BrandBarHarness.vue. -->
		<template v-else-if="showBrandBar">
			<BrandBarHarness />
		</template>

		<!-- Files card without the Viewer (?filepreview=1). See FilePreviewHarness.vue. -->
		<template v-else-if="showFilePreview">
			<FilePreviewHarness />
		</template>

		<!-- Choices from a concept scheme (?conceptopts=1). See ConceptOptionsHarness.vue. -->
		<template v-else-if="showConceptOptions">
			<ConceptOptionsHarness />
		</template>

		<!-- A case detail page's Flow runs widget (?flowrunssubject=1). See FlowRunsSubjectHarness.vue. -->
		<template v-else-if="showFlowRunsSubject">
			<FlowRunsSubjectHarness />
		</template>
		<!-- Restore a record from its History tab (?auditrestore=1). See AuditRestoreHarness.vue. -->
		<template v-else-if="showAuditRestore">
			<AuditRestoreHarness />
		</template>

		<!-- Board tabs that fit the width (?tabsfit=board). See TabsFitHarness.vue. -->
		<template v-else-if="showTabsFit">
			<TabsFitHarness />
		</template>

		<!-- Tabs widget in the board look (?tabswidget=board). See TabsBoardHarness.vue. -->
		<template v-else-if="showTabsBoard">
			<TabsBoardHarness />
		</template>

		<!-- screens-index-list/card/chrome-parity (?screensindex=table|cards). See ScreensIndexHarness.vue. -->
		<template v-else-if="showScreensIndex">
			<ScreensIndexHarness />
		</template>

		<!-- screens-form/dialog/wizard-parity (?screensform=form|steps|dialog|wizard). See ScreensFormHarness.vue. -->
		<template v-else-if="showScreensForm">
			<ScreensFormHarness />
		</template>

		<!-- screens-chrome-parity, the navigation inset and the headers (?screenschrome=index|detail|dashboard|settings). See ScreensChromeHarness.vue. -->
		<template v-else-if="showScreensChrome">
			<ScreensChromeHarness />
		</template>

		<template v-else-if="showTabsWidget">
			<h2>Tabs widget</h2>
			<div class="tw-box" data-testid="tw-widget">
				<CnTabsWidget :content="twContent" :availableWidgets="twWidgets" />
			</div>
		</template>

		<!--
			A `data` widget inside a tab panel (?baredata=1).

			THE WHOLE CHAIN, unstubbed: CnTabsWidget resolves the tab, hands the
			child to CnDetailWidgetHost with `chrome="bare"`, and that mounts the
			real CnObjectDataWidget. The reported defect lived in the seam between
			those three, so a harness that mounted only the last one would not
			have shown it.

			WHY A BROWSER. Two of the three claims are geometry. "No card inside a
			card" is a measured border, and "no empty header band" is a measured
			HEIGHT — the band that shipped was 59px tall and held nothing but a
			divider rule, which is visible to a reader and invisible to a DOM
			assertion, because an element with no text still occupies the row.
			jsdom reports 0 for every rect, so the jest suite passes with the band
			fully present.

			The third claim is behavioural and belongs here for a different
			reason: the header was hidden in the first place to remove a doubled
			title, and that took the Save button down with it, because it renders
			INSIDE the header. So the test has to start a real inline edit and
			confirm Save is on screen and clickable. `store` is left null: a click
			on Save would have nowhere to write, and nothing here asserts that it
			does — only that the control a user needs is reachable.
		-->
		<template v-else-if="showBareData">
			<h2>Data widget in a tab panel</h2>
			<div class="tw-box" data-testid="bd-widget">
				<CnTabsWidget
					:content="bdContent"
					:availableWidgets="bdWidgets"
					objectId="case-1"
					:objectData="bdObject"
					objectType="case"
					:schemaObject="bdSchema"
					register="dossiq"
					schema="case" />
			</div>
		</template>

		<!--
			Data table header affordances (?dtheader=1): a sort chevron on every
			sortable header and a filter button on every filterable one. Colour
			and position are layout facts, so they are measured in a browser.
		-->
		<template v-else-if="showDtHeader">
			<h2>Data table header</h2>
			<div class="dt-header-box" data-testid="dt-header">
				<CnDataTable
					:rows="dtHeaderRows"
					:columns="dtHeaderColumns"
					:schema="dtHeaderSchema"
					sortKey="due"
					sortOrder="desc"
					:filterable="true"
					:activeFilters="{ status: ['open'] }" />
			</div>
		</template>

		<template v-else-if="showDtScroll">
			<h2>Data table — horizontal scroll</h2>
			<div class="dt-narrow" data-testid="dt-overflowing">
				<CnDataTable
					:rows="dtRows"
					:columns="dtWideColumns"
					title="Courses"
					:stackOnNarrow="false"
					borderless />
			</div>
			<h3>Not overflowing</h3>
			<div class="dt-narrow" data-testid="dt-fitting">
				<CnDataTable
					:rows="dtRows"
					:columns="dtNarrowColumns"
					:stackOnNarrow="false"
					borderless />
			</div>
			<h3>First column pinned</h3>
			<div class="dt-narrow" data-testid="dt-pinned">
				<CnDataTable
					:rows="dtRows"
					:columns="dtWideColumns"
					:pinnedCount="1"
					:stackOnNarrow="false"
					borderless />
			</div>
		</template>

		<!--
			CnDataTable cards in a narrow box (?dtcards=1, layout-phone-width
			task 2). A 360px box and a 480px split pane draw cards; an 800px box
			keeps the table; stackOnNarrow false keeps it in a narrow box too.
		-->
		<template v-else-if="showDtCards">
			<h2>Data table cards</h2>
			<div style="width: 360px" data-testid="dt-cards-360">
				<CnDataTable
					:rows="dtRows"
					:columns="dtWideColumns"
					selectable
					rowClickToView>
					<template #row-actions>
						<button type="button">
							Open
						</button>
					</template>
				</CnDataTable>
			</div>
			<div style="width: 480px" data-testid="dt-cards-480">
				<CnDataTable :rows="dtRows" :columns="dtWideColumns" />
			</div>
			<div style="width: 800px" data-testid="dt-cards-800">
				<CnDataTable :rows="dtRows" :columns="dtNarrowColumns" />
			</div>
			<div style="width: 360px" data-testid="dt-cards-off">
				<CnDataTable :rows="dtRows" :columns="dtWideColumns" :stackOnNarrow="false" />
			</div>
		</template>

		<!--
			Date-range chip harness (?chip=1). A real CnDashboardPage with the
			range feature on and one custom widget opting into the chip, so the
			popover's From/To inputs are the real NcActionInput date pickers.
			The bug they cover was a TYPE mismatch — a string handed to a
			Date-typed picker model renders EMPTY — which is invisible to jsdom
			because the stub never runs the picker's own formatter.
		-->
		<template v-else-if="showDateChip">
			<h2>Dashboard date chip</h2>
			<CnDashboardPage
				:widgets="chipWidgets"
				:layout="chipLayout"
				:dateRange="chipDateRange"
				title="Chip harness">
				<template #widget-chip-widget>
					<p data-testid="chip-widget-body">
						widget body
					</p>
				</template>
			</CnDashboardPage>
		</template>

		<!-- Walkthrough harness (gated behind ?wt=1 so its full-screen overlay
		     doesn't block the icon/markdown sections). -->
		<template v-else-if="showWalkthrough">
			<h2>Walkthrough</h2>
			<CnWalkthrough appId="harness" :manifest="wtManifest" seenVersion="" />
		</template>

		<!--
			CnEditDataModal schema deletion (gated behind ?sd=1). The OpenRegister
			calls are stubbed by the spec via page.route(), so the real dialog runs
			against real HTTP responses — including the 409 that offers the cascade.
		-->
		<template v-else-if="showSchemaDelete">
			<h2>Manage data — schema deletion</h2>
			<CnEditDataModal :manifest="sdManifest" @close="() => {}" />
		</template>

		<!--
			CnSchemaFormDialog enum-add (gated behind ?spa=1). Mounts the real schema
			editor with one string property so the e2e can open that property's actions
			menu and click the "Add enum value" ARROW — the affordance that was dead
			when the input listened only for keydown.enter.
		-->
		<template v-else-if="showSchemaForm">
			<h2>Schema editor — add enum value</h2>
			<CnSchemaFormDialog
				:item="spaSchema"
				dialogTitle="New schema"
				:availableRegisters="[]"
				:availableSchemas="[]"
				:showDelete="false"
				@confirm="() => {}"
				@close="() => {}" />
		</template>

		<!--
			NcSelect inside a dialog (gated behind ?selz=1).

			`NcSelect.appendToBody` defaults to TRUE, so vue-select teleports its
			menu to <body>. @nextcloud/vue gives that menu
			`--vs-dropdown-z-index: 9999`, while this library raises every dialog
			mask to 10005 — so the dialog paints over its own dropdown.

			Plain NcDialog + plain NcSelect with no library component in between,
			so the spec measures the stacking contract itself rather than some
			wrapper's behaviour.
		-->
		<template v-else-if="showSelectZ">
			<h2>NcSelect inside a dialog</h2>
			<NcDialog name="Select in dialog" :open="true">
				<div style="min-height: 220px;">
					<NcSelect v-model="selZValue"
						inputLabel="Pick a fruit"
						:options="selZOptions" />
				</div>
			</NcDialog>
			<pre data-testid="selz-value">{{ selZValue === null ? 'null' : selZValue }}</pre>
		</template>

		<!--
			CnSchemaFormDialog schema-reference dropdown (gated behind ?sref=1).
			available-schemas are shaped like Buildiq passes them — keyed by
			title/slug with NO `label` — so the e2e reproduces the "undefined" options
			bug, and a ready-made array-of-object property renders the select at once.
		-->
		<template v-else-if="showSchemaRef">
			<h2>Schema editor — schema reference</h2>
			<CnSchemaFormDialog
				:item="srefSchema"
				dialogTitle="New schema"
				:availableRegisters="srefRegisters"
				:availableSchemas="srefSchemas"
				:showDelete="false"
				@confirm="() => {}"
				@close="() => {}" />
		</template>

		<!--
			CnNavCardGrid keyboard activation (gated behind ?navcards=1).
			A real browser is the only honest measurement here: the component
			renders native <a>/<router-link> cards with NO custom keydown
			handler, relying entirely on the browser's native "Enter activates
			a focused link" behaviour — which jsdom does not implement. The
			"start" button before the grid gives the spec a known Tab origin so
			it can prove real Tab order reaches the card, not just that the
			element is present in the DOM.
		-->
		<template v-else-if="showNavCards">
			<h2>Nav card grid — keyboard activation</h2>
			<button type="button" data-testid="navcards-start">
				Start
			</button>
			<CnNavCardGrid title="Explore" :entries="navCardEntries" />
		</template>

		<!--
			CnLinkCardsPage under a hostile theme (gated behind ?linkcards=1).
			The spec injects the rule a Nextcloud theme ships
			(`a { text-decoration: underline !important }`) and reads the
			COMPUTED style, which jsdom cannot give: it applies no scoped SFC
			styles and resolves no cascade between two `!important` rules.
		-->
		<template v-else-if="showLinkCards">
			<CnLinkCardsPage
				title="Modules and more"
				description="Every page that is not in the daily menu."
				:categories="{ sales: 'Sales' }"
				:cards="linkCards" />
		</template>

		<!--
			CnInteractionFormWidget rendered at a FIXED width (gated behind
			?ifw=1) so a Playwright screenshot of it is a stable pixel
			reference. This exists to prove the CnFormWidgetBase extraction
			(nextcloud-vue widget-review item 11) changed nothing a user can
			see: the same spec screenshots the same box before and after the
			refactor and the two PNGs are compared byte-for-byte.
		-->
		<template v-else-if="showInteractionForm">
			<div class="ifw-frame" data-testid="ifw-frame">
				<CnInteractionFormWidget :content="ifwContent" />
			</div>
		</template>

		<!--
			CnTasksWidget + the tasks entity source index (gated behind
			?tasksWidget=1 / ?tasksIndex=1). Offline: the spec intercepts
			/apps/openregister/api/flow-tasks with page.route, so the rows,
			the total and the claim refusal are deterministic
			(cn-tasks-entity-source).
		-->
		<template v-else-if="showTasksWidget">
			<h2>Tasks widget</h2>
			<div class="tasks-frame" data-testid="tasks-widget-frame">
				<CnTasksWidget :content="tasksWidgetContent" />
			</div>
		</template>
		<template v-else-if="showTasksIndex">
			<CnIndexPage
				entitySource="tasks"
				title="Tasks"
				:showRefresh="false" />
		</template>

		<!-- CnFormDialog schema-driven widget:'icon' (gated behind ?fd=1). -->
		<!--
			Array-mode dynamic properties (?arr=1).

			A real CnActionButtons open-form action whose schema declares
			`x-openregister-extends-form` in ARRAY mode. The point of the spec is
			what reaches the SAVED PAYLOAD: the answers must be folded onto the
			parent object, in the same write, not posted as separate child rows.

			jsdom cannot judge that. The fold happens between the dialog's
			confirm and the store's POST, so the only honest assertion is on the
			request body the browser actually sends, which the spec reads with
			page.route.
		-->
		<template v-else-if="showArrayMode">
			<h2>Dynamic properties — array mode</h2>
			<CnActionButtons :actions="arrActions" data-testid="arr-actions" />
		</template>

		<!--
			Two-column form dialog opened from an INDEX PAGE (?twocol=1).

			`columns: 2` is a CSS grid, so what it is worth depends entirely on
			where the boxes actually land — and jsdom reports zero for every
			one of them. The unit lane can prove the props crossed the
			boundary and nothing more; whether two fields end up side by side,
			whether a textarea still spans both, and whether the layout folds
			back to one column on a narrow screen are all questions only a real
			browser answers.

			The page is here rather than a bare CnFormDialog because the index
			page's Add button is the path that had no way to ask for any of
			this before.
		-->
		<!--
			Proxied Nextcloud widgets (?ncproxy=1).

			Two proxies side by side, and the spec answers the OCS widget-items
			call with the two shapes a real instance gives: the Tasks app's
			widget implements only IWidget, so the response has NO key for it;
			the Mail app's widget with an empty inbox comes back as its own key
			holding an empty list. They look identical to a component that only
			counts items, and they mean opposite things.
		-->
		<template v-else-if="showNcProxy">
			<h2>Proxied Nextcloud widgets</h2>
			<div class="ncproxy-box" data-testid="ncproxy-tasks">
				<CnNcWidgetWidget :content="{ widgetId: 'tasks', displayMode: 'vertical' }" />
			</div>
			<div class="ncproxy-box" data-testid="ncproxy-mail">
				<CnNcWidgetWidget :content="{ widgetId: 'mail', displayMode: 'vertical' }" />
			</div>
		</template>

		<template v-else-if="showTwoColumn">
			<h2>Index page — two-column Add form</h2>
			<CnIndexPage
				title="Case types"
				:schema="twoColSchema"
				:objects="[]"
				:loading="false"
				:showRefresh="false"
				formSize="large"
				:formColumns="2" />
		</template>

		<template v-else-if="showFormDialog">
			<h2>Form dialog — schema-driven icon field</h2>
			<CnFormDialog
				:fields="fdFields"
				:item="null"
				@confirm="fdResult = $event"
				@close="() => {}" />
			<pre data-testid="fd-result">{{ fdResult ? JSON.stringify(fdResult) : 'none' }}</pre>
		</template>

		<!-- CnFormPage steps + conditional field + validation (manifest-form-logic,
		     gated behind ?fl=1). submitHandler (not submitEndpoint) echoes the
		     dispatched payload into #fl-result — mirrors the ?fd=1 harness's
		     local-capture pattern (no real backend in the Vite harness). -->
		<template v-else-if="showFormLogic">
			<h2>Form logic — wizard + conditional field + validation</h2>
			<CnFormPage
				:fields="flFields"
				:steps="flSteps"
				submitHandler="echoSubmit"
				:customComponents="flCustomComponents"
				mode="public" />
			<pre data-testid="fl-result">{{ flResult ? JSON.stringify(flResult) : 'none' }}</pre>
		</template>

		<template v-else>
			<section data-testid="section-icon-enriched">
				<h2>Icon picker — enriched (multi-source)</h2>
				<CnIconPicker
					v-model="icon"
					v-model:placement="placement"
					searchable
					allowCustomSvg
					clearable
					:sources="sources"
					:catalogues="catalogues" />
				<pre data-testid="icon-value">{{ icon === null ? 'null' : icon }}</pre>
				<pre data-testid="icon-placement">{{ placement }}</pre>
			</section>

			<section data-testid="section-icon-legacy">
				<h2>Icon picker — legacy</h2>
				<CnIconPicker v-model="legacyIcon" />
				<pre data-testid="legacy-icon-value">{{ legacyIcon === null ? 'null' : legacyIcon }}</pre>
			</section>

			<!-- Mounted exactly as the widget config forms do: no icons, no
		     urlIconGroups, no provide. Whatever this offers is what a user gets in
		     a widget's Icon field. -->
			<section data-testid="section-icon-browser">
				<h2>Icon browser — defaults</h2>
				<CnIconBrowser v-model="browserIcon" inline clearable />
				<pre data-testid="browser-icon-value">{{ browserIcon === null ? 'null' : browserIcon }}</pre>
			</section>

			<section data-testid="section-md-wysiwyg">
				<h2>Markdown — WYSIWYG</h2>
				<CnMarkdownEditor v-model="wysiwyg" mode="wysiwyg" />
				<pre data-testid="wysiwyg-value">{{ wysiwyg }}</pre>
			</section>

			<section data-testid="section-md-default">
				<h2>Markdown — default</h2>
				<CnMarkdownEditor v-model="plain" />
				<pre data-testid="plain-value">{{ plain }}</pre>
			</section>
		</template>
	</div>
</template>

<script>
import { NcDialog, NcSelect } from '@nextcloud/vue'
import CnActionButtons from '../../src/components/CnActionButtons/CnActionButtons.vue'
import CnCronField from '../../src/components/CnCronField/CnCronField.vue'
import CnDashboardPage from '../../src/components/CnDashboardPage/CnDashboardPage.vue'
import CnDataTable from '../../src/components/CnDataTable/CnDataTable.vue'
import CnFlowDetail from '../../src/components/CnFlowDetail/CnFlowDetail.vue'
import CnFlowSidebar from '../../src/components/CnFlowDetail/CnFlowSidebar.vue'
import CnFlowViewSwitch from '../../src/components/CnFlowDetail/CnFlowViewSwitch.vue'
import CnFlowRunsWidget from '../../src/components/CnFlowRunsWidget/CnFlowRunsWidget.vue'
import CnFormDialog from '../../src/components/CnFormDialog/CnFormDialog.vue'
import CnFormPage from '../../src/components/CnFormPage/CnFormPage.vue'
import CnGraphCanvas from '../../src/components/CnGraphCanvas/CnGraphCanvas.vue'
import CnIconBrowser from '../../src/components/CnIconBrowser/CnIconBrowser.vue'
import CnIconPicker from '../../src/components/CnIconPicker/CnIconPicker.vue'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'
import CnInteractionFormWidget from '../../src/components/CnInteractionFormWidget/CnInteractionFormWidget.vue'
import CnLinkCardsPage from '../../src/components/CnLinkCardsPage/CnLinkCardsPage.vue'
import CnMarkdownEditor from '../../src/components/CnMarkdownEditor/CnMarkdownEditor.vue'
import CnNavCardGrid from '../../src/components/CnNavCardGrid/CnNavCardGrid.vue'
import CnNcWidgetWidget from '../../src/components/CnNcWidgetWidget/CnNcWidgetWidget.vue'
import CnSchemaFormDialog from '../../src/components/CnSchemaFormDialog/CnSchemaFormDialog.vue'
import CnTabsWidget from '../../src/components/CnTabsWidget/CnTabsWidget.vue'
import CnTasksWidget from '../../src/components/CnTasksWidget/CnTasksWidget.vue'
import CnWalkthrough from '../../src/components/CnWalkthrough/CnWalkthrough.vue'
import CnEditDataModal from '../../src/dialogs/CnEditDataModal.vue'
import AiWindowHarness from './AiWindowHarness.vue'
import ApiReferenceHarness from './ApiReferenceHarness.vue'
import AuditRestoreHarness from './AuditRestoreHarness.vue'
import BrandBarHarness from './BrandBarHarness.vue'
import CellLabelsHarness from './CellLabelsHarness.vue'
import CodeFrameHarness from './CodeFrameHarness.vue'
import ConceptOptionsHarness from './ConceptOptionsHarness.vue'
import DeviceFieldsHarness from './DeviceFieldsHarness.vue'
import DeviceFramesHarness from './DeviceFramesHarness.vue'
import FactsHarness from './FactsHarness.vue'
import FieldHintHarness from './FieldHintHarness.vue'
import FieldListHarness from './FieldListHarness.vue'
import FilePreviewHarness from './FilePreviewHarness.vue'
import FilesTabOrHarness from './FilesTabOrHarness.vue'
import FlowRunsSubjectHarness from './FlowRunsSubjectHarness.vue'
import L4Harness from './L4Harness.vue'
import L6Harness from './L6Harness.vue'
import L7Harness from './L7Harness.vue'
import L8Harness from './L8Harness.vue'
import MapImageHarness from './MapImageHarness.vue'
import NarrowTableHarness from './NarrowTableHarness.vue'
import PageControlsHarness from './PageControlsHarness.vue'
import PageLensesHarness from './PageLensesHarness.vue'
import PixelGaps3Harness from './PixelGaps3Harness.vue'
import PixelGapsHarness from './PixelGapsHarness.vue'
import ProgressCellHarness from './ProgressCellHarness.vue'
import PtAccountsHarness from './PtAccountsHarness.vue'
import PtDashboardHarness from './PtDashboardHarness.vue'
import RelationPagesHarness from './RelationPagesHarness.vue'
import ScreensChromeHarness from './ScreensChromeHarness.vue'
import ScreensDetailHarness from './ScreensDetailHarness.vue'
import ScreensFormHarness from './ScreensFormHarness.vue'
import ScreensIndexHarness from './ScreensIndexHarness.vue'
import ScreensNavHarness from './ScreensNavHarness.vue'
import ScreensParityHarness from './ScreensParityHarness.vue'
import SectionsHarness from './SectionsHarness.vue'
import SettingsWidgetsHarness from './SettingsWidgetsHarness.vue'
import SidebarTabsHarness from './SidebarTabsHarness.vue'
import SmartPasteHarness from './SmartPasteHarness.vue'
import StagesHarness from './StagesHarness.vue'
import StartCardHarness from './StartCardHarness.vue'
import StartHereHarness from './StartHereHarness.vue'
import TabsBoardHarness from './TabsBoardHarness.vue'
import TabsFitHarness from './TabsFitHarness.vue'
import { fromFontAwesome, fromOpenGemeenten } from '../../src/components/CnIconPicker/iconCatalogues.js'
import { useFlowStore } from '../../src/composables/useFlowStore.js'
import { installModalStack } from '../../src/utils/modalStack.js'

const wtStep = (id, title, body) => ({ id, sinceVersion: '1.0.0', placement: 'center', title, body, target: { kind: 'page', ref: 'harness' }, advanceOn: { type: 'manual' } })

// Small hand-built sample packs so the FontAwesome / OpenGemeenten source tabs
// render without shipping the real (heavy, separately-licensed) icon packs.
// icon dims (24×24) match the 24-unit sample paths so they render at the right scale.
const faSample = fromFontAwesome({
	fas: {
		faHouse: { iconName: 'house', icon: [24, 24, [], 'f015', 'M2 12 12 3l10 9h-3v8h-4v-6H9v6H5v-8Z'] },
		faStar: { iconName: 'star', icon: [24, 24, [], 'f005', 'm12 2 3 7 7 .5-5 5 1.5 7-6.5-4-6.5 4 1.5-7-5-5 7-.5Z'] },
		faUser: { iconName: 'user', icon: [24, 24, [], 'f007', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9a8 8 0 0 1 16 0Z'] },
	},
})
const ogSample = fromOpenGemeenten([
	{ name: 'paspoort', label: 'Paspoort', path: 'M6 2h12v20H6Z' },
	{ name: 'afval', label: 'Afval', path: 'M9 3h6l1 2h4v2H4V5h4Z' },
])

export default {
	name: 'App',
	components: { CodeFrameHarness, CnCronField, CnFlowDetail, CnFlowSidebar, CnFlowViewSwitch, CnGraphCanvas, CnIconPicker, CnIconBrowser, CnMarkdownEditor, CnWalkthrough, CnFormDialog, CnFormPage, CnEditDataModal, CnSchemaFormDialog, CnDataTable, CnTabsWidget, CnActionButtons, CnDashboardPage, CnNavCardGrid, CnLinkCardsPage, CnInteractionFormWidget, CnTasksWidget, CnFlowRunsWidget, CnIndexPage, CnNcWidgetWidget, ApiReferenceHarness, CellLabelsHarness, DeviceFieldsHarness, FactsHarness, FieldHintHarness, FilesTabOrHarness, SidebarTabsHarness, NarrowTableHarness, PixelGaps3Harness, PixelGapsHarness, PtAccountsHarness, PtDashboardHarness, RelationPagesHarness, ScreensChromeHarness, ScreensDetailHarness, ScreensFormHarness, ScreensIndexHarness, ScreensNavHarness, PageControlsHarness, PageLensesHarness, ScreensParityHarness, SectionsHarness, StagesHarness, StartCardHarness, DeviceFramesHarness, StartHereHarness, TabsBoardHarness, TabsFitHarness, NcDialog, NcSelect, ProgressCellHarness, FieldListHarness, SettingsWidgetsHarness, L4Harness, L6Harness, L7Harness, L8Harness, MapImageHarness, SmartPasteHarness, FilePreviewHarness, AiWindowHarness, BrandBarHarness, ConceptOptionsHarness, AuditRestoreHarness, FlowRunsSubjectHarness },
	data() {
		return {
			// Dashboard layout harness (?dash=1) — see the template comment.
			showDashboard: (typeof window !== 'undefined' && window.location.search.includes('dash')),
			// Date-range chip harness (?chip=1) — see the template comment.
			showDateChip: (typeof window !== 'undefined' && window.location.search.includes('chip')),
			// Vue Flow canvas harness (?canvas=1) — see the template comment.
			showCanvas: (typeof window !== 'undefined' && window.location.search.includes('canvas')),
			canvasReadOnly: (typeof window !== 'undefined' && window.location.search.includes('readonly')),
			// A ROUTING node with three exits, because the multi-exit keyboard
			// path is the one that would silently regress.
			canvasNodes: [
				{ id: 'a', type: 'default', position: { x: 40, y: 40 }, data: { label: 'Start' } },
				{
					id: 'b',
					type: 'default',
					position: { x: 260, y: 160 },
					data: { label: 'Route', ports: [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }, { id: 'else', label: 'Else' }] },
				},
				{ id: 'c', type: 'default', position: { x: 40, y: 300 }, data: { label: 'End' } },
			],

			// `markerEnd` and `type` are what `useFlowStore.canvasEdges` actually
			// emits for every line. Without them the harness drew a bare
			// default-bezier edge, so the e2e lane could not see an arrowhead
			// regression at all — the direction of flow is the one thing an
			// edge exists to communicate, and it was untested here.
			canvasEdges: [{ id: 'e1', source: 'a', target: 'b', type: 'default', markerEnd: { type: 'arrowclosed', width: 22, height: 22 }, data: { lineType: 'smoothstep' } }],
			canvasChanges: [],
			canvasConnections: [],
			// CnDataTable horizontal-scroll harness (?dtscroll=1).
			showFlow: (typeof window !== 'undefined' && window.location.search.includes('flow=1')),
			floatingFlow: (typeof window !== 'undefined' && window.location.search.includes('floating=1')),
			flowList: (typeof window !== 'undefined' && window.location.search.includes('view=list')),
			flowView: (typeof window !== 'undefined' && window.location.search.includes('view=list')) ? 'list' : 'canvas',
			showRunSidebar: (typeof window !== 'undefined' && window.location.search.includes('runsidebar')),
			showCron: (typeof window !== 'undefined' && window.location.search.includes('cron=1')),
			cronValue: '0 9 * * 1',
			showDtHeader: (typeof window !== 'undefined' && window.location.search.includes('dtheader')),
			dtHeaderSchema: {
				properties: {
					title: { type: 'string', title: 'Case' },
					status: { type: 'string', enum: ['open', 'closed'] },
					due: { type: 'string', format: 'date' },
				},
			},

			dtHeaderColumns: [
				{ key: 'title', label: 'Case' },
				{ key: 'status', label: 'Status' },
				{ key: 'due', label: 'Statutory term' },
				{ key: 'note', label: 'Note', sortable: false, filterable: false },
			],

			dtHeaderRows: [
				{ id: 'a', title: 'Lindelaan', status: 'open', due: '2026-10-20', note: 'x' },
				{ id: 'b', title: 'Parkeren', status: 'open', due: '2026-10-12', note: 'y' },
			],

			showDtScroll: (typeof window !== 'undefined' && window.location.search.includes('dtscroll')),
			showDtCards: (typeof window !== 'undefined' && window.location.search.includes('dtcards')),
			// Stages widget and status badge tile harness (?stageswidget=1 / ?statbadge=1).
			showSections: (typeof window !== 'undefined' && /[?&]sectionswidget=/.test(window.location.search)),
			showFacts: (typeof window !== 'undefined' && /[?&]factswidget=/.test(window.location.search)),
			showProgressCell: (typeof window !== 'undefined' && /[?&]progresscell=/.test(window.location.search)),
			showL7: (typeof window !== 'undefined' && /[?&]l7=/.test(window.location.search)),
			showL8: (typeof window !== 'undefined' && /[?&]l8=/.test(window.location.search)),
			showL4: (typeof window !== 'undefined' && /[?&]l4=/.test(window.location.search)),
			showL6: (typeof window !== 'undefined' && /[?&]l6=/.test(window.location.search)),
			showStartHere: (typeof window !== 'undefined' && /[?&]starthere=/.test(window.location.search)),
			showPageControls: (typeof window !== 'undefined' && /[?&]pagecontrols=/.test(window.location.search)),
			showPageLenses: (typeof window !== 'undefined' && /[?&]lenses=/.test(window.location.search)),
			showStartCard: (typeof window !== 'undefined' && /[?&]startcard=/.test(window.location.search)),
			showDeviceFrames: (typeof window !== 'undefined' && /[?&]deviceframes=/.test(window.location.search)),
			showSettingsWidgets: (typeof window !== 'undefined' && /[?&]settingswidgets=/.test(window.location.search)),
			showFieldList: (typeof window !== 'undefined' && /[?&]fieldlist=/.test(window.location.search)),
			showStages: (typeof window !== 'undefined' && /[?&](stageswidget|statbadge)=/.test(window.location.search)),
			// Table cells in a real browser (?celllabels=1).
			showCellLabels: (typeof window !== 'undefined' && /[?&]celllabels=/.test(window.location.search)),
			// Help text under form fields (?fieldhint=1).
			// Long multiselect chips (?msellong=1).
			showMselLong: (typeof window !== 'undefined' && /[?&]msellong=/.test(window.location.search)),
			mselLongFields: [
				{ key: 'title', type: 'string', widget: 'text', label: 'Title' },
				{
					key: 'sbiActiviteiten',
					type: 'array',
					widget: 'multiselect',
					label: 'Sbi activiteiten',
					items: {
						type: 'string',
						enum: [
							'10711 Brood- en banketbakkerijen',
							'47241 Winkels in brood en banketbakkerswerk',
							'47819 Markthandel in overige voedings- en genotmiddelen',
							'56101 Restaurants',
						],
					},
				},
			],

			mselLongItem: {
				id: 'msel-1',
				title: 'Bakkerij De Korenaar',
				sbiActiviteiten: [
					'10711 Brood- en banketbakkerijen',
					'47241 Winkels in brood en banketbakkerswerk',
					'47819 Markthandel in overige voedings- en genotmiddelen',
				],
			},

			showFieldHint: (typeof window !== 'undefined' && /[?&]fieldhint=/.test(window.location.search)),
			// Form device fields (?devicefields=1).
			showDeviceFields: (typeof window !== 'undefined' && /[?&]devicefields=/.test(window.location.search)),
			showFilesTabOr: (typeof window !== 'undefined' && /[?&]filestabor=/.test(window.location.search)),
			showSidebarTabs: (typeof window !== 'undefined' && /[?&]sidebartabs=/.test(window.location.search)),
			// Zuiddrecht pixel gaps, round 2 (?pixgaps2=nav|crumbs).
			showPixelGaps2: (typeof window !== 'undefined' && /[?&]pixgaps2=/.test(window.location.search)),
			// Zuiddrecht pixel gaps, round 3 (?pixgaps3=…).
			showNarrowTable: (typeof window !== 'undefined' && /[?&]narrowtable=/.test(window.location.search)),
			showCodeFrame: (typeof window !== 'undefined' && /[?&]codeframe=/.test(window.location.search)),
			showPixelGaps3: (typeof window !== 'undefined' && /[?&]pixgaps3=/.test(window.location.search)),
			// The navigation against board AppZijbalk (?screensnav=1).
			showScreensNav: (typeof window !== 'undefined' && /[?&]screensnav=/.test(window.location.search)),
			// screens-detail-page-parity (?screensdetail=tabs).
			showScreensDetail: (typeof window !== 'undefined' && /[?&]screensdetail=/.test(window.location.search)),
			showPtAccounts: (typeof window !== 'undefined' && /[?&]ptaccounts=/.test(window.location.search)),
			showPtDashboard: (typeof window !== 'undefined' && /[?&]ptlistcard=/.test(window.location.search)),
			showRelationPages: (typeof window !== 'undefined' && /[?&]relation=/.test(window.location.search)),
			// screens-dashboard-parity / screens-kanban-parity (?screens=…).
			showScreensParity: (typeof window !== 'undefined' && /[?&]screens=/.test(window.location.search)),
			showScreensIndex: (typeof window !== 'undefined' && /[?&]screensindex=/.test(window.location.search)),
			showScreensForm: (typeof window !== 'undefined' && /[?&]screensform=/.test(window.location.search)),
			showScreensChrome: (typeof window !== 'undefined' && /[?&]screenschrome=/.test(window.location.search)),
			// Tabs widget chrome harness (?tabswidget=1).
			showApiRef: (typeof window !== 'undefined' && window.location.search.includes('apiref=1')),
			showMapImage: (typeof window !== 'undefined' && window.location.search.includes('mapimage=1')),
			showSmartPaste: (typeof window !== 'undefined' && window.location.search.includes('smartpaste=1')),
			showFilePreview: (typeof window !== 'undefined' && window.location.search.includes('filepreview=1')),
			showBrandBar: (typeof window !== 'undefined' && window.location.search.includes('brandbar=1')),
			showAiWindow: (typeof window !== 'undefined' && window.location.search.includes('aiwindow=1')),
			showConceptOptions: (typeof window !== 'undefined' && window.location.search.includes('conceptopts=1')),
			showAuditRestore: (typeof window !== 'undefined' && window.location.search.includes('auditrestore=1')),
			showFlowRunsSubject: (typeof window !== 'undefined' && window.location.search.includes('flowrunssubject=1')),
			showTabsFit: (typeof window !== 'undefined' && window.location.search.includes('tabsfit=board')),
			showTabsBoard: (typeof window !== 'undefined' && window.location.search.includes('tabswidget=board')),
			showTabsWidget: (typeof window !== 'undefined' && window.location.search.includes('tabswidget')),
			showBareData: (typeof window !== 'undefined' && window.location.search.includes('baredata')),
			// Run deep link harness (?runlink=1).
			showRunLink: (typeof window !== 'undefined' && window.location.search.includes('runlink')),
			// `rowRoute` and no `runRoute`, which is what every app in the fleet
			// declares: none of them has a run detail page. Polling off so the
			// widget makes exactly the one read the spec stubs.
			runLinkContent: { rowRoute: 'FlowDetail', pollSeconds: 0, limit: 5 },
			twContent: {
				ariaLabel: 'Panels',
				tabs: [
					{ widgetId: 'tw-a', label: 'First' },
					{ widgetId: 'tw-b', label: 'Second' },
				],
			},

			twWidgets: [
				{ id: 'tw-a', type: 'custom', title: 'First' },
				{ id: 'tw-b', type: 'custom', title: 'Second' },
			],

			// A data widget in a tab panel (?baredata=1).
			//
			// TWO tabs, and the data widget is the SECOND one. The bug was about
			// a widget that had to be navigated to, and a single-tab strip is a
			// case CnTabsWidget can special-case (`hideSingleTabTitle`), so a
			// one-tab harness would test a path the report never took.
			//
			// The tab's label deliberately differs from the widget's own title.
			// The defect was a DOUBLED title — the strip's label plus the card's
			// heading — and with both strings equal, an assertion that the title
			// appears once cannot tell which of the two survived.
			bdContent: {
				ariaLabel: 'Case panels',
				tabs: [
					{ widgetId: 'bd-other', label: 'Timeline' },
					{ widgetId: 'bd-data', label: 'Core data' },
				],
			},

			bdWidgets: [
				{ id: 'bd-other', type: 'custom', title: 'Timeline' },
				{ id: 'bd-data', type: 'data', title: 'Core case data' },
			],

			bdSchema: {
				title: 'Case',
				properties: {
					title: { type: 'string', title: 'Title' },
					reference: { type: 'string', title: 'Reference' },
					status: { type: 'string', title: 'Status' },
				},
			},

			bdObject: {
				id: 'case-1',
				title: 'Permit for a roof terrace',
				reference: 'Z-2026-0041',
				status: 'In review',
			},

			// Non-sortable, exactly like scholiq's failing "manage-courses" widget
			// table. A STRING column normalises to `sortable: true`, which puts a
			// tabindex on every <th> — the scrollport then HAS focusable content
			// and axe correctly passes, so a string-column harness cannot
			// reproduce the reported defect at all.
			dtWideColumns: [
				{ key: 'id', label: 'ID', sortable: false },
				{ key: 'name', label: 'Name', sortable: false },
				{ key: 'teacher', label: 'Teacher', sortable: false },
				{ key: 'location', label: 'Location', sortable: false },
				{ key: 'startDate', label: 'Start date', sortable: false },
				{ key: 'endDate', label: 'End date', sortable: false },
				{ key: 'status', label: 'Status', sortable: false },
				{ key: 'description', label: 'Description', sortable: false },
			],

			dtNarrowColumns: [{ key: 'id', label: 'ID', sortable: false }],
			dtRows: [
				{ id: 'c-1', name: 'Introduction to Civics', teacher: 'A. de Vries', location: 'Building A, room 210', startDate: '2026-09-01', endDate: '2026-12-19', status: 'Planned', description: 'A long description column so the table overflows its narrow container.' },
				{ id: 'c-2', name: 'Public Administration', teacher: 'B. Jansen', location: 'Building C, room 4', startDate: '2026-09-08', endDate: '2027-01-30', status: 'Open', description: 'Another long description so the row is comfortably wider than the box.' },
			],

			chipWidgets: [{ id: 'chip-widget', title: 'Chip widget', type: 'custom' }],
			chipLayout: [{ id: 1, widgetId: 'chip-widget', gridX: 0, gridY: 0, gridWidth: 6, gridHeight: 3, dateChip: true }],
			chipDateRange: {
				enabled: true,
				showHeaderPicker: false,
				default: { preset: 'month' },
				presets: [
					{ id: 'week', label: 'Current week', period: 'week' },
					{ id: 'month', label: 'Current month', period: 'month' },
					{ id: 'quarter', label: 'Current quarter', period: 'quarter' },
					{ id: 'year', label: 'Current year', period: 'year' },
				],
			},

			dashRows: Array.from({ length: 30 }, (_, i) => ({ id: i + 1, name: 'Row ' + (i + 1) })),
			// Schema-deletion harness (?sd=1). The register slug is what the modal
			// matches against; the spec's page.route() stubs supply the register.
			showSchemaDelete: (typeof window !== 'undefined' && window.location.search.includes('sd')),
			// Schema editor with one string property, for the enum-add arrow test (?spa=1).
			showSchemaForm: (typeof window !== 'undefined' && window.location.search.includes('spa')),
			spaSchema: { title: 'Cow', properties: { size: { type: 'string' } }, required: [] },
			// Schema-reference dropdown harness (?sref=1).
			// NcSelect-inside-a-dialog stacking harness (?selz=1).
			showSelectZ: (typeof window !== 'undefined' && window.location.search.includes('selz')),
			selZValue: null,
			selZOptions: ['Apple', 'Banana', 'Cherry'],
			showSchemaRef: (typeof window !== 'undefined' && window.location.search.includes('sref')),
			srefSchemas: [
				{ id: 100, slug: 'cow', title: 'Cow' },
				{ id: 101, slug: 'stable', title: 'Stable' },
			],

			srefRegisters: [{ id: 5, title: 'Production' }],
			srefSchema: {
				title: 'Barn',
				properties: {
					cows: {
						type: 'array',
						items: { type: 'object', objectConfiguration: { handling: 'related-schema' } },
					},
				},

				required: [],
			},

			sdManifest: { pages: [{ config: { register: 'harness-register' } }] },
			icon: null,
			placement: 'left',
			legacyIcon: null,
			browserIcon: null,
			wysiwyg: '# Hello',
			plain: 'plain text',
			sources: ['mdi', 'fontawesome', 'opengemeenten'],
			catalogues: { fontawesome: faSample, opengemeenten: ogSample },
			// CnNavCardGrid keyboard-activation harness (?navcards=1).
			showNavCards: (typeof window !== 'undefined' && window.location.search.includes('navcards')),
			navCardEntries: [
				{
					id: 'explore',
					label: 'Explore',
					description: 'Opens an external resource in a new tab',
					href: 'https://example.org/explore',
				},
			],

			// CnLinkCardsPage under a theme that underlines links (?linkcards=1).
			showLinkCards: (typeof window !== 'undefined' && window.location.search.includes('linkcards')),
			linkCards: [
				{ id: 'leads', label: 'Leads', description: 'Every deal you are working on.', category: 'sales', href: 'https://example.org/leads' },
				{ id: 'quotes', label: 'Quotes', description: 'Offers that are out with a customer.', category: 'sales', href: 'https://example.org/quotes' },
			],

			// CnTasksWidget / tasks entity source harness (?tasksWidget=1 / ?tasksIndex=1).
			showTasksWidget: (typeof window !== 'undefined' && window.location.search.includes('tasksWidget')),
			showTasksIndex: (typeof window !== 'undefined' && window.location.search.includes('tasksIndex')),
			tasksWidgetContent: { limit: 2, pollSeconds: 0 },
			// CnInteractionFormWidget pixel-reference harness (?ifw=1).
			showInteractionForm: (typeof window !== 'undefined' && window.location.search.includes('ifw')),
			ifwContent: {
				register: 'harness',
				schema: 'contactmoment',
				clientSchema: 'client',
				channels: [
					{ value: 'telefoon', label: 'Phone' },
					{ value: 'email', label: 'Email' },
				],

				outcomes: [
					{ value: 'opgelost', label: 'Resolved' },
					{ value: 'open', label: 'Open' },
				],
			},

			showTwoColumn: (typeof window !== 'undefined' && window.location.search.includes('twocol')),
			showNcProxy: (typeof window !== 'undefined' && window.location.search.includes('ncproxy')),
			// Eight scalars and one textarea: enough fields that pairing them
			// is worth doing, and one field that must refuse to be paired.
			twoColSchema: {
				title: 'Case type',
				properties: {
					title: { type: 'string', title: 'Title' },
					identifier: { type: 'string', title: 'Identifier' },
					category: { type: 'string', title: 'Category' },
					purpose: { type: 'string', title: 'Purpose' },
					processingDeadline: { type: 'number', title: 'Processing deadline' },
					handlingModel: { type: 'string', title: 'Handling model', enum: ['direct', 'intake', 'review'] },
					validFrom: { type: 'string', format: 'date', title: 'Valid from' },
					validUntil: { type: 'string', format: 'date', title: 'Valid until' },
					// `format: 'textarea'` is what fieldsFromSchema keys the
					// multi-line widget off (that, or maxLength > 255). It is the
					// field that must REFUSE to be paired.
					description: { type: 'string', format: 'textarea', title: 'Description' },
				},

				required: ['title'],
			},

			showFormDialog: (typeof window !== 'undefined' && window.location.search.includes('fd')),
			// Array-mode dynamic properties harness (?arr=1).
			showArrayMode: (typeof window !== 'undefined' && window.location.search.includes('arr')),
			arrActions: [
				{
					id: 'new-case',
					type: 'open-form',
					label: 'New case',
					register: 'dossiq',
					schema: 'case',
					successMessage: 'Case created.',
				},
			],

			fdResult: null,
			fdFields: [
				{ key: 'icon', widget: 'icon', label: 'Icon', iconSources: ['fontawesome'], catalogues: { fontawesome: faSample }, searchable: true },
			],

			showFormLogic: (typeof window !== 'undefined' && window.location.search.includes('fl')),
			flResult: null,
			flFields: [
				{ key: 'kind', type: 'enum', label: 'Kind', enum: ['person', 'company'] },
				{
					key: 'name',
					type: 'string',
					label: 'Name',
					validation: { required: true, pattern: '^[A-Za-z ]+$', message: 'Only letters allowed' },
				},
				{
					key: 'kvk',
					type: 'string',
					label: 'KvK number',
					visibleWhen: { field: 'kind', op: 'eq', value: 'company' },
				},
				// Always-visible filler on the "details" step so that step is
				// never fully hidden merely because kvk's condition is false —
				// otherwise Next/Submit gating (REQ-MFL-6's "fully-hidden step
				// skipped" rule) would make Next disappear entirely whenever
				// kind !== "company", which is not what this harness exercises.
				{ key: 'amount', type: 'number', label: 'Amount' },
			],

			flSteps: [
				{ id: 'who', title: 'Who', fields: ['kind', 'name'] },
				{ id: 'details', title: 'Details', fields: ['kvk', 'amount'] },
			],

			flCustomComponents: {
				echoSubmit: (formData) => {
					this.flResult = formData
				},
			},

			showWalkthrough: (typeof window !== 'undefined' && window.location.search.includes('wt')),
			wtManifest: {
				version: '1.0.0',
				walkthrough: {
					enabled: true,
					version: 1,
					tours: [{
						id: 'getting-started',
						trigger: 'first-visit',
						steps: [
							wtStep('welcome', 'Welcome', 'First step — no Back, Next on the right.'),
							wtStep('middle', 'Second', 'Middle step — Back on the left, Next on the right.'),
							wtStep('done', 'Done', 'Last step — Finish on the right.'),
						],
					}],
				},
			},
		}
	},

	mounted() {
		// A real app gets the modal stack for free — `CnAppRoot` installs it on
		// mount, and apps that do not mount `CnAppRoot` are told to call this
		// from `main.js`. The harness mounts bare SFCs, so without this the
		// mask keeps @nextcloud/vue's own 9998 and any spec about how something
		// stacks against a dialog would be measuring a layout no user ever sees.
		// ⚠️ INSTALLED FOR EVERY SCENARIO, not just this one.
		//
		// It used to be scoped to `?selz=1` "so the other harness sections are
		// untouched" — but untouched here means running in a state no consumer
		// is ever in. `CnAppRoot` installs this on mount and apps that do not
		// mount it are told to call it from `main.js`, so a real app always has
		// it. Without it two open dialogs TIE at @nextcloud/vue's 9998, painting
		// order falls back to DOM order, and for teleported masks that is a
		// race — which is precisely what `nested-dialog-stacking.e2e.js` was
		// failing on, in the `?sd=1` scenario the scoping excluded.
		installModalStack()

		// The flow specs seed a graph through the store rather than through the
		// palette. Dragging from the palette would make every assertion about
		// the action menu and undo depend on drag-and-drop working first, so a
		// failure there would surface as a failure here — in the wrong place.
		// Harness-only: nothing in src/ reads this.
		// The run sidebar scenario seeds only what a sidebar cannot invent: a
		// saved flow to belong to. The RUN is fetched for real by the spec,
		// through `store.inspectRun()` over routes the spec stubs, because the
		// defect being pinned is what the store keeps off that response.
		// Harness-only: nothing in src/ reads this.
		if (this.showRunSidebar) {
			const store = useFlowStore()
			window.__cnFlowStore = store
			store.sidebarOpen = true
			store.flow = {
				id: 'flow-88',
				uuid: 'flow-88',
				app: 'openregister',
				name: 'Run lock demo',
				lifecycleStatus: 'published',
				nodes: [],
				edges: [],
			}
		}

		if (this.showFlow) {
			const store = useFlowStore()
			window.__cnFlowStore = store

			// A CATALOGUE, because the editor keys a step's role on it and the
			// ports it draws follow from that role. Without one the store falls
			// back to reading the role out of the id, which works for
			// `…trigger-…` and `….end` and would leave the port tests asserting
			// the FALLBACK rather than the path a real instance takes.
			//
			// ⚠️ SEEDED, AND RE-SEEDED WHENEVER IT IS EMPTIED. The store's own
			// catalogue request is already in the air by the time this runs
			// (the child mounts first), there is no Nextcloud behind the
			// harness, and `loadNodeCatalog()`'s failure path sets
			// `nodeCatalog = []` — so the seed below is clobbered a moment
			// after it is written. Nothing rendered from an empty catalogue
			// until the canvas message area started reporting one, and then a
			// warning card appeared over the graph and intercepted a click
			// meant for a node.
			//
			// 🔴 THIS WATCHES THE CATALOGUE, NOT `catalogLoading`, AND IT DOES
			// NOT STOP. It used to do both, and both were wrong.
			//
			// Watching `catalogLoading` for a single false meant the defence
			// fired only if the flag CHANGED after the watcher was installed.
			// A spec that set `catalogLoading = false` itself disarmed it
			// permanently: the request then failed, emptied the catalogue, and
			// the flag never changed again, so nothing re-seeded and the
			// palette stayed empty for the rest of the test. That is precisely
			// how `flow-messages.e2e.js` passed on every developer machine —
			// where the request fails before the spec runs — and failed on CI,
			// where it is still in the air. Two failures and two flakes, all
			// presenting as a click timing out after thirty seconds.
			//
			// Watching the catalogue's emptiness instead states the invariant
			// the harness actually wants: in the harness there is always a
			// catalogue. It cannot loop, because the re-seed writes a
			// non-empty array. Specs asserting an EMPTY catalogue are jest's,
			// where no harness runs.
			const seedCatalog = () => {
				store.nodeCatalog = [
					{ id: 'openregister.trigger-manual', displayName: 'Manual', role: 'trigger' },
					{ id: 'openregister.set-fields', displayName: 'Edit fields', role: 'step' },
					{ id: 'openregister.end', displayName: 'End', role: 'end' },
				]
			}

			seedCatalog()

			this.$watch(
				() => store.nodeCatalog.length,
				(length) => {
					if (length === 0) {
						seedCatalog()
					}
				},
			)
		}
	},

	methods: {
		/**
		 * Remove a node the canvas asked to delete, and its edges with it.
		 *
		 * The harness plays the HOST here deliberately. CnGraphCanvas only
		 * EMITS `node-remove` — it never mutates the graph — so a spec that
		 * expected the node to vanish without a host acting would be asserting
		 * behaviour the component does not have, and would fail for the right
		 * reason in the wrong place.
		 *
		 * @param {string} id The node id.
		 * @return {void}
		 */
		onCanvasNodeRemove(id) {
			this.canvasNodes = this.canvasNodes.filter((node) => node.id !== id)
			this.canvasEdges = this.canvasEdges.filter((edge) => edge.source !== id && edge.target !== id)
		},
	},
}
</script>

<style>
/* Fixed-width frame for the CnInteractionFormWidget pixel reference (?ifw=1)
   so the screenshot is not sensitive to the viewport. */
.ifw-frame {
	width: 420px;
	padding: 16px;
	background: var(--color-main-background);
}

/* The canvas needs a REAL box. Vue Flow measures its container and renders
   nodes into that measurement, so a zero-height parent yields a canvas whose
   pane overlays its own nodes and swallows every pointer event — which is
   exactly how the first run of the drag spec failed. */
.canvas-box {
	width: 800px;
	height: 480px;
	border: 1px solid #ccc;
}

.flow-editor {
	display: flex;
	gap: 12px;
	align-items: flex-start;
}

.flow-sidebar-box {
	width: 320px;
	max-height: 480px;
	overflow-y: auto;
	border: 1px solid #ccc;
}

/* Stands in for a dashboard widget card: a fixed-height scrolling content area
   with a border. Deliberately SHORTER than its rows, so the footer has to
   survive scrolling rather than merely existing. */
/* Deliberately narrower than the wide table's natural width, so the scrollport
   really does overflow rather than merely being declared scrollable. */
.dt-narrow {
	width: 320px;
	margin-bottom: 24px;
}

.dash-card {
	height: 240px;
	overflow-y: auto;
	border: 1px solid #ccc;
	width: 420px;
}

body { font-family: sans-serif; padding: 16px; }
section { margin-bottom: 32px; max-width: 480px; }
pre { background: #f4f4f4; padding: 6px; }
</style>
