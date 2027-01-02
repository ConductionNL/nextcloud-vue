<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div class="cn-detail-widget-host" :class="`cn-detail-widget-host--${chrome}`">
		<!-- `type: 'data'` — the schema-driven data widget. In bare mode it is
		     `chromeless`: no border, no background, no padding, no title row and
		     no header divider, so the tab panel holds the content directly
		     instead of a card inside a card.

		     One prop, not three. `chromeless` is the word this component already
		     used for the same thing on the integration path (`bareWidget`), and
		     the three it replaces (`show-title`, `borderless`, `flush`) were a
		     decomposition every caller had to remember in full — miss one and
		     the panel keeps half a card.

		     Chromeless does NOT mean no wrapper element. The wrapper's content
		     node is what the library's table and detail-page CSS key on.

		     It used to keep the whole card here, because its Save button lives
		     in CnWidgetWrapper's header and hiding the header hid Save with it.
		     The wrapper renders its header whenever there are actions, with or
		     without a title, so the panel gets no title while an inline edit
		     stays committable. Controls are not chrome.

		     Passing `undefined` was never enough on its own: `title` carries a
		     DEFAULT of "Data", so an unset title became a "Data" heading that
		     nobody chose. The title is still passed, and now names the content
		     region for a screen reader instead of printing a second heading.

		     The overflow menu goes too, which `chromeless` does not cover. It
		     left a 59px band whose only content was an Actions menu about eight
		     pixels from the tab strip's own, and two menus on one row read as the
		     same card inside a card in miniature.

		     Nothing is lost, but that took a second piece of work rather than
		     being true on its own. Suppressing the menu takes its two items with
		     it, and Metadata had no other home anywhere: the page header carries
		     no equivalent, so it became unreachable inside a panel. Edit is the
		     softer case. CnDetailPage does carry a record Edit button, but it
		     opens the form the PAGE configures, not the subset THIS widget
		     declares through `overrides`, `include` and `exclude`, so a tabbed
		     widget showing eight of forty fields lost the form scoped to its
		     eight. Both items are now published to the host surface and render in
		     its menu; see utils/panelActions.js. Inline editing was never
		     affected: a cell opens its editor when clicked, and Save and Discard
		     arrive in the header the moment there is an edit to commit. -->
		<!-- `requiredApp` names another Nextcloud app this widget leans on. When
		     that app is absent the widget renders its NORMAL chrome plus a
		     set-up state, and asks its backend NOTHING.

		     It renders rather than hides on purpose. A hidden widget leaves a
		     hole a reader cannot interpret, and the alternative — letting the
		     query run — is worse: an aggregation over an absent app's register
		     404s and the tile shows `0`, which is exactly what a real zero
		     shows. dossiq's hours tile did that on every install without
		     humaniq, and looked correct doing it.

		     "NORMAL chrome" means the chrome of the surface it is on. In a tab
		     panel that is no chrome, same as every other widget there: a set-up
		     state is still a widget, and a bordered card around it inside the
		     panel is the same doubled card this file removes below. The title
		     is now passed in bare mode too, where it names the content region
		     rather than printing a heading the tab already carries. -->
		<CnWidgetWrapper
			v-if="missingApp"
			:headerWrap="widget.headerWrap === true"
			v-bind="cardFold"
			:title="widgetTitle"
			:subtitle="widgetSubtitle"
			:chromeless="isBare"
			titleIconPosition="left"
			:titleTone="widgetTitleTone"
			:showRefresh="false"
			:showRequestFeature="false"
			@toggleCollapse="onCardFold">
			<template v-if="widget && widget.icon" #title-icon>
				<CnIcon :name="widget.icon" :size="20" />
			</template>
			<CnEmptyContent class="cn-requires-app" :name="missingAppName" :description="missingAppDescription">
				<template #icon>
					<CnIcon :name="(widget && widget.icon) || 'PuzzleOutline'" :size="32" />
				</template>
			</CnEmptyContent>
		</CnWidgetWrapper>

		<CnObjectDataWidget
			v-else-if="isData && schemaObject"
			:title="resolvedTitle"
			:subtitle="widgetSubtitle"
			:chromeless="isBare"
			:showActions="!isBare && actionsShown"
			:icon="widget.icon || null"
			:schema="schemaObject"
			:objectData="object"
			:objectType="objectType"
			:store="store"
			:overrides="content.overrides || {}"
			:include="content.include || null"
			:exclude="content.exclude || []"
			:hideEmpty="content.hideEmpty === true || hideEmpty"
			:columns="content.columns || 3"
			:fixedColumns="content.fixedColumns === true"
			:collapsedFields="content.collapsedFields ?? null"
			:footnote="content.footnote || ''"
			:fieldLook="content.fieldLook || ''"
			:showExtendsFormFields="content.showExtendsFormFields === true"
			:editable="content.editable !== false && !(cnRecordEdit && cnRecordEdit.denied)" />

		<!-- `type: 'related'` — resolves this object's relations and links into
		     integrations. Honours bare mode via its own `bare` prop. -->
		<CnRelatedObjectsWidget
			v-else-if="isRelated"
			:title="resolvedTitle"
			:bare="isBare"
			:objectType="objectType"
			:objectId="objectId"
			:objectData="object"
			:register="register"
			:schema="schema"
			:store="store"
			:includeGroups="content.groups || []"
			:layout="content.layout"
			:groupByRelation="content.groupByRelation"
			:groupActions="content.groupActions"
			:showObjects="content.showObjects"
			:showFiles="content.showFiles"
			:showIntegrations="content.showIntegrations"
			:showContracts="content.showContracts"
			:excludeIntegrations="content.excludeIntegrations"
			:extraSources="content.extraSources"
			:links="content.links || []"
			:referenceSections="content.referenceSections"
			:sectionOrder="content.sectionOrder"
			:footerActions="content.footerActions"
			:showAddFooter="content.showAddFooter"
			:emptyLabel="content.emptyLabel"
			:hideSingleTabTitle="content.hideSingleTabTitle !== false"
			:showTotalCount="content.showTotalCount !== false"
			@openIntegration="onOpenIntegration"
			@selectObject="onSelectObject" />

		<!-- `type: 'object-geo'` — view/edit the object's `@self.geo` on a map. -->
		<CnObjectGeoWidget
			v-else-if="isGeo"
			:title="resolvedTitle"
			:objectId="objectId"
			:objectData="object"
			:register="register"
			:schema="schema"
			:editable="content.editable !== false && !(cnRecordEdit && cnRecordEdit.denied)"
			:addressSearch="content.addressSearch === true"
			:basemap="content.basemap || 'standard'"
			:allowBasemapSwitch="content.allowBasemapSwitch === true"
			:fitControl="content.fitControl !== false"
			:locateControl="content.locateControl !== false"
			:fullscreenControl="content.fullscreenControl !== false"
			:height="content.height || '360px'"
			:defaultZoom="content.defaultZoom || 7"
			@saved="onGeoSaved" />

		<!-- Mount-mode integration leaf (openregister#2127): a bare host-owned
		     element the leaf mounts its own framework into. -->
		<!-- An integration widget whose `props` name a value the record does not
		     hold yet (`objectId: "@object.caseReference"` on a ticket with no
		     case) is absent. Mounting it would hand the leaf an empty host, and a
		     leaf falls back to the page's own object from there. -->
		<span
			v-else-if="(isIntegration && widgetPropsPending) || consumerWidgetWaiting"
			hidden
			data-testid="cn-detail-widget-props-pending" />

		<!-- A mount-mode leaf whose descriptor asks for the library card
		     (`chrome: "card"`): the host draws the card, its title with the
		     count the leaf reports, the leaf's actions in the title row and the
		     library empty state. The leaf reports them through the `onHeader`
		     mount prop and renders only its rows. -->
		<CnWidgetWrapper
			v-else-if="wrapsMountLeaf"
			:headerWrap="widget.headerWrap === true"
			v-bind="cardFold"
			:title="leafCardTitle"
			:showTitle="leafCardTitle !== ''"
			titleIconPosition="left"
			:titleTone="widgetTitleTone"
			:showActions="false"
			:showRefresh="false"
			:showRequestFeature="false"
			:headerLink="cardHeaderLink"
			class="cn-detail-page__leaf-card"
			data-testid="cn-detail-widget-leaf-card"
			@toggleCollapse="onCardFold">
			<template v-if="leafCardIcon" #title-icon>
				<CnIcon :name="leafCardIcon" :size="20" />
			</template>
			<template v-if="rendererHeader.count !== null" #title-meta>
				<span class="cn-detail-page__catalog-count" data-testid="cn-detail-widget-header-count">{{ rendererHeader.count }}</span>
			</template>
			<template v-if="hasRendererHeaderItems" #actions>
				<CnDetailWidgetHeaderItems :header="rendererHeader" />
			</template>
			<!-- `content.leadWidgetIds`: other widgets drawn inside this card, before its own content. -->
			<CnDetailWidgetHost
				v-for="lead in leadWidgets"
				:key="`lead-${lead.id}`"
				class="cn-detail-widget-host__lead"
				:widget="lead"
				chrome="bare"
				:objectId="objectId"
				:object="object"
				:objectType="objectType"
				:register="register"
				:schema="schema"
				:store="store"
				:availableWidgets="availableWidgets"
				:cnRegistry="cnRegistry" />
			<CnWidgetEmptyState
				v-if="rendererHeader.empty"
				:name="rendererHeader.empty.name"
				:description="rendererHeader.empty.description" />
			<CnLeafMountHost
				:provider="integrationProvider"
				:mountProps="integrationMountProps" />
		</CnWidgetWrapper>

		<CnLeafMountHost
			v-else-if="isMountIntegration"
			:provider="integrationProvider"
			:mountProps="integrationMountProps" />

		<!-- An integration widget with `content.view: "tab"` on a card surface:
		     the leaf's full tab (its rows and its own buttons) inside a card the
		     widget titles, instead of the provider's compact count card. -->
		<CnWidgetWrapper
			v-else-if="wrapsLeafTab"
			:headerWrap="widget.headerWrap === true"
			v-bind="cardFold"
			:title="leafCardTitle"
			:showTitle="leafCardTitle !== ''"
			:subtitle="widgetSubtitle"
			titleIconPosition="left"
			:titleTone="widgetTitleTone"
			:showActions="false"
			:showRefresh="false"
			:showRequestFeature="false"
			class="cn-detail-page__leaf-card"
			data-testid="cn-detail-widget-tab-card"
			@toggleCollapse="onCardFold">
			<template v-if="leafCardIcon" #title-icon>
				<CnIcon :name="leafCardIcon" :size="20" />
			</template>
			<!-- `content.leadWidgetIds`: other widgets drawn inside this card, before its own content. -->
			<CnDetailWidgetHost
				v-for="lead in leadWidgets"
				:key="`lead-${lead.id}`"
				class="cn-detail-widget-host__lead"
				:widget="lead"
				chrome="bare"
				:objectId="objectId"
				:object="object"
				:objectType="objectType"
				:register="register"
				:schema="schema"
				:store="store"
				:availableWidgets="availableWidgets"
				:cnRegistry="cnRegistry" />
			<component :is="resolveRegistryTab(widget.integrationId)" v-bind="integrationProps" />
		</CnWidgetWrapper>

		<!-- Integration leaf, component mode. In BARE mode this renders the
		     provider's `tab` (its bare content) rather than its `widget` (which
		     draws its own card). That pairing is not an invention here:
		     CnIntegrationWidget already renders `provider.tab` inside its own
		     tab panels for exactly this reason. -->
		<component
			:is="integrationComponent"
			v-else-if="isIntegration && integrationComponent"
			v-bind="integrationProps" />

		<!-- An integration whose leaf is not registered (its app is absent or
		     its bundle did not load) keeps its card, title and subtitle, and
		     says so in one muted line; only an administrator gets the set-up
		     link. Inside a tab the strip supplies the label, so it is the line alone. -->
		<CnWidgetWrapper
			v-else-if="integrationAbsent && !isBare"
			:headerWrap="widget.headerWrap === true"
			v-bind="cardFold"
			:title="leafCardTitle"
			:showTitle="leafCardTitle !== ''"
			:subtitle="widgetSubtitle"
			titleIconPosition="left"
			:titleTone="widgetTitleTone"
			:showActions="false"
			:showRefresh="false"
			:showRequestFeature="false"
			class="cn-detail-page__leaf-card"
			data-testid="cn-detail-widget-integration-absent-card"
			@toggleCollapse="onCardFold">
			<CnIntegrationWidgetEmpty
				:provider="absentIntegrationProvider"
				:reason="absentIntegrationProvider.appName ? 'missing-app' : 'unknown'"
				quiet
				data-testid="cn-detail-widget-integration-absent" />
		</CnWidgetWrapper>
		<CnIntegrationWidgetEmpty
			v-else-if="integrationAbsent"
			:provider="absentIntegrationProvider"
			:reason="absentIntegrationProvider.appName ? 'missing-app' : 'unknown'"
			quiet
			data-testid="cn-detail-widget-integration-absent" />

		<!-- Content-only catalog widgets (object-list / table / files) render
		     bare tables. On a card surface they get the titled wrapper (ADR-062:
		     every body widget has chrome and its manifest title); inside a tab
		     the strip supplies both, so they render as-is.

		     The `cn-detail-page__*` classes here and below keep their old names
		     although the markup moved out of CnDetailPage: src/css/detail-page.css
		     targets them, and so may consumer app CSS. Renaming them to match this
		     component would be a silent visual regression across the fleet. -->
		<CnWidgetWrapper
			v-else-if="renderer && isContentOnly && !isBare"
			:headerWrap="widget.headerWrap === true"
			v-bind="cardFold"
			:title="widget.title || ''"
			:subtitle="rendererHeader.subtitle || widgetSubtitle"
			titleIconPosition="left"
			:titleTone="widgetTitleTone"
			:showActions="actionsShown || catalogAddInMenu || rendererHeader.menuActions.length > 0"
			:showRefresh="false"
			:showRequestFeature="false"
			:headerLink="cardHeaderLink"
			class="cn-detail-page__catalog-card"
			@toggleCollapse="onCardFold">
			<template v-if="widget.icon" #title-icon>
				<CnIcon :name="widget.icon" :size="20" />
			</template>
			<!-- A renderer that reports its own header (`header` event:
			     `{ link, note, action, actions, pill }`, e.g. record-list's "3 in
			     totaal", a facts card's status pill). -->
			<template v-if="hasRendererHeaderItems || catalogAddInHeader" #actions>
				<CnDetailWidgetHeaderItems v-if="hasRendererHeaderItems" :header="rendererHeader" />
				<!-- The board look draws the catalog Add as a button in the title
				     row; the list's footer Add is hidden there (look-board-detail.css). -->
				<NcButton
					v-if="catalogAddInHeader"
					:variant="catalogAddTonal ? 'tertiary' : 'secondary'"
					class="cn-detail-page__catalog-add"
					:class="{ 'cn-button--tonal': catalogAddTonal }"
					data-testid="cn-detail-widget-catalog-add"
					@click="invokeCatalogAdd()">
					<template #icon>
						<Plus :size="20" />
					</template>
					{{ addLabel }}
				</NcButton>
				<template v-if="catalogAddInHeader">
					<NcButton
						v-for="(entry, index) in catalogAddActions"
						:key="`add-action-${index}`"
						:variant="catalogAddTonal ? 'tertiary' : 'secondary'"
						class="cn-detail-page__catalog-add"
						:class="{ 'cn-button--tonal': catalogAddTonal }"
						data-testid="cn-detail-widget-catalog-add-action"
						@click="invokeCatalogAdd(entry.createDefaults)">
						<template #icon>
							<CnIcon v-if="entry.icon" :name="entry.icon" :size="20" />
							<Plus v-else :size="20" />
						</template>
						{{ entry.label }}
					</NcButton>
				</template>
			</template>
			<template v-if="catalogAddInMenu || rendererHeader.menuActions.length > 0" #action-items>
				<NcActionButton v-if="catalogAddInMenu" @click="invokeCatalogAdd()">
					<template #icon>
						<Plus :size="20" />
					</template>
					{{ addLabel }}
				</NcActionButton>
				<template v-if="catalogAddInMenu">
					<NcActionButton
						v-for="(entry, index) in catalogAddActions"
						:key="`add-action-menu-${index}`"
						@click="invokeCatalogAdd(entry.createDefaults)">
						<template #icon>
							<CnIcon v-if="entry.icon" :name="entry.icon" :size="20" />
							<Plus v-else :size="20" />
						</template>
						{{ entry.label }}
					</NcActionButton>
				</template>
				<!-- `menuActions` a renderer reports: items in the card's Actions menu. -->
				<NcActionButton
					v-for="(action, index) in rendererHeader.menuActions"
					:key="`menu-${index}-${action.label}`"
					:closeAfterClick="true"
					data-testid="cn-detail-widget-menu-action"
					@click="action.run()">
					<template v-if="action.icon" #icon>
						<CnIcon :name="action.icon" :size="20" />
					</template>
					{{ action.label }}
				</NcActionButton>
			</template>
			<!-- `content.leadWidgetIds`: other widgets drawn inside this card, before its own content. -->
			<CnDetailWidgetHost
				v-for="lead in leadWidgets"
				:key="`lead-${lead.id}`"
				class="cn-detail-widget-host__lead"
				:widget="lead"
				chrome="bare"
				:objectId="objectId"
				:object="object"
				:objectType="objectType"
				:register="register"
				:schema="schema"
				:store="store"
				:availableWidgets="availableWidgets"
				:cnRegistry="cnRegistry" />
			<component
				:is="renderer"
				ref="renderer"
				v-bind="rendererProps"
				@header="onRendererHeader"
				@selectObject="onSelectObject" />
			<!-- `content.trailWidgetIds`: other widgets drawn inside this card, after its own content. -->
			<CnDetailWidgetHost
				v-for="trail in trailWidgets"
				:key="`trail-${trail.id}`"
				class="cn-detail-widget-host__trail"
				:widget="trail"
				chrome="bare"
				:objectId="objectId"
				:object="object"
				:objectType="objectType"
				:register="register"
				:schema="schema"
				:store="store"
				:availableWidgets="availableWidgets"
				:cnRegistry="cnRegistry" />
		</CnWidgetWrapper>

		<!-- Registry "card" widgets (stat / gauge / delta) render bare tile
		     content, so on a card surface they need the same titled wrapper the
		     dashboard gives them (ADR-062: a lone stat must not read as uncarded
		     floating text). `card-fit` centres the tile and drops the inner
		     scrollbar. No Actions menu: it would hold nothing here and squeezes
		     the title of a narrow tile. -->
		<CnWidgetWrapper
			v-else-if="renderer && isCard && !isBare"
			:headerWrap="widget.headerWrap === true"
			v-bind="cardFold"
			:title="widget.title || content.title || ''"
			:subtitle="widgetSubtitle"
			:showTitle="effectiveShowCardTitle"
			titleIconPosition="left"
			:titleTone="widgetTitleTone"
			flush
			:showActions="false"
			:showRefresh="false"
			:showRequestFeature="false"
			:headerLink="cardHeaderLink"
			class="cn-detail-page__card-fit"
			@toggleCollapse="onCardFold">
			<template v-if="widget.icon" #title-icon>
				<CnIcon :name="widget.icon" :size="20" />
			</template>
			<!-- `content.leadWidgetIds`: other widgets drawn inside this card, before its own content. -->
			<CnDetailWidgetHost
				v-for="lead in leadWidgets"
				:key="`lead-${lead.id}`"
				class="cn-detail-widget-host__lead"
				:widget="lead"
				chrome="bare"
				:objectId="objectId"
				:object="object"
				:objectType="objectType"
				:register="register"
				:schema="schema"
				:store="store"
				:availableWidgets="availableWidgets"
				:cnRegistry="cnRegistry" />
			<component :is="renderer" :content="content" v-bind="declaredContent" />
		</CnWidgetWrapper>

		<!-- A chart on a card surface: the titled card every body widget
		     carries (ADR-062), with the whole prop bag, so record tokens in its
		     `cellSource` or `dataSource` still resolve. In a tab panel it stays
		     bare. -->
		<CnWidgetWrapper
			v-else-if="renderer && wrapsChart"
			:headerWrap="widget.headerWrap === true"
			v-bind="cardFold"
			:title="widget.title || ''"
			:subtitle="widgetSubtitle"
			titleIconPosition="left"
			:titleTone="widgetTitleTone"
			:showActions="false"
			:showRefresh="false"
			:showRequestFeature="false"
			:headerLink="cardHeaderLink"
			class="cn-detail-page__card-fit"
			data-testid="cn-detail-widget-chart-card"
			@toggleCollapse="onCardFold">
			<template v-if="widget.icon" #title-icon>
				<CnIcon :name="widget.icon" :size="20" />
			</template>
			<component
				:is="renderer"
				ref="renderer"
				v-bind="rendererProps"
				@selectObject="onSelectObject" />
		</CnWidgetWrapper>

		<!-- An app's own widget (consumer registry) on a card surface, the
		     side column or a tab stack, whose registry entry asks for the
		     titled card (`chrome: "card"`). Opt-in: many app widgets draw their
		     own card. A body grid cell has its own card, so there it stays
		     bare. -->
		<CnWidgetWrapper
			v-else-if="renderer && wrapsConsumerWidget"
			:headerWrap="widget.headerWrap === true"
			v-bind="cardFold"
			:title="widget.title || ''"
			:subtitle="rendererHeader.subtitle || widgetSubtitle"
			:showTitle="effectiveShowCardTitle"
			titleIconPosition="left"
			:titleTone="widgetTitleTone"
			:showActions="false"
			:showRefresh="false"
			:showRequestFeature="false"
			:headerLink="cardHeaderLink"
			class="cn-detail-page__consumer-card"
			data-testid="cn-detail-widget-consumer-card"
			@toggleCollapse="onCardFold">
			<template v-if="widget.icon" #title-icon>
				<CnIcon :name="widget.icon" :size="20" />
			</template>
			<!-- The app widget reports its title row the way the built-in
			     cards do (`header` event). -->
			<template v-if="hasRendererHeaderItems" #actions>
				<CnDetailWidgetHeaderItems :header="rendererHeader" />
			</template>
			<!-- `content.leadWidgetIds`: other widgets drawn inside this card, before its own content. -->
			<CnDetailWidgetHost
				v-for="lead in leadWidgets"
				:key="`lead-${lead.id}`"
				class="cn-detail-widget-host__lead"
				:widget="lead"
				chrome="bare"
				:objectId="objectId"
				:object="object"
				:objectType="objectType"
				:register="register"
				:schema="schema"
				:store="store"
				:availableWidgets="availableWidgets"
				:cnRegistry="cnRegistry" />
			<component
				:is="renderer"
				ref="renderer"
				v-bind="rendererProps"
				@header="onRendererHeader"
				@selectObject="onSelectObject" />
			<!-- `content.trailWidgetIds`: other widgets drawn inside this card, after its own content. -->
			<CnDetailWidgetHost
				v-for="trail in trailWidgets"
				:key="`trail-${trail.id}`"
				class="cn-detail-widget-host__trail"
				:widget="trail"
				chrome="bare"
				:objectId="objectId"
				:object="object"
				:objectType="objectType"
				:register="register"
				:schema="schema"
				:store="store"
				:availableWidgets="availableWidgets"
				:cnRegistry="cnRegistry" />
		</CnWidgetWrapper>

		<!-- A titled `sections` widget in the side column or a tab stack: its
		     sections stack inside one titled card, as the other cards there
		     are drawn. A grid cell has its own card, and `content.cards` makes
		     every section a card of its own, so both stay as they are. -->
		<CnWidgetWrapper
			v-else-if="renderer && wrapsSections"
			:headerWrap="widget.headerWrap === true"
			v-bind="cardFold"
			:title="widget.title"
			:subtitle="widgetSubtitle"
			:showTitle="effectiveShowCardTitle"
			titleIconPosition="left"
			:titleTone="widgetTitleTone"
			:showActions="false"
			:showRefresh="false"
			:showRequestFeature="false"
			:headerLink="cardHeaderLink"
			class="cn-detail-page__sections-card"
			data-testid="cn-detail-widget-sections-card"
			@toggleCollapse="onCardFold">
			<template v-if="widget.icon" #title-icon>
				<CnIcon :name="widget.icon" :size="20" />
			</template>
			<!-- `content.leadWidgetIds`: other widgets drawn inside this card, before its own content. -->
			<CnDetailWidgetHost
				v-for="lead in leadWidgets"
				:key="`lead-${lead.id}`"
				class="cn-detail-widget-host__lead"
				:widget="lead"
				chrome="bare"
				:objectId="objectId"
				:object="object"
				:objectType="objectType"
				:register="register"
				:schema="schema"
				:store="store"
				:availableWidgets="availableWidgets"
				:cnRegistry="cnRegistry" />
			<component
				:is="renderer"
				ref="renderer"
				v-bind="rendererProps"
				@selectObject="onSelectObject" />
			<!-- `content.trailWidgetIds`: other widgets drawn inside this card, after its own content. -->
			<CnDetailWidgetHost
				v-for="trail in trailWidgets"
				:key="`trail-${trail.id}`"
				class="cn-detail-widget-host__trail"
				:widget="trail"
				chrome="bare"
				:objectId="objectId"
				:object="object"
				:objectType="objectType"
				:register="register"
				:schema="schema"
				:store="store"
				:availableWidgets="availableWidgets"
				:cnRegistry="cnRegistry" />
		</CnWidgetWrapper>

		<!-- A library widget that draws its own title row and asks for the
		     card (registry `ownsTitle` + `chrome: "card"`): an untitled card
		     on a card surface, so it does not float bare in a tab stack. -->
		<CnWidgetWrapper
			v-else-if="renderer && wrapsSelfTitledWidget"
			:headerWrap="widget.headerWrap === true"
			v-bind="cardFold"
			:showTitle="false"
			:showActions="false"
			:showRefresh="false"
			:showRequestFeature="false"
			class="cn-detail-page__self-titled-card"
			data-testid="cn-detail-widget-self-titled-card"
			@toggleCollapse="onCardFold">
			<component
				:is="renderer"
				ref="renderer"
				v-bind="rendererProps"
				@selectObject="onSelectObject" />
		</CnWidgetWrapper>

		<!-- Every other content-driven catalog widget, and every bare-mode
		     catalog widget. These self-fetch from OpenRegister. The object
		     context is forwarded too (the same shape CnWidgetGrid merges on the
		     v2 widgets[] path) so object-aware widgets receive it; widgets that
		     declare none of those props ignore them. `content` spreads LAST so
		     explicit widget config still wins. -->
		<component
			:is="renderer"
			v-else-if="renderer"
			ref="renderer"
			v-bind="rendererProps"
			@header="onRendererHeader"
			@dirty="onDirty"
			@selectObject="onSelectObject" />

		<!-- No renderer resolves: render nothing, which is what CnDetailPage has
		     always done here. Surfacing an "unknown widget" box instead would be
		     more honest, but this is the SLOT FALLBACK for every detail page in
		     the fleet, so an app that declares a custom widget and omits its
		     `#widget-<id>` slot would start showing a placeholder where it shows
		     nothing today. That is its own change, not a side effect of this one. -->
	</div>
</template>

<script>
import { subscribe, unsubscribe } from '@nextcloud/event-bus'
import { translate as t } from '@nextcloud/l10n'
import { NcActionButton, NcButton } from '@nextcloud/vue'
import { computed } from 'vue'
import Plus from 'vue-material-design-icons/Plus.vue'
import CnEmptyContent from '../CnEmptyContent/CnEmptyContent.vue'
import CnIcon from '../CnIcon/CnIcon.vue'
import CnIntegrationWidgetEmpty from '../CnIntegrationWidget/CnIntegrationWidgetEmpty.vue'
import CnLeafMountHost from '../CnLeafMountHost/CnLeafMountHost.vue'
import CnObjectDataWidget from '../CnObjectDataWidget/CnObjectDataWidget.vue'
import CnObjectFilesWidget from '../CnObjectFilesWidget/CnObjectFilesWidget.vue'
import CnObjectGeoWidget from '../CnObjectGeoWidget/CnObjectGeoWidget.vue'
import CnRelatedObjectsWidget from '../CnRelatedObjectsWidget/CnRelatedObjectsWidget.vue'
import CnWidgetEmptyState from '../CnWidgetEmptyState/CnWidgetEmptyState.vue'
import CnDetailWidgetHeaderItems from './CnDetailWidgetHeaderItems.vue'
import { getByPath } from '../../composables/useEndpointSource.js'
import { useIntegrationRegistry } from '../../composables/useIntegrationRegistry.js'
import { normalizeLook } from '../../composables/useLook.js'
import { dispatchAction } from '../../utils/actionsDispatcher.js'
import { isAppInstalled } from '../../utils/appInstalled.js'
import { normalizeNotice, PAGE_NOTICE_CHANNEL, WIDGET_NOTICES } from '../../utils/cardNotices.js'
import { pickConditionalText } from '../../utils/conditionalText.js'
import { resolveHeaderLink, widgetHeaderLink } from '../../utils/contentHeaderLink.js'
import { pickDeclaredProps } from '../../utils/declaredProps.js'
import { unwrapAppConfig } from '../../utils/formatMetric.js'
import { isActivityWidget } from '../../utils/headerMeta.js'
import { resolveLazyComponent } from '../../utils/lazyComponent.js'
import { createActionState, listAddActions, listCreateAction } from '../../utils/listCreateAction.js'
import { PANEL_ACTION_SINK } from '../../utils/panelActions.js'
import { resolveDeepTokens } from '../../utils/resolveFilterTokens.js'
import { evaluateVisibleWhenLocal } from '../../utils/visibleWhen.js'
import {
	isCardWidgetDef,
	isContentOnlyWidgetDef,
	isDataWidgetDef,
	isGeoWidgetDef,
	isIntegrationWidgetDef,
	isRelatedWidgetDef,
	resolveRegistryRenderer,
	widgetContentOf,
	widgetTitleOf,
} from '../../utils/widgetDispatch.js'
import { resolveWidgetHeaderActions, WIDGET_BODY_ACTIONS, WIDGET_HEADER_ACTIONS } from '../../utils/widgetHeaderActions.js'
import { HOST_WIDGET_ID } from '../../utils/widgetSelection.js'
import { getWidgetTypeEntry } from '../CnWidgetGrid/dashboardWidgetRegistry.js'
import { CnWidgetWrapper } from '../CnWidgetWrapper/index.js'

/**
 * CnDetailWidgetHost — renders ONE detail-page widget definition.
 *
 * This is the dispatch that used to be a ~230-line `v-if` chain inside
 * `CnDetailPage`'s grid slot. It moved out when a second surface needed it:
 * `CnTabsWidget` renders the same widget definitions inside tab panels, and
 * two copies of "which renderer does this type get" is the kind of thing that
 * drifts silently. A type added to one and not the other renders correctly on
 * the page and blank in a tab, with nothing in the console either way.
 *
 * ## The two chrome modes
 *
 * `chrome="card"` is the detail-page grid: every widget gets a titled card,
 * because ADR-062 rule 5 says every body widget carries chrome and its manifest
 * title.
 *
 * `chrome="bare"` is a tab panel. The tab strip already shows the title and
 * draws the card, so a second title inside the panel reads as a heading nested
 * in its own heading. Bare mode therefore drops the wrapper and, for
 * integration leaves, renders the provider's `tab` (bare content) instead of
 * its `widget` (which draws its own card). That pairing is not new: it is
 * exactly what `CnIntegrationWidget` already does inside its own panels.
 *
 * ## The `data` widget in bare mode
 *
 * It drops its title, border and padding, so a tab panel holds the content
 * directly rather than a card inside a card.
 *
 * That used not to be possible. `CnWidgetWrapper` renders its actions INSIDE
 * the header and `CnObjectDataWidget` puts its **Save** button there, so
 * hiding the header to remove the duplicate title also removed the only way to
 * commit an inline edit; a silently unsaveable form being worse than a doubled
 * title, the title stayed. The wrapper now renders its header whenever there
 * are actions, with or without a title, so the two are separate requests and a
 * panel can have no title while staying saveable.
 *
 * ```vue
 * <CnDetailWidgetHost
 *   :widget="def"
 *   :object-id="id"
 *   :object="record"
 *   register="dossiq"
 *   schema="case"
 *   chrome="bare" />
 * ```
 */
export default {
	name: 'CnDetailWidgetHost',

	components: {
		CnDetailWidgetHeaderItems,
		CnIcon,
		CnIntegrationWidgetEmpty,
		CnLeafMountHost,
		CnObjectDataWidget,
		CnObjectGeoWidget,
		CnRelatedObjectsWidget,
		CnWidgetEmptyState,
		CnWidgetWrapper,
		NcActionButton,
		NcButton,
		CnEmptyContent,
		Plus,
	},

	inject: {
		/**
		 * The surface's panel-action channel, when this host sits inside one.
		 *
		 * Absent on every other surface, which is why the default is null
		 * rather than a required injection.
		 */
		panelActionSink: {
			from: PANEL_ACTION_SINK,
			default: null,
		},

		/** The app's look, provided by CnAppRoot or CnPageRenderer (`nextcloud` or `board`). */
		cnLook: { default: 'nextcloud' },
		/** The host's translate (CnAppRoot provides `cnTranslate`). */
		cnTranslate: { default: () => (key) => key },
		/** The page's action dispatcher (CnPageRenderer), for `headerActions`. */
		cnDispatchAction: { default: null },
		/** The detail page's record edit form (`{ available, open }`), for an `edit-record` header action. */
		cnRecordEdit: { default: null },
		/** The page's object sidebar (`{ open, requestedTab }`), for an `open-sidebar-tab` header action. */
		objectSidebarState: { default: null },
		/** The records the detail page reads beside the record (`@context.<name>`), for a subtitle that depends on them. */
		cnDetailVisibilityRows: { default: null },
		/**
		 * The page-level app config (CnDetailPage provides `cnAppConfig` from
		 * its `appConfig` prop), which answers `@config.<key>` in a widget's
		 * `props`. Empty when no ancestor provides one.
		 */
		cnAppConfig: { default: () => ({}) },
	},

	/**
	 * Re-provide the channel with this panel's widget id baked in.
	 *
	 * The widget below does not know its own id on the surface and should not
	 * have to, so the id is supplied here, where it is already known. Read at
	 * CALL time rather than captured, so a host whose `widget` changes keeps
	 * publishing under the right key.
	 *
	 * Provides null when there is no surface to publish to, so the widget's own
	 * injection resolves to null instead of finding a channel that goes nowhere.
	 *
	 * @return {object} The narrowed sink, or null.
	 * @spec openspec/specs/card-state-notices/spec.md#requirement-a-detail-widget-declares-its-notices
	 */
	provide() {
		const sink = this.panelActionSink
		return {
			// The widget's manifest `headerActions`, for the card that titles
			// it. In bare mode the surface (a tab panel) draws them instead.
			// A self-titled renderer that takes them draws them in its own
			// title row, so the card around it does not.
			[WIDGET_HEADER_ACTIONS]: computed(() => (this.isBare || this.rendererDrawsHeaderActions ? [] : this.declaredHeaderActions)),
			// The widget's manifest `bodyActions`, for a leaf that draws its
			// own button row in the body (the contacts tab).
			[WIDGET_BODY_ACTIONS]: computed(() => this.declaredBodyActions),
			// The card's notices, and the dispatcher that can add to them.
			[WIDGET_NOTICES]: computed(() => this.widgetNotices),
			cnDispatchAction: this.dispatchFromCard,
			// The hosted widget's id, read at call time, so a list can publish its
			// rows under it for a card that follows them (side-card-follows-row).
			[HOST_WIDGET_ID]: () => (this.widget && this.widget.id) || '',
			[PANEL_ACTION_SINK]: sink
				? {
						set: (...args) => sink.set(...this.narrowPanelArgs(args, 'set')),
						clear: (...args) => sink.clear(...this.narrowPanelArgs(args, 'clear')),
					}
				: null,
		}
	},

	props: {
		/**
		 * The resolved widget definition: `{ id, type, title, icon, content }`,
		 * plus `integrationId` for `type: 'integration'`.
		 *
		 * Resolved, not a layout item: turning an item into a definition needs
		 * the surface's own widget list, which is the one part the two surfaces
		 * genuinely do differently.
		 *
		 * @type {object}
		 */
		widget: {
			type: Object,
			required: true,
		},

		/**
		 * How much chrome to draw around the widget.
		 * - `'card'` — a titled `CnWidgetWrapper`, the detail-page grid default.
		 * - `'bare'` — no wrapper; the caller owns the title and the card.
		 */
		chrome: {
			type: String,
			default: 'card',
			validator: (v) => ['card', 'bare'].includes(v),
		},

		/**
		 * The host sits in a body grid cell, which draws its own card: an
		 * app's own widget then stays bare, as it always has.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-consumer-widget-on-a-card-surface-gets-the-titled-card
		 */
		inGridCell: {
			type: Boolean,
			default: false,
		},

		/** The bound record's id. Present on the first render; `object` is not. */
		objectId: {
			type: [String, Number],
			default: '',
		},

		/** The loaded record, or null while it is still being fetched. */
		object: {
			type: Object,
			default: null,
		},

		/** The resolved object-type slug. */
		objectType: {
			type: String,
			default: '',
		},

		/** The resolved JSON Schema object, needed by the `data` widget. */
		schemaObject: {
			type: Object,
			default: null,
		},

		/** OpenRegister register slug of the surface. */
		register: {
			type: [String, Object],
			default: '',
		},

		/** OpenRegister schema slug of the surface. */
		schema: {
			type: [String, Object],
			default: '',
		},

		/** The effective object store. */
		store: {
			type: Object,
			default: null,
		},

		/** Rendering surface forwarded to integration widgets (AD-19). */
		surface: {
			type: String,
			default: 'detail-page',
		},

		/** Object context forwarded to integration widgets. */
		integrationContext: {
			type: Object,
			default: null,
		},

		/** Hide empty properties in the `data` widget. */
		hideEmpty: {
			type: Boolean,
			default: false,
		},

		/**
		 * Every widget definition on the surface, for a CONTAINER widget to
		 * resolve the children it references by id.
		 *
		 * Only container types receive it (see `rendererProps`). A leaf widget
		 * has no business knowing what else is on the page.
		 *
		 * @type {object[]}
		 */
		availableWidgets: {
			type: Array,
			default: () => [],
		},

		/**
		 * Whether a card widget (stat / gauge / delta) draws the wrapper header.
		 *
		 * A prop, not a computed, because the rule reads the LAYOUT item's
		 * `showTitle` and only the surface holds the layout. Deriving it from the
		 * widget definition alone silently drops `showTitle: false`, which is the
		 * one way a consumer can stop a card printing its title twice: the tile
		 * already draws `content.label` itself.
		 *
		 * Null means "decide from the definition", which is what a surface with
		 * no layout (a tab panel) wants.
		 *
		 * @type {boolean|null}
		 */
		showCardTitle: {
			type: Boolean,
			default: null,
		},

		/**
		 * Whether a card draws the manifest `headerLink` of its widget (on the
		 * definition, or `content.headerLink` / `viewAllRoute`) in its header
		 * when the renderer reports none. Off by default: a tab panel's link
		 * is drawn beside the tab strip. CnTabsWidget turns it on for the
		 * cards after the first in a stack, whose links had no place.
		 *
		 * @spec openspec/specs/stack-card-header-link/spec.md#requirement-a-stacked-card-draws-its-own-header-link
		 */
		showHeaderLink: {
			type: Boolean,
			default: false,
		},

		/**
		 * Whether a widget on a card keeps its overflow Actions menu when its
		 * definition does not say (`showActions`). `false` (CnDetailPage
		 * `showWidgetActions: false`) drops it from the record's data cards; a
		 * definition with `showActions: true` keeps it, one with
		 * `showActions: false` drops it whatever this says. True by default,
		 * which is the menu every card had.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps-3/spec.md#requirement-a-detail-page-can-drop-the-widget-actions-menu
		 */
		showActions: {
			type: Boolean,
			default: true,
		},

		/**
		 * The consumer's component registry, consulted before the built-in
		 * catalog so a custom widget type overrides a built-in (REQ-MVR-005).
		 *
		 * @type {object}
		 */
		cnRegistry: {
			type: Object,
			default: () => ({}),
		},
	},

	emits: ['geo-saved', 'open-integration', 'select-object', 'panel-header', 'dirty'],

	setup() {
		// Every integration component this host renders goes through the
		// composable's resolvers, never through the registry entry's own
		// `tab` / `widget`. The resolvers swap a lib-owned entry for THIS
		// bundle's copy of the component (openregister#1958). The entry's
		// object belongs to whichever bundle registered it; when that is
		// OpenRegister's integration-global bundle, rendering it under the
		// app's Vue leaves `resolveComponent()` without a current instance,
		// and `<NcButton>` / `<CnDetailCard>` reach the DOM as literal
		// unknown elements. Seen on dossiq's Notes, Contacts and Files tabs.
		const { resolveWidget, resolveBaseWidget, resolveTab, getById } = useIntegrationRegistry()
		return {
			resolveRegistryWidget: resolveWidget,
			resolveRegistryBaseWidget: resolveBaseWidget,
			resolveRegistryTab: resolveTab,
			getRegistryProvider: getById,
		}
	},

	data() {
		return {
			/**
			 * The card header a content-only renderer reports through its
			 * `header` event (screens-relation-pages): a link and a note,
			 * with the list's total already filled in.
			 */
			rendererHeader: { link: null, note: '', subtitle: '', actions: [], pill: null, count: null, empty: null, menuActions: [] },
			/** The notices this card's actions answered, newest last. */
			runtimeNotices: [],
			/**
			 * Whether a `collapsible` card is folded to its header. Starts at
			 * the definition's `collapsed` and lasts for the visit.
			 */
			cardFolded: this.widget?.collapsed === true,
		}
	},

	computed: {
		/**
		 * Whether the caller owns the title and card.
		 *
		 * @return {boolean} true in bare mode.
		 */
		isBare() {
			return this.chrome === 'bare'
		},

		/**
		 * The fold props for the card this host draws (`collapsible` and
		 * `collapsed` on the widget definition). A bare widget has no card to
		 * fold, and a widget without `collapsible` is drawn open as before.
		 *
		 * @return {object} `{ collapsible, collapsed }`, or an empty object.
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-detail-card-can-fold-to-its-header
		 */
		cardFold() {
			if (this.isBare || this.widget?.collapsible !== true) {
				return {}
			}
			return { collapsible: true, collapsed: this.cardFolded }
		},

		/**
		 * The widget's stored config blob.
		 *
		 * @return {object} The `content`, or an empty object.
		 */
		content() {
			return widgetContentOf(this.widget)
		},

		/**
		 * The title to render. Undefined in bare mode so a self-chromed widget
		 * does not repeat what the tab strip already says.
		 *
		 * @return {string|undefined} The title, or undefined.
		 */
		resolvedTitle() {
			return this.isBare ? undefined : widgetTitleOf(this.widget)
		},

		/**
		 * The widgets `content.leadWidgetIds` names, drawn inside this card before
		 * its own content (DqZaakDocumenten: the review summary in the Files
		 * card), those whose `visibleWhen` holds against the record.
		 *
		 * @return {object[]}
		 * @spec openspec/specs/widget-lead-widgets/spec.md#requirement-a-card-can-lead-with-other-widgets
		 */
		leadWidgets() {
			return this.widgetsNamed(this.content && this.content.leadWidgetIds)
		},

		/**
		 * The widgets `content.trailWidgetIds` names, drawn inside this card after
		 * its own content (DqZaak Zaakplan: the case's goals under the plan),
		 * those whose `visibleWhen` holds against the record.
		 *
		 * @return {object[]}
		 * @spec openspec/specs/widget-lead-widgets/spec.md#requirement-a-card-can-end-with-other-widgets
		 */
		trailWidgets() {
			return this.widgetsNamed(this.content && this.content.trailWidgetIds)
		},

		/** @return {boolean} Whether the reported header has anything for the title row. */
		hasRendererHeaderItems() {
			const h = this.rendererHeader
			return !!(h.note || h.pill || (h.actions && h.actions.length > 0))
		},

		/**
		 * The card header's link: the one the renderer reports, else, with
		 * `showHeaderLink`, the one the manifest declares for the widget.
		 *
		 * @spec openspec/specs/stack-card-header-link/spec.md#requirement-a-stacked-card-draws-its-own-header-link
		 * @return {object|null} `{ label, route?, params?, query?, href? }` or null.
		 */
		cardHeaderLink() {
			return this.rendererHeader.link || (this.showHeaderLink ? resolveHeaderLink(widgetHeaderLink(this.widget), { objectId: this.objectId, object: this.object }) : null)
		},

		/**
		 * The app this widget leans on, if it declares one.
		 *
		 * Read from the widget definition first and its `content` second, so a
		 * manifest may put it wherever the rest of that widget's config lives.
		 * An integration widget that names none leans on its registry leaf's
		 * `requiredApp`: without it a detail page mounted the leaf of an app
		 * that is installed but disabled, which showed an empty list ("No
		 * meetings") where the set-up state belongs.
		 *
		 * @spec openspec/specs/integration-widget-mounts-leaves/spec.md#requirement-an-absent-leaf-says-it-is-not-available
		 * @return {string} A Nextcloud app id, or ''.
		 */
		requiredApp() {
			// `widget` is declared required, but CnDetailPage renders a host for
			// a layout item whose widget id resolves to nothing — and there is a
			// test that it must not throw for one. This computed runs in the
			// render path BEFORE the branches that tolerate a missing widget, so
			// it is the one that has to survive it.
			const declared = (this.widget || {}).requiredApp || this.content.requiredApp || ''
			if (declared !== '' || !this.isIntegration) {
				return declared
			}
			return (this.integrationProvider && this.integrationProvider.requiredApp) || ''
		},

		/**
		 * Whether this widget's backing app is declared and absent.
		 *
		 * @return {boolean} true when the widget must render its set-up state.
		 */
		missingApp() {
			return this.requiredApp !== '' && !isAppInstalled(this.requiredApp)
		},

		/**
		 * The widget's title, independent of chrome mode.
		 *
		 * `resolvedTitle` is deliberately undefined in bare mode so a tabbed
		 * widget does not repeat what the strip already says. The set-up state
		 * still needs the name to say WHICH widget is inert.
		 *
		 * @return {string} The manifest title.
		 */
		widgetTitle() {
			return widgetTitleOf(this.widget) || ''
		},

		/**
		 * The muted line under a card's title (`subtitle` on the widget or in
		 * its content), translated by the card. Empty when neither sets one.
		 *
		 * @return {string} The subtitle.
		 */
		widgetSubtitle() {
			const subtitle = (this.widget && this.widget.subtitle) || this.content.subtitle || ''
			if (!Array.isArray(subtitle)) {
				return typeof subtitle === 'string' ? subtitle : ''
			}
			// `[{ when, text }]`: the line depends on the record and the records the
			// page reads beside it (`@context.<name>`), as a `visibleWhen` does.
			const rows = this.cnDetailVisibilityRows ? this.cnDetailVisibilityRows.value : null
			const object = this.object || null
			const data = object && (!this.cnDetailVisibilityRows || rows) ? { ...object, '@context': rows || {} } : null
			return pickConditionalText(subtitle, data)
		},

		/**
		 * Headline for the set-up state.
		 *
		 * @return {string} e.g. "Humaniq is not installed".
		 */
		missingAppName() {
			return t('nextcloud-vue', '{app} is not installed', { app: this.requiredAppLabel })
		},

		/**
		 * Body for the set-up state, naming what the reader is NOT seeing.
		 *
		 * @return {string} The description.
		 */
		missingAppDescription() {
			return this.widgetTitle
				? t('nextcloud-vue', '{title} needs the {app} app. Install and enable it to see this.', {
						title: this.translateLabel(this.widgetTitle),
						app: this.requiredAppLabel,
					})
				: t('nextcloud-vue', 'Install and enable the {app} app to see this.', {
						app: this.requiredAppLabel,
					})
		},

		/**
		 * The app id as a display name — `humaniq` reads as `Humaniq`.
		 *
		 * @return {string} The capitalised app id.
		 */
		requiredAppLabel() {
			return this.requiredApp.charAt(0).toUpperCase() + this.requiredApp.slice(1)
		},

		/** @return {boolean} true for `type: 'data'`. */
		isData() {
			return isDataWidgetDef(this.widget)
		},

		/** @return {boolean} true for `type: 'related'`. */
		isRelated() {
			return isRelatedWidgetDef(this.widget)
		},

		/** @return {boolean} true for `type: 'object-geo'`. */
		isGeo() {
			return isGeoWidgetDef(this.widget)
		},

		/** @return {boolean} true for a registered integration leaf. */
		isIntegration() {
			return isIntegrationWidgetDef(this.widget)
		},

		/** @return {boolean} true for object-list / table / files. */
		isContentOnly() {
			return isContentOnlyWidgetDef(this.widget)
		},

		/**
		 * Whether a chart gets the titled card: on a card surface, with a title.
		 *
		 * @return {boolean}
		 */
		wrapsChart() {
			return !this.isBare && Boolean(this.widget) && this.widget.type === 'chart' && Boolean(this.widget.title)
		},

		/**
		 * Whether an app's own widget (from the consumer registry) gets the
		 * titled card: on a card surface outside a body grid cell, when its
		 * registry entry asks for it (`chrome: "card"`). Opt-in, because many
		 * app widgets already draw their own card.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-consumer-widget-on-a-card-surface-gets-the-titled-card
		 */
		wrapsConsumerWidget() {
			if (this.isBare || this.inGridCell || !this.widget || !this.widget.type || this.isContentOnly || this.isCard) {
				return false
			}
			const entry = (this.cnRegistry || {})[this.widget.type]
			if (!entry) {
				return false
			}
			return typeof entry === 'object' && entry.chrome === 'card'
		},

		/**
		 * Whether a library widget that draws its own title row gets an
		 * untitled card: on a card surface outside a body grid cell, when its
		 * registry entry owns its title and asks for the card.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/detail-page/spec.md
		 */
		wrapsSelfTitledWidget() {
			if (this.isBare || this.inGridCell || !this.widget || !this.widget.type || this.isContentOnly || this.isCard || this.wrapsConsumerWidget) {
				return false
			}
			const entry = getWidgetTypeEntry(this.widget.type)
			return Boolean(entry && entry.ownsTitle && entry.chrome === 'card')
		},

		/**
		 * Whether the self-titled widget in the card draws the manifest
		 * `headerActions` in its own title row: it declares a `headerActions`
		 * prop. Otherwise the untitled card drew them in a row of their own
		 * above the widget's title (PqKlant Activiteit).
		 *
		 * @return {boolean}
		 * @spec openspec/specs/widget-header-actions/spec.md#requirement-a-self-titled-widget-draws-its-header-actions-beside-its-title
		 */
		rendererDrawsHeaderActions() {
			if (!this.wrapsSelfTitledWidget || !this.renderer) {
				return false
			}
			const declared = resolveLazyComponent(this.renderer)?.props
			return Array.isArray(declared) ? declared.includes('headerActions') : Boolean(declared && Object.hasOwn(declared, 'headerActions'))
		},

		/**
		 * Whether a `sections` widget gets one titled card: on a card surface
		 * outside a body grid cell, with a title, and not in `cards` mode.
		 *
		 * @return {boolean}
		 */
		wrapsSections() {
			if (this.isBare || this.inGridCell || !this.widget || this.widget.type !== 'sections' || !this.widget.title) {
				return false
			}
			return !(this.widget.content && this.widget.content.cards)
		},

		/** @return {boolean} true when the registry entry declares `card`. */
		isCard() {
			return isCardWidgetDef(this.widget)
		},

		/**
		 * The registered renderer for a content-driven catalog type.
		 *
		 * @return {object|null} The component, or null.
		 */
		renderer() {
			// A `files` widget on a detail page belongs to THIS object's folder; the
			// placement-folder CnFilesWidget stays the dashboard widget. A consumer
			// registry entry for `files` still wins.
			if (this.widget && this.widget.type === 'files' && !(this.cnRegistry && this.cnRegistry.files) && this.register && this.schema) {
				return CnObjectFilesWidget
			}
			// Inside a dashboard's tabs the dashboard's resolution holds.
			const onDashboard = this.surface === 'app-dashboard' || this.surface === 'user-dashboard'
			return resolveRegistryRenderer(this.widget, this.cnRegistry, { typeAsWritten: onDashboard })
		},

		/**
		 * The integration descriptor behind an `integration` widget.
		 *
		 * @return {object|null} The provider, or null.
		 */
		integrationProvider() {
			if (!this.isIntegration || typeof this.getRegistryProvider !== 'function') {
				return null
			}
			return this.getRegistryProvider(this.widget.integrationId)
		},

		/**
		 * Whether an `integration` widget names a leaf the registry does not
		 * hold. Only asked when the host can look leaves up at all.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/integration-widget-mounts-leaves/spec.md#requirement-an-absent-leaf-says-it-is-not-available
		 */
		integrationAbsent() {
			return this.isIntegration && typeof this.getRegistryProvider === 'function' && !this.integrationProvider
		},

		/**
		 * The stand-in descriptor the empty state of an absent leaf draws: the
		 * widget's `appName` (else its `requiredApp`), icon and title.
		 *
		 * @return {{id: string, appName: string, label: string, icon: string}}
		 */
		absentIntegrationProvider() {
			const widget = this.widget || {}
			return {
				id: widget.integrationId || '',
				appName: widget.appName || (this.requiredApp ? this.requiredAppLabel : ''),
				label: this.translateLabel(widgetTitleOf(widget) || '') || widget.integrationId || '',
				icon: widget.icon || '',
			}
		},

		/**
		 * Whether the integration is a mount-mode leaf (ADR-066), rendered
		 * through CnLeafMountHost rather than as a component.
		 *
		 * @return {boolean} true for a mount-mode leaf.
		 */
		isMountIntegration() {
			const provider = this.integrationProvider
			return Boolean(provider)
				&& provider.renderMode === 'mount'
				&& typeof provider.mount === 'function'
				&& typeof provider.unmount === 'function'
		},

		/**
		 * Whether a mount-mode leaf gets the library card: on a card surface,
		 * grid cell included, when its descriptor asks for it (`chrome:
		 * "card"`). Opt-in, because a leaf that draws its own card would
		 * otherwise sit in two.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/integration-leaf-card/spec.md#requirement-a-mount-mode-leaf-can-take-the-library-card
		 */
		wrapsMountLeaf() {
			return !this.isBare && this.isMountIntegration && this.integrationProvider.chrome === 'card'
		},

		/**
		 * Whether a component-mode integration shows its full tab inside a card
		 * (`content.view: "tab"`), as a case's Parties card lists the people by
		 * role with their Link and New buttons.
		 *
		 * @return {boolean}
		 */
		wrapsLeafTab() {
			return !this.isBare
				&& this.isIntegration
				&& !this.isMountIntegration
				&& this.content.view === 'tab'
				&& Boolean(this.integrationProvider?.tab)
				&& typeof this.resolveRegistryTab === 'function'
		},

		/**
		 * The widget's title tone (`titleTone`): `side` titles its card as a
		 * side card in the board look.
		 *
		 * @return {string} `side`, or ''.
		 * @spec openspec/specs/widget-side-title-tone/spec.md#requirement-a-widget-can-be-titled-as-a-side-card
		 */
		widgetTitleTone() {
			return this.widget && this.widget.titleTone === 'side' ? 'side' : ''
		},

		/**
		 * The leaf card's title: the manifest's, else the descriptor's label.
		 *
		 * @return {string} The title in the user's language.
		 */
		/**
		 * The widget's manifest `headerActions` as buttons: gated on the
		 * record, dispatched through the page's dispatcher.
		 *
		 * @return {Array<object>} The buttons.
		 * @spec openspec/specs/widget-header-actions/spec.md#requirement-a-widget-declares-buttons-for-its-card-header
		 */
		declaredHeaderActions() {
			return resolveWidgetHeaderActions(this.widget, this.actionContext)
		},

		/**
		 * The widget's manifest `bodyActions` as buttons, for a leaf that draws
		 * them in its own button row ("Partij toevoegen" beside the contacts
		 * tab's Link and New buttons).
		 *
		 * @return {Array<object>} The buttons.
		 */
		declaredBodyActions() {
			return resolveWidgetHeaderActions(this.widget, this.actionContext, 'bodyActions')
		},

		/**
		 * What a header or body action resolves and dispatches with.
		 *
		 * @return {object} `{ object, objectId, translate, dispatch }`.
		 * @spec openspec/specs/card-state-notices/spec.md#requirement-a-detail-widget-declares-its-notices
		 */
		actionContext() {
			return {
				object: this.object || {},
				objectId: this.objectId,
				translate: (key) => this.translateLabel(key),
				recordEdit: this.cnRecordEdit,
				sidebar: this.objectSidebarState,
				dispatch: (action, extra = {}) => this.dispatchFromCard(action, extra),
			}
		},

		/**
		 * The card's notices: the manifest's `notices` (each with its own
		 * `visibleWhen`), then what this card's actions answered.
		 *
		 * @return {{list: Array<object>, object: object, objectId: string|number, dismiss: Function}} What the card draws.
		 * @spec openspec/specs/card-state-notices/spec.md#requirement-a-detail-widget-declares-its-notices
		 */
		widgetNotices() {
			const declared = this.widget && Array.isArray(this.widget.notices) ? this.widget.notices : []
			return {
				list: [...declared, ...this.runtimeNotices],
				object: this.object || {},
				objectId: this.objectId,
				dismiss: (notice) => {
					this.runtimeNotices = this.runtimeNotices.filter((entry) => entry !== notice)
				},
			}
		},

		leafCardTitle() {
			// An empty title is a card without one (a `titleWhen` entry that says so).
			if (this.widget && this.widget.title === '') {
				return ''
			}
			const title = widgetTitleOf(this.widget)
			return title ? this.translateLabel(title) : (this.integrationProvider?.label || '')
		},

		/** @return {string} The leaf card's icon: the manifest's, else the descriptor's. */
		leafCardIcon() {
			return this.widget?.icon || this.integrationProvider?.icon || ''
		},

		/**
		 * Whether this render is using a provider's widget as its bare surface.
		 *
		 * @return {boolean} True when bare AND the provider opted in.
		 */
		usesBareWidget() {
			return !!(this.isBare && this.integrationProvider?.bareWidget && this.integrationProvider?.widget)
		},

		/**
		 * The component for a component-mode integration leaf. Bare mode takes
		 * the provider's `tab`, which is its content without a card, unless the
		 * provider opted into `bareWidget`.
		 *
		 * Each branch resolves through the registry composable rather than
		 * reading `integrationProvider.widget` / `.tab`. The provider is the
		 * shared registry's entry, and its component objects belong to the
		 * bundle that registered it. For a lib-owned id registered by
		 * OpenRegister's bundle, that object renders under the wrong Vue: its
		 * `resolveComponent()` finds no current instance, so `NcButton` and
		 * `CnDetailCard` reach the DOM as literal `<ncbutton>` /
		 * `<cndetailcard>` elements, and a Files tab whose whole body sits
		 * inside that card looks empty. The resolvers hand back this bundle's
		 * own copy for lib-owned ids and the stored object for consumer ids.
		 *
		 * @return {object|null} The component, or null.
		 */
		integrationComponent() {
			if (!this.isIntegration) {
				return null
			}
			const id = this.widget.integrationId
			// `bareWidget` lets a provider say its WIDGET is already bare, so a
			// tab panel gets the widget surface instead of the sidebar one.
			// The default below (prefer `tab`) assumes every `widget` draws its
			// own card, which is not true: `notes`' widget is an adapter around
			// CnNotesCard, whose root carries no border, background or padding.
			// Preferring `tab` there swapped an inline compose textarea for the
			// sidebar's collapsed "Add note" button and dressed the panel in
			// sidebar CSS, which is what made the tabbed leaves look like they
			// had lost their styling. Opt-in rather than a blanket switch: the
			// other providers keep today's behaviour until each is checked.
			if (this.usesBareWidget && typeof this.resolveRegistryBaseWidget === 'function') {
				return this.resolveRegistryBaseWidget(id)
			}
			if (this.isBare && this.integrationProvider?.tab && typeof this.resolveRegistryTab === 'function') {
				return this.resolveRegistryTab(id)
			}
			if (typeof this.resolveRegistryWidget !== 'function') {
				return null
			}
			return this.resolveRegistryWidget(id, this.surface)
		},

		/**
		 * The object context every integration surface is handed.
		 *
		 * @return {object} `{ register, schema, objectId }`.
		 */
		derivedIntegrationContext() {
			return this.integrationContext || {
				register: this.register || '',
				schema: this.schema || this.objectType || '',
				objectId: this.objectId ? String(this.objectId) : '',
			}
		},

		/**
		 * Props for an integration widget or tab.
		 *
		 * The title is forwarded because `CnIntegrationCard`'s `cardTitle` falls
		 * back to the raw `integrationId` without it, so a widget the manifest
		 * calls "Class space" rendered as "talk". It is placed BEFORE `def.props`
		 * so an explicit per-widget prop still wins.
		 *
		 * @return {object} The prop bag.
		 */
		/**
		 * The widget's own `props` with their tokens resolved: `@objectId` and
		 * `@object.<field>` from the record, `@config.<key>` from the page's
		 * app config, at any depth. A manifest can so point an integration at
		 * another object than the page's, such as the decisions on the case a
		 * ticket became (`props: { objectId: "@object.caseReference" }`), and
		 * name that object's register and schema from the instance's
		 * configuration instead of as literals
		 * (`register: "@config.caseRegister"`).
		 *
		 * @return {object} The resolved prop bag, `{}` when the widget declares none.
		 */
		resolvedWidgetProps() {
			const declared = this.widget?.props
			if (!declared || typeof declared !== 'object' || Array.isArray(declared)) {
				return {}
			}
			return resolveDeepTokens(declared, {
				objectId: this.objectId,
				object: this.object,
				config: unwrapAppConfig(this.cnAppConfig),
				context: (this.cnDetailVisibilityRows && this.cnDetailVisibilityRows.value) || null,
			})
		},

		/**
		 * Whether a prop written as a token still has no value: the record is
		 * not loaded, it does not hold the field, or the app config does not
		 * hold the key. Only top-level props
		 * written as a token count; a literal empty string is the author's.
		 *
		 * @return {boolean} true while the widget must not mount.
		 */
		widgetPropsPending() {
			const declared = this.widget?.props
			if (!declared || typeof declared !== 'object' || Array.isArray(declared)) {
				return false
			}
			const resolved = this.resolvedWidgetProps
			return Object.keys(declared).some((key) => {
				const written = declared[key]
				if (typeof written !== 'string' || written.charAt(0) !== '@') {
					return false
				}
				const value = resolved[key]
				return value === undefined || value === null || value === ''
					|| (typeof value === 'string' && value.charAt(0) === '@')
			})
		},

		/**
		 * The object an integration is mounted for: the page's, unless the
		 * widget's `props` name another `register`, `schema` or `objectId`.
		 *
		 * @return {object} `{ register, schema, objectId }`.
		 */
		widgetIntegrationContext() {
			const context = { ...this.derivedIntegrationContext }
			const own = this.resolvedWidgetProps
			for (const key of ['register', 'schema', 'objectId']) {
				if (own[key] !== undefined && own[key] !== null && own[key] !== '') {
					context[key] = String(own[key])
				}
			}
			return context
		},

		/**
		 * The widget's title for a leaf that names its title `titleLabel`
		 * (contacts, notes, tasks, contact moments): without it the leaf
		 * printed its own default. Empty when the widget has no title, so the
		 * leaf keeps that default.
		 *
		 * @return {{titleLabel?: string}} The prop, or nothing.
		 * @spec openspec/specs/leaf-card-widget-title/spec.md#requirement-a-leaf-card-carries-the-widgets-title
		 */
		leafTitleLabel() {
			const title = this.translateLabel(this.widget?.title || '')
			return title ? { titleLabel: title } : {}
		},

		/**
		 * An integration widget's `labels` (prop name to text, or to a map of
		 * texts), translated in the host's language: a leaf cannot translate
		 * the host app's words.
		 *
		 * @return {object} Prop name to translated text or map.
		 * @spec openspec/specs/leaf-labels-in-the-host-language/spec.md#requirement-an-integration-widget-gives-its-leaf-labels-in-the-hosts-language
		 * @spec openspec/specs/record-widgets/spec.md#requirement-a-board-contact-row-can-lead-with-the-word-for-its-kind
		 */
		leafLabels() {
			const labels = this.widget?.labels
			if (!labels || typeof labels !== 'object' || Array.isArray(labels)) {
				return {}
			}
			const out = {}
			for (const [prop, text] of Object.entries(labels)) {
				if (typeof text === 'string') {
					out[prop] = this.translateLabel(text)
				} else if (text && typeof text === 'object' && !Array.isArray(text)) {
					out[prop] = Object.fromEntries(Object.entries(text)
						.filter(([, word]) => typeof word === 'string')
						.map(([key, word]) => [key, this.translateLabel(word)]))
				}
			}
			return out
		},

		integrationProps() {
			return {
				surface: this.surface,
				// Through the host's translate: an integration card (CnDetailCard)
				// prints its title as given.
				title: this.translateLabel(this.widget?.title || ''),
				...this.leafTitleLabel,
				...(this.widgetSubtitle ? { subtitle: this.translateLabel(this.widgetSubtitle) } : {}),
				// A provider opting into `bareWidget` is being rendered where the
				// tab strip already supplies the card and the title, so tell it to
				// drop its own. Without this the panel gets a titled card inside
				// the tabs card, repeating the label the open tab already shows.
				...(this.usesBareWidget ? { chromeless: true } : {}),
				...this.derivedIntegrationContext,
				...this.leafLabels,
				...this.resolvedWidgetProps,
			}
		},

		/**
		 * Props handed to a mount-mode leaf.
		 *
		 * @return {object} The mount prop bag.
		 */
		integrationMountProps() {
			return {
				surface: this.surface,
				title: this.translateLabel(this.widget?.title || ''),
				...this.leafTitleLabel,
				...this.derivedIntegrationContext,
				// The context follows the widget's own host, so a leaf that
				// reads `integrationContext.objectId` gets the same object as
				// one that reads `objectId`.
				integrationContext: this.widgetIntegrationContext,
				...this.leafLabels,
				...this.resolvedWidgetProps,
				// A carded leaf reports its title row and empty state here.
				...(this.wrapsMountLeaf ? { onHeader: this.onRendererHeader } : {}),
			}
		},

		/**
		 * Props for a catalog renderer: its content plus the object context, in
		 * the shape CnWidgetGrid merges on the v2 widgets[] path. `content`
		 * spreads last so explicit widget config still wins.
		 *
		 * @return {object} The prop bag.
		 */
		rendererProps() {
			const base = {
				content: this.content,
				objectId: this.objectId,
				register: this.register,
				schema: this.schema,
				objectData: this.object,
				objectType: this.objectType,
				store: this.store,
			}
			// A container widget renders other widgets, so it needs what a
			// surface knows and a leaf does not: the sibling definitions to
			// resolve its children against, and the context those children will
			// need. Handing this to every widget instead would put objects on
			// the DOM as stringified attributes for the ones that ignore them.
			if (this.isContainer) {
				Object.assign(base, {
					availableWidgets: this.availableWidgets,
					schemaObject: this.schemaObject,
					integrationContext: this.integrationContext,
					cnRegistry: this.cnRegistry,
					surface: this.surface,
				})
			}
			// The board look: a self-titled card (an audit trail, a calendar)
			// takes the manifest title, so the side column's History card says
			// what the board says instead of the widget's own default.
			const title = this.cardTitle
			if (title) {
				base.title = title
			}
			if (this.rendererDrawsHeaderActions) {
				base.headerActions = this.declaredHeaderActions
			}
			return { ...base, ...this.declaredContent, ...this.consumerWidgetProps }
		},

		/**
		 * Whether the widget is the app's own (a consumer registry entry).
		 *
		 * @return {boolean}
		 */
		isConsumerWidget() {
			const type = this.widget && this.widget.type
			return Boolean(type && this.cnRegistry && this.cnRegistry[type])
		},

		/**
		 * The props an app widget takes from its manifest `props`: literals,
		 * and `@objectId` / `@object.<field>` / `@config.<key>` /
		 * `@content.<path>` tokens. A token that does not resolve is left out,
		 * so the component's own default holds; only declared props pass.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-an-app-widget-takes-its-props-from-the-manifest
		 * @return {object} The prop bag, `{}` for any other widget.
		 */
		consumerWidgetProps() {
			const declared = this.widget?.props
			if (!this.isConsumerWidget || !declared || typeof declared !== 'object' || Array.isArray(declared)) {
				return {}
			}
			const bag = {}
			for (const [key, written] of Object.entries(declared)) {
				const value = typeof written === 'string' && written.startsWith('@content.')
					? getByPath(this.content || {}, written.slice('@content.'.length))
					: this.resolvedWidgetProps[key]
				if (value === undefined || value === null || (typeof value === 'string' && value.charAt(0) === '@')) {
					continue
				}
				bag[key] = value
			}
			return pickDeclaredProps(this.renderer, bag, this.widget.type)
		},

		/**
		 * Whether an app widget that asks for `@objectId` has none yet.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-an-app-widget-takes-its-props-from-the-manifest
		 * @return {boolean} true while the widget must not mount.
		 */
		consumerWidgetWaiting() {
			const declared = this.widget?.props
			if (!this.isConsumerWidget || !declared || typeof declared !== 'object') {
				return false
			}
			const asksForId = Object.values(declared).includes('@objectId')
			return asksForId && (this.objectId === null || this.objectId === undefined || this.objectId === '')
		},

		/**
		 * The content keys the renderer declares as props. An undeclared key
		 * would fall through as an attribute onto the renderer's root and could
		 * override a value the widget computes there; the whole content still
		 * arrives as `content`.
		 *
		 * `content.chartKind` is read as the chart's `type`, as the dashboard
		 * dispatcher reads it, so a chart placed on a detail page draws.
		 *
		 * @return {object} The declared content keys.
		 * @spec openspec/specs/widget-hosts/spec.md#requirement-a-widget-host-passes-only-the-keys-a-widget-declares
		 * @spec openspec/specs/widget-hosts/spec.md#requirement-a-detail-chart-reads-chartkind-as-its-type
		 */
		declaredContent() {
			let bindings = this.content
			if (bindings && typeof bindings === 'object' && bindings.chartKind !== undefined && bindings.type === undefined) {
				const { chartKind, ...rest } = bindings
				bindings = { ...rest, type: chartKind }
			}
			return pickDeclaredProps(this.renderer, bindings, this.widget?.type || '')
		},

		/**
		 * The title a self-titled renderer gets under the board look: the
		 * manifest title through the host's translate, else History for the
		 * activity widget. Empty outside the board look, in a tab panel, and
		 * when `content.title` already names the card.
		 *
		 * @return {string} The title, or ''.
		 * @spec openspec/specs/detail-labels-board-look/spec.md#requirement-a-side-card-takes-its-manifest-title
		 */
		cardTitle() {
			if (normalizeLook(this.cnLook) !== 'board' || this.isBare || !this.widget || this.isContentOnly || this.isCard) {
				return ''
			}
			// Only a renderer that takes a `title` prop: on any other the value
			// would land on its root element as a tooltip.
			const declared = resolveLazyComponent(this.renderer)?.props
			const takesTitle = Array.isArray(declared) ? declared.includes('title') : Boolean(declared && Object.hasOwn(declared, 'title'))
			if (!takesTitle) {
				return ''
			}
			if (typeof this.content.title === 'string' && this.content.title !== '') {
				return ''
			}
			const title = widgetTitleOf(this.widget)
			if (title) {
				return this.translateLabel(title)
			}
			return isActivityWidget(this.widget) ? t('nextcloud-vue', 'History') : ''
		},

		/**
		 * Whether the type declares itself a container (registry `container`).
		 *
		 * @return {boolean} true for a widget that renders other widgets.
		 */
		isContainer() {
			if (!this.widget?.type) {
				return false
			}
			const entry = getWidgetTypeEntry(this.widget.type)
			return Boolean(entry && entry.container === true)
		},

		/**
		 * Whether a catalog list widget offers the Add action (ADR-062:
		 * collections carry their create affordance in the card's Actions menu).
		 * Files widgets carry their own upload toolbar, so they are excluded.
		 *
		 * @return {boolean} true when Add should render.
		 */
		catalogAddEnabled() {
			if (!['object-list', 'table'].includes(this.widget?.type)) {
				return false
			}
			if (this.content.allowCreate === false) {
				return false
			}
			// A list locked by `editableWhen` offers no Add here either (the list
			// hides its own); locked while the record loads.
			const editable = this.content.editableWhen
			if (editable && typeof editable === 'object'
				&& (!this.object || typeof this.object !== 'object' || !evaluateVisibleWhenLocal(editable, this.object))) {
				return false
			}
			// A declared `createAction` shows only where its visibleWhen holds,
			// the same answer the list gives for its own Add buttons.
			return createActionState(this.content, this.object).visible
		},

		/**
		 * Whether the catalog Add is a button in the card's title row: the board
		 * look draws it there, right-aligned, instead of in the Actions menu and
		 * the list's footer bar.
		 *
		 * @spec openspec/specs/board-object-list-add-button/spec.md#requirement-the-board-look-draws-a-cards-add-as-a-title-row-button
		 * @return {boolean} true when the header button renders.
		 */
		catalogAddInHeader() {
			return this.catalogAddEnabled && !this.isBare && normalizeLook(this.cnLook) === 'board'
		},

		/**
		 * Whether the title-row Add is the board's tonal pill
		 * (`content.addVariant: "tonal"`, board PqLead "Product toevoegen").
		 *
		 * @spec openspec/specs/board-tonal-card-actions/spec.md#requirement-an-object-list-add-can-be-the-tonal-pill
		 * @return {boolean}
		 */
		catalogAddTonal() {
			return this.content?.addVariant === 'tonal'
		},

		/**
		 * Whether the catalog Add is an item of the card's Actions menu, as
		 * ADR-062 places it in the Nextcloud look.
		 *
		 * @spec openspec/specs/board-object-list-add-button/spec.md#requirement-the-board-look-draws-a-cards-add-as-a-title-row-button
		 * @return {boolean} true when the menu item renders.
		 */
		catalogAddInMenu() {
			return this.catalogAddEnabled && !this.catalogAddInHeader
		},

		/**
		 * A list's extra adds (`content.addActions`), drawn beside the catalog
		 * Add wherever it stands; none while a declared `createAction` replaces
		 * the list's create form.
		 *
		 * @spec openspec/specs/object-list/spec.md#requirement-a-list-can-offer-more-than-one-add
		 * @return {Array<{label: string, icon: string, createDefaults: object|null}>}
		 */
		catalogAddActions() {
			return listAddActions(this.content, this.catalogAddEnabled && !listCreateAction(this.content), this.cnTranslate)
		},

		/**
		 * Whether the widget's overflow Actions menu renders: the definition's
		 * own `showActions` when it is a boolean, else the surface's
		 * `showActions`.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps-3/spec.md#requirement-a-detail-page-can-drop-the-widget-actions-menu
		 * @return {boolean} true when the menu renders.
		 */
		actionsShown() {
			const own = this.widget && this.widget.showActions
			return typeof own === 'boolean' ? own : this.showActions
		},

		/**
		 * The card header rule, with the surface's layout-driven answer winning
		 * when it supplied one.
		 *
		 * @return {boolean} true when the wrapper header renders.
		 */
		effectiveShowCardTitle() {
			if (this.showCardTitle !== null) {
				return this.showCardTitle
			}
			if (this.widget?.title === '' && this.content.title === undefined) {
				return false
			}
			return this.widget?.title !== undefined || this.content.title !== undefined
		},

		/**
		 * Label for the catalog Add action: the createAction's label, else the
		 * list's own `addLabel`, as the list's Add reads it.
		 *
		 * @return {string}
		 */
		addLabel() {
			const action = listCreateAction(this.content)
			const label = action && typeof action.label === 'string' && action.label !== '' ? action.label : (typeof this.content.addLabel === 'string' ? this.content.addLabel : '')
			if (label !== '') {
				return typeof this.cnTranslate === 'function' ? this.cnTranslate(label) : label
			}
			return t('nextcloud-vue', 'Add')
		},

		/**
		 * The items THIS HOST offers to the surface, as opposed to the ones the
		 * widget inside it publishes.
		 *
		 * There is one: the catalog Add. It is drawn in the host's own card
		 * header, and that header only exists off a panel, so a Documents or
		 * Files tab simply had no way to add anything. The data widget's
		 * Metadata went the same way until it was published, and this is the
		 * same defect one widget type along.
		 *
		 * Empty off a panel, where the header draws the item itself and
		 * publishing would put it in two menus at once.
		 *
		 * @return {object[]} PanelAction descriptors.
		 */
		ownPanelActions() {
			if (!this.isBare || !this.catalogAddEnabled) {
				return []
			}
			return [{
				key: 'catalog-add',
				label: this.addLabel,
				icon: 'Plus',
				run: () => this.invokeCatalogAdd(),
			}]
		},
	},

	watch: {
		ownPanelActions: {
			handler() {
				this.publishOwnPanelActions()
			},
		},

		'widget.collapsed': {
			/**
			 * A new definition that says otherwise folds or opens the card again.
			 *
			 * @param {boolean|undefined} collapsed The definition's `collapsed`.
			 * @spec openspec/specs/detail-page/spec.md#requirement-a-detail-card-can-fold-to-its-header
			 */
			handler(collapsed) {
				this.cardFolded = collapsed === true
			},
		},
	},

	/**
	 * @spec openspec/specs/card-state-notices/spec.md#requirement-a-detail-widget-declares-its-notices
	 */
	mounted() {
		this.publishOwnPanelActions()
		subscribe(PAGE_NOTICE_CHANNEL, this.onPageNoticeEvent)
	},

	/**
	 * @spec openspec/specs/card-state-notices/spec.md#requirement-a-detail-widget-declares-its-notices
	 */
	beforeUnmount() {
		unsubscribe(PAGE_NOTICE_CHANNEL, this.onPageNoticeEvent)
		// A closed tab's panel can be torn down while the strip lives on, and an
		// item whose host is gone would call into nothing.
		if (this.panelActionSink) {
			this.panelActionSink.clear(this.widget?.id, 'host')
		}
	},

	methods: {
		/**
		 * The card's fold chevron was clicked.
		 *
		 * @param {boolean} folded Whether the card is now folded.
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-detail-card-can-fold-to-its-header
		 */
		onCardFold(folded) {
			this.cardFolded = folded === true
		},

		/**
		 * A notice raised on the page channel for this card (`widgetId`).
		 *
		 * @param {{notice?: object, widgetId?: string}} payload The event.
		 * @spec openspec/specs/card-state-notices/spec.md#requirement-a-detail-widget-declares-its-notices
		 */
		onPageNoticeEvent(payload) {
			const notice = payload && payload.widgetId && this.widget && payload.widgetId === this.widget.id
				? normalizeNotice(payload.notice, 'info')
				: null
			if (notice) {
				this.runtimeNotices = [notice]
			}
		},

		/**
		 * Dispatch an action run from this card, through the page dispatcher,
		 * with `showNotice` so an answer that asks for a notice lands in this
		 * card. The card's earlier answer goes when the next action runs.
		 *
		 * @param {object} action The action.
		 * @param {object} [extra] Extra dispatch context.
		 * @return {unknown} The dispatch result.
		 * @spec openspec/specs/card-state-notices/spec.md#requirement-an-action-answer-becomes-a-notice-in-its-card
		 */
		dispatchFromCard(action, extra = {}) {
			this.runtimeNotices = []
			const context = {
				showNotice: (notice) => {
					this.runtimeNotices = [...this.runtimeNotices, notice]
				},

				...extra,
			}
			return typeof this.cnDispatchAction === 'function'
				? this.cnDispatchAction(action, context)
				: dispatchAction(action, { router: this.$router || null, ...context })
		},

		/**
		 * The available widgets with the given ids, in that order, those whose
		 * `visibleWhen` holds against the record and its page context.
		 *
		 * @param {unknown} list The ids.
		 * @return {object[]}
		 */
		widgetsNamed(list) {
			const ids = Array.isArray(list) ? list : []
			if (ids.length === 0) {
				return []
			}
			const rows = this.cnDetailVisibilityRows ? this.cnDetailVisibilityRows.value : null
			const data = this.object ? { ...this.object, '@context': rows || {} } : null
			return ids
				.map((id) => (this.availableWidgets || []).find((def) => def && def.id === id))
				.filter((def) => def && (!def.visibleWhen || (data !== null && evaluateVisibleWhenLocal(def.visibleWhen, data))))
		},

		/**
		 * Take the header a content-only renderer, an app widget in the
		 * titled card, or a carded mount-mode leaf (`onHeader`) reports.
		 *
		 * @param {{link?: object|null, note?: string, action?: {label: string, icon?: string, run: () => unknown}|null, actions?: Array<{label: string, icon?: string, run: () => unknown}>, count?: number, empty?: {name: string, description?: string}|null}} header The header parts.
		 * @spec openspec/changes/screens-relation-pages/specs/relation-pages/spec.md#requirement-a-record-list-shows-the-objects-that-point-at-this-record
		 * @spec openspec/specs/integration-leaf-card/spec.md#requirement-a-carded-leaf-reports-its-count-actions-and-empty-state
		 */
		onRendererHeader(header) {
			const link = header && header.link && typeof header.link === 'object' ? header.link : null
			const note = header && typeof header.note === 'string' ? header.note : ''
			// A menu action (`items`) runs through its items.
			const runs = (action) => typeof action.run === 'function'
				|| (Array.isArray(action.items) && action.items.length > 0 && action.items.every((item) => item && item.label && typeof item.run === 'function'))
			const usable = (action) => action && action.label && runs(action)
			// `action` (one) and `actions` (several) both count, `action` first.
			const actions = [header && header.action, ...((header && Array.isArray(header.actions)) ? header.actions : [])].filter(usable)
			const pill = header && header.pill && typeof header.pill.label === 'string' && header.pill.label !== '' ? header.pill : null
			const count = header && Number.isFinite(header.count) ? header.count : null
			const empty = header && header.empty && typeof header.empty.name === 'string' && header.empty.name !== ''
				? { name: header.empty.name, description: typeof header.empty.description === 'string' ? header.empty.description : '' }
				: null
			// `subtitle`: a muted line under the card title (a task table's "1 open, 3 done").
			const subtitle = header && typeof header.subtitle === 'string' ? header.subtitle : ''
			// `menuActions`: items for the card's Actions menu instead of the title row.
			const menuActions = (header && Array.isArray(header.menuActions) ? header.menuActions : []).filter(usable)
			this.rendererHeader = { link, note, subtitle, actions, pill, count, empty, menuActions }
			if (this.isBare) {
				/**
				 * @event panel-header What the widget reported for a title row it
				 * does not have in bare chrome (`{ subtitle, actions, ... }`), for
				 * the surface (a tab panel heading) to draw.
				 */
				this.$emit('panel-header', this.rendererHeader)
			}
		},

		/**
		 * A manifest label through the host's translate; '' stays ''.
		 *
		 * @param {string} text The label as written in the manifest.
		 * @return {string} The label in the user's language.
		 * @spec openspec/specs/detail-labels-board-look/spec.md#requirement-detail-labels-read-in-the-users-language
		 */
		translateLabel(text) {
			if (typeof text !== 'string' || text === '') {
				return ''
			}
			return typeof this.cnTranslate === 'function' ? this.cnTranslate(text) : text
		},

		/**
		 * Re-key a call on the channel this host provides onto the one it holds.
		 * A widget publishes `set(items)`; a host nested in this one speaks the
		 * surface's `set(id, items, source)`. Items are always an array and an
		 * id never is, which tells the two apart.
		 *
		 * @param {Array} args The arguments as called.
		 * @param {'set'|'clear'} kind Which channel method was called.
		 * @return {Array} Arguments for the held channel.
		 */
		narrowPanelArgs(args, kind) {
			const id = this.widget?.id
			if (kind === 'set') {
				return Array.isArray(args[0])
					? [id, args[0], 'widget']
					: [id, args[1], args[2] || 'widget']
			}
			return [id, args.length > 1 ? (args[1] || 'widget') : 'widget']
		},

		/**
		 * Publish or withdraw this host's OWN items on the surface.
		 *
		 * Published under the `host` source so the widget inside the panel can
		 * publish its own without either replacing the other.
		 *
		 * @return {void}
		 */
		publishOwnPanelActions() {
			if (!this.panelActionSink) {
				return
			}
			const id = this.widget?.id
			if (!id) {
				return
			}
			if (this.ownPanelActions.length) {
				this.panelActionSink.set(id, this.ownPanelActions, 'host')
			} else {
				this.panelActionSink.clear(id, 'host')
			}
		},

		/**
		 * Re-emit the geo widget's save so the surface can reload the record.
		 *
		 * @param {object} geo The saved geometry.
		 * @return {void}
		 */
		onGeoSaved(geo) {
			/**
			 * @event geo-saved Emitted when the geo widget saved a geometry.
			 * @type {object}
			 */
			this.$emit('geo-saved', geo)
		},

		/**
		 * Re-emit the related widget's request to open an integration.
		 *
		 * @param {string} integrationId The integration to open.
		 * @return {void}
		 */
		onOpenIntegration(integrationId) {
			/**
			 * @event open-integration Emitted when the related widget asks to open an integration.
			 * @type {string}
			 */
			this.$emit('open-integration', integrationId)
		},

		/**
		 * Pass a registered component's unsaved-changes state up, so the tab
		 * strip around it can ask the page's leave guard first.
		 *
		 * @param {boolean} dirty Whether the component has unsaved changes.
		 * @spec openspec/changes/page-shell-custom-widget/specs/page-shell/spec.md#requirement-a-dirty-component-is-guarded-on-leave
		 */
		onDirty(dirty) {
			/**
			 * A registered component reported whether it has unsaved changes.
			 *
			 * @event dirty
			 * @type {boolean}
			 */
			this.$emit('dirty', dirty === true)
		},

		/**
		 * Pass a related-object click up; the page decides where it opens. Heard
		 * from the Related widget itself and from a registry widget that nests a
		 * host of its own (a Tabs widget with a Related tab).
		 *
		 * @param {object} raw The clicked object as the related widget holds it.
		 */
		onSelectObject(raw) {
			/**
			 * @event select-object A related object was clicked in the related widget. Payload is the raw object; its `@self` names the register and schema.
			 * @type {object}
			 */
			this.$emit('select-object', raw)
		},

		/**
		 * Delegate to the rendered list widget's own create affordance, so the
		 * card's Add action and the widget's footer button open the same form.
		 * An extra add (`content.addActions`) passes its `createDefaults`.
		 *
		 * @param {object|null} [defaults] The extra add's defaults.
		 * @return {void}
		 */
		invokeCatalogAdd(defaults = null) {
			const child = this.$refs.renderer
			const target = Array.isArray(child) ? child[0] : child
			if (defaults && target && typeof target.openCreateWith === 'function') {
				target.openCreateWith(defaults)
			} else if (target && typeof target.openCreate === 'function') {
				target.openCreate()
			}
		},
	},
}
</script>

<style scoped>
/* A leaf card in a narrow cell keeps its title and count: the title row
   wraps and the actions move under it instead of squeezing the title out. */
.cn-detail-page__leaf-card :deep(.cn-widget-wrapper__header) {
	flex-wrap: wrap;
}

.cn-detail-page__leaf-card :deep(.cn-widget-wrapper__header-left) {
	flex: 1 0 auto;
}

/* The count beside a card title: the grey 20px badge of the tab strip. */
.cn-detail-page__catalog-count {
	background-color: var(--color-border);
	border-radius: 10px;
	box-sizing: border-box;
	color: var(--color-main-text);
	display: inline-block;
	font-size: 12px;
	font-weight: 600;
	line-height: 20px;
	min-width: 20px;
	padding: 0 6px;
	text-align: center;
}

.cn-detail-widget-host,
.cn-detail-widget-host > * {
	height: 100%;
}

/* A bare host is a tab panel's body: it fills the panel and lets the panel
   scroll, rather than growing a second scroll region of its own. */
.cn-detail-widget-host--bare {
	min-height: 0;
}
</style>
