// CSS — auto-imported so consumers get styles with components
import './css/index.css'
// Dashboard widget catalog — bare side-effect import so the widget types
// self-register whenever this barrel is imported. This MUST live in the barrel
// itself (which is always included when a consumer imports anything from it):
// the equivalent import in components/index.js is dropped by `sideEffects`
// tree-shaking (ADR-061) when a consumer's used symbols never reach that
// sub-barrel, which collapses the Add-Widget picker to only the few types the
// consumer imports directly. The aggregator IS `sideEffects`-listed, so a bare
// import of it here is retained. Consumers on a bundler that still strips it can
// additionally call `registerBuiltinDashboardWidgets()` at bootstrap.
import './components/CnWidgetGrid/registerDashboardWidgets.js'

// Re-export every Nc* component from @nextcloud/vue so consumer apps
// can import all Nextcloud-Vue + Conduction components from a single
// barrel, per ADR-004: "NEVER import from @nextcloud/vue directly —
// use @conduction/nextcloud-vue which re-exports all". Wildcard form
// is intentional so the barrel stays in sync without per-component
// edits when @nextcloud/vue adds new components. check-docs.js skips
// `export *` (its regex only matches the named-export form), so no
// docs are required for these pass-through re-exports — the source
// of truth is the upstream @nextcloud/vue documentation.
export * from '@nextcloud/vue'

// Override @nextcloud/vue's NcSelectTags with a fixed version. An explicit
// named export shadows the same name coming from the `export *` above, so
// every consumer importing `NcSelectTags` from this barrel transparently gets
// the corrected component (tolerant systemtags fetch + consumer `:options`
// honoured). See src/components/NcSelectTags/.
export { default as NcSelectTags } from './components/NcSelectTags/NcSelectTags.js'

// Components
export {
	CnActionAuthMatrix,
	CnActionButtons,
	CnActionDialog,
	CnActionsBar,
	CnActionsMenu,
	CnActionTilesWidget,
	CnAddressSearch,
	CnAddWidgetModal,
	CnAdminActionCard,
	CnAdminSettingsShell,
	CnAdvancedFormDialog,
	CnAiFeaturesWidget,
	CnApiReference,
	CnAppLoading,
	CnAppNav,
	CnAppRoot,
	CnAppTile,
	CnAppTilesWidget,
	CnAppTilesWidgetForm,
	CnAppTileWidget,
	CnAppTileWidgetForm,
	CnAssignDialog,
	CnAttentionFlagWidget,
	CnAudioCapture,
	CnAuditTrailCard,
	CnAuditTrailWidget,
	CnBannerWidget,
	CnBlockListEditor,
	CnBoardView,
	CnBodySections,
	CnBreadcrumbs,
	CnBuildiqEditButton,
	CnBulkEditDialog,
	CnBulkJobProgress,
	CnCalendarWidget,
	CnCalendarWidgetForm,
	CnCameraCapture,
	CnCapabilityTable,
	CnCard,
	CnCardGrid,
	CnCardNotices,
	CnCellRenderer,
	CnChartWidget,
	CnChartWidgetForm,
	CnChatPage,
	CnChecklistRunWidget,
	CnChecklistWidget,
	CnChildRecordsField,
	CnChipListManager,
	CnChipsFieldWidget,
	CnChoiceCards,
	CnChoiceMatrix,
	CnChoicePickerWidget,
	CnCodeFrame,
	CnCodeWidget,
	CnColorPicker,
	CnCommandPalette,
	CnCompareWidget,
	CnConditionGroupEditor,
	CnConditionListEditor,
	CnConfigurationCard,
	CnConfigurationStore,
	CnConflictResolveCard,
	CnConnectionsPanel,
	CnContactCasesWidget,
	CnContactCreate,
	CnContactPicker,
	CnContactsCard,
	CnContactsTab,
	CnContainerWidget,
	CnContainerWidgetForm,
	CnContextMenu,
	CnConversationThread,
	CnConversationWidget,
	CnCopyDialog,
	CnCountdownWidget,
	CnCountdownWidgetForm,
	CnCreateFormWidget,
	CnCredentials,
	CnCronField,
	CnDashboardGrid,
	CnDashboardIcon,
	CnDashboardPage,
	CnDashTileWidget,
	CnDashTileWidgetForm,
	CnDataMatrix,
	CnDataMatrixWidget,
	CnDataTable,
	CnDateAxisView,
	CnDateRangePicker,
	CnDecisionListWidget,
	CnDeckCardCreate,
	CnDeckCardPicker,
	CnDeleteDialog,
	CnDeltaWidget,
	CnDeltaWidgetForm,
	CnDependencyMissing,
	CnDetailCard,
	CnDetailGrid,
	CnDetailPage,
	CnDetailWidgetHost,
	CnDeviceFramesWidget,
	CnDialog,
	CnDialogActions,
	CnDialogHeader,
	CnDisplayScreen,
	CnDividerWidget,
	CnDividerWidgetForm,
	CnDocumentReviewList,
	CnDocumentReviewWidget,
	CnDuplicateWarning,
	CnDurationField,
	CnEditActionsModal,
	CnEditDataModal,
	CnEditMenuModal,
	CnEditPagesModal,
	CnEditSettingsModal,
	CnEditSetupModal,
	CnEditSidebarModal,
	CnEditSupportModal,
	CnEditWalkthroughModal,
	CnEmailCard,
	CnEmailLinkDialog,
	CnEmailTab,
	CnEnvironmentBanner,
	CnEventsCard,
	CnExpandableRow,
	CnExportsWidget,
	CnExportWizard,
	CnFacetSidebar,
	CnFactsWidget,
	CnFavouriteToggle,
	CnFeaturesAndRoadmapLink,
	CnFeaturesAndRoadmapPage,
	CnFeaturesAndRoadmapSidebar,
	CnFeaturesAndRoadmapView,
	CnFeaturesTab,
	CnFeatureToggles,
	CnFederationStatus,
	CnFieldCatalogueDialog,
	CnFieldGroupsWidget,
	CnFieldHelper,
	CnFieldListWidget,
	CnFileField,
	CnFileManager,
	CnFilePair,
	CnFilePreview,
	CnFilesBrowser,
	CnFilesCard,
	CnFilesPage,
	CnFilesWidget,
	CnFilesWidgetForm,
	CnFilterBar,
	CnFlowDetail,
	CnFlowEditorPage,
	CnFlowIndexPage,
	CnFlowRunsWidget,
	CnFlowRunsWidgetForm,
	CnFlowSidebar,
	CnFlowsPage,
	CnFlowStepList,
	CnFlowStepOutcomes,
	CnFlowViewSwitch,
	CnFolderSidebar,
	CnFolderTree,
	CnFollowToggle,
	CnFormBuilder,
	CnFormDialog,
	CnFormWidgetBase,
	CnGanttView,
	CnGaugeWidget,
	CnGaugeWidgetForm,
	CnGeoCaptureField,
	CnGraphCanvas,
	CnGroupedCardsWidget,
	CnGroupedMenu,
	CnGuardianHome,
	CnHandoffAction,
	CnHeaderWidget,
	CnHeaderWidgetForm,
	CnIcon,
	CnIconBrowser,
	CnIconColorPicker,
	CnIconPicker,
	CnImageWidget,
	CnImageWidgetForm,
	CnIndexListWidget,
	CnIndexPage,
	CnIndexSidebar,
	CnInfoWidget,
	CnIntegrationCard,
	CnIntegrationTab,
	CnIntegrationWidget,
	CnIntegrationWidgetGrid,
	CnInteractionFormWidget,
	CnItemCard,
	CnJourney,
	CnJourneyDialog,
	CnJourneyReviewList,
	CnJsonViewer,
	CnKbSearchWidget,
	CnKpiGrid,
	CnLabelWidget,
	CnLabelWidgetForm,
	CnLanguageSwitch,
	CnLeafDependencySettings,
	CnLeafMountHost,
	CnLifecycleActions,
	CnLinkButtonWidget,
	CnLinkButtonWidgetForm,
	CnLinkedWidget,
	CnLinksWidget,
	CnLinksWidgetForm,
	CnLockedBanner,
	CnLockIndicator,
	CnLogsPage,
	CnMacrosWidget,
	CnMailTab,
	CnMapWidget,
	CnMarkdownEditor,
	CnMarkdownWidget,
	CnMarkdownWidgetForm,
	CnMarkGridWidget,
	CnMassActionBar,
	CnMassActionDialog,
	CnMassCopyDialog,
	CnMassDeleteDialog,
	CnMassExportDialog,
	CnMassImportDialog,
	CnMenuItemEditor,
	CnMenuWidget,
	CnMenuWidgetForm,
	CnMetadataTab,
	CnNavCardGrid,
	CnNcDashboardList,
	CnNcDashboardQuickCreate,
	CnNcDashboardWidgetForm,
	CnNcWidgetGridPicker,
	CnNcWidgetWidget,
	CnNextStepCard,
	CnNextStepWidget,
	CnNoteBody,
	CnNoteCard,
	CnNoteComposer,
	CnNotepadWidget,
	CnNotepadWidgetForm,
	CnNotesCard,
	CnNoticeWidget,
	CnNotificationMatrix,
	CnNotificationPreferences,
	CnNotificationsBadge,
	CnObjectAccessTab,
	CnObjectCalendar,
	CnObjectCard,
	CnObjectDataWidget,
	CnObjectFilesWidget,
	CnObjectFlowRunsWidget,
	CnObjectGeoWidget,
	CnObjectKanban,
	CnObjectLinksWidget,
	CnObjectList,
	CnObjectListWidget,
	CnObjectListWidgetForm,
	CnObjectMetadataModal,
	CnObjectMetadataWidget,
	CnObjectPartiesWidget,
	CnObjectPermissionsTab,
	CnObjectPresenceWidget,
	CnObjectRow,
	CnObjectSidebar,
	CnObjectTranslationsWidget,
	CnOfflineQueue,
	CnOrderedListField,
	CnPageHeader,
	CnPageRenderer,
	CnPagination,
	CnPartyActionsWidget,
	CnPartyPicker,
	CnPeopleWidget,
	CnPeopleWidgetForm,
	CnPlaceLinks,
	CnPlanWidget,
	CnPresenceAvatars,
	CnProcessSteps,
	CnProgressBar,
	CnProgressListWidget,
	CnPropertiesTab,
	CnPropertyAccessEditor,
	CnPropertySourceField,
	CnPropertyValueCell,
	CnQrCode,
	CnQuickFilterBar,
	CnQuicklinksWidget,
	CnQuicklinksWidgetForm,
	CnQuietHours,
	CnRadioCardsWidget,
	CnReadinessChecklist,
	CnRealtimeToast,
	CnRecordListWidget,
	CnRecordNotesWidget,
	CnRedactionEditor,
	CnReferencePreview,
	CnRegisterMapping,
	CnRegisterSchemaSelect,
	CnRelatedCollections,
	CnRelatedFieldFilters,
	CnRelatedFiles,
	CnRelatedObjectsWidget,
	CnRelationLinkModal,
	CnRelationshipGraph,
	CnResourceSelect,
	CnRetentionWidget,
	CnRevealField,
	CnRichSubmitDialog,
	CnRoadmapItem,
	CnRoadmapTab,
	CnRowActions,
	CnRowMarkList,
	CnSavedViewAlertWidget,
	CnSavedViewEditDialog,
	CnSavedViewMenuSettings,
	CnSavedViewPresentationDialog,
	CnSavedViewsControl,
	CnSavedViewShareDialog,
	CnSavedViewShareFields,
	CnSavedViewsPanel,
	CnSavedViewsWidget,
	CnSavedViewWidget,
	CnSavedViewWidgetForm,
	CnSaveViewDialog,
	CnScanField,
	CnSchemaFormDialog,
	CnSchemaRulesWidget,
	CnSearchIndexStatus,
	CnSearchPage,
	CnSearchSelect,
	CnSecretAddressCard,
	CnSectionsWidget,
	CnSelectionScope,
	CnSettingsCard,
	CnSettingsField,
	CnSettingsFieldsSection,
	CnSettingsFormWidget,
	CnSettingsPage,
	CnSettingsSection,
	CnSetupWizard,
	CnSharedWithMeWidget,
	CnShareList,
	CnShippedConfigurationSection,
	CnSignatureCapture,
	CnSlotGrid,
	CnSpendAnalyticsWidget,
	CnSpendAnalyticsWidgetForm,
	CnStagesWidget,
	CnStagesWidgetForm,
	CnStateMachineEditor,
	CnStatGridWidget,
	CnStatsBlock,
	CnStatsBlockWidget,
	CnStatsBlockWidgetForm,
	CnStatsPanel,
	CnStatusBadge,
	CnStatusExplainerWidget,
	CnStatusList,
	CnStatWidget,
	CnStatWidgetForm,
	CnStepper,
	CnStepProgress,
	CnStructuredDocReview,
	CnSubObjectsField,
	CnSummaryAggregates,
	CnSupportDialog,
	CnSwitchRowsWidget,
	CnTab,
	CnTabbedFormDialog,
	CnTableWidget,
	CnTabs,
	CnTabsWidget,
	CnTabsWidgetForm,
	CnTagsCard,
	CnTaskFormDialog,
	CnTaskFormFields,
	CnTaskFormWidget,
	CnTasksCard,
	CnTasksWidget,
	CnTasksWidgetForm,
	CnTemplateSelect,
	CnTenantBadge,
	CnTextTableEditor,
	CnTextWidget,
	CnTextWidgetForm,
	CnThemePreview,
	CnTileWidget,
	CnTimelineStages,
	CnTimelineView,
	CnTimelineWidget,
	CnToggleTableWidget,
	CnTransferCard,
	CnTransitionInputFields,
	CnTranslatableTextField,
	CnTranslatedBadge,
	CnTreeView,
	CnUnreadMarker,
	CnUserActionMenu,
	CnVersionHistory,
	CnVersionInfoCard,
	CnVideoWidget,
	CnVideoWidgetForm,
	CnViewPresentationPicker,
	CnWalkthrough,
	CnWebPushToggle,
	CnWidgetCardGrid,
	CnWidgetEditCog,
	CnWidgetEmptyState,
	CnWidgetFormRenderer,
	CnWidgetGrid,
	CnWidgetMapViewer,
	CnWidgetObjectTable,
	CnWidgetPlaceholder,
	CnWidgetRenderer,
	CnWidgetStyleEditorModal,
	CnWidgetVisibilityRulesModal,
	CnWidgetWrapper,
	CnWizardDialog,
	CnWorkingCalendarWidget,
	CnWorkQueue,
	CnWorkspaceFilterWidget,
	DEFAULT_DATE_RANGE_PRESETS,
	defaultPageTypes,
	fetchWebdavFolderTree,
	mdiCatalogue,
	registerIcons,
	resolvePresetWindow,
	vmdiCatalogue,
} from './components/index.js'

// Deprecated alias kept for consumers: the app formerly called OpenBuild was
// renamed to Buildiq in the fleet-wide rename of 2026-08-21, so
// `CnBuildiqEditButton` (exported above) is the canonical name. This alias
// re-exports the SAME component so the ~18 consuming apps that still import
// `CnOpenBuildEditButton` keep working. Documented on
// docs/components/cn-buildiq-edit-button.md; no separate doc page.
// @deprecated Use `CnBuildiqEditButton`.
export { CnOpenBuildEditButton } from './components/index.js'

// A CnFilesBrowser data source that reads an OpenRegister object's folder
// through OpenRegister's files API (openspec: files-browser-openregister-source).
export { createOpenRegisterSource } from './components/index.js'

// Workplace dashboard primitives (openspec: workplace-dashboard-primitives):
// the week strip and stacked bar widgets with their forms, the segmented
// control, and the brand stripe.
export { CnBrandStripe, CnCountTablesReport, CnEndpointNotice, CnSegmentedControl, CnStackedBarWidget, CnStackedBarWidgetForm, CnTeamWorkloadWidget, CnWeekStripWidget, CnWeekStripWidgetForm } from './components/index.js'
export { CnTimeCapture } from './components/index.js'
// Paths and batched reference resolution for links to places in this Nextcloud (CnPlaceLinks).
export { canonicalPlacePath, placeLinkHref, resolvePlaceReferences } from './components/index.js'
// One week as a timetable, days as columns and slots as rows (openspec: week-grid).
export { CnWeekGrid } from './components/index.js'

// Page components the page renderer mounts by `pages[].type` that were missing
// from this entry. A component reachable from a manifest but not importable
// here resolves to `undefined` in a host that mounts it by hand, and renders
// nothing without an error. tests/packaging/page-types-are-exported.spec.js
// keeps the two lists together.
export { CnConnectionRegistry, CnFormPage, CnLeaveConfirmDialog, CnLinkCardsPage, CnMapPage, CnReportsPage, CnStorePage, CnToolPage, CnWikiPage } from './components/index.js'

// AI Chat Companion component family
export {
	CnAiAgentPicker,
	CnAiChatPanel,
	CnAiChatWidget,
	CnAiCompanion,
	CnAiFloatingButton,
	CnAiHistoryList,
	CnAiInput,
	CnAiMessageList,
	CnAiRecentSessions,
} from './components/CnAiCompanion/index.js'
export { default as CnAiHistoryDialog } from './dialogs/CnAiHistoryDialog.vue'

// Generic dialogs (NcDialog-based, one file per dialog — modal-isolation rule)
export { default as CnConfirmDialog } from './dialogs/CnConfirmDialog.vue'
// Shared page-editor kit (hydra shared-page-editor-kit): one add-widget window and one remove question for every widget builder
export { default as CnWidgetPicker } from './dialogs/CnWidgetPicker.vue'
export { CnWidgetDropOutline } from './components/CnWidgetDropOutline/index.js'
export { CnWidgetMiniature } from './components/CnWidgetMiniature/index.js'
export { widgetCatalogue } from './components/CnWidgetGrid/widgetCatalogue.js'
export { addAtChoices, bottomSpot, cellAt, firstFreeSpot, isTaken, outlineLine, pushedBy, shiftedDownBy, topSpot } from './utils/widgetPlacement.js'
export { default as CnRemoveWidgetDialog } from './dialogs/CnRemoveWidgetDialog.vue'
export { default as CnWidgetSettingsModal } from './dialogs/CnWidgetSettingsModal.vue'
export { default as CnPageLeaveDialog } from './dialogs/CnPageLeaveDialog.vue'
export { default as CnPublishPageDialog } from './dialogs/CnPublishPageDialog.vue'
export { default as CnSaveBlockDialog } from './dialogs/CnSaveBlockDialog.vue'
export { default as CnPageHistoryDialog } from './dialogs/CnPageHistoryDialog.vue'
export { default as CnResetLayoutDialog } from './dialogs/CnResetLayoutDialog.vue'
export { CnPageEditor } from './components/CnPageEditor/index.js'
export { CnPageEditBar } from './components/CnPageEditBar/index.js'
export { fromCnPage, migrateCnPages, toCnPage } from './utils/cnPage.js'
export { default as CnQuickEditDialog } from './dialogs/CnQuickEditDialog.vue'
export { default as CnNoteHistoryDialog } from './dialogs/CnNoteHistoryDialog.vue'
export { default as CnTransitionInputDialog } from './dialogs/CnTransitionInputDialog.vue'
export { default as CnFlowEditModal } from './dialogs/CnFlowEditModal.vue'
export { default as CnFlowNodeEditModal } from './dialogs/CnFlowNodeEditModal.vue'
export { default as CnFlowEdgeEditModal } from './dialogs/CnFlowEdgeEditModal.vue'

// Store
export { createObjectStore, useObjectStore } from './store/index.js'
export { createCrudStore } from './store/index.js'
export { createJourneyRunStore } from './store/index.js'
export { isJourneyPaymentMountRenderer, JOURNEY_PAYMENT_RENDERERS_KEY, journeyPaymentRenderer, registerJourneyPaymentRenderer } from './utils/journeyPaymentRenderers.js'
export { createSubResourcePlugin, emptyPaginated } from './store/index.js'

// Store plugins
export {
	auditTrailsPlugin,
	dashboardLayoutKey,
	dashboardLayoutsPlugin,
	filesPlugin,
	getRegisterApiUrl,
	getSchemaApiUrl,
	interactionsPlugin,
	lifecyclePlugin,
	liveUpdatesPlugin,
	logsPlugin,
	mergeUserLayout,
	registerMappingPlugin,
	relationsPlugin,
	SEARCH_TYPE,
	searchPlugin,
	selectionPlugin,
} from './store/plugins/index.js'

// Composables
export { AI_TOOL_CALL_EVENT, AI_TOOL_RESULT_EVENT, useAiChatStream, useAiContext } from './composables/index.js'
// AI Chat Companion backend config (single point for the chat backend app id)
export { chatApiBase, chatHealthUrl, chatSendUrl, chatStreamUrl, conversationMessagesUrl, conversationsUrl, DEFAULT_CHAT_APP_ID } from './composables/index.js'
export { buildBucketQuery, buildCountQuery, clearContextMenuPositionDom, cnRenderMarkdown, createTenantContext, CTX_MENU_CSS_VAR_X, CTX_MENU_CSS_VAR_Y, CTX_MENU_DATA_ATTR, CTX_MENU_POPPER_ATTR, fetchEndpointSource, invalidateEndpointSourceCache, loadWalkthroughSeenVersion, LockConflictError, PermissionError, persistWalkthroughSeenVersion, provideTenantContext, readSessionSourcePick, selectByPath, TENANT_CONTEXT_KEY, useAppInstaller, useAppManifest, useAppStatus, useBrokeredCall, useBuildiqEditAvailability, useChildRecords, useClickDragGuard, useCommandPalette, useContextMenu, useDashboardView, useDataSource, useDetailView, useEndpointSource, useFileComments, useFileOpener, useGraphQL, useIntegrationRegistry, useListNavigation, useListView, useLook, useManifestEditHistory, useManifestEditor, useNotificationPreferencesStore, useObjectActions, useObjectCopy, useObjectLock, useObjectPresence, useObjectSubscription, useOfflineQueue, useRefLabels, useRestoreVersion, useRuntimeManifest, useScopedTheme, useSessionSourcePick, useSetupStatus, useSubResource, useSupportDialog, useTenantContext, useUserPreferences, useWalkthrough, useWriteFeedback, writeSessionSourcePick } from './composables/index.js'
// Deprecated alias kept for consumers: OpenBuild was renamed to Buildiq in the
// fleet-wide rename of 2026-08-21. `useBuildiqEditAvailability` above is the
// canonical name; this alias keeps the ~18 consuming apps that still call
// `useOpenBuildEditAvailability` working.
// @deprecated Use `useBuildiqEditAvailability`.
export { useOpenBuildEditAvailability } from './composables/index.js'

// Command palette — the "objects" source adapter (see docs/utilities/create-object-search-source.md).
// `resolveManifestDetailRoute` is intentionally subpath-only (not re-exported here), same
// precedent as the NL-government icon sets below — import it directly from
// '@conduction/nextcloud-vue/src/utils/commandPaletteObjectSource.js' when you need it.
export { createObjectSearchSource } from './utils/commandPaletteObjectSource.js'

// Integration registry (pluggable integrations — sidebar tabs and widgets)
export { builtinIntegrations, createIntegrationRegistry, getSharedRegistry, installIntegrationRegistry, INTEGRATION_ICON_COMPONENTS, integrations, leafIntegrations, registerBuiltinIntegrations, registerIntegration, registerIntegrationIcons, registerLeafIntegrations, sharedRegistryIfInstalled, VALID_SURFACES } from './integrations/index.js'

// Every built-in integration descriptor, by name.
//
// This list used to hold two of the twenty-six (`talkIntegration`,
// `fieldInspectionIntegration`). The other twenty-four — `flowIntegration`
// among them — were defined, wired into `builtinIntegrations[]`, given bespoke
// tab/card components, and then unreachable from the package root. The failure
// is silent end to end: the named import resolves to `undefined`, the registry
// no-ops on an undefined descriptor, and the absent tab is indistinguishable
// from "that Nextcloud app isn't installed on this instance".
//
// `npm run check:integration-parity` fails when this list and
// `builtinIntegrations[]` disagree, so a descriptor added later cannot be
// half-shipped the same way.
export {
	activityIntegration,
	analyticsIntegration,
	auditTrailIntegration,
	bookmarksIntegration,
	calendarIntegration,
	collectivesIntegration,
	contactmomentIntegration,
	contactsIntegration,
	cospendIntegration,
	deckIntegration,
	emailIntegration,
	fieldInspectionIntegration,
	filesIntegration,
	flowIntegration,
	formsIntegration,
	mapsIntegration,
	notesIntegration,
	openprojectIntegration,
	photosIntegration,
	pollsIntegration,
	sharesIntegration,
	tagsIntegration,
	talkIntegration,
	tasksIntegration,
	timeTrackerIntegration,
	versionHistoryIntegration,
	xwikiIntegration,
} from './integrations/index.js'

// Offline data-collection core (generic IndexedDB cache + mutation queue, pure
// sync-queue engine, replay-on-reconnect, planning-fetch contract, sync-state
// + checklist helpers). Consumed by the field-inspection leaf and by any app
// that registers a checklist/planning schema. The full set of helpers is
// importable from `@conduction/nextcloud-vue/src/integrations/offline`; the
// curated entry points consuming apps use are re-exported here.
// See docs/utilities/offline-collection.md.
export { DEFAULT_FIELD_INSPECTION_CONFIG, offlineCollection } from './integrations/index.js'

// The shell service worker and its registration helper. Exported as functions
// and never as a side effect: a service worker changes how every request from
// an origin is answered, for every app on it, so the host opts in by calling
// `registerOfflineWorker()` or gets no worker at all.
//
// The worker's own decision logic (`isCacheable`, `respondTo`, `cacheNameFor`,
// `staleCacheNames`) is reached through `offlineCollection`, the same way the
// rest of the offline core is, because a host configures the worker rather than
// calling into it.
// See docs/utilities/register-offline-worker.md.
export { registerOfflineWorker, unregisterOfflineWorker } from './offline/registerOfflineWorker.js'

// Composables — Features & roadmap menu (add-features-roadmap-menu)
export { useSpecRef } from './composables/useSpecRef.js'
export { useBulkJob } from './composables/useBulkJob.js'
export { useFlowStore } from './composables/useFlowStore.js'
export {
	FLOW_LAYOUT_COLUMN_WIDTH,
	FLOW_LAYOUT_MARGIN,
	FLOW_LAYOUT_ROW_HEIGHT,
	FLOW_LAYOUT_TOP,
	layoutFlowNodes,
	needsFullLayout,
	placeLooseNodes,
	readNodePoint,
} from './composables/flowGraphLayout.js'
export { registerFlowNodeEditor, resolveFlowNodeEditor, unregisterFlowNodeEditor } from './composables/useFlowNodeEditors.js'
export { DEFAULT_EDGE_LINE_TYPE, EDGE_LINE_TYPES } from './composables/useFlowEdgeStyles.js'
export { useSuggestFeatureAction } from './composables/useSuggestFeatureAction.js'

// Utilities — Features & roadmap menu (add-features-roadmap-menu)
export { SAFE_MARKDOWN_DOMPURIFY_CONFIG } from './utils/safeMarkdownDompurifyConfig.js'

// Folder customization (per-vault icons & colors, the Proton Pass pattern):
// the curated key-based catalogs + resolvers CnIconColorPicker picks from,
// and the reactive theme read that keeps the resolved color variant in step
// with a live light/dark flip.
export {
	FOLDER_COLORS,
	FOLDER_ICONS,
	folderColorTint,
	resolveFolderColor,
	resolveFolderIcon,
	searchFolderIcons,
} from './utils/folderCustomization.js'
export { currentTheme, useCurrentTheme } from './composables/useCurrentTheme.js'
export { ROADMAP_LABEL_BLOCKLIST } from './utils/roadmapLabelBlocklist.js'
export { encodeQr } from './utils/qr.js'
export { seedSettingsReads, sharedSettingsRead } from './utils/sharedSettingsRead.js'
export { BOARD_LOOK_FLAG, enableBoardLookStyle } from './utils/boardLookStyle.js'
export { APP_TILE_COLOURS, appTileColour, appTileColourValue, contrastWithWhite, defaultAppTileColour } from './utils/appTilePalette.js'
export { navigationApps, notificationCountsByApp } from './utils/nextcloudApps.js'
// The words a person reads for a notification rule key (never the raw key).
export { humaniseRuleKey, notificationRuleLabel } from './utils/notificationRuleLabel.js'
export { readTransitionInputs } from './utils/transitionInputs.js'
export { conditionSentence, formatConditionValue, operatorLabel, operatorsForType, operatorTakesValue } from './components/CnConditionListEditor/conditionOperators.js'
// An identifier-shaped key made readable (`shortDescription` → "Short description").
export { humaniseKey } from './utils/humaniseKey.js'
// A component that loads its definition on first render, for registries.
export { lazyComponent, loadLazyComponent, resolveLazyComponent } from './utils/lazyComponent.js'
// The value shape of a translatable widget text and the resolver every renderer uses.
export { asWidgetText, baseLanguage, CHROME_TITLE_PATH, countWidgetTexts, getTranslatableContentPaths, getTranslatablePaths, hasWidgetText, isLanguageMap, mapWidgetTexts, readWidgetReaderLanguage, resolveWidgetContent, resolveWidgetText, setWidgetText, trimWidgetText, WIDGET_READER_LANGUAGE, WIDGET_TEXT_LANGUAGE, widgetLanguageName, widgetTextIn, widgetTextLeaves } from './utils/widgetText.js'
export { DEFAULT_WIDGET_PLACEHOLDER_SHAPE, isValidWidgetPlaceholder, normalizeWidgetPlaceholder, resolveWidgetPlaceholder, WIDGET_PLACEHOLDER_COUNT, WIDGET_PLACEHOLDER_SHAPES } from './utils/resolveWidgetPlaceholder.js'

// Shared field validators. These are UX affordances that run in the browser —
// they do NOT replace server-side validation, which stays authoritative at the
// write boundary (OpenRegister's schema property validators). What they replace
// is a per-keystroke HTTP round trip to answer a question the browser can
// answer itself.
export {
	BSN_ERROR_CHECKSUM,
	BSN_ERROR_LENGTH,
	maskBsn,
	validateBsn,
} from './utils/validators/bsn.js'

// Localization
export { registerTranslations } from './l10n/index.js'

// Utilities
export { buildHeaders, buildQueryString, genericError, networkError, parseAxiosError, parseResponseError } from './utils/index.js'
export { evaluateVisibleWhenLocal, isLocallyDecidableVisibleWhen } from './utils/visibleWhen.js'
export { applyOpenRegisterApiVersioning, openRegisterApiPath, openRegisterVersionedPrefix } from './utils/index.js'
export { setNcWidgetSource } from './utils/ncWidgetSource.js'
export { cnFetch, cnFetchJson, CnHttpError, configureCnFetch } from './utils/cnFetch.js'
export { configureAppReadBatching } from './utils/batchedAppReads.js'
// The one reading of "is this record locked, and by whom" — shared by
// CnLockIndicator, CnObjectCard and CnDataTable, and available to apps that
// need the same answer without rendering a padlock.
export { isLockedByCurrentUser, isObjectLocked, lockHolder, readLockPayload, resolveObjectLock } from './utils/objectLock.js'
export { dispatchObjectsChanged } from './utils/objectSignals.js'
export { lensUnavailableText, readLensReports } from './utils/lensAvailability.js'
export { isWithheld, withheldReason } from './utils/withheldValue.js'
export { columnsFromSchema, fieldsFromSchema, filtersFromSchema, findRepeatingWrite, formatValue, journeyItemTargets, validateValue } from './utils/index.js'
export { DYNAMIC_KEY_PREFIX, EXTENDS_FORM_KEY, mergeValueArray, PREFILL_KEY, splitDynamicFormData, storedAnswersFor, usesArrayValues, valueArrayFor, valueRecordsFor } from './utils/index.js'
// The OpenRegister schema API contract — shared so Buildiq and OpenRegister cannot
// drift on what a 409 means (breaking change / schema still has objects).
export { deleteSchema, describeSchemaChange, saveSchema, SchemaBreakingChangeError, SchemaHasObjectsError } from './utils/index.js'
export { validateManifest, validateManifestV2 } from './utils/validateManifest.js'
export { validateStateMachine } from './utils/stateMachineValidation.js'
export { clearResolveCache, resolveManifestSentinels } from './utils/resolveManifestSentinels.js'
export { clearRouteSentinelWarnings, resolveRouteSentinels } from './utils/resolveRouteSentinels.js'
export {
	classifyToken,
	contextOf,
	isKnownToken,
	looksLikeSentinel,
	matchDeprecation,
	scanManifestTokens,
	SENTINEL_CONTEXTS,
	SENTINEL_DEPRECATIONS,
	SENTINEL_TOKEN_PATTERNS,
	SENTINEL_VOCABULARY,
} from './utils/sentinelTokens.js'
export {
	clearDeprecationWarnings,
	resolveManifestSubtree,
	SENTINEL_RESOLVERS,
	warnIfDeprecated,
} from './utils/resolveManifestTokens.js'
export { filterWidgetsByVisibility, getCurrentUserGroups, getCurrentUserId, isWidgetVisible, peekCurrentUserGroups, resetVisibilityCache } from './utils/index.js'
export { fillMyTeamToken, loadMyTeam, loadMyTeamName, peekMyTeam, peekMyTeamName, registerMyTeamNameSource, registerMyTeamSource } from './utils/index.js'
export { safeHref, safeImageSrc, safeSvgPath } from './utils/index.js'
export { followLinkClick, isModifiedClick, isNewTabHandled, isRowMiddleClick, openRowTarget, resolveHref } from './utils/index.js'
export { resolveImageUrl } from './utils/index.js'
export { resolveDateVariant } from './utils/index.js'
export { actionLink, dispatchAction } from './utils/actionsDispatcher.js'
export { candidateWithoutBlanks, duplicateAffordances } from './utils/duplicateWarning.js'
export { openDuplicateWarning } from './utils/openDuplicateWarning.js'
export { openActionForm } from './utils/openActionForm.js'
export { registerNcDashboardWidgets } from './utils/registerNcDashboardWidgets.js'
// Nested-modal stacking. `CnAppRoot` installs this itself; apps that do not
// mount `CnAppRoot` should call `installModalStack()` once from `main.js`, or
// two open dialogs tie on z-index and the lower one intercepts the clicks.
// The stack's internals (`acquireModalLayer`, `topModalZIndex`, …) stay
// module-private — import them from `src/utils/modalStack.js` if you need to
// slot something between two dialog layers.
export { installModalStack, uninstallModalStack } from './utils/modalStack.js'
// Boot a manifest app on CnAppRoot in one call, the router built from the manifest.
export { appRouterBase, mountCnApp, routesFromManifest } from './utils/mountCnApp.js'
export { createLeanWebHistory } from './utils/leanWebHistory.js'
// Web push on this device through OpenRegister's web-push channel (opt-in on a click only).
export { currentPushSubscription, disableWebPush, enableWebPush, webPushSupported } from './utils/webPush.js'
export { getDashboardColumnOpts, placeNewWidget } from './utils/dashboardPlacement.js'
export { DASHBOARD_ICONS, DEFAULT_ICON, getIconComponent, isCustomIconUrl } from './components/CnIconPicker/index.js'
// NB: the NL-government icon sets are deliberately NOT re-exported here.
//
// `NL_DESIGN_ICONS` / `NL_DESIGN_ICON_GROUPS` / `rvoIcons` all reference RVO,
// whose 1163 icons are ~1.9MB of inlined data URIs. Re-exporting them from the
// barrel put that on the eager path of every consumer that imports ANYTHING from
// this package, and left it to each app's tree-shaking to prove the export was
// unused — which openbuild and pipelinq managed but LaunchPad did not, silently
// shipping the whole pack in its entry bundle.
//
// CnIconBrowser offers the sets by default (Gemeente + Den Haag eagerly at
// ~405KB; RVO behind an `import()`), so consumers need nothing. Anyone who
// genuinely wants the eager pack imports it by subpath:
//     import { NL_DESIGN_ICON_GROUPS } from '@conduction/nextcloud-vue/src/icons/index.js'
export { dedupeCatalogue, fromFontAwesome, fromMdiJs, fromOpenGemeenten } from './components/CnIconPicker/index.js'
export { mergeManifestDelta } from './utils/mergeManifestDelta.js'
export { applyIntegrationsSection, applyMenuLayout, applyMenuRelocations, applyMenuRemovals, applySettingsSection, buildManifest, mergeMenuItems, mergePages } from './utils/buildManifest.js'
export { buildManifestRoutes } from './utils/buildManifestRoutes.js'
export { holdUnmatchedNavigation, syncManifestRoutes } from './utils/syncManifestRoutes.js'
export { formatDateForDisplay } from './utils/dateDisplay.js'
export { expandPageTemplates } from './utils/expandPageTemplates.js'
export { LIBRARY_PAGE_TEMPLATES, organisationDetailTemplate } from './pageTemplates/index.js'
export { diffManifest } from './utils/diffManifest.js'
export { createManifestEditHistory } from './utils/manifestEditHistory.js'
export { resolveSlotColumns } from './utils/resolveSlotColumns.js'
export { folderRowsInFlight, shareFolderRows } from './utils/folderRowsInFlight.js'
// Dashboard widget library (cn-widget-library) — registry helpers + form composable.
export { dashboardWidgetRegistry, getDefaultContent, getWidgetTypeEntry, listUserAddableWidgetTypes, listWidgetTypes, registerDashboardWidget, userWidgetPresets, widgetDefaultSize } from './components/CnWidgetGrid/dashboardWidgetRegistry.js'
export { registerBuiltinDashboardWidgets } from './components/CnWidgetGrid/registerDashboardWidgets.js'
export { useWidgetForm } from './composables/useWidgetForm.js'

// Errors
export { RegistryKindError } from './errors/RegistryKindError.js'

// V2 widget components are exported via the components barrel (src/components/index.js)
export { AUDIO_FIELD_BITS_PER_SECOND, audioClipBytes } from './composables/audioFieldRate.js'

// Hex grid with a heartbeat: the Vue component and its framework-free core
export { CnHexWaveBackground } from './components/index.js'
export { hexWaveGrid, mountHexWave } from './utils/hexWave.js'
