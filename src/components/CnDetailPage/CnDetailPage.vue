<!--
  CnDetailPage — Generic detail/overview page.

  The detail page equivalent of CnDashboardPage. Assembles a complete entity detail
  view from card-based sections, matching the dashboard visual style (rounded cards
  with headers). Uses a fixed declarative layout (no drag-and-drop).

  Features:
  - Header with back button, title, subtitle, and action buttons
  - Card-based content area (via default slot with CnDetailCard components)
  - Optional 12-column CSS grid layout mode (via layout + widgets props)
  - Optional right sidebar (CnObjectSidebar) for files, notes, tags, tasks, audit trail
  - Loading and error states
  - Edit mode toggle

  A simpler alternative to CnIndexPage for detail, stats, and overview pages.
  No multi-object table, no CRUD dialogs — just a clean layout with:
  - Header (title, description, icon, action buttons)
  - Loading / error / empty states
  - Statistics table section
  - Content sections via slots
-->
<template>
	<div
		class="cn-detail-page"
		:class="[{ 'cn-detail-page--with-side': showsSideColumn, 'cn-detail-page--card-buttons-regular': cardButtons === 'regular' }, boardClass]"
		data-testid="cn-detail-page"
		:style="{ maxWidth: maxWidth }">
		<!-- Skip link to the page's primary action. Off screen until it takes
		     focus, so it costs a sighted mouse user nothing and saves a
		     keyboard user every widget on the page. Targets the action the
		     page DECLARES rather than a guessed first button: a skip link
		     that lands somewhere arbitrary is worse than none, because it is
		     the one link a keyboard user is told to trust. -->
		<a
			v-if="effectivePrimaryLabel && !objectNotFound"
			:href="`#${primaryActionAnchorId}`"
			class="cn-detail-page__skip-link"
			data-testid="cn-detail-page-skip-link"
			@click="onSkipToPrimaryAction">
			{{ skipLinkLabel }}
		</a>

		<!-- Breadcrumb line (manifest `config.breadcrumb`): the list the record
		     belongs to, then the record itself as the current crumb. -->
		<CnBreadcrumbs
			v-if="breadcrumbCrumbs.length > 0 && !objectNotFound && !contentWithheld && (!isBoard || breadcrumbAbove)"
			class="cn-detail-page__breadcrumbs"
			:class="{ 'cn-detail-page__breadcrumbs--above': breadcrumbAbove }"
			:crumbs="breadcrumbCrumbs"
			:rootText="breadcrumbCrumbs[0].icon === undefined"
			:separator="breadcrumbAbove ? (breadcrumbSeparator || '/') : breadcrumbSeparator"
			data-testid="cn-detail-page-breadcrumbs" />
		<!-- Offline: the record is the copy downloaded to this device (manifest offline.takeAlong). -->
		<p v-if="takeAlongActive"
			class="cn-detail-page__offline-status"
			role="status"
			data-testid="cn-detail-page-offline">
			{{ takeAlongText }}
		</p>
		<!-- Header -->
		<div
			v-if="!objectNotFound && !contentWithheld"
			class="cn-detail-page__header"
			:class="[{ 'cn-detail-page__header--card': headerCard && !isBoard, 'cn-detail-page__header--with-widget': headerWidgetShown, 'cn-detail-page__header--board': isBoard, 'cn-detail-page__header--actions-below': actionsBelow, 'cn-detail-page__header--with-tile': headerTileShown, 'cn-detail-page__header--with-tabs': headerTabsShown }, headerStateClasses]"
			:data-header-state="headerStateNames.length > 0 ? headerStateNames.join(' ') : null"
			data-testid="cn-detail-page-header">
			<!-- Header (left block) — overridable via #header slot. Default
			     renders the icon + title + description. The right-hand
			     #actions slot remains separate so headerComponent and
			     actionsComponent can be replaced independently. -->
			<!--
				@slot header
				@description Replace the entire left header block (icon + title + description).
				@binding {string} title Page title.
				@binding {string} description Subtitle / description.
				@binding {string} icon MDI icon name resolved by CnIcon.
				@binding {number} icon-size Icon size in pixels.
			-->
			<slot
				name="header"
				:title="title"
				:description="description"
				:icon="icon"
				:iconSize="iconSize">
				<div class="cn-detail-page__header-left">
					<!--
						@slot icon
						@description Replace only the header icon (keeping the lib's title +
						description rendering). Default content: a `<CnIcon>` resolved from
						the `icon` prop.
					-->
					<slot name="icon">
						<CnIcon
							v-if="icon && !isBoard"
							:name="icon"
							:size="iconSize"
							class="cn-detail-page__icon" />
					</slot>
					<!-- A tile beside the record's name (manifest `config.headerTile`),
					     as kvk/DqCompany draws the company's building tile. -->
					<span
						v-if="headerTileShown"
						class="cn-detail-page__header-tile"
						aria-hidden="true"
						data-testid="cn-detail-page-header-tile">
						<CnIcon :name="headerTile.icon" :size="34" />
					</span>
					<div class="cn-detail-page__header-text">
						<!-- Type and status pills (manifest `config.typePill` /
						     `config.statusPill`). What kind of record this is and
						     where it stands, readable before the title. Nothing
						     renders for a page that declares neither. -->
						<div
							v-if="headerPills.length > 0 && !isBoard"
							class="cn-detail-page__pills"
							data-testid="cn-detail-page-pills">
							<CnStatusBadge
								v-for="pill in headerPills"
								:key="pill.key"
								:label="pill.label"
								:colorKey="pill.colorKey"
								:colorMap="pill.colorMap"
								:variant="pill.variant"
								:data-testid="`cn-detail-page-pill-${pill.key}`">
								<template v-if="pill.icon" #icon>
									<CnIcon :name="pill.icon" :size="14" class="cn-detail-page__pill-icon" />
								</template>
							</CnStatusBadge>
						</div>
						<!-- Ribbon of `api-call` header actions that say `ribbon: true`,
						     drawn beside the status pill instead of in the Actions menu. -->
						<CnActionButtons
							v-if="ribbonActionList.length > 0 && !isBoard"
							class="cn-detail-page__ribbon"
							:actions="ribbonActionList"
							data-testid="cn-detail-page-ribbon" />
						<!-- Type name as a small eyebrow above the record name, so
						     the header reads "the record" not "the kind of record"
						     (ADR-062). Only shown once the object resolves to a
						     display name that differs from the type label. -->
						<p
							v-if="typeEyebrow && showTypeEyebrow && !isBoard"
							class="cn-detail-page__type-eyebrow"
							data-testid="cn-detail-page-type-eyebrow">
							{{ typeEyebrow }}
						</p>
						<div v-if="displayTitle || showFollowToggle" class="cn-detail-page__title-row">
							<component
								:is="isBoard ? 'h1' : 'h2'"
								v-if="displayTitle"
								class="cn-detail-page__title"
								:title="displayTitle">
								{{ displayTitle }}
							</component>
							<!-- The one Follow control beside the title (manifest `config.follow`):
							     shown when the object carries `@self.watching`. There is no star:
							     a favourite is a follow with notifications off. The board look
							     draws it on a row of its own under the breadcrumb. -->
							<span
								v-if="showFollowToggle && !isBoard"
								class="cn-detail-page__interactions"
								data-testid="cn-detail-page-interactions">
								<CnFollowToggle v-bind="followToggleProps" />
							</span>
						</div>
						<!-- A line under the name filled from the record (manifest
						     `config.headerLine`), as the KVK case boards draw who filed
						     the case and when. -->
						<p
							v-if="headerLineText"
							class="cn-detail-page__header-line"
							data-testid="cn-detail-page-header-line">
							{{ headerLineText }}
						</p>
						<!-- Labelled facts under the name (manifest `config.headerFacts`),
						     as kvk/DqCompany draws its KVK number, main establishment
						     and visiting address. -->
						<dl
							v-if="headerFactRows.length > 0"
							class="cn-detail-page__header-facts"
							data-testid="cn-detail-page-header-facts">
							<div
								v-for="fact in headerFactRows"
								:key="fact.key"
								class="cn-detail-page__header-fact"
								:data-testid="`cn-detail-page-header-fact-${fact.key}`">
								<dt>{{ fact.label }}</dt>
								<dd>{{ fact.text }}</dd>
							</div>
						</dl>
						<!--
							@slot translation-badge
							@description Replace the default `CnTranslatedBadge` rendered when the
							resolved object's `_translationMeta.translatedFrom` is set. Receives
							`:object="resolvedObject"`. Default renders `<CnTranslatedBadge :object="resolvedObject" />`
							(which auto-hides when there's nothing to surface). See
							`openspec/changes/cn-detail-translation-aware-surfacing`.
						-->
						<slot name="translation-badge" :object="resolvedObject">
							<CnTranslatedBadge v-if="resolvedObject" :object="resolvedObject" />
						</slot>
						<p v-if="description" class="cn-detail-page__description">
							{{ resolvedDescription }}
						</p>
						<!-- Identifying field chips (manifest `config.headerFields`):
						     number, status, assignee, deadline. Absent without the key. -->
						<CnDetailHeaderChips
							v-if="shownHeaderFields.length > 0 && !isBoard"
							:fields="shownHeaderFields"
							:object="resolvedObject"
							:schema="currentSchema"
							:register="register"
							:plain="headerFieldsPlain"
							:translate="effectiveTranslate" />
						<!-- Declarative cross-schema summary chips (manifest
						     `config.summaryAggregates`). Count/sum/avg over a
						     related schema scoped to this object via @objectId. -->
						<CnSummaryAggregates
							v-if="summaryAggregates && summaryAggregates.length > 0"
							:aggregates="summaryAggregates" />
					</div>
				</div>
			</slot>
			<div class="cn-detail-page__header-actions">
				<!-- The page's view switch (`views`), unless a greeting header
				     widget on the page draws it. Its options control the view
				     region in the body. -->
				<CnSegmentedControl
					v-if="showsPageViewSwitch"
					class="cn-page-view-switch"
					:options="viewSwitchOptions"
					:modelValue="activeViewId"
					:ariaLabel="viewSwitchLabel"
					:controls="viewRegionId"
					data-testid="cn-detail-page-view-switch"
					@update:modelValue="selectView" />
				<!-- With `userLayout`, the user arranges the chosen view for
				     themselves: Arrange view makes its grid draggable, Done
				     stores the arrangement, Reset view returns the view to the
				     layout the app ships. -->
				<NcButton
					v-if="userLayout && viewUserLayoutOn && !viewIsEmpty"
					:variant="arrangingView ? 'primary' : 'secondary'"
					data-testid="cn-detail-page-arrange-view"
					@click="toggleArrangeView">
					<template #icon>
						<Check v-if="arrangingView" :size="20" />
						<Pencil v-else :size="20" />
					</template>
					{{ arrangingView ? t('nextcloud-vue', 'Done') : t('nextcloud-vue', 'Arrange view') }}
				</NcButton>
				<NcButton
					v-if="viewUserLayoutOn && arrangingView"
					variant="tertiary"
					data-testid="cn-detail-page-reset-view"
					@click="resetViewUserLayout()">
					<template #icon>
						<Restore :size="20" />
					</template>
					{{ t('nextcloud-vue', 'Reset view') }}
				</NcButton>
				<!-- Next and previous inside the list this record was opened
				     from. Rendered only when the address names that list: a
				     record reached by a bare link offers neither, rather than
				     stepping through an order nobody chose. Both ends say so
				     instead of wrapping. -->
				<div
					v-if="listNavigation && listNavigation.available"
					class="cn-detail-page__list-nav"
					data-testid="cn-detail-page-list-nav">
					<!-- With previousTo/nextTo the control is a link; a disabled
					     end drops `to` so it renders as a disabled button. -->
					<NcButton
						variant="tertiary"
						:disabled="listNavigation.isFirst"
						:to="listNavigation.isFirst ? undefined : (previousTo || undefined)"
						:aria-label="previousRecordLabel"
						:title="previousRecordLabel"
						data-testid="cn-detail-page-previous"
						@click="onListStep('previous-record', previousTo, $event)">
						<template #icon>
							<ChevronLeft :size="20" />
						</template>
					</NcButton>
					<span class="cn-detail-page__list-nav-position" data-testid="cn-detail-page-list-position">
						{{ listPositionLabel }}
					</span>
					<NcButton
						variant="tertiary"
						:disabled="listNavigation.isLast"
						:to="listNavigation.isLast ? undefined : (nextTo || undefined)"
						:aria-label="nextRecordLabel"
						:title="nextRecordLabel"
						data-testid="cn-detail-page-next"
						@click="onListStep('next-record', nextTo, $event)">
						<template #icon>
							<ChevronRight :size="20" />
						</template>
					</NcButton>
				</div>
				<!-- The action the page declares as its primary one, and the
				     target the skip link above lands on. -->
				<!-- With a "what now" card on the page the button lives in that
				     card, next to the checklist that explains it, and not here
				     as well: one primary button per page. -->
				<NcButton
					v-if="effectivePrimaryLabel && !showsNextStepCard && stagePrimaryOnTab"
					:id="primaryActionAnchorId"
					ref="primaryActionButton"
					variant="primary"
					:href="primaryActionHref || undefined"
					:target="primaryActionHref ? primaryActionTarget : undefined"
					:disabled="primaryActionDisabled"
					:title="primaryActionDisabledReason || undefined"
					data-testid="cn-detail-page-primary-action"
					@click="onPrimaryActionClick">
					<template v-if="primaryActionIconName" #icon>
						<CnIcon :name="primaryActionIconName" :size="20" />
					</template>
					{{ effectivePrimaryLabel }}
				</NcButton>
				<!-- The record source's own verbs (a task's claim, hand back,
				     complete), offered from the record's state. The ones a source
				     marks `menu` join the Actions menu instead. -->
				<NcButton
					v-for="verb in sourceVerbButtons"
					:key="`verb-${verb.id}`"
					variant="secondary"
					:disabled="sourceVerbBusy"
					:data-testid="`cn-detail-page-verb-${verb.id}`"
					@click="runSourceVerb(verb)">
					<template v-if="verb.icon" #icon>
						<CnIcon v-if="typeof verb.icon === 'string'" :name="verb.icon" :size="20" />
						<component :is="verb.icon" v-else :size="20" />
					</template>
					{{ verb.label }}
				</NcButton>
				<!-- Quick actions (manifest `config.quickActions`): the few
				     actions a handler reaches for on every record, always
				     visible. At most three, so the row cannot grow back into
				     the button wall the Actions menu replaced. -->
				<NcButton
					v-for="entry in quickActionEntries"
					:key="`quick-${entry.id}`"
					:variant="quickActionVariant(entry)"
					:class="quickActionClass(entry)"
					:href="entry.href || undefined"
					:target="entry.href ? (entry.linkTarget || undefined) : undefined"
					:disabled="entry.disabled"
					:title="(entry.disabled && entry.disabledReason) || undefined"
					:data-testid="`cn-detail-page-quick-${entry.id}`"
					@click="onPinnedActionClick(entry)">
					<template v-if="entry.iconName" #icon>
						<CnIcon :name="entry.iconName" :size="20" />
					</template>
					{{ entry.label }}
				</NcButton>
				<!-- Declarative lifecycle transitions (manifest
				     `config.lifecycleActions`). Status-gated; driven by the
				     object's x-openregister-lifecycle. They land in the Actions
				     menu below, since a record with several transitions filled
				     the header with buttons. -->
				<CnLifecycleActions
					v-if="showsLifecycleActions"
					:objectId="objectId"
					:object="currentObject"
					:config="lifecycleActions"
					:register="register"
					:schema="currentSchema"
					display="menu"
					@entries="lifecycleMenuEntries = $event"
					@transitioned="onTransitioned"
					@reload="onLifecycleReload" />
				<!-- Declarative header actions (#91 Wave 3): a manifest
				     `config.headerActions[]` dispatched with visibleWhen gating —
				     the object context this page provides drives `@objectId` /
				     `@object.<field>` tokens + local predicates (the shillinq
				     PaymentRunDetailActions contract).

				     They render as entries in the Actions menu below, not as a
				     row of buttons, which is what the manifest schema has always
				     said they are and what CnIndexPage already does with the same
				     key. A dossiq case declares twelve, and twelve buttons pushed
				     the record's own title down to a truncated stub. This
				     instance draws nothing itself; it owns the dialogs the
				     actions open and feeds the menu through `entries`. -->
				<CnActionButtons
					v-if="menuHeaderActionList.length > 0"
					:actions="menuHeaderActionList"
					display="menu"
					data-testid="cn-detail-page-header-actions"
					@entries="menuHeaderActions = $event"
					@created="onLifecycleReload" />
				<!--
					@slot actions
					@description Right-hand action surface in the page header (typically NcActions
					or buttons). Renders alongside (not inside) the `header` slot. Receives the
					resolved object context so an actionsComponent (resolved by CnPageRenderer)
					can act on the current record without re-fetching.
					@binding {object} object The resolved record.
					@binding {string} objectId The resolved object id.
					@binding {object} schema The resolved schema.
					@binding {string} objectType The resolved object type.
					@binding {object} store The effective object store.
					@binding {Function} openEditForm Opens this page's own record edit form. Lets an actions component put Edit inside ITS action cluster instead of leaving the page's button beside it — the page renders no button of its own once `showEditAction` is false, but this still opens the same dialog.
					@binding {boolean} canEditRecord Whether the page would render its own Edit button (`showEditAction` plus a record and schema to edit).
					@binding {object|null} can The record's rights (`@self.can`) on a page with `permissions`, else null.
				-->
				<slot
					name="actions"
					:object="resolvedObject"
					:objectId="objectId"
					:schema="currentSchema"
					:objectType="resolvedObjectType"
					:store="effectiveObjectStore"
					:openEditForm="openEditForm"
					:canEditRecord="canEditRecord"
					:can="recordCan" />
				<!-- Record edit (ADR-062): the detail page's own way to change the
				     record it is showing. Without it a `type:"detail"` page is
				     read-only and the ONLY edit surface is the modal launched
				     from the index table — which is why that modal could not
				     simply be removed. Opens the same schema-driven CnFormDialog
				     the index used, scoped to this record. -->
				<!-- Standalone unless `inlineActions` is set, in which case Edit
				     joins the header actions above and lands in the Actions menu
				     with them. Kept standalone by default so every existing
				     consumer's header is byte-identical. -->
				<NcButton
					v-if="canEditRecord && !foldsEditIntoActions"
					variant="secondary"
					:disabled="takeAlongActive"
					:title="takeAlongActive ? t('nextcloud-vue', 'Not available offline.') : undefined"
					data-testid="cn-detail-page-edit"
					:aria-label="editActionLabel"
					@click="openEditForm">
					<template #icon>
						<Pencil :size="20" />
					</template>
					{{ editActionLabel }}
				</NcButton>
				<!-- NB: no sidebar-toggle here — NcObjectSidebar/NcAppSidebar
				     renders its own open toggle (`.app-sidebar__toggle`) when
				     closed and an X (`.app-sidebar__close`) when open, so a custom
				     button would duplicate it. -->
				<!-- In-app edit button (ADR-041): icon-only, self-wires from CnAppRoot. -->
				<CnBuildiqEditButton />
				<!-- The record's own primary action (`primaryActionFrom`, a
				     case type's Record finding or Adopt) while a "what now" card
				     shows: the card keeps the stage's action (Next step) and the
				     record's primary closes the header row, as the boards draw
				     both (DqKlachten, DqSubsidie, DqAanbesteding). Without a card
				     the record's primary is the page's one primary button above. -->
				<NcButton
					v-if="headerRecordPrimaryEntry"
					variant="primary"
					:href="headerRecordPrimaryEntry.href || undefined"
					:target="headerRecordPrimaryEntry.href ? (headerRecordPrimaryEntry.linkTarget || undefined) : undefined"
					:disabled="headerRecordPrimaryEntry.disabled"
					:title="(headerRecordPrimaryEntry.disabled && headerRecordPrimaryEntry.disabledReason) || undefined"
					data-testid="cn-detail-page-record-primary"
					@click="onRecordPrimaryClick">
					<template v-if="headerRecordPrimaryEntry.iconName" #icon>
						<CnIcon :name="headerRecordPrimaryEntry.iconName" :size="20" />
					</template>
					{{ headerRecordPrimaryEntry.label }}
				</NcButton>
				<CnActionsMenu
					:showRefresh="menuShowsRefresh"
					:refreshing="effectiveRefreshing"
					:showRequestFeature="showRequestFeature && menuShowsHelpLinks"
					:showReportBug="showReportBug && menuShowsHelpLinks"
					:showDocumentation="showDocumentation && menuShowsHelpLinks"
					:actionsMenuLabel="boardMenuLabel"
					:variant="isBoard ? 'secondary' : undefined"
					:trailingChevron="isBoard"
					:placement="isBoard ? 'bottom-end' : 'bottom'"
					:hasPrimaryItems="headerMenuGroups.length > 0 || showMarkUnread || showOpenSidebar"
					:documentationUrl="documentationUrl"
					:docsAnchor="resolvedPageId"
					:documentationLabel="documentationLabel || undefined"
					:widgetId="resolvedPageId"
					:title="title"
					:surface="`detail:${resolvedPageId}`"
					refreshChannel="cn:page:refresh"
					testidBase="cn-detail-page"
					@refresh="onHeaderRefresh"
					@requestFeature="onHeaderRequestFeature">
					<template v-if="headerMenuGroups.length || showMarkUnread || showOpenSidebar" #primary-items>
						<!-- One block per group. A page that groups nothing has
						     a single captionless group, and renders exactly the
						     flat list it always did. -->
						<template v-for="(group, groupIndex) in headerMenuGroups">
							<NcActionSeparator
								v-if="groupIndex > 0"
								:key="`${group.key}-separator`" />
							<NcActionCaption
								v-if="group.label"
								:key="`${group.key}-caption`"
								:name="group.label"
								:data-testid="`cn-detail-page-action-group-${group.key}`" />
							<template v-for="entry in group.entries">
								<!-- An action that goes to a URL is a LINK. The browser
								     then supplies middle-click, "open in new tab" and the
								     semantics assistive tech announces, none of which a
								     click handler can. -->
								<NcActionLink
									v-if="entry.href"
									:key="`${entry.id}-link`"
									:href="entry.href"
									:target="entry.linkTarget || undefined"
									:data-testid="entry.testid"
									:data-cn-admin-tag="adminTagFor(group)"
									:style="adminTagStyle(group)">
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
									:title="entry.disabledReason || undefined"
									:description="(entry.disabled && entry.disabledReason) || undefined"
									:aria-pressed="entry.pressed === null ? null : String(entry.pressed)"
									:closeAfterClick="true"
									:data-cn-admin-tag="adminTagFor(group)"
									:style="adminTagStyle(group)"
									@click="entry.run()">
									<template v-if="entry.iconName || entry.iconClass" #icon>
										<CnIcon v-if="entry.iconName" :name="entry.iconName" :size="20" />
										<span v-else :class="entry.iconClass" />
									</template>
									{{ entry.label }}
								</NcActionButton>
							</template>
						</template>
						<!-- Mark as unread (record-unread-markers): offered when the
						     object carries @self.unread. -->
						<NcActionButton
							v-if="showMarkUnread"
							key="mark-unread"
							data-testid="cn-detail-page-mark-unread"
							:closeAfterClick="true"
							@click="onMarkUnread">
							<template #icon>
								<EyeOffOutline :size="20" />
							</template>
							{{ markUnreadLabel }}
						</NcActionButton>
						<!-- Board look: the sidebar's own open toggle is hidden (it sat
						     over the header's last button, where the board draws none), so
						     the menu opens it. -->
						<NcActionButton
							v-if="showOpenSidebar"
							key="open-sidebar"
							data-testid="cn-detail-page-open-sidebar"
							:closeAfterClick="true"
							@click="openSidebar">
							<template #icon>
								<DockRight :size="20" />
							</template>
							{{ openSidebarLabel }}
						</NcActionButton>
						<!-- Divides the page's own actions from the help links
						     below. With the help links switched off there is
						     nothing below to divide from. -->
						<NcActionSeparator v-if="menuShowsHelpLinks" />
					</template>
				</CnActionsMenu>
			</div>
			<!-- Row 2 of the board look's header (screens-detail-page-parity): the
			     pills, the breadcrumb, a middle dot, the meta line and the Follow
			     control, on the
			     ground under the title. The breadcrumb does not render above the
			     header in this look, so this is its only place. -->
			<div
				v-if="isBoard && showsHeaderRow2"
				class="cn-detail-page__header-row2"
				data-testid="cn-detail-page-header-row2">
				<div
					v-if="headerPills.length > 0"
					class="cn-detail-page__pills"
					data-testid="cn-detail-page-pills">
					<CnStatusBadge
						v-for="pill in headerPills"
						:key="pill.key"
						:label="pill.label"
						:colorKey="pill.colorKey"
						:colorMap="pill.colorMap"
						:variant="pill.variant"
						:data-testid="`cn-detail-page-pill-${pill.key}`">
						<template v-if="pill.icon" #icon>
							<CnIcon :name="pill.icon" :size="14" class="cn-detail-page__pill-icon" />
						</template>
					</CnStatusBadge>
				</div>
				<!-- Ribbon of `api-call` header actions that say `ribbon: true`,
					     drawn beside the status pill instead of in the Actions menu. -->
				<CnActionButtons
					v-if="ribbonActionList.length > 0 && isBoard"
					class="cn-detail-page__ribbon"
					:actions="ribbonActionList"
					data-testid="cn-detail-page-ribbon" />
				<CnBreadcrumbs
					v-if="breadcrumbInRow2"
					class="cn-detail-page__breadcrumbs cn-detail-page__breadcrumbs--row2"
					:crumbs="breadcrumbCrumbs"
					:rootText="breadcrumbCrumbs[0].icon === undefined"
					:separator="breadcrumbSeparator || '/'"
					data-testid="cn-detail-page-breadcrumbs" />
				<CnDetailHeaderChips
					v-if="shownHeaderFields.length > 0"
					:fields="shownHeaderFields"
					:object="resolvedObject"
					:schema="currentSchema"
					:register="register"
					:plain="headerFieldsPlain"
					:translate="effectiveTranslate" />
				<span
					v-if="(breadcrumbInRow2 || shownHeaderFields.length > 0) && headerMetaText"
					class="cn-detail-page__header-dot"
					aria-hidden="true"
					data-testid="cn-detail-page-header-dot">&middot;</span>
				<span
					v-if="headerMetaText"
					class="cn-detail-page__header-meta"
					data-testid="cn-detail-page-header-meta">{{ headerMetaText }}</span>
			</div>
			<!-- Row 3 of the board look's header: the Follow control under the
			     breadcrumb, clear of the title row and its actions (DqZaak
			     "Volgen"). -->
			<div
				v-if="isBoard && showFollowToggle"
				class="cn-detail-page__header-row3"
				data-testid="cn-detail-page-header-row3">
				<span
					v-if="presenceSentence"
					class="cn-detail-page__presence"
					data-testid="cn-detail-page-presence">
					<CnPresenceAvatars
						:present="presentOthers"
						:max="3"
						:size="24"
						:showLabel="false" />
					<span>{{ presenceSentence }}</span>
					<span aria-hidden="true">·</span>
				</span>
				<span class="cn-detail-page__interactions" data-testid="cn-detail-page-interactions">
					<CnFollowToggle v-bind="followToggleProps" />
				</span>
			</div>
			<!-- A widget inside the header (manifest `config.headerWidget`), on
			     a row of its own under the title and the actions: the stages
			     bars of the board's case card. Drawn without a card of its own,
			     and taken out of the body grid. Nothing renders without the
			     key. -->
			<div
				v-if="headerWidgetShown"
				class="cn-detail-page__header-widget"
				data-testid="cn-detail-page-header-widget">
				<!--
					@slot `widget-${headerWidgetDef.id}`
					@description The same per-widget slot the body grid and the side
					column offer, for the widget placed in the header
					(`headerWidget`). Same name and same bindings.
				-->
				<slot
					:name="`widget-${headerWidgetDef.id}`"
					:item="{ id: headerWidgetDef.id, widgetId: headerWidgetDef.id }"
					:widget="titled(headerWidgetDef)"
					:objectId="objectId"
					:object="resolvedObject"
					:objectData="resolvedObject"
					:objectType="resolvedObjectType"
					:register="register"
					:schema="schema">
					<CnDetailWidgetHost
						:widget="titled(headerWidgetDef)"
						chrome="bare"
						:objectId="objectId"
						:object="currentObject"
						:objectType="resolvedObjectType"
						:schemaObject="currentSchema"
						:register="register"
						:schema="schema"
						:store="effectiveObjectStore"
						:surface="surface"
						:integrationContext="effectiveIntegrationContext"
						:hideEmpty="hideEmpty"
						:cnRegistry="cnRegistry"
						:availableWidgets="titledWidgets"
						@geoSaved="onGeoSaved"
						@openIntegration="onAutoBodyOpenIntegration"
						@selectObject="onRelatedObjectSelect" />
				</slot>
			</div>
			<!-- The body's tab strip at the foot of the header card
			     (`tabsInHeader`, kvk/DqCompany). The `tabs` widget keeps its
			     panels and its open tab; a click here opens the tab there. -->
			<div
				v-if="headerTabsShown"
				class="cn-detail-page__header-tabs"
				data-testid="cn-detail-page-header-tabs">
				<div
					class="cn-detail-page__header-tablist"
					role="tablist"
					:aria-label="headerTabs.ariaLabel || null"
					@keydown="onHeaderTabsKeydown">
					<button
						v-for="{ tab, index } in headerStripTabs"
						:key="tab.key"
						type="button"
						role="tab"
						class="cn-detail-page__header-tab"
						:class="{ 'cn-detail-page__header-tab--active': index === headerTabs.activeIndex }"
						:aria-selected="index === headerTabs.activeIndex ? 'true' : 'false'"
						:tabindex="index === headerTabs.activeIndex ? 0 : -1"
						:disabled="tab.disabled || null"
						:data-testid="`cn-detail-page-header-tab-${tab.key}`"
						@click="chooseHeaderTab(index)">
						<!-- The space before the count keeps the name "Vestigingen 1". -->
						{{ tab.label }} <span
							v-if="tab.count !== null && tab.count !== undefined && tab.count !== ''"
							class="cn-detail-page__header-tab-count"
							:aria-hidden="tab.countLabel ? 'true' : null">{{ tab.count }}</span><span
								v-if="tab.countLabel && tab.count !== null && tab.count !== undefined && tab.count !== ''"
								class="hidden-visually">{{ tab.countLabel }}</span>
					</button>
				</div>
				<!-- The tabs marked `overflow` (other than the open one) stay
				     under More at the strip's end, as in the widget's own strip. -->
				<NcActions
					v-if="headerMoreTabs.length"
					:forceMenu="true"
					:forceName="true"
					:menuName="headerMoreLabel"
					:aria-label="headerMoreLabel"
					variant="tertiary"
					class="cn-detail-page__header-tabs-more"
					data-testid="cn-detail-page-header-tabs-more">
					<NcActionButton
						v-for="{ tab, index } in headerMoreTabs"
						:key="tab.key"
						:disabled="tab.disabled || null"
						:closeAfterClick="true"
						:data-testid="`cn-detail-page-header-more-tab-${tab.key}`"
						@click="chooseHeaderTab(index)">
						{{ headerMoreTabLabel(tab) }}
					</NcActionButton>
				</NcActions>
			</div>
		</div>

		<!-- The locked card, under the title, for ANY active lock — not only a
		     remote one. It used to be suppressed when the current user held the
		     lock, which meant the one person who could do something about a
		     stale lock was also the only person the UI never told about it.
		     The card carries the tone: an error for somebody else's lock, a
		     neutral notice plus Unlock for your own. -->
		<CnLockedBanner
			v-if="lockState && lockState.locked.value"
			:lockedBy="lockState.lockedBy.value"
			:lockedByMe="lockState.lockedByMe.value"
			:expiresAt="lockState.expiresAt.value"
			:unlocking="releasingLock"
			@unlock="onReleaseLock" />

		<!-- The sentence a refused acquire left behind. Shown SEPARATELY from
		     the banner above and not folded into it: a refused acquire does not
		     refresh the cached object, so `@self.locked` is still whatever the
		     last read said and the banner may not have appeared yet. This
		     carries the server's own message, which names the holder. -->
		<p
			v-if="editLockRefusal"
			class="cn-detail-page__lock-refusal"
			role="alert"
			data-testid="cn-detail-page-lock-refusal">
			{{ editLockRefusal }}
		</p>

		<!-- The "what now" card (manifest `config.nextStep`): what this stage
		     still needs, next to the button that takes the step. Above the
		     body and the side column, at the full width of both. Hidden for a
		     stage that declares no checklist. -->
		<CnNextStepCard
			v-if="showsNextStepCard"
			class="cn-detail-page__next-step"
			:title="nextStepCard.title"
			:titleTag="isBoard ? 'h2' : 'h3'"
			:items="nextStepCard.items"
			:after="nextStepCard.after"
			:afterTitle="nextStepCard.afterTitle"
			data-testid="cn-detail-page-next-step">
			<template v-if="effectivePrimaryLabel" #action>
				<NcButton
					:id="primaryActionAnchorId"
					ref="primaryActionButton"
					variant="primary"
					:href="primaryActionHref || undefined"
					:target="primaryActionHref ? primaryActionTarget : undefined"
					:disabled="primaryActionDisabled"
					:title="primaryActionDisabledReason || undefined"
					data-testid="cn-detail-page-primary-action"
					@click="onPrimaryActionClick">
					<template v-if="primaryActionIconName" #icon>
						<CnIcon :name="primaryActionIconName" :size="20" />
					</template>
					{{ effectivePrimaryLabel }}
				</NcButton>
			</template>
		</CnNextStepCard>

		<!-- The band (manifest `config.band`): a row of widgets across the whole
		     page, above the body and the side column (PtPortal: the traffic
		     figures and the start-page notice). Each entry takes `span`
		     twelfths of the row and the row wraps. -->
		<div
			v-if="showsBand"
			class="cn-detail-page__band"
			:class="{ 'cn-detail-page__band--compact': bandDensity === 'compact' }"
			data-testid="cn-detail-page-band">
			<!-- The page filters (`config.pageFilters`), right-aligned above the
			     band's widgets; each writes the page's workspace context. -->
			<div
				v-if="detailPageFilters.length > 0"
				class="cn-detail-page__page-filters"
				data-testid="cn-detail-page-page-filters">
				<template v-for="pf in detailPageFilters" :key="pf.key">
					<div v-if="pf.control === 'segmented'" class="cn-detail-page__page-filter">
						<span v-if="pf.label" class="cn-detail-page__page-filter-label">{{ effectiveTranslate(pf.label) }}</span>
						<CnSegmentedControl
							size="compact"
							mode="toggle"
							:options="pageFilterSegments(pf)"
							:modelValue="workspaceContext[pf.key]"
							:ariaLabel="pf.label ? effectiveTranslate(pf.label) : pf.key"
							:data-testid="'cn-page-filter-' + pf.key"
							@update:modelValue="onPageFilterChange(pf, $event)" />
					</div>
					<label v-else class="cn-detail-page__page-filter">
						<span v-if="pf.label" class="cn-detail-page__page-filter-label">{{ effectiveTranslate(pf.label) }}</span>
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
			<div
				v-for="entry in bandWidgets"
				:key="`band-${entry.widget.id}`"
				class="cn-detail-page__band-item"
				:class="{ 'cn-detail-page__band-item--full': entry.span === 12 }"
				:style="{ '--cn-band-span': entry.span }"
				:data-testid="`cn-detail-page-band-${entry.widget.id}`">
				<!--
					@slot `widget-${widget.id}`
					@description The same per-widget slot the body grid and the side
					column offer, for a widget placed in the band.
				-->
				<slot
					:name="`widget-${entry.widget.id}`"
					:item="{ id: entry.widget.id, widgetId: entry.widget.id }"
					:widget="titled(entry.widget)"
					:objectId="objectId"
					:object="resolvedObject"
					:objectData="resolvedObject"
					:objectType="resolvedObjectType"
					:register="register"
					:schema="schema">
					<CnDetailWidgetHost
						:widget="titled(entry.widget)"
						:chrome="entry.chrome"
						:showCardTitle="entry.showTitle"
						:showActions="effectiveShowWidgetActions"
						:objectId="objectId"
						:object="currentObject"
						:objectType="resolvedObjectType"
						:schemaObject="currentSchema"
						:register="register"
						:schema="schema"
						:store="effectiveObjectStore"
						:surface="surface"
						:integrationContext="effectiveIntegrationContext"
						:hideEmpty="hideEmpty"
						:cnRegistry="cnRegistry"
						:availableWidgets="titledWidgets" />
				</slot>
			</div>
		</div>

		<!-- Not-found state: the record behind the address does not exist. -->
		<div v-if="objectNotFound" class="cn-detail-page__not-found" data-testid="cn-detail-page-not-found">
			<!--
				@slot not-found
				@description Replace the default not-found surface, shown instead of the
				header and body when the schema-driven fetch answers 404.
				@binding {object|string} target Router location of the back button.
			-->
			<slot name="not-found" :target="notFoundTarget">
				<NcEmptyContent :name="notFoundLabels.name" :description="notFoundLabels.description">
					<template #icon>
						<FileQuestionOutline :size="48" />
					</template>
					<template v-if="$router" #action>
						<NcButton
							variant="primary"
							data-testid="cn-detail-page-not-found-back"
							:to="notFoundTarget">
							<template #icon>
								<ArrowLeft :size="20" />
							</template>
							{{ notFoundButtonLabel }}
						</NcButton>
					</template>
				</NcEmptyContent>
			</slot>
		</div>

		<!-- Access purpose (`accessPurpose`): nothing of the record shows until
		     the reader has stated why they open it and the purpose is recorded.
		     While the page cannot tell yet whether the record asks, it shows the
		     loading icon, not the dialog. -->
		<div v-else-if="contentWithheld" class="cn-detail-page__access-purpose" data-testid="cn-detail-page-access-purpose">
			<CnAccessPurposeDialog
				v-if="accessPurposeAsking && accessPurposeRequired && !accessPurposeChecking"
				:title="accessPurposeText('title')"
				:description="accessPurposeText('description')"
				:options="accessPurposeOptions"
				:loading="accessPurposeBusy"
				:error="accessPurposeError"
				@submit="recordAccessPurpose"
				@cancel="accessPurposeAsking = false" />
			<NcEmptyContent
				v-else-if="accessPurposeRequired && !accessPurposeChecking"
				:name="accessPurposeText('closedTitle') || t('nextcloud-vue', 'State a purpose to open this')"
				:description="accessPurposeText('closedDescription') || t('nextcloud-vue', 'This record holds special categories of personal data. It opens once your purpose is recorded.')"
				data-testid="cn-detail-page-access-purpose-refused">
				<template #action>
					<NcButton variant="primary" data-testid="cn-detail-page-access-purpose-ask" @click="accessPurposeAsking = true">
						{{ accessPurposeText('closedAction') || t('nextcloud-vue', 'State a purpose') }}
					</NcButton>
				</template>
			</NcEmptyContent>
			<NcLoadingIcon v-else :size="32" :name="loadingLabel" />
		</div>

		<!-- Loading state -->
		<div v-else-if="showLoadingState" class="cn-detail-page__loading">
			<NcLoadingIcon :size="32" />
			<span>{{ loadingLabel }}</span>
		</div>

		<!-- Error state -->
		<div v-else-if="error" class="cn-detail-page__error">
			<!--
				@slot error
				@description Replace the default `<NcEmptyContent>` error surface. Default
				content uses `errorMessage` + an MDI alert icon + an optional retry button.
			-->
			<slot name="error">
				<NcEmptyContent :name="errorMessage">
					<template #icon>
						<AlertCircleOutline :size="48" />
					</template>
					<template #action>
						<NcButton v-if="onRetry" variant="primary" @click="onRetry">
							<template #icon>
								<Refresh :size="20" />
							</template>
							{{ retryLabel }}
						</NcButton>
						<!--
							@slot error-actions
							@description Extra buttons rendered inside the default error
							surface's action area, after the (optional) Retry button.
						-->
						<slot name="error-actions" />
					</template>
				</NcEmptyContent>
			</slot>
		</div>

		<!-- Empty state -->
		<div v-else-if="empty" class="cn-detail-page__empty">
			<!--
				@slot empty
				@description Replace the default empty-state `<NcEmptyContent>` surface.
			-->
			<slot name="empty">
				<NcEmptyContent :name="emptyLabel">
					<template #icon>
						<InformationOutline :size="48" />
					</template>
					<template #action>
						<!--
							@slot empty-actions
							@description Buttons rendered inside the default empty-state
							action area.
						-->
						<slot name="empty-actions" />
					</template>
				</NcEmptyContent>
			</slot>
		</div>

		<!-- Main content -->
		<div v-else class="cn-detail-page__body">
			<div v-if="$slots['before-body'] || $slots['before-body']" class="cn-detail-page__before-body">
				<!--
					@slot before-body
					@description Content rendered at the top of the body, above the grid
					layout / stats / schema-driven auto-body (Data + Related). Use it to
					surface page-level widgets (e.g. a KPI/insights dashboard) in the body
					below the header+actions line without suppressing the auto Data/Related
					sections (which a `default` slot override would).
					@binding {object} object The resolved record.
					@binding {object} schema The resolved schema.
					@binding {string} objectType The resolved object type.
					@binding {string} objectId The resolved object id.
					@binding {object} store The effective object store.
				-->
				<slot
					name="before-body"
					:object="resolvedObject"
					:schema="currentSchema"
					:objectType="resolvedObjectType"
					:objectId="objectId"
					:store="effectiveObjectStore" />
			</div>

			<!-- Declarative in-body sections, `placement: "before-body"` —
			     above the grid / stats / auto-body. -->
			<CnBodySections
				v-if="hasBodyWidgets"
				:sections="bodyWidgets"
				:context="sectionContext"
				placement="before-body"
				data-testid="cn-detail-body-sections-before-body" />

			<!-- A body supplied whole by the host (CnPageRenderer hosts a page's
			     ADR-036 `widgets[]` here, #1265). It owns the body: no auto
			     Data + Related grid and no create form beside it. -->
			<div v-if="hasBodySlot" class="cn-detail-page__body-slot" data-testid="cn-detail-page-body-slot">
				<!--
					@slot body
					@description Replaces the whole body (grid, auto Data + Related,
					create form) with the host's own content while the header, actions,
					sidebar and page states stay. CnPageRenderer puts a page's
					page-level body widgets here.
					@binding {object} object The resolved record.
					@binding {object} schema The resolved schema.
					@binding {string} objectId The resolved object id.
				-->
				<slot
					name="body"
					:object="resolvedObject"
					:schema="currentSchema"
					:objectId="objectId" />
			</div>

			<!-- Adjustable widget grid (GridStack). The detail body is, at its
			     core, a real drag/resize grid: by default it is seeded with the
			     schema-driven Data + Related widgets (see `bodyGridLayout`), but in
			     Buildiq edit mode widgets can be moved, resized, configured and
			     added. Explicit `layout` + `widgets` props (manifest grid pages)
			     feed the same engine, so hand-authored grid pages also become
			     draggable. -->
			<!-- :key remounts the grid when in-app edit mode flips (ADR-041):
			     the manifest is raw (non-reactive) until useManifestEditor
			     observes it in place, so a grid mounted pre-edit never
			     subscribed to the layout/widgets arrays — in-place pushes
			     (Add widget) keep the same array identity and can't re-render
			     it. One remount per edit flip re-subscribes it. -->
			<!-- One grid per section: the body grid, then the chosen view
			     (`views`) in a region the view switch controls. A view grid is
			     keyed on its view, so switching mounts the other view's grid. -->
			<CnDashboardGrid
				v-for="section in bodyGridSections"
				:key="`cn-detail-grid-${section.key}-${section.editable ? 'editing' : 'live'}`"
				v-bind="section.attrs"
				:layout="section.layout"
				:editable="section.editable"
				:columns="12"
				:columnOpts="bodyColumnOpts"
				:float="gridFloat"
				:marginBottom="isBoard ? 8 : null"
				class="cn-detail-page__grid"
				@layoutChange="section.view ? onViewLayoutChange($event) : onBodyLayoutChange($event)">
				<template #widget="{ item }">
					<!-- A cell mounts its widget only once it comes within a
					     viewport height of the screen (CnDetailGridCell), so a
					     page open fetches for the cards in view, not for every
					     card below the fold. -->
					<CnDetailGridCell
						class="cn-detail-page__grid-item"
						:class="{ 'cn-detail-page__grid-item--fit': !!item.sizeToContent }"
						:aria-labelledby="showGridTitle(item) ? `widget-title-${item.id}` : undefined"
						:eager="gridCellEager(item, section)"
						:minHeight="item.sizeToContent ? gridCellMinHeight(item) : 0">
						<!-- In-app edit overlay (ADR-041): a configure cog appears on
						     EVERY grid widget while the page is in Buildiq edit mode,
						     as it does on CnDashboardPage. It was gated on the type
						     having a registered config form, which left a `custom`
						     widget and an `integration` leaf with no cog at all: they
						     could be dragged and resized but never configured or
						     removed, because the modal's own Delete affordance is the
						     only way off the page. The modal already handles a type
						     without a form (title, icon, style, delete), so the gate
						     bought nothing. -->
						<div v-if="showsCog(item)" class="cn-detail-page__widget-edit">
							<NcButton variant="tertiary" :aria-label="t('nextcloud-vue', 'Configure widget')" @click="configureWidget(item)">
								<template #icon>
									<Cog :size="18" />
								</template>
							</NcButton>
						</div>
						<!-- Section heading ONLY for consumer-supplied bare-content slots.
						     Built-in widgets (data / related / integration / catalog)
						     render their own titled card header, so a grid <h3> here would
						     duplicate the title above the widget. -->
						<component :is="isBoard ? 'h2' : 'h3'"
							v-if="showGridTitle(item)"
							:id="`widget-title-${item.id}`"
							class="cn-detail-page__widget-title">
							{{ gridTitle(item) }}
						</component>
						<!--
							@slot `widget-${item.widgetId}`
							@description Per-widget slot whose name is `widget-<widgetId>`. Use
							it to inject custom widget content into a grid slot. Default
							fallback renders a registry widget: `type: 'data'` renders the
							schema-driven data widget; `type: 'related'` the related-objects
							widget; `type: 'integration'` resolves from the integration
							registry; any other content-driven catalog type (stat / chart /
							delta / gauge / object-list / …) renders its registered renderer.

							The page's object context is bound alongside the widget
							descriptor because a `type: "custom"` widget is not a template —
							CnPageRenderer mounts the mapped component as
							`<component v-bind="slotProps" />`, so whatever THIS slot binds
							IS that widget's entire prop set. Binding only `item`/`widget`
							therefore left every custom widget that declares `objectId`
							sitting on its own `default: ''` — and an empty id does not
							error, it widens the widget's OpenRegister filter to the whole
							collection (decidiq#968: a voting-round panel filtering on
							`relations.motion: ''` listed every round in the instance, so a
							vote could be cast against another motion's round). Widgets that
							declare none of these props are unaffected — this is purely
							additive.

							`objectId` is bound from the PROP, never read back off the loaded
							record: `currentObject` / `resolvedObject` are themselves keyed by
							`objectId`, and the record is null for the first frames of a
							detail page — the same "the record has not arrived yet" race
							`editFormAwaitingRecord` guards (#850). The route param reaches
							the prop through CnPageRenderer, which maps `params.id` →
							`objectId`, so the id is there on the first render while `object`
							is not.
							@binding {object} item Layout item descriptor.
							@binding {object} widget Resolved widget definition.
							@binding {string|number} objectId This record's id. Unlike `object`
							it is present on the very first render, because it comes from the route.
							@binding {object} object The loaded record, or null while it is
							still being fetched.
							@binding {object} objectData Alias of `object`, spelled the way widget
							components declare the prop (`objectData`).
							@binding {string} objectType Resolved object type slug.
							@binding {string} register Register slug of this page.
							@binding {string} schema Schema slug of this page.
						-->
						<slot
							:name="`widget-${item.widgetId}`"
							:item="item"
							:widget="titled(findWidget(item))"
							:objectId="objectId"
							:object="resolvedObject"
							:objectData="resolvedObject"
							:objectType="resolvedObjectType"
							:register="register"
							:schema="schema">
							<CnDetailWidgetHost
								:widget="titled(findWidget(item))"
								chrome="card"
								inGridCell
								:showCardTitle="showCardTitle(item)"
								:showActions="effectiveShowWidgetActions"
								:objectId="objectId"
								:object="currentObject"
								:objectType="resolvedObjectType"
								:schemaObject="currentSchema"
								:register="register"
								:schema="schema"
								:store="effectiveObjectStore"
								:surface="surface"
								:integrationContext="effectiveIntegrationContext"
								:hideEmpty="hideEmpty"
								:cnRegistry="cnRegistry"
								:availableWidgets="titledBodyGridWidgets"
								@geoSaved="onGeoSaved"
								@openIntegration="onAutoBodyOpenIntegration"
								@selectObject="onRelatedObjectSelect" />
						</slot>
					</CnDetailGridCell>
				</template>
			</CnDashboardGrid>

			<!-- The chosen view has nothing to draw: say so in the region,
			     never leave a blank area under the switch. -->
			<div
				v-if="viewIsEmpty"
				:id="viewRegionId"
				role="region"
				:aria-label="activeView ? activeView.label : null"
				class="cn-page-view-region cn-page-view-region--empty"
				data-testid="cn-detail-page-view-empty">
				<NcEmptyContent :description="viewEmptyText">
					<template #icon>
						<ViewDashboardOutline :size="48" />
					</template>
				</NcEmptyContent>
			</div>

			<!-- Statistics table -->
			<div v-if="hasStats" class="cn-detail-page__stats">
				<!--
					@slot stats-header
					@description Replace the heading above the stats table. Default
					content: an `<h3>` showing `statsTitle`.
				-->
				<slot name="stats-header">
					<component :is="isBoard ? 'h2' : 'h3'" v-if="statsTitle" class="cn-detail-page__section-title">
						{{ resolvedStatsTitle }}
					</component>
				</slot>
				<table class="cn-detail-page__stats-table">
					<thead v-if="statsColumns.length > 0">
						<tr>
							<th v-for="col in statsColumns"
								:key="col.key"
								scope="col"
								:class="col.align ? 'cn-detail-page__stats-cell--' + col.align : ''">
								{{ col.label }}
							</th>
						</tr>
					</thead>
					<tbody>
						<!--
							@slot stats-rows
							@description Replace the default rendering of the `statsRows`
							prop. Use when rows need custom formatting per column.
						-->
						<slot name="stats-rows">
							<tr v-for="(row, index) in statsRows" :key="index" :class="{ 'cn-detail-page__stats-row--sub': row.indent }">
								<td v-for="col in statsColumns" :key="col.key" :class="[row.indent ? 'cn-detail-page__stats-cell--indented' : '', col.align ? 'cn-detail-page__stats-cell--' + col.align : '']">
									{{ row[col.key] !== undefined ? row[col.key] : '-' }}
								</td>
							</tr>
						</slot>
					</tbody>
				</table>
			</div>

			<!-- Default vertical stacking mode. The schema-driven auto-body (Data +
			     Related) is now rendered by the adjustable grid above (seeded by
			     `bodyGridLayout`), so this branch only carries hand-authored
			     default-slot content when no widget grid is active. -->
			<div v-else class="cn-detail-page__content">
				<!-- Default content -->
				<div v-if="!hasBodyGrid" class="cn-detail-page__content">
					<!--
						@slot default
						@description Main body content rendered when no grid layout, no
						stats table, and no schema-driven auto-body apply. Use it to ship
						a hand-authored detail page.
					-->
					<slot />
				</div>

				<!-- Sections slot — additional content below stats -->
				<div v-if="$slots.sections" class="cn-detail-page__sections">
					<!--
						@slot sections
						@description Additional vertically-stacked content rendered below
						the default body / stats table.
					-->
					<slot name="sections" />
				</div>
			</div>

			<!-- Declarative in-body sections, `placement: "after-data"` —
			     below the data/auto-body, above the related-object lists. -->
			<CnBodySections
				v-if="hasBodyWidgets"
				:sections="bodyWidgets"
				:context="sectionContext"
				placement="after-data"
				data-testid="cn-detail-body-sections-after-data" />

			<!-- Declarative related-object list sections (manifest
			     `config.relatedCollections`). Rendered below the detail body;
			     each section's filter is scoped to this object via @objectId.
			     An optional relation-link button opens CnRelationLinkModal. -->
			<div
				v-if="(relatedCollections && relatedCollections.length > 0) || (relationLinks && relationLinks.length > 0)"
				class="cn-detail-page__related-collections">
				<div v-if="relationLinks && relationLinks.length > 0" class="cn-detail-page__relation-links">
					<NcButton
						v-for="(link, li) in relationLinks"
						:key="li"
						class="cn-detail-page__relation-link-button"
						:data-testid="`cn-detail-relation-link-${li}`"
						@click="openRelationLink(link)">
						<template #icon>
							<Plus :size="18" />
						</template>
						{{ link.label || t('nextcloud-vue', 'Link related object') }}
					</NcButton>
				</div>
				<CnRelatedCollections
					v-if="relatedCollections && relatedCollections.length > 0"
					:collections="relatedCollections"
					@rowClick="onRelatedRowClick" />
			</div>

			<!-- Declarative in-body sections, `placement: "after-related"` —
			     below the related-object lists. -->
			<CnBodySections
				v-if="hasBodyWidgets"
				:sections="bodyWidgets"
				:context="sectionContext"
				placement="after-related"
				data-testid="cn-detail-body-sections-after-related" />

			<!-- Declarative in-body sections, `placement: "end"` (the default
			     placement) — the last body content, above the footer. -->
			<CnBodySections
				v-if="hasBodyWidgets"
				:sections="endPlacementSections"
				:context="sectionContext"
				:placement="null"
				data-testid="cn-detail-body-sections-end" />

			<!-- Footer -->
			<div v-if="$slots.footer" class="cn-detail-page__footer">
				<!--
					@slot footer
					@description Footer surface rendered below the detail-page body. Use
					it for save/cancel button rows or status text.
				-->
				<slot name="footer" />
			</div>
		</div>

		<!-- Side column (manifest `config.sideColumn`): the record's facts as
		     a column of cards beside the body. A sibling of the body, after it
		     in the document, so it reads after the body and stacks under it
		     when the page is too narrow for both. -->
		<aside
			v-if="showsSideColumn"
			class="cn-detail-page__side"
			:aria-label="sideColumnLabel"
			data-testid="cn-detail-page-side">
			<!-- Where a body widget puts its own cards about what is selected in
			     it (`cnDetailSideColumn`); while it does, the generic cards
			     below stand aside. -->
			<div :id="sideTakeoverId"
				class="cn-detail-page__side-takeover"
				data-testid="cn-detail-page-side-takeover" />
			<div
				v-for="widget in sideClaims.length > 0 ? [] : sideColumnWidgets"
				:key="`side-${widget.id}`"
				class="cn-detail-page__side-item"
				:class="{ 'cn-detail-page__side-item--notice': isBoard && widget.type === 'banner', 'cn-detail-page__side-item--history': isBoard && widget.id === sideHistoryId, 'cn-detail-page__side-item--with-identifier': isBoard && widget.id === sideHistoryId && identifierLine !== '' }"
				:data-testid="`cn-detail-page-side-${widget.id}`">
				<!--
					@slot `widget-${widget.id}`
					@description The same per-widget slot the body grid offers,
					for a widget placed in the side column. Same name and same
					bindings, so a custom widget placed here needs nothing it
					would not need in the grid. Default content renders the
					widget through `CnDetailWidgetHost` as a card.
					@binding {object} item `{ id, widgetId }`, for parity with the grid slot.
					@binding {object} widget The widget definition.
					@binding {string|number} objectId This record's id.
					@binding {object} object The loaded record, or null while it is still being fetched.
					@binding {object} objectData Alias of `object`.
					@binding {string} objectType Resolved object type slug.
					@binding {string} register Register slug of this page.
					@binding {string} schema Schema slug of this page.
				-->
				<slot
					:name="`widget-${widget.id}`"
					:item="{ id: widget.id, widgetId: widget.id }"
					:widget="titled(widget)"
					:objectId="objectId"
					:object="resolvedObject"
					:objectData="resolvedObject"
					:objectType="resolvedObjectType"
					:register="register"
					:schema="schema">
					<component
						:is="widget.follows ? 'CnFollowingWidgetHost' : 'CnDetailWidgetHost'"
						:widget="titled(widget)"
						chrome="card"
						:showCardTitle="true"
						:showActions="effectiveShowWidgetActions"
						:objectId="objectId"
						:object="currentObject"
						:objectType="resolvedObjectType"
						:schemaObject="currentSchema"
						:register="register"
						:schema="schema"
						:store="effectiveObjectStore"
						:surface="surface"
						:integrationContext="effectiveIntegrationContext"
						:hideEmpty="hideEmpty"
						:cnRegistry="cnRegistry"
						:availableWidgets="titledWidgets"
						@geoSaved="onGeoSaved"
						@openIntegration="onAutoBodyOpenIntegration"
						@selectObject="onRelatedObjectSelect" />
				</slot>
				<!-- The identifier line that ends the History card in the board
				     look (`config.identifierField`). -->
				<p
					v-if="isBoard && widget.id === sideHistoryId && identifierLine !== ''"
					class="cn-detail-page__side-identifier"
					data-testid="cn-detail-page-side-identifier">
					{{ identifierLine }}
				</p>
			</div>
		</aside>

		<!-- Per-widget style/config editor (ADR-041). Opened by the per-widget
		     configure cog while in Buildiq edit mode; the modal's own Delete
		     button removes the widget from the grid. -->
		<CnWidgetStyleEditorModal
			v-if="showWidgetConfig"
			:show="showWidgetConfig"
			:widget="titled(configWidget)"
			:deletable="true"
			@save="onWidgetConfigSave"
			@delete="onWidgetConfigDelete"
			@close="showWidgetConfig = false" />

		<!-- @slot form-dialog Replace the built-in create/edit form dialog (use CnFormDialog or CnAdvancedFormDialog). Deliberately the SAME slot name and the same scope as CnIndexPage's `form-dialog`, so one replacement component serves both pages and an app author learns one contract, not two. Covers both of this page's built-in dialogs — the create archetype's empty form and the record edit form — which are mutually exclusive, exactly as CnIndexPage's single slot covers create and edit. -->
		<!-- @binding {boolean} show Whether the form dialog is currently visible. -->
		<!-- @binding {?object} item The record being edited; in create mode the route-derived prefill, or null when there is nothing to prefill. -->
		<!-- @binding {object} schema The effective JSON schema driving the form. Transform this — rather than replacing the save path — to splice a runtime vocabulary into an enum. -->
		<!-- @binding {Function} confirm Persists the form data through the page's own save path and emits `created`/`edited`. Call this instead of saving in the replacement dialog, so a create or edit made there behaves exactly like one made in the built-in dialog. RESOLVES to a `{ success: true, data }` / `{ error }` result, which a replacement rendering its own CnFormDialog must hand back to that dialog's `setResult()`: CnFormDialog sets `loading` on submit and only `setResult` clears it, and `no-close` is bound to `loading`, so a replacement that ignores the result locks its own modal open on both success and failure. -->
		<!-- @binding {Function} close Closes the form dialog — in create mode this is the "dismissed without saving" path, which navigates back so the user is not stranded on an id-less page. -->
		<!--
		     `show` and `confirm` are bound as PROPS, not left as listeners on
		     the default children. A manifest-declared replacement is mounted by
		     CnPageRenderer as `<component :is=… v-bind="slotProps" />`, which
		     binds props only — so a listener is unreachable from a manifest
		     even in principle, and a replacement dialog could render and close
		     but never save (openconnector#1150, fixed the same way on
		     CnIndexPage).

		     The two default children below are UNCHANGED and still wire their
		     own `@confirm` / `@close` directly, so a page that passes no slot
		     renders and behaves exactly as it did before this slot existed.
		-->
		<slot
			name="form-dialog"
			:show="formDialogVisible"
			:item="formDialogItem"
			:schema="currentSchema"
			:confirm="onFormDialogConfirm"
			:close="onFormDialogClose">
			<!-- Create archetype (ADR-062): a schema-bound `type:"detail"` page with
			     no object id renders an empty create form for its schema instead of a
			     blank page. Save POSTs the object and navigates to its detail route
			     (or back); prefill comes from the route query. -->
			<CnFormDialog
				v-if="isCreateMode && currentSchema"
				ref="createFormDialog"
				:schema="currentSchema"
				:item="createPrefill"
				:register="register"
				:dialogTitle="title || undefined"
				:excludeFields="excludeFields"
				:includeFields="includeFields"
				:fieldOverrides="fieldOverrides"
				:size="formSize"
				:columns="formColumns"
				:draftAppId="draftAppId"
				:allowDraft="allowDraft"
				:draftField="draftField"
				@confirm="onCreateFormConfirm"
				@draftSaved="onCreateFormConfirm"
				@close="onCreateFormClose" />

			<!-- Record edit form. Same component and same schema the index table's
			     modal used; the difference is that it is reached from the record,
			     with the record's own page around it.

			     Waits for the RECORD as well as the schema. `currentObject` is a
			     store read that is null until this page's own fetch lands, and a
			     dialog opened before then shows an empty form for a record that
			     has values — which the user can type into, and whose Save would
			     PUT those blanks over the record. -->
			<CnFormDialog
				v-if="editFormOpen && currentSchema && !editFormAwaitingRecord"
				ref="editFormDialog"
				:schema="currentSchema"
				:item="currentObject"
				:register="register"
				:dialogTitle="editFormTitle"
				:eyebrow="editFormEyebrow"
				:subtitle="editFormSubtitle"
				:confirmLabel="editFormConfirmLabel"
				:footnote="editFormFootnote"
				:excludeFields="excludeFields"
				:includeFields="includeFields"
				:fieldOverrides="fieldOverrides"
				:size="formSize"
				:columns="formColumns"
				:draftAppId="draftAppId"
				:allowDraft="allowDraft && currentObject?.[draftField] === true"
				:draftField="draftField"
				@confirm="onEditFormConfirm"
				@draftSaved="onEditFormConfirm"
				@close="closeEditForm" />
		</slot>

		<!-- A record-source verb that asks for values first (the tasks source's
		     Edit): its own form, saved through the source. -->
		<CnFormDialog
			v-if="sourceVerbForm"
			ref="sourceVerbFormDialog"
			:schema="sourceVerbForm.form.schema"
			:item="sourceVerbForm.form.item || {}"
			:dialogTitle="sourceVerbForm.label"
			:fieldOverrides="sourceVerbForm.form.fieldOverrides || {}"
			:draftAppId="draftAppId"
			@confirm="onSourceVerbFormConfirm"
			@close="sourceVerbForm = null" />

		<!-- Relation-link modal (manifest `config.relationLinks`): async-search a
		     target schema and patch a FK on the current object. -->
		<CnRelationLinkModal
			v-if="activeRelationLink"
			:title="activeRelationLink.title || undefined"
			:selectLabel="activeRelationLink.selectLabel || undefined"
			:register="activeRelationLink.register"
			:schema="activeRelationLink.schema"
			:labelField="activeRelationLink.labelField || 'name'"
			:allowCreate="activeRelationLink.allowCreate === true"
			:currentType="resolvedObjectType"
			:currentObject="currentObject || {}"
			:fkField="activeRelationLink.fkField"
			@linked="onRelationLinked"
			@close="activeRelationLink = null" />
		<!-- The shared unsaved-changes question a dirty tab asks before it is left. -->
		<CnLeaveConfirmDialog
			v-if="leaveConfirmOpen"
			@answer="answerLeave" />
	</div>
</template>

<script>
import { getCurrentUser } from '@nextcloud/auth'
import { subscribe, unsubscribe } from '@nextcloud/event-bus'
import { getLanguage, translatePlural as n, translate as t } from '@nextcloud/l10n'
import { NcActionButton, NcActionCaption, NcActionLink, NcActions, NcActionSeparator, NcButton, NcEmptyContent, NcLoadingIcon, NcSelect } from '@nextcloud/vue'
import { computed, markRaw, provide, ref, watch } from 'vue'
import AlertCircleOutline from 'vue-material-design-icons/AlertCircleOutline.vue'
import ArrowLeft from 'vue-material-design-icons/ArrowLeft.vue'
import Check from 'vue-material-design-icons/Check.vue'
import ChevronLeft from 'vue-material-design-icons/ChevronLeft.vue'
import ChevronRight from 'vue-material-design-icons/ChevronRight.vue'
import Cog from 'vue-material-design-icons/Cog.vue'
import DockRight from 'vue-material-design-icons/DockRight.vue'
import EyeOffOutline from 'vue-material-design-icons/EyeOffOutline.vue'
import FileQuestionOutline from 'vue-material-design-icons/FileQuestionOutline.vue'
import InformationOutline from 'vue-material-design-icons/InformationOutline.vue'
import Pencil from 'vue-material-design-icons/Pencil.vue'
import Plus from 'vue-material-design-icons/Plus.vue'
import Refresh from 'vue-material-design-icons/Refresh.vue'
import Restore from 'vue-material-design-icons/Restore.vue'
import ViewDashboardOutline from 'vue-material-design-icons/ViewDashboardOutline.vue'
import CnActionsMenu from '../CnActionsMenu/CnActionsMenu.vue'
import CnBodySections from '../CnBodySections/CnBodySections.vue'
import CnBuildiqEditButton from '../CnBuildiqEditButton/CnBuildiqEditButton.vue'
import CnDashboardGrid from '../CnDashboardGrid/CnDashboardGrid.vue'
import CnDetailWidgetHost from '../CnDetailWidgetHost/CnDetailWidgetHost.vue'
import CnFollowingWidgetHost from '../CnFollowingWidgetHost/CnFollowingWidgetHost.vue'
import CnFollowToggle from '../CnFollowToggle/CnFollowToggle.vue'
import CnLeaveConfirmDialog from '../CnLeaveConfirmDialog/CnLeaveConfirmDialog.vue'
import CnLifecycleActions from '../CnLifecycleActions/CnLifecycleActions.vue'
import CnLockedBanner from '../CnLockedBanner/CnLockedBanner.vue'
import CnNextStepCard from '../CnNextStepCard/CnNextStepCard.vue'
import CnPresenceAvatars from '../CnPresenceAvatars/CnPresenceAvatars.vue'
import CnRelatedCollections from '../CnRelatedCollections/CnRelatedCollections.vue'
import CnSegmentedControl from '../CnSegmentedControl/CnSegmentedControl.vue'
import CnSummaryAggregates from '../CnSummaryAggregates/CnSummaryAggregates.vue'
import CnTranslatedBadge from '../CnTranslatedBadge/CnTranslatedBadge.vue'
import CnDetailGridCell from './CnDetailGridCell.vue'
import CnDetailHeaderChips from './CnDetailHeaderChips.vue'
import { resolveIndexSource, resolveRecordSource, SINGLETON_RECORD } from '../../composables/indexSources.js'
import { fetchEndpointSource, resolveEndpointRequest } from '../../composables/useEndpointSource.js'
import { useIntegrationRegistry } from '../../composables/useIntegrationRegistry.js'
import { normalizeLook } from '../../composables/useLook.js'
import { actionLabelText, fetchObjectActions } from '../../composables/useObjectActions.js'
import { useObjectLock } from '../../composables/useObjectLock.js'
import { useObjectPresence } from '../../composables/useObjectPresence.js'
import { useObjectSubscription } from '../../composables/useObjectSubscription.js'
import { takeAlongDetailText, useOfflineTakeAlong } from '../../composables/useOfflineTakeAlong.js'
import { createRefLabelResolver } from '../../composables/useRefLabels.js'
import { gridLayout } from '../../mixins/gridLayout.js'
import { leaveGuardMixin } from '../../mixins/leaveGuard.js'
import { pageFilters } from '../../mixins/pageFilters.js'
import { pageViews } from '../../mixins/pageViews.js'
import { useObjectStore } from '../../store/index.js'
import { headerActionAsLink, resolveManifestHref, routeHref } from '../../utils/actionLink.js'
import { isAppInstalled } from '../../utils/appInstalled.js'
import { enableBoardLookStyle } from '../../utils/boardLookStyle.js'
import { compactLayoutRows } from '../../utils/dashboardPlacement.js'
import { defaultDetailGrid } from '../../utils/defaultDetailGrid.js'
import {
	groupMenuEntries,
	MAX_QUICK_ACTIONS,
	nextStepSourceOf,
	normalisePinnedAction,
	onTab,
	pillCountSource,
	pillEndpointSource,
	pillLook,
	resolveCountPill,
	resolveEndpointPill,
	resolveNextStep,
	resolvePill,
	stageEntry,
	stageOf,
} from '../../utils/detailActionModel.js'
import { readDetailRecord } from '../../utils/detailWarmRead.js'
import { detailWidgetVisible, fetchVisibilityRows, visibilityContextRefs, widgetConditionData } from '../../utils/detailWidgetVisibility.js'
import { reportBindingProblems } from '../../utils/diagnostics.js'
import { fetchListTotals } from '../../utils/fetchFilterCounts.js'
import { fillTemplate, firstFilled } from '../../utils/fillTemplate.js'
import { cnGridCellStyle, hasGridRow } from '../../utils/grid.js'
import { isActivityWidget, resolveHeaderMeta } from '../../utils/headerMeta.js'
import { buildHeaders, prefixUrl } from '../../utils/headers.js'
import { HEADING_LEVEL } from '../../utils/headingLevel.js'
import { hasEmptyUrlToken, interpolateUrlTokens } from '../../utils/interpolateUrlTokens.js'
import { languageMapText } from '../../utils/languageMapText.js'
import { lazyComponent } from '../../utils/lazyComponent.js'
import { followLinkClick } from '../../utils/linkNavigation.js'
import { routeSection, scrollToSection, sectionElement } from '../../utils/pageSection.js'
import { parentCrumb } from '../../utils/parentCrumb.js'
import { patchStoredSelf } from '../../utils/patchStoredSelf.js'
import { setReadState } from '../../utils/recordInteractions.js'
import { saveEdited } from '../../utils/saveEdited.js'
import { slotRenders } from '../../utils/slotContent.js'
import { translateUnescaped } from '../../utils/translateUnescaped.js'
import { userDisplayName } from '../../utils/userDisplayName.js'
import { evaluateVisibleWhen, evaluateVisibleWhenLocal, isLocallyDecidableVisibleWhen, readVisibleWhenPath } from '../../utils/visibleWhen.js'
import {
	isCardWidgetDef,
	isContentOnlyWidgetDef,
	isDataWidgetDef,
	isGeoWidgetDef,
	isRelatedWidgetDef,
	resolveRegistryRenderer,
	widgetContentOf,
	widgetTitleOf,
} from '../../utils/widgetDispatch.js'
import { createWidgetSelection, WIDGET_SELECTION } from '../../utils/widgetSelection.js'
import { withTitlesWhen, withTitleWhen } from '../../utils/widgetTitleWhen.js'
import { CnActionButtons } from '../CnActionButtons/index.js'
import { CnBreadcrumbs } from '../CnBreadcrumbs/index.js'
import { CnIcon } from '../CnIcon/index.js'
import { CnStatusBadge } from '../CnStatusBadge/index.js'
import { getWidgetTypeEntry } from '../CnWidgetGrid/dashboardWidgetRegistry.js'

import '../CnWidgetGrid/registerDashboardWidgets.js'

// The dialogs render only once opened, so they load on first render instead of
// riding in the detail page's chunk.
const CnAccessPurposeDialog = lazyComponent(() => import('../../dialogs/CnAccessPurposeDialog.vue'), 'CnAccessPurposeDialog')
const CnFormDialog = lazyComponent(() => import('../CnFormDialog/CnFormDialog.vue'), 'CnFormDialog')
const CnRelationLinkModal = lazyComponent(() => import('../../dialogs/CnRelationLinkModal.vue'), 'CnRelationLinkModal')
const CnWidgetStyleEditorModal = lazyComponent(() => import('../../dialogs/CnWidgetStyleEditorModal.vue'), 'CnWidgetStyleEditorModal')

/**
 * Responsive column table for a detail body, measured against the GRID element.
 *
 * ONE threshold, and deliberately no steps between. `moveScale` rescales the
 * authored geometry into the new count, so an intermediate width turns a
 * 12-column record into fractional positions nobody placed: a `gridWidth: 3`
 * tile becomes 1 of 4, a `gridWidth: 9` panel becomes 3 of 4, and widgets land
 * left, centre or right depending purely on how the division rounded. That reads
 * as a broken page rather than a narrow one. A record is authored at 12 columns
 * or it is a single stacked column; the sizes in between are not designs.
 *
 * 1000px is where the 12-column geometry stops working rather than merely
 * tightening: it puts a `gridWidth: 3` side panel — Timeline, Flow runs — under
 * 250px, which is below its own title.
 *
 * `breakpointForWindow` is FALSE, unlike `getDashboardColumnOpts()`: a page in a
 * split pane sits in a narrow container on a wide window, so measuring the window
 * is measuring the wrong box and the grid would never reflow.
 *
 * `columnMax` is set EXPLICITLY. Above the top breakpoint GridStack assigns
 * `newColumn = columnOpts.columnMax`, and `column(undefined)` silently no-ops, so
 * a grid that once narrowed would never widen again.
 */
const DEFAULT_DETAIL_COLUMN_OPTS = Object.freeze({
	columnMax: 12,
	breakpoints: [
		{ w: 1000, c: 1 },
	],
	layout: 'moveScale',
	breakpointForWindow: false,
})

/**
 * Where the default table stacks when a side column sits beside the body grid.
 *
 * The side column takes about 320px, so the grid it leaves is far narrower than
 * the page: 790px at a 1100px window. Stacking that at 1000px made a row of
 * small tiles (a KPI row of 5 or 6 stat tiles) impossible beside a side column.
 * 1000px exists to keep a `gridWidth: 3` side PANEL inside the grid readable; a
 * page with a real side column has no such panel, and 12 columns at 600px is
 * still 50px a column, enough for a tile. Below 600px it stacks as before.
 */
const SIDE_COLUMN_STACK_WIDTH = 600

/** The body grid's row height in pixels (CnDashboardGrid's default `cellHeight`). */
const GRID_CELL_HEIGHT = 80

/**
 * Whether `opts` is the untouched default table, so a page that passed its own
 * `columnOpts` keeps exactly what it asked for.
 *
 * @param {object|null} opts The `columnOpts` value.
 * @return {boolean}
 */
function isDefaultColumnOpts(opts) {
	const breakpoints = opts && opts.breakpoints
	return !!opts
		&& opts.columnMax === DEFAULT_DETAIL_COLUMN_OPTS.columnMax
		&& Array.isArray(breakpoints)
		&& breakpoints.length === 1
		&& breakpoints[0].w === DEFAULT_DETAIL_COLUMN_OPTS.breakpoints[0].w
		&& breakpoints[0].c === 1
}

/**
 * Event-bus channel a page-level refresh is announced on. The page's own
 * Actions menu emits it, the manifest `refresh` / `api-call` actions bump it,
 * and an app's own dialog emits it after a successful write.
 */
const PAGE_REFRESH_CHANNEL = 'cn:page:refresh'
const OBJECT_ACTION_NEXT_CHANNEL = 'cn:object-action:next'

/**
 * The declared header actions plus the actions OpenRegister lists. A declared
 * `object-action` entry for a listed key takes the listing's availability,
 * reason and inputs, and the listing adds no second entry for that key.
 *
 * @param {Array<object>} declared The page's own header actions.
 * @param {Array<object>} listed The object-action entries `actionsFrom` lists.
 * @return {Array<object>} The actions in menu order.
 * @spec openspec/specs/object-actions/spec.md#requirement-a-page-offers-the-actions-openregister-lists-for-an-object
 */
function withListedObjectActions(declared, listed) {
	if (listed.length === 0) {
		return declared
	}
	const byKey = new Map(listed.map((entry) => [entry.action, entry]))
	const taken = new Set()
	const merged = declared.map((action) => {
		const entry = action && action.type === 'object-action' ? byKey.get(action.action) : undefined
		if (!entry) {
			return action
		}
		taken.add(entry.action)
		return {
			inputsSchema: entry.inputsSchema,
			...action,
			available: entry.available,
			disabledReason: action.disabledReason || entry.disabledReason,
		}
	})
	return [...merged, ...listed.filter((entry) => !taken.has(entry.action))]
}

/** Header-action roles that change the record, off while the record refuses updates. */
const EDIT_ROLES = ['edit', 'update']

/**
 * @param {object} action A header action.
 * @return {boolean} Whether it edits the record.
 */
function isEditRole(action) {
	return Boolean(action) && EDIT_ROLES.includes(action.role)
}

/** Surfaces understood by the pluggable integration registry (AD-19). */
const INTEGRATION_SURFACES = ['user-dashboard', 'app-dashboard', 'detail-page', 'single-entity']

/** The session storage key that lists the records whose access purpose is recorded. */
const ACCESS_PURPOSE_SESSION_KEY = 'cn-access-purposes'

/** Counter for unique side column slot ids across instances. */
let sideTakeoverCounter = 0

/**
 * The records whose access purpose this browser session recorded. Empty when
 * session storage cannot be read (a private window, blocked site data).
 *
 * @return {Array<string>} The record keys.
 */
function readGrantedPurposes() {
	try {
		const raw = window.sessionStorage.getItem(ACCESS_PURPOSE_SESSION_KEY)
		const list = raw ? JSON.parse(raw) : []
		return Array.isArray(list) ? list.filter((key) => typeof key === 'string') : []
	} catch {
		return []
	}
}

/**
 * CnDetailPage — Generic detail/overview page.
 *
 * Supports two layout modes:
 * 1. **Default (vertical stacking):** Content provided via default slot, cards stack vertically.
 * 2. **Grid layout:** When `layout` and `widgets` props are provided, content renders in a
 *    12-column CSS grid with `#widget-{widgetId}` scoped slots. Same API as CnDashboardPage.
 *
 * Basic usage (vertical stacking)
 *
 * A simpler alternative to CnIndexPage for pages that display detail info,
 * statistics, charts, or card grids — without multi-object tables or CRUD
 * dialogs. Provides a consistent layout with header, loading/error/empty
 * states, a statistics table, and flexible content slots.
 *
 * Basic usage with stats table and content
 * ```vue
 * <CnDetailPage
 *   title="Register Overview"
 *   description="Statistics and schema details"
 *   icon="DatabaseOutline"
 *   :stats-title="'Register Statistics'"
 *   :stats-columns="[
 *     { key: 'type', label: 'Type' },
 *     { key: 'total', label: 'Total' },
 *     { key: 'size', label: 'Size' },
 *   ]"
 *   :stats-rows="[
 *     { type: 'Objects', total: 150, size: '2.4 MB' },
 *     { type: 'Files', total: 42, size: '1.1 MB' },
 *   ]"
 *   :loading="isLoading">
 *   <ChartGrid :data="chartData" />
 *   <SchemaCards :schemas="schemas" />
 * </CnDetailPage>
 * ```
 *
 * Grid layout mode
 * ```vue
 * <CnDetailPage
 *   title="Character Detail"
 *   :layout="[
 *     { id: 1, widgetId: 'info', gridX: 0, gridY: 0, gridWidth: 8 },
 *     { id: 2, widgetId: 'stats', gridX: 8, gridY: 0, gridWidth: 4 },
 *   ]"
 *   :widgets="[
 *     { id: 'info', title: 'Character Info' },
 *     { id: 'stats', title: 'Statistics' },
 *   ]">
 *   <template #widget-info="{ item, widget }">
 *     <CharacterInfoCard :character="character" />
 *   </template>
 *   <template #widget-stats="{ item, widget }">
 *     <StatsCard :stats="character.stats" />
 *   </template>
 * ```
 *
 * With header actions and error handling
 * ```vue
 * <CnDetailPage
 *   title="Schema Details"
 *   :error="hasError"
 *   error-message="Failed to load schema"
 *   :on-retry="loadSchema">
 *   <template #actions>
 *     <NcButton @click="editSchema">Edit</NcButton>
 *   </template>
 *   <DetailContent :schema="schema" />
 * </CnDetailPage>
 * ```
 */
/**
 * A header pill's label with the record's fields filled in ("Version
 * {version} published" reads "Version 4 published"). A field the record does
 * not have is left out rather than shown as a token.
 *
 * @param {string} label The translated label.
 * @param {object|null} object The record.
 * @return {string} The label to show.
 * @spec openspec/specs/detail-page/spec.md#requirement-a-header-pill-label-can-name-the-records-fields
 */
function pillLabelFilled(label, object) {
	if (typeof label !== 'string' || !label.includes('{')) {
		return label
	}
	const filled = fillTemplate(label, object)
	if (filled !== '') {
		return filled
	}
	return label.replace(/\{[^{}]*\}/g, '').replace(/\s+/g, ' ').trim()
}

/**
 * The picked tabs with every declared `pinned: true` tab the pick left out put
 * back, right after the nearest declared tab before it that was picked (first
 * when there is none).
 *
 * @spec openspec/specs/detail-page/spec.md#requirement-a-pinned-tab-stays-when-a-record-picks-its-tabs
 * @param {Array<string|object>} declared The declared tabs.
 * @param {Array<string|object>} picked The tabs the record picked, in its order.
 * @return {Array<string|object>} The tabs to draw.
 */
function withPinnedTabs(declared, picked) {
	const tabs = [...picked]
	declared.forEach((tab, index) => {
		if (!tab || typeof tab !== 'object' || tab.pinned !== true || tabs.includes(tab)) {
			return
		}
		const before = declared.slice(0, index).reverse().find((other) => tabs.includes(other))
		tabs.splice(before === undefined ? 0 : tabs.indexOf(before) + 1, 0, tab)
	})
	return tabs
}
export default {
	name: 'CnDetailPage',

	components: {
		CnLeaveConfirmDialog,
		ChevronLeft,
		CnAccessPurposeDialog,
		ChevronRight,
		NcActionButton,
		NcActionCaption,
		NcActionLink,
		NcActions,
		NcActionSeparator,
		NcButton,
		NcEmptyContent,
		NcLoadingIcon,
		CnIcon,
		AlertCircleOutline,
		ArrowLeft,
		FileQuestionOutline,
		InformationOutline,
		Refresh,
		CnActionsMenu,
		CnBuildiqEditButton,
		CnLockedBanner,
		CnNextStepCard,
		CnDetailWidgetHost,
		CnFollowingWidgetHost,
		CnFormDialog,
		CnDashboardGrid,
		CnSegmentedControl,
		NcSelect,
		ViewDashboardOutline,
		CnLifecycleActions,
		CnActionButtons,
		CnBreadcrumbs,
		CnStatusBadge,
		CnSummaryAggregates,
		CnDetailGridCell,
		CnDetailHeaderChips,
		CnFollowToggle,
		CnPresenceAvatars,
		DockRight,
		EyeOffOutline,
		CnRelatedCollections,
		CnBodySections,
		CnTranslatedBadge,
		CnWidgetStyleEditorModal,
		CnRelationLinkModal,
		Check,
		Cog,
		Plus,
		Pencil,
		Restore,
	},

	mixins: [gridLayout, leaveGuardMixin, pageFilters, pageViews],

	inject: {
		/**
		 * Consumer widget registry provided by CnAppRoot — the SAME injection
		 * CnWidgetGrid reads. A consuming app registers its own components
		 * here (hrmq registers `stat`, `chart`, `actions`,
		 * `lifecycle-actions`, …), and per REQ-MVR-005 a consumer entry
		 * OVERRIDES a built-in of the same name.
		 *
		 * Without this, a detail page could only render library widgets: an
		 * app's own widget resolved on the CnWidgetGrid path and vanished on
		 * this one, which is half of why the two paths disagreed.
		 */
		cnRegistry: { default: () => ({}) },
		/**
		 * The app's named formatters CnAppRoot provides, so a header line can
		 * name a referenced record (`{parentCaseType|caseTypeName}`) the way a
		 * record-list row does.
		 *
		 * @spec openspec/specs/detail-page-board-look/spec.md#requirement-the-header-meta-line-formats-users-long-dates-and-enum-labels
		 */
		cnFormatters: { default: () => ({}) },
		objectSidebarState: { default: null },
		/**
		 * Reactive AI context holder provided by CnAppRoot. This page
		 * component writes pageKind, objectUuid, registerSlug, schemaSlug
		 * in created() and watches for changes. Resets on beforeUnmount().
		 */
		cnAiContext: { default: null },
		/**
		 * Buildiq in-app edit state (ADR-041), a ref provided by CnAppRoot /
		 * the edit button. When truthy, configurable grid widgets show a
		 * configure cog. Defaults to null (no edit affordance) for standalone use.
		 */
		cnEditingBody: { default: null },
		/**
		 * Host translate function provided by CnAppRoot as
		 * `cnTranslate: this.translate` (bound to the host app's id). The
		 * manifest-authored page/section/widget titles are run through it.
		 * Defaults to an identity function so an untranslated key renders
		 * as itself. Record data (the resolved object's display name) is
		 * NEVER translated — only manifest chrome is.
		 */
		cnTranslate: { default: () => (key) => key },
		/** The app's look, provided by CnAppRoot or CnPageRenderer (`nextcloud` or `board`). */
		cnLook: { default: 'nextcloud' },
		/**
		 * The tab title's record part, provided by CnPageRenderer (REQ-PGT-002).
		 * Null outside a renderer: then this page leaves the title alone.
		 */
		cnDocumentTitle: { default: null },
	},

	/**
	 * Offer the board look's tab list name to the tabs widget below this page
	 * (`config.tabsLabel`, default "<type> parts"), and the records
	 * `visibilityContext` names. Getter objects, so the widget reads them live.
	 *
	 * @return {object} The provided values.
	 * @spec openspec/specs/detail-page-board-look/spec.md#requirement-folder-tabs-take-the-board-strip
	 */
	provide() {
		const isBoard = computed(() => this.isBoard)
		const tabsLabel = computed(() => this.resolvedTabsLabel)
		const visibilityRows = computed(() => (this.visibilityRowsPending ? null : this.visibilityRows))
		const canCheckItems = computed(() => this.recordCanCheckItems)
		const sideAvailable = computed(() => this.showsSideColumn)
		const canEditRecord = computed(() => this.canEditRecord)
		const updateDenied = computed(() => this.recordUpdateDenied)
		const recordCan = computed(() => this.recordCan)
		const lastChange = computed(() => this.lastChange)
		const tabInAddress = computed(() => this.tabInAddress === true || this.tabRoutes === true)
		const tabRoutes = computed(() => this.tabRoutes === true)
		const tabsInHeaderOn = computed(() => this.tabsInHeader === true)
		return {
			// The page's own record edit form, for a widget header button whose
			// action is `edit-record` (DqZaaktype "Termijnen" Bewerken).
			cnRecordEdit: {
				get available() {
					return canEditRecord.value
				},

				// The record refuses this reader's updates, so inline editors stay off.
				get denied() {
					return updateDenied.value
				},

				open: () => this.openEditForm(),
			},

			// The record's rights (`@self.can`) on a page with `permissions`, else null.
			cnRecordCan: recordCan,

			// The record's newest create or update entry, for a widget that names
			// who changed it last (`recordLastChange`); null until read.
			cnRecordLastChange: lastChange,

			// Widget titles sit one level under the record title: h1 in the
			// board look, h2 in the Nextcloud look.
			[HEADING_LEVEL]: () => (this.isBoard ? 2 : 3),
			// The rows a list on this page shows and the one selected, for a side
			// card that follows them (side-card-follows-row).
			[WIDGET_SELECTION]: this.widgetSelection,
			// The side column, for a widget in the body that describes what is
			// selected in it (a files list's cards about the selected file).
			// `available` says whether the page draws a side column; `target`
			// is the selector to teleport the cards to; `claim(owner, on)`
			// puts the generic side cards aside while an owner shows its own.
			cnDetailSideColumn: {
				get available() {
					return sideAvailable.value
				},

				target: `#${this.sideTakeoverId}`,
				claim: (owner, on) => this.claimSideColumn(owner, on),
			},

			// The page's own look reaches the tabs, the cards and the activity
			// below it, also when it came from the `look` prop and not the app.
			cnLook: computed(() => (isBoard.value ? 'board' : 'nextcloud')),
			// The condition reads of this record, shared with the tab stacks on
			// the page: `(objectId) => Map|null`, null for another record.
			cnRecordConditionReads: (objectId) => this.recordConditionReads(objectId),
			cnDetailTabsLabel: {
				get value() {
					return tabsLabel.value
				},
			},

			// The record source's checklist writes, for a `checklist` widget.
			cnRecordChecklist: {
				get canCheck() {
					return canCheckItems.value
				},

				check: (itemId, checked) => this.checkSourceItem(itemId, checked),
			},

			// The open body tab, reported by a `tabs` widget, so a side entry
			// with `tabs` shows only beside those tabs.
			cnDetailReportTab: (id) => {
				this.activeBodyTab = typeof id === 'string' ? id : ''
			},

			// The header's tab strip (`tabsInHeader`): the first `tabs` widget
			// that publishes hands the page its tabs, and the page draws them.
			cnDetailHeaderTabs: {
				get enabled() {
					return tabsInHeaderOn.value
				},

				publish: (owner, strip) => this.onHeaderTabsPublish(owner, strip),
			},

			// The address's `_tab` (`tabInAddress`), for a `tabs` widget in the
			// body: the widget opens the tab it names and writes the tab the
			// reader opens. A body strip that claims it owns `_tab`, and the
			// object sidebar then leaves the address alone, so the two strips
			// never correct each other's tab out of it.
			cnDetailTabAddress: {
				get enabled() {
					return tabInAddress.value
				},

				// `tabRoutes`: the tab is the route's `tab` param, named by the tab's `path`.
				get byPath() {
					return tabRoutes.value
				},

				requested: () => this.requestedTabFromAddress(),
				report: (id, canonicalising = false) => this.onTabChange(id, canonicalising),
				claim: () => {
					this.bodyTabsOwnAddress = true
				},
			},

			// The records `visibilityContext` names, keyed `@context.<name>`, so a tab's
			// `visibleWhen` reads the case type as a grid widget's does. Null
			// while they are on their way.
			cnDetailVisibilityRows: {
				get value() {
					return visibilityRows.value
				},
			},
		}
	},

	props: {
		/** Page title */
		title: {
			type: String,
			default: '',
		},

		/**
		 * GridStack's `float` for the body grid (manifest `config.gridFloat`).
		 * True (the default) keeps every widget on its authored row; false
		 * packs widgets upward, so a size-to-content widget ends at its content
		 * and the one below closes up (DqHandhaving: the violation card sits
		 * 20px under the matrix).
		 */
		gridFloat: {
			type: Boolean,
			default: true,
		},

		/**
		 * How tall the labelled buttons in the page's card title rows stand in
		 * the board look: `compact` (34px, setting and case-type pages) or
		 * `regular` (the 40px control height, the case page's tab cards:
		 * DqZaakContact "Live gesprek"). Manifest `config.cardButtons`.
		 */
		cardButtons: {
			type: String,
			default: 'compact',
			validator: (value) => ['compact', 'regular'].includes(value),
		},

		/**
		 * NcDialog size for this page's create and edit form dialogs.
		 *
		 * CnFormDialog has taken a `size` since it shipped; this page never
		 * passed one, so both its forms were stuck at `normal` however many
		 * properties the schema declared.
		 */
		formSize: {
			type: String,
			default: 'normal',
		},

		/**
		 * How many columns the create and edit forms flow their fields into.
		 *
		 * Pair `2` with `formSize: 'large'`, or the two columns are merely two
		 * narrow ones. CnFormDialog collapses back to one column below 700px
		 * on its own, so this is safe on a narrow viewport.
		 */
		formColumns: {
			type: Number,
			default: 1,
			validator: (value) => value === 1 || value === 2,
		},

		/**
		 * The app a form draft belongs to, forwarded to every form this page
		 * opens as CnFormDialog's `draftAppId`, so what a user typed and did not
		 * save is kept and offered back under this app's key.
		 */
		draftAppId: {
			type: String,
			default: '',
		},

		/**
		 * Offer "Save draft" on the create form, forwarded as CnFormDialog's
		 * `allowDraft`. On an edit form it is offered only while the record is
		 * still a draft: saving a record that is already in use as a draft
		 * would take it out of use.
		 */
		allowDraft: {
			type: Boolean,
			default: false,
		},

		/** The boolean property that marks a record as a draft (CnFormDialog's `draftField`). */
		draftField: {
			type: String,
			default: 'isDraft',
		},

		/**
		 * Fields the create and edit forms ask for, in this order. Null asks for
		 * every property the schema declares.
		 *
		 * Same three keys as CnIndexPage, so one manifest describes the record's
		 * form wherever it opens rather than the list page and the detail page
		 * each having their own.
		 */
		includeFields: {
			type: Array,
			default: null,
		},

		/** Fields the create and edit forms never ask for. */
		excludeFields: {
			type: Array,
			default: () => [],
		},

		/** Per-field widget / label overrides for the create and edit forms. */
		fieldOverrides: {
			type: Object,
			default: () => ({}),
		},

		/** Page description (shown below title) */
		description: {
			type: String,
			default: '',
		},

		/** Optional MDI icon name (rendered via CnIcon) */
		icon: {
			type: String,
			default: '',
		},

		/** Icon size in pixels */
		iconSize: {
			type: Number,
			default: 28,
		},

		/** Whether the page is in a loading state */
		loading: {
			type: Boolean,
			default: false,
		},

		/** Message shown during loading */
		loadingLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Loading…'),
		},

		/**
		 * Sidebar configuration. Accepts EITHER form:
		 *
		 *   - **Boolean (legacy, deprecated):** `true` activates the
		 *     external sidebar, `false` deactivates. The first time this
		 *     form is observed per component instance a one-shot
		 *     `console.warn` is logged pointing at the migration path.
		 *     Continues to work in v1.x for back-compat.
		 *
		 *   - **Object (preferred):** mirrors `CnIndexPage.sidebar` plus
		 *     the detail-specific fields previously on `sidebarProps`:
		 *     ```ts
		 *     {
		 *       show?: boolean,        // default true; false suppresses sidebar
		 *       enabled?: boolean,     // default true; false bypasses external sidebar
		 *       register?: string,
		 *       schema?: string,
		 *       hiddenTabs?: string[],
		 *       title?: string,
		 *       subtitle?: string,
		 *       tabs?: Array<TabDef>,  // see manifest-abstract-sidebar
		 *     }
		 *     ```
		 *     When BOTH `sidebar` (Object) and `sidebarProps` are set
		 *     with overlapping fields, the Object form wins and a
		 *     `console.warn` lists the conflicting fields once per
		 *     component instance.
		 *
		 * @type {boolean | object}
		 */
		sidebar: {
			type: [Boolean, Object],
			// Object default (not Boolean `false`) so apps that omit the
			// prop don't trip the Boolean-form deprecation warning. Equivalent
			// to `false`: resolves to a suppressed/inactive sidebar.
			default: () => ({ enabled: false }),
		},

		/**
		 * Initial open state of the object sidebar when it first activates.
		 * Defaults to closed so the detail content fills the page; the user
		 * opens it on demand via the header sidebar-toggle (and the sidebar's
		 * own X closes it). After the first activation the open state is owned
		 * by the shared `objectSidebarState` channel (toggle / close), so this
		 * prop only seeds the initial value.
		 */
		sidebarOpen: {
			type: Boolean,
			default: false,
		},

		/** The registered object type slug for the sidebar */
		objectType: {
			type: String,
			default: '',
		},

		/** The object ID to display in the sidebar */
		objectId: {
			type: [String, Number],
			default: '',
		},

		/**
		 * Whether a schema-bound page without an object id shows an empty
		 * CnFormDialog for its schema instead of a blank page.
		 *
		 * Set from the manifest as `config.createForm`:
		 *   - `'auto'` (default) — heuristic: only when the page is schema-bound,
		 *     has no object id, and supplies no body of its own (no default slot,
		 *     no grid layout). Existing behaviour.
		 *   - `'never'` — never render it. Use when the body owns data entry, e.g.
		 *     a page whose CnObjectDataWidget (or a registry component) already
		 *     provides the form; this is what stops two form dialogs stacking.
		 *   - `'always'` — render it even when the page has a body, for a page
		 *     that deliberately pairs custom content with a create form.
		 *
		 * The dialog itself is always the generic, schema-driven CnFormDialog, so
		 * whichever way it is summoned it follows the same OpenRegister/schema
		 * form rules (required, readOnly, enum/$ref, `visibleWhen`).
		 *
		 * @type {'auto'|'never'|'always'}
		 */
		createForm: {
			type: String,
			default: 'auto',
			validator: (value) => ['auto', 'never', 'always'].includes(value),
		},

		/** Subtitle shown in the sidebar header */
		subtitle: {
			type: String,
			default: '',
		},

		/** Additional sidebar configuration (register, schema, hiddenTabs, title, subtitle) */
		sidebarProps: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Rendering surface forwarded to integration widgets in the
		 * grid layout (widget defs with `type === 'integration'`).
		 * Drives the AD-19 surface fallback. Defaults to
		 * `'detail-page'` — the surface this page represents.
		 *
		 * @type {'user-dashboard'|'app-dashboard'|'detail-page'|'single-entity'}
		 */
		surface: {
			type: String,
			default: 'detail-page',
			validator: (value) => INTEGRATION_SURFACES.includes(value),
		},

		/**
		 * Object context forwarded to integration widgets:
		 * `{ register, schema, objectId }`. When omitted it is derived
		 * from `sidebarProps.register` / `sidebarProps.schema` (or
		 * `objectType`) and `objectId`, so `CnFilesCard` etc. can
		 * fetch the right object's sub-resources without extra wiring.
		 *
		 * @type {object|null}
		 */
		integrationContext: {
			type: Object,
			default: null,
		},

		/** Whether the page is in an error state */
		error: {
			type: Boolean,
			default: false,
		},

		/** Error message shown in error state */
		errorMessage: {
			type: String,
			default: () => t('nextcloud-vue', 'An error occurred'),
		},

		/** Callback for retry button in error state. If null, no retry button is shown. */
		onRetry: {
			type: Function,
			default: null,
		},

		/** Label for the retry button */
		retryLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Retry'),
		},

		/**
		 * Router location the not-found state's button opens, shown when the
		 * schema-driven fetch answers 404. Usually the record's list; null
		 * sends the user to the app's root (`/`). CnPageRenderer fills it with
		 * the index page the record was opened from.
		 */
		notFoundRoute: {
			type: [Object, String],
			default: null,
		},

		/** Name of the `notFoundRoute` page, used in the button's "Back to …" label. */
		notFoundRouteLabel: {
			type: String,
			default: '',
		},

		/** Whether the page has no data to show */
		empty: {
			type: Boolean,
			default: false,
		},

		/** Message shown when page is empty */
		emptyLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'No data available'),
		},

		/** Title shown above the statistics table */
		statsTitle: {
			type: String,
			default: '',
		},

		/**
		 * Column definitions for the statistics table.
		 * Each column: `{ key: string, label: string, align?: 'left'|'center'|'right' }`
		 *
		 * @type {Array<{ key: string, label: string, align: string }>}
		 */
		statsColumns: {
			type: Array,
			default: () => [],
		},

		/**
		 * Row data for the statistics table. Each row is an object keyed by
		 * column keys. Set `indent: true` on a row for sub-row styling.
		 *
		 * @type {Array<object>}
		 */
		statsRows: {
			type: Array,
			default: () => [],
		},

		/** Maximum width of the page content */
		maxWidth: {
			type: String,
			default: '1800px',
		},

		/**
		 * Responsive `columnOpts` for the body grid, measured against the GRID's own
		 * width rather than the window's — so a page rendered in a narrow container
		 * (a split pane beside a list) reflows even though the viewport is wide.
		 * Defaults to a table that stacks to one column at or below 1000px. Pass
		 * `null` for a fixed 12-column grid at every size.
		 *
		 * @type {object|null}
		 */
		columnOpts: {
			type: Object,
			default: () => ({ ...DEFAULT_DETAIL_COLUMN_OPTS }),
		},

		/**
		 * Whether to auto-subscribe to live updates for this object.
		 * Defaults to true. The page calls
		 * `store.subscribe(type, objectId)` on mount and unsubscribes on
		 * unmount, against the explicit `objectStore` prop when passed,
		 * else (schema-driven / manifest mode: `register` + `schema` set)
		 * against the library's default `useObjectStore()`. Set `false`
		 * (manifest: `config.subscribe: false`) for read-only / archive
		 * views.
		 *
		 * @type {boolean}
		 */
		subscribe: {
			type: Boolean,
			default: true,
		},

		/**
		 * Whether the schema-driven auto-body renders the related-objects widget
		 * beneath the data widget. Defaults to true (back-compat). Set false on a
		 * page that surfaces relations elsewhere (e.g. in the sidebar) to drop the
		 * "Related" section from the body.
		 *
		 * @type {boolean}
		 */
		showRelatedObjects: {
			type: Boolean,
			default: true,
		},

		/**
		 * Optional explicit Pinia store instance to subscribe / lock
		 * against; always wins when passed. When omitted, a page in
		 * schema-driven mode (`register` + `schema` — the manifest
		 * renderer path) falls back to the library's default
		 * `useObjectStore()` so auto-subscribe still engages; the
		 * resolution is defensive so consumer apps that haven't
		 * activated Pinia yet (e.g. tests) don't crash.
		 *
		 * @type {object|null}
		 */
		objectStore: {
			type: Object,
			default: null,
		},

		/**
		 * Name of a registered entity source that reads ONE record (manifest
		 * `config.entitySource`), for a record that is not a register/schema
		 * object. The same registry and the same name as `CnIndexPage`'s
		 * `entitySource`: `organisations` shows the OpenRegister organisation
		 * whose uuid is `objectId`. The record feeds the header, pills, facts,
		 * widgets and the `@objectId` / `@object.*` tokens exactly as a fetched
		 * object does. Wins over `register` + `schema`. Empty (the default)
		 * leaves the page on its object store.
		 *
		 * @type {string}
		 */
		entitySource: {
			type: String,
			default: '',
		},

		/**
		 * The config of a record source that needs one (manifest
		 * `config.sourceConfig`). With `entitySource: "endpoint"`: `url`, an
		 * app path with `{id}` for the record id, and optional `recordPath`,
		 * where the record sits in the answer.
		 *
		 * @type {object|null}
		 */
		sourceConfig: {
			type: Object,
			default: null,
		},

		/**
		 * What the not-found state says, by the reason an `entitySource:
		 * "endpoint"` answered its 404 with (manifest `config.notFoundReasons`):
		 * `{ reasonPath, messages, default }`. `reasonPath` is where the reason
		 * sits in the answer (`reason` by default), `messages` maps a reason to
		 * its text, `default` is said for any other reason or an answer with
		 * none. The texts go through the app's translate. Without it the
		 * library's own not-found text shows.
		 *
		 * @type {{reasonPath?: string, messages?: Record<string, string>, default?: string}|null}
		 * @spec openspec/changes/detail-not-found-reasons/specs/detail-page/spec.md#requirement-a-detail-page-not-found-state-shows-the-reason-the-endpoint-answered
		 */
		notFoundReasons: {
			type: Object,
			default: null,
		},

		/**
		 * App routes that replace a record source's own route for a verb, by
		 * verb id (manifest `config.verbEndpoints`), such as
		 * `{ "complete": "/apps/dossiq/api/case-tasks/{id}/complete" }` for an
		 * app that checks something of its own before the engine completes the
		 * task. `{id}` is the record id. Only read with `entitySource`.
		 *
		 * @type {object|null}
		 */
		verbEndpoints: {
			type: Object,
			default: null,
		},

		/**
		 * OpenRegister register slug. Pair with `schema` to opt into the
		 * schema-driven mode: the page fuses the two into an internal
		 * `${register}-${schema}` object-type slug, registers it on the
		 * store, fetches the object identified by `objectId`, and auto-
		 * renders `CnObjectDataWidget` + `CnObjectMetadataWidget` when no
		 * default-slot content is supplied. Compatible with the existing
		 * `objectType` prop — `objectType` wins on collision, so legacy
		 * direct mounts are unaffected.
		 *
		 * @type {string}
		 */
		register: {
			type: String,
			default: '',
		},

		/**
		 * OpenRegister schema slug. See `register` for the schema-driven
		 * contract.
		 *
		 * @type {string}
		 */
		schema: {
			type: String,
			default: '',
		},

		/**
		 * Whether the manifest takes this page's register and schema along
		 * (`offline.takeAlong`; CnPageRenderer sets it). Offline, the page
		 * then opens the record from the device with its download time, and
		 * edit, the menu's actions and transitions are disabled. False: the
		 * offline database is never opened.
		 */
		offlineTakeAlong: {
			type: Boolean,
			default: false,
		},

		/**
		 * `openregister` offers, in the header's Actions, every action
		 * OpenRegister lists for the record (`GET .../{id}/actions`) whose
		 * `surfaces` hold `header` or `detail-menu`: a declared action runs with
		 * a dialog over its inputs, an unavailable one is disabled with the
		 * reason, and actions the reader may not run are absent
		 * (object-actions-declared-and-run). Manifest `config.actionsFrom`.
		 */
		actionsFrom: {
			type: String,
			default: '',
		},

		/** The action keys `actionsFrom` offers, in this order; empty offers all (`config.actionsInclude`). */
		actionsInclude: {
			type: Array,
			default: () => [],
		},

		/**
		 * Deprecated and ignored: the star is gone, a favourite is a follow with
		 * notifications off (OpenRegister `merge-follow-and-favourites`). Kept so a
		 * manifest that still sets `config.favourite` stays valid; use `follow`.
		 *
		 * @deprecated Use `follow`.
		 * @type {boolean|null}
		 */
		favourite: {
			type: Boolean,
			default: null,
		},

		/**
		 * The board look's follow row (manifest `config.followRow`):
		 * `presence: true` says who else has the record open now, with their
		 * initials, before the Follow control (DqZaak "Anouk Bakker kijkt nu
		 * ook naar deze zaak"); `count: false` draws no follower count.
		 *
		 * @type {{presence?: boolean, count?: boolean}|null}
		 * @spec openspec/specs/board-follow-row/spec.md#requirement-the-follow-row-can-say-who-else-is-looking
		 */
		followRow: {
			type: Object,
			default: null,
		},

		/**
		 * Follow toggle beside the title (manifest `config.follow`). Automatic
		 * (null): shown when the object carries `@self.watching`. `false`
		 * removes it, and the read then no longer asks for `@self.can`.
		 *
		 * @type {boolean|null}
		 */
		follow: {
			type: Boolean,
			default: null,
		},

		/** False when the register sends no change notifications to followers; the Follow tooltip then says so. */
		followNotifies: {
			type: Boolean,
			default: true,
		},

		/**
		 * Send `PUT .../read-state` once per page load after the object has
		 * rendered, when it carries `@self.unread`. `false` (manifest
		 * `config.markRead: false`) keeps the page from marking anything read.
		 */
		markRead: {
			type: Boolean,
			default: true,
		},

		/** After Mark as unread, go back one step in the router history. Default: stay, and emit `marked-unread`. */
		markUnreadNavigatesBack: {
			type: Boolean,
			default: false,
		},

		/**
		 * Extra `_extend[]` values for the object read (for markers OpenRegister
		 * returns only on request). `@self.can` is added whenever the Follow
		 * toggle can render.
		 *
		 * @type {string[]}
		 */
		extend: {
			type: Array,
			default: () => [],
		},

		/**
		 * Read the record's rights (manifest `config.permissions`): the object
		 * read asks for `@self.can`, and while `can.update` is false the edit
		 * form, the header actions with role `edit` or `update` and the inline
		 * editors are off. A record without `can` keeps today's controls.
		 */
		permissions: {
			type: Boolean,
			default: false,
		},

		/**
		 * A condition on the record, in the `visibleWhen` grammar (manifest
		 * `config.readOnlyWhen`): while it holds, the page treats the record
		 * as one it may not update, as with `can.update` false. The Edit
		 * button, the header actions with role `edit` or `update` and the
		 * inline editors are off. `{ field: "mergedInto", op: "notEmpty" }`
		 * keeps a record merged into another from being edited. It is decided
		 * on the page (no `endpoint` or `source`) and may read the
		 * `visibilityContext` records as `@context.<name>.<path>`. Null
		 * (the default) changes nothing.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-detail-page-can-make-a-record-read-only-by-a-condition
		 */
		readOnlyWhen: {
			type: Object,
			default: null,
		},

		/**
		 * Hide valueless fields on the auto-rendered data widget, instead of
		 * showing them with an em dash. See `CnObjectDataWidget`'s `hide-empty`.
		 *
		 * Set this from the manifest (`config.hideEmpty`) for a discriminated
		 * supertype — one schema holding several variants, where each object only
		 * carries the fields its variant uses. A widget that declares its own
		 * `content.hideEmpty` still wins over this page-level default.
		 *
		 * @type {boolean}
		 */
		hideEmpty: {
			type: Boolean,
			default: false,
		},

		/**
		 * Tab definitions forwarded to the host App's `CnObjectSidebar`
		 * via the injected `objectSidebarState`. Each entry follows the
		 * `CnObjectSidebar` tab shape (see that component for the exact
		 * fields). When empty (default) the sidebar falls back to its
		 * own default tab set. The actual `<CnObjectSidebar>` is rendered
		 * at `NcContent` level by `CnAppRoot` (ADR-017 — external sidebar
		 * pattern); this page only publishes the tabs.
		 *
		 * @type {Array<object>}
		 */
		sidebarTabs: {
			type: Array,
			default: () => [],
		},

		/**
		 * Documentation link surfaced in the page-header Actions menu. When
		 * set, the menu renders a "Documentation" entry that opens this URL
		 * in a new tab. The Refresh and Request-a-feature entries render by
		 * default regardless of this value.
		 */
		documentationUrl: {
			type: String,
			default: '',
		},

		/** Label for the Documentation entry in the header menu. */
		documentationLabel: {
			type: String,
			default: '',
		},

		/**
		 * Stable id for the page-header Actions menu — forwarded as the
		 * `widgetId` on the `@refresh` / `cn:page:refresh` payloads and as
		 * the `surface: "detail:<pageId>"` on the feature-request modal.
		 * Falls back to a slugified title when empty.
		 */
		pageId: {
			type: String,
			default: '',
		},

		/**
		 * Whether the user arranges each view (`views`) for themselves. On,
		 * the header offers Arrange view next to the view switch; the
		 * arrangement is stored per view and per user (the server, mirrored
		 * in the browser) and a reset returns the view to its manifest
		 * layout. Off (the default), a view renders as the manifest says.
		 *
		 * @type {boolean}
		 */
		userLayout: {
			type: Boolean,
			default: false,
		},

		/**
		 * Whether the Refresh entry renders in the page-header menu.
		 * Tri-state:
		 * - `true` / `false` — force it on or off.
		 * - `null` (the default) — **auto**: show Refresh only when it will
		 *   do something, i.e. a consumer attached an `@refresh` listener OR
		 *   the page is in schema-driven mode (`register` + `schema` +
		 *   `objectId`) and can self-fetch. Legacy `objectType`-mode detail
		 *   pages that never wire `@refresh` therefore show no dead button.
		 *
		 * @type {boolean|null}
		 */
		showRefresh: {
			type: Boolean,
			default: null,
		},

		/**
		 * Show an Edit button in the header that opens the record's schema
		 * form. Needs `register` + `schema` + `objectId` to have something to
		 * edit; without them the button stays hidden however this is set.
		 *
		 * `CnPageRenderer` turns this on for every schema-bound `type:"detail"`
		 * page, which is the same set of pages whose index tables stop offering
		 * an edit modal — the two are one rule, and shipping either half alone
		 * would leave records with two edit surfaces or none.
		 */
		showEditAction: {
			type: Boolean,
			default: false,
		},

		/** Label for the header Edit button, run through the host translate. Defaults to a translated "Edit". */
		editLabel: {
			type: String,
			default: '',
		},

		/** Title of the record edit form, run through the host translate. Empty uses the Edit button's label. */
		editTitle: {
			type: String,
			default: '',
		},

		/** One line under the edit form's title, run through the host translate. Empty shows none. */
		editSubtitle: {
			type: String,
			default: '',
		},

		/**
		 * One short line over the edit form's title (PqTicketBewerken "Bewerken ·
		 * PQ-2026-0417"), run through the host translate. Like the title and
		 * subtitle it may name the record with `{field}` tokens. Empty shows none.
		 */
		editEyebrow: {
			type: String,
			default: '',
		},

		/** The edit form's save button, run through the host translate. Empty keeps the form's own label. */
		editConfirmLabel: {
			type: String,
			default: '',
		},

		/**
		 * A note the record edit form closes on, under its fields
		 * (PqTicketBewerken "De status wijzig je hier niet: ..."), run through
		 * the host translate. Empty shows none.
		 *
		 * @spec openspec/specs/form-dialog/spec.md#requirement-a-form-can-close-on-a-note
		 */
		editFootnote: {
			type: String,
			default: '',
		},

		/**
		 * Whether a header refresh is in flight. Disables the Refresh entry
		 * and swaps its icon for a spinner. Wire this to the same flag the
		 * host toggles around its `@refresh` handler.
		 */
		refreshing: {
			type: Boolean,
			default: false,
		},

		/** Whether the Request-a-feature entry renders in the page-header menu. */
		showRequestFeature: {
			type: Boolean,
			default: true,
		},

		/**
		 * Whether the "Report a bug" entry renders in the page-header menu.
		 * On by default — the trio Request a feature / Report a bug /
		 * Documentation is the contract for every Conduction surface.
		 *
		 * @type {boolean}
		 */
		showReportBug: {
			type: Boolean,
			default: true,
		},

		/**
		 * Whether the Documentation entry renders in the page-header menu. On
		 * by default; the shared menu resolves the target itself, so leaving
		 * it on costs the host nothing.
		 *
		 * @type {boolean}
		 */
		showDocumentation: {
			type: Boolean,
			default: true,
		},

		/**
		 * Declarative lifecycle/transition actions (manifest `config.lifecycleActions`).
		 * When set, renders status-gated transition buttons in the page header driven
		 * by the object's `x-openregister-lifecycle`. Shape:
		 * `{ field?: 'status', transitions?: [{ from, to, action, label, confirm?, variant? }], autoFetch?: boolean }`.
		 * With just `{ field: 'status' }` the allowed transitions are fetched live from
		 * OpenRegister's `/available-actions` endpoint (server-authoritative). An
		 * explicit `transitions` array is filtered client-side by the object's current
		 * state. Omit (default `null`) to keep the current behaviour (no transition
		 * buttons). See `CnLifecycleActions`.
		 *
		 * @type {object|null}
		 */
		lifecycleActions: {
			type: Object,
			default: null,
		},

		/**
		 * Declarative header actions (manifest `config.headerActions`, #91
		 * Wave 3) rendered as items in the header's Actions menu via
		 * CnActionButtons — `api-call` (POST/PUT + toast + refresh),
		 * `open-form`, `toggle`, `navigate` / `open-modal`, each with an
		 * optional `visibleWhen` predicate. Distinct from `lifecycleActions`
		 * (state-machine transitions): these are free-form record actions
		 * (approve, send, archive). The page's object context drives
		 * `@objectId` / `@object.<field>` token + local-predicate resolution.
		 * Empty (the default) renders nothing.
		 *
		 * An entry with `href` is a link, never dispatched: an absolute
		 * `http(s)`, `mailto:`, `tel:` or `//host/...` URL as written, or an instance path
		 * (leading `/`) through `generateUrl()`, opening in place unless
		 * `target` is `'_blank'`.
		 *
		 * The menu, not a row of buttons: that is what the manifest schema has
		 * always said this key is, and what CnIndexPage already does with it.
		 * The two surfaces had drifted, and on a dossiq case — twelve actions —
		 * the button row squeezed the record's own title to a truncated stub.
		 * Edit stays a button because it is the one action a handler reaches
		 * for on nearly every visit.
		 *
		 * @type {Array<object>}
		 */
		headerActions: {
			type: Array,
			default: () => [],
		},

		/**
		 * Set to fold this page's own Edit button in with the header actions,
		 * so it becomes an entry in the Actions menu instead of a button
		 * standing beside it. `null` (the default) keeps Edit standalone, so
		 * every existing consumer's header is unchanged.
		 *
		 * The number itself no longer caps anything HERE: this page draws its
		 * header actions as Actions-menu entries (`display: "menu"`), where
		 * there are no buttons to cap. It is still CnActionButtons' `inline`
		 * count for a host that mounts that component in `buttons` mode — see
		 * that component's `inline` prop.
		 *
		 * @type {number|null}
		 */
		inlineActions: {
			type: Number,
			default: null,
		},

		/**
		 * Put this page's Edit in the Actions menu instead of a button, in every
		 * look. Unlike `inlineActions`, which the board look ignores, this folds
		 * Edit in there too, for a board whose header row draws only the
		 * record's own moves (the kvk cases and companies). Default keeps Edit a button.
		 */
		editInMenu: {
			type: Boolean,
			default: false,
		},

		/**
		 * Declarative related-object list sections (manifest
		 * `config.relatedCollections`). Each entry renders a titled
		 * `CnObjectListWidget` below the detail body, filtered to this object via
		 * `@objectId` / `@object.<field>` tokens. Shape per entry:
		 * `{ title?, register, schema, filter?, columns?, sort?, limit?, rowRoute? }`.
		 * Empty / omitted (default `[]`) renders nothing. See `CnRelatedCollections`.
		 *
		 * @type {Array<object>}
		 */
		relatedCollections: {
			type: Array,
			default: () => [],
		},

		/**
		 * Declarative cross-schema summary chips (manifest
		 * `config.summaryAggregates`). Each entry runs ONE count/sum/avg over a
		 * related schema scoped to this object and shows it as a stat chip in the
		 * header. Shape per entry:
		 * `{ label, register, schema, metric?, field?, filter?, format? }`.
		 * Empty / omitted (default `[]`) renders nothing. See `CnSummaryAggregates`.
		 *
		 * @type {Array<object>}
		 */
		summaryAggregates: {
			type: Array,
			default: () => [],
		},

		/**
		 * Declarative relation-link actions (manifest `config.relationLinks`).
		 * Each entry renders a button that opens a search-and-link modal which
		 * patches a foreign-key field on THIS object with the chosen object's id.
		 * Shape per entry:
		 * `{ label?, register, schema, fkField, labelField?, allowCreate?, title?, selectLabel? }`.
		 * Empty / omitted (default `[]`) renders nothing.
		 *
		 * @type {Array<object>}
		 */
		relationLinks: {
			type: Array,
			default: () => [],
		},

		/**
		 * Declarative IN-BODY sections (manifest `config.bodyWidgets`). Each
		 * entry renders a REGISTERED host-app component as a titled section in
		 * the page BODY (not the sidebar), with the object/page context injected.
		 * This is the primitive that lets a rich bespoke detail page (BRP panels,
		 * activity timelines, comms history, relationship graphs, bookings, …)
		 * become declarative while keeping its sections in the body. Shape per
		 * entry:
		 * `{ id?, component, title?, props?, placement?, colSpan? }`.
		 *   - `component` — registry name resolved from the app's v2 `registry`
		 *     (any `kind` exposing a `.component`, e.g. `kind:"section"` or
		 *     `kind:"widget"`) or the legacy `customComponents` map. NO sidebar
		 *     tab is required (unlike integration widgets).
		 *   - `props` — values are token-resolved: `@objectId` → this object's id,
		 *     `@object.<field>` → a field off it, `@workspace.<key>` → page
		 *     context; unset `@…?` optional / unresolved tokens are dropped.
		 *   - `placement` — `before-body` | `after-data` | `after-related` | `end`
		 *     (default `end`). Controls where in the body the section lands.
		 *   - `colSpan` — 1–12 grid span when sections share a placement.
		 * The loaded object + objectId are also `provide`d on `cnSectionContext`
		 * so a host component can inject them instead of taking explicit props.
		 * Empty / omitted (default `[]`) renders nothing. See `CnBodySections`.
		 *
		 * @type {Array<{id?: string, component: string, title?: string, props?: object, placement?: string, colSpan?: number}>}
		 */
		bodyWidgets: {
			type: Array,
			default: () => [],
		},

		/**
		 * Vue-router route NAME to navigate to after a create-form save (the
		 * create archetype: a `type:"detail"` page whose route carries no `:id`).
		 * The created object's id is passed as the `id` route param. When empty
		 * (the default) the page navigates back in history after a successful
		 * create instead. See `isCreateMode`.
		 *
		 * @type {string}
		 */
		createRoute: {
			type: String,
			default: '',
		},

		/**
		 * Page-level app config map exposed to declarative widget / section
		 * config via the `@config.<key>` token (e.g. the reporting `currency`
		 * the setup wizard captures). Provided to descendants on `cnAppConfig`,
		 * so a stat widget's `format: { style: 'currency', currency:
		 * '@config.currency' }` formats with the configured value (falling back
		 * to the literal default when unset). A manifest renderer typically seeds
		 * this from `loadState(appId, 'config', {})`. Empty (default) leaves every
		 * `@config.<key>` token to fall back to its literal default.
		 *
		 * @type {object}
		 */
		appConfig: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Next and previous within the list this record was opened from, as
		 * returned by `useListNavigation`. Omit it and neither control
		 * renders, which is what a record reached by a bare link must do:
		 * stepping through an order the reader never chose is worse than
		 * offering no step at all.
		 *
		 * @type {{ available: boolean, isFirst: boolean, isLast: boolean, position: number, total: number }}
		 */
		listNavigation: {
			type: Object,
			default: null,
		},

		/**
		 * Router location of the previous record, as `useListNavigation`'s
		 * `previousRoute`. When set, the previous control is a real link
		 * (middle-click, open in new tab) and `previous-record` is emitted
		 * with `{ event, to }` after it navigated. Null keeps it a button.
		 *
		 * @type {object|string|null}
		 */
		previousTo: {
			type: [Object, String],
			default: null,
		},

		/**
		 * Router location of the next record, as `useListNavigation`'s
		 * `nextRoute`. Same behaviour as `previousTo`.
		 *
		 * @type {object|string|null}
		 */
		nextTo: {
			type: [Object, String],
			default: null,
		},

		/**
		 * The page's primary action, as declared on its manifest page. Renders
		 * as the header's primary button and is the target the skip link
		 * lands on. Omit it and neither renders.
		 *
		 * @type {{ id?: string, label: string, icon?: string, route?: string, href?: string }}
		 */
		primaryAction: {
			type: Object,
			default: null,
		},

		/**
		 * Puts the active tab in the path: the route's `tab` param names the
		 * tab by its `path` (`/projects/12/board`), switching tabs changes the
		 * path and Back returns to the previous tab. A `?_tab=<id>` link still
		 * opens its tab. The page's route must declare the `:tab?` param.
		 *
		 * @type {boolean}
		 */
		tabRoutes: {
			type: Boolean,
			default: false,
		},

		/**
		 * Puts the active tab in the address as `?_tab=<id>`, so a link points
		 * at a tab of this record rather than at the record. Off by default,
		 * which leaves the address exactly as it is today.
		 *
		 * @type {boolean}
		 */
		tabInAddress: {
			type: Boolean,
			default: false,
		},

		// ── The action model (detail-action-model-and-case-surfaces) ────

		/**
		 * The primary action per stage (manifest `config.primaryActionByStage`):
		 * a map from a stage value to an action. When the record's stage has
		 * an entry, that action is the page's primary button, so the button
		 * names the next step: "Take on" on a new case, "Publish" on a
		 * decided one. An entry is an action object in the `headerActions`
		 * shape, or the id of a declared header action. A stage without an
		 * entry falls back to `primaryAction`.
		 *
		 * @type {Record<string, string|object>|null}
		 */
		primaryActionByStage: {
			type: Object,
			default: null,
		},

		/**
		 * Dot-path to the field that holds the record's stage. Read by
		 * `primaryActionByStage` and `nextStep`.
		 *
		 * @type {string}
		 */
		stageField: {
			type: String,
			default: 'status',
		},

		/**
		 * Always visible buttons in the header (manifest `config.quickActions`)
		 * for the few actions a handler uses on every record. At most three
		 * render; later entries are dropped. An entry is an action object in
		 * the `headerActions` shape, or the id of a declared header action,
		 * which then leaves the Actions menu. `{ id, tabs?, notTabs? }` names
		 * a declared action that is a button only beside those body tabs, as
		 * a side card follows them; elsewhere it stays in the Actions menu.
		 * A button takes its action's `variant`: `primary`, `tertiary` and
		 * `error` as NcButton draws them, `outline` a white button with a
		 * primary-coloured border and label, `tonal` the tonal pill; any
		 * other value or none is secondary.
		 *
		 * @type {Array<string|object>}
		 */
		quickActions: {
			type: Array,
			default: () => [],
		},

		/**
		 * What the Actions menu itself shows (manifest `config.actionsMenu`):
		 * `{ showRefresh?, showHelpLinks?, showMarkUnread?, showOpenSidebar?, label? }`.
		 * `showRefresh: false` removes Refresh. `showHelpLinks: false` removes
		 * Request a feature, Report a bug and Documentation, for an app that
		 * offers them in its own help menu. `showMarkUnread: false` and
		 * `showOpenSidebar: false` remove those two built-in entries, for a
		 * menu the board draws without them (DqZaakMeer). `label` names the
		 * menu, for example "More". `null` (the default) changes nothing.
		 *
		 * @type {{showRefresh?: boolean, showHelpLinks?: boolean, showMarkUnread?: boolean, showOpenSidebar?: boolean, label?: string}|null}
		 */
		actionsMenu: {
			type: Object,
			default: null,
		},

		/**
		 * The "what now" card (manifest `config.nextStep`):
		 * `{ field?, stagesFrom?, stages: { <stage>: { title?, checklist, after? } } }`.
		 * Each checklist item is `{ label, doneField?, doneWhen?, hint? }`.
		 * `stagesFrom` is a field path read like a `visibleWhen` field
		 * (`@context.caseType.nextStep`): when it holds a stages map (or an
		 * object with `stages`), that map replaces `stages` for this record, so
		 * a case type keeps its own stage texts. Otherwise `stages` stays. An
		 * object with `stages` may also name `field`, the dot-path its stages
		 * are keyed on, for a record type whose steps share the page's stage.
		 * Rendered above the body for a stage that declares a checklist, with
		 * the primary button inside it. `tabs` / `notTabs` tie the card to
		 * body tabs as a side card. See `CnNextStepCard`.
		 *
		 * @type {object|null}
		 */
		nextStep: {
			type: Object,
			default: null,
		},

		/**
		 * A pill above the title saying what kind of record this is
		 * (manifest `config.typePill`): `{ field, colorMap?, labels?, variant? }`.
		 * Rendered through `CnStatusBadge`; `colorMap` is keyed on the field's
		 * raw value, `labels` maps a raw value to the text to show. Instead of
		 * `field`: `text`, a constant ("Inwoner"), or `countFrom`
		 * (`{ register, schema, filter? }`) with `countLabel` (`{ one, other }`
		 * with `{count}`), a count of a related list ("1 lopende zaak") that
		 * shows nothing at 0. With `resolve: { register, schema, labelField?,
		 * colorField?, iconField? }` the pill shows the referenced record's
		 * label, takes its tone from that record's colour (an NL Design System
		 * hue such as `red`, or a badge role) and shows its icon. `values`
		 * draws a `field` pill only for those raw values (a priority pill for
		 * `high` and `urgent` only).
		 *
		 * @type {{field?: string, text?: string, countFrom?: object, countLabel?: object, colorMap?: object, labels?: object, variant?: string, resolve?: object, values?: Array<string>}|null}
		 */
		typePill: {
			type: Object,
			default: null,
		},

		/**
		 * A pill above the title saying where the record stands (manifest
		 * `config.statusPill`). Same shape as `typePill`.
		 *
		 * @type {{field: string, colorMap?: object, labels?: object, variant?: string}|null}
		 */
		statusPill: {
			type: Object,
			default: null,
		},

		/**
		 * Fields shown as chips under the title (manifest `config.headerFields`):
		 * each entry a property key, or `{ key, format, labelField, colorField,
		 * warnWhenPast, text }`. `format` is `text` (default), `mono`, `strong` (bold text, no chip frame), `badge`, `user`
		 * or `date`. `text` is a template filled from the record as `headerMeta`
		 * is ("behandelaar {assignee|user}"). An empty value shows no chip; no row without chips.
		 *
		 * @type {Array<string|{key: string, format?: string, labelField?: string, colorField?: string, warnWhenPast?: boolean, text?: string}>}
		 */
		headerFields: {
			type: Array,
			default: () => [],
		},

		/**
		 * Leaf id of a page-layout provider (manifest `config.layoutLeaf`), for
		 * example `buildiq-page-layout`. When set, the page reads
		 * `{layoutApiBase}/objects/{register}/{schema}/{id}/integrations/{layoutLeaf}`
		 * once the record has loaded and lets the first answered layout replace,
		 * part by part, `headerFields` (`header.fields`), the order and labels of
		 * `sidebarTabs` (`tabs`) and the body `widgets` (`widgets`). A part the
		 * answer does not carry keeps the manifest's. Empty (default) makes no
		 * request; a failing read or no item renders the manifest unchanged.
		 *
		 * @type {string}
		 */
		layoutLeaf: {
			type: String,
			default: '',
		},

		/**
		 * API base the `layoutLeaf` read goes through, the same base
		 * `CnIntegrationCard` reads leaves from.
		 *
		 * @type {string}
		 */
		layoutApiBase: {
			type: String,
			default: '/apps/openregister/api',
		},

		/**
		 * Draw the header fields as one plain line of muted text with a middle
		 * dot between the values, without chip frames (manifest
		 * `config.headerFieldsPlain`): "HR-2026-0412 · stap 4 van 5 ·
		 * behandelaar Sanne Verhoeven", as the KVK case boards draw it beside
		 * the pills.
		 *
		 * @spec openspec/changes/detail-header-fields-plain/specs/detail-page/spec.md#requirement-a-detail-header-can-draw-its-fields-as-one-plain-line
		 */
		headerFieldsPlain: {
			type: Boolean,
			default: false,
		},

		/**
		 * Whether the type eyebrow (the type label above the record name)
		 * renders once the record resolves. `false` (manifest
		 * `config.showTypeEyebrow: false`) drops it for a header that says
		 * the type in a pill instead.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-detail-page-drops-its-eyebrow-and-shows-a-breadcrumb
		 */
		showTypeEyebrow: {
			type: Boolean,
			default: true,
		},

		/**
		 * A breadcrumb line above the header (manifest `config.breadcrumb`):
		 * `{ label, route?, params?, href? }` names the list the record
		 * belongs to; the record's display name follows as the current
		 * crumb. `label` goes through the host translate function and shows
		 * as text; `icon` (an MDI name, e.g. `Home`) draws that icon instead,
		 * with the label as its accessible name. `currentField` names a field
		 * of the record (a dotted path, e.g. `identifier`) whose value is the
		 * current crumb instead of the display name; an empty value falls back
		 * to the display name. `separator` draws that text (e.g. `/`) between
		 * the crumbs instead of the chevron. Null (the default) draws no
		 * trail.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-detail-page-drops-its-eyebrow-and-shows-a-breadcrumb
		 * @spec openspec/specs/zuiddrecht-pixel-gaps-2/spec.md#requirement-a-declared-breadcrumb-label-shows-as-text
		 * @spec openspec/specs/zuiddrecht-pixel-gaps-3/spec.md#requirement-a-breadcrumb-can-name-the-record-by-a-field-and-use-a-text-separator
		 * A list of such crumbs draws a deeper trail ("Settings / Case types /"
		 * and then the record); `currentField` and `separator` may sit on any
		 * of them. A crumb with `parent` (a `visibilityContext` name) instead
		 * of `label` is the record's parent: its `labelField` value (else its
		 * name), linked by `route` + `param` (default `id`) or `href` with
		 * `{id}`; it drops out when the record has no parent.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-sub-record-trail-can-show-its-parent-record
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-record-page-breadcrumb-can-name-more-than-one-level
		 * @type {{label: string, route?: string, params?: object, href?: string, icon?: string, currentField?: string, separator?: string}|Array<object>|null}
		 */
		breadcrumb: {
			type: [Object, Array],
			default: null,
		},

		/**
		 * Whether the record's widget cards (the body grid and the side
		 * column) keep their overflow Actions menu when their definition does
		 * not say (`showActions`). `false` (manifest
		 * `config.showWidgetActions: false`) drops it, as on a dashboard; a
		 * widget with `showActions: true` keeps its menu. A card that offers
		 * an Add action keeps the menu that holds it. When the key is not set
		 * it is true, and false under the board look.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps-3/spec.md#requirement-a-detail-page-can-drop-the-widget-actions-menu
		 */
		showWidgetActions: {
			type: Boolean,
			default: null,
		},

		/**
		 * A field path whose value picks the tabs of the page's `tabs` widgets
		 * and their order for this record (manifest `config.tabsFrom`), read
		 * like a `visibleWhen` field: `@context.caseType.tabs` reads the list a
		 * case type keeps. A non-empty list of tab ids (a tab's `id`, else its
		 * `widgetId`, or the string entry itself) keeps those tabs in that
		 * order and leaves the rest out. An entry `{ id, label }` also renames
		 * that tab (a string, or a language map). Any other value keeps the
		 * declared tabs. Edit mode shows them all. A tab declared
		 * `pinned: true` stays when the pick leaves it out.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-record-can-pick-its-tabs-and-their-order
		 */
		tabsFrom: {
			type: String,
			default: '',
		},

		/**
		 * A column of cards beside the body (manifest `config.sideColumn`),
		 * for the record's facts: deadline, requester, handler, links. Each
		 * entry is a widget definition (`{ id?, type, title?, content? }`) or
		 * the id of a widget declared in `widgets`. The column stacks under
		 * the body on a narrow page. Empty (the default) leaves the layout as
		 * it is. An entry with `tabs` (tab ids of the body's `tabs` widget)
		 * shows only while one of those tabs is open (DqZaaktypeVelden: the
		 * option list beside Velden).
		 *
		 * @type {Array<string|object>}
		 */
		sideColumn: {
			type: Array,
			default: () => [],
		},

		/**
		 * A row of widgets across the whole page, above the body and the side
		 * column (manifest `config.band`). Each entry is the id of a widget
		 * declared in `widgets`, a widget definition, or `{ widgetId, span,
		 * chrome }`; `span` is the entry's share of the row in twelfths
		 * (default 12) and the row wraps; `chrome` is `card` or `bare` (a
		 * banner defaults to bare, anything else to card, so a widget that
		 * draws its own card, such as a KPI, asks for bare). Each entry
		 * follows its `visibleWhen`. Empty (the default) draws no band.
		 *
		 * @type {Array<string|object>}
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-detail-page-can-draw-a-band-across-the-page-above-the-body-and-the-side-column
		 */
		band: {
			type: Array,
			default: () => [],
		},

		/**
		 * The band's density (manifest `config.bandDensity`). `compact` draws
		 * it as boards PqKlant and PqOrganisatie do: 12px between tiles, 20px
		 * between rows, tiles down to 120px, and a figure as a small white
		 * tile (13px label over a 20px value). Empty keeps the default band.
		 *
		 * @type {'' | 'compact'}
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-detail-band-can-be-compact
		 */
		bandDensity: {
			type: String,
			default: '',
			validator: (value) => ['', 'compact'].includes(value),
		},

		/**
		 * Page-level filters (manifest `config.pageFilters`), the same a
		 * dashboard takes: each writes its choice into the page's workspace
		 * context, which every widget on the page reads through
		 * `@page.<key>` / `@workspace.<key>`. Drawn in the band, above its
		 * widgets (PtPortal "Periode").
		 *
		 * @type {Array<{key: string, label?: string, type?: string, control?: ('select'|'segmented'), options?: Array<{value: (string|number), label: string}>, optionsFrom?: object, clearable?: boolean, placeholder?: string, default?: (string|number)}>}
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-detail-page-can-draw-page-filters-that-its-widgets-read
		 */
		pageFilters: {
			type: Array,
			default: () => [],
		},

		/**
		 * A field path whose value picks the side column and its order for
		 * this record (manifest `config.sideColumnFrom`), read like a
		 * `visibleWhen` field: `@context.caseType.sideCards` reads the list a
		 * case type keeps. A non-empty list of ids keeps those `sideColumn`
		 * entries, in that order, and leaves the rest out; each still follows
		 * its own `visibleWhen`. Any other value keeps `sideColumn` as
		 * declared, so a record whose list is empty changes nothing.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-record-can-pick-the-side-column-and-its-order
		 */
		sideColumnFrom: {
			type: String,
			default: '',
		},

		/**
		 * The side column's order in the board look (manifest
		 * `config.sideColumnOrder`): `board` puts a notice first and the
		 * History card last; `declared` keeps the order of `sideColumn`, for a
		 * board that draws History on top. A list the record picks
		 * (`sideColumnFrom`) keeps its own order either way.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-detail-page-can-keep-its-side-column-in-the-declared-order
		 */
		sideColumnOrder: {
			type: String,
			default: 'board',
			validator: (value) => ['board', 'declared'].includes(value),
		},

		/**
		 * A field path, read like a `visibleWhen` field, whose list of
		 * declared header action ids picks this record's quick actions
		 * (manifest `config.quickActionsFrom`, e.g.
		 * `@context.caseType.quickActions`). Only ids of `headerActions` are
		 * taken, so the record's data never defines an action. An empty or
		 * missing list keeps `quickActions`. A list of paths is read in
		 * order and the first that names a declared action wins, so a newer
		 * key (`@context.caseType.headerActions`) can lead an older one.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-record-can-pick-its-quick-actions
		 * @spec openspec/specs/detail-page/spec.md#requirement-quick-actions-can-be-read-from-more-than-one-path
		 */
		quickActionsFrom: {
			type: [String, Array],
			default: '',
		},

		/**
		 * A field path, read like a `visibleWhen` field, whose value names the
		 * declared header action drawn as this record's primary button
		 * (manifest `config.primaryActionFrom`, e.g.
		 * `@context.caseType.primaryAction`). Only an id of `headerActions`
		 * is taken, and only while that action's own `visibleWhen` shows it,
		 * so the record's data never defines or widens an action. Otherwise
		 * the stage's primary action and `primaryAction` stay.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-record-can-name-its-primary-action
		 */
		primaryActionFrom: {
			type: String,
			default: '',
		},

		/**
		 * A field path, read like a `visibleWhen` field, whose list of
		 * transition actions joins this record's header actions (manifest
		 * `config.transitionActionsFrom`, e.g.
		 * `@context.caseType.transitionActions`). Each entry is
		 * `{ id, label, to | transition, reason?, icon?, successMessage?, variant? }`
		 * (`variant` styles its button like any header action's, e.g.
		 * `error-outline` for a refusal) and becomes a header action of type `transition`; nothing else the
		 * data says becomes an action. A transition action is offered only
		 * while OpenRegister's `/available-actions` offers its move, and the
		 * move goes through the same transition endpoint a stage click uses,
		 * so the record's data cannot widen what a reader may do. Its id can
		 * be named by `quickActionsFrom` and `primaryActionFrom`; an id the
		 * page already declares keeps the page's action.
		 *
		 * @spec openspec/specs/transition-header-action/spec.md#requirement-a-record-can-declare-its-transition-actions
		 */
		transitionActionsFrom: {
			type: String,
			default: '',
		},

		/**
		 * Draw the header as a card (manifest `config.headerCard: true`): the
		 * pills, the title and the actions on the page's surface colour inside
		 * a bordered, rounded box, as the board's case header. Off by default,
		 * which keeps the header on the page ground.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps-2/spec.md#requirement-a-detail-header-can-be-a-card-that-holds-a-widget
		 */
		headerCard: {
			type: Boolean,
			default: false,
		},

		/**
		 * The header buttons on a row of their own under the title (manifest
		 * `config.headerActionsBelow`), as board PqLead draws them, instead of
		 * beside it.
		 *
		 * @spec openspec/specs/detail-actions-below-title/spec.md#requirement-a-detail-page-can-put-its-header-buttons-under-the-title
		 */
		headerActionsBelow: {
			type: Boolean,
			default: false,
		},

		/**
		 * Put the header buttons under the title only for the records this
		 * local `visibleWhen` holds for (manifest `config.headerActionsBelowWhen`),
		 * so one detail page can follow two boards: kvk/DqCaseAnnualAccounts
		 * draws a filing case's actions under the header line, and
		 * kvk/DqCaseSoleProprietorship draws them on the pills row. `null` (the
		 * default) leaves it to `headerActionsBelow`; `headerActionsBelow: true`
		 * puts them below for every record.
		 *
		 * @type {object|null}
		 * @spec openspec/changes/detail-header-line-tile-state/specs/detail-page/spec.md#requirement-a-detail-header-can-put-its-actions-below-for-some-records
		 */
		headerActionsBelowWhen: {
			type: Object,
			default: null,
		},

		/**
		 * Where the board look draws the breadcrumb (manifest
		 * `config.breadcrumbPlacement`): `'row2'` (the default) in the header's
		 * second row beside the pills, as DqZaak draws it, or `'above'` on a
		 * line of its own above the header, as the KVK detail boards draw it.
		 * The Nextcloud look always draws it above.
		 *
		 * @spec openspec/changes/detail-breadcrumb-above-header/specs/detail-page/spec.md#requirement-the-board-look-can-draw-the-breadcrumb-above-the-header
		 */
		breadcrumbPlacement: {
			type: String,
			default: 'row2',
			validator: (value) => ['row2', 'above'].includes(value),
		},

		/**
		 * Labelled facts under the record's name (manifest `config.headerFacts`):
		 * `[{ label, text, when? }]`, each `text` a template filled from the
		 * record as `headerLine` is ("{address.postcode|postcode}"), the label
		 * muted and the value bold, as kvk/DqCompany draws "KVK-nummer 90733105
		 * Hoofdvestiging 990000733101 Bezoekadres Veenbloemweg 5, 3812 ZX
		 * Amersfoort". A fact whose `when` does not hold, or whose template
		 * fills no token, is left out.
		 *
		 * @type {Array<{label: string, text: string, when?: object}>}
		 * @spec openspec/changes/detail-header-facts/specs/detail-page/spec.md#requirement-a-detail-header-can-draw-labelled-facts-under-the-name
		 */
		headerFacts: {
			type: Array,
			default: () => [],
		},

		/**
		 * Draw the tab strip of the body's `tabs` widget at the foot of the
		 * header card (manifest `config.tabsInHeader`), across the card's full
		 * width above the body and the side column, as kvk/DqCompany draws it.
		 * The widget keeps its panels and its open tab; only its strip moves.
		 * Tabs marked `overflow` (other than the open one) go under a More
		 * menu at the strip's end, named by the widget's `moreLabel`; the
		 * widget's Actions menu beside the strip is not drawn. Off (the
		 * default), or with no `tabs` widget on the page, the strip stays in the
		 * widget.
		 *
		 * @type {boolean}
		 * @spec openspec/changes/detail-tabs-in-header/specs/detail-page/spec.md#requirement-a-detail-page-can-draw-its-tab-strip-in-the-header
		 * @spec openspec/specs/detail-page/spec.md#requirement-the-header-strip-keeps-overflow-tabs-under-more
		 */
		tabsInHeader: {
			type: Boolean,
			default: false,
		},

		/**
		 * A line under the record's name, filled from the record (manifest
		 * `config.headerLine`): a template like `headerMeta`'s (`{path}`,
		 * `{path|format}`; an empty token drops itself and its separator), or
		 * `[{ when?, text }]`, where the first entry whose local `visibleWhen`
		 * holds for the record (or that has no `when`) gives the template. No
		 * entry, or a line with no value, draws nothing. Both looks draw it.
		 *
		 * @type {string|Array<{when?: object, text: string}>}
		 * @spec openspec/changes/detail-header-line-tile-state/specs/detail-page/spec.md#requirement-a-detail-header-can-draw-a-line-under-the-name
		 */
		headerLine: {
			type: [String, Array],
			default: '',
		},

		/**
		 * A square tile with an icon beside the record's name (manifest
		 * `config.headerTile`): `{ icon, when? }`, `icon` an icon name CnIcon
		 * resolves, `when` an optional local `visibleWhen` on the record. Its
		 * colours are `--cn-detail-header-tile-background` and
		 * `--cn-detail-header-tile-color`. `null` (the default) draws none.
		 *
		 * @type {{icon: string, when?: object}|null}
		 * @spec openspec/changes/detail-header-line-tile-state/specs/detail-page/spec.md#requirement-a-detail-header-can-draw-a-tile-beside-the-name
		 */
		headerTile: {
			type: Object,
			default: null,
		},

		/**
		 * States the header carries for the record (manifest
		 * `config.headerStateWhen`): `[{ when, state }]`. Every entry whose
		 * local `visibleWhen` holds adds the class
		 * `cn-detail-page__header--state-<state>` and its name to the header's
		 * `data-header-state`, so a theme can style a late case's header
		 * (kvk/DqCaseAnnualAccounts draws its top line red). A state is
		 * lowercase letters, digits and dashes; anything else is ignored.
		 *
		 * @type {Array<{when: object, state: string}>}
		 * @spec openspec/changes/detail-header-line-tile-state/specs/detail-page/spec.md#requirement-a-detail-header-carries-the-states-its-record-is-in
		 */
		headerStateWhen: {
			type: Array,
			default: () => [],
		},

		/**
		 * The id of a widget declared in `widgets` to render inside the header,
		 * on its own row under the title and the actions (manifest
		 * `config.headerWidget`), e.g. the stages bars. It renders without a
		 * card of its own and leaves the body grid. Empty (the default), or an
		 * id that names no widget, renders nothing extra.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps-2/spec.md#requirement-a-detail-header-can-be-a-card-that-holds-a-widget
		 */
		headerWidget: {
			type: String,
			default: '',
		},

		/**
		 * Records the page reads beside the loaded one, so a `visibleWhen`
		 * can ask about them (manifest `config.visibilityContext`). Each entry
		 * is `{ <name>: { field, register, schema } }`: `field` is the
		 * property of the loaded record holding the other record's id, and a
		 * condition reads that record as `@context.<name>.<path>`. A case page that
		 * declares `{ caseType: { field: "caseType", register: "dossiq",
		 * schema: "caseType" } }` can show a widget for some case types only
		 * with `{ field: "@context.caseType.category", op: "in", value: [...] }`.
		 * A record that cannot be read is absent, so its condition fails safe.
		 * Empty (the default) reads nothing extra.
		 *
		 * @spec openspec/specs/detail-widgets-visible-when/spec.md#requirement-a-detail-page-can-load-records-a-condition-names
		 */
		visibilityContext: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Ask why the reader opens the record before the page shows it, and
		 * record the answer (manifest `config.accessPurpose`). `{ when, options,
		 * url, title?, description? }`: `when` is a condition in the
		 * `visibleWhen` grammar on the record and its `visibilityContext`
		 * records (DqSociaalDomein: the case type lists special categories of
		 * personal data); `options` the purposes offered (`{ value, label }`,
		 * "Other" with a written purpose is always added); `url` the app
		 * endpoint that records the purpose (POST `{ purpose, note }`, `{objectId}`
		 * filled in). The page shows nothing of the record until the endpoint
		 * accepts, and does not ask again for the same record in the same
		 * browser session. A refusal keeps the record closed. `null` (the
		 * default) asks nothing.
		 *
		 * `checkUrl` (GET, `{objectId}` filled in) is asked first: an answer
		 * `{ required: false }` opens the record without the dialog (the app
		 * recorded the purpose itself, as for the case's own handler); any
		 * other answer, or a failure, shows the dialog. An option's `hint`
		 * is a line under it saying what choosing it does besides recording it.
		 * `closedTitle`, `closedDescription` and `closedAction` replace the
		 * library's wording of the closed page after the dialog is cancelled
		 * ("This record ..."), so the app can name its own kind of record.
		 *
		 * @spec openspec/specs/detail-access-purpose/spec.md#requirement-a-detail-page-can-ask-for-a-purpose-before-it-opens
		 * @type {object|null}
		 */
		accessPurpose: {
			type: Object,
			default: null,
		},

		/**
		 * Whether the current user administers this instance. Shows the
		 * `adminOnly` header actions. `null` (the default) reads it from
		 * `getCurrentUser()`. Visibility only, never an authorization
		 * decision: the endpoint behind an action decides who may call it.
		 *
		 * @type {boolean|null}
		 */
		isAdmin: {
			type: Boolean,
			default: null,
		},

		/**
		 * The look this page is drawn in (`nextcloud` or `board`). Empty (the
		 * default) takes the app's look, which CnAppRoot or CnPageRenderer
		 * provides, so a manifest's `look` reaches the page without a prop.
		 *
		 * @spec openspec/specs/detail-page-board-look/spec.md
		 */
		look: {
			type: String,
			default: '',
		},

		/**
		 * The meta line on row 2 of the board look's header (manifest
		 * `config.headerMeta`): a field template such as `"via {channel}"`.
		 * Every `{path}` is read from the record (an enum field as its label);
		 * `{path|format}` formats it (`weekday`, `longdate`, `time`, `user`,
		 * `currency:EUR`, ...). An empty token drops itself and its separator;
		 * a line with no value at all is dropped. Only the board look draws it.
		 * `{ count, one, other, zero? }` picks a form by the `headerMetaCounts`
		 * total named `count` ("1 lopende zaak" / "2 lopende zaken"); each form
		 * is translated on its own, and `zero` (when given) is used for none.
		 *
		 * @spec openspec/specs/detail-page-board-look/spec.md#requirement-the-detail-header-is-two-rows-on-the-ground
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-header-line-can-name-a-count-in-the-singular-or-the-plural
		 */
		headerMeta: {
			type: [String, Object],
			default: '',
		},

		/**
		 * Header lines that depend on the record (manifest
		 * `config.headerMetaWhen`): `[{ when, text }]`, a local `visibleWhen`
		 * condition on the record and a template like `headerMeta`'s. The first
		 * entry whose condition holds replaces `headerMeta`; none leaves it.
		 * PqOfferte: "not sent yet" on a draft.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-header-line-can-depend-on-the-record
		 */
		headerMetaWhen: {
			type: Array,
			default: () => [],
		},

		/**
		 * The lists `headerMeta` counts (manifest `config.headerMetaCounts`), as
		 * on a list page: `{ <name>: { register, schema, filter? } | { entitySource } }`,
		 * each read as one total and filled in for `{count:<name>}` ("een van
		 * {count:organisations} organisaties op deze omgeving", DqTenant). While
		 * a count loads, or when it fails, the line is left out.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-record-page-header-line-can-count-a-list
		 * @type {Record<string, object>|null}
		 */
		headerMetaCounts: {
			type: Object,
			default: null,
		},

		/**
		 * Read the record's newest create or update entry from its audit
		 * trail and offer it to `headerMeta` as `{_lastChange.userName}`,
		 * `{_lastChange.user|user}` and `{_lastChange.created|date}`
		 * ("laatst gewijzigd 2 okt door Lars de Koning", DqZaaktype). A record
		 * does not say who changed it last; its trail does. A trail that
		 * cannot be read leaves the tokens empty.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-the-header-meta-line-can-name-who-changed-the-record-last
		 */
		headerMetaLastChange: {
			type: Boolean,
			default: false,
		},

		/**
		 * Read the record's newest create or update entry (as
		 * `headerMetaLastChange` does) for the widgets on the page: a facts
		 * card reads it as `_lastChange.userName` / `_lastChange.created`
		 * ("Laatst gewijzigd op 3 oktober door Pieter Jansen", DqContact
		 * "Historie"). `headerMetaLastChange` provides it as well.
		 *
		 * @spec openspec/specs/record-last-change-in-widgets/spec.md#requirement-a-widget-can-read-who-changed-the-record-last
		 */
		recordLastChange: {
			type: Boolean,
			default: false,
		},

		/**
		 * The accessible name of the tab list under the board look (manifest
		 * `config.tabsLabel`). Empty gives "<type> parts", for example "Case
		 * parts", from the page title.
		 *
		 * @spec openspec/specs/detail-page-board-look/spec.md#requirement-folder-tabs-take-the-board-strip
		 */
		tabsLabel: {
			type: String,
			default: '',
		},

		/**
		 * The field holding the record's identifier (manifest
		 * `config.identifierField`, for example `identifier`). Under the board
		 * look the side column's History card ends with a line naming it.
		 *
		 * @spec openspec/specs/detail-page-board-look/spec.md#requirement-body-and-side-cards-take-the-board-anatomy
		 */
		identifierField: {
			type: String,
			default: '',
		},

		/**
		 * The record field the header names the record by (manifest
		 * `config.titleField`, a dotted path such as `number`), as an invoice
		 * page names the invoice number. An empty value falls back to the
		 * display name. Empty (the default) changes nothing.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-detail-page-can-name-the-record-by-a-field
		 */
		titleField: {
			type: String,
			default: '',
		},

		/**
		 * A line the header names the record by, built from its fields
		 * (manifest `config.titleTemplate`, "Shift {floatAt|date}, {drawer}"),
		 * in the host's translation. Wins over `titleField`; a template with an
		 * empty field falls back to it.
		 */
		titleTemplate: {
			type: String,
			default: '',
		},
	},

	emits: [
		'create-cancel',
		'created',
		'edited',
		'geo-saved',
		'layout-change',
		'layout-resolved',
		'marked-unread',
		'open-integration',
		'refresh',
		'related-object-click',
		'related-row-click',
		'relation-linked',
		'request-feature',
		'transitioned',
		'update:layout',
		'widget-config-change',
		/**
		 * The reader asked for the next record of the list this one was
		 * opened from. The host steps, because the host owns the router.
		 * With `nextTo` set the link has navigated already and the payload
		 * is `{ event, to }`.
		 */
		'next-record',
		'action-next',
		/** The reader asked for the previous record of that same list. Payload as `next-record`. */
		'previous-record',
		/** The page's declared primary action was pressed. Payload is the declaration. */
		'primary-action',
		/**
		 * The active tab changed. Payload is the tab id. Emitted whether or
		 * not `tabInAddress` is set, so a host may mirror it somewhere else.
		 */
		'tab-change',
	],

	setup(props) {
		// Pluggable integration registry — used to resolve `type:
		// 'integration'` widgets in the grid layout to their Vue
		// component (AD-19 surface fallback). Always wired; cheap when
		// no integration widgets are configured.
		const { resolveWidget, getById } = useIntegrationRegistry()
		const registryExposed = { resolveRegistryWidget: resolveWidget, getRegistryProvider: getById }

		// The host reads presence because only the host can act on it: the grid
		// reserves the row before the widget renders. See `layoutItemCanDraw`.
		// A getter, not a one-shot read: a page whose widgets arrive after mount
		// would otherwise never subscribe, and `layoutItemCanDraw` would drop the
		// presence row for good instead of until somebody arrives.
		const presencePlaced = () => (props.widgets || []).some((w) => w && w.type === 'presence') || props.followRow?.presence === true
		const { others: presentOthers } = useObjectPresence(
			() => props.register || '',
			() => props.schema || '',
			() => String(props.objectId || ''),
			{ enabled: presencePlaced },
		)
		registryExposed.presentOthers = presentOthers

		// manifest-offline-block D5: the record from the device while offline.
		const takeAlong = useOfflineTakeAlong({
			register: () => props.register,
			schema: () => props.schema,
			enabled: () => props.offlineTakeAlong,
		})
		registryExposed.takeAlongActive = takeAlong.active
		registryExposed.takeAlongSet = takeAlong.set
		registryExposed.markTakeAlongOffline = takeAlong.markOffline

		// Object context for detail-page abstract widgets (ADR-041): a reactive
		// `{ objectId, object, register, schema }` holder kept current by the
		// Options watcher below. Provided so CnObjectListWidget / CnStatWidget
		// can resolve `@objectId` / `@object.<field>` filter tokens and scope
		// their query to the object on this page. Null fields until loaded.
		const cnObjectContext = ref({ objectId: props.objectId || null, object: null, register: props.register || '', schema: props.schema || '' })
		provide('cnObjectContext', cnObjectContext)
		registryExposed.cnObjectContextRef = cnObjectContext

		// Page-level APP CONFIG exposed to declarative widget / section config via
		// the `@config.<key>` token (e.g. the reporting currency the setup wizard
		// captures). Provided so CnStatWidget / CnBodySections can format with the
		// configured value. Kept in sync with the `appConfig` prop.
		const cnAppConfig = ref({ ...(props.appConfig || {}) })
		provide('cnAppConfig', cnAppConfig)
		registryExposed.cnAppConfigRef = cnAppConfig
		watch(
			() => props.appConfig,
			(next) => {
				cnAppConfig.value = { ...(next || {}) }
			},
			{ deep: true },
		)

		// Auto-subscribe + reactive lock state for the current object.
		// Both are no-ops when no store resolves (no Pinia active), when
		// subscribe is false (read-only / archive views), or when
		// objectType / objectId aren't yet known. Using composables in
		// setup() keeps the lifecycle bound to the component scope —
		// `tryOnScopeDispose` releases the subscription on unmount.
		//
		// Store resolution (manifest-live-updates): an explicit
		// `objectStore` prop always wins (existing behaviour, unchanged
		// for apps that pass their own store). In schema-driven mode —
		// `register` + `schema` set, the manifest renderer path — fall
		// back to the library's default store, the same one the
		// schema-driven fetch (`effectiveObjectStore`) uses, so
		// manifest-rendered detail pages auto-subscribe with zero
		// app-side wiring. Legacy `objectType`-only mounts without an
		// explicit store keep today's behaviour (no subscription).
		let subscriptionStore = props.objectStore
		if (!subscriptionStore && props.subscribe && props.register && props.schema) {
			try {
				subscriptionStore = useObjectStore()
			} catch {
				// Pinia not active (stand-alone test mounts) — no live updates.
				subscriptionStore = null
			}
			if (subscriptionStore) {
				// Register the EFFECTIVE type slug synchronously — the same
				// slug `resolveType()`/`resolvedObjectType` yields (an explicit
				// `objectType` prop wins; note the manifest renderer aliases
				// `config.schema` → `objectType`), with the same idempotence
				// guard as fetchObjectIfNeeded (which therefore skips its own
				// registration). This ensures the subscription's mount-time
				// subscribe() never races the mounted() fetch path into a
				// "type not registered" rejection.
				const effectiveType = props.objectType || `${props.register}-${props.schema}`
				if (typeof subscriptionStore.registerObjectType === 'function'
					&& !subscriptionStore.objectTypeRegistry?.[effectiveType]) {
					subscriptionStore.registerObjectType(
						effectiveType,
						props.schema,
						props.register,
						{ registerSlug: props.register, schemaSlug: props.schema },
					)
				}
			}
		}
		if (!subscriptionStore || !props.subscribe) {
			return { ...registryExposed, lockState: null }
		}
		// Resolve the effective object-type slug the same way `computed.resolvedObjectType`
		// does — the explicit `objectType` prop wins, else fuse `register` + `schema`.
		// The composables take getter functions so the resolution stays reactive when
		// `register` / `schema` / `objectType` change at runtime.
		const resolveType = () => props.objectType || (props.register && props.schema ? `${props.register}-${props.schema}` : '')
		const subscription = useObjectSubscription(
			subscriptionStore,
			resolveType,
			() => props.objectId,
			{ enabled: () => Boolean(resolveType() && props.objectId) },
		)
		// Getters, read at call time: a register or schema that arrives after
		// mount (route params, a resolved sidebar) must reach the lock URL. They
		// used to be consts captured once at setup.
		const sidebarReg = () => props.sidebarProps?.register || props.resolvedSidebar?.register || props.register || ''
		const sidebarSchema = () => props.sidebarProps?.schema || props.resolvedSidebar?.schema || props.schema || ''
		const lock = useObjectLock(
			subscriptionStore,
			sidebarReg,
			() => resolveType() || sidebarSchema(),
			() => props.objectId,
			// The third argument is the OBJECT CACHE KEY (`<register>-<schema>`)
			// and the lock URL needs the schema SLUG. They were one string, and
			// the acquire went to `/api/objects/<register>/<register>-<schema>/`,
			// which no register answers.
			{ schemaSlug: () => props.schema || sidebarSchema() },
		)
		// The page's workspace context, as a dashboard provides it: page
		// filters write their choice here and a widget reads it through
		// `@page.<key>` / `@workspace.<key>`.
		const workspaceContext = ref({})
		provide('cnWorkspaceContext', workspaceContext)
		return {
			...registryExposed,
			subscriptionStatus: subscription.status,
			lockState: lock,
			workspaceContext,
		}
	},

	data() {
		return {
			/** The first layout the `layoutLeaf` answered for this record, or null. */
			resolvedLayout: null,
			/** The `headerMetaCounts` totals, by name; a failed one is null. */
			headerMetaCountValues: {},
			/** The newest create or update entry of the record's audit trail (`headerMetaLastChange`). */
			lastChange: null,
			/** The rows a list on this page shows and the one selected (side-card-follows-row). */
			widgetSelection: markRaw(createWidgetSelection()),
			/** The id of the side column's slot for a body widget's own cards. */
			sideTakeoverId: `cn-detail-side-takeover-${++sideTakeoverCounter}`,
			/** The body widgets that show their own cards in the side column now. */
			sideClaims: [],
			/** The session keys of the records whose access purpose is recorded. */
			accessPurposeGranted: readGrantedPurposes(),
			/** Whether the purpose dialog is open; closing it without a purpose keeps the record closed. */
			accessPurposeAsking: true,
			/** Whether `accessPurpose.checkUrl` is being asked for the record in view. */
			accessPurposeChecking: false,
			/** The record the check last answered for, so it is asked once per record. */
			accessPurposeCheckedKey: '',
			/** Whether a purpose is being recorded. */
			accessPurposeBusy: false,
			/** Why the last purpose was refused. */
			accessPurposeError: '',
			/** The id of the open body tab a `tabs` widget reported, '' before one did. */
			activeBodyTab: '',
			/**
			 * The strip a `tabs` widget hands the header (`tabsInHeader`):
			 * `{ owner, ariaLabel, tabs, activeIndex, choose }`, null while none does.
			 */
			headerTabs: null,
			// A `tabs` widget in the body keeps the tab in the address (see
			// `cnDetailTabAddress`), so the sidebar does not.
			bodyTabsOwnAddress: false,
			/**
			 * The records `visibilityContext` names, keyed `@context.<name>`: the row,
			 * `null` when it could not be read, absent while it is on its way.
			 */
			visibilityRows: {},
			/** The `visibilityRefsKey` the rows in `visibilityRows` were read for. */
			visibilityRowsFor: '',
			/** Sequence of the last `visibilityContext` read, so a late answer for another record is dropped. */
			visibilityRowsSeq: 0,
			/** The answers of endpoint and source `visibleWhen` conditions on grid widgets, by widget id. */
			widgetConditionAnswers: {},
			/** Sequence of the last remote condition round. */
			widgetConditionSeq: 0,
			/** The counts of the header's count pills (`countFrom`), by pill key (`type`, `status`). */
			pillCounts: {},
			// The values the header's endpoint pills read, by pill key (detail-pill-from-endpoint).
			pillEndpointValues: {},
			pillEndpointSeq: 0,
			/** What the "what now" stage's `source` answered, or null while unknown. */
			nextStepSourceAnswer: null,
			nextStepSourceSeq: 0,
			/** Sequence of the last pill count round, so a late answer does not overwrite a newer one. */
			pillCountSeq: 0,
			/** The labels of the records pills with `resolve` point at, by pill key. */
			pillRefLabels: {},
			/** The colour and icon names read off the records pills with `resolve` point at, by pill key. */
			pillRefLooks: {},
			/** Sequence of the last pill label lookup, so a late answer for another record is dropped. */
			pillRefSeq: 0,
			/** `register/schema/id` the read-state call was last made for, so it is sent once per load. */
			readStateSentFor: '',
			/** Whether the user is arranging the chosen view (`userLayout`). */
			arrangingView: false,
			/** Whether the record edit form is open. */
			editFormOpen: false,
			/**
			 * The sentence a refused lock left behind, shown in place of the
			 * form. Empty whenever the form opened.
			 */
			editLockRefusal: '',
			/**
			 * Whether this page took the lock for the open edit. Kept apart
			 * from `lockedByMe`, which reads the cached record: a save writes
			 * the server's reply into that cache, and a reply without
			 * `@self.locked` made the page skip its release and leave the
			 * lock behind.
			 */
			editLockHeld: false,
			/**
			 * Whether a lock release is in flight, so the locked card's Unlock
			 * button can disable itself for the round trip. Without it a slow
			 * release invites a second click, and the second `release()` lands
			 * on a lock that is already gone.
			 */
			releasingLock: false,
			/** The actions OpenRegister lists for the record (`actionsFrom`). */
			objectActions: [],
			/**
			 * The manifest `headerActions[]` flattened into menu items by the
			 * `display: "menu"` CnActionButtons instance, which keeps owning
			 * their dialogs. Each carries its own pre-bound `run()`, so the
			 * menu dispatches without reaching back into that component.
			 */
			menuHeaderActions: [],
			/** Whether a record-source verb is in flight, so a double click cannot run it twice. */
			sourceVerbBusy: false,
			/** The record-source verb whose form is open, or null. */
			sourceVerbForm: null,
			/** Lifecycle transitions CnLifecycleActions hands the Actions menu. */
			lifecycleMenuEntries: [],
			/** Whether the per-widget style/config editor modal is open. */
			showWidgetConfig: false,
			/** The widgetId currently being configured via the cog. */
			configWidgetId: null,
			/**
			 * Whether the object sidebar has been seeded with its initial open
			 * state for the current activation. Gates the one-shot `sidebarOpen`
			 * seed in `syncSidebarState` so user close/toggle is not clobbered.
			 */
			sidebarSeeded: false,
			/** The relation-link descriptor whose modal is currently open (or null). */
			activeRelationLink: null,
			/**
			 * Materialized default body grid for the schema-driven auto-body (Data +
			 * Related). Lazily built by `materializeAutoBody()` the first time the
			 * object resolves so the detail body is a real, mutable GridStack grid
			 * (drag / resize / configure) rather than a static stack. `null` until
			 * materialized; reset when the schema-driven context changes.
			 */
			autoBodyLayout: null,
			/** Widget definitions paired with `autoBodyLayout` (id ↔ widgetId). */
			autoBodyWidgets: null,
			/**
			 * True when `materializeAutoBody()` dropped the Data widget only
			 * because the schema had not arrived yet — the object won the race
			 * against `fetchSchema`. The `currentSchema` watcher re-materializes
			 * once on that signal, which is what stops a lost race from
			 * permanently hiding every scalar field (shillinq#1073).
			 *
			 * A flag rather than an "is the widget missing?" test, so a body the
			 * user has edited is never rewritten underneath them.
			 */
			dataWidgetDeferred: false,
			/**
			 * Drives the Actions-menu Refresh spinner during a schema-driven
			 * self-fetch refresh, where the host has no promise to bind
			 * `:refreshing` to. Mirrors CnIndexPage.internalRefreshing.
			 */
			internalRefreshing: false,
			/**
			 * Whether a load has completed at least once. Gates the
			 * full-page loading state to the FIRST load only: once content
			 * has been shown, later loads (refresh, re-fetch) stay in place
			 * and surface as the action-button spinner instead of blanking
			 * the page. Set true the first time `loading` falls to false.
			 */
			hasLoadedOnce: false,
			/**
			 * Whether the schema-driven object fetch is in flight. Starts true
			 * so the immediate sidebar sync at creation already waits for it.
			 */
			objectFetchPending: Boolean(this.register && this.schema && this.objectId && String(this.objectId) !== 'new'),
			/** Whether the schema-driven fetch answered 404 for `objectId`. */
			objectNotFound: false,
			/** The answer body of the endpoint's failed read, for the not-found message (`notFoundReasons`). */
			notFoundBody: null,
		}
	},

	computed: {
		/** @return {string} What the listed actions depend on; a change reads them again. */
		objectActionsKey() {
			if (this.actionsFrom !== 'openregister') {
				return ''
			}
			const updated = this.resolvedObject && this.resolvedObject['@self'] ? (this.resolvedObject['@self'].updated || '') : ''
			return [this.register, this.schema, this.objectId, updated].join('|')
		},

		/**
		 * The actions `actionsFrom: "openregister"` lists for the record, as
		 * header action entries of type `object-action`.
		 *
		 * @return {Array<object>}
		 * @spec openspec/specs/object-actions/spec.md#requirement-a-page-offers-the-actions-openregister-lists-for-an-object
		 */
		objectActionEntries() {
			if (this.actionsFrom !== 'openregister') {
				return []
			}
			const language = String(getLanguage() || '').replace('_', '-')
			const include = Array.isArray(this.actionsInclude) ? this.actionsInclude : []
			const listed = this.objectActions.filter((action) => {
				const surfaces = Array.isArray(action.surfaces) ? action.surfaces : ['header', 'row']
				return (surfaces.includes('header') || surfaces.includes('detail-menu')) && (include.length === 0 || include.includes(action.key))
			})
			const ordered = include.length > 0 ? include.map((key) => listed.find((action) => action.key === key)).filter(Boolean) : listed
			return ordered.map((action) => ({
				id: `or-action-${action.key}`,
				type: 'object-action',
				action: action.key,
				label: actionLabelText(action.label, language) || action.key,
				...(action.icon ? { icon: action.icon } : {}),
				inputsSchema: action.inputs || null,
				available: action.available !== false,
				disabledReason: actionLabelText(action.reason, language),
				...(action.confirm ? { confirm: true, confirmMessage: actionLabelText(action.confirm, language) } : {}),
				...(action.mode === 'async' ? { successMessage: '' } : {}),
			}))
		},

		// ── The board look (screens-detail-page-parity) ─────────────────

		/**
		 * Whether the page is drawn in the board look: its own `look` prop,
		 * else the look the app provides.
		 *
		 * @return {boolean} True in the board look.
		 * @spec openspec/specs/detail-page-board-look/spec.md
		 */
		isBoard() {
			return normalizeLook(this.look || this.cnLook) === 'board'
		},

		/**
		 * The class that scopes the board rules to this page, so they apply
		 * whether the look came from the app or from this page's own prop.
		 *
		 * @return {string} `cn-look-board` or ''.
		 * @spec openspec/specs/detail-page-board-look/spec.md
		 */
		boardClass() {
			return this.isBoard ? 'cn-look-board' : ''
		},

		/**
		 * Whether widget cards keep their overflow Actions menu: the manifest's
		 * `showWidgetActions` when it says, else true, and false under the
		 * board look (side cards have no Actions menu).
		 *
		 * @return {boolean} True when the menu shows.
		 * @spec openspec/specs/detail-page-board-look/spec.md#requirement-body-and-side-cards-take-the-board-anatomy
		 */
		effectiveShowWidgetActions() {
			if (typeof this.showWidgetActions === 'boolean') {
				return this.showWidgetActions
			}
			return !this.isBoard
		},

		/**
		 * The header line's template: `headerMeta` itself, or for the plural
		 * form `{ count, one, other, zero? }` the form its count asks for; null
		 * while that count is missing.
		 *
		 * @return {string|null} The untranslated template, or null.
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-header-line-can-name-a-count-in-the-singular-or-the-plural
		 */
		headerMetaForm() {
			const record = this.resolvedObject || {}
			const chosen = (Array.isArray(this.headerMetaWhen) ? this.headerMetaWhen : [])
				.find((entry) => entry && typeof entry.text === 'string' && entry.when && evaluateVisibleWhenLocal(entry.when, record))
			if (chosen) {
				return chosen.text
			}
			const meta = this.headerMeta
			if (!meta || typeof meta !== 'object') {
				return typeof meta === 'string' ? meta : ''
			}
			const total = this.headerMetaCountValues[meta.count]
			if (typeof total !== 'number') {
				return null
			}
			if (total === 0 && typeof meta.zero === 'string') {
				return meta.zero
			}
			const form = total === 1 ? meta.one : meta.other
			return typeof form === 'string' ? form : ''
		},

		/**
		 * The line under the name, translated and filled from the record.
		 *
		 * @return {string} The line, or ''.
		 * @spec openspec/changes/detail-header-line-tile-state/specs/detail-page/spec.md#requirement-a-detail-header-can-draw-a-line-under-the-name
		 */
		headerLineText() {
			const record = this.resolvedObject
			if (!record || typeof record !== 'object') {
				return ''
			}
			const line = this.headerLine
			const form = Array.isArray(line)
				? (line.find((entry) => entry && typeof entry.text === 'string' && (!entry.when || evaluateVisibleWhenLocal(entry.when, record))) || {}).text
				: line
			if (typeof form !== 'string' || form === '') {
				return ''
			}
			return resolveHeaderMeta(this.effectiveTranslate(form), record, { schema: this.currentSchema, translate: this.effectiveTranslate, formatters: this.cnFormatters })
		},

		/**
		 * The header facts to draw, translated and filled from the record.
		 *
		 * @return {Array<{key: string, label: string, text: string}>}
		 * @spec openspec/changes/detail-header-facts/specs/detail-page/spec.md#requirement-a-detail-header-can-draw-labelled-facts-under-the-name
		 */
		headerFactRows() {
			const record = this.resolvedObject
			if (!record || typeof record !== 'object' || !Array.isArray(this.headerFacts)) {
				return []
			}
			return this.headerFacts
				.map((fact, index) => {
					if (!fact || typeof fact.label !== 'string' || typeof fact.text !== 'string' || (fact.when && !evaluateVisibleWhenLocal(fact.when, record))) {
						return null
					}
					const text = resolveHeaderMeta(this.effectiveTranslate(fact.text), record, { schema: this.currentSchema, translate: this.effectiveTranslate, formatters: this.cnFormatters })
					return text === '' ? null : { key: String(fact.key || index), label: this.effectiveTranslate(fact.label), text }
				})
				.filter(Boolean)
		},

		/**
		 * Whether the header draws the body's tab strip (`tabsInHeader`).
		 *
		 * @return {boolean}
		 * @spec openspec/changes/detail-tabs-in-header/specs/detail-page/spec.md#requirement-a-detail-page-can-draw-its-tab-strip-in-the-header
		 */
		headerTabsShown() {
			return this.tabsInHeader === true
				&& this.headerTabs !== null
				&& Array.isArray(this.headerTabs.tabs)
				&& this.headerTabs.tabs.length > 0
		},

		/**
		 * The header strip's tabs drawn as tabs: all but the ones marked
		 * `overflow`, which stay under More unless open.
		 *
		 * @return {Array<{tab: object, index: number}>} Tab and its index in the widget.
		 * @spec openspec/specs/detail-page/spec.md#requirement-the-header-strip-keeps-overflow-tabs-under-more
		 */
		headerStripTabs() {
			const strip = this.headerTabs
			return (strip?.tabs || [])
				.map((tab, index) => ({ tab, index }))
				.filter(({ tab, index }) => tab.overflow !== true || index === strip.activeIndex)
		},

		/**
		 * The header strip's tabs under More: marked `overflow` and not open.
		 *
		 * @return {Array<{tab: object, index: number}>} Tab and its index in the widget.
		 * @spec openspec/specs/detail-page/spec.md#requirement-the-header-strip-keeps-overflow-tabs-under-more
		 */
		headerMoreTabs() {
			const strip = this.headerTabs
			return (strip?.tabs || [])
				.map((tab, index) => ({ tab, index }))
				.filter(({ tab, index }) => tab.overflow === true && index !== strip.activeIndex)
		},

		/**
		 * The header More menu's name: the widget's `moreLabel`, else "More".
		 *
		 * @return {string} The label.
		 */
		headerMoreLabel() {
			return this.headerTabs?.moreLabel || t('nextcloud-vue', 'More')
		},

		/**
		 * Whether the header draws its tile: an icon is named and its
		 * condition, if any, holds for the loaded record.
		 *
		 * @return {boolean}
		 */
		headerTileShown() {
			const tile = this.headerTile
			if (!tile || typeof tile.icon !== 'string' || tile.icon === '') {
				return false
			}
			return !tile.when || evaluateVisibleWhenLocal(tile.when, this.resolvedObject || {})
		},

		/**
		 * The states whose condition holds for the loaded record, in
		 * declaration order, once each.
		 *
		 * @return {string[]}
		 * @spec openspec/changes/detail-header-line-tile-state/specs/detail-page/spec.md#requirement-a-detail-header-carries-the-states-its-record-is-in
		 */
		headerStateNames() {
			const record = this.resolvedObject
			if (!record || typeof record !== 'object' || !Array.isArray(this.headerStateWhen)) {
				return []
			}
			const names = this.headerStateWhen
				.filter((entry) => entry && typeof entry.state === 'string' && /^[a-z0-9-]+$/.test(entry.state) && entry.when && evaluateVisibleWhenLocal(entry.when, record))
				.map((entry) => entry.state)
			return [...new Set(names)]
		},

		/**
		 * Whether the header buttons sit on a row under the title for the
		 * loaded record: always with `headerActionsBelow`, else when
		 * `headerActionsBelowWhen` holds for the record.
		 *
		 * @return {boolean}
		 * @spec openspec/changes/detail-header-line-tile-state/specs/detail-page/spec.md#requirement-a-detail-header-can-put-its-actions-below-for-some-records
		 */
		actionsBelow() {
			if (this.headerActionsBelow === true) {
				return true
			}
			const when = this.headerActionsBelowWhen
			const record = this.resolvedObject
			if (!when || typeof when !== 'object' || !record || typeof record !== 'object') {
				return false
			}
			return evaluateVisibleWhenLocal(when, record)
		},

		/**
		 * The header's state classes.
		 *
		 * @return {string[]}
		 */
		headerStateClasses() {
			return this.headerStateNames.map((name) => `cn-detail-page__header--state-${name}`)
		},

		/**
		 * The meta line of row 2, translated and filled from the record.
		 *
		 * @return {string} The line, or ''.
		 * @spec openspec/specs/detail-page-board-look/spec.md#requirement-the-detail-header-is-two-rows-on-the-ground
		 */
		headerMetaText() {
			const record = this.lastChange && this.resolvedObject ? { ...this.resolvedObject, _lastChange: this.lastChange } : this.resolvedObject
			let missing = false
			const form = this.headerMetaForm
			if (form === null) {
				return ''
			}
			const template = (form ? this.effectiveTranslate(form) : '').replace(/\{count:([\w-]+)\}/g, (match, name) => {
				const value = this.headerMetaCountValues[name]
				if (typeof value !== 'number') {
					missing = true
					return ''
				}
				return String(value)
			})
			return missing ? '' : resolveHeaderMeta(template, record, { schema: this.currentSchema, translate: this.effectiveTranslate, formatters: this.cnFormatters })
		},

		/**
		 * What the header line's counts depend on, as one key.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-record-page-header-line-can-count-a-list
		 * @return {string}
		 */
		headerMetaCountKey() {
			const sources = this.headerMetaCounts && typeof this.headerMetaCounts === 'object' ? this.headerMetaCounts : {}
			const valid = Object.entries(sources).filter(([, from]) => from && ((from.register && from.schema) || from.entitySource))
			if (valid.length === 0) {
				return ''
			}
			// A filter that names the record (`portal: '@object.slug'`) can only
			// be counted once the record is here: read before it, the token went
			// out as the literal text and every count read 0 (portaliq PtPortal
			// header, seen live 25 Nov 2026). Wait for it, and read again when
			// the record does.
			if (!JSON.stringify(valid).includes('@object.')) {
				return JSON.stringify([valid, this.objectId])
			}
			const record = this.resolvedObject
			if (!record || typeof record !== 'object') {
				return ''
			}
			return JSON.stringify([valid, this.objectId, this.headerMetaRecordTokens(valid, record)])
		},

		/**
		 * What the last-change read depends on.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-the-header-meta-line-can-name-who-changed-the-record-last
		 * @return {string} The key, '' when nothing is to be read.
		 */
		lastChangeKey() {
			if (!(this.headerMetaLastChange || this.recordLastChange) || !this.register || !this.schema || !this.objectId) {
				return ''
			}
			return `${this.register}/${this.schema}/${this.objectId}`
		},

		/**
		 * Whether row 2 has a meta line or header chips to draw beside the
		 * breadcrumb.
		 *
		 * @return {boolean} True with meta or chips.
		 * @spec openspec/specs/detail-page-board-look/spec.md#requirement-the-detail-header-is-two-rows-on-the-ground
		 */
		hasHeaderMeta() {
			return this.headerMetaText !== '' || this.shownHeaderFields.length > 0
		},

		/**
		 * Whether row 2 of the header has anything to draw.
		 *
		 * @return {boolean} True when a pill, the breadcrumb, meta or chips exist.
		 * @spec openspec/specs/detail-page-board-look/spec.md#requirement-the-detail-header-is-two-rows-on-the-ground
		 */
		showsHeaderRow2() {
			return this.headerPills.length > 0 || this.breadcrumbInRow2 || this.hasHeaderMeta || this.ribbonActionList.length > 0
		},

		/**
		 * The `api-call` header actions that say `ribbon: true`: drawn as one
		 * row of buttons beside the status pill, not listed in the Actions menu.
		 *
		 * @return {Array<object>} The ribbon actions.
		 * @spec openspec/changes/endpoint-verb-actions/specs/manifest-actions/spec.md#requirement-a-detail-page-shows-its-lifecycle-api-call-actions-as-one-ribbon
		 */
		ribbonActionList() {
			return this.effectiveHeaderActions.filter((action) => action && action.type === 'api-call' && action.ribbon === true)
		},

		/**
		 * The header actions that go to the Actions menu: all but the ribbon's.
		 *
		 * @return {Array<object>} The menu actions.
		 */
		menuHeaderActionList() {
			const ribbon = new Set(this.ribbonActionList)
			return ribbon.size === 0 ? this.effectiveHeaderActions : this.effectiveHeaderActions.filter((action) => !ribbon.has(action))
		},

		/**
		 * Whether the board look draws the breadcrumb above the header
		 * (`breadcrumbPlacement: 'above'`, the KVK detail boards).
		 *
		 * @return {boolean} True in the board look with the breadcrumb placed above.
		 * @spec openspec/changes/detail-breadcrumb-above-header/specs/detail-page/spec.md#requirement-the-board-look-can-draw-the-breadcrumb-above-the-header
		 */
		breadcrumbAbove() {
			return this.isBoard && this.breadcrumbPlacement === 'above'
		},

		/**
		 * Whether row 2 of the board look's header carries the breadcrumb.
		 *
		 * @return {boolean} True when there are crumbs and they are not drawn above.
		 * @spec openspec/changes/detail-breadcrumb-above-header/specs/detail-page/spec.md#requirement-the-board-look-can-draw-the-breadcrumb-above-the-header
		 */
		breadcrumbInRow2() {
			return this.breadcrumbCrumbs.length > 0 && !this.breadcrumbAbove
		},

		/**
		 * The name of the tab list: `tabsLabel`, else "<type> parts" from the
		 * page title, else "Details".
		 *
		 * @return {string} The accessible name.
		 * @spec openspec/specs/detail-page-board-look/spec.md#requirement-folder-tabs-take-the-board-strip
		 */
		resolvedTabsLabel() {
			if (this.tabsLabel) {
				return this.effectiveTranslate(this.tabsLabel)
			}
			const type = this.resolvedTitle
			return type ? t('nextcloud-vue', '{type} parts', { type }) : t('nextcloud-vue', 'Details')
		},

		/**
		 * The record's identifier, read from `identifierField`.
		 *
		 * @return {string} The identifier, or ''.
		 * @spec openspec/specs/detail-page-board-look/spec.md#requirement-body-and-side-cards-take-the-board-anatomy
		 */
		identifierLine() {
			if (!this.identifierField) {
				return ''
			}
			const value = stageOf(this.resolvedObject, this.identifierField)
			return value === '' ? '' : t('nextcloud-vue', 'Identifier: {identifier}', { identifier: value })
		},

		/**
		 * The ids of the widgets a `tabs` widget on this page holds as tabs.
		 *
		 * @return {Set<string>} The widget ids.
		 * @spec openspec/specs/detail-page-board-look/spec.md#requirement-history-is-the-last-tab
		 */
		tabbedWidgetIds() {
			const ids = new Set()
			const declared = Array.isArray(this.effectiveWidgets) ? this.effectiveWidgets : []
			declared
				.filter((widget) => widget && widget.type === 'tabs')
				.forEach((widget) => {
					const tabs = Array.isArray(widget.content?.tabs) ? widget.content.tabs : []
					tabs.forEach((tab) => {
						const id = typeof tab === 'string' ? tab : tab?.widgetId
						if (id) {
							ids.add(id)
						}
					})
				})
			return ids
		},

		/**
		 * The id of the side column's History card (the activity widget), the
		 * one that ends with the identifier line.
		 *
		 * @return {string} The widget id, or ''.
		 * @spec openspec/specs/detail-page-board-look/spec.md#requirement-body-and-side-cards-take-the-board-anatomy
		 */
		sideHistoryId() {
			const history = this.sideColumnWidgets.find((widget) => isActivityWidget(widget))
			return history ? history.id : ''
		},

		// ── The record as a place (case-page-and-list-as-a-place) ───────

		/**
		 * The primary action's label, run through the host's translate
		 * function. Empty when the page declares no primary action, which is
		 * what gates both the button and the skip link.
		 *
		 * @return {string} The label, or an empty string.
		 * @spec openspec/specs/index-page/spec.md
		 */
		primaryActionLabel() {
			const label = this.primaryAction?.label
			return typeof label === 'string' && label !== '' ? this.effectiveTranslate(label) : ''
		},

		/**
		 * The id the skip link's anchor points at.
		 *
		 * Namespaced by the page so two detail pages in one document, which
		 * the split view makes possible, cannot both answer to `#primary`.
		 *
		 * @return {string} The element id.
		 * @spec openspec/specs/index-page/spec.md
		 */
		primaryActionAnchorId() {
			const scope = this.stagePrimaryEntry?.id || this.primaryAction?.id || this.pageId || this.objectId || 'record'
			return `cn-primary-action-${String(scope).replace(/[^A-Za-z0-9_-]/g, '-')}`
		},

		/**
		 * What the skip link says.
		 *
		 * It names the action rather than saying "skip to main content",
		 * because a keyboard user who cannot see the page needs to know what
		 * they are being offered before they take it.
		 *
		 * One library string with a placeholder, not "Skip to" from the host's
		 * catalogue glued to the label: no app carried that fragment, so every
		 * Dutch reader got "Skip to In behandeling nemen" (Zuiddrecht live
		 * round 3), and a fragment cannot be put in Dutch word order anyway.
		 *
		 * @return {string} The link text.
		 * @spec openspec/specs/index-page/spec.md
		 * @spec openspec/specs/detail-page-strings-dutch/spec.md#requirement-the-detail-page-speaks-the-readers-language
		 */
		skipLinkLabel() {
			return t('nextcloud-vue', 'Skip to {action}', { action: this.effectivePrimaryLabel })
		},

		// ── The action model (detail-action-model-and-case-surfaces) ────

		/**
		 * The record's stage, as `primaryActionByStage` and `nextStep` key it.
		 *
		 * @return {string} The stage, or '' while the record has none.
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-primary-action-follows-the-stage
		 */
		recordStage() {
			return stageOf(this.currentObject, this.stageField)
		},

		/**
		 * The stage's primary action as an id, plus its definition when the
		 * map carries one inline.
		 *
		 * @return {{id: string, inline: object|null}|null} The pinned action, or null when this stage declares none.
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-primary-action-follows-the-stage
		 */
		stagePrimary() {
			const fromRecord = this.recordPrimaryShown
			if (fromRecord && !this.showsNextStepCard) {
				return fromRecord
			}
			return normalisePinnedAction(stageEntry(this.primaryActionByStage, this.recordStage), 'cn-stage-primary')
		},

		/**
		 * The record's named primary action while its own `visibleWhen` shows
		 * it (the menu lists it), else null.
		 *
		 * @return {{id: string, inline: null}|null} The named action, or null.
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-record-can-name-its-primary-action
		 */
		recordPrimaryShown() {
			const fromRecord = this.recordPrimary
			return fromRecord && this.menuHeaderActions.some((entry) => entry && entry.id === fromRecord.id) ? fromRecord : null
		},

		/**
		 * The record's primary action as a header button: only while a "what
		 * now" card shows, which keeps the stage's own action. Null without a
		 * card (the record's primary is then the page's primary button), and
		 * null when the stage names the same action, so it is drawn once.
		 *
		 * @return {object|null} The menu entry, or null.
		 * @spec openspec/specs/detail-page/spec.md#requirement-the-records-primary-stays-in-the-header-beside-a-next-step-card
		 */
		headerRecordPrimaryEntry() {
			const fromRecord = this.recordPrimaryShown
			if (!fromRecord || !this.showsNextStepCard || this.stagePrimary?.id === fromRecord.id) {
				return null
			}
			return this.menuHeaderActions.find((entry) => entry && entry.id === fromRecord.id) || null
		},

		/**
		 * The transition actions the record declares through
		 * `transitionActionsFrom`, as header actions of type `transition`.
		 * An entry needs an id, a label and a move (`to` or `transition`);
		 * an id the page declares itself is left out.
		 *
		 * @return {Array<object>} The actions.
		 * @spec openspec/specs/transition-header-action/spec.md#requirement-a-record-can-declare-its-transition-actions
		 */
		recordTransitionActions() {
			if (!this.transitionActionsFrom || !this.widgetVisibilityData) {
				return []
			}
			const listed = readVisibleWhenPath(this.widgetVisibilityData, this.transitionActionsFrom)
			if (!Array.isArray(listed)) {
				return []
			}
			const declared = new Set((Array.isArray(this.headerActions) ? this.headerActions : []).map((action) => action && action.id))
			return listed
				.filter((entry) => entry && typeof entry === 'object'
					&& typeof entry.id === 'string' && entry.id !== '' && !declared.has(entry.id)
					&& typeof entry.label === 'string' && entry.label !== ''
					&& ((typeof entry.to === 'string' && entry.to !== '') || entry.transition))
				.map((entry) => ({
					id: entry.id,
					type: 'transition',
					label: entry.label,
					...(entry.to ? { to: entry.to } : {}),
					...(entry.transition ? { transition: entry.transition } : {}),
					...(entry.reason ? { reason: entry.reason } : {}),
					...(typeof entry.icon === 'string' && entry.icon !== '' ? { icon: entry.icon } : {}),
					...(typeof entry.successMessage === 'string' ? { successMessage: entry.successMessage } : {}),
					...(typeof entry.group === 'string' ? { group: entry.group } : {}),
					...(typeof entry.variant === 'string' && entry.variant !== '' ? { variant: entry.variant } : {}),
				}))
		},

		/**
		 * The header actions this page offers: the declared ones, then the
		 * transition actions the record declares.
		 *
		 * @return {Array<object>} The actions.
		 * @spec openspec/specs/transition-header-action/spec.md#requirement-a-record-can-declare-its-transition-actions
		 */
		declaredHeaderActions() {
			const declared = Array.isArray(this.headerActions) ? this.headerActions : []
			return this.recordTransitionActions.length > 0 ? [...declared, ...this.recordTransitionActions] : declared
		},

		/**
		 * The primary action the record names through `primaryActionFrom`:
		 * an id of a declared header action, else null. Whether that action
		 * is visible to the reader is decided by its own `visibleWhen`
		 * (`stagePrimary` only takes it while the menu lists it).
		 *
		 * @return {{id: string, inline: null}|null} The named action, or null.
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-record-can-name-its-primary-action
		 */
		recordPrimary() {
			if (!this.primaryActionFrom || !this.widgetVisibilityData) {
				return null
			}
			const id = readVisibleWhenPath(this.widgetVisibilityData, this.primaryActionFrom)
			if (typeof id !== 'string' || id === '') {
				return null
			}
			const known = this.declaredHeaderActions.some((action) => action && action.id === id)
			return known ? { id, inline: null } : null
		},

		/**
		 * The quick actions for this record: the declared header actions the
		 * record lists through `quickActionsFrom`, in its order, else
		 * `quickActions`. An entry is an id, or `{ id, ... }` without a label;
		 * an id no header action declares is dropped.
		 *
		 * @return {Array<string|object>} The entries.
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-record-can-pick-its-quick-actions
		 */
		effectiveQuickActions() {
			const declared = Array.isArray(this.quickActions) ? this.quickActions : []
			const paths = (Array.isArray(this.quickActionsFrom) ? this.quickActionsFrom : [this.quickActionsFrom])
				.filter((path) => typeof path === 'string' && path !== '')
			if (paths.length === 0 || !this.widgetVisibilityData) {
				return declared
			}
			const known = new Set(this.declaredHeaderActions.map((action) => action && action.id))
			const idOf = (entry) => {
				if (typeof entry === 'string') {
					return entry
				}
				return entry && typeof entry === 'object' && !('label' in entry) && typeof entry.id === 'string' ? entry.id : ''
			}
			for (const path of paths) {
				const listed = readVisibleWhenPath(this.widgetVisibilityData, path)
				const picked = Array.isArray(listed) ? listed.filter((entry) => known.has(idOf(entry))) : []
				if (picked.length > 0) {
					return picked
				}
			}
			return declared
		},

		/**
		 * The quick actions as ids, plus definitions for the inline ones,
		 * never the action that is already the primary button. Not capped
		 * here: the cap of three counts only the ones that show (see
		 * `quickActionEntries`).
		 *
		 * @return {Array<{id: string, inline: object|null}>} The pinned actions.
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-quick-actions
		 */
		pinnedQuickActions() {
			const primaryIds = [this.stagePrimary?.id, this.showsNextStepCard ? this.recordPrimaryShown?.id : null]
			return this.effectiveQuickActions
				.map((entry, index) => normalisePinnedAction(entry, `cn-quick-${index}`))
				.filter((pinned) => pinned && !primaryIds.includes(pinned.id))
		},

		/**
		 * Whether the stage's primary button belongs beside the open body tab:
		 * an inline stage action with `tabs`/`notTabs` follows the tab like a
		 * quick action (DqZaakAssistent: no "Next step" beside AI oversight).
		 * It stays in the Actions menu either way.
		 *
		 * @return {boolean} true when the button may show.
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-stage-action-can-follow-the-open-tab
		 */
		stagePrimaryOnTab() {
			return !this.stagePrimaryEntry || onTab(this.stagePrimary, this.activeBodyTab)
		},

		/**
		 * The stage's primary action in dispatchable form: the menu entry
		 * CnActionButtons built for it, with its `run()`. Null while the
		 * action is hidden by its own `visibleWhen`, in which case the page
		 * falls back to `primaryAction`.
		 *
		 * @return {object|null} The entry, or null.
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-primary-action-follows-the-stage
		 */
		stagePrimaryEntry() {
			const id = this.stagePrimary?.id
			return (id && this.menuHeaderActions.find((entry) => entry.id === id)) || null
		},

		/**
		 * The quick actions in dispatchable form, in declaration order, less
		 * the ones the open body tab or their own `visibleWhen` leaves out,
		 * capped at three after that filter: an action that shows only while
		 * another is hidden can take its place.
		 *
		 * @return {Array<object>} The entries that are visible.
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-quick-actions
		 * @spec openspec/specs/detail-page/spec.md#requirement-quick-actions-and-the-next-step-card-can-follow-the-open-tab
		 */
		quickActionEntries() {
			return this.pinnedQuickActions
				.filter((pinned) => onTab(pinned, this.activeBodyTab))
				.map((pinned) => this.menuHeaderActions.find((entry) => entry.id === pinned.id))
				.filter(Boolean)
				.slice(0, MAX_QUICK_ACTIONS)
		},

		/**
		 * The icon of the stage's primary action, as a quick action draws it.
		 *
		 * @return {string} An MDI icon name, or '' for none.
		 * @spec openspec/specs/detail-page/spec.md#requirement-the-stage-primary-button-draws-its-actions-icon
		 */
		primaryActionIconName() {
			return this.stagePrimaryEntry?.iconName || ''
		},

		/**
		 * What the primary button says: the stage's action when the stage
		 * declares one, the page's `primaryAction` otherwise. Empty gates
		 * both the button and the skip link. A stage action's `primaryLabel`
		 * is a template filled from the record, as `headerMeta` is ("Call
		 * {phone}"); the button falls back to `label` when nothing fills it.
		 *
		 * @return {string} The label, or an empty string.
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-primary-action-follows-the-stage
		 */
		effectivePrimaryLabel() {
			if (!this.stagePrimaryEntry) {
				return this.primaryActionLabel
			}
			const id = this.stagePrimary.id
			const definition = this.stagePrimary.inline
				|| this.declaredHeaderActions.find((action) => action && action.id === id)
			const template = definition && typeof definition.primaryLabel === 'string' ? definition.primaryLabel : ''
			const filled = template
				? resolveHeaderMeta(this.effectiveTranslate(template), this.resolvedObject, { schema: this.currentSchema, translate: this.effectiveTranslate, formatters: this.cnFormatters })
				: ''
			return filled || this.stagePrimaryEntry.label
		},

		/**
		 * The URL the primary button links to, when its action is a link.
		 *
		 * @return {string} The href, or '' for an action that is dispatched.
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-primary-action-follows-the-stage
		 */
		primaryActionHref() {
			if (this.stagePrimaryEntry) {
				return this.stagePrimaryEntry.href || ''
			}
			return this.primaryActionLink?.href || ''
		},

		/**
		 * The page's `primaryAction` as a link, when no stage action stands in
		 * for it: `href` (its record tokens resolved) opens in a new tab, as the
		 * schema says; `route` (with `query`) is an in-app link a plain click
		 * routes to (PtPortal "Nieuwe pagina" opens the page create flow).
		 *
		 * @return {{href: string, to: object|null, target: string}|null} The link, or null.
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-detail-pages-own-primary-action-is-a-link
		 */
		primaryActionLink() {
			const action = this.primaryAction
			if (!action || typeof action !== 'object') {
				return null
			}
			if (typeof action.href === 'string' && action.href !== '') {
				if (hasEmptyUrlToken(action.href, this.headerLinkTokenCtx)) {
					return null
				}
				const href = resolveManifestHref(interpolateUrlTokens(action.href, this.headerLinkTokenCtx))
				return href ? { href, to: null, target: '_blank' } : null
			}
			if (typeof action.route === 'string' && action.route !== '') {
				const to = { name: action.route, ...(action.query && typeof action.query === 'object' ? { query: action.query } : {}) }
				const href = routeHref(to, this.$router)
				return href ? { href, to, target: '_self' } : null
			}
			return null
		},

		/**
		 * The token context a header link resolves its URL against: this record.
		 *
		 * @return {{objectId: (string|number), object: object}} The context.
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-detail-header-link-builds-its-url-from-the-record
		 */
		headerLinkTokenCtx() {
			return { objectId: this.objectId, object: this.resolvedObject || {} }
		},

		/**
		 * The link target that goes with `primaryActionHref`.
		 *
		 * @return {string|undefined} The target, or undefined.
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-primary-action-follows-the-stage
		 */
		primaryActionTarget() {
			if (this.stagePrimaryEntry) {
				return this.stagePrimaryEntry.linkTarget || undefined
			}
			return this.primaryActionLink?.target || undefined
		},

		/**
		 * Whether the primary button waits for its own request.
		 *
		 * @return {boolean} True while the stage's action is in flight.
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-primary-action-follows-the-stage
		 */
		primaryActionDisabled() {
			return Boolean(this.stagePrimaryEntry?.disabled)
		},

		/**
		 * Why the primary button is disabled, for its tooltip: the entry's
		 * `disabledReason` (a guard's sentence on a blocked transition, or a
		 * `disabledWhen` reason), or '' while it is enabled. A greyed button
		 * that does not say why sends the handler looking for the cause.
		 *
		 * @return {string} The sentence, or ''.
		 * @spec openspec/specs/transition-header-action/spec.md#requirement-a-header-action-can-move-the-record-through-its-lifecycle
		 */
		primaryActionDisabledReason() {
			return this.primaryActionDisabled ? String(this.stagePrimaryEntry?.disabledReason || '') : ''
		},

		/**
		 * Whether the viewer administers this instance, for `adminOnly`
		 * actions. The prop wins; otherwise Nextcloud says.
		 *
		 * @return {boolean} True for an instance admin.
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-grouped-and-admin-only-menu-actions
		 */
		viewerIsAdmin() {
			if (this.isAdmin !== null) {
				return this.isAdmin
			}
			try {
				return getCurrentUser()?.isAdmin === true
			} catch {
				return false
			}
		},

		/**
		 * The declared actions by id, for the `group` and `adminOnly` a menu
		 * entry does not carry itself.
		 *
		 * @return {Record<string, object>} The lookup.
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-grouped-and-admin-only-menu-actions
		 */
		headerActionsById() {
			return Object.fromEntries(this.effectiveHeaderActions
				.filter((action) => action && action.id)
				.map((action) => [action.id, action]))
		},

		/**
		 * The menu entries in the groups the menu draws: ungrouped first,
		 * named groups in first appearance order, admin actions last and for
		 * admins only. A page that groups nothing gets one captionless group.
		 *
		 * @return {Array<{key: string, label: string, entries: Array<object>}>} The groups.
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-grouped-and-admin-only-menu-actions
		 */
		headerMenuGroups() {
			const groups = groupMenuEntries(this.headerMenuEntries, this.headerActionsById, {
				isAdmin: this.viewerIsAdmin,
				adminLabel: t('nextcloud-vue', 'Administration'),
			})
			const labelled = groups.map((group) => ({ ...group, label: group.label ? this.effectiveTranslate(group.label) : '' }))
			if (!this.takeAlongActive) {
				return labelled
			}
			// Offline nothing in the menu can reach the server: each entry is disabled, saying why.
			const reason = t('nextcloud-vue', 'Not available offline.')
			return labelled.map((group) => ({
				...group,
				entries: group.entries.map((entry) => (entry.href ? entry : { ...entry, disabled: true, disabledReason: reason })),
			}))
		},

		/**
		 * Whether Refresh renders in the Actions menu.
		 *
		 * @return {boolean} The existing rule, unless `actionsMenu.showRefresh` is false.
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-actions-menu-built-ins-are-optional
		 */
		menuShowsRefresh() {
			return this.actionsMenu?.showRefresh === false ? false : this.effectiveHeaderShowRefresh
		},

		/**
		 * Whether the help links render in the Actions menu.
		 *
		 * @return {boolean} True unless `actionsMenu.showHelpLinks` is false.
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-actions-menu-built-ins-are-optional
		 */
		menuShowsHelpLinks() {
			return this.actionsMenu?.showHelpLinks !== false
		},

		/**
		 * The Actions menu's name.
		 *
		 * @return {string|undefined} `actionsMenu.label` translated, or undefined for the default "Actions".
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-actions-menu-built-ins-are-optional
		 */
		actionsMenuName() {
			const label = this.actionsMenu?.label
			return typeof label === 'string' && label !== '' ? this.effectiveTranslate(label) : undefined
		},

		/**
		 * The menu's name as the header draws it: under the board look always
		 * a label ("More" unless the manifest names it), never icon-only.
		 *
		 * @return {string|undefined} The label, or undefined for the default "Actions".
		 * @spec openspec/specs/detail-page-board-look/spec.md#requirement-the-detail-header-buttons-follow-one-order
		 */
		boardMenuLabel() {
			if (this.actionsMenuName) {
				return this.actionsMenuName
			}
			return this.isBoard ? t('nextcloud-vue', 'More') : undefined
		},

		/**
		 * Whether the page is showing its body: not the not-found, loading,
		 * error or empty state. The "what now" card and the side column are
		 * siblings of the body and follow it.
		 *
		 * @return {boolean} True when the body renders.
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-next-step-card
		 */
		showsBody() {
			return !this.objectNotFound && !this.contentWithheld && !this.showLoadingState && !this.error && !this.empty
		},

		/**
		 * Whether the loaded record asks for a purpose before it opens
		 * (`accessPurpose.when` holds for it). Undecided, and so withheld,
		 * while the record or the records its condition reads are on their way.
		 *
		 * @spec openspec/specs/detail-access-purpose/spec.md#requirement-a-detail-page-can-ask-for-a-purpose-before-it-opens
		 * @return {boolean}
		 */
		accessPurposeRequired() {
			const gate = this.accessPurpose
			if (!gate || typeof gate !== 'object' || !gate.when || !this.widgetVisibilityData || this.visibilityRowsPending) {
				return false
			}
			return detailWidgetVisible({ visibleWhen: gate.when }, this.widgetVisibilityData)
		},

		/**
		 * Whether the page holds the record back: it asks for a purpose and
		 * none is recorded for this record in this session yet, or it cannot
		 * tell yet whether it asks.
		 *
		 * @spec openspec/specs/detail-access-purpose/spec.md#requirement-a-detail-page-can-ask-for-a-purpose-before-it-opens
		 * @return {boolean}
		 */
		contentWithheld() {
			const gate = this.accessPurpose
			if (!gate || typeof gate !== 'object' || !gate.when || this.objectNotFound) {
				return false
			}
			if (this.accessPurposeGranted.includes(this.accessPurposeKey)) {
				return false
			}
			const undecided = !this.widgetVisibilityData || this.visibilityRowsPending
			return undecided || this.accessPurposeRequired
		},

		/**
		 * The session key of the purpose recorded for this record.
		 *
		 * @return {string}
		 */
		accessPurposeKey() {
			return `cn-access-purpose:${this.resolvedObjectType || ''}:${this.objectId || ''}`
		},

		/**
		 * The purposes offered, through the app's translate.
		 *
		 * @return {Array<{value: string, label: string}>}
		 */
		accessPurposeOptions() {
			const options = Array.isArray(this.accessPurpose?.options) ? this.accessPurpose.options : []
			return options
				.filter((option) => option && typeof option.value === 'string' && option.value !== '')
				.map((option) => ({
					value: option.value,
					label: this.cnTranslate(option.label || option.value),
					...(typeof option.hint === 'string' && option.hint !== '' ? { hint: this.cnTranslate(option.hint) } : {}),
				}))
		},

		/**
		 * `nextStep` for this kind of record: the first of `variants`
		 * (`[{ when, title?, stages }]`) whose `when` holds for the record
		 * replaces the declared title and stages (a contact moment's own
		 * steps on the ticket page); without one that holds, as declared.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-the-next-step-can-differ-per-kind-of-record
		 * @return {object|null}
		 */
		nextStepVariant() {
			const config = this.nextStep
			if (!config || typeof config !== 'object' || !Array.isArray(config.variants)) {
				return config
			}
			const match = config.variants.find((variant) => variant && typeof variant === 'object' && variant.when
				&& detailWidgetVisible({ visibleWhen: variant.when }, this.widgetVisibilityData))
			if (!match) {
				return config
			}
			const override = { ...match }
			delete override.when
			return { ...config, ...override }
		},

		/**
		 * `nextStep` with its stages read from the record when `stagesFrom`
		 * names a stages map there (a case type's own texts), with the `field`
		 * a wrapped map names, else as declared.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-the-next-step-stages-can-come-from-the-record
		 * @spec openspec/specs/detail-page/spec.md#requirement-the-record-may-name-the-field-its-stages-are-keyed-on
		 * @return {object|null}
		 */
		effectiveNextStep() {
			const config = this.nextStepVariant
			if (!config || typeof config !== 'object' || typeof config.stagesFrom !== 'string' || config.stagesFrom === '' || !this.widgetVisibilityData) {
				return config
			}
			const found = readVisibleWhenPath(this.widgetVisibilityData, config.stagesFrom)
			const wrapped = found && typeof found === 'object' && !Array.isArray(found)
				&& found.stages && typeof found.stages === 'object' && !Array.isArray(found.stages)
			const stages = found && typeof found === 'object' && !Array.isArray(found) ? (wrapped ? found.stages : found) : null
			if (!stages || Object.keys(stages).length === 0) {
				return config
			}
			// A wrapped map may say which field its stages are keyed on (a complaint's own steps).
			const field = wrapped && typeof found.field === 'string' && found.field !== '' ? found.field : null
			return field ? { ...config, stages, field } : { ...config, stages }
		},

		/**
		 * The "what now" card for the record's stage, labels translated.
		 *
		 * @return {{stage: string, title: string, items: Array<object>, after: string}|null} The card, or null when the stage declares no checklist.
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-next-step-card
		 */
		nextStepCard() {
			const data = this.nextStepData
			const card = resolveNextStep(this.effectiveNextStep, data, this.stageField)
			if (!card) {
				return null
			}
			const tr = (text) => (text ? this.effectiveTranslate(text) : '')
			// An item whose every candidate misses a value is left out, as an empty line would read as a step.
			const items = card.items
				.map((item) => ({ ...item, label: firstFilled(item.label, data, tr), hint: firstFilled(item.hint, data, tr) }))
				.filter((item) => item.label !== '')
			if (items.length === 0) {
				return null
			}
			return {
				...card,
				title: firstFilled(card.title, data, tr),
				after: firstFilled(card.after, data, tr),
				afterTitle: firstFilled(card.afterTitle, data, tr),
				items,
			}
		},

		/**
		 * The endpoint the "what now" stage reads its counts from, or null.
		 *
		 * @return {object|null}
		 * @spec openspec/specs/next-step-checklist-tokens/spec.md#requirement-a-what-now-stage-can-read-its-counts-from-an-endpoint
		 */
		nextStepSource() {
			return nextStepSourceOf(this.effectiveNextStep, this.currentObject, this.stageField)
		},

		/**
		 * The request behind `nextStepSource` for this record and its last save, so
		 * a score handed in reads again; '' without a source or a record id.
		 *
		 * @return {string}
		 */
		nextStepSourceKey() {
			if (!this.nextStepSource || this.objectId === null || this.objectId === undefined || this.objectId === '') {
				return ''
			}
			const ctx = { objectId: this.objectId, object: this.resolvedObject || undefined }
			const updated = this.currentObject && this.currentObject['@self'] ? this.currentObject['@self'].updated : null
			return JSON.stringify([resolveEndpointRequest(this.nextStepSource, ctx), updated || null])
		},

		/**
		 * The record the "what now" card reads, with the stage source's answer
		 * under `@source` once it is known.
		 *
		 * @return {object|null}
		 * @spec openspec/specs/next-step-checklist-tokens/spec.md#requirement-a-what-now-checklist-item-can-name-record-fields-and-counts
		 */
		nextStepData() {
			if (this.nextStepSourceAnswer === null || this.nextStepSourceAnswer === undefined) {
				return this.currentObject
			}
			return { ...(this.currentObject || {}), '@source': this.nextStepSourceAnswer }
		},

		/**
		 * Whether the "what now" card renders.
		 *
		 * @return {boolean} True when the stage has a checklist, the body is showing and the open tab allows it.
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-next-step-card
		 * @spec openspec/specs/detail-page/spec.md#requirement-quick-actions-and-the-next-step-card-can-follow-the-open-tab
		 */
		showsNextStepCard() {
			return Boolean(this.nextStepCard) && this.showsBody && onTab(this.nextStep, this.activeBodyTab)
		},

		/**
		 * The pills above the title: type first, then status.
		 *
		 * @return {Array<{key: string, label: string, colorKey: string, colorMap: object|null, variant: string}>} The pills whose field has a value.
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-header-pills
		 */
		headerPills() {
			return [['type', this.typePill], ['status', this.statusPill]]
				.map(([key, config]) => {
					const pill = this.headerPillOf(key, config)
					if (!pill) {
						return null
					}
					// `resolve`: the referenced record's label replaces the id, and
					// keys the colour too ("Woo-verzoek", not a uuid).
					const resolved = this.pillRefLabels[key]
					const look = pillLook(this.pillRefLooks[key])
					if (typeof resolved === 'string' && resolved !== '') {
						return { ...pill, ...look, key, label: this.effectiveTranslate(resolved), colorKey: resolved }
					}
					return { ...pill, ...look, key, label: pillLabelFilled(this.effectiveTranslate(pill.label), this.resolvedObject) }
				})
				.filter(Boolean)
		},

		/**
		 * What the count pills depend on: the record id and the lists they
		 * count. A change counts again.
		 *
		 * @return {string} The key.
		 * @spec openspec/changes/screens-relation-pages/specs/relation-pages/spec.md#requirement-a-header-pill-can-be-a-constant-or-a-count
		 */
		/**
		 * What the resolved pills depend on, as one key: a change looks again.
		 *
		 * @return {string}
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-header-pill-can-show-a-referenced-record-s-label
		 */
		pillResolveKey() {
			return JSON.stringify(this.pillResolveTargets)
		},

		/**
		 * The pills with `resolve: { register, schema, labelField? }` and the
		 * id each one shows: `[key, register, schema, labelField, id]`. Empty
		 * while the field is empty.
		 *
		 * @return {Array<Array<string>>}
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-header-pill-can-show-a-referenced-record-s-label
		 */
		pillResolveTargets() {
			return [['type', this.typePill], ['status', this.statusPill]]
				.filter(([, config]) => config && config.resolve && config.resolve.register && config.resolve.schema && typeof config.field === 'string')
				.map(([key, config]) => {
					const pill = resolvePill({ field: config.field }, this.resolvedObject)
					const { register, schema, labelField, colorField, iconField } = config.resolve
					return pill ? [key, register, schema, labelField || '', pill.colorKey, colorField || '', iconField || ''] : null
				})
				.filter(Boolean)
		},

		pillCountKey() {
			return JSON.stringify([this.objectId, pillCountSource(this.typePill), pillCountSource(this.statusPill)])
		},

		/**
		 * What the endpoint pills read, as one key: the record and each pill's
		 * resolved request. A change reads again.
		 *
		 * @return {string} The key.
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-header-pill-can-read-a-value-from-an-endpoint
		 */
		pillEndpointKey() {
			const ctx = { objectId: this.objectId, object: this.resolvedObject || undefined }
			return JSON.stringify([['type', this.typePill], ['status', this.statusPill]].map(([key, config]) => {
				const source = pillEndpointSource(config)
				return source ? [key, resolveEndpointRequest(source, ctx)] : null
			}))
		},

		/**
		 * The widget the header holds (`headerWidget`): the definition in
		 * `widgets` with that id, or null without the key or a match.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps-2/spec.md#requirement-a-detail-header-can-be-a-card-that-holds-a-widget
		 * @return {object|null} The widget definition, or null.
		 */
		headerWidgetDef() {
			if (!this.headerWidget) {
				return null
			}
			const declared = Array.isArray(this.effectiveWidgets) ? this.effectiveWidgets : []
			return declared.find((widget) => widget && widget.id === this.headerWidget) || null
		},

		/**
		 * Whether the header draws its widget beside the open body tab: it
		 * follows `tabs` / `notTabs` on the definition as a side card does
		 * (DqZaakAssistent: no stages bars beside AI oversight). Standing
		 * aside does not put it back in the body grid. Edit mode shows it.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-the-header-widget-can-stand-aside-for-a-tab
		 * @return {boolean}
		 */
		headerWidgetShown() {
			return this.headerWidgetDef !== null && (this.editingBody || onTab(this.headerWidgetDef, this.activeBodyTab))
		},

		/**
		 * The side column's widget definitions. A string names a widget
		 * declared in `widgets`; an object is a definition of its own. A
		 * definition whose `visibleWhen` does not hold for the record (or the
		 * records `visibilityContext` names) is left out, exactly as in the
		 * body grid; edit mode shows them all.
		 *
		 * @return {Array<object>} The definitions that resolve, each with an `id`.
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-side-column
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-side-column-widget-shows-only-while-its-visiblewhen-holds
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-listed-side-column-keeps-its-order-in-the-board-look
		 */
		sideColumnWidgets() {
			const resolved = this.pickedSideWidgets.filter((widget) => this.sideWidgetOnTab(widget) && this.sideWidgetVisible(widget))
			if (!this.isBoard || this.sideColumnOrder === 'declared' || this.sideColumnPickedIds !== null) {
				return resolved
			}
			// The board look: the notice first, the History card last.
			const rank = (widget) => (widget.type === 'banner' ? 0 : isActivityWidget(widget) ? 2 : 1)
			return resolved
				.map((widget, index) => ({ widget, index }))
				.sort((a, b) => (rank(a.widget) - rank(b.widget)) || (a.index - b.index))
				.map(({ widget }) => widget)
		},

		/**
		 * The side column's definitions as the record picks them
		 * (`sideColumnFrom`): the ids it lists, in its order, or every
		 * declared entry when it lists none. Edit mode shows them all.
		 *
		 * @return {Array<object>}
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-record-can-pick-the-side-column-and-its-order
		 */
		pickedSideWidgets() {
			const declared = this.declaredSideWidgets
			if (this.sideColumnPickedIds === null) {
				return declared
			}
			return this.sideColumnPickedIds
				.map((id) => declared.find((widget) => widget.id === id) || null)
				.filter(Boolean)
		},

		/**
		 * The ids the record lists for its side column (`sideColumnFrom`), or
		 * null when it lists none or edit mode shows every entry. A listed
		 * order is the record's own, so the board look keeps it as listed.
		 *
		 * @return {Array<string>|null}
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-listed-side-column-keeps-its-order-in-the-board-look
		 */
		sideColumnPickedIds() {
			if (!this.sideColumnFrom || this.editingBody || !this.widgetVisibilityData) {
				return null
			}
			const ids = readVisibleWhenPath(this.widgetVisibilityData, this.sideColumnFrom)
			return Array.isArray(ids) && ids.length > 0 ? ids : null
		},

		/**
		 * The side column's entries resolved to definitions, before any
		 * `visibleWhen` is read: a string names a widget declared in
		 * `widgets`, an object is a definition of its own (given an id when it
		 * has none).
		 *
		 * @return {Array<object>}
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-side-column-widget-shows-only-while-its-visiblewhen-holds
		 */
		declaredSideWidgets() {
			const declared = Array.isArray(this.effectiveWidgets) ? this.effectiveWidgets : []
			return (Array.isArray(this.sideColumn) ? this.sideColumn : [])
				.map((entry, index) => {
					if (typeof entry === 'string') {
						return declared.find((widget) => widget && widget.id === entry) || null
					}
					if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
						return null
					}
					return entry.id ? entry : { ...entry, id: `cn-side-${index}` }
				})
				.filter(Boolean)
		},

		/**
		 * The `columnOpts` the body grid gets: the default table stacks at 1000px
		 * of grid width, or at 600px when a side column narrows the grid. An
		 * explicit `columnOpts` prop is passed through untouched.
		 *
		 * @return {object|null} The column options.
		 */
		bodyColumnOpts() {
			if (!this.showsSideColumn || !isDefaultColumnOpts(this.columnOpts)) {
				return this.columnOpts
			}
			return { ...this.columnOpts, breakpoints: [{ w: SIDE_COLUMN_STACK_WIDTH, c: 1 }] }
		},

		/**
		 * Whether the side column renders.
		 *
		 * @return {boolean} True when it has widgets and the body is showing.
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-side-column
		 */
		/**
		 * The band's widgets, resolved and visible, each with its span and whether its card is headed.
		 *
		 * @return {Array<{widget: object, span: number, chrome: string, showTitle: boolean}>}
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-detail-page-can-draw-a-band-across-the-page-above-the-body-and-the-side-column
		 */
		bandWidgets() {
			const declared = Array.isArray(this.effectiveWidgets) ? this.effectiveWidgets : []
			return (Array.isArray(this.band) ? this.band : [])
				.map((entry, index) => {
					let widget = null
					let span = 12
					if (typeof entry === 'string') {
						widget = declared.find((candidate) => candidate && candidate.id === entry) || null
					} else if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
						span = Number.isInteger(entry.span) ? Math.min(12, Math.max(1, entry.span)) : 12
						if (typeof entry.widgetId === 'string') {
							widget = declared.find((candidate) => candidate && candidate.id === entry.widgetId) || null
						} else if (typeof entry.type === 'string') {
							widget = entry.id ? entry : { ...entry, id: `cn-band-${index}` }
						}
					}
					if (!widget) {
						return null
					}
					const chrome = ['card', 'bare'].includes(entry?.chrome) ? entry.chrome : (widget.type === 'banner' ? 'bare' : 'card')
					// An untitled widget gets no card header (a stat prints its own label).
					const showTitle = entry?.showTitle !== false
						&& (this.titled(widget)?.title !== undefined || widgetContentOf(widget).title !== undefined)
					return { widget, span, chrome, showTitle }
				})
				.filter((entry) => entry && this.sideWidgetVisible(entry.widget))
		},

		/**
		 * Whether the band renders: it has a visible widget and the record shows.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-detail-page-can-draw-a-band-across-the-page-above-the-body-and-the-side-column
		 */
		showsBand() {
			return (this.bandWidgets.length > 0 || this.detailPageFilters.length > 0) && this.showsBody
		},

		/**
		 * The declared page filters that carry a key.
		 *
		 * @return {Array<object>}
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-detail-page-can-draw-page-filters-that-its-widgets-read
		 */
		detailPageFilters() {
			return (Array.isArray(this.pageFilters) ? this.pageFilters : []).filter((pf) => pf && pf.key)
		},

		showsSideColumn() {
			return this.sideColumnWidgets.length > 0 && this.showsBody
		},

		/**
		 * Accessible name of the side column.
		 *
		 * @return {string} The label.
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-side-column
		 */
		sideColumnLabel() {
			return t('nextcloud-vue', 'Details')
		},

		/**
		 * Where this record sits in the list it was opened from, as text.
		 *
		 * @return {string} For example "4 of 40".
		 * @spec openspec/specs/index-page/spec.md
		 */
		listPositionLabel() {
			const nav = this.listNavigation
			if (!nav || !nav.total) {
				return ''
			}
			return `${nav.position} ${this.effectiveTranslate('of')} ${nav.total}`
		},

		/**
		 * Accessible name for the previous control, which says what list it
		 * steps through rather than only which direction it goes.
		 *
		 * @return {string} The label.
		 * @spec openspec/specs/index-page/spec.md
		 */
		previousRecordLabel() {
			return this.listNavigation?.isFirst
				? this.effectiveTranslate('This is the first record in the list')
				: this.effectiveTranslate('Previous record in the list')
		},

		/**
		 * Accessible name for the next control.
		 *
		 * @return {string} The label.
		 * @spec openspec/specs/index-page/spec.md
		 */
		nextRecordLabel() {
			return this.listNavigation?.isLast
				? this.effectiveTranslate('This is the last record in the list')
				: this.effectiveTranslate('Next record in the list')
		},

		/**
		 * Stable id for the page-header Actions menu. Prefers the explicit
		 * `pageId` prop; falls back to a slugified `title` so the menu still
		 * gets a usable id / surface.
		 *
		 * @return {string}
		 */
		/**
		 * Whether the page is in Buildiq edit mode — unwraps the injected
		 * `cnEditingBody` ref (or plain boolean). Drives the per-widget cog.
		 *
		 * @return {boolean}
		 */
		editingBody() {
			const e = this.cnEditingBody
			return Boolean(e && typeof e === 'object' && 'value' in e ? e.value : e)
		},

		/**
		 * The widget definition currently being configured, shaped for
		 * `CnWidgetStyleEditorModal` (carries `id`, `type`, `title`, `content`).
		 *
		 * @return {object|null}
		 */
		configWidget() {
			if (!this.configWidgetId) {
				return null
			}
			const def = this.bodyGridWidgets.find((w) => w.id === this.configWidgetId)
			return def || null
		},

		resolvedPageId() {
			if (this.pageId) {
				return this.pageId
			}
			return String(this.title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
		},

		/**
		 * Whether to show the full-page loading state (spinner that replaces
		 * the page content). Only on the FIRST load — when `loading` is true
		 * and nothing has been shown yet. Once `hasLoadedOnce` is set, a
		 * subsequent `loading` (refresh / re-fetch) keeps the existing
		 * content in place; the action-button spinner signals the refresh
		 * instead (see `effectiveRefreshing`).
		 *
		 * @return {boolean}
		 */
		showLoadingState() {
			return (this.loading && !this.hasLoadedOnce) || this.awaitingObject
		},

		/**
		 * Whether the page is still waiting for its first answer on the record.
		 * The body, lifecycle menu and sidebar stay unmounted meanwhile, because
		 * each of them requests endpoints scoped to the id and a missing record
		 * would turn every one of those into a 404 or 500.
		 *
		 * @return {boolean}
		 */
		awaitingObject() {
			if (this.hasRecordSourceFetch) {
				return this.objectFetchPending && !this.currentObject
			}
			return this.hasSchemaDrivenFetch
				&& this.objectFetchPending
				&& typeof this.effectiveObjectStore?.fetchObject === 'function'
				&& !this.currentObject
		},

		/**
		 * Where the not-found state's button goes: `notFoundRoute`, or the app's
		 * root when the host names no list to return to.
		 *
		 * @return {object|string}
		 */
		notFoundTarget() {
			return this.notFoundRoute || { path: '/' }
		},

		/** Heading and description of the not-found state. */
		notFoundLabels() {
			const reasoned = this.notFoundReasonText
			return {
				name: t('nextcloud-vue', 'Not found'),
				description: reasoned || t('nextcloud-vue', 'This item does not exist or has been deleted.'),
			}
		},

		/**
		 * The app's text for the reason the endpoint answered its 404 with
		 * (`notFoundReasons`), or '' to keep the library's own text.
		 *
		 * @return {string}
		 * @spec openspec/changes/detail-not-found-reasons/specs/detail-page/spec.md#requirement-a-detail-page-not-found-state-shows-the-reason-the-endpoint-answered
		 */
		notFoundReasonText() {
			const declared = this.notFoundReasons
			if (!declared || typeof declared !== 'object') {
				return ''
			}
			const path = typeof declared.reasonPath === 'string' && declared.reasonPath !== '' ? declared.reasonPath : 'reason'
			let reason = this.notFoundBody
			for (const key of path.split('.')) {
				reason = reason && typeof reason === 'object' ? reason[key] : undefined
			}
			const messages = declared.messages && typeof declared.messages === 'object' ? declared.messages : {}
			const text = typeof reason === 'string' && Object.hasOwn(messages, reason)
				? messages[reason]
				: declared.default
			return typeof text === 'string' && text !== '' ? this.cnTranslate(text) : ''
		},

		/** Label of the not-found state's button, unescaped because `{{ }}` escapes. */
		notFoundButtonLabel() {
			return this.notFoundRoute && this.notFoundRouteLabel
				? translateUnescaped('nextcloud-vue', 'Back to {page}', { page: this.notFoundRouteLabel })
				: t('nextcloud-vue', 'Back to home')
		},

		/**
		 * Refresh-spinner flag for the page-header Actions menu. True when:
		 * an explicit `refreshing` prop is set; OR a schema-driven self-fetch
		 * is in flight (`internalRefreshing`); OR a background load is running
		 * after the first one completed (`loading && hasLoadedOnce`) — so
		 * legacy `objectType` hosts get the spinner for free just by passing
		 * `:loading`, without wiring `:refreshing` themselves.
		 *
		 * @return {boolean}
		 */
		effectiveRefreshing() {
			return this.refreshing || this.internalRefreshing || (this.loading && this.hasLoadedOnce)
		},

		/**
		 * Effective object-type slug, used for subscription, lock, store
		 * registration, fetch, and sidebar state. Explicit `objectType`
		 * prop wins (existing direct-mount call sites stay untouched);
		 * otherwise `${register}-${schema}` fuses the schema-driven props
		 * the manifest renderer passes. Returns `''` when neither path
		 * yields a slug — the schema-driven gates downstream key off that.
		 */
		resolvedObjectType() {
			if (this.objectType) {
				return this.objectType
			}
			if (this.register && this.schema) {
				return `${this.register}-${this.schema}`
			}
			return ''
		},

		/**
		 * True when this mount is wired for the manifest's schema-driven
		 * contract: `register`, `schema`, and `objectId` are all set, so
		 * the page should fetch the object + schema, register the type
		 * on the store, and render the auto-body widgets when no slot
		 * content is supplied. Legacy direct mounts (which pass an
		 * explicit `objectType` instead) return `false` here and skip
		 * the fetch path entirely.
		 */
		hasSchemaDrivenFetch() {
			return !this.entitySource && Boolean(this.register && this.schema && this.objectId) && !this.idIsNew
		},

		/**
		 * The key the record source reads: the route's id, or, on a route
		 * without one, the one record of a `sourceConfig.singleton` endpoint.
		 *
		 * @return {string|null}
		 */
		sourceRecordKey() {
			if (this.objectId) {
				return String(this.objectId)
			}
			return this.sourceConfig?.singleton === true ? SINGLETON_RECORD : null
		},

		/**
		 * The record source named by `entitySource`, or null. An unknown name,
		 * or a source that cannot read one record, is null with a warning. A
		 * source that takes a config gets `sourceConfig`.
		 *
		 * @return {object|null}
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-detail-page-can-read-its-record-from-an-app-endpoint
		 */
		recordSource() {
			if (!this.entitySource) {
				return null
			}
			try {
				const source = resolveRecordSource(this.entitySource)
				if (source && typeof source.configure === 'function') {
					source.configure(this.sourceConfig)
				}
				return source
			} catch (err) {
				// eslint-disable-next-line no-console -- the console is the only channel a host app can read the detail on
				console.warn('[CnDetailPage] the record source could not start; no record is shown.', err)
				return null
			}
		},

		/**
		 * Whether the page reads its record through a record source.
		 *
		 * @return {boolean}
		 */
		hasRecordSourceFetch() {
			return Boolean(this.recordSource && this.sourceRecordKey)
		},

		/**
		 * Whether the page reads its own record, from the object store or a
		 * record source, so Refresh and `cn:page:refresh` have something to do.
		 *
		 * @return {boolean}
		 */
		selfFetchesRecord() {
			return this.hasSchemaDrivenFetch || this.hasRecordSourceFetch
		},

		/**
		 * Whether the header Edit button renders. Opted in via `showEditAction`,
		 * but gated on there actually being a record and a schema to edit it
		 * with: `isCreateMode` already owns the id-less page, and a button that
		 * opens a form with no schema is a dead button.
		 *
		 * @return {boolean}
		 */
		/** Whether the lifecycle transitions are mounted. */
		showsLifecycleActions() {
			if (this.objectNotFound || this.awaitingObject) {
				return false
			}
			return Boolean(this.lifecycleActions && (this.objectId || this.currentObject))
		},

		/**
		 * Everything the Actions menu lists above its built-in items: the
		 * lifecycle transitions, then the declared header actions.
		 *
		 * @return {Array<object>} Menu-ready entries.
		 */
		headerMenuEntries() {
			const lifecycle = this.showsLifecycleActions ? this.lifecycleMenuEntries : []
			// An action drawn as a button, the stage's primary one or a quick
			// action, is not listed a second time in the menu.
			const pinned = new Set([
				...(this.stagePrimaryEntry ? [this.stagePrimaryEntry.id] : []),
				...(this.headerRecordPrimaryEntry ? [this.headerRecordPrimaryEntry.id] : []),
				...this.quickActionEntries.map((entry) => entry.id),
			])
			const inMenu = pinned.size > 0
				? this.menuHeaderActions.filter((entry) => !pinned.has(entry.id))
				: this.menuHeaderActions
			return [...this.sourceVerbMenuEntries, ...lifecycle, ...inMenu]
		},

		/**
		 * The verbs the record source offers on the record in view, read off
		 * the record's own state by the source. Empty without a source that
		 * offers verbs, before the record is read, and when it was not found.
		 *
		 * @return {Array<object>} The verbs.
		 * @spec openspec/specs/record-source-verbs/spec.md#requirement-a-record-source-offers-header-verbs
		 */
		sourceVerbs() {
			const source = this.recordSource
			if (!source || typeof source.verbs !== 'function' || typeof source.runVerb !== 'function') {
				return []
			}
			if (this.objectNotFound || !this.currentObject) {
				return []
			}
			const verbs = source.verbs(this.currentObject)
			return Array.isArray(verbs) ? verbs.filter((verb) => verb && typeof verb.id === 'string' && verb.id !== '') : []
		},

		/**
		 * Whether the record source can tick the checklist of the record in
		 * view: it writes items, and says this record can still be ticked.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/record-checklist-widget/spec.md#requirement-a-checklist-widget-ticks-items-through-the-record-source
		 */
		recordCanCheckItems() {
			const source = this.recordSource
			if (!source || typeof source.checkItem !== 'function' || !this.currentObject || this.objectNotFound) {
				return false
			}
			return typeof source.canCheckItems !== 'function' || source.canCheckItems(this.currentObject) === true
		},

		/**
		 * The source verbs drawn as header buttons.
		 *
		 * @return {Array<object>} The verbs.
		 */
		sourceVerbButtons() {
			return this.sourceVerbs.filter((verb) => verb.menu !== true)
		},

		/**
		 * The source verbs listed in the Actions menu, as menu entries.
		 *
		 * @return {Array<object>} Menu-ready entries.
		 */
		sourceVerbMenuEntries() {
			return this.sourceVerbs
				.filter((verb) => verb.menu === true)
				.map((verb) => ({
					id: `cn-source-verb-${verb.id}`,
					label: verb.label,
					testid: `cn-detail-page-verb-${verb.id}`,
					iconName: typeof verb.icon === 'string' ? verb.icon : '',
					disabled: this.sourceVerbBusy,
					pressed: null,
					run: () => this.runSourceVerb(verb),
				}))
		},

		/**
		 * Whether Edit joins the CnActionButtons cluster instead of standing
		 * on its own. Opted into by `inlineActions`.
		 *
		 * @return {boolean}
		 */
		foldsEditIntoActions() {
			if (this.editInMenu) {
				return true
			}
			// Edit keeps its own labelled button in the board look.
			return typeof this.inlineActions === 'number' && !this.isBoard
		},

		/**
		 * The header actions actually handed to CnActionButtons: the declared
		 * ones, plus this page's Edit appended when `inlineActions` folds it
		 * in. Edit goes LAST so it reads after the app's own actions in the
		 * Actions menu — the page's affordance yields to the app's.
		 *
		 * @spec openspec/specs/header-action-href/spec.md#requirement-a-header-action-with-href-is-a-link-that-runs-and-emits-nothing
		 * @return {Array<object>} The action descriptors.
		 */
		effectiveHeaderActions() {
			const authored = withListedObjectActions(this.declaredHeaderActions, this.objectActionEntries)
			// Inline pinned actions (a stage's primary action, a quick action
			// written out in place) join the list CnActionButtons dispatches,
			// so they get the same dialogs, toasts and `visibleWhen` gating as
			// any header action. An id that is already declared is not added
			// twice. With nothing pinned inline and no `href` entry this is
			// `headerActions` itself.
			const known = new Set(authored.map((action) => action && action.id))
			const inline = [this.stagePrimary, ...this.pinnedQuickActions]
				.filter((pinned) => pinned && pinned.inline && !known.has(pinned.id))
				.map((pinned) => pinned.inline)
			const combined = this.withLabelsFrom(inline.length > 0 ? [...authored, ...inline] : authored)
			// An entry (or child) with `href` becomes a link CnActionButtons renders as an anchor.
			const linked = combined.map((action) => headerActionAsLink(action, this.headerLinkTokenCtx)).filter(Boolean)
			const shown = linked.length !== combined.length || linked.some((action, index) => action !== combined[index]) ? linked : combined
			const declared = this.recordUpdateDenied ? shown.filter((action) => !isEditRole(action)) : shown
			if (!(this.foldsEditIntoActions && this.canEditRecord)) {
				return declared
			}
			return [
				...declared,
				{
					id: 'cn-detail-page-edit',
					label: this.editActionLabel,
					icon: 'Pencil',
					// A function, not a dispatch type: `open-form` hardcodes
					// `item: null`, so it creates and cannot edit this record.
					onSelect: () => this.openEditForm(),
				},
			]
		},

		/**
		 * Whether the page offers its own record edit form: asked for, a record
		 * and schema to edit, no lock held by somebody else, and updates allowed.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/detail-page-record-rights/spec.md#requirement-edit-controls-follow-the-records-update-right
		 */
		canEditRecord() {
			return this.showEditAction
				&& !this.isCreateMode
				&& this.hasSchemaDrivenFetch
				&& Boolean(this.currentSchema)
				&& !this.editLockedByOther
				&& !this.recordUpdateDenied
		},

		/**
		 * Whether somebody else is editing this record right now.
		 *
		 * The banner above already names them, so the button is withdrawn
		 * rather than shown and refused: an Edit that opens a form the write
		 * will reject is a form somebody fills in twice.
		 *
		 * @return {boolean} True when another user holds the lock.
		 */
		editLockedByOther() {
			return Boolean(this.lockState
				&& this.lockState.locked.value
				&& !this.lockState.lockedByMe.value)
		},

		/**
		 * Label for the header Edit button: the manifest's `editLabel` through
		 * the host translate, else the library's translated "Edit".
		 *
		 * @return {string}
		 * @spec openspec/specs/detail-page/spec.md#requirement-the-edit-button-label-follows-the-reader-s-language
		 */
		editActionLabel() {
			return this.editLabel ? this.effectiveTranslate(this.editLabel) : t('nextcloud-vue', 'Edit')
		},

		/** @return {string} The edit form's title, translated and filled from the record; the Edit button's label when none is configured. */
		editFormTitle() {
			return this.editTitle ? this.editFormHeaderText(this.editTitle) : this.editActionLabel
		},

		/** @return {string} The edit form's subtitle, translated and filled from the record; empty when none is configured. */
		editFormSubtitle() {
			return this.editSubtitle ? this.editFormHeaderText(this.editSubtitle) : ''
		},

		/**
		 * @return {string} The edit form's eyebrow, translated and filled from the record; empty when none is configured.
		 * @spec openspec/specs/detail-page/spec.md#requirement-the-edit-forms-header-can-name-the-record
		 */
		editFormEyebrow() {
			return this.editEyebrow ? this.editFormHeaderText(this.editEyebrow) : ''
		},

		/** @return {string} The edit form's save button, translated; empty keeps the form's own label. */
		editFormConfirmLabel() {
			return this.editConfirmLabel ? this.effectiveTranslate(this.editConfirmLabel) : ''
		},

		/**
		 * @return {string} The edit form's closing note, translated; empty when none is configured.
		 * @spec openspec/specs/form-dialog/spec.md#requirement-a-form-can-close-on-a-note
		 */
		editFormFootnote() {
			return this.editFootnote ? this.effectiveTranslate(this.editFootnote) : ''
		},

		/**
		 * Whether the route id is the literal `new`, which opens create mode
		 * instead of fetching a record called `new`.
		 *
		 * @return {boolean}
		 */
		idIsNew() {
			return String(this.objectId) === 'new'
		},

		/**
		 * The create archetype: a schema-bound page (`register` + `schema`) whose
		 * route carries NO object id, and which has no hand-authored body of its
		 * own. Instead of rendering a blank page (procest `/tasks/new`), the page
		 * shows an empty create form for the schema (ADR-062). Suppressed when a
		 * default slot or an explicit grid `layout` supplies the body.
		 *
		 * @return {boolean}
		 */
		isCreateMode() {
			// `createForm` (manifest `config.createForm`) is the explicit switch;
			// 'auto' keeps the original heuristic. A page still needs a schema to
			// build a form from, and one already showing an object is editing,
			// not creating — so those two conditions hold even for 'always'.
			if (this.createForm === 'never') {
				return false
			}
			const schemaBound = Boolean(this.register && this.schema) && (!this.objectId || this.idIsNew)
			if (this.createForm === 'always') {
				return schemaBound
			}
			return schemaBound && !this.hasDefaultSlotContent && !this.hasGridLayout && !this.hasBodySlot
		},

		/**
		 * Create-form prefill drawn from the route query, filtered to the
		 * schema's own properties (e.g. `?caseId=x` seeds the `caseId` field so
		 * a child created from a parent is pre-linked). Null when nothing
		 * applies (true empty create).
		 *
		 * @return {object|null}
		 */
		createPrefill() {
			const q = (this.$route && this.$route.query) || {}
			const props = (this.currentSchema && this.currentSchema.properties) || {}
			const out = {}
			for (const [k, v] of Object.entries(q)) {
				if (Object.hasOwn(props, k)) {
					out[k] = v
				}
			}
			return Object.keys(out).length ? out : null
		},

		/**
		 * `show` for the `#form-dialog` slot: whether the page's built-in form
		 * dialog is on screen — the create archetype's empty form, or the
		 * record edit form.
		 *
		 * Mirrors the `v-if` on the two default children exactly, so a
		 * replacement opens and closes on the same conditions the built-in
		 * dialog does. That includes the `editFormAwaitingRecord` guard (#850),
		 * which is what stops an edit form opening over a record that has not
		 * loaded yet — a replacement that reimplemented visibility from
		 * `editFormOpen` alone would reintroduce that blank-form-overwrites-
		 * the-record bug in every app that used it.
		 *
		 * @return {boolean}
		 */
		formDialogVisible() {
			if (!this.currentSchema) {
				return false
			}
			if (this.isCreateMode) {
				return true
			}
			return this.editFormOpen && !this.editFormAwaitingRecord
		},

		/**
		 * `item` for the `#form-dialog` slot: the record the built-in dialog is
		 * bound to — the loaded object when editing, the route-derived prefill
		 * when creating (null for a true empty create, matching CnIndexPage,
		 * where a null `item` likewise means "create").
		 *
		 * @return {object|null}
		 */
		formDialogItem() {
			return this.isCreateMode ? this.createPrefill : this.currentObject
		},

		/**
		 * Effective Refresh visibility for the page header. An explicit
		 * `showRefresh` prop wins; when unset (`null`), show Refresh only if
		 * it will do something — a consumer attached an `@refresh` listener,
		 * or the page can self-fetch (`hasSchemaDrivenFetch`).
		 *
		 * @return {boolean}
		 */
		effectiveHeaderShowRefresh() {
			if (this.showRefresh !== null) {
				return this.showRefresh
			}
			// `$.vnode.props`, not `$attrs`: `refresh` is a declared emit, and
			// Vue keeps declared emits out of `$attrs`.
			return Boolean(this.$.vnode.props?.onRefresh) || this.selfFetchesRecord
		},

		/**
		 * Pinia store instance used for the schema-driven fetch.
		 * Mirrors `CnLogsPage.objectStore`: explicit `objectStore` prop
		 * wins; otherwise falls back to the library's default
		 * `useObjectStore()`. The composable is invoked lazily inside a
		 * computed so test mounts that never activate Pinia don't crash.
		 *
		 * @return {object|null} The resolved store, or null when the page
		 *   is not in schema-driven mode (no need to touch Pinia at all).
		 */
		effectiveObjectStore() {
			if (this.objectStore) {
				return this.objectStore
			}
			if (!this.hasSchemaDrivenFetch && !this.isCreateMode) {
				return null
			}
			try {
				return useObjectStore()
			} catch (err) {
				// Pinia not active in this consumer — fall back to no-op
				// and let the page render as if no store-driven content
				// were available. Real consumers (CnAppRoot-hosted apps)
				// always have Pinia active, so this branch only protects
				// stand-alone test mounts.

				// eslint-disable-next-line no-console -- a deliberate warning to the developer integrating this component
				console.warn('[CnDetailPage] useObjectStore() unavailable; schema-driven mode disabled.', err)
				return null
			}
		},

		/**
		 * The fetched OR object for the schema-driven mode. Read straight
		 * from the store's normalised `objects[type][id]` cache so any
		 * other component fetching the same object (sidebar widgets,
		 * locked-banner) shares state with no second request.
		 *
		 * @return {object|null}
		 */
		currentObject() {
			// Offline with a take-along set: the device's copy of the record.
			if (this.takeAlongRecord) {
				return this.takeAlongRecord
			}
			if (this.recordSource) {
				return this.sourceRecordKey ? (this.recordSource.record(this.sourceRecordKey) ?? null) : null
			}
			const store = this.effectiveObjectStore
			if (!store) {
				return null
			}
			const type = this.resolvedObjectType
			if (!type || !this.objectId) {
				return null
			}
			return store.objects?.[type]?.[this.objectId] ?? null
		},

		/**
		 * The record from the take-along set while offline, or null.
		 *
		 * @spec openspec/specs/manifest-offline/spec.md#requirement-index-and-detail-pages-read-from-the-device-when-offline
		 * @return {object|null}
		 */
		takeAlongRecord() {
			if (!this.takeAlongActive || !this.objectId) {
				return null
			}
			const id = String(this.objectId)
			return (this.takeAlongSet.rows || []).find((row) => row && String(row.id ?? row['@self']?.id ?? row.uuid ?? '') === id) || null
		},

		/**
		 * The offline status bar's sentence, or '' while online.
		 *
		 * @return {string}
		 */
		takeAlongText() {
			return this.takeAlongActive ? takeAlongDetailText(this.takeAlongSet) : ''
		},

		/**
		 * Whether the edit form is still waiting for the record it edits.
		 *
		 * True only while a record is actually RESOLVABLE and absent — a host
		 * with no object store has nothing to wait for, and gating on it
		 * there would make the Edit button dead.
		 *
		 * @return {boolean}
		 */
		editFormAwaitingRecord() {
			if (!this.effectiveObjectStore || !this.objectId) {
				return false
			}
			return !this.currentObject
		},

		/**
		 * The resolved OR object surfaced to the header's translation
		 * badge slot (cn-detail-translation-aware-surfacing). Falls
		 * back to `currentObject` from the schema-driven path AND, when
		 * the schema-driven path is unavailable, attempts to read the
		 * store via `objectType` + `objectId` directly (so legacy direct
		 * mounts that don't pass `register` / `schema` still benefit).
		 * Returns `null` when nothing can be resolved — the badge then
		 * auto-hides.
		 *
		 * @return {object|null}
		 */
		resolvedObject() {
			// Schema-driven path: reuse what `currentObject` already
			// computed.
			const fromSchemaDriven = this.currentObject
			if (fromSchemaDriven) {
				return fromSchemaDriven
			}
			// Direct-mount fallback: legacy callers pass `objectType` +
			// `objectId`. Read the same cache shape but keyed off the
			// explicit slug.
			const store = this.effectiveObjectStore
			if (!store) {
				return null
			}
			if (!this.objectType || !this.objectId) {
				return null
			}
			return store.objects?.[this.objectType]?.[this.objectId] ?? null
		},

		/**
		 * The records `visibilityContext` names for the loaded record.
		 *
		 * @return {Array<{key: string, register: string, schema: string, id: string}>}
		 * @spec openspec/specs/detail-widgets-visible-when/spec.md#requirement-a-detail-page-can-load-records-a-condition-names
		 */
		visibilityRefs() {
			return visibilityContextRefs(this.visibilityContext, this.resolvedObject)
		},

		/**
		 * Whether a record `visibilityContext` names is still on its way.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/detail-widgets-visible-when/spec.md#requirement-a-detail-page-can-load-records-a-condition-names
		 */
		visibilityRowsPending() {
			return this.visibilityRefs.length > 0 && this.visibilityRowsFor !== this.visibilityRefsKey
		},

		/**
		 * The named references as one key, so another record (or another case
		 * type on the same record) reads them again.
		 *
		 * @return {string}
		 * @spec openspec/specs/detail-widgets-visible-when/spec.md#requirement-a-detail-page-can-load-records-a-condition-names
		 */
		visibilityRefsKey() {
			return JSON.stringify(this.visibilityRefs)
		},

		/**
		 * What a grid widget's `visibleWhen` reads: the record, with the
		 * `visibilityContext` records under `@context.<name>`. Null until the record loads.
		 *
		 * @return {object|null}
		 * @spec openspec/specs/detail-widgets-visible-when/spec.md#requirement-a-detail-grid-widget-shows-only-while-its-visiblewhen-holds-for-the-record
		 */
		widgetVisibilityData() {
			return widgetConditionData(this.resolvedObject, this.visibilityRows)
		},

		/**
		 * What the layout leaf read waits for: the leaf, the record's address
		 * and the loaded record. Empty while there is nothing to read.
		 *
		 * @return {string}
		 */
		layoutLeafReadKey() {
			if (!this.layoutLeaf || !this.register || !this.schema || this.objectId === null || this.objectId === undefined || this.objectId === '') {
				return ''
			}
			if (!this.resolvedObject) {
				return ''
			}
			return `${this.register}/${this.schema}/${this.objectId}/${this.layoutLeaf}`
		},

		/**
		 * The header fields: the layout's `header.fields` when it carries them,
		 * else the manifest's (runtime-detail-layout D2).
		 *
		 * @return {Array<string|object>}
		 */
		effectiveHeaderFields() {
			const fields = this.resolvedLayout?.header?.fields
			return Array.isArray(fields) ? fields : this.headerFields
		},

		/**
		 * The sidebar tabs: in the layout's order and with its labels when it
		 * names tabs, narrowed to those; a tab id the manifest does not declare
		 * is skipped with a warning. Else the manifest's.
		 *
		 * @return {Array<object>}
		 */
		effectiveSidebarTabs() {
			const named = this.resolvedLayout?.tabs
			if (!Array.isArray(named)) {
				return this.sidebarTabs
			}
			const declared = Array.isArray(this.sidebarTabs) ? this.sidebarTabs : []
			const tabs = []
			for (const entry of named) {
				const id = entry && typeof entry === 'object' ? entry.id : entry
				const tab = declared.find((candidate) => candidate && candidate.id === id)
				if (!tab) {
					// eslint-disable-next-line no-console -- the console is the only channel a layout author can read the mismatch on
					console.warn(`[CnDetailPage] layout names tab "${id}", which the page does not declare; skipped`)
					continue
				}
				const label = entry && typeof entry === 'object' && entry.label ? entry.label : tab.label
				tabs.push({ ...tab, label })
			}
			return tabs
		},

		/**
		 * The body widgets: the layout's `widgets` when it carries them, else
		 * the manifest's.
		 *
		 * @return {Array<object>}
		 */
		effectiveWidgets() {
			const widgets = this.resolvedLayout?.widgets
			return Array.isArray(widgets) ? widgets.filter((widget) => widget && widget.id) : this.widgets
		},

		/**
		 * The body grid placements. With the layout's widgets each widget keeps
		 * its own `gridX`/`gridY`/`gridWidth`/`gridHeight`, else the manifest's
		 * placement for that widget id, else a full-width row below the others.
		 * Without them the manifest's `layout`.
		 *
		 * @return {Array<object>}
		 */
		effectiveLayout() {
			if (!Array.isArray(this.resolvedLayout?.widgets)) {
				return this.layout
			}
			const placed = Array.isArray(this.layout) ? this.layout : []
			let nextY = 0
			return this.effectiveWidgets.map((widget, index) => {
				const own = Number.isFinite(widget.gridWidth) ? widget : null
				const manifest = placed.find((item) => item && item.widgetId === widget.id)
				const from = own || manifest || {}
				const gridHeight = Number.isFinite(from.gridHeight) ? from.gridHeight : 4
				const gridY = Number.isFinite(from.gridY) ? from.gridY : nextY
				nextY = Math.max(nextY, gridY + gridHeight)
				return {
					id: manifest?.id ?? `layout-${index}`,
					widgetId: widget.id,
					gridX: Number.isFinite(from.gridX) ? from.gridX : 0,
					gridY,
					gridWidth: Number.isFinite(from.gridWidth) ? from.gridWidth : 12,
					gridHeight,
				}
			})
		},

		/**
		 * Grid mode follows the effective layout, so a layout that answers
		 * widgets draws them on the grid.
		 *
		 * @return {boolean}
		 */
		hasGridLayout() {
			return Array.isArray(this.effectiveLayout) && this.effectiveLayout.length > 0
		},

		/**
		 * The effective placements in reading order (WCAG 2.4.3).
		 *
		 * @return {Array<object>}
		 */
		sortedLayout() {
			return [...(this.effectiveLayout || [])].sort((a, b) => (a.gridY - b.gridY) || (a.gridX - b.gridX))
		},

		/**
		 * The header chips whose own `visibleWhen` holds for the record, read
		 * like a widget's (`@context.caseType.stepProgress`). An entry without
		 * one always shows.
		 *
		 * @spec openspec/specs/step-progress/spec.md#requirement-a-header-chip-can-show-the-step-progress
		 * @return {Array<string|object>}
		 */
		shownHeaderFields() {
			return (this.effectiveHeaderFields || []).filter((entry) => !entry || typeof entry !== 'object' || !entry.visibleWhen
				|| detailWidgetVisible({ visibleWhen: entry.visibleWhen }, this.widgetVisibilityData))
		},

		/**
		 * The page's widget definitions with each `titleWhen` resolved against
		 * the record, as the cards, the tab strip and the leaves read them.
		 *
		 * @return {object[]}
		 * @spec openspec/specs/widget-title-when/spec.md#requirement-a-widget-title-can-depend-on-the-record
		 */
		titledWidgets() {
			return withTitlesWhen(this.effectiveWidgets, this.titleData)
		},

		/**
		 * The body grid's widget definitions with each `titleWhen` resolved.
		 *
		 * @return {object[]}
		 * @spec openspec/specs/widget-title-when/spec.md#requirement-a-widget-title-can-depend-on-the-record
		 */
		titledBodyGridWidgets() {
			return withTitlesWhen(this.bodyGridWidgets, this.titleData)
		},

		/**
		 * What a `titleWhen` reads: the record with its `@context` rows, null
		 * while the record or those rows are on their way.
		 *
		 * @return {object|null}
		 */
		titleData() {
			return this.visibilityRowsPending ? null : this.widgetVisibilityData
		},

		/**
		 * The grid widgets whose `visibleWhen` needs a request (endpoint or
		 * source), with what they ask, as one key: a change re-asks them.
		 *
		 * @return {string}
		 * @spec openspec/specs/detail-widgets-visible-when/spec.md#requirement-a-detail-grid-widget-shows-only-while-its-visiblewhen-holds-for-the-record
		 */
		remoteWidgetConditionsKey() {
			if (!this.widgetVisibilityData || this.visibilityRowsPending) {
				return ''
			}
			const defs = [...(this.bodyGridWidgets || []), ...((this.activeView && this.activeView.widgets) || []), ...this.declaredSideWidgets]
			const remote = defs.filter((def) => def && def.visibleWhen && typeof def.visibleWhen === 'object'
				&& !isLocallyDecidableVisibleWhen(def.visibleWhen))
			if (remote.length === 0) {
				return ''
			}
			return JSON.stringify([String(this.objectId || ''), remote.map((def) => [def.id, def.visibleWhen])])
		},

		/**
		 * The `@self` block of the resolved object (interaction markers live here).
		 *
		 * @return {object}
		 */
		resolvedSelf() {
			const obj = this.resolvedObject
			return (obj && typeof obj === 'object' && obj['@self'] && typeof obj['@self'] === 'object') ? obj['@self'] : {}
		},

		/**
		 * Whether Mark as unread is offered: the object carries `@self.unread`.
		 *
		 * @return {boolean}
		 * @spec openspec/changes/archive/2026-12-05-record-unread-markers/tasks.md#task-2
		 */
		showMarkUnread() {
			return this.actionsMenu?.showMarkUnread !== false
				&& typeof this.resolvedSelf.unread === 'boolean'
				&& this.register !== '' && this.schema !== '' && this.objectId !== ''
		},

		/**
		 * Whether the header menu offers "Open sidebar": the board look, where the
		 * sidebar's own toggle is hidden, on a page whose sidebar is active and
		 * closed.
		 *
		 * @return {boolean}
		 */
		showOpenSidebar() {
			return this.actionsMenu?.showOpenSidebar !== false
				&& this.isBoard && this.hasExternalSidebar && this.sidebarActive && this.objectSidebarState.open !== true
		},

		/** @return {string} Label of the Open sidebar entry. */
		openSidebarLabel() {
			return t('nextcloud-vue', 'Open sidebar')
		},

		/** @return {string} Label of the Mark as unread entry. */
		markUnreadLabel() {
			return t('nextcloud-vue', 'Mark as unread')
		},

		/**
		 * True once the object has rendered unread: loaded, not missing, and
		 * carrying `@self.unread: true`. Sending `PUT .../read-state` hangs on this.
		 *
		 * @return {boolean}
		 * @spec openspec/changes/archive/2026-12-05-record-unread-markers/tasks.md#task-2
		 */
		readStateDue() {
			return this.markRead !== false
				&& !this.objectFetchPending
				&& !this.objectNotFound
				&& this.resolvedSelf.unread === true
				&& this.register !== '' && this.schema !== '' && this.objectId !== ''
		},

		/**
		 * Whether the Follow toggle renders: the object carries `@self.watching` and the page did not turn it off.
		 *
		 * @return {boolean}
		 * @spec openspec/changes/archive/2026-12-05-record-favourite-and-follow/tasks.md#task-3
		 */
		showFollowToggle() {
			return this.follow !== false
				&& typeof this.resolvedSelf.watching === 'boolean'
				&& this.register !== '' && this.schema !== '' && this.objectId !== ''
		},

		/**
		 * Who else has the record open now, in words, for the follow row:
		 * one name, or the first name and how many more. Empty without
		 * `followRow.presence` or while nobody else is there.
		 *
		 * @return {string}
		 * @spec openspec/specs/board-follow-row/spec.md#requirement-the-follow-row-can-say-who-else-is-looking
		 */
		presenceSentence() {
			const others = this.followRow?.presence === true && Array.isArray(this.presentOthers) ? this.presentOthers : []
			if (others.length === 0) {
				return ''
			}
			const first = String(others[0]?.user || '')
			const name = userDisplayName(first) || first
			if (others.length === 1) {
				return t('nextcloud-vue', '{name} is also looking at this record now', { name })
			}
			return n('nextcloud-vue', '{name} and %n other are also looking at this record now', '{name} and %n others are also looking at this record now', others.length - 1, { name })
		},

		/**
		 * The props of the Follow control, wherever the header draws it.
		 *
		 * @return {object} The CnFollowToggle props.
		 * @spec openspec/specs/board-follow-row/spec.md#requirement-the-board-follow-control-sits-under-the-breadcrumb
		 */
		followToggleProps() {
			const self = this.resolvedSelf
			return {
				register: this.register,
				schema: this.schema,
				objectId: String(this.objectId),
				watching: self.watching === true,
				notify: typeof self.watchNotify === 'boolean' ? self.watchNotify : null,
				watcherCount: typeof self.watcherCount === 'number' && this.followRow?.count !== false ? self.watcherCount : null,
				canManage: !!(self.can && self.can.manage === true),
				notifies: this.followNotifies,
			}
		},

		/**
		 * The `_extend[]` values of the object read: the page's own, plus
		 * `@self.can` while the Follow toggle can render (OpenRegister returns
		 * the rights only on request, and the picker needs `manage`).
		 *
		 * @return {string[]}
		 * @spec openspec/changes/archive/2026-12-05-record-favourite-and-follow/tasks.md#task-3
		 */
		readExtend() {
			const out = [...this.extend]
			if ((this.follow !== false || this.permissions === true) && !out.includes('@self.can')) {
				out.push('@self.can')
			}
			return out
		},

		/**
		 * The record's rights (`@self.can`) on a page that asks for them, else null.
		 *
		 * @return {object|null}
		 * @spec openspec/specs/detail-page-record-rights/spec.md#requirement-a-detail-page-can-read-the-records-rights
		 */
		recordCan() {
			const can = this.resolvedSelf.can
			return this.permissions === true && can && typeof can === 'object' && !Array.isArray(can) ? can : null
		},

		/**
		 * Whether the record refuses this reader's updates (`can.update === false`),
		 * or the page's `readOnlyWhen` holds for it.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/detail-page-record-rights/spec.md#requirement-edit-controls-follow-the-records-update-right
		 */
		recordUpdateDenied() {
			return Boolean(this.recordCan && this.recordCan.update === false) || this.readOnlyByCondition
		},

		/**
		 * Whether the page's `readOnlyWhen` holds for the record (and its
		 * `visibilityContext` records). False without the option, and while
		 * the record or those records are still on their way.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-detail-page-can-make-a-record-read-only-by-a-condition
		 */
		readOnlyByCondition() {
			const when = this.readOnlyWhen
			if (!when || typeof when !== 'object' || !this.widgetVisibilityData || this.visibilityRowsPending) {
				return false
			}
			return detailWidgetVisible({ visibleWhen: when }, this.widgetVisibilityData)
		},

		/**
		 * The resolved record's human display name: the `titleField` value
		 * when the page names one and it is filled, else the same fallback
		 * chain the relation resolver uses: `@self.name` → `name` / `title` /
		 * `displayName` → `firstName lastName`. Empty string while the object is still loading or when no
		 * name-like field exists (a raw id is never used as a name — ADR-062).
		 *
		 * @return {string}
		 */
		objectDisplayName() {
			const obj = this.resolvedObject
			if (!obj || typeof obj !== 'object') {
				return ''
			}
			if (this.titleTemplate) {
				const filled = fillTemplate(this.cnTranslate(this.titleTemplate), obj)
				if (filled !== '') {
					return filled
				}
			}
			if (this.titleField) {
				const named = stageOf(obj, this.titleField)
				if (named !== '') {
					return named
				}
			}
			const self = obj['@self'] || {}
			const id = this.objectId !== null && this.objectId !== undefined ? String(this.objectId) : ''
			const candidates = [self.name, self.title, obj.name, obj.title, obj.displayName]
			for (const c of candidates) {
				if (c !== null && c !== undefined && c !== '' && String(c) !== id) {
					return String(c)
				}
			}
			const composed = ((obj.firstName || '') + ' ' + (obj.lastName || '')).trim()
			return composed || ''
		},

		/**
		 * The header `<h2>` text. Prefers the resolved record's display name
		 * so the header names the record ("ACME Corp") rather than its type
		 * ("Case"); falls back to the `title` prop (the type/label) while the
		 * object is loading or has no name field.
		 *
		 * @return {string}
		 */
		displayTitle() {
			return this.objectDisplayName || this.resolvedTitle
		},

		/**
		 * The declared crumbs: `config.breadcrumb` as one crumb or a list,
		 * without the crumbs that have no label, and without a crumb whose
		 * `visibleWhen` does not hold for the record (a contact moment's
		 * "Contactmomenten" where a request's "Vragen en meldingen" stands).
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-record-page-breadcrumb-can-name-more-than-one-level
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-crumb-can-show-for-one-kind-of-record
		 * @return {Array<object>}
		 */
		declaredCrumbs() {
			const list = Array.isArray(this.breadcrumb) ? this.breadcrumb : (this.breadcrumb ? [this.breadcrumb] : [])
			return list.filter((crumb) => crumb && ((typeof crumb.label === 'string' && crumb.label !== '') || (typeof crumb.parent === 'string' && crumb.parent !== ''))
				&& (!crumb.visibleWhen || detailWidgetVisible({ visibleWhen: crumb.visibleWhen }, this.widgetVisibilityData)))
		},

		/**
		 * The breadcrumb trail: the declared crumbs (each a router target from
		 * `route` + `params`, or an `href`), then the record's display name
		 * as the current crumb. Empty without a declared crumb. A crumb
		 * carries `icon` only when the manifest declares one. A crumb with
		 * `parent` is the record's parent (see `parentCrumb`) and drops out
		 * when the record has none.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-detail-page-drops-its-eyebrow-and-shows-a-breadcrumb
		 * @spec openspec/specs/zuiddrecht-pixel-gaps-2/spec.md#requirement-a-declared-breadcrumb-label-shows-as-text
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-record-page-breadcrumb-can-name-more-than-one-level
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-sub-record-trail-can-show-its-parent-record
		 * @return {Array<{label: string, to?: object, href?: string, icon?: string}>}
		 */
		breadcrumbCrumbs() {
			if (this.declaredCrumbs.length === 0) {
				return []
			}
			const crumbs = this.declaredCrumbs.map((crumb) => {
				if (typeof crumb.parent === 'string' && crumb.parent !== '') {
					return parentCrumb(crumb, this.visibilityRefs, this.visibilityRows, this.effectiveTranslate)
				}
				const entry = { label: this.effectiveTranslate(crumb.label) }
				if (typeof crumb.icon === 'string' && crumb.icon !== '') {
					entry.icon = crumb.icon
				}
				if (crumb.route) {
					entry.to = { name: crumb.route, ...(crumb.params ? { params: crumb.params } : {}), ...(crumb.query ? { query: crumb.query } : {}) }
				} else if (crumb.href) {
					entry.href = crumb.href
				}
				return entry
			}).filter((crumb) => crumb !== null)
			if (crumbs.length === 0) {
				return []
			}
			return [...crumbs, { label: this.breadcrumbCurrentLabel }]
		},

		/**
		 * The current crumb: the record's `breadcrumb.currentField` value
		 * (the case number on a case page) when declared and filled, else the
		 * display name.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps-3/spec.md#requirement-a-breadcrumb-can-name-the-record-by-a-field-and-use-a-text-separator
		 * @return {string}
		 */
		breadcrumbCurrentLabel() {
			const field = this.breadcrumbOption('currentField')
			if (field !== '') {
				const value = stageOf(this.resolvedObject, field)
				if (value !== '') {
					return value
				}
			}
			return this.displayTitle
		},

		/**
		 * The text drawn between the crumbs (`breadcrumb.separator`), or ''
		 * for the chevron.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps-3/spec.md#requirement-a-breadcrumb-can-name-the-record-by-a-field-and-use-a-text-separator
		 * @return {string}
		 */
		breadcrumbSeparator() {
			return this.breadcrumbOption('separator')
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
		 * The `title` prop (the manifest-authored type label) run through the
		 * host translate function. Used for the header fallback and the type
		 * eyebrow; the record's own display name is data and stays untouched.
		 *
		 * @return {string}
		 */
		resolvedTitle() {
			return this.title ? this.effectiveTranslate(this.title) : this.title
		},

		/**
		 * The page description run through the host translate function.
		 *
		 * @return {string}
		 */
		resolvedDescription() {
			return this.description ? this.effectiveTranslate(this.description) : this.description
		},

		/**
		 * The statistics section heading run through the host translate function.
		 *
		 * @return {string}
		 */
		resolvedStatsTitle() {
			return this.statsTitle ? this.effectiveTranslate(this.statsTitle) : this.statsTitle
		},

		/**
		 * The small type-label eyebrow shown above the record name. Only
		 * rendered once a record name is resolved AND it differs from the
		 * `title` prop, so the type context ("Case", "Publication") is kept
		 * without shadowing the record name. Empty while loading (the type
		 * label is then the `<h2>` itself).
		 *
		 * @return {string}
		 */
		typeEyebrow() {
			const name = this.objectDisplayName
			if (!name || !this.title || name === this.title) {
				return ''
			}
			return this.resolvedTitle
		},

		/**
		 * The fetched JSON Schema for the schema-driven mode. Read from
		 * the store's `schemas[type]` cache populated by `fetchSchema`.
		 * Required to render `CnObjectDataWidget` (which takes a schema
		 * Object, not a slug).
		 *
		 * @return {object|null}
		 */
		currentSchema() {
			const store = this.effectiveObjectStore
			if (!store) {
				return null
			}
			const type = this.resolvedObjectType
			if (!type) {
				return null
			}
			return store.schemas?.[type] ?? null
		},

		/**
		 * True when consumer-supplied default slot content IS present.
		 * Treats comment placeholders and whitespace-only text vnodes as
		 * no content so a stray newline in the template doesn't
		 * accidentally suppress the auto-body.
		 *
		 * `$slots.default` is a FUNCTION in Vue 3 — it has to be called to
		 * get the vnodes. Reading `.length` off it yields the function's
		 * arity (always 0 for a compiled slot), which made this read
		 * `false` unconditionally and let the auto-body render on top of
		 * whatever the consumer had put in the slot.
		 */
		hasDefaultSlotContent() {
			return slotRenders(this.$slots.default)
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
		 * True when the auto-body (CnObjectDataWidget + CnObjectMetadataWidget)
		 * should render. Conditions: schema-driven mount, the object has
		 * loaded, no consumer slot wins, and the grid-layout mode is not
		 * active (grid mode owns the body when present).
		 */
		shouldRenderAutoBody() {
			return this.hasSchemaDrivenFetch
				&& this.currentObject
				&& !this.hasDefaultSlotContent
				&& !this.hasBodySlot
				&& !this.hasGridLayout
				&& !this.hasViews
		},

		/**
		 * The object context handed to integration widgets.
		 *
		 * An explicit `integrationContext` prop wins; otherwise it is derived the
		 * way it always was, falling back through the resolved sidebar config and
		 * `sidebarProps` before the page's own register/schema. That fallback
		 * chain is why this is computed HERE and passed down rather than derived
		 * inside CnDetailWidgetHost: `resolvedSidebar` and `sidebarProps` are page
		 * state the host has no view of, and deriving from `register`/`schema`
		 * alone hands the widget two empty strings.
		 *
		 * @return {object} `{ register, schema, objectId }`.
		 */
		effectiveIntegrationContext() {
			if (this.integrationContext) {
				return this.integrationContext
			}
			const resolved = this.resolvedSidebar || {}
			return {
				register: resolved.register || this.sidebarProps?.register || this.register || '',
				schema: resolved.schema || this.schema || this.resolvedObjectType || this.sidebarProps?.schema || '',
				objectId: this.objectId ? String(this.objectId) : '',
			}
		},

		/**
		 * Effective layout array driving the body grid. An explicit `layout` prop
		 * (manifest grid page) wins; otherwise the materialized default auto-body
		 * (Data + Related) is used when the schema-driven object has loaded.
		 *
		 * @return {Array} Layout items for CnDashboardGrid.
		 */
		bodyGridLayout() {
			// Depend on the (always-reactive) edit flag so this re-evaluates
			// when in-app edit mode flips: the manifest arrays are raw until
			// useManifestEditor.enter() observes them in place, so a cache
			// built pre-edit would stay frozen for in-place pushes (Add widget
			// on a detail page / grid ejection). See CnDashboardPage.hasWidgets.
			// eslint-disable-next-line @typescript-eslint/no-unused-expressions -- reading the flag IS the effect: the read registers the reactive dependency, and there is nothing to assign it to
			this.editingBody
			if (this.hasBodySlot) {
				return []
			}
			if (this.hasGridLayout) {
				return this.closeDroppedRows(this.effectiveLayout)
			}
			if (this.shouldRenderAutoBody) {
				return this.closeDroppedRows(this.autoBodyLayout || [])
			}
			return []
		},

		/**
		 * Effective widget-definition array paired with `bodyGridLayout`. Used by
		 * the overridden `findWidget` so both the prop-driven and the default
		 * auto-body grids resolve their widget defs from one place.
		 *
		 * @return {Array} Widget definitions.
		 */
		bodyGridWidgets() {
			if (this.hasGridLayout) {
				return this.pickTabs(this.effectiveWidgets)
			}
			if (this.shouldRenderAutoBody) {
				return this.autoBodyWidgets || []
			}
			return []
		},

		/**
		 * The tab ids `tabsFrom` reads off this record, or null when it reads
		 * no non-empty list (or the body is being edited).
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-record-can-pick-its-tabs-and-their-order
		 * @return {Array<string>|null}
		 */
		pickedTabIds() {
			if (!this.tabsFrom || this.editingBody || !this.widgetVisibilityData) {
				return null
			}
			const ids = readVisibleWhenPath(this.widgetVisibilityData, this.tabsFrom)
			return Array.isArray(ids) && ids.length > 0 ? ids.map((id) => String(id && typeof id === 'object' ? (id.id ?? '') : id)) : null
		},

		/**
		 * The labels `tabsFrom` gives its tabs: an entry `{ id, label }` names
		 * that tab its own way for this record (a string, or a language map in
		 * the user's language). Plain id entries keep the tab's own label.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-record-can-name-the-tabs-it-picks
		 * @return {{[id: string]: string}} The labels by tab id.
		 */
		pickedTabLabels() {
			if (!this.pickedTabIds) {
				return {}
			}
			const labels = {}
			for (const entry of readVisibleWhenPath(this.widgetVisibilityData, this.tabsFrom)) {
				const label = entry && typeof entry === 'object' ? languageMapText(entry.label) : ''
				if (label !== '') {
					labels[String(entry.id ?? '')] = label
				}
			}
			return labels
		},

		/**
		 * Whether the body renders as an adjustable widget grid (vs. the
		 * hand-authored default slot). True for explicit grid pages and for the
		 * schema-driven default Data + Related body.
		 *
		 * @return {boolean}
		 */
		hasBodyGrid() {
			return this.bodyGridLayout.length > 0
		},

		/**
		 * The chosen view's layout as the grid draws it: items that draw
		 * nothing leave and their rows close, as for the body grid.
		 *
		 * @return {Array<object>}
		 * @spec openspec/specs/view-switch-containers/spec.md#requirement-a-view-with-nothing-to-draw-says-so
		 */
		viewDisplayLayout() {
			// eslint-disable-next-line @typescript-eslint/no-unused-expressions -- reading the flag IS the effect, as in bodyGridLayout
			this.editingBody
			return this.activeView ? this.closeDroppedRows(this.activeViewLayout) : []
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
		 * The grids the body draws: the body grid when it has items, then the
		 * chosen view's grid in the region the view switch controls (left out
		 * when the view is empty; the empty state takes the region then).
		 *
		 * @return {Array<{key: string, view: boolean, layout: Array<object>, editable: boolean, attrs: object}>}
		 * @spec openspec/specs/view-switch-containers/spec.md#requirement-a-page-declares-views-that-each-hold-a-widget-grid
		 */
		bodyGridSections() {
			const sections = this.hasBodyGrid ? [{ key: 'body', view: false, layout: this.bodyGridLayout, editable: this.editingBody, attrs: {} }] : []
			if (this.hasViews && !this.viewIsEmpty) {
				sections.push({
					key: `view-${this.activeViewId}`,
					view: true,
					layout: this.viewDisplayLayout,
					// The user arranges the view while Arrange view is on.
					editable: this.editingBody || this.arrangingView,
					attrs: {
						id: this.viewRegionId,
						role: 'region',
						'aria-label': this.activeView.label,
						'data-testid': 'cn-detail-page-view-region',
					},
				})
			}
			return sections
		},

		/**
		 * Whether the sidebar is rendered externally (via objectSidebarState inject)
		 * rather than inline. When external, CnDetailPage only manages state —
		 * the parent App renders the actual NcAppSidebar.
		 */
		hasExternalSidebar() {
			return !!this.objectSidebarState
		},

		/**
		 * Normalised sidebar config object regardless of input shape.
		 *
		 *   - Boolean `true`  → `{ show: true, enabled: true }`
		 *   - Boolean `false` → `{ show: false, enabled: false }`
		 *   - Object          → fields passed through; `show` and
		 *     `enabled` default to `true` when omitted.
		 *
		 * Centralising the normalisation here keeps `syncSidebarState`
		 * and the deprecation/conflict-warning logic single-sourced.
		 */
		resolvedSidebar() {
			const cfg = this.sidebar
			// A non-empty manifest `sidebarTabs` prop is itself an opt-in:
			// a `type:"detail"` page that declares tabs clearly wants the
			// sidebar. The `sidebar` prop defaults to Boolean `false`, and
			// CnPageRenderer only forwards a `sidebar` config when the
			// manifest page sets one — so a page that declares ONLY
			// `config.sidebarTabs` (procest CaseDetail) would otherwise fall
			// into the Boolean-`false` branch below and never publish its
			// strip. When tabs are present we treat the sidebar as enabled
			// (the explicit Object form below still overrides show/enabled).
			const hasTabs = Array.isArray(this.sidebarTabs) && this.sidebarTabs.length > 0
			if (typeof cfg === 'boolean') {
				if (cfg) {
					return { show: true, enabled: true }
				}
				return hasTabs ? { show: true, enabled: true } : { show: false, enabled: false }
			}
			if (cfg && typeof cfg === 'object') {
				return {
					show: cfg.show !== false,
					enabled: cfg.enabled !== false,
					...cfg,
				}
			}
			return hasTabs ? { show: true, enabled: true } : { show: false, enabled: false }
		},

		/**
		 * True when the sidebar should be wired into the external
		 * `objectSidebarState` channel. Both `show` and `enabled`
		 * must be non-`false` (defaults are `true`); either can
		 * suppress the sidebar declaratively.
		 */
		sidebarActive() {
			const r = this.resolvedSidebar
			// An explicit `show: false` always suppresses the sidebar. Otherwise a
			// non-empty `sidebarTabs` opt-in activates it even past the prop's
			// default `{ enabled: false }` — the procest CaseDetail manifest
			// pattern, where a page declares only `config.sidebarTabs`.
			if (r.show === false) {
				return false
			}
			if (r.enabled === false) {
				return Array.isArray(this.sidebarTabs) && this.sidebarTabs.length > 0
			}
			return true
		},

		hasStats() {
			return this.statsColumns.length > 0 && (this.statsRows.length > 0 || !!this.$slots['stats-rows'])
		},

		/** Whether any declarative in-body sections are configured. */
		hasBodyWidgets() {
			return Array.isArray(this.bodyWidgets) && this.bodyWidgets.length > 0
		},

		/**
		 * Sections that land at the END placement: those with no `placement`
		 * (the default) or an explicit `placement: "end"`. The three named
		 * placement mounts (before-body / after-data / after-related) filter by
		 * exact value; this catches the rest so nothing is silently dropped.
		 *
		 * @return {Array}
		 */
		endPlacementSections() {
			if (!this.hasBodyWidgets) {
				return []
			}
			const named = ['before-body', 'after-data', 'after-related']
			return this.bodyWidgets.filter((s) => !s || !s.placement || !named.includes(s.placement))
		},

		/**
		 * Page/object context forwarded to CnBodySections for token resolution
		 * (`@objectId` / `@object.<field>` / `@workspace.<key>`) AND provided on
		 * `cnSectionContext` for host section components that inject. Mirrors the
		 * `cnObjectContext` ref the abstract list/stat widgets already read.
		 * `setObject(object)` shows an object a section saved without a re-fetch.
		 *
		 * @return {{objectId: (string|null), object: (object|null), register: string, schema: string, setObject: function(object): void}}
		 */
		sectionContext() {
			const resolved = this.resolvedSidebar || {}
			return {
				objectId: (this.objectId !== undefined && this.objectId !== null) ? String(this.objectId) : null,
				object: this.resolvedObject || null,
				register: resolved.register || this.register || this.sidebarProps?.register || '',
				schema: resolved.schema || this.schema || this.resolvedObjectType || this.sidebarProps?.schema || '',
				config: this.cnAppConfigRef,
				setObject: (object) => this.setCurrentObject(object),
			}
		},
	},

	watch: {
		/**
		 * A second link to the same record names another section: follow it
		 * without reloading the page.
		 */
		'$route.query.section': function() {
			this.openOnRouteSection()
		},

		/**
		 * Name the record in the tab title once it has loaded (WCAG 2.4.2).
		 *
		 * @spec openspec/specs/page-titles/spec.md#requirement-a-detail-page-names-its-record-req-pgt-002
		 */
		objectDisplayName: {
			immediate: true,
			handler(name) {
				this.cnDocumentTitle?.setRecord?.(name)
			},
		},

		// A body `tabs` widget took the address over: the sidebar lets go of it.
		bodyTabsOwnAddress() {
			this.syncSidebarState()
		},

		/**
		 * Switch the board-look rules on before the first render in the board look.
		 *
		 * @spec openspec/specs/library-stylesheet/spec.md#requirement-the-board-look-rules-are-active-only-where-the-board-look-is-used
		 */
		isBoard: {
			immediate: true,
			handler(value) {
				if (value === true) {
					enableBoardLookStyle()
				}
			},
		},

		objectActionsKey: {
			immediate: true,
			handler() {
				this.loadObjectActions()
			},
		},

		headerMetaCountKey: {
			immediate: true,
			handler() {
				this.loadHeaderMetaCounts()
			},
		},

		lastChangeKey: {
			immediate: true,
			handler() {
				this.loadLastChange()
			},
		},

		// The records a condition names are read again for another record.
		visibilityRefsKey: {
			immediate: true,
			handler() {
				this.refreshVisibilityRows()
			},
		},

		// Header actions gate on `@context.<name>` through the object context.
		visibilityRows() {
			this.syncObjectContext()
		},

		visibilityRowsPending() {
			this.syncObjectContext()
		},

		// Endpoint and source conditions on grid widgets are asked once per record.
		remoteWidgetConditionsKey: {
			immediate: true,
			handler() {
				this.refreshWidgetConditions()
			},
		},

		// A pill with `resolve` looks its record up again for another value.
		pillResolveKey: {
			immediate: true,
			handler() {
				this.refreshPillRefLabels()
			},
		},

		// The header's count pills count again for another record or other lists.
		pillCountKey: {
			immediate: true,
			handler() {
				this.refreshPillCounts()
			},
		},

		// The header's endpoint pills read again for another record or request.
		pillEndpointKey: {
			immediate: true,
			handler() {
				this.refreshPillEndpoints()
			},
		},

		// The "what now" stage's source reads again for another record, stage or save.
		nextStepSourceKey: {
			immediate: true,
			handler() {
				this.refreshNextStepSource()
			},
		},

		// Opening a record marks it read, once, after its data has rendered.
		readStateDue: {
			immediate: true,
			handler(due) {
				if (due) {
					this.sendReadState()
				}
			},
		},

		// A load just settled (true → false) — remember it so later loads
		// refresh in place (full-page spinner only on the first load). Not
		// `immediate`: `loading` starts false before the first fetch begins,
		// so reacting to that initial false would suppress the first spinner.
		loading(val) {
			if (!val) {
				this.hasLoadedOnce = true
				// Refresh settled — re-assert the sidebar state that
				// syncSidebarState skipped while loading was in flight.
				this.syncSidebarState()
			}
		},

		awaitingObject() {
			this.syncSidebarState()
		},

		objectNotFound() {
			this.syncSidebarState()
		},

		/**
		 * The device's copy of the record arrived: the page is not a not-found page.
		 *
		 * @param {object|null} record The take-along record.
		 * @return {void}
		 */
		takeAlongRecord(record) {
			if (record) {
				this.objectNotFound = false
			}
		},

		contentWithheld() {
			this.syncSidebarState()
		},

		/** Another record asks its own purpose: the dialog opens again for it. */
		accessPurposeKey() {
			this.accessPurposeAsking = true
			this.accessPurposeError = ''
		},

		/** Once the page knows the record asks a purpose, the app is asked first whether it must (`checkUrl`). */
		accessPurposeRequired: {
			handler(required) {
				if (required && this.contentWithheld) {
					this.checkAccessPurpose()
				}
			},

			immediate: true,
		},

		// Deep, like `sidebarTabs` / `sidebarProps` below: the manifest editors
		// mutate `page.config.sidebar` IN PLACE, so the reference CnPageRenderer
		// forwards never changes. A shallow watcher missed every such edit —
		// switching the sidebar off in CnEditSidebarModal did nothing until the
		// page was reloaded. assignSidebarState() only writes keys that actually
		// changed, so the extra calls cost a comparison.
		sidebar: {
			immediate: true,
			deep: true,
			handler() {
				this.syncSidebarState()
			},
		},

		// Keep the provided object context current so detail-page abstract
		// widgets (CnObjectListWidget / CnStatWidget) can resolve `@objectId` /
		// `@object.<field>` tokens against the live object.
		currentObject: {
			immediate: true,
			handler() {
				this.syncObjectContext()
				// Re-publish the object into objectSidebarState so the
				// hoisted sidebar's data/metadata tab widgets stay current.
				this.syncSidebarState()
			},
		},

		// Re-publish once the schema Object resolves (fetched async), so the
		// hoisted sidebar's `data` tab widget gets its `schema` prop.
		currentSchema(schema) {
			this.syncSidebarState()
			reportBindingProblems(schema, { register: this.register, includeFields: this.includeFields })

			// Put the Data widget back if the body materialized before the
			// schema arrived. See materializeAutoBody(): fetchObject and
			// fetchSchema race, `shouldRenderAutoBody` gates on the OBJECT
			// only, and the body materializes once — so losing that race meant
			// the page rendered its title and Related panel with every scalar
			// field permanently missing (shillinq#1073).
			//
			// Guarded by `dataWidgetDeferred` rather than by "is the data
			// widget absent", so a body the user has edited is never rewritten
			// underneath them. The flag is cleared by the re-materialize, so
			// this runs at most once per materialized body.
			if (schema && this.dataWidgetDeferred) {
				this.materializeAutoBody()
			}
		},

		// Materialize the default body grid (Data + Related) the first time the
		// schema-driven object resolves so the detail body is an adjustable grid.
		shouldRenderAutoBody: {
			immediate: true,
			handler(active) {
				if (active && !this.autoBodyLayout) {
					this.materializeAutoBody()
				}
			},
		},

		// A different schema means a fresh default grid — drop the materialized
		// one so it rebuilds for the new object type.
		resolvedObjectType() {
			this.autoBodyLayout = null
			this.autoBodyWidgets = null
			// Cleared with the body it described. materializeAutoBody() sets it
			// afresh, so this only avoids carrying a stale "deferred" across a
			// type change.
			this.dataWidgetDeferred = false
		},

		title() {
			this.syncSidebarState()
		},

		subtitle() {
			this.syncSidebarState()
		},

		objectType() {
			this.syncSidebarState()
		},

		// Schema-driven props feed both the sidebar state (via
		// resolvedObjectType) and the auto-fetch path. Re-sync + re-fetch
		// whenever any of the three move so the page stays consistent if
		// a parent component swaps the active object.
		register() {
			this.syncSidebarState()
			this.pushAiContext()
			this.fetchObjectIfNeeded()
		},

		schema() {
			this.syncSidebarState()
			this.pushAiContext()
			this.fetchObjectIfNeeded()
		},

		objectId() {
			this.syncSidebarState()
			this.pushAiContext()
			this.fetchObjectIfNeeded()
			this.syncObjectContext()
		},

		sidebarTabs: {
			deep: true,
			handler() {
				this.syncSidebarState()
			},
		},

		/**
		 * Read the layout leaf once the record has loaded and again when the
		 * record changes (runtime-detail-layout D1).
		 *
		 * @spec openspec/specs/detail-page-layout-provider/spec.md#requirement-a-detail-page-asks-its-layout-leaf-and-merges-the-answer
		 */
		layoutLeafReadKey: {
			immediate: true,
			handler(key) {
				this.readLayoutLeaf(key)
			},
		},

		resolvedLayout() {
			this.syncSidebarState()
		},

		sidebarProps: {
			deep: true,
			handler() {
				this.syncSidebarState()
			},
		},
	},

	created() {
		this.pushAiContext()
		// Seeded before the first render, so a widget's first request already
		// carries the page filter's value.
		this.initPageFilters()
		this.loadPageFilterOptions()
	},

	mounted() {
		// Kick the schema-driven fetch once the component has mounted —
		// `effectiveObjectStore` relies on a live Pinia context, which
		// is guaranteed by mounted() but not by created().
		this.fetchObjectIfNeeded()
		this.scheduleCellOverflowAudit()
		this.openOnRouteSection()

		// `cn:page:refresh` is the channel a successful write announces itself
		// on — the manifest `refresh` and `api-call` actions bump it, and so do
		// app dialogs after a save. Until now nothing on a schema-driven detail
		// page listened: `useEndpointSource` and CnChartWidget answered it, but
		// every widget reading the page's OBJECT (`type: "data"` above all)
		// reads the copy this component fetched once, so a page kept showing
		// values the backend had already changed. Measured on a dossiq draft:
		// publish returned `{"published":true,"version":1}`, a re-read showed
		// `isDraft: false`, and the page still said draft.
		//
		// The subscription lives HERE rather than in each widget on purpose.
		// One page carries several object-bound widgets; if each answered the
		// channel itself, one write would become one read per widget. This
		// component owns the object, so one write is one read however many
		// widgets are bound to it.
		this._onPageRefresh = (payload) => this.onPageRefreshBus(payload)
		subscribe(PAGE_REFRESH_CHANNEL, this._onPageRefresh)
		// A macro run that says where to go next (macro-flows-with-next-item).
		this._onActionNext = (payload) => this.onActionNext(payload)
		subscribe(OBJECT_ACTION_NEXT_CHANNEL, this._onActionNext)
	},

	updated() {
		this.scheduleCellOverflowAudit()
	},

	beforeUnmount() {
		this.cancelSectionLook()
		// The record leaves the tab title with its page (REQ-PGT-002).
		this.cnDocumentTitle?.setRecord?.('')
		if (this._onPageRefresh) {
			unsubscribe(PAGE_REFRESH_CHANNEL, this._onPageRefresh)
			this._onPageRefresh = null
		}
		if (this._onActionNext) {
			unsubscribe(OBJECT_ACTION_NEXT_CHANNEL, this._onActionNext)
			this._onActionNext = null
		}
		if (this.hasExternalSidebar) {
			this.objectSidebarState.active = false
			// Clear manifest-driven tabs so the next mount starts fresh
			// rather than inheriting the previous page's tab strip.
			this.objectSidebarState.tabs = undefined
			this.objectSidebarState.layout = undefined
		}
		// Reset AI context fields so stale detail context doesn't leak
		if (this.cnAiContext) {
			this.cnAiContext.pageKind = 'custom'
			this.cnAiContext.objectUuid = undefined
			this.cnAiContext.registerSlug = undefined
			this.cnAiContext.schemaSlug = undefined
		}
	},

	methods: {
		/**
		 * Scroll to the widget the route's `?section=<widget id>` names, once it
		 * has rendered. A notification link uses it to open the page on the
		 * part it is about, such as a publication's Tables.
		 *
		 * @return {Promise<boolean>|undefined} Whether the widget was found.
		 */
		openOnRouteSection() {
			const section = routeSection(this.$route)
			if (section === '') {
				return undefined
			}
			this.cancelSectionLook()
			const look = scrollToSection(() => sectionElement(this.$el, section, this.effectiveLayout), { tries: 40 })
			this._sectionLook = look
			return look
		},

		/**
		 * Stop the look for a section widget, so no timer outlives it.
		 *
		 * @return {void}
		 */
		cancelSectionLook() {
			if (this._sectionLook) {
				this._sectionLook.cancel()
				this._sectionLook = null
			}
		},

		/**
		 * Read the layout leaf for the record `key` names and keep the first
		 * answered layout. No key, a failing read or no item leaves the manifest
		 * config in charge and shows nothing (runtime-detail-layout D4). Hands
		 * the layout on through `layout-resolved` and the sidebar state (D3).
		 *
		 * @param {string} key The read key from `layoutLeafReadKey`.
		 * @return {Promise<void>}
		 */
		async readLayoutLeaf(key) {
			this._layoutReadKey = key
			if (!key) {
				this.resolvedLayout = null
				return
			}
			let layout = null
			try {
				const url = `${this.layoutApiBase}/objects/${this.register}/${this.schema}/${encodeURIComponent(String(this.objectId))}/integrations/${encodeURIComponent(this.layoutLeaf)}`
				const response = await fetch(prefixUrl(url), { headers: buildHeaders() })
				if (response.ok) {
					const body = await response.json()
					const first = Array.isArray(body?.items) ? body.items[0] : null
					layout = first && typeof first === 'object' ? first : null
				}
			} catch {
				layout = null
			}
			// A newer record or leaf asked meanwhile: that read decides.
			if (this._layoutReadKey !== key) {
				return
			}
			this.resolvedLayout = layout
			if (this.objectSidebarState) {
				this.objectSidebarState.layout = layout || undefined
			}
			if (layout) {
				/**
				 * @event layout-resolved Emitted when the layout leaf answered a layout for the record. Carries the whole answer, so the host's task list and upload dialog read `taskList` and `uploadFields` without a second request.
				 * @type {{header?: {fields: Array}, tabs?: Array<{id: string, label?: string}>, widgets?: Array<object>, taskList?: object, uploadFields?: Array}}
				 */
				this.$emit('layout-resolved', layout)
			}
		},

		/**
		 * A `tabs` widget hands the header its strip (`tabsInHeader`), or takes
		 * it back with null. The first widget to publish owns the strip; the
		 * others keep their own.
		 *
		 * @param {object} owner The publishing widget.
		 * @param {object|null} strip `{ ariaLabel, tabs, activeIndex, choose }`, or null.
		 * @return {boolean} Whether the header draws this widget's strip.
		 * @spec openspec/changes/detail-tabs-in-header/specs/detail-page/spec.md#requirement-a-detail-page-can-draw-its-tab-strip-in-the-header
		 */
		onHeaderTabsPublish(owner, strip) {
			if (this.headerTabs !== null && this.headerTabs.owner !== owner) {
				return false
			}
			this.headerTabs = strip ? markRaw({ ...strip, owner }) : null
			return strip !== null
		},

		/**
		 * A More entry's text: the tab's name, its count in brackets.
		 *
		 * @param {object} tab The header strip's tab.
		 * @return {string} The text.
		 */
		headerMoreTabLabel(tab) {
			const hasCount = tab.count !== null && tab.count !== undefined && tab.count !== ''
			return hasCount ? `${tab.label} (${tab.count})` : tab.label
		},

		/**
		 * Open the header strip's tab in its `tabs` widget.
		 *
		 * @param {number} index The tab's index.
		 * @return {void}
		 */
		chooseHeaderTab(index) {
			if (this.headerTabs && typeof this.headerTabs.choose === 'function') {
				this.headerTabs.choose(index)
			}
		},

		/**
		 * Arrow keys, Home and End move between the header strip's tabs and
		 * open the one they land on, as the widget's own strip does.
		 *
		 * @param {KeyboardEvent} event The key event.
		 * @return {void}
		 */
		onHeaderTabsKeydown(event) {
			const enabled = this.headerStripTabs.filter(({ tab }) => !tab.disabled).map(({ index }) => index)
			if (enabled.length === 0) {
				return
			}
			const at = enabled.indexOf(this.headerTabs.activeIndex)
			const moves = {
				ArrowRight: () => enabled[(at + 1) % enabled.length],
				ArrowLeft: () => enabled[(at - 1 + enabled.length) % enabled.length],
				Home: () => enabled[0],
				End: () => enabled[enabled.length - 1],
			}
			if (!moves[event.key]) {
				return
			}
			event.preventDefault()
			const next = moves[event.key]()
			this.chooseHeaderTab(next)
			this.$nextTick(() => {
				const position = this.headerStripTabs.findIndex(({ index }) => index === next)
				const buttons = this.$el?.querySelectorAll?.('.cn-detail-page__header-tabs [role="tab"]') || []
				buttons[position]?.focus?.()
			})
		},

		/**
		 * Header actions whose `labelFrom` names a path in the record's context
		 * (`@context.caseType.sessions.0.actionLabel`, `@object.kind`) take
		 * their label from it: a string, or a language map read in the user's
		 * language. A path that answers nothing keeps the declared `label`.
		 *
		 * @param {Array<object>} actions The header actions.
		 * @return {Array<object>} The actions, relabelled where they ask.
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-header-action-can-take-its-label-from-the-record
		 */
		withLabelsFrom(actions) {
			if (!actions.some((action) => action && typeof action.labelFrom === 'string' && action.labelFrom !== '')) {
				return actions
			}
			return actions.map((action) => {
				if (!action || typeof action.labelFrom !== 'string' || action.labelFrom === '' || !this.widgetVisibilityData) {
					return action
				}
				const label = languageMapText(readVisibleWhenPath(this.widgetVisibilityData, action.labelFrom))
				return label !== '' ? { ...action, label } : action
			})
		},

		/**
		 * Read the actions OpenRegister lists for the record (`actionsFrom`).
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/object-actions/spec.md#requirement-a-page-offers-the-actions-openregister-lists-for-an-object
		 */
		async loadObjectActions() {
			if (this.actionsFrom !== 'openregister' || !this.register || !this.schema || !this.objectId || this.idIsNew || this.isCreateMode) {
				this.objectActions = []
				return
			}
			this.objectActions = await fetchObjectActions({ register: this.register, schema: this.schema, id: String(this.objectId) })
		},

		/**
		 * A configured edit form title, subtitle or eyebrow, translated, with its
		 * `{field}` tokens filled from the record as the header line fills them
		 * (an enum value reads its label). Text without tokens stays as written.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-the-edit-forms-header-can-name-the-record
		 * @param {string} text The configured text.
		 * @return {string} The text to show.
		 */
		editFormHeaderText(text) {
			const translated = this.effectiveTranslate(text)
			if (!/\{[^}]+\}/.test(translated)) {
				return translated
			}
			return resolveHeaderMeta(translated, this.resolvedObject, { schema: this.currentSchema, translate: this.effectiveTranslate, formatters: this.cnFormatters })
		},

		/**
		 * Read the record's newest create or update audit entry into
		 * `lastChange`; a failed read leaves it null.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-the-header-meta-line-can-name-who-changed-the-record-last
		 * @return {Promise<void>}
		 */
		async loadLastChange() {
			const key = this.lastChangeKey
			this.lastChange = null
			if (key === '') {
				return
			}
			try {
				const [{ default: axios }, { generateUrl }] = await Promise.all([
					import('@nextcloud/axios'),
					import('@nextcloud/router'),
				])
				const url = generateUrl(
					'/apps/openregister/api/objects/{register}/{schema}/{id}/audit-trails',
					{ register: this.register, schema: this.schema, id: this.objectId },
				)
				const res = await axios.get(url, { params: { _limit: 1, sort: 'created', order: 'DESC', action: 'create,update' } })
				const rows = (res && res.data && Array.isArray(res.data.results)) ? res.data.results : []
				if (key === this.lastChangeKey) {
					this.lastChange = rows[0] || null
				}
			} catch {
				// No trail to read: the meta line drops the tokens.
			}
		},

		/**
		 * A key of the declared trail: the last crumb that sets it wins.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-record-page-breadcrumb-can-name-more-than-one-level
		 * @param {string} key `currentField` or `separator`.
		 * @return {string} Its value, or ''.
		 */
		breadcrumbOption(key) {
			const found = [...this.declaredCrumbs].reverse().find((crumb) => typeof crumb[key] === 'string' && crumb[key] !== '')
			return found ? found[key] : ''
		},

		/**
		 * A body widget starts or stops showing its own cards in the side
		 * column. While any does, the generic side cards stand aside.
		 *
		 * @param {string|number} owner Who claims, unique per widget.
		 * @param {boolean} on Whether it shows its cards now.
		 * @return {void}
		 */
		claimSideColumn(owner, on) {
			const rest = this.sideClaims.filter((id) => id !== owner)
			this.sideClaims = on ? [...rest, owner] : rest
		},

		/**
		 * A text of the access purpose gate through the app's translate, '' when unset.
		 *
		 * @param {string} key `title` or `description`.
		 * @return {string}
		 */
		accessPurposeText(key) {
			const text = this.accessPurpose && this.accessPurpose[key]
			return typeof text === 'string' && text !== '' ? this.cnTranslate(text) : ''
		},

		/**
		 * Record the reader's purpose with the app's endpoint, then open the
		 * record and remember it for this browser session. A refusal (or a
		 * failure to record) keeps the record closed and says why.
		 *
		 * @spec openspec/specs/detail-access-purpose/spec.md#requirement-a-detail-page-can-ask-for-a-purpose-before-it-opens
		 * @param {{purpose: string, note: string}} answer The chosen purpose.
		 * @return {Promise<void>}
		 */
		/**
		 * Ask the app whether the reader must state a purpose for this record
		 * (`accessPurpose.checkUrl`); `{ required: false }` opens it at once.
		 *
		 * @spec openspec/specs/detail-access-purpose/spec.md#requirement-a-detail-page-can-ask-for-a-purpose-before-it-opens
		 * @return {Promise<void>}
		 */
		async checkAccessPurpose() {
			const key = this.accessPurposeKey
			const url = String(this.accessPurpose?.checkUrl || '').replace(/\{objectId\}/g, encodeURIComponent(String(this.objectId || '')))
			if (url === '' || this.accessPurposeCheckedKey === key) {
				return
			}
			this.accessPurposeCheckedKey = key
			this.accessPurposeChecking = true
			try {
				const { default: axios } = await import('@nextcloud/axios')
				const { data } = await axios.get(prefixUrl(url))
				if (data && data.required === false && this.accessPurposeKey === key) {
					this.grantAccessPurpose(key)
				}
			} catch {
				// The check is a shortcut: without an answer the reader is asked as before.
			} finally {
				this.accessPurposeChecking = false
			}
		},

		/**
		 * Open the record and remember for this browser session that its
		 * purpose is recorded.
		 *
		 * @param {string} key The record's session key.
		 * @return {void}
		 */
		grantAccessPurpose(key) {
			this.accessPurposeGranted = [...new Set([...this.accessPurposeGranted, key])]
			try {
				window.sessionStorage.setItem(ACCESS_PURPOSE_SESSION_KEY, JSON.stringify(this.accessPurposeGranted))
			} catch {
				// Without session storage the purpose is asked again on the next visit.
			}
		},

		async recordAccessPurpose(answer) {
			const url = String(this.accessPurpose?.url || '').replace(/\{objectId\}/g, encodeURIComponent(String(this.objectId || '')))
			if (url === '') {
				this.accessPurposeError = t('nextcloud-vue', 'This page cannot record a purpose, so the record stays closed.')
				return
			}
			this.accessPurposeBusy = true
			this.accessPurposeError = ''
			try {
				const { default: axios } = await import('@nextcloud/axios')
				await axios.post(prefixUrl(url), { purpose: answer.purpose, note: answer.note })
				this.grantAccessPurpose(this.accessPurposeKey)
			} catch (error) {
				const data = error?.response?.data
				this.accessPurposeError = (data && (data.message || data.error)) || t('nextcloud-vue', 'Your purpose could not be recorded, so the record stays closed.')
			} finally {
				this.accessPurposeBusy = false
			}
		},

		/**
		 * The widget definitions with each `tabs` widget's tabs narrowed and
		 * ordered by `pickedTabIds`; the definitions as given without a pick.
		 * A tab declared `pinned: true` stays when the pick leaves it out,
		 * after the declared tab before it that the pick kept.
		 * A new definition is returned for a changed widget; the declared one
		 * is never mutated.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-record-can-pick-its-tabs-and-their-order
		 * @param {Array<object>} widgets The widget definitions.
		 * @return {Array<object>}
		 */
		pickTabs(widgets) {
			const ids = this.pickedTabIds
			if (!ids || !Array.isArray(widgets)) {
				return widgets
			}
			const idOf = (tab) => String(typeof tab === 'string' ? tab : (tab && (tab.id ?? tab.widgetId)) ?? '')
			return widgets.map((widget) => {
				if (!widget || widget.type !== 'tabs' || !Array.isArray(widget.content?.tabs)) {
					return widget
				}
				const labels = this.pickedTabLabels
				const picked = ids
					.map((id) => widget.content.tabs.find((tab) => idOf(tab) === id))
					.filter(Boolean)
				const tabs = withPinnedTabs(widget.content.tabs, picked)
					.map((tab) => this.labelledTab(tab, labels[idOf(tab)]))
				return tabs.length > 0 ? { ...widget, content: { ...widget.content, tabs } } : widget
			})
		},

		/**
		 * A picked tab with the label its record gives it; a tab written as a
		 * plain widget id becomes `{ id, widgetId, label }` for that.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-record-can-name-the-tabs-it-picks
		 * @param {string|object} tab The declared tab.
		 * @param {string|undefined} label The record's label for it.
		 * @return {string|object} The tab.
		 */
		labelledTab(tab, label) {
			if (!label) {
				return tab
			}
			return typeof tab === 'string' ? { id: tab, widgetId: tab, label } : { ...tab, label }
		},

		/**
		 * The tag after an admin-only entry in the board look ("beheerder",
		 * DqZaakMeer), or null for any other entry or look. It is drawn by
		 * detail-page.css from the attribute, since the menu renders its
		 * entries' text as plain text.
		 *
		 * @param {{key: string}} group The menu group the entry is in.
		 * @return {string|null} The tag, or null.
		 */
		adminTagFor(group) {
			return this.isBoard && group && group.key === 'cn-admin' ? t('nextcloud-vue', 'admin') : null
		},

		/**
		 * The admin tag as a CSS string on the entry's <li> (`--cn-admin-tag`),
		 * which the row's ::after reads. `attr()` there reads the button's own
		 * attributes, not the <li>'s, so the tag never showed (dossiq#5379).
		 *
		 * @param {{key: string}} group The menu group the entry is in.
		 * @return {object|undefined} The style, or undefined without a tag.
		 */
		adminTagStyle(group) {
			const tag = this.adminTagFor(group)
			return tag ? { '--cn-admin-tag': JSON.stringify(tag) } : undefined
		},

		/**
		 * Open the object sidebar through the shared channel.
		 *
		 * @return {void}
		 */
		openSidebar() {
			if (this.objectSidebarState) {
				this.objectSidebarState.open = true
			}
		},

		/**
		 * Start or finish arranging the chosen view. Finishing stores the
		 * arrangement of every view the user moved, once.
		 *
		 * @return {void}
		 * @spec openspec/specs/view-switch-containers/spec.md#requirement-a-user-arranges-each-view-for-themselves
		 */
		toggleArrangeView() {
			const leaving = this.arrangingView
			this.arrangingView = !this.arrangingView
			if (leaving) {
				this.saveViewUserLayouts()
			}
		},

		// Expose the shared grid helpers to the template (grid mode + auto-body).
		cnGridCellStyle,
		hasGridRow,

		/**
		 * Follow a macro run's `next`: `next` steps to the next record of the
		 * list the reader came from, as the next-record control would, and
		 * every answer is emitted as `action-next` so a host can take `list`
		 * (back to its list) or a `next` on the last record.
		 *
		 * @param {{next: string, action: string, objectId: string}} payload The run's answer.
		 * @spec openspec/changes/macro-flows-with-next-item/specs/flow-engine/spec.md#requirement-a-manual-trigger-declares-where-the-person-goes-next
		 */
		onActionNext(payload) {
			if (!payload || (payload.objectId && String(payload.objectId) !== String(this.objectId ?? payload.objectId))) {
				return
			}
			/**
			 * @event action-next A macro run answered where the reader goes next: `next` (the page steps to the next record itself when it can) or `list`.
			 * @type {{next: 'next'|'list', action: string, objectId: string}}
			 */
			this.$emit('action-next', payload)
			const nav = this.listNavigation
			if (payload.next === 'next' && nav && nav.available && !nav.isLast) {
				this.onListStep('next-record', this.nextTo || null, undefined)
				if (this.nextTo && this.$router) {
					this.$router.push(this.nextTo)
				}
			}
		},

		/**
		 * Emit a list step. When the control is a link it has navigated
		 * already, so the payload `{ event, to }` tells the host not to push
		 * again (`useListNavigation`'s `goNext`/`goPrevious` honour it).
		 *
		 * @param {string} name `previous-record` or `next-record`.
		 * @param {object|string|null} to The link target, or null.
		 * @param {MouseEvent} event The click event.
		 */
		onListStep(name, to, event) {
			if (to && this.$router) {
				this.$emit(name, { event, to })
			} else {
				this.$emit(name)
			}
		},

		/**
		 * Move focus to the primary action when the skip link is followed.
		 *
		 * The `href` anchor alone moves the DOCUMENT to the element without
		 * moving FOCUS to it in every browser, which is the difference
		 * between a skip link that works and one that scrolls and then hands
		 * the next tab press back to the top of the page.
		 *
		 * @param {Event} event The click event.
		 * @spec openspec/specs/index-page/spec.md
		 */
		onSkipToPrimaryAction(event) {
			// The ref covers the header button; the id also finds the button
			// when it sits inside the "what now" card.
			const target = this.$refs.primaryActionButton?.$el
				?? this.$refs.primaryActionButton
				?? this.$el?.querySelector?.(`[id="${this.primaryActionAnchorId}"]`)
			const focusable = target?.matches?.('button, a') ? target : target?.querySelector?.('button, a')
			if (focusable?.focus) {
				event.preventDefault()
				focusable.focus()
			}
		},

		/**
		 * The NcButton variant of a quick action's button, from its declared
		 * action's `variant`. `error-outline`, `outline` and anything unknown
		 * draw as secondary; `quickActionClass` adds the outline.
		 *
		 * @param {object} entry The quick action entry.
		 * @return {string} The variant.
		 */
		quickActionVariant(entry) {
			const variant = this.headerActionsById[entry.id]?.variant
			if (variant === 'tonal') {
				return 'tertiary'
			}
			return ['primary', 'tertiary', 'error'].includes(variant) ? variant : 'secondary'
		},

		/**
		 * The extra class of a quick action's button: the outline, the red
		 * outline or the tonal pill its declared action's `variant` asks for,
		 * as CnActionButtons draws the same variants.
		 *
		 * @param {object} entry The quick action entry.
		 * @return {object} The class map.
		 * @spec openspec/specs/action-buttons/spec.md#requirement-an-action-can-be-an-outlined-red-button
		 */
		quickActionClass(entry) {
			const variant = this.headerActionsById[entry.id]?.variant
			return {
				'cn-button--outline': variant === 'outline',
				'cn-button--error-outline': variant === 'error-outline',
				'cn-button--tonal': variant === 'tonal',
			}
		},

		/**
		 * The primary button was pressed.
		 *
		 * A stage's action is dispatched the way a header action is, through
		 * the `run()` CnActionButtons bound for it, and announced to the host
		 * with its declaration. A link action is left to the browser and
		 * announces nothing. Without a stage action this is the page's
		 * `primaryAction`, announced as before, and when it is an in-app link
		 * a plain click routes there.
		 *
		 * @param {MouseEvent} [event] The click.
		 * @return {void}
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-primary-action-follows-the-stage
		 * @spec openspec/specs/header-action-href/spec.md#requirement-a-header-action-with-href-is-a-link-that-runs-and-emits-nothing
		 */
		onPrimaryActionClick(event) {
			const entry = this.stagePrimaryEntry
			if (!entry) {
				this.$emit('primary-action', this.primaryAction)
				if (this.primaryActionLink?.to) {
					followLinkClick(event, this.primaryActionLink.to, this.$router)
				}
				return
			}
			if (entry.href) {
				return
			}
			this.$emit('primary-action', this.headerActionsById[entry.id] || { id: entry.id, label: entry.label })
			this.onPinnedActionClick(entry)
		},

		/**
		 * The record's primary button in the header was pressed: tell the
		 * host as the page's primary button does, and run the action.
		 *
		 * @return {void}
		 * @spec openspec/specs/detail-page/spec.md#requirement-the-records-primary-stays-in-the-header-beside-a-next-step-card
		 */
		onRecordPrimaryClick() {
			const entry = this.headerRecordPrimaryEntry
			if (!entry || entry.href) {
				return
			}
			this.$emit('primary-action', this.headerActionsById[entry.id] || { id: entry.id, label: entry.label })
			this.onPinnedActionClick(entry)
		},

		/**
		 * A pinned action's button was pressed: run it, unless it is a link
		 * the browser is already following.
		 *
		 * @param {object} entry The action's menu entry.
		 * @return {void}
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-quick-actions
		 */
		onPinnedActionClick(entry) {
			if (!entry || entry.href || typeof entry.run !== 'function') {
				return
			}
			entry.run()
		},

		/**
		 * The active tab changed: tell the host, and put it in the address
		 * when the page declares that its tab is part of its address.
		 *
		 * `replace`, never `push`, for the FIRST tab of a visit: an address
		 * that arrived without a tab is being corrected to its canonical form
		 * (ADR-052), and a correction must not become a history entry the
		 * back button walks into. Later changes push, so back and forward
		 * walk the tabs the reader actually visited.
		 *
		 * @param {string} tabId The tab now active.
		 * @param {boolean} [canonicalising] Whether this is the arrival correction rather than a reader's choice.
		 * @spec openspec/specs/index-page/spec.md
		 */
		onTabChange(tabId, canonicalising = false) {
			if (typeof tabId !== 'string' || tabId === '') {
				return
			}
			/**
			 * @event tab-change Emitted when the active tab changes.
			 * @type {string}
			 */
			this.$emit('tab-change', tabId)
			if (!(this.tabInAddress || this.tabRoutes) || !this.$router || !this.$route) {
				return
			}
			let to
			if (this.tabRoutes) {
				if (this.$route.params?.tab === tabId) {
					return
				}
				const { _tab, ...query } = this.$route.query || {}
				to = { name: this.$route.name, params: { ...this.$route.params, tab: tabId }, query }
			} else {
				if (this.$route.query?._tab === tabId) {
					return
				}
				to = { name: this.$route.name, params: { ...this.$route.params }, query: { ...this.$route.query, _tab: tabId } }
			}
			const navigate = canonicalising ? this.$router.replace : this.$router.push
			navigate.call(this.$router, to).catch(() => {})
		},

		/**
		 * The tab the address asks for, or null.
		 *
		 * @return {string|null} The tab id.
		 * @spec openspec/specs/index-page/spec.md
		 */
		requestedTabFromAddress() {
			const segment = this.tabRoutes ? this.$route?.params?.tab : null
			if (typeof segment === 'string' && segment !== '') {
				return segment
			}
			const tab = this.$route?.query?._tab
			return typeof tab === 'string' && tab !== '' ? tab : null
		},

		/**
		 * The sidebar settled on a tab: put it in the address.
		 *
		 * The sidebar reports the tab it actually shows, not the one that was
		 * asked for, so an address naming a tab this reader may not see is
		 * corrected to the one they can. `canonicalising` is true for that
		 * correction and for the tabless arrival, so neither becomes a
		 * history entry the back button walks into (ADR-052).
		 *
		 * @param {string} tabId The tab now showing.
		 * @param {boolean} [canonicalising] Whether this is a correction rather than a reader's choice.
		 * @spec openspec/specs/index-page/spec.md
		 */
		onSidebarTabChange(tabId, canonicalising = false) {
			this.onTabChange(tabId, canonicalising || this.requestedTabFromAddress() === null)
		},

		/**
		 * Release the lock the current user holds on this record.
		 *
		 * Only reachable from the locked card's Unlock button, which the card
		 * only renders for the viewer's OWN lock — so this never releases
		 * somebody else's. A failure is left to `useObjectLock`, which logs it;
		 * the flag is cleared either way so a failed release does not strand
		 * the button disabled.
		 *
		 * @return {Promise<void>}
		 */
		async onReleaseLock() {
			if (!this.lockState || this.releasingLock) {
				return
			}
			this.releasingLock = true
			this.editLockHeld = false
			try {
				await this.lockState.release()
			} finally {
				this.releasingLock = false
			}
		},

		/**
		 * Re-emit the page-header menu's Refresh to the host.
		 *
		 * @param {{ widgetId: string, title: string }} payload - Action payload.
		 * @param {object} event - Synthetic event (host may preventDefault).
		 */
		async onHeaderRefresh(payload, event) {
			/**
			 * @event refresh The page-header Refresh action was clicked.
			 * @type {{ widgetId: string, title: string }}
			 */
			this.$emit('refresh', payload, event)
			// Schema-driven (manifest) detail pages self-fetch — without this
			// the Refresh action has no host listener to act on and does
			// nothing. Re-fetch the object + schema and spin the action.
			if (!this.selfFetchesRecord) {
				return
			}
			this.internalRefreshing = true
			const done = this.fetchObjectIfNeeded()
			event?.waitUntil?.(done)
			try {
				await done
			} finally {
				this.internalRefreshing = false
			}
		},

		/**
		 * Look up the records the `resolve` pills point at, through the same
		 * reference-label resolver the index tables use. A failed lookup keeps
		 * the raw value.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-header-pill-can-show-a-referenced-record-s-label
		 */
		async refreshPillRefLabels() {
			const targets = this.pillResolveTargets
			const seq = ++this.pillRefSeq
			if (targets.length === 0) {
				this.pillRefLabels = {}
				this.pillRefLooks = {}
				return
			}
			if (!this._pillRefResolver) {
				this._pillRefResolver = createRefLabelResolver(() => {
					try {
						return this.objectStore || useObjectStore()
					} catch {
						return null
					}
				})
			}
			const labels = {}
			const looks = {}
			const field = async (register, schema, id, name) => {
				if (!name) {
					return null
				}
				const found = await this._pillRefResolver.resolve(register, schema, [id], name, { strict: true }).catch(() => ({}))
				return found && typeof found[id] === 'string' ? found[id] : null
			}
			await Promise.all(targets.map(async ([key, register, schema, labelField, id, colorField, iconField]) => {
				const [found, color, icon] = await Promise.all([
					this._pillRefResolver.resolve(register, schema, [id], labelField).catch(() => ({})),
					field(register, schema, id, colorField),
					field(register, schema, id, iconField),
				])
				if (found && typeof found[id] === 'string') {
					labels[key] = found[id]
				}
				if (color || icon) {
					looks[key] = { color, icon }
				}
			}))
			if (seq === this.pillRefSeq) {
				this.pillRefLabels = labels
				this.pillRefLooks = looks
			}
		},

		/**
		 * The values of the record tokens (`@object.<path>`) the count filters
		 * name, so the counts are read again when one of them changes.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-record-page-header-line-can-count-a-list
		 * @param {Array} valid The `[name, from]` count entries.
		 * @param {object} record The loaded record.
		 * @return {Array<string>} One value per token, in order.
		 */
		headerMetaRecordTokens(valid, record) {
			const tokens = JSON.stringify(valid).match(/@object\.[A-Za-z0-9_.]+/g) || []
			return tokens.map((token) => {
				let value = record
				for (const part of token.slice('@object.'.length).split('.')) {
					value = value && typeof value === 'object' ? value[part] : undefined
				}
				return value === undefined || value === null ? '' : String(value)
			})
		},

		/**
		 * Read the totals `headerMetaCounts` names: the register lists all in
		 * one batch count request, a named source by loading it and counting
		 * its rows. A failed count is null and leaves the line out.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-record-page-header-line-can-count-a-list
		 * @spec openspec/changes/archive/2026-12-05-list-counts-in-one-request/specs/index-page/spec.md#requirement-list-counts-go-out-as-one-request
		 * @return {Promise<void>}
		 */
		async loadHeaderMetaCounts() {
			const key = this.headerMetaCountKey
			if (key === '') {
				this.headerMetaCountValues = {}
				return
			}
			const ctx = { objectId: this.objectId, object: this.resolvedObject || undefined }
			const values = {}
			const entries = JSON.parse(key)[0]
			const lists = entries.filter(([, from]) => !from.entitySource)
			const totals = fetchListTotals(lists.map(([, from]) => ({ register: from.register, schema: from.schema, filter: from.filter || {} })), ctx)
			await Promise.all(entries.filter(([, from]) => from.entitySource).map(async ([name, from]) => {
				try {
					const source = resolveIndexSource(from.entitySource)
					if (!source) {
						values[name] = null
						return
					}
					await source.load()
					values[name] = source.rows().length
				} catch {
					values[name] = null
				}
			}))
			const listTotals = await totals
			lists.forEach(([name], index) => {
				values[name] = listTotals[index]
			})
			if (key === this.headerMetaCountKey) {
				this.headerMetaCountValues = values
			}
		},

		/**
		 * Count the lists behind the header's count pills (`countFrom`), all in
		 * one batch count request. A failed count, or a record without an id
		 * yet, shows no pill.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/changes/screens-relation-pages/specs/relation-pages/spec.md#requirement-a-header-pill-can-be-a-constant-or-a-count
		 * @spec openspec/changes/archive/2026-12-05-list-counts-in-one-request/specs/index-page/spec.md#requirement-list-counts-go-out-as-one-request
		 */
		async refreshPillCounts() {
			const pills = [['type', this.typePill], ['status', this.statusPill]]
				.map(([key, config]) => [key, pillCountSource(config)])
				.filter(([, source]) => source)
			const seq = ++this.pillCountSeq
			if (pills.length === 0 || this.objectId === null || this.objectId === undefined || this.objectId === '') {
				this.pillCounts = {}
				return
			}
			const ctx = { objectId: this.objectId, object: this.resolvedObject || undefined }
			const totals = await fetchListTotals(pills.map(([, source]) => ({ register: source.register, schema: source.schema, filter: source.filter })), ctx)
			const counts = {}
			pills.forEach(([key], index) => {
				counts[key] = totals[index]
			})
			if (seq === this.pillCountSeq) {
				this.pillCounts = counts
			}
		},

		/**
		 * One header pill: a count pill from its count, an endpoint pill from
		 * the value its endpoint answered, any other from the record.
		 *
		 * @param {string} key `type` or `status`.
		 * @param {object|null} config The pill config.
		 * @return {object|null} The pill, or null.
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-header-pill-can-read-a-value-from-an-endpoint
		 */
		headerPillOf(key, config) {
			if (pillCountSource(config)) {
				return resolveCountPill(config, this.pillCounts[key], (text) => this.effectiveTranslate(text))
			}
			if (pillEndpointSource(config)) {
				return resolveEndpointPill(config, this.pillEndpointValues[key])
			}
			return resolvePill(config, this.resolvedObject)
		},

		/**
		 * Read what the "what now" stage's `source` answers. A failed read, or a
		 * record without an id, leaves the card on the record alone.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/next-step-checklist-tokens/spec.md#requirement-a-what-now-stage-can-read-its-counts-from-an-endpoint
		 */
		async refreshNextStepSource() {
			const seq = ++this.nextStepSourceSeq
			if (this.nextStepSourceKey === '') {
				this.nextStepSourceAnswer = null
				return
			}
			const ctx = { objectId: this.objectId, object: this.resolvedObject || undefined }
			const answer = await fetchEndpointSource(this.nextStepSource, ctx, { force: true }).catch(() => null)
			if (seq === this.nextStepSourceSeq) {
				this.nextStepSourceAnswer = answer === undefined ? null : answer
			}
		},

		/**
		 * Read the values behind the header's endpoint pills (`endpointSource`).
		 * A failed read, a request still waiting on a token or a record
		 * without an id shows no pill.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-header-pill-can-read-a-value-from-an-endpoint
		 */
		async refreshPillEndpoints() {
			const pills = [['type', this.typePill], ['status', this.statusPill]]
				.map(([key, config]) => [key, pillEndpointSource(config)])
				.filter(([, source]) => source)
			const seq = ++this.pillEndpointSeq
			if (pills.length === 0 || this.objectId === null || this.objectId === undefined || this.objectId === '') {
				this.pillEndpointValues = {}
				return
			}
			const ctx = { objectId: this.objectId, object: this.resolvedObject || undefined }
			const values = {}
			await Promise.all(pills.map(async ([key, source]) => {
				values[key] = await fetchEndpointSource(source, ctx).catch(() => null)
			}))
			if (seq === this.pillEndpointSeq) {
				this.pillEndpointValues = values
			}
		},

		/**
		 * A `cn:page:refresh` reached the page — re-read the object so every
		 * object-bound widget re-renders from what the backend now holds, and
		 * read the "what now" stage's `source` again, which can change while the
		 * record does not (a member's own answer in a written round).
		 *
		 * The record read is deliberately a no-op while `internalRefreshing` is set. The header's
		 * own Refresh item emits `@refresh` FIRST and only then emits on this
		 * channel (see CnActionsMenu.onRefreshClick), and `onHeaderRefresh`
		 * sets the flag synchronously before awaiting its fetch — so without
		 * this guard one click on Refresh would fetch the object twice.
		 *
		 * @param {{ waitUntil?: (promise: Promise<unknown>) => void }} [payload] Bus payload.
		 * @return {void}
		 */
		onPageRefreshBus(payload) {
			this.refreshPillCounts()
			const source = this.refreshNextStepSource()
			payload?.waitUntil?.(source)
			if (!this.selfFetchesRecord) {
				return
			}
			if (this.internalRefreshing) {
				return
			}
			this.internalRefreshing = true
			const done = Promise.resolve(this.fetchObjectIfNeeded()).finally(() => {
				this.internalRefreshing = false
			})
			payload?.waitUntil?.(done)
		},

		/**
		 * Re-emit the page-header menu's Request-a-feature to the host.
		 *
		 * @param {{ widgetId: string, title: string }} payload - Action payload.
		 * @param {object} event - Synthetic event (host may preventDefault).
		 */
		onHeaderRequestFeature(payload, event) {
			/**
			 * @event request-feature The page-header Request-a-feature action
			 * was clicked.
			 * @type {{ widgetId: string, title: string }}
			 */
			this.$emit('request-feature', payload, event)
		},

		/**
		 * Open the sidebar leaf a "Linked apps" row on the auto-body
		 * CnRelatedObjectsWidget points at. Publishes the requested tab and
		 * opens the external sidebar via `objectSidebarState`, and re-emits
		 * `open-integration` so a host can override the routing.
		 *
		 * @param {string} integrationId - The leaf integration id (tab id).
		 */
		onAutoBodyOpenIntegration(integrationId) {
			if (this.hasExternalSidebar && this.objectSidebarState) {
				this.objectSidebarState.open = true
				this.objectSidebarState.requestedTab = integrationId
			}
			/**
			 * @event open-integration A related-objects "Linked apps" row
			 * was clicked on the auto-body. Payload is the leaf id.
			 * @type {string}
			 */
			this.$emit('open-integration', integrationId)
		},

		/**
		 * Re-emit a click on an object in the Related widget. The page does not
		 * know the routes; the host (CnPageRenderer on a manifest page) opens
		 * the object's own detail page.
		 *
		 * @param {object} raw The clicked object; `@self` names its register and schema.
		 */
		onRelatedObjectSelect(raw) {
			/**
			 * @event related-object-click An object in the Related widget was
			 * clicked. Payload is the raw object; `@self` carries its register,
			 * schema and id.
			 * @type {object}
			 */
			this.$emit('related-object-click', raw)
		},

		/**
		 * Re-fetch the object after the geo widget persists `@self.geo` (so the
		 * rest of the page — metadata, other widgets — reflects the new value),
		 * and re-emit for the host.
		 *
		 * @param {object|null} geo The saved geo value (GeoJSON Point or null).
		 */
		onGeoSaved(geo) {
			this.fetchObjectIfNeeded()
			/**
			 * @event geo-saved The object's `@self.geo` was saved via the geo
			 * widget. Payload is the saved geo value (GeoJSON Point or null).
			 * @type {object|null}
			 */
			this.$emit('geo-saved', geo)
		},

		/**
		 * Re-emit a successful lifecycle transition to the host.
		 *
		 * @param {{ action: string, to: string, object: object }} payload The transition result.
		 */
		onTransitioned(payload) {
			/**
			 * @event transitioned A declarative lifecycle transition succeeded on this
			 * page's object. Payload is `{ action, to, object }`.
			 * @type {{ action: string, to: string, object: object }}
			 */
			this.$emit('transitioned', payload)
		},

		/**
		 * Tick or untick one checklist item through the record source. The
		 * source replaces its record with the answer; a refusal is shown with
		 * the server's message and leaves the item as it was.
		 *
		 * @param {string} itemId The item id.
		 * @param {boolean} checked The new state.
		 * @return {Promise<boolean>} Whether the write was taken.
		 * @spec openspec/specs/record-checklist-widget/spec.md#requirement-a-checklist-widget-ticks-items-through-the-record-source
		 */
		async checkSourceItem(itemId, checked) {
			const source = this.recordSource
			const objectId = this.objectId
			if (!this.recordCanCheckItems || !objectId) {
				return false
			}
			const outcome = await source.checkItem(String(objectId), String(itemId), checked === true)
			if (!outcome || outcome.ok !== true) {
				const { showError } = await import('@nextcloud/dialogs')
				showError(String(outcome?.message || '').trim() || t('nextcloud-vue', 'This could not be done. Try again.'))
				return false
			}
			return true
		},

		/**
		 * Run a record-source verb on the record in view. The source keeps its
		 * record in step with the answer, so the header, pills and widgets
		 * redraw from it. A refusal is shown with the server's own message,
		 * which names the verb and the reason.
		 *
		 * @param {{id: string, label: string, successMessage?: string}} verb The verb.
		 * @return {Promise<void>}
		 * @spec openspec/specs/record-source-verbs/spec.md#requirement-a-record-source-offers-header-verbs
		 */
		async runSourceVerb(verb) {
			const source = this.recordSource
			const objectId = this.objectId
			if (!source || !objectId || this.sourceVerbBusy) {
				return
			}
			if (verb.form && verb.form.schema) {
				this.sourceVerbForm = verb
				return
			}
			this.sourceVerbBusy = true
			try {
				const url = this.verbEndpoints && typeof this.verbEndpoints[verb.id] === 'string' ? this.verbEndpoints[verb.id] : undefined
				const outcome = await source.runVerb(String(objectId), verb.id, url ? { url } : {})
				const { showError, showSuccess } = await import('@nextcloud/dialogs')
				if (!outcome || outcome.ok !== true) {
					showError(String(outcome?.message || '').trim() || t('nextcloud-vue', 'This could not be done. Try again.'))
					return
				}
				if (verb.successMessage) {
					showSuccess(verb.successMessage)
				}
				this.$emit('transitioned', { action: verb.id, to: String(outcome.record?.state ?? ''), object: outcome.record || null })
			} finally {
				this.sourceVerbBusy = false
			}
		},

		/**
		 * Save the open record-source verb form through the source: only the
		 * form's own fields are sent. The form shows the server's refusal and
		 * stays open; on success it closes and the page redraws from the
		 * record the source kept.
		 *
		 * @param {object} formData The form's values.
		 * @return {Promise<void>}
		 * @spec openspec/specs/record-source-verbs/spec.md#requirement-a-record-source-verb-can-ask-for-values-first
		 */
		async onSourceVerbFormConfirm(formData) {
			const verb = this.sourceVerbForm
			const source = this.recordSource
			const dialog = this.$refs.sourceVerbFormDialog
			if (!verb || !source || !this.objectId) {
				return
			}
			const keys = Object.keys(verb.form.schema.properties || {})
			const body = Object.fromEntries(keys.filter((key) => formData && key in formData).map((key) => [key, formData[key]]))
			const outcome = await source.runVerb(String(this.objectId), verb.id, { body })
			if (!outcome || outcome.ok !== true) {
				dialog?.setResult({ error: String(outcome?.message || '').trim() || t('nextcloud-vue', 'This could not be done. Try again.') })
				return
			}
			dialog?.setResult({ success: true })
			this.sourceVerbForm = null
			if (verb.successMessage) {
				const { showSuccess } = await import('@nextcloud/dialogs')
				showSuccess(verb.successMessage)
			}
			this.$emit('transitioned', { action: verb.id, to: String(outcome.record?.state ?? ''), object: outcome.record || null })
		},

		/**
		 * Re-fetch the page's object after a lifecycle transition so the new state
		 * (and any other server-side mutations the guard applied) render.
		 */
		onLifecycleReload() {
			this.fetchObjectIfNeeded()
		},

		/**
		 * Open the relation-link modal for a configured `relationLinks` entry.
		 *
		 * @param {object} link The relation-link descriptor.
		 */
		openRelationLink(link) {
			this.activeRelationLink = link
		},

		/**
		 * A relation-link modal saved a patched FK — re-fetch the object and
		 * re-emit so the host can react.
		 *
		 * @param {object} saved The updated object.
		 */
		onRelationLinked(saved) {
			this.fetchObjectIfNeeded()
			/**
			 * @event relation-linked A relation-link action patched a foreign key on
			 * this page's object. Payload is the updated object.
			 * @type {object}
			 */
			this.$emit('relation-linked', saved)
		},

		/**
		 * Re-emit a related-collection row click to the host.
		 *
		 * @param {{ collection: object, row: object, index: number }} payload The click payload.
		 */
		onRelatedRowClick(payload) {
			/**
			 * @event related-row-click A row in a `relatedCollections` section was
			 * clicked. Payload is `{ collection, row, index }`.
			 * @type {{ collection: object, row: object, index: number }}
			 */
			this.$emit('related-row-click', payload)
		},

		/**
		 * Replace the page's object in the store cache, for a section that saved
		 * it and holds the saved version. An object with another id is ignored.
		 *
		 * @param {object} object The saved object.
		 */
		setCurrentObject(object) {
			const store = this.effectiveObjectStore
			const type = this.resolvedObjectType
			if (!store || !type || !this.objectId || !object) {
				// eslint-disable-next-line no-console -- tells the integrating section its save is not shown
				console.warn('[CnDetailPage] setObject ignored: the page has no object store, type or id')
				return
			}
			const id = object.id ?? object['@self']?.id
			if (id !== undefined && id !== null && String(id) !== String(this.objectId)) {
				// eslint-disable-next-line no-console -- tells the integrating section its save is not shown
				console.warn(`[CnDetailPage] setObject ignored: object ${id} is not the page's object ${this.objectId}`)
				return
			}
			store.objects = {
				...store.objects,
				[type]: { ...(store.objects?.[type] || {}), [this.objectId]: object },
			}
		},

		/**
		 * Schema-driven fetch entry point — no-op outside the
		 * `register`+`schema`+`objectId` mode. Registers the type on
		 * the store with the canonical 4-arg signature (matches what
		 * `CnIndexPage` does), then fetches the object and its schema
		 * in parallel. Errors land on `this._fetchError` (exposed via
		 * the `error` template gate); the loading flag is intentionally
		 * left to the store's own per-type `loading[type]` so it
		 * cooperates with parallel fetches from sibling components.
		 *
		 * Called from `mounted()` and from the `register` / `schema` /
		 * `objectId` watchers — every prop change re-runs in one
		 * place so the request lifecycle stays predictable.
		 */
		/**
		 * `PUT .../read-state`, once per register, schema and object per page load.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/changes/archive/2026-12-05-record-unread-markers/tasks.md#task-2
		 */
		async sendReadState() {
			const key = `${this.register}/${this.schema}/${this.objectId}`
			if (this.readStateSentFor === key) {
				return
			}
			this.readStateSentFor = key
			const result = await setReadState(this.register, this.schema, String(this.objectId), true)
			if (result.ok) {
				patchStoredSelf(this.register, this.schema, String(this.objectId), { unread: false })
			}
		},

		/**
		 * Mark as unread: `DELETE .../read-state`, then `marked-unread`.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/changes/archive/2026-12-05-record-unread-markers/tasks.md#task-2
		 */
		async onMarkUnread() {
			// Fix the key first, so the unread marker coming back does not mark it read again.
			this.readStateSentFor = `${this.register}/${this.schema}/${this.objectId}`
			const result = await setReadState(this.register, this.schema, String(this.objectId), false)
			if (!result.ok) {
				import('@nextcloud/dialogs').then(({ showError }) => showError(result.message || t('nextcloud-vue', 'Could not mark this record as unread.'))).catch(() => {})
				return
			}
			patchStoredSelf(this.register, this.schema, String(this.objectId), { unread: true })
			/** @event marked-unread Emitted after the record was marked unread; the page stays open unless `markUnreadNavigatesBack`. */
			this.$emit('marked-unread')
			if (this.markUnreadNavigatesBack && this.$router && typeof this.$router.back === 'function') {
				this.$router.back()
			}
		},

		async fetchObjectIfNeeded() {
			if (this.recordSource) {
				await this.fetchSourceRecord()
				return
			}
			// Create archetype: no object to fetch, but the create form needs
			// the schema — register the type and fetch its schema, then stop.
			if (!this.hasSchemaDrivenFetch) {
				this.objectFetchPending = false
				if (this.isCreateMode) {
					await this.fetchSchemaForCreate()
				}
				return
			}
			const store = this.effectiveObjectStore
			if (!store) {
				this.objectFetchPending = false
				return
			}
			const type = this.resolvedObjectType
			// (slug, schemaId, registerId, slugs) — same shape as the
			// CnIndexPage / CnLogsPage fix. Passing the slug strings into
			// the positional id slots is intentional (OR's REST accepts
			// either numeric ids or kebab slugs there), and the 4th-arg
			// hints feed the live-updates transport.
			// Register the type ONCE. `registerObjectType` resets the type's
			// cache (`objects[type] = {}`, `schemas[type] = null`), so calling
			// it on every refresh blanks the object + schema until the
			// re-fetch lands — the content visibly disappears mid-refresh.
			// Skip re-registration when the type is already registered so a
			// refresh re-fetches and replaces the data in place.
			if (typeof store.registerObjectType === 'function'
				&& !store.objectTypeRegistry?.[type]) {
				store.registerObjectType(
					type,
					this.schema,
					this.register,
					{ registerSlug: this.register, schemaSlug: this.schema },
				)
			}
			const objectId = this.objectId
			const fetchesObject = typeof store.fetchObject === 'function'
			this.objectFetchPending = fetchesObject
			if (fetchesObject) {
				this.objectNotFound = false
			}
			try {
				const tasks = []
				if (fetchesObject) {
					// The page renderer read this record when the route
					// resolved; the first read here takes that one.
					tasks.push(readDetailRecord(store, type, objectId, this.readExtend))
				}
				if (typeof store.fetchSchema === 'function') {
					tasks.push(store.fetchSchema(type))
				}
				await Promise.all(tasks)
			} catch (err) {
				// eslint-disable-next-line no-console -- the failure is already handled; the console is the only channel a host app can read the detail on
				console.error('[CnDetailPage] schema-driven fetch failed:', err)
			} finally {
				// A newer fetch for another id owns the flags now.
				if (fetchesObject && objectId === this.objectId) {
					this.objectNotFound = !store.objects?.[type]?.[objectId] && !this.takeAlongRecord
						&& store.getError?.(type)?.status === 404
					this.objectFetchPending = false
				}
			}
		},

		/**
		 * Read the record through the record source. A refusal (403) or a
		 * missing record (404) shows the not-found state; which records the
		 * viewer may read is the server's decision.
		 *
		 * @return {Promise<void>}
		 */
		async fetchSourceRecord() {
			const source = this.recordSource
			const objectId = this.sourceRecordKey
			if (!objectId) {
				this.objectFetchPending = false
				return
			}
			this.objectFetchPending = true
			this.objectNotFound = false
			try {
				await source.loadRecord(String(objectId))
			} catch (err) {
				// Only the message: the error object carries the request config, whose
				// Authorization header holds a public page's token (public-and-chromeless-pages).
				// eslint-disable-next-line no-console -- the failure is already handled; the console is the only channel a host app can read the detail on
				console.error('[CnDetailPage] record source fetch failed:', err?.message ?? String(err))
			} finally {
				// A newer fetch for another id owns the flags now.
				if (objectId === this.sourceRecordKey) {
					const status = typeof source.recordError === 'function' ? source.recordError(String(objectId)) : null
					// 401: a public page's token is wrong or expired.
					this.objectNotFound = !this.currentObject && (status === 401 || status === 403 || status === 404)
					this.notFoundBody = this.objectNotFound && typeof source.recordErrorBody === 'function'
						? source.recordErrorBody(String(objectId))
						: null
					this.objectFetchPending = false
				}
			}
		},

		/**
		 * Whether a grid-layout item resolves to an integration-typed
		 * widget — `def.type === 'integration'` with a string
		 * `integrationId`. Used by the grid template to render the
		 * registry widget as the slot fallback.
		 *
		 * @param {object} item Layout item
		 * @return {boolean} true when the matching widget def is an integration widget
		 */
		/**
		 * Register the type and fetch ONLY its schema, for the create archetype
		 * (no object id to fetch). Populates `currentSchema` so the inline create
		 * form can auto-generate its fields.
		 *
		 * @return {Promise<void>}
		 */
		async fetchSchemaForCreate() {
			const store = this.effectiveObjectStore
			if (!store) {
				return
			}
			const type = this.resolvedObjectType
			if (typeof store.registerObjectType === 'function'
				&& !store.objectTypeRegistry?.[type]) {
				store.registerObjectType(
					type,
					this.schema,
					this.register,
					{ registerSlug: this.register, schemaSlug: this.schema },
				)
			}
			try {
				if (typeof store.fetchSchema === 'function') {
					await store.fetchSchema(type)
				}
			} catch (err) {
				// eslint-disable-next-line no-console -- the failure is already handled; the console is the only channel a host app can read the detail on
				console.error('[CnDetailPage] create-mode schema fetch failed:', err)
			}
		},

		/**
		 * Persist the create form: POST the new object to OpenRegister, then
		 * navigate to the created object's detail route (`createRoute` with its
		 * id) — or back in history when no route is configured.
		 *
		 * Returns the outcome as well as applying it. The built-in dialog reads
		 * the outcome off its own ref (`createFormDialog.setResult`), which a
		 * `#form-dialog` replacement does not have — the returned result is how
		 * a replacement learns whether to unlock its own dialog. Nothing on the
		 * default path consumes the return value.
		 *
		 * @param {object} formData The confirmed form values.
		 * @return {Promise<{success?: boolean, data?: object, error?: string}>}
		 */
		async onCreateFormConfirm(formData) {
			try {
				const [{ default: axios }, { generateUrl }] = await Promise.all([
					import('@nextcloud/axios'),
					import('@nextcloud/router'),
				])
				const url = generateUrl(
					'/apps/openregister/api/objects/{register}/{schema}',
					{ register: this.register, schema: this.schema },
				)
				const res = await axios.post(url, formData)
				const created = (res && res.data) ? res.data : {}
				const newId = (created['@self'] && created['@self'].id) || created.id
				if (this.$refs.createFormDialog) {
					this.$refs.createFormDialog.setResult({ success: true })
				}
				/**
				 * @event created Emitted after a successful create-form save.
				 * @type {object}
				 */
				this.$emit('created', created)
				if (this.createRoute && newId && this.$router) {
					this.$router.push({ name: this.createRoute, params: { id: String(newId) } }).catch(() => {})
				} else if (this.$router) {
					this.$router.back()
				}
				return { success: true, data: created }
			} catch (e) {
				const error = (e && e.message) || 'error'
				if (this.$refs.createFormDialog) {
					this.$refs.createFormDialog.setResult({ error })
				}
				return { error }
			}
		},

		/**
		 * `confirm` for the `#form-dialog` slot: the page's own save path,
		 * handed to a replacement dialog so a create or edit made there behaves
		 * exactly like one made in the built-in dialog — same duplicate-id
		 * refusal, same store-then-axios fallback, same `created` / `edited`
		 * events, same lifecycle reload.
		 *
		 * Bound as a PROP rather than left as an `@confirm` listener, because
		 * CnPageRenderer mounts a manifest-declared replacement with
		 * `v-bind="slotProps"` — props only. A listener is unreachable from a
		 * manifest even in principle, which is what made the same slot on
		 * CnIndexPage decorative until openconnector#1150.
		 *
		 * Dispatches on `isCreateMode`, the same flag that decides which of the
		 * two built-in dialogs renders — they are mutually exclusive, since
		 * create mode is by definition a page with no object id.
		 *
		 * @param {object} formData The submitted form values.
		 * @return {Promise<{success?: boolean, data?: object, error?: string}>} The save outcome, for the replacement's own `setResult`.
		 */
		onFormDialogConfirm(formData) {
			return this.isCreateMode
				? this.onCreateFormConfirm(formData)
				: this.onEditFormConfirm(formData)
		},

		/**
		 * `close` for the `#form-dialog` slot. Dispatches the same way
		 * `onFormDialogConfirm` does, so a dismissed create still navigates
		 * back rather than stranding the user on an id-less page.
		 *
		 * @return {void}
		 */
		onFormDialogClose() {
			if (this.isCreateMode) {
				this.onCreateFormClose()
				return
			}
			this.closeEditForm()
		},

		/**
		 * Open the record edit form.
		 *
		 * @return {void}
		 */
		openEditForm() {
			// 🔴 OPENING TAKES THE LOCK. Two people editing one record is not
			// resolved by whoever presses Save last: the first person's work is
			// gone and neither of them is told. The button is already withdrawn
			// while somebody else holds the lock (`canEditRecord`), so this is
			// the backstop for the seconds between the last read and the click.
			//
			// 🔑 THE FORM OPENS SYNCHRONOUSLY, AND THE ACQUIRE RUNS BESIDE IT.
			// Awaiting the round trip here would make `openEditForm()` async,
			// and every consumer that calls it and then asserts or renders on
			// the next tick would see a form that is not open yet: measured,
			// 10 of the 17 `CnDetailPageFormDialogSlot` tests went red on
			// exactly that. A conflict closes the form again and names the
			// holder, which is the same outcome one tick later.
			this.editLockRefusal = ''
			this.editFormOpen = true
			this.acquireEditLock()
		},

		/**
		 * Take the lock for the edit that just opened.
		 *
		 * A refusal CLOSES the form and shows the holder, because a form left
		 * open over somebody else's lock is a form that will be filled in and
		 * then refused. Any other failure leaves the form open: the server
		 * re-checks on the write, so a lock that could not be taken costs an
		 * optimistic edit rather than an editor who cannot work at all.
		 *
		 * @return {void}
		 */
		acquireEditLock() {
			if (!this.lockState) {
				return
			}
			this.lockState.acquire().then(() => {
				this.editLockHeld = true
			}).catch((e) => {
				if (e?.name !== 'LockConflictError') {
					return
				}
				this.editLockRefusal = e.message
				this.editFormOpen = false
			})
		},

		/**
		 * Close the record edit form without saving.
		 *
		 * @return {void}
		 */
		closeEditForm() {
			this.editFormOpen = false
			this.releaseEditLock()
		},

		/**
		 * Hand back the lock this page took for an edit.
		 *
		 * Fire and forget and never throws: a release that fails must not stop
		 * a form from closing, and the lock has a server-side TTL behind it.
		 * `release()` is a no-op when the viewer does not hold the lock, so
		 * calling it on a page that opened no form takes nothing from anybody.
		 *
		 * @return {Promise<void>} Settles once the release is done (or failed).
		 */
		releaseEditLock() {
			if (!this.lockState || (!this.editLockHeld && !this.lockState.lockedByMe.value)) {
				return Promise.resolve()
			}
			this.editLockHeld = false
			return this.lockState.release().catch(() => {})
		},

		/**
		 * Persist an edit of the record this page is showing.
		 *
		 * Saves through the object store when one is available so the page's own
		 * subscription re-renders with the new values; the store is also what
		 * every other surface reads from, so a direct HTTP write would leave
		 * them showing the pre-edit record until something else refetched.
		 * Falls back to a PUT for consumers with no Pinia.
		 *
		 * Returns the outcome as well as applying it, for the same reason
		 * `onCreateFormConfirm` does: a `#form-dialog` replacement has no ref
		 * on the built-in dialog and would otherwise never learn whether the
		 * save landed. Nothing on the default path consumes the return value.
		 *
		 * @param {object} formData The submitted form values.
		 * @return {Promise<{success?: boolean, data?: object, error?: string}>}
		 */
		async onEditFormConfirm(formData) {
			// `saveObject` picks PUT over POST on the presence of `id`, and an
			// OpenRegister object carries its id in `@self`, not at the top
			// level. Without this the edit would CREATE a duplicate record.
			const dialog = this.$refs.editFormDialog
			if (!this.objectId) {
				// REFUSE rather than save. An empty id does not error — it makes
				// saveObject POST, which silently CREATES A DUPLICATE and leaves
				// the record the user was editing untouched. That presents as
				// "my change did not save", with a new orphan row behind it, and
				// nothing anywhere says so.
				const error = t('nextcloud-vue', 'Cannot save: this record has no id, so the edit would create a duplicate instead of updating it.')
				if (dialog) {
					dialog.setResult({ error })
				}
				return { error }
			}
			const payload = { ...formData, id: this.objectId }
			try {
				const store = this.effectiveObjectStore
				let saved = null
				if (store && typeof store.saveObject === 'function' && this.resolvedObjectType) {
					// Only the keys the form changed are written (a PATCH), so keys
					// the edit form does not show keep their stored value.
					saved = await saveEdited(store, this.resolvedObjectType, this.currentObject || null, payload)
					if (!saved) {
						const err = store.getError?.(this.resolvedObjectType)
						const error = (err && err.message) || t('nextcloud-vue', 'Save failed')
						if (dialog) {
							dialog.setResult({ error })
						}
						return { error }
					}
				} else {
					const [{ default: axios }, { generateUrl }] = await Promise.all([
						import('@nextcloud/axios'),
						import('@nextcloud/router'),
					])
					const url = generateUrl(
						'/apps/openregister/api/objects/{register}/{schema}/{id}',
						{ register: this.register, schema: this.schema, id: this.objectId },
					)
					const res = await axios.put(url, payload)
					saved = (res && res.data) ? res.data : payload
				}
				if (dialog) {
					dialog.setResult({ success: true, id: this.objectId })
				}
				this.editFormOpen = false
				// The release lands before the reload, so the reload reads the
				// record unlocked rather than racing the unlock.
				await this.releaseEditLock()
				/**
				 * @event edited Emitted after the record edit form saves successfully.
				 * @type {object} The saved record.
				 */
				this.$emit('edited', saved)
				this.onLifecycleReload()
				return { success: true, data: saved }
			} catch (e) {
				const error = (e && e.message) || t('nextcloud-vue', 'Save failed')
				if (dialog) {
					dialog.setResult({ error })
				}
				return { error }
			}
		},

		/**
		 * The create form was dismissed without saving — navigate back so the
		 * user is not stranded on an id-less page.
		 *
		 * @return {void}
		 */
		onCreateFormClose() {
			/**
			 * @event create-cancel Emitted when the create form is dismissed.
			 */
			this.$emit('create-cancel')
			if (this.$router) {
				this.$router.back()
			}
		},

		/**
		 * Whether a grid item is a schema-driven `data` widget — rendered via
		 * CnObjectDataWidget with the page's loaded object + the def's overrides.
		 *
		 * @param {object} item Layout item
		 * @return {boolean} true when the matching widget def is `type: 'data'`.
		 */
		isDataWidget(item) {
			return isDataWidgetDef(this.findWidget(item))
		},

		/**
		 * Whether a grid item is the schema-driven `related` widget — rendered via
		 * CnRelatedObjectsWidget with the page's loaded object. One of the two
		 * default body widgets.
		 *
		 * @param {object} item Layout item
		 * @return {boolean} true when the matching widget def is `type: 'related'`.
		 */
		isRelatedWidget(item) {
			return isRelatedWidgetDef(this.findWidget(item))
		},

		/**
		 * Whether a grid item is the `object-geo` widget — rendered via
		 * CnObjectGeoWidget with the page's loaded object so the user can view /
		 * edit the object's `@self.geo` on a map.
		 *
		 * @param {object} item Layout item
		 * @return {boolean} true when the matching widget def is `type: 'object-geo'`.
		 */
		isGeoWidget(item) {
			return isGeoWidgetDef(this.findWidget(item))
		},

		/**
		 * Whether a grid item is a content-only catalog widget (a bare table
		 * renderer with no chrome of its own). These get the titled
		 * CnWidgetWrapper card in the grid (ADR-062); self-chromed catalog
		 * widgets (stat / chart / gauge / tile / …) render bare.
		 *
		 * @param {object} item Layout item.
		 * @return {boolean} true when the widget def's type is content-only.
		 */
		isContentOnlyWidget(item) {
			return isContentOnlyWidgetDef(this.findWidget(item))
		},

		/**
		 * Whether a grid item is a registry "card" widget — a single self-
		 * contained KPI / gauge / delta tile (registry entry `card: true`).
		 * These render bare tile content, so on a detail page they need the
		 * same titled CnWidgetWrapper card chrome the dashboard gives them
		 * (ADR-062: a lone stat must not read as uncarded floating text —
		 * pipelinq contracts / POS).
		 *
		 * @param {object} item Layout item.
		 * @return {boolean} true when the widget def's registry entry is a card.
		 */
		isCardWidget(item) {
			return isCardWidgetDef(this.findWidget(item))
		},

		/**
		 * Debounced dev-mode audit: warn when a grid widget's rendered content
		 * overflows its fixed cell (ADR-062 — the cell is the budget; overflow
		 * is a design bug, never a scroll surface). No-op in production builds.
		 *
		 * @return {void}
		 */
		scheduleCellOverflowAudit() {
			if (process.env.NODE_ENV === 'production') {
				return
			}
			clearTimeout(this._cellAuditTimer)
			this._cellAuditTimer = setTimeout(() => this.auditCellOverflow(), 800)
		},

		/**
		 * Measure every grid cell and console.warn the widget ids whose content
		 * is taller than the cell. Dev aid only — called via
		 * `scheduleCellOverflowAudit`.
		 *
		 * @return {void}
		 */
		auditCellOverflow() {
			if (!this.$el || !this.$el.querySelectorAll) {
				return
			}
			this.$el.querySelectorAll('.grid-stack-item').forEach((cell) => {
				const content = cell.querySelector('.grid-stack-item-content')
				if (!content) {
					return
				}
				if (content.scrollHeight > content.clientHeight + 8) {
					const inner = cell.querySelector('.cn-detail-page__grid-item')
					const label = (inner && inner.getAttribute('aria-labelledby')) || cell.getAttribute('gs-id') || ''
					// eslint-disable-next-line no-console
					console.warn(`[CnDetailPage] widget cell ${label || '(unlabelled)'} content overflows its gridHeight `
						+ `(${content.scrollHeight}px in ${content.clientHeight}px) — enlarge the cell or scope the widget's content (ADR-062).`)
				}
			})
		},

		/**
		 * Whether to render the grid section `<h3>` title above a widget. Only for
		 * consumer-supplied `#widget-<id>` slots (whose content may be bare) — the
		 * built-in widget renderers (data / related / integration / catalog) draw
		 * their own titled card header, so a grid heading would show the title
		 * twice. Honours `item.showTitle === false` to opt out entirely.
		 *
		 * @param {object} item Layout item.
		 * @return {boolean} true when the grid heading should render.
		 */
		showGridTitle(item) {
			if (item.showTitle === false || !this.findWidget(item)) {
				return false
			}
			return Boolean(this.$slots[`widget-${item.widgetId}`] || this.$slots[`widget-${item.widgetId}`])
		},

		/**
		 * The grid section heading for a consumer slot widget — the widget
		 * definition's manifest `title` run through the host translate
		 * function. Returns the raw value untouched when there is none.
		 *
		 * @param {object} item Layout item.
		 * @return {string|undefined} The heading text.
		 */
		gridTitle(item) {
			const title = this.findWidget(item)?.title
			return title ? this.effectiveTranslate(title) : title
		},

		/**
		 * Whether a card widget (stat / gauge / delta) shows the wrapper header.
		 *
		 * These renderers draw their own label from `content.label`, so a header
		 * carrying the same manifest title printed it twice. `showTitle: false`
		 * on the layout item switches it off, the same key and the same meaning
		 * as on the grid `<h3>` (`showGridTitle`).
		 *
		 * @param {object} item Layout item.
		 * @return {boolean} true when the wrapper header renders.
		 */
		showCardTitle(item) {
			if (item.showTitle === false) {
				return false
			}
			const def = this.findWidget(item)
			return def?.title !== undefined || widgetContentOf(def).title !== undefined
		},

		/**
		 * Resolve the widget definition for a layout item. Overrides the
		 * gridLayout mixin's `findWidget` (which only reads the `widgets` prop) so
		 * the materialized default auto-body widgets resolve too. Searches the
		 * effective `bodyGridWidgets`.
		 *
		 * @param {{ widgetId: string }} item Layout item.
		 * @return {object|undefined} The matching widget definition.
		 */
		/**
		 * A widget definition with its `titleWhen` resolved against the record.
		 *
		 * @param {object|null|undefined} def The definition.
		 * @return {object|null|undefined} The definition to hand on.
		 * @spec openspec/specs/widget-title-when/spec.md#requirement-a-widget-title-can-depend-on-the-record
		 */
		titled(def) {
			return withTitleWhen(def, this.titleData)
		},

		findWidget(item) {
			return this.bodyGridWidgets.find((w) => w.id === item.widgetId)
				|| this.findViewWidget(item.widgetId)
				|| undefined
		},

		/**
		 * Read the records `visibilityContext` names for the loaded record. A
		 * late answer for a record the page has left is dropped.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/detail-widgets-visible-when/spec.md#requirement-a-detail-page-can-load-records-a-condition-names
		 * @spec openspec/specs/object-store/spec.md#requirement-a-label-lookup-reuses-a-whole-row-read-in-flight
		 */
		async refreshVisibilityRows() {
			const key = this.visibilityRefsKey
			const refs = this.visibilityRefs
			const seq = ++this.visibilityRowsSeq
			if (refs.length === 0) {
				// Write only on a change, so a page without `visibilityContext`
				// never touches the state its layout could read.
				if (Object.keys(this.visibilityRows).length > 0) {
					this.visibilityRows = {}
				}
				if (this.visibilityRowsFor !== key) {
					this.visibilityRowsFor = key
				}
				return
			}
			if (!this._visibilityRowCache) {
				this._visibilityRowCache = new Map()
			}
			// A label lookup of the same record (a resolve pill) waits for this read.
			let store = null
			try {
				store = this.objectStore || useObjectStore()
			} catch {
				store = null
			}
			const track = store && typeof store.trackWholeRowRead === 'function' ? (read) => store.trackWholeRowRead(read) : null
			const rows = await fetchVisibilityRows(refs, this._visibilityRowCache, track)
			if (seq !== this.visibilityRowsSeq) {
				return
			}
			this.visibilityRows = rows
			this.visibilityRowsFor = key
		},

		/**
		 * Ask the endpoint and source `visibleWhen` conditions of the grid
		 * widgets, once per record. Each is fail-safe: an error hides the widget.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/detail-widgets-visible-when/spec.md#requirement-a-detail-grid-widget-shows-only-while-its-visiblewhen-holds-for-the-record
		 */
		async refreshWidgetConditions() {
			const seq = ++this.widgetConditionSeq
			if (this.remoteWidgetConditionsKey === '') {
				return
			}
			const [, entries] = JSON.parse(this.remoteWidgetConditionsKey)
			const ctx = { objectId: this.objectId, object: this.widgetVisibilityData || undefined, remoteReads: this.recordConditionReads(this.objectId) || undefined }
			const answers = {}
			await Promise.all(entries.map(async ([id, cond]) => {
				answers[id] = await evaluateVisibleWhen(cond, ctx)
			}))
			if (seq === this.widgetConditionSeq) {
				this.widgetConditionAnswers = answers
			}
		},

		/**
		 * The endpoint and source condition reads of this version of the record,
		 * shared by the grid's conditions and the tab stacks on the page. A case
		 * page asked `cases/{id}/completeness` and `case-types/{id}/terms` twice
		 * per open: once for a tab stack as it mounted, once for the grid when
		 * the case type arrived. A new map starts when the record or its
		 * `@self.updated` changes, so a saved record is asked again. A refused
		 * read is forgotten (see `rememberedRead`).
		 *
		 * @param {string|number|null|undefined} objectId The record the caller evaluates.
		 * @return {Map<string, Promise<unknown>>|null} The map, or null for another record.
		 * @spec openspec/specs/visible-when-reads/spec.md#requirement-a-detail-page-and-its-tab-stacks-ask-a-records-condition-once-per-version
		 */
		recordConditionReads(objectId) {
			if (objectId === undefined || objectId === null || objectId === '' || String(objectId) !== String(this.objectId || '')) {
				return null
			}
			const updated = this.resolvedSelf && this.resolvedSelf.updated ? String(this.resolvedSelf.updated) : ''
			const key = `${this.register}|${this.schema}|${objectId}|${updated}`
			if (!this._conditionReads || this._conditionReads.key !== key) {
				this._conditionReads = { key, memo: new Map() }
			}
			return this._conditionReads.memo
		},

		/**
		 * Drop the items that draw nothing, then close the rows they freed —
		 * `float: true` leaves the item below pinned under a gap nobody owns.
		 * Skipped when nothing was dropped, so an authored gap survives.
		 *
		 * @param {Array<object>} items The authored layout items.
		 *
		 * @return {Array<object>} What the grid should render.
		 */
		closeDroppedRows(items) {
			const drawable = items.filter((item) => this.layoutItemCanDraw(item))
			if (drawable.length === items.length) {
				return drawable
			}

			return compactLayoutRows(drawable)
		},

		/**
		 * Whether a side entry belongs beside the open body tab: an entry with
		 * `tabs` (tab ids) shows only while one of them is open; an entry with
		 * `notTabs` stands aside while one of those is open (a tab that draws
		 * the side column as its own, DqZaakAssistent); an entry with neither
		 * shows beside every tab. Edit mode shows them all.
		 *
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-side-card-can-follow-the-open-tab
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-side-card-can-stand-aside-for-a-tab
		 * @param {object} widget The side entry's definition.
		 * @return {boolean}
		 */
		sideWidgetOnTab(widget) {
			return this.editingBody || onTab(widget, this.activeBodyTab)
		},

		/**
		 * Whether a side column widget shows: always in edit mode or without a
		 * `visibleWhen`, else while it holds for the record and the records
		 * `visibilityContext` names, read by the same `detailWidgetVisible` the
		 * body grid uses (local field conditions, `@context.<name>.*`, and the
		 * answers of endpoint and source conditions).
		 *
		 * @param {object} widget A side column widget definition.
		 * @return {boolean}
		 * @spec openspec/specs/detail-page/spec.md#requirement-a-side-column-widget-shows-only-while-its-visiblewhen-holds
		 */
		sideWidgetVisible(widget) {
			if (this.editingBody || widget.visibleWhen === undefined || widget.visibleWhen === null) {
				return true
			}
			return detailWidgetVisible(widget, this.widgetVisibilityData, {
				pending: this.visibilityRowsPending,
				answers: this.widgetConditionAnswers,
			})
		},

		/**
		 * Whether a layout item has anything to draw, so a grid cell is worth
		 * spending on it.
		 *
		 * A widget whose definition carries `visibleWhen` draws only while the
		 * condition holds for the record (see `detailWidgetVisible`).
		 *
		 * Beyond that, TWO widget types are judged, and no others.
		 *
		 * `integration`, in the case where nothing can ever appear: a leaf from
		 * another app that is not registered, with no `requiredApp` to fall back
		 * on. A cross-app feature is normally optional — humaniq's hours leaf on a
		 * dossiq case — and without this the host still renders its wrapper, so the
		 * absent app costs a bordered, full-height ghost card in the grid. An app
		 * nobody installed should cost nothing.
		 *
		 * A widget that declares `requiredApp` is KEPT: the host answers a missing
		 * app with a set-up state, which is content, and hiding it would turn an
		 * actionable "install humaniq" into silence.
		 *
		 * `presence`, whenever nobody else is on the record. A runtime fact that
		 * flips both ways, so the host holds the subscription (see setup) and the
		 * row returns the moment somebody arrives.
		 *
		 * Deliberately NOT generalised to "anything that resolves to nothing".
		 * A `custom` widget whose `#widget-<id>` slot is missing also draws an
		 * empty host, but that is a WIRING FAULT rather than an absent optional
		 * feature, and quietly dropping it would hide the bug instead of showing
		 * it — CnPageRenderer's split pane forwards no slots, which is exactly
		 * that fault and wants fixing, not concealing.
		 *
		 * The widget the header holds (`headerWidget`) draws nothing here
		 * either: it is already drawn in the header.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps-2/spec.md#requirement-a-detail-header-can-be-a-card-that-holds-a-widget
		 * @param {object} item A layout item.
		 * @return {boolean} False only when the item provably draws nothing.
		 */
		layoutItemCanDraw(item) {
			// In edit mode nothing is hidden: an author has to see the placement to
			// move or delete it, and a widget that vanished from the editor while
			// staying in the manifest would be unmanageable.
			if (this.editingBody) {
				return true
			}
			// The widget the header holds (`headerWidget`) is drawn there, so
			// its grid cell would be the same widget twice.
			if (this.headerWidgetDef !== null && item.widgetId === this.headerWidgetDef.id) {
				return false
			}
			const widget = this.findWidget(item)
			if (!widget) {
				return true
			}
			// The widget's own `visibleWhen`, read against the record and the
			// records `visibilityContext` names (a case's case type). Without
			// one the widget shows, as it always did, and the layout takes no
			// dependency on the record: a page without conditions re-lays out
			// exactly as often as before.
			if (widget.visibleWhen !== undefined && widget.visibleWhen !== null
				&& !detailWidgetVisible(widget, this.widgetVisibilityData, {
					pending: this.visibilityRowsPending,
					answers: this.widgetConditionAnswers,
				})) {
				return false
			}
			// The board look shows the activity as the History tab. When a tabs
			// widget already holds it, it is not also a body section.
			if (this.isBoard && isActivityWidget(widget) && this.tabbedWidgetIds.has(widget.id)) {
				return false
			}
			// Presence is empty almost always, and no attribute can reclaim its
			// row: GridStack floors `sizeToContent` at the item's `gs-min-h`.
			if (widget.type === 'presence') {
				return (this.presentOthers || []).length > 0
			}
			if (widget.type !== 'integration') {
				return true
			}
			const requiredApp = widget.requiredApp || (widget.content || {}).requiredApp || ''
			if (requiredApp !== '' && !isAppInstalled(requiredApp)) {
				return true
			}
			if (typeof this.getRegistryProvider !== 'function') {
				return true
			}
			return !!this.getRegistryProvider(widget.integrationId)
		},

		/**
		 * Build the default body grid for the schema-driven auto-body: a full-width
		 * Data widget with the Related-objects widget beneath it. Materialized once
		 * (lazily) so the geometry is a mutable, reactive array the user can drag /
		 * resize in edit mode. Both widgets carry `showTitle: false` because they
		 * render their own card chrome.
		 */
		materializeAutoBody() {
			// One source of truth (shared with the Buildiq edit button's
			// "eject" on edit) so the in-memory default and the manifest-ejected
			// default are identical. The data widget's content carries the page's
			// register/schema so its per-property editor can resolve the schema
			// (empty on legacy objectType-only mounts → the editor falls back to
			// the injected `cnObjectContext`).
			const grid = defaultDetailGrid({
				register: this.register || '',
				schema: this.schema || '',
				showRelated: this.showRelatedObjects,
			})
			// Drop the Data widget when there's no schema to render (the helper
			// always includes it; the auto-body only shows it with a schema).
			//
			// This can happen because the schema HAS NOT ARRIVED YET, not
			// because there is none: `schemaDrivenFetch` fires fetchObject and
			// fetchSchema in parallel, and this body materializes as soon as
			// `shouldRenderAutoBody` turns true — which tests `currentObject`
			// and NOT `currentSchema`. When the object wins that race the Data
			// widget is filtered out, and because the body materializes only
			// once (`if (active && !this.autoBodyLayout)`) and resets only when
			// `resolvedObjectType` changes, the schema landing a moment later
			// never puts it back.
			//
			// The symptom is a detail page showing its title and Related panel
			// with EVERY declared scalar field missing, intermittently, on
			// identical code — shillinq#1073, where the object fetch returned
			// 200 carrying the values the page then did not render.
			//
			// `dataWidgetDeferred` records that this filtering was provisional
			// so the watcher below can re-materialize exactly once, when the
			// schema arrives. It is deliberately NOT a plain "re-materialize if
			// the data widget is absent": a body the user has edited must not
			// have the widget silently restored underneath them.
			this.dataWidgetDeferred = !this.currentSchema
			if (!this.currentSchema) {
				grid.widgets = grid.widgets.filter((w) => w.widgetId !== 'data')
				grid.layout = grid.layout.filter((l) => l.widgetId !== 'data')
			}
			this.autoBodyWidgets = grid.widgets
			this.autoBodyLayout = grid.layout
		},

		/**
		 * Persist a drag/resize from the body grid. For the default auto-body the
		 * new geometry is kept locally so the move sticks; for an explicit `layout`
		 * prop the change is emitted upward (`layout-change` + `update:layout`) for
		 * the manifest renderer / host to persist.
		 *
		 * @param {Array} updated The new layout array from CnDashboardGrid.
		 *
		 * @event layout-change Emitted with the updated body-grid layout. The
		 *   sibling `update:layout` event is also emitted so `:layout.sync`
		 *   consumers stay in sync.
		 */
		onBodyLayoutChange(updated) {
			if (this.hasGridLayout) {
				// Config-backed grid (manifest editor, ADR-041): the `layout` prop is
				// the SAME array the working manifest holds (the route-sentinel
				// resolver is reference-preserving), so write the new geometry back
				// onto its items in place — Save page then persists the resize.
				for (const u of updated) {
					const item = this.layout.find((l) => String(l.id) === String(u.id))
					if (item) {
						item.gridX = u.gridX
						item.gridY = u.gridY
						item.gridWidth = u.gridWidth
						item.gridHeight = u.gridHeight
					}
				}
			} else {
				// In-memory default grid — keep the new geometry locally so the move
				// sticks for the session (un-customised page, nothing to persist).
				this.autoBodyLayout = updated
			}
			/**
			 * @event layout-change Emitted when a body-grid widget is dragged or
			 *   resized. Payload is the updated layout array.
			 * @type {Array}
			 */
			this.$emit('layout-change', updated)
			// Description goes ABOVE `@event`, not inline after it:
			// vue-docgen-api's event-name splitter stops at the first `:`, so
			// `@event update:layout <description>` is read as one long event
			// NAME and the generated docs show an empty description.
			/**
			 * Sibling of `layout-change` so `v-model:layout` consumers stay in
			 * sync.
			 *
			 * @event update:layout
			 * @type {Array}
			 */
			this.$emit('update:layout', updated)
		},

		/**
		 * The registered config FORM for a grid item's widget type, or null.
		 * Used to gate the per-widget configure cog (only configurable widgets
		 * show one) in Buildiq edit mode.
		 *
		 * @param {object} item Layout item
		 * @return {object|null} The form component, or null.
		 */
		registryFormFor(item) {
			const def = this.findWidget(item)
			if (!def || !def.type) {
				return null
			}
			const entry = getWidgetTypeEntry(def.type)
			return (entry && entry.form) || null
		},

		/**
		 * Whether a body grid cell mounts its widget at once rather than when
		 * it nears the screen: the widget or its placement says `eager: true`,
		 * the grid is being edited, or the cell's authored top lies within the
		 * first viewport height, so the cards in view on open draw in the
		 * first paint.
		 *
		 * @param {object} item Layout item.
		 * @param {object} section The grid section the item is drawn in.
		 * @return {boolean} true when the cell mounts its content at once.
		 */
		gridCellEager(item, section) {
			if (item.eager === true || section.editable || this.findWidget(item)?.eager === true) {
				return true
			}
			if (typeof window === 'undefined' || !window.innerHeight) {
				return true
			}
			const top = (Number(item.gridY) || 0) * GRID_CELL_HEIGHT
			return top < window.innerHeight
		},

		/**
		 * The height an empty size-to-content cell holds while its widget waits
		 * to mount: its authored rows, so GridStack does not collapse the row
		 * and then jump when the content arrives.
		 *
		 * @param {object} item Layout item.
		 * @return {number} Height in pixels.
		 */
		gridCellMinHeight(item) {
			return Math.max(1, Number(item.gridHeight) || 1) * GRID_CELL_HEIGHT
		},

		/**
		 * Whether a grid item shows the configure cog: the page is in edit
		 * mode and the item resolves to a widget definition. Not gated on a
		 * registered form: the style editor modal handles a type without one
		 * (title, icon, style, delete), and the delete is what a custom widget
		 * or an integration leaf needs the cog for.
		 *
		 * @param {object} item Layout item.
		 * @return {boolean} true when the cog renders.
		 */
		showsCog(item) {
			return this.editingBody === true && Boolean(this.findWidget(item))
		},

		/**
		 * The registered RENDERER for a grid item's content-driven catalog
		 * widget type (stat / chart / delta / gauge / object-list / …), or null.
		 * Integration widgets resolve separately; the `data` renderer needs
		 * object context the slot supplies, so it is excluded from this generic
		 * fallback.
		 *
		 * @param {object} item Layout item
		 * @return {object|null} The renderer component, or null.
		 */
		registryRendererFor(item) {
			return resolveRegistryRenderer(this.findWidget(item), this.cnRegistry)
		},

		/**
		 * The stored content/config blob for a grid item's catalog widget
		 * (passed to its renderer).
		 *
		 * @param {object} item Layout item
		 * @return {object} The widget def's `content`, or an empty object.
		 */
		widgetContentFor(item) {
			return widgetContentOf(this.findWidget(item))
		},

		/**
		 * Resolve the effective title for a grid widget.
		 *
		 * A title-owning widget type (registry `ownsTitle`, e.g. `related`) keeps
		 * its editable title in `content.title` — its config sub-form owns the
		 * title field and the generic chrome title input is hidden. For those,
		 * `content.title` MUST win over the chrome `def.title`, otherwise a
		 * non-empty seed title (e.g. the default detail grid seeds the related
		 * widget with `title: 'Related'`) permanently shadows the user's edit and
		 * the title can never be changed. For every other type the chrome
		 * `def.title` is authoritative, falling back to `content.title`. Empty
		 * resolves to `undefined` so the widget renders its own default label.
		 *
		 * @param {object} item Layout item.
		 * @return {string|undefined} The title to render, or undefined for the default.
		 */
		widgetDisplayTitle(item) {
			return widgetTitleOf(this.findWidget(item))
		},

		/**
		 * Open the per-widget style/config editor for a grid item (cog click).
		 *
		 * @param {object} item Layout item to configure.
		 */
		configureWidget(item) {
			this.configWidgetId = item.widgetId
			this.showWidgetConfig = true
		},

		/**
		 * Persist the editor's changes onto the matching widget definition IN
		 * PLACE (so an injected in-place manifest editor picks them up), close
		 * the modal, and emit `widget-config-change` for consumers that persist
		 * the page config themselves.
		 *
		 * @param {object} edited The widget object mutated by the editor.
		 *
		 * @event widget-config-change Emitted after a widget's config is saved.
		 * @type {object}
		 */
		onWidgetConfigSave(edited) {
			const def = this.bodyGridWidgets.find((w) => w.id === this.configWidgetId)
			if (def) {
				if (edited.title !== undefined) {
					def.title = edited.title
				}
				if (edited.content !== undefined) {
					def.content = edited.content
				}
				def.styleConfig = edited.styleConfig || {}
			}
			this.showWidgetConfig = false
			/**
			 * @event widget-config-change Emitted after a grid widget's config is
			 * saved via the cog editor, or after the widget is removed (payload
			 * null). Consumers persist the updated page/widget config.
			 * @type {object|null}
			 */
			this.$emit('widget-config-change', def || null)
		},

		/**
		 * Delete from inside the editor — drop the widget def + its layout
		 * placement and close.
		 *
		 * @param {object} _w The widget the editor wants deleted (unused; routed
		 *   by `configWidgetId`).
		 *
		 * @event widget-config-change Emitted after the widget is removed.
		 * @type {null}
		 */
		onWidgetConfigDelete(_w) {
			const id = this.configWidgetId
			// Drop from whichever pair backs the active grid: the explicit
			// `layout`/`widgets` props (manifest grid page) or the materialized
			// default auto-body arrays.
			const widgetArr = this.hasGridLayout ? this.widgets : this.autoBodyWidgets
			const layoutArr = this.hasGridLayout ? this.layout : this.autoBodyLayout
			if (Array.isArray(widgetArr)) {
				const wIdx = widgetArr.findIndex((w) => w.id === id)
				if (wIdx !== -1) {
					widgetArr.splice(wIdx, 1)
				}
			}
			if (Array.isArray(layoutArr)) {
				const lIdx = layoutArr.findIndex((l) => l.widgetId === id)
				if (lIdx !== -1) {
					layoutArr.splice(lIdx, 1)
				}
			}
			this.showWidgetConfig = false
			this.$emit('widget-config-change', null)
		},

		/**
		 * Push pageKind + objectUuid + register/schema context into the
		 * reactive cnAiContext holder so the AI Chat Companion knows
		 * what object the user is viewing.
		 */
		pushAiContext() {
			if (!this.cnAiContext) {
				return
			}
			const resolved = this.resolvedSidebar || {}
			this.cnAiContext.pageKind = 'detail'
			this.cnAiContext.objectUuid = this.objectId ? String(this.objectId) : undefined
			this.cnAiContext.registerSlug = resolved.register || this.register || this.sidebarProps?.register || undefined
			this.cnAiContext.schemaSlug = resolved.schema || this.schema || this.resolvedObjectType || this.sidebarProps?.schema || undefined
		},

		/**
		 * Refresh the provided `cnObjectContext` ref so detail-page abstract
		 * widgets can resolve `@objectId` / `@object.<field>` filter tokens
		 * against the current object, and hand back an object they saved
		 * (`setObject`). No-op when setup() didn't expose the ref
		 * (standalone / read-only mounts).
		 */
		syncObjectContext() {
			if (!this.cnObjectContextRef) {
				return
			}
			const resolved = this.resolvedSidebar || {}
			this.cnObjectContextRef.value = {
				objectId: this.objectId !== undefined && this.objectId !== null ? String(this.objectId) : null,
				object: this.currentObject || null,
				register: resolved.register || this.register || this.sidebarProps?.register || '',
				schema: resolved.schema || this.schema || this.resolvedObjectType || this.sidebarProps?.schema || '',
				context: this.visibilityRowsPending ? null : (this.visibilityRows || null),
				setObject: (object) => this.setCurrentObject(object),
			}
		},

		/**
		 * Pushes the resolved sidebar config into the
		 * `objectSidebarState` provide/inject channel for the host
		 * App's mounted `<CnObjectSidebar>` to consume.
		 *
		 * Object form fields take precedence over `sidebarProps` for
		 * any field they declare; `sidebarProps` continues to fill
		 * fields the Object form omits, preserving back-compat.
		 *
		 * Suppression (`show: false` or `enabled: false`) clears
		 * `tabs` so a hidden detail page does not leak prior tab
		 * state to the next mount.
		 *
		 * @spec openspec/specs/index-page/spec.md
		 */
		syncSidebarState() {
			if (!this.hasExternalSidebar) {
				return
			}
			this.warnIfDeprecatedSidebarShape()
			// During a background refresh (content stays in place — see
			// `hasLoadedOnce`), a transient loading-driven `enabled: false`
			// must NOT tear down the sidebar. Hosts commonly bind
			// `:sidebar="{ enabled: !loading }"`, so without this guard every
			// refresh unmounts the host's CnObjectSidebar and re-fetches all
			// its sub-resources (files/notes/tags/tasks/audit). Skip the sync
			// while refreshing; the `loading` watcher re-syncs once it settles.
			if (this.loading && this.hasLoadedOnce) {
				return
			}
			const r = this.resolvedSidebar
			// A record held back for its access purpose shows nothing in the sidebar either.
			const hasRecord = !this.objectNotFound && !this.awaitingObject && !this.contentWithheld
			if (this.sidebarActive && hasRecord && this.resolvedObjectType && this.objectId) {
				const merged = this.mergeSidebarSources(r)
				// Seed `open` only on the inactive→active edge (first activation
				// of this object). Subsequent syncs must NOT clobber it, otherwise
				// the user's close/toggle would be undone on the next reactive
				// change. The shared channel owns `open` after seeding.
				//
				// `sidebarSeeded` used to be written here and never read, so
				// `open` went into assignSidebarState() on EVERY sync and the
				// paragraph above described behaviour the code did not have. A
				// detail page emits several syncs while it hydrates (the object
				// resolves, then the schema), and each one reset `open` to the
				// prop default — reclosing a sidebar the user had just opened.
				// Downstream that made openbuild's e2e race the UI: the tab was
				// clicked and its panel was hidden again before the assertion
				// ran (openbuild#268 — "resolves 30×, hidden").
				const seedOpen = (this.sidebarSeeded === false)
				if (seedOpen) {
					this.sidebarSeeded = true
				}
				// Manifest-driven open-enum tabs (forwarded to the host
				// app's mounted CnObjectSidebar via inject). When the
				// top-level `sidebarTabs` prop is non-empty it provides
				// the tabs (manifest pattern); otherwise the merged
				// `sidebar.tabs` / `sidebarProps.tabs` legacy paths win.
				// Falls back to `undefined` so the host's CnObjectSidebar
				// renders its built-in tab set.
				const tabs = (this.effectiveSidebarTabs && this.effectiveSidebarTabs.length > 0)
					? this.effectiveSidebarTabs
					: merged.tabs
				this.assignSidebarState({
					active: true,
					// Omitted after the seeding sync — assignSidebarState()
					// only writes the keys it is given, so leaving `open` out
					// preserves whatever the shared channel currently holds.
					...(seedOpen ? { open: this.sidebarOpen } : {}),
					objectType: this.resolvedObjectType,
					objectId: this.objectId,
					// The loaded object, so coordinate-blind sidebar-tab widgets
					// (the `data` / `metadata` built-ins) receive it as `objectData`
					// — the hoisted sidebar is a CnAppRoot sibling, not a
					// CnDetailPage child, so it can't inject our object context.
					object: this.resolvedObject || null,
					// The resolved schema OBJECT (not the slug), which the `data`
					// built-in (CnObjectDataWidget) needs alongside `objectData`.
					schemaObject: this.currentSchema || null,
					title: merged.title || this.title || '',
					subtitle: merged.subtitle || this.subtitle || '',
					register: merged.register || this.register || '',
					schema: merged.schema || this.schema || '',
					hiddenTabs: merged.hiddenTabs || [],
					tabs,
					// ADR-019. `config.sidebar.useRegistry` reaches
					// `resolvedSidebar` intact — the Object branch returns
					// `{show, enabled, ...cfg}` — and survives
					// mergeSidebarSources(), which spreads `resolved` before
					// its own field list. It was simply never published here,
					// so the host's CnObjectSidebar always saw the prop default
					// `false` and rendered its BACKWARDS-COMPATIBLE branch: the
					// five hard-coded built-in tabs (files, notes, tags, tasks,
					// audit-trail) instead of one tab per registered provider.
					//
					// The declaration therefore did nothing at all. Measured on
					// decidiq run 32702211376, whose MeetingIntegrations page
					// sets `config.sidebar.useRegistry: true`:
					//
					//   JS registry carries every expected provider   passed
					//   every component leaf has a tab + widget       passed
					//   OCS caps and JS registry agree               passed
					//   providers the server reports available          10
					//   tabs the sidebar rendered                        5
					//
					// Five, exactly, because that is the fallback branch. Every
					// app whose manifest opts a page into the registry sidebar
					// has been getting the built-ins.
					//
					// `excludeIntegrations` rides the same channel and was
					// dropped for the same reason; without it a page cannot
					// suppress a provider it does not want.
					useRegistry: merged.useRegistry === true,
					excludeIntegrations: merged.excludeIntegrations || [],
					// The tab the address asks for, and the way back. The
					// sidebar lives outside this component's tree (the host
					// mounts it at NcContent level), so the address and the
					// tab strip can only meet on this shared channel.
					...(this.tabInAddress && !this.bodyTabsOwnAddress
						? { requestedTab: this.requestedTabFromAddress(), onTabChange: this.onSidebarTabChange }
						: {}),
				})
			} else {
				this.assignSidebarState({ active: false, tabs: undefined })
				// Re-arm the seed so the next activation re-applies `sidebarOpen`.
				this.sidebarSeeded = false
			}
		},

		/**
		 * Apply fields onto the shared `objectSidebarState` only when they
		 * actually change. Writing the same logical value — notably a fresh
		 * `[]` for `hiddenTabs` when none is configured — would otherwise put
		 * a new array reference on the reactive object every call and trigger
		 * a host re-render. That churn fed an infinite render loop: the host
		 * App re-renders on the new `hiddenTabs` ref → its `<router-view>`
		 * re-renders the routed detail page → the page's inline `:sidebar`
		 * prop re-fires this sync → repeat. Arrays are compared shallowly so
		 * an equivalent array is treated as unchanged.
		 *
		 * @param {object} fields Partial `objectSidebarState` to apply.
		 */
		assignSidebarState(fields) {
			const state = this.objectSidebarState
			for (const key of Object.keys(fields)) {
				const next = fields[key]
				const cur = state[key]
				if (Array.isArray(next) && Array.isArray(cur)
					&& next.length === cur.length
					&& next.every((v, i) => v === cur[i])) {
					continue
				}
				if (cur !== next) {
					state[key] = next
				}
			}
		},

		/**
		 * Merge the Object-form `sidebar` fields with the legacy
		 * `sidebarProps` fields. Object form wins on conflict; first
		 * conflict per instance fires a one-shot console.warn naming
		 * the conflicting fields.
		 *
		 * @param {object} resolved Pre-normalised sidebar config object.
		 * @return {object} Merged config — Object form fields override
		 *   sidebarProps fields where both are set.
		 */
		mergeSidebarSources(resolved) {
			const objectForm = (this.sidebar && typeof this.sidebar === 'object') ? this.sidebar : null
			const props = this.sidebarProps || {}
			const merged = {
				title: objectForm?.title ?? props.title,
				subtitle: objectForm?.subtitle ?? props.subtitle,
				register: objectForm?.register ?? props.register,
				schema: objectForm?.schema ?? props.schema,
				hiddenTabs: objectForm?.hiddenTabs ?? props.hiddenTabs,
				tabs: objectForm?.tabs ?? props.tabs,
			}
			if (objectForm && !this.__sidebarConflictWarned) {
				const overlap = ['title', 'subtitle', 'register', 'schema', 'hiddenTabs', 'tabs']
					.filter((field) => objectForm[field] !== undefined && props[field] !== undefined)
				if (overlap.length > 0) {
					// eslint-disable-next-line no-console -- a deliberate warning to the developer integrating this component
					console.warn(`[CnDetailPage] :sidebar (Object) and :sidebarProps both set ${overlap.join(', ')}; the :sidebar values win. Move all fields to :sidebar to silence this warning.`)
					this.__sidebarConflictWarned = true
				}
			}
			// Re-anchor `resolved` for the contract — callers expect
			// the returned object to reflect the normalised shape.
			return { ...resolved, ...merged }
		},

		/**
		 * Log a one-shot deprecation warning when the legacy Boolean
		 * form of the `sidebar` prop is observed. Tracked via a
		 * non-reactive instance flag so subsequent renders/toggles
		 * don't spam the console.
		 */
		warnIfDeprecatedSidebarShape() {
			if (typeof this.sidebar !== 'boolean') {
				return
			}
			if (this.__sidebarBooleanWarned) {
				return
			}
			this.__sidebarBooleanWarned = true

			// eslint-disable-next-line no-console -- a deliberate warning to the developer integrating this component
			console.warn('[CnDetailPage] :sidebar=Boolean is deprecated; pass an Object — see docs/components/cn-detail-page.md for the new shape.')
		},
	},
}
</script>

<!-- Styles in css/detail-page.css -->
