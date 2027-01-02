<!--
  CnPageRenderer — JSON-driven page dispatcher.

  Mounted inside <router-view>, CnPageRenderer reads the manifest, finds
  the page definition whose `id` matches the current route name, and
  renders the appropriate page component by dispatching on `type`.

  Page types are resolved via the `pageTypes` registry. The library
  ships a built-in registry (`defaultPageTypes` — index, detail,
  dashboard) and consumers can extend it by passing a merged map to
  CnAppRoot or CnPageRenderer. The `custom` type is special: it
  resolves `page.component` against the customComponents registry
  rather than the page-types map. Adding a new built-in page type to
  the library is one line in `pageTypes.js` — no change here.

  Each entry in `pageTypes` is wrapped in `defineAsyncComponent` so
  apps using only a subset of types do not pay the bundle cost for
  others (notably the GridStack-backed dashboard).

  Manifest, customComponents, pageTypes, and translate are injected
  from CnAppRoot by default; each can also be passed as props for
  standalone use without CnAppRoot. Props always take precedence
  over inject.

  See REQ-JMR-005 of the json-manifest-renderer specification.
-->
<template>
	<div
		v-if="currentPage"
		:data-page-id="currentPage.id"
		data-testid="cn-page"
		:data-testid-page-id="currentPage.id"
		class="cn-page-renderer"
		:class="[{ 'cn-page-renderer--no-sidebar': !pageSidebarVisibleValue }, pageLookClass]">
		<!--
		  A page whose `requiresApp` is not installed renders the missing-
		  dependency screen INSTEAD of its body.

		  This is for the deep link, not the menu. An entry gated by
		  `visibleIf.appInstalled` is already hidden from navigation, so the
		  only ways here are a bookmark, a shared URL, a redirect or an e2e
		  spec — and every one of those otherwise lands on a page that renders
		  an empty list with nothing saying why. "Not installed" then looks
		  identical to "no data" and to "no permission".

		  It is deliberately NOT the deprecated soft-dependency notice
		  (REQ-DIA-6, off by default since 2.1.0). Those stacked one banner per
		  optional app above EVERY page on EVERY load; this renders on the one
		  page that actually needs the app, only when someone navigates to it.

		  Widget-level gating stays with `visibleIf.appInstalled`: a detail page
		  may carry many widgets where only one needs the app, and that widget
		  hides while the page renders normally. Use `requiresApp` only when the
		  WHOLE page is meaningless without it.
		-->
		<!--
		  A page whose declared `permission` the user does not hold renders a
		  refusal INSTEAD of its body, and BEFORE the dependency check, because
		  "you may not see this" outranks "the app it needs is missing".

		  Same reasoning as `requiresApp` above: this is for the deep link, not
		  the menu. CnAppNav already drops the entry, so the only ways here are
		  a bookmark, a shared URL, a redirect or a typed address — and until
		  now every one of those rendered the page in full.
		-->
		<NcEmptyContent v-if="forbiddenPagePermission"
			:name="tr('You do not have access to this page')"
			:description="tr('Ask an administrator if you need it.')"
			data-testid="cn-page-forbidden">
			<template #icon>
				<LockOutline :size="20" />
			</template>
		</NcEmptyContent>

		<!--
		  A page whose every menu entry is gated by a feature toggle that is
		  off renders a notice INSTEAD of its body. CnAppNav already hides the
		  entry; without this the route still served the page to a bookmark or
		  a typed address while the feature was switched off.
		-->
		<NcEmptyContent v-else-if="disabledPageFeature"
			:name="tr('This feature has been disabled by your administrator')"
			:description="tr('Ask an administrator if you need it.')"
			data-testid="cn-page-feature-disabled">
			<template #icon>
				<LockOutline :size="20" />
			</template>
		</NcEmptyContent>

		<CnDependencyMissing
			v-else-if="missingPageDependency"
			:dependencies="[missingPageDependency]"
			:heading="missingDependencyHeading"
			:intro="missingDependencyIntro"
			data-testid="cn-page-dependency-missing" />

		<!-- An index page whose register and schema come from the address
		     (`@route.<param>`), opened without them: ask for both, then go to
		     the page's own address with the choice filled in. -->
		<NcEmptyContent
			v-else-if="routeSourceMissing"
			class="cn-page-renderer__source-picker"
			:name="tr('Choose a register and schema')"
			:description="tr('This page lists the objects of the register and schema you choose.')"
			data-testid="cn-page-source-picker">
			<template #action>
				<CnRegisterSchemaSelect
					:register="pickedRegister"
					schema=""
					@update:register="pickedRegister = $event"
					@update:schema="openPickedSource" />
			</template>
		</NcEmptyContent>

		<!-- V2 render path: slot dispatcher via CnWidgetGrid.
		     Body falls back to the typed-primitive dispatch when no
		     widgets[] entries target the `body` slot — apps that just
		     declare `type:"index"` (or any other registered type) with
		     a `config` payload still get the default page component
		     (CnIndexPage, CnDetailPage, etc.) mounted, without having
		     to hand-author a widget entry. An explicit body widget
		     (e.g. an `object-table` widget in `body`) still wins over
		     the default. -->
		<template v-else-if="isV2Manifest">
			<!-- body slot. On a `detail` or `dashboard` page the typed component
			     mounts and hosts the body widgets in its `body` slot, so the page
			     keeps its header, actions, sidebar and states (#1265); the grid is
			     still rendered here, so the live-context holder keeps feeding it.
			     Every other page type: the widgets are the body. -->
			<CnWidgetGrid
				v-if="widgetsBySlot.has('body') && !bodyHostedByTypedPage"
				:widgets="widgetsBySlot.get('body')"
				:editable="bodyEditable"
				slotName="body"
				@selectObject="onRelatedObjectOpen" />
			<component
				:is="resolvedComponent"
				v-else-if="resolvedComponent && !detailLookupPending"
				:key="pageRenderKey"
				v-bind="{ ...$attrs, ...resolvedProps }"
				@view="onRowOpen"
				@rowClick="onRowOpen"
				@rowAuxClick="onRowOpen"
				@editOpen="onRowOpen"
				@relatedObjectClick="onRelatedObjectOpen"
				@viewOverrides="onViewOverrides"
				@configure="showConfigModal = true">
				<!-- This `<template v-for>` defines dynamic SLOTS, not a
				     rendered list, so the rule's advice is inverted here:
				     `@vue/compiler-sfc` DISCARDS a `:key` on a slot-defining
				     `<template>` (verified — the generated `createSlots` entry
				     carries only `name`) and honours it only on the child.
				     Moving the key up would throw it away. -->
				<!-- eslint-disable vue/no-v-for-template-key-on-child -->
				<template
					v-for="entry in resolvedSlotEntries"
					#[entry.name]="slotProps">
					<component
						:is="entry.component"
						:key="entry.name"
						v-bind="slotProps" />
				</template>
				<template v-if="bodyHostedByTypedPage" #body>
					<CnWidgetGrid
						:widgets="widgetsBySlot.get('body')"
						:editable="bodyEditable"
						slotName="body"
						@selectObject="onRelatedObjectOpen" />
				</template>
				<!-- The open record, beside the list. The host never writes
				     this slot: the renderer already knows which detail page
				     the index opens into, so it mounts that one. `$attrs` too:
				     the host passes the page its `objectStore` as an attribute,
				     not through the manifest. -->
				<template v-if="splitPaneComponent" #split-pane="splitScope">
					<component
						:is="splitPaneComponent"
						v-bind="{ ...$attrs, ...splitPaneProps }"
						@edited="splitScope.saved"
						@created="splitScope.saved">
						<template
							v-for="entry in splitPaneSlotEntries"
							#[entry.name]="paneSlotProps">
							<component
								:is="entry.component"
								:key="entry.name"
								v-bind="paneSlotProps" />
						</template>
					</component>
				</template>
				<!-- eslint-enable vue/no-v-for-template-key-on-child -->
			</component>
			<!-- header-actions slot -->
			<CnWidgetGrid
				v-if="widgetsBySlot.has('header-actions')"
				:widgets="widgetsBySlot.get('header-actions')"
				slotName="header-actions"
				@selectObject="onRelatedObjectOpen" />
			<!-- footer slot -->
			<CnWidgetGrid
				v-if="widgetsBySlot.has('footer')"
				:widgets="widgetsBySlot.get('footer')"
				slotName="footer"
				@selectObject="onRelatedObjectOpen" />
			<!-- modal slot -->
			<CnWidgetGrid
				v-if="widgetsBySlot.has('modal')"
				:widgets="widgetsBySlot.get('modal')"
				slotName="modal"
				@selectObject="onRelatedObjectOpen" />
			<!-- sidebar slot (gated by cnPageSidebarVisible) -->
			<CnWidgetGrid
				v-if="widgetsBySlot.has('sidebar') && pageSidebarVisibleValue"
				:widgets="widgetsBySlot.get('sidebar')"
				slotName="sidebar"
				@selectObject="onRelatedObjectOpen" />
			<!-- dynamic tab:* and section:* slots -->
			<template v-for="dynamicSlot in dynamicSlotKeys" :key="dynamicSlot">
				<CnWidgetGrid
					:widgets="widgetsBySlot.get(dynamicSlot)"
					:slotName="dynamicSlot"
					@selectObject="onRelatedObjectOpen" />
			</template>
		</template>

		<component
			:is="resolvedComponent"
			v-else-if="resolvedComponent && !detailLookupPending"
			:key="pageRenderKey"
			v-bind="{ ...$attrs, ...resolvedProps }"
			@view="onRowOpen"
			@rowClick="onRowOpen"
			@rowAuxClick="onRowOpen"
			@editOpen="onRowOpen"
			@relatedObjectClick="onRelatedObjectOpen"
			@viewOverrides="onViewOverrides"
			@configure="showConfigModal = true">
			<!-- Dynamic slot definition, not a rendered list — see the note on
			     the identical block above. -->
			<!-- eslint-disable vue/no-v-for-template-key-on-child -->
			<template
				v-for="entry in resolvedSlotEntries"
				#[entry.name]="slotProps">
				<component
					:is="entry.component"
					:key="entry.name"
					v-bind="slotProps" />
			</template>
			<!-- The open record, beside the list. The host never writes
			     this slot: the renderer already knows which detail page
			     the index opens into, so it mounts that one. -->
			<template v-if="splitPaneComponent" #split-pane="splitScope">
				<component
					:is="splitPaneComponent"
					v-bind="{ ...$attrs, ...splitPaneProps }"
					@edited="splitScope.saved"
					@created="splitScope.saved">
					<template
						v-for="entry in splitPaneSlotEntries"
						#[entry.name]="paneSlotProps">
						<component
							:is="entry.component"
							:key="entry.name"
							v-bind="paneSlotProps" />
					</template>
				</component>
			</template>
			<!-- eslint-enable vue/no-v-for-template-key-on-child -->
		</component>

		<!-- Builder empty-state. A page with no renderable body — e.g. a
		     freshly-created custom page that has no `component` / body widgets
		     yet — would otherwise render nothing at all, leaving no
		     "Edit with Buildiq" affordance to start adding content. Render the
		     edit button (it self-gates to builder mode via CnAppRoot's
		     `cnOpenBuildAvailable`) plus a neutral prompt, so a new page is
		     always editable. ADR-041. -->
		<div v-if="!hasRenderableBody" class="cn-page-renderer__empty">
			<div class="cn-page-renderer__empty-actions">
				<CnBuildiqEditButton />
			</div>
			<NcEmptyContent :name="tr('This page is empty')"
				:description="tr('Open the Buildiq editor to start adding content to this page.')">
				<template #icon>
					<ShapeOutline :size="20" />
				</template>
			</NcEmptyContent>
		</div>

		<!-- Per-page config editor, opened by an index page's edit-mode cog. -->
		<CnPageConfigModal v-if="showConfigModal && currentPage"
			:page="currentPage"
			@close="showConfigModal = false" />

		<!-- Shared export launcher, opened by a `type:"export"` manifest
		     action (Wave 1, nextcloud-vue#91). Configured from the action's
		     entities[] / formats[] / description; the confirm payload routes
		     to the action's optional `handler` (manifest actions map). -->
		<CnMassExportDialog
			v-if="exportAction"
			ref="exportDialog"
			:entities="exportDialogEntities"
			:formats="exportDialogFormats"
			:description="exportAction.description || ''"
			@confirm="onExportConfirm"
			@close="exportAction = null" />
		<!-- Form host for a card's `open-form` action (dossiq#5374): it draws
		     no buttons, only the form dialog, and mounts on first use. -->
		<CnActionButtons
			v-if="formHostOn"
			ref="formHost"
			display="menu"
			:actions="[]" />
	</div>
</template>

<script>
import axios from '@nextcloud/axios'
import { translate as t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { NcEmptyContent } from '@nextcloud/vue'
import { computed, defineAsyncComponent, getCurrentInstance, h, markRaw, nextTick, ref } from 'vue'
import LockOutline from 'vue-material-design-icons/LockOutline.vue'
import ShapeOutline from 'vue-material-design-icons/ShapeOutline.vue'
import CnActionButtons from '../CnActionButtons/CnActionButtons.vue'
import CnCodeFrameWidget from '../CnCodeFrameWidget/CnCodeFrameWidget.vue'
import CnDependencyMissing from '../CnDependencyMissing/CnDependencyMissing.vue'
import CnRegisterSchemaSelect from '../CnRegisterSchemaSelect/CnRegisterSchemaSelect.vue'
import { useListNavigation } from '../../composables/useListNavigation.js'
import { useObjectSubscription } from '../../composables/useObjectSubscription.js'
import { useObjectStore } from '../../store/index.js'
import { dispatchAction, resolveCreateOverrideHandler } from '../../utils/actionsDispatcher.js'
import { isAppInstalled } from '../../utils/appInstalled.js'
import { pageHasSplitView, pageIdForRoute, splitIdForRoute, splitRouteName } from '../../utils/buildManifestRoutes.js'
import { reportDiagnostic, reportDiagnosticOnce } from '../../utils/diagnostics.js'
import { featureEnabled } from '../../utils/featureFlags.js'
import { buildExportUrl } from '../../utils/indexExportHelpers.js'
import { resolveLazyComponent } from '../../utils/lazyComponent.js'
import { openRowTarget } from '../../utils/linkNavigation.js'
import { listContextFromRoute, listContextToQuery } from '../../utils/listNavigation.js'
import { hasOfflineBlock, offlineForms, takeAlongFor } from '../../utils/offlineManifest.js'
import { preloadWidgetRenderers } from '../../utils/preloadWidgetRenderers.js'
import { applyQueryPreset, matchQueryPreset } from '../../utils/queryPresets.js'
import { recordBrowserError } from '../../utils/recentErrors.js'
import { resolveRouteSentinels } from '../../utils/resolveRouteSentinels.js'
import { hasRouteUrlTokens, resolveRouteUrlTokens } from '../../utils/resolveRouteUrlTokens.js'
import { parseSortKeys } from '../../utils/routeFilters.js'
import { buildRouteParams, routePathFor } from '../../utils/routeParams.js'
import { isNewTabHandled } from '../../utils/rowAuxClick.js'
import { applySavedViewOverrides, applySavedViewSlots } from '../../utils/savedViewOverrides.js'
import { ROUTE_TOKEN_RE } from '../../utils/sentinelTokens.js'

/**
 * OpenRegister registers and schemas already described by id, so a click on
 * a related object costs at most one request per register or schema for as
 * long as this module stays loaded (the SPA's lifetime, across page
 * changes). Keyed by `${kind}:${id}`; a failed lookup is dropped again so the
 * next click retries it.
 *
 * @type {Map<string, Promise<{ id: string, slug: string }>>}
 */
const entityDescriptorCache = new Map()

/**
 * Describe an OpenRegister register or schema (`{ id, slug }`) by its id or
 * slug, or null when it cannot be fetched. An object's `@self` names its
 * register and schema by id while a manifest may name them by slug; this is
 * the bridge. Lazy-imports axios and the router helper like the widgets do.
 *
 * @param {'registers'|'schemas'} kind The collection to ask.
 * @param {string|number} idOrSlug The id (or slug) to describe.
 * @return {Promise<{ id: string, slug: string }|null>} The descriptor.
 */
function describeOpenRegisterEntity(kind, idOrSlug) {
	const key = `${kind}:${idOrSlug}`
	if (!entityDescriptorCache.has(key)) {
		entityDescriptorCache.set(key, (async () => {
			try {
				const [{ default: axios }, { generateUrl }] = await Promise.all([
					import('@nextcloud/axios'),
					import('@nextcloud/router'),
				])
				const url = generateUrl('/apps/openregister/api/{kind}/{id}', { kind, id: String(idOrSlug) })
				const res = await axios.get(url)
				const data = res && res.data
				if (!data || typeof data !== 'object') {
					throw new Error(`no descriptor for ${key}`)
				}
				return { id: String(data.id ?? idOrSlug), slug: String(data.slug ?? '') }
			} catch (error) {
				// One failed request must not pin every later click to nowhere.
				entityDescriptorCache.delete(key)
				throw error
			}
		})())
	}
	return entityDescriptorCache.get(key).catch(() => null)
}
import { createExpressionEvaluator, evaluatorDocumentUrl } from '../../composables/useExpressionEvaluator.js'
import { enableBoardLookStyle } from '../../utils/boardLookStyle.js'
import { rememberDetailRead } from '../../utils/detailWarmRead.js'
import { applyDocumentTitle, withoutEnvironmentPrefix } from '../../utils/documentTitle.js'
import { resolveDetailRecord } from './detailLookup.js'
import { defaultPageSidebars, defaultPageTypes } from './pageTypes.js'

const CnWidgetGrid = defineAsyncComponent(() => import('../CnWidgetGrid/CnWidgetGrid.vue').then((m) => m.default))
const CnMassExportDialog = defineAsyncComponent(() => import('../CnMassExportDialog/CnMassExportDialog.vue').then((m) => m.default))
const CnPageConfigModal = defineAsyncComponent(() => import('../../dialogs/CnPageConfigModal.vue').then((m) => m.default))
const CnBuildiqEditButton = defineAsyncComponent(() => import('../CnBuildiqEditButton/CnBuildiqEditButton.vue').then((m) => m.default))
const CnIndexSourcePage = defineAsyncComponent(() => import('../CnIndexSourcePage/CnIndexSourcePage.vue').then((m) => m.default))

/** Recognised fixed slot names for v2 manifests. */
const KNOWN_SLOTS = new Set(['body', 'sidebar', 'header-actions', 'footer', 'modal'])

/**
 * Test whether a slot name is a recognised v2 slot pattern.
 *
 * @param {string} slotName The slot name to test (e.g. `body`, `tab:overview`).
 * @return {boolean}
 */
function isKnownSlot(slotName) {
	if (!slotName) {
		return false
	}
	if (KNOWN_SLOTS.has(slotName)) {
		return true
	}
	if (/^tab:[^\s]+$/.test(slotName)) {
		return true
	}
	if (/^section:[^\s]+$/.test(slotName)) {
		return true
	}
	return false
}

/**
 * Read-only defaults applied when a type='index' page declares
 * `config.readOnly: true` (REQ-MIPFU-4 of manifest-index-page-followups).
 * Merged UNDER the explicit `config.*` props by `resolvedProps`, so
 * any explicit prop the manifest sets still wins.
 */
const READ_ONLY_DEFAULTS = Object.freeze({
	selectable: false,
	showAdd: false,
	showFormDialog: false,
	showEditAction: false,
	showCopyAction: false,
	showDeleteAction: false,
	showMassImport: false,
	showMassCopy: false,
	showMassDelete: false,
})

/**
 * The definition whose props a custom page declares: the component itself,
 * the component a `lazyComponent()` wrapper has loaded (a reactive ref, so a
 * computed reading it updates once it loads), or the component a
 * `defineAsyncComponent` wrapper resolved. Null while a wrapper has not
 * loaded yet, so the page receives none of the lifted fields until then.
 *
 * @param {object|null} component The dispatched component.
 * @param {number} _tick The renderer's async-resolution counter, read so a
 *   computed calling this re-runs once an async page resolves.
 * @return {object|null} The definition, or null.
 */
function customPageDefinition(component, _tick) {
	if (!component) {
		return null
	}
	if (component.__cnLazy) {
		return resolveLazyComponent(component)
	}
	if (typeof component.__asyncLoader === 'function') {
		return component.__asyncResolved || null
	}
	return component
}

export default {
	name: 'CnPageRenderer',

	components: {
		CnDependencyMissing,
		CnRegisterSchemaSelect,
		CnWidgetGrid,
		CnPageConfigModal,
		CnBuildiqEditButton,
		CnMassExportDialog,
		CnActionButtons,
		NcEmptyContent,
		ShapeOutline,
		LockOutline,
	},

	inject: {
		cnManifest: { default: null },
		/**
		 * The same manifest as `cnManifest`, but provided as a REF.
		 *
		 * Options-API `inject` resolves a plain provided value exactly once, at
		 * this component's creation, and `cnManifest` is a getter on CnAppRoot's
		 * provide object — so what arrives is a snapshot. A renderer created
		 * before edit mode keeps the pre-edit manifest object and never
		 * re-derives its page props from an in-app edit. `inject` unwraps a ref
		 * into a reactive getter instead, which is what makes those edits render
		 * (ADR-041).
		 */
		cnManifestSource: { default: null },
		cnCustomComponents: { default: () => ({}) },
		cnTranslate: { default: () => (key) => key },
		cnPageTypes: { default: null },
		cnRegistry: { default: () => ({}) },
		/** Permission strings the current user holds, provided by CnAppRoot. */
		cnPermissions: { default: () => [] },
		cnOpenModal: { default: null },
		/** ADR-041: true while the in-app editor is editing — makes the body grid draggable. */
		cnEditingBody: { default: false },
		/** The app's look, provided by CnAppRoot (`nextcloud` or `board`). */
		cnLook: { default: 'nextcloud' },
		/** The host's code document resolver, provided by CnAppRoot (sandboxed-code-frame D2). */
		cnCodeFrameUrl: { default: null },
	},

	/**
	 * Expose the current page's sidebar-visibility state and
	 * sidebar-component override to descendants (notably
	 * `CnAppRoot` which gates its `#sidebar` slot on
	 * `cnPageSidebarVisible.value` and renders
	 * `cnPageSidebarComponent.value` as the slot's default content).
	 * Each provider is a reactive holder so consumers can `inject`
	 * once and read `.value` whenever they render — Vue 2 reactivity
	 * tracks the mutation site (the watchers below in `data()`).
	 *
	 * `cnPageSidebarVisible` default holder value is `true`, so when
	 * `pages[].sidebar.show` is unset / `true`, behaviour matches
	 * today (slot renders).
	 *
	 * `cnPageSidebarComponent` default holder value is `null`, so
	 * when `pages[].sidebarComponent` is unset, the host App's
	 * `#sidebar` slot renders its consumer-supplied content (or
	 * nothing) — no behaviour change for apps that don't adopt the
	 * field.
	 */
	provide() {
		// `self` is load-bearing: `cnSlotColumns` below is a GETTER, and inside
		// a getter on that object literal `this` is the literal — not the
		// component. The getter is what keeps the provide tracking the active
		// page, and a getter cannot be an arrow function.
		// eslint-disable-next-line @typescript-eslint/no-this-alias
		const self = this
		// One expression evaluator per page (sandboxed-code-frame D9). It
		// creates its frame on the first expression and not before.
		this.expressionEvaluator = createExpressionEvaluator({
			url: () => evaluatorDocumentUrl(self.cnCodeFrameUrl, {
				appId: self.cnManifest?.appId ?? '',
				pageId: self.currentPage?.id ?? null,
			}),
		})
		return {
			cnExpressionEvaluator: this.expressionEvaluator,
			// The look for this page's descendants: the page's own
			// `config.look` when it is a known look, else the app's. A computed
			// ref so it follows the route, because provide() runs once.
			cnLook: computed(() => self.resolvedLook),

			// Per-page slot→columns override (page.config.slotColumns), read by
			// CnWidgetGrid. A getter so it tracks the active page reactively
			// despite provide() running once.
			get cnSlotColumns() {
				return self.currentPage?.config?.slotColumns ?? null
			},

			// `pages[].referencePreview`: whether a reference on this page shows
			// a summary of the record it points at, and the register and schema
			// of the detail page a route opens (CnRecordListWidget rows).
			cnReferencePreview: {
				get enabled() {
					return self.currentPage?.referencePreview === true
				},

				targetFor(routeName) {
					const page = typeof routeName === 'string' ? self.pageById?.get(routeName) : null
					const config = page?.type === 'detail' ? page.config || {} : null
					return config && typeof config.register === 'string' && typeof config.schema === 'string'
						? { register: config.register, schema: config.schema }
						: null
				},
			},

			cnPageSidebarVisible: this.pageSidebarVisible,
			cnPageSidebarComponent: this.pageSidebarComponent,
			// The tab title's record part: a CnDetailPage this renderer shows
			// names its record here (REQ-PGT-002). Absent outside a renderer,
			// so a detail page elsewhere leaves the title alone.
			cnDocumentTitle: {
				setRecord(name) {
					self.documentTitleRecord = {
						pageId: self.currentPage?.id ?? null,
						name: typeof name === 'string' ? name : '',
					}
				},
			},

			// Loaded object for a type:"detail" page (reactive holder). See
			// data().detailObjectContext. Descendant CnWidgetGrid reads this
			// to feed `objectData` / `schema` / `objectType` to detail widgets.
			cnDetailObjectContext: this.detailObjectContext,
			/**
			 * Bound dispatchAction for the v2 render path. Child widget
			 * components inject `cnDispatchAction` to dispatch manifest
			 * actions. Context is pre-bound with this component's
			 * $router and the injected cnRegistry; a caller may merge
			 * extra context (e.g. CnWidgetObjectTable passes
			 * `{ objectStore, source, row }` for `object-op` actions).
			 * The dispatch result is returned so async `object-op`
			 * dispatches can be awaited.
			 *
			 * @param {object} action The action to dispatch.
			 * @param {object} [extraContext] Extra context merged over the pre-bound one.
			 * @return {unknown} The dispatchAction return value (a promise for object-op).
			 */
			cnDispatchAction: (action, extraContext = {}) => {
				return dispatchAction(action, {
					router: this.$router ?? null,
					registry: this.cnRegistry,
					handlers: this.effectiveManifest?.actions ?? {},
					openModal: this._cnOpenModal,
					// `type:"export"` opens the shared CnMassExportDialog this
					// component mounts (Wave 1, nextcloud-vue#91).
					openExport: (exportAction) => {
						this.exportAction = exportAction
					},
					// `type:"open-form"` from a card opens the form through the
					// renderer's form host; a caller's own openForm still wins.
					openForm: (formAction) => this.openHostedForm(formAction),
					// The host translate function, so an api-call/agent action's
					// manifest-authored success/error toast localises exactly
					// like the rest of the page chrome. Identity by default.
					translate: (key) => this.tr(key),
					...extraContext,
				})
			},
		}
	},

	/**
	 * Forward listeners + attrs to the dispatched page component (B1).
	 *
	 * `inheritAttrs: false` opts the wrapping `.cn-page-renderer` <div>
	 * out of Vue's default non-prop-attribute fallthrough, so attributes
	 * the host passed to CnPageRenderer land on the dispatched page via
	 * `v-bind="{ ...$attrs, ...resolvedProps }"` instead. `v-on="$listeners"`
	 * does the same for events. Without this, built-in page components
	 * that emit (CnDashboardPage `@widget-refresh` / `@widget-request-feature`,
	 * CnIndexPage `@create` / `@edit` / `@delete`) cannot reach the host App.
	 *
	 * Resolved props win over `$attrs` on key collisions because the
	 * spread order is `{ ...$attrs, ...resolvedProps }`.
	 */
	inheritAttrs: false,

	props: {
		/**
		 * Manifest object. When omitted, falls back to the injected
		 * `cnManifest` from a CnAppRoot ancestor. Provide explicitly when
		 * mounting CnPageRenderer outside of CnAppRoot.
		 *
		 * @type {object|null}
		 */
		manifest: {
			type: Object,
			default: null,
		},

		/**
		 * Custom-component registry. Keys are the names referenced by
		 * `page.component` (for `type: "custom"` pages). When omitted,
		 * falls back to the injected `cnCustomComponents`.
		 *
		 * @type {object|null}
		 */
		customComponents: {
			type: Object,
			default: null,
		},

		/**
		 * Translate function. When omitted, falls back to the injected
		 * `cnTranslate`. Currently not used directly by the renderer
		 * itself — exposed as a prop for symmetry and so future page
		 * components rendered by the renderer can `inject('cnTranslate')`
		 * via the consumer's setup.
		 *
		 * @type {((text: string, placeholders?: object) => string)|null}
		 */
		translate: {
			type: Function,
			default: null,
		},

		/**
		 * Page-type registry. Map of `pages[].type` value → Vue
		 * component to mount. Consumers extend the library defaults by
		 * spreading them: `{ ...defaultPageTypes, report: MyReportPage }`.
		 *
		 * Falls back to the injected `cnPageTypes` and finally to the
		 * library's `defaultPageTypes`. The special `custom` type is
		 * NOT looked up here — it resolves through the customComponents
		 * registry instead.
		 *
		 * @type {object|null}
		 */
		pageTypes: {
			type: Object,
			default: null,
		},
	},

	/**
	 * Live updates for the v2 widget-grid detail path (#222). A
	 * `type:"detail"` page rendered through CnWidgetGrid gets its object
	 * from the `cnDetailObjectContext` holder (see `loadDetailObject`),
	 * NOT from a page component with its own subscription — so the
	 * renderer itself subscribes to `or-object-{id}` for the loaded
	 * object. The plugin's event-driven refetch then lands in
	 * `store.objects[slug][id]`, which the holder reads through
	 * reactively.
	 *
	 * The refs returned here are DRIVEN by `loadDetailObject`:
	 *   - `liveSubType` / `liveSubId` re-scope the subscription on route
	 *     or object change (the composable's epoch guard swaps handles).
	 *   - `liveSubEnabled` gates on (a) a v2 manifest page that actually
	 *     renders widget grids — the typed CnDetailPage dispatch path
	 *     manages its own subscription — and (b) the same
	 *     `config.subscribe: false` opt-out CnIndexPage / CnDetailPage
	 *     honour (manifest-live-updates).
	 *
	 * Laziness: `enabled` starts `false`, so mounting the renderer on
	 * any non-detail page causes zero transport activity (resolving the
	 * default store is inert per the plugin's laziness guarantee).
	 * Unmount and route changes release via the composable's own
	 * lifecycle; the polling fallback is the transport's concern.
	 *
	 * @return {object} Refs exposed on `this` for `loadDetailObject`.
	 */
	setup() {
		const liveSubType = ref('')
		const liveSubId = ref('')
		const liveSubEnabled = ref(false)
		let liveStore
		try {
			liveStore = useObjectStore()
		} catch {
			// Pinia not installed (stand-alone / unit-test mounts) — no
			// live updates; loadDetailObject degrades the same way.
			liveStore = null
		}
		if (liveStore) {
			useObjectSubscription(
				liveStore,
				liveSubType,
				liveSubId,
				{ enabled: () => Boolean(liveSubEnabled.value && liveSubType.value && liveSubId.value) },
			)
		}
		// Next and previous within the list a detail page was opened from
		// (`_from` and the list's search, sort and filters in the address).
		// The fetch waits a tick: the options API (the manifest's pages) is
		// set up after this function returns.
		const instance = getCurrentInstance()
		const navRoute = computed(() => instance?.proxy?.$route || null)
		const navId = computed(() => {
			const params = navRoute.value?.params || {}
			return params.id ?? params.objectId ?? null
		})
		const listNav = useListNavigation({
			route: navRoute,
			currentId: navId,
			fetchList: async (params) => {
				await nextTick()
				return instance.proxy.fetchListForNavigation(params)
			},
		})
		return { liveSubType, liveSubId, liveSubEnabled, listNav }
	},

	data() {
		// Reactive holders for the per-page sidebar visibility flag and
		// sidebar-component override. Both live on data() so Vue 2
		// reactivity tracks `.value` mutations in the watchers below;
		// `provide()` returns the same references so descendant injects
		// observe each update.
		return {
			// The register picked on the source picker, before a schema is.
			pickedRegister: '',
			// The tab title as Nextcloud rendered it ("Pipelinq - Nextcloud"),
			// without an environment prefix: the end of every page title, and
			// what is put back when the renderer unmounts (REQ-PGT-001).
			documentTitleBase: typeof document === 'undefined' ? '' : withoutEnvironmentPrefix(document.title),
			// The record a detail page reported through `cnDocumentTitle`, with
			// the page it was on: another page does not show it.
			documentTitleRecord: { pageId: null, name: '' },
			// Bumped when an async custom page (defineAsyncComponent) resolves, so the
			// props it declares are read again: `__asyncResolved` is not reactive.
			asyncPageResolved: 0,
			pageSidebarVisible: { value: true },
			pageSidebarComponent: { value: null },
			// Whether the per-page config modal (edit-mode cog) is open.
			showConfigModal: false,
			// Reactive holder for the loaded object of a `type:"detail"`
			// page. `null` until the async load resolves (and on non-detail
			// pages). Shape when populated:
			// `{ objectData, schema, objectType, objectId, register, store }`.
			// Published via provide() as `cnDetailObjectContext` and read by
			// descendant CnWidgetGrid instances, which merge it into each
			// body/sidebar widget's props so `data` / `metadata` /
			// `file-manager` widgets receive the object with no per-widget
			// manifest props.
			detailObjectContext: { value: null },
			// The record a `config.lookupField` detail page resolved its address
			// to (nextcloud-vue#3788): the request key it answers and the id the
			// record is read by. Until `key` matches the current request the
			// page body waits, so the native not-found state does not flash.
			detailLookup: { key: '', id: '' },
			// The `type:"export"` action currently shown in the shared
			// CnMassExportDialog export launcher (null = dialog closed). Set
			// by the `openExport` bound into the cnDispatchAction context.
			exportAction: null,
			// Whether the card form host (a button-less CnActionButtons) is mounted.
			formHostOn: false,
			// The page config overrides of the saved view the index page has
			// applied (CnIndexPage `view-overrides`), or null.
			viewOverrides: null,
		}
	},

	computed: {
		/**
		 * The route params an index page takes its register and schema from,
		 * when both are `@route.<param>` sentinels; otherwise null.
		 *
		 * @return {{register: string, schema: string}|null} The param names.
		 */
		routeSourceParams() {
			const page = this.currentPage
			if (page?.type !== 'index') {
				return null
			}
			const cfg = (page.config && typeof page.config === 'object' && !Array.isArray(page.config)) ? page.config : {}
			const register = typeof cfg.register === 'string' ? ROUTE_TOKEN_RE.exec(cfg.register)?.[1] : undefined
			const schema = typeof cfg.schema === 'string' ? ROUTE_TOKEN_RE.exec(cfg.schema)?.[1] : undefined
			return register && schema ? { register, schema } : null
		},

		/**
		 * Whether the page takes its register and schema from the address and
		 * the address does not name both, so the source picker shows instead.
		 *
		 * @return {boolean} True when the picker shows.
		 */
		routeSourceMissing() {
			const names = this.routeSourceParams
			if (!names) {
				return false
			}
			const params = this.$route?.params ?? {}
			return !params[names.register] || !params[names.schema]
		},

		/**
		 * The look this page is drawn in: its `config.look` when `nextcloud` or
		 * `board`, else the look it inherits from CnAppRoot.
		 *
		 * @return {string} `board` or `nextcloud`.
		 */
		resolvedLook() {
			const own = this.currentPage?.config?.look
			if (own === 'board' || own === 'nextcloud') {
				return own
			}
			return this.cnLook === 'board' ? 'board' : 'nextcloud'
		},

		/**
		 * The class on the page root when the page overrides the app's look
		 * (nearest wins); empty when it inherits, so an app without the key
		 * renders exactly as before.
		 *
		 * @return {string} `cn-look-board`, `cn-look-nextcloud` or `''`.
		 */
		pageLookClass() {
			const own = this.currentPage?.config?.look
			if (own !== 'board' && own !== 'nextcloud') {
				return ''
			}
			const inherited = this.cnLook === 'board' ? 'board' : 'nextcloud'
			return own === inherited ? '' : 'cn-look-' + own
		},

		/**
		 * Whether the body slot should be editable (ADR-041). Unwraps the
		 * injected `cnEditingBody`, which CnAppRoot provides as a raw ref.
		 *
		 * @return {boolean}
		 */
		bodyEditable() {
			const e = this.cnEditingBody
			return Boolean(e && typeof e === 'object' && 'value' in e ? e.value : e)
		},

		/**
		 * Convenience accessor on the reactive holder so the template
		 * `v-bind:class` reads a primitive boolean. Vue 2 templates
		 * unwrap `data` references but not arbitrary `{value}`
		 * holders, so this stays explicit.
		 */
		pageSidebarVisibleValue() {
			return this.pageSidebarVisible.value !== false
		},

		/**
		 * Entity options for the export launcher, from the active export
		 * action's `entities[]` (empty hides the picker).
		 *
		 * @return {Array<{id: string, label: string}>}
		 */
		exportDialogEntities() {
			const entities = this.exportAction && this.exportAction.entities
			if (!Array.isArray(entities)) {
				return []
			}
			return entities
				.map((e) => (typeof e === 'string' ? { id: e, label: e } : e))
				.filter((e) => e && e.id)
				.map((e) => ({ id: e.id, label: this.tr(e.label || e.id) }))
		},

		/**
		 * Format options for the export launcher, from the active export
		 * action's `formats[]` (bare ids are lifted to `{id, label}`).
		 * `undefined` when the action declares none, so the dialog's
		 * built-in Excel/CSV defaults apply.
		 *
		 * @return {Array<{id: string, label: string}>|undefined}
		 */
		exportDialogFormats() {
			const formats = this.exportAction && this.exportAction.formats
			if (!Array.isArray(formats) || formats.length === 0) {
				return undefined
			}
			return formats
				.map((f) => (typeof f === 'string' ? { id: f, label: f.toUpperCase() } : f))
				.filter((f) => f && f.id)
		},

		/**
		 * Effective manifest: explicit prop wins, then the reactive injected
		 * source, then the one-shot `cnManifest` snapshot for hosts that
		 * provide only that.
		 */
		effectiveManifest() {
			return this.manifest ?? this.cnManifestSource ?? this.cnManifest
		},

		/**
		 * True when the effective manifest is a v2 manifest.
		 * Detected by `manifest.$schema` containing `app-manifest-v2`.
		 *
		 * @return {boolean}
		 */
		isV2Manifest() {
			const schema = this.effectiveManifest?.$schema
			return typeof schema === 'string' && schema.includes('app-manifest-v2')
		},

		/**
		 * Groups the current page's `widgets[]` by slot value into a
		 * `Map<string, WidgetEntry[]>`. Entries with unrecognised slot
		 * patterns emit `console.warn` and are excluded.
		 *
		 * @return {Map<string, Array>}
		 */
		widgetsBySlot() {
			const page = this.currentPage
			const map = new Map()
			if (!page || !Array.isArray(page.widgets)) {
				return map
			}

			for (const widget of page.widgets) {
				const slot = widget?.slot
				if (!slot || !isKnownSlot(slot)) {
					// eslint-disable-next-line no-console
					console.warn(`[CnPageRenderer] Widget "${widget?.widgetKey}" in page "${page.id}" has unrecognised slot "${slot}". Skipping.`)
					continue
				}
				if (!map.has(slot)) {
					map.set(slot, [])
				}
				map.get(slot).push(widget)
			}

			return map
		},

		/**
		 * Whether the page's body widgets are hosted in the typed page's `body`
		 * slot: a `detail` or `dashboard` page on the library's own component
		 * (an app's replacement may not have the slot), #1265.
		 *
		 * @return {boolean}
		 */
		bodyHostedByTypedPage() {
			const type = this.currentPage?.type
			if (!this.widgetsBySlot.has('body') || (type !== 'detail' && type !== 'dashboard')) {
				return false
			}
			const component = this.resolvedComponent
			return Boolean(component) && component === defaultPageTypes[type]
		},

		/**
		 * Dynamic slot keys from widgetsBySlot that are not fixed known
		 * slot names (i.e. `tab:*` and `section:*` patterns).
		 *
		 * @return {string[]}
		 */
		dynamicSlotKeys() {
			const FIXED_SLOTS = ['body', 'sidebar', 'header-actions', 'footer', 'modal']
			const result = []
			for (const key of this.widgetsBySlot.keys()) {
				if (!FIXED_SLOTS.includes(key)) {
					result.push(key)
				}
			}
			return result
		},

		/**
		 * Proxy for the cnOpenModal inject so the provide() closure can
		 * reference `this._cnOpenModal` without binding issues.
		 *
		 * @return {?(key: string, props?: object) => void} The injected opener, or null.
		 */
		_cnOpenModal() {
			return typeof this.cnOpenModal === 'function' ? this.cnOpenModal : null
		},

		/** Effective custom-component registry. */
		effectiveCustomComponents() {
			return this.customComponents ?? this.cnCustomComponents ?? {}
		},

		/**
		 * Effective v2 component registry. Provided by CnAppRoot via the
		 * `registry` prop (kind-tagged entries: `widget`, `modal`, `page`,
		 * `form-field`, `cell-renderer`). Empty when consumers haven't
		 * migrated off the legacy `customComponents` prop yet. ADR-036.
		 *
		 * @return {object}
		 */
		effectiveRegistry() {
			return this.cnRegistry ?? {}
		},

		/**
		 * Effective page-type registry. Prop wins over inject; both
		 * fall back to the library's `defaultPageTypes`. Apps that want
		 * the library defaults plus extras typically construct the prop
		 * value as `{ ...defaultPageTypes, ...myExtras }`.
		 */
		effectivePageTypes() {
			return this.pageTypes ?? this.cnPageTypes ?? defaultPageTypes
		},

		/**
		 * The app this page needs but that is not installed, or null.
		 *
		 * Reads the page's `requiresApp` and answers with a dependency entry
		 * shaped the way CnDependencyMissing expects, so the same screen the
		 * app-level check uses is reused rather than a second one written.
		 *
		 * `isAppInstalled` is the SAME resolver `visibleIf.appInstalled` uses.
		 * Deliberately so: a menu entry hidden by one predicate and a page
		 * gated by a different one would drift, and the pair would disagree
		 * about whether the app is there.
		 *
		 * @return {{id: string, name: string}|null} The missing app, or null.
		 */
		/**
		 * The permission this page declares and the user does not hold, or null.
		 *
		 * The schema has carried `pages[].permission` as SCHEMA-ONLY since it
		 * was added: "CnPageRenderer / CnAppRoot do NOT currently gate the page
		 * on it; consumers that want enforcement filter the manifest themselves".
		 * No consumer did. So a page declaring it was hidden from the MENU by
		 * CnAppNav and served to anyone who typed its URL, which is the worst of
		 * the two: it reads as protected to whoever declared it.
		 *
		 * Measured on dossiq: a non-admin opening `/settings/integrations`
		 * directly got the page with seven links into admin settings, while the
		 * same account correctly saw no entry for it in the navigation.
		 *
		 * 🔑 THE SEMANTICS ARE CnAppNav's, DELIBERATELY, so the route and the
		 * menu agree. An empty list still means "the app did not say" and
		 * allows, exactly as the menu filter does. Refusing on an empty list
		 * would hide every declared page in an app that passes no `permissions`
		 * — which is the shape that once rendered an Admin-settings entry for
		 * nobody — and that is a separate decision from closing this hole.
		 *
		 * @return {string|null} The missing permission, or null when allowed.
		 */
		forbiddenPagePermission() {
			const required = this.currentPage?.permission
			if (!required) {
				return null
			}

			const held = Array.isArray(this.cnPermissions) ? this.cnPermissions : []
			if (held.length === 0) {
				return null
			}

			return held.includes(required) ? null : required
		},

		/**
		 * The feature toggle that switches this page off, or null.
		 *
		 * Pages carry no `visibleIf`; their menu entries do. A page is off when
		 * at least one menu entry routes to it and EVERY such entry (or one of
		 * its parents) names a `visibleIf.feature` that is off, so the route
		 * agrees with CnAppNav. A page reachable from any ungated entry renders.
		 *
		 * @return {string|null} The disabled feature key, or null.
		 */
		disabledPageFeature() {
			const pageId = this.currentPage?.id
			const menu = this.effectiveManifest?.menu
			if (!pageId || !Array.isArray(menu)) {
				return null
			}

			const offFeatures = []
			let entries = 0
			const walk = (items, inheritedOff) => {
				for (const item of items) {
					if (!item || typeof item !== 'object') {
						continue
					}
					const feature = item.visibleIf?.feature
					const ownOff = typeof feature === 'string' && feature !== '' && !featureEnabled(feature) ? feature : null
					const off = inheritedOff ?? ownOff
					if (item.route === pageId) {
						entries++
						offFeatures.push(off)
					}
					if (Array.isArray(item.children)) {
						walk(item.children, off)
					}
				}
			}
			walk(menu, null)

			if (entries === 0 || offFeatures.some((f) => f === null)) {
				return null
			}
			return offFeatures[0]
		},

		missingPageDependency() {
			const required = this.currentPage?.requiresApp
			if (!required) {
				return null
			}

			const id = (typeof required === 'string' ? required : required.id)
			if (!id || isAppInstalled(id)) {
				return null
			}

			return {
				id,
				name: (typeof required === 'object' && required.name) || id,
			}
		},

		/**
		 * Heading for the page-level missing-dependency screen.
		 *
		 * Overridden away from CnDependencyMissing's default ("Required apps
		 * are missing"), which is written for the app-level check where
		 * NOTHING works. Here the app is fine and one feature is not, and
		 * saying otherwise would send the reader looking for a broken install.
		 *
		 * @return {string} The heading.
		 */
		missingDependencyHeading() {
			return this.trOrLibrary('This feature needs another app')
		},

		/**
		 * Intro for the page-level missing-dependency screen.
		 *
		 * @return {string} The intro line.
		 */
		missingDependencyIntro() {
			const title = (this.currentPage?.title || '')
			if (title) {
				return this.trOrLibrary('"{page}" needs the following app to be installed and enabled.').replace('{page}', this.tr(title))
			}

			return this.trOrLibrary('This page needs the following app to be installed and enabled.')
		},

		/**
		 * The parts of the tab title: the record a detail page reported, the
		 * page's translated title and the title Nextcloud rendered.
		 *
		 * @return {{record: string, page: string, base: string}} The parts.
		 * @spec openspec/specs/page-titles/spec.md#requirement-the-tab-title-names-the-page-req-pgt-001
		 */
		documentTitleParts() {
			const page = this.currentPage
			const title = page?.title
			const reported = this.documentTitleRecord
			return {
				record: page && reported.pageId === page.id ? reported.name : '',
				page: typeof title === 'string' && title !== '' ? this.tr(title) : '',
				base: this.documentTitleBase,
			}
		},

		/**
		 * Page definition matching the current route name, or null.
		 *
		 * @return {object|null} The manifest page entry.
		 * @spec openspec/specs/index-page/spec.md
		 */
		currentPage() {
			// `meta.cnPageId` first, the route name second. The split route
			// `/<page>/split/:id` is registered under `<pageId>__split`, so
			// matching on the name alone would resolve it to no page at all
			// and render a blank screen at a perfectly valid address.
			// `buildManifestRoutes()` stamps the meta; a hand-written router
			// has none, and there the route name IS the page id.
			const pageId = pageIdForRoute(this.$route)
			if (!pageId) {
				return null
			}
			return this.pageById.get(pageId) ?? null
		},

		/**
		 * The record the split pane is showing, or null when this is not a
		 * split route.
		 *
		 * @return {string|null} The record id.
		 * @spec openspec/specs/index-page/spec.md
		 */
		currentSplitId() {
			return splitIdForRoute(this.$route)
		},

		/**
		 * `Map<pageId, page>` built once per manifest identity (Vue caches this
		 * computed until `effectiveManifest` changes), replacing per-recompute
		 * linear `pages.find()` — O(n) per navigation on large manifests
		 * (shillinq ships 223 pages). 2026-07-06 audit item 10.
		 */
		pageById() {
			const pages = this.effectiveManifest?.pages
			const index = new Map()
			if (Array.isArray(pages)) {
				for (const page of pages) {
					if (page && typeof page.id === 'string' && !index.has(page.id)) {
						index.set(page.id, page)
					}
				}
			}
			return index
		},

		/**
		 * `Map<"register schema", detailPage>` — the first detail page bound to
		 * each register+schema pair. Backs the index→detail row-click wiring
		 * without re-scanning all pages per index page and per row click.
		 * Memoized on `effectiveManifest`.
		 */
		detailPageByRegisterSchema() {
			const pages = this.effectiveManifest?.pages
			const index = new Map()
			if (Array.isArray(pages)) {
				for (const page of pages) {
					if (!page || page.type !== 'detail') {
						continue
					}
					const cfg = page.config || {}
					// A detail page bound to no register/schema is reached by name
					// only: keyed as "undefined undefined" it matched every index
					// without a source and opened an unrelated record (#2192).
					if (!cfg.register || !cfg.schema) {
						continue
					}
					const key = `${cfg.register} ${cfg.schema}`
					if (!index.has(key)) {
						index.set(key, page)
					}
				}
			}
			return index
		},

		/**
		 * Remount key for the dispatched page component. Includes the data source
		 * (register + schema) so changing it in the page-config modal remounts the
		 * page: the self-fetch composable binds its object type + schema once at
		 * setup, so without a remount a data-source change would leave the old
		 * columns, create/edit form, and "Add" label in place.
		 *
		 * A register or schema given as `@route.<param>` is resolved against the
		 * current address, so moving to another register or schema remounts too.
		 *
		 * @return {string} A key of `id:register:schema`.
		 */
		pageRenderKey() {
			const page = this.currentPage
			if (!page) {
				return 'none'
			}
			const cfg = (page.config && typeof page.config === 'object' && !Array.isArray(page.config)) ? page.config : {}
			// A query preset swaps the lenses and columns, so it remounts the
			// page: the active lens index belongs to the lenses it indexes.
			const preset = this.activeQueryPresetIndex >= 0 ? `:preset-${this.activeQueryPresetIndex}` : ''
			// Resolve `@route.<param>` first: a page whose register and schema come
			// from the address must remount when the address names another one.
			const params = this.$route?.params ?? {}
			const register = resolveRouteSentinels(cfg.register, params, page.id) || ''
			const schema = resolveRouteSentinels(cfg.schema, params, page.id) || ''
			// A `collectionUrl` with route tokens remounts the page when the address names another list, which starts again at page 1.
			const collection = typeof cfg.collectionUrl === 'string' && hasRouteUrlTokens(cfg.collectionUrl) ? `:${resolveRouteUrlTokens(cfg.collectionUrl, params) ?? 'none'}` : ''
			return [page.id, register, schema].join(':') + collection + preset
		},

		/**
		 * The index of the current index page's query preset that the route
		 * query matches, or -1.
		 *
		 * @return {number}
		 * @spec openspec/changes/screens-index-query-presets/specs/index-query-presets/spec.md#requirement-a-query-preset-overlays-lenses-columns-and-copy
		 */
		activeQueryPresetIndex() {
			const page = this.currentPage
			if (!page || page.type !== 'index' || !page.config || !Array.isArray(page.config.queryPresets)) {
				return -1
			}
			return matchQueryPreset(page.config.queryPresets, this.$route?.query || {})
		},

		/**
		 * Component to render for the current page. Looked up in
		 * `effectivePageTypes` for built-in / library / consumer-extended
		 * types; resolved against `effectiveCustomComponents` for
		 * `type: "custom"` pages.
		 *
		 * Async loading is the responsibility of whoever populated the
		 * `pageTypes` map (the library wraps each entry in
		 * `defineAsyncComponent`); the renderer treats any value in the
		 * map as a Vue component.
		 */
		/**
		 * Whether the current page renders any body content — a dispatched page
		 * component (index/detail/dashboard/custom-with-component) or a v2 `body`
		 * widget slot. False for a freshly-created custom page with no component
		 * and no widgets, which drives the builder empty-state (ADR-041) so the
		 * page still exposes the "Edit with Buildiq" affordance.
		 *
		 * @return {boolean}
		 */
		hasRenderableBody() {
			if (this.routeSourceMissing || this.resolvedComponent) {
				return true
			}
			if (this.isV2Manifest && this.widgetsBySlot && this.widgetsBySlot.has('body')) {
				return true
			}
			return false
		},

		/**
		 * The detail page a split pane mounts, resolved the same way the full
		 * route resolves it.
		 *
		 * The SAME component, deliberately. A second detail implementation
		 * for the pane would drift from the full page within a month, and the
		 * first thing to drift is always the thing only one of them has.
		 *
		 * @return {object|null} The manifest page entry, or null when the index has no detail page.
		 * @spec openspec/specs/index-page/spec.md
		 */
		splitDetailPage() {
			const page = this.currentPage
			if (!pageHasSplitView(page)) {
				return null
			}
			const cfg = page.config || {}
			const named = typeof cfg.rowRoute === 'string' && cfg.rowRoute !== ''
				? this.pageById.get(cfg.rowRoute)
				: null
			return named ?? this.detailPageByRegisterSchema.get(`${cfg.register} ${cfg.schema}`) ?? null
		},

		/**
		 * The component the split pane renders.
		 *
		 * @return {object|null} The page component, or null.
		 * @spec openspec/specs/index-page/spec.md
		 */
		splitPaneComponent() {
			const detail = this.splitDetailPage
			if (!detail) {
				return null
			}
			if (detail.type === 'custom') {
				return this.resolveCustomComponent(detail.component || detail.slots?.main, 'page') || null
			}
			return this.effectivePageTypes[detail.type] || null
		},

		/**
		 * The props the split pane's detail component is mounted with.
		 *
		 * Built from the detail page's own declaration, so the pane shows
		 * what the full route would show, plus the id the split address
		 * names.
		 *
		 * @return {object} The prop bag.
		 * @spec openspec/specs/index-page/spec.md
		 */
		splitPaneProps() {
			const detail = this.splitDetailPage
			const id = this.currentSplitId
			if (!detail || !id) {
				return {}
			}
			const config = detail.config || {}
			// `objectId` only, never a bare `id`. CnDetailPage declares no
			// `id` prop, so a bare one falls through onto the pane's root
			// element as a plain HTML attribute, and the page then answers to
			// `#case-1` alongside the skip link's own anchor.
			const props = { ...config, objectId: id }
			if (props.objectType === undefined && typeof config.schema === 'string' && config.schema !== '') {
				props.objectType = config.schema
			}
			for (const key of ['title', 'description', 'icon']) {
				if (detail[key] !== undefined) {
					props[key] = detail[key]
				}
			}
			if (detail.tabInAddress === true) {
				props.tabInAddress = true
			}
			if (detail.tabRoutes === true) {
				props.tabRoutes = true
			}
			if (detail.primaryAction) {
				props.primaryAction = detail.primaryAction
			}
			return props
		},

		resolvedComponent() {
			const page = this.currentPage
			if (!page) {
				return null
			}
			if (page.type === 'custom' && !page.component && page.config && typeof page.config === 'object' && page.config.code) {
				// Maker code (sandboxed-code-frame): the page body is the frame.
				return CnCodeFrameWidget
			}
			if (page.type === 'custom') {
				// Two authoring styles for a custom page body:
				//   1. `page.component` — a single registry component name.
				//   2. `page.slots.main` — the body component referenced via
				//      the generic slot map (same field used for header /
				//      actions / sidebar overrides). When `component` is
				//      absent we treat the `main` slot entry as the page body
				//      so a custom page authored purely with `slots` still
				//      renders. The remaining slot entries continue to mount
				//      as named slots inside it via `resolvedSlotEntries`.
				const name = page.component || page.slots?.main
				const resolved = this.resolveCustomComponent(name, 'page')
				if (!resolved) {
					// eslint-disable-next-line no-console
					console.warn(`[CnPageRenderer] Custom component "${name}" not found in registry for page id "${page.id}".`)
					reportDiagnosticOnce(`unknown-component|page|${name}`, { kind: 'unknown-component', name: String(name), where: 'page' })
					return null
				}
				return resolved
			}
			if (page.type === 'index' && page.config && typeof page.config === 'object' && page.config.sourcePicker === true) {
				// The reader picks the register and schema (index-page-source-picker).
				return CnIndexSourcePage
			}
			const component = this.effectivePageTypes[page.type]
			if (!component) {
				// eslint-disable-next-line no-console
				console.warn(`[CnPageRenderer] Unknown page type "${page.type}" for page id "${page.id}". Add it to the pageTypes registry (e.g. via the pageTypes prop on CnAppRoot or CnPageRenderer).`)
				reportDiagnosticOnce(`unknown-component|pageType|${page.type}`, { kind: 'unknown-component', name: String(page.type), where: 'pageType' })
				return null
			}
			return component
		},

		/**
		 * Props forwarded to the dispatched page component. Merges:
		 *
		 *   1. The page's static `config` object — manifest-authored data
		 *      shared across every visit to this route.
		 *   2. The router's `$route.params` — dynamic placeholders captured
		 *      from the URL (e.g. `/meetings/:id/live` → `{ id: '...' }`).
		 *      Without this merge, children that declare a route-derived
		 *      prop (`props: { id: { type: String, required: true } }`)
		 *      receive `undefined` even when the URL clearly contains the
		 *      value, because the generated route definition's `props: true`
		 *      only binds params to `CnPageRenderer` itself, not the
		 *      dispatched child component. Params take precedence over
		 *      `config` collisions so URL truth wins; config keeps acting
		 *      as a default-overrides layer.
		 *
		 * Per-type prop validation lives on the target components.
		 *
		 * @spec openspec/specs/index-page/spec.md
		 */
		resolvedProps() {
			const page = this.currentPage
			if (page?.type === 'custom' && !page.component && page.config && typeof page.config === 'object' && page.config.code) {
				// A code page gets its code block and id only: nothing else of the
				// config falls through onto the frame.
				return { code: page.config.code, pageId: String(page.id || ''), title: typeof page.title === 'string' ? this.tr(page.title) : '' }
			}
			// Normalise to a plain object: an empty `config: {}` round-trips
			// through PHP/JSON as `[]`, and spreading an array would silently
			// contribute no config keys (register/schema/columns) to the page.
			const rawConfig = (page?.config && typeof page.config === 'object' && !Array.isArray(page.config)) ? page.config : {}
			// Clone params — `resolvedProps` MAY add normalised aliases
			// (e.g. `objectId` for type='detail') and we must not mutate
			// the live `$route.params` object.
			const params = { ...(this.$route?.params ?? {}) }
			// `manifest-route-param-sentinel`: substitute every
			// `@route.<param>` string in the config subtree with the
			// matching `$route.params.<param>` value before any other
			// merge. Unresolved sentinels become null (with a one-shot
			// console.warn per pageId+sentinel).
			const pageId = page?.id ?? '<unknown>'
			let config = resolveRouteSentinels(rawConfig, params, pageId)
			// An index page's `collectionUrl` follows the address (`:name`, `{name}`,
			// `@route.name`). A route without the parameter reads nothing: the page
			// gets an empty list and shows its empty state, never a request to a URL
			// with the placeholder left in.
			if (page?.type === 'index' && typeof config.collectionUrl === 'string' && hasRouteUrlTokens(config.collectionUrl)) {
				const filled = resolveRouteUrlTokens(config.collectionUrl, params)
				config = filled === null
					? { ...config, collectionUrl: '', objects: [] }
					: { ...config, collectionUrl: filled }
			}
			// Schema v2 lifts a uniform set of page-level fields out of
			// `config` so every page type can declare them without
			// per-type schema branches. Forward those to the dispatched
			// component so they reach typed props (e.g.
			// CnDetailPage.title, CnDetailPage.widgets). Listed
			// explicitly to keep the prop surface minimal — schema
			// fields not in this list stay private to the renderer.
			const topLevel = {}
			for (const key of ['title', 'description', 'icon', 'widgets', 'actions', 'sidebar']) {
				if (page && page[key] !== undefined) {
					topLevel[key] = page[key]
				}
			}
			// type:"custom" dispatches an app-authored component that usually
			// declares NONE of the lifted fields as props. Vue's attribute
			// fallthrough would then paint them onto the component's root
			// element as plain HTML attributes — `title="Vault"` becomes a
			// browser tooltip hovering over the ENTIRE page, and icon/widgets
			// turn into junk markup. Forward a lifted field to a custom
			// component only when its definition actually declares the prop.
			if (page?.type === 'custom') {
				// A defineAsyncComponent wrapper exposes no `props` until its
				// loader resolves — unwrap the resolved definition when
				// available so a lazily-registered custom page still receives
				// its declared lifted fields. Before resolution the fields
				// are withheld, which is the safe default here: withheld
				// means no stray root attributes, and the async component
				// renders nothing yet anyway.
				const declared = customPageDefinition(this.resolvedComponent, this.asyncPageResolved)?.props
				const declares = (key) => (Array.isArray(declared)
					? declared.includes(key)
					: Boolean(declared && key in declared))
				for (const key of Object.keys(topLevel)) {
					if (!declares(key)) {
						delete topLevel[key]
					}
				}
			}
			// NOTE on ADR-036 page-level `widgets[]`: it is NOT translated into
			// the typed component's `widgets` + `layout` props here.
			//
			// An earlier cut of this fix did exactly that, and the suite caught
			// why it is wrong: body widgets on the widget-grid path are fed
			// their object context by the live-context HOLDER
			// (`detailObjectContext`, #222) — subscription, re-render on store
			// cache updates, re-scoping when the route object changes. Handing
			// the widgets to the typed component instead silently dropped all
			// of that; `CnPageRendererV2DetailLiveContext` went red on the
			// widget rendering "none" where the holder had been supplying the
			// object.
			//
			// So the widgets keep being rendered by CnWidgetGrid, with the
			// holder intact. The typed component supplies only its chrome, by
			// hosting the grid in its `body` slot (see the template), and gets
			// no slot-shaped entries as its own `widgets` prop.
			if (this.bodyHostedByTypedPage) {
				delete topLevel.widgets
			}
			// `config.actionToggles` is a typed object sugaring the nine
			// show*/selectable toggles on type='index' pages. Flatten
			// each key into the top-level config namespace UNDER any
			// explicit config.<key> (so explicit wins). Strip the
			// container before forwarding — CnIndexPage has no
			// `actionToggles` prop.
			const isIndex = page?.type === 'index'
			// A query preset (`config.queryPresets`): the menu entry's query
			// brings its own lenses, columns and copy to the same page.
			if (isIndex && Array.isArray(config.queryPresets)) {
				const preset = config.queryPresets[this.activeQueryPresetIndex] || null
				config = applyQueryPreset(config, preset)
				if (preset && typeof preset.title === 'string' && preset.title !== '') {
					topLevel.title = preset.title
				}
			}
			// The applied saved view's overrides, over the page and its preset.
			if (isIndex && this.viewOverrides) {
				config = applySavedViewOverrides(config, this.viewOverrides)
			}
			// When an index page has somewhere to open a row, make a row click
			// go there: set `rowClickToView` so the row body emits `row-click`
			// (→ onRowOpen navigates) even though the page is selectable.
			// Selection stays available via the checkbox. An explicit
			// `config.rowClickToView` still wins (merged below).
			//
			// Two ways to have somewhere to open:
			//   1. `config.rowRoute` — an explicit route/page NAME. Needed
			//      whenever the row's detail surface is NOT a `type:"detail"`
			//      page: a `type:"custom"` authoring canvas, a form page, a
			//      page in another register. Without this the key parsed,
			//      validated and did nothing, so a manifest that authored it
			//      shipped an index whose rows were simply dead on click
			//      (observed on hermiq GraphIndex → GraphDetail).
			//   2. A matching `type:"detail"` page (same register + schema).
			if (isIndex && pageHasSplitView(page)) {
				// The split view and the record it is showing. `splitId` comes
				// from the route rather than from config, because the address
				// is the source of truth for which record is open: that is
				// what makes the split view a place you can link to.
				topLevel.splitView = page.splitView
				topLevel.splitId = this.currentSplitId || ''
				topLevel.splitCloseRoute = page.id
			}
			if (isIndex && typeof page?.rankField === 'string' && page.rankField !== '') {
				topLevel.rankField = page.rankField
			}
			if (isIndex && page?.manualOrder === true) {
				topLevel.manualOrder = true
				topLevel.manualOrderId = page.id
			}
			if (isIndex) {
				const hasRowRoute = typeof config.rowRoute === 'string' && config.rowRoute !== ''
				const hasDetail = this.detailPageByRegisterSchema.has(`${config.register} ${config.schema}`)
				if (hasRowRoute || hasDetail || pageHasSplitView(page)) {
					topLevel.rowClickToView = true
					// The View row action links to where a row click opens.
					topLevel.viewTo = (row) => this.rowOpenTarget(row)
				} else if (config.rowClickToView === true) {
					// Nowhere to open a row, so the click selects instead of doing nothing.
					config = { ...config, rowClickToView: false }
				}
				// `editOpensDetail` is NOT derived from that signal. It used to be,
				// on the reasoning that a record with a detail page is better edited
				// there than in a modal of flat scalars. But `@editOpen` is bound to
				// the same `onRowOpen` as `@rowClick`, so the result was an Edit that
				// did precisely what clicking the row does — the pane on a split
				// view, the detail page otherwise — and no way left to reach the
				// form. Opening a record and editing it are different acts and get
				// different affordances. A page that does want the old routing asks
				// for it with `config.editOpensDetail: true`.
			}
			let normalizedConfig = config
			if (isIndex && config.actionToggles && typeof config.actionToggles === 'object' && !Array.isArray(config.actionToggles)) {
				const { actionToggles, ...rest } = config
				normalizedConfig = { ...actionToggles, ...rest }
			}
			// Type='detail' object-context mapping. The manifest declares
			// `config.schema` and `:id` route param; CnDetailPage's
			// sidebar gating needs `objectType` + `objectId` props (see
			// CnDetailPage.syncSidebarState — `objectSidebarState.active`
			// stays false without them, so the host's mounted
			// CnObjectSidebar never renders). Bridge the names here so
			// every consumer doesn't have to duplicate the alias in its
			// own customComponents wrapper. Only fills when the typed
			// prop is unset, so `config.objectType` or
			// `params.objectId` still wins.
			const isDetail = page?.type === 'detail'
			if (isDetail && page.tabInAddress === true) {
				topLevel.tabInAddress = true
			}
			if (isDetail && page.tabRoutes === true) {
				topLevel.tabRoutes = true
			}
			if (isDetail && page.primaryAction) {
				topLevel.primaryAction = page.primaryAction
			}
			if (isDetail) {
				// The other half of the index rule above: a schema-bound detail
				// page gets its own Edit affordance. Set unconditionally for
				// schema-bound detail pages — the index stops offering the modal
				// for exactly this set of pages, so a detail page that did not
				// gain the button would leave its records with no edit surface at
				// all. `config.showEditAction` still wins (merged below).
				if (typeof normalizedConfig.schema === 'string' && normalizedConfig.schema.length > 0) {
					topLevel.showEditAction = true
				}
				if (normalizedConfig.objectType === undefined && typeof normalizedConfig.schema === 'string' && normalizedConfig.schema.length > 0) {
					normalizedConfig = { ...normalizedConfig, objectType: normalizedConfig.schema }
				}
				// A page whose record is named by another route param (`config.idParam`,
				// e.g. `@route.docId` on `/woo/:id/documents/:docId`) loads that record,
				// not the parent the `:id` param names.
				const configuredId = normalizedConfig.idParam
				if (params.objectId === undefined && typeof configuredId === 'string' && configuredId.length > 0) {
					params.objectId = configuredId
				} else if (params.objectId === undefined && typeof params.id === 'string' && params.id.length > 0) {
					params.objectId = params.id
				}
				// A `config.lookupField` page reads the record its address resolved to.
				if (this.detailLookupObjectId !== null) {
					params.objectId = this.detailLookupObjectId
				}
				Object.assign(topLevel, this.listNavigationProps())
				const listPage = this.listPageForDetail(normalizedConfig)
				if (listPage) {
					topLevel.notFoundRoute = { name: listPage.id }
					topLevel.notFoundRouteLabel = this.tr(listPage.title || listPage.id)
				}
			}
			// manifest-offline-block: a form page listed in `offline.forms` is an
			// offline form (it queues its submission without a connection), and
			// an index or detail page over a take-along register and schema reads
			// that set from the device while offline. Only a manifest with an
			// `offline` block sets either, so no other page opens the offline
			// database.
			const manifest = this.effectiveManifest
			if (page && hasOfflineBlock(manifest)) {
				if (page.type === 'form' && offlineForms(manifest).some((form) => form.id === page.id)) {
					topLevel.offline = true
				}
				if ((isIndex || isDetail) && takeAlongFor(manifest, normalizedConfig.register, normalizedConfig.schema) !== null) {
					topLevel.offlineTakeAlong = true
				}
			}
			// `config.readOnly:true` shorthand on type='index' (REQ-MIPFU-4):
			// expand to the nine read-only flags MERGED UNDER `config.*`
			// so explicit `config.showAdd:true` still wins. Strip the
			// `readOnly` key before forwarding — CnIndexPage has no
			// `readOnly` prop.
			if (isIndex && normalizedConfig.readOnly === true) {
				const { readOnly, ...rest } = normalizedConfig
				return { ...topLevel, ...READ_ONLY_DEFAULTS, ...rest, ...params }
			}
			// `config.createOverride` can be declared in the JSON manifest as a
			// STRING naming an async create handler the consumer registered in
			// its customComponents registry (functions are valid registry
			// values). Resolve it to the function so CnIndexPage's per-schema
			// create-override hook fires from a purely declarative page. A
			// non-string value (an actual function passed programmatically) is
			// left untouched. Unresolved names are dropped with a one-shot warn.
			if (isIndex && typeof normalizedConfig.createOverride === 'string') {
				const name = normalizedConfig.createOverride
				const fn = this.resolveCreateOverride(name)
				const { createOverride, ...rest } = normalizedConfig
				if (typeof fn === 'function') {
					normalizedConfig = { ...rest, createOverride: fn }
				} else {
					// eslint-disable-next-line no-console -- a deliberate warning to the developer integrating this component
					console.warn(`[CnPageRenderer] config.createOverride "${name}" did not resolve to a registered function; dropping it.`)
					normalizedConfig = rest
				}
			}
			// A named entity source loads with the `sourceConfig` PROP, and the
			// renderer never set it: config keys spread as individual props, so
			// `config.app` (flows) or `config.scope` (tasks) reached the page as
			// inert attributes and the loader received `{}`. Hand the resolved
			// config through as the default `sourceConfig` — the loader picks
			// the keys it knows and ignores the rest. An explicit
			// `config.sourceConfig` block still wins unchanged.
			if (isIndex
				&& typeof normalizedConfig.entitySource === 'string'
				&& normalizedConfig.entitySource.length > 0
				&& normalizedConfig.sourceConfig === undefined) {
				normalizedConfig = { ...normalizedConfig, sourceConfig: { ...normalizedConfig } }
			}
			// Precedence (highest wins): route params > config > top-level
			// page fields. URL truth trumps everything; config trumps
			// top-level so per-route config still beats the page default.
			return { ...topLevel, ...normalizedConfig, ...params }
		},

		/**
		 * The lookup a `type:"detail"` page with `config.lookupField` asks for
		 * (nextcloud-vue#3788), or null for every other page. The value is the
		 * route param named like the field (`:slug` for `lookupField: "slug"`),
		 * else the page's usual id param.
		 *
		 * @return {{key: string, register: string, schema: string, slug: string, value: string, lookupField: string}|null}
		 */
		detailLookupRequest() {
			const page = this.currentPage
			const lookupField = page?.type === 'detail' ? page.config?.lookupField : undefined
			if (typeof lookupField !== 'string' || lookupField === '') {
				return null
			}
			const params = { ...(this.$route?.params ?? {}) }
			const config = resolveRouteSentinels(page.config ?? {}, params, page.id ?? '<unknown>')
			const { register, schema } = config
			const value = params[lookupField] || config.idParam || config.objectId || params.objectId || params.id
			if (typeof register !== 'string' || register === ''
				|| typeof schema !== 'string' || schema === ''
				|| typeof value !== 'string' || value === '') {
				return null
			}
			const slug = `${register}-${schema}`
			return { key: [slug, lookupField, value].join('\u0000'), register, schema, slug, value, lookupField }
		},

		/**
		 * Whether a `config.lookupField` page is still resolving its address.
		 *
		 * @return {boolean}
		 */
		detailLookupPending() {
			const request = this.detailLookupRequest
			return request !== null && this.detailLookup.key !== request.key
		},

		/**
		 * The id a `config.lookupField` page reads its record by, or null when
		 * the page has no lookup or it is still running. With no match it is the
		 * address value itself, which the native read cannot find either, so the
		 * detail page shows its own not-found state.
		 *
		 * @return {string|null}
		 */
		detailLookupObjectId() {
			if (this.detailLookupRequest === null || this.detailLookupPending) {
				return null
			}
			return this.detailLookup.id
		},

		/**
		 * Resolved `{ register, schema, objectId, slug }` for a
		 * `type:"detail"` page, or `null` for any other page (or when the
		 * triple is incomplete). `objectId` comes from the resolved
		 * `config.idParam` (a `@route.*` sentinel like `"@route.id"`),
		 * falling back to `config.objectId`, the `:objectId` route param,
		 * then the `:id` route param. `slug` is the `${register}-${schema}`
		 * object-type key registered in the store (matches the convention
		 * used by `autoRegisterCustomTypes` and CnIndexPage self-fetch).
		 *
		 * Drives `loadDetailObject` (watched below). Kept separate from
		 * `resolvedProps` so the (potentially async) object load only runs
		 * for detail pages and only re-runs when the triple changes.
		 *
		 * @return {{register: string, schema: string, objectId: string, slug: string}|null}
		 */
		detailLoadContext() {
			// A split address resolves to the INDEX page, so the pane's record
			// needs the detail page the pane mounts. Without it the pane got no
			// object context at all and every `@object.<field>` token in it
			// resolved against nothing.
			const onDetailRoute = this.currentPage?.type === 'detail'
			const splitId = this.currentSplitId
			const page = onDetailRoute
				? this.currentPage
				: (splitId ? this.splitDetailPage : null)
			if (!page || page.type !== 'detail') {
				return null
			}
			const params = { ...(this.$route?.params ?? {}) }
			const config = resolveRouteSentinels(page.config ?? {}, params, page.id ?? '<unknown>')
			const register = config.register
			const schema = config.schema
			// The split address names the record, not the detail page's idParam.
			if (onDetailRoute && this.detailLookupPending) {
				return null
			}
			const lookedUp = onDetailRoute ? this.detailLookupObjectId : null
			const objectId = lookedUp !== null
				? lookedUp
				: onDetailRoute
					? (config.idParam || config.objectId || params.objectId || params.id)
					: splitId
			if (typeof register !== 'string' || register.length === 0
				|| typeof schema !== 'string' || schema.length === 0
				|| typeof objectId !== 'string' || objectId.length === 0) {
				return null
			}
			return { register, schema, objectId, slug: `${register}-${schema}` }
		},

		/**
		 * Combined slot-override map for the dispatched page component.
		 * Sources:
		 *   1. `page.slots` — generic { slotName: registryName } map.
		 *   2. `page.headerComponent` — sugar for `slots.header`.
		 *   3. `page.actionsComponent` — sugar for `slots.actions`.
		 *
		 * Sugar fields take precedence when both are set so that the
		 * legacy fields remain meaningful in mixed manifests. Returned
		 * as an array of `{ name, component }` entries to make the
		 * `<template v-for>` + dynamic-slot-name pattern work in Vue 2.
		 */
		/**
		 * The DETAIL page's own slot components, for the record mounted in the
		 * split pane.
		 *
		 * `resolvedSlotEntries` belongs to the index page and cannot serve here:
		 * the pane mounts a different manifest page, and a `type: "custom"` widget
		 * resolves through its host page's `slots` map and nothing else. Without
		 * this the pane drew an empty grid cell wherever the detail page declared
		 * one — the same widget renders correctly on its own route, so the record
		 * silently lost content by being opened beside the list instead of from it.
		 *
		 * @return {Array<{name: string, component: object}>}
		 */
		splitPaneSlotEntries() {
			const page = this.splitDetailPage
			if (!page) {
				return []
			}
			// Same two sugar keys `resolvedSlotEntries` maps for the full route,
			// or the pane silently drops the page's actions component.
			const map = { ...(page.slots ?? {}) }
			if (page.headerComponent) {
				map.header = page.headerComponent
			}
			if (page.actionsComponent) {
				map.actions = page.actionsComponent
			}
			const entries = []
			for (const [name, registryName] of Object.entries(map)) {
				const component = this.resolveRegistryName(registryName, name)
				if (component) {
					entries.push({ name, component })
				}
			}
			return entries
		},

		resolvedSlotEntries() {
			const page = this.currentPage
			if (!page) {
				return []
			}
			const map = page.type === 'index' ? applySavedViewSlots(page.slots, this.viewOverrides) : { ...(page.slots ?? {}) }
			// For a custom page that has no explicit `component`, `slots.main`
			// is promoted to the page BODY by `resolvedComponent`, so drop it
			// here — otherwise it would also try to mount as a (non-existent)
			// `main` named slot inside itself.
			if (page.type === 'custom' && !page.component && map.main) {
				delete map.main
			}
			if (page.headerComponent) {
				map.header = page.headerComponent
			}
			if (page.actionsComponent) {
				map.actions = page.actionsComponent
			}
			const entries = []
			for (const [name, registryName] of Object.entries(map)) {
				const component = Array.isArray(registryName)
					? this.slotSequence(registryName, name)
					: this.resolveRegistryName(registryName, name)
				if (component) {
					entries.push({ name, component })
				}
			}
			return entries
		},

		/**
		 * Per-page sidebar visibility flag derived from the page
		 * entry's top-level `sidebar.show` field (sibling of `config`).
		 * Defaults to `true` when unset. Watched below to push the
		 * value into the reactive `pageSidebarVisible` holder shared
		 * via provide/inject with `CnAppRoot`.
		 */
		currentPageSidebarVisible() {
			const page = this.currentPage
			if (!page || !page.sidebar || typeof page.sidebar !== 'object') {
				return true
			}
			return page.sidebar.show !== false
		},

		/**
		 * Per-page sidebar component derived from the page entry's
		 * top-level `sidebarComponent` field (sibling of `config`).
		 * The string is resolved against the effective
		 * `customComponents` registry — same registry as
		 * `headerComponent`, `actionsComponent`, `cardComponent`, and
		 * `slots.*`. Returns `null` when the field is unset, the
		 * registry name is missing, or resolution fails (a
		 * `console.warn` is logged in the missing-name case so
		 * manifest authors notice misconfiguration). Watched below to
		 * push the value into the reactive `pageSidebarComponent`
		 * holder shared via provide/inject with `CnAppRoot`. A page type with
		 * a default sidebar (`flow`: CnFlowSidebar) mounts it when the page
		 * names none and does not hide its sidebar.
		 *
		 * @return {object|null} The resolved Vue component, or null.
		 * @spec openspec/specs/pl4-roadmap-flow/spec.md#requirement-a-flow-page-mounts-the-flow-sidebar-by-default
		 */
		currentPageSidebarComponent() {
			const page = this.currentPage
			if (!page) {
				return null
			}
			// In the board look a flow page is CnFlowBoard, which carries the flow's
			// controls itself behind its side panel button (PqFlow, DqFlow): an
			// app sidebar beside it took the canvas's width.
			if (this.resolvedLook === 'board' && defaultPageSidebars[page.type]) {
				return null
			}
			if (typeof page.sidebarComponent !== 'string' || page.sidebarComponent.length === 0) {
				const sidebarShown = !page.sidebar || typeof page.sidebar !== 'object' || page.sidebar.show !== false
				return (sidebarShown && defaultPageSidebars[page.type]) || null
			}
			const name = page.sidebarComponent
			const resolved = this.resolveCustomComponent(name, 'page')
			if (!resolved) {
				// eslint-disable-next-line no-console
				console.warn(`[CnPageRenderer] Sidebar component "${name}" referenced by page id "${page.id}" not found in registry or customComponents.`)
				reportDiagnosticOnce(`unknown-component|sidebar|${name}`, { kind: 'unknown-component', name: String(name), where: 'sidebar' })
				return null
			}
			return resolved
		},

		/**
		 * @deprecated Use `resolvedSlotEntries` for general slot
		 * resolution. Retained for compatibility with code that read the
		 * computed directly.
		 */
		headerOverride() {
			return this.resolvedSlotEntries.find((e) => e.name === 'header')?.component ?? null
		},

		/**
		 * @deprecated See `headerOverride`.
		 */
		actionsOverride() {
			return this.resolvedSlotEntries.find((e) => e.name === 'actions')?.component ?? null
		},
	},

	watch: {
		/**
		 * Another page gets its own evaluator document: drop the frame of the last one.
		 *
		 * @param {string|undefined} id The new page id.
		 * @param {string|undefined} before The last page id.
		 */
		'currentPage.id': function(id, before) {
			if (id !== before) {
				this.expressionEvaluator?.destroy()
			}
		},

		/**
		 * Name the page in the tab title on every route (WCAG 2.4.2).
		 *
		 * @spec openspec/specs/page-titles/spec.md#requirement-the-tab-title-names-the-page-req-pgt-001
		 */
		documentTitleParts: {
			immediate: true,
			handler(parts) {
				applyDocumentTitle(parts)
			},
		},

		/**
		 * An async custom page that has not resolved yet receives none of the
		 * lifted fields (see `resolvedProps`). Load it here and bump the
		 * counter once it resolves, so its declared props (title, icon, ...)
		 * are forwarded. A `lazyComponent()` page needs nothing: its resolved
		 * component sits in a reactive ref.
		 *
		 * @param {object|null} component The dispatched component.
		 * @return {void}
		 */
		resolvedComponent: {
			immediate: true,
			handler(component) {
				if (component && typeof component.__asyncLoader === 'function' && !component.__asyncResolved) {
					Promise.resolve(component.__asyncLoader())
						.then(() => { this.asyncPageResolved += 1 })
						.catch(() => {})
				}
			},
		},

		/**
		 * Switch the board-look rules on before the first render of a page drawn in the board look.
		 *
		 * @spec openspec/specs/library-stylesheet/spec.md#requirement-the-board-look-rules-are-active-only-where-the-board-look-is-used
		 */
		resolvedLook: {
			immediate: true,
			handler(value) {
				if (value === 'board') {
					enableBoardLookStyle()
				}
			},
		},

		/**
		 * Auto-register object types for `type:"custom"` pages whose
		 * manifest config declares `register` + `schema` (single type)
		 * and/or `types: [{ name, register, schema }, ...]` (multi-type).
		 *
		 * For `type:"index"` and `type:"detail"` pages, the underlying
		 * CnIndexPage / CnDetailPage components self-register when
		 * mounted with `register` + `schema` props — so the renderer
		 * does nothing extra for those. Custom components have no such
		 * guarantee: they are bespoke per-app Vue components and would
		 * each have to remember to call `registerObjectType` in their
		 * own `mounted()` hook. Mirroring index/detail's zero-config
		 * behaviour for the manifest-driven custom case (declared
		 * `register` + `schema`) keeps the manifest the single source
		 * of truth and removes a per-component landmine.
		 *
		 * Runs `immediate: true` so first mount registers before the
		 * custom component's mounted() hook fires; re-runs on route
		 * change in case the same CnPageRenderer instance is reused
		 * for a different `type:"custom"` page.
		 *
		 * Defensive: every step is wrapped — a Pinia-not-installed
		 * test harness, a missing store method, or a thrown error
		 * inside `registerObjectType` all degrade to a single
		 * `console.warn` so the page still mounts.
		 *
		 * See issue ConductionNL/nextcloud-vue#341.
		 */
		currentPage: {
			immediate: true,
			handler(page) {
				this.autoRegisterCustomTypes()
				// The widgets' renderer chunks load now, not when the grid first renders.
				preloadWidgetRenderers(page && page.config)
			},
		},

		// A remounted page has applied no view yet.
		pageRenderKey() {
			this.viewOverrides = null
		},

		currentPageSidebarVisible: {
			immediate: true,
			handler(visible) {
				// Mutate the shared holder's `.value` so descendant
				// injects (notably CnAppRoot) re-render the slot gate.
				this.pageSidebarVisible.value = visible
				// When BOTH visibility is off AND a sidebar component
				// was declared, the sidebarComponent is dead config.
				// Log once at watcher flush time so manifest authors
				// notice the misconfiguration. Visibility wins — the
				// component holder still carries the resolved value
				// for downstream consumers that inspect it directly.
				if (visible === false && this.currentPage?.sidebarComponent) {
					// eslint-disable-next-line no-console
					console.warn(`[CnPageRenderer] Page id "${this.currentPage.id}" declares both sidebar.show: false and sidebarComponent "${this.currentPage.sidebarComponent}". Visibility wins; the sidebarComponent will not render.`)
				}
			},
		},

		currentPageSidebarComponent: {
			immediate: true,
			handler(component) {
				// Mutate the shared holder's `.value` so descendant
				// injects (notably CnAppRoot) re-render the slot
				// default content with the resolved component.
				this.pageSidebarComponent.value = component
			},
		},

		/**
		 * Load (and reload on change) the object backing a `type:"detail"`
		 * page so its body/sidebar widgets can render it. Runs
		 * `immediate: true` so the first paint kicks the fetch; re-runs
		 * whenever the register/schema/objectId triple changes (e.g.
		 * navigating between two detail routes on the same renderer).
		 * Clears the context on non-detail pages.
		 */
		detailLoadContext: {
			immediate: true,
			deep: true,
			handler() {
				this.loadDetailObject()
			},
		},

		'detailLookupRequest.key': {
			immediate: true,
			handler() {
				this.resolveDetailLookup()
			},
		},
	},

	/**
	 * Keep and report a render error, then let it travel on to the app's errorHandler.
	 *
	 * @param {Error} error The error.
	 * @param {object} instance The component that threw.
	 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-can-carry-recent-errors-and-logs
	 */
	errorCaptured(error, instance) {
		// Report, then let the error travel on to the app's own errorHandler.
		const component = (instance && instance.$options && (instance.$options.name || instance.$options.__name)) || 'unknown'
		const message = error && error.message ? String(error.message) : String(error)
		recordBrowserError(message, component)
		reportDiagnostic(() => ({ kind: 'render-error', component, message }))
	},

	created() {
		// Surface the page id in Vue devtools and stack traces. The base
		// component name `CnPageRenderer` becomes `CnPageRenderer:<id>`
		// for the lifetime of this instance.
		if (this.currentPage) {
			this.$options.name = `CnPageRenderer:${this.currentPage.id}`
		} else if (this.$route) {
			// Router is present but no page matches — warn so developers notice misconfigured routes.
			// eslint-disable-next-line no-console
			console.warn(`[CnPageRenderer] No page found for $route.name = "${this.$route.name}". The renderer will mount nothing.`)
		}
	},

	/**
	 * Put back the tab title the renderer found (REQ-PGT-001).
	 *
	 * @spec openspec/specs/page-titles/spec.md#requirement-the-tab-title-names-the-page-req-pgt-001
	 */
	beforeUnmount() {
		applyDocumentTitle({ base: this.documentTitleBase })
		this.expressionEvaluator?.destroy()
	},

	methods: {
		/**
		 * Go to this page's own address with the picked register and schema.
		 *
		 * @param {string} schema The picked schema slug.
		 */
		openPickedSource(schema) {
			const names = this.routeSourceParams
			if (!names || !this.pickedRegister || !schema || !this.$router) {
				return
			}
			this.$router.push({
				name: this.currentPage.id,
				params: { ...(this.$route?.params ?? {}), [names.register]: this.pickedRegister, [names.schema]: schema },
			})
		},

		/**
		 * Open an `open-form` action from a card in the renderer's form host,
		 * mounting the host on first use (dossiq#5374).
		 *
		 * @param {object} formAction The open-form action.
		 * @return {Promise<void>}
		 */
		async openHostedForm(formAction) {
			this.formHostOn = true
			await nextTick()
			const host = this.$refs.formHost
			if (host && typeof host.openForm === 'function') {
				await host.openForm(formAction)
			}
		},

		/**
		 * One slot filled by several registry components, drawn in order with
		 * the slot's props (a saved view's `slots: { 'below-header': [a, b] }`).
		 * The same list gets the same component back, so a re-render does not
		 * remount what the slot shows.
		 *
		 * @param {Array<string>} names Registry names.
		 * @param {string} slot The slot name.
		 * @return {object|null} A component, or null when none resolves.
		 */
		slotSequence(names, slot) {
			const components = names.map((name) => this.resolveRegistryName(name, slot)).filter(Boolean)
			if (components.length <= 1) {
				return components[0] || null
			}
			const key = `${slot}|${names.join('|')}`
			this.slotSequences = this.slotSequences || new Map()
			if (!this.slotSequences.has(key)) {
				this.slotSequences.set(key, markRaw({
					name: 'CnSlotSequence',
					inheritAttrs: false,
					render() {
						return components.map((component, index) => h(component, { key: index, ...this.$attrs }))
					},
				}))
			}
			return this.slotSequences.get(key)
		},

		/**
		 * The index page applied a saved view with page config overrides, or
		 * left it (`null`). Laid over the page config by `resolvedProps` and
		 * `resolvedSlotEntries` until the view is left or the page changes.
		 *
		 * @param {object|null} overrides The view's overrides.
		 * @return {void}
		 * @spec openspec/specs/saved-views-ui/spec.md#requirement-a-view-can-override-the-page-config-while-it-is-active
		 */
		onViewOverrides(overrides) {
			this.viewOverrides = overrides && typeof overrides === 'object' ? overrides : null
		},

		/**
		 * Resolve a UI string through the consumer's translate function
		 * (`translate` prop, else injected `cnTranslate`), falling back to the
		 * English source key. Used for the builder empty-state copy.
		 *
		 * @param {string} key The English source string.
		 * @return {string} The translated (or source) string.
		 */
		tr(key) {
			const fn = this.translate || this.cnTranslate
			return typeof fn === 'function' ? fn(key) : key
		},

		/**
		 * A sentence the library writes itself: the app's translation when
		 * the app has one, otherwise the library's own catalogue. An app
		 * that never translated the page gate's copy still shows it in the
		 * user's language instead of English.
		 *
		 * @param {string} key The English sentence.
		 * @return {string} The translated sentence.
		 */
		trOrLibrary(key) {
			const fromApp = this.tr(key)
			return fromApp !== key ? fromApp : t('nextcloud-vue', key)
		},

		/**
		 * Fetch the list a detail page was opened from, for next and previous:
		 * the index page the address names (`_from`), read from OpenRegister
		 * with the address's search, sort and filters. Only on a detail page
		 * that opts in (`listNavigation: true`); a page that does not, a list
		 * with a source of its own, or none named, is refused, so the page
		 * offers no step and nothing is fetched.
		 *
		 * @param {object} params The API params `useListNavigation` built.
		 * @return {Promise<Array<object>>} The list's rows.
		 * @spec openspec/specs/detail-list-navigation-wired/spec.md#requirement-a-manifest-detail-page-offers-next-and-previous-within-its-list
		 */
		fetchListForNavigation(params) {
			const page = this.currentPage
			const from = listContextFromRoute(this.$route)?.pageId
			const list = from ? this.pageById.get(from) : null
			const config = list?.config || {}
			if (page?.type !== 'detail' || page.listNavigation !== true || list?.type !== 'index' || typeof config.register !== 'string' || typeof config.schema !== 'string' || config.source || config.endpointSource || config.dataSource) {
				return Promise.reject(new Error('No OpenRegister list to step through'))
			}
			const url = generateUrl('/apps/openregister/api/objects/{register}/{schema}', { register: config.register, schema: config.schema })
			return axios.get(url, { params }).then((res) => (Array.isArray(res?.data?.results) ? res.data.results : []))
		},

		/**
		 * The props that give CnDetailPage next and previous: only on a detail
		 * page that opts in (`listNavigation: true`) and whose record sits in
		 * the list it was opened from.
		 *
		 * @return {object} `{ listNavigation, previousTo, nextTo }`, or `{}`.
		 * @spec openspec/specs/detail-list-navigation-wired/spec.md#requirement-a-manifest-detail-page-offers-next-and-previous-within-its-list
		 */
		listNavigationProps() {
			const nav = this.listNav
			if (this.currentPage?.type !== 'detail' || this.currentPage.listNavigation !== true || !nav || nav.available.value !== true) {
				return {}
			}
			return {
				listNavigation: {
					available: true,
					isFirst: nav.isFirst.value,
					isLast: nav.isLast.value,
					position: nav.position.value,
					total: nav.total.value,
				},

				previousTo: nav.previousRoute.value,
				nextTo: nav.nextRoute.value,
			}
		},

		/**
		 * The index page a detail page returns to: the list named in the
		 * address (`_from`), else the first index page on the same register and
		 * schema.
		 *
		 * @param {object} config The detail page's normalized config.
		 * @return {object|null} The manifest page, or null when there is none.
		 */
		listPageForDetail(config) {
			const fromId = listContextFromRoute(this.$route)?.pageId
			const from = fromId ? this.pageById.get(fromId) : null
			if (from?.type === 'index') {
				return from
			}
			const pages = this.effectiveManifest?.pages
			if (!Array.isArray(pages) || !config.schema) {
				return null
			}
			return pages.find((p) => p?.type === 'index'
				&& p.config?.register === config.register
				&& p.config?.schema === config.schema) ?? null
		},

		/**
		 * The OpenRegister objects an export action downloads without a
		 * handler: the picked entity's `register` / `schema` / `filter`, else
		 * the action's own. Null when neither names a register and a schema.
		 *
		 * @param {object} action The export action.
		 * @param {{entity?: string}} payload The dialog's confirm payload.
		 * @return {{register: string, schema: string, filter: object}|null}
		 * @spec openspec/specs/pl4-export-action/spec.md#requirement-an-export-action-can-export-openregister-objects
		 */
		exportObjectSource(action, payload) {
			if (!action) {
				return null
			}
			const entities = Array.isArray(action.entities) ? action.entities : []
			const picked = entities.find((e) => e && typeof e === 'object' && payload && e.id === payload.entity)
			const source = picked && picked.register && picked.schema ? picked : action
			if (!source.register || !source.schema) {
				return null
			}
			return { register: source.register, schema: source.schema, filter: source.filter || {} }
		},

		/**
		 * Route the export launcher's confirm payload (`{ format, entity? }`)
		 * to the export action's `handler` (resolved against the manifest
		 * actions map — the same registry `type:"handler"` actions use). The
		 * handler does the actual download (e.g. an app's ExportService) and
		 * its resolved/rejected promise drives the dialog's result phase. A
		 * missing handler surfaces as a dialog error (never a silent success).
		 * Without a handler, an entity (or the action itself) that names an
		 * OpenRegister `register` and `schema` downloads those objects, its
		 * `filter` applied, through OpenRegister's export.
		 *
		 * @param {{format: string, entity?: string}} payload The dialog's confirm payload.
		 * @return {Promise<void>}
		 * @spec openspec/specs/pl4-export-action/spec.md#requirement-an-export-action-can-export-openregister-objects
		 */
		async onExportConfirm(payload) {
			const action = this.exportAction
			const dialog = this.$refs.exportDialog
			const setResult = (result) => {
				if (dialog && typeof dialog.setResult === 'function') {
					dialog.setResult(result)
				}
			}
			const handlers = this.effectiveManifest?.actions ?? {}
			const fn = action && action.handler && handlers[action.handler]
			const source = typeof fn === 'function' ? null : this.exportObjectSource(action, payload)
			if (source) {
				window.location.assign(buildExportUrl(source.register, source.schema, source.filter, payload && payload.format))
				setResult({ success: true })
				return
			}
			if (typeof fn !== 'function') {
				// eslint-disable-next-line no-console
				console.warn(`[CnPageRenderer] export action "${action && action.id}" has no resolvable handler "${action && action.handler}" in the manifest actions map.`)
				setResult({ error: t('nextcloud-vue', 'No export handler is configured') })
				return
			}
			try {
				await fn(payload, action)
				setResult({ success: true })
			} catch (e) {
				setResult({ error: (e && e.message) || t('nextcloud-vue', 'Export failed') })
			}
		},

		/**
		 * Open a row's detail page. Bound to an index page's `@view` (the
		 * built-in eye action) and `@row-click`, this is what makes "View"
		 * navigate for manifest-driven index pages — `CnIndexPage` only emits
		 * the event, so without this the action is a no-op. Resolves the
		 * matching `type: 'detail'` page (same `register` + `schema` as the
		 * current index page) and pushes to it with the row's id in whichever
		 * param that page's route declares — `:id`, `:objectId`, anything.
		 * No-ops when there is no detail page, no router, or no resolvable id.
		 * A ctrl/cmd/shift or middle click opens the same address in a new tab.
		 *
		 * @param {object} row The clicked / viewed row object.
		 * @param {MouseEvent} [event] The originating click/auxclick event, when there is one.
		 * @return {void}
		 * @spec openspec/specs/index-page/spec.md
		 */
		onRowOpen(row, event) {
			// Only a native event can ask for a new tab.
			const nativeEvent = (typeof Event !== 'undefined' && event instanceof Event) ? event : undefined
			// The index page already opened this row in a new tab.
			if (isNewTabHandled(nativeEvent)) {
				return
			}
			const target = this.rowOpenTarget(row, true)
			if (target) {
				openRowTarget(nativeEvent, target, this.$router)
			}
		},

		/**
		 * Where an index row opens: the split view beside the list, else
		 * `config.rowRoute` or the matching detail page. Also the target of the
		 * View row action's link.
		 *
		 * @param {object} row The row.
		 * @param {boolean} [warn] Log a misconfigured route (on a click, not per render).
		 * @return {object|null} The router location, or null when the row opens nowhere.
		 */
		rowOpenTarget(row, warn = false) {
			const page = this.currentPage
			const router = this.$router
			if (!page || page.type !== 'index' || !router || !row || typeof row !== 'object') {
				return null
			}
			const cfg = page.config || {}
			const self0 = row['@self'] || {}
			const rowId = row.id ?? self0.id ?? self0.uuid ?? row.uuid
			// A page declaring a split view opens the row BESIDE the list, at
			// its own address, rather than navigating away from it. This
			// branch comes first and is deliberately unconditional on
			// `config.rowRoute`: the split view is the page saying where its
			// rows open, and it is a stronger statement than a route name,
			// because it also says the list must not unmount.
			if (pageHasSplitView(page) && rowId !== undefined && rowId !== null && rowId !== '') {
				const splitName = splitRouteName(page.id)
				if (this.routeNameIsKnown(splitName) === false) {
					if (warn) {
						// eslint-disable-next-line no-console
						console.warn(`[CnPageRenderer] Index page "${page.id}" declares splitView, but the router has no "${splitName}" route. Build the routes with buildManifestRoutes() or the split view cannot open.`)
					}
				} else {
					const splitPath = routePathFor(router, splitName)
					return {
						name: splitName,
						params: buildRouteParams(splitPath, rowId, this.$route?.params),
						query: this.$route?.query || {},
					}
				}
			}
			// `config.rowRoute` names the target explicitly and WINS: it is the
			// only way to reach a detail surface that is not a `type:"detail"`
			// page (an authoring canvas, a form page), and an author who named
			// a route meant that route.
			// A `collectionUrl` list mixes pairs: a row of another pair opens that pair's
			// detail page, which beats `rowRoute` because a route bound to the page's pair would load the wrong schema (#1420).
			const foreignDetail = this.foreignRowDetailPage(cfg, row)
			const rowRoute = (typeof cfg.rowRoute === 'string' && cfg.rowRoute !== '') ? cfg.rowRoute : null
			const detail = this.detailPageByRegisterSchema.get(`${cfg.register} ${cfg.schema}`)
			const target = foreignDetail?.id ?? rowRoute ?? detail?.id ?? null
			if (!target) {
				return null
			}
			const self = row['@self'] || {}
			const id = row.id ?? self.id ?? self.uuid ?? row.uuid
			if (id === undefined || id === null || id === '') {
				return null
			}
			// A name the router does not have makes every row click a no-op that
			// looks exactly like a broken table, so name the mistake instead of
			// letting push() reject into a silent catch. Feature-detected: only
			// some router versions can be asked.
			if (this.routeNameIsKnown(target) === false) {
				if (warn) {
					// eslint-disable-next-line no-console
					console.warn(`[CnPageRenderer] Index page "${page.id}" opens rows on route "${target}", which the router does not have. Row clicks will do nothing.`)
				}
				return null
			}
			// The param name comes from the TARGET'S OWN path, never a
			// hardcoded `id`: a manifest is free to write
			// `/applications/:objectId`, and vue-router answers a mismatch by
			// discarding the param and throwing `Missing required param`.
			// Manifest first, router second — a `rowRoute` may name a route
			// registered outside the manifest.
			const path = this.pageById.get(target)?.route ?? routePathFor(router, target)
			const params = buildRouteParams(path, id, this.$route?.params)
			// The record carries the list it came from, so its detail page can
			// offer next and previous within THAT list, in the filter and the
			// sort the handler was looking at. Without this the detail page
			// has an id and nothing else, and "next" could only ever mean
			// next in some order nobody chose.
			return { name: target, params, query: this.rowOpenQuery() }
		},

		/**
		 * The detail page of a `collectionUrl` row's own register/schema pair, when
		 * that pair is not the index page's and the manifest has a detail page for it.
		 * `@self.register`/`@self.schema` may be ids, slugs or `{ id, slug }` objects.
		 *
		 * @param {object} cfg The index page's config.
		 * @param {object} row The row.
		 * @return {object|null} The detail page, or null for the page's own rows.
		 */
		foreignRowDetailPage(cfg, row) {
			if (!cfg.collectionUrl) {
				return null
			}
			const self = row['@self'] || {}
			const parts = (value) => {
				if (value && typeof value === 'object') {
					return [value.slug, value.id, value.uuid].filter((v) => v !== undefined && v !== null && v !== '').map(String)
				}
				return value === undefined || value === null || value === '' ? [] : [String(value)]
			}
			const registers = parts(self.register)
			const schemas = parts(self.schema)
			if (registers.includes(String(cfg.register)) && schemas.includes(String(cfg.schema))) {
				return null
			}
			for (const reg of registers) {
				for (const sch of schemas) {
					const page = this.detailPageByRegisterSchema.get(`${reg} ${sch}`)
					if (page && !(String(page.config.register) === String(cfg.register) && String(page.config.schema) === String(cfg.schema))) {
						return page
					}
				}
			}
			return null
		},

		/**
		 * The query a record's address carries so it can step through the list
		 * it was opened from.
		 *
		 * Read off the CURRENT route, which is the list's own address and
		 * already holds its search, its sort and its filters.
		 *
		 * @return {object} The query for the record's route.
		 * @spec openspec/specs/index-page/spec.md
		 */
		rowOpenQuery() {
			const page = this.currentPage
			const route = this.$route
			if (!page || page.type !== 'index' || !route) {
				return {}
			}
			const query = route.query || {}
			return listContextToQuery({
				pageId: page.id,
				search: typeof query._search === 'string' ? query._search : '',
				sortKeys: parseSortKeys(query._order),
				filters: query,
			})
		},

		/**
		 * Open the detail page of an object clicked in a Related widget —
		 * reaching here as `CnDetailPage`'s `related-object-click`, or as
		 * `CnWidgetGrid`'s `select-object` on a v2 widget-grid page. Nothing
		 * listened to either, so the rows looked like links and went nowhere.
		 *
		 * @param {object} raw The clicked object as the Related widget holds it.
		 * @return {Promise<void>}
		 */
		async onRelatedObjectOpen(raw) {
			const target = await this.relatedObjectTarget(raw)
			if (target) {
				this.$router.push(target).catch(() => {})
			}
		},

		/**
		 * Where a related object opens: the first `type: 'detail'` page bound
		 * to the object's register and schema, with the id in whichever param
		 * that page's route declares. The object's `@self` names register and
		 * schema by id and a manifest may name them by slug, so a miss on the
		 * literal pair describes both (one request each, cached) and matches
		 * again. Null, silently, when there is no router or the object carries
		 * no register, schema or id (nothing to open); null with a warning,
		 * like a dead row click, when no detail page matches or the router
		 * lacks the route.
		 *
		 * @param {object} raw The clicked object.
		 * @return {Promise<object|null>} The router location, or null.
		 */
		async relatedObjectTarget(raw) {
			const router = this.$router
			if (!router || !raw || typeof raw !== 'object') {
				return null
			}
			const self = raw['@self'] || {}
			const id = raw.id ?? self.id ?? self.uuid ?? raw.uuid
			const register = self.register ?? raw.register
			const schema = self.schema ?? raw.schema
			const missing = (v) => v === undefined || v === null || v === ''
			if (missing(id) || missing(register) || missing(schema)) {
				return null
			}
			let page = this.detailPageFor([String(register)], [String(schema)])
			if (!page) {
				const [reg, sch] = await Promise.all([
					describeOpenRegisterEntity('registers', register),
					describeOpenRegisterEntity('schemas', schema),
				])
				page = this.detailPageFor(
					[String(register), reg?.id, reg?.slug].filter(Boolean),
					[String(schema), sch?.id, sch?.slug].filter(Boolean),
				)
			}
			if (!page) {
				// eslint-disable-next-line no-console
				console.warn(`[CnPageRenderer] No detail page is bound to register "${register}" and schema "${schema}", so related object "${id}" opens nowhere.`)
				return null
			}
			if (this.routeNameIsKnown(page.id) === false) {
				// eslint-disable-next-line no-console
				console.warn(`[CnPageRenderer] Detail page "${page.id}" is not a route the router has, so related object "${id}" opens nowhere.`)
				return null
			}
			const path = page.route ?? routePathFor(router, page.id)
			return { name: page.id, params: buildRouteParams(path, id, this.$route?.params) }
		},

		/**
		 * The first `type: 'detail'` page whose register and schema are both
		 * among the given names (ids or slugs, compared as strings).
		 *
		 * @param {Array<string>} registerNames Names the register goes by.
		 * @param {Array<string>} schemaNames Names the schema goes by.
		 * @return {object|null} The page, or null.
		 */
		detailPageFor(registerNames, schemaNames) {
			for (const page of this.detailPageByRegisterSchema.values()) {
				const cfg = page.config || {}
				if (registerNames.includes(String(cfg.register)) && schemaNames.includes(String(cfg.schema))) {
					return page
				}
			}
			return null
		},

		/**
		 * Whether the router has a route by this name.
		 *
		 * Returns `true` when the router cannot be asked (an older router, or a
		 * test double), so an unanswerable question never blocks navigation.
		 *
		 * @param {string} name The route name.
		 * @return {boolean} False only when the router positively lacks it.
		 */
		routeNameIsKnown(name) {
			const router = this.$router
			if (!router) {
				return false
			}
			if (typeof router.hasRoute === 'function') {
				return router.hasRoute(name)
			}
			if (typeof router.getRoutes === 'function') {
				const routes = router.getRoutes() || []
				return routes.some((route) => route && route.name === name)
			}
			return true
		},

		/**
		 * Resolve a custom-component reference (page.component,
		 * page.headerComponent, page.actionsComponent, page.sidebarComponent,
		 * slot overrides, etc.) by name. Source precedence (ADR-036):
		 *
		 *   1. The v2 `registry` prop. When `requireKind` is set, only entries
		 *      with a matching `kind` field are considered; otherwise any
		 *      entry whose `component` is set wins. Each entry's `component`
		 *      field is the Vue component to render.
		 *   2. Legacy `customComponents` map (`{ name: Component }`). Used
		 *      until consumers complete the registry migration.
		 *
		 * Returns `null` when neither source has the name.
		 *
		 * @param {string} name The component name referenced by the manifest.
		 * @param {string|null} [requireKind] Optional kind discriminator —
		 *   `'page'` for page dispatch (page.component, page.sidebarComponent).
		 *   Omit for slot/actions/section/header lookups where any kind with
		 *   a `component` field is acceptable (widget, modal, form-field,
		 *   cell-renderer, custom kinds…).
		 *
		 * @return {object|null} The resolved Vue component, or null.
		 */
		resolveCustomComponent(name, requireKind = null) {
			if (typeof name !== 'string' || name === '') {
				return null
			}

			const registryEntry = this.effectiveRegistry[name]
			if (registryEntry !== undefined
				&& registryEntry !== null
				&& registryEntry.component
				&& (requireKind === null || registryEntry.kind === requireKind)) {
				return registryEntry.component
			}

			const legacy = this.effectiveCustomComponents[name]
			if (legacy) {
				return legacy
			}

			return null
		},

		/**
		 * Resolve a named create-override handler for CnIndexPage's
		 * `createOverride` prop (see `resolvedProps`). Unlike components, a
		 * create-override is a plain async function, so it is looked up across
		 * both registries by value shape:
		 *   1. v2 registry (`cnRegistry`) — a `kind:'create-override'` entry
		 *      exposing the function as `.handler` (or `.fn`), or a directly
		 *      function-valued entry.
		 *   2. legacy customComponents — a function-valued entry.
		 *
		 * @param {string} name The registered handler name from `config.createOverride`.
		 * @return {?(formData: object, ctx: object) => Promise<object>} The async create handler, or null if unresolved.
		 */
		resolveCreateOverride(name) {
			return resolveCreateOverrideHandler(name, this.effectiveRegistry, this.effectiveCustomComponents)
		},

		/**
		 * Resolve the record a `config.lookupField` detail page's address names
		 * (nextcloud-vue#3788): the native read first, then the record whose
		 * `lookupField` property equals the value. An answer for an address the
		 * page has since left is dropped.
		 *
		 * @return {Promise<void>}
		 */
		async resolveDetailLookup() {
			const request = this.detailLookupRequest
			if (request === null) {
				return
			}
			let store = null
			try {
				store = useObjectStore()
			} catch {
				// No Pinia (unit tests): nothing to look up, read the value as before.
			}
			if (store && typeof store.registerObjectType === 'function' && !store.objectTypeRegistry?.[request.slug]) {
				try {
					store.registerObjectType(request.slug, request.schema, request.register)
				} catch {
					// The native read below then fails and the page shows not-found.
				}
			}
			const found = store
				? await resolveDetailRecord({ store, slug: request.slug, value: request.value, lookupField: request.lookupField }).catch(() => null)
				: null
			if (this.detailLookupRequest?.key !== request.key) {
				return
			}
			this.detailLookup = { key: request.key, id: found ? found.id : request.value }
		},

		/**
		 * Load the object + schema backing a `type:"detail"` page and
		 * publish them on the reactive `detailObjectContext` holder so
		 * descendant CnWidgetGrid instances can feed `objectData` /
		 * `schema` / `objectType` to the body/sidebar widgets.
		 *
		 * Steps (all defensive — a Pinia-less test harness, a missing
		 * store method, or a failed fetch each degrade to leaving the
		 * context null, so the page still mounts):
		 *   1. Resolve `detailLoadContext` (null → clear + return).
		 *   2. Register the `${register}-${schema}` object type (idempotent).
		 *   3. Publish `{ objectData, schema, objectType, objectId,
		 *      register, store }` — with `objectData` / `schema` as
		 *      READ-THROUGH getters over the store cache (see below).
		 *   4. Re-scope the live `or-object-{id}` subscription (see setup()).
		 *   5. Fetch schema + object in parallel to warm the cache.
		 *
		 * Read-through holder (#222): `objectData` and `schema` are
		 * accessors over `store.objects[slug][id]` / `store.schemas[slug]`
		 * rather than stashed copies, so when the live-updates plugin's
		 * event-driven refetch replaces the cache entry, every consumer
		 * reading the holder during render (CnWidgetGrid's
		 * `detailContextProps`, `resolveObjectTokenContext` callers)
		 * re-renders with the fresh object — the holder never freezes a
		 * snapshot. The external contract is unchanged: same keys, same
		 * `{ value }` holder shape. Vue's observer preserves the accessors
		 * and makes top-level writes to `objectData` / `schema` silent
		 * no-ops (accessor without setter), so a consumer cannot clobber
		 * the live view; all shipped widgets copy before mutating.
		 *
		 * The holder is published before the fetches so widgets that only
		 * need objectId / register (e.g. file-manager) render without
		 * waiting for the object body; the getters go non-null the moment
		 * the fetches populate the cache — no re-publish needed.
		 *
		 * @spec openspec/specs/detail-page-record-rights/spec.md#requirement-a-detail-page-can-read-the-records-rights
		 */
		async loadDetailObject() {
			const ctx = this.detailLoadContext
			if (!ctx) {
				// Not a detail page (or incomplete triple): clear the holder
				// and close the live-subscription gate — the composable in
				// setup() releases any held subscription when it sees the
				// scope go invalid (the renderer persists across routes).
				this.liveSubEnabled = false
				this.liveSubType = ''
				this.liveSubId = ''
				this.detailObjectContext.value = null
				return
			}

			let store = null
			try {
				store = useObjectStore()
			} catch {
				// Pinia not installed (unit tests). Publish the ids so
				// id-only widgets still work; skip the object fetch and
				// leave the live subscription disabled.
				this.liveSubEnabled = false
				this.detailObjectContext.value = {
					objectData: null,
					schema: null,
					objectType: ctx.slug,
					objectId: ctx.objectId,
					register: ctx.register,
					store: null,
				}
				return
			}

			// Must precede the subscription re-scope below: subscribe() rejects
			// unregistered types. Once only — registerObjectType also blanks
			// `objects[slug]` and `schemas[slug]`, so re-running it empties the
			// content until the re-fetch lands.
			try {
				if (typeof store.registerObjectType === 'function'
					&& !store.objectTypeRegistry?.[ctx.slug]) {
					store.registerObjectType(ctx.slug, ctx.schema, ctx.register)
				}
			} catch (err) {
				// eslint-disable-next-line no-console
				console.warn(`[CnPageRenderer] Failed to register object type "${ctx.slug}" for detail page "${this.currentPage?.id}":`, err)
			}

			// Publish the read-through holder (see method docblock). The ids
			// are available immediately; the getters resolve once the cache
			// fills.
			this.detailObjectContext.value = {
				get objectData() {
					return store.getObject?.(ctx.slug, ctx.objectId) ?? null
				},

				// Explicit no-op setters keep a consumer's stray write harmless.
				// Under Vue 2 the getter-only accessor was enough: `defineReactive`
				// replaced each property with its own get/set pair that delegated
				// reads to the original getter, so an assignment was swallowed.
				// Vue 3 leaves the accessor on the target and its `set` trap
				// forwards to `Reflect.set`, which returns false for a
				// setter-less accessor — and a `set` trap returning false throws
				// `TypeError: 'set' on proxy: trap returned falsish` in strict
				// mode. That would turn a benign mistake in a consumer app into a
				// crash, so the swallow is now written out rather than implied.
				set objectData(_ignored) {},
				get schema() {
					return store.getSchema?.(ctx.slug) ?? null
				},

				set schema(_ignored) {},
				objectType: ctx.slug,
				objectId: ctx.objectId,
				register: ctx.register,
				store,
			}

			// Re-scope the live subscription (see setup()). Gated to the v2
			// widget-grid path — CnWidgetGrid (the holder's only render-time
			// consumer surface) mounts only for v2 manifests with widget
			// entries; the typed CnDetailPage dispatch path manages its own
			// subscription. `config.subscribe: false` opts out, mirroring
			// CnIndexPage / CnDetailPage (manifest-live-updates).
			const subscribeOptOut = this.currentPage?.config?.subscribe === false
			const rendersWidgetGrids = this.isV2Manifest && this.widgetsBySlot.size > 0
			this.liveSubType = ctx.slug
			this.liveSubId = ctx.objectId
			this.liveSubEnabled = !subscribeOptOut && rendersWidgetGrids

			// Warm the cache: fetch schema + object, tolerating either
			// failing. No re-publish afterwards — the holder's getters read
			// the cache these fetches populate, so there is nothing to
			// clobber if the user navigated away mid-fetch either.
			const tasks = []
			if (typeof store.fetchSchema === 'function') {
				tasks.push(store.fetchSchema(ctx.slug).catch(() => null))
			} else {
				tasks.push(Promise.resolve(null))
			}
			if (typeof store.fetchObject === 'function') {
				// The same read CnDetailPage makes: it asks for `@self.can` while the
				// Follow toggle can render or the page reads the record's rights, and
				// a plain read landing later would overwrite the object without it.
				const config = this.currentPage?.config || {}
				const extend = [...(Array.isArray(config.extend) ? config.extend : [])]
				if ((config.follow !== false || config.permissions === true) && !extend.includes('@self.can')) {
					extend.push('@self.can')
				}
				const read = store.fetchObject(ctx.slug, ctx.objectId, { extend })
				// CnDetailPage's first read of this record takes this one
				// rather than asking again once it mounts.
				rememberDetailRead(store, ctx.slug, ctx.objectId, extend, read)
				tasks.push(read.catch(() => null))
			} else {
				tasks.push(Promise.resolve(null))
			}
			await Promise.all(tasks)
		},

		/**
		 * Auto-register object types declared on the current
		 * `type:"custom"` page's `config`. No-op for any other page
		 * type (index/detail self-register inside the page component
		 * itself; dashboard/form/map have no such concept).
		 *
		 * Recognised config shapes:
		 *
		 *   1. Single type — `config.register` + `config.schema` are
		 *      both non-empty strings. Registered under slug
		 *      `${register}-${schema}` to match the convention used by
		 *      CnIndexPage.setup (self-fetch mode) and CnLogsPage.
		 *
		 *   2. Multi-type — `config.types: [{ name, register, schema }]`.
		 *      Each entry is registered under its own `name` slug so a
		 *      single custom page (e.g. a Kanban board with multiple
		 *      object kinds) can hydrate several object types in one
		 *      manifest declaration.
		 *
		 * Both shapes may co-exist; the single-type pair is registered
		 * first, then each `types[]` entry. Entries with missing /
		 * non-string `name` / `register` / `schema` are skipped with a
		 * single warning. All work is wrapped in try/catch so a broken
		 * Pinia setup or a thrown `registerObjectType` never blocks
		 * the page from mounting.
		 */
		autoRegisterCustomTypes() {
			const page = this.currentPage
			if (!page || page.type !== 'custom') {
				return
			}
			const config = page.config
			if (!config || typeof config !== 'object') {
				return
			}

			let store
			try {
				store = useObjectStore()
			} catch {
				// Pinia not installed (common in unit tests). Silently
				// skip — the custom component can still register itself
				// at mount time if/when it has its own store.
				return
			}
			if (!store || typeof store.registerObjectType !== 'function') {
				return
			}

			// Single-type shape: config.register + config.schema.
			const reg = config.register
			const schema = config.schema
			const hasSingle = typeof reg === 'string' && reg.length > 0
				&& typeof schema === 'string' && schema.length > 0
			if (hasSingle) {
				const slug = `${reg}-${schema}`
				try {
					store.registerObjectType(slug, schema, reg)
				} catch (err) {
					// eslint-disable-next-line no-console
					console.warn(
						`[CnPageRenderer] Failed to auto-register object type "${slug}" for custom page id "${page.id}":`,
						err,
					)
				}
			} else if (
				(typeof reg === 'string' && reg.length > 0)
				|| (typeof schema === 'string' && schema.length > 0)
			) {
				// One half of the pair is set but not the other —
				// likely a manifest typo. Warn but keep going so
				// types[] (below) still gets a chance.
				// eslint-disable-next-line no-console
				console.warn(`[CnPageRenderer] Custom page id "${page.id}" declares only one of config.register / config.schema; auto-registration skipped. Set both (or use config.types[]) to opt in.`)
			}

			// Multi-type shape: config.types: [{ name, register, schema }, ...].
			const types = config.types
			if (Array.isArray(types)) {
				for (const entry of types) {
					if (!entry || typeof entry !== 'object') {
						continue
					}
					const name = entry.name
					const r = entry.register
					const s = entry.schema
					if (
						typeof name !== 'string' || name.length === 0
						|| typeof r !== 'string' || r.length === 0
						|| typeof s !== 'string' || s.length === 0
					) {
						// eslint-disable-next-line no-console
						console.warn(`[CnPageRenderer] Skipping invalid entry in config.types on custom page id "${page.id}" — each entry needs non-empty name, register, and schema.`)
						continue
					}
					try {
						store.registerObjectType(name, s, r)
					} catch (err) {
						// eslint-disable-next-line no-console
						console.warn(
							`[CnPageRenderer] Failed to auto-register object type "${name}" for custom page id "${page.id}":`,
							err,
						)
					}
				}
			}
		},

		/**
		 * Resolve a registry component name. Logs a single console.warn
		 * naming the slot if the name is not in the registry.
		 *
		 * @param {string} registryName Name of the component to look up
		 *   in `effectiveCustomComponents`.
		 * @param {string} slotName Slot the component would have filled
		 *   (used only for the warning message).
		 * @return {object|null}
		 */
		resolveRegistryName(registryName, slotName) {
			const resolved = this.resolveCustomComponent(registryName)
			if (!resolved) {
				// eslint-disable-next-line no-console
				console.warn(`[CnPageRenderer] Slot-override component "${registryName}" referenced by page id "${this.currentPage.id}" (slot "${slotName}") not found in registry.`)
				reportDiagnosticOnce(`unknown-component|page|${registryName}`, { kind: 'unknown-component', name: String(registryName), where: 'page' })
				return null
			}
			return resolved
		},
	},
}
</script>

<style>
.cn-page-renderer {
	display: contents;
}

/*
 * Toggle-clearance padding lives PER-COMPONENT on each page's HEADER
 * element (CnPageHeader, CnDashboardPage, CnDetailPage,
 * CnFeaturesAndRoadmapView, etc.). Earlier attempts at an abstract
 * fix here — first via `.cn-page-renderer > *` (PR #355, lost to
 * scoped-style specificity + shorthand overrides), then via a
 * `.cn-page-renderer__viewport` wrapper (PR #359, narrowed body
 * content unintentionally) — were rejected in favour of per-header
 * rules so body content keeps its full width.
 *
 * Custom pages MUST add `padding-inline-start: 56px` to their HEADER
 * element to clear the navigation toggle. See `docs/getting-started.md`.
 */

/*
 * Hook class applied when the current page's manifest entry has
 * `sidebar.show: false`. The library does not ship visual rules
 * here — consumer apps with style-driven sidebar layouts (e.g. CSS
 * grid where the host shell sibling sidebar is a grid track) can
 * target this class to collapse / hide the sibling element.
 *
 * The programmatic counterpart is the `cnPageSidebarVisible`
 * inject — `CnAppRoot` reads it to gate `<slot name="sidebar" />`.
 */
.cn-page-renderer--no-sidebar {
	/* intentionally empty — consumer-styled */
}

/* Builder empty-state: keep the edit button top-right (mirrors a page
   header's actions area) above a centred empty prompt. */
.cn-page-renderer__empty {
	padding-inline-start: 56px;
}

.cn-page-renderer__empty-actions {
	display: flex;
	justify-content: flex-end;
	padding: 8px 8px 0;
}
</style>
